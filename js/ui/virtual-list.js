/**
 * @file virtual-list.js
 * @description Модуль прогрессивного оконного рендеринга (Virtual List Windowing) для больших списков.
 */

export const DEFAULT_WINDOW_PAGE_SIZE = 40;

const controllersRegistry = new Map();
const activeObservers = new WeakMap();

export function createVirtualWindowController(options = {}) {
  const id = String(options.id || 'virtual-list').trim() || 'virtual-list';
  const pageSize = Number.isFinite(Number(options.pageSize)) && Number(options.pageSize) > 0
    ? Math.floor(Number(options.pageSize))
    : DEFAULT_WINDOW_PAGE_SIZE;
  const initialLimit = Number.isFinite(Number(options.initialLimit)) && Number(options.initialLimit) > 0
    ? Math.floor(Number(options.initialLimit))
    : pageSize;

  let visibleLimit = initialLimit;
  let totalCount = 0;
  let expandCount = 0;

  return {
    getVisibleLimit() {
      return visibleLimit;
    },
    sliceItems(items) {
      if (!Array.isArray(items)) {
        totalCount = 0;
        return [];
      }
      totalCount = items.length;
      return items.slice(0, this.getVisibleLimit());
    },
    hasMore(items) {
      return Array.isArray(items) && items.length > this.getVisibleLimit();
    },
    getRemainingCount(items) {
      return Math.max(0, (Array.isArray(items) ? items.length : 0) - this.getVisibleLimit());
    },
    expand(step = pageSize) {
      const increment = Number.isFinite(Number(step)) && Number(step) > 0
        ? Math.floor(Number(step))
        : pageSize;
      visibleLimit += increment;
      expandCount += 1;
      return visibleLimit;
    },
    reset(initial = initialLimit) {
      const nextInit = Number.isFinite(Number(initial)) && Number(initial) > 0
        ? Math.floor(Number(initial))
        : initialLimit;
      visibleLimit = nextInit;
      return visibleLimit;
    },
    getState() {
      return {
        id,
        pageSize,
        visibleLimit,
        totalCount,
        expandCount
      };
    }
  };
}

export function getVirtualWindowController(listId, pageSize = DEFAULT_WINDOW_PAGE_SIZE) {
  const key = String(listId || 'default-list').trim() || 'default-list';
  let controller = controllersRegistry.get(key);
  if (!controller) {
    controller = createVirtualWindowController({ id: key, pageSize, initialLimit: pageSize });
    controllersRegistry.set(key, controller);
  }
  return controller;
}

export function sliceWindowedItems(listId, items, pageSize = DEFAULT_WINDOW_PAGE_SIZE) {
  const controller = getVirtualWindowController(listId, pageSize);
  const safeItems = Array.isArray(items) ? items : [];
  const visibleItems = controller.sliceItems(safeItems);
  const hasMore = controller.hasMore(safeItems);
  const remainingCount = controller.getRemainingCount(safeItems);
  const totalCount = safeItems.length;
  const visibleLimit = controller.getVisibleLimit();

  return {
    visibleItems,
    hasMore,
    remainingCount,
    totalCount,
    visibleLimit,
    controller
  };
}

export function renderVirtualSentinelHtml(listId, remainingCount, label = 'Показать ещё') {
  const rem = Number(remainingCount) || 0;
  if (rem <= 0) return '';
  const safeId = String(listId || '').replace(/"/g, '&quot;');
  const safeLabel = String(label || 'Показать ещё');
  return `<div class="klev-virtual-sentinel" data-virtual-sentinel="${safeId}" style="padding:10px 0;text-align:center;"><button type="button" class="btn-ghost" data-virtual-load-more="${safeId}" style="width:100%;font-size:12px;">${safeLabel} (${rem})</button></div>`;
}

export function bindInfiniteScrollSentinel(container, listId, onExpand) {
  if (!container || typeof container.querySelector !== 'function') return null;
  const safeId = String(listId || '').trim();
  if (!safeId) return null;

  const controller = getVirtualWindowController(safeId);
  const btn = container.querySelector(`[data-virtual-load-more="${safeId}"]`);
  const sentinel = container.querySelector(`[data-virtual-sentinel="${safeId}"]`);

  const prevObs = activeObservers.get(container);
  if (prevObs && typeof prevObs.disconnect === 'function') {
    try {
      prevObs.disconnect();
    } catch (_e) {}
    activeObservers.delete(container);
  }

  let expanding = false;
  const triggerExpand = () => {
    if (expanding) return;
    expanding = true;
    const prevScrollTop = typeof container.scrollTop === 'number' ? container.scrollTop : 0;
    controller.expand();
    if (typeof onExpand === 'function') {
      onExpand(controller);
    }
    if (typeof container.scrollTop === 'number' && prevScrollTop > 0) {
      try {
        container.scrollTop = prevScrollTop;
      } catch (_e) {}
    }
    expanding = false;
  };

  if (btn) {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      triggerExpand();
    });
  }

  if (sentinel && typeof IntersectionObserver !== 'undefined') {
    try {
      const observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry && entry.isIntersecting) {
              observer.disconnect();
              activeObservers.delete(container);
              triggerExpand();
              break;
            }
          }
        },
        {
          root: null,
          rootMargin: '180px',
          threshold: 0.01
        }
      );
      observer.observe(sentinel);
      activeObservers.set(container, observer);
      return observer;
    } catch (_e) {}
  }

  return null;
}

export function getVirtualListDiagnostics() {
  const controllers = [];
  for (const [, ctrl] of controllersRegistry.entries()) {
    controllers.push(ctrl.getState());
  }
  return {
    registeredCount: controllers.length,
    defaultPageSize: DEFAULT_WINDOW_PAGE_SIZE,
    controllers
  };
}
