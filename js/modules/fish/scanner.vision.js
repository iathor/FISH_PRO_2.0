/**
 * @file scanner.vision.js
 * @description Чистая математика оценки веса, извлечение визуальных признаков фото (dHash/JPEG) и парсинг ответов ИИ-определителя рыбы.
 */
import { store } from '../../core/store.js?v=2.9.2-r286';
import { FISH_DB, getLocalizedFishDisplayName } from '../../data/species.js?v=2.9.2-r286';

/**
 * Коэффициент упитанности Фултона (k) по видам рыб для расчёта веса по длине:
 * W (кг) = (k * L_см^3) / 100000
 */
export const FULTON_CONDITION_K = {
  pike: 0.85,
  amur_pike: 0.86,
  taimen: 0.96,
  lenok: 1.12,
  salmon: 1.15,
  trout: 1.18,
  char: 1.05,
  nelma: 0.98,
  muksun: 1.35,
  chir: 1.42,
  peled: 1.38,
  pizhyan: 1.25,
  whitefish: 1.25,
  tugun: 1.02,
  grayling: 1.08,
  baikal_grayling: 1.10,
  perch: 1.45,
  zander: 0.98,
  burbot: 0.78,
  dace: 1.18,
  roach: 1.42,
  ide: 1.52,
  chub: 1.38,
  bream: 1.75,
  crucian: 1.95,
  carp: 1.88,
  tench: 1.78,
  catfish: 0.76,
  sterlet: 0.68,
  siberian_sturgeon: 0.72,
  flounder: 1.45,
  plaice: 1.45,
  halibut: 1.35
};
export function estimateWeightByLengthAndSpecies(fishId, lengthCm) {
  const L = Math.max(2, Math.min(230, Number(lengthCm) || 25));
  let k = FULTON_CONDITION_K[fishId] || 1.25;
  // Аллометрическая поправка для крупных и трофейных экземпляров северных рек (W ~ L^3.18):
  // у трофейной щуки, тайменя, судака, нельмы и сазана старше 7–10 лет обхват тела растёт быстрее длины
  if (L >= 75 && ['pike', 'amur_pike', 'taimen', 'zander', 'nelma', 'catfish', 'carp', 'salmon'].includes(fishId)) {
    const trophyBoost = 1 + Math.min(0.38, ((L - 70) / 100) * 0.36);
    k = k * trophyBoost;
  } else if (L <= 11 && ['gudgeon', 'dace', 'bleak', 'tugun', 'smelt', 'loach'].includes(fishId)) {
    k = Math.min(k, 0.95);
  }
  const rawKg = (k * Math.pow(L, 3)) / 100000;
  if (rawKg < 0.05) {
    return Math.max(0.001, Math.round(rawKg * 1000) / 1000);
  }
  return Math.max(0.01, Math.round(rawKg * 100) / 100);
}
export function formatWeightHuman(weightKg) {
  const w = Number(weightKg) || 0;
  if (w <= 0) return '~100 г';
  if (w < 0.1) {
    const grams = Math.max(1, Math.round(w * 1000));
    return `~${grams} г (${w} кг)`;
  }
  if (w < 1.0) {
    const grams = Math.round(w * 100) * 10;
    return `~${grams} г (${w.toFixed(2)} кг)`;
  }
  return `~${w.toFixed(2)} кг`;
}
export function getDefaultTypicalLengthCm(fishId) {
  const map = {
    pike: 52, taimen: 85, lenok: 45, dace: 19, roach: 21, perch: 24,
    zander: 48, burbot: 50, peled: 32, chir: 44, pizhyan: 36, muksun: 46,
    nelma: 65, grayling: 30, ide: 36, bream: 38, crucian: 22, carp: 52,
    catfish: 85, trout: 38, salmon: 68, tugun: 15, smelt: 18, ruffe: 13,
    flounder: 28, plaice: 30, halibut: 65
  };
  return map[fishId] || 28;
}
/**
 * Явно запрашивает разрешения на Камеру и Фото у Android-контейнера (APK) или браузера
 */
export function requestAppCameraAndPhotoAccess() {
  try {
    if (typeof window !== 'undefined' && window.AndroidBridge && typeof window.AndroidBridge.requestCameraAndPhotoPermissions === 'function') {
      window.AndroidBridge.requestCameraAndPhotoPermissions();
      return true;
    }
  } catch (e) {}
  return false;
}
/**
 * Вычисляет расстояние Хэмминга между двумя 16-символьными hex-строками (64 бита)
 */
export function hammingDistanceHex64(h1, h2) {
  const a = String(h1 || '').replace(/^dh_/, '').padStart(16, '0');
  const b = String(h2 || '').replace(/^dh_/, '').padStart(16, '0');
  let dist = 0;
  for (let i = 0; i < 16; i++) {
    let xor = (parseInt(a[i], 16) ^ parseInt(b[i], 16)) & 0xf;
    while (xor > 0) {
      dist += xor & 1;
      xor >>= 1;
    }
  }
  return dist;
}
/**
 * Подготавливает полный снимок (без обрезки рамками) в чёткий JPEG до 960px и считает dHash для кэша одинаковых фото
 */
