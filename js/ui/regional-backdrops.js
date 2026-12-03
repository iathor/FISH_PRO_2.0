/**
 * Двухмерный движок реальных фотографических пейзажей природы России и мира (10 макрорегионов x 10 биотопов)
 * Никаких векторных SVG-рисунков: используются реальные широкоформатные фотографии природы высокого разрешения
 * с многослойным фотореалистичным фоллбэком и плавным двухслойным кроссфейдом 900ms cubic-bezier(0.22, 1, 0.36, 1).
 * Строго изолирован: монтируется ТОЛЬКО при html[data-desktop-web="1"] или html[data-admin-contour="1"].
 */

export const MACRO_REGIONS = {
  north_arctic: {
    id: 'north_arctic',
    title: 'Русский Север и Арктика (ЯНАО, Мурманск, Архангельск, Коми, Таймыр)',
    photoUrl: 'https://images.unsplash.com/photo-1531366936337-7c912a4589a7?auto=format&fit=crop&w=1920&q=85',
    fallbackPhotoUrl: 'https://images.unsplash.com/photo-1517411032315-54ef2cb783bb?auto=format&fit=crop&w=1920&q=80',
    atmosphereOverlay: 'radial-gradient(ellipse at 50% 18%, rgba(16, 185, 129, 0.22) 0%, rgba(14, 165, 233, 0.16) 42%, rgba(4, 9, 20, 0.72) 100%)'
  },
  karelia_northwest: {
    id: 'karelia_northwest',
    title: 'Карелия и Северо-Запад (Ладога, Онега, Финский залив, Вуокса)',
    photoUrl: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1920&q=85',
    fallbackPhotoUrl: 'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1920&q=80',
    atmosphereOverlay: 'radial-gradient(ellipse at 50% 25%, rgba(56, 189, 248, 0.18) 0%, rgba(15, 23, 42, 0.68) 100%)'
  },
  central_golden_ring: {
    id: 'central_golden_ring',
    title: 'Центральная Россия и Верхняя Волга (Рыбинка, Иваньковское, Ока)',
    photoUrl: 'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1920&q=85',
    fallbackPhotoUrl: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1920&q=80',
    atmosphereOverlay: 'radial-gradient(ellipse at 50% 22%, rgba(251, 191, 36, 0.14) 0%, rgba(14, 165, 233, 0.14) 45%, rgba(6, 13, 26, 0.68) 100%)'
  },
  lower_volga_caspian: {
    id: 'lower_volga_caspian',
    title: 'Нижняя Волга, Дон и Астраханские раскаты (Ахтуба, Цимлянское, Каспий)',
    photoUrl: 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1920&q=85',
    fallbackPhotoUrl: 'https://images.unsplash.com/photo-1495616811223-4d98c6e9c869?auto=format&fit=crop&w=1920&q=80',
    atmosphereOverlay: 'radial-gradient(ellipse at 50% 28%, rgba(245, 158, 11, 0.22) 0%, rgba(14, 116, 144, 0.20) 50%, rgba(6, 12, 24, 0.70) 100%)'
  },
  caucasus_south: {
    id: 'caucasus_south',
    title: 'Кавказ, Кубань и Чёрное море (Эльбрус, Терек, форелевые реки, Сочи)',
    photoUrl: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1920&q=85',
    fallbackPhotoUrl: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1920&q=80',
    atmosphereOverlay: 'radial-gradient(ellipse at 50% 24%, rgba(56, 189, 248, 0.20) 0%, rgba(6, 13, 25, 0.68) 100%)'
  },
  ural_kama: {
    id: 'ural_kama',
    title: 'Урал и Прикамье (Кама, Чусовая, Белая, Таганай, Тургояк)',
    photoUrl: 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=1920&q=85',
    fallbackPhotoUrl: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1920&q=80',
    atmosphereOverlay: 'radial-gradient(ellipse at 50% 22%, rgba(16, 185, 129, 0.16) 0%, rgba(7, 15, 28, 0.70) 100%)'
  },
  west_siberia_ob: {
    id: 'west_siberia_ob',
    title: 'Западная Сибирь (Обь, Иртыш, Пур, Таз, Чаны, Сургутское вдхр.)',
    photoUrl: 'https://images.unsplash.com/photo-1509316975850-ff9c5deb0cd9?auto=format&fit=crop&w=1920&q=85',
    fallbackPhotoUrl: 'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1920&q=80',
    atmosphereOverlay: 'radial-gradient(ellipse at 50% 20%, rgba(56, 189, 248, 0.18) 0%, rgba(5, 12, 24, 0.70) 100%)'
  },
  altai_sayan: {
    id: 'altai_sayan',
    title: 'Алтай и Саяны (Катунь, Бия, Телецкое озеро, Верхний Енисей)',
    photoUrl: 'https://images.unsplash.com/photo-1439066615861-d1af74d74000?auto=format&fit=crop&w=1920&q=85',
    fallbackPhotoUrl: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1920&q=80',
    atmosphereOverlay: 'radial-gradient(ellipse at 50% 24%, rgba(20, 184, 166, 0.20) 0%, rgba(6, 13, 25, 0.68) 100%)'
  },
  baikal_east_siberia: {
    id: 'baikal_east_siberia',
    title: 'Байкал и Восточная Сибирь (Ангара, Селенга, Лена, Нижняя Тунгуска)',
    photoUrl: 'https://images.unsplash.com/photo-1548705085-101177834f47?auto=format&fit=crop&w=1920&q=85',
    fallbackPhotoUrl: 'https://images.unsplash.com/photo-1439066615861-d1af74d74000?auto=format&fit=crop&w=1920&q=80',
    atmosphereOverlay: 'radial-gradient(ellipse at 50% 22%, rgba(56, 189, 248, 0.24) 0%, rgba(4, 10, 22, 0.68) 100%)'
  },
  far_east_kamchatka: {
    id: 'far_east_kamchatka',
    title: 'Дальний Восток, Камчатка, Сахалин и Амур (Ханка, Охотское море)',
    photoUrl: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1920&q=85',
    fallbackPhotoUrl: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1920&q=80',
    atmosphereOverlay: 'radial-gradient(ellipse at 50% 22%, rgba(14, 165, 233, 0.22) 0%, rgba(5, 11, 22, 0.70) 100%)'
  }
};

