import { RU } from '../../i18n/ru.js?v=2.9.2-r286';
import { events } from '../../core/events.js?v=2.9.2-r286';
import { storage } from '../../core/storage.js?v=2.9.2-r286';
import { store } from '../../core/store.js?v=2.9.2-r286';
import { fetchWithTimeout, fallbackChain } from '../../core/http.js?v=2.9.2-r286';
import { formatLocalYYYYMMDD } from '../../core/format.js?v=2.9.2-r286';
import {
  DIRS,
  findNearestMeteoinfoStations,
  MeteoInfoRuParsers,
  computeMoon,
  computeWaterTempSeries,
  evaluateDayIce,
  recalculateIceForWaterType,
  evaluateRoadAndWeatherHazards
} from './weather.hydro.js?v=2.9.2-r286';

function getRelativeDayTitle(relOffset) {
  if (relOffset === -2) return 'Позавчера';
  if (relOffset === -1) return 'Вчера';
  if (relOffset === 0) return 'Сегодня';
  if (relOffset === 1) return 'Завтра';
  if (relOffset === 2) return 'Послезавтра';
  return '';
}
export function buildFallback(lat = store.getState()?.lat ?? 55.7558, waterType = 'small_river') {
  const todayDt = new Date();
  todayDt.setHours(0, 0, 0, 0);
  const dayOfYear = Math.floor((todayDt - new Date(todayDt.getFullYear(), 0, 0)) / 86400000);
  const seasonOffset = -Math.cos(((dayOfYear + 10) / 365) * 2 * Math.PI);
  const latBase = Math.abs(lat);
  const meanT = 19 - (latBase - 40) * 0.83;
  const amplitude = 10 + (latBase - 40) * 0.38;
  const allMeanT = [];
  const allMaxT = [];
  const allMinT = [];
  for (let rel = -7; rel <= 9; rel++) {
    const tMax = Math.round(meanT + seasonOffset * amplitude - rel * 0.2);
    const tMin = tMax - 5;
    allMaxT.push(tMax);
    allMinT.push(tMin);
    allMeanT.push((tMax + tMin) / 2);
  }
  const wtSeries = computeWaterTempSeries(allMeanT, allMaxT, allMinT, waterType);
  const days = [];
  for (let idx = 0; idx < 12; idx++) {
    const rel = idx - 2; // -2 .. +9
    const cur = new Date(todayDt.getTime() + rel * 86400000);
    const dStr = formatLocalYYYYMMDD(cur);
    const moon = computeMoon(dStr);
    const seriesIdx = idx + 5;
    const tMax = allMaxT[seriesIdx];
    const tMin = allMinT[seriesIdx];
    const waterTemp = wtSeries[seriesIdx];
    const pAvg = Math.round(754 + Math.sin(idx * 0.7) * 4);
    const dP = Math.round(Math.cos(idx) * 3);
    const wMax = Math.round(3 + Math.abs(Math.sin(idx)) * 3);
    const hours = [];
    for (let h = 0; h < 24; h++) {
      const wave = Math.sin(((h - 5) / 24) * 2 * Math.PI);
      hours.push({
        hour: h,
        tAir: Math.round((tMin + (tMax - tMin) * ((wave + 1) / 2)) * 10) / 10,
        press: Math.round(pAvg + (dP * (h - 12)) / 24),
        dp3h: Math.round((dP / 8) * 10) / 10,
        wind: Math.max(1, wMax),
        windDir: DIRS[(idx + h) % 8],
        cloud: 65,
        precip: 0
      });
    }
    if (rel === 0) {
      const curHrNow = new Date().getHours();
      if (hours[curHrNow]) hours[curHrNow].tAir = tMax;
    }
    const histSlice = allMeanT.slice(0, seriesIdx + 1);
    const ice = evaluateDayIce(histSlice, tMax, tMin, waterTemp, waterType, dStr, wMax, 0, lat);
    const effWt = ice.iceState === 'ice_safe' ? Math.min(waterTemp, 0.3) : (ice.iceState === 'ice_danger' ? Math.min(waterTemp, 0.4) : waterTemp);
    days.push({
      date: dStr,
      relOffset: rel,
      isArchive: rel < 0,
      isReal: false,
      relTitle: getRelativeDayTitle(rel),
      label: `${RU.daysShort[cur.getDay()]}, ${cur.getDate()} ${RU.monthsGen[cur.getMonth()]}`,
      tDay: tMax,
      tCurrent: tMax,
      tNight: tMin,
      pressAvg: pAvg,
      dP,
      windMax: Math.max(1, wMax),
      windDir: hours[12].windDir,
      sunriseHr: 6.8 + idx * 0.02,
      sunsetHr: 18.2 - idx * 0.02,
      waterTemp: effWt,
      iceState: ice.iceState,
      iceSubState: ice.iceSubState,
      iceThickness: ice.iceThickness,
      lakeIceThickness: ice.lakeIceThickness,
      riverIceThickness: ice.riverIceThickness,
      iceNote: ice.iceNote,
      moon,
      hours
    });
  }
  const todayObj = days[2] || days[0];
  return {
    days,
    archive5Days: days.slice(0, 2),
    hasRealArchive: false,
    elevation: 90,
    normPress: 752,
    iceState: todayObj.iceState,
    iceSubState: todayObj.iceSubState,
    iceThickness: todayObj.iceThickness,
    iceNote: todayObj.iceNote
  };
}
/**
 * Ревизия 2.0.15: Нормализация ответа Open-Meteo (past_days=14, forecast_days=10)
 * Возвращает как 12 плиток прогноза (2 архивных + Сегодня + 9 будущих), так и полный 5-дневный архив (archive5Days) для кэша 10 км!
 */
