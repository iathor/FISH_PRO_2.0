import { RU } from '../../i18n/ru.js?v=2.9.2-r286';
import { events } from '../../core/events.js?v=2.9.2-r286';
import { store } from '../../core/store.js?v=2.9.2-r286';
import {
  METEOINFO_RU_STATIONS, findNearestMeteoinfoStations, MeteoInfoRuParsers,
  computeMoon, computeWaterTempSeries, evaluateDayIce, computeIceSafetyIndex,
  recalculateIceForWaterType, isWaveForecastRelevantForContext,
  computeHourlyWaveSeries, evaluateRoadAndWeatherHazards
} from './weather.hydro.js?v=2.9.2-r286';
import {
  buildFallback, normalizeOpenMeteo, normalizeMetNo,
  fetchWeather, getWeatherState, subscribeWeather
} from './weather.api.js?v=2.9.2-r286';
import { render } from './weather.ui.js?v=2.9.2-r286';

export {
  METEOINFO_RU_STATIONS, findNearestMeteoinfoStations, MeteoInfoRuParsers,
  computeMoon, computeWaterTempSeries, evaluateDayIce, computeIceSafetyIndex,
  recalculateIceForWaterType, isWaveForecastRelevantForContext,
  computeHourlyWaveSeries, evaluateRoadAndWeatherHazards,
  buildFallback, normalizeOpenMeteo, normalizeMetNo,
  fetchWeather, getWeatherState, subscribeWeather, render
};

let unsub = null;
export function init(container) {
  if (typeof window !== 'undefined') { window.__KLEV_RENDER_WEATHER__ = render; }
  const st = store.getState();
  if (!st.weatherDays || st.weatherDays.length !== 12) {
    const fb = buildFallback(st.lat, st.water);
    store.dispatch({
      type: 'SET_WEATHER_DATA',
      payload: { ...fb, source: RU.syncing, updatedAt: Date.now() }
    });
  } else {
    const recalcInit = recalculateIceForWaterType(st.weatherDays, st.water, st.weatherArchive5Days);
    if (recalcInit) {
      store.dispatch({
        type: 'SET_WEATHER_DATA',
        payload: {
          days: recalcInit.days,
          archive5Days: recalcInit.archive5Days,
          iceState: recalcInit.iceState,
          iceSubState: recalcInit.iceSubState,
          iceThickness: recalcInit.iceThickness,
          iceNote: recalcInit.iceNote,
          source: st.weatherSource
        }
      });
    }
  }
  if (!st.route || st.route === 'weather') {
    if (container) container._weatherNeedsRender = false;
    render(container);
  } else if (container) {
    container._weatherNeedsRender = true;
  }
  unsub = subscribeWeather((next, prev) => {
    if (prev && next.water !== prev.water && Array.isArray(next.days) && next.days.length >= 3) {
      const recalc = recalculateIceForWaterType(next.days, next.water, next.archive5Days);
      if (recalc) {
        store.dispatch({
          type: 'SET_WEATHER_DATA',
          payload: {
            days: recalc.days,
            archive5Days: recalc.archive5Days,
            iceState: recalc.iceState,
            iceSubState: recalc.iceSubState,
            iceThickness: recalc.iceThickness,
            iceNote: recalc.iceNote,
            source: store.getState().weatherSource
          }
        });
        return;
      }
    }
    if (prev && (Math.abs((Number(next.lat) || 0) - (Number(prev.lat) || 0)) > 0.002 || Math.abs((Number(next.lon) || 0) - (Number(prev.lon) || 0)) > 0.002)) {
      fetchWeather(next.lat, next.lon, true).catch(() => {});
    }
    if (next.route && next.route !== 'weather') {
      if (container) container._weatherNeedsRender = true;
      return;
    }
    if (container) container._weatherNeedsRender = false;
    render(container);
  });
  events.on('location:changed', (loc) => {
    if (loc && Number.isFinite(Number(loc.lat)) && Number.isFinite(Number(loc.lon))) {
      fetchWeather(Number(loc.lat), Number(loc.lon), true).catch(() => {});
    }
  });
  // Динамическое обновление погоды при входе в приложение (в фоне без блокировки экрана)
  fetchWeather(st.lat, st.lon, true).catch(() => {});
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        const cur = store.getState();
        const ageMs = Date.now() - (Number(cur.weatherUpdatedAt) || 0);
        if (ageMs > 15 * 60 * 1000) {
          fetchWeather(cur.lat, cur.lon, true).catch(() => {});
        }
      }
    });
  }
}
export function destroy() {
  if (unsub) unsub();
}
export const weatherModule = {
  computeMoon,
  computeIceSafetyIndex,
  computeWaterTempSeries,
  evaluateDayIce,
  recalculateIceForWaterType,
  buildFallback,
  normalizeOpenMeteo,
  normalizeMetNo,
  fetchWeather,
  getWeatherState,
  subscribeWeather,
  init,
  render,
  destroy
};