export async function extractPhotoVisualFeatures(imgSrc) {
  const stripB64Prefix = (str) => {
    const s = String(str || "");
    return s.includes(",") ? s.split(",")[1] : s;
  };
  if (typeof document === "undefined" || typeof Image === "undefined") {
    const pure = stripB64Prefix(imgSrc);
    return {
      dhash: "0000000000000000",
      roiDhash: "0000000000000000",
      thumbDataUrl: imgSrc,
      roiDataUrl: imgSrc,
      apiDataUrl: imgSrc,
      pureB64: pure
    };
  }
  return new Promise((resolve) => {
    try {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        try {
          const w = img.naturalWidth || img.width || 640;
          const h = img.naturalHeight || img.height || 480;
          let dhash = "0000000000000000";
          const c98 = document.createElement("canvas");
          c98.width = 9;
          c98.height = 8;
          const ctx98 = c98.getContext("2d");
          if (ctx98) {
            ctx98.drawImage(img, 0, 0, w, h, 0, 0, 9, 8);
            const p98 = ctx98.getImageData(0, 0, 9, 8).data;
            let bits = "";
            for (let y = 0; y < 8; y++) {
              for (let x = 0; x < 8; x++) {
                const i1 = (y * 9 + x) * 4;
                const i2 = (y * 9 + x + 1) * 4;
                const g1 = p98[i1] * 0.299 + p98[i1 + 1] * 0.587 + p98[i1 + 2] * 0.114;
                const g2 = p98[i2] * 0.299 + p98[i2 + 1] * 0.587 + p98[i2 + 2] * 0.114;
                bits += g1 < g2 ? "1" : "0";
              }
            }
            const h1 = parseInt(bits.slice(0, 32), 2).toString(16).padStart(8, "0");
            const h2 = parseInt(bits.slice(32, 64), 2).toString(16).padStart(8, "0");
            dhash = h1 + h2;
          }
          c98.width = 0; c98.height = 0;
          // 1. Чёткое превью для отображения на экране (до 960px, качество 0.85)
          const maxSidePreview = 960;
          const scalePreview = Math.min(1, maxSidePreview / Math.max(w, h));
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(80, Math.round(w * scalePreview));
          canvas.height = Math.max(80, Math.round(h * scalePreview));
          const ctxT = canvas.getContext("2d");
          let thumbDataUrl = imgSrc;
          if (ctxT) {
            ctxT.drawImage(img, 0, 0, canvas.width, canvas.height);
            thumbDataUrl = canvas.toDataURL("image/jpeg", 0.85);
          }
          canvas.width = 0; canvas.height = 0;
          // 2. Компактный пакет для передачи через Cloudflare Worker (строго < 44 КБ в Base64, чтобы весь POST-запрос был < 64 КБ и стабильно проходил по мобильной сети 4G)
          let apiDataUrl = thumbDataUrl;
          let pureB64 = stripB64Prefix(apiDataUrl);
          const compressionSteps = [
            { maxSide: 680, quality: 0.72 },
            { maxSide: 580, quality: 0.64 },
            { maxSide: 500, quality: 0.56 },
            { maxSide: 420, quality: 0.50 }
          ];
          for (const step of compressionSteps) {
            if (pureB64.length <= 42000) break;
            const sc = Math.min(1, step.maxSide / Math.max(w, h));
            const cApi = document.createElement("canvas");
            cApi.width = Math.max(64, Math.round(w * sc));
            cApi.height = Math.max(64, Math.round(h * sc));
            const ctxA = cApi.getContext("2d");
            if (ctxA) {
              ctxA.drawImage(img, 0, 0, cApi.width, cApi.height);
              apiDataUrl = cApi.toDataURL("image/jpeg", step.quality);
              pureB64 = stripB64Prefix(apiDataUrl);
            }
            cApi.width = 0; cApi.height = 0;
          }
          let relayB64 = pureB64;
          const relaySteps = [
            { maxSide: 320, quality: 0.48 },
            { maxSide: 260, quality: 0.44 },
            { maxSide: 220, quality: 0.40 }
          ];
          for (const st of relaySteps) {
            if (relayB64.length <= 11200) break;
            const scR = Math.min(1, st.maxSide / Math.max(w, h));
            const cRel = document.createElement("canvas");
            cRel.width = Math.max(64, Math.round(w * scR));
            cRel.height = Math.max(64, Math.round(h * scR));
            const ctxR = cRel.getContext("2d");
            if (ctxR) {
              ctxR.drawImage(img, 0, 0, cRel.width, cRel.height);
              relayB64 = stripB64Prefix(cRel.toDataURL("image/jpeg", st.quality));
            }
            cRel.width = 0; cRel.height = 0;
          }
          // Сверхкомпактный кадр microB64 (<= 1750 символов) для одиночного E2E GET-пакета (работает даже без чанков!)
          let microB64 = relayB64;
          const microSteps = [
            { maxSide: 140, quality: 0.38 },
            { maxSide: 112, quality: 0.34 },
            { maxSide: 96, quality: 0.30 }
          ];
          for (const mst of microSteps) {
            if (microB64.length <= 1750) break;
            const scM = Math.min(1, mst.maxSide / Math.max(w, h));
            const cMic = document.createElement("canvas");
            cMic.width = Math.max(48, Math.round(w * scM));
            cMic.height = Math.max(48, Math.round(h * scM));
            const ctxM = cMic.getContext("2d");
            if (ctxM) {
              ctxM.drawImage(img, 0, 0, cMic.width, cMic.height);
              microB64 = stripB64Prefix(cMic.toDataURL("image/jpeg", mst.quality));
            }
            cMic.width = 0; cMic.height = 0;
          }
          resolve({
            dhash,
            roiDhash: dhash,
            thumbDataUrl,
            roiDataUrl: thumbDataUrl,
            apiDataUrl,
            pureB64,
            relayB64,
            microB64
          });
        } catch (e) {
          const pure = stripB64Prefix(imgSrc);
          resolve({
            dhash: "0000000000000000",
            roiDhash: "0000000000000000",
            thumbDataUrl: imgSrc,
            roiDataUrl: imgSrc,
            apiDataUrl: imgSrc,
            pureB64: pure
          });
        }
      };
      img.onerror = () => {
        const pure = stripB64Prefix(imgSrc);
        resolve({
          dhash: "0000000000000000",
          roiDhash: "0000000000000000",
          thumbDataUrl: imgSrc,
          roiDataUrl: imgSrc,
          apiDataUrl: imgSrc,
          pureB64: pure
        });
      };
      img.src = imgSrc;
    } catch (err) {
      const pure = stripB64Prefix(imgSrc);
      resolve({
        dhash: "0000000000000000",
        roiDhash: "0000000000000000",
        thumbDataUrl: imgSrc,
        roiDataUrl: imgSrc,
        apiDataUrl: imgSrc,
        pureB64: pure
      });
    }
  });
}

