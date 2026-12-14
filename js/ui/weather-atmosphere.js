/**
 * @file weather-atmosphere.js
 * @description Единый движок реальной региональной погоды и сезонной атмосферы поверх локальных .webp фонов
 * + проверка сложности пароля (3-цветная полоса без блокировки среднего уровня).
 */

const WEAK_PASSWORD_WORDS = [
  'password', 'qwerty', 'qwerty123', '123456', '12345678', '123456789',
  'admin', 'admin123', 'letmein', 'welcome', 'fishing', 'fisher', 'klev', 'klevpro',
  'пароль', 'рыбалка', 'рыбак', 'клев', 'клёв', 'щука', 'окунь', 'ямал', 'йцукен', 'фывапрол'
];

// Проверенный практикой набор спецсимволов (включая !'"+-%#&>< и стандартные OWASP)
const SPECIAL_CHAR_RE = /[!'"+%#&><@#$^*()_=~:;?/\\|\[\]{}\-]/g;
const UPPERCASE_RE = /[A-ZА-ЯЁ]/g;
const DIGIT_RE = /[0-9]/g;
const ONLY_DIGITS_RE = /^\d+$/;
const ONLY_LETTERS_RE = /^[A-Za-zА-Яа-яЁё]+$/;
const REPEATED_CHAR_RE = /^(.)\1+$/;

/**
 * Оценивает сложность пароля для 3-цветной полосы (не блокирует средний уровень).
 * Зелёный ТОЛЬКО при выполнении всех 4 правил: >=16 символов, >=2 заглавных, >=2 цифр, >=3 спецсимволов.
 * Красный: <8 символов, словарные/простые слова, только цифры, только буквы, повторы.
 * Жёлтый: все промежуточные варианты (регистрация разрешена).
 */
export function evaluatePasswordStrength(rawPassword = '') {
  const pwd = String(rawPassword || '');
  if (!pwd) {
    return { level: 'empty', percent: 0, color: 'transparent', label: '' };
  }

  const lower = pwd.toLowerCase();
  const len = pwd.length;
  const upperCount = (pwd.match(UPPERCASE_RE) || []).length;
  const digitCount = (pwd.match(DIGIT_RE) || []).length;
  const specialCount = (pwd.match(SPECIAL_CHAR_RE) || []).length;

  const isAllRulesMet = len >= 16 && upperCount >= 2 && digitCount >= 2 && specialCount >= 3;
  if (isAllRulesMet) {
    return {
      level: 'strong',
      percent: 100,
      color: '#10b981',
      label: 'Надёжный пароль'
    };
  }

  const isDictionary = WEAK_PASSWORD_WORDS.some((w) => lower === w || (lower.includes(w) && specialCount === 0 && len < 14));
  const isSequential = /(?:0123|1234|2345|3456|4567|5678|6789|abcd|qwer|asdf|zxcv|йцук|фыва)/i.test(lower);
  const isWeak =
    len < 8 ||
    ONLY_DIGITS_RE.test(pwd) ||
    ONLY_LETTERS_RE.test(pwd) ||
    REPEATED_CHAR_RE.test(pwd) ||
    isDictionary ||
    (isSequential && specialCount === 0);

  if (isWeak) {
    return {
      level: 'weak',
      percent: Math.max(18, Math.min(34, Math.round((len / 16) * 34))),
      color: '#ef4444',
      label: len < 6 ? 'Слишком короткий (минимум 6 символов)' : 'Слабый пароль'
    };
  }

  const progress = Math.min(82, Math.max(52, Math.round((len / 16) * 52 + Math.min(upperCount, 2) * 8 + Math.min(digitCount, 2) * 7 + Math.min(specialCount, 3) * 5)));
  return {
    level: 'medium',
    percent: progress,
    color: '#f59e0b',
    label: 'Средний пароль'
  };
}

const NORTHERN_AURORA_REGIONS = new Set([
  'north_arctic',
  'karelia_northwest',
  'west_siberia_ob',
  'east_siberia_yakutia'
]);

const SOUTHERN_WARM_REGIONS = new Set([
  'caucasus_south',
  'lower_volga_caspian'
]);

function extractWeatherMetrics(state = {}) {
  const numOrNull = (val) => (val !== null && val !== undefined && val !== '' && Number.isFinite(Number(val))) ? Number(val) : null;
  const w = state.currentWeather || state.weather || null;
  let tempC = numOrNull(state.airTemp ?? state.temp);
  let windSpeed = numOrNull(state.windSpeed);
  let weatherCode = numOrNull(state.weatherCode);
  let precipitation = numOrNull(state.precipitation);
  let rain = numOrNull(state.rain);
  let snowfall = numOrNull(state.snowfall);
  let snowDepth = numOrNull(state.snowDepth ?? state.snow_depth);
  let cloudCover = numOrNull(state.cloudCover ?? state.cloud_cover);
  let iceState = String(state.iceState || state.ice || '').toLowerCase();
  let waterTemp = numOrNull(state.waterTemp);

  if (w && typeof w === 'object') {
    const cur = w.current || w.current_weather || w;
    if (tempC === null) tempC = numOrNull(cur.temperature_2m ?? cur.temperature ?? cur.temp);
    if (windSpeed === null) windSpeed = numOrNull(cur.wind_speed_10m ?? cur.windspeed ?? cur.wind);
    if (weatherCode === null) weatherCode = numOrNull(cur.weather_code ?? cur.weathercode ?? cur.code);
    if (precipitation === null) precipitation = numOrNull(cur.precipitation ?? cur.precip);
    if (rain === null) rain = numOrNull(cur.rain);
    if (snowfall === null) snowfall = numOrNull(cur.snowfall);
    if (snowDepth === null) snowDepth = numOrNull(cur.snow_depth ?? cur.snowDepth);
    if (cloudCover === null) cloudCover = numOrNull(cur.cloud_cover ?? cur.cloud);
    if (waterTemp === null) waterTemp = numOrNull(cur.waterTemp);

    const hr = new Date().getHours();
    if (w.hourly && typeof w.hourly === 'object') {
      const pickHr = (arr) => (Array.isArray(arr) && arr.length > 0) ? numOrNull(arr[Math.min(arr.length - 1, hr)]) : null;
      if (tempC === null) tempC = pickHr(w.hourly.temperature_2m);
      if (windSpeed === null) windSpeed = pickHr(w.hourly.wind_speed_10m);
      if (weatherCode === null) weatherCode = pickHr(w.hourly.weather_code);
      if (precipitation === null) precipitation = pickHr(w.hourly.precipitation);
      if (rain === null) rain = pickHr(w.hourly.rain);
      if (snowfall === null) snowfall = pickHr(w.hourly.snowfall);
      if (snowDepth === null) snowDepth = pickHr(w.hourly.snow_depth);
      if (cloudCover === null) cloudCover = pickHr(w.hourly.cloud_cover);
    }
  }

  // Fallback к нормализованным дням прогноза Open-Meteo (store.weatherDays)
  if (Array.isArray(state.weatherDays) && state.weatherDays.length > 0) {
    const idx = Number.isFinite(Number(state.dayIdx)) && state.weatherDays[state.dayIdx]
      ? Number(state.dayIdx)
      : (state.weatherDays[2] ? 2 : 0);
    const day = state.weatherDays[idx] || state.weatherDays[0];
    if (day) {
      const hr = Math.max(0, Math.min(23, new Date().getHours()));
      const h = Array.isArray(day.hours) ? (day.hours[hr] || day.hours[12] || day.hours[0]) : null;
      if (tempC === null) tempC = numOrNull(h?.tAir ?? day.tCurrent ?? day.tDay);
      if (windSpeed === null) windSpeed = numOrNull(h?.wind ?? day.windMax);
      if (weatherCode === null) weatherCode = numOrNull(h?.weatherCode);
      if (precipitation === null) precipitation = numOrNull(h?.precip);
      if (rain === null) rain = numOrNull(h?.rain);
      if (snowfall === null) snowfall = numOrNull(h?.snowfall);
      if (snowDepth === null) snowDepth = numOrNull(h?.snowDepth);
      if (cloudCover === null) cloudCover = numOrNull(h?.cloud);
      if (!iceState && day.iceState) iceState = String(day.iceState).toLowerCase();
      if (waterTemp === null) waterTemp = numOrNull(day.waterTemp);
    }
  }

  return {
    tempC,
    windSpeed,
    weatherCode: weatherCode ?? 0,
    precipitation: precipitation ?? 0,
    rain: rain ?? 0,
    snowfall: snowfall ?? 0,
    snowDepth: snowDepth ?? 0,
    cloudCover: cloudCover ?? 50,
    iceState,
    waterTemp
  };
}

/**
 * Вычисляет физически корректный атмосферный профиль СТРОГО по реальным метеоданным Open-Meteo
 * (температура, WMO weather_code, дождь, снегопад, глубина снежного покрова, ветер, облачность, лёд).
 * Календарный месяц используется ТОЛЬКО как офлайн-заглушка, когда реальная температура ещё не загружена.
 */
export function resolveAtmosphereProfile(ctx = {}) {
  const lat = Number(ctx.lat) || 66.08;
  const regionId = String(ctx.regionId || 'north_arctic');
  const solarPhase = String(ctx.solarPhase || 'night');
  const dateObj = ctx.dateObj instanceof Date ? ctx.dateObj : new Date();
  const month = dateObj.getMonth() + 1; // 1..12

  const metrics = extractWeatherMetrics(ctx.state || {});
  const isNorth = NORTHERN_AURORA_REGIONS.has(regionId) || lat >= 60;
  const isSouth = SOUTHERN_WARM_REGIONS.has(regionId) || lat <= 47;

  const hasRealWeather = metrics.tempC !== null;
  let calSeason = 'winter';
  if (month >= 3 && month <= 5) calSeason = 'spring';
  else if (month >= 6 && month <= 8) calSeason = 'summer';
  else if (month >= 9 && month <= 11) calSeason = 'autumn';

  let tempC = metrics.tempC;
  if (tempC === null) {
    if (calSeason === 'winter') tempC = isSouth ? 5 : (isNorth ? -18 : -7);
    else if (calSeason === 'spring') tempC = isSouth ? 13 : (isNorth ? -2 : 5);
    else if (calSeason === 'summer') tempC = isSouth ? 26 : (isNorth ? 14 : 20);
    else tempC = isSouth ? 14 : (isNorth ? 0 : 6);
  }

  const windSpeed = metrics.windSpeed !== null ? metrics.windSpeed : 4;
  const wmo = metrics.weatherCode || 0;
  const rain = metrics.rain || 0;
  const snowfall = metrics.snowfall || 0;
  const snowDepth = metrics.snowDepth || 0;
  const precip = metrics.precipitation || 0;
  const cloudCover = metrics.cloudCover ?? 50;
  const iceState = metrics.iceState || '';
  const waterTemp = metrics.waterTemp;

  const isRainWmo = (wmo >= 51 && wmo <= 67) || (wmo >= 80 && wmo <= 82);
  const isSnowWmo = (wmo >= 71 && wmo <= 77) || (wmo >= 85 && wmo <= 86);
  const isStormWmo = wmo >= 95;
  const hasIceFlag = /ice_safe|ice_danger|frozen|лед|лёд/.test(iceState);
  const hasSlushFlag = /ice_slush|slush/.test(iceState);
  const hasSnowOnGround = snowDepth >= 0.02;

  // Фактический метеосезон по погоде, а не по календарю:
  // Юг зимой при +5..+12°C без снега -> spring/autumn, а не winter.
  // Север в октябре или мае со снегом/минусом -> winter.
  let season = 'spring';
  if (hasSnowOnGround || snowfall > 0.05 || isSnowWmo || hasIceFlag || tempC <= -1.0) {
    season = 'winter';
  } else if (tempC >= 15.0) {
    season = 'summer';
  } else if (month >= 8 && month <= 11 && tempC < 15.0 && tempC > -1.0) {
    season = 'autumn';
  } else {
    season = 'spring';
  }

  // Аврора строго в северных регионах, в тёмную фазу, без грозы и сплошной плотной облачности
  const isDarkPhase = solarPhase === 'night' || solarPhase === 'polar_night' || solarPhase === 'dawn' || solarPhase === 'dusk';
  const allowAurora = Boolean(isNorth && isDarkPhase && wmo < 95 && cloudCover < 85);

  // Состояние воды по реальным данным льда, температуры воды и воздуха
  let waterState = 'liquid';
  if (hasIceFlag || (waterTemp !== null && waterTemp <= 0.4) || tempC <= -3.0) {
    waterState = 'frozen';
  } else if (hasSlushFlag || (tempC <= 0.5 && (hasSnowOnGround || (waterTemp !== null && waterTemp <= 1.5)))) {
    waterState = 'slush';
  } else {
    waterState = 'liquid';
  }

  // Осадки СТРОГО по фактическим данным Open-Meteo (никакого искусственного снега/дождя при ясном небе)
  let precipMode = 'clear';
  if (isStormWmo) {
    precipMode = 'storm';
  } else if (snowfall > 0.05 || isSnowWmo || (precip > 0.1 && tempC <= 0.5)) {
    precipMode = (windSpeed >= 8.5 || snowfall >= 1.2) ? 'blizzard' : 'snow';
  } else if (rain > 0.05 || isRainWmo || (precip > 0.1 && tempC > 0.5)) {
    precipMode = (season === 'autumn' && tempC <= 12) ? 'autumn_rain_leaves' : 'rain';
  } else if (hasSnowOnGround && tempC > 0.5 && tempC <= 6.0) {
    precipMode = 'icicles_drip';
  } else if (season === 'autumn' && windSpeed >= 5.0 && tempC > 0 && tempC <= 14) {
    precipMode = 'autumn_leaves';
  } else {
    precipMode = 'clear';
  }

  // Снежная шапка на карточке авторизации ТОЛЬКО при реальном снеге, снегопаде или прочном льде при холоде
  const showSnowCap = Boolean(
    hasSnowOnGround ||
    snowfall > 0.05 ||
    precipMode === 'snow' ||
    precipMode === 'blizzard' ||
    (hasIceFlag && tempC <= 1.0) ||
    (!hasRealWeather && season === 'winter' && tempC <= 0)
  );

  return {
    regionId,
    lat,
    season,
    solarPhase,
    tempC: Math.round(tempC),
    windSpeed: Math.round(windSpeed * 10) / 10,
    weatherCode: wmo,
    snowDepth: Math.round(snowDepth * 100) / 100,
    snowfall: Math.round(snowfall * 100) / 100,
    rain: Math.round(rain * 100) / 100,
    cloudCover: Math.round(cloudCover),
    hasRealWeather,
    allowAurora,
    waterState,
    precipMode,
    showSnowCap,
    allowLightning: Boolean(precipMode === 'storm' && tempC >= 4)
  };
}

class WeatherAtmosphereEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: true });
    this.profile = resolveAtmosphereProfile({});
    this.rafId = null;
    this.lastTs = 0;
    this.width = 0;
    this.height = 0;
    this.dpr = 1;
    this.particles = [];
    this.leaves = [];
    this.drips = [];
    this.splashes = [];
    this.gustEnergy = 0;
    this.calmEnergy = 0;
    this.lightningFlash = 0;
    this.nextLightningAt = 0;
    this.reducedMotion = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this._onResize = this._resize.bind(this);
    this._onVis = this._handleVisibility.bind(this);
    this._tick = this._loop.bind(this);
    this._resize();
    this._seedEntities();
    if (typeof window !== 'undefined') {
      window.addEventListener('resize', this._onResize, { passive: true });
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this._onVis);
    }
    this.start();
  }

  _resize() {
    if (!this.canvas || typeof window === 'undefined') return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    this.width = Math.max(320, window.innerWidth || 1024);
    this.height = Math.max(320, window.innerHeight || 768);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    if (this.ctx) {
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }
  }

  _seedEntities() {
    const isMobile = this.width < 768;
    const count = isMobile ? 54 : 92;
    this.particles = Array.from({ length: count }, (_, i) => ({
      x: Math.random() * this.width,
      y: Math.random() * this.height,
      r: 1.0 + Math.random() * 2.4,
      layer: i % 3,
      vx: (Math.random() - 0.5) * 24,
      vy: 28 + Math.random() * 58,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.25 + Math.random() * 0.55
    }));

    const leafCount = isMobile ? 16 : 28;
    const leafColors = ['#f59e0b', '#fbbf24', '#d97706', '#ea580c', '#eab308'];
    this.leaves = Array.from({ length: leafCount }, () => ({
      x: Math.random() * this.width,
      y: Math.random() * this.height,
      size: 6 + Math.random() * 7,
      vx: 14 + Math.random() * 28,
      vy: 26 + Math.random() * 34,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 2.4,
      flip: Math.random() * Math.PI * 2,
      color: leafColors[Math.floor(Math.random() * leafColors.length)]
    }));

    this.drips = Array.from({ length: isMobile ? 8 : 14 }, (_, idx) => ({
      x: ((idx + 0.5) / (isMobile ? 8 : 14)) * this.width + (Math.random() - 0.5) * 32,
      y: 18 + Math.random() * 24,
      vy: 0,
      wait: Math.random() * 2.2,
      falling: false
    }));
    this.splashes = [];
  }

  setProfile(profile) {
    if (!profile) return;
    this.profile = profile;
  }

  triggerImpulse(type = 'error') {
    if (type === 'error') {
      this.gustEnergy = 1.0;
    } else if (type === 'success') {
      this.calmEnergy = 1.0;
    }
  }

  _handleVisibility() {
    if (typeof document !== 'undefined' && document.hidden) {
      this.stop();
    } else {
      this.start();
    }
  }

  start() {
    if (this.reducedMotion || this.rafId) return;
    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this._tick);
  }

  stop() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  destroy() {
    this.stop();
    if (typeof window !== 'undefined') window.removeEventListener('resize', this._onResize);
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', this._onVis);
  }

  _loop(ts) {
    const dt = Math.min(0.05, Math.max(0.008, (ts - this.lastTs) / 1000));
    this.lastTs = ts;
    this._render(ts / 1000, dt);
    this.rafId = requestAnimationFrame(this._tick);
  }

  _render(t, dt) {
    const ctx = this.ctx;
    if (!ctx) return;
    const w = this.width;
    const h = this.height;
    const p = this.profile;

    ctx.clearRect(0, 0, w, h);

    if (this.gustEnergy > 0) this.gustEnergy = Math.max(0, this.gustEnergy - dt * 0.72);
    if (this.calmEnergy > 0) this.calmEnergy = Math.max(0, this.calmEnergy - dt * 0.62);

    // 1. Северное сияние (Аврора) строго для северных регионов в тёмное/сумеречное время
    if (p.allowAurora) {
      this._drawAurora(ctx, w, h, t);
    }

    // 2. Поверхность воды / льда в нижней зоне (3D перспектива)
    this._drawWaterOrIceFloor(ctx, w, h, t, p.waterState);

    // 3. Сезонные осадки и физические явления
    const windBoost = 1 + this.gustEnergy * 2.8;
    if (p.precipMode === 'snow' || p.precipMode === 'blizzard') {
      this._drawSnow(ctx, w, h, t, dt, p.precipMode === 'blizzard', windBoost);
    } else if (p.precipMode === 'rain' || p.precipMode === 'storm') {
      this._drawRain(ctx, w, h, dt, p.precipMode === 'storm', windBoost);
      if (p.allowLightning) {
        this._drawSummerLightning(ctx, w, h, t, dt);
      }
    } else if (p.precipMode === 'autumn_leaves' || p.precipMode === 'autumn_rain_leaves') {
      if (p.precipMode === 'autumn_rain_leaves') {
        this._drawRain(ctx, w, h, dt, false, windBoost);
      }
      this._drawAutumnLeaves(ctx, w, h, t, dt, windBoost);
    } else if (p.precipMode === 'icicles_drip' || p.precipMode === 'icicles_frozen') {
      this._drawSpringIcicles(ctx, w, h, dt, p.precipMode === 'icicles_drip');
    }

    // 4. Спокойное свечение при успешной авторизации
    if (this.calmEnergy > 0.01) {
      const grad = ctx.createRadialGradient(w * 0.5, h * 0.35, 10, w * 0.5, h * 0.35, w * 0.55);
      grad.addColorStop(0, `rgba(16, 185, 129, ${(0.18 * this.calmEnergy).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(16, 185, 129, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }
  }

  _drawAurora(ctx, w, h, t) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const bands = 3;
    for (let b = 0; b < bands; b++) {
      const baseY = h * (0.12 + b * 0.07);
      const grad = ctx.createLinearGradient(0, baseY - 60, 0, baseY + 120);
      const alpha = (0.14 + this.calmEnergy * 0.12) * (1 - b * 0.22);
      if (b === 0) {
        grad.addColorStop(0, 'rgba(16, 185, 129, 0)');
        grad.addColorStop(0.5, `rgba(16, 185, 129, ${alpha.toFixed(3)})`);
        grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      } else if (b === 1) {
        grad.addColorStop(0, 'rgba(56, 189, 248, 0)');
        grad.addColorStop(0.5, `rgba(56, 189, 248, ${alpha.toFixed(3)})`);
        grad.addColorStop(1, 'rgba(129, 140, 248, 0)');
      } else {
        grad.addColorStop(0, 'rgba(167, 139, 250, 0)');
        grad.addColorStop(0.5, `rgba(52, 211, 153, ${alpha.toFixed(3)})`);
        grad.addColorStop(1, 'rgba(16, 185, 129, 0)');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, baseY + 120);
      for (let x = 0; x <= w; x += 48) {
        const wave = Math.sin(x * 0.0045 + t * (0.35 + b * 0.12) + b * 1.9) * 28
          + Math.cos(x * 0.009 - t * 0.22 + b) * 14;
        ctx.lineTo(x, baseY + wave);
      }
      ctx.lineTo(w, baseY + 140);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  _drawWaterOrIceFloor(ctx, w, h, t, waterState) {
    const horizon = h * 0.78;
    ctx.save();
    if (waterState === 'frozen') {
      const iceGrad = ctx.createLinearGradient(0, horizon, 0, h);
      iceGrad.addColorStop(0, 'rgba(186, 230, 253, 0.04)');
      iceGrad.addColorStop(0.5, 'rgba(148, 163, 184, 0.09)');
      iceGrad.addColorStop(1, 'rgba(226, 232, 240, 0.14)');
      ctx.fillStyle = iceGrad;
      ctx.fillRect(0, horizon, w, h - horizon);

      // Тонкие кристаллические трещины во льду
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(w * 0.18, h);
      ctx.lineTo(w * 0.32, horizon + (h - horizon) * 0.45);
      ctx.lineTo(w * 0.46, horizon + (h - horizon) * 0.18);
      ctx.moveTo(w * 0.76, h);
      ctx.lineTo(w * 0.64, horizon + (h - horizon) * 0.52);
      ctx.lineTo(w * 0.56, horizon + (h - horizon) * 0.22);
      ctx.stroke();

      // Позёмка (стелющийся снег у поверхности льда)
      const driftOffset = (t * (42 + this.gustEnergy * 110)) % (w + 180);
      const spindrift = ctx.createLinearGradient(driftOffset - 180, horizon, driftOffset + 120, h);
      spindrift.addColorStop(0, 'rgba(241, 245, 249, 0)');
      spindrift.addColorStop(0.5, `rgba(241, 245, 249, ${(0.08 + this.gustEnergy * 0.08).toFixed(3)})`);
      spindrift.addColorStop(1, 'rgba(241, 245, 249, 0)');
      ctx.fillStyle = spindrift;
      ctx.fillRect(0, horizon + 12, w, h - horizon - 12);
    } else {
      // Открытая вода или весенняя шуга: лёгкая рябь и блики
      const shimmerAlpha = waterState === 'slush' ? 0.10 : 0.14;
      ctx.strokeStyle = `rgba(125, 211, 252, ${shimmerAlpha})`;
      ctx.lineWidth = 1.2;
      for (let row = 0; row < 5; row++) {
        const y = horizon + 12 + row * ((h - horizon) / 5);
        ctx.beginPath();
        for (let x = 0; x <= w; x += 40) {
          const dy = Math.sin(x * 0.018 + t * (1.4 + row * 0.25) + row) * (2.2 + row * 0.4);
          if (x === 0) ctx.moveTo(x, y + dy);
          else ctx.lineTo(x, y + dy);
        }
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  _drawSnow(ctx, w, h, t, dt, isBlizzard, windBoost) {
    ctx.save();
    const baseWind = isBlizzard ? 95 : 18;
    for (const pt of this.particles) {
      const depthScale = 0.65 + pt.layer * 0.35;
      const sway = Math.sin(t * 1.4 + pt.phase) * (isBlizzard ? 18 : 12);
      pt.x += (baseWind * windBoost * depthScale + sway) * dt;
      pt.y += pt.vy * depthScale * (isBlizzard ? 1.35 : 0.78) * dt;

      if (pt.y > h + 8) { pt.y = -8; pt.x = Math.random() * w; }
      if (pt.x > w + 10) pt.x = -10;
      if (pt.x < -10) pt.x = w + 10;

      ctx.fillStyle = `rgba(241, 245, 249, ${(pt.alpha * (isBlizzard ? 0.85 : 0.72)).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r * depthScale, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawRain(ctx, w, h, dt, isStorm, windBoost) {
    ctx.save();
    const windX = (isStorm ? 72 : 24) * windBoost;
    ctx.strokeStyle = isStorm ? 'rgba(186, 230, 253, 0.34)' : 'rgba(186, 230, 253, 0.24)';
    ctx.lineWidth = isStorm ? 1.35 : 1.05;
    ctx.beginPath();
    for (const pt of this.particles) {
      const speed = (isStorm ? 520 : 340) * (0.75 + pt.layer * 0.2);
      pt.x += windX * dt;
      pt.y += speed * dt;
      if (pt.y > h + 18) { pt.y = -18; pt.x = Math.random() * w; }
      if (pt.x > w + 18) pt.x = -18;
      ctx.moveTo(pt.x, pt.y);
      ctx.lineTo(pt.x - windX * 0.035, pt.y - (isStorm ? 18 : 12));
    }
    ctx.stroke();
    ctx.restore();
  }

  _drawSummerLightning(ctx, w, h, t, dt) {
    if (this.lightningFlash > 0) {
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.8);
      ctx.save();
      ctx.fillStyle = `rgba(224, 242, 254, ${(0.22 * this.lightningFlash).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    } else if (t > this.nextLightningAt) {
      this.lightningFlash = 0.85;
      this.nextLightningAt = t + 7 + Math.random() * 11;
    }
  }

  _drawAutumnLeaves(ctx, w, h, t, dt, windBoost) {
    ctx.save();
    for (const lf of this.leaves) {
      lf.x += (lf.vx * windBoost + Math.sin(t * 1.8 + lf.flip) * 20) * dt;
      lf.y += lf.vy * dt;
      lf.rot += lf.rotSpeed * dt;
      lf.flip += dt * 2.2;
      if (lf.y > h + 16) { lf.y = -16; lf.x = Math.random() * w; }
      if (lf.x > w + 20) lf.x = -20;

      ctx.save();
      ctx.translate(lf.x, lf.y);
      ctx.rotate(lf.rot);
      ctx.scale(1, Math.max(0.28, Math.abs(Math.cos(lf.flip))));
      ctx.fillStyle = lf.color;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.ellipse(0, 0, lf.size, lf.size * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  _drawSpringIcicles(ctx, w, h, dt, isDripping) {
    ctx.save();
    // Сосульки вдоль верхнего края экрана
    const count = this.drips.length;
    ctx.fillStyle = 'rgba(224, 242, 254, 0.32)';
    for (let i = 0; i < count; i++) {
      const d = this.drips[i];
      const icicleLen = 14 + (i % 3) * 8;
      ctx.beginPath();
      ctx.moveTo(d.x - 4, 0);
      ctx.lineTo(d.x + 4, 0);
      ctx.lineTo(d.x, icicleLen);
      ctx.closePath();
      ctx.fill();

      if (isDripping) {
        if (!d.falling) {
          d.wait -= dt;
          if (d.wait <= 0) {
            d.falling = true;
            d.y = icicleLen;
            d.vy = 65;
          }
        } else {
          d.vy += 380 * dt;
          d.y += d.vy * dt;
          ctx.fillStyle = 'rgba(186, 230, 253, 0.65)';
          ctx.beginPath();
          ctx.ellipse(d.x, d.y, 1.8, 4.2, 0, 0, Math.PI * 2);
          ctx.fill();
          if (d.y > h * 0.85) {
            this.splashes.push({ x: d.x, y: d.y, r: 2, alpha: 0.55 });
            d.falling = false;
            d.wait = 1.4 + Math.random() * 2.8;
          }
        }
      }
    }

    // Кольца от капель
    for (let i = this.splashes.length - 1; i >= 0; i--) {
      const sp = this.splashes[i];
      sp.r += 32 * dt;
      sp.alpha -= 0.9 * dt;
      if (sp.alpha <= 0) {
        this.splashes.splice(i, 1);
        continue;
      }
      ctx.strokeStyle = `rgba(186, 230, 253, ${sp.alpha.toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(sp.x, sp.y, sp.r, sp.r * 0.35, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

let _engineInstance = null;
let _lastAtmosphereProfile = resolveAtmosphereProfile({});

export function syncWeatherAtmosphereLayer(stageEl, ctx = {}) {
  _lastAtmosphereProfile = resolveAtmosphereProfile(ctx);
  if (typeof document === 'undefined' || !stageEl) return _lastAtmosphereProfile;

  let canvas = stageEl.querySelector('#klevWeatherAtmosphereCanvas');
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.id = 'klevWeatherAtmosphereCanvas';
    canvas.className = 'klev-weather-atmosphere-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:2;';
    stageEl.appendChild(canvas);
  }

  if (!_engineInstance || _engineInstance.canvas !== canvas) {
    if (_engineInstance) _engineInstance.destroy();
    _engineInstance = new WeatherAtmosphereEngine(canvas);
  }
  _engineInstance.setProfile(_lastAtmosphereProfile);

  stageEl.setAttribute('data-weather-season', _lastAtmosphereProfile.season);
  stageEl.setAttribute('data-weather-precip', _lastAtmosphereProfile.precipMode);
  stageEl.setAttribute('data-weather-water', _lastAtmosphereProfile.waterState);
  stageEl.setAttribute('data-weather-aurora', _lastAtmosphereProfile.allowAurora ? '1' : '0');
  stageEl.setAttribute('data-weather-snowcap', _lastAtmosphereProfile.showSnowCap ? '1' : '0');

  return _lastAtmosphereProfile;
}

export function getActiveAtmosphereProfile() {
  return _lastAtmosphereProfile;
}

export function triggerAtmosphereImpulse(type = 'error') {
  if (_engineInstance) {
    _engineInstance.triggerImpulse(type);
  }
}

export function mountAuthAtmosphereCanvas(canvasEl, ctx = {}) {
  const profile = resolveAtmosphereProfile(ctx);
  if (typeof document === 'undefined' || !canvasEl) {
    return { profile, triggerImpulse() {}, destroy() {} };
  }
  const engine = new WeatherAtmosphereEngine(canvasEl);
  engine.setProfile(profile);
  return {
    profile,
    triggerImpulse(type = 'error') {
      try { engine.triggerImpulse(type); } catch (_e) {}
    },
    destroy() {
      try { engine.destroy(); } catch (_e) {}
    }
  };
}
