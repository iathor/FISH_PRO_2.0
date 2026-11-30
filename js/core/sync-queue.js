export const SYNC_QUEUE_STORAGE_KEY = 'klev_pro_sync_outbox_v1';
export const MAX_SYNC_QUEUE_SIZE = 200;
export const MAX_SYNC_ATTEMPTS = 6;
export const BASE_BACKOFF_MS = 1000;
export const MAX_BACKOFF_MS = 30000;

let _memoryQueue = null;
let _defaultExecutorFn = null;
let _isFlushing = false;
let _autoFlushBound = false;
let _seqCounter = 0;

function _loadQueue() {
  if (Array.isArray(_memoryQueue)) {
    return _memoryQueue;
  }
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(SYNC_QUEUE_STORAGE_KEY);
      if (raw && typeof raw === 'string') {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          _memoryQueue = parsed;
          return _memoryQueue;
        }
      }
    }
  } catch (_e) {}
  _memoryQueue = [];
  return _memoryQueue;
}

function _saveQueue(queue) {
  const list = Array.isArray(queue) ? queue.slice(0, MAX_SYNC_QUEUE_SIZE) : [];
  _memoryQueue = list;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(SYNC_QUEUE_STORAGE_KEY, JSON.stringify(list));
    }
  } catch (_e) {}
  return list;
}

export function computeBackoffDelayMs(attempt = 0, baseMs = BASE_BACKOFF_MS, maxMs = MAX_BACKOFF_MS) {
  const safeAttempt = Math.max(0, Number(attempt) || 0);
  const safeBase = Number.isFinite(Number(baseMs)) && Number(baseMs) > 0 ? Number(baseMs) : BASE_BACKOFF_MS;
  const safeMax = Number.isFinite(Number(maxMs)) && Number(maxMs) > 0 ? Number(maxMs) : MAX_BACKOFF_MS;
  return Math.min(safeMax, safeBase * Math.pow(2, safeAttempt));
}

export function buildIdempotencyKey(kind, dedupKey = '') {
  const k = String(kind || 'sync').trim() || 'sync';
  const d = String(dedupKey || '').trim();
  return `idemp_${k}_${d || Date.now()}`;
}

export function enqueueSyncTask({
  kind,
  endpoint,
  method = 'POST',
  payload = {},
  dedupKey = '',
  maxAttempts = MAX_SYNC_ATTEMPTS
} = {}) {
  const queue = _loadQueue();
  const now = Date.now();
  const normKind = String(kind || 'mutation').trim() || 'mutation';
  const normEndpoint = String(endpoint || '/api/circle/publish').trim();
  const normMethod = String(method || 'POST').trim().toUpperCase();
  const normDedupKey = String(dedupKey || '').trim();
  const normMaxAttempts = Number.isFinite(Number(maxAttempts)) && Number(maxAttempts) > 0
    ? Math.floor(Number(maxAttempts))
    : MAX_SYNC_ATTEMPTS;

  if (normDedupKey) {
    const existingIdx = queue.findIndex(
      t => t && t.status === 'pending' && t.kind === normKind && t.dedupKey === normDedupKey
    );
    if (existingIdx !== -1) {
      const existing = queue[existingIdx];
      existing.payload = payload && typeof payload === 'object' ? { ...payload } : {};
      existing.endpoint = normEndpoint || existing.endpoint;
      existing.method = normMethod || existing.method;
      existing.updatedAt = now;
      _saveQueue(queue);
      return existing;
    }
  }

  _seqCounter = (_seqCounter + 1) % 1000000;
  const id = `sq_${now}_${_seqCounter}`;
  const idempotencyKey = buildIdempotencyKey(normKind, normDedupKey || `${now}_${_seqCounter}`);
  const task = {
    id,
    idempotencyKey,
    kind: normKind,
    endpoint: normEndpoint,
    method: normMethod,
    payload: payload && typeof payload === 'object' ? { ...payload } : {},
    dedupKey: normDedupKey,
    attempts: 0,
    maxAttempts: normMaxAttempts,
    nextRetryAt: 0,
    status: 'pending',
    lastError: '',
    createdAt: now,
    updatedAt: now
  };

  if (queue.length >= MAX_SYNC_QUEUE_SIZE) {
    const failedIdx = queue.findIndex(t => t && t.status === 'failed');
    if (failedIdx !== -1) {
      queue.splice(failedIdx, 1);
    } else {
      queue.shift();
    }
  }

  queue.push(task);
  _saveQueue(queue);
  return task;
}

