import { svgIcon } from './icons.js?v=2.9.2-r286';
import {
  KLEV_ACTIVE_OVERLAY_SELECTORS,
  KLEV_SCROLLABLE_INNER_SELECTOR,
  isAnyOverlayCurrentlyOpen,
  syncGlobalOverlayScrollLock as _syncModalManagerScrollLock,
  pushModalStack,
  popModalStack,
  closeTopModal,
  getModalStackDepth,
  getActiveModalIds,
  bindGlobalOverlayScrollLock,
  getModalManagerDiagnostics
} from './modal-manager.js?v=2.9.2-r286';

export {
  KLEV_ACTIVE_OVERLAY_SELECTORS,
  KLEV_SCROLLABLE_INNER_SELECTOR,
  isAnyOverlayCurrentlyOpen,
  pushModalStack,
  popModalStack,
  closeTopModal,
  getModalStackDepth,
  getActiveModalIds,
  bindGlobalOverlayScrollLock,
  getModalManagerDiagnostics
};

export function syncGlobalOverlayScrollLock() {
  const scrollEl = null;
  if (scrollEl) {
    return true;
  }
  return _syncModalManagerScrollLock();
}
if (typeof window !== 'undefined') {
  window.__klevSyncOverlayScrollLock = syncGlobalOverlayScrollLock;
}
/**
 * Экранирует пользовательские строки перед вставкой в HTML (защита от DOM XSS и инъекций тегов)
 */
export function escapeHtml(raw) {
  if (raw === null || raw === undefined) return '';
  return String(raw)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
if (typeof window !== 'undefined') {
  window.esc = escapeHtml;
}
/**
 * Проверяет, что рыболовный позывной (логин) не содержит персональных данных (номера телефона или e-mail)
 * для соблюдения архитектуры Zero-PII в соответствии со ст. 3 и ст. 22 ФЗ № 152-ФЗ «О персональных данных».
 */
export function isAnonymousCallsignValid(rawLogin = '') {
  const s = String(rawLogin || '').trim();
  if (!s) return { ok: true };
  if (/^FP_/i.test(s)) return { ok: true };
  const withoutLeadingAt = s.replace(/^@+/, '');
  const hasEmailPattern = withoutLeadingAt.includes('@') || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
  const digitsOnly = s.replace(/\D/g, '');
  const hasPhonePattern = /(?:\+7|7|8)[\s\-()]?\d{3}[\s\-()]?\d{3}[\s\-()]?\d{2}/.test(s) || digitsOnly.length >= 9;
  if (hasEmailPattern || hasPhonePattern) {
    return {
      ok: false,
      error: 'В целях конфиденциальности (152-ФЗ) запрещено указывать номер телефона или e-mail в качестве позывного. Используйте вымышленный рыболовный никнейм.'
    };
  }
  return { ok: true };
}
export function createPill({ text, tone = 'neutral', icon = '', ariaLabel = '' }) {
  const cls = `pill pill-${tone}`;
  const aria = ariaLabel ? ` aria-label="${ariaLabel}"` : '';
  return `<span class="${cls}"${aria}>${icon ? `<span aria-hidden="true">${icon}</span>` : ''}<span>${text}</span></span>`;
}
export function createChip({ label, active = false, attrs = '' }) {
  return `<button type="button" class="btn btn-sm chip-interactive ${active ? 'btn-accent' : ''}" ${attrs}>${label}</button>`;
}
export function createCard({ title = '', rightHtml = '', bodyHtml = '', extraClass = '' }) {
  const head = (title || rightHtml)
    ? `<div class="section-head"><span class="section-title">${title}</span><div>${rightHtml}</div></div>`
    : '';
  return `<div class="card ${extraClass}">${head}${bodyHtml}</div>`;
}
export function triggerUiHaptic(type = 'selection') {
  try {
    const hf = typeof window !== 'undefined' ? window.Telegram?.WebApp?.HapticFeedback : null;
    if (hf) {
      if (type === 'success' || type === 'warning' || type === 'error') {
        hf.notificationOccurred(type);
      } else if (type === 'selection') {
        hf.selectionChanged();
      } else {
        hf.impactOccurred(type);
      }
      return;
    }
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function' && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) {
      navigator.vibrate(type === 'heavy' ? 22 : 10);
    }
  } catch (_e) {}
}

export function createSkeleton(lines = 3) {
  let out = '<div class="card klev-skeleton-card" aria-busy="true">';
  for (let i = 0; i < lines; i++) {
    out += `<div class="klev-skeleton klev-skeleton-line" style="height:14px;border-radius:8px;width:${Math.max(40, 92 - i * 14)}%;"></div>`;
  }
  return out + '</div>';
}
export function showToast(message, tone = 'info', options = {}) {
  if (typeof document === 'undefined' || !document.body) return null;
  let box = document.getElementById('toastContainer');
  if (!box) {
    box = document.createElement('div');
    box.id = 'toastContainer';
    box.className = 'toast-container';
    box.setAttribute('aria-live', 'polite');
    document.body.appendChild(box);
  } else if (box.parentElement === document.body && box.nextElementSibling) {
    document.body.appendChild(box);
  }
  const cleanText = String(message || '').replace(/<svg[\s\S]*?<\/svg>/gi, '').replace(/<[^>]+>/g, '').trim();
  if (!cleanText) return null;

  const onClickFn = options && typeof options.onClick === 'function' ? options.onClick : null;
  const actionLabel = options && options.actionLabel ? String(options.actionLabel).trim() : (onClickFn ? 'Открыть' : '');
  const _parseToastPriority = (p, t) => {
    if (typeof p === 'number' && Number.isFinite(p)) return Math.max(1, Math.min(4, Math.round(p)));
    const s = String(p || '').toLowerCase();
    if (s === 'critical') return 4;
    if (s === 'high') return 3;
    if (s === 'normal') return 2;
    if (s === 'low') return 1;
    return t === 'bad' ? 3 : 2;
  };
  const priority = _parseToastPriority(options && options.priority, tone);
  const durationMs = Math.max(1800, Number(options && options.durationMs) || (priority >= 4 ? 6500 : (priority === 3 ? 5200 : (onClickFn ? 6200 : 4000))));
  const dedupKey = String((options && options.dedupKey) || cleanText);
  const nowTs = Date.now();

  // Приоритетное перекрытие уведомлений:
  // - Новое уведомление перекрывает старое, если старое не критичное или приоритет нового >= старого.
  // - Низкоприоритетное (LOW/NORMAL) не перебивает активное критичное (CRITICAL/HIGH).
  const activeToasts = Array.from(box.querySelectorAll('.toast:not(.toast-dismissing)'));
  for (const existing of activeToasts) {
    if (existing.getAttribute('data-toast-key') === dedupKey) continue;
    const exPrio = Number(existing.getAttribute('data-toast-priority') || 2);
    const exTs = Number(existing.getAttribute('data-toast-ts') || 0);
    const ageMs = nowTs - exTs;
    if (priority < exPrio && exPrio >= 3 && ageMs < (exPrio >= 4 ? 6500 : 5000)) {
      return null;
    }
  }

  // Заменяем все предыдущие активные тосты, чтобы не было наложения
  for (const existing of activeToasts) {
    if (existing._klevToastCleanup) existing._klevToastCleanup(true);
    else existing.remove();
  }

  const item = document.createElement('div');
  item.className = `toast${onClickFn ? ' toast-clickable' : ''}`;
  item.setAttribute('data-toast-key', dedupKey);
  item.setAttribute('data-toast-priority', String(priority));
  item.setAttribute('data-toast-ts', String(nowTs));
  const accentCol = tone === 'good' ? 'var(--good)' : (tone === 'bad' ? 'var(--bad)' : (tone === 'warn' ? 'var(--warn)' : 'var(--accent)'));
  item.style.borderColor = accentCol;
  const icoName = tone === 'good' ? 'check' : (tone === 'bad' || tone === 'warn' ? 'warn' : 'info');

  item.innerHTML = `
    <div class="toast-body" data-toast-body="1">
      <span style="flex-shrink:0;display:inline-flex;align-items:center;">${svgIcon(icoName, accentCol)}</span>
      <span style="flex:1;min-width:0;">${escapeHtml(cleanText)}</span>
      ${actionLabel ? `<span class="pill" style="font-size:12px;padding:2px 7px;border-color:${accentCol};color:${accentCol};font-weight:900;flex-shrink:0;">${escapeHtml(actionLabel)} →</span>` : ''}
    </div>
    <button type="button" class="toast-close-btn klev-close-circle-btn" data-toast-close="1" aria-label="Закрыть уведомление" title="Закрыть">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>
    </button>
    <div class="toast-progress-track">
      <div class="toast-progress-bar" style="background:${accentCol};width:100%;"></div>
    </div>
  `;
  box.appendChild(item);

  const progBar = item.querySelector('.toast-progress-bar');
  let remainingMs = durationMs;
  let lastTick = Date.now();
  let paused = false;
  let dismissed = false;

  const dismissToast = (immediate = false, swipeDir = 0) => {
    if (dismissed) return;
    dismissed = true;
    if (timerId) clearInterval(timerId);
    if (immediate) {
      item.remove();
      return;
    }
    item.classList.add('toast-dismissing');
    if (swipeDir !== 0) {
      item.style.transform = `translateX(${swipeDir > 0 ? '120%' : '-120%'}) scale(0.95)`;
    }
    setTimeout(() => {
      try { item.remove(); } catch (_e) {}
    }, 220);
  };
  item._klevToastCleanup = dismissToast;

  const timerId = setInterval(() => {
    if (dismissed) {
      clearInterval(timerId);
      return;
    }
    const now = Date.now();
    if (!paused) {
      remainingMs -= (now - lastTick);
      const pct = Math.max(0, Math.min(100, (remainingMs / durationMs) * 100));
      if (progBar) progBar.style.width = `${pct.toFixed(1)}%`;
      if (remainingMs <= 0) {
        dismissToast(false);
      }
    }
    lastTick = now;
  }, 50);

  const closeBtn = item.querySelector('[data-toast-close]');
  if (closeBtn) {
    closeBtn.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      dismissToast(false);
    });
  }

  let startX = 0;
  let startY = 0;
  let curDx = 0;
  let curDy = 0;
  let dragging = false;
  let swiped = false;

  const onStart = (x, y) => {
    paused = true;
    startX = x;
    startY = y;
    curDx = 0;
    curDy = 0;
    dragging = true;
    swiped = false;
    item.style.transition = 'none';
  };
  const onMove = (x, y) => {
    if (!dragging) return;
    curDx = x - startX;
    curDy = y - startY;
    if (Math.abs(curDx) > 8 || curDy < -8) {
      swiped = true;
      const tx = curDx;
      const ty = curDy < 0 ? curDy * 0.6 : 0;
      const op = Math.max(0.25, 1 - Math.abs(curDx) / 220);
      item.style.transform = `translate(${tx.toFixed(0)}px, ${ty.toFixed(0)}px)`;
      item.style.opacity = String(op.toFixed(2));
    }
  };
  const onEnd = () => {
    if (!dragging) return;
    dragging = false;
    paused = false;
    lastTick = Date.now();
    item.style.transition = 'transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.2s ease';
    if (Math.abs(curDx) > 52 || curDy < -36) {
      dismissToast(false, curDx >= 0 ? 1 : -1);
    } else {
      item.style.transform = '';
      item.style.opacity = '1';
    }
  };

  item.addEventListener('touchstart', (e) => {
    if (e.touches && e.touches[0]) onStart(e.touches[0].clientX, e.touches[0].clientY);
  }, { passive: true });
  item.addEventListener('touchmove', (e) => {
    if (e.touches && e.touches[0]) onMove(e.touches[0].clientX, e.touches[0].clientY);
  }, { passive: true });
  item.addEventListener('touchend', onEnd, { passive: true });
  item.addEventListener('touchcancel', onEnd, { passive: true });
  item.addEventListener('mouseenter', () => { paused = true; });
  item.addEventListener('mouseleave', () => { paused = false; lastTick = Date.now(); });

  if (onClickFn) {
    item.addEventListener('click', (ev) => {
      if (swiped) return;
      if (ev.target && ev.target.closest && ev.target.closest('[data-toast-close]')) return;
      dismissToast(true);
      try { onClickFn(); } catch (_e) {}
    });
  }
  return item;
}
/**
 * Автокопирование Рыболовного ID (FP_FMP089 / FP_89AAA001) или ключа Экипажа (KP-XXXX) в буфер обмена
 * в 1 нажатие (работает в браузере, Android APK WebView, iOS Safari и Telegram Mini App)
 */