/**
 * Словарь синонимов, народных названий и корней для 100% сопоставления ответа Gemini с карточками FISH_DB
 */
export const SPECIES_KEYWORD_RULES = [
  { id: "amur_pike", rx: /амурская щук|reichertii/i },
  { id: "pike", rx: /щук|щурогай|травянк|esox lucius/i },
  { id: "chinese_perch", rx: /ауха|китайский окун|мандаринк|siniperca/i },
  { id: "sea_bass", rx: /смарид|морской окун|клювач|spicara|sebastes/i },
  { id: "perch", rx: /окун|матросик|горбач|perca fluviatilis/i },
  { id: "volga_zander", rx: /берш|волжский судак|подсулок|sander volgensis/i },
  { id: "zander", rx: /судак|клыкаст|напильник|сула|sander lucioperca/i },
  { id: "buffalo", rx: /буффало|большерот|ictiobus/i },
  { id: "sea_bream", rx: /ласкир|морской карас|дорадо|зубарик|diplodus|sparus/i },
  { id: "crucian", rx: /карас|душман|гибрид|carassius/i },
  { id: "ruffe", rx: /ёрш|ерш|бирючок|носар|gymnocephalus/i },
  { id: "rotan", rx: /ротан|головешк|perccottus/i },
  { id: "goby", rx: /бычок|бычки|мартовик|кругляк|neogobius|ponticola|mesogobius/i },
  { id: "taran", rx: /тарань|таранк|heckelii/i },
  { id: "vobla", rx: /вобла|каспийская вобл|rutilus caspicus/i },
  { id: "kutum", rx: /кутум|вырезуб|rutilus frisii/i },
  { id: "roach", rx: /плотв|сорог|сорожк|серушк|rutilus rutilus|rutilus lacustris/i },
  { id: "dace", rx: /елец|ельчик|мохтик|мофтик|мегдым|чебак|leuciscus leuciscus|leuciscus baicalensis|leuciscus waleckii/i },
  { id: "ide", rx: /язь|подъязок|leuciscus idus/i },
  { id: "chub", rx: /голавл|лобаст|squalius|cephalus/i },
  { id: "rudd", rx: /красноперк|краснопёрк|scardinius/i },
  { id: "asp", rx: /жерех|шереспер|шереспёр|белизн|aspius/i },
  { id: "white_bream", rx: /густер|тарашк|забар|bjoerkna/i },
  { id: "sopa", rx: /белоглазк|сопа|клепец|ballerus sapa/i },
  { id: "blue_bream", rx: /синец|синюх|ballerus ballerus/i },
  { id: "parabramis", rx: /белый амурский лещ|черный лещ|амурский лещ|parabramis|megalobrama/i },
  { id: "bream", rx: /лещ|подлещик|фанерк|лаврушк|донской чебак|abramis brama/i },
  { id: "grass_carp", rx: /белый амур|ctenopharyngodon/i },
  { id: "black_carp", rx: /черный амур|чёрный амур|mylopharyngodon/i },
  { id: "silver_carp", rx: /толстолоб|hypophthalmichthys/i },
  { id: "carp", rx: /карп|сазан|cyprinus/i },
  { id: "tench", rx: /линь|линёк|tinca/i },
  { id: "shemaya", rx: /шемая|шамая|шемайк|chalcoides|leobergi/i },
  { id: "bleak", rx: /уклейк|уклея|себел|шеклея|верховодк|верховк|овсянк|alburnus alburnus|leucaspius/i },
  { id: "gudgeon", rx: /пескар|бубыр|gobio/i },
  { id: "chekhon", rx: /чехон|сабля|чеша|pelecus/i },
  { id: "undermouth", rx: /подуст|чернобрюшк|chondrostoma/i },
  { id: "vimba", rx: /рыбец|сырть|vimba/i },
  { id: "barbel", rx: /усач|марен|мирон|barbus/i },
  { id: "sky_gazer", rx: /верхогляд|chanodichthys/i },
  { id: "yellowcheek", rx: /желтощек|желтощёк|elopichthys/i },
  { id: "tarpon_carp", rx: /конь-губар|конь губар|пестрый конь|пёстрый конь|троегуб|hemibarbus|opsariichthys/i },
  { id: "loach", rx: /вьюн|щиповк|голец усат|misgurnus|cobitis/i },
  { id: "burbot", rx: /налим|менёк|мень|lota lota/i },
  { id: "amur_catfish", rx: /амурский сом|дальневосточный сом|silurus asotus|parasilurus/i },
  { id: "channel_catfish", rx: /канальный сом|ictalurus/i },
  { id: "catfish", rx: /сом обыкновен|европейский сом|\bсом\b|сомён|silurus glanis/i },
  { id: "taimen", rx: /таймен|чевиц|hucho|parahucho/i },
  { id: "lenok", rx: /ленок|линок|лимба|ускуч|brachymystax/i },
  { id: "baikal_grayling", rx: /байкальский хариус|baicalensis|brevipinnis/i },
  { id: "grayling", rx: /хариус|харюз|thymallus/i },
  { id: "rainbow_trout", rx: /радужная форел|микиж|mykiss|parasalmo/i },
  { id: "brown_trout", rx: /ручьевая форел|пеструшк|fario/i },
  { id: "trout", rx: /кумж|озерная форел|озёрная форел|черноморский лосос|каспийский лосос|salmo trutta/i },
  { id: "salmon", rx: /сёмг|семг|атлантический лосос|балтийский лосос|озерный лосос|salmo salar/i },
  { id: "dolly_varden", rx: /мальм|кундж|malma|leucomaenis/i },
  { id: "char", rx: /арктический голец|палия|\bголец\b|salvelinus alpinus|salvelinus lepechini/i },
  { id: "pink_salmon", rx: /горбуш|gorbuscha/i },
  { id: "chum_salmon", rx: /кета|кеты|oncorhynchus keta/i },
  { id: "sockeye_salmon", rx: /нерк|красниц|кокани|nerka/i },
  { id: "coho_salmon", rx: /кижуч|kisutch/i },
  { id: "chinook_salmon", rx: /чавыч|tshawytscha/i },
  { id: "cherry_salmon", rx: /сима|масу|masou/i },
  { id: "nelma", rx: /нельма|stenodus leucichthys nelma/i },
  { id: "white_salmon", rx: /белорыбиц|stenodus leucichthys leucichthys/i },
  { id: "muksun", rx: /муксун|колодк|muksun/i },
  { id: "chir", rx: /чир|щокур|щекур|щeкур|coregonus nasus/i },
  { id: "peled", rx: /пеляд|сырок|сырочек|coregonus peled/i },
  { id: "pizhyan", rx: /пыжьян|сибирский сиг|полкур|pidschian/i },
  { id: "broad_whitefish", rx: /лудог|валаамк|широколобик|widegreni/i },
  { id: "whitefish", rx: /сиг обыкновен|\bсиг\b|coregonus lavaretus/i },
  { id: "omul_arctic", rx: /арктический омул|морской омул|autumnalis/i },
  { id: "omul", rx: /омул|байкальский омул|migratorius/i },
  { id: "cisco", rx: /сибирская ряпушк|зельдь|саурей|туруханк|sardinella/i },
  { id: "vendace", rx: /ряпушк|рипус|килец|переславская сельд|albula/i },
  { id: "tugun", rx: /тугун|сосьвинская сельд|манерк|coregonus tugun/i },
  { id: "valek", rx: /валёк|валек|конёк|cylindraceum|prosopium/i },
  { id: "smelt", rx: /корюшк|зубар|снеток|малоротк|писуч|osmerus|hypomesus/i },
  { id: "capelin", rx: /мойв|уёк|уек|mallotus/i },
  { id: "saffron_cod", rx: /сайк|полярная тресочк|boreogadus saida/i },
  { id: "navaga", rx: /наваг|вахня|eleginus|gracilis/i },
  { id: "cod", rx: /треск|скрей|пертуй|gadus morhua/i },
  { id: "haddock", rx: /пикш|melanogrammus/i },
  { id: "saithe", rx: /сайд|pollachius/i },
  { id: "walleye_pollock", rx: /минтай|chalcogrammus|theragra/i },
  { id: "wolffish", rx: /зубатк|anarhichas/i },
  { id: "greenling", rx: /терпуг|зайчик морской|pleurogrammus|hexagrammos/i },
  { id: "herring", rx: /сельдь|селедк|селёдк|салак|беломорк|пузанок|черноспинк|clupea|alosa/i },
  { id: "mackerel", rx: /скумбр|макрел|scomber/i },
  { id: "horse_mackerel", rx: /ставрид|trachurus/i },
  { id: "bluefish", rx: /луфар|pomatomus/i },
  { id: "mullet", rx: /кефал|лобан|сингил|остронос|пеленгас|пиленгас|чуларк|mugil|planiliza|liza/i },
  { id: "red_mullet", rx: /барабул|султанк|mullus/i },
  { id: "garfish", rx: /сарган|belone/i },
  { id: "scorpionfish", rx: /скорпен|морской ёрш|морской ерш|scorpaena/i },
  { id: "wrasse", rx: /зеленушк|рулен|губан|symphodus/i },
  { id: "turbot", rx: /калкан|тюрбо|scophthalmus/i },
  { id: "starry_flounder", rx: /звездчатая камбал|звёздчатая камбал|stellatus/i },
  { id: "plaice", rx: /морская камбал|ершоватк|лиманд|platessa|limanda/i },
  { id: "flounder", rx: /речная камбал|глосс|камбал|platichthys/i },
  { id: "halibut", rx: /палтус|hippoglossus|reinhardtius/i },
  { id: "sand_eel", rx: /песчанк|ammodytes/i },
  { id: "anglerfish", rx: /удильщик|морской чёрт|морской черт|lophius/i },
  { id: "eel", rx: /угор|речной угор|anguilla/i },
  { id: "sterlet", rx: /стерляд|чечуг|ruthenus/i },
  { id: "stellate_sturgeon", rx: /севрюг|stellatus/i },
  { id: "beluga", rx: /белуг|huso huso/i },
  { id: "kaluga", rx: /калуг|dauricus/i },
  { id: "siberian_sturgeon", rx: /сибирский осётр|сибирский осетр|кострюк|карыш|baerii/i },
  { id: "russian_sturgeon", rx: /русский осётр|русский осетр|\bосётр\b|\bосетр\b|gueldenstaedtii/i },
  { id: "paddlefish", rx: /веслонос|polyodon/i },
  { id: "snakehead", rx: /змееголов|channa/i },
  { id: "tilapia", rx: /тиляп|тилап|oreochromis/i },
  { id: "king_crab", rx: /камчатский краб|королевский краб|paralithodes/i },
  { id: "crab", rx: /краб|стригун|волосатик|eriphia|chionoecetes|cancer/i },
  { id: "crayfish", rx: /речной рак|узкопалый рак|широкопалый рак|\bрак\b|astacus|pontastacus/i }
];

