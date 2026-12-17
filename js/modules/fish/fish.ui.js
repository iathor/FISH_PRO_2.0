import { RU } from '../../i18n/ru.js?v=2.9.2-r286';
import { triggerHaptic } from '../../core/telegram.js?v=2.9.2-r286';
import { store } from '../../core/store.js?v=2.9.2-r286';
import { getSpotEcoregion } from '../../data/basins.js?v=2.9.2-r286';
import { WATER_PROFILES } from '../../data/waters.js?v=2.9.2-r286';
import { FISH_DB, getLocalizedFishDisplayName } from '../../data/species.js?v=2.9.2-r286';
import { renderFishVisual, renderFiveFish } from '../../ui/svg.js?v=2.9.2-r286';
import { createPill, showToast } from '../../ui/components.js?v=2.9.2-r286';
import { calcDayBest } from '../forecast/forecast.module.js?v=2.9.2-r286';
import { openFishPhotoScannerModal } from './scanner.js?v=2.9.2-r286';
import {
  escapeHtml,
  getFilteredFishList,
  pickBestDefaultFish,
  openFishDetail,
  openFavoritesEditorModal
} from './fish.catalog.js?v=2.9.2-r286';

/**
 * Рендерит только внутреннюю область карточек рыб (#fishResultsArea),
 * НЕ пересоздавая поле ввода #fishSearchInput, чтобы клавиатура смартфона НИКОГДА не сворачивалась!
 */
