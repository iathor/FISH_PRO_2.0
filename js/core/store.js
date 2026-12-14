/**
 * @file store.js
 * @description Централизованное хранилище состояния (Store) с поддержкой 3 режимов («Новичок / Рыбак / Профи»),
 * модуля «Клёв ПРО: Круг» (разделение «Мои / Чужие», компактная лента, Экипаж 72ч по ключу, SOS всем рыбакам,
 * выделенная вкладка « Чаты» с отправкой улова, автопривязка и автокопирование ID рыбака FP-XXXXX,
 * закрытый Супер-Админ + управляемая База Администраторов) (Ревизия 2.1.1)
 */
import { DEFAULT_STATE, getCompatibleMethods, getSeasonalBaitsForContext } from './config.js?v=2.9.2-r286';
import { storage } from './storage.js?v=2.9.2-r286';
import { detectBasinByCoords, BASIN_CONFIGS, isCoastalInBasin, getSpotEcoregion, isSpeciesInGeoRange, rankSpeciesWithUserPriority } from '../data/basins.js?v=2.9.2-r286';
import { findNearestRussianSettlement } from '../data/russia-waters.js?v=2.9.2-r286';
import { FISH_DB } from '../data/species.js?v=2.9.2-r286';
import {
  sanitizePersistedSessionProfile,
  isOwnerOrAdminProfile
} from './auth.session.js?v=2.9.2-r286';
import {
  validateStateContract,
  validateSpotContract
} from './contracts.js?v=2.9.2-r286';
function getActiveDaySeasonContext(state, overrideDays = null, overrideDayIdx = null, overrideIceState = null) {
  const rawDays = overrideDays ?? state?.weatherDays;
  const days = Array.isArray(rawDays) ? rawDays : [];
  const idx = Number.isFinite(overrideDayIdx) ? overrideDayIdx : (Number.isFinite(state?.dayIdx) ? state.dayIdx : 2);
  const day = days[idx] || days[2] || days[0] || null;
  const effIce = day?.iceState || overrideIceState || state?.iceState || 'open_water';
  const effWaterTemp = Number.isFinite(day?.waterTemp) ? day.waterTemp : 12;
  return { effIce, effWaterTemp };
}
function pickBestFishForLocationContext(nextState) {
  if (!nextState || typeof nextState !== 'object') return 'pike';
  const lat = Number.isFinite(Number(nextState.lat)) ? Number(nextState.lat) : 55.75;
  const lon = Number.isFinite(Number(nextState.lon)) ? Number(nextState.lon) : 37.62;
  const basinCode = nextState.basinCode || detectBasinByCoords(lat, lon);
  const waterType = nextState.water || 'small_river';
  const waterName = nextState.selectedWaterName || '';
  const rTypes = new Set((Array.isArray(nextState.nearbyWaters) ? nextState.nearbyWaters : []).map(w => w?.wType).filter(Boolean).concat([waterType]));
  const isCoastal = Boolean(nextState.isCoastal || waterType === 'sea_gulf' || waterType === 'open_sea' || rTypes.has('sea_gulf') || rTypes.has('open_sea'));
  const hasCooling = waterType === 'cooling_reservoir' || rTypes.has('cooling_reservoir');
  const ecoreg = getSpotEcoregion(lat, lon, basinCode, waterType, waterName);
  const sigOrder = ecoreg.signatureSpecies || [];
  const sigMap = new Map(sigOrder.map((id, idx) => [id, idx]));

  const localAllowedPool = FISH_DB.filter(f =>
    f.legal !== 'redbook' &&
    isSpeciesInGeoRange(f, lat, lon, basinCode, waterType, nextState.waterRadiusKm || 50, rTypes, isCoastal, hasCooling, waterName)
  );
  if (!localAllowedPool.length) return nextState.fishId || 'pike';

  const targetIds = Array.isArray(nextState.userProfile?.targetSpecies) ? nextState.userProfile.targetSpecies : [];
  const favIds = Array.isArray(nextState.favorites) ? nextState.favorites : [];

  const scored = localAllowedPool.map(f => {
    const sigIdx = sigMap.has(f.id) ? sigMap.get(f.id) : -1;
    const bonus = sigIdx >= 0 ? Math.max(6, 30 - sigIdx * 2) : -6;
    return { fish: f, rankSc: 65 + bonus };
  });
  const ranked = rankSpeciesWithUserPriority(scored, targetIds, favIds);
  const curFishId = nextState.fishId;
  const curFishAllowed = localAllowedPool.some(f => f.id === curFishId);
  const topCandidate = ranked[0]?.fish?.id;
  if (!curFishAllowed) return topCandidate || localAllowedPool[0].id;
  const curIsUserPriority = targetIds.includes(curFishId) || favIds.includes(curFishId);
  const topIsHigherUserPriority = ranked[0]?.priorityGroup > (targetIds.includes(curFishId) ? 3 : (favIds.includes(curFishId) ? 2 : 1));
  if (topIsHigherUserPriority || !curIsUserPriority) {
    return topCandidate || curFishId;
  }
  return curFishId;
}

