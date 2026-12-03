/**
 * @file regional-backdrops.js
 * @description Двухмерный процедурный движок региональных и биотопных SVG-панорам РФ
 * для релиза «Клёв ПРО 2.0: Круг» (v2.9.2 r278, код сборки 293278).
 * Охватывает 10 флагманских макрорегионов РФ по кодам субъектов и координатам,
 * 10 биотопных сцен, 4 времени суток (dawn, day, dusk, night) и 2 сезона (ice, open_water).
 * Обеспечивает двухслойный crossfade в #klevDesktopBackdropStage (900ms cubic-bezier(0.22, 1, 0.36, 1))
 * для оптического преломления через карточки iOS 26 / visionOS Liquid Glass.
 */

import { store } from '../core/store.js?v=2.9.2-r278';

/**
 * 10 флагманских макрорегионов Российской Федерации (Раздел 3 ТЗ)
 */
export const MACRO_REGIONS = {
 arctic_yanao: {
 id: 'arctic_yanao',
 codes: ['89', '86', '83', '11', '29'],
 title: 'ЯНАО / ХМАО и Арктика',
 subtitle: 'Полярное сияние, лесотундра и реки Обь-Тазовского Севера',
 hasAurora: true,
 horizonType: 'arctic_ridges',
 defaultBiotope: 'lake_tundra',
 accentGlow: '#22d3ee',
 secondaryGlow: '#10b981'
 },
 baikal_sayan: {
 id: 'baikal_sayan',
 codes: ['38', '03', '75'],
 title: 'Байкал и Восточные Саяны',
 subtitle: 'Хрустальный лёд Байкала, Хамар-Дабан и ангарские скалы',
 hasAurora: false,
 horizonType: 'baikal_peaks',
 defaultBiotope: 'lake_alpine',
 accentGlow: '#38bdf8',
 secondaryGlow: '#60a5fa'
 },
 astrakhan_volga: {
 id: 'astrakhan_volga',
 codes: ['30', '34', '08', '64'],
 title: 'Астрахань и дельта Волги',
 subtitle: 'Каспийские раскаты, лотосовые ерики и камышовые протоки',
 hasAurora: false,
 horizonType: 'steppe_delta',
 defaultBiotope: 'river_meadow_steppe',
 accentGlow: '#f59e0b',
 secondaryGlow: '#10b981'
 },
 ural_boitsy: {
 id: 'ural_boitsy',
 codes: ['59', '66', '74', '02', '45', '72', '18', '56'],
 title: 'Урал и скалы-бойцы',
 subtitle: 'Каменные останцы Чусовой, горные озёра и уральская тайга',
 hasAurora: false,
 horizonType: 'ural_cliffs',
 defaultBiotope: 'river_taiga',
 accentGlow: '#2dd4bf',
 secondaryGlow: '#38bdf8'
 },
 caucasus_elbrus: {
 id: 'caucasus_elbrus',
 codes: ['07', '09', '15', '05', '23', '26', '01', '06', '20', '61', '91', '92'],
 title: 'Кавказ и Эльбрус',
 subtitle: 'Двуглавый Эльбрус, горные ущелья, форелевые потоки и побережье',
 hasAurora: false,
 horizonType: 'caucasus_elbrus',
 defaultBiotope: 'river_mountain',
 accentGlow: '#38bdf8',
 secondaryGlow: '#a78bfa'
 },
 karelia_ladoga: {
 id: 'karelia_ladoga',
 codes: ['10', '51', '47', '78', '53', '60', '35', '39'],
 title: 'Карелия и шхеры Ладоги',
 subtitle: 'Гранитные бараньи лбы, сосновые острова и северные плёсы',
 hasAurora: true,
 horizonType: 'karelia_skerries',
 defaultBiotope: 'lake_forest',
 accentGlow: '#38bdf8',
 secondaryGlow: '#34d399'
 },
 siberia_yenisei: {
 id: 'siberia_yenisei',
 codes: ['54', '24', '70', '42', '19', '55', '14'],
 title: 'Сибирь и Столбы Енисея',
 subtitle: 'Могучий Енисей, сиенитовые скалы Столбы и вековая тайга',
 hasAurora: false,
 horizonType: 'yenisei_pillars',
 defaultBiotope: 'river_taiga',
 accentGlow: '#0ea5e9',
 secondaryGlow: '#10b981'
 },
 altai_katun: {
 id: 'altai_katun',
 codes: ['04', '22', '17'],
 title: 'Алтай, Катунь и Телецкое озеро',
 subtitle: 'Бирюзовая Катунь, Белуха и кедровые берега Алтын-Кёля',
 hasAurora: false,
 horizonType: 'altai_belukha',
 defaultBiotope: 'river_mountain',
 accentGlow: '#06b6d4',
 secondaryGlow: '#34d399'
 },
 kamchatka_fareast: {
 id: 'kamchatka_fareast',
 codes: ['41', '65', '25', '27', '28', '49', '79', '87'],
 title: 'Камчатка, вулканы и Дальний Восток',
 subtitle: 'Дымящиеся сопки, тихоокеанские бухты и нерестовые реки',
 hasAurora: false,
 horizonType: 'kamchatka_volcanoes',
 defaultBiotope: 'sea_coast_bay',
 accentGlow: '#38bdf8',
 secondaryGlow: '#f97316'
 },
 heartland_volga_oka_don: {
 id: 'heartland_volga_oka_don',
 codes: [
 '50', '77', '69', '76', '16', '63', '36',
 '31', '32', '33', '37', '40', '43', '44', '46', '48', '52',
 '57', '58', '62', '67', '68', '71', '73', '12', '13', '21'
 ],
 title: 'Средняя полоса: Волга, Ока и Дон',
 subtitle: 'Широкие плёсы, меловые кручи, сосновые косы и заливные луга',
 hasAurora: false,
 horizonType: 'volga_hills',
 defaultBiotope: 'reservoir_sea',
 accentGlow: '#38bdf8',
 secondaryGlow: '#22c55e'
 }
};

