/**
 * Универсальный адаптивный движок локальных фотографических пейзажей природы России
 * (10 макрорегионов РФ × 3 сезонно-суточных состояния = 30 локальных WebP + 10 базовых JPG в assets/backdrops/).
 * Работает во всех контурах (Десктоп, Мобильный веб, PWA, Пользовательский Android APK и Админ-APK)
 * при активном режиме Liquid Glass (data-liquid-glass !== "0" и data-theme !== "contrast").
 * Адаптируется к широте/долготе водоёма, астрономическому световому дню (рассвет, день, закат, белые ночи, полярная ночь),
 * календарному сезону, температуре воздуха/воды, ледоставу и выбранному пользователем часу на графике.
 */

import { syncWeatherAtmosphereLayer, resolveAtmosphereProfile } from './weather-atmosphere.js?v=2.9.3-r322';

export const MACRO_REGIONS = {
  north_arctic: {
    id: 'north_arctic',
    title: 'Русский Север и Арктика (ЯНАО, Мурманск, Архангельск, Коми, Таймыр)',
    photoUrl: 'assets/backdrops/north_arctic.jpg',
    variants: {
      summer_day: 'assets/backdrops/north_arctic_summer_day.webp',
      dawn_dusk: 'assets/backdrops/north_arctic_dawn_dusk.webp',
      winter_night: 'assets/backdrops/north_arctic_winter_night.webp'
    },
    fallbackPhotoUrl: 'https://images.unsplash.com/photo-1531366936337-7c912a4589a7?auto=format&fit=crop&w=1920&q=85',
    atmosphereOverlay: 'radial-gradient(ellipse at 50% 20%, rgba(16, 185, 129, 0.10) 0%, rgba(14, 165, 233, 0.08) 45%, rgba(4, 9, 20, 0.34) 100%)'
  },
  karelia_northwest: {
    id: 'karelia_northwest',
    title: 'Карелия и Северо-Запад (Ладога, Онега, Финский залив, Вуокса)',
    photoUrl: 'assets/backdrops/karelia_northwest.jpg',
    variants: {
      summer_day: 'assets/backdrops/karelia_northwest_summer_day.webp',
      dawn_dusk: 'assets/backdrops/karelia_northwest_dawn_dusk.webp',
      winter_night: 'assets/backdrops/karelia_northwest_winter_night.webp'
    },
    fallbackPhotoUrl: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1920&q=85',
    atmosphereOverlay: 'radial-gradient(ellipse at 50% 25%, rgba(56, 189, 248, 0.08) 0%, rgba(15, 23, 42, 0.32) 100%)'
  },
  central_golden_ring: {
    id: 'central_golden_ring',
    title: 'Центральная Россия и Верхняя Волга (Рыбинка, Иваньковское, Ока)',
    photoUrl: 'assets/backdrops/central_golden_ring.jpg',
    variants: {
      summer_day: 'assets/backdrops/central_golden_ring_summer_day.webp',
      dawn_dusk: 'assets/backdrops/central_golden_ring_dawn_dusk.webp',
      winter_night: 'assets/backdrops/central_golden_ring_winter_night.webp'
    },
    fallbackPhotoUrl: 'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1920&q=85',
    atmosphereOverlay: 'radial-gradient(ellipse at 50% 22%, rgba(251, 191, 36, 0.08) 0%, rgba(6, 13, 26, 0.34) 100%)'
  },
  lower_volga_caspian: {
    id: 'lower_volga_caspian',
    title: 'Нижняя Волга, Дон и Астраханские раскаты (Ахтуба, Цимлянское, Каспий)',
    photoUrl: 'assets/backdrops/lower_volga_caspian.jpg',
    variants: {
      summer_day: 'assets/backdrops/lower_volga_caspian_summer_day.webp',
      dawn_dusk: 'assets/backdrops/lower_volga_caspian_dawn_dusk.webp',
      winter_night: 'assets/backdrops/lower_volga_caspian_winter_night.webp'
    },
    fallbackPhotoUrl: 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1920&q=85',
    atmosphereOverlay: 'radial-gradient(ellipse at 50% 28%, rgba(245, 158, 11, 0.10) 0%, rgba(6, 12, 24, 0.34) 100%)'
  },
  caucasus_south: {
    id: 'caucasus_south',
    title: 'Кавказ, Кубань и Чёрное море (Эльбрус, Терек, форелевые реки, Сочи)',
    photoUrl: 'assets/backdrops/caucasus_south.jpg',
    variants: {
      summer_day: 'assets/backdrops/caucasus_south_summer_day.webp',
      dawn_dusk: 'assets/backdrops/caucasus_south_dawn_dusk.webp',
      winter_night: 'assets/backdrops/caucasus_south_winter_night.webp'
    },
    fallbackPhotoUrl: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1920&q=85',
    atmosphereOverlay: 'radial-gradient(ellipse at 50% 24%, rgba(56, 189, 248, 0.08) 0%, rgba(6, 13, 25, 0.32) 100%)'
  },
  ural_kama: {
    id: 'ural_kama',
    title: 'Урал и Прикамье (Кама, Чусовая, Белая, Таганай, Тургояк)',
    photoUrl: 'assets/backdrops/ural_kama.jpg',
    variants: {
      summer_day: 'assets/backdrops/ural_kama_summer_day.webp',
      dawn_dusk: 'assets/backdrops/ural_kama_dawn_dusk.webp',
      winter_night: 'assets/backdrops/ural_kama_winter_night.webp'
    },
    fallbackPhotoUrl: 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=1920&q=85',
    atmosphereOverlay: 'radial-gradient(ellipse at 50% 22%, rgba(16, 185, 129, 0.08) 0%, rgba(7, 15, 28, 0.34) 100%)'
  },
  west_siberia_ob: {
    id: 'west_siberia_ob',
    title: 'Западная Сибирь (Обь, Иртыш, Пур, Таз, Чаны, Сургутское вдхр.)',
    photoUrl: 'assets/backdrops/west_siberia_ob.jpg',
    variants: {
      summer_day: 'assets/backdrops/west_siberia_ob_summer_day.webp',
      dawn_dusk: 'assets/backdrops/west_siberia_ob_dawn_dusk.webp',
      winter_night: 'assets/backdrops/west_siberia_ob_winter_night.webp'
    },
    fallbackPhotoUrl: 'https://images.unsplash.com/photo-1509316975850-ff9c5deb0cd9?auto=format&fit=crop&w=1920&q=85',
    atmosphereOverlay: 'radial-gradient(ellipse at 50% 20%, rgba(56, 189, 248, 0.08) 0%, rgba(5, 12, 24, 0.34) 100%)'
  },
  altai_sayan: {
    id: 'altai_sayan',
    title: 'Алтай и Саяны (Катунь, Бия, Телецкое озеро, Верхний Енисей)',
    photoUrl: 'assets/backdrops/altai_sayan.jpg',
    variants: {
      summer_day: 'assets/backdrops/altai_sayan_summer_day.webp',
      dawn_dusk: 'assets/backdrops/altai_sayan_dawn_dusk.webp',
      winter_night: 'assets/backdrops/altai_sayan_winter_night.webp'
    },
    fallbackPhotoUrl: 'https://images.unsplash.com/photo-1439066615861-d1af74d74000?auto=format&fit=crop&w=1920&q=85',
    atmosphereOverlay: 'radial-gradient(ellipse at 50% 24%, rgba(20, 184, 166, 0.08) 0%, rgba(6, 13, 25, 0.32) 100%)'
  },
  baikal_east_siberia: {
    id: 'baikal_east_siberia',
    title: 'Байкал и Восточная Сибирь (Ангара, Селенга, Лена, Нижняя Тунгуска)',
    photoUrl: 'assets/backdrops/baikal_east_siberia.jpg',
    variants: {
      summer_day: 'assets/backdrops/baikal_east_siberia_summer_day.webp',
      dawn_dusk: 'assets/backdrops/baikal_east_siberia_dawn_dusk.webp',
      winter_night: 'assets/backdrops/baikal_east_siberia_winter_night.webp'
    },
    fallbackPhotoUrl: 'https://images.unsplash.com/photo-1548705085-101177834f47?auto=format&fit=crop&w=1920&q=85',
    atmosphereOverlay: 'radial-gradient(ellipse at 50% 22%, rgba(56, 189, 248, 0.10) 0%, rgba(4, 10, 22, 0.32) 100%)'
  },
  far_east_kamchatka: {
    id: 'far_east_kamchatka',
    title: 'Дальний Восток, Камчатка, Сахалин и Амур (Ханка, Охотское море)',
    photoUrl: 'assets/backdrops/far_east_kamchatka.jpg',
    variants: {
      summer_day: 'assets/backdrops/far_east_kamchatka_summer_day.webp',
      dawn_dusk: 'assets/backdrops/far_east_kamchatka_dawn_dusk.webp',
      winter_night: 'assets/backdrops/far_east_kamchatka_winter_night.webp'
    },
    fallbackPhotoUrl: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1920&q=85',
    atmosphereOverlay: 'radial-gradient(ellipse at 50% 22%, rgba(14, 165, 233, 0.10) 0%, rgba(5, 11, 22, 0.34) 100%)'
  }
};