function syncTackleForContext(nextState, forcePrimaryMethod = false) {
  if (!nextState || typeof nextState !== 'object') return nextState;
  const fishObj = FISH_DB.find(f => f && f.id === nextState.fishId) || FISH_DB[0];
  if (!fishObj) return nextState;
  const { effIce, effWaterTemp } = getActiveDaySeasonContext(nextState);
  const compat = getCompatibleMethods(fishObj, effIce, nextState.water, effWaterTemp);
  let nextMethod = nextState.method;
  if (forcePrimaryMethod || !compat.some(m => m.val === nextMethod)) {
    nextMethod = compat[0]?.val || nextState.method;
  }
  const baits = getSeasonalBaitsForContext(fishObj, nextMethod, effWaterTemp, effIce);
  const nextBait = (!forcePrimaryMethod && nextState.selectedBait && baits.includes(nextState.selectedBait))
    ? nextState.selectedBait
    : (baits[0] || '');
  return {
    ...nextState,
    method: nextMethod,
    selectedBait: nextBait
  };
}
function scheduleNextFrame(cb) {
  if (typeof requestAnimationFrame === 'function') {
    return requestAnimationFrame(cb);
  }
  if (typeof queueMicrotask === 'function') {
    queueMicrotask(cb);
    return null;
  }
  return setTimeout(cb, 0);
}