/**
 * 10 биотопных сцен водоёмов РФ (Раздел 3 ТЗ)
 */
export const BIOTOPE_SCENES = {
 river_taiga: {
 id: 'river_taiga',
 title: 'Таёжная река',
 foregroundType: 'spruce_taiga_banks',
 hasFastFlow: true,
 hasSteam: false
 },
 river_mountain: {
 id: 'river_mountain',
 title: 'Горная река и перекаты',
 foregroundType: 'boulder_rapids',
 hasFastFlow: true,
 hasSteam: false
 },
 river_meadow_steppe: {
 id: 'river_meadow_steppe',
 title: 'Степная и луговая река / ерик',
 foregroundType: 'reeds_willow_delta',
 hasFastFlow: false,
 hasSteam: false
 },
 lake_tundra: {
 id: 'lake_tundra',
 title: 'Тундровое озеро / старица Севера',
 foregroundType: 'tundra_moss_larch',
 hasFastFlow: false,
 hasSteam: false
 },
 lake_forest: {
 id: 'lake_forest',
 title: 'Лесное озеро и шхеры',
 foregroundType: 'pine_granite_islands',
 hasFastFlow: false,
 hasSteam: false
 },
 lake_alpine: {
 id: 'lake_alpine',
 title: 'Высокогорное озеро / Байкал',
 foregroundType: 'crystal_cliffs_abyss',
 hasFastFlow: false,
 hasSteam: false
 },
 pond_rural: {
 id: 'pond_rural',
 title: 'Пойменный пруд и тихий затон',
 foregroundType: 'calm_cattails_birch',
 hasFastFlow: false,
 hasSteam: false
 },
 reservoir_sea: {
 id: 'reservoir_sea',
 title: 'Водохранилище и широкий плёс',
 foregroundType: 'wide_fairway_buoys',
 hasFastFlow: false,
 hasSteam: false
 },
 dam_gres_thermal: {
 id: 'dam_gres_thermal',
 title: 'Тёплый сброс ГРЭС / АЭС',
 foregroundType: 'thermal_dam_vapor',
 hasFastFlow: true,
 hasSteam: true
 },
 sea_coast_bay: {
 id: 'sea_coast_bay',
 title: 'Морской залив, губа и шельф',
 foregroundType: 'coastal_cape_lighthouse',
 hasFastFlow: true,
 hasSteam: false
 }
};

/**
 * Палитры освещения по времени суток (dawn, day, dusk, night)
 */
const TIME_PALETTES = {
 dawn: {
 skyTop: '#0d1b38',
 skyMid: '#244572',
 skyHorizon: '#d97757',
 celestialColor: '#fde68a',
 celestialGlow: 'rgba(251, 191, 36, 0.42)',
 mountainFar: '#1e3558',
 mountainMid: '#152844',
 mountainNear: '#0e1e36',
 waterTop: '#1c3b64',
 waterMid: '#112744',
 waterBot: '#081528',
 iceTop: '#365f8a',
 iceBot: '#142c4c',
 specular: 'rgba(253, 224, 71, 0.36)',
 starOpacity: 0.28
 },
 day: {
 skyTop: '#0b2545',
 skyMid: '#164272',
 skyHorizon: '#2a6f9e',
 celestialColor: '#fef08a',
 celestialGlow: 'rgba(56, 189, 248, 0.38)',
 mountainFar: '#1d4772',
 mountainMid: '#133558',
 mountainNear: '#0c2440',
 waterTop: '#164a78',
 waterMid: '#0e3256',
 waterBot: '#071b32',
 iceTop: '#3d74a8',
 iceBot: '#183a60',
 specular: 'rgba(125, 211, 252, 0.40)',
 starOpacity: 0.0
 },
 dusk: {
 skyTop: '#091326',
 skyMid: '#1e2952',
 skyHorizon: '#9a344d',
 celestialColor: '#fb923c',
 celestialGlow: 'rgba(249, 115, 22, 0.40)',
 mountainFar: '#1a2444',
 mountainMid: '#121a34',
 mountainNear: '#0a1022',
 waterTop: '#1b284c',
 waterMid: '#101935',
 waterBot: '#060c1d',
 iceTop: '#2c3d68',
 iceBot: '#121b36',
 specular: 'rgba(251, 146, 60, 0.34)',
 starOpacity: 0.45
 },
 night: {
 skyTop: '#030813',
 skyMid: '#071428',
 skyHorizon: '#0e2848',
 celestialColor: '#e0f2fe',
 celestialGlow: 'rgba(56, 189, 248, 0.32)',
 mountainFar: '#0b1e38',
 mountainMid: '#08162b',
 mountainNear: '#050f1e',
 waterTop: '#0a1f3a',
 waterMid: '#061427',
 waterBot: '#030a15',
 iceTop: '#143254',
 iceBot: '#08182c',
 specular: 'rgba(0, 229, 255, 0.32)',
 starOpacity: 0.85
 }
};

/**
 * Сопоставление названия субъекта РФ или кода с одним из 10 макрорегионов
 */