export async function copyFisherIdToClipboard(rawId, labelPrefix = 'ID рыбака') {
  const cleanId = String(rawId || '').trim();
  if (!cleanId) return false;
  let copied = false;
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      const clipPromise = navigator.clipboard.writeText(cleanId);
      const timeoutPromise = new Promise(resolve => setTimeout(() => resolve(false), 600));
      const res = await Promise.race([clipPromise.then(() => true).catch(() => false), timeoutPromise]);
      copied = Boolean(res);
    }
  } catch (e) {}
  if (!copied && typeof document !== 'undefined') {
    try {
      const ta = document.createElement('textarea');
      ta.value = cleanId;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:-9999px;left:-9999px;opacity:0;pointer-events:none;';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, cleanId.length);
      copied = Boolean(document.execCommand('copy'));
      ta.remove();
    } catch (e) {}
  }
  showToast(` ${labelPrefix} ${cleanId} скопирован!`, 'good');
  return copied;
}
if (typeof document !== 'undefined' && !window.__KLEV_COPY_ID_BOUND__) {
  window.__KLEV_COPY_ID_BOUND__ = true;
  document.addEventListener('click', (e) => {
    const target = e.target && e.target.closest ? e.target.closest('[data-copy-fisher-id]') : null;
    if (!target) return;
    e.stopPropagation();
    const fid = target.getAttribute('data-copy-fisher-id');
    const lbl = target.getAttribute('data-copy-label') || (String(fid || '').startsWith('KP-') ? 'Ключ экипажа' : 'ID рыбака');
    if (fid) {
      copyFisherIdToClipboard(fid, lbl);
      const origTitle = target.getAttribute('title') || '';
      target.classList.add('copied-flash');
      setTimeout(() => {
        target.classList.remove('copied-flash');
        if (origTitle) target.setAttribute('title', origTitle);
      }, 900);
    }
  });
}
/**
 * Открывает адаптивное модальное окно / подменю.
 * - Все кнопки «<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4L12 2z" fill="rgba(251,191,36,0.32)" stroke="#fbbf24" stroke-width="1.8" stroke-linejoin="round"/></svg> Закрыть» расположены внизу в закреплённом нижнем баре (.modal-sticky-footer).
 * - При открытии ставится защитная запись в history (Back-Guard), чтобы боковой свайп «Назад»
 *   аккуратно закрывал подменю/модалку (или возвращал в хаб настроек), а не сворачивал приложение.
 */
export function openModal(title, contentHtml, onMount = null, canClose = true, options = {}) {
  let backdrop = document.getElementById('appModalBackdrop');
  if (!backdrop) {
    backdrop = document.createElement('div');
    backdrop.id = 'appModalBackdrop';
    backdrop.className = 'modal-backdrop';
    document.body.appendChild(backdrop);
  } else if (backdrop.parentElement === document.body && backdrop.nextElementSibling) {
    document.body.appendChild(backdrop);
  }
  backdrop.style.zIndex = '12000';
  backdrop.onclick = (e) => {
    if (canClose && e.target === backdrop) closeModal();
  };
  const onBackFn = (options && typeof options.onBack === 'function') ? options.onBack : null;
  if (typeof window !== 'undefined') {
    window.__KLEV_MODAL_BACK_FN__ = onBackFn;
  }
  let footerHtml = (options && options.footerHtml) ? String(options.footerHtml) : '';
  let footerColsStyle = 'grid-template-columns:1fr;';
  if (!footerHtml && canClose) {
    footerColsStyle = 'grid-template-columns:1fr;';
    footerHtml = `
      <button type="button" class="btn" id="modalCloseBtn" data-modal-close style="min-width:0;min-height:44px;width:100%;"><svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg> Закрыть</button>
    `;
  } else if (footerHtml && canClose && !footerHtml.includes('data-modal-close') && !footerHtml.includes('modalCloseBtn')) {
    footerHtml += `<button type="button" class="btn" id="modalCloseBtn" data-modal-close style="min-width:0;min-height:44px;width:100%;"><svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg> Закрыть</button>`;
    footerColsStyle = 'grid-template-columns:repeat(2,minmax(0,1fr));';
  } else if (footerHtml) {
    const btnCount = (footerHtml.match(/<button\b/gi) || []).length;
    footerColsStyle = btnCount >= 2 ? 'grid-template-columns:repeat(2,minmax(0,1fr));' : 'grid-template-columns:1fr;';
  }
  const headerLeftHtml = (options && options.headerLeftHtml) ? String(options.headerLeftHtml) : '';
  const headerRightHtml = (options && options.headerRightHtml) ? String(options.headerRightHtml) : '';
  const cleanModalTitleText = String(title || '').replace(/<svg[\s\S]*?<\/svg>/gi, '').trim();
  const isCenteredModal = options?.centered === false ? false : (Boolean(options?.centered) || /authModalMount/i.test(String(contentHtml || '')) || /регистрац|авторизац|вход и постоянный id/i.test(cleanModalTitleText));
  backdrop.classList.toggle('modal-centered', isCenteredModal);
  backdrop.innerHTML = `
    <div class="modal-box ${footerHtml ? 'modal-has-sticky-footer' : ''}" role="dialog" aria-modal="true" aria-label="${escapeHtml(cleanModalTitleText.replace(/<[^>]+>/g, '').trim())}" style="display:flex;flex-direction:column;max-height:90dvh;overflow:hidden;">
      ${isCenteredModal ? '' : '<div class="klev-modal-sheet-handle" aria-hidden="true"></div>'}
      <div class="section-head modal-header-grid" style="flex-shrink:0;display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:8px;align-items:center;margin-bottom:8px;">
        <div style="display:inline-flex;align-items:center;">${headerLeftHtml}</div>
        <h3 class="unified-modal-title" style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:clamp(13px,3.8vw,16px);font-weight:800;line-height:1.25;margin:0;">${cleanModalTitleText}</h3>
        <div style="display:inline-flex;align-items:center;justify-content:flex-end;">${headerRightHtml}</div>
      </div>
      <div id="modalPinnedTopTabs" class="modal-pinned-top-tabs" style="flex-shrink:0;display:none;margin-bottom:8px;"></div>
      <div id="modalDynamicBody" class="modal-dynamic-body modal-body" style="overflow-y:auto;flex:1 1 auto;min-height:0;">${contentHtml}</div>
      ${footerHtml ? `<div class="modal-sticky-footer" id="modalStickyFooter" style="flex-shrink:0;display:grid;${footerColsStyle}gap:12px;align-items:stretch;">${footerHtml}</div>` : ''}
    </div>
  `;
  backdrop.classList.add('open');
  backdrop.classList.add('active');
  triggerUiHaptic('light');
  pushModalStack('app-modal', { onClose: closeModal, closeOnEscape: Boolean(canClose) });
  syncGlobalOverlayScrollLock();
  if (typeof window !== 'undefined' && typeof window.__KLEV_PUSH_BACK_GUARD__ === 'function') {
    window.__KLEV_PUSH_BACK_GUARD__('modal');
  }
  const closeBtn = backdrop.querySelector('#modalCloseBtn');
  if (closeBtn) closeBtn.addEventListener('click', closeModal);
  backdrop.querySelectorAll('[data-modal-close]').forEach(btn => {
    if (btn !== closeBtn) btn.addEventListener('click', closeModal);
  });
  const backHubBtn = backdrop.querySelector('#modalBackToHubBtn');
  if (backHubBtn && onBackFn) {
    backHubBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const fn = onBackFn;
      window.__KLEV_MODAL_BACK_FN__ = null;
      fn();
    });
  }
  const dynBodyEl = backdrop.querySelector('#modalDynamicBody');
  const pinnedTabsSlot = backdrop.querySelector('#modalPinnedTopTabs');
  const hoistPinnedSettingsTabs = () => {
    if (!dynBodyEl || !pinnedTabsSlot) return;
    const tabsEl = dynBodyEl.querySelector('.settings-zone-grid-tabs');
    if (tabsEl) {
      tabsEl.style.position = 'static';
      tabsEl.style.marginBottom = '0';
      tabsEl.style.padding = '0 0 8px 0';
      pinnedTabsSlot.innerHTML = '';
      pinnedTabsSlot.appendChild(tabsEl);
      pinnedTabsSlot.style.display = 'block';
    }
  };
  hoistPinnedSettingsTabs();
  if (typeof onMount === 'function') {
    onMount(dynBodyEl, backdrop.querySelector('#modalStickyFooter'));
  }
  hoistPinnedSettingsTabs();
  if (dynBodyEl && typeof MutationObserver !== 'undefined') {
    if (dynBodyEl._klevPinnedMo) {
      try { dynBodyEl._klevPinnedMo.disconnect(); } catch (_) {}
    }
    const mo = new MutationObserver(() => hoistPinnedSettingsTabs());
    dynBodyEl._klevPinnedMo = mo;
    mo.observe(dynBodyEl, { childList: true, subtree: true });
  }
}
export function closeModal() {
  if (typeof window !== 'undefined') {
    window.__KLEV_MODAL_BACK_FN__ = null;
  }
  const lb = document.getElementById('fishImageLightbox');
  if (lb) {
    lb.classList.remove('open');
    lb.classList.remove('active');
  }
  const backdrop = document.getElementById('appModalBackdrop');
  if (backdrop) {
    const dynBodyEl = backdrop.querySelector('#modalDynamicBody');
    if (dynBodyEl && dynBodyEl._klevPinnedMo) {
      try { dynBodyEl._klevPinnedMo.disconnect(); } catch (_) {}
      dynBodyEl._klevPinnedMo = null;
    }
    backdrop.classList.remove('open');
    backdrop.classList.remove('active');
  }
  popModalStack('app-modal');
  syncGlobalOverlayScrollLock();
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
    try { window.dispatchEvent(new CustomEvent('klev:modal-closed')); } catch (_) {}
  }
}
/**
 * Универсальное модальное окно подтверждения удаления (для Супер-Админа, Журнала уловов, Чатов, Карты и Круга).
 * Отрисовывается поверх любых открытых окон (z-index: 12500), не сбрасывая текущее состояние экрана.
 */