function buildFishResultsHtml(s, list) {
  const day = s.weatherDays[s.dayIdx] || s.weatherDays[2] || s.weatherDays[0];
  const curTheme = document.documentElement.getAttribute('data-theme') || 'dark';
  const favSet = new Set(s.favorites || []);
  const prof = WATER_PROFILES[s.water] || WATER_PROFILES.small_river;
  const hasSearch = (s.fishSearch || '').trim().length > 0;
  if (list.length === 0) {
    if (hasSearch) {
      return `
        <div style="padding:16px 12px;background:var(--card);border:1px dashed var(--border);border-radius:var(--r-sm);text-align:center;margin:6px 0;">
          <div style="font-size:var(--fs-sm);font-weight:700;color:var(--text);margin-bottom:4px;">
            По запросу «${s.fishSearch}» рыб не найдено
          </div>
          <div style="font-size:var(--fs-xs);color:var(--muted);margin-bottom:10px;">
            Проверьте написание (например: елец, сырок, пелядь, щука, окунь, хариус, щокур) или сбросьте строку поиска.
          </div>
          <button type="button" class="btn btn-sm btn-accent" id="fishClearSearchBtnEmpty"><svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg> Очистить поиск</button>
        </div>
      `;
    }
    return `
      <div style="padding:16px 12px;background:var(--card);border:1px dashed var(--border);border-radius:var(--r-sm);text-align:center;margin:6px 0;">
        <div style="font-size:var(--fs-sm);font-weight:700;color:var(--text);margin-bottom:4px;">
          Ваш список Избранного пока пуст (или этих рыб нет в водоёме)
        </div>
        <div style="font-size:var(--fs-xs);color:var(--muted);margin-bottom:10px;">
          По умолчанию в Избранном нет рыб. Нажмите «<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5-4.8-4.6 6.6-.9L12 2.5z" fill="none" stroke="rgba(251,191,36,0.82)" stroke-width="1.8" stroke-linejoin="round"/></svg>» на карточке нужной рыбы или отключите фильтр «Избранное», чтобы увидеть все виды биотопа «${prof.shortName}».
        </div>
        <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
          <button type="button" class="btn btn-sm btn-accent" id="fishResetFavFilterBtn">
            Показать все рыбы водоёма
          </button>
          <button type="button" class="btn btn-sm" id="fishOpenFavModalEmptyBtn">Выбрать избранных рыб</button>
        </div>
      </div>
    `;
  }
  return `
    <div id="fishDockSentinel" style="height:1px;width:100%;pointer-events:none;"></div>
    <div class="fish-strip-placeholder" id="fishStripPlaceholder">
      <div class="fish-strip-dock-wrap" id="fishStripDockWrap">
        ${(() => {
          const isDesk = typeof document !== 'undefined' && document.documentElement.getAttribute('data-desktop-web') === '1';
          const selFish = list.find(x => x.id === s.fishId) || FISH_DB.find(x => x.id === s.fishId) || list[0] || FISH_DB[0];
          if (!isDesk || !selFish) return '';
          const selSc = day ? calcDayBest(selFish, day, s.method, s.water, s.depth, s.normPress, s.iceState) : 65;
          const locTitle = getLocalizedFishDisplayName(selFish, s.basinCode, s.locAdmin1, s.lat, s.lon);
          const baitsStr = Array.isArray(selFish.baits) ? selFish.baits.slice(0, 5).join(' • ') : 'Мотыль • Блесна • Воблер';
          return `
            <div class="klev-fish-inplace-passport" id="fishDesktopInPlacePassport" style="margin-bottom:14px;">
              <div style="display:grid;grid-template-columns:160px minmax(0,1fr) auto;gap:16px;align-items:center;">
                <div style="height:86px;border-radius:14px;background:rgba(15,23,42,0.38);border:1px solid var(--border);display:flex;align-items:center;justify-content:center;padding:8px;">
                  ${renderFishVisual(selFish)}
                </div>
                <div style="display:flex;flex-direction:column;gap:4px;min-width:0;">
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                    <span style="font-size:17px;font-weight:900;color:var(--text);">${escapeHtml(locTitle)}</span>
                    <span style="font-size:12px;font-style:italic;color:var(--muted);">${escapeHtml(selFish.latin || '')}</span>
                    <span class="pill pill-ice" style="font-size:12px;font-weight:800;">Активность сегодня: ${selSc}%</span>
                  </div>
                  <div style="font-size:12.5px;color:var(--text);line-height:1.4;">
                    <b>Оптимум воды:</b> ${selFish.tWaterOpt[0]}–${selFish.tWaterOpt[1]}°C •
                    <b>Рабочий горизонт:</b> ${selFish.depthOpt[0]}–${selFish.depthOpt[1]} м (макс. до ${selFish.depthMax} м) •
                    <b>Запрет / Нерест:</b> ${escapeHtml(selFish.banMonths || 'По правилам бассейна')}
                  </div>
                  <div style="font-size:12px;color:var(--accent);font-weight:700;">
                    <b>Лучшие приманки и насадки:</b> ${escapeHtml(baitsStr)}
                  </div>
                </div>
                <div style="display:flex;flex-direction:column;gap:8px;min-width:210px;">
                  <button type="button" class="btn btn-accent" id="fishInPlaceCalcForecastBtn" data-inplace-calc-fish="${selFish.id}" style="min-height:40px;font-weight:900;font-size:12.5px;">
                    Рассчитать прогноз клёва
                  </button>
                  <button type="button" class="btn btn-sm" data-info-fish="${selFish.id}" style="min-height:44px;font-weight:800;font-size:12px;">
                    Полный паспорт ихтиолога
                  </button>
                </div>
              </div>
            </div>
          `;
        })()}
        <div class="fish-strip fish-grid" id="mainFishStrip" role="listbox" aria-label="Рыбы в месте ловли">
          ${list.map(f => {
            const isRed = f.legal === 'redbook';
            const isFav = favSet.has(f.id);
            const sc = day ? calcDayBest(f, day, s.method, s.water, s.depth, s.normPress, s.iceState) : 0;
            let badge = '';
            if (isRed) badge = createPill({ text: 'Красная книга', tone: 'bad' });
            else if (f.legal === 'license') badge = createPill({ text: 'По путёвке', tone: 'warn' });
            else if (f.legal === 'introduced') badge = createPill({ text: 'Вселенец', tone: 'purple' });
            return `
              <div class="fish-card ${f.id === s.fishId ? 'active' : ''} ${isRed ? 'redbook-muted' : ''}" data-select-fish="${f.id}" role="option" aria-selected="${f.id === s.fishId}">
                <button type="button" class="fav-btn" data-fav-fish="${f.id}" aria-label="${isFav ? 'Убрать из избранного' : 'В избранное'} ${f.name}">${isFav ? '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5-4.8-4.6 6.6-.9L12 2.5z" fill="#fbbf24" stroke="#f59e0b" stroke-width="1.6" stroke-linejoin="round"/></svg>' : '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5-4.8-4.6 6.6-.9L12 2.5z" fill="none" stroke="rgba(251,191,36,0.82)" stroke-width="1.8" stroke-linejoin="round"/></svg>'}</button>
                <div class="fish-img-wrap">${renderFishVisual(f)}</div>
                <div class="fish-name">${getLocalizedFishDisplayName(f, s.basinCode, s.locAdmin1, s.lat, s.lon)}</div>
                <div class="fish-latin">${f.latin || ''}</div>
                <div class="fish-badge-wrap" style="margin:2px 0;">${badge}</div>
                ${renderFiveFish(sc, 14, curTheme, true, isRed ? `Прилов ${sc}% • Отпусти` : null)}
                <button type="button" class="btn btn-sm" style="width:100%;margin-top:6px;" data-info-fish="${f.id}">Подробнее</button>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    </div>
  `;
}
function updateFishDynamicParts(container, s, list) {
  const prof = WATER_PROFILES[s.water] || WATER_PROFILES.small_river;
  const hasSearch = (s.fishSearch || '').trim().length > 0;
  const titleEl = container.querySelector('#fishSectionTitleText');
  if (titleEl) {
    titleEl.textContent = 'Рыбы в выбранной локации/по GPS';
  }
  const favBtn = container.querySelector('#fishFavFilterBtn');
  if (favBtn) {
    favBtn.className = `btn btn-sm ${s.onlyFavoritesFilter ? 'btn-accent' : ''}`;
    favBtn.innerHTML = `Избранное (${(s.favorites || []).length})${s.onlyFavoritesFilter ? ' • ВКЛ' : ''}`;
  }
  const showAllBtn = container.querySelector('#fishShowAllBtn');
  if (showAllBtn) {
    showAllBtn.className = `btn btn-sm ${s.showAllSpecies ? 'pill-btn active' : 'btn-accent'}`;
    showAllBtn.textContent = s.showAllSpecies ? 'Включить фильтр по региону' : `Регион (${list.length}) • Все 115 РФ`;
  }
  const clearBtn = container.querySelector('#fishSearchClearBtn');
  if (clearBtn) {
    clearBtn.style.display = hasSearch ? 'inline-flex' : 'none';
  }
  const ecoregion = getSpotEcoregion(s.lat, s.lon, s.basinCode, s.water, s.selectedWaterName);
  const searchInput = container.querySelector('#fishSearchInput');
  if (searchInput) {
    const nextPlaceholder = ecoregion.searchPlaceholder || 'Поиск рыбы (щука, окунь, плотва, карась, лещ, судак...)';
    if (searchInput.getAttribute('placeholder') !== nextPlaceholder) {
      searchInput.setAttribute('placeholder', nextPlaceholder);
    }
    if (document.activeElement !== searchInput && searchInput.value !== (s.fishSearch || '')) {
      searchInput.value = s.fishSearch || '';
    }
  }
  container.querySelectorAll('[data-fish-group]').forEach(btn => {
    const gk = btn.getAttribute('data-fish-group');
    btn.classList.toggle('active', s.fishGroup === gk);
  });
  const resultsArea = container.querySelector('#fishResultsArea');
  if (resultsArea) {
    const prevFishScroll = resultsArea.querySelector('.fish-strip')?.scrollLeft || 0;
    resultsArea.innerHTML = buildFishResultsHtml(s, list);
    bindFishResultEvents(container, resultsArea);
    const newFishStrip = resultsArea.querySelector('.fish-strip');
    if (newFishStrip && prevFishScroll > 0) newFishStrip.scrollLeft = prevFishScroll;
  }
  if (typeof window.syncFishDockState === 'function') window.syncFishDockState();
}
export function renderFishStrip(container, state) {
  if (!container) return;
  const s = state || store.getState();
  const list = getFilteredFishList(s);
  const hasSearch = (s.fishSearch || '').trim().length > 0;
  const locKey = `${Math.round((s.lat || 0) * 100)}_${Math.round((s.lon || 0) * 100)}_${s.basinCode}`;
  const locChanged = Boolean(renderFishStrip._lastLocKey && renderFishStrip._lastLocKey !== locKey);
  renderFishStrip._lastLocKey = locKey;
  if (!s.fishId || !FISH_DB.some(f => f.id === s.fishId) || (locChanged && !hasSearch && !s.onlyFavoritesFilter && !list.some(f => f.id === s.fishId) && list.length > 0)) {
    const nextId = pickBestDefaultFish(list);
    if (nextId && nextId !== s.fishId) {
      setTimeout(() => store.dispatch({ type: 'SET_FISH', payload: nextId }), 0);
    }
  }
  if (container.querySelector('#fishSearchInput') && container.querySelector('#fishResultsArea')) {
    updateFishDynamicParts(container, s, list);
    return;
  }
  const prof = WATER_PROFILES[s.water] || WATER_PROFILES.small_river;
  container.innerHTML = `
    <div class="card">
      <div class="klev-mobile-subscreen-bar subscreen-nav-bar" style="margin-bottom:8px;">
        <span class="section-title" id="fishSectionTitleText" style="font-size:15px;font-weight:800;">Рыбы в выбранной локации/по GPS</span>
      </div>
      <!-- Кнопки По фото (ИИ), объединённая кнопка Избранное (открывает список с чекбоксом) и широкая кнопка переключения ихтиобазы -->
      <div class="fish-toolbar-onerow">
        <button type="button" class="btn btn-sm btn-good" id="fishOpenPhotoScannerBtn" title="Нейро-определитель вида рыбы, статуса Красной книги и веса по фото">
          По фото (ИИ)
        </button>
        <button type="button" class="btn btn-sm ${s.onlyFavoritesFilter ? 'btn-accent' : ''}" id="fishFavFilterBtn" title="Открыть список избранных видов рыб">
          Избранное (${(s.favorites || []).length})${s.onlyFavoritesFilter ? ' • ВКЛ' : ''}
        </button>
        <button type="button" class="btn btn-sm ${s.showAllSpecies ? 'pill-btn active' : 'btn-accent'}" id="fishShowAllBtn" style="grid-column:1 / -1;width:100%;" title="Переключить между рыбами вашего водоёма/бассейна и полным справочником 115 видов РФ">
          ${s.showAllSpecies ? 'Включить фильтр по региону' : `Регион (${list.length}) • Все 115 РФ`}
        </button>
      </div>
      <!-- Строка 1: Полноразмерный поиск с кнопкой очистки (без потери фокуса на смартфонах!) -->
      <div id="fishSearchWrap" style="position:relative;margin-bottom:8px;display:flex;align-items:center;">
        <input type="text" inputmode="search" enterkeyhint="search" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" id="fishSearchInput" class="input" style="width:100%;min-height:44px;padding:8px 38px 8px 12px;font-size:var(--fs-sm);" placeholder="${getSpotEcoregion(s.lat, s.lon, s.basinCode, s.water, s.selectedWaterName).searchPlaceholder || ' Поиск рыбы (щука, окунь, плотва, карась, лещ, судак...)'}" value="${s.fishSearch || ''}">
        <button type="button" class="pill-btn" id="fishSearchClearBtn" aria-label="Очистить поиск" style="display:${hasSearch ? 'inline-flex' : 'none'};position:absolute;right:6px;width:30px;height:30px;border:none;background:var(--card);color:var(--muted);border-radius:999px;align-items:center;justify-content:center;cursor:pointer;font-size:14px;font-weight:800;"><svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></button>
      </div>
      <!-- Строка 2: Выбор групп рыб -->
      <div class="chip-scroll-row" id="fishGroupsRow" style="margin-bottom:10px;width:100%;">
        ${Object.entries(RU.groups).map(([gk, gLabel]) => `
          <button type="button" class="w-chip ${s.fishGroup === gk ? 'active' : ''}" data-fish-group="${gk}">${gLabel}</button>
        `).join('')}
      </div>
      <!-- Динамическая область карточек -->
      <div id="fishResultsArea">
        ${buildFishResultsHtml(s, list)}
      </div>
    </div>
  `;
  bindFishStaticEvents(container);
  bindFishResultEvents(container, container.querySelector('#fishResultsArea'));
  if (typeof window.syncFishDockState === 'function') window.syncFishDockState();
}
function bindFishStaticEvents(container) {
  const scannerBtn = container.querySelector('#fishOpenPhotoScannerBtn');
  if (scannerBtn) {
    scannerBtn.onclick = (e) => {
      e.stopPropagation();
      openFishPhotoScannerModal({ onOpenDetail: openFishDetail });
    };
  }
  const showAllBtn = container.querySelector('#fishShowAllBtn');
  if (showAllBtn) {
    showAllBtn.onclick = (e) => {
      e.stopPropagation();
      triggerHaptic('selection');
      store.dispatch({ type: 'TOGGLE_SHOW_ALL' });
    };
  }
  const favFilterBtn = container.querySelector('#fishFavFilterBtn');
  if (favFilterBtn) {
    favFilterBtn.onclick = (e) => {
      e.stopPropagation();
      openFavoritesEditorModal();
    };
  }
  const searchInput = container.querySelector('#fishSearchInput');
  const clearBtn = container.querySelector('#fishSearchClearBtn');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      const val = e.target.value;
      store.dispatch({ type: 'SET_FISH_SEARCH', payload: val });
    });
  }
  if (clearBtn && searchInput) {
    clearBtn.addEventListener('click', () => {
      searchInput.value = '';
      store.dispatch({ type: 'SET_FISH_SEARCH', payload: '' });
      searchInput.focus();
    });
  }
  container.querySelectorAll('[data-fish-group]').forEach(btn => {
    btn.addEventListener('click', () => {
      triggerHaptic('selection');
      store.dispatch({ type: 'SET_FISH_GROUP', payload: btn.getAttribute('data-fish-group') });
    });
  });
}
function bindFishResultEvents(container, resultsArea) {
  if (!resultsArea) return;
  const resetFavBtn = resultsArea.querySelector('#fishResetFavFilterBtn');
  if (resetFavBtn) {
    resetFavBtn.addEventListener('click', () => {
      if (store.getState().onlyFavoritesFilter) {
        store.dispatch({ type: 'TOGGLE_ONLY_FAVORITES' });
      }
      if (store.getState().fishGroup && store.getState().fishGroup !== 'all') {
        store.dispatch({ type: 'SET_FISH_GROUP', payload: 'all' });
      }
      if (store.getState().fishSearch) {
        store.dispatch({ type: 'SET_FISH_SEARCH', payload: '' });
      }
      showToast('Показаны все рыбы водоёма', 'info');
    });
  }
  const openFavEmptyBtn = resultsArea.querySelector('#fishOpenFavModalEmptyBtn');
  if (openFavEmptyBtn) {
    openFavEmptyBtn.addEventListener('click', () => openFavoritesEditorModal());
  }
  const clearSearchEmptyBtn = resultsArea.querySelector('#fishClearSearchBtnEmpty');
  if (clearSearchEmptyBtn) {
    clearSearchEmptyBtn.addEventListener('click', () => {
      const searchInput = container.querySelector('#fishSearchInput');
      if (searchInput) searchInput.value = '';
      store.dispatch({ type: 'SET_FISH_SEARCH', payload: '' });
    });
  }
  resultsArea.querySelectorAll('[data-select-fish]').forEach(card => {
    card.addEventListener('click', (e) => {
      if (e.target.closest('[data-fav-fish]') || e.target.closest('[data-info-fish]')) return;
      triggerHaptic('selection');
      const fid = card.getAttribute('data-select-fish');
      const fishObj = FISH_DB.find(x => x.id === fid);
      store.dispatch({ type: 'SET_FISH', payload: fid });
      if (fishObj && fishObj.legal === 'redbook') {
        openFishDetail(fid);
      }
    });
  });
  resultsArea.querySelectorAll('[data-fav-fish]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      triggerHaptic('light');
      const fid = btn.getAttribute('data-fav-fish');
      const fishObj = FISH_DB.find(x => x.id === fid);
      const wasFav = store.getState().favorites.includes(fid);
      store.dispatch({ type: 'TOGGLE_FAVORITE', payload: fid });
      const name = fishObj ? fishObj.name : fid;
      if (wasFav) {
        showToast(` «${name}» убрана из Избранного`, 'info');
      } else {
        showToast(` «${name}» добавлена в Избранное`, 'good');
      }
    });
  });
  const inPlaceCalcBtn = resultsArea.querySelector('#fishInPlaceCalcForecastBtn');
  if (inPlaceCalcBtn) {
    inPlaceCalcBtn.addEventListener('click', () => {
      const fid = inPlaceCalcBtn.getAttribute('data-inplace-calc-fish');
      if (fid) store.dispatch({ type: 'SET_FISH', payload: fid });
      if (typeof window !== 'undefined' && typeof window.__KLEV_NAVIGATE_SECTION__ === 'function') {
        window.__KLEV_NAVIGATE_SECTION__('forecast');
      }
    });
  }
  resultsArea.querySelectorAll('[data-info-fish]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      openFishDetail(btn.getAttribute('data-info-fish'));
    });
  });
}
export function render(container) {
  if (typeof window !== 'undefined') { window.__KLEV_RENDER_FISH__ = render; }
  renderFishStrip(container, store.getState());
}

export function updateActiveFishSelectionOnly(container, activeFishId) {
  if (!container) return false;
  if (typeof document !== 'undefined' && document.documentElement.getAttribute('data-desktop-web') === '1') return false;
  const cards = container.querySelectorAll('[data-select-fish]');
  if (!cards.length) return false;
  cards.forEach(c => {
    const isAct = c.getAttribute('data-select-fish') === activeFishId;
    c.classList.toggle('active', isAct);
    c.setAttribute('aria-selected', isAct ? 'true' : 'false');
  });
  return true;
}