function detectMacroRegionByState(s) {
 const rawCode = String(
 s?.regionCode ||
 s?.userProfile?.regionCode ||
 (s?.userProfile?.fisherId && /^FP_(\d{2})/i.exec(s.userProfile.fisherId)?.[1]) ||
 ''
 ).trim();

 if (rawCode) {
 for (const reg of Object.values(MACRO_REGIONS)) {
 if (reg.codes.includes(rawCode)) return reg;
 }
 }

 const adminText = String(`${s?.locAdmin1 || ''} ${s?.locLabel || ''} ${s?.selectedWaterName || ''}`).toLowerCase();

 if (/ямало|янао|хмао|ханты|уренгой|салехард|надым|ноябрьск|сургут|нижневартовск|таз|пур|обская губа|воркут|печор|ненец/i.test(adminText)) {
 return MACRO_REGIONS.arctic_yanao;
 }
 if (/байкал|иркутск|бурят|улан-удэ|саян|ангар|селенг|ольхон|чивыркуй|братск/i.test(adminText)) {
 return MACRORegionsSafe('baikal_sayan');
 }
 if (/астрахан|волгоград|калмык|ахтуб|раскат|каспий|саратов|нижняя волга/i.test(adminText)) {
 return MACRO_REGIONS.astrakhan_volga;
 }
 if (/карел|ладог|онеж|мурман|кольск|селигер|финский залив|петербург|ленинград|псков|новгород|ильмен|балтик|калининград/i.test(adminText)) {
 return MACRO_REGIONS.karelia_ladoga;
 }
 if (/алтай|катун|телецк|барнаул|бийск|горно-алтайск|тыва|кызыл|чуя/i.test(adminText)) {
 return MACRO_REGIONS.altai_katun;
 }
 if (/камчат|сахалин|владивосток|примор|хабаровск|амур|магадан|чукот|охотск|курил|авачин/i.test(adminText)) {
 return MACRO_REGIONS.kamchatka_fareast;
 }
 if (/кавказ|эльбрус|кабардин|карачаев|осети|дагестан|чечен|ингуш|адыге|краснодар|ставропол|сочи|терек|кубан|крым|севастопол|ростов|азов/i.test(adminText)) {
 return MACRO_REGIONS.caucasus_elbrus;
 }
 if (/перм|свердлов|екатеринбург|челябинск|башкортостан|уфа|чусов|кама|белая|урал|тюмен|курган|оренбург/i.test(adminText)) {
 return MACRO_REGIONS.ural_boitsy;
 }
 if (/красноярск|енисей|новосибирск|томск|кемеров|хакас|абакан|якут|лена|омск|иртыш/i.test(adminText)) {
 return MACRO_REGIONS.siberia_yenisei;
 }
 if (/москв|твер|ярослав|костром|нижегород|рязан|калуж|тул|воронеж|липецк|тамбов|курск|орлов|брянск|смоленск|владимир|иванов|татарстан|казан|самар|ульянов|пенз|чуваш|марий|мордов|волга|ока|дон/i.test(adminText)) {
 return MACRO_REGIONS.heartland_volga_oka_don;
 }

 // Географический фоллбэк по координатам (lat, lon) и бассейну
 const lat = Number.isFinite(Number(s?.lat)) ? Number(s.lat) : 55.7558;
 const lon = Number.isFinite(Number(s?.lon)) ? Number(s.lon) : 37.6173;
 const basin = String(s?.basinCode || '');

 if (lat >= 62.5 && lon >= 60 && lon <= 88) return MACRO_REGIONS.arctic_yanao;
 if (basin === 'baikal' || (lat >= 50 && lat <= 58.5 && lon >= 101.5 && lon <= 112.5)) return MACRO_REGIONS.baikal_sayan;
 if (basin === 'pacific_sea' || basin === 'amur' || lon >= 125 || lon < -160) return MACRO_REGIONS.kamchatka_fareast;
 if (lat >= 49 && lat <= 54.5 && lon >= 81 && lon <= 98) return MACRO_REGIONS.altai_katun;
 if (basin === 'yenisei_lena' || (lon >= 76 && lon < 125)) return MACRO_REGIONS.siberia_yenisei;
 if (basin === 'nw_karelia' || basin === 'baltic' || (lat >= 58.5 && lon < 42)) return MACRO_REGIONS.karelia_ladoga;
 if (lat >= 63.5 && lon < 60) return MACRO_REGIONS.arctic_yanao;
 if (lat <= 47.2 && lon >= 44 && lon <= 51.5) return MACRO_REGIONS.astrakhan_volga;
 if (basin === 'black_azov' || lat <= 46.5) return MACRO_REGIONS.caucasus_elbrus;
 if (lon >= 54 && lon < 67 && lat >= 51 && lat < 62.5) return MACRO_REGIONS.ural_boitsy;

 return MACRO_REGIONS.heartland_volga_oka_don;
}

function MACRORegionsSafe(key) {
 return MACRO_REGIONS[key] || MACRO_REGIONS.heartland_volga_oka_don;
}

/**
 * Определение биотопной сцены (1 из 10) по типу водоёма, названию водоёма и макрорегиону
 */