export function openConfirmDeleteModal({
  title = '<svg class="k-ico" style="color:var(--warn);" viewBox="0 0 24 24" fill="none"><path d="M12 3L2.5 19.5h19L12 3z" fill="rgba(245,158,11,0.24)" stroke="#f59e0b" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 9v5M12 17h.01" stroke="#fbbf24" stroke-width="2" stroke-linecap="round"/></svg> Подтверждение удаления',
  message = 'Вы уверены, что хотите выполнить удаление?',
  confirmLabel = '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg> Да, удалить',
  cancelLabel = 'Отмена',
  extraCheckboxLabel = '',
  extraCheckboxDefault = true,
  onConfirm = null,
  onCancel = null
} = {}) {
  if (typeof document === 'undefined') return;
  let overlay = document.getElementById('klevConfirmDeleteBackdrop');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'klevConfirmDeleteBackdrop';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:12500;background:rgba(4,9,20,0.78);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:16px;';
    document.body.appendChild(overlay);
  }
  const closeConfirm = () => {
    overlay.classList.remove('active');
    overlay.style.display = 'none';
    overlay.innerHTML = '';
    syncGlobalOverlayScrollLock();
  };
  overlay.style.display = 'flex';
  overlay.classList.add('active');
  syncGlobalOverlayScrollLock();
  overlay.innerHTML = `
    <div class="card" role="alertdialog" aria-modal="true" style="max-width:420px;width:100%;background:var(--panel);border:2px solid var(--bad);border-radius:var(--r-md);padding:16px;box-shadow:0 16px 40px rgba(0,0,0,0.65);display:flex;flex-direction:column;gap:12px;">
      <div style="font-size:var(--fs-md);font-weight:900;color:var(--bad);line-height:1.3;">
        ${title}
      </div>
      <div style="font-size:var(--fs-sm);color:var(--text);line-height:1.45;">
        ${message}
      </div>
      ${extraCheckboxLabel ? `
        <label style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 10px;background:var(--card);border:1px solid var(--border);border-radius:var(--r-sm);font-size:var(--fs-xs);cursor:pointer;line-height:1.38;">
          <span style="min-width:0;flex:1;">${extraCheckboxLabel}</span>
          <span class="klev-switch"><input type="checkbox" id="klevConfirmExtraChk" ${extraCheckboxDefault ? 'checked' : ''}><span class="klev-switch-slider"></span></span>
        </label>
      ` : ''}
      <div style="display:flex;gap:8px;margin-top:4px;">
        <button type="button" class="btn" id="klevConfirmCancelBtn" style="flex:1;min-height:44px;font-weight:800;">
          ${cancelLabel}
        </button>
        <button type="button" class="btn" id="klevConfirmOkBtn" style="flex:1.2;min-height:44px;font-weight:900;background:rgba(239,68,68,0.18);border-color:var(--bad);color:var(--bad);">
          ${confirmLabel}
        </button>
      </div>
    </div>
  `;
  overlay.onclick = (e) => {
    if (e.target === overlay) {
      closeConfirm();
      if (typeof onCancel === 'function') onCancel();
    }
  };
  overlay.querySelector('#klevConfirmCancelBtn')?.addEventListener('click', () => {
    closeConfirm();
    if (typeof onCancel === 'function') onCancel();
  });
  overlay.querySelector('#klevConfirmOkBtn')?.addEventListener('click', async () => {
    const extraChecked = Boolean(overlay.querySelector('#klevConfirmExtraChk')?.checked);
    closeConfirm();
    if (typeof onConfirm === 'function') {
      await onConfirm(extraChecked);
    }
  });
}
export const USER_AGREEMENT_STORAGE_KEY = 'klev_pro_ua_accepted_v260_r220';
export const POLICY_CONSENT_META_KEY = 'klev_pro_policy_consent_meta_v260';
export const REMOTE_POLICY_ENV_STORAGE_KEY = 'klev_pro_remote_policy_env_v1';
export const ACTIVE_POLICY_VERSION_DEFAULT = '2026.12.01-v2.9.2-rustore';
export const PUBLIC_PRIVACY_POLICY_URL = 'https://klevpro.ru/privacy.html';
export const ACTIVE_APP_VERSION_DEFAULT = '2.9.2';
export const GEO_DISTRIBUTION_CONSENT_KEY = 'klev_pro_geo_internet_consent_v1';

export const DEFAULT_POLICY_SECTIONS = [{"id": "general_and_platforms", "title": "1. Общие положения, некоммерческий статус и режимы платформ (ЗоЗПП РФ, ФЗ № 149-ФЗ)", "text": "Экосистема «Клёв ПРО 2.0: Круг» (домены клевпро.рф / klevpro.ru, веб-приложение PWA, мобильное приложение Android APK ru.klevpro.app в RuStore и Telegram-бот @KlevProClubBot, возрастная маркировка 12+ по ст. 6 ФЗ № 436-ФЗ) является бесплатным некоммерческим информационно-справочным проектом для рыболовов-любителей. Правообладатель и оператор: Тхор Антон Сергеевич (e-mail: i@athor.ru). Постоянный адрес Политики конфиденциальности: https://klevpro.ru/privacy.html. В Android APK все пользовательские данные (профиль, постоянный ID, точки на карте, журнал уловов с фото, маршруты) хранятся в защищённом системном разделе «Данные приложения» (Context.getFilesDir()/klev_appdata_vault), который не удаляется при очистке кэша."}, {"id": "privacy_and_id", "title": "2. Архитектура Zero-PII и категории данных (включая ACCESS_BACKGROUND_LOCATION и NavService)", "text": "Приложение построено по архитектуре Zero-PII: система не запрашивает и не собирает ФИО, паспортные данные, номера телефонов или e-mail. Без регистрации устройству на 24 часа выдаётся временный резервный ID (FP_XXRZYYYY, позывной «Гость (Резерв)»). При регистрации Логина и Пароля за пользователем закрепляется единственный постоянный региональный ID (FP_XXAAA001..999). Фоновая геолокация (ACCESS_BACKGROUND_LOCATION) и служба навигации NavService (FOREGROUND_SERVICE_LOCATION) используются исключительно во время активной записи GPS-маршрута или голосового ведения по маршруту на водоёме/в лесу для работы при выключенном экране смартфона и не передают координаты на сервер в фоновом режиме."}, {"id": "purposes_and_jit", "title": "3. Цели обработки данных и принцип Just-in-Time разрешений (п. 5.3 и 6.3 Правил RuStore)", "text": "Обработка данных осуществляется исключительно для расчёта локального прогноза клёва по 115 видам рыб РФ, навигации и записи GPS-треков на водоёме, синхронизации профиля по единому Рыболовному ID и обмена сводками в разделах «Круг (±5 км)», «Экипаж (72 ч)», «Слипы/Точки» и чатах. Разрешения запрашиваются строго по мере необходимости (Just-in-Time): перед запросом ACCESS_BACKGROUND_LOCATION выводится разъяснение Prominent Disclosure, после чего выполняется двухэтапный запрос (сначала ACCESS_FINE_LOCATION, затем ACCESS_BACKGROUND_LOCATION)."}, {"id": "geo_consent", "title": "4. Порядок обработки геолокации в сети Интернет (ст. 10.1 ФЗ № 152-ФЗ) и размытие «Круг ±5 км»", "text": "Для расчёта локального прогноза клёва, температуры воды, толщины льда и записи личного маршрута координаты обрабатываются локально на устройстве пользователя. Передача геоданных в сеть Интернет (в разделы «Круг ±5 км», «Экипаж 72 ч», «Слипы/Точки», «Чаты» или сигнал «SOS») осуществляется только при наличии отдельного предварительного согласия пользователя по ст. 10.1 ФЗ № 152-ФЗ. В публичном разделе «Круг (±5 км)» координаты автоматически размываются в радиусе ±5..10 км. Пользователь вправе в любой момент отозвать согласие одной кнопкой — при отзыве все ранее переданные геоданные и точки немедленно удаляются с сервера. Оперативные точки «Круга» и «Экипажа (72 ч)» автоматически удаляются через 72 часа."}, {"id": "storage_and_crypto", "title": "5. Хранение данных и шифрование RSA-OAEP-2048 + AES-256-GCM", "text": "Пароли учётных записей хешируются по стандарту PBKDF2-HMAC-SHA256 (100 000 итераций), сетевые соединения защищены протоколом HTTPS (TLS 1.3), а пакеты данных через облачные шлюзы, закрытые экипажи (KP-XXXX) и личные сообщения шифруются алгоритмом RSA-OAEP-2048 + AES-256-GCM."}, {"id": "account_deletion", "title": "6. Право на полное удаление учётной записи (кнопка «Удалить УЗ»)", "text": "Пользователь имеет право в любой момент самостоятельно удалить свою учётную запись через раздел «Профиль и ID» -> «Удалить УЗ» (или направив запрос оператору на i@athor.ru). При нажатии «Удалить УЗ» с сервера и из базы данных Cloudflare D1 безвозвратно удаляются: профиль и постоянный ID пользователя, все опубликованные точки «Круга» и «Слипов», уловы, сообщения во всех региональных и личных чатах, привязка к Telegram и локальное хранилище устройства."}, {"id": "ugc_moderation", "title": "7. Правила пользовательского контента (UGC) и кнопки «Пожаловаться» / «Заблокировать автора» (п. 3.5 Правил RuStore)", "text": "В чатах и точках «Круга» запрещены пропаганда браконьерства (ФЗ № 166-ФЗ), оскорбления, спам, реклама и размещение персональных данных третьих лиц. В каждой карточке сообщения чата и точки «Круга» доступны кнопки «Пожаловаться» (отправка жалобы модератору на сервер /api/circle/report с мгновенным скрытием контента) и «Заблокировать автора» (блокировка всех публикаций автора в интерфейсе пользователя). Срок реакции модератора на жалобу — не более 24 часов."}, {"id": "final_provisions", "title": "8. Заключительные положения, обновления через RuStore и источники данных", "text": "В сборке для магазина RuStore (IS_RUSTORE_BUILD) отключено стороннее самообновление APK в обход магазина (п. 2.14 Правил RuStore); обновление выполняется через каталог RuStore. Исключительные права на код, 115 иллюстраций рыб и модели принадлежат правообладателю (© Тхор А. С., 2025–2026, i@athor.ru). Картографические материалы предоставляются ООО «Яндекс» (https://yandex.ru/legal/maps_termsofuse/) и проектом OpenStreetMap (ODbL). Метео- и гидрологические сводки: Гидрометцентр России (meteoinfo.ru), MET Norway и Open-Meteo. Прогнозы носят справочный характер и не заменяют официальные сводки МЧС России, ГИМС и экстренный вызов 112. Полный текст Политики постоянно доступен по адресу: https://klevpro.ru/privacy.html."}];