export function matchSpeciesInAtlas(fishNameRu = "", fishNameLat = "", fullText = "") {
  const directById = FISH_DB.find(f => f.id === String(fishNameRu || "").trim().toLowerCase());
  if (directById) return directById;
  const primaryStr = `${fishNameRu || ""} ${fishNameLat || ""}`.toLowerCase().replace(/ё/g, "е").trim();
  const secondaryStr = String(fullText || "").toLowerCase().replace(/ё/g, "е");
  for (const f of FISH_DB) {
    const fn = f.name.toLowerCase().replace(/ё/g, "е");
    const fnShort = fn.split("(")[0].trim();
    const fl = (f.latin || "").toLowerCase();
    if (primaryStr && ((fnShort.length >= 3 && primaryStr.includes(fnShort)) || (fl.length >= 5 && primaryStr.includes(fl)))) {
      return f;
    }
  }
  if (primaryStr) {
    for (const rule of SPECIES_KEYWORD_RULES) {
      if (rule.rx.test(primaryStr)) {
        const found = FISH_DB.find(f => f.id === rule.id);
        if (found) return found;
      }
    }
  }
  if (secondaryStr) {
    const cleanedSecondary = secondaryStr.replace(/(?:исключает|не\s+является|отличается\s+от|против)[^.,;\n]*/g, "");
    for (const rule of SPECIES_KEYWORD_RULES) {
      if (rule.rx.test(cleanedSecondary)) {
        const found = FISH_DB.find(f => f.id === rule.id);
        if (found) return found;
      }
    }
  }
  return null;
}