function createStore(initialState) {
  let state = { ...initialState };
  const subscribers = new Set();
  const batchedSubscribers = new Set();
  let batchScheduled = false;
  let batchFirstPrevState = null;
  let batchLastAction = null;
  let batchedCoalescedRuns = 0;

  function getState() {
    return state;
  }

  function flushBatchedSubscribers() {
    if (!batchScheduled && batchedSubscribers.size === 0) return;
    const prevSnapshot = batchFirstPrevState || state;
    const actionSnapshot = batchLastAction;
    const wasScheduled = batchScheduled;
    batchScheduled = false;
    batchFirstPrevState = null;
    batchLastAction = null;
    if (!wasScheduled) return;
    batchedCoalescedRuns += 1;
    for (const sub of batchedSubscribers) {
      try {
        const prevSlice = sub.selector ? sub.selector(prevSnapshot) : prevSnapshot;
        const nextSlice = sub.selector ? sub.selector(state) : state;
        if (!sub.selector || !shallowEqual(prevSlice, nextSlice)) {
          sub.callback(state, actionSnapshot, prevSnapshot);
        }
      } catch (err) {
        console.error('[store] batched subscriber error:', err);
      }
    }
  }

  function queueBatchedFlush(prev, action) {
    if (batchedSubscribers.size === 0) return;
    if (!batchScheduled) {
      batchScheduled = true;
      batchFirstPrevState = prev;
      batchLastAction = action;
      scheduleNextFrame(() => {
        flushBatchedSubscribers();
      });
    } else {
      batchLastAction = action;
    }
  }

  function dispatch(action) {
    const prev = state;
    const next = reducer(state, action);
    if (next === prev) return;
    state = next;
    storage.saveSettings(state);
    for (const sub of subscribers) {
      try {
        const prevSlice = sub.selector ? sub.selector(prev) : prev;
        const nextSlice = sub.selector ? sub.selector(state) : state;
        if (!shallowEqual(prevSlice, nextSlice)) {
          sub.callback(state, prev);
        }
      } catch (err) {
        console.error('[store] subscriber error:', err);
      }
    }
    queueBatchedFlush(prev, action);
  }

  function subscribe(selectorOrCb, maybeCb) {
    const sub = typeof maybeCb === 'function'
      ? { selector: selectorOrCb, callback: maybeCb }
      : { selector: null, callback: selectorOrCb };
    subscribers.add(sub);
    return () => subscribers.delete(sub);
  }

  function subscribeBatched(listenerOrSelector, keyOrCb = '') {
    let sub;
    if (typeof keyOrCb === 'function') {
      sub = {
        selector: typeof listenerOrSelector === 'function' ? listenerOrSelector : null,
        callback: keyOrCb,
        key: ''
      };
    } else {
      sub = {
        selector: null,
        callback: listenerOrSelector,
        key: String(keyOrCb || '')
      };
    }
    if (typeof sub.callback !== 'function') {
      return () => {};
    }
    if (sub.key) {
      for (const existing of batchedSubscribers) {
        if (existing.key === sub.key) {
          batchedSubscribers.delete(existing);
        }
      }
    }
    batchedSubscribers.add(sub);
    return () => batchedSubscribers.delete(sub);
  }

  function forceSave() {
    storage.saveSettings(state);
  }

  function getStoreDiagnostics() {
    return {
      subscribersCount: subscribers.size,
      batchedSubscribersCount: batchedSubscribers.size,
      batchedCoalescedRuns
    };
  }

  return {
    getState,
    dispatch,
    subscribe,
    subscribeBatched,
    flushBatchedSubscribers,
    forceSave,
    getStoreDiagnostics
  };
}
function shallowEqual(a, b) {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || a === null || typeof b !== 'object' || b === null) return false;
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  for (const k of keysA) {
    if (!Object.is(a[k], b[k])) return false;
  }
  return true;
}
function reducer(state, action) {
  switch (action.type) {
    case 'SET_ROUTE':
      return { ...state, route: action.payload };
    case 'SET_THEME':
      return { ...state, theme: action.payload };
    case 'SET_LIQUID_GLASS': {
      const lg = Boolean(action.payload);
      return {
        ...state,
        liquidGlass: lg,
        userProfile: { ...(state.userProfile || {}), liquidGlass: lg }
      };
    }
    case 'TOGGLE_LIQUID_GLASS': {
      const nextLg = !(state.liquidGlass !== false);
      return {
        ...state,
        liquidGlass: nextLg,
        userProfile: { ...(state.userProfile || {}), liquidGlass: nextLg }
      };
    }
    case 'SET_APP_MODE': {
      const mode = ['novice', 'angler', 'pro'].includes(action.payload) ? action.payload : 'angler';
      return {
        ...state,
        appMode: mode,
        userProfile: {
          ...(state.userProfile || {}),
          appMode: mode
        }
      };
    }
    case 'SET_USER_CALLSIGN': {
      return {
        ...state,
        userProfile: {
          ...(state.userProfile || {}),
          callsign: String(action.payload || 'Рыболов').slice(0, 32)
        }
      };
    }
    case 'UPDATE_USER_PROFILE': {
      const patch = action.payload || {};
      const prevProf = state.userProfile || {};
      const nextNotif = patch.notifSettings
        ? { ...(prevProf.notifSettings || { sos: true, crew: true, circle: true, workshop: true, dm: true, sound: true }), ...patch.notifSettings }
        : (prevProf.notifSettings || { sos: true, crew: true, circle: true, workshop: true, dm: true, sound: true });
      return {
        ...state,
        userProfile: sanitizePersistedSessionProfile({
          ...prevProf,
          ...patch,
          notifSettings: nextNotif
        })
      };
    }
    case 'HIDE_CIRCLE_ITEM': {
      const id = String(action.payload || '').trim();
      if (!id) return state;
      const prevProf = state.userProfile || {};
      const curHidden = Array.isArray(prevProf.hiddenCircleIds) ? prevProf.hiddenCircleIds : [];
      if (curHidden.includes(id)) return state;
      return {
        ...state,
        userProfile: {
          ...prevProf,
          hiddenCircleIds: [id, ...curHidden].slice(0, 300)
        }
      };
    }
    case 'UNHIDE_CIRCLE_ITEM': {
      const id = String(action.payload || '').trim();
      if (!id) return state;
      const prevProf = state.userProfile || {};
      const curHidden = Array.isArray(prevProf.hiddenCircleIds) ? prevProf.hiddenCircleIds : [];
      return {
        ...state,
        userProfile: {
          ...prevProf,
          hiddenCircleIds: curHidden.filter(x => x !== id)
        }
      };
    }
    case 'CLEAR_HIDDEN_CIRCLE_ITEMS': {
      const prevProf = state.userProfile || {};
      return {
        ...state,
        userProfile: {
          ...prevProf,
          hiddenCircleIds: []
        }
      };
    }
    case 'ADD_ADMIN_TO_WHITELIST': {
      const entry = action.payload || {};
      const rawId = String(entry.id || '').trim().toUpperCase();
      if (!rawId) return state;
      const prevProf = state.userProfile || {};
      const curList = Array.isArray(prevProf.adminWhitelist) ? prevProf.adminWhitelist : [];
      const filtered = curList.filter(x => String(x?.id || '').toUpperCase() !== rawId);
      const nextList = [
        {
          id: rawId,
          label: String(entry.label || 'Администратор').trim().slice(0, 40),
          addedAt: entry.addedAt || new Date().toISOString()
        },
        ...filtered
      ].slice(0, 100);
      return {
        ...state,
        userProfile: {
          ...prevProf,
          adminWhitelist: nextList
        }
      };
    }
    case 'REMOVE_ADMIN_FROM_WHITELIST': {
      const rawId = String(action.payload || '').trim().toUpperCase();
      if (!rawId) return state;
      const prevProf = state.userProfile || {};
      const curList = Array.isArray(prevProf.adminWhitelist) ? prevProf.adminWhitelist : [];
      return {
        ...state,
        userProfile: {
          ...prevProf,
          adminWhitelist: curList.filter(x => String(x?.id || '').toUpperCase() !== rawId)
        }
      };
    }
    case 'SET_ADMIN_WHITELIST': {
      const list = Array.isArray(action.payload) ? action.payload : [];
      const prevProf = state.userProfile || {};
      return {
        ...state,
        userProfile: {
          ...prevProf,
          adminWhitelist: list
        }
      };
    }
    case 'UNLOCK_CREW_KEY': {
      const key = String(action.payload || '').trim().toUpperCase();
      if (!key) return state;
      const prevProf = state.userProfile || {};
      const curKeys = Array.isArray(prevProf.unlockedCrewKeys) ? prevProf.unlockedCrewKeys : [];
      const curDeleted = Array.isArray(prevProf.deletedChatChannels) ? prevProf.deletedChatChannels : [];
      const nextDeleted = curDeleted.filter(ch => ch !== `crew:${key}`);
      const nextKeys = curKeys.includes(key) ? curKeys : [key, ...curKeys].slice(0, 100);
      return {
        ...state,
        userProfile: {
          ...prevProf,
          unlockedCrewKeys: nextKeys,
          deletedChatChannels: nextDeleted
        }
      };
    }
    case 'DELETE_CHAT_CHANNEL': {
      const chanId = String(action.payload || '').trim();
      if (!chanId) return state;
      const prevProf = state.userProfile || {};
      const curDeleted = Array.isArray(prevProf.deletedChatChannels) ? prevProf.deletedChatChannels : [];
      const nextDeleted = curDeleted.includes(chanId) ? curDeleted : [chanId, ...curDeleted].slice(0, 200);
      let nextKeys = Array.isArray(prevProf.unlockedCrewKeys) ? prevProf.unlockedCrewKeys : [];
      if (chanId.startsWith('crew:')) {
        const cKey = chanId.replace(/^crew:/i, '').toUpperCase();
        nextKeys = nextKeys.filter(k => String(k).toUpperCase() !== cKey);
      }
      return {
        ...state,
        userProfile: {
          ...prevProf,
          unlockedCrewKeys: nextKeys,
          deletedChatChannels: nextDeleted
        }
      };
    }
    case 'RESTORE_CHAT_CHANNEL': {
      const chanId = String(action.payload || '').trim();
      if (!chanId) return state;
      const prevProf = state.userProfile || {};
      const curDeleted = Array.isArray(prevProf.deletedChatChannels) ? prevProf.deletedChatChannels : [];
      if (!curDeleted.includes(chanId)) return state;
      return {
        ...state,
        userProfile: {
          ...prevProf,
          deletedChatChannels: curDeleted.filter(ch => ch !== chanId)
        }
      };
    }
    case 'SET_PRO_FACTOR_WEIGHT': {
      const defWeights = { temp: 1.0, press: 1.0, archive_shock: 1.0, circle_field: 1.0 };
      if (action.payload === null) {
        return {
          ...state,
          proFactorWeights: { ...defWeights }
        };
      }
      if (action.payload && typeof action.payload === 'object' && 'key' in action.payload) {
        return {
          ...state,
          proFactorWeights: {
            ...(state.proFactorWeights || defWeights),
            [action.payload.key]: action.payload.val
          }
        };
      }
      return {
        ...state,
        proFactorWeights: {
          ...(state.proFactorWeights || defWeights),
          ...(action.payload || {})
        }
      };
    }
    case 'SET_PRO_FACTOR_WEIGHTS': {
      const defWeights = { temp: 1.0, press: 1.0, archive_shock: 1.0, circle_field: 1.0 };
      if (action.payload === null) {
        return {
          ...state,
          proFactorWeights: { ...defWeights }
        };
      }
      return {
        ...state,
        proFactorWeights: {
          ...(state.proFactorWeights || defWeights),
          ...(action.payload || {})
        }
      };
    }
    case 'SET_CIRCLE_ITEMS': {
      return {
        ...state,
        circleItems: Array.isArray(action.payload) ? action.payload : []
      };
    }
    case 'SET_CHAT_MESSAGES': {
      return {
        ...state,
        chatMessages: Array.isArray(action.payload) ? action.payload : []
      };
    }
    case 'SET_NOTIFICATIONS': {
      return {
        ...state,
        notifications: Array.isArray(action.payload) ? action.payload : []
      };
    }
    case 'SET_LOCATION': {
      const { lat, lon, locCountry, locAdmin1, locAdmin2, locLabel, hasUserLocation } = action.payload;
      const basinCode = detectBasinByCoords(lat, lon);
      const isCoastal = isCoastalInBasin(basinCode, lat, lon);
      let water = state.water;
      if (!isCoastal && (water === 'sea_gulf' || water === 'open_sea')) {
        water = 'small_river';
      }
      const ecoregion = getSpotEcoregion(lat, lon, basinCode, water, '');
      const basinName = ecoregion.displayBasinName || BASIN_CONFIGS[basinCode]?.name || 'Водный бассейн РФ';
      const nearestPlace = findNearestRussianSettlement(lat, lon);
      const fallbackLabel = nearestPlace ? nearestPlace.label : `${lat.toFixed(2)}°N, ${lon.toFixed(2)}°E`;
      const fallbackAdmin1 = nearestPlace ? nearestPlace.admin1 : '';
      const nextBase = {
        ...state,
        hasUserLocation: hasUserLocation ?? true,
        lat,
        lon,
        locCountry: locCountry ?? state.locCountry ?? 'Россия',
        locAdmin1: locAdmin1 ?? fallbackAdmin1,
        locAdmin2: locAdmin2 ?? (nearestPlace?.name || ''),
        locLabel: locLabel ?? fallbackLabel,
        basinCode,
        basinName,
        isCoastal,
        water,
        selectedWaterName: '',
        dayIdx: 2
      };
      nextBase.fishId = pickBestFishForLocationContext(nextBase);
      return syncTackleForContext(nextBase, false);
    }
    case 'SET_LOCATION_LABELS':
      return { ...state, ...action.payload };
    case 'SET_WATER': {
      const nextWater = action.payload.water;
      const nextSelectedWaterName = action.payload.selectedWaterName ?? state.selectedWaterName;
      const waterChanged = nextWater !== state.water;
      const ecoregion = getSpotEcoregion(state.lat, state.lon, state.basinCode, nextWater, nextSelectedWaterName);
      const nextBase = {
        ...state,
        water: nextWater,
        depth: action.payload.depth ?? state.depth,
        selectedWaterName: nextSelectedWaterName,
        basinName: ecoregion.displayBasinName || state.basinName
      };
      nextBase.fishId = pickBestFishForLocationContext(nextBase);
      return syncTackleForContext(nextBase, waterChanged);
    }
    case 'SET_METHOD': {
      const nextMethod = action.payload;
      const fishObj = FISH_DB.find(f => f.id === state.fishId) || FISH_DB[0];
      const { effIce, effWaterTemp } = getActiveDaySeasonContext(state);
      const baits = getSeasonalBaitsForContext(fishObj, nextMethod, effWaterTemp, effIce);
      const nextBait = (state.selectedBait && baits.includes(state.selectedBait))
        ? state.selectedBait
        : (baits[0] || '');
      return { ...state, method: nextMethod, selectedBait: nextBait };
    }
    case 'SET_BAIT':
      return { ...state, selectedBait: action.payload };
    case 'SET_DEPTH':
      return { ...state, depth: action.payload };
    case 'SET_WATER_RADIUS':
      return { ...state, waterRadiusKm: action.payload === 120 ? 120 : 50 };
    case 'SET_FISH': {
      const nextFishId = action.payload;
      const fishChanged = nextFishId !== state.fishId;
      const nextBase = { ...state, fishId: nextFishId };
      return syncTackleForContext(nextBase, fishChanged);
    }
    case 'SET_DAY': {
      const nextDayIdx = action.payload;
      const nextBase = { ...state, dayIdx: nextDayIdx };
      return syncTackleForContext(nextBase, false);
    }
    case 'SET_HOUR':
      return { ...state, selectedHour: action.payload };
    case 'TOGGLE_SHOW_ALL':
      return { ...state, showAllSpecies: !state.showAllSpecies };
    case 'TOGGLE_ONLY_FAVORITES':
      return { ...state, onlyFavoritesFilter: !state.onlyFavoritesFilter };
    case 'SET_FAVORITES':
    case 'SET_FAVORITES_LIST': {
      const favs = Array.isArray(action.payload) ? action.payload : [];
      return {
        ...state,
        favorites: favs,
        favoritesExplicitlySet: true,
        onlyFavoritesFilter: favs.length === 0 ? false : state.onlyFavoritesFilter
      };
    }
    case 'SET_FISH_SEARCH':
      return { ...state, fishSearch: action.payload };
    case 'SET_FISH_GROUP':
      return { ...state, fishGroup: action.payload };
    case 'TOGGLE_FAVORITE': {
      const id = action.payload;
      const curFavs = Array.isArray(state.favorites) ? state.favorites : [];
      const exists = curFavs.includes(id);
      const favorites = exists ? curFavs.filter(x => x !== id) : [id, ...curFavs];
      return {
        ...state,
        favorites,
        favoritesExplicitlySet: true,
        onlyFavoritesFilter: favorites.length === 0 ? false : state.onlyFavoritesFilter
      };
    }
    case 'TOGGLE_PIN_DAY': {
      const idx = action.payload;
      let pinned = Array.isArray(state.pinnedDays) ? [...state.pinnedDays] : [2];
      if (pinned.includes(idx)) pinned = pinned.filter(x => x !== idx);
      else if (pinned.length < 3) pinned.push(idx);
      else pinned = [pinned[1], pinned[2], idx];
      return { ...state, pinnedDays: pinned };
    }
    case 'SET_CALENDAR_MODE':
      return { ...state, calendarMode: action.payload };
    case 'TOGGLE_COMPARE_SPECIES': {
      const fid = action.payload;
      let list = Array.isArray(state.compareSpeciesIds) ? [...state.compareSpeciesIds] : [...DEFAULT_STATE.compareSpeciesIds];
      if (list.includes(fid)) {
        if (list.length > 1) list = list.filter(x => x !== fid);
      } else if (list.length < 3) {
        list.push(fid);
      } else {
        list = [list[1], list[2], fid];
      }
      return { ...state, compareSpeciesIds: list };
    }
    case 'SET_WEATHER_DATA': {
      const prevSeason = getActiveDaySeasonContext(state);
      const incomingDays = Array.isArray(action.payload.days) ? action.payload.days : [];
      const safeDayIdx = (incomingDays.length > 0 && state.dayIdx >= incomingDays.length)
        ? Math.min(2, incomingDays.length - 1)
        : state.dayIdx;
      const nextBase = {
        ...state,
        dayIdx: safeDayIdx,
        weatherDays: action.payload.days,
        weatherArchive5Days: Array.isArray(action.payload.archive5Days)
          ? action.payload.archive5Days
          : (state.weatherArchive5Days || []),
        hasRealArchive: action.payload.hasRealArchive !== undefined
          ? Boolean(action.payload.hasRealArchive)
          : (state.hasRealArchive ?? true),
        elevation: action.payload.elevation ?? state.elevation,
        normPress: action.payload.normPress ?? state.normPress,
        currentWeather: action.payload.currentWeather ?? state.currentWeather ?? null,
        iceState: action.payload.iceState ?? state.iceState,
        iceSubState: action.payload.iceSubState ?? state.iceSubState,
        iceThickness: action.payload.iceThickness ?? state.iceThickness,
        iceNote: action.payload.iceNote ?? state.iceNote,
        roadHazard: action.payload.roadHazard ?? state.roadHazard ?? { roadIceRisk: "NONE", safeSpeedKmh: 90, alertNote: "" },
        spaceWeather: action.payload.spaceWeather ?? state.spaceWeather ?? { status: "quiet", kpIndex: 2.0, label: "Геомагнитное поле спокойное", bitePenalty: 0 },
        meteoStationsIdw: action.payload.meteoStationsIdw ?? state.meteoStationsIdw ?? [],
        weatherSource: action.payload.source ?? state.weatherSource,
        weatherUpdatedAt: action.payload.updatedAt ?? Date.now()
      };
      const nextSeason = getActiveDaySeasonContext(nextBase);
      const isMethodIncompatible = (nextSeason.effIce === 'ice_safe' && !String(nextBase.method || '').startsWith('winter_')) ||
        (nextSeason.effIce !== 'ice_safe' && String(nextBase.method || '').startsWith('winter_'));
      const seasonShifted = prevSeason.effIce !== nextSeason.effIce ||
        isMethodIncompatible ||
        (prevSeason.effWaterTemp <= 10.5) !== (nextSeason.effWaterTemp <= 10.5);
      return syncTackleForContext(nextBase, seasonShifted);
    }
    case 'SET_NEARBY_WATERS':
      return { ...state, nearbyWaters: action.payload };
    case 'SET_NEARBY_PLACES':
      return { ...state, nearbyPlaces: action.payload };
    case 'SET_SAVED_SPOTS': {
      const rawList = Array.isArray(action.payload) ? action.payload : [];
      const validSpots = rawList
        .map(sp => validateSpotContract(sp))
        .filter(r => r && r.spot)
        .map(r => r.spot);
      return { ...state, savedSpots: validSpots };
    }
    case 'SET_CATCHES':
      return { ...state, catches: action.payload };
    case 'SAVE_ONBOARDING': {
      const targetSpecies = Array.isArray(action.payload.targetSpecies) ? action.payload.targetSpecies : [];
      const chosenMode = ['novice', 'angler', 'pro'].includes(action.payload.appMode)
        ? action.payload.appMode
        : (state.appMode || 'angler');
      const nextTheme = ['auto', 'dark', 'light'].includes(action.payload.theme)
        ? action.payload.theme
        : (state.theme || 'auto');
      const nextBase = {
        ...state,
        theme: nextTheme,
        appMode: chosenMode,
        water: action.payload.water,
        method: action.payload.method,
        fishId: action.payload.fishId || state.fishId,
        favorites: Array.isArray(state.favorites) && state.favorites.length > 0 ? state.favorites : targetSpecies,
        favoritesExplicitlySet: true,
        onlyFavoritesFilter: targetSpecies.length === 0 ? false : state.onlyFavoritesFilter,
        userProfile: {
          ...(state.userProfile || {}),
          onboarded: true,
          appMode: chosenMode,
          callsign: action.payload.callsign || state.userProfile?.callsign || 'Рыболов',
          preferredWater: action.payload.water,
          preferredMethod: action.payload.method,
          preferredWaters: action.payload.preferredWaters || [action.payload.water],
          preferredMethods: action.payload.preferredMethods || [action.payload.method],
          targetSpecies
        }
      };
      return syncTackleForContext(nextBase, false);
    }
    default:
      return state;
  }
}
const rawSavedSettings = storage.loadSettings() || {};
const savedLoginLow = String(rawSavedSettings?.userProfile?.login || '').trim().toLowerCase();
const savedFidUp = String(rawSavedSettings?.userProfile?.fisherId || '').trim().toUpperCase();
const isOwnerSaved = Boolean(isOwnerOrAdminProfile(rawSavedSettings?.userProfile) || rawSavedSettings?.userProfile?.ownerUnlocked || savedFidUp === 'FP_89VIP089' || savedFidUp === 'FP_FMP089' || savedLoginLow === 'iathor');
const isOldUnconfirmedDefault = (!rawSavedSettings.hasUserLocation && !isOwnerSaved && (
  rawSavedSettings.locLabel === 'Москва' ||
  rawSavedSettings.locLabel === 'Новый Уренгой' ||
  rawSavedSettings.locAdmin1 === 'Ямало-Ненецкий АО' ||
  (Math.abs((Number(rawSavedSettings.lat) || 0) - 66.0833) < 0.02 && Math.abs((Number(rawSavedSettings.lon) || 0) - 76.6800) < 0.02)
));
const saved = isOldUnconfirmedDefault
  ? { ...rawSavedSettings, lat: DEFAULT_STATE.lat, lon: DEFAULT_STATE.lon, locLabel: DEFAULT_STATE.locLabel, locAdmin1: DEFAULT_STATE.locAdmin1, locAdmin2: DEFAULT_STATE.locAdmin2 }
  : rawSavedSettings;