function detectBiotopeScene(s, macroRegion) {
 const wType = String(s?.water || 'small_river');
 const wName = String(s?.selectedWaterName || s?.nearbyWaters?.[0]?.name || '').toLowerCase();

 // 1. Тёплый сброс ГРЭС / АЭС
 if (wType === 'cooling_reservoir' || /грэс|аэс|тэц|тёплый сброс|теплый сброс|охладител/i.test(wName)) {
 return BIOTOPE_SCENES.dam_gres_thermal;
 }

 // 2. Морской залив / шельф / губа
 if (wType === 'sea_gulf' || wType === 'open_sea' || /море|залив|губа|бухта|лиман|пролив/i.test(wName)) {
 return BIOTOPE_SCENES.sea_coast_bay;
 }

 // 3. Водохранилище / широкое рукотворное море
 if (/вдхр|водохранилище|московское море|рыбинское|жигулёвское|куйбышевское|цимлянское|красноярское|братское/i.test(wName)) {
 return BIOTOPE_SCENES.reservoir_sea;
 }

 // 4. Высокогорное озеро или Байкал
 if (macroRegion.id === 'baikal_sayan' && (wType === 'quarry' || /байкал|хубсугул|телецкое/i.test(wName))) {
 return BIOTOPE_SCENES.lake_alpine;
 }
 if (macroRegion.id === 'altai_katun' && (wType === 'quarry' || /телецкое|озеро/i.test(wName))) {
 return BIOTOPE_SCENES.lake_alpine;
 }

 // 5. Глубокое озеро / карьер / водохранилище (quarry)
 if (wType === 'quarry') {
 if (macroRegion.id === 'karelia_ladoga' || macroRegion.id === 'ural_boitsy' || macroRegion.id === 'siberia_yenisei') {
 return BIOTOPE_SCENES.lake_forest;
 }
 if (macroRegion.id === 'arctic_yanao') {
 return BIOTOPE_SCENES.lake_tundra;
 }
 return BIOTOPE_SCENES.reservoir_sea;
 }

 // 6. Мелководное озеро / старица / пруд (tundra_lake)
 if (wType === 'tundra_lake') {
 if (macroRegion.id === 'arctic_yanao' || Number(s?.lat) >= 63.0) {
 return BIOTOPE_SCENES.lake_tundra;
 }
 if (macroRegion.id === 'karelia_ladoga') {
 return BIOTOPE_SCENES.lake_forest;
 }
 return BIOTOPE_SCENES.pond_rural;
 }

 // 7. Реки (small_river, big_river) с учётом характера рельефа региона
 if (macroRegion.id === 'caucasus_elbrus' || macroRegion.id === 'altai_katun' || macroRegion.id === 'kamchatka_fareast') {
 return BIOTOPE_SCENES.river_mountain;
 }
 if (macroRegion.id === 'astrakhan_volga') {
 return BIOTOPE_SCENES.river_meadow_steppe;
 }
 if (
 macroRegion.id === 'arctic_yanao' ||
 macroRegion.id === 'siberia_yenisei' ||
 macroRegion.id === 'ural_boitsy' ||
 macroRegion.id === 'karelia_ladoga' ||
 macroRegion.id === 'baikal_sayan'
 ) {
 return BIOTOPE_SCENES.river_taiga;
 }

 if (wType === 'big_river') {
 return BIOTOPE_SCENES.reservoir_sea;
 }

 return BIOTOPE_SCENES.river_meadow_steppe;
}

/**
 * Определение времени суток (dawn, day, dusk, night) и сезона (ice, open_water)
 */
function detectTimeAndSeason(s) {
 const days = Array.isArray(s?.weatherDays) ? s.weatherDays : [];
 const dIdx = Number.isFinite(Number(s?.dayIdx)) ? Number(s.dayIdx) : 2;
 const activeDay = days[dIdx] || days[2] || days[0] || null;

 const rawHour = Number.isFinite(Number(s?.selectedHour))
 ? Number(s.selectedHour)
 : new Date().getHours();
 const hr = Math.max(0, Math.min(23, Math.round(rawHour)));

 const sunrise = Number.isFinite(Number(activeDay?.sunriseHr)) ? Number(activeDay.sunriseHr) : 7.0;
 const sunset = Number.isFinite(Number(activeDay?.sunsetHr)) ? Number(activeDay.sunsetHr) : 18.5;

 let timeOfDay = 'day';
 if (Math.abs(hr + 0.5 - sunrise) <= 1.6) {
 timeOfDay = 'dawn';
 } else if (Math.abs(hr + 0.5 - sunset) <= 1.6) {
 timeOfDay = 'dusk';
 } else if (hr + 0.5 < sunrise - 1.6 || hr + 0.5 > sunset + 1.6) {
 timeOfDay = 'night';
 }

 const rawIce = String(activeDay?.iceState || s?.iceState || 'open_water');
 const season = (rawIce === 'ice_safe' || rawIce === 'ice_danger' || rawIce === 'ice_slush')
 ? 'ice'
 : 'open_water';

 return { timeOfDay, season, hour: hr, iceState: rawIce };
}

/**
 * Вычисляет полную конфигурацию панорамной сцены для текущего состояния
 * @param {object} [stateOverride]
 */
export function resolveBackdropScene(stateOverride) {
 const s = stateOverride || (store && typeof store.getState === 'function' ? store.getState() : {});
 const macroRegion = detectMacroRegionByState(s);
 const biotope = detectBiotopeScene(s, macroRegion);
 const { timeOfDay, season, hour, iceState } = detectTimeAndSeason(s);

 const effectiveSeason = biotope.id === 'dam_gres_thermal' ? 'open_water' : season;
 const sceneKey = `${macroRegion.id}__${biotope.id}__${timeOfDay}__${effectiveSeason}`;

 return {
 sceneKey,
 regionId: macroRegion.id,
 regionTitle: macroRegion.title,
 regionSubtitle: macroRegion.subtitle,
 biotopeId: biotope.id,
 biotopeTitle: biotope.title,
 timeOfDay,
 season: effectiveSeason,
 iceState,
 hour,
 hasAurora: Boolean(macroRegion.hasAurora && (timeOfDay === 'night' || timeOfDay === 'dusk' || timeOfDay === 'dawn')),
 hasSteam: Boolean(biotope.hasSteam || (effectiveSeason === 'open_water' && Number(s?.lat) >= 60)),
 macroRegion,
 biotope
 };
}

/**
 * Генерация слоя дальнего горизонта по типу макрорегиона
 */
