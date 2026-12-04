/**
 * @file tools/build-d1-seed.mjs
 * @description Генератор единого эталонного JSON-файла базы данных РФ для загрузки в Cloudflare D1
 * (data/KLEV_PRO_D1_DATABASE_FULL.json: 89 субъектов РФ, 2072 населённых пункта, 1499 водоёмов, 115 видов рыб).
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const GEO_DIR = path.join(ROOT, 'data', 'geo');
const DISTRICTS = ['cfo', 'szfo', 'yufo', 'skfo', 'pfo', 'urfo', 'sfo', 'dfo'];

const REGION_RULES = [
  ['сахалин', '65'], ['курил', '65'],
  ['якут', '14'], ['саха (якут', '14'],
  ['костром', '44'],
  ['томск', '70'], ['колпашево', '70'],
  ['омск', '55'],
  ['ямало', '89'], ['янао', '89'], ['уренгой', '89'], ['салехард', '89'],
  ['ненецк', '83'], ['нарьян-мар', '83'],
  ['ханты', '86'], ['хмао', '86'], ['югра', '86'],
  ['адыге', '01'], ['майкоп', '01'],
  ['башкорт', '02'], ['башкир', '02'],
  ['бурят', '03'], ['улан-удэ', '03'],
  ['республика алтай', '04'], ['горно-алтайск', '04'],
  ['алтайск', '22'], ['барнаул', '22'],
  ['дагестан', '05'],
  ['ингушет', '06'],
  ['кабардино', '07'],
  ['калмык', '08'],
  ['карачаево', '09'],
  ['карели', '10'],
  ['коми', '11'],
  ['марий эл', '12'],
  ['мордов', '13'],
  ['осети', '15'], ['алани', '15'],
  ['татарстан', '16'],
  ['тыва', '17'],
  ['удмурт', '18'],
  ['хакаси', '19'],
  ['чечен', '20'],
  ['чуваш', '21'],
  ['краснодар', '23'],
  ['красноярск', '24'],
  ['приморск', '25'],
  ['ставропол', '26'],
  ['хабаровск', '27'],
  ['амурск', '28'],
  ['архангел', '29'],
  ['астрахан', '30'],
  ['белгород', '31'],
  ['брянск', '32'],
  ['владимир', '33'],
  ['волгоград', '34'],
  ['вологод', '35'],
  ['воронеж', '36'],
  ['ивановск', '37'],
  ['иркутск', '38'],
  ['калининград', '39'],
  ['калуж', '40'],
  ['камчат', '41'],
  ['кемеров', '42'],
  ['кировск', '43'], ['киров', '43'],
  ['курган', '45'],
  ['курск', '46'],
  ['ленинград', '47'],
  ['липецк', '48'],
  ['магадан', '49'],
  ['московск', '50'],
  ['москва', '77'],
  ['мурманск', '51'],
  ['нижегород', '52'],
  ['новгородск', '53'],
  ['новосибирск', '54'],
  ['оренбург', '56'],
  ['орловск', '57'],
  ['пенз', '58'],
  ['перм', '59'],
  ['псков', '60'],
  ['ростовск', '61'],
  ['рязан', '62'],
  ['самар', '63'],
  ['саратов', '64'],
  ['свердловск', '66'],
  ['смоленск', '67'],
  ['тамбов', '68'],
  ['твер', '69'],
  ['тульск', '71'],
  ['тюмен', '72'],
  ['ульяновск', '73'],
  ['челябинск', '74'],
  ['забайкал', '75'],
  ['ярослав', '76'],
  ['санкт-петербург', '78'],
  ['еврейск', '79'],
  ['донецк', '80'],
  ['луганск', '81'],
  ['севастопол', '92'],
  ['крым', '82'],
  ['херсон', '84'],
  ['запорож', '85'],
  ['чукот', '87']
];

function resolveRegionCodeByAdmin1(admin1 = '') {
  const norm = String(admin1 || '').toLowerCase().replace(/ё/g, 'е');
  for (const [kw, code] of REGION_RULES) {
    if (norm.includes(kw)) return code;
  }
  return '77';
}

function calcHaversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function loadEsmModuleExports(relPath) {
  const absPath = path.join(ROOT, relPath);
  const rawCode = fs.readFileSync(absPath, 'utf8');
  const transformed = rawCode
    .replace(/export\s+const\s+([A-Za-z0-9_$]+)\s*=/g, 'exports.$1 =')
    .replace(/export\s+function\s+([A-Za-z0-9_$]+)\s*\(/g, 'exports.$1 = function $1(');
  const sandbox = { exports: {}, Math, Number, String, Array, Object, Set, Map, RegExp, JSON };
  vm.runInNewContext(transformed, sandbox, { filename: absPath });
  return sandbox.exports;
}

const { FISH_DB } = loadEsmModuleExports('js/data/species.js');
const { BASIN_CONFIGS, detectBasinByCoords } = loadEsmModuleExports('js/data/basins.js');

const rawSettlements = [];
const rawWaters = [];

for (const d of DISTRICTS) {
  const fp = path.join(GEO_DIR, `${d}.json`);
  if (!fs.existsSync(fp)) {
    throw new Error(`Missing geo district file: ${fp}`);
  }
  const parsed = JSON.parse(fs.readFileSync(fp, 'utf8'));
  const distCode = parsed.district || d;
  if (Array.isArray(parsed.settlements)) {
    for (const s of parsed.settlements) {
      rawSettlements.push({ ...s, district: distCode });
    }
  }
  if (Array.isArray(parsed.waters)) {
    for (const w of parsed.waters) {
      rawWaters.push({ ...w, district: distCode });
    }
  }
}

const settlements = rawSettlements.map((s, idx) => {
  const code = resolveRegionCodeByAdmin1(s.admin1);
  return {
    id: `stl_${code}_${String(idx + 1).padStart(4, '0')}`,
    name: String(s.name || '').trim(),
    admin1: String(s.admin1 || '').trim(),
    district: String(s.district || 'cfo').trim(),
    lat: Number(Number(s.lat || 0).toFixed(4)),
    lon: Number(Number(s.lon || 0).toFixed(4))
  };
});

const waters = rawWaters.map((w, idx) => {
  const name = String(w.name || '').trim();
  const cleanName = String(w.cleanName || name.replace(/^(р\.|оз\.|вдхр\.)\s*/i, '').trim()).trim();
  const lat = Number(Number(w.lat || 0).toFixed(4));
  const lon = Number(Number(w.lon || 0).toFixed(4));
  return {
    id: `wtr_${String(idx + 1).padStart(4, '0')}`,
    name,
    cleanName,
    basin: String(w.basin || detectBasinByCoords(lat, lon) || 'volga_caspian'),
    wType: String(w.wType || 'small_river'),
    defDepth: Number(Number(w.defDepth || 2.0).toFixed(1)),
    lat,
    lon,
    region: String(w.region || cleanName)
  };
});