export function normalizeOpenMeteo(data, waterType) {
  const elevation = Math.round(data.elevation || 90);
  const normPress = Math.round(760 - elevation / 11.5);
  const allP = (data.hourly?.surface_pressure || []).map(v => (v || 1010) * 0.750062);
  const times = Array.isArray(data.daily?.time) ? data.daily.time : [];
  const totalDays = times.length;
  if (totalDays === 0) return null;
  const todayStr = formatLocalYYYYMMDD(new Date());
  let todayIdx = times.indexOf(todayStr);
  if (todayIdx < 0) {
    const todayMs = new Date(todayStr + 'T00:00:00').getTime();
    let bestDiff = Infinity;
    times.forEach((tStr, idx) => {
      const diff = Math.abs(new Date(tStr + 'T00:00:00').getTime() - todayMs);
      if (diff < bestDiff) {
        bestDiff = diff;
        todayIdx = idx;
      }
    });
  }
  const dailyMaxs = times.map((_, idx) => Math.round(data.daily.temperature_2m_max[idx] ?? 8));
  const dailyMins = times.map((_, idx) => Math.round(data.daily.temperature_2m_min[idx] ?? 2));
  const dailyMeans = times.map((_, idx) => (dailyMaxs[idx] + dailyMins[idx]) / 2);
  const wtSeries = computeWaterTempSeries(dailyMeans, dailyMaxs, dailyMins, waterType);
  const allNormalizedDays = [];
  for (let i = 0; i < totalDays; i++) {
    const rel = i - todayIdx;
    const dStr = times[i];
    const dt = new Date(dStr + 'T00:00:00');
    const srD = data.daily.sunrise?.[i] ? new Date(data.daily.sunrise[i]) : new Date(dStr + 'T07:00:00');
    const ssD = data.daily.sunset?.[i] ? new Date(data.daily.sunset[i]) : new Date(dStr + 'T18:00:00');
    const hours = [];
    let sumP = 0;
    for (let h = 0; h < 24; h++) {
      const g = i * 24 + h;
      const pMm = allP[g] || 754;
      sumP += pMm;
      hours.push({
        hour: h,
        tAir: Math.round((data.hourly.temperature_2m?.[g] ?? 0) * 10) / 10,
        press: Math.round(pMm),
        dp3h: Math.round((pMm - (g >= 3 ? (allP[g - 3] || pMm) : pMm)) * 10) / 10,
        wind: Math.round((data.hourly.wind_speed_10m?.[g] ?? 3) * 10) / 10,
        windDir: DIRS[Math.round(((data.hourly.wind_direction_10m?.[g] || 0) / 45)) % 8],
        cloud: data.hourly.cloud_cover?.[g] ?? 50,
        precip: data.hourly.precipitation?.[g] ?? 0,
        weatherCode: Number.isFinite(Number(data.hourly.weather_code?.[g])) ? Number(data.hourly.weather_code[g]) : 0,
        snowDepth: Number.isFinite(Number(data.hourly.snow_depth?.[g])) ? Math.round(Number(data.hourly.snow_depth[g]) * 100) / 100 : 0,
        snowfall: Number.isFinite(Number(data.hourly.snowfall?.[g])) ? Math.round(Number(data.hourly.snowfall[g]) * 100) / 100 : 0,
        rain: Number.isFinite(Number(data.hourly.rain?.[g])) ? Math.round(Number(data.hourly.rain[g]) * 100) / 100 : 0
      });
    }
    const pAvg = Math.round(sumP / 24);
    const prevAvg = i > 0
      ? Math.round(allP.slice((i - 1) * 24, i * 24).reduce((a, b) => a + b, 0) / 24)
      : pAvg;
    let tMax = dailyMaxs[i];
    const tMin = dailyMins[i];
    let tCurrentVal = tMax;
    if (rel === 0) {
      const curHrNow = new Date().getHours();
      const rawCur = (data.current && Number.isFinite(Number(data.current.temperature_2m)))
        ? Number(data.current.temperature_2m)
        : (hours[curHrNow] && Number.isFinite(Number(hours[curHrNow].tAir)) ? Number(hours[curHrNow].tAir) : tMax);
      tCurrentVal = Math.round(rawCur);
      tMax = tCurrentVal;
      if (hours[curHrNow]) {
        hours[curHrNow].tAir = Math.round(rawCur * 10) / 10;
      }
    }
    const rawWaterTemp = wtSeries[i];
    const wMaxVal = Math.round(data.daily.wind_speed_10m_max?.[i] || 3);
    const dayPrecipSum = hours.reduce((acc, h) => acc + (Number(h.precip) || 0), 0);
    const ice = evaluateDayIce(dailyMeans.slice(0, i + 1), tMax, tMin, rawWaterTemp, waterType, dStr, wMaxVal, dayPrecipSum, data.latitude, data._hydroAssimilation);
    const waterTemp = ice.iceState === 'ice_safe' ? Math.min(rawWaterTemp, 0.3) : (ice.iceState === 'ice_danger' ? Math.min(rawWaterTemp, 0.4) : rawWaterTemp);
    allNormalizedDays.push({
      date: dStr,
      relOffset: rel,
      isArchive: rel < 0,
      isReal: true,
      relTitle: getRelativeDayTitle(rel),
      label: `${RU.daysShort[dt.getDay()]}, ${dt.getDate()} ${RU.monthsGen[dt.getMonth()]}`,
      tDay: tMax,
      tCurrent: tCurrentVal,
      tNight: tMin,
      pressAvg: pAvg,
      dP: pAvg - prevAvg,
      windMax: Math.round(data.daily.wind_speed_10m_max?.[i] || 3),
      windDir: DIRS[Math.round(((data.daily.wind_direction_10m_dominant?.[i] || 0) / 45)) % 8],
      sunriseHr: srD.getHours() + srD.getMinutes() / 60,
      sunsetHr: ssD.getHours() + ssD.getMinutes() / 60,
      waterTemp,
      iceState: ice.iceState,
      iceSubState: ice.iceSubState,
      iceThickness: ice.iceThickness,
      lakeIceThickness: ice.lakeIceThickness,
      riverIceThickness: ice.riverIceThickness,
      iceNote: ice.iceNote,
      moon: computeMoon(dStr),
      hours
    });
  }
  const startIdx = Math.max(0, Math.min(totalDays - 12, todayIdx - 2));
  const days = allNormalizedDays.slice(startIdx, startIdx + 12).map((d, idx) => ({
    ...d,
    relOffset: idx - 2,
    isArchive: idx < 2,
    relTitle: getRelativeDayTitle(idx - 2)
  }));
  const archive5Days = allNormalizedDays.filter(d => d.date < todayStr).slice(-5);
  const todayObj = days[2] || days[0];
  const roadHazard = data._roadHazard || MeteoInfoRuParsers.parseRoadAndStormAlerts(
    data._stormText || '',
    todayObj?.tDay,
    todayObj?.tNight,
    todayObj?.windMax || 3,
    (todayObj?.hours || []).reduce((s, h) => s + (h.precip || 0), 0)
  );
  const spaceWeather = data._spaceWeather || MeteoInfoRuParsers.parseSpaceWeatherEgmb(data._egmbText || '');
  if (typeof window !== 'undefined' && data && (data._sourceMeteoinfo || data._hydroAssimilation || data._spaceWeather || data._roadHazard)) {
    window.__KLEV_METEOINFO_LATEST__ = {
      source: data._sourceMeteoinfo || 'meteoinfo.ru',
      hydro: data._hydroAssimilation || null,
      spaceWeather: data._spaceWeather || null,
      roadHazard: data._roadHazard || null,
      station: data._meteoInfoStation || null,
      ts: Date.now()
    };
  }
  const curHrObj = todayObj?.hours?.[new Date().getHours()] || todayObj?.hours?.[12] || null;
  const curApi = (data.current && typeof data.current === 'object') ? data.current : {};
  const currentWeather = {
    temperature_2m: Number.isFinite(Number(curApi.temperature_2m)) ? Number(curApi.temperature_2m) : (curHrObj?.tAir ?? todayObj?.tCurrent ?? null),
    wind_speed_10m: Number.isFinite(Number(curApi.wind_speed_10m)) ? Number(curApi.wind_speed_10m) : (curHrObj?.wind ?? todayObj?.windMax ?? null),
    weather_code: Number.isFinite(Number(curApi.weather_code)) ? Number(curApi.weather_code) : (curHrObj?.weatherCode ?? 0),
    precipitation: Number.isFinite(Number(curApi.precipitation)) ? Number(curApi.precipitation) : (curHrObj?.precip ?? 0),
    rain: Number.isFinite(Number(curApi.rain)) ? Number(curApi.rain) : (curHrObj?.rain ?? 0),
    snowfall: Number.isFinite(Number(curApi.snowfall)) ? Number(curApi.snowfall) : (curHrObj?.snowfall ?? 0),
    snow_depth: Number.isFinite(Number(curHrObj?.snowDepth)) ? Number(curHrObj.snowDepth) : 0,
    cloud_cover: Number.isFinite(Number(curApi.cloud_cover)) ? Number(curApi.cloud_cover) : (curHrObj?.cloud ?? 50)
  };
  return {
    days,
    archive5Days,
    extraArchiveDays: allNormalizedDays.filter(d => d.date < todayStr),
    hasRealArchive: archive5Days.length >= 3,
    elevation,
    normPress,
    currentWeather,
    iceState: todayObj?.iceState || 'open_water',
    iceSubState: todayObj?.iceSubState || 'open_water',
    iceThickness: todayObj?.iceThickness || 0,
    iceNote: todayObj?.iceNote || '',
    roadHazard,
    spaceWeather,
    meteoStationsIdw: data._meteoStationsIdw || findNearestMeteoinfoStations(data.latitude || (store.getState()?.lat ?? 55.7558), data.longitude || (store.getState()?.lon ?? 37.6173), 3)
  };
}
/**
 * Ревизия 2.0.15: Полностью переработанная нормализация метеосводки MET.no:
 * - Никогда не оставляет синтетические морозы (-13..-20 °C) из buildFallback() во «Вчера» и «Позавчера»!
 * - Подтягивает реальные архивные дни за последние 5 дней из 10-км гео-кэша (GeoWeatherArchive) или из архивного API.
 * - Если это первый запрос в локации и архивный сервер не ответил, плавно реконструирует прошлые дни от реального
 * сегодняшнего дня MET.no, пересчитывает waterTemp (с учётом течения flow) и ледостав, и выставляет hasRealArchive = false!
 */