function buildHorizonSvgLayer(horizonType, pal, uid) {
 switch (horizonType) {
 case 'caucasus_elbrus':
 return `
 <!-- Двуглавый Эльбрус и Главный Кавказский хребет -->
 <path d="M0 540 L180 430 L340 470 L540 270 L630 330 L730 255 L930 445 L1120 380 L1340 450 L1560 360 L1920 510 L1920 640 L0 640 Z" fill="url(#${uid}_mFar)" opacity="0.92"/>
 <path d="M475 335 L540 270 L605 314 L630 330 L730 255 L815 332 L755 350 L685 318 L630 355 L545 312 Z" fill="rgba(240, 249, 255, 0.72)"/>
 <path d="M0 575 L260 470 L490 520 L780 430 L1080 515 L1390 435 L1690 505 L1920 465 L1920 660 L0 660 Z" fill="url(#${uid}_mMid)"/>
 `;
 case 'kamchatka_volcanoes':
 return `
 <!-- Ключевская и Авачинская сопки Камчатки с вулканическим шлейфом -->
 <path d="M0 555 L240 490 L480 525 L740 265 L980 515 L1210 335 L1460 510 L1710 440 L1920 520 L1920 640 L0 640 Z" fill="url(#${uid}_mFar)"/>
 <path d="M685 322 L740 265 L796 324 L765 340 L740 315 L712 338 Z" fill="rgba(241, 245, 249, 0.75)"/>
 <path d="M1168 380 L1210 335 L1254 382 L1225 394 L1210 374 Z" fill="rgba(241, 245, 249, 0.65)"/>
 <ellipse cx="765" cy="235" rx="95" ry="22" fill="rgba(251, 146, 60, 0.22)" filter="url(#${uid}_softBlur)"/>
 <path d="M0 585 L310 510 L620 555 L960 485 L1320 545 L1640 495 L1920 540 L1920 660 L0 660 Z" fill="url(#${uid}_mMid)"/>
 `;
 case 'baikal_peaks':
 case 'altai_belukha':
 return `
 <!-- Острые альпийские пики Байкала / Белухи и горные гряды -->
 <path d="M0 545 L160 420 L310 485 L490 320 L660 455 L860 295 L1050 445 L1260 335 L1470 465 L1690 365 L1920 495 L1920 640 L0 640 Z" fill="url(#${uid}_mFar)"/>
 <path d="M448 360 L490 320 L535 365 L495 352 Z M815 342 L860 295 L908 345 L862 330 Z M1218 378 L1260 335 L1304 380 L1262 365 Z" fill="rgba(224, 242, 254, 0.68)"/>
 <path d="M0 580 L230 485 L520 540 L830 455 L1140 530 L1450 460 L1740 525 L1920 485 L1920 660 L0 660 Z" fill="url(#${uid}_mMid)"/>
 `;
 case 'yenisei_pillars':
 case 'ural_cliffs':
 return `
 <!-- Сиенитовые скалы-останцы Столбы и уральские скалы-бойцы -->
 <path d="M0 550 L210 475 L350 470 L375 385 L435 380 L455 465 L680 445 L710 355 L785 350 L815 445 L1090 475 L1240 390 L1320 385 L1355 470 L1620 445 L1920 515 L1920 640 L0 640 Z" fill="url(#${uid}_mFar)"/>
 <path d="M0 585 L280 510 L590 545 L910 490 L1230 540 L1560 495 L1920 545 L1920 660 L0 660 Z" fill="url(#${uid}_mMid)"/>
 `;
 case 'karelia_skerries':
 return `
 <!-- Гранитные шхеры Ладоги и сосновые острова Карелии -->
 <path d="M0 555 Q180 485 380 540 Q580 475 820 535 Q1080 470 1340 535 Q1620 480 1920 540 L1920 640 L0 640 Z" fill="url(#${uid}_mFar)"/>
 <path d="M120 575 Q280 515 460 575 Z M740 570 Q920 505 1120 570 Z M1380 575 Q1560 515 1760 575 Z" fill="url(#${uid}_mMid)"/>
 `;
 case 'steppe_delta':
 return `
 <!-- Бескрайние плёсы и раскаты дельты Волги -->
 <path d="M0 575 Q480 540 960 568 Q1440 542 1920 572 L1920 640 L0 640 Z" fill="url(#${uid}_mFar)"/>
 <path d="M0 595 Q360 570 760 592 Q1220 568 1920 594 L1920 660 L0 660 Z" fill="url(#${uid}_mMid)"/>
 `;
 case 'arctic_ridges':
 return `
 <!-- Полярный Урал и сопки лесотундры ЯНАО -->
 <path d="M0 555 Q240 475 510 535 Q790 455 1090 525 Q1390 465 1680 525 L1920 505 L1920 640 L0 640 Z" fill="url(#${uid}_mFar)"/>
 <path d="M0 585 Q340 525 710 565 Q1120 515 1520 565 L1920 545 L1920 660 L0 660 Z" fill="url(#${uid}_mMid)"/>
 `;
 default:
 return `
 <!-- Высокие берега, кручи и увалы Средней полосы (Волга, Ока, Дон) -->
 <path d="M0 555 Q310 485 640 535 Q980 480 1320 535 Q1640 490 1920 535 L1920 640 L0 640 Z" fill="url(#${uid}_mFar)"/>
 <path d="M0 585 Q420 525 860 568 Q1340 520 1920 568 L1920 660 L0 660 Z" fill="url(#${uid}_mMid)"/>
 `;
 }
}

/**
 * Генерация берегового переднего плана по типу биотопа (1 из 10)
 */