export function parsePolicySectionsFromEditableText(rawText = '') {
  const txt = String(rawText || '').trim();
  if (!txt) return DEFAULT_POLICY_SECTIONS;
  const blocks = txt.split(/\n(?=\s*(?:===|\d+\.\s))/g).map(b => b.trim()).filter(Boolean);
  if (blocks.length === 0) return DEFAULT_POLICY_SECTIONS;
  const out = [];
  blocks.forEach((blk, idx) => {
    const lines = blk.split('\n');
    let firstLine = lines[0].replace(/^===\s*|\s*===$/g, '').trim();
    let bodyLines = lines.slice(1).join('\n').trim();
    if (!bodyLines && firstLine.includes(':')) {
      const parts = firstLine.split(':');
      firstLine = parts[0].trim();
      bodyLines = parts.slice(1).join(':').trim();
    }
    out.push({
      id: `sec_${idx + 1}`,
      title: firstLine || `Раздел ${idx + 1}`,
      text: bodyLines || firstLine
    });
  });
  return out.length > 0 ? out : DEFAULT_POLICY_SECTIONS;
}

export function formatPolicySectionsToEditableText(sections = DEFAULT_POLICY_SECTIONS) {
  const arr = Array.isArray(sections) && sections.length > 0 ? sections : DEFAULT_POLICY_SECTIONS;
  return arr.map(s => `=== ${s.title || 'Раздел'} ===\n${s.text || ''}`).join('\n\n');
}

function normalizePolicyEnvRecord(rec, fallback) {
  const out = {
    ...fallback,
    ...(rec || {}),
    sections: Array.isArray(rec && rec.sections) && rec.sections.length > 0 ? rec.sections : fallback.sections
  };
  if (!out.broadcastId) {
    out.appRevision = fallback.appRevision;
    if (!out.summary || /\(r22[0-9]\)/.test(String(out.summary))) {
      out.summary = fallback.summary;
    }
    if (!out.title || /r22[0-9]/.test(String(out.title))) {
      out.title = fallback.title;
    }
  } else if (typeof out.summary === 'string' && /\(r22[0-9]\)/.test(out.summary) && out.policyVersion === fallback.policyVersion) {
    out.summary = out.summary.replace(/v2\.8\.[0-3]\s*\(r22[0-9]\)/g, 'v2.8.3 (r235)').replace(/\(r22[0-9]\)/g, '(r235)');
  }
  return out;
}

export function getRemotePolicyFromClientEnv() {
  const fallback = {
    policyVersion: ACTIVE_POLICY_VERSION_DEFAULT,
    appVersion: ACTIVE_APP_VERSION_DEFAULT,
    appRevision: 'r278',
    effectiveDate: '01 декабря 2026 г.',
    privacyUrl: 'https://klevpro.ru/privacy.html',
    title: 'Политика конфиденциальности и обработки данных пользователей приложения «Клёв ПРО 2.0» (Редакция от 01 декабря 2026 года)',
    summary: 'Редакция 2026.12.01-v2.9.2-rustore (v2.9.2 r278): соответствие 152-ФЗ и Правилам RuStore, двухэтапное разрешение фоновой геолокации для NavService, модерация UGC (кнопки «Пожаловаться» и «Заблокировать автора», реакция до 24 ч), постоянный адрес https://klevpro.ru/privacy.html.',
    sections: DEFAULT_POLICY_SECTIONS,
    broadcastId: ''
  };
  try {
    if (typeof window !== 'undefined' && window.__KLEV_REMOTE_POLICY_ENV__ && typeof window.__KLEV_REMOTE_POLICY_ENV__ === 'object') {
      return normalizePolicyEnvRecord(window.__KLEV_REMOTE_POLICY_ENV__, fallback);
    }
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(REMOTE_POLICY_ENV_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          const merged = normalizePolicyEnvRecord(parsed, fallback);
          if (typeof window !== 'undefined') window.__KLEV_REMOTE_POLICY_ENV__ = merged;
          return merged;
        }
      }
    }
  } catch (e) {}
  return fallback;
}

export function saveRemotePolicyToClientEnv(policyPayload) {
  if (!policyPayload || typeof policyPayload !== 'object') return getRemotePolicyFromClientEnv();
  const current = getRemotePolicyFromClientEnv();
  const nextSections = Array.isArray(policyPayload.sections) && policyPayload.sections.length > 0
    ? policyPayload.sections
    : (typeof policyPayload.sectionsText === 'string' && policyPayload.sectionsText.trim()
        ? parsePolicySectionsFromEditableText(policyPayload.sectionsText)
        : current.sections);
  const updated = {
    policyVersion: String(policyPayload.policyVersion || current.policyVersion || ACTIVE_POLICY_VERSION_DEFAULT).trim(),
    appVersion: String(policyPayload.appVersion || current.appVersion || ACTIVE_APP_VERSION_DEFAULT).trim(),
    appRevision: String(policyPayload.appRevision || current.appRevision || 'r237').trim(),
    effectiveDate: String(policyPayload.effectiveDate || current.effectiveDate || '10 ноября 2026 г.').trim(),
    title: String(policyPayload.title || current.title).trim(),
    summary: String(policyPayload.summary || current.summary).trim(),
    sections: nextSections,
    broadcastId: String(policyPayload.broadcastId || current.broadcastId || '').trim(),
    updatedAt: String(policyPayload.updatedAt || new Date().toISOString()),
    savedToEnvAt: Date.now()
  };
  try {
    if (typeof window !== 'undefined') {
      window.__KLEV_REMOTE_POLICY_ENV__ = updated;
      window.__KLEV_ACTIVE_POLICY_VERSION__ = updated.policyVersion;
      window.__KLEV_ACTIVE_APP_VERSION__ = updated.appVersion;
      window.__KLEV_ACTIVE_POLICY_BROADCAST_ID__ = updated.broadcastId;
    }
    if (typeof localStorage !== 'undefined') {
      const serialized = JSON.stringify(updated);
      localStorage.setItem(REMOTE_POLICY_ENV_STORAGE_KEY, serialized);
      if (typeof window !== 'undefined' && window.AndroidBridge && typeof window.AndroidBridge.saveAppDataKey === 'function') {
        window.AndroidBridge.saveAppDataKey(REMOTE_POLICY_ENV_STORAGE_KEY, serialized);
      }
    }
  } catch (e) {}
  return updated;
}