export const BIOTOPE_SCENES = {
  river_taiga: { id: 'river_taiga', title: 'Таёжная и равнинная река', regionId: 'west_siberia_ob', photoUrl: 'assets/backdrops/west_siberia_ob.jpg' },
  river_mountain: { id: 'river_mountain', title: 'Горная порожистая река', regionId: 'altai_sayan', photoUrl: 'assets/backdrops/altai_sayan.jpg' },
  river_meadow_steppe: { id: 'river_meadow_steppe', title: 'Степная и пойменная река', regionId: 'lower_volga_caspian', photoUrl: 'assets/backdrops/lower_volga_caspian.jpg' },
  lake_tundra: { id: 'lake_tundra', title: 'Тундровое и полярное озеро', regionId: 'north_arctic', photoUrl: 'assets/backdrops/north_arctic.jpg' },
  lake_forest: { id: 'lake_forest', title: 'Лесное и таёжное озеро', regionId: 'karelia_northwest', photoUrl: 'assets/backdrops/karelia_northwest.jpg' },
  lake_alpine: { id: 'lake_alpine', title: 'Горное и глубоководное озеро', regionId: 'caucasus_south', photoUrl: 'assets/backdrops/caucasus_south.jpg' },
  pond_rural: { id: 'pond_rural', title: 'Пруд, старица и карьер', regionId: 'central_golden_ring', photoUrl: 'assets/backdrops/central_golden_ring.jpg' },
  reservoir_sea: { id: 'reservoir_sea', title: 'Водохранилище', regionId: 'baikal_east_siberia', photoUrl: 'assets/backdrops/baikal_east_siberia.jpg' },
  dam_gres_thermal: { id: 'dam_gres_thermal', title: 'Плотина ГЭС и тёплый сброс ГРЭС', regionId: 'ural_kama', photoUrl: 'assets/backdrops/ural_kama.jpg' },
  sea_coast_bay: { id: 'sea_coast_bay', title: 'Морское побережье, залив и лиман', regionId: 'far_east_kamchatka', photoUrl: 'assets/backdrops/far_east_kamchatka.jpg' }
};