function buildBiotopeForegroundSvg(biotopeId, pal, uid) {
 switch (biotopeId) {
 case 'dam_gres_thermal':
 return `
 <!-- Плотина ГРЭС / АЭС, водосброс и клубы тёплого пара над открытой водой -->
 <rect x="70" y="495" width="380" height="95" rx="6" fill="${pal.mountainNear}" stroke="rgba(125,211,252,0.28)" stroke-width="1.5"/>
 <path d="M110 495 L135 405 L185 405 L210 495 Z M250 495 L275 405 L325 405 L350 495 Z" fill="${pal.mountainMid}" stroke="rgba(165,228,255,0.24)" stroke-width="1.2"/>
 <ellipse cx="160" cy="360" rx="85" ry="34" fill="rgba(224, 242, 254, 0.22)" filter="url(#${uid}_softBlur)"/>
 <ellipse cx="305" cy="345" rx="105" ry="38" fill="rgba(224, 242, 254, 0.24)" filter="url(#${uid}_softBlur)"/>
 <ellipse cx="520" cy="595" rx="280" ry="38" fill="rgba(186, 230, 253, 0.20)" filter="url(#${uid}_softBlur)"/>
 <ellipse cx="960" cy="615" rx="340" ry="42" fill="rgba(186, 230, 253, 0.16)" filter="url(#${uid}_softBlur)"/>
 `;
 case 'sea_coast_bay':
 return `
 <!-- Скалистый морской мыс и створный маяк на входе в бухту -->
 <path d="M0 570 L290 535 L420 595 L0 615 Z" fill="${pal.mountainNear}"/>
 <path d="M352 548 L362 475 L376 475 L386 548 Z" fill="#e2e8f0"/>
 <circle cx="369" cy="468" r="7" fill="#38bdf8"/>
 <polygon points="369,468 680,415 680,520" fill="url(#${uid}_beaconBeam)" opacity="0.55"/>
 `;
 case 'river_taiga':
 case 'lake_forest':
 return `
 <!-- Силуэты хвойной тайги (ели, кедры, сосны) по берегам -->
 <path d="M0 605 L40 520 L75 590 L115 505 L155 588 L195 518 L235 595 L280 530 L325 600 L0 615 Z" fill="${pal.mountainNear}"/>
 <path d="M1540 602 L1590 525 L1635 592 L1685 508 L1735 590 L1785 515 L1835 592 L1885 522 L1920 602 Z" fill="${pal.mountainNear}"/>
 `;
 case 'river_mountain':
 case 'lake_alpine':
 return `
 <!-- Каменистые валуны, скальные уступы и быстрины -->
 <path d="M0 590 L190 545 L330 585 L440 565 L520 605 L0 620 Z" fill="${pal.mountainNear}"/>
 <path d="M1440 605 L1580 555 L1730 582 L1920 535 L1920 620 Z" fill="${pal.mountainNear}"/>
 `;
 case 'river_meadow_steppe':
 case 'pond_rural':
 return `
 <!-- Береговой камыш, рогоз и плавни -->
 <path d="M0 600 Q220 575 460 608 L0 625 Z M1420 608 Q1680 575 1920 600 L1920 625 Z" fill="${pal.mountainNear}"/>
 <g stroke="${pal.mountainNear}" stroke-width="3" stroke-linecap="round" opacity="0.85">
 <line x1="65" y1="620" x2="78" y2="535"/><line x1="95" y1="620" x2="90" y2="525"/><line x1="125" y1="620" x2="138" y2="542"/>
 <line x1="1765" y1="620" x2="1752" y2="532"/><line x1="1795" y1="620" x2="1804" y2="522"/><line x1="1830" y1="620" x2="1818" y2="540"/>
 </g>
 `;
 default:
 return `
 <!-- Широкий фарватер и береговые косы -->
 <path d="M0 592 Q260 568 520 602 L0 618 Z M1390 602 Q1660 568 1920 592 L1920 618 Z" fill="${pal.mountainNear}"/>
 `;
 }
}

/**
 * Генерация детализированного многослойного SVG-задника (1920x1080)
 * с крупными цветовыми пятнами и световыми рефлексами для оптического преломления через Liquid Glass
 */
