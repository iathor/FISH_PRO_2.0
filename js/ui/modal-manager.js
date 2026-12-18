/**
 * Централизованный менеджер стека модальных окон, шторок и блокировки фонового скролла (Фаза 2, Пункт 2.3).
 */

export const KLEV_ACTIVE_OVERLAY_SELECTORS = [
  '#modalContainer.active',
  '#confirmDeleteModalContainer.active',
  '#geoConsentModalContainer.active',
  '#userAgreementModalContainer.active',
  '#fishLightboxContainer.active',
  '#klevCustomSelectBackdrop.active',
  '#klevCompactMenuBackdrop.active',
  '#circleLightbox.active',
  '.klev-modal-overlay.active',
  '#appModalBackdrop.open',
  '#appModalBackdrop.active',
  '#klevConfirmDeleteBackdrop.active',
  '#klevGeoConsentBackdrop.active',
  '#klevUserAgreementBackdrop.active',
  '#fishImageLightbox.open',
  '#fishImageLightbox.active',
  '#klevCustomSelectBackdrop.open',
  '#klevCompactMenuBackdrop.open'
];

export const KLEV_SCROLLABLE_INNER_SELECTOR = [
  '.modal-box',
  '.klev-select-sheet-list',
  '.klev-select-list',
  '#klevCompactMenuSheet',
  '.compact-menu-popover',
  '.klev-popover-menu',
  '.fish-modal-scroll',
  '#uaScrollTextContainer',
  '#favModalList',
  '.fish-lightbox-box'
].join(', ');

const _modalStack = [];
let _overlayLockBound = false;
let _overlayTouchMoveBound = false;
let _touchStartY = 0;
let _touchStartX = 0;

function _onOverlayTouchMove(e) {
  if (!isAnyOverlayCurrentlyOpen()) return;
  if (!e.touches || e.touches.length !== 1) return;

  const target = e.target && e.target.nodeType === 1 ? e.target : null;
  if (target && (target.tagName === 'INPUT' && target.type === 'range')) {
    return;
  }
  if (target && target.closest && target.closest('#klevHybridSosTrack')) {
    return;
  }

  const _dy = e.touches[0].clientY - _touchStartY;
  const _dx = e.touches[0].clientX - _touchStartX;
  void _dy;
  void _dx;

  let scrollEl = null;
  let insideDialogBox = false;
  let cur = target;
  while (cur && cur !== document.body && cur !== document.documentElement) {
    if (cur.matches && cur.matches(KLEV_SCROLLABLE_INNER_SELECTOR)) {
      insideDialogBox = true;
      if (cur.scrollHeight > cur.clientHeight + 2) {
        scrollEl = cur;
        break;
      }
    } else if (cur.scrollHeight > cur.clientHeight + 4 && typeof window.getComputedStyle === 'function') {
      const oy = window.getComputedStyle(cur).overflowY;
      if (oy === 'auto' || oy === 'scroll') {
        scrollEl = cur;
        insideDialogBox = true;
        break;
      }
    }
    cur = cur.parentElement;
  }

  if (scrollEl) {
    return;
  }

  if (!insideDialogBox) {
    if (e.cancelable) e.preventDefault();
  }
}

/**
 * Проверяет, открыта ли в данный момент хотя бы одна модалка, шторка или лайтбокс.
 */
function isOverlayNodeActuallyVisible(el) {
  if (!el) return false;
  if (el.style && (el.style.display === 'none' || el.style.visibility === 'hidden')) {
    if (el.classList && (el.classList.contains('active') || el.classList.contains('open'))) {
      el.classList.remove('active', 'open');
    }
    return false;
  }
  if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
    try {
      const cs = window.getComputedStyle(el);
      if (cs && (cs.display === 'none' || cs.visibility === 'hidden' || cs.pointerEvents === 'none')) {
        return false;
      }
    } catch (_e) {}
  }
  return true;
}

export function isAnyOverlayCurrentlyOpen() {
  if (_modalStack.length > 0 && typeof document === 'undefined') {
    return true;
  }
  if (typeof document === 'undefined') return false;
  try {
    const selStr = KLEV_ACTIVE_OVERLAY_SELECTORS.join(', ');
    if (typeof document.querySelectorAll === 'function') {
      const nodes = document.querySelectorAll(selStr);
      for (let i = 0; i < nodes.length; i += 1) {
        if (isOverlayNodeActuallyVisible(nodes[i])) {
          return true;
        }
      }
    } else if (typeof document.querySelector === 'function') {
      const single = document.querySelector(selStr);
      if (single && isOverlayNodeActuallyVisible(single)) {
        return true;
      }
    }
    const inlineOverlays = [
      document.getElementById ? document.getElementById('klevConfirmDeleteBackdrop') : null,
      document.getElementById ? document.getElementById('klevGeoConsentBackdrop') : null,
      document.getElementById ? document.getElementById('klevUserAgreementBackdrop') : null
    ];
    for (let i = 0; i < inlineOverlays.length; i += 1) {
      const el = inlineOverlays[i];
      if (el && el.style && el.style.display && el.style.display !== 'none' && isOverlayNodeActuallyVisible(el)) {
        return true;
      }
    }
  } catch (_e) {}
  return false;
}

/**
 * Синхронизирует класс klev-overlay-scroll-locked на html и body.
 */