export const SOLAR_PHASE_ATMOS = {
  dawn: {
    overlay: 'radial-gradient(ellipse at 50% 18%, rgba(251, 146, 60, 0.16) 0%, rgba(244, 114, 182, 0.10) 42%, rgba(6, 13, 25, 0.34) 100%)',
    filter: 'brightness(0.97) saturate(110%) contrast(103%)'
  },
  day: {
    overlay: 'radial-gradient(ellipse at 50% 20%, rgba(56, 189, 248, 0.08) 0%, rgba(6, 13, 25, 0.28) 100%)',
    filter: 'brightness(1.0) saturate(106%) contrast(102%)'
  },
  dusk: {
    overlay: 'radial-gradient(ellipse at 50% 18%, rgba(245, 158, 11, 0.18) 0%, rgba(168, 85, 247, 0.11) 46%, rgba(5, 11, 22, 0.38) 100%)',
    filter: 'brightness(0.94) saturate(112%) contrast(104%)'
  },
  white_night: {
    overlay: 'radial-gradient(ellipse at 50% 16%, rgba(56, 189, 248, 0.16) 0%, rgba(251, 191, 36, 0.10) 45%, rgba(6, 14, 28, 0.36) 100%)',
    filter: 'brightness(0.92) saturate(108%) contrast(103%)'
  },
  night: {
    overlay: 'radial-gradient(ellipse at 50% 18%, rgba(16, 185, 129, 0.10) 0%, rgba(14, 165, 233, 0.08) 45%, rgba(3, 7, 18, 0.46) 100%)',
    filter: 'brightness(0.78) saturate(104%) contrast(104%)'
  }
};

function isBackdropSupportedInCurrentTheme() {
  if (typeof document === 'undefined' || !document.documentElement) return false;
  const docEl = document.documentElement;
  if (docEl.getAttribute('data-liquid-glass') === '0') return false;
  if (docEl.getAttribute('data-theme') === 'contrast') return false;
  return true;
}

/**
 * Астрономический расчёт фазы светового дня (calcPolarSunTimes) для координат водоёма (lat, lon),
 * выбранной даты прогноза и часа (локального для водоёма либо зафиксированного пользователем на графике).
 */