export function normalizeMetNo(metNo, lat, waterType, prevArchiveDays = []) {
  const coords = metNo.geometry?.coordinates || [];
  const elevation = Math.round(coords[2] || 90);
  const normPress = Math.round(760 - elevation / 11.5);
  const byDate = {};
  const isRealDateMap = {};
  if (Array.isArray(prevArchiveDays)) {
    prevArchiveDays.forEach(cd => {
      if (cd && cd.date && Array.isArray(cd.hours) && cd.hours.length === 24 && cd.isReal !== false) {
        byDate[cd.date] = {};
        cd.hours.forEach((hObj, hIdx) => {
          byDate[cd.date][hIdx] = { ...hObj };
        });
        isRealDateMap[cd.date] = true;
      }
    });
  }
  for (const item of (metNo.properties?.timeseries || [])) {
    const dt = new Date(item.time);
    const dStr = formatLocalYYYYMMDD(dt);
    const hr = dt.getHours();
    if (!byDate[dStr]) byDate[dStr] = {};
    const inst = item.data?.instant?.details || {};
    const pSea = inst.air_pressure_at_sea_level || 1013.25;
    const pMm = pSea * 0.750062 - elevation / 11.5;
    byDate[dStr][hr] = {
      hour: hr,
      tAir: Math.round((inst.air_temperature ?? 0) * 10) / 10,
      press: Math.round(pMm),
      dp3h: 0,
      wind: Math.round((inst.wind_speed ?? 3) * 10) / 10,
      windDir: DIRS[Math.round(((inst.wind_from_direction || 0) / 45)) % 8],
      cloud: Math.round(inst.cloud_area_fraction ?? 50),
      precip: item.data?.next_1_hours?.details?.precipitation_amount ?? 0
    };
    isRealDateMap[dStr] = true;
  }
  const todayDt = new Date();
  todayDt.setHours(0, 0, 0, 0);
  const todayStr = formatLocalYYYYMMDD(todayDt);
  let anchorHours = null;
  for (let rel = 0; rel <= 3; rel++) {
    const dStr = formatLocalYYYYMMDD(new Date(todayDt.getTime() + rel * 86400000));
    if (byDate[dStr] && Object.keys(byDate[dStr]).length > 0) {
      anchorHours = byDate[dStr];
      break;
    }
  }
  const fullSeries = [];
  for (let rel = -5; rel <= 9; rel++) {
    const cur = new Date(todayDt.getTime() + rel * 86400000);
    const dStr = formatLocalYYYYMMDD(cur);
    let mapH = byDate[dStr];
    const hasReal = Boolean(isRealDateMap[dStr] && mapH && Object.keys(mapH).length > 0);
    if (!mapH || Object.keys(mapH).length === 0) {
      mapH = {};
      const baseList = anchorHours ? Object.values(anchorHours) : [{ tAir: 4, press: normPress, wind: 3, windDir: 'З', cloud: 60, precip: 0 }];
      const baseTAvg = baseList.reduce((a, b) => a + b.tAir, 0) / baseList.length;
      const baseP = Math.round(baseList.reduce((a, b) => a + b.press, 0) / baseList.length);
      const baseW = Math.round(baseList.reduce((a, b) => a + b.wind, 0) / baseList.length * 10) / 10;
      const baseDir = baseList[Math.floor(baseList.length / 2)]?.windDir || 'З';
      for (let h = 0; h < 24; h++) {
        const refH = anchorHours && anchorHours[h] ? anchorHours[h] : null;
        const wave = Math.sin(((h - 5) / 24) * 2 * Math.PI);
        const tAir = refH ? refH.tAir : Math.round((baseTAvg + wave * 2.5) * 10) / 10;
        mapH[h] = {
          hour: h,
          tAir,
          press: refH ? refH.press : baseP,
          dp3h: 0,
          wind: refH ? refH.wind : baseW,
          windDir: refH ? refH.windDir : baseDir,
          cloud: refH ? refH.cloud : 60,
          precip: 0
        };
      }
    }
    const hours = [];
    let last = Object.values(mapH)[0] || { hour: 0, tAir: 2, press: normPress, dp3h: 0, wind: 3, windDir: 'З', cloud: 50, precip: 0 };
    for (let h = 0; h < 24; h++) {
      if (mapH[h]) last = mapH[h];
      hours.push({ ...last, hour: h });
    }
    for (let h = 0; h < 24; h++) {
      const prevP = h >= 3 ? hours[h - 3].press : (fullSeries.length > 0 ? fullSeries[fullSeries.length - 1].hours[21 + h]?.press || hours[0].press : hours[0].press);
      hours[h].dp3h = Math.round((hours[h].press - prevP) * 10) / 10;
    }
    const tArr = hours.map(x => x.tAir);
    const pArr = hours.map(x => x.press);
    const wArr = hours.map(x => x.wind);
    const curHrMet = new Date().getHours();
    const tMax = rel === 0 && hours[curHrMet] && Number.isFinite(Number(hours[curHrMet].tAir))
      ? Math.round(Number(hours[curHrMet].tAir))
      : Math.round(Math.max(...tArr));
    const tMin = Math.round(Math.min(...tArr));
    const pAvg = Math.round(pArr.reduce((a, b) => a + b, 0) / 24);
    const prevP = fullSeries.length > 0 ? fullSeries[fullSeries.length - 1].pressAvg : pAvg;
    fullSeries.push({
      date: dStr,
      relOffset: rel,
      isArchive: rel < 0,
      isReal: hasReal,
      relTitle: getRelativeDayTitle(rel),
      label: `${RU.daysShort[cur.getDay()]}, ${cur.getDate()} ${RU.monthsGen[cur.getMonth()]}`,
      tDay: tMax,
      tNight: tMin,
      pressAvg: pAvg,
      dP: pAvg - prevP,
      windMax: Math.max(1, Math.round(Math.max(...wArr))),
      windDir: hours[12]?.windDir || 'З',
      sunriseHr: 7.0,
      sunsetHr: 17.8,
      waterTemp: 4.0,
      iceState: 'open_water',
      iceSubState: 'open_water',
      iceThickness: 0,
      iceNote: '',
      moon: computeMoon(dStr),
      hours
    });
  }
  const seriesMaxs = fullSeries.map(d => d.tDay);
  const seriesMins = fullSeries.map(d => d.tNight);
  const seriesMeans = fullSeries.map(d => (d.tDay + d.tNight) / 2);
  const wtSeries = computeWaterTempSeries(seriesMeans, seriesMaxs, seriesMins, waterType);
  fullSeries.forEach((d, idx) => {
    const rawWt = wtSeries[idx];
    const ice = evaluateDayIce(seriesMeans.slice(0, idx + 1), d.tDay, d.tNight, rawWt, waterType, d.date, d.windMax || 3, 0, lat);
    d.waterTemp = ice.iceState === 'ice_safe' ? Math.min(rawWt, 0.3) : (ice.iceState === 'ice_danger' ? Math.min(rawWt, 0.4) : rawWt);
    d.iceState = ice.iceState;
    d.iceSubState = ice.iceSubState;
    d.iceThickness = ice.iceThickness;
    d.iceNote = ice.iceNote;
  });
  const days = fullSeries.filter(d => d.relOffset >= -2 && d.relOffset <= 9);
  const archive5Days = fullSeries.filter(d => d.date < todayStr);
  const realPastCount = archive5Days.filter(d => d.isReal).length;
  const todayObj = days[2] || days[0];
  return {
    days,
    archive5Days,
    extraArchiveDays: archive5Days.filter(d => d.isReal),
    hasRealArchive: realPastCount >= 3,
    elevation,
    normPress,
    iceState: todayObj?.iceState || 'open_water',
    iceSubState: todayObj?.iceSubState || 'open_water',
    iceThickness: todayObj?.iceThickness || 0,
    iceNote: todayObj?.iceNote || ''
  };
}