const regionMap = new Map();
for (const s of settlements) {
  const code = resolveRegionCodeByAdmin1(s.admin1);
  if (!regionMap.has(s.admin1)) {
    regionMap.set(s.admin1, {
      code,
      name: s.admin1,
      admin1: s.admin1,
      district: s.district,
      centerLat: s.lat,
      centerLon: s.lon,
      settlementsCount: 0,
      watersCount: 0
    });
  }
  const r = regionMap.get(s.admin1);
  r.settlementsCount += 1;
}

// Привязываем каждый водоём к ближайшему населённому пункту для подсчёта watersCount по субъектам РФ
for (const w of waters) {
  let bestAdmin1 = '';
  let bestDist = Infinity;
  for (const s of settlements) {
    const d = calcHaversineKm(w.lat, w.lon, s.lat, s.lon);
    if (d < bestDist) {
      bestDist = d;
      bestAdmin1 = s.admin1;
    }
  }
  if (bestAdmin1 && regionMap.has(bestAdmin1)) {
    regionMap.get(bestAdmin1).watersCount += 1;
  }
}

const regions = Array.from(regionMap.values())
  .map(r => ({
    code: r.code,
    name: r.name,
    admin1: r.admin1,
    district: r.district,
    basin: detectBasinByCoords(r.centerLat, r.centerLon) || 'volga_caspian',
    centerLat: r.centerLat,
    centerLon: r.centerLon,
    settlementsCount: r.settlementsCount,
    watersCount: r.watersCount
  }))
  .sort((a, b) => a.code.localeCompare(b.code, 'ru'));