export function computeSolarPhaseForWater({ lat = 66.08, lon = 76.68, dateObj = null, hourFloat = null } = {}) {
  const nLat = Math.max(-89.5, Math.min(89.5, Number(lat) || 66.08));
  const nLon = Number.isFinite(Number(lon)) ? Number(lon) : 76.68;
  const d = (dateObj instanceof Date && !Number.isNaN(dateObj.getTime())) ? dateObj : new Date();

  const startOfYear = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const dayOfYear = Math.max(1, Math.min(366, Math.floor((d.getTime() - startOfYear.getTime()) / 86400000) + 1));

  // Если час явно не передан, вычисляем текущее местное солнечное время на долготе водоёма
  let localHour = Number(hourFloat);
  if (!Number.isFinite(localHour)) {
    const utcHours = d.getUTCHours() + d.getUTCMinutes() / 60;
    const tzOffsetHours = Math.round(nLon / 15);
    localHour = ((utcHours + tzOffsetHours) % 24 + 24) % 24;
  } else {
    localHour = ((localHour % 24) + 24) % 24;
  }

  const rad = Math.PI / 180;
  const deg = 180 / Math.PI;
  const decl = 23.44 * Math.sin(rad * ((360 / 365) * (dayOfYear - 81)));
  const latRad = nLat * rad;
  const declRad = decl * rad;
  const cosLatCosDecl = Math.cos(latRad) * Math.cos(declRad);
  const sinLatSinDecl = Math.sin(latRad) * Math.sin(declRad);

  // Зенитный угол верхнего края Солнца (-0.833 град) и гражданских сумерек (-6.0 град)
  const cosH0 = Math.abs(cosLatCosDecl) < 1e-6 ? 0 : (Math.sin(-0.833 * rad) - sinLatSinDecl) / cosLatCosDecl;
  const cosHCivil = Math.abs(cosLatCosDecl) < 1e-6 ? 0 : (Math.sin(-6.0 * rad) - sinLatSinDecl) / cosLatCosDecl;

  // Полярный день (Солнце не заходит за горизонт)
  if (cosH0 <= -1) {
    // На высоких широтах в ночные часы (21:30..03:30) — мягкое золотистое свечение белых ночей / полуночного солнца
    if (localHour >= 21.5 || localHour <= 3.5) {
      return { phase: 'white_night', sunriseHour: 0, sunsetHour: 24, isPolarDay: true, isPolarNight: false, localHour };
    }
    return { phase: 'day', sunriseHour: 0, sunsetHour: 24, isPolarDay: true, isPolarNight: false, localHour };
  }

  // Полярная ночь (Солнце не поднимается над горизонтом)
  if (cosH0 >= 1) {
    // Если в полдень есть гражданские сумерки (cosHCivil < 1) — короткие зимние сумерки около полудня (10:30..14:30)
    if (cosHCivil < 1 && localHour >= 10.5 && localHour <= 14.5) {
      return { phase: 'dusk', sunriseHour: 12, sunsetHour: 12, isPolarDay: false, isPolarNight: true, localHour };
    }
    return { phase: 'night', sunriseHour: null, sunsetHour: null, isPolarDay: false, isPolarNight: true, localHour };
  }

  const halfDayHours = (Math.acos(Math.max(-1, Math.min(1, cosH0))) * deg) / 15;
  const sunriseHour = Math.max(0, 12 - halfDayHours);
  const sunsetHour = Math.min(24, 12 + halfDayHours);

  // Белые ночи (широты >= 59.0°, май–июль, когда Солнце не опускается ниже -7°)
  const isWhiteNightsSeason = nLat >= 59.0 && cosHCivil <= -0.85;

  if (Math.abs(localHour - sunriseHour) <= 1.15 || (localHour >= sunriseHour - 0.85 && localHour <= sunriseHour + 1.25)) {
    return { phase: 'dawn', sunriseHour, sunsetHour, isPolarDay: false, isPolarNight: false, localHour };
  }
  if (Math.abs(localHour - sunsetHour) <= 1.15 || (localHour >= sunsetHour - 1.25 && localHour <= sunsetHour + 0.85)) {
    return { phase: 'dusk', sunriseHour, sunsetHour, isPolarDay: false, isPolarNight: false, localHour };
  }
  if (localHour > sunriseHour + 1.15 && localHour < sunsetHour - 1.15) {
    return { phase: 'day', sunriseHour, sunsetHour, isPolarDay: false, isPolarNight: false, localHour };
  }
  if (isWhiteNightsSeason) {
    return { phase: 'white_night', sunriseHour, sunsetHour, isPolarDay: false, isPolarNight: false, localHour };
  }
  return { phase: 'night', sunriseHour, sunsetHour, isPolarDay: false, isPolarNight: false, localHour };
}

/**
 * Выбор одного из 3 сезонно-суточных кадров макрорегиона ('summer_day' | 'dawn_dusk' | 'winter_night')
 * по фазе светового дня, календарному сезону, температуре воздуха/воды и состоянию льда.
 */
