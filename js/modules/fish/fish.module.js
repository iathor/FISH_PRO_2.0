import { RU } from '../../i18n/ru.js?v=2.9.2-r286';
import { triggerHaptic } from '../../core/telegram.js?v=2.9.2-r286';
import { events } from '../../core/events.js?v=2.9.2-r286';
import { store } from '../../core/store.js?v=2.9.2-r286';
import { router } from '../../core/router.js?v=2.9.2-r286';
import { BASIN_CONFIGS, detectBasinByCoords, isCoastalInBasin, getSpotEcoregion, isSpeciesInGeoRange } from '../../data/basins.js?v=2.9.2-r286';
import { WATER_PROFILES, getAvailableWaterTypes } from '../../data/waters.js?v=2.9.2-r286';
import { RUSSIA_CITIES, findNearestRussianSettlement, getNearestRussianWaters } from '../../data/russia-waters.js?v=2.9.2-r286';
import { FISH_DB, getLocalizedFishDisplayName } from '../../data/species.js?v=2.9.2-r286';
import { renderFishVisual, renderFiveFish } from '../../ui/svg.js?v=2.9.2-r286';
import { createPill, showToast, openModal, closeModal, openFishLightbox, openUserAgreementModal, isUserAgreementAccepted, requestSystemNotificationsAccess, flashHighlightElement } from '../../ui/components.js?v=2.9.2-r286';
import { setLocation, detectUserPosition } from '../geo/geo.module.js?v=2.9.2-r286';
import { installShortcut, isApkOrTmaContainer, isAppInstalledOrShortcutPresent } from '../../core/pwa.js?v=2.9.2-r286';
import {
  openAuthAndBackupModal,
  openNotificationsModal,
  openOffGridCommModal,
  getCurrentFisherIdentity,
  isOwnerAdmin,
  isUserAdmin,
  isCurrentUserBetaTester,
  syncCurrentProfileToCloudIfLoggedIn,
  renderSettingsZoneTabsHtml,
  bindSettingsZoneTabs
} from '../circle/circle.module.js?v=2.9.2-r286';
import { fetchWeather } from '../weather/weather.module.js?v=2.9.2-r286';
import { checkForReleaseUpdate, isAndroidWebsiteVisitor, isRuStoreBuild, getCachedApkManifest, triggerApkFileDownload } from '../../core/updater.js?v=2.9.2-r286';
import { calcDayBest } from '../forecast/forecast.module.js?v=2.9.2-r286';
import { openFishPhotoScannerModal, analyzeFishPhotoHybrid, estimateWeightByLengthAndSpecies, getStoredGeminiApiKey, saveStoredGeminiApiKey, getLocalGeminiQuotaState, incrementLocalGeminiQuotaUsed, callGeminiClientSmart } from './scanner.js?v=2.9.2-r286';
/**
 * Региональные приоритетные виды для каждого бассейна РФ,
 * чтобы самые популярные и характерные для региона виды (например, Елец и Пелядь/Сырок в Новом Уренгое)
 * всегда находились на видном месте в начале списка.
 */