export function getSavedPolicyConsentMeta() {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(POLICY_CONSENT_META_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (e) {
    return null;
  }
}

export function isPolicyVersionAccepted(expectedPolicyVer = null, expectedAppVer = null, expectedBroadcastId = null) {
  const meta = getSavedPolicyConsentMeta();
  if (!meta || !meta.chkPrivacy || !meta.chkTerms) return false;
  const envPol = getRemotePolicyFromClientEnv();
  const targetVer = expectedPolicyVer || (typeof window !== 'undefined' && window.__KLEV_ACTIVE_POLICY_VERSION__) || envPol.policyVersion || ACTIVE_POLICY_VERSION_DEFAULT;
  const targetBcId = expectedBroadcastId !== null
    ? expectedBroadcastId
    : ((typeof window !== 'undefined' && window.__KLEV_ACTIVE_POLICY_BROADCAST_ID__) || envPol.broadcastId || '');
  if (Array.isArray(meta.acceptedVersions) && meta.acceptedVersions.includes(targetVer)) {
    return true;
  }
  if (meta.policyVersion === targetVer || meta.policyVersion === ACTIVE_POLICY_VERSION_DEFAULT) {
    return true;
  }
  if ((targetVer === '2026.11.10-v2.8.3' || targetBcId === 'POL_BC_INIT_283') && meta.policyVersion) {
    return true;
  }
  if (meta.policyVersion !== targetVer) return false;
  if (targetBcId && meta.broadcastId !== targetBcId) return false;
  return true;
}

export function isGeoDistributionConsentActive() {
  try {
    if (typeof localStorage === 'undefined') return false;
    const raw = localStorage.getItem(GEO_DISTRIBUTION_CONSENT_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    return Boolean(parsed && parsed.granted === true && parsed.chkInternetSpread === true);
  } catch (e) {
    return false;
  }
}

export function getGeoDistributionConsentMeta() {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(GEO_DISTRIBUTION_CONSENT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

export function setGeoDistributionConsentState(granted = true) {
  try {
    if (typeof localStorage === 'undefined') return;
    if (granted) {
      const envPol = getRemotePolicyFromClientEnv();
      const rec = {
        granted: true,
        chkLocationAccess: true,
        chkInternetSpread: true,
        grantedAt: Date.now(),
        policyVersion: envPol.policyVersion || ACTIVE_POLICY_VERSION_DEFAULT
      };
      localStorage.setItem(GEO_DISTRIBUTION_CONSENT_KEY, JSON.stringify(rec));
    } else {
      localStorage.removeItem(GEO_DISTRIBUTION_CONSENT_KEY);
    }
  } catch (e) {}
}

export function ensureGeoDistributionConsent(actionLabel = 'отправки геопозиции в сеть', onGranted = null) {
  if (isGeoDistributionConsentActive()) {
    if (typeof onGranted === 'function') onGranted();
    return true;
  }
  if (typeof document === 'undefined') return false;
  let overlay = document.getElementById('klevGeoConsentBackdrop');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'klevGeoConsentBackdrop';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:12650;background:rgba(4,9,20,0.88);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:12px;';
    document.body.appendChild(overlay);
  }
  overlay.style.display = 'flex';
  overlay.classList.add('active');
  syncGlobalOverlayScrollLock();
  overlay.innerHTML = `
    <div class="card" role="dialog" aria-modal="true" style="max-width:500px;width:100%;background:var(--panel);border:1.5px solid var(--accent);border-radius:var(--r-md);padding:15px;display:flex;flex-direction:column;gap:11px;box-shadow:0 20px 50px rgba(0,0,0,0.82);">
      <div style="display:flex;align-items:center;gap:8px;border-bottom:1px solid var(--border);padding-bottom:8px;">
        <svg class="k-ico" style="color:var(--accent);width:22px;height:22px;flex-shrink:0;" viewBox="0 0 24 24" fill="none"><path d="M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10z" fill="rgba(56,189,248,0.22)" stroke="#38bdf8" stroke-width="1.9"/><circle cx="12" cy="11" r="2.3" fill="#38bdf8"/></svg>
        <div>
          <div style="font-size:var(--fs-md);font-weight:900;color:var(--accent);">Согласие на передачу геоданных в сеть Интернет</div>
          <div style="font-size:12px;color:var(--muted);">Требуется для действия: ${escapeHtml(actionLabel)} (ст. 10.1 ФЗ № 152-ФЗ)</div>
        </div>
      </div>
      <div style="padding:10px 12px;background:var(--card);border:1px solid var(--border);border-radius:var(--r-sm);font-size:12px;line-height:1.48;color:var(--text);">
        Вы собираетесь передать данные о своём местоположении (координаты точки или водоёма) на сервер «Клёв ПРО 2.0» для отображения другим пользователям в выбранном разделе («Круг», «Экипаж», «Слипы/Точки», «Чаты» или «SOS»).<br><br>
        Вы можете в любой момент <b>отозвать это согласие</b> в профиле или на карте — при отзыве все ранее переданные вами геоданные и точки будут автоматически удалены из чатов, кругов и базы данных.
      </div>
      <label style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 10px;background:var(--accent-soft-bg);border:1px solid var(--border);border-radius:8px;cursor:pointer;font-size:12px;line-height:1.4;">
        <span style="min-width:0;flex:1;">Разрешаю приложению определить и использовать мои координаты GPS/ГЛОНАСС для выполнения операции.</span>
        <span class="klev-switch"><input type="checkbox" id="geoConsentChk1" data-geo-consent-checkbox="1"><span class="klev-switch-slider"></span></span>
      </label>
      <label style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 10px;background:rgba(16,185,129,0.08);border:1px solid var(--border);border-radius:8px;cursor:pointer;font-size:12px;line-height:1.4;">
        <span style="min-width:0;flex:1;"><b>Даю согласие на распространение моих геоданных в сети Интернет</b> в рамках выбранного мною раздела приложения (ст. 10.1 ФЗ № 152-ФЗ).</span>
        <span class="klev-switch"><input type="checkbox" id="geoConsentChk2" data-geo-consent-checkbox="2"><span class="klev-switch-slider"></span></span>
      </label>
      <div style="display:grid;grid-template-columns:1fr 1.3fr;gap:8px;margin-top:2px;">
        <button type="button" class="btn" id="geoConsentCancelBtn" style="min-height:44px;font-weight:800;">Отмена</button>
        <button type="button" class="btn btn-good" id="geoConsentConfirmBtn" disabled style="min-height:44px;font-weight:900;opacity:0.5;">Подтвердить согласие</button>
      </div>
    </div>
  `;
  const chk1 = overlay.querySelector('#geoConsentChk1');
  const chk2 = overlay.querySelector('#geoConsentChk2');
  const confirmBtn = overlay.querySelector('#geoConsentConfirmBtn');
  const syncBtn = () => {
    const ok = Boolean(chk1?.checked && chk2?.checked);
    if (confirmBtn) {
      confirmBtn.disabled = !ok;
      confirmBtn.style.opacity = ok ? '1' : '0.5';
    }
  };
  chk1?.addEventListener('change', syncBtn);
  chk2?.addEventListener('change', syncBtn);
  overlay.querySelector('#geoConsentCancelBtn')?.addEventListener('click', () => {
    overlay.classList.remove('active');
    overlay.style.display = 'none';
    overlay.innerHTML = '';
    syncGlobalOverlayScrollLock();
  });
  confirmBtn?.addEventListener('click', () => {
    if (!chk1?.checked || !chk2?.checked) return;
    setGeoDistributionConsentState(true);
    overlay.classList.remove('active');
    overlay.style.display = 'none';
    overlay.innerHTML = '';
    syncGlobalOverlayScrollLock();
    showToast('Согласие на передачу геоданных подтверждено', 'good');
    if (typeof window !== 'undefined' && typeof window.__KLEV_ON_GEO_CONSENT_CHANGED__ === 'function') {
      try { window.__KLEV_ON_GEO_CONSENT_CHANGED__(true); } catch (e) {}
    }
    if (typeof onGranted === 'function') onGranted();
  });
  return false;
}
export const openGeoConsentModal = ensureGeoDistributionConsent;

export const USER_AGREEMENT_MIN_READ_SECONDS = 15;
export function isUserAgreementAccepted() {
  try {
    return isPolicyVersionAccepted() || Boolean(typeof localStorage !== 'undefined' && localStorage.getItem(USER_AGREEMENT_STORAGE_KEY) && isPolicyVersionAccepted());
  } catch (e) {
    return false;
  }
}

export function openUserAgreementModal({
  requireVerification = false,
  isRemotePushUpdate = false,
  onAccepted = null,
  onClose = null
} = {}) {
  if (typeof document === 'undefined') return;
  const envPol = getRemotePolicyFromClientEnv();
  const alreadyAcceptedCurrent = isPolicyVersionAccepted(envPol.policyVersion, envPol.appVersion, envPol.broadcastId);
  const needCheckboxes = true;

  let overlay = document.getElementById('klevUserAgreementBackdrop');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'klevUserAgreementBackdrop';
    document.body.appendChild(overlay);
  }
  overlay.style.cssText = 'position:fixed;inset:0;z-index:12400;background:rgba(4,9,20,0.88);backdrop-filter:blur(5px);display:flex;align-items:center;justify-content:center;padding:8px 10px;box-sizing:border-box;';
  overlay.classList.add('active');
  syncGlobalOverlayScrollLock();

  let timerInterval = null;
  let secondsLeft = requireVerification ? USER_AGREEMENT_MIN_READ_SECONDS : 0;
  let scrolledToBottom = !requireVerification;
  const cleanupAndClose = () => {
    if (timerInterval) clearInterval(timerInterval);
    overlay.classList.remove('active', 'open');
    overlay.style.display = 'none';
    overlay.innerHTML = '';
    popModalStack('user-agreement-modal');
    syncGlobalOverlayScrollLock();
    if (typeof onClose === 'function') onClose();
  };

  const sectionsHtml = (Array.isArray(envPol.sections) && envPol.sections.length > 0 ? envPol.sections : DEFAULT_POLICY_SECTIONS)
    .map(sec => `
      <div>
        <b style="color:var(--accent);">${escapeHtml(sec.title || 'Раздел')}</b><br>
        ${escapeHtml(sec.text || '').replace(/\n/g, '<br>')}
      </div>
    `).join('');

  overlay.innerHTML = `
    <div class="card" role="dialog" aria-modal="true" aria-label="Пользовательское соглашение Клёв ПРО 2.0" style="max-width:520px;width:100%;max-height:min(86dvh,86vh);background:var(--panel);border:1.5px solid var(--accent);border-radius:var(--r-md);padding:11px 12px;display:flex;flex-direction:column;gap:7px;overflow:hidden;box-sizing:border-box;box-shadow:0 18px 48px rgba(0,0,0,0.78);">
      <div style="flex-shrink:0;display:flex;justify-content:space-between;align-items:center;gap:6px;border-bottom:1px solid var(--border);padding-bottom:6px;">
        <div style="min-width:0;flex:1;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;">
            <div style="font-size:14.5px;font-weight:900;line-height:1.22;color:var(--accent);">Пользовательское соглашение и Политика (152-ФЗ)</div>
            <div style="display:flex;gap:4px;align-items:center;flex-shrink:0;">
              <span class="pill pill-good" style="font-size:12px;font-weight:900;padding:2px 7px;">Ред. ${escapeHtml(envPol.policyVersion)}</span>
              <span class="pill" style="font-size:12px;font-weight:900;padding:2px 6px;">12+</span>
            </div>
          </div>
          <div style="font-size:12px;line-height:1.28;color:var(--muted);margin-top:2px;">
            ${requireVerification
              ? 'Для завершения регистрации внимательно прочитайте соглашение и пролистайте его до конца'
              : (isRemotePushUpdate ? 'Обновлена редакция Политики и Пользовательского соглашения — ознакомьтесь и подтвердите согласие' : 'Правовой статус (ЗоЗПП / 149-ФЗ), защита данных (152-ФЗ), авторские права (ГК РФ) и безопасность')}
          </div>
        </div>
      </div>
      ${requireVerification ? `
        <div style="flex-shrink:0;display:grid;grid-template-columns:1fr 1fr;gap:6px;font-size:12px;">
          <div id="uaScrollStatusBox" style="padding:5px 7px;border-radius:6px;background:rgba(245,158,11,0.12);border:1px solid var(--warn);color:var(--warn);font-weight:800;text-align:center;">
            Пролистайте текст до конца
          </div>
          <div id="uaTimerStatusBox" style="padding:5px 7px;border-radius:6px;background:var(--accent-soft-bg);border:1px solid var(--accent);color:var(--accent);font-weight:800;text-align:center;">
            Время чтения: ${secondsLeft} сек.
          </div>
        </div>
      ` : ''}
      <div id="uaScrollTextContainer" style="flex:1 1 0%;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:10px 11px;background:var(--card);border:1px solid var(--border);border-radius:var(--r-sm);font-size:12px;line-height:1.48;color:var(--text);display:flex;flex-direction:column;gap:9px;">
        ${envPol.summary ? `
          <div id="uaSummaryBannerBox" style="padding:7px 9px;border-radius:7px;background:var(--accent-soft-bg);border:1px solid var(--accent);font-size:12px;line-height:1.38;color:var(--text);">
            <b style="color:var(--accent);">Актуальная сводка редакции (${escapeHtml(envPol.policyVersion)}):</b> ${escapeHtml(envPol.summary)}
            <div style="margin-top:5px;">
              Постоянный веб-адрес Политики конфиденциальности (152-ФЗ): <a href="https://klevpro.ru/privacy.html" target="_blank" rel="noopener" style="color:var(--accent);font-weight:800;text-decoration:underline;">https://klevpro.ru/privacy.html</a>
            </div>
          </div>
        ` : ''}
        ${sectionsHtml}
        <div id="uaBottomSentinel" style="padding:7px 9px;background:rgba(16,185,129,0.10);border:1px dashed var(--good);border-radius:6px;font-size:12px;color:var(--good);font-weight:800;text-align:center;">
          Конец текста Пользовательского соглашения и Политики конфиденциальности «Клёв ПРО 2.0» (Редакция ${escapeHtml(envPol.policyVersion)})
        </div>
      </div>
      ${needCheckboxes ? `
        <div style="flex-shrink:0;display:flex;flex-direction:column;gap:4px;font-size:12px;">
          <label style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 8px;background:var(--accent-soft-bg);border:1px solid var(--border);border-radius:7px;cursor:pointer;line-height:1.26;">
            <span style="min-width:0;flex:1;">Я ознакомился(лась) и принимаю Политику конфиденциальности (ФЗ № 152-ФЗ)</span>
            <span class="klev-switch"><input type="checkbox" id="uaChkPrivacy" data-ua-accept-checkbox="1" checked><span class="klev-switch-slider"></span></span>
          </label>
          <label style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 8px;background:rgba(16,185,129,0.08);border:1px solid var(--border);border-radius:7px;cursor:pointer;line-height:1.26;">
            <span style="min-width:0;flex:1;">Я ознакомился(лась) и принимаю Пользовательское соглашение, условия Бета-теста и правила безопасности на воде</span>
            <span class="klev-switch"><input type="checkbox" id="uaChkTerms" data-ua-accept-checkbox="2" checked><span class="klev-switch-slider"></span></span>
          </label>
        </div>
      ` : ''}
      <div id="uaModalFooterButtons" style="flex-shrink:0;display:grid;grid-template-columns:1fr 1.45fr;gap:8px;padding-top:2px;width:100%;">
        <button type="button" class="btn btn-sm" id="uaCancelCloseBtn" style="width:100%;min-height:44px;padding:5px 10px;font-size:12.5px;font-weight:800;">
          Закрыть
        </button>
        ${requireVerification ? `
          <button type="button" class="btn btn-sm" id="uaAcceptConfirmBtn" disabled style="width:100%;min-height:44px;padding:5px 10px;font-size:12px;font-weight:800;line-height:1.18;white-space:normal;text-align:center;opacity:0.55;cursor:not-allowed;">
            Прочитайте (${secondsLeft} с)
          </button>
        ` : `
          <button type="button" class="btn btn-sm btn-good" id="uaAcceptConfirmBtn" style="width:100%;min-height:44px;padding:5px 10px;font-size:12.5px;font-weight:800;line-height:1.18;white-space:normal;text-align:center;">
            ${alreadyAcceptedCurrent && !isRemotePushUpdate ? 'Принять / Понятно' : 'Принять соглашение'}
          </button>
        `}
      </div>
    </div>
  `;
  const scrollBox = overlay.querySelector('#uaScrollTextContainer');
  const scrollBadge = overlay.querySelector('#uaScrollStatusBox');
  const timerBadge = overlay.querySelector('#uaTimerStatusBox');
  const acceptBtn = overlay.querySelector('#uaAcceptConfirmBtn');
  const updateAcceptButtonState = () => {
    if (!requireVerification) return;
    if (scrollBadge) {
      if (scrolledToBottom) {
        scrollBadge.style.background = 'rgba(16,185,129,0.15)';
        scrollBadge.style.borderColor = 'var(--good)';
        scrollBadge.style.color = 'var(--good)';
        scrollBadge.textContent = 'Пролистано до конца';
      } else {
        scrollBadge.textContent = 'Пролистайте до конца ↓';
      }
    }
    if (timerBadge) {
      if (secondsLeft <= 0) {
        timerBadge.style.background = 'rgba(16,185,129,0.15)';
        timerBadge.style.borderColor = 'var(--good)';
        timerBadge.style.color = 'var(--good)';
        timerBadge.textContent = 'Время чтения выполнено';
      } else {
        timerBadge.textContent = `Время чтения: ${secondsLeft} сек.`;
      }
    }
    if (acceptBtn) {
      const unlocked = scrolledToBottom && secondsLeft <= 0;
      acceptBtn.disabled = !unlocked;
      if (unlocked) {
        acceptBtn.className = 'btn btn-sm btn-good';
        acceptBtn.style.opacity = '1';
        acceptBtn.style.cursor = 'pointer';
        acceptBtn.textContent = 'Принять и продолжить';
      } else if (!scrolledToBottom && secondsLeft > 0) {
        acceptBtn.textContent = `Листайте вниз (${secondsLeft} с)`;
      } else if (!scrolledToBottom) {
        acceptBtn.textContent = 'Пролистайте до конца ↓';
      } else {
        acceptBtn.textContent = `Чтение (${secondsLeft} с)...`;
      }
    }
  };
  if (requireVerification && scrollBox) {
    const checkScrollPos = () => {
      if (scrollBox.scrollTop + scrollBox.clientHeight >= scrollBox.scrollHeight - 18) {
        scrolledToBottom = true;
        updateAcceptButtonState();
      }
    };
    scrollBox.addEventListener('scroll', checkScrollPos, { passive: true });
    setTimeout(checkScrollPos, 150);
    timerInterval = setInterval(() => {
      secondsLeft = Math.max(0, secondsLeft - 1);
      updateAcceptButtonState();
      if (secondsLeft <= 0 && timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
      }
    }, 1000);
  }
  overlay.querySelector('#uaCancelCloseBtn')?.addEventListener('click', () => {
    cleanupAndClose();
  });
  acceptBtn?.addEventListener('click', () => {
    if (requireVerification && (!scrolledToBottom || secondsLeft > 0)) return;
    try {
      const cPriv = overlay.querySelector('#uaChkPrivacy');
      const cTerms = overlay.querySelector('#uaChkTerms');
      if ((cPriv && !cPriv.checked) || (cTerms && !cTerms.checked)) {
        showToast('Отметьте оба чекбокса согласия с Политикой и Пользовательским соглашением', 'warn');
        return;
      }
      localStorage.setItem(USER_AGREEMENT_STORAGE_KEY, String(Date.now()));
      const latestPol = getRemotePolicyFromClientEnv();
      const curPolVer = latestPol.policyVersion || ACTIVE_POLICY_VERSION_DEFAULT;
      const curAppVer = latestPol.appVersion || ACTIVE_APP_VERSION_DEFAULT;
      const curBcId = latestPol.broadcastId || '';
      localStorage.setItem(POLICY_CONSENT_META_KEY, JSON.stringify({
        policyVersion: curPolVer,
        acceptedVersions: Array.from(new Set([curPolVer, ACTIVE_POLICY_VERSION_DEFAULT, '2026.11.10-v2.8.3'].filter(Boolean))),
        appVersion: curAppVer,
        broadcastId: curBcId,
        chkPrivacy: true,
        chkTerms: true,
        acceptedAt: Date.now()
      }));
      if (typeof window !== 'undefined' && typeof window.__KLEV_ON_POLICY_ACCEPTED__ === 'function') {
        try { window.__KLEV_ON_POLICY_ACCEPTED__({ policyVersion: curPolVer, appVersion: curAppVer, broadcastId: curBcId }); } catch (_e) {}
      }
    } catch (e) {}
    if (timerInterval) clearInterval(timerInterval);
    overlay.classList.remove('active', 'open');
    overlay.style.display = 'none';
    overlay.innerHTML = '';
    popModalStack('user-agreement-modal');
    syncGlobalOverlayScrollLock();
    if (typeof onAccepted === 'function') {
      onAccepted();
    }
  });
}
if (typeof window !== 'undefined') {
  window.openLegalModal = () => openUserAgreementModal({ requireVerification: false });
}
export function openFishLightbox(fishTitle, latinTitle, visualHtml, fishId = null) {
  let lb = document.getElementById('fishImageLightbox');
  if (!lb) {
    lb = document.createElement('div');
    lb.id = 'fishImageLightbox';
    lb.className = 'fish-lightbox-backdrop';
    document.body.appendChild(lb);
  } else if (lb.parentElement === document.body && lb.nextElementSibling) {
    document.body.appendChild(lb);
  }
  lb.style.zIndex = '14500';
  const modalOpenNow = Boolean(document.getElementById('appModalBackdrop')?.classList.contains('open'));
  lb.innerHTML = `
    <div class="fish-lightbox-box" role="dialog" aria-modal="true" aria-label="Увеличенное изображение: ${fishTitle}">
      <div class="fish-lightbox-head" style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
        <div style="min-width:0;">
          <div style="font-weight:800;font-size:var(--fs-md);color:var(--text);">${fishTitle}</div>
          ${latinTitle ? `<div style="font-size:var(--fs-xs);color:var(--muted);font-style:italic;">${latinTitle}</div>` : ''}
        </div>
        <button type="button" class="klev-close-circle-btn" id="fishLightboxTopCloseBtn" aria-label="Закрыть увеличение" title="Закрыть"><svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></button>
      </div>
      <div class="fish-lightbox-stage" id="fishLightboxStage" title="Нажмите, чтобы закрыть">
        ${visualHtml}
      </div>
      <div style="font-size:var(--fs-xs);color:var(--muted);text-align:center;margin-top:8px;">
        Нажмите на изображение или кнопку внизу для возврата
      </div>
      <div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--border);display:flex;gap:8px;">
        ${(fishId && !modalOpenNow) ? `<button type="button" class="btn btn-accent" id="fishLightboxOpenDetailBtn" style="flex:1.2;">Справка ихтиолога</button>` : ''}
        <button type="button" class="btn" id="fishLightboxCloseBtn" aria-label="Закрыть просмотр" style="flex:1;">Закрыть</button>
      </div>
    </div>
  `;
  lb.classList.add('open');
  lb.classList.add('active');
  syncGlobalOverlayScrollLock();
  if (typeof window !== 'undefined' && typeof window.__KLEV_PUSH_BACK_GUARD__ === 'function') {
    window.__KLEV_PUSH_BACK_GUARD__('lightbox');
  }
  const closeLb = (e) => {
    if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
    lb.classList.remove('open');
    lb.classList.remove('active');
    syncGlobalOverlayScrollLock();
  };
  lb.onclick = (e) => {
    if (e.target === lb) closeLb(e);
  };
  lb.querySelector('#fishLightboxTopCloseBtn')?.addEventListener('click', closeLb);
  lb.querySelector('#fishLightboxCloseBtn')?.addEventListener('click', closeLb);
  lb.querySelector('#fishLightboxStage')?.addEventListener('click', closeLb);
  lb.querySelector('#fishLightboxOpenDetailBtn')?.addEventListener('click', (e) => {
    closeLb(e);
    if (fishId && typeof window !== 'undefined' && typeof window.__KLEV_OPEN_FISH_DETAIL__ === 'function') {
      window.__KLEV_OPEN_FISH_DETAIL__(fishId);
    }
  });
}
/**
 * Кроссплатформенная выгрузка файла на устройство (100% работает в Android APK, iOS Safari/PWA, Telegram Mini App и браузере ПК).
 * В Android APK сохраняет файл напрямую в системную папку «Загрузки» (Downloads) и отправляет системное уведомление.
 */
export function downloadFileCrossPlatform(filename, content, mimeType = 'application/octet-stream') {
  if (typeof document !== 'undefined' && (document.documentElement.getAttribute('data-tg-miniapp') === '1' || document.documentElement.getAttribute('data-tg-webapp') === '1')) {
    showToast('В мини-приложении Telegram выгрузка файлов отключена', 'info');
    return false;
  }
  const cleanName = String(filename || 'klev-pro-export.txt').trim();
  const strContent = typeof content === 'string' ? content : JSON.stringify(content, null, 2);
  try {
    if (typeof window !== 'undefined' && window.AndroidBridge && typeof window.AndroidBridge.saveFileToDownloads === 'function') {
      const ok = window.AndroidBridge.saveFileToDownloads(cleanName, strContent, mimeType, false);
      if (ok) return true;
    }
  } catch (e) {}
  try {
    const blob = new Blob([strContent], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = cleanName;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      a.remove();
      URL.revokeObjectURL(url);
    }, 1500);
    return true;
  } catch (e) {
    try {
      const dataUrl = `data:${mimeType};charset=utf-8,` + encodeURIComponent(strContent);
      window.open(dataUrl, '_blank');
      return true;
    } catch (err) {}
  }
  return false;
}
/**
 * Отправляет системное уведомление в шторку Android (через AndroidBridge) или через Web Notification API / Service Worker.
 */
export function triggerSystemNotificationCrossPlatform(title, body, category = 'alerts', actionPayload = null) {
  if (typeof document !== 'undefined' && (document.documentElement.getAttribute('data-tg-miniapp') === '1' || document.documentElement.getAttribute('data-tg-webapp') === '1')) {
    return false;
  }
  const cleanTitle = String(title || 'Клёв ПРО 2.0').trim();
  const cleanBody = String(body || '').trim();
  const actionJson = actionPayload && typeof actionPayload === 'object' ? JSON.stringify(actionPayload) : '';
  try {
    if (typeof window !== 'undefined' && window.AndroidBridge) {
      if (actionJson && typeof window.AndroidBridge.showSystemNotificationWithAction === 'function') {
        window.AndroidBridge.showSystemNotificationWithAction(cleanTitle, cleanBody, String(category || 'alerts'), actionJson);
        return true;
      }
      if (typeof window.AndroidBridge.showSystemNotification === 'function') {
        window.AndroidBridge.showSystemNotification(cleanTitle, cleanBody, String(category || 'alerts'));
        return true;
      }
    }
  } catch (e) {}
  try {
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      const notifData = actionPayload && typeof actionPayload === 'object' ? actionPayload : { category: String(category || 'alerts') };
      const n = new Notification(cleanTitle, {
        body: cleanBody,
        icon: 'icon-192.png',
        badge: 'icon-192.png',
        tag: `klev_${category}_${Date.now()}`,
        data: notifData
      });
      n.onclick = () => {
        try {
          window.focus();
          if (actionPayload && typeof window.__KLEV_HANDLE_NOTIFICATION_TAP__ === 'function') {
            window.__KLEV_HANDLE_NOTIFICATION_TAP__(actionPayload);
          }
          n.close();
        } catch (_e) {}
      };
      return true;
    }
  } catch (e) {}
  return false;
}
/**
 * Запрашивает системное разрешение на показ уведомлений в шторке смартфона (Android 13+ / iOS / Web)
 * или открывает системный экран настроек уведомлений приложения.
 */