const hasConfirmedLoc = Boolean(saved.hasUserLocation || isOwnerSaved);
const rawLatNum = Number(saved.lat);
const rawLonNum = Number(saved.lon);
const initLat = (Number.isFinite(rawLatNum) && rawLatNum >= -90 && rawLatNum <= 90) ? rawLatNum : DEFAULT_STATE.lat;
const initLon = (Number.isFinite(rawLonNum) && rawLonNum >= -180 && rawLonNum <= 180) ? rawLonNum : DEFAULT_STATE.lon;
const rawDepthNum = Number(saved.depth);
const initDepth = (Number.isFinite(rawDepthNum) && rawDepthNum >= 0.5 && rawDepthNum <= 250) ? rawDepthNum : DEFAULT_STATE.depth;
const initBasin = detectBasinByCoords(initLat, initLon);
const initCoastal = isCoastalInBasin(initBasin, initLat, initLon);
let initWater = saved.water ?? DEFAULT_STATE.water;
if (!initCoastal && (initWater === 'sea_gulf' || initWater === 'open_sea')) {
  initWater = 'small_river';
}
const isNovyUrengoyInit = (Math.abs(initLat - 66.0833) < 0.08 && Math.abs(initLon - 76.68) < 0.15) || /новый уренгой/i.test(String(saved.locLabel || ''));
const initSelectedWaterName = (isNovyUrengoyInit && (!saved.selectedWaterName || /молод[её]жн/i.test(String(saved.selectedWaterName))))
  ? 'Седе-Яха'
  : (saved.selectedWaterName || '');