export function resolveSeasonalBackdropVariant({ stateOrContext = {}, solarPhase = 'day', dateObj = null, lat = 66.08 } = {}) {
  const d = (dateObj instanceof Date && !Number.isNaN(dateObj.getTime())) ? dateObj : new Date();
  const month = d.getUTCMonth(); // 0 = Jan .. 11 = Dec
  const nLat = Number(lat) || 66.08;
  const numOrNull = (v) => (v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v))) ? Number(v) : null;

  const cw = stateOrContext.currentWeather || stateOrContext.weather || null;
  const daysArr = Array.isArray(stateOrContext.weatherDays) ? stateOrContext.weatherDays : [];
  const dIdx = Number.isFinite(Number(stateOrContext.dayIdx)) && daysArr[stateOrContext.dayIdx] ? Number(stateOrContext.dayIdx) : (daysArr[2] ? 2 : 0);
  const activeDay = daysArr[dIdx] || daysArr[0] || null;
  const curHrObj = activeDay?.hours?.[new Date().getHours()] || activeDay?.hours?.[12] || null;

  const iceState = String(stateOrContext.iceState || stateOrContext.ice || activeDay?.iceState || '').toLowerCase();
  const airTemp = numOrNull(
    stateOrContext.airTemp ?? stateOrContext.temp ??
    cw?.temperature_2m ?? cw?.current?.temperature_2m ?? cw?.temp ??
    curHrObj?.tAir ?? activeDay?.tCurrent ?? activeDay?.tDay
  );
  const waterTemp = numOrNull(stateOrContext.waterTemp ?? cw?.waterTemp ?? activeDay?.waterTemp);
  const snowDepth = numOrNull(stateOrContext.snowDepth ?? stateOrContext.snow_depth ?? cw?.snow_depth ?? curHrObj?.snowDepth) ?? 0;
  const snowfall = numOrNull(stateOrContext.snowfall ?? cw?.snowfall ?? curHrObj?.snowfall) ?? 0;

  const hasRealSnowOrIce = /ice_safe|ice_danger|ice_slush|freeze|frozen|лед|лёд/.test(iceState) ||
    snowDepth >= 0.02 ||
    snowfall > 0.05 ||
    (waterTemp !== null && waterTemp <= 0.5) ||
    (airTemp !== null && airTemp <= -1.5);

  // Реальные метеоданные приоритетны: календарь НЕ навязывает зиму на Юге при +5°C и выше
  if (airTemp !== null || snowDepth >= 0.02 || snowfall > 0.05 || hasRealSnowOrIce) {
    if (hasRealSnowOrIce) {
      return 'winter_night';
    }
    if (solarPhase === 'night' || solarPhase === 'polar_night') {
      return (airTemp !== null && airTemp <= 2.5) ? 'winter_night' : 'dawn_dusk';
    }
    if (solarPhase === 'dawn' || solarPhase === 'dusk' || solarPhase === 'white_night') {
      return 'dawn_dusk';
    }
    if (airTemp !== null && airTemp < 13.0) {
      return 'dawn_dusk';
    }
    return 'summer_day';
  }

  // Офлайн-заглушка (только если метеоданные ещё не загрузились)
  let isCalendarWinter = false;
  if (nLat >= 62.0) isCalendarWinter = (month >= 9 || month <= 3);
  else if (nLat >= 50.0) isCalendarWinter = (month >= 10 || month <= 2);
  else isCalendarWinter = false;

  if (isCalendarWinter || solarPhase === 'night') return 'winter_night';
  if (solarPhase === 'dawn' || solarPhase === 'dusk' || solarPhase === 'white_night') return 'dawn_dusk';
  return 'summer_day';
}