export async function requestSystemNotificationsAccess() {
  if (typeof document !== 'undefined' && (document.documentElement.getAttribute('data-tg-miniapp') === '1' || document.documentElement.getAttribute('data-tg-webapp') === '1')) {
    showToast('В мини-приложении Telegram уведомления отображаются автоматически, пока приложение запущено', 'info');
    return false;
  }
  try {
    if (typeof window !== 'undefined' && window.AndroidBridge) {
      if (typeof window.AndroidBridge.requestNotificationPermission === 'function') {
        window.AndroidBridge.requestNotificationPermission();
        showToast(' Запрос системных уведомлений Android выполнен! Проверьте шторку уведомлений.', 'good');
        return true;
      }
      if (typeof window.AndroidBridge.openNotificationSettings === 'function') {
        window.AndroidBridge.openNotificationSettings();
        return true;
      }
    }
  } catch (e) {}
  if (typeof window !== 'undefined' && 'Notification' in window) {
    try {
      const perm = await Notification.requestPermission();
      if (perm === 'granted') {
        triggerSystemNotificationCrossPlatform('Клёв ПРО 2.0 • Уведомления включены', 'Системные оповещения Круга, Экипажа, Чатов и SOS активны!', 'alerts');
        showToast(' Системные уведомления разрешены и протестированы!', 'good');
        return true;
      }
      showToast(' Разрешение на системные уведомления отклонено браузером. Разрешите уведомления в настройках сайта.', 'warn');
      return false;
    } catch (e) {}
  }
  showToast(' Активны звуковые и всплывающие уведомления внутри приложения', 'info');
  return false;
}
/**
 * Кастомный 3D Liquid Glass выпадающий список (заменяет системное тёмно-коричневое окно Android <select>)
 */