const REGIONAL_SIGNATURE_SPECIES = {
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

function escapeHtml(str) {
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
              ? createPill({ text: "<svg class=\"k-ico\" style=\"color:var(--bad);\" viewBox=\"0 0 24 24\" fill=\"none\"><circle cx=\"12\" cy=\"12\" r=\"9\" fill=\"rgba(239,68,68,0.22)\" stroke=\"#ef4444\" stroke-width=\"1.9\"/><path d=\"M6 6l12 12\" stroke=\"#ef4444\" stroke-width=\"2.1\" stroke-linecap=\"round\"/></svg> Красная книга • Поймал — отпусти", tone: "bad" })
              : (isLic
                  ? createPill({ text: "<svg class=\"k-ico\" viewBox=\"0 0 24 24\" fill=\"none\"><path d=\"M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4L12 2z\" fill=\"rgba(251,191,36,0.32)\" stroke=\"#fbbf24\" stroke-width=\"1.8\" stroke-linejoin=\"round\"/></svg> По путёвке / Лицензионный вид", tone: "warn" })
                  : (f.legal === "introduced"
                      ? createPill({ text: "<svg class=\"k-ico\" viewBox=\"0 0 24 24\" fill=\"none\"><polygon points=\"13,2 4,14 11,14 10,22 20,10 13,10\" fill=\"#fbbf24\" stroke=\"#f59e0b\" stroke-width=\"1.5\" stroke-linejoin=\"round\"/></svg> Вселенец / Аквакультура", tone: "purple" })
                      : createPill({ text: "<svg class=\"k-ico\" style=\"color:var(--good);\" viewBox=\"0 0 24 24\" fill=\"none\"><circle cx=\"12\" cy=\"12\" r=\"9\" fill=\"rgba(16,185,129,0.24)\" stroke=\"#10b981\" stroke-width=\"1.9\"/><path d=\"M8 12.5l2.7 2.7L16.5 9.5\" stroke=\"#10b981\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg> Свободный любительский лов", tone: "good" })))}
          </div>
        </div>
      </div>
      <!-- Памятка рыболову -->
      ${f.handlingAdvice ? `
        <div class="card" style="padding:12px;border-radius:var(--r-sm);background:${isRed ? "var(--pill-bad-bg)" : (isLic ? "var(--pill-warn-bg)" : "var(--accent-soft-bg)")};border:1.5px solid ${isRed ? "var(--bad)" : (isLic ? "var(--warn)" : "var(--accent)")};color:${isRed ? "var(--pill-bad-text)" : "var(--text)"};font-size:var(--fs-sm);line-height:1.45;">
          <div style="font-weight:800;margin-bottom:4px;">
            ${isRed ? "<svg class=\"k-ico\" style=\"color:var(--bad);\" viewBox=\"0 0 24 24\" fill=\"none\"><circle cx=\"12\" cy=\"12\" r=\"9.5\" fill=\"#dc2626\" stroke=\"#fca5a5\" stroke-width=\"1.8\"/><text x=\"12\" y=\"15\" text-anchor=\"middle\" fill=\"#fff\" font-size=\"7.5\" font-weight=\"900\" font-family=\"sans-serif\">SOS</text></svg> ВНИМАНИЕ! КРАСНАЯ КНИГА — ЧТО ДЕЛАТЬ ПРИ ПОИМКЕ:" : (isLic ? "<svg class=\"k-ico\" viewBox=\"0 0 24 24\" fill=\"none\"><path d=\"M12 3v18M5 7h14M5 7l-3 6h6l-3-6zm14 0l-3 6h6l-3-6zM8 21h8\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg> ПРАВИЛА ЛИЦЕНЗИОННОГО ЛОВА И ОБРАЩЕНИЯ С РЫБОЙ:" : "<svg class=\"k-ico\" style=\"color:#fbbf24;\" viewBox=\"0 0 24 24\" fill=\"none\"><path d=\"M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4L12 2z\" fill=\"rgba(251,191,36,0.32)\" stroke=\"#fbbf24\" stroke-width=\"1.8\" stroke-linejoin=\"round\"/></svg> ПРАКТИЧЕСКАЯ ПАМЯТКА РЫБОЛОВУ:")}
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
/**
 * Зона 3: « Параметры приложения и Тема оформления» (отдельно от рыб, снастей и логина/пароля)
 */
export function openAppParamsModal(onBackToHub = null) {
  const backFn = typeof onBackToHub === 'function' ? onBackToHub : (() => openProfileHubModal());
  function renderParamsBody(bodyEl) {
    const s = store.getState();
    const ident = getCurrentFisherIdentity(s);
    const prefs = ident.notifSettings || {};
    let currentAppMode = s.appMode || 'angler';
    const curTheme = s.theme || 'auto';
    bodyEl.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:10px;font-size:var(--fs-sm);">
        ${renderSettingsZoneTabsHtml('app')}
        <div class="card" style="background:var(--card);padding:10px 12px;border:1px solid var(--border);display:flex;flex-direction:column;gap:6px;">
          <label style="display:block;font-weight:800;font-size:var(--fs-xs);color:var(--accent);">РЕЖИМ ПРОГНОЗА И УРОВЕНЬ ДЕТАЛИЗАЦИИ</label>
          <div id="onbModeContainer" class="modal-grid-3">
            <button type="button" class="btn btn-sm ${currentAppMode === 'novice' ? 'btn-good' : ''}" data-onb-mode="novice" style="flex-direction:column;min-height:44px;gap:2px;">
              <span>Новичок</span>
              <span style="font-size:12px;opacity:0.85;">Светофор + ТОП-3</span>
            </button>
            <button type="button" class="btn btn-sm ${currentAppMode === 'angler' ? 'btn-accent' : ''}" data-onb-mode="angler" style="flex-direction:column;min-height:44px;gap:2px;">
              <span>Рыбак</span>
              <span style="font-size:12px;opacity:0.85;">Полный + Круг</span>
            </button>
            <button type="button" class="btn btn-sm ${currentAppMode === 'pro' ? 'btn-accent' : ''}" data-onb-mode="pro" style="flex-direction:column;min-height:44px;gap:2px;">
              <span>Профи</span>
              <span style="font-size:12px;opacity:0.85;">8 факт. + GPX</span>
            </button>
          </div>
          <div id="onbModeDescBox" style="padding:8px;background:var(--panel);border:1px solid var(--border);border-radius:var(--r-sm);font-size:12px;line-height:1.35;color:var(--text);">
            ${currentAppMode === 'novice'
              ? 'Новичок: сводка клёва, ТОП-3 рыбы и готовая снасть.'
              : (currentAppMode === 'pro'
                  ? 'Профи: 8 факторов с весами, экспорт .GPX и архив 30 дней.'
                  : 'Рыбак: почасовой прогноз, карта, атлас 115 рыб, Круг и журнал.')}
          </div>
        </div>
        <!-- Компактный объединённый блок «Уведомления и Сигналы Круга» -->
        <div class="card" style="background:var(--card);padding:12px;border:1px solid var(--border);display:flex;flex-direction:column;gap:8px;">
          <div style="font-weight:800;font-size:var(--fs-xs);color:var(--accent);">УВЕДОМЛЕНИЯ И СИГНАЛЫ КРУГА</div>
          <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;align-items:stretch;">
            <button type="button" class="btn btn-sm btn-accent" id="appParamsReqSysNotifBtn" style="min-height:44px;font-size:12px;font-weight:800;">Системные Push</button>
            <button type="button" class="btn btn-sm" id="appParamsOpenNotifHistoryBtn" style="min-height:44px;font-size:12px;font-weight:800;">История сигналов</button>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(195px,1fr));gap:6px;font-size:12px;">
            <label style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 8px;background:var(--panel);border:1px solid var(--border);border-radius:6px;cursor:pointer;">
              <span>Сигналы SOS на воде</span>
              <span class="klev-switch"><input type="checkbox" id="notifBitePush" data-app-notif-toggle="sos" ${prefs.sos !== false ? 'checked' : ''}><span class="klev-switch-slider"></span></span>
            </label>
            <label style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 8px;background:var(--panel);border:1px solid var(--border);border-radius:6px;cursor:pointer;">
              <span>Экипажи и чат экипажа</span>
              <span class="klev-switch"><input type="checkbox" id="notifShockPush" data-app-notif-toggle="crew" ${prefs.crew !== false ? 'checked' : ''}><span class="klev-switch-slider"></span></span>
            </label>
            <label style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 8px;background:var(--panel);border:1px solid var(--border);border-radius:6px;cursor:pointer;">
              <span>Сводки Круга рядом</span>
              <span class="klev-switch"><input type="checkbox" id="notifWindAlert" data-app-notif-toggle="circle" ${prefs.circle !== false ? 'checked' : ''}><span class="klev-switch-slider"></span></span>
            </label>
            <label style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 8px;background:var(--panel);border:1px solid var(--border);border-radius:6px;cursor:pointer;">
              <span>Мастерская снастей</span>
              <span class="klev-switch"><input type="checkbox" id="notifReportReply" data-app-notif-toggle="workshop" ${prefs.workshop !== false ? 'checked' : ''}><span class="klev-switch-slider"></span></span>
            </label>
            <label style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 8px;background:var(--panel);border:1px solid var(--border);border-radius:6px;cursor:pointer;">
              <span>Личные чаты рыбаков</span>
              <span class="klev-switch"><input type="checkbox" id="notifDailyDigest" data-app-notif-toggle="dm" ${prefs.dm !== false ? 'checked' : ''}><span class="klev-switch-slider"></span></span>
            </label>
            <label style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 8px;background:var(--panel);border:1px solid var(--border);border-radius:6px;cursor:pointer;">
              <span>Звук сонара и вибро</span>
              <span class="klev-switch"><input type="checkbox" id="notifSmartMute" data-app-notif-toggle="sound" ${prefs.sound !== false ? 'checked' : ''}><span class="klev-switch-slider"></span></span>
            </label>
          </div>
        </div>
        ${(() => {
          const perms = (typeof window !== 'undefined' && typeof window.__KLEV_GET_BG_PERMS_STATUS__ === 'function')
            ? window.__KLEV_GET_BG_PERMS_STATUS__()
            : { sysGpsEnabled: true, bgLocGranted: false, batteryUnrestricted: false };
          const allActive = Boolean(perms.sysGpsEnabled && perms.bgLocGranted && perms.batteryUnrestricted);
          if (allActive) return '';
          return `
            <div class="card" id="appParamsRoutePermsCard" style="background:var(--card);padding:10px 12px;border:1.5px solid var(--warn);display:flex;flex-direction:column;gap:8px;">
              <div style="font-weight:900;font-size:12px;color:var(--warn);">
                Системные разрешения для безотказной записи маршрута (отображаются только неактивные):
              </div>
              <div style="display:grid;grid-template-columns:1fr;gap:6px;font-size:12px;">
                ${!perms.sysGpsEnabled ? `
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 9px;background:var(--panel);border-radius:6px;border:1px solid var(--border);">
                    <div>
                      <b>1. Системная геолокация (GPS/ГЛОНАСС)</b>
                      <div style="font-size:12px;color:var(--warn);">Геолокация выключена — включите GPS в настройках</div>
                    </div>
                    <button type="button" class="btn btn-sm" id="settingsOpenSysLocationBtn" style="min-height:32px;font-weight:800;flex-shrink:0;">Настройки GPS</button>
                  </div>
                ` : ''}
                ${!perms.bgLocGranted ? `
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 9px;background:var(--panel);border-radius:6px;border:1px solid var(--border);">
                    <div>
                      <b>2. Работа геолокации в фоновом режиме</b>
                      <div style="font-size:12px;color:var(--muted);">Необходимо для записи пути и ведения по маршруту при выключенном экране</div>
                    </div>
                    <button type="button" class="btn btn-sm btn-accent" id="settingsReqBgLocBtn" style="min-height:32px;font-weight:800;flex-shrink:0;">Разрешить фон</button>
                  </div>
                ` : ''}
                ${!perms.batteryUnrestricted ? `
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 9px;background:var(--panel);border-radius:6px;border:1px solid var(--border);">
                    <div>
                      <b>3. Отключение экономии заряда батареи</b>
                      <div style="font-size:12px;color:var(--warn);">Отключите экономию, чтобы система не останавливала запись маршрута</div>
                    </div>
                    <button type="button" class="btn btn-sm btn-good" id="settingsReqBatteryOptBtn" style="min-height:32px;font-weight:800;flex-shrink:0;">Настроить батарею</button>
                  </div>
                ` : ''}
              </div>
            </div>
          `;
        })()}
        ${(() => {
          const weights = s.proFactorWeights || { temp: 1.0, press: 1.0, archive_shock: 1.0, circle_field: 1.0 };
          return `
            <div class="card" id="appParamsFactorCalibCard" style="background:var(--card);padding:10px 12px;border:1px solid var(--border);display:flex;flex-direction:column;gap:8px;">
              <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
                <span style="font-weight:800;font-size:var(--fs-xs);color:var(--accent);">КАЛИБРОВКА ВЕСОВ ФАКТОРОВ ПРОГНОЗА</span>
                <button type="button" class="btn btn-sm" id="appParamsResetWeightsBtn" style="min-height:26px;padding:2px 8px;font-size:12px;">Сбросить (100%)</button>
              </div>
              <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:8px;font-size:12px;">
                <div style="background:var(--panel);padding:6px 8px;border-radius:6px;border:1px solid var(--border);">
                  <div style="display:flex;justify-content:space-between;"><span>Термика воды:</span><b id="calVal_temp">${Math.round((weights.temp ?? 1) * 100)}%</b></div>
                  <input type="range" data-cal-weight="temp" min="0.5" max="1.5" step="0.1" value="${weights.temp ?? 1.0}" style="width:100%;margin-top:4px;">
                </div>
                <div style="background:var(--panel);padding:6px 8px;border-radius:6px;border:1px solid var(--border);">
                  <div style="display:flex;justify-content:space-between;"><span>Атм. давление:</span><b id="calVal_press">${Math.round((weights.press ?? 1) * 100)}%</b></div>
                  <input type="range" data-cal-weight="press" min="0.5" max="1.5" step="0.1" value="${weights.press ?? 1.0}" style="width:100%;margin-top:4px;">
                </div>
                <div style="background:var(--panel);padding:6px 8px;border-radius:6px;border:1px solid var(--border);">
                  <div style="display:flex;justify-content:space-between;"><span>Барический шок:</span><b id="calVal_archive_shock">${Math.round((weights.archive_shock ?? 1) * 100)}%</b></div>
                  <input type="range" data-cal-weight="archive_shock" min="0.5" max="1.5" step="0.1" value="${weights.archive_shock ?? 1.0}" style="width:100%;margin-top:4px;">
                </div>
                <div style="background:var(--panel);padding:6px 8px;border-radius:6px;border:1px solid var(--border);">
                  <div style="display:flex;justify-content:space-between;"><span>Сигналы Круга:</span><b id="calVal_circle_field">${Math.round((weights.circle_field ?? 1) * 100)}%</b></div>
                  <input type="range" data-cal-weight="circle_field" min="0.5" max="1.5" step="0.1" value="${weights.circle_field ?? 1.0}" style="width:100%;margin-top:4px;">
                </div>
              </div>
            </div>
          `;
        })()}
        ${(() => {
          let blockedIds = [];
          let blockedMeta = {};
          try {
            const rawIds = localStorage.getItem('klev_blocked_fisher_ids_v1');
            if (rawIds) {
              const parsedIds = JSON.parse(rawIds);
              if (Array.isArray(parsedIds)) blockedIds = parsedIds.map(x => String(x || '').trim()).filter(Boolean);
            }
          } catch (_e) {}
          try {
            const rawMeta = localStorage.getItem('klev_blocked_fishers_meta_v1');
            if (rawMeta) {
              const parsedMeta = JSON.parse(rawMeta);
              if (parsedMeta && typeof parsedMeta === 'object') blockedMeta = parsedMeta;
            }
          } catch (_e) {}
          const allBlockedKeys = Array.from(new Set([...blockedIds, ...Object.keys(blockedMeta || {})])).filter(Boolean);
          return `
            <div class="card" id="appParamsBlockedUsersCard" style="background:var(--card);padding:12px;border:1px solid var(--border);display:flex;flex-direction:column;gap:8px;">
              <div style="font-weight:800;font-size:var(--fs-xs);color:var(--accent);">ЗАБЛОКИРОВАННЫЕ ПОЛЬЗОВАТЕЛИ</div>
              ${allBlockedKeys.length === 0 ? `
                <div style="font-size:12px;color:var(--muted);padding:4px 0;">Список заблокированных пуст</div>
              ` : `
                <div style="display:flex;flex-direction:column;gap:8px;">
                  ${allBlockedKeys.map(bid => {
                    const metaRec = blockedMeta[bid];
                    const callsign = (metaRec && typeof metaRec === 'object' ? (metaRec.callsign || metaRec.name || metaRec.login) : (typeof metaRec === 'string' ? metaRec : '')) || bid;
                    const labelText = (callsign && callsign !== bid) ? `${callsign} (${bid})` : bid;
                    return `
                      <div style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px;align-items:center;padding:8px;background:var(--panel);border:1px solid var(--border);border-radius:8px;">
                        <span style="font-size:12px;font-weight:800;color:var(--text);min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(labelText)}</span>
                        <button type="button" class="btn btn-sm" data-settings-unblock-id="${escapeHtml(bid)}" style="min-height:36px;padding:4px 10px;font-size:12px;font-weight:800;">Разблокировать</button>
                      </div>
                    `;
                  }).join('')}
                </div>
              `}
            </div>
          `;
        })()}
        <div class="card" style="background:var(--card);padding:12px;border:1px solid var(--border);display:flex;flex-direction:column;gap:8px;">
          <div style="font-weight:800;font-size:var(--fs-xs);color:var(--accent);">ПРОВЕРКА ВЕРСИИ И ПРИЛОЖЕНИЕ</div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:6px;">
            ${(isUserAdmin(s) || isCurrentUserBetaTester(s)) ? `<button type="button" class="btn btn-sm" id="onbRefreshWeatherBtn">Обновить погоду</button>` : ''}
            <button type="button" class="btn btn-sm" id="onbVersionCheckBtn">Проверить версию</button>
            ${(isApkOrTmaContainer() || isAppInstalledOrShortcutPresent()) ? '' : '<button type="button" class="btn btn-sm" id="onbInstallAppBtn" data-install-app>На экран</button>'}
          </div>
          <div style="padding-top:6px;border-top:1px dashed var(--border);display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <span style="font-size:12px;color:var(--muted);">Правовая информация, авторские права и Политика (152-ФЗ • 12+)</span>
            <button type="button" class="btn btn-sm" id="onbOpenLegalAgreementBtn" style="min-height:28px;padding:3px 10px;font-size:12px;">Прочитать</button>
          </div>
          ${(isAndroidWebsiteVisitor() && !isRuStoreBuild()) ? `
            <div style="padding:8px 10px;background:rgba(16,185,129,0.10);border:1px solid var(--good);border-radius:var(--r-sm);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-top:2px;">
              <div style="min-width:0;flex:1;">
                <div style="font-weight:800;font-size:12px;color:var(--good);">Приложение для Android (.APK)</div>
                <div style="font-size:12px;color:var(--muted);">Доступна версия: <b>v${getCachedApkManifest().version || '2.8.3'}</b> (${getCachedApkManifest().fileSize || '7.9 МБ'})</div>
              </div>
              <button type="button" class="btn btn-sm btn-good" id="onbDownloadAndroidApkBtn" style="font-weight:800;">Скачать APK (v${getCachedApkManifest().version || '2.8.3'})</button>
            </div>
          ` : ''}
        </div>
      </div>
    `;
    bindSettingsZoneTabs(bodyEl);
    bodyEl.querySelector('#settingsOpenSysLocationBtn')?.addEventListener('click', () => {
      if (typeof window !== 'undefined' && typeof window.__KLEV_REQ_ROUTE_PERMS__ === 'function') {
        window.__KLEV_REQ_ROUTE_PERMS__('gps', () => openAppParamsModal(onBackToHub));
      }
    });
    bodyEl.querySelector('#settingsReqBgLocBtn')?.addEventListener('click', () => {
      if (typeof window !== 'undefined' && typeof window.__KLEV_REQ_ROUTE_PERMS__ === 'function') {
        window.__KLEV_REQ_ROUTE_PERMS__('bg', () => openAppParamsModal(onBackToHub));
      }
    });
    bodyEl.querySelector('#settingsReqBatteryOptBtn')?.addEventListener('click', () => {
      if (typeof window !== 'undefined' && typeof window.__KLEV_REQ_ROUTE_PERMS__ === 'function') {
        window.__KLEV_REQ_ROUTE_PERMS__('battery', () => openAppParamsModal(onBackToHub));
      }
    });
    bodyEl.querySelectorAll('[data-onb-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (typeof window !== 'undefined' && typeof window.__KLEV_IS_MOBILE_GUEST__ === 'function' && window.__KLEV_IS_MOBILE_GUEST__()) {
          if (typeof window.__KLEV_PROMPT_GUEST_AUTH__ === 'function') {
            window.__KLEV_PROMPT_GUEST_AUTH__('Сначала войдите в аккаунт — переключение режимов «Новичок / Рыбак / Профи» доступно после авторизации');
          }
          return;
        }
        currentAppMode = btn.getAttribute('data-onb-mode') || 'angler';
        store.dispatch({ type: 'SET_APP_MODE', payload: currentAppMode });
        syncCurrentProfileToCloudIfLoggedIn();
        bodyEl.querySelectorAll('[data-onb-mode]').forEach(b => {
          const m = b.getAttribute('data-onb-mode');
          b.classList.remove('btn-good', 'btn-accent');
          if (m === currentAppMode) {
            b.classList.add(m === 'novice' ? 'btn-good' : 'btn-accent');
          }
        });
        const descBox = bodyEl.querySelector('#onbModeDescBox');
        if (descBox) {
          descBox.textContent = currentAppMode === 'novice'
            ? 'Новичок: сводка клёва, ТОП-3 рыбы и готовая снасть.'
            : (currentAppMode === 'pro'
                ? 'Профи: 8 факторов с весами, экспорт .GPX и архив 30 дней.'
                : 'Рыбак: почасовой прогноз, карта, атлас 115 рыб, Круг и журнал.');
        }
        showToast('Режим прогноза сохранён', 'good');
      });
    });
    bodyEl.querySelector('#onbToggleLiquidGlassBtn')?.addEventListener('click', (ev) => {
      const nextLg = !(store.getState().liquidGlass !== false);
      store.dispatch({ type: 'SET_LIQUID_GLASS', payload: nextLg });
      syncCurrentProfileToCloudIfLoggedIn();
      if (typeof window.__KLEV_APPLY_LIQUID_GLASS__ === 'function') {
        window.__KLEV_APPLY_LIQUID_GLASS__(nextLg, true);
      }
      const b = ev.currentTarget;
      b.classList.toggle('btn-good', nextLg);
      b.textContent = nextLg ? 'ВКЛ' : 'ВЫКЛ';
    });
    bodyEl.querySelectorAll('[data-settings-unblock-id]').forEach(btn => {
      btn.addEventListener('click', () => {
        const targetId = String(btn.getAttribute('data-settings-unblock-id') || '').trim();
        if (!targetId) return;
        try {
          const rawIds = localStorage.getItem('klev_blocked_fisher_ids_v1');
          if (rawIds) {
            const arr = JSON.parse(rawIds);
            if (Array.isArray(arr)) {
              const nextArr = arr.filter(x => String(x || '').trim() !== targetId);
              localStorage.setItem('klev_blocked_fisher_ids_v1', JSON.stringify(nextArr));
            }
          }
        } catch (_e) {}
        try {
          const rawMeta = localStorage.getItem('klev_blocked_fishers_meta_v1');
          if (rawMeta) {
            const obj = JSON.parse(rawMeta);
            if (obj && typeof obj === 'object') {
              delete obj[targetId];
              localStorage.setItem('klev_blocked_fishers_meta_v1', JSON.stringify(obj));
            }
          }
        } catch (_e) {}
        try {
          if (typeof window !== 'undefined' && typeof window.__KLEV_UNBLOCK_FISHER__ === 'function') {
            window.__KLEV_UNBLOCK_FISHER__(targetId);
          }
        } catch (_e) {}
        showToast('Пользователь разблокирован', 'good');
        renderParamsBody(bodyEl);
      });
    });
    bodyEl.querySelectorAll('[data-onb-theme]').forEach(btn => {
      btn.addEventListener('click', () => {
        const nextTheme = btn.getAttribute('data-onb-theme') || 'auto';
        store.dispatch({ type: 'SET_THEME', payload: nextTheme });
        syncCurrentProfileToCloudIfLoggedIn();
        if (typeof window.__KLEV_APPLY_THEME__ === 'function') {
          window.__KLEV_APPLY_THEME__(nextTheme, true);
        }
        bodyEl.querySelectorAll('[data-onb-theme]').forEach(b => {
          b.classList.toggle('btn-accent', b.getAttribute('data-onb-theme') === nextTheme);
        });
      });
    });
    bodyEl.querySelectorAll('[data-app-notif-toggle]').forEach(chk => {
      chk.addEventListener('change', () => {
        const key = chk.getAttribute('data-app-notif-toggle');
        store.dispatch({
          type: 'UPDATE_USER_PROFILE',
          payload: {
            notifSettings: { [key]: chk.checked }
          }
        });
        syncCurrentProfileToCloudIfLoggedIn();
        showToast('Настройки уведомлений сохранены', 'good');
      });
    });
    bodyEl.querySelector('#appParamsReqSysNotifBtn')?.addEventListener('click', async () => {
      await requestSystemNotificationsAccess();
    });
    bodyEl.querySelector('#appParamsOpenNotifHistoryBtn')?.addEventListener('click', () => {
      openNotificationsModal(() => openAppParamsModal(onBackToHub));
    });
    bodyEl.querySelector('#onbRefreshWeatherBtn')?.addEventListener('click', () => {
      const st = store.getState();
      closeModal();
      fetchWeather(st.lat, st.lon, true);
    });
    bodyEl.querySelector('#onbInstallAppBtn')?.addEventListener('click', () => {
      installShortcut();
    });
    bodyEl.querySelector('#onbVersionCheckBtn')?.addEventListener('click', () => {
      closeModal();
      checkForReleaseUpdate({ manual: true });
    });
    bodyEl.querySelector('#onbOpenLegalAgreementBtn')?.addEventListener('click', () => {
      openUserAgreementModal({ requireVerification: false });
    });
    bodyEl.querySelector('#onbDownloadAndroidApkBtn')?.addEventListener('click', () => {
      triggerApkFileDownload();
    });
    bodyEl.querySelectorAll('[data-cal-weight]').forEach(rng => {
      rng.addEventListener('input', (ev) => {
        const k = rng.getAttribute('data-cal-weight');
        const v = parseFloat(ev.target.value) || 1.0;
        const lbl = bodyEl.querySelector(`#calVal_${k}`);
        if (lbl) lbl.textContent = `${Math.round(v * 100)}%`;
        store.dispatch({ type: 'SET_PRO_FACTOR_WEIGHT', payload: { key: k, val: v } });
      });
    });
    bodyEl.querySelector('#appParamsResetWeightsBtn')?.addEventListener('click', () => {
      store.dispatch({ type: 'SET_PRO_FACTOR_WEIGHT', payload: null });
      renderParamsBody(bodyEl);
      showToast('Веса факторов прогноза сброшены на 100%', 'good');
    });

  }
  openModal('Система', '<div id="appParamsMount"></div>', (bodyEl) => {
    if (bodyEl) renderParamsBody(bodyEl);
  }, true, { onBack: backFn });
}
/**
 * Зона 2: « Моя рыбалка: Локация, Водоёмы, Снасти и Рыбы» (отдельно от логина/пароля и параметров приложения)
 */