export function buildRegionalBackdropSvg(scene) {
 const pal = TIME_PALETTES[scene.timeOfDay] || TIME_PALETTES.night;
 const reg = scene.macroRegion || MACRO_REGIONS.heartland_volga_oka_don;
 const uid = `kb_${scene.regionId}_${scene.biotopeId}_${scene.timeOfDay}_${scene.season}`.replace(/[^a-zA-Z0-9_]/g, '_');

 const isIce = scene.season === 'ice';
 const horizonSvg = buildHorizonSvgLayer(reg.horizonType, pal, uid);
 const foregroundSvg = buildBiotopeForegroundSvg(scene.biotopeId, pal, uid);

 // Полярное сияние для северных регионов (ЯНАО/ХМАО, Карелия/Кольский)
 const auroraSvg = scene.hasAurora
 ? `
 <g opacity="0.72" filter="url(#${uid}_auroraBlur)">
 <path d="M-80 260 Q340 80 760 220 T1580 160 T2020 250 L2020 390 Q1580 280 1140 340 T340 290 L-80 380 Z" fill="url(#${uid}_auroraGrad1)"/>
 <path d="M120 190 Q560 40 980 180 T1840 120 L1840 270 Q1380 180 960 260 T120 290 Z" fill="url(#${uid}_auroraGrad2)"/>
 </g>
 `
 : '';

 // Звёздное небо в сумерках и ночью
 const starsSvg = pal.starOpacity > 0.05
 ? `
 <g fill="#f8fafc" opacity="${pal.starOpacity}">
 <circle cx="180" cy="95" r="1.6"/><circle cx="340" cy="140" r="1.2"/><circle cx="520" cy="75" r="1.8"/>
 <circle cx="710" cy="125" r="1.3"/><circle cx="890" cy="65" r="1.5"/><circle cx="1080" cy="110" r="1.7"/>
 <circle cx="1290" cy="82" r="1.4"/><circle cx="1470" cy="135" r="1.6"/><circle cx="1680" cy="78" r="1.8"/>
 <circle cx="1810" cy="148" r="1.2"/><circle cx="260" cy="210" r="1.3"/><circle cx="640" cy="195" r="1.4"/>
 <circle cx="1180" cy="185" r="1.5"/><circle cx="1560" cy="205" r="1.3"/>
 </g>
 `
 : '';

 // Поверхность водоёма: открытая вода с дорожкой света или кристаллический лёд с трещинами и торосами
 const waterOrIceSurfaceSvg = isIce
 ? `
 <!-- Ледяной панцирь с кристаллическими гранями, трещинами и торосами -->
 <rect x="0" y="590" width="1920" height="490" fill="url(#${uid}_iceGrad)"/>
 <ellipse cx="960" cy="740" rx="680" ry="180" fill="${reg.accentGlow}" opacity="0.16" filter="url(#${uid}_softBlur)"/>
 <path d="M0 645 L420 680 L890 650 L1380 695 L1920 660" fill="none" stroke="rgba(224, 242, 254, 0.32)" stroke-width="1.8"/>
 <path d="M180 780 L640 735 L1120 795 L1590 745 L1920 785" fill="none" stroke="rgba(125, 211, 252, 0.26)" stroke-width="1.4"/>
 <path d="M310 890 L780 845 L1040 915 L1490 860" fill="none" stroke="rgba(255, 255, 255, 0.24)" stroke-width="1.2"/>
 <!-- Снежные заструги и ледяные торосы -->
 <polygon points="220,695 265,665 315,695" fill="rgba(224, 242, 254, 0.25)"/>
 <polygon points="285,700 340,655 395,700" fill="rgba(186, 230, 253, 0.22)"/>
 <polygon points="1480,720 1535,678 1595,720" fill="rgba(224, 242, 254, 0.24)"/>
 `
 : `
 <!-- Водная гладь с глубокими световыми рефлексами для преломления через Liquid Glass -->
 <rect x="0" y="590" width="1920" height="490" fill="url(#${uid}_waterGrad)"/>
 <!-- Крупные подсвеченные каустические пятна под карточками Bento -->
 <ellipse cx="520" cy="730" rx="440" ry="140" fill="${reg.accentGlow}" opacity="0.22" filter="url(#${uid}_softBlur)"/>
 <ellipse cx="1380" cy="790" rx="480" ry="155" fill="${reg.secondaryGlow}" opacity="0.18" filter="url(#${uid}_softBlur)"/>
 <ellipse cx="960" cy="645" rx="360" ry="65" fill="${pal.specular}" filter="url(#${uid}_softBlur)"/>
 <!-- Световая дорожка и волны на воде -->
 <g stroke="${pal.specular}" stroke-linecap="round">
 <line x1="780" y1="622" x2="1140" y2="622" stroke-width="2.4" opacity="0.65"/>
 <line x1="720" y1="652" x2="1200" y2="652" stroke-width="2.8" opacity="0.55"/>
 <line x1="650" y1="690" x2="1270" y2="690" stroke-width="3.2" opacity="0.45"/>
 <line x1="560" y1="740" x2="1360" y2="740" stroke-width="3.6" opacity="0.35"/>
 <line x1="440" y1="805" x2="1480" y2="805" stroke-width="4.2" opacity="0.26"/>
 <line x1="280" y1="885" x2="1640" y2="885" stroke-width="5.0" opacity="0.18"/>
 </g>
 `;

 return `
 <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${reg.title} • ${scene.biotopeTitle}">
 <defs>
 <linearGradient id="${uid}_skyGrad" x1="0" y1="0" x2="0" y2="1">
 <stop offset="0%" stop-color="${pal.skyTop}"/>
 <stop offset="56%" stop-color="${pal.skyMid}"/>
 <stop offset="100%" stop-color="${pal.skyHorizon}"/>
 </linearGradient>
 <linearGradient id="${uid}_mFar" x1="0" y1="0" x2="0" y2="1">
 <stop offset="0%" stop-color="${pal.mountainFar}"/>
 <stop offset="100%" stop-color="${pal.mountainMid}"/>
 </linearGradient>
 <linearGradient id="${uid}_mMid" x1="0" y1="0" x2="0" y2="1">
 <stop offset="0%" stop-color="${pal.mountainMid}"/>
 <stop offset="100%" stop-color="${pal.mountainNear}"/>
 </linearGradient>
 <linearGradient id="${uid}_waterGrad" x1="0" y1="0" x2="0" y2="1">
 <stop offset="0%" stop-color="${pal.waterTop}"/>
 <stop offset="45%" stop-color="${pal.waterMid}"/>
 <stop offset="100%" stop-color="${pal.waterBot}"/>
 </linearGradient>
 <linearGradient id="${uid}_iceGrad" x1="0" y1="0" x2="0" y2="1">
 <stop offset="0%" stop-color="${pal.iceTop}"/>
 <stop offset="50%" stop-color="${pal.waterMid}"/>
 <stop offset="100%" stop-color="${pal.iceBot}"/>
 </linearGradient>
 <linearGradient id="${uid}_auroraGrad1" x1="0" y1="0" x2="1" y2="0">
 <stop offset="0%" stop-color="#10b981" stop-opacity="0"/>
 <stop offset="30%" stop-color="#10b981" stop-opacity="0.58"/>
 <stop offset="65%" stop-color="#00e5ff" stop-opacity="0.62"/>
 <stop offset="100%" stop-color="#8b5cf6" stop-opacity="0"/>
 </linearGradient>
 <linearGradient id="${uid}_auroraGrad2" x1="0" y1="0" x2="1" y2="0">
 <stop offset="0%" stop-color="#38bdf8" stop-opacity="0"/>
 <stop offset="45%" stop-color="#34d399" stop-opacity="0.52"/>
 <stop offset="80%" stop-color="#a855f7" stop-opacity="0.44"/>
 <stop offset="100%" stop-color="#38bdf8" stop-opacity="0"/>
 </linearGradient>
 <linearGradient id="${uid}_beaconBeam" x1="0" y1="0.5" x2="1" y2="0.5">
 <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.65"/>
 <stop offset="100%" stop-color="#38bdf8" stop-opacity="0"/>
 </linearGradient>
 <filter id="${uid}_softBlur" x="-20%" y="-20%" width="140%" height="140%">
 <feGaussianBlur stdDeviation="36"/>
 </filter>
 <filter id="${uid}_auroraBlur" x="-20%" y="-20%" width="140%" height="140%">
 <feGaussianBlur stdDeviation="24"/>
 </filter>
 </defs>

 <!-- 1. Небесный купол -->
 <rect width="1920" height="620" fill="url(#${uid}_skyGrad)"/>

 <!-- 2. Звёзды и Полярное сияние -->
 ${starsSvg}
 ${auroraSvg}

 <!-- 3. Солнце / Луна и атмосферное свечение над горизонтом -->
 <circle cx="960" cy="360" r="240" fill="${pal.celestialGlow}" filter="url(#${uid}_softBlur)"/>
 <circle cx="960" cy="350" r="46" fill="${pal.celestialColor}" opacity="0.88"/>

 <!-- 4. Дальний региональный горизонт (хребты, вулканы, сопки, шхеры, курганы) -->
 ${horizonSvg}

 <!-- 5. Водная гладь или ледяной покров -->
 ${waterOrIceSurfaceSvg}

 <!-- 6. Береговой биотоп переднего плана (тайга, камыш, скалы, плотина ГРЭС, маяк) -->
 ${foregroundSvg}
 </svg>
 `.trim();
}