export function openCustomSelectSheet(selectEl) {
  if (!selectEl || typeof document === "undefined" || selectEl.disabled) return;
  let backdrop = document.getElementById("klevCustomSelectBackdrop");
  if (!backdrop) {
    backdrop = document.createElement("div");
    backdrop.id = "klevCustomSelectBackdrop";
    backdrop.className = "klev-select-backdrop";
    document.body.appendChild(backdrop);
  }

  // Находим заголовок поля
  let titleText = selectEl.getAttribute("data-select-title") || selectEl.getAttribute("title") || "";
  if (!titleText && selectEl.id) {
    const lbl = document.querySelector(`label[for="${selectEl.id}"]`);
    if (lbl) titleText = lbl.textContent.replace(/\s+/g, " ").replace(/:$/, "").trim();
  }
  if (!titleText && selectEl.parentElement) {
    const prevLbl = selectEl.parentElement.querySelector("label");
    if (prevLbl) titleText = prevLbl.textContent.replace(/\s+/g, " ").replace(/:$/, "").trim();
  }
  if (!titleText) titleText = "Выберите из списка";

  const items = [];
  const children = Array.from(selectEl.children || []);
  for (const child of children) {
    const tag = (child.tagName || "").toUpperCase();
    if (tag === "OPTGROUP") {
      const grpLabel = child.getAttribute("label") || "";
      const grpOpts = Array.from(child.querySelectorAll("option")).map(opt => ({
        value: opt.value,
        label: (opt.textContent || "").trim(),
        selected: opt.value === selectEl.value || opt.selected,
        disabled: opt.disabled
      }));
      if (grpOpts.length > 0) {
        items.push({ type: "group", label: grpLabel, options: grpOpts });
      }
    } else if (tag === "OPTION") {
      const rawOptLbl = (child.textContent || "").replace(/\s*\[[^\]]*\]/g, "").trim();
      items.push({
        type: "option",
        value: child.value,
        label: rawOptLbl,
        selected: child.value === selectEl.value || child.selected,
        disabled: child.disabled
      });
    }
  }

  const totalOptions = items.reduce((acc, it) => acc + (it.type === "group" ? it.options.length : 1), 0);
  const showSearch = totalOptions >= 7;

  const renderOptionsHtml = (filterStr = "") => {
    const q = String(filterStr || "").trim().toLowerCase().replace(/ё/g, "е");
    let htmlOut = "";
    let countVisible = 0;

    const renderSingleOpt = (opt) => {
      if (q && !opt.label.toLowerCase().replace(/ё/g, "е").includes(q)) return "";
      countVisible++;
      const isSel = String(opt.value) === String(selectEl.value);
      return `
        <button type="button" class="klev-select-opt ${isSel ? "selected" : ""}" data-klev-opt-val="${escapeHtml(opt.value)}" ${opt.disabled ? "disabled" : ""} style="height:auto;min-height:46px;padding:10px 14px;align-items:center;">
          <span style="min-width:0;flex:1;line-height:1.35;white-space:normal;word-break:break-word;text-align:left;">${escapeHtml(opt.label)}</span>
          <span class="klev-select-check">${isSel ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M5 13l4 4L19 7" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>' : ""}</span>
        </button>
      `;
    };

    for (const item of items) {
      if (item.type === "group") {
        const subHtml = item.options.map(renderSingleOpt).join("");
        if (subHtml) {
          htmlOut += `<div class="klev-select-group-lbl">${escapeHtml(item.label)}</div>${subHtml}`;
        }
      } else {
        htmlOut += renderSingleOpt(item);
      }
    }
    if (countVisible === 0) {
      htmlOut = `<div style="padding:18px;text-align:center;color:var(--muted);font-size:12.5px;">Ничего не найдено по запросу «${escapeHtml(filterStr)}»</div>`;
    }
    return htmlOut;
  };

  backdrop.innerHTML = `
    <div class="klev-select-sheet" role="listbox" aria-label="${escapeHtml(titleText)}">
      <div class="klev-select-head">
        <div class="klev-select-title">${escapeHtml(titleText)}</div>
        <button type="button" class="klev-close-circle-btn" id="klevSelectCloseBtn" aria-label="Закрыть список" title="Закрыть"><svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></button>
      </div>
      ${showSearch ? `
        <div class="klev-select-search-wrap">
          <input type="search" class="input" id="klevSelectSearchInp" placeholder="Быстрый поиск по списку..." style="min-height:44px;font-size:12.5px;">
        </div>
      ` : ""}
      <div class="klev-select-list klev-select-sheet-list" id="klevSelectListBox">
        ${renderOptionsHtml("")}
      </div>
    </div>
  `;

  backdrop.classList.add("open");
  backdrop.classList.add("active");
  syncGlobalOverlayScrollLock();

  const closeSheet = () => {
    backdrop.classList.remove("open");
    backdrop.classList.remove("active");
    backdrop.innerHTML = "";
    syncGlobalOverlayScrollLock();
  };

  backdrop.onclick = (e) => {
    if (e.target === backdrop) closeSheet();
  };
  backdrop.querySelector("#klevSelectCloseBtn")?.addEventListener("click", closeSheet);

  const listBox = backdrop.querySelector("#klevSelectListBox");
  const bindOptionClicks = () => {
    if (!listBox) return;
    listBox.querySelectorAll("[data-klev-opt-val]").forEach(btn => {
      btn.addEventListener("click", () => {
        const val = btn.getAttribute("data-klev-opt-val");
        if (val !== null && selectEl.value !== val) {
          triggerUiHaptic("selection");
          selectEl.value = val;
          selectEl.dispatchEvent(new Event("input", { bubbles: true }));
          selectEl.dispatchEvent(new Event("change", { bubbles: true }));
        }
        closeSheet();
      });
    });
  };
  bindOptionClicks();

  // Автопрокрутка к выбранному пункту
  setTimeout(() => {
    const selBtn = listBox?.querySelector(".klev-select-opt.selected");
    if (selBtn && typeof selBtn.scrollIntoView === "function") {
      selBtn.scrollIntoView({ block: "nearest" });
    }
  }, 20);

  const searchInp = backdrop.querySelector("#klevSelectSearchInp");
  if (searchInp && listBox) {
    searchInp.addEventListener("input", (e) => {
      listBox.innerHTML = renderOptionsHtml(e.target.value || "");
      bindOptionClicks();
    });
  }
}