/**
 * При первом запросе в локации (когда в 10-км кэше ещё нет архивных данных за прошлые дни)
 * запрашивает реальный архив погоды минимум за 3–5 предыдущих дней у проверенных источников.
 */
const WORKER_WEATHER_EDGE_URL = 'https://klevprohbot.thorantony82.workers.dev/weather';
const inFlightWeatherRequests = new Map();
function snapCoord10km(val) {
  return (Math.round((Number(val) || 0) * 10) / 10).toFixed(1);
}
async function fetchMissingArchiveDays(lat, lon, waterType) {
  const todayDt = new Date();
  todayDt.setHours(0, 0, 0, 0);
  const startDt = new Date(todayDt.getTime() - 5 * 86400000);
  const endDt = new Date(todayDt.getTime() - 1 * 86400000);
  const startStr = formatLocalYYYYMMDD(startDt);
  const endStr = formatLocalYYYYMMDD(endDt);
  const gLat = snapCoord10km(lat);
  const gLon = snapCoord10km(lon);
  const histForecastUrl = `https://historical-forecast-api.open-meteo.com/v1/forecast?latitude=${gLat}&longitude=${gLon}&start_date=${startStr}&end_date=${endStr}&hourly=temperature_2m,surface_pressure,wind_speed_10m,wind_direction_10m,cloud_cover,precipitation&daily=temperature_2m_max,temperature_2m_min,sunrise,sunset,wind_speed_10m_max,wind_direction_10m_dominant&wind_speed_unit=ms&timezone=auto`;
  const archiveApiUrl = `https://archive-api.open-meteo.com/v1/archive?latitude=${gLat}&longitude=${gLon}&start_date=${startStr}&end_date=${endStr}&hourly=temperature_2m,surface_pressure,wind_speed_10m,wind_direction_10m,cloud_cover,precipitation&daily=temperature_2m_max,temperature_2m_min,sunrise,sunset,wind_speed_10m_max,wind_direction_10m_dominant&wind_speed_unit=ms&timezone=auto`;
  const workerEdgeUrl = `${WORKER_WEATHER_EDGE_URL}?lat=${gLat}&lon=${gLon}`;
  const candidates = [
    histForecastUrl,
    archiveApiUrl,
    workerEdgeUrl
  ];
  for (const url of candidates) {
    try {
      const data = await fetchWithTimeout(url, 5500);
      if (data && data.hourly && data.daily && Array.isArray(data.daily.time) && data.daily.time.length >= 3) {
        const parsed = normalizeOpenMeteo(data, waterType);
        if (parsed && Array.isArray(parsed.extraArchiveDays) && parsed.extraArchiveDays.length >= 3) {
          return parsed.extraArchiveDays;
        }
      }
    } catch (e) {}
  }
  return null;
}
export async function fetchWeather(lat, lon, forceNetwork = false) {
  const st = store.getState();
  const cached = storage.loadWeatherCache(lat, lon);
  const localArchiveInfo = storage.getArchiveDaysForLocation(lat, lon, 5);
  if (cached && cached.days && cached.days.length >= 3) {
    const mins = cached.ageMinutes || 1;
    const agePart = mins >= 1440 ? `${Math.round(mins / 1440)} дн. назад` : (mins >= 60 ? `${Math.round(mins / 60)} ч назад` : `${mins} мин назад`);
    const label = cached.isPartialOfflineCache ? `${RU.cachedPrefix} 10 км (офлайн, ${agePart}, запас ${cached.remainingFutureDays || (cached.days.length - 2)} дн.)` : `${RU.cachedPrefix} 10 км (${agePart})`;
    const recalc = recalculateIceForWaterType(cached.days, st.water, cached.archive5Days || localArchiveInfo.days);
    store.dispatch({
      type: 'SET_WEATHER_DATA',
      payload: {
        ...cached,
        ...(recalc || {}),
        hasRealArchive: cached.hasRealArchive ?? localArchiveInfo.hasRealArchive,
        source: label,
        updatedAt: cached.timestamp
      }
    });
    events.emit('weather:updated', store.getState());
    if (!forceNetwork && !cached.isExpired) return;
  }
  const gLat = snapCoord10km(lat);
  const gLon = snapCoord10km(lon);
  const gridDedupKey = `${gLat}_${gLon}_${st.water || 'small_river'}`;
  if (inFlightWeatherRequests.has(gridDedupKey) && !forceNetwork) {
    return inFlightWeatherRequests.get(gridDedupKey);
  }
  const omUrl = `https://api.open-meteo.com/v1/forecast?latitude=${gLat}&longitude=${gLon}&past_days=14&current=temperature_2m,surface_pressure,wind_speed_10m,wind_direction_10m,weather_code,precipitation,rain,snowfall,cloud_cover&hourly=temperature_2m,surface_pressure,wind_speed_10m,wind_direction_10m,cloud_cover,precipitation,weather_code,snow_depth,snowfall,rain&daily=temperature_2m_max,temperature_2m_min,sunrise,sunset,wind_speed_10m_max,wind_direction_10m_dominant&forecast_days=10&wind_speed_unit=ms&timezone=auto`;
  const workerEdgeWeatherUrl = `${WORKER_WEATHER_EDGE_URL}?lat=${gLat}&lon=${gLon}`;
  const metUrl = `https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${gLat}&lon=${gLon}`;
  const isAndroidApkEnv = typeof window !== 'undefined' && Boolean(window.AndroidBridge);
  const apkProxyWrap = (targetUrl) => `https://appassets.androidplatform.net/__klev_net_gateway__?url=${encodeURIComponent(targetUrl)}`;
  const networkPromise = (async () => {
  try {
    const res = await fallbackChain([
      {
        name: `${RU.online} (Edge 10 км)`,
        run: async () => {
          const raceTask = (url, ms) => fetchWithTimeout(url, ms).then(d => {
            const norm = d && d.hourly && d.daily ? normalizeOpenMeteo(d, st.water) : null;
            if (!norm) throw new Error('Invalid weather payload');
            return norm;
          });
          if (typeof Promise.any === 'function') {
            return await Promise.any([
              raceTask(workerEdgeWeatherUrl, 3800),
              raceTask(omUrl, 3800)
            ]);
          }
          const d = await fetchWithTimeout(workerEdgeWeatherUrl, 4200);
          return d && d.hourly && d.daily ? normalizeOpenMeteo(d, st.water) : null;
        }
      },
      {
        name: `${RU.online} (Edge 10 км)`,
        run: async () => {
          const d = await fetchWithTimeout(workerEdgeWeatherUrl, 5500);
          return d && d.hourly && d.daily ? normalizeOpenMeteo(d, st.water) : null;
        }
      },
      {
        name: RU.online,
        run: async () => {
          const d = await fetchWithTimeout(omUrl, 5000);
          return d && d.hourly && d.daily ? normalizeOpenMeteo(d, st.water) : null;
        }
      },
      {
        name: RU.onlineMetNo,
        run: async () => {
          const d = await fetchWithTimeout(isAndroidApkEnv ? apkProxyWrap(metUrl) : metUrl, 7000).catch(() => fetchWithTimeout(metUrl, 6000));
          if (!d || !d.properties?.timeseries) return null;
          let archiveSeed = localArchiveInfo.days || [];
          if (archiveSeed.filter(x => x && x.isReal !== false).length < 3) {
            const fetchedArchive = await fetchMissingArchiveDays(lat, lon, st.water);
            if (Array.isArray(fetchedArchive) && fetchedArchive.length >= 3) {
              archiveSeed = fetchedArchive;
            }
          }
          return normalizeMetNo(d, lat, st.water, archiveSeed);
        }
      },
      {
        name: RU.online,
        run: async () => {
          const d = await fetchWithTimeout(omUrl, 7000);
          return d && d.hourly && d.daily ? normalizeOpenMeteo(d, st.water) : null;
        }
      }
    ]);
    const updatedCluster = storage.saveWeatherCache(lat, lon, res.data, res.data.extraArchiveDays || res.data.archive5Days || []);
    const mergedArchiveInfo = storage.getArchiveDaysForLocation(lat, lon, 5);
    const syncedDays = res.data.days.map((d, idx) => {
      if (idx < 2 && updatedCluster?.daysByDate?.[d.date]) {
        return {
          ...updatedCluster.daysByDate[d.date],
          relOffset: idx - 2,
          isArchive: true,
          relTitle: idx === 0 ? "Позавчера" : "Вчера"
        };
      }
      return d;
    });
    const recalc = recalculateIceForWaterType(syncedDays, st.water, mergedArchiveInfo.days);
    store.dispatch({
      type: 'SET_WEATHER_DATA',
      payload: {
        ...res.data,
        ...(recalc || {}),
        archive5Days: mergedArchiveInfo.days,
        hasRealArchive: updatedCluster?.hasRealArchive ?? res.data.hasRealArchive,
        source: res.source,
        updatedAt: Date.now()
      }
    });
    events.emit('weather:updated', store.getState());
  } catch (err) {
    if (!cached || !cached.days?.length) {
      const fb = buildFallback(lat, st.water);
      store.dispatch({
        type: 'SET_WEATHER_DATA',
        payload: { ...fb, hasRealArchive: false, source: RU.offlineMode, updatedAt: Date.now() }
      });
      events.emit('weather:updated', store.getState());
    }
  } finally {
    inFlightWeatherRequests.delete(gridDedupKey);
  }
  })();
  inFlightWeatherRequests.set(gridDedupKey, networkPromise);
  return networkPromise;
}
export function getWeatherState() {
  const s = store.getState();
  return {
    days: s.weatherDays,
    archive5Days: s.weatherArchive5Days,
    hasRealArchive: s.hasRealArchive,
    source: s.weatherSource,
    normPress: s.normPress,
    elevation: s.elevation,
    iceState: s.iceState,
    iceThickness: s.iceThickness
  };
}
export function isWeatherBetaUser(s = null) {
  try {
    const st = s || store.getState();
    const fid = String(st?.userProfile?.fisherId || '').trim().toUpperCase();
    if (fid === 'FP_89VIP089' || fid === 'FP_FMP089' || st?.userProfile?.ownerUnlocked || st?.userProfile?.isBetaTester) return true;
    if (typeof window !== 'undefined' && window.__KLEV_ADMIN_CONTOUR__ === true) return true;
    if (typeof localStorage !== 'undefined' && localStorage.getItem('klev_pro_beta_tester_granted_v1') === '1') return true;
  } catch (e) {}
  return false;
}
export function subscribeWeather(cb) {
  return store.subscribe(
    s => ({
      route: s.route,
      lat: s.lat,
      lon: s.lon,
      locLabel: s.locLabel,
      days: s.weatherDays,
      archive5Days: s.weatherArchive5Days,
      hasRealArchive: s.hasRealArchive,
      dayIdx: s.dayIdx,
      source: s.weatherSource,
      water: s.water
    }),
    cb
  );
}