export const BIOTOPE_SCENES = {
  river_taiga: {
    id: 'river_taiga',
    title: 'Таёжная и равнинная река',
    photoUrl: 'https://images.unsplash.com/photo-1509316975850-ff9c5deb0cd9?auto=format&fit=crop&w=1920&q=85'
  },
  river_mountain: {
    id: 'river_mountain',
    title: 'Горная порожистая река',
    photoUrl: 'https://images.unsplash.com/photo-1439066615861-d1af74d74000?auto=format&fit=crop&w=1920&q=85'
  },
  river_meadow_steppe: {
    id: 'river_meadow_steppe',
    title: 'Степная и пойменная река',
    photoUrl: 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1920&q=85'
  },
  lake_tundra: {
    id: 'lake_tundra',
    title: 'Тундровое и полярное озеро',
    photoUrl: 'https://images.unsplash.com/photo-1531366936337-7c912a4589a7?auto=format&fit=crop&w=1920&q=85'
  },
  lake_forest: {
    id: 'lake_forest',
    title: 'Лесное и таёжное озеро',
    photoUrl: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1920&q=85'
  },
  lake_alpine: {
    id: 'lake_alpine',
    title: 'Горное и глубоководное озеро',
    photoUrl: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1920&q=85'
  },
  pond_rural: {
    id: 'pond_rural',
    title: 'Пруд, старица и карьер',
    photoUrl: 'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1920&q=85'
  },
  reservoir_sea: {
    id: 'reservoir_sea',
    title: 'Водохранилище',
    photoUrl: 'https://images.unsplash.com/photo-1495616811223-4d98c6e9c869?auto=format&fit=crop&w=1920&q=85'
  },
  dam_gres_thermal: {
    id: 'dam_gres_thermal',
    title: 'Плотина ГЭС и тёплый сброс ГРЭС',
    photoUrl: 'https://images.unsplash.com/photo-1518837695005-2083093ee35b?auto=format&fit=crop&w=1920&q=85'
  },
  sea_coast_bay: {
    id: 'sea_coast_bay',
    title: 'Морское побережье, залив и лиман',
    photoUrl: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1920&q=85'
  }
};