if (typeof document !== "undefined" && !window.__KLEV_CUSTOM_SELECT_BOUND__) {
  window.__KLEV_CUSTOM_SELECT_BOUND__ = true;
  document.addEventListener("mousedown", (e) => {
    const sel = e.target && e.target.closest ? e.target.closest("select") : null;
    if (sel && !sel.disabled) {
      e.preventDefault();
    }
  }, true);
  document.addEventListener("click", (e) => {
    const sel = e.target && e.target.closest ? e.target.closest("select") : null;
    if (sel && !sel.disabled) {
      e.preventDefault();
      e.stopPropagation();
      try { sel.blur(); } catch (_) {}
      openCustomSelectSheet(sel);
    }
  }, true);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      const sel = e.target && e.target.closest ? e.target.closest("select") : null;
      if (sel && !sel.disabled) {
        e.preventDefault();
        openCustomSelectSheet(sel);
      }
    } else if (e.key === "Escape") {
      const bd = document.getElementById("klevCustomSelectBackdrop");
      if (bd && (bd.classList.contains("open") || bd.classList.contains("active"))) {
        bd.classList.remove("open");
        bd.classList.remove("active");
        bd.innerHTML = "";
        syncGlobalOverlayScrollLock();
      }
    }
  }, true);
}

/**
 * Плавно прокручивает экран к целевому блоку, в котором произошли изменения,
 * и подсвечивает его заметным световым импульсом с плавным угасанием (~1.3 сек).
 */
export function flashHighlightElement(targetOrTargets, options = {}) {
  if (typeof document === 'undefined') return;
  const { scroll = true, block = 'center', delayMs = 80 } = options || {};
  const runHighlight = () => {
    const rawList = Array.isArray(targetOrTargets) ? targetOrTargets : [targetOrTargets];
    const resolvedEls = [];
    for (const item of rawList) {
      if (!item) continue;
      if (typeof item === 'string') {
        document.querySelectorAll(item).forEach(el => {
          if (el && el.offsetParent !== null && !resolvedEls.includes(el)) {
            resolvedEls.push(el);
          }
        });
      } else if (item && item.nodeType === 1) {
        if (item.offsetParent !== null && !resolvedEls.includes(item)) {
          resolvedEls.push(item);
        }
      }
    }
    if (resolvedEls.length === 0) return;
    if (scroll) {
      const primaryEl = resolvedEls[0];
      try {
        primaryEl.scrollIntoView({ behavior: 'smooth', block });
      } catch (_e) {
        try { primaryEl.scrollIntoView(); } catch (_e2) {}
      }
    }
    resolvedEls.forEach(el => {
      el.classList.remove('klev-flash-highlight');
      void el.offsetWidth;
      el.classList.add('klev-flash-highlight');
      if (el._klevFlashTimer) clearTimeout(el._klevFlashTimer);
      el._klevFlashTimer = setTimeout(() => {
        el.classList.remove('klev-flash-highlight');
        el._klevFlashTimer = null;
      }, 1350);
    });
  };
  if (delayMs > 0) {
    setTimeout(runHighlight, delayMs);
  } else {
    runHighlight();
  }
}
if (typeof window !== 'undefined') {
  window.__KLEV_FLASH_HIGHLIGHT__ = flashHighlightElement;
}



/**
 * Пункт 5 и Фаза 2 (2.3): Централизованная блокировка фонового скролла и стек модальных окон через modal-manager.js.
 */
/**
 * Одноразовое ненавязчивое уведомление о локальном веб-хранилище (localStorage / IndexedDB).
 * Показывается только в веб-версии / мобильном браузере / Telegram Mini App (пропускается в нативной оболочке Capacitor).
 */
export function initWebStorageNoticeOnce() {
  if (typeof window === 'undefined' || typeof document === 'undefined' || !document.body) return null;
  try {
    if (window.Capacitor?.isNativePlatform?.()) return null;
  } catch (_e) {}
  try {
    if (typeof localStorage !== 'undefined' && localStorage.getItem('klev_storage_notice_v1') === '1') {
      return null;
    }
  } catch (_e) {}
  const existing = document.getElementById('klevWebStorageNotice');
  if (existing) return existing;

  const banner = document.createElement('div');
  banner.id = 'klevWebStorageNotice';
  banner.setAttribute('role', 'region');
  banner.setAttribute('aria-label', 'Уведомление о локальном хранилище');
  banner.style.cssText = [
    'position:fixed',
    'left:50%',
    'transform:translateX(-50%)',
    'bottom:calc(env(safe-area-inset-bottom, 0px) + 72px)',
    'z-index:9500',
    'width:min(calc(100vw - 16px), 560px)',
    'display:flex',
    'align-items:center',
    'justify-content:space-between',
    'gap:8px',
    'padding:8px 12px',
    'border-radius:16px',
    'background:var(--panel, rgba(17, 24, 39, 0.92))',
    'backdrop-filter:blur(16px)',
    '-webkit-backdrop-filter:blur(16px)',
    'border:1px solid var(--border, rgba(148, 163, 184, 0.28))',
    'box-shadow:0 8px 24px rgba(0, 0, 0, 0.45)',
    'color:var(--text, #f1f5f9)',
    'font-size:12px',
    'line-height:1.35',
    'pointer-events:auto'
  ].join(';');

  banner.innerHTML = `
    <div style="flex:1;min-width:0;">
      Приложение использует localStorage и IndexedDB для сохранения настроек, точек и офлайн-карт на устройстве.
      <a href="privacy.html" target="_blank" rel="noopener" style="color:var(--accent, var(--ice));text-decoration:underline;font-weight:700;margin-left:4px;white-space:nowrap;">Политика</a>
    </div>
    <button type="button" id="klevWebStorageNoticeOkBtn" class="btn btn-sm" style="flex-shrink:0;min-height:44px;padding:4px 12px;border-radius:12px;font-size:12px;font-weight:800;white-space:nowrap;">Понятно</button>
  `;

  const okBtn = banner.querySelector('#klevWebStorageNoticeOkBtn');
  if (okBtn) {
    okBtn.addEventListener('click', () => {
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem('klev_storage_notice_v1', '1');
        }
      } catch (_e) {}
      banner.remove();
    });
  }

  document.body.appendChild(banner);
  return banner;
}

bindGlobalOverlayScrollLock();