function extractMinCm(sizeInfo = '') {
  const m = String(sizeInfo || '').match(/(\d{2,3})\s*[–-]\s*(\d{2,3})\s*см/i);
  if (m) return Number(m[1]);
  const m2 = String(sizeInfo || '').match(/(\d{2,3})\s*см/i);
  return m2 ? Number(m2[1]) : 20;
}

function extractMaxKg(sizeInfo = '') {
  const matches = [...String(sizeInfo || '').matchAll(/(\d+(?:\.\d+)?)\s*\+?\s*кг/gi)];
  if (matches.length > 0) {
    const nums = matches.map(x => Number(x[1])).filter(Number.isFinite);
    if (nums.length > 0) return Math.max(...nums);
  }
  return 2.0;
}

const species = (Array.isArray(FISH_DB) ? FISH_DB : []).map(f => ({
  id: String(f.id || ''),
  name: String(f.name || ''),
  sci: String(f.latin || ''),
  family: String(f.family || ''),
  habitat: String(f.habitat || 'fresh'),
  legal: String(f.legal || 'free'),
  minCm: extractMinCm(f.sizeInfo),
  maxKg: extractMaxKg(f.sizeInfo),
  optTemp: Array.isArray(f.tWaterOpt) ? f.tWaterOpt : [8, 16],
  optPress: Number(f.optPress || 756),
  depthRange: Array.isArray(f.depthOpt) ? f.depthOpt : [0.5, 4.0],
  basins: Array.isArray(f.basins) ? f.basins : [],
  waters: Array.isArray(f.waters) ? f.waters : [],
  gear: String(f.topGear || ''),
  bait: String(f.feedBase || ''),
  win: String(f.feedMode || 'crepuscular'),
  spawn: Array.isArray(f.spawnMonth) ? f.spawnMonth : [],
  calendar: Array.isArray(f.monthActivity) ? f.monthActivity : [],
  bio: {
    group: String(f.group || 'predator'),
    type: String(f.type || 'predator'),
    scientificNameRu: String(f.scientificNameRu || f.name || ''),
    folkNamesNote: String(f.folkNamesNote || ''),
    tMinStop: Number(f.tMinStop ?? 0.5),
    coldFactor: Number(f.coldFactor ?? 0.85),
    bladderSens: Number(f.bladderSens ?? 1.0),
    depthMax: Number(f.depthMax ?? 10),
    banMonths: String(f.banMonths || ''),
    baseAdvice: String(f.baseAdvice || ''),
    sizeInfo: String(f.sizeInfo || ''),
    idTraits: String(f.idTraits || ''),
    handlingAdvice: String(f.handlingAdvice || '').replace(/<[^>]+>/g, '').trim(),
    aliases: String(f.aliases || '')
  }
}));

const fullDatabase = {
  schema: 'KlevProD1Database_v1',
  version: '2.9.2-r285',
  generatedAt: new Date().toISOString(),
  counts: {
    regions: regions.length,
    settlements: settlements.length,
    waters: waters.length,
    species: species.length
  },
  basins: BASIN_CONFIGS,
  regions,
  settlements,
  waters,
  species
};

const outPath = path.join(ROOT, 'data', 'KLEV_PRO_D1_DATABASE_FULL.json');
fs.writeFileSync(outPath, JSON.stringify(fullDatabase, null, 2), 'utf8');

console.log(
  `[build-d1-seed] Built ${outPath}: regions=${regions.length}, settlements=${settlements.length}, waters=${waters.length}, species=${species.length} (${(Buffer.byteLength(JSON.stringify(fullDatabase, null, 2), 'utf8') / 1024).toFixed(1)} KB)`
);