if (isNovyUrengoyInit && initSelectedWaterName === 'Седе-Яха') {
  initWater = 'small_river';
}
const initEcoregion = getSpotEcoregion(initLat, initLon, initBasin, initWater, initSelectedWaterName);
const nearestSettlement = hasConfirmedLoc ? findNearestRussianSettlement(initLat, initLon) : null;
const rawSavedLabel = saved.locLabel || '';
const isStuckLabel = !rawSavedLabel || rawSavedLabel.includes('Определение') || rawSavedLabel.includes('Поиск');
const initLocLabel = !isStuckLabel
  ? rawSavedLabel
  : (nearestSettlement ? nearestSettlement.label : DEFAULT_STATE.locLabel);
const rawSavedAdmin1 = saved.locAdmin1 || '';
const initLocAdmin1 = (rawSavedAdmin1 && rawSavedAdmin1 !== 'Автоопределение')
  ? rawSavedAdmin1
  : (nearestSettlement ? nearestSettlement.admin1 : DEFAULT_STATE.locAdmin1);
const initFavorites = saved.favoritesExplicitlySet === true && Array.isArray(saved.favorites)
  ? saved.favorites
  : [];
const initAppMode = ['novice', 'angler', 'pro'].includes(saved.appMode)
  ? saved.appMode
  : (['novice', 'angler', 'pro'].includes(saved.userProfile?.appMode) ? saved.userProfile.appMode : 'angler');