export function resolveMacroRegion({ lat = 66.08, lon = 76.68, basinCode = '', locLabel = '', waterName = '' } = {}) {
  const nLat = Number(lat) || 66.08;
  const nLon = Number(lon) || 76.68;
  const text = `${basinCode} ${locLabel} ${waterName}`.toLowerCase();

  if (/карели|ладог|онеж|вуокс|сямозер|сегозер|имандр|кольск|свир|волхов|финск|балтик|петербург|ленинград|псков|чудск|ильмен/.test(text)) {
    return 'karelia_northwest';
  }
  if (/ямал|янао|уренгой|салехард|тазов|надым|пур|таз|седе-яха|ево-яха|печор|мезен|северная двина|колыма|индигирк|хатанг|таймыр|норильск|мурманск|архангельск|воркут|нарьян/.test(text) || nLat >= 64.5) {
    return 'north_arctic';
  }
  if (/астрахан|ахтуб|раскат|каспий|нижняя волга|волгоград|цимлянск|дон|маныч|калмык|саратов|самар|казан|чебоксар/.test(text)) {
    return 'lower_volga_caspian';
  }
  if (/кавказ|кубан|терек|мзымт|сочи|краснодар|ставропол|эльбрус|дагестан|сулак|азов|чёрное море|черное море|крым|севастопол|анап|геленджик/.test(text)) {
    return 'caucasus_south';
  }
  if (/урал|камск|кама|чусов|белая|уфа|перм|екатеринбург|челябинск|тургояк|увильды|таганай|вотк|нижнекамск/.test(text)) {
    return 'ural_kama';
  }
  if (/алтай|катун|бия|телецк|саян|хакас|тыва|абакан|бийск|горно-алтайск/.test(text)) {
    return 'altai_sayan';
  }
  if (/байкал|ангар|селенг|баргузин|ольхон|иркутск|бурят|братск|усть-илим|лена|якут|тунгуск/.test(text)) {
    return 'baikal_east_siberia';
  }
  if (/камчат|сахалин|амур|уссури|ханка|владивосток|хабаровск|примор|охотск|курил|магадан|зея|бурея/.test(text)) {
    return 'far_east_kamchatka';
  }
  if (/обь|иртыш|томь|чулым|чаны|новосибирск|омск|томск|тюмен|сургут|ханты|хмао|нижневартовск|тобол/.test(text)) {
    return 'west_siberia_ob';
  }

  if (nLon >= 130) return 'far_east_kamchatka';
  if (nLon >= 100) return 'baikal_east_siberia';
  if (nLon >= 82 && nLat < 54.5) return 'altai_sayan';
  if (nLon >= 63 && nLon < 100) return 'west_siberia_ob';
  if (nLon >= 52 && nLon < 63) return 'ural_kama';
  if (nLat < 45.8 && nLon < 50) return 'caucasus_south';
  if (nLat < 51.8 && nLon >= 38 && nLon <= 52) return 'lower_volga_caspian';
  if (nLat >= 59.5 && nLon < 40) return 'karelia_northwest';

  return 'central_golden_ring';
}

export function resolveBiotopeScene({ water = 'river', selectedWaterName = '', locLabel = '', regionId = 'north_arctic', isCoastal = false } = {}) {
  const wType = String(water || 'river').toLowerCase();
  const text = `${wType} ${selectedWaterName} ${locLabel}`.toLowerCase();

  if (isCoastal || wType === 'sea' || /море|залив|бухт|лиман|губа|пролив|океан/.test(text)) {
    return 'sea_coast_bay';
  }
  if (wType === 'cooling_pond' || wType === 'cooling_reservoir' || /грэс|тэц|аэс|плотин|гэс|шлюз|сброс|охладител|дамб/.test(text)) {
    return 'dam_gres_thermal';
  }
  if (wType === 'reservoir' || /водохранилищ|вдхр|рыбинск|иваньковск|цимлянск|куйбышевск|братск|обское/.test(text)) {
    return 'reservoir_sea';
  }
  if (wType === 'pond' || wType === 'quarry' || /пруд|карьер|стариц|затон|платник/.test(text)) {
    return 'pond_rural';
  }
  if (wType === 'lake' || wType === 'tundra_lake' || /озер|озеро|байкал|ладог|онег|телецк|селигер|чаны|ильмен|тургояк|молодёжн|молодежн/.test(text)) {
    if (regionId === 'north_arctic' || /тундр|таймыр|ямал|поляр|молодёжн|молодежн/.test(text)) return 'lake_tundra';
    if (regionId === 'altai_sayan' || regionId === 'caucasus_south' || regionId === 'baikal_east_siberia' || /байкал|телецк|горн|альп|риц/.test(text)) {
      return 'lake_alpine';
    }
    return 'lake_forest';
  }

  if (regionId === 'altai_sayan' || regionId === 'caucasus_south' || regionId === 'far_east_kamchatka' || /катун|бия|мзымт|горн|порог|перекат/.test(text)) {
    return 'river_mountain';
  }
  if (regionId === 'lower_volga_caspian' || /дон|ахтуб|хопёр|хопер|медведиц|степ|пойм|раскат/.test(text)) {
    return 'river_meadow_steppe';
  }
  return 'river_taiga';
}

let _stageEl = null;
let _layerA = null;
let _layerB = null;
let _activeLayer = 'A';
let _lastComboKey = '';
let _ambientTimerId = null;

function ensureBackdropStage() {
  if (typeof document === 'undefined' || !document.body) return null;
  let stage = document.getElementById('klevDesktopBackdropStage');
  if (!stage) {
    stage = document.createElement('div');
    stage.id = 'klevDesktopBackdropStage';
    stage.className = 'klev-regional-backdrop-stage';
    stage.setAttribute('aria-hidden', 'true');
    stage.innerHTML = `
      <div class="klev-backdrop-layer is-active" id="klevBackdropLayerA"></div>
      <div class="klev-backdrop-layer" id="klevBackdropLayerB"></div>
      <div class="klev-backdrop-vignette"></div>
    `;
    document.body.prepend(stage);
  } else if (stage.classList.contains('klev-desktop-only-el')) {
    stage.classList.remove('klev-desktop-only-el');
    stage.classList.add('klev-regional-backdrop-stage');
  }
  _stageEl = stage;
  _layerA = stage.querySelector('#klevBackdropLayerA');
  _layerB = stage.querySelector('#klevBackdropLayerB');
  return stage;
}