export function syncGlobalOverlayScrollLock() {
  if (typeof document === 'undefined') return false;
  const locked = isAnyOverlayCurrentlyOpen();
  const root = document.documentElement;
  const body = document.body;
  if (root && root.classList && root.classList.contains('klev-overlay-scroll-locked') !== locked) {
    root.classList.toggle('klev-overlay-scroll-locked', locked);
  }
  if (body && body.classList && body.classList.contains('klev-overlay-scroll-locked') !== locked) {
    body.classList.toggle('klev-overlay-scroll-locked', locked);
  }
  if (!locked) {
    try {
      if (root && root.style && root.style.overflow === 'hidden') root.style.overflow = '';
      if (body && body.style && body.style.overflow === 'hidden') body.style.overflow = '';
    } catch (_e) {}
  }
  if (locked && !_overlayTouchMoveBound) {
    _overlayTouchMoveBound = true;
    document.addEventListener('touchmove', _onOverlayTouchMove, { passive: false });
  } else if (!locked && _overlayTouchMoveBound) {
    _overlayTouchMoveBound = false;
    document.removeEventListener('touchmove', _onOverlayTouchMove);
  }
  return locked;
}

/**
 * Добавляет или обновляет запись модального окна в стеке активных модалок.
 */
export function pushModalStack(id, options = {}) {
  const normId = String(id || '').trim();
  if (!normId) return _modalStack.length;
  const existingIdx = _modalStack.findIndex(item => item.id === normId);
  if (existingIdx !== -1) {
    _modalStack.splice(existingIdx, 1);
  }
  _modalStack.push({
    id: normId,
    onClose: options && typeof options.onClose === 'function' ? options.onClose : null,
    closeOnEscape: options && options.closeOnEscape !== undefined ? Boolean(options.closeOnEscape) : true,
    openedAt: Date.now()
  });
  syncGlobalOverlayScrollLock();
  return _modalStack.length;
}

/**
 * Удаляет модальное окно из стека по идентификатору.
 */
export function popModalStack(id) {
  const normId = String(id || '').trim();
  if (!normId) return false;
  const idx = _modalStack.findIndex(item => item.id === normId);
  if (idx === -1) {
    syncGlobalOverlayScrollLock();
    return false;
  }
  _modalStack.splice(idx, 1);
  syncGlobalOverlayScrollLock();
  return true;
}

/**
 * Закрывает верхнее модальное окно в стеке, если для него разрешено закрытие.
 */
export function closeTopModal() {
  if (_modalStack.length === 0) return false;
  const top = _modalStack[_modalStack.length - 1];
  if (!top) return false;
  _modalStack.pop();
  if (typeof top.onClose === 'function') {
    try {
      top.onClose();
    } catch (_e) {}
  }
  syncGlobalOverlayScrollLock();
  return true;
}

/**
 * Возвращает текущую глубину стека модальных окон.
 */
export function getModalStackDepth() {
  return _modalStack.length;
}

/**
 * Возвращает массив идентификаторов открытых модальных окон в порядке стека.
 */
export function getActiveModalIds() {
  return _modalStack.map(item => item.id);
}

/**
 * Возвращает диагностическую сводку менеджера модальных окон.
 */
export function getModalManagerDiagnostics() {
  return {
    stackDepth: _modalStack.length,
    activeModalIds: getActiveModalIds(),
    anyOverlayOpen: isAnyOverlayCurrentlyOpen(),
    overlayLockBound: _overlayLockBound
  };
}

/**
 * Идемпотентно привязывает глобальную блокировку прокрутки фона под оверлеями,
 * обработку клавиши Escape и MutationObserver синхронизации состояния.
 */
export function bindGlobalOverlayScrollLock() {
  if (typeof document === 'undefined' || typeof window === 'undefined') return false;
  window.__klevSyncOverlayScrollLock = syncGlobalOverlayScrollLock;
  if (_overlayLockBound || window.__KLEV_OVERLAY_SCROLL_LOCK_BOUND__) {
    _overlayLockBound = true;
    window.__KLEV_OVERLAY_SCROLL_LOCK_BOUND__ = true;
    return true;
  }
  _overlayLockBound = true;
  window.__KLEV_OVERLAY_SCROLL_LOCK_BOUND__ = true;

  document.addEventListener('touchstart', (e) => {
    if (!e.touches || e.touches.length !== 1) return;
    _touchStartY = e.touches[0].clientY;
    _touchStartX = e.touches[0].clientX;
  }, { passive: true });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (_modalStack.length > 0) {
      const top = _modalStack[_modalStack.length - 1];
      if (top && top.closeOnEscape !== false) {
        closeTopModal();
      }
    }
  });

  let _overlayRafId = 0;
  const scheduleOverlayScrollLockSync = () => {
    if (_overlayRafId) return;
    if (typeof requestAnimationFrame === 'function') {
      _overlayRafId = requestAnimationFrame(() => {
        _overlayRafId = 0;
        syncGlobalOverlayScrollLock();
      });
    } else {
      syncGlobalOverlayScrollLock();
    }
  };
  const setupOverlayMutationObserver = () => {
    if (!document.body || typeof MutationObserver === 'undefined') return;
    const observer = new MutationObserver(scheduleOverlayScrollLockSync);
    observer.observe(document.body, {
      childList: true,
      subtree: false
    });
    syncGlobalOverlayScrollLock();
  };

  if (document.body) {
    setupOverlayMutationObserver();
  } else {
    document.addEventListener('DOMContentLoaded', setupOverlayMutationObserver, { once: true });
  }
  return true;
}

bindGlobalOverlayScrollLock();
