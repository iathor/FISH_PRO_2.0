/**
 * Коалесцирующий планировщик отрисовки UI (Фаза 2, Пункт 2.1).
 * Группирует частые обновления DOM в один кадр requestAnimationFrame,
 * сохраняет позицию скролла и фокус ввода при перерисовке контейнеров
 * и выполняет точечные обновления текста/атрибутов без лишнего reflow.
 */

const _pendingRenders = new Map();
let _frameHandle = null;
let _frameMode = 'none';
let _scheduledCount = 0;
let _executedCount = 0;
let _coalescedCount = 0;

function _cancelNativeFrame() {
  if (_frameHandle === null) return;
  try {
    if (_frameMode === 'raf' && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(_frameHandle);
    } else if (_frameMode === 'timeout') {
      clearTimeout(_frameHandle);
    }
  } catch (_e) {}
  _frameHandle = null;
  _frameMode = 'none';
}

function _scheduleNativeFrame(callback) {
  if (_frameHandle !== null) return;
  if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
    _frameMode = 'raf';
    _frameHandle = window.requestAnimationFrame(() => {
      _frameHandle = null;
      _frameMode = 'none';
      callback();
    });
    return;
  }
  if (typeof requestAnimationFrame === 'function') {
    _frameMode = 'raf';
    _frameHandle = requestAnimationFrame(() => {
      _frameHandle = null;
      _frameMode = 'none';
      callback();
    });
    return;
  }
  if (typeof queueMicrotask === 'function') {
    _frameMode = 'microtask';
    _frameHandle = 1;
    queueMicrotask(() => {
      if (_frameHandle === null) return;
      _frameHandle = null;
      _frameMode = 'none';
      callback();
    });
    return;
  }
  _frameMode = 'timeout';
  _frameHandle = setTimeout(() => {
    _frameHandle = null;
    _frameMode = 'none';
    callback();
  }, 0);
}

/**
 * Синхронно выполняет все запланированные в очереди задачи отрисовки.
 */
export function flushScheduledRenders() {
  _cancelNativeFrame();
  if (_pendingRenders.size === 0) return 0;

  let ran = 0;
  let guard = 0;
  while (_pendingRenders.size > 0 && guard < 16) {
    guard += 1;
    const batch = Array.from(_pendingRenders.entries());
    _pendingRenders.clear();
    for (let i = 0; i < batch.length; i += 1) {
      const fn = batch[i][1];
      if (typeof fn === 'function') {
        try {
          fn();
          _executedCount += 1;
          ran += 1;
        } catch (_err) {}
      }
    }
  }
  return ran;
}

/**
 * Отменяет запланированную задачу отрисовки по ключу.
 */
export function cancelScheduledRender(key) {
  const normKey = String(key || '').trim();
  if (!normKey || !_pendingRenders.has(normKey)) return false;
  _pendingRenders.delete(normKey);
  if (_pendingRenders.size === 0) {
    _cancelNativeFrame();
  }
  return true;
}

/**
 * Регистрирует задачу отрисовки по строковому ключу key.
 * Если ключ уже запланирован в текущем кадре — заменяет fn без дублирования вызова.
 * Возвращает функцию отмены.
 */
export function scheduleFrameRender(key, fn) {
  if (typeof fn !== 'function') {
    return () => false;
  }
  const normKey = String(key || 'default').trim() || 'default';
  _scheduledCount += 1;
  if (_pendingRenders.has(normKey)) {
    _coalescedCount += 1;
  }
  _pendingRenders.set(normKey, fn);
  _scheduleNativeFrame(flushScheduledRenders);
  return () => cancelScheduledRender(normKey);
}

/**
 * Сохраняет снимок состояния скролла контейнера, вложенных [data-preserve-scroll]
 * и активного поля ввода внутри контейнера перед перерисовкой.
 */
export function captureScrollAndFocusState(container) {
  if (!container || typeof document === 'undefined') return null;
  const snapshot = {
    scrollTop: typeof container.scrollTop === 'number' ? container.scrollTop : 0,
    scrollLeft: typeof container.scrollLeft === 'number' ? container.scrollLeft : 0,
    innerScrolls: [],
    focus: null
  };

  try {
    if (typeof container.querySelectorAll === 'function') {
      const preservedNodes = container.querySelectorAll('[data-preserve-scroll]');
      preservedNodes.forEach((node, idx) => {
        const key = node.getAttribute('data-preserve-scroll') || node.id || `idx_${idx}`;
        snapshot.innerScrolls.push({
          key,
          id: node.id || '',
          scrollTop: typeof node.scrollTop === 'number' ? node.scrollTop : 0,
          scrollLeft: typeof node.scrollLeft === 'number' ? node.scrollLeft : 0
        });
      });
    }
  } catch (_e) {}

  try {
    const active = document.activeElement;
    if (active && active !== document.body && typeof container.contains === 'function' && container.contains(active)) {
      const focusState = {
        activeId: active.id || '',
        activeName: active.getAttribute ? (active.getAttribute('name') || '') : '',
        preserveKey: active.getAttribute ? (active.getAttribute('data-preserve-focus') || '') : '',
        tagName: active.tagName || '',
        value: typeof active.value === 'string' ? active.value : undefined,
        selectionStart: null,
        selectionEnd: null
      };
      try {
        if (typeof active.selectionStart === 'number') {
          focusState.selectionStart = active.selectionStart;
          focusState.selectionEnd = typeof active.selectionEnd === 'number' ? active.selectionEnd : active.selectionStart;
        }
      } catch (_selErr) {}
      snapshot.focus = focusState;
    }
  } catch (_e) {}

  return snapshot;
}