function applyLayerPhotoStyle(layerEl, regionObj, sceneObj, variantKey = 'summer_day', solarPhase = 'day') {
  if (!layerEl) return;
  const variantPhoto = regionObj?.variants?.[variantKey] || regionObj?.photoUrl || 'assets/backdrops/north_arctic.jpg';
  const baseRegionPhoto = regionObj?.photoUrl || 'assets/backdrops/north_arctic.jpg';
  const sceneRegionObj = MACRO_REGIONS[sceneObj?.regionId] || regionObj;
  const secondaryPhoto = sceneRegionObj?.variants?.[variantKey] || sceneObj?.photoUrl || baseRegionPhoto;

  const phaseAtmos = SOLAR_PHASE_ATMOS[solarPhase] || SOLAR_PHASE_ATMOS.day;
  const overlay = phaseAtmos.overlay || regionObj?.atmosphereOverlay || MACRO_REGIONS.north_arctic.atmosphereOverlay;

  layerEl.innerHTML = '';
  layerEl.style.backgroundImage = `${overlay}, url("${variantPhoto}"), url("${baseRegionPhoto}"), url("${secondaryPhoto}"), linear-gradient(180deg, #071324 0%, #0c223d 48%, #050d1a 100%)`;
  layerEl.style.backgroundSize = 'cover, cover, cover, cover, cover';
  layerEl.style.backgroundPosition = 'center center';
  layerEl.style.backgroundRepeat = 'no-repeat';
  layerEl.style.filter = phaseAtmos.filter || 'none';
}

export function updateRegionalBackdrop(stateOrContext = {}) {
  if (typeof document === 'undefined') return null;
  const stage = ensureBackdropStage();
  if (!stage || !_layerA || !_layerB) return null;

  const themeSupported = isBackdropSupportedInCurrentTheme();

  if (!themeSupported) {
    stage.style.visibility = 'hidden';
    stage.style.opacity = '0';
  } else {
    stage.style.visibility = 'visible';
    stage.style.opacity = '1';
  }

  const lat = Number(stateOrContext.lat) || 66.08;
  const lon = Number(stateOrContext.lon) || 76.68;

  // Определяем дату прогноза (текущий день + selectedDayIdx либо selectedDate)
  let targetDate = new Date();
  const dayIdx = Number(stateOrContext.selectedDayIdx);
  if (Number.isFinite(dayIdx) && dayIdx > 0 && dayIdx <= 14) {
    targetDate = new Date(Date.now() + dayIdx * 86400000);
  } else if (stateOrContext.selectedDate) {
    const parsed = new Date(stateOrContext.selectedDate);
    if (!Number.isNaN(parsed.getTime())) targetDate = parsed;
  }

  // Определяем выбранный час (зафиксированный кликом на графике _pinnedHourIdx либо текущий местный час водоёма)
  const pinnedHr = (typeof window !== 'undefined' && Number.isFinite(Number(window.__KLEV_PINNED_HOUR_IDX__)) && window.__KLEV_PINNED_HOUR_IDX__ !== null)
    ? Number(window.__KLEV_PINNED_HOUR_IDX__)
    : (Number.isFinite(Number(stateOrContext.pinnedHourIdx)) ? Number(stateOrContext.pinnedHourIdx) : null);

  const solarInfo = computeSolarPhaseForWater({
    lat,
    lon,
    dateObj: targetDate,
    hourFloat: pinnedHr
  });

  const variantKey = resolveSeasonalBackdropVariant({
    stateOrContext,
    solarPhase: solarInfo.phase,
    dateObj: targetDate,
    lat
  });

  const regionId = resolveMacroRegion({
    lat,
    lon,
    basinCode: stateOrContext.basinCode,
    locLabel: stateOrContext.locLabel,
    waterName: stateOrContext.selectedWaterName
  });
  const sceneId = resolveBiotopeScene({
    water: stateOrContext.water,
    selectedWaterName: stateOrContext.selectedWaterName,
    locLabel: stateOrContext.locLabel,
    regionId,
    isCoastal: stateOrContext.isCoastal
  });

  const regionObj = MACRO_REGIONS[regionId] || MACRO_REGIONS.north_arctic;
  const sceneObj = BIOTOPE_SCENES[sceneId] || BIOTOPE_SCENES.river_taiga;
  const activePhotoUrl = regionObj?.variants?.[variantKey] || regionObj.photoUrl;
  const nextComboKey = `${regionId}__${sceneId}__${variantKey}__${solarInfo.phase}`;

  stage.setAttribute('data-macro-region', regionId);
  stage.setAttribute('data-biotope-scene', sceneId);
  stage.setAttribute('data-backdrop-variant', variantKey);
  stage.setAttribute('data-solar-phase', solarInfo.phase);
  stage.setAttribute('data-region-title', regionObj.title);
  stage.setAttribute('data-biotope-title', sceneObj.title);

  if (themeSupported) {
    syncWeatherAtmosphereLayer(stage, {
      lat,
      lon,
      regionId,
      solarPhase: solarInfo.phase,
      dateObj: targetDate,
      state: stateOrContext
    });
  }

  if (nextComboKey === _lastComboKey && (_layerA.style.backgroundImage || _layerB.style.backgroundImage)) {
    return {
      regionId,
      sceneId,
      variantKey,
      solarPhase: solarInfo.phase,
      regionTitle: regionObj.title,
      sceneTitle: sceneObj.title,
      photoUrl: activePhotoUrl
    };
  }
  _lastComboKey = nextComboKey;

  const targetLayer = _activeLayer === 'A' ? _layerB : _layerA;
  const currentLayer = _activeLayer === 'A' ? _layerA : _layerB;

  if (!currentLayer.style.backgroundImage) {
    applyLayerPhotoStyle(currentLayer, regionObj, sceneObj, variantKey, solarInfo.phase);
    currentLayer.classList.add('is-active');
    targetLayer.classList.remove('is-active');
    return {
      regionId,
      sceneId,
      variantKey,
      solarPhase: solarInfo.phase,
      regionTitle: regionObj.title,
      sceneTitle: sceneObj.title,
      photoUrl: activePhotoUrl
    };
  }

  applyLayerPhotoStyle(targetLayer, regionObj, sceneObj, variantKey, solarInfo.phase);
  targetLayer.classList.add('is-active');
  currentLayer.classList.remove('is-active');
  _activeLayer = _activeLayer === 'A' ? 'B' : 'A';

  return {
    regionId,
    sceneId,
    variantKey,
    solarPhase: solarInfo.phase,
    regionTitle: regionObj.title,
    sceneTitle: sceneObj.title,
    photoUrl: activePhotoUrl
  };
}