export function openFishingPrefsModal(isEditMode = true, onBackToHub = null) {
  const s = store.getState();
  let currentLat = s.lat;
  let currentLon = s.lon;
  let currentBasin = s.basinCode || 'arctic_ob_taz';
  let currentCityName = ((s.locLabel && !String(s.locLabel).includes('определяется')) ? s.locLabel : '') || s.locAdmin2 || 'Водоём РФ';
  const currentAppMode = s.appMode || 'angler';
  const selectedWaters = new Set(
    (s.userProfile?.preferredWaters && s.userProfile.preferredWaters.length)
      ? s.userProfile.preferredWaters
      : [s.water || 'small_river']
  );
  const selectedMethods = new Set(
    (s.userProfile?.preferredMethods && s.userProfile.preferredMethods.length)
      ? s.userProfile.preferredMethods
      : [s.method || 'spin_micro']
  );
  const selectedFishes = new Set(
    isEditMode
      ? ((Array.isArray(s.userProfile?.targetSpecies) && s.userProfile.targetSpecies.length > 0)
          ? s.userProfile.targetSpecies
          : (s.favoritesExplicitlySet ? (s.favorites || []) : []))
      : []
  );
  const TACKLE_OPTIONS = [
    { val: 'spin_micro', text: 'Нано-джиг / Мормышинг / Ультралайт (0.2–5 г)' },
    { val: 'spin_jig', text: 'Спиннинг джиговый (средний и тяжёлый)' },
    { val: 'spin_lure', text: 'Спиннинг: блёсны и воблеры (твичинг / перекат)' },
    { val: 'bottom', text: 'Донная снасть (фидер / пикер / кормушка)' },
    { val: 'float', text: 'Поплавочная удочка (маховая / в проводку)' },
    { val: 'winter_jig', text: 'Зимняя мормышка / безмотылка' },
    { val: 'winter_lure', text: 'Зимнее блеснение (балансир / виб)' },
    { val: 'fly', text: 'Нахлыст / Бомбарда (мушка / нимфа)' },
    { val: 'sea_rock', text: 'Морской рокфишинг / прибрежный джиг' }
  ];
  function getSortedRegionalSpecies(basin) {
    const isSea = isCoastalInBasin(basin, currentLat, currentLon);
    const primaryW = Array.from(selectedWaters)[0] || s.water || 'small_river';
    const ecoreg = getSpotEcoregion(currentLat, currentLon, basin, primaryW, '');
    const sigOrder = ecoreg.signatureSpecies || REGIONAL_SIGNATURE_SPECIES[basin] || [];
    const sigMap = new Map(sigOrder.map((id, idx) => [id, idx]));
    const localTypes = new Set(['small_river', 'big_river', 'quarry', 'tundra_lake', ...(isSea ? ['sea_gulf', 'open_sea'] : [])]);
    return FISH_DB
      .filter(f => f.legal !== 'redbook' && isSpeciesInGeoRange(f, currentLat, currentLon, basin, primaryW, 120, localTypes, isSea, false, ''))
      .sort((a, b) => {
        const aSig = sigMap.has(a.id) ? sigMap.get(a.id) : 999;
        const bSig = sigMap.has(b.id) ? sigMap.get(b.id) : 999;
        if (aSig !== bSig) return aSig - bSig;
        return a.name.localeCompare(b.name, 'ru');
      });
  }
  function getFishingBodyHtml() {
    const availWaters = getAvailableWaterTypes(currentBasin, currentLat, currentLon);
    const regionalSpecies = getSortedRegionalSpecies(currentBasin);
    const isSeaCoastal = isCoastalInBasin(currentBasin, currentLat, currentLon);
    return `
      <div style="display:flex;flex-direction:column;gap:12px;font-size:var(--fs-sm);">
        ${renderSettingsZoneTabsHtml('fishing')}
        <!-- ШАГ 1: ЛОКАЦИЯ И РЕГИОН -->
        <div class="card" style="background:var(--card);padding:11px 12px;border:1px solid var(--border);">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;gap:6px;flex-wrap:wrap;">
            <label style="font-weight:800;font-size:var(--fs-xs);color:var(--accent);">1. ГОРОД / РЕГИОН ЛОВЛИ</label>
            <button type="button" class="btn btn-sm" id="onbGpsBtn">Мой GPS</button>
          </div>
          <select id="onbCitySelect" class="input" style="width:100%;min-height:44px;font-weight:800;">
            ${(() => {
              const sortedCities = [...RUSSIA_CITIES].sort((a, b) => {
                const aSel = (a.name === currentCityName || a.name === s.locLabel);
                const bSel = (b.name === currentCityName || b.name === s.locLabel);
                if (aSel && !bSel) return -1;
                if (!aSel && bSel) return 1;
                return 0;
              });
              return sortedCities.map((c, idx) => `
                <option value="${c.lat},${c.lon},${c.name},${c.admin1}" ${idx === 0 ? 'selected' : ''}>
                  ${idx === 0 ? '' : ''}${c.name} (${c.admin1})
                </option>
              `).join('');
            })()}
          </select>
          <div id="onbLocHint" style="font-size:var(--fs-xs);color:var(--accent);margin-top:5px;font-weight:700;line-height:1.35;">
            Бассейн: ${getSpotEcoregion(currentLat, currentLon, currentBasin, s.water, '').displayBasinName || BASIN_CONFIGS[currentBasin]?.name || 'РФ'} ${isSeaCoastal ? '• Морское побережье' : '• Пресноводный бассейн'}
          </div>
        </div>
        <!-- ШАГ 2: ТИПЫ ВОДОЁМОВ -->
        <div class="card" style="background:var(--card);padding:11px 12px;border:1px solid var(--border);">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;gap:6px;flex-wrap:wrap;">
            <label style="font-weight:800;font-size:var(--fs-xs);color:var(--accent);">2. ТИПЫ ВОДОЁМОВ</label>
            <span style="font-size:var(--fs-xs);color:var(--muted);font-weight:700;">отмечено: <b id="onbWatersCount">${selectedWaters.size}</b></span>
          </div>
          ${(() => {
            const nearW = getNearestRussianWaters(currentLat, currentLon, currentBasin, isSeaCoastal, 36, 120);
            const curWName = String(s.selectedWaterName || '').toLowerCase().trim();
            nearW.sort((a, b) => {
              const aExact = Boolean(curWName && String(a.name || '').toLowerCase() === curWName);
              const bExact = Boolean(curWName && String(b.name || '').toLowerCase() === curWName);
              if (aExact && !bExact) return -1;
              if (!aExact && bExact) return 1;
              return (a.distKm || 0) - (b.distKm || 0);
            });
            return `
              <div style="margin-bottom:8px;">
                <label for="onbSpecificWaterSelect" style="display:block;font-size:12px;color:var(--muted);font-weight:700;margin-bottom:4px;">Выбрать водоём из раскрывающегося списка (${nearW.length} в регионе):</label>
                <select id="onbSpecificWaterSelect" class="input" style="width:100%;min-height:44px;font-weight:800;">
                  ${nearW.map((w, idx) => {
                    const cleanLbl = String(w.label || w.name || '').replace(/<svg[\s\S]*?<\/svg>/gi, '').replace(/<[^>]+>/g, '').replace(/\s*\[[^\]]*\]/g, '').trim();
                    return `<option value="${w.wType}|${w.name}|${w.defDepth || 2.0}" ${idx === 0 ? 'selected' : ''}>${idx === 0 ? '' : ''}${cleanLbl}</option>`;
                  }).join('')}
                </select>
              </div>
            `;
          })()}
          <div id="onbWatersContainer" class="modal-chip-wrap">
            ${availWaters.map(w => {
              const active = selectedWaters.has(w.id);
              return `<button type="button" class="w-chip ${active ? 'active' : ''}" data-onb-water="${w.id}">${active ? '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4L12 2z" fill="rgba(251,191,36,0.32)" stroke="#fbbf24" stroke-width="1.8" stroke-linejoin="round"/></svg> ' : ''}${w.name}</button>`;
            }).join('')}
          </div>
        </div>
        <!-- ШАГ 3: СНАСТИ -->
        <div class="card" style="background:var(--card);padding:11px 12px;border:1px solid var(--border);">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;gap:6px;flex-wrap:wrap;">
            <label style="font-weight:800;font-size:var(--fs-xs);color:var(--accent);">3. ВАШИ СНАСТИ</label>
            <span style="font-size:var(--fs-xs);color:var(--muted);font-weight:700;">отмечено: <b id="onbMethodsCount">${selectedMethods.size}</b></span>
          </div>
          <div id="onbMethodsContainer" class="modal-chip-wrap">
            ${TACKLE_OPTIONS.map(m => {
              const active = selectedMethods.has(m.val);
              return `<button type="button" class="w-chip ${active ? 'active' : ''}" data-onb-method="${m.val}">${active ? '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4L12 2z" fill="rgba(251,191,36,0.32)" stroke="#fbbf24" stroke-width="1.8" stroke-linejoin="round"/></svg> ' : ''}${m.text}</button>`;
            }).join('')}
          </div>
        </div>
        <!-- ШАГ 4: ЦЕЛЕВЫЕ РЫБЫ В ИЗБРАННОЕ -->
        <div class="card" style="background:var(--card);padding:11px 12px;border:1px solid var(--border);">
          <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:8px;">
            <label style="font-weight:800;font-size:var(--fs-xs);color:var(--accent);">4. ИЗБРАННЫЕ ВИДЫ РЫБ РЕГИОНА</label>
            <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;width:100%;">
              <button type="button" class="btn btn-sm btn-accent" id="onbSelectTypicalBtn" style="min-height:44px;width:100%;justify-content:center;font-weight:800;">Топ-7 региона</button>
              <button type="button" class="btn btn-sm" id="onbClearFishBtn" style="min-height:44px;width:100%;justify-content:center;font-weight:800;"><svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg> Очистить</button>
            </div>
          </div>
          <div id="onbSpeciesChips" class="modal-chip-wrap" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;align-items:stretch;max-height:200px;overflow-y:auto;padding:4px 0;">
            ${regionalSpecies.map(f => {
              const active = selectedFishes.has(f.id);
              return `<button type="button" class="w-chip ${active ? 'active' : ''}" data-onb-fish="${f.id}" data-fish-label="${f.name}" style="justify-content:flex-start;min-height:44px;padding:6px 10px;">${active ? '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5-4.8-4.6 6.6-.9L12 2.5z" fill="#fbbf24" stroke="#f59e0b" stroke-width="1.6" stroke-linejoin="round"/></svg> ' : '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5-4.8-4.6 6.6-.9L12 2.5z" fill="none" stroke="rgba(251,191,36,0.82)" stroke-width="1.8" stroke-linejoin="round"/></svg> '}<span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${f.name}</span></button>`;
            }).join('')}
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:stretch;">
          ${!isEditMode ? `
            <button type="button" class="btn" id="onbLaterBtn" style="grid-column:1 / -1;min-height:44px;font-weight:800;">Заполню позже</button>
          ` : ''}
          <button type="button" class="btn btn-good" id="onbSaveBtn" style="min-height:44px;font-weight:800;">
            Сохранить настройки
          </button>
          <button type="button" class="btn" id="onbCopyDiagLogBtn" style="min-height:44px;font-weight:800;">
            Лог ошибок
          </button>
        </div>
      </div>
    `;
  }
  const backFn = typeof onBackToHub === 'function' ? onBackToHub : (isEditMode ? (() => openProfileHubModal()) : null);
  openModal(
    isEditMode ? 'Моя рыбалка: Локация, Снасти и Рыбы' : 'Стартовая настройка рыбалки',
    getFishingBodyHtml(),
    (bodyEl) => {
      if (!bodyEl) return;
      bindSettingsZoneTabs(bodyEl);
      function bindWaters(container) {
        if (!container) return;
        container.querySelectorAll('[data-onb-water]').forEach(btn => {
          btn.addEventListener('click', () => {
            const wid = btn.getAttribute('data-onb-water');
            if (selectedWaters.has(wid)) {
              if (selectedWaters.size > 1) {
                selectedWaters.delete(wid);
                btn.classList.remove('active');
                
              } else {
                showToast('Должен быть выбран хотя бы один тип водоёма', 'warn');
              }
            } else {
              selectedWaters.add(wid);
              btn.classList.add('active');
              
            }
            const cnt = bodyEl.querySelector('#onbWatersCount');
            if (cnt) cnt.textContent = selectedWaters.size;
          });
        });
      }
      function bindMethods(container) {
        if (!container) return;
        container.querySelectorAll('[data-onb-method]').forEach(btn => {
          btn.addEventListener('click', () => {
            const mid = btn.getAttribute('data-onb-method');
            if (selectedMethods.has(mid)) {
              if (selectedMethods.size > 1) {
                selectedMethods.delete(mid);
                btn.classList.remove('active');
                
              } else {
                showToast('Должна быть выбрана хотя бы одна снасть', 'warn');
              }
            } else {
              selectedMethods.add(mid);
              btn.classList.add('active');
              
            }
            const cnt = bodyEl.querySelector('#onbMethodsCount');
            if (cnt) cnt.textContent = selectedMethods.size;
          });
        });
      }
      function syncChipStarHtml(btn, isActive) {
        const fname = btn.getAttribute('data-fish-label') || btn.textContent.trim();
        btn.innerHTML = `${isActive ? '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5-4.8-4.6 6.6-.9L12 2.5z" fill="#fbbf24" stroke="#f59e0b" stroke-width="1.6" stroke-linejoin="round"/></svg> ' : '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5-4.8-4.6 6.6-.9L12 2.5z" fill="none" stroke="rgba(251,191,36,0.82)" stroke-width="1.8" stroke-linejoin="round"/></svg> '}<span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${fname}</span>`;
      }
      function bindFishChips(container) {
        if (!container) return;
        container.querySelectorAll('[data-onb-fish]').forEach(btn => {
          btn.addEventListener('click', () => {
            const fid = btn.getAttribute('data-onb-fish');
            if (selectedFishes.has(fid)) {
              selectedFishes.delete(fid);
              btn.classList.remove('active');
              syncChipStarHtml(btn, false);
            } else {
              selectedFishes.add(fid);
              btn.classList.add('active');
              syncChipStarHtml(btn, true);
            }
          });
        });
      }
      bindWaters(bodyEl.querySelector('#onbWatersContainer'));
      bindMethods(bodyEl.querySelector('#onbMethodsContainer'));
      bindFishChips(bodyEl.querySelector('#onbSpeciesChips'));
      bodyEl.querySelector('#onbSelectTypicalBtn')?.addEventListener('click', () => {
        const regionalSpecies = getSortedRegionalSpecies(currentBasin);
        const typical = regionalSpecies.slice(0, 7).map(f => f.id);
        selectedFishes.clear();
        typical.forEach(id => selectedFishes.add(id));
        const speciesContainer = bodyEl.querySelector('#onbSpeciesChips');
        if (speciesContainer) {
          speciesContainer.querySelectorAll('[data-onb-fish]').forEach(btn => {
            const fid = btn.getAttribute('data-onb-fish');
            const active = selectedFishes.has(fid);
            btn.classList.toggle('active', active);
            syncChipStarHtml(btn, active);
          });
        }
        showToast(`Отмечено ${typical.length} характерных видов региона`, 'good');
      });
      bodyEl.querySelector('#onbClearFishBtn')?.addEventListener('click', () => {
        selectedFishes.clear();
        const speciesContainer = bodyEl.querySelector('#onbSpeciesChips');
        if (speciesContainer) {
          speciesContainer.querySelectorAll('[data-onb-fish]').forEach(btn => {
            btn.classList.remove('active');
            syncChipStarHtml(btn, false);
          });
        }
        showToast('Список избранных рыб очищен', 'info');
      });
      const citySelect = bodyEl.querySelector('#onbCitySelect');
      function applyModalLocation(latVal, lonVal, cName, cAdmin, sourceType = 'manual') {
        currentLat = Math.round(latVal * 10000) / 10000;
        currentLon = Math.round(lonVal * 10000) / 10000;
        currentCityName = cName;
        currentBasin = detectBasinByCoords(currentLat, currentLon);
        store.dispatch({
          type: 'SET_LOCATION_LABELS',
          payload: { locLabel: cName, locAdmin1: cAdmin || cName, locAdmin2: cName }
        });
        setLocation(currentLat, currentLon, sourceType === 'manual');
        if (citySelect) {
          const opts = Array.from(citySelect.options);
          const matchOpt = opts.find(o => o.value.split(',')[2] === cName);
          if (matchOpt) {
            citySelect.value = matchOpt.value;
          } else {
            const customVal = `${currentLat},${currentLon},${cName},${cAdmin || 'Россия'}`;
            let customOpt = bodyEl.querySelector('#onbCustomGpsOpt');
            if (!customOpt) {
              customOpt = document.createElement('option');
              customOpt.id = 'onbCustomGpsOpt';
              citySelect.prepend(customOpt);
            }
            customOpt.value = customVal;
            customOpt.textContent = `${cName} (${cAdmin || 'По геолокации'})`;
            citySelect.value = customVal;
          }
        }
        const isSeaCoastal = isCoastalInBasin(currentBasin, currentLat, currentLon);
        const hint = bodyEl.querySelector('#onbLocHint');
        if (hint) {
          const coordPart = sourceType !== 'manual' ? `<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10z" fill="rgba(239,68,68,0.22)" stroke="#ef4444" stroke-width="1.9"/><circle cx="12" cy="11" r="2.3" fill="#ef4444"/></svg> ${cName} (${currentLat.toFixed(2)}°N, ${currentLon.toFixed(2)}°E) • ` : '';
          hint.innerHTML = `${coordPart}Бассейн: ${getSpotEcoregion(currentLat, currentLon, currentBasin, s.water, '').displayBasinName || BASIN_CONFIGS[currentBasin]?.name || 'РФ'} ${isSeaCoastal ? '• Морское побережье' : '• Пресноводный бассейн'}`;
        }
        const availWaters = getAvailableWaterTypes(currentBasin, currentLat, currentLon);
        const validWaterIds = new Set(availWaters.map(w => w.id));
        const filteredWaters = Array.from(selectedWaters).filter(w => validWaterIds.has(w));
        selectedWaters.clear();
        if (filteredWaters.length) {
          filteredWaters.forEach(w => selectedWaters.add(w));
        } else if (availWaters.length) {
          selectedWaters.add(availWaters[0].id);
        }
        const watersContainer = bodyEl.querySelector('#onbWatersContainer');
        if (watersContainer) {
          watersContainer.innerHTML = availWaters.map(w => {
            const active = selectedWaters.has(w.id);
            return `<button type="button" class="w-chip ${active ? 'active' : ''}" data-onb-water="${w.id}">${active ? '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4L12 2z" fill="rgba(251,191,36,0.32)" stroke="#fbbf24" stroke-width="1.8" stroke-linejoin="round"/></svg> ' : ''}${w.name}</button>`;
          }).join('');
          bindWaters(watersContainer);
          const cnt = bodyEl.querySelector('#onbWatersCount');
          if (cnt) cnt.textContent = selectedWaters.size;
        }
        const regionalSpecies = getSortedRegionalSpecies(currentBasin);
        const speciesContainer = bodyEl.querySelector('#onbSpeciesChips');
        if (speciesContainer) {
          speciesContainer.innerHTML = regionalSpecies.map(f => {
            const active = selectedFishes.has(f.id);
            return `<button type="button" class="w-chip ${active ? 'active' : ''}" data-onb-fish="${f.id}" data-fish-label="${f.name}" style="justify-content:flex-start;min-height:44px;padding:6px 10px;">${active ? '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5-4.8-4.6 6.6-.9L12 2.5z" fill="#fbbf24" stroke="#f59e0b" stroke-width="1.6" stroke-linejoin="round"/></svg> ' : '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5-4.8-4.6 6.6-.9L12 2.5z" fill="none" stroke="rgba(251,191,36,0.82)" stroke-width="1.8" stroke-linejoin="round"/></svg> '}<span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${f.name}</span></button>`;
          }).join('');
          bindFishChips(speciesContainer);
        }
      }
      if (citySelect) {
        citySelect.addEventListener('change', (e) => {
          const [latStr, lonStr, cName, cAdmin] = e.target.value.split(',');
          applyModalLocation(parseFloat(latStr), parseFloat(lonStr), cName, cAdmin, 'manual');
        });
      }
      const gpsBtn = bodyEl.querySelector('#onbGpsBtn');
      if (gpsBtn) {
        gpsBtn.addEventListener('click', async () => {
          gpsBtn.innerHTML = 'Поиск...';
          gpsBtn.disabled = true;
          try {
            const geoRes = await detectUserPosition();
            gpsBtn.disabled = false;
            if (geoRes && Number.isFinite(geoRes.lat) && Number.isFinite(geoRes.lon)) {
              const near = findNearestRussianSettlement(geoRes.lat, geoRes.lon);
              const cName = (near && near.distKm <= 75) ? near.name : (geoRes.city || 'Моя точка');
              const cAdmin = (near && near.distKm <= 75) ? near.admin1 : (geoRes.region || 'Россия');
              applyModalLocation(geoRes.lat, geoRes.lon, cName, cAdmin, geoRes.source);
              gpsBtn.innerHTML = geoRes.source === 'ip' ? 'По сети' : 'Найдено';
              showToast(` Локация определена: ${cName}`, 'good');
            } else {
              gpsBtn.innerHTML = 'Выберите в списке';
              showToast('Выберите город в списке Шага 1', 'info');
            }
          } catch (e) {
            gpsBtn.disabled = false;
            gpsBtn.innerHTML = 'Выберите в списке';
          }
        });
      }
      bodyEl.querySelector('#onbLaterBtn')?.addEventListener('click', () => {
        store.dispatch({
          type: 'SAVE_ONBOARDING',
          payload: {
            appMode: currentAppMode,
            water: s.water,
            method: s.method,
            fishId: s.fishId || 'pike',
            targetSpecies: isEditMode ? (s.favorites || []) : []
          }
        });
        closeModal();
        showToast('Профиль сохранён', 'info');
      });
      bodyEl.querySelector('#onbCopyDiagLogBtn')?.addEventListener('click', async () => {
        const ring = typeof window !== 'undefined' && typeof window.__KLEV_GET_DIAG_LOG__ === 'function'
          ? window.__KLEV_GET_DIAG_LOG__()
          : '';
        const txt = ring || 'Ошибок в текущей сессии не зафиксировано.';
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(txt);
          }
          showToast(ring ? 'Диагностический лог скопирован в буфер обмена' : 'Ошибок в текущей сессии нет', 'good');
        } catch (_e) {
          showToast('Не удалось скопировать лог', 'warn');
        }
      });
      bodyEl.querySelector('#onbSaveBtn')?.addEventListener('click', () => {
        const preferredWatersArr = Array.from(selectedWaters);
        const preferredMethodsArr = Array.from(selectedMethods);
        const primaryWater = preferredWatersArr[0] || s.water || 'small_river';
        const primaryMethod = preferredMethodsArr[0] || s.method || 'spin_micro';
        const favArray = Array.from(selectedFishes);
        const regionalSpecies = getSortedRegionalSpecies(currentBasin);
        const targetFish = favArray[0] || s.fishId || regionalSpecies[0]?.id || 'pike';
        store.dispatch({
          type: 'SAVE_ONBOARDING',
          payload: {
            appMode: store.getState().appMode || currentAppMode,
            water: primaryWater,
            method: primaryMethod,
            fishId: targetFish,
            targetSpecies: favArray,
            preferredWaters: preferredWatersArr,
            preferredMethods: preferredMethodsArr
          }
        });
        if (!Array.isArray(s.favorites) || s.favorites.length === 0) { store.dispatch({ type: 'SET_FAVORITES_LIST', payload: favArray }); }
        const specSelVal = bodyEl.querySelector('#onbSpecificWaterSelect')?.value || '';
        const [specWType, specWName, specDefD] = specSelVal.split('|');
        const effWaterType = specWType || primaryWater;
        const effDepth = parseFloat(specDefD) || WATER_PROFILES[effWaterType]?.defD || 1.5;
        store.dispatch({ type: 'SET_WATER', payload: { water: effWaterType, depth: effDepth, selectedWaterName: specWName || s.selectedWaterName || '' } });
        store.dispatch({ type: 'SET_METHOD', payload: primaryMethod });
        store.dispatch({ type: 'SET_FISH', payload: targetFish });
        syncCurrentProfileToCloudIfLoggedIn();
        closeModal();
        showToast(' Настройки рыбалки (локация, водоёмы, снасти, рыбы) сохранены!', 'good');
      });
    },
    true,
    { onBack: backFn }
  );
}
/**
 * Центральный хаб « Профиль и настройки» с разделением на 4 отдельные зоны ответственности
 */