/**
 * Восстанавливает позицию скролла и фокус/курсор поля ввода после перерисовки контейнера.
 */
export function restoreScrollAndFocusState(container, snapshot) {
  if (!container || !snapshot) return false;
  try {
    if (typeof snapshot.scrollTop === 'number') {
      container.scrollTop = snapshot.scrollTop;
    }
    if (typeof snapshot.scrollLeft === 'number') {
      container.scrollLeft = snapshot.scrollLeft;
    }
  } catch (_e) {}

  try {
    if (Array.isArray(snapshot.innerScrolls) && snapshot.innerScrolls.length > 0 && typeof container.querySelectorAll === 'function') {
      const currentNodes = Array.from(container.querySelectorAll('[data-preserve-scroll]'));
      snapshot.innerScrolls.forEach((saved, idx) => {
        let target = null;
        if (saved.id) {
          target = currentNodes.find(n => n.id === saved.id) || null;
        }
        if (!target && saved.key) {
          target = currentNodes.find(n => n.getAttribute('data-preserve-scroll') === saved.key) || null;
        }
        if (!target && currentNodes[idx]) {
          target = currentNodes[idx];
        }
        if (target) {
          target.scrollTop = saved.scrollTop;
          target.scrollLeft = saved.scrollLeft;
        }
      });
    }
  } catch (_e) {}

  try {
    const f = snapshot.focus;
    if (f && typeof container.querySelector === 'function') {
      let targetInput = null;
      if (f.activeId && typeof document !== 'undefined') {
        const byId = document.getElementById(f.activeId);
        if (byId && container.contains(byId)) targetInput = byId;
      }
      if (!targetInput && f.preserveKey) {
        targetInput = container.querySelector(`[data-preserve-focus="${f.preserveKey.replace(/"/g, '\\"')}"]`);
      }
      if (!targetInput && f.activeName) {
        targetInput = container.querySelector(`[name="${f.activeName.replace(/"/g, '\\"')}"]`);
      }
      if (targetInput && typeof targetInput.focus === 'function') {
        try {
          targetInput.focus({ preventScroll: true });
        } catch (_focusErr) {
          try { targetInput.focus(); } catch (_f2) {}
        }
        if (typeof f.selectionStart === 'number' && typeof targetInput.setSelectionRange === 'function') {
          try {
            const maxLen = typeof targetInput.value === 'string' ? targetInput.value.length : f.selectionEnd;
            const start = Math.min(f.selectionStart, maxLen);
            const end = Math.min(typeof f.selectionEnd === 'number' ? f.selectionEnd : start, maxLen);
            targetInput.setSelectionRange(start, end);
          } catch (_rangeErr) {}
        }
      }
    }
  } catch (_e) {}

  return true;
}

/**
 * Точечно обновляет textContent элемента только если он реально изменился.
 */
export function patchElementText(el, nextText) {
  if (!el) return false;
  const str = nextText === null || nextText === undefined ? '' : String(nextText);
  if (el.textContent === str) return false;
  el.textContent = str;
  return true;
}

/**
 * Точечно обновляет атрибуты элемента только при изменении значения.
 * При null, undefined или false удаляет атрибут.
 */
export function patchElementAttrs(el, attrsMap) {
  if (!el || !attrsMap || typeof attrsMap !== 'object') return false;
  let changed = false;
  const keys = Object.keys(attrsMap);
  for (let i = 0; i < keys.length; i += 1) {
    const attrName = keys[i];
    const nextVal = attrsMap[attrName];
    if (nextVal === null || nextVal === undefined || nextVal === false) {
      if (typeof el.hasAttribute === 'function' && el.hasAttribute(attrName)) {
        el.removeAttribute(attrName);
        changed = true;
      }
    } else {
      const strVal = nextVal === true ? '' : String(nextVal);
      const curVal = typeof el.getAttribute === 'function' ? el.getAttribute(attrName) : null;
      if (curVal !== strVal) {
        if (typeof el.setAttribute === 'function') {
          el.setAttribute(attrName, strVal);
          changed = true;
        }
      }
    }
  }
  return changed;
}

/**
 * Возвращает диагностическую статистику планировщика отрисовки.
 */
export function getRenderSchedulerStats() {
  return {
    scheduledCount: _scheduledCount,
    executedCount: _executedCount,
    coalescedCount: _coalescedCount,
    pendingKeys: Array.from(_pendingRenders.keys())
  };
}
