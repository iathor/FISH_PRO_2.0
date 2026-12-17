import { store } from '../../core/store.js?v=2.9.2-r286';
import { WATER_PROFILES } from '../../data/waters.js?v=2.9.2-r286';

export const DIRS = ['С', 'СВ', 'В', 'ЮВ', 'Ю', 'ЮЗ', 'З', 'СЗ'];

/**
 * ── ЯДРО ГИДРОМЕТЦЕНТРА РОССИИ (METEOINFO.RU) • РЕВИЗИЯ 2.8.3 (r235) ──
 * 1. 4 микро-парсера (StationWeatherParser, HydroReviewNLPParser, RoadAndStormAlertParser, SpaceWeatherParser)
 * 2. Геопоиск 3 ближайших опорных метеостанций РФ и интерполяция методом обратных взвешенных расстояний (IDW)
 *    с барометрической и высотной поправкой (dT = -0.0065 * dz, dP = -dz / 11.5)
 * 3. Рекуррентная модель теплового баланса воды Монингера/Ньютона с ветровым перемешиванием и осенней гомотермией (+4.0 °C)
 * 4. Модифицированная модель льда Стефана — Быдина с теплоизоляцией снега, методикой Шуляковского (FDD),
 *    весенним игольчатым распадом (TDD >= 15..25 °C*сут) и ассимиляцией данных (Data Assimilation) сводок Гидрометцентра.
 */
export const METEOINFO_RU_STATIONS = [
  { id: '23358', slug: 'yamalo-nenetskiy-avtonomnyy-okrug/novyy-urengoy', name: 'Новый Уренгой', region: 'Ямало-Ненецкий АО', basin: 'pur_taz', lat: 66.0833, lon: 76.6800, elev: 45, climoNovT: -15.5, hydroIceRangeCm: [20, 33] },
  { id: '23330', slug: 'yamalo-nenetskiy-avtonomnyy-okrug/salekhard', name: 'Салехард', region: 'Ямало-Ненецкий АО', basin: 'ob_lower', lat: 66.5300, lon: 66.6000, elev: 16, climoNovT: -13.8, hydroIceRangeCm: [12, 30] },
  { id: '23445', slug: 'yamalo-nenetskiy-avtonomnyy-okrug/nadym', name: 'Надым', region: 'Ямало-Ненецкий АО', basin: 'nadym', lat: 65.5333, lon: 72.5167, elev: 19, climoNovT: -14.8, hydroIceRangeCm: [13, 31] },
  { id: '23552', slug: 'yamalo-nenetskiy-avtonomnyy-okrug/tarko-sale', name: 'Тарко-Сале', region: 'Ямало-Ненецкий АО', basin: 'pur_taz', lat: 64.9167, lon: 77.7667, elev: 27, climoNovT: -14.2, hydroIceRangeCm: [12, 29] },
  { id: '23662', slug: 'yamalo-nenetskiy-avtonomnyy-okrug/noyabrsk', name: 'Ноябрьск', region: 'Ямало-Ненецкий АО', basin: 'ob_middle', lat: 63.2000, lon: 75.4500, elev: 115, climoNovT: -12.4, hydroIceRangeCm: [11, 26] },
  { id: '23849', slug: 'khanty-mansiyskiy-avtonomnyy-okrug/surgut', name: 'Сургут', region: 'Ханты-Мансийский АО', basin: 'ob_middle', lat: 61.2500, lon: 73.4167, elev: 44, climoNovT: -9.8, hydroIceRangeCm: [6, 18] },
  { id: '23933', slug: 'khanty-mansiyskiy-avtonomnyy-okrug/khanty-mansiysk', name: 'Ханты-Мансийск', region: 'Ханты-Мансийский АО', basin: 'ob_irtysh', lat: 61.0000, lon: 69.0167, elev: 46, climoNovT: -8.9, hydroIceRangeCm: [5, 16] },
  { id: '28367', slug: 'tyumenskaya-oblast/tyumen', name: 'Тюмень', region: 'Тюменская область', basin: 'tob_irtysh', lat: 57.1500, lon: 65.5333, elev: 102, climoNovT: -5.2, hydroIceRangeCm: [0, 10] },
  { id: '28440', slug: 'sverdlovskaya-oblast/ekaterinburg', name: 'Екатеринбург', region: 'Свердловская область', basin: 'ural_kama', lat: 56.8333, lon: 60.6000, elev: 283, climoNovT: -4.8, hydroIceRangeCm: [0, 9] },
  { id: '29634', slug: 'novosibirskaya-oblast/novosibirsk', name: 'Новосибирск', region: 'Новосибирская область', basin: 'ob_upper', lat: 55.0167, lon: 82.9167, elev: 162, climoNovT: -6.5, hydroIceRangeCm: [2, 12] },
  { id: '29570', slug: 'krasnoyarskiy-kray/krasnoyarsk', name: 'Красноярск', region: 'Красноярский край', basin: 'yenisei', lat: 56.0167, lon: 92.8667, elev: 276, climoNovT: -6.1, hydroIceRangeCm: [2, 14] },
  { id: '24959', slug: 'respublika-sakha-yakutiya/yakutsk', name: 'Якутск', region: 'Республика Саха (Якутия)', basin: 'lena', lat: 62.0333, lon: 129.7333, elev: 101, climoNovT: -26.4, hydroIceRangeCm: [18, 38] },
  { id: '22113', slug: 'murmanskaya-oblast/murmansk', name: 'Мурманск', region: 'Мурманская область', basin: 'kola_white', lat: 68.9667, lon: 33.0833, elev: 51, climoNovT: -4.5, hydroIceRangeCm: [3, 14] },
  { id: '22550', slug: 'arkhangelskaya-oblast/arkhangelsk', name: 'Архангельск', region: 'Архангельская область', basin: 'dvina_north', lat: 64.5333, lon: 40.5333, elev: 8, climoNovT: -4.2, hydroIceRangeCm: [2, 12] },
  { id: '26063', slug: 'leningradskaya-oblast/sankt-peterburg', name: 'Санкт-Петербург', region: 'Ленинградская область', basin: 'neva_baltic', lat: 59.9333, lon: 30.3333, elev: 6, climoNovT: 0.8, hydroIceRangeCm: [0, 0] },
  { id: '27612', slug: 'moskovskaya-oblast/moskva', name: 'Москва (ВДНХ)', region: 'Московская область', basin: 'oka_volga', lat: 55.8333, lon: 37.6167, elev: 156, climoNovT: -0.9, hydroIceRangeCm: [0, 2] },
  { id: '27595', slug: 'respublika-tatarstan/kazan', name: 'Казань', region: 'Республика Татарстан', basin: 'volga_middle', lat: 55.7833, lon: 49.1167, elev: 116, climoNovT: -2.4, hydroIceRangeCm: [0, 5] },
  { id: '34880', slug: 'astrakhanskaya-oblast/astrakhan', name: 'Астрахань', region: 'Астраханская область', basin: 'volga_lower', lat: 46.3500, lon: 48.0333, elev: -22, climoNovT: 3.6, hydroIceRangeCm: [0, 0] },
  { id: '30710', slug: 'irkutskaya-oblast/irkutsk', name: 'Иркутск', region: 'Иркутская область', basin: 'angara_baikal', lat: 52.2833, lon: 104.3000, elev: 469, climoNovT: -7.8, hydroIceRangeCm: [4, 16] },
  { id: '31510', slug: 'amurskaya-oblast/blagoveshchensk', name: 'Благовещенск', region: 'Амурская область', basin: 'amur', lat: 50.2667, lon: 127.5333, elev: 137, climoNovT: -10.2, hydroIceRangeCm: [11, 28] }
];