let _isStoreSubscribed = false;
export function initRegionalBackdrops(storeInstance = null) {
  if (typeof document === 'undefined') return null;
  ensureBackdropStage();

  const getActiveState = () => {
    if (storeInstance && typeof storeInstance.getState === 'function') return storeInstance.getState() || {};
    if (typeof window !== 'undefined' && window.store && typeof window.store.getState === 'function') return window.store.getState() || {};
    return {};
  };

  if (typeof window !== 'undefined') {
    window.__KLEV_UPDATE_REGIONAL_BACKDROP__ = (customState = null) => {
      return updateRegionalBackdrop(customState || getActiveState());
    };
  }

  const res = updateRegionalBackdrop(getActiveState());

  if (storeInstance && typeof storeInstance.subscribe === 'function' && !_isStoreSubscribed) {
    _isStoreSubscribed = true;
    storeInstance.subscribe((nextState) => {
      updateRegionalBackdrop(nextState || getActiveState());
    });
  }

  if (typeof window !== 'undefined' && !_ambientTimerId) {
    _ambientTimerId = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      updateRegionalBackdrop(getActiveState());
    }, 300000);
  }

  return res;
}

export function resolveRegionalBackdropSnapshot(stateOrContext = {}) {
  const lat = Number(stateOrContext.lat) || 66.08;
  const lon = Number(stateOrContext.lon) || 76.68;
  const targetDate = new Date();
  const solarInfo = computeSolarPhaseForWater({ lat, lon, dateObj: targetDate });
  const variantKey = resolveSeasonalBackdropVariant({
    stateOrContext,
    solarPhase: solarInfo.phase,
    dateObj: targetDate,
    lat
  });
  const regionId = resolveMacroRegion({
    lat,
    lon,
    basinCode: stateOrContext.basinCode,
    locLabel: stateOrContext.locLabel,
    waterName: stateOrContext.selectedWaterName
  });
  const regionObj = MACRO_REGIONS[regionId] || MACRO_REGIONS.north_arctic;
  const photoUrl = regionObj?.variants?.[variantKey] || regionObj.photoUrl;
  const atmosProfile = resolveAtmosphereProfile({
    lat,
    lon,
    regionId,
    solarPhase: solarInfo.phase,
    dateObj: targetDate,
    state: stateOrContext
  });
  return {
    regionId,
    variantKey,
    solarPhase: solarInfo.phase,
    regionTitle: regionObj.title,
    photoUrl,
    atmosProfile
  };
}
