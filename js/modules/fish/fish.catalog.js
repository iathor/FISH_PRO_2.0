import { RU } from '../../i18n/ru.js?v=2.9.2-r286';
import { store } from '../../core/store.js?v=2.9.2-r286';
import { router } from '../../core/router.js?v=2.9.2-r286';
import { getSpotEcoregion, isSpeciesInGeoRange } from '../../data/basins.js?v=2.9.2-r286';
import { getNearestRussianWaters } from '../../data/russia-waters.js?v=2.9.2-r286';
import { FISH_DB, getLocalizedFishDisplayName } from '../../data/species.js?v=2.9.2-r286';
import { renderFishVisual } from '../../ui/svg.js?v=2.9.2-r286';
import { createPill, showToast, openModal, closeModal, openFishLightbox, flashHighlightElement } from '../../ui/components.js?v=2.9.2-r286';
import { calcDayBest } from '../forecast/forecast.module.js?v=2.9.2-r286';

/**
 * Региональные приоритетные виды для каждого бассейна РФ,
 * чтобы самые популярные и характерные для региона виды (например, Елец и Пелядь/Сырок в Новом Уренгое)
 * всегда находились на видном месте в начале списка.
 */
export const REGIONAL_SIGNATURE_SPECIES = {
  arctic_ob_taz: ['pike', 'perch', 'dace', 'peled', 'chir', 'pizhyan', 'ide', 'roach', 'crucian', 'burbot', 'grayling', 'tugun', 'cisco', 'ruffe', 'smelt'],
  yenisei_lena: ['pike', 'perch', 'grayling', 'lenok', 'dace', 'peled', 'chir', 'pizhyan', 'tugun', 'valek', 'ide', 'roach', 'crucian', 'burbot', 'char'],
  volga_caspian: ['pike', 'perch', 'zander', 'bream', 'roach', 'crucian', 'carp', 'chub', 'asp', 'ide', 'white_bream', 'catfish', 'chekhon', 'dace', 'tench', 'rudd', 'bleak'],
  nw_karelia: ['pike', 'perch', 'zander', 'whitefish', 'grayling', 'trout', 'roach', 'bream', 'ide', 'dace', 'burbot', 'vendace', 'smelt', 'salmon'],
  barents_white: ['cod', 'salmon', 'trout', 'char', 'grayling', 'whitefish', 'pike', 'perch', 'dace', 'burbot', 'navaga', 'flounder', 'haddock', 'saithe', 'halibut'],
  baltic: ['pike', 'perch', 'zander', 'bream', 'roach', 'smelt', 'flounder', 'cod', 'garfish', 'vimba', 'white_bream', 'ide', 'dace', 'tench'],
  black_azov: ['pike', 'perch', 'zander', 'carp', 'crucian', 'bream', 'taran', 'roach', 'chub', 'sea_bass', 'horse_mackerel', 'mullet', 'red_mullet', 'garfish', 'goby'],
  euro_west: ['pike', 'perch', 'zander', 'bream', 'crucian', 'carp', 'roach', 'chub', 'asp', 'ide', 'dace', 'tench', 'rudd', 'white_bream', 'catfish'],
  baikal: ['baikal_grayling', 'omul', 'lenok', 'pike', 'perch', 'dace', 'roach', 'ide', 'crucian', 'burbot', 'char', 'peled'],
  amur: ['pike', 'amur_pike', 'snakehead', 'sky_gazer', 'carp', 'crucian', 'amur_catfish', 'lenok', 'grayling', 'tarpon_carp', 'parabramis', 'grass_carp'],
  pacific_sea: ['coho_salmon', 'chum_salmon', 'pink_salmon', 'char', 'dolly_varden', 'cherry_salmon', 'chinook_salmon', 'sockeye_salmon', 'kundzha', 'smelt', 'navaga', 'greenling', 'starry_flounder', 'halibut']
};

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function normalizeSearchText(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[-()/.,]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
export function matchesFishQuery(fish, rawQuery) {
  const q = normalizeSearchText(rawQuery);
  if (!q) return true;
  const tokens = q.split(' ').filter(Boolean);
  const haystack = normalizeSearchText([
    fish.name,
    fish.latin || '',
    ...(Array.isArray(fish.aliases) ? fish.aliases : []),
    fish.id || ''
  ].join(' '));
  return tokens.every(tok => haystack.includes(tok));
}
export function pickBestDefaultFish(regionalList) {
  const list = regionalList && regionalList.length ? regionalList : FISH_DB;
  const bestFree = list.find(f => f.legal === 'free');
  if (bestFree) return bestFree.id;
  const bestNonRed = list.find(f => f.legal !== 'redbook');
  return bestNonRed?.id || list[0]?.id || 'pike';
}
export function getFilteredFishList(state) {
  const s = state || store.getState();
  const q = normalizeSearchText(s.fishSearch || "");
  const isSearching = q.length > 0;
  const radiusKm = s.waterRadiusKm === 120 ? 120 : 50;
  const day = (s.weatherDays && (s.weatherDays[s.dayIdx] || s.weatherDays[2] || s.weatherDays[0])) || null;
  const wCacheKey = `${Math.round((s.lat || 0) * 100)}_${Math.round((s.lon || 0) * 100)}_${s.basinCode}_120`;
  let curatedRegionalWaters;
  if (getFilteredFishList._wCacheKey === wCacheKey && getFilteredFishList._wCacheVal) {
    curatedRegionalWaters = getFilteredFishList._wCacheVal;
  } else {
    curatedRegionalWaters = getNearestRussianWaters(s.lat, s.lon, s.basinCode, s.isCoastal, 24, 120);
    getFilteredFishList._wCacheKey = wCacheKey;
    getFilteredFishList._wCacheVal = curatedRegionalWaters;
  }
  const nearbyWatersList = Array.isArray(s.nearbyWaters) && s.nearbyWaters.length > 0
    ? [...curatedRegionalWaters, ...s.nearbyWaters]
    : curatedRegionalWaters;
  const radiusWaterTypes = new Set(nearbyWatersList.map(w => w.wType));
  radiusWaterTypes.add(s.water);
  const hasCoolingInRadius = s.water === "cooling_reservoir" || radiusWaterTypes.has("cooling_reservoir");
  const isLocalCoastal = Boolean(s.isCoastal || s.water === "sea_gulf" || s.water === "open_sea" || radiusWaterTypes.has("sea_gulf") || radiusWaterTypes.has("open_sea"));
  const ecoregion = getSpotEcoregion(s.lat, s.lon, s.basinCode, s.water, s.selectedWaterName);
  let list;
  if (isSearching) {
    const geoMatches = FISH_DB.filter(f =>
      isSpeciesInGeoRange(f, s.lat, s.lon, s.basinCode, s.water, 120, radiusWaterTypes, isLocalCoastal, hasCoolingInRadius, s.selectedWaterName) &&
      matchesFishQuery(f, q)
    );
    if (geoMatches.length > 0) {
      list = geoMatches;
    } else {
      const basinMatches = FISH_DB.filter(f => f.basins.includes(s.basinCode) && matchesFishQuery(f, q));
      list = basinMatches.length > 0
        ? basinMatches
        : FISH_DB.filter(f => matchesFishQuery(f, q));
    }
  } else {
    if (s.onlyFavoritesFilter) {
      const favSet = new Set(s.favorites || []);
      const allFavs = FISH_DB.filter(f => favSet.has(f.id));
      if (allFavs.length > 0) {
        list = allFavs;
        if (s.fishGroup && s.fishGroup !== "all") {
          const grpFavs = list.filter(f => f.group === s.fishGroup);
          if (grpFavs.length > 0) list = grpFavs;
        }
      } else {
        list = [];
      }
    } else {
      const regionalPool = FISH_DB.filter(f =>
        isSpeciesInGeoRange(f, s.lat, s.lon, s.basinCode, s.water, 120, radiusWaterTypes, isLocalCoastal, hasCoolingInRadius, s.selectedWaterName)
      );
      list = s.showAllSpecies
        ? [...FISH_DB]
        : (regionalPool.length > 0 ? regionalPool : [...FISH_DB]);
      if (s.fishGroup && s.fishGroup !== "all") {
        const grpLocal = list.filter(f => f.group === s.fishGroup);
        if (grpLocal.length > 0) {
          list = grpLocal;
        } else {
          const grpBasin = FISH_DB.filter(f => Array.isArray(f.basins) && f.basins.includes(s.basinCode) && f.group === s.fishGroup);
          list = grpBasin.length > 0 ? grpBasin : FISH_DB.filter(f => f.group === s.fishGroup);
        }
      }
    }
  }
  const targetSet = new Set(Array.isArray(s.userProfile?.targetSpecies) ? s.userProfile.targetSpecies : []);
  const favSet = new Set(s.favorites || []);
  const sigOrder = ecoregion.signatureSpecies || REGIONAL_SIGNATURE_SPECIES[s.basinCode] || [];
  const sigMap = new Map(sigOrder.map((id, idx) => [id, idx]));
  const curMonth = new Date().getMonth();
  const scoreCache = new Map();
  for (const f of list) {
    const baseSc = day
      ? calcDayBest(f, day, s.method, s.water, s.depth, s.normPress, s.iceState)
      : (Array.isArray(f.monthActivity) ? (f.monthActivity[curMonth] || 55) : 55);
    const sigIdx = sigMap.has(f.id) ? sigMap.get(f.id) : -1;
    const abundanceBonus = sigIdx >= 0 ? Math.max(8, 32 - sigIdx * 2) : -8;
    const isSeaBiotope = s.water === "sea_gulf" || s.water === "open_sea";
    const matchesBiotope = Array.isArray(f.waters) && (
      f.waters.includes(s.water) ||
      (isSeaBiotope && (f.habitat === "sea" || f.waters.includes("sea_gulf") || f.waters.includes("open_sea")))
    );
    const directWaterBonus = matchesBiotope ? 10 : -8;
    const isTopSignature = sigIdx >= 0 && sigIdx <= 4;
    const legalAdjust = (f.legal === "license" && !isTopSignature) ? -6 : (f.legal === "redbook" ? -20 : (f.legal === "introduced" && !hasCoolingInRadius ? -8 : 0));
    scoreCache.set(f.id, baseSc + abundanceBonus + directWaterBonus + legalAdjust);
  }
  list.sort((a, b) => {
    if (isSearching) {
      const aStarts = normalizeSearchText(a.name).startsWith(q) ? 1 : 0;
      const bStarts = normalizeSearchText(b.name).startsWith(q) ? 1 : 0;
      if (aStarts !== bStarts) return bStarts - aStarts;
    }
    const aTarget = targetSet.has(a.id) ? 1 : 0;
    const bTarget = targetSet.has(b.id) ? 1 : 0;
    if (aTarget !== bTarget) return bTarget - aTarget;
    const aFav = favSet.has(a.id) ? 1 : 0;
    const bFav = favSet.has(b.id) ? 1 : 0;
    if (aFav !== bFav) return bFav - aFav;
    const aRed = a.legal === "redbook" ? 1 : 0;
    const bRed = b.legal === "redbook" ? 1 : 0;
    if (aRed !== bRed) return aRed - bRed;
    const aScore = scoreCache.get(a.id) ?? 50;
    const bScore = scoreCache.get(b.id) ?? 50;
    if (Math.abs(bScore - aScore) >= 3) return bScore - aScore;
    const aSig = sigMap.has(a.id) ? sigMap.get(a.id) : 999;
    const bSig = sigMap.has(b.id) ? sigMap.get(b.id) : 999;
    if (aSig !== bSig) return aSig - bSig;
    return bScore - aScore;
  });
  return list;
}
export function openFishDetail(fishId) {
  const f = FISH_DB.find(x => x.id === fishId);
  if (!f) return;
  const isRed = f.legal === "redbook";
  const isLic = f.legal === "license";
  const spawnMonthsText = (f.spawnMonth || []).map(m => RU.monthsShort[m - 1]).join(", ") || "По прогреву воды";
  const aliasesText = Array.isArray(f.aliases) && f.aliases.length > 0
    ? f.aliases.slice(0, 6).join(", ")
    : "";
  const visualHtml = renderFishVisual(f);
  const html = `
    <div class="fish-detail-modal-content" style="display:flex;flex-direction:column;gap:12px;padding-bottom:6px;">
      <!-- Верхний блок: крупная картинка рыбы в розовой рамке (1a) и смещённые под неё названия (1b) -->
      <div class="fish-detail-header">
        <div class="fish-detail-img-banner" id="detailFishImgZoomBtn" role="button" tabindex="0" aria-label="Увеличить изображение ${f.name}" title="Нажмите для полноразмерного просмотра">
          ${visualHtml}
          <span class="fish-detail-zoom-hint">Нажмите для увеличения</span>
        </div>
        <div class="fish-detail-title-col">
          <div style="font-size:var(--fs-lg);font-weight:800;line-height:1.22;color:var(--text);">${getLocalizedFishDisplayName(f, store.getState()?.basinCode, store.getState()?.locAdmin1, store.getState()?.lat, store.getState()?.lon)}</div>
          <div style="font-size:var(--fs-xs);color:var(--muted);font-style:italic;">${f.latin || ""}${f.family ? ` • ${f.family}` : ""}</div>
          ${aliasesText ? `<div style="font-size:var(--fs-xs);color:var(--accent);margin-top:2px;">Народные названия: <b>${aliasesText}</b></div>` : ""}
          <div style="margin-top:6px;display:flex;flex-wrap:wrap;gap:6px;align-items:center;">
            ${isRed
              ? createPill({ text: "Красная книга • Поймал — отпусти", tone: "bad" })
              : (isLic
                  ? createPill({ text: "По путёвке / Лицензионный вид", tone: "warn" })
                  : (f.legal === "introduced"
                      ? createPill({ text: "Вселенец / Аквакультура", tone: "purple" })
                      : createPill({ text: "Свободный любительский лов", tone: "good" })))}
          </div>
        </div>
      </div>
      <!-- Памятка рыболову -->
      ${f.handlingAdvice ? `
        <div class="card" style="padding:12px;border-radius:var(--r-sm);background:${isRed ? "var(--pill-bad-bg)" : (isLic ? "var(--pill-warn-bg)" : "var(--accent-soft-bg)")};border:1.5px solid ${isRed ? "var(--bad)" : (isLic ? "var(--warn)" : "var(--accent)")};color:${isRed ? "var(--pill-bad-text)" : "var(--text)"};font-size:var(--fs-sm);line-height:1.45;">
          <div style="font-weight:800;margin-bottom:4px;">
            ${isRed ? "ЗАПРЕТ ВЫЛОВА (КРАСНАЯ КНИГА РФ):" : (isLic ? "ПРАВИЛА ЛИЦЕНЗИОННОГО ЛОВА И ОБРАЩЕНИЯ С РЫБОЙ:" : "ПРАКТИЧЕСКАЯ ПАМЯТКА РЫБОЛОВУ:")}
          </div>
          <div>${f.handlingAdvice}</div>
        </div>
      ` : ""}
      <!-- Ключевые параметры ихтиологии -->
      <div class="fish-detail-stats-grid">
        <div class="card" style="background:var(--card);padding:10px 12px;">
          <div style="font-size:var(--fs-xs);color:var(--muted);font-weight:700;">Оптимальная температура воды</div>
          <div style="font-weight:800;font-size:var(--fs-sm);margin-top:3px;">${f.tWaterOpt[0]}–${f.tWaterOpt[1]} °C (оцепенение при ${f.tMinStop} °C)</div>
        </div>
        <div class="card" style="background:var(--card);padding:10px 12px;">
          <div style="font-size:var(--fs-xs);color:var(--muted);font-weight:700;">Рабочая глубина стоянки</div>
          <div style="font-weight:800;font-size:var(--fs-sm);margin-top:3px;">${f.depthOpt[0]}–${f.depthOpt[1]} м (макс. до ${f.depthMax} м)</div>
        </div>
        <div class="card" style="background:var(--card);padding:10px 12px;">
          <div style="font-size:var(--fs-xs);color:var(--muted);font-weight:700;">Сроки нереста</div>
          <div style="font-weight:800;font-size:var(--fs-sm);margin-top:3px;">${spawnMonthsText}</div>
        </div>
        <div class="card" style="background:var(--card);padding:10px 12px;">
          <div style="font-size:var(--fs-xs);color:var(--muted);font-weight:700;">Правила рыболовства</div>
          <div style="font-weight:800;font-size:var(--fs-sm);margin-top:3px;">${f.banMonths}</div>
        </div>
      </div>
      ${f.sizeInfo ? `
        <div class="card" style="background:var(--card);padding:11px 12px;font-size:var(--fs-sm);line-height:1.45;">
          <div style="font-size:var(--fs-xs);font-weight:800;color:var(--accent);text-transform:uppercase;margin-bottom:3px;">Размеры в уловах и трофейный потенциал</div>
          <div>${f.sizeInfo}</div>
        </div>
      ` : ""}
      <details class="klev-calm-details" open>
        <summary>
          <span>Места стоянки, снасти и рабочие приманки</span>
          <svg class="k-svg klev-calm-chevron" viewBox="0 0 24 24" fill="none"><polyline points="6 9 12 15 18 9" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </summary>
        <div class="klev-calm-body" style="font-size:var(--fs-sm);line-height:1.48;">
          <div>
            <div style="font-size:var(--fs-xs);font-weight:800;color:var(--accent);text-transform:uppercase;margin-bottom:3px;">Места стоянки, биотопы и сезонные повадки</div>
            <div>${f.baseAdvice}</div>
          </div>
          <div style="padding-top:8px;border-top:1px solid var(--border);">
            <div style="font-size:var(--fs-xs);font-weight:800;color:var(--accent);text-transform:uppercase;margin-bottom:3px;">Рекомендуемые снасти, оснастки и способы лова</div>
            <div>${f.topGear}</div>
          </div>
          ${f.feedBase ? `
            <div style="padding-top:8px;border-top:1px solid var(--border);">
              <div style="font-size:var(--fs-xs);font-weight:800;color:var(--accent);text-transform:uppercase;margin-bottom:3px;">Природная кормовая база и рабочие приманки</div>
              <div>${f.feedBase}</div>
            </div>
          ` : ""}
        </div>
      </details>
      ${f.idTraits ? `
        <details class="klev-calm-details">
          <summary>
            <span>Как распознать вид (морфологические признаки)</span>
            <svg class="k-svg klev-calm-chevron" viewBox="0 0 24 24" fill="none"><polyline points="6 9 12 15 18 9" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </summary>
          <div class="klev-calm-body" style="font-size:var(--fs-sm);line-height:1.45;">
            <div>${f.idTraits}</div>
          </div>
        </details>
      ` : ""}
    </div>
  `;
  const stickyFooterHtml = `
    <button type="button" class="btn btn-accent" id="detailSelectFishForForecastBtn" style="flex:1.3;">Выбрать для прогноза</button>
    <button type="button" class="btn" id="detailBottomCloseBtn" data-modal-close style="flex:1;"><svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg> Закрыть</button>
  `;
  openModal("Справка ихтиолога", html, (bodyEl, footerEl) => {
    const zoomBox = bodyEl?.querySelector("#detailFishImgZoomBtn");
    if (zoomBox) {
      const triggerZoom = () => {
        const loadedImg = zoomBox.querySelector("img.fish-visual-img");
        const zoomHtml = (loadedImg && loadedImg.complete && loadedImg.naturalWidth > 0)
          ? `<img class="fish-visual-img" src="${loadedImg.src}" alt="${f.name}" style="width:100%;height:auto;max-height:60vh;object-fit:contain;display:block;margin:0 auto;">`
          : renderFishVisual(f);
        openFishLightbox(f.name, f.latin || "", zoomHtml);
      };
      zoomBox.addEventListener("click", triggerZoom);
      zoomBox.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          triggerZoom();
        }
      });
    }
    const selBtn = (footerEl || bodyEl)?.querySelector("#detailSelectFishForForecastBtn");
    if (selBtn) {
      selBtn.addEventListener("click", () => {
        store.dispatch({ type: "SET_FISH", payload: f.id });
        closeModal();
        router.navigate("forecast");
        showToast(`Выбрана рыба для прогноза: ${f.name}`, "good");
        flashHighlightElement(["#bentoSwipeHeroCard", "#bentoWaveChartCard"], { scroll: true, block: "center", delayMs: 110 });
      });
    }
  }, true, {
    hideTopClose: true,
    footerHtml: stickyFooterHtml
  });
}
export function openFavoritesEditorModal() {
  let showAllInModal = false;
  let searchQuery = "";
  function renderFavModalContent(bodyEl) {
    const s = store.getState();
    const favSet = new Set(s.favorites || []);
    const ecoregion = getSpotEcoregion(s.lat, s.lon, s.basinCode, s.water, s.selectedWaterName);
    const allLocalTypes = new Set(["small_river", "big_river", "quarry", "tundra_lake", ...(s.isCoastal ? ["sea_gulf", "open_sea"] : [])]);
    const regional = FISH_DB.filter(f => isSpeciesInGeoRange(f, s.lat, s.lon, s.basinCode, s.water, 120, allLocalTypes, s.isCoastal, true, s.selectedWaterName));
    const basePool = showAllInModal ? [...FISH_DB] : (regional.length > 0 ? regional : [...FISH_DB]);
    const sorted = [...basePool].sort((a, b) => {
      const aFav = favSet.has(a.id) ? 1 : 0;
      const bFav = favSet.has(b.id) ? 1 : 0;
      if (aFav !== bFav) return bFav - aFav;
      return a.name.localeCompare(b.name, "ru");
    });
    bodyEl.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:10px;font-size:var(--fs-sm);">
        <label style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;background:var(--panel);border:1.5px solid ${s.onlyFavoritesFilter ? 'var(--accent)' : 'var(--border)'};border-radius:var(--r-sm);cursor:pointer;">
          <span style="display:flex;align-items:center;gap:10px;font-weight:800;font-size:13px;color:var(--text);min-width:0;flex:1;">
            <span class="klev-switch"><input type="checkbox" id="favModalOnlyFavCheckbox" ${s.onlyFavoritesFilter ? 'checked' : ''}><span class="klev-switch-slider"></span></span>
            <span>Отображать только избранное</span>
          </span>
          <span class="pill ${s.onlyFavoritesFilter ? 'pill-good' : 'pill-neutral'}" id="favSelectedCountPill">Выбрано: ${favSet.size}</span>
        </label>
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;width:100%;">
          <button type="button" class="btn btn-sm ${!showAllInModal ? "btn-accent" : ""}" id="favModalScopeRegBtn" style="min-height:44px;width:100%;justify-content:center;font-weight:800;">
            По региону (${regional.length})
          </button>
          <button type="button" class="btn btn-sm ${showAllInModal ? "btn-accent" : ""}" id="favModalScopeAllBtn" style="min-height:44px;width:100%;justify-content:center;font-weight:800;">
            Весь атлас РФ (${FISH_DB.length})
          </button>
          <button type="button" class="btn btn-sm" id="favModalSelectPopularBtn" style="min-height:44px;width:100%;justify-content:center;font-weight:800;">
            Топ-6 региона
          </button>
          <button type="button" class="btn btn-sm" id="favModalClearAllBtn" style="min-height:44px;width:100%;justify-content:center;font-weight:800;color:var(--bad);">
            Очистить выбор
          </button>
        </div>
        <input type="search" id="favModalSearch" class="input" value="${searchQuery}" placeholder="${ecoregion.searchPlaceholder || 'Поиск рыбы...'}" style="min-height:44px;padding:6px 12px;font-size:var(--fs-sm);">
        <div id="favModalList" style="max-height:310px;overflow-y:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:6px;padding:4px 0;">
          ${sorted.map(f => {
            const checked = favSet.has(f.id);
            const locName = getLocalizedFishDisplayName(f, s.basinCode, s.locAdmin1, s.lat, s.lon);
            const aliasStr = Array.isArray(f.aliases) ? f.aliases.join(" ") : String(f.aliases || "");
            const searchStr = normalizeSearchText(`${locName} ${f.name} ${f.latin || ""} ${aliasStr}`);
            const qNorm = normalizeSearchText(searchQuery);
            const isHidden = qNorm && !searchStr.includes(qNorm);
            return `
              <label class="fav-item-label" data-fav-id="${f.id}" data-fav-name="${searchStr}" style="display:${isHidden ? "none" : "flex"};align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;background:var(--card);border:1.5px solid ${checked ? "var(--accent)" : "var(--border)"};border-radius:var(--r-sm);cursor:pointer;font-size:var(--fs-xs);font-weight:700;">
                <span class="fav-item-title" style="min-width:0;flex:1;">${checked ? '<svg class=\"k-ico\" viewBox=\"0 0 24 24\" fill=\"none\"><path d=\"M12 2.5l2.9 6 6.6.9-4.8 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5-4.8-4.6 6.6-.9L12 2.5z\" fill=\"#fbbf24\" stroke=\"#f59e0b\" stroke-width=\"1.6\" stroke-linejoin=\"round\"/></svg> ' : '<svg class=\"k-ico\" viewBox=\"0 0 24 24\" fill=\"none\"><path d=\"M12 2.5l2.9 6 6.6.9-4.8 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5-4.8-4.6 6.6-.9L12 2.5z\" fill=\"none\" stroke=\"rgba(251,191,36,0.82)\" stroke-width=\"1.8\" stroke-linejoin=\"round\"/></svg> '}${locName}</span>
                <span class="klev-switch"><input type="checkbox" value="${f.id}" class="fav-edit-chk" ${checked ? "checked" : ""}><span class="klev-switch-slider"></span></span>
              </label>
            `;
          }).join("")}
        </div>
        <div style="padding-top:8px;border-top:1px solid var(--border);width:100%;">
          <button type="button" class="btn btn-accent" id="favModalSaveBtn" style="min-height:44px;width:100%;justify-content:center;font-weight:800;">
            Готово (${favSet.size})
          </button>
        </div>
      </div>
    `;
    const syncCheckedToStore = () => {
      const selected = Array.from(bodyEl.querySelectorAll(".fav-edit-chk:checked")).map(el => el.value);
      store.dispatch({ type: "SET_FAVORITES_LIST", payload: selected });
      const pill = bodyEl.querySelector("#favSelectedCountPill");
      if (pill) pill.textContent = `Выбрано: ${selected.length}`;
      const saveBtn = bodyEl.querySelector("#favModalSaveBtn");
      if (saveBtn) saveBtn.innerHTML = `Готово (${selected.length})`;
      return selected;
    };
    bodyEl.querySelectorAll(".fav-edit-chk").forEach(chk => {
      chk.addEventListener("change", () => {
        const label = chk.closest(".fav-item-label");
        const titleSpan = label?.querySelector(".fav-item-title");
        const fishObj = FISH_DB.find(x => x.id === chk.value);
        if (label) {
          label.style.borderColor = chk.checked ? "var(--accent)" : "var(--border)";
        }
        if (titleSpan && fishObj) {
          const locTitle = getLocalizedFishDisplayName(fishObj, s.basinCode, s.locAdmin1, s.lat, s.lon);
          titleSpan.innerHTML = `${chk.checked ? '<svg class=\"k-ico\" viewBox=\"0 0 24 24\" fill=\"none\"><path d=\"M12 2.5l2.9 6 6.6.9-4.8 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5-4.8-4.6 6.6-.9L12 2.5z\" fill=\"#fbbf24\" stroke=\"#f59e0b\" stroke-width=\"1.6\" stroke-linejoin=\"round\"/></svg> ' : '<svg class=\"k-ico\" viewBox=\"0 0 24 24\" fill=\"none\"><path d=\"M12 2.5l2.9 6 6.6.9-4.8 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5-4.8-4.6 6.6-.9L12 2.5z\" fill=\"none\" stroke=\"rgba(251,191,36,0.82)\" stroke-width=\"1.8\" stroke-linejoin=\"round\"/></svg> '}${locTitle}`;
        }
        syncCheckedToStore();
      });
    });
    const searchInput = bodyEl.querySelector("#favModalSearch");
    const items = bodyEl.querySelectorAll(".fav-item-label");
    if (searchInput) {
      searchInput.addEventListener("input", (e) => {
        searchQuery = e.target.value || "";
        const query = normalizeSearchText(searchQuery);
        items.forEach(el => {
          const name = el.getAttribute("data-fav-name") || "";
          el.style.display = (!query || name.includes(query)) ? "flex" : "none";
        });
      });
    }
    bodyEl.querySelector("#favModalScopeRegBtn")?.addEventListener("click", () => {
      showAllInModal = false;
      renderFavModalContent(bodyEl);
    });
    bodyEl.querySelector("#favModalScopeAllBtn")?.addEventListener("click", () => {
      showAllInModal = true;
      renderFavModalContent(bodyEl);
    });
    bodyEl.querySelector("#favModalSelectPopularBtn")?.addEventListener("click", () => {
      const sig = ((ecoregion && ecoregion.signatureSpecies) || (s.basinCode && REGIONAL_SIGNATURE_SPECIES[s.basinCode]) || REGIONAL_SIGNATURE_SPECIES.arctic_ob_taz || []).slice(0, 6);
      const nextFavs = Array.from(new Set([...(store.getState().favorites || []), ...sig]));
      store.dispatch({ type: "SET_FAVORITES_LIST", payload: nextFavs });
      showToast(` В Избранное добавлено ${sig.length} популярных видов региона`, "good");
      renderFavModalContent(bodyEl);
    });
    bodyEl.querySelector("#favModalClearAllBtn")?.addEventListener("click", () => {
      store.dispatch({ type: "SET_FAVORITES_LIST", payload: [] });
      showToast("Список избранного очищен", "info");
      renderFavModalContent(bodyEl);
    });
    const onlyFavChk = bodyEl.querySelector("#favModalOnlyFavCheckbox");
    if (onlyFavChk) {
      onlyFavChk.addEventListener("change", (ev) => {
        const selected = syncCheckedToStore();
        if (ev.target.checked && selected.length === 0) {
          ev.target.checked = false;
          showToast("Сначала отметьте галочкой хотя бы 1 рыбу в списке ниже", "warn");
          return;
        }
        if (Boolean(store.getState().onlyFavoritesFilter) !== Boolean(ev.target.checked)) {
          store.dispatch({ type: "TOGGLE_ONLY_FAVORITES" });
        }
        showToast(store.getState().onlyFavoritesFilter ? "Отображаются только избранные виды рыб" : "Отображаются все виды рыб в локации", "info");
        renderFavModalContent(bodyEl);
      });
    }
    bodyEl.querySelector("#favModalSaveBtn")?.addEventListener("click", () => {
      const selected = syncCheckedToStore();
      closeModal();
      showToast(selected.length ? ` Список избранного сохранён (${selected.length} видов)` : "Список избранного очищен", "good");
    });
  }
  openModal("<svg class=\"k-ico\" viewBox=\"0 0 24 24\" fill=\"none\"><path d=\"M12 2.5l2.9 6 6.6.9-4.8 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5-4.8-4.6 6.6-.9L12 2.5z\" fill=\"#fbbf24\" stroke=\"#f59e0b\" stroke-width=\"1.6\" stroke-linejoin=\"round\"/></svg> Список избранных видов рыб", "<div id=\"favModalMount\"></div>", (bodyEl) => {
    if (bodyEl) renderFavModalContent(bodyEl);
  });
}