function isDesktopOrAdminActive() {
  if (typeof document === 'undefined' || !document.documentElement) return false;
  const docEl = document.documentElement;
  return docEl.getAttribute('data-desktop-web') === '1' || docEl.getAttribute('data-admin-contour') === '1';
}

export function resolveMacroRegion({ lat = 55.75, lon = 37.62, basinCode = '', locLabel = '', waterName = '' } = {}) {
  const nLat = Number(lat) || 55.75;
  const nLon = Number(lon) || 37.62;
  const text = `${basinCode} ${locLabel} ${waterName}`.toLowerCase();

  if (/карели|ладог|онеж|вуокс|сямозер|сегозер|имандр|кольск|свир|волхов|финск|балтик|петербург|ленинград|псков|чудск|ильмен/.test(text)) {
    return 'karelia_northwest';
  }
  if (/ямал|янао|уренгой|салехард|тазов|надым|пур|таз|печор|мезен|северная двина|колыма|индигирк|хатанг|таймыр|норильск|мурманск|архангельск|воркут|нанрьян/.test(text) || nLat >= 64.5) {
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

export function resolveBiotopeScene({ water = 'river', selectedWaterName = '', locLabel = '', regionId = 'central_golden_ring', isCoastal = false } = {}) {
  const wType = String(water || 'river').toLowerCase();
  const text = `${wType} ${selectedWaterName} ${locLabel}`.toLowerCase();

  if (isCoastal || wType === 'sea' || /море|залив|бухт|лиман|губа|пролив|океан/.test(text)) {
    return 'sea_coast_bay';
  }
  if (wType === 'cooling_pond' || /грэс|тэц|аэс|плотин|гэс|шлюз|сброс|охладител|дамб/.test(text)) {
    return 'dam_gres_thermal';
  }
  if (wType === 'reservoir' || /водохранилищ|вдхр|рыбинск|иваньковск|цимлянск|куйбышевск|братск|обское/.test(text)) {
    return 'reservoir_sea';
  }
  if (wType === 'pond' || wType === 'quarry' || /пруд|карьер|стариц|затон|платник/.test(text)) {
    return 'pond_rural';
  }
  if (wType === 'lake' || /озер|озеро|байкал|ладог|онег|телецк|селигер|чаны|ильмен|тургояк/.test(text)) {
    if (regionId === 'north_arctic' || /тундр|таймыр|ямал|поляр/.test(text)) return 'lake_tundra';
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

function unmountBackdropStageIfMobile() {
  if (typeof document === 'undefined') return;
  const existing = document.getElementById('klevDesktopBackdropStage');
  if (existing && !isDesktopOrAdminActive()) {
    existing.remove();
  }
  if (!isDesktopOrAdminActive()) {
    _stageEl = null;
    _layerA = null;
    _layerB = null;
    _lastComboKey = '';
  }
}

function ensureBackdropStage() {
  if (typeof document === 'undefined' || !document.body) return null;
  if (!isDesktopOrAdminActive()) {
    unmountBackdropStageIfMobile();
    return null;
  }
  let stage = document.getElementById('klevDesktopBackdropStage');
  if (!stage) {
    stage = document.createElement('div');
    stage.id = 'klevDesktopBackdropStage';
    stage.className = 'klev-desktop-only-el';
    stage.setAttribute('aria-hidden', 'true');
    stage.innerHTML = `
      <div class="klev-backdrop-layer is-active" id="klevBackdropLayerA"></div>
      <div class="klev-backdrop-layer" id="klevBackdropLayerB"></div>
      <div class="klev-backdrop-vignette"></div>
    `;
    document.body.prepend(stage);
  }
  _stageEl = stage;
  _layerA = stage.querySelector('#klevBackdropLayerA');
  _layerB = stage.querySelector('#klevBackdropLayerB');
  return stage;
}

function applyLayerPhotoStyle(layerEl, regionObj, sceneObj) {
  if (!layerEl) return;
  const primaryPhoto = sceneObj?.photoUrl || regionObj?.photoUrl || MACRO_REGIONS.central_golden_ring.photoUrl;
  const secondaryPhoto = regionObj?.photoUrl || MACRO_REGIONS.central_golden_ring.photoUrl;
  const overlay = regionObj?.atmosphereOverlay || MACRO_REGIONS.central_golden_ring.atmosphereOverlay;

  layerEl.innerHTML = '';
  layerEl.style.backgroundImage = `${overlay}, url("${primaryPhoto}"), url("${secondaryPhoto}"), linear-gradient(180deg, #071324 0%, #0c223d 48%, #050d1a 100%)`;
  layerEl.style.backgroundSize = 'cover, cover, cover, cover';
  layerEl.style.backgroundPosition = 'center center';
  layerEl.style.backgroundRepeat = 'no-repeat';
}

export function updateRegionalBackdrop(stateOrContext = {}) {
  if (!isDesktopOrAdminActive()) {
    unmountBackdropStageIfMobile();
    return null;
  }
  const stage = ensureBackdropStage();
  if (!stage || !_layerA || !_layerB) return null;

  const regionId = resolveMacroRegion({
    lat: stateOrContext.lat,
    lon: stateOrContext.lon,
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

  const regionObj = MACRO_REGIONS[regionId] || MACRO_REGIONS.central_golden_ring;
  const sceneObj = BIOTOPE_SCENES[sceneId] || BIOTOPE_SCENES.river_taiga;
  const nextComboKey = `${regionId}__${sceneId}`;

  stage.setAttribute('data-macro-region', regionId);
  stage.setAttribute('data-biotope-scene', sceneId);
  stage.setAttribute('data-region-title', regionObj.title);
  stage.setAttribute('data-biotope-title', sceneObj.title);

  if (nextComboKey === _lastComboKey && (_layerA.style.backgroundImage || _layerB.style.backgroundImage)) {
    return { regionId, sceneId, regionTitle: regionObj.title, sceneTitle: sceneObj.title };
  }
  _lastComboKey = nextComboKey;

  const targetLayer = _activeLayer === 'A' ? _layerB : _layerA;
  const currentLayer = _activeLayer === 'A' ? _layerA : _layerB;

  if (!currentLayer.style.backgroundImage) {
    applyLayerPhotoStyle(currentLayer, regionObj, sceneObj);
    currentLayer.classList.add('is-active');
    targetLayer.classList.remove('is-active');
    return { regionId, sceneId, regionTitle: regionObj.title, sceneTitle: sceneObj.title };
  }

  applyLayerPhotoStyle(targetLayer, regionObj, sceneObj);
  targetLayer.classList.add('is-active');
  currentLayer.classList.remove('is-active');
  _activeLayer = _activeLayer === 'A' ? 'B' : 'A';

  return { regionId, sceneId, regionTitle: regionObj.title, sceneTitle: sceneObj.title };
}

export function initRegionalBackdrops(storeInstance = null) {
  if (typeof document === 'undefined') return null;
  if (!isDesktopOrAdminActive()) {
    unmountBackdropStageIfMobile();
    return null;
  }
  ensureBackdropStage();
  const initialState = (storeInstance && typeof storeInstance.getState === 'function')
    ? storeInstance.getState()
    : (typeof window !== 'undefined' && window.store && typeof window.store.getState === 'function' ? window.store.getState() : {});

  const res = updateRegionalBackdrop(initialState || {});

  if (storeInstance && typeof storeInstance.subscribe === 'function') {
    storeInstance.subscribe((nextState) => {
      updateRegionalBackdrop(nextState || {});
    });
  }
  return res;
}