export function cancelSyncTask(idOrDedupKey) {
  const key = String(idOrDedupKey || '').trim();
  if (!key) return false;
  const queue = _loadQueue();
  const initialLen = queue.length;
  const filtered = queue.filter(t => t && t.id !== key && t.dedupKey !== key);
  if (filtered.length !== initialLen) {
    _saveQueue(filtered);
    return true;
  }
  return false;
}

export function getSyncQueueState() {
  const queue = _loadQueue();
  let pendingCount = 0;
  let failedCount = 0;
  for (const t of queue) {
    if (!t) continue;
    if (t.status === 'pending') pendingCount += 1;
    else if (t.status === 'failed') failedCount += 1;
  }
  return {
    pendingCount,
    failedCount,
    totalCount: queue.length,
    isFlushing: _isFlushing,
    tasks: queue.map(t => ({ ...t }))
  };
}

export function clearSyncQueue() {
  _saveQueue([]);
}

export function registerSyncQueueExecutor(fn) {
  if (typeof fn === 'function') {
    _defaultExecutorFn = fn;
  }
}

export async function flushSyncQueue(executorFn = null, options = { ignoreBackoff: false }) {
  const exec = typeof executorFn === 'function' ? executorFn : _defaultExecutorFn;
  const queue = _loadQueue();
  if (_isFlushing) {
    const remainingCount = queue.filter(t => t && t.status === 'pending').length;
    return { processed: 0, succeeded: 0, failed: 0, remaining: remainingCount };
  }
  if (typeof exec !== 'function') {
    const remainingCount = queue.filter(t => t && t.status === 'pending').length;
    return { processed: 0, succeeded: 0, failed: 0, remaining: remainingCount };
  }

  _isFlushing = true;
  const ignoreBackoff = Boolean(options && options.ignoreBackoff === true);
  let processed = 0;
  let succeeded = 0;
  let failed = 0;

  try {
    const snapshot = [...queue];
    const completedIds = new Set();

    for (const task of snapshot) {
      if (!task || task.status !== 'pending') continue;
      const now = Date.now();
      if (!ignoreBackoff && now < (Number(task.nextRetryAt) || 0)) {
        continue;
      }

      processed += 1;
      let isOk = false;
      let errMsg = '';

      try {
        const res = await exec(task);
        if (res === true || (res && typeof res === 'object' && res.ok === true)) {
          isOk = true;
        } else {
          errMsg = (res && typeof res === 'object' && res.error)
            ? String(res.error)
            : `Sync failed (status: ${res && res.status ? res.status : 'unknown'})`;
        }
      } catch (err) {
        isOk = false;
        errMsg = String(err && err.message ? err.message : err || 'Execution error');
      }

      if (isOk) {
        completedIds.add(task.id);
        succeeded += 1;
      } else {
        task.attempts = (Number(task.attempts) || 0) + 1;
        task.lastError = errMsg;
        task.updatedAt = Date.now();
        task.nextRetryAt = Date.now() + computeBackoffDelayMs(task.attempts - 1);
        if (task.attempts >= (Number(task.maxAttempts) || MAX_SYNC_ATTEMPTS)) {
          task.status = 'failed';
        }
        failed += 1;
      }
    }

    const updatedQueue = queue.filter(t => t && !completedIds.has(t.id));
    _saveQueue(updatedQueue);
    const remaining = updatedQueue.filter(t => t && t.status === 'pending').length;
    return { processed, succeeded, failed, remaining };
  } finally {
    _isFlushing = false;
  }
}

export function bindAutoNetworkFlush() {
  if (_autoFlushBound) return false;
  _autoFlushBound = true;
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('online', () => {
      flushSyncQueue().catch(() => {});
    });
  }
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        flushSyncQueue().catch(() => {});
      }
    });
  }
  return true;
}