if (typeof window !== 'undefined') {
  window.__KLEV_GET_ROUTE_WEATHER_HAZARDS__ = (transportMode = 'car') => {
    try {
      const s = store.getState();
      let days = s.weatherDays;
      if (!Array.isArray(days) || days.length === 0) {
        const fb = buildFallback(s.lat ?? 55.7558, s.water || 'small_river');
        days = Array.isArray(fb?.days) ? fb.days : fb;
      }
      const day = days[s.dayIdx ?? 2] || days[2] || days[0];
      const ev = evaluateRoadAndWeatherHazards(day, s);
      const filtered = ev.items.filter(it => !transportMode || it.modes.includes(transportMode));
      // Проверяем выезд на снегоходе при толщине льда на реке < 22 см
      if (transportMode === 'snowmobile' && day && (day.iceState === 'ice_safe' || day.iceState === 'ice_danger')) {
        const rivCm = Number(day.riverIceThickness || day.iceThickness || 0);
        if (rivCm > 0 && rivCm < 22 && !filtered.some(x => x.id === 'thin_ice')) {
          filtered.push({
            id: 'snowmobile_river_ice',
            tone: 'warn',
            shortRouteAlert: `Лёд на реке ~${rivCm} см (для снегохода нужно >=22 см, держитесь суши/озёр)`
          });
        }
      }
      // Проверяем построение маршрута на лодке в период ледостава
      if (transportMode === 'boat' && day && (day.iceState === 'ice_safe' || day.iceState === 'ice_danger')) {
        filtered.push({
          id: 'boat_ice_closed',
          tone: 'bad',
          shortRouteAlert: `Ледостав (~${day.iceThickness || 20} см): навигация для лодок закрыта`
        });
      }
      const hasDanger = filtered.some(x => x.tone === 'bad');
      return {
        hasHazards: filtered.length > 0,
        severity: hasDanger ? 'bad' : (filtered.length > 0 ? 'warn' : 'good'),
        activeForMode: filtered,
        items: filtered,
        summaryText: filtered.map(x => x.shortRouteAlert).join(' • ')
      };
    } catch (_e) {
      return { hasHazards: false, severity: 'good', activeForMode: [], items: [], summaryText: '' };
    }
  };
}