const mergedUserProfile = sanitizePersistedSessionProfile({
  ...DEFAULT_STATE.userProfile,
  ...(saved.userProfile || {}),
  unlockedCrewKeys: Array.isArray(saved.userProfile?.unlockedCrewKeys) ? saved.userProfile.unlockedCrewKeys : [],
  hiddenCircleIds: Array.isArray(saved.userProfile?.hiddenCircleIds) ? saved.userProfile.hiddenCircleIds : [],
  deletedChatChannels: Array.isArray(saved.userProfile?.deletedChatChannels) ? saved.userProfile.deletedChatChannels : [],
  adminWhitelist: Array.isArray(saved.userProfile?.adminWhitelist) ? saved.userProfile.adminWhitelist : [],
  ownerUnlocked: Boolean(saved.userProfile?.ownerUnlocked),
  adminShowAllCrews: saved.userProfile?.adminShowAllCrews !== undefined ? Boolean(saved.userProfile.adminShowAllCrews) : true,
  notifSettings: {
    ...DEFAULT_STATE.userProfile.notifSettings,
    ...(saved.userProfile?.notifSettings || {})
  }
});
const initPinnedDays = (Array.isArray(saved.pinnedDays) && saved.pinnedDays.length > 0)
  ? saved.pinnedDays.filter(d => Number.isInteger(d) && d >= 0 && d <= 9)
  : [...DEFAULT_STATE.pinnedDays];