export function openProfileHubModal() {
  openAuthAndBackupModal(null);
  return;
  const s = store.getState();
  const ident = getCurrentFisherIdentity(s);
  const ownerMode = isOwnerAdmin(s);
  const adminMode = isUserAdmin(s);
  const savedLogin = s.userProfile?.login || (ident.callsign !== 'Рыболов' ? ident.callsign : '');
  const modeLabels = { novice: 'Новичок', angler: 'Рыбак', pro: 'Профи' };
  const themeLabels = { auto: 'Авто (День/Ночь)', dark: 'Тёмная', light: 'Светлая', contrast: 'OLED (Контраст)' };
  const favCount = Array.isArray(s.favorites) ? s.favorites.length : 0;
  const uaAccepted = isUserAgreementAccepted() || ident.isRegistered;
  const html = `
    <div style="display:flex;flex-direction:column;gap:10px;font-size:var(--fs-sm);">
      <div style="padding:10px 12px;background:var(--accent-soft-bg);border:1.5px solid var(--accent);border-radius:var(--r-sm);">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
          <div style="font-weight:800;font-size:var(--fs-md);color:var(--accent);">
            <svg class="k-ico" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="8" r="4" fill="rgba(56,189,248,0.22)" stroke="currentColor" stroke-width="1.8"/><path d="M4 20c0-3.8 3.6-6.5 8-6.5s8 2.7 8 6.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg> ${savedLogin || ident.callsign} ${ownerMode ? '• Владелец' : (adminMode ? '• Админ' : '')}
          </div>
          <button type="button" class="btn btn-sm btn-good fisher-id-copy-badge" data-copy-fisher-id="${ident.fisherId}" title="Нажмите для автокопирования вашего ID рыбака" style="min-height:30px;padding:3px 10px;font-family:var(--font-mono);font-weight:900;">
            <svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4L12 2z" fill="rgba(251,191,36,0.32)" stroke="#fbbf24" stroke-width="1.8" stroke-linejoin="round"/></svg> ${ident.fisherId} Копировать ID
          </button>
        </div>
        <div style="font-size:var(--fs-xs);color:var(--muted);margin-top:4px;line-height:1.4;">
          Управление вашим профилем, рыбалкой, настройками приложения и соглашениями:
        </div>
      </div>
      <!-- ЗОНА 1: ЛОГИН, ПАРОЛЬ И МОЙ ID -->
      <button type="button" class="settings-hub-card" data-open-hub-zone="auth">
        <div class="settings-hub-card-icon"><svg class="k-ico" viewBox="0 0 24 24" fill="none"><rect x="5" y="11" width="14" height="10" rx="2.5" fill="rgba(251,191,36,0.22)" stroke="#fbbf24" stroke-width="1.8"/><path d="M8 11V7a4 4 0 0 1 8 0v4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></div>
        <div class="settings-hub-card-body">
          <div class="settings-hub-card-title">Профиль (${ident.fisherId})</div>
          <div class="settings-hub-card-sub">
            ${ident.isAuthenticated
              ? `Вход выполнен (${savedLogin || ident.callsign}) • Доступ со всех устройств, ${ownerMode ? 'База Супер-Админа и ' : ''}Бэкап`
              : 'Временный резервный ID (гостевой режим): войдите или зарегистрируйтесь для открытия прогноза на 10 дней, слоёв карт, Круга, Чатов и режимов'}
          </div>
        </div>
        <div class="settings-hub-card-arrow">›</div>
      </button>
      <!-- ЗОНА 2: МОЯ РЫБАЛКА (ЛОКАЦИЯ, ВОДОЁМЫ, СНАСТИ, РЫБЫ) -->
      <button type="button" class="settings-hub-card" data-open-hub-zone="fishing">
        <div class="settings-hub-card-icon"><svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M4 20C5 11 11 5 20 4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M20 4v7c0 1.7-1.3 3-3 3s-3-1.3-3-3" stroke="#38bdf8" stroke-width="1.8" stroke-linecap="round"/><circle cx="14" cy="16" r="2.2" fill="#10b981"/></svg></div>
        <div class="settings-hub-card-body">
          <div class="settings-hub-card-title">Рыбалка: Локация, Снасти и Рыбы</div>
          <div class="settings-hub-card-sub">
            <svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10z" fill="rgba(239,68,68,0.22)" stroke="#ef4444" stroke-width="1.9"/><circle cx="12" cy="11" r="2.3" fill="#ef4444"/></svg> ${s.locLabel} • Избранных рыб: ${favCount} • Выбрать водоёмы, рабочие снасти и виды рыб
          </div>
        </div>
        <div class="settings-hub-card-arrow">›</div>
      </button>
      <!-- ЗОНА 3: НАСТРОЙКИ ПРИЛОЖЕНИЯ (РЕЖИМ, ТЕМА И УВЕДОМЛЕНИЯ) -->
      <button type="button" class="settings-hub-card" data-open-hub-zone="app">
        <div class="settings-hub-card-icon"><svg class="k-ico" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="3.2" stroke="currentColor" stroke-width="1.9"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1.05 1.41 1.19H21a2 2 0 1 1 0 4h-.09c-.64.14-1.15.59-1.51 1.21z" stroke="currentColor" stroke-width="1.6"/></svg></div>
        <div class="settings-hub-card-body">
          <div class="settings-hub-card-title">Система</div>
          <div class="settings-hub-card-sub">
            Режим: ${modeLabels[s.appMode] || 'Рыбак'} • Тема: ${themeLabels[s.theme || 'auto']} • Уведомления и сигналы Круга
          </div>
        </div>
        <div class="settings-hub-card-arrow">›</div>
      </button>
      <!-- ЗОНА 4: ФАЗА 2 И 3 (ДОСТУПНО АДМИНУ И УЧАСТНИКАМ БЕТА-ТЕСТА) -->
      ${(adminMode || isCurrentUserBetaTester(s) || (typeof localStorage !== 'undefined' && localStorage.getItem('klev_pro_beta_tester_granted_v1') === '1')) ? `
      <button type="button" class="settings-hub-card" data-open-hub-zone="offgrid" id="hubZoneOffGridBtn" style="border-color:var(--accent);">
        <div class="settings-hub-card-icon"><svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5M19.1 4.9C23 8.8 23 15.2 19.1 19.1" stroke="#38bdf8" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="12" r="2.2" fill="#ef4444"/></svg></div>
        <div class="settings-hub-card-body">
          <div class="settings-hub-card-title" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <span>SOS (Автономная связь • Тайга / Море)</span>
            <span class="pill pill-good" style="font-size:12px;padding:1px 6px;">АДМИН-ТЕСТ</span>
          </div>
          <div class="settings-hub-card-sub">
            Контрольный таймер возвращения, радиомодем AFSK через рацию, пробой 2G/SMS, LoRa/P2P-эстафета, крипто-защита Zero-Trust и маяк выживания
          </div>
        </div>
        <div class="settings-hub-card-arrow">›</div>
      </button>
      ` : `
      <button type="button" class="settings-hub-card" id="hubZoneOffGridDisabledBtn" disabled aria-disabled="true" style="opacity:0.62;cursor:not-allowed;border-style:dashed;">
        <div class="settings-hub-card-icon"><svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5M19.1 4.9C23 8.8 23 15.2 19.1 19.1" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/></svg></div>
        <div class="settings-hub-card-body">
          <div class="settings-hub-card-title" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <span>SOS (Автономная связь • Тайга / Море)</span>
            <span class="pill pill-warn" style="font-size:12px;padding:1px 7px;font-weight:900;">Скоро</span>
          </div>
          <div class="settings-hub-card-sub">
            Контрольный таймер возвращения, передача координат через рацию, пробой 2G/SMS и маяк выживания — скоро станет доступно
          </div>
        </div>
      </button>
      `}
      <!-- СОГЛАШЕНИЯ И ПРАВИЛА БЕЗОПАСНОСТИ (В НАСТРОЙКАХ ПРОФИЛЯ) -->
      <div class="card" style="background:var(--card);padding:10px 12px;border:1px solid var(--border);display:flex;flex-direction:column;gap:8px;font-size:12px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
          <span style="font-weight:800;color:var(--accent);">ПОЛЬЗОВАТЕЛЬСКОЕ СОГЛАШЕНИЕ И БЕЗОПАСНОСТЬ</span>
          <span class="pill ${uaAccepted ? 'pill-good' : 'pill-warn'}" style="font-size:12px;">
            ${uaAccepted ? 'Ознакомлен и принято' : 'Требуется при регистрации'}
          </span>
        </div>
        <div style="color:var(--muted);line-height:1.38;">
          Личные точки и уловы хранятся на вашем устройстве и в защищённом профиле. Расчёт толщины льда и прогноза носит справочный характер (проверяйте лёд пешнёй и сверяйтесь со сводками МЧС РФ).
        </div>
        <button type="button" class="btn btn-sm" id="hubOpenUserAgreementBtn" style="width:100%;">
          Открыть Пользовательское соглашение
        </button>
      </div>
    </div>
  `;
  openModal('Профиль и настройки', html, (bodyEl) => {
    if (!bodyEl) return;
    bodyEl.querySelectorAll('[data-open-hub-zone]').forEach(card => {
      card.addEventListener('click', () => {
        const zone = card.getAttribute('data-open-hub-zone');
        if (zone === 'fishing' && typeof window !== 'undefined' && typeof window.__KLEV_IS_MOBILE_GUEST__ === 'function' && window.__KLEV_IS_MOBILE_GUEST__()) {
          if (typeof window.__KLEV_PROMPT_GUEST_AUTH__ === 'function') {
            window.__KLEV_PROMPT_GUEST_AUTH__('Сначала войдите в аккаунт — персональная настройка водоёмов, снастей и избранных рыб доступна после авторизации');
          }
          return;
        }
        openOnboardingModal(true, zone);
      });
    });
    bodyEl.querySelector('#hubOpenUserAgreementBtn')?.addEventListener('click', () => {
      openUserAgreementModal({ requireVerification: false });
    });
  }, true);
}
export function openOnboardingModal(isEditMode = false, initialZone = '') {
  if (!isEditMode) {
    openFishingPrefsModal(false, () => openProfileHubModal());
    return;
  }
  if (initialZone === 'auth') {
    openAuthAndBackupModal(null);
    return;
  }
  if (initialZone === 'fishing') {
    openFishingPrefsModal(true, null);
    return;
  }
  if (initialZone === 'app' || initialZone === 'notif') {
    openAppParamsModal(null);
    return;
  }
  if (initialZone === 'notif_history') {
    openNotificationsModal(() => openAppParamsModal());
    return;
  }
  if (initialZone === 'offgrid') {
    const st = store.getState();
    const hasBetaAccess = Boolean(isUserAdmin(st) || isCurrentUserBetaTester(st) || (typeof localStorage !== 'undefined' && localStorage.getItem('klev_pro_beta_tester_granted_v1') === '1'));
    if (!hasBetaAccess) {
      showToast('Раздел «Фаза 2 и 3» доступен участникам бета-тестирования.');
      return;
    }
    openOffGridCommModal('timer');
    return;
  }
  openAuthAndBackupModal(null);
}
if (typeof window !== 'undefined') {
  window.__KLEV_OPEN_SETTINGS_ZONE__ = (zone) => {
    openOnboardingModal(true, zone);
  };
}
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
                  <button type="button" class="btn btn-sm" data-info-fish="${selFish.id}" style="min-height:34px;font-weight:800;font-size:12px;">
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
        <button type="button" class="pill-btn" data-klev-smart-back="1" style="padding:6px 13px;font-size:12.5px;">
          <svg class="k-svg" style="width:16px;height:16px;"><use href="#ui-arrow-left"></use></svg>
          <span>Назад</span>
        </button>
        <span class="section-title" id="fishSectionTitleText" style="font-size:15px;font-weight:800;">Ихтиобаза (115 видов РФ)</span>
        <span style="width:36px;"></span>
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
let unsub = null;
let _fishNeedsRender = false;
function updateActiveFishSelectionOnly(container, activeFishId) {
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
export function init(container) {
  if (typeof window !== 'undefined') { window.__KLEV_RENDER_FISH__ = render; }
  if (typeof window !== 'undefined') {
    window.__KLEV_OPEN_FISH_DETAIL__ = openFishDetail;
    window.__KLEV_OPEN_FISH_SCANNER__ = (opts = {}) => openFishPhotoScannerModal({ onOpenDetail: openFishDetail, ...opts });
  }
  const s = store.getState();
  if (!s.fishId) {
    const defId = pickBestDefaultFish(getFilteredFishList(s));
    store.dispatch({ type: 'SET_FISH', payload: defId });
  }
  render(container);
  unsub = store.subscribe(
    st => ({
      route: st.route,
      lat: st.lat,
      lon: st.lon,
      basinCode: st.basinCode,
      water: st.water,
      waterRadiusKm: st.waterRadiusKm,
      nearbyWaters: st.nearbyWaters,
      method: st.method,
      depth: st.depth,
      fishId: st.fishId,
      dayIdx: st.dayIdx,
      showAllSpecies: st.showAllSpecies,
      onlyFavoritesFilter: st.onlyFavoritesFilter,
      fishSearch: st.fishSearch,
      fishGroup: st.fishGroup,
      favorites: st.favorites,
      weatherDays: st.weatherDays,
      theme: st.theme
    }),
    (next, prev) => {
      const visibleRoutes = ['fish', 'forecast'];
      const isVisible = !next.route || visibleRoutes.includes(next.route);
      if (!isVisible) {
        _fishNeedsRender = true;
        return;
      }
      if (_fishNeedsRender) {
        _fishNeedsRender = false;
        render(container);
        return;
      }
      if (prev &&
          next.lat === prev.lat &&
          next.lon === prev.lon &&
          next.basinCode === prev.basinCode &&
          next.water === prev.water &&
          next.waterRadiusKm === prev.waterRadiusKm &&
          next.nearbyWaters === prev.nearbyWaters &&
          next.method === prev.method &&
          next.depth === prev.depth &&
          next.dayIdx === prev.dayIdx &&
          next.showAllSpecies === prev.showAllSpecies &&
          next.onlyFavoritesFilter === prev.onlyFavoritesFilter &&
          next.fishSearch === prev.fishSearch &&
          next.fishGroup === prev.fishGroup &&
          next.favorites === prev.favorites &&
          next.weatherDays === prev.weatherDays &&
          next.theme === prev.theme) {
        if (next.fishId !== prev.fishId && updateActiveFishSelectionOnly(container, next.fishId)) {
          return;
        }
        if (next.route !== prev.route) {
          if (typeof window.syncFishDockState === 'function') window.syncFishDockState(false, next.route);
          return;
        }
      }
      render(container);
    }
  );
}
export function destroy() {
  if (unsub) unsub();
}
export const fishModule = {
  normalizeSearchText,
  matchesFishQuery,
  pickBestDefaultFish,
  getFilteredFishList,
  openFishDetail,
  openFishPhotoScannerModal,
  analyzeFishPhotoHybrid,
  estimateWeightByLengthAndSpecies,
  openFavoritesEditorModal,
  openProfileHubModal,
  openFishingPrefsModal,
  openAppParamsModal,
  openOnboardingModal,
  renderFishStrip,
  init,
  render,
  destroy
};