let _backdropStageEl = null;
let _activeLayerIdx = 0;
let _currentSceneKey = '';
let _storeUnsubscribe = null;

/**
 * Гарантирует наличие двухслойного контейнера #klevDesktopBackdropStage в DOM
 */
function ensureBackdropStageDom() {
 if (typeof document === 'undefined' || !document.body) return null;
 let stage = document.getElementById('klevDesktopBackdropStage');
 if (!stage) {
 stage = document.createElement('div');
 stage.id = 'klevDesktopBackdropStage';
 stage.className = 'klev-backdrop-stage';
 stage.setAttribute('aria-hidden', 'true');
 stage.innerHTML = `
 <div class="klev-backdrop-layer is-active" data-backdrop-layer="0"></div>
 <div class="klev-backdrop-layer" data-backdrop-layer="1"></div>
 `;
 document.body.prepend(stage);
 }
 _backdropStageEl = stage;
 return stage;
}

/**
 * Обновляет региональную SVG-панораму с плавным 900ms crossfade при смене региона, водоёма или времени суток
 * @param {object} [stateOverride]
 */
export function updateRegionalBackdrop(stateOverride) {
 const scene = resolveBackdropScene(stateOverride);
 if (typeof document === 'undefined') return scene;

 const docEl = document.documentElement;
 if (docEl) {
 docEl.setAttribute('data-backdrop-region', scene.regionId);
 docEl.setAttribute('data-backdrop-biotope', scene.biotopeId);
 docEl.setAttribute('data-backdrop-time', scene.timeOfDay);
 docEl.setAttribute('data-backdrop-season', scene.season);
 }

 const stage = ensureBackdropStageDom();
 if (!stage) return scene;

 if (_currentSceneKey === scene.sceneKey) {
 return scene;
 }

 const layers = stage.querySelectorAll('.klev-backdrop-layer');
 if (!layers || layers.length < 2) return scene;

 const svgMarkup = buildRegionalBackdropSvg(scene);

 if (!_currentSceneKey) {
 layers[0].innerHTML = svgMarkup;
 layers[0].classList.add('is-active');
 layers[1].classList.remove('is-active');
 _activeLayerIdx = 0;
 _currentSceneKey = scene.sceneKey;
 return scene;
 }

 const nextIdx = _activeLayerIdx === 0 ? 1 : 0;
 const prevLayer = layers[_activeLayerIdx];
 const nextLayer = layers[nextIdx];

 nextLayer.innerHTML = svgMarkup;
 // Запускаем двухслойный crossfade (900ms cubic-bezier(0.22, 1, 0.36, 1))
 nextLayer.classList.add('is-active');
 prevLayer.classList.remove('is-active');

 _activeLayerIdx = nextIdx;
 _currentSceneKey = scene.sceneKey;
 return scene;
}

/**
 * Инициализирует двухмерный движок региональных и биотопных панорам РФ
 * и подписывается на изменения store
 */
export function initRegionalBackdrops() {
 if (typeof window === 'undefined' || typeof document === 'undefined') return null;

 ensureBackdropStageDom();
 const initialScene = updateRegionalBackdrop();

 if (!_storeUnsubscribe && store && typeof store.subscribe === 'function') {
 _storeUnsubscribe = store.subscribe((nextState) => {
 updateRegionalBackdrop(nextState);
 });
 }

 return initialScene;
}

if (typeof window !== 'undefined') {
 window.__KLEV_BACKDROP_ENGINE__ = {
 MACRO_REGIONS,
 BIOTOPE_SCENES,
 initRegionalBackdrops,
 updateRegionalBackdrop,
 resolveBackdropScene,
 buildRegionalBackdropSvg
 };
}