const initCompareSpeciesIds = (Array.isArray(saved.compareSpeciesIds) && saved.compareSpeciesIds.length > 0)
  ? saved.compareSpeciesIds.filter(id => FISH_DB.some(f => f && f.id === id))
  : [...DEFAULT_STATE.compareSpeciesIds];
const baseInitialState = {
  ...DEFAULT_STATE,
  ...saved,
  lat: initLat,
  lon: initLon,
  depth: initDepth,
  pinnedDays: initPinnedDays.length > 0 ? initPinnedDays : [...DEFAULT_STATE.pinnedDays],
  compareSpeciesIds: initCompareSpeciesIds.length > 0 ? initCompareSpeciesIds : [...DEFAULT_STATE.compareSpeciesIds],
  userProfile: {
    ...mergedUserProfile,
    targetSpecies: Array.isArray(mergedUserProfile.targetSpecies) ? mergedUserProfile.targetSpecies : []
  },
  appMode: initAppMode,
  locLabel: initLocLabel,
  locAdmin1: initLocAdmin1,
  locAdmin2: saved.locAdmin2 || (nearestSettlement?.name || (hasConfirmedLoc ? initLocLabel : '')),
  favorites: initFavorites,
  favoritesExplicitlySet: Boolean(saved.favoritesExplicitlySet),
  onlyFavoritesFilter: false,
  fishGroup: 'all',
  fishSearch: '',
  dayIdx: 2,
  basinCode: initBasin,
  basinName: initEcoregion.displayBasinName || BASIN_CONFIGS[initBasin]?.name || DEFAULT_STATE.basinName,
  isCoastal: initCoastal,
  water: initWater,
  selectedWaterName: initSelectedWaterName,
  waterRadiusKm: saved.waterRadiusKm === 50 ? 50 : 120,
  weatherArchive5Days: [],
  hasRealArchive: true,
  circleItems: storage.loadCircleItems ? storage.loadCircleItems() : [],
  chatMessages: storage.loadChatMessages ? storage.loadChatMessages() : [],
  notifications: storage.loadNotifications ? storage.loadNotifications() : [],
  proFactorWeights: (saved.proFactorWeights && typeof saved.proFactorWeights === 'object')
    ? saved.proFactorWeights
    : { temp: 1.0, press: 1.0, archive_shock: 1.0, circle_field: 1.0 }
};
const validSavedFish = FISH_DB.some(f => f && f.id === baseInitialState.fishId && f.legal !== 'redbook');
if (!validSavedFish) {
  baseInitialState.fishId = pickBestFishForLocationContext(baseInitialState);
}
export const store = createStore(validateStateContract(syncTackleForContext(baseInitialState, false)));
export const subscribeBatched = (...args) => store.subscribeBatched(...args);
export const flushBatchedSubscribers = () => store.flushBatchedSubscribers();
export const getStoreDiagnostics = () => store.getStoreDiagnostics();