/**
 * Разбирает ответ Gemini (как JSON, так и свободный текст)
 */
export function parseGeminiFishResponse(rawText = "") {
  const txt = String(rawText || "").trim();
  if (!txt) return null;
  const cleanJsonCandidate = txt.replace(/```json/gi, "").replace(/```/g, "").trim();
  const b0 = cleanJsonCandidate.indexOf("{");
  const b1 = cleanJsonCandidate.lastIndexOf("}");
  let obj = null;
  if (b0 !== -1 && b1 > b0) {
    try {
      obj = JSON.parse(cleanJsonCandidate.slice(b0, b1 + 1));
    } catch (e) {}
  }
  if (!obj && b0 !== -1) {
    const sub = cleanJsonCandidate.slice(b0);
    const exStr = (k) => {
      const m = sub.match(new RegExp(`"${k}"\\s*:\\s*"([^"]*)"`, "i"));
      return m ? m[1] : "";
    };
    const exNum = (k) => {
      const m = sub.match(new RegExp(`"${k}"\\s*:\\s*([0-9]+(?:\\.[0-9]+)?)`, "i"));
      return m ? parseFloat(m[1]) : 0;
    };
    const fRu = exStr("fishNameRu") || exStr("species") || exStr("sceneTitle");
    if (fRu) {
      obj = {
        fishNameRu: fRu,
        fishNameLat: exStr("fishNameLat") || exStr("latin"),
        confidence: exNum("confidence") || 95,
        lengthCm: exNum("lengthCm") || exNum("estimatedLengthCm"),
        weightGrams: exNum("weightGrams"),
        weightKg: exNum("weightKg"),
        sizeText: exStr("sizeText"),
        traits: exStr("traits") || exStr("reason"),
        fullText: exStr("fullText") || exStr("details") || exStr("traits")
      };
    }
  }
  if (obj && typeof obj === "object") {
    const topFromMatches = Array.isArray(obj.matches) && obj.matches.length > 0 ? obj.matches[0] : null;
    const rawNameRu = String(obj.fishNameRu || obj.species || obj.fishName || topFromMatches?.fishNameRu || topFromMatches?.fishId || obj.sceneTitle || "").trim();
    const rawNameLat = String(obj.fishNameLat || obj.latin || topFromMatches?.fishNameLat || "").trim();
    const traits = String(obj.traits || topFromMatches?.reason || obj.morphNote || "").trim();
    const fullText = String(obj.fullText || obj.details || obj.description || obj.sceneTitle || traits || "").trim();
    const matchedFish = matchSpeciesInAtlas(rawNameRu, rawNameLat, `${traits} ${fullText}`)
      || (topFromMatches?.fishId ? FISH_DB.find(f => f.id === topFromMatches.fishId) : null);
    if (matchedFish || rawNameRu) {
      const fish = matchedFish || {
        id: "crucian",
        name: rawNameRu || "Рыба распознана ИИ",
        latin: rawNameLat || "",
        legal: "allowed",
        idTraits: traits,
        sizeInfo: obj.sizeText || ""
      };
      let lenCm = Number(obj.lengthCm || obj.estimatedLengthCm || topFromMatches?.estimatedLengthCm) || 0;
      if (lenCm <= 0) {
        const mLen = `${obj.lengthCm || ""} ${obj.sizeText || ""} ${fullText}`.match(/(\d+(?:[.,]\d+)?)\s*(?:[–-]\s*(\d+(?:[.,]\d+)?))?\s*см/i);
        if (mLen) {
          const v1 = parseFloat(mLen[1].replace(",", "."));
          const v2 = mLen[2] ? parseFloat(mLen[2].replace(",", ".")) : v1;
          lenCm = Math.round(((v1 + v2) / 2) * 10) / 10;
        }
      }
      if (lenCm <= 0) lenCm = getDefaultTypicalLengthCm(fish.id);
      let weightKg = 0;
      if (Number(obj.weightKg) > 0) {
        weightKg = Number(obj.weightKg);
      } else if (Number(obj.weightGrams) > 0) {
        weightKg = Number(obj.weightGrams) / 1000;
      } else if (Number(topFromMatches?.estimatedWeightKg) > 0) {
        weightKg = Number(topFromMatches.estimatedWeightKg);
      } else {
        const searchStr = `${obj.weightGrams || ""} ${obj.weightKg || ""} ${obj.sizeText || ""} ${fullText}`;
        const mGrams = searchStr.match(/(\d+(?:[.,]\d+)?)\s*(?:[–-]\s*(\d+(?:[.,]\d+)?))?\s*(?:г|гр|грамм[а-я]*)(?![а-я])/i);
        const mKg = searchStr.match(/(\d+(?:[.,]\d+)?)\s*(?:[–-]\s*(\d+(?:[.,]\d+)?))?\s*кг/i);
        if (mGrams) {
          const g1 = parseFloat(mGrams[1].replace(",", "."));
          const g2 = mGrams[2] ? parseFloat(mGrams[2].replace(",", ".")) : g1;
          weightKg = Math.round(((g1 + g2) / 2)) / 1000;
        } else if (mKg) {
          const k1 = parseFloat(mKg[1].replace(",", "."));
          const k2 = mKg[2] ? parseFloat(mKg[2].replace(",", ".")) : k1;
          weightKg = Math.round(((k1 + k2) / 2) * 100) / 100;
        } else {
          weightKg = estimateWeightByLengthAndSpecies(fish.id, lenCm);
        }
      }
      const conf = Math.max(50, Math.min(99, Math.round(Number(obj.confidence || topFromMatches?.confidence) || 95)));
      const curSt = store.getState() || {};
      const localizedFishName = getLocalizedFishDisplayName(fish, curSt.basinCode, curSt.locAdmin1, curSt.lat, curSt.lon);
      const displayTitle = (fish.id === 'roach' || fish.id === 'vobla' || fish.id === 'taran' || fish.id === 'dace' || fish.id === 'peled' || fish.id === 'chir' || fish.id === 'pizhyan')
        ? localizedFishName
        : (rawNameRu && !FISH_DB.some(f => f.id === rawNameRu) && !/вобл/i.test(rawNameRu) ? rawNameRu : localizedFishName);
      const displayLatin = rawNameLat || fish.latin || "";
      const sizeText = String(obj.sizeText || `Длина: ~${lenCm} см • Вес: ${formatWeightHuman(weightKg)}`).trim();
      const rawDetected = Array.isArray(obj.detectedFish)
        ? obj.detectedFish
        : (Array.isArray(obj.otherFish) ? obj.otherFish : (Array.isArray(obj.species) ? obj.species : []));
      const isMultipleFish = Boolean(
        obj.isMultipleFish ||
        Number(obj.fishCount) > 1 ||
        rawDetected.length > 1 ||
        /несколько\s+рыб|на\s+фото\s+\d+\s+рыб|соседн[иея]\s+рыб|рядом\s+леж/i.test(`${fullText} ${traits}`)
      );

      const primaryItem = {
        fishId: fish.id,
        fish,
        displayTitle,
        displayLatin,
        positionLabel: String(obj.positionLabel || (isMultipleFish ? "по центру (основная)" : "")).trim(),
        isRedBook: fish.legal === "redbook",
        confidence: conf,
        reason: traits || fullText || fish.idTraits || "Определено нейросетью по внешним морфологическим признакам",
        fullAnalysisText: fullText || traits,
        sizeSummaryText: sizeText,
        estimatedLengthCm: lenCm,
        estimatedWeightKg: weightKg,
        isFromMultiFishPhoto: true
      };

      const detectedFishItems = [primaryItem];
      for (const det of rawDetected.slice(0, 6)) {
        if (!det || typeof det !== "object") continue;
        const detNameRu = String(det.fishNameRu || det.name || det.species || "").trim();
        const detNameLat = String(det.fishNameLat || det.latin || "").trim();
        const detTraits = String(det.traits || det.reason || det.description || "").trim();
        const detPos = String(det.positionLabel || det.position || "соседняя на фото").trim();
        if (!detNameRu) continue;
        const detMatched = matchSpeciesInAtlas(detNameRu, detNameLat, detTraits) || fish;
        let detLen = Number(det.lengthCm || det.estimatedLengthCm) || 0;
        if (detLen <= 0 && det.sizeText) {
          const mL = String(det.sizeText).match(/(\d+(?:[.,]\d+)?)\s*см/i);
          if (mL) detLen = parseFloat(mL[1].replace(",", "."));
        }
        if (detLen <= 0) detLen = getDefaultTypicalLengthCm(detMatched.id);
        let detWKg = 0;
        if (Number(det.weightKg) > 0) detWKg = Number(det.weightKg);
        else if (Number(det.weightGrams) > 0) detWKg = Number(det.weightGrams) / 1000;
        else detWKg = estimateWeightByLengthAndSpecies(detMatched.id, detLen);
        const detTitle = detNameRu && !FISH_DB.some(f => f.id === detNameRu) ? detNameRu : detMatched.name;
        const isDuplicateOfPrimary = (
          detectedFishItems.length === 1 &&
          (detMatched.id === primaryItem.fishId || detTitle.toLowerCase() === primaryItem.displayTitle.toLowerCase()) &&
          Math.abs(detLen - primaryItem.estimatedLengthCm) <= 3
        );
        if (isDuplicateOfPrimary) {
          if (detPos && !primaryItem.positionLabel) primaryItem.positionLabel = detPos;
          continue;
        }
        const detSizeText = String(det.sizeText || `Длина: ~${detLen} см • Вес: ${formatWeightHuman(detWKg)}`).trim();
        detectedFishItems.push({
          fishId: detMatched.id,
          fish: detMatched,
          displayTitle: detTitle,
          displayLatin: detNameLat || detMatched.latin || "",
          positionLabel: detPos,
          isRedBook: detMatched.legal === "redbook",
          confidence: Math.max(70, Math.min(98, Math.round(Number(det.confidence) || 92))),
          reason: detTraits || detMatched.idTraits || `Распознана на этом же снимке (${detPos})`,
          fullAnalysisText: detTraits
            ? `${detTitle} (${detPos}): ${detTraits}. Средний размер ~${detLen} см, вес ${formatWeightHuman(detWKg)}.`
            : `${detTitle} (${detPos}): средний размер ~${detLen} см, примерный вес ${formatWeightHuman(detWKg)}.`,
          sizeSummaryText: detSizeText,
          estimatedLengthCm: detLen,
          estimatedWeightKg: detWKg,
          isFromMultiFishPhoto: true
        });
      }

      const finalIsMulti = isMultipleFish || detectedFishItems.length > 1;
      const topMatches = [...detectedFishItems];
      const altList = Array.isArray(obj.alternatives) ? obj.alternatives : (Array.isArray(obj.matches) ? obj.matches.slice(1) : []);
      for (const alt of altList.slice(0, 2)) {
        const altName = String(alt.fishNameRu || alt.fishId || "").trim();
        const altFish = matchSpeciesInAtlas(altName, alt.fishNameLat || "", alt.reason || "");
        if (altFish && !topMatches.some(m => m.fishId === altFish.id)) {
          const altLen = getDefaultTypicalLengthCm(altFish.id);
          topMatches.push({
            fishId: altFish.id,
            fish: altFish,
            displayTitle: altFish.name,
            displayLatin: altFish.latin || "",
            positionLabel: "похожий вид",
            isRedBook: altFish.legal === "redbook",
            confidence: Math.max(10, Math.min(85, Math.round(Number(alt.confidence) || 25))),
            reason: alt.reason || altFish.idTraits || "Сходный по форме тела вид",
            fullAnalysisText: alt.reason || altFish.idTraits || "",
            sizeSummaryText: `Обычно ~${altLen} см`,
            estimatedLengthCm: altLen,
            estimatedWeightKg: estimateWeightByLengthAndSpecies(altFish.id, altLen),
            isFromMultiFishPhoto: false
          });
        }
      }
      return {
        sceneTitle: displayTitle,
        sizeText,
        fullText: fullText || traits,
        estimatedLengthCm: lenCm,
        estimatedWeightKg: weightKg,
        isMultipleFish: finalIsMulti,
        fishCount: Math.max(detectedFishItems.length, Number(obj.fishCount) || 1),
        detectedFish: detectedFishItems,
        topMatches
      };
    }
  }
  const matchedFromText = matchSpeciesInAtlas("", "", txt);
  if (matchedFromText) {
    let lenCm = getDefaultTypicalLengthCm(matchedFromText.id);
    const txtWithoutHandScale = txt.replace(/(?:ширин|размер|длин)[^\n.;:]*?(?:ладон|рук|пальц|ступн|коробк)[^\n.;:]*?\d+(?:[.,]\d+)?\s*(?:[–-]\s*\d+(?:[.,]\d+)?)?\s*см/gi, "");
    const mLenCentral = txtWithoutHandScale.match(/(?:средн[а-я]*|центральн[а-я]*)[^:\n]{0,30}:?[^\d\n]{0,20}(\d+(?:[.,]\d+)?)\s*(?:[–-]\s*(\d+(?:[.,]\d+)?))?\s*см/i);
    const mLenExplicit = txtWithoutHandScale.match(/(?:длина|размер|tl)[^\d\n]{0,30}?(\d+(?:[.,]\d+)?)\s*(?:[–-]\s*(\d+(?:[.,]\d+)?))?\s*см/i);
    const mLen = mLenCentral || mLenExplicit || txtWithoutHandScale.match(/(\d+(?:[.,]\d+)?)\s*(?:[–-]\s*(\d+(?:[.,]\d+)?))?\s*см/i);
    if (mLen) {
      const v1 = parseFloat(mLen[1].replace(",", "."));
      const v2 = mLen[2] ? parseFloat(mLen[2].replace(",", ".")) : v1;
      lenCm = Math.round(((v1 + v2) / 2) * 10) / 10;
    }
    let weightKg = estimateWeightByLengthAndSpecies(matchedFromText.id, lenCm);
    const mGramsCentral = txtWithoutHandScale.match(/(?:средн[а-я]*|центральн[а-я]*)[^:\n]{0,30}:?[^\d\n]{0,20}(\d+(?:[.,]\d+)?)\s*(?:[–-]\s*(\d+(?:[.,]\d+)?))?\s*(?:г|гр|грамм[а-я]*)(?![а-я])/i);
    const mGrams = mGramsCentral || txtWithoutHandScale.match(/(\d+(?:[.,]\d+)?)\s*(?:[–-]\s*(\d+(?:[.,]\d+)?))?\s*(?:г|гр|грамм[а-я]*)(?![а-я])/i);
    const mKg = txtWithoutHandScale.match(/(\d+(?:[.,]\d+)?)\s*(?:[–-]\s*(\d+(?:[.,]\d+)?))?\s*кг/i);
    if (mGrams) {
      const g1 = parseFloat(mGrams[1].replace(",", "."));
      const g2 = mGrams[2] ? parseFloat(mGrams[2].replace(",", ".")) : g1;
      weightKg = Math.round(((g1 + g2) / 2)) / 1000;
    } else if (mKg) {
      const k1 = parseFloat(mKg[1].replace(",", "."));
      const k2 = mKg[2] ? parseFloat(mKg[2].replace(",", ".")) : k1;
      weightKg = Math.round(((k1 + k2) / 2) * 100) / 100;
    }
    const cleanTxt = txt.replace(/[*#`]/g, "").trim();
    const firstSentence = cleanTxt.split(/\n+/)[0] || matchedFromText.name;
    const sizeText = `Длина: ~${lenCm} см • Вес: ${formatWeightHuman(weightKg)}`;
    const matchItem = {
      fishId: matchedFromText.id,
      fish: matchedFromText,
      displayTitle: matchedFromText.name,
      displayLatin: matchedFromText.latin || "",
      isRedBook: matchedFromText.legal === "redbook",
      confidence: 95,
      reason: firstSentence,
      fullAnalysisText: cleanTxt,
      sizeSummaryText: sizeText,
      estimatedLengthCm: lenCm,
      estimatedWeightKg: weightKg
    };
    return {
      sceneTitle: matchedFromText.name,
      sizeText,
      fullText: cleanTxt,
      estimatedLengthCm: lenCm,
      estimatedWeightKg: weightKg,
      topMatches: [matchItem]
    };
  }
  return null;
}