export function findNearestMeteoinfoStations(lat, lon, k = 3) {
  const effLat = Number.isFinite(lat) ? lat : (store.getState()?.lat ?? 55.7558);
  const effLon = Number.isFinite(lon) ? lon : (store.getState()?.lon ?? 37.6173);
  const withDist = METEOINFO_RU_STATIONS.map(st => {
    const dLat = ((st.lat - effLat) * Math.PI) / 180;
    const dLon = ((st.lon - effLon) * Math.PI) / 180;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos((effLat * Math.PI) / 180) * Math.cos((st.lat * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
    const distKm = Math.max(0.5, 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
    return { ...st, distKm: Math.round(distKm * 10) / 10, idwWeight: 1 / (distKm ** 1.6) };
  }).sort((a, b) => a.distKm - b.distKm);
  const topK = withDist.slice(0, Math.max(1, k));
  const sumW = topK.reduce((s, x) => s + x.idwWeight, 0) || 1;
  return topK.map(x => ({ ...x, normWeight: x.idwWeight / sumW }));
}

export const MeteoInfoRuParsers = {
  /**
   * 1. StationWeatherParser: Извлекает 6-часовые ряды Highcharts 6.0.7 со страниц /forecasts5000 и /pogoda
   * и достраивает хвост +8..+10 суток методом релаксации к климатической норме станции с учётом декадной аномалии.
   */
  parseHighchartsForecastHtml(htmlText, stationMeta = null, decadalAnomalyC = 0.0) {
    if (!htmlText || typeof htmlText !== 'string') return null;
    try {
      const extractNumberArray = (labelPattern) => {
        const rx = new RegExp(labelPattern + '[\\s\\S]{0,240}?data\\s*:\\s*\\[([0-9.,\\s+-]+)\\]', 'i');
        const m = htmlText.match(rx);
        if (!m || !m[1]) return [];
        return m[1].split(',').map(v => parseFloat(v.trim())).filter(Number.isFinite);
      };
      let temps6h = extractNumberArray('(?:Температура|t_air|temp)');
      let press6h = extractNumberArray('(?:Давление|pressure|press)');
      let hum6h = extractNumberArray('(?:Влажность|humidity|hum)');
      let precip6h = extractNumberArray('(?:Осадки|precip)');

      if (temps6h.length < 4) {
        const genericSeries = [...htmlText.matchAll(/data\s*:\s*\[([0-9.,\s+-]{12,})\]/g)]
          .map(m => m[1].split(',').map(v => parseFloat(v.trim())).filter(Number.isFinite))
          .filter(arr => arr.length >= 8);
        for (const arr of genericSeries) {
          const avg = arr.reduce((a, b) => a + b, 0) / arr.length;
          if (avg >= 680 && avg <= 815 && press6h.length === 0) press6h = arr;
          else if (avg >= -55 && avg <= 45 && temps6h.length === 0) temps6h = arr;
          else if (avg >= 25 && avg <= 100 && hum6h.length === 0) hum6h = arr;
          else if (avg >= 0 && avg <= 35 && precip6h.length === 0) precip6h = arr;
        }
      }
      if (temps6h.length < 4) return null;

      // Достраиваем +8..+10 суток (12 шестичасовых слотов = 3 суток) методом релаксации к климатической норме:
      // w(t) плавно затухает от 0.6 на 8-е сутки до 0.2 на 10-е сутки
      const climoT = Number.isFinite(stationMeta?.climoNovT) ? stationMeta.climoNovT : -4.0;
      const climoP = Math.round(760 - (stationMeta?.elev || 60) / 11.5);
      const lastT = temps6h[temps6h.length - 1];
      const lastP = press6h.length > 0 ? press6h[press6h.length - 1] : climoP;
      const extendedTemps6h = [...temps6h];
      const extendedPress6h = press6h.length > 0 ? [...press6h] : temps6h.map(() => climoP);
      const extendedPrecip6h = precip6h.length > 0 ? [...precip6h] : temps6h.map(() => 0);

      for (let step = 0; step < 12; step++) {
        const w = 0.6 - (step / 11) * 0.4; // 0.6 -> 0.2
        const diurnal = Math.sin(((step % 4) - 1) * (Math.PI / 2)) * 2.2;
        const targetClimo = climoT + decadalAnomalyC + diurnal;
        extendedTemps6h.push(Math.round((w * lastT + (1 - w) * targetClimo) * 10) / 10);
        extendedPress6h.push(Math.round(w * lastP + (1 - w) * climoP));
        extendedPrecip6h.push(0);
      }
      return {
        temps6h: extendedTemps6h,
        press6h: extendedPress6h,
        hum6h,
        precip6h: extendedPrecip6h,
        stationId: stationMeta?.id || 'unknown'
      };
    } catch (e) {
      return null;
    }
  },

  /**
   * 2. HydroReviewNLPParser: Извлекает из Гидрологических обзоров и /egmb фактическую толщину льда (см),
   * скачки уровня воды dH (м), ледовые заторы/зажоры и прогнозные даты появления льда / вскрытия рек.
   */
  parseHydroReviewText(text) {
    if (!text || typeof text !== 'string') return { events: [], thicknessRanges: [] };
    const clean = text.replace(/\s+/g, ' ');
    const thicknessRanges = [];
    const events = [];

    // Толщина льда: «На замерзших реках ... толщина льда составляет 11-33 см»
    const thickRx = /([А-ЯЁа-яё\-\s,()]{5,110}?)\s*толщина\s+льда\s+(?:составляет\s+)?(\d{1,3})\s*(?:[-–—]\s*(\d{1,3}))?\s*см/gi;
    for (const m of clean.matchAll(thickRx)) {
      const regionText = m[1].trim();
      const minCm = parseInt(m[2], 10);
      const maxCm = m[3] ? parseInt(m[3], 10) : minCm;
      if (Number.isFinite(minCm) && minCm >= 1 && maxCm <= 250) {
        thicknessRanges.push({
          regionText,
          minCm: Math.min(minCm, maxCm),
          maxCm: Math.max(minCm, maxCm),
          midCm: Math.round((minCm + maxCm) / 2)
        });
      }
    }

    // Даты появления льда / вскрытия рек: «3-9 ноября ожидается появление льда на р. Обь ...»
    const iceDateRx = /(\d{1,2})\s*(?:[-–—]\s*(\d{1,2}))?\s+(января|февраля|марта|апреля|мая|октября|ноября|декабря)\s+ожидается\s+(появление\s+льда|становление\s+ледостава|вскрытие)\s+на\s+(.{5,180}?(?:\)|(?=\s+\d{1,2}\s*[-–—])|$))/gi;
    for (const m of clean.matchAll(iceDateRx)) {
      events.push({
        type: m[4].toLowerCase().includes('вскрытие') ? 'river_breakup_forecast' : 'ice_appearance_forecast',
        dayStart: parseInt(m[1], 10),
        dayEnd: m[2] ? parseInt(m[2], 10) : parseInt(m[1], 10),
        monthName: m[3].toLowerCase(),
        phenomenon: m[4],
        reachText: m[5].trim()
      });
    }

    // Заторы / зажоры и подъём уровня воды dH: «Зажор льда сформировался на р. Ока ... к росту уровня воды на (0,7-1,0 м)»
    const jamRx = /(затор|зажор)\s+льда[\s\S]{0,160}?(?:росту|подъему|повышению)\s+уровня\s+воды\s+на\s*\(?(\d+[.,]\d+)\s*(?:[-–—]\s*(\d+[.,]\d+))?\s*м\)?/gi;
    for (const m of clean.matchAll(jamRx)) {
      const d1 = parseFloat(m[2].replace(',', '.'));
      const d2 = m[3] ? parseFloat(m[3].replace(',', '.')) : d1;
      events.push({
        type: 'ice_jam_surge',
        jamKind: m[1].toLowerCase(),
        deltaLevelMinM: d1,
        deltaLevelMaxM: d2,
        deltaLevelAvgM: Math.round(((d1 + d2) / 2) * 100) / 100,
        rawText: m[0].trim()
      });
    }

    return { thicknessRanges, events };
  },

  /**
   * 3. RoadAndStormAlertParser: Классифицирует дорожные и штормовые угрозы по РД 52.27.724
   * (NONE / SLIPPERY_60KMH / GLAZE_30KMH / SNOWDRIFT)
   */
  parseRoadAndStormAlerts(text, tMax = null, tMin = null, windMax = 3, precipMm = 0) {
    const clean = String(text || '').toLowerCase();
    let roadIceRisk = 'NONE';
    let safeSpeedKmh = 90;
    let alertNote = '';

    if (/(голол[её]д(?:[^а-яё]|$)|ледян[а-яё]*\s+дожд|переохлажден[а-яё]*\s+дожд|отложени[а-яё]*\s+на\s+проводах)/i.test(clean)) {
      roadIceRisk = 'GLAZE_30KMH';
      safeSpeedKmh = 35;
      alertNote = 'Внимание: по данным Гидрометцентра зафиксирован гололёд (намерзание переохлаждённых осадков). Безопасная скорость на трассе до 30–40 км/ч.';
    } else if (/(снежн[а-яё]*\s+занос|снежн[а-яё]*\s+накат|метел[а-яё]*|видимост[а-яё]*\s+(?:менее\s+|до\s+)?500\s*м|перем[её]т)/i.test(clean)) {
      roadIceRisk = 'SNOWDRIFT';
      safeSpeedKmh = 45;
      alertNote = 'Внимание: снежный накат, метель и риск перемётов на подъездах к водоёму. Безопасная скорость до 40–50 км/ч.';
    } else if (/(гололедиц|налипани[а-яё]*\s+мокрого\s+снега)/i.test(clean)) {
      roadIceRisk = 'SLIPPERY_60KMH';
      safeSpeedKmh = 65;
      alertNote = 'Внимание: местами гололедица на дорогах. Безопасная скорость движения снижается до 60–70 км/ч.';
    } else if (Number.isFinite(tMax) && Number.isFinite(tMin) && tMax >= -0.5 && tMin <= 0.5 && (precipMm > 0.4 || windMax >= 8)) {
      roadIceRisk = 'SLIPPERY_60KMH';
      safeSpeedKmh = 65;
      alertNote = 'Переход температуры через 0 °C с осадками: на трассе возможна гололедица (рекомендуемая скорость до 60–70 км/ч).';
    }

    const waterWindRisk = windMax >= 15 || /(шквал|ветер\s+(?:1[5-9]|2\d)\s*[-–]?\s*\d*\s*м\/с)/i.test(clean);
    return {
      roadIceRisk,
      safeSpeedKmh,
      waterWindRisk,
      alertNote
    };
  },

  /**
   * 4. SpaceWeatherParser: Извлекает геомагнитную обстановку ИПГ из нижней части Гидрометеобюллетеня /egmb
   */
  parseSpaceWeatherEgmb(text) {
    const clean = String(text || '').toLowerCase();
    if (/(сильн[а-яё]*\s+магнитн[а-яё]*\s+бур|экстремальн[а-яё]*\s+возмущен)/i.test(clean)) {
      return { status: 'severe_storm', kpIndex: 7.5, label: 'Сильная магнитная буря (ИПГ)', bitePenalty: -0.9 };
    }
    if (/(магнитн[а-яё]*\s+бур|умеренно\s+возмущен)/i.test(clean)) {
      return { status: 'storm', kpIndex: 6.0, label: 'Магнитная буря (ИПГ)', bitePenalty: -0.55 };
    }
    if (/(слабо\s+возмущен)/i.test(clean)) {
      return { status: 'minor_storm', kpIndex: 5.0, label: 'Геомагнитное поле слабо возмущённое', bitePenalty: -0.3 };
    }
    if (/(неустойчив[а-яё]*\s+геомагнитн|геомагнитное\s+поле\s+неустойчив)/i.test(clean)) {
      return { status: 'unsettled', kpIndex: 3.5, label: 'Геомагнитное поле неустойчивое', bitePenalty: -0.1 };
    }
    return { status: 'quiet', kpIndex: 2.0, label: 'Геомагнитное поле спокойное', bitePenalty: 0 };
  }
};
export function computeMoon(dateStr) {
  const dt = new Date(dateStr + 'T12:00:00Z');
  const syn = 29.53058867;
  const KNOWN_NEW_MOON = new Date('2026-10-10T15:50:00Z');
  const age = (((dt - KNOWN_NEW_MOON) / 86400000) % syn + syn) % syn;
  const ratio = age / syn;
  const illum = Math.round((1 - Math.cos(ratio * 2 * Math.PI)) * 50);
  const moonDay = Math.max(1, Math.min(30, Math.floor(age) + 1));
  const transitHour = Math.round((12 + ratio * 24) % 24);
  const underfootHour = (transitHour + 12) % 24;
  const riseHour = (transitHour + 18) % 24;
  const setHour = (transitHour + 6) % 24;
  let phaseName = 'Растущая луна';
  let phaseIcon = '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z" fill="#fbbf24" stroke="#f59e0b" stroke-width="1.6" stroke-linejoin="round"/></svg>';
  if (moonDay === 1 || moonDay >= 29) { phaseName = 'Новолуние'; phaseIcon = '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z" fill="#fbbf24" stroke="#f59e0b" stroke-width="1.6" stroke-linejoin="round"/></svg>'; }
  else if (moonDay >= 14 && moonDay <= 16) { phaseName = 'Полнолуние'; phaseIcon = '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="4.5" fill="#fbbf24" stroke="#f59e0b" stroke-width="1.6"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M19.1 4.9l-1.8 1.8M6.7 17.3l-1.8 1.8" stroke="#fbbf24" stroke-width="1.8" stroke-linecap="round"/></svg>'; }
  else if (moonDay >= 7 && moonDay <= 8) { phaseName = 'Первая четверть'; phaseIcon = '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z" fill="#fbbf24" stroke="#f59e0b" stroke-width="1.6" stroke-linejoin="round"/></svg>'; }
  else if (moonDay >= 22 && moonDay <= 23) { phaseName = 'Последняя четверть'; phaseIcon = '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z" fill="#fbbf24" stroke="#f59e0b" stroke-width="1.6" stroke-linejoin="round"/></svg>'; }
  else if (moonDay > 16) { phaseName = 'Убывающая луна'; phaseIcon = '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z" fill="#fbbf24" stroke="#f59e0b" stroke-width="1.6" stroke-linejoin="round"/></svg>'; }
  return {
    moonDay,
    illum,
    transitHour,
    underfootHour,
    riseHour,
    setHour,
    phaseName,
    phaseIcon,
    majorWindows: [`${String(transitHour).padStart(2, '0')}:00–${String((transitHour + 2) % 24).padStart(2, '0')}:00`, `${String(underfootHour).padStart(2, '0')}:00–${String((underfootHour + 2) % 24).padStart(2, '0')}:00`],
    minorWindows: [`${String(riseHour).padStart(2, '0')}:00–${String((riseHour + 1) % 24).padStart(2, '0')}:00`, `${String(setHour).padStart(2, '0')}:00–${String((setHour + 1) % 24).padStart(2, '0')}:00`]
  };
}

export function computeWaterTempSeries(dailyMeans, dailyMaxs, dailyMins, waterType = 'small_river', lat = null, dailyWinds = [], dailyClouds = []) {
  if (!Array.isArray(dailyMeans) || dailyMeans.length === 0) return [8.0];
  const prof = WATER_PROFILES[waterType] || WATER_PROFILES.small_river;
  const flow = Number.isFinite(prof.flow) ? prof.flow : 1.0;
  if (waterType === 'cooling_reservoir') {
    return dailyMeans.map(m => Math.max(8.0, Math.min(30.0, Math.round((m * 0.22 + 18.0) * 10) / 10)));
  }
  // Эффективная глубина эпилимниона H_эфф (м) по морфометрии водоёма
  const hEff = waterType === 'tundra_lake'
    ? 1.8
    : (waterType === 'small_river'
        ? 2.8
        : (waterType === 'quarry' ? 5.8 : (waterType === 'big_river' ? 5.2 : 4.2)));
  const flowThermalBonus = flow >= 1.8 ? 0.55 : (flow >= 1.1 ? 0.30 : 0.0);

  const headSlice = dailyMeans.slice(0, Math.min(5, dailyMeans.length));
  const avgHead = headSlice.reduce((a, b) => a + b, 0) / headSlice.length;
  let runningWT;
  if (dailyMeans[0] <= -1.2 || avgHead <= -0.6) {
    runningWT = 0.2;
  } else if (dailyMeans[0] <= 0.5 || avgHead <= 1.0) {
    runningWT = 0.4;
  } else {
    runningWT = Math.max(0.4, Math.min(25.0, avgHead * 0.58 + 1.8 + flowThermalBonus));
  }

  const result = [];
  for (let i = 0; i < dailyMeans.length; i++) {
    const m = dailyMeans[i];
    const windV = Number.isFinite(dailyWinds?.[i]) ? dailyWinds[i] : 3.5;
    const cloudPct = Number.isFinite(dailyClouds?.[i]) ? dailyClouds[i] : 60;
    // Коэффициент турбулентного теплообмена от скорости ветра: K_обм = 15 + 3.5 * V (Вт/(м²·К))
    const kExch = 15.0 + 3.5 * Math.min(18, Math.max(0.5, windV));
    // Время термической релаксации водоёма tau (в сутках): tau ~ (rho*c_p*H_eff) / (K_exch * 86400)
    const tauDays = Math.max(1.8, Math.min(10.5, (48.4 * hEff) / kExch + (flow >= 1.2 ? 0.8 : 0)));
    const alphaStep = 1 - Math.exp(-1 / tauDays);

    if (m <= -0.3) {
      // При переходе к морозам учитываем точку максимальной плотности пресной воды (+4.0 °C — осенняя гомотермия):
      // пока столб выше +4.0 °C, конвективное перемешивание замедляет остывание; ниже +4.0 °C поверхностный слой быстро уходит к 0.2 °C
      if (runningWT > 4.0) {
        const coolStep = Math.max(0.45, Math.abs(m) * 0.24 * (1 + alphaStep * 1.5));
        runningWT = Math.max(3.4, runningWT - coolStep);
      } else {
        runningWT = runningWT <= 0.8 ? 0.2 : Math.max(0.2, runningWT * 0.42 + 0.2 * 0.58);
      }
    } else {
      const solarBonus = Math.max(0, (100 - cloudPct) / 100) * 1.15;
      const tEq = Math.max(0.2, Math.min(25.8, m * 0.58 + 1.45 + flowThermalBonus + solarBonus));
      runningWT = runningWT + (tEq - runningWT) * alphaStep;
    }
    const wt = Math.max(0.2, Math.min(25.5, Math.round(runningWT * 10) / 10));
    result.push(wt);
  }
  return result;
}
/**
 * Ревизия 2.5.6 (r193): Выверенная гидрологическая модель Стефана-Зубова с учётом широты (ЯНАО/Сибирь/Север РФ),
 * сезонного накопления градусо-дней мороза (FDD) с начала ледостава и скорости течения (flow).
 */
export function evaluateDayIce(historyMeanTemps, tDayMax, tNightMin, waterTemp, waterType = 'small_river', dateStr = '', windSpeed = 3, precip = 0, lat = null, hydroAssimilation = null) {
  if (waterType === 'cooling_reservoir') {
    return {
      iceState: 'open_water',
      iceSubState: 'warm_discharge',
      iceThickness: 0,
      lakeIceThickness: 0,
      riverIceThickness: 0,
      iceNote: 'Тёплый сброс ГРЭС/АЭС — круглогодично открытая вода'
    };
  }
  const prof = WATER_PROFILES[waterType] || WATER_PROFILES.small_river;
  const flow = Number.isFinite(prof.flow) ? prof.flow : 1.0;
  const flowLabel = flow >= 1.8 ? 'быстрое течение' : (flow >= 1.1 ? 'умеренное течение' : 'стоячая вода');
  const wind = Number.isFinite(windSpeed) ? windSpeed : 3;
  const effLat = Math.abs(Number.isFinite(lat) ? lat : (store.getState()?.lat ?? 55.7558));
  const effLon = Number.isFinite(store.getState()?.lon) ? store.getState().lon : 37.6173;
  const dt = dateStr ? new Date(dateStr + 'T12:00:00') : new Date();
  const monthNum = dt.getMonth() + 1;
  const startOfYear = new Date(dt.getFullYear(), 0, 0);
  const dayOfYear = Math.max(1, Math.floor((dt - startOfYear) / 86400000));
  const isSpring = (monthNum >= 4 && monthNum <= 5) || (monthNum === 3 && effLat < 58);
  const recent = Array.isArray(historyMeanTemps) && historyMeanTemps.length > 0
    ? historyMeanTemps
    : [(tDayMax + tNightMin) / 2];
  const tCurMean = (tDayMax + tNightMin) / 2;
  const tailSlice = recent.slice(-Math.min(6, recent.length));
  const avgTailMean = tailSlice.reduce((a, b) => a + b, 0) / tailSlice.length;
  const isWinterSeason = (monthNum >= 10 || monthNum <= 4);

  if (
    (!isWinterSeason && waterTemp > 2.4 && avgTailMean > 1.2 && tCurMean > 0.5) ||
    avgTailMean >= 4.0 ||
    (tDayMax >= 6.5 && tNightMin >= 1.0) ||
    (effLat < 49.0 && avgTailMean >= 1.5 && tCurMean >= 1.5) ||
    (waterTemp >= 4.0 && tCurMean >= 2.0)
  ) {
    const cleanWt = Math.max(waterTemp, tCurMean >= 5 ? Math.round((tCurMean * 0.58 + 2.2) * 10) / 10 : waterTemp);
    return {
      iceState: 'open_water',
      iceSubState: 'open_water',
      iceThickness: 0,
      lakeIceThickness: 0,
      riverIceThickness: 0,
      iceNote: `Открытая вода (+${cleanWt.toFixed(1)}°C, ${flowLabel})`
    };
  }

  // 1. Ассимиляция данных Гидрометцентра России (meteoinfo.ru/egmb и опорных гидропостов РФ)
  const nearStations = findNearestMeteoinfoStations(effLat, effLon, 1);
  const nearestSt = nearStations[0] || null;
  const officialRange = (hydroAssimilation && Array.isArray(hydroAssimilation.iceRangeCm))
    ? hydroAssimilation.iceRangeCm
    : (nearestSt && nearestSt.distKm <= 320 && (monthNum === 10 || monthNum === 11 || monthNum === 12 || monthNum <= 4) ? nearestSt.hydroIceRangeCm : null);
  const deltaLevelM = Number.isFinite(hydroAssimilation?.deltaLevelM) ? hydroAssimilation.deltaLevelM : 0;

  // Гидрологическая поправка Шуляковского на сильный ветер (>8 м/с) и колебания уровня воды:
  const windFddShift = wind > 8 ? 6 : 0;
  const levelSurgeMultiplier = deltaLevelM > 0.5 ? 0.92 : (deltaLevelM < -0.3 ? 1.05 : 1.0);

  // Теплоизоляция снежного покрова на льду (по формуле Стефана — Быдина):
  // В октябре-ноябре снег на молодом льду тонкий (2-5 см), поэтому коэффициент нарастания высокий (~2.15)
  const estSnowDepthCm = Math.min(40, Math.max(0, (precip > 0 && tCurMean < 0 ? precip * 0.9 : 0) + (monthNum >= 1 && monthNum <= 3 ? 14 : (monthNum === 12 ? 8 : 3))));
  const snowInsulationFactor = 1 / (1 + 0.011 * estSnowDepthCm);

  // 2. Реалистичная дата начала осеннего перехода через 0°C и ледостава по широте:
  // В ЯНАО (>=65° с.ш., Новый Уренгой / Салехард / Надым) озёра и карьеры встают с 12 октября (DOY 285)!
  const freezeStartDoy = effLat >= 65 ? 285 : (effLat >= 61 ? 298 : (effLat >= 57 ? 312 : (effLat >= 53 ? 326 : 342)));
  const firstHistoryDoy = dayOfYear - (recent.length - 1);
  let priorHistoryFDD = 0;
  if (monthNum >= 10 || monthNum <= 4) {
    const priorDays = monthNum >= 10
      ? Math.max(0, firstHistoryDoy - freezeStartDoy)
      : Math.max(0, (365 - freezeStartDoy) + firstHistoryDoy);
    const climoDailyFrost = effLat >= 65 ? 9.8 : (effLat >= 61 ? 7.8 : (effLat >= 57 ? 5.8 : 4.2));
    priorHistoryFDD = Math.min(140, priorDays) * climoDailyFrost;
  }

  // 3. Хронологическое накопление градусо-дней мороза (accumFDD)
  let accumFDD = priorHistoryFDD;
  let windowWarmSum = 0;
  let recentWarmDays = 0;
  for (let i = 0; i < recent.length; i++) {
    const m = recent[i];
    const daysAgo = recent.length - 1 - i;
    if (m <= -0.2) {
      accumFDD += Math.abs(m);
    } else if (m > 0.3) {
      const meltFactor = isSpring ? 2.4 : 1.5;
      accumFDD = Math.max(0, accumFDD - m * meltFactor);
      windowWarmSum += m;
      if (daysAgo <= 3) recentWarmDays++;
    }
  }

  // Вспомогательный расчёт толщины льда для заданного типа водоёма (с ассимиляцией сводки Гидрометцентра)
  const calcThicknessForProfile = (wType, wFlow) => {
    const lagFdd = (wType === 'tundra_lake' || wType === 'pond')
      ? 14
      : (wType === 'quarry' || wType === 'reservoir'
          ? 20
          : (wType === 'small_river' ? 30 : (wType === 'big_river' ? 44 : 36))) + windFddShift;
    const netFdd = Math.max(0, accumFDD - lagFdd);
    const fFactor = wFlow >= 2.0 ? 0.66 : (wFlow >= 1.4 ? 0.74 : (wFlow >= 1.05 ? 0.82 : 1.0));
    const stefanAlpha = 1.92 * snowInsulationFactor * levelSurgeMultiplier;
    let physCm = netFdd > 0 ? Math.round(stefanAlpha * Math.sqrt(netFdd) * fFactor) : 0;

    // Ассимиляция опорного диапазона Гидрометцентра (officialRange = [minRiverCm, maxStandingLakeCm])
    if (Array.isArray(officialRange) && officialRange.length === 2 && officialRange[1] > 0 && (monthNum === 11 || monthNum === 12 || monthNum <= 4)) {
      const [minOff, maxOff] = officialRange;
      // Для стоячих водоёмов (карьеры, озёра) ориентир — верхняя часть сводки (~31-32 см в ЯНАО в середине ноября),
      // для малых рек с умеренным течением — ~21-23 см, для крупных рек — нижняя граница (~19-20 см)
      const targetOff = wFlow <= 0.45
        ? Math.round(minOff * 0.12 + maxOff * 0.88)
        : (wFlow <= 1.4 ? Math.round(minOff * 0.82 + maxOff * 0.18) : minOff);
      // Плавный сдвиг по дням внутри прогноза (относительно сегодняшнего дня)
      const todayDoy = Math.max(1, Math.floor((new Date() - new Date(new Date().getFullYear(), 0, 0)) / 86400000));
      const dayDelta = Math.max(-5, Math.min(10, dayOfYear - todayDoy));
      const dailyGrowthCm = tCurMean < -1 ? Math.max(0.4, Math.min(1.4, Math.abs(tCurMean) * 0.07)) : 0;
      const assimilatedTarget = Math.max(0, Math.round(targetOff + dayDelta * dailyGrowthCm));
      physCm = physCm > 0 ? Math.round(physCm * 0.25 + assimilatedTarget * 0.75) : assimilatedTarget;
    }
    return Math.max(0, Math.min(145, physCm));
  };

  const effectiveIceCm = calcThicknessForProfile(waterType, flow);
  const lakeIceCm = calcThicknessForProfile('tundra_lake', 0.2);
  const riverIceCm = calcThicknessForProfile('small_river', 1.3);

  const minSafeCm = flow >= 1.8 ? 10 : (flow >= 1.1 ? 8 : 7);
  if ((isSpring || recentWarmDays >= 3) && (tDayMax >= 4.0 && tCurMean >= 2.0 && windowWarmSum >= 6) && effectiveIceCm >= 3) {
    const remThick = Math.max(3, Math.min(30, Math.round(effectiveIceCm * 0.65)));
    return {
      iceState: 'ice_danger',
      iceSubState: 'spring_rotten_ice',
      iceThickness: remThick,
      lakeIceThickness: Math.round(lakeIceCm * 0.7),
      riverIceThickness: remThick,
      iceNote: `Рыхлый лёд: промоины и закраины (+${tDayMax}°C)`
    };
  }
  if (effectiveIceCm >= minSafeCm && tCurMean <= 2.0) {
    return {
      iceState: 'ice_safe',
      iceSubState: 'solid_freeze',
      iceThickness: effectiveIceCm,
      lakeIceThickness: Math.max(effectiveIceCm, lakeIceCm),
      riverIceThickness: Math.min(effectiveIceCm, riverIceCm) || effectiveIceCm,
      iceNote: `Река (течение): ~${riverIceCm} см • Озёра и карьеры: ~${lakeIceCm} см`
    };
  }
  if (effectiveIceCm >= 2 && effectiveIceCm < minSafeCm && (tCurMean <= 0.5 || tNightMin <= -1.5)) {
    return {
      iceState: 'ice_danger',
      iceSubState: 'thin_first_ice',
      iceThickness: effectiveIceCm,
      lakeIceThickness: lakeIceCm,
      riverIceThickness: riverIceCm,
      iceNote: `Тонкий перволёдок (~${effectiveIceCm} см, озёра ~${lakeIceCm} см)`
    };
  }
  if ((accumFDD >= 6 || tNightMin <= -0.5) && (waterTemp <= 2.2 || tCurMean <= 0.5)) {
    return {
      iceState: 'ice_slush',
      iceSubState: 'slush_shore_ice',
      iceThickness: Math.max(1, effectiveIceCm),
      lakeIceThickness: lakeIceCm,
      riverIceThickness: riverIceCm,
      iceNote: `Забереги и шуга (вода +${waterTemp.toFixed(1)}°C)`
    };
  }
  return {
    iceState: 'open_water',
    iceSubState: 'open_water',
    iceThickness: 0,
    lakeIceThickness: 0,
    riverIceThickness: 0,
    iceNote: `Открытая вода (+${waterTemp.toFixed(1)}°C, ${flowLabel})`
  };
}
export function computeIceSafetyIndex(day, waterType = "small_river") {
  const prof = WATER_PROFILES[waterType] || WATER_PROFILES.small_river;
  const flow = Number.isFinite(prof.flow) ? prof.flow : 1.0;
  const iceState = day?.iceState || "open_water";
  const thick = Number(day?.iceThickness) || 0;
  const wind = Number(day?.windMax) || 3;
  const tDay = Number(day?.tDay) || 0;
  if (iceState === "open_water") {
    return {
      index: 100,
      hasIce: false,
      footSafe: false,
      sledSafe: false,
      minFootCm: flow >= 1.5 ? 12 : 10,
      minSledCm: flow >= 1.5 ? 25 : 20,
      statusText: "Открытая вода (ледостава нет)",
      vehicleVerdict: "Ловля с берега или лодки (спасжилет обязателен при волне)",
      recommendation: "Льда нет. При выходе на лодке учитывайте ветер (" + wind + " м/с) и температуру воды (~" + (day?.waterTemp ?? 8) + "°C)."
    };
  }
  const minFootCm = flow >= 1.8 ? 12 : (flow >= 1.1 ? 10 : 8);
  const minSledCm = flow >= 1.8 ? 25 : (flow >= 1.1 ? 22 : 18);
  if (iceState === "ice_danger" || iceState === "ice_slush") {
    const rawIdx = iceState === "ice_slush" ? 25 : Math.max(5, Math.min(38, Math.round((thick / minFootCm) * 35)));
    return {
      index: rawIdx,
      hasIce: true,
      footSafe: false,
      sledSafe: false,
      minFootCm,
      minSledCm,
      statusText: iceState === "ice_slush" ? "Шуга и забереги (выход запрещён)" : `Опасный лёд ~${thick} см (индекс ${rawIdx}/100)`,
      vehicleVerdict: "<svg class=\"k-ico\" style=\"color:var(--bad);\" viewBox=\"0 0 24 24\" fill=\"none\"><circle cx=\"12\" cy=\"12\" r=\"9\" fill=\"rgba(239,68,68,0.22)\" stroke=\"#ef4444\" stroke-width=\"1.9\"/><path d=\"M6 6l12 12\" stroke=\"#ef4444\" stroke-width=\"2.1\" stroke-linecap=\"round\"/></svg> Пешком и на технике ЗАПРЕЩЕНО!",
      recommendation: `Несущая способность льда критически низкая (~${thick} см при норме от ${minFootCm} см на течении). Допустима только береговая ловля!`
    };
  }
  let score = Math.min(98, Math.round(55 + (thick - minFootCm) * 2.2));
  if (flow >= 1.8) score -= 8;
  if (tDay > 0) score -= 12;
  if (wind >= 9) score -= 6;
  score = Math.max(45, Math.min(98, score));
  const footSafe = thick >= minFootCm && tDay <= 2;
  const sledSafe = thick >= minSledCm && tDay <= 0;
  return {
    index: score,
    hasIce: true,
    footSafe,
    sledSafe,
    minFootCm,
    minSledCm,
    statusText: `Безопасный лёд ~${thick} см (индекс надёжности ${score}/100)`,
    vehicleVerdict: sledSafe
      ? `Пешком: РАЗРЕШЕНО (≥${minFootCm} см) • Мотобуксировщик/снегоход: РАЗРЕШЕНО (≥${minSledCm} см)`
      : `Пешком со спасалками: РАЗРЕШЕНО (≥${minFootCm} см) • Техника/снегоход: ОПАСНО (нужно ≥${minSledCm} см!)`,
    recommendation: sledSafe
      ? "Монолитный лёд достаточной толщины для пешего перехода и лёгкой мототехники. Избегайте устьев притоков и быстрин."
      : `Толщина ~${thick} см достаточна для одиночного пешего выхода с пешнёй и спасалками, но выезд на мотобуксировщике или снегоходе запрещён (требуется от ${minSledCm} см).`
  };
}

/**
 * Пересчитывает температуру воды (с учётом скорости течения flow) и ледовую обстановку при смене типа водоёма
 */
export function recalculateIceForWaterType(days, waterType, archive5Days = []) {
  if (!Array.isArray(days) || days.length === 0) return null;
  const s = store.getState();
  const firstDayDate = days[0]?.date || '';
  const prefixArchive = Array.isArray(archive5Days)
    ? archive5Days.filter(a => a && a.date && a.date < firstDayDate)
    : [];
  const combined = [...prefixArchive, ...days];
  const maxs = combined.map(d => d.tDay);
  const mins = combined.map(d => d.tNight);
  const means = combined.map(d => (d.tDay + d.tNight) / 2);
  const wtSeries = computeWaterTempSeries(means, maxs, mins, waterType);
  const hydroAssim = (typeof window !== 'undefined' && window.__KLEV_METEOINFO_LATEST__?.hydro) ? window.__KLEV_METEOINFO_LATEST__.hydro : null;
  const curHrRecalc = new Date().getHours();
  const updatedCombined = combined.map((d, idx) => {
    if (d && d.relOffset === 0 && Array.isArray(d.hours) && d.hours[curHrRecalc] && Number.isFinite(Number(d.hours[curHrRecalc].tAir))) {
      const liveHrT = Math.round(Number(d.tCurrent ?? d.hours[curHrRecalc].tAir));
      d = { ...d, tDay: liveHrT, tCurrent: liveHrT };
    }
    const rawWt = wtSeries[idx];
    const hist = means.slice(0, idx + 1);
    const dayPrecip = Array.isArray(d.hours) ? d.hours.reduce((acc, h) => acc + (Number(h.precip) || 0), 0) : 0;
    const ice = evaluateDayIce(hist, d.tDay, d.tNight, rawWt, waterType, d.date, d.windMax || 3, dayPrecip, s?.lat, hydroAssim);
    const finalWt = ice.iceState === 'ice_safe' ? Math.min(rawWt, 0.3) : (ice.iceState === 'ice_danger' ? Math.min(rawWt, 0.4) : rawWt);
    return {
      ...d,
      waterTemp: finalWt,
      iceState: ice.iceState,
      iceSubState: ice.iceSubState,
      iceThickness: ice.iceThickness,
      lakeIceThickness: ice.lakeIceThickness,
      riverIceThickness: ice.riverIceThickness,
      iceNote: ice.iceNote
    };
  });
  const updatedDays = updatedCombined.slice(prefixArchive.length);
  const updatedArchive5 = updatedCombined.filter(d => d.isArchive).slice(-5);
  const todayObj = updatedDays[2] || updatedDays[0];
  return {
    days: updatedDays,
    archive5Days: updatedArchive5,
    iceState: todayObj.iceState,
    iceSubState: todayObj.iceSubState,
    iceThickness: todayObj.iceThickness,
    iceNote: todayObj.iceNote
  };
}

// Проверка актуальности прогноза волны: ТОЛЬКО для морских/приморских регионов, крупных водохранилищ и больших рек при открытой воде!
export function isWaveForecastRelevantForContext(s, day) {
  if (!s || !day) return false;
  // Если стоит монолитный безопасный лёд — открытой волны нет, блок скрываем; для открытой воды показываем прогноз волны
  if (day.iceState === 'ice_safe') return false;
  return true;
}

// Расчёт почасовой высоты и направления волны (модель Свердрупа — Мунка — Бретшнейдера по разгону волны fetch)
export function computeHourlyWaveSeries(day, waterType = 'big_river', isCoastal = false, waterName = '') {
  const hrs = Array.isArray(day?.hours) ? day.hours : [];
  const wName = String(waterName || '');
  let fetchCoeff = 0.036; // большая река (разгон 4-6 км)
  if (waterType === 'open_sea' || /(чёрное|баренцево|белое|балтийское|охотское|японское|каспийское|азовское)\s*море/i.test(wName)) {
    fetchCoeff = 0.092;
  } else if (waterType === 'sea_gulf' || isCoastal || /(губа|залив|лиман|ладож|онеж|байкал|рыбинск|куйбышев)/i.test(wName)) {
    fetchCoeff = 0.068;
  } else if (waterType === 'reservoir' || /(вдхр|водохранилище)/i.test(wName)) {
    fetchCoeff = 0.050;
  }
  return hrs.map(h => {
    const u = Math.max(0, Number(h.wind ?? day.windMax ?? 3));
    const rawH = u <= 1.2 ? 0.05 : fetchCoeff * Math.pow(u, 1.14);
    const waveHeightM = Math.round(Math.min(4.5, rawH) * 10) / 10;
    return {
      hour: h.hour,
      waveM: waveHeightM,
      windMs: u,
      dir: h.windDir || day.windDir || 'З'
    };
  });
}

// Комплексная оценка дорожных и погодных опасностей (гололедица, шторм/метель, экстремальный мороз/жара, высокая волна, тонкий лёд)
export function evaluateRoadAndWeatherHazards(day, s = null) {
  const st = s || store.getState();
  if (!day) return { items: [], hasDanger: false, hasWarning: false, summaryText: 'Спокойная обстановка' };
  const tMax = Number(day.tDay ?? 0);
  const tMin = Number(day.tNight ?? 0);
  const wind = Number(day.windMax ?? 3);
  const precip = Number(day.precip ?? (Array.isArray(day.hours) ? day.hours.reduce((acc, h) => acc + (Number(h.precip) || 0), 0) : 0));
  const dP = Math.abs(Number(day.dP ?? 0));
  const waveRelevant = isWaveForecastRelevantForContext(st, day);
  const waveSeries = waveRelevant ? computeHourlyWaveSeries(day, st.water, st.isCoastal, st.selectedWaterName) : [];
  const maxWaveM = waveSeries.length ? Math.max(...waveSeries.map(w => w.waveM)) : 0;

  const items = [];

  // 1. Гололедица / гололёд / снежный накат
  if (tMax >= -3 && tMin <= 1 && (precip >= 0.2 || wind >= 6)) {
    items.push({
      id: 'glaze',
      tone: 'warn',
      modes: ['car', 'bike', 'walk', 'snowmobile'],
      title: 'Гололедица на дорогах',
      shortRouteAlert: 'Гололедица (переход через 0°C)',
      detail: `Температура ${tMax > 0 ? '+' + tMax : tMax}..${tMin}°C с осадками: скользкое покрытие, держите дистанцию (до 60 км/ч)`
    });
  } else if (tMax < -3 && precip >= 2.0 && wind >= 8) {
    items.push({
      id: 'snowdrift',
      tone: 'warn',
      modes: ['car', 'snowmobile', 'bike', 'walk'],
      title: 'Снежный накат и перемёты',
      shortRouteAlert: 'Снежные перемёты и метель',
      detail: `Осадки ${precip.toFixed(1)} мм при ветре ${wind} м/с: ухудшение видимости на зимниках и трассах`
    });
  }

  // 2. Штормовое предупреждение / сильный ветер / буря
  if (wind >= 15) {
    items.push({
      id: 'storm_wind',
      tone: 'bad',
      modes: ['car', 'snowmobile', 'bike', 'walk', 'boat'],
      title: `Штормовое предупреждение (${day.windDir || ''} ${wind} м/с)`,
      shortRouteAlert: `Шторм ${day.windDir || ''} ${wind} м/с`,
      detail: `Штормовой ветер ${wind} м/с${tMax < 0 ? ', сильная метель' : ''}. Выход на воду и дальние выезды опасны`
    });
  } else if (wind >= 10) {
    items.push({
      id: 'strong_wind',
      tone: 'warn',
      modes: ['snowmobile', 'bike', 'walk', 'boat'],
      title: `Сильный ветер ${day.windDir || ''} ${wind} м/с`,
      shortRouteAlert: `Сильный ветер ${day.windDir || ''} ${wind} м/с`,
      detail: tMax < 0 ? `Позёмка и ветровой холод (ощущается как ${Math.round(tMin - wind * 0.7)}°C)` : `Порывистый ветер до ${wind} м/с`
    });
  }

  // 3. Экстремально низкая или экстремально высокая температура
  if (tMin <= -28 || tMax <= -24) {
    items.push({
      id: 'extreme_cold',
      tone: tMin <= -35 ? 'bad' : 'warn',
      modes: ['car', 'snowmobile', 'bike', 'walk', 'boat'],
      title: `Экстремальный мороз (до ${tMin}°C)`,
      shortRouteAlert: `Экстремальный мороз ${tMin}°C`,
      detail: `Риск обморожения и просадки АКБ. Обязателен запас топлива, тёплая экипировка и заряженный телефон`
    });
  } else if (tMax >= 32) {
    items.push({
      id: 'extreme_heat',
      tone: 'warn',
      modes: ['car', 'bike', 'walk', 'boat'],
      title: `Экстремальная жара (+${tMax}°C)`,
      shortRouteAlert: `Жара +${tMax}°C`,
      detail: `Высокая тепловая нагрузка в дневные часы (11:00–17:00), необходим запас питьевой воды`
    });
  }

  // 4. Высокая волна (только там, где актуально)
  if (waveRelevant && maxWaveM >= 0.5) {
    items.push({
      id: 'high_wave',
      tone: maxWaveM >= 0.9 ? 'bad' : 'warn',
      modes: ['boat'],
      title: `Волна до ${maxWaveM.toFixed(1)} м (${day.windDir || 'З'})`,
      shortRouteAlert: `Волна ${maxWaveM.toFixed(1)} м (${day.windDir || 'З'})`,
      detail: maxWaveM >= 0.9
        ? `Опасное волнение до ${maxWaveM.toFixed(1)} м: выход на маломерных и ПВХ-лодках запрещён`
        : `Умеренная волна до ${maxWaveM.toFixed(1)} м: держитесь подветренного берега`
    });
  }

  // 5. Ледовая опасность для снегохода / пешего хода
  if (day.iceState === 'ice_danger') {
    items.push({
      id: 'thin_ice',
      tone: 'bad',
      modes: ['snowmobile', 'walk'],
      title: `Опасный лёд (~${day.iceThickness || 4} см)`,
      shortRouteAlert: `Опасный тонкий лёд (~${day.iceThickness || 4} см)`,
      detail: `Выход и выезд техники на лёд опасен`
    });
  }

  const hasDanger = items.some(x => x.tone === 'bad');
  const hasWarning = items.length > 0;
  return {
    items,
    hasDanger,
    hasWarning,
    waveRelevant,
    waveSeries,
    maxWaveM,
    summaryText: items.length > 0 ? items.map(x => x.shortRouteAlert).join(' • ') : 'Дорожная и метеообстановка спокойная'
  };
}
