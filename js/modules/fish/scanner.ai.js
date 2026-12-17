/**
 * @file scanner.ai.js
 * @description Управление ключами, квотами, локальным кэшем и гибридным облачным AI-анализом фото рыбы (Gemini Vision + Cloudflare Worker).
 */
import { store } from '../../core/store.js?v=2.9.2-r286';
import { RELAY_WORKER_URL } from '../../core/telegram.js?v=2.9.2-r286';
import { workerFetch } from '../circle/circle.module.js?v=2.9.2-r286';
import { BASIN_CONFIGS } from '../../data/basins.js?v=2.9.2-r286';
import { FISH_DB } from '../../data/species.js?v=2.9.2-r286';
import { extractPhotoVisualFeatures, parseGeminiFishResponse } from './scanner.vision.js?v=2.9.2-r286';

export const LOCAL_VISION_CACHE_KEY = "klev_vision_ai_cache_v263_r202";
export const LOCAL_GEMINI_KEY_STORAGE = "klev_gemini_api_key_v2";
export const LOCAL_GEMINI_QUOTA_STORAGE = "klev_gemini_quota_v2";

export function getScannerAuthContext() {
  let fisherId = "";
  let login = "";
  let deviceId = "";
  let sessionToken = "";
  let authTokenHash = "";
  let adminToken = "";
  try {
    const s = store.getState();
    const up = s?.userProfile || {};
    fisherId = String(up.fisherId || "").trim().toUpperCase();
    login = String(up.login || up.callsign || "").trim();
    deviceId = String(up.deviceId || "").trim();
    sessionToken = String(up.sessionToken || up.authTokenHash || "").trim();
    authTokenHash = String(up.authTokenHash || up.sessionToken || "").trim();
    const isAdminContour = Boolean(typeof window !== "undefined" && window.__KLEV_ADMIN_CONTOUR__);
    if (isAdminContour || up.ownerUnlocked) {
      adminToken = String(up.adminSessionToken || "").trim();
    }
    if (typeof localStorage !== "undefined") {
      try {
        const rawCircleAuth = localStorage.getItem("klev_circle_auth_v1");
        if (rawCircleAuth) {
          const ca = JSON.parse(rawCircleAuth);
          if (ca && typeof ca === "object") {
            if (!fisherId && ca.fisherId) fisherId = String(ca.fisherId).trim().toUpperCase();
            if (!login && (ca.login || ca.callsign)) login = String(ca.login || ca.callsign).trim();
            if (!deviceId && ca.deviceId) deviceId = String(ca.deviceId).trim();
            if (!sessionToken && (ca.sessionToken || ca.authTokenHash)) sessionToken = String(ca.sessionToken || ca.authTokenHash).trim();
            if (!authTokenHash && (ca.authTokenHash || ca.sessionToken)) authTokenHash = String(ca.authTokenHash || ca.sessionToken).trim();
          }
        }
      } catch (_e) {}
      try {
        const rawUserProf = localStorage.getItem("klev_user_profile_v1") || localStorage.getItem("klev_pro_state_v2.0");
        if (rawUserProf) {
          const parsedProf = JSON.parse(rawUserProf);
          const pObj = (parsedProf && parsedProf.userProfile && typeof parsedProf.userProfile === "object") ? parsedProf.userProfile : parsedProf;
          if (pObj && typeof pObj === "object") {
            if (!fisherId && pObj.fisherId) fisherId = String(pObj.fisherId).trim().toUpperCase();
            if (!login && (pObj.login || pObj.callsign)) login = String(pObj.login || pObj.callsign).trim();
            if (!deviceId && pObj.deviceId) deviceId = String(pObj.deviceId).trim();
            if (!sessionToken && (pObj.sessionToken || pObj.authTokenHash)) sessionToken = String(pObj.sessionToken || pObj.authTokenHash).trim();
            if (!authTokenHash && (pObj.authTokenHash || pObj.sessionToken)) authTokenHash = String(pObj.authTokenHash || pObj.sessionToken).trim();
            if ((isAdminContour || pObj.ownerUnlocked) && !adminToken && pObj.adminSessionToken) {
              adminToken = String(pObj.adminSessionToken).trim();
            }
          }
        }
      } catch (_e) {}
      if (!deviceId) {
        deviceId = String(
          localStorage.getItem("klev_device_id") ||
          localStorage.getItem("klev_pro_device_id_v2") ||
          ""
        ).trim();
      }
      if ((isAdminContour || up.ownerUnlocked) && !adminToken) {
        try {
          const rawAdmCreds = localStorage.getItem("klev_pro_admin_saved_creds_v2");
          if (rawAdmCreds) {
            const admObj = JSON.parse(rawAdmCreds);
            if (admObj && admObj.adminSessionToken) {
              adminToken = String(admObj.adminSessionToken).trim();
            }
          }
        } catch (_e) {}
      }
    }
  } catch (_e) {}
  if (!deviceId) {
    deviceId = `DEV_${Date.now().toString(36).toUpperCase()}`;
  }
  if (!fisherId) {
    fisherId = deviceId;
  }
  if (!sessionToken && authTokenHash) sessionToken = authTokenHash;
  if (!authTokenHash && sessionToken) authTokenHash = sessionToken;
  return {
    fisherId,
    login,
    deviceId,
    sessionToken,
    authTokenHash,
    adminToken
  };
}

export function getStoredGeminiApiKey() {
  try {
    if (typeof window !== "undefined" && !window.__KLEV_ADMIN_CONTOUR__) return "";
    const s = store.getState();
    const fromProfile = String(s?.userProfile?.geminiApiKey || "").trim();
    if (fromProfile && fromProfile.length >= 16) return fromProfile;
    if (typeof localStorage !== "undefined") {
      const fromLs = String(localStorage.getItem(LOCAL_GEMINI_KEY_STORAGE) || "").trim();
      if (fromLs && fromLs.length >= 16) return fromLs;
    }
  } catch (e) {}
  return "";
}

export function saveStoredGeminiApiKey(rawKey = "") {
  const clean = String(rawKey || "").trim();
  try {
    if (typeof window !== "undefined" && !window.__KLEV_ADMIN_CONTOUR__) return "";
    if (typeof localStorage !== "undefined") {
      if (clean) localStorage.setItem(LOCAL_GEMINI_KEY_STORAGE, clean);
      else localStorage.removeItem(LOCAL_GEMINI_KEY_STORAGE);
    }
    store.dispatch({ type: "UPDATE_USER_PROFILE", payload: { geminiApiKey: clean } });
    const s = store.getState();
    const admTok = String(s?.userProfile?.adminSessionToken || "").trim();
    if (clean && clean.length >= 16 && admTok && typeof fetch === "function") {
      const cfgPayload = JSON.stringify({
        adminToken: admTok,
        geminiApiKey: clean
      });
      fetch(`${RELAY_WORKER_URL}/api/ai/config`, {
        method: "POST",
        mode: "cors",
        credentials: "omit",
        headers: {
          "Content-Type": "application/json",
          "X-Admin-Token": admTok
        },
        body: cfgPayload
      }).catch(() => {});
    }
  } catch (e) {}
  return clean;
}

export async function ensureGeminiKeySyncedFromServer() {
  return getStoredGeminiApiKey();
}

export function getLocalGeminiQuotaState(customKeyStr = null) {
  const todayStr = new Date().toISOString().slice(0, 10);
  const rawKeys = String(customKeyStr !== null ? customKeyStr : getStoredGeminiApiKey())
    .split(",")
    .map(k => k.trim().replace(/^["'\s]+|["'\s]+$/g, ""))
    .filter(k => k.length >= 16);
  const keyCount = rawKeys.length;
  const limitPerDay = Math.max(1500, keyCount * 1500);
  let usedToday = 0;
  let usedAppToday = 0;
  let usedBotToday = 0;
  let totalAllTime = 0;
  let lastRequestAt = 0;
  let perKeyUsed = [0, 0, 0];
  try {
    if (typeof localStorage !== "undefined") {
      const raw = JSON.parse(localStorage.getItem(LOCAL_GEMINI_QUOTA_STORAGE) || "{}");
      if (raw && typeof raw === "object") {
        if (Number.isFinite(Number(raw.totalAllTime))) totalAllTime = Math.max(0, Number(raw.totalAllTime));
        if (Number.isFinite(Number(raw.lastRequestAt))) lastRequestAt = Math.max(0, Number(raw.lastRequestAt));
        if (raw.dateKey === todayStr) {
          if (Number.isFinite(Number(raw.usedToday))) usedToday = Math.max(0, Number(raw.usedToday));
          if (Number.isFinite(Number(raw.usedAppToday))) usedAppToday = Math.max(0, Number(raw.usedAppToday));
          if (Number.isFinite(Number(raw.usedBotToday))) usedBotToday = Math.max(0, Number(raw.usedBotToday));
          if (Array.isArray(raw.perKeyUsed)) {
            perKeyUsed = [Number(raw.perKeyUsed[0]) || 0, Number(raw.perKeyUsed[1]) || 0, Number(raw.perKeyUsed[2]) || 0];
          }
        }
      }
    }
  } catch (e) {}
  totalAllTime = Math.max(totalAllTime, usedToday);
  const remainingToday = Math.max(0, limitPerDay - usedToday);
  const pctRemaining = Math.round((remainingToday / limitPerDay) * 100);
  return {
    hasKey: keyCount > 0,
    keyCount,
    keys: rawKeys,
    limitPerDay,
    usedToday,
    usedAppToday,
    usedBotToday,
    totalAllTime,
    lastRequestAt,
    perKeyUsed,
    remainingToday,
    pctRemaining,
    dateKey: todayStr
  };
}

export function notifyServerGeminiUsage(usedKey = "", modelId = "", meta = {}) {
  try {
    const st = store.getState();
    const up = st?.userProfile || {};
    const fid = String(meta?.fisherId || up.fisherId || "FP_77RZ0001").trim().toUpperCase();
    const callsign = String(meta?.callsign || up.login || up.callsign || "Рыболов").trim();
    const envName = typeof window !== "undefined" && typeof window.__KLEV_GET_ERROR_AUTHOR_META__ === "function"
      ? (window.__KLEV_GET_ERROR_AUTHOR_META__().env || "WEB")
      : "WEB";
    const nowTs = Date.now();
    const entry = {
      id: `GAPI_${nowTs.toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      ts: nowTs,
      source: "app",
      fisherId: fid,
      callsign,
      env: envName,
      keySlot: Number(meta?.keySlot) || 1,
      model: modelId || "gemini-2.5-flash",
      httpStatus: Number(meta?.httpStatus) || 200,
      latencyMs: Number(meta?.latencyMs) || 180,
      action: String(meta?.action || "Ихтио-Сканер: фото рыбы").slice(0, 90),
      verifiedHttp200: true
    };
    if (typeof localStorage !== "undefined") {
      const qRaw = JSON.parse(localStorage.getItem(LOCAL_GEMINI_QUOTA_STORAGE) || "{}") || {};
      const recArr = Array.isArray(qRaw.recentCalls) ? qRaw.recentCalls : [];
      recArr.unshift(entry);
      qRaw.recentCalls = recArr.slice(0, 25);
      qRaw.lastHttpStatus = entry.httpStatus;
      qRaw.lastLatencyMs = entry.latencyMs;
      localStorage.setItem(LOCAL_GEMINI_QUOTA_STORAGE, JSON.stringify(qRaw));
    }
    if (typeof fetch !== "function") return;
    const payloadStr = JSON.stringify({
      usedKey: String(usedKey || "").slice(0, 12),
      keySlot: (Number(meta?.keySlot) || 1) - 1,
      model: entry.model,
      source: "app",
      fisherId: fid,
      callsign,
      env: envName,
      httpStatus: entry.httpStatus,
      latencyMs: entry.latencyMs,
      action: entry.action,
      ts: nowTs
    });
    const u = `${RELAY_WORKER_URL}/api/ai/record-usage?payload=${encodeURIComponent(payloadStr)}&_t=${nowTs}`;
    fetch(u, { method: "GET", mode: "cors", credentials: "omit" }).catch(() => {});
  } catch (e) {}
}

export function incrementLocalGeminiQuotaUsed(serverQuotaObj = null) {
  const todayStr = new Date().toISOString().slice(0, 10);
  const cur = getLocalGeminiQuotaState();
  const nextUsed = (serverQuotaObj && Number.isFinite(Number(serverQuotaObj.usedToday)))
    ? Math.max(cur.usedToday + 1, Number(serverQuotaObj.usedToday))
    : (cur.usedToday + 1);
  const nextApp = (serverQuotaObj && Number.isFinite(Number(serverQuotaObj.usedAppToday)))
    ? Math.max(cur.usedAppToday + 1, Number(serverQuotaObj.usedAppToday))
    : (cur.usedAppToday + 1);
  const nextBot = (serverQuotaObj && Number.isFinite(Number(serverQuotaObj.usedBotToday)))
    ? Math.max(cur.usedBotToday, Number(serverQuotaObj.usedBotToday))
    : cur.usedBotToday;
  const nextTotal = Math.max(nextUsed, cur.totalAllTime + 1, Number(serverQuotaObj?.totalAllTime) || 0);
  const nextPerKey = Array.isArray(serverQuotaObj?.perKeyUsed)
    ? serverQuotaObj.perKeyUsed.slice(0, 3)
    : [(cur.perKeyUsed[0] || 0) + 1, cur.perKeyUsed[1] || 0, cur.perKeyUsed[2] || 0];
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(LOCAL_GEMINI_QUOTA_STORAGE, JSON.stringify({
        dateKey: todayStr,
        usedToday: nextUsed,
        usedAppToday: nextApp,
        usedBotToday: nextBot,
        totalAllTime: nextTotal,
        lastRequestAt: Date.now(),
        perKeyUsed: nextPerKey,
        limitPerDay: cur.limitPerDay
      }));
    }
  } catch (e) {}
  return getLocalGeminiQuotaState();
}

const CLIENT_GEMINI_MODELS_CASCADE = [
  "gemini-2.5-flash",
  "gemini-2.5-pro",
  "gemini-3-flash-preview",
  "gemini-2.5-flash-lite",
  "gemini-3.1-flash-lite-preview",
  "gemini-2.0-flash"
];

let _clientNeedsGeoRelay = false;

async function _postGeminiWithGeoRelay(rawUrl, bodyStr, timeoutMs) {
  const execPost = async (targetUrl, contentType, ms) => {
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), ms) : null;
    try {
      const res = await fetch(targetUrl, {
        method: "POST",
        headers: { "Content-Type": contentType },
        body: bodyStr,
        signal: ctrl?.signal
      }).catch(() => null);
      if (timer) clearTimeout(timer);
      return res;
    } catch (e) {
      if (timer) clearTimeout(timer);
      return null;
    }
  };

  if (!_clientNeedsGeoRelay) {
    const directRes = await execPost(rawUrl, "application/json", Math.min(timeoutMs, 6500));
    if (directRes && directRes.ok) {
      return { res: directRes, errTxt: "" };
    }
    if (directRes) {
      const errTxt = await directRes.text().catch(() => "");
      if (/location is not supported|FAILED_PRECONDITION/i.test(errTxt)) {
        _clientNeedsGeoRelay = true;
      } else {
        return { res: directRes, errTxt };
      }
    } else {
      _clientNeedsGeoRelay = true;
    }
  }


  return { res: null, errTxt: "Network/Geo relay unreachable" };
}

export async function callGeminiClientSmart(apiKeyOrKeys, contentsPayload, genConfig = {}, timeoutMs = 12000) {
  const keyList = (Array.isArray(apiKeyOrKeys) ? apiKeyOrKeys : String(apiKeyOrKeys || "").split(","))
    .map(k => String(k || "").trim().replace(/^["'\s]+|["'\s]+$/g, ""))
    .filter(k => k.length >= 16)
    .slice(0, 3);
  if (keyList.length === 0) return { ok: false, status: 400, errorText: "Empty key" };
  let lastRes = { ok: false, status: 400, errorText: "No keys succeeded" };
  for (let kIdx = 0; kIdx < keyList.length; kIdx++) {
    const singleRes = await _callGeminiClientSingleKey(keyList[kIdx], contentsPayload, genConfig, timeoutMs);
    if (singleRes && singleRes.ok) {
      return { ...singleRes, usedKeyIndex: kIdx, usedKey: keyList[kIdx] };
    }
    lastRes = singleRes || lastRes;
  }
  return lastRes;
}

async function _callGeminiClientSingleKey(apiKey, contentsPayload, genConfig = {}, timeoutMs = 12000) {
  const tStart = Date.now();
  const cleanKey = String(apiKey || "").trim().replace(/^["'\s]+|["'\s]+$/g, "");
  if (!cleanKey) return { ok: false, status: 400, errorText: "Empty key" };
  const candidates = [];
  try {
    if (typeof localStorage !== "undefined") {
      const savedMod = String(localStorage.getItem("klev_gemini_active_model_v2") || "").trim();
      if (savedMod && savedMod.startsWith("gemini-") && !/lite/i.test(savedMod)) {
        candidates.push(savedMod);
      }
    }
  } catch (e) {}
  for (const fb of CLIENT_GEMINI_MODELS_CASCADE) {
    if (!candidates.includes(fb)) candidates.push(fb);
  }
  let listModelsChecked = false;
  const discoverModels = async () => {
    if (listModelsChecked) return;
    listModelsChecked = true;
    try {
      const lCtrl = typeof AbortController !== "undefined" ? new AbortController() : null;
      const lTimer = lCtrl ? setTimeout(() => lCtrl.abort(), 3500) : null;
      const listUrl = "https://generativelanguage.googleapis.com/v1beta/models?key=" + encodeURIComponent(cleanKey);
      let lRes = await fetch(listUrl, { method: "GET", signal: lCtrl?.signal }).catch(() => null);
      if (lTimer) clearTimeout(lTimer);
      if (!lRes || !lRes.ok) {
        lRes = null;
      }
      if (lRes && lRes.ok) {
        const lData = await lRes.json().catch(() => null);
        if (lData && Array.isArray(lData.models)) {
          for (const m of lData.models) {
            const methods = Array.isArray(m.supportedGenerationMethods) ? m.supportedGenerationMethods : [];
            if (!methods.includes("generateContent")) continue;
            const id = String(m.name || "").replace(/^models\//, "");
            if (!id.startsWith("gemini-")) continue;
            if (/embedding|imagen|veo|tts|audio|aqa|bisect|learnlm|robotics|computer-use|-image$|1\.0/i.test(id)) continue;
            if (!candidates.includes(id)) candidates.push(id);
          }
        }
      }
    } catch (e) {}
  };
  let lastStatus = 0;
  let lastErrorText = "";
  const maxAttempts = Math.min(6, candidates.length);
  for (let i = 0; i < maxAttempts; i++) {
    const modelId = candidates[i];
    const supportsThinkingCap = /^gemini-(2\.5|3)/i.test(modelId) && !/pro/i.test(modelId);
    const cfgVariants = supportsThinkingCap
      ? [
          { temperature: genConfig.temperature ?? 0.15, maxOutputTokens: genConfig.maxOutputTokens ?? 4096, thinkingConfig: { thinkingBudget: 512 } },
          { temperature: genConfig.temperature ?? 0.15, maxOutputTokens: genConfig.maxOutputTokens ?? 4096 }
        ]
      : [
          { temperature: genConfig.temperature ?? 0.15, maxOutputTokens: genConfig.maxOutputTokens ?? 4096 }
        ];
    for (let cIdx = 0; cIdx < cfgVariants.length; cIdx++) {
      try {
        const gUrl = "https://generativelanguage.googleapis.com/v1beta/models/" + modelId + ":generateContent?key=" + encodeURIComponent(cleanKey);
        const bodyStr = JSON.stringify({
          contents: contentsPayload,
          generationConfig: cfgVariants[cIdx]
        });
        const { res: gRes, errTxt } = await _postGeminiWithGeoRelay(gUrl, bodyStr, timeoutMs);
        if (!gRes) break;
        lastStatus = gRes.status;
        if (gRes.ok) {
          const gJson = await gRes.json().catch(() => null);
          const parts = gJson?.candidates?.[0]?.content?.parts || [];
          const nonThought = parts.filter(p => !p.thought && typeof p.text === "string" && p.text.trim());
          const rawTxt = (nonThought.length > 0 ? nonThought.map(p => p.text).join("\n") : parts.map(p => p.text || "").join("\n")).trim();
          if (rawTxt) {
            try {
              if (typeof localStorage !== "undefined") localStorage.setItem("klev_gemini_active_model_v2", modelId);
            } catch (e) {}
            return { ok: true, model: modelId, status: 200, latencyMs: Math.max(15, Date.now() - tStart), json: gJson, text: rawTxt };
          }
          if (cIdx < cfgVariants.length - 1) continue;
        }
        lastErrorText = errTxt;
        if (gRes.status === 400 && cIdx < cfgVariants.length - 1) {
          continue;
        }
        if (gRes.status === 400 || gRes.status === 403) {
          if (/API_KEY_INVALID|PERMISSION_DENIED/i.test(errTxt)) {
            break;
          }
        }
        if (gRes.status === 404) {
          await discoverModels();
          const suggested = errTxt.match(/models\/(gemini-[a-z0-9.-]+)/i);
          if (suggested && suggested[1] && !candidates.includes(suggested[1])) {
            candidates.splice(i + 1, 0, suggested[1]);
          }
        }
        break;
      } catch (e) {
        break;
      }
    }
    if (/API_KEY_INVALID|PERMISSION_DENIED/i.test(lastErrorText)) break;
  }
  return {
    ok: false,
    model: candidates[0] || "gemini-2.5-flash",
    status: lastStatus,
    errorText: lastErrorText
  };
}

function loadLocalVisionCache() {
  try {
    if (typeof localStorage === "undefined") return {};
    return JSON.parse(localStorage.getItem(LOCAL_VISION_CACHE_KEY) || "{}") || {};
  } catch (e) {
    return {};
  }
}

function saveLocalVisionCache(hashKey, resultObj) {
  try {
    if (typeof localStorage === "undefined" || !hashKey || hashKey === "0000000000000000") return;
    const cache = loadLocalVisionCache();
    const keys = Object.keys(cache);
    if (keys.length > 80) delete cache[keys[0]];
    cache[hashKey] = resultObj;
    localStorage.setItem(LOCAL_VISION_CACHE_KEY, JSON.stringify(cache));
  } catch (e) {}
}

/**
 * Прямое распознавание рыбы по фото через Gemini Vision (и многоканальный Cloudflare Worker шлюз)
 * без рамок, квадратов и без подставных заглушек
 */
export async function analyzeFishPhotoHybrid(imgSrc, bypassCache = false) {
  const s = store.getState();
  const basinCode = s.basinCode || "arctic_ob_taz";
  const basinName = BASIN_CONFIGS[basinCode]?.name || "Водоёмы РФ";
  const locLabel = ((s.locLabel && !String(s.locLabel).includes('определяется')) ? s.locLabel : '') || s.locAdmin2 || ((s.locAdmin1 && s.locAdmin1 !== 'Регион РФ') ? s.locAdmin1 : '') || "Водоёмы РФ";

  const feat = await extractPhotoVisualFeatures(imgSrc);
  const cacheHashKey = feat.dhash;

  // 1. Проверяем локальный кэш по dHash фотографии (если не нажата кнопка «Повторить»)
  if (!bypassCache && cacheHashKey && cacheHashKey.length === 16 && cacheHashKey !== "0000000000000000") {
    const localCache = loadLocalVisionCache();
    const cachedEntry = localCache[cacheHashKey];
    if (cachedEntry && cachedEntry.parsedResult && Array.isArray(cachedEntry.parsedResult.topMatches) && cachedEntry.parsedResult.topMatches.length > 0) {
      const pr = cachedEntry.parsedResult;
      const hydratedMatches = pr.topMatches.map(m => ({
        ...m,
        fish: FISH_DB.find(f => f.id === m.fishId) || m.fish || FISH_DB[0]
      }));
      return {
        ok: true,
        engine: cachedEntry.engine || "Google Gemini Vision ИИ (кэш)",
        sourceMode: cachedEntry.engine || "Google Gemini Vision ИИ",
        basinCode,
        basinName,
        sceneTitle: pr.sceneTitle,
        sizeText: pr.sizeText,
        fullText: pr.fullText,
        morphNote: hydratedMatches[0].reason,
        primaryMatch: hydratedMatches[0],
        topMatch: hydratedMatches[0],
        isMultipleFish: Boolean(pr.isMultipleFish || (pr.detectedFish && pr.detectedFish.length > 1)),
        detectedFish: pr.detectedFish ? pr.detectedFish.map(m => ({ ...m, fish: FISH_DB.find(f => f.id === m.fishId) || m.fish || FISH_DB[0] })) : hydratedMatches.filter(m => m.isFromMultiFishPhoto),
        topMatches: hydratedMatches,
        matches: hydratedMatches,
        estimatedLengthCm: hydratedMatches[0].estimatedLengthCm,
        estimatedWeightKg: hydratedMatches[0].estimatedWeightKg,
        thumbDataUrl: feat.thumbDataUrl || imgSrc,
        roiDataUrl: feat.thumbDataUrl || imgSrc
      };
    }
  }

  // Если локально ключ ещё не синхронизирован с сервера — подтягиваем его перед запросом
  await ensureGeminiKeySyncedFromServer().catch(() => {});

  const apiDataUrl = feat.apiDataUrl || feat.thumbDataUrl || imgSrc || "";
  const pureB64 = feat.pureB64 || (apiDataUrl.includes(",") ? apiDataUrl.split(",")[1] : apiDataUrl);

  const regionHint = locLabel ? `Регион съёмки: ${locLabel} (${basinName}).` : `Регион съёмки: ${basinName}.`;
  const DIRECT_FISH_PROMPT =
    `Ты — эксперт-ихтиолог РФ. Точно определи вид рыбы на фото, её реальную полную длину (TL, в см) и реальный вес (в граммах или кг). ${regionHint}\n` +
    "1. ТОЧНАЯ ДИАГНОСТИКА МЕЛКИХ И СТАЙНЫХ РЫБ: Если на фото стайка мелких рыб в мелкоячеистой сетке/малявочнице/подсаке (ячея 5–8 мм), внимательно проверь форму тела и чешую! Не называй любую мелкую рыбу плотвой: у плотвы высокое сжатое с боков тело, крупная серебристая чешуя и красные глаза/плавники. Если тело вальковатое/прогонистое, чешуя очень мелкая, окраска золотисто-бурая/оливковая с тёмной спинкой или крапом — это озёрный/речной гольян (Phoxinus), елец (Leuciscus), пескарь (Gobio), верховка (Leucaspius) или тугун (Coregonus tugun). Их реальная длина по масштабу ячеи малявочницы 6–11 см, вес 8–22 г!\n" +
    "2. КАЛИБРОВКА ТРОФЕЙНЫХ ЭКЗЕМПЛЯРОВ В РУКАХ РЫБОЛОВА: Если рыбу держит взрослый человек, используй антропометрические эталоны: ширина плеч мужчины в куртке = 55–58 см, размах локтей = 90–95 см, ширина ладони = 10 см, высота сапога = 42 см, диаметр баллона ПВХ-лодки = 46–50 см. Если крупная щука, таймень, нельма или судак выступает за оба плеча/бедра рыболова и хвост/тело изогнуты по дуге, обязательно прибавь +10–14% на перспективу и изгиб тела и учитывай массивный обхват спины северных трофеев (не занижай длину и вес!).\n" +
    "3. Не путай сиговых рыб (сиг-пыжьян, пелядь, чир, тугун, ряпушка, муксун — есть жировой плавник) и карповых (гольян, елец, плотва, язь — без жирового плавника) с хариусом.\n" +
    "Верни ТОЛЬКО валидный JSON:\n" +
    '{"fishNameRu":"точное название рыбы","fishNameLat":"латинское название","confidence":96,"lengthCm":25,"weightGrams":220,"sizeText":"Длина ~25 см • Вес ~220 г","isMultipleFish":false,"fishCount":1,"traits":"ключевые морфологические признаки на снимке","fullText":"развёрнутое заключение ихтиолога по виду, пропорциям и весу","detectedFish":[{"fishNameRu":"название","positionLabel":"по центру","lengthCm":25,"weightGrams":220,"traits":"признаки"}]}';

  let lastWorkerErrorMsg = "";
  let lastWorkerErrorCode = "";

  if (typeof fetch === "function" && pureB64 && pureB64.length > 100) {
    const geminiQuota = getLocalGeminiQuotaState();
    const activeClientKey = getStoredGeminiApiKey();
    const authCtx = getScannerAuthContext();
    const authPayloadFields = {
      fisherId: authCtx.fisherId,
      login: authCtx.login,
      deviceId: authCtx.deviceId,
      sessionToken: authCtx.sessionToken,
      authTokenHash: authCtx.authTokenHash,
      ...(authCtx.adminToken ? { adminToken: authCtx.adminToken } : {})
    };
    const directAuthHeaders = {
      "Content-Type": "text/plain;charset=UTF-8",
      ...(authCtx.sessionToken || authCtx.authTokenHash ? { "X-Auth-Token": authCtx.sessionToken || authCtx.authTokenHash } : {}),
      ...(authCtx.fisherId ? { "X-Fisher-Id": authCtx.fisherId } : {}),
      ...(authCtx.adminToken ? { "X-Admin-Token": authCtx.adminToken } : {})
    };

    // 2А. Многоканальный запрос к Cloudflare Worker /api/ai/identify-fish:
    // Сначала прямой POST (12 сек для ожидания ответа Gemini Vision), а при гео-ограничении узла или сетевом сбое шлюза —
    // автоматический повтор с forceRelay: true и резервная пакетная передача чанков через E2E GET-каскад workerFetch
    const payload = {
      ...authPayloadFields,
      basinCode,
      locLabel,
      dhash: feat.dhash,
      roiDhash: feat.roiDhash,
      imageBase64: pureB64,
      ...(activeClientKey && activeClientKey.length >= 16 ? { geminiApiKey: activeClientKey } : {}),
      bypassCache: true,
      ...(bypassCache === true ? { forceRelay: true } : {})
    };
    const workerBodyStr = JSON.stringify(payload);

    const TERMINAL_WORKER_ERROR_CODES = new Set([
      "NO_KEYS_CONFIGURED",
      "API_KEY_INVALID",
      "BETA_RESTRICTED",
      "USER_DAILY_LIMIT_REACHED",
      "USER_COOLDOWN"
    ]);
    const recordWorkerErrorDiagnostic = (wRes, wJson) => {
      if (wJson?.userAiQuota && typeof window !== "undefined") {
        window.__klevUserVipSnap = wJson.userAiQuota;
      }
      if (!wRes || !wRes.ok || !wJson?.ok) {
        if (typeof wJson?.errorCode === "string" && wJson.errorCode.trim()) {
          lastWorkerErrorCode = wJson.errorCode.trim();
        }
        if (typeof wJson?.error === "string" && wJson.error.trim()) {
          lastWorkerErrorMsg = wJson.error.trim();
        }
      }
    };
    const buildWorkerHttpError = (wRes, wJson, fallbackLabel) => {
      const errCode = String(wJson?.errorCode || "").trim();
      const err = new Error(wJson?.error || (fallbackLabel + (wRes?.status || 0)));
      if (errCode) err.errorCode = errCode;
      if (TERMINAL_WORKER_ERROR_CODES.has(errCode) || Number(wRes?.status) === 403) {
        err.isTerminalWorkerError = true;
      }
      return err;
    };

    const parseWorkerResponseObj = (data) => {
      if (!data || !data.ok) {
        if (typeof data?.error === "string" && data.error.trim()) {
          lastWorkerErrorMsg = data.error.trim();
        }
      }
      const eng = String(data?.engine || "");
      const isOldFallback = eng.includes("v2.5.3") || eng.includes("Морфометрическое ядро") || eng.includes("Гибридный");
      if (!data || !data.ok || isOldFallback) throw new Error(data?.error || "Worker not ok");
      const parsed = data.rawGeminiText
        ? parseGeminiFishResponse(data.rawGeminiText)
        : parseGeminiFishResponse(JSON.stringify(data));
      if (!parsed || !parsed.topMatches || parsed.topMatches.length === 0) throw new Error("Empty parse");
      return { data, parsed };
    };

    const sendDirectIdentifyPost = async (bodyPayload, timeoutMs = 12000) => {
      const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
      try {
        const wRes = await fetch(`${RELAY_WORKER_URL}/api/ai/identify-fish`, {
          method: "POST",
          headers: directAuthHeaders,
          body: JSON.stringify(bodyPayload),
          mode: "cors",
          credentials: "omit",
          signal: ctrl?.signal
        });
        if (timer) clearTimeout(timer);
        const wJson = wRes ? await wRes.json().catch(() => null) : null;
        recordWorkerErrorDiagnostic(wRes, wJson);
        return { wRes, wJson };
      } catch (err) {
        if (timer) clearTimeout(timer);
        throw err;
      }
    };

    const callDirectPostFast = async (timeoutMs = 12000) => {
      let { wRes, wJson } = await sendDirectIdentifyPost(payload, timeoutMs);
      if (!wRes || !wRes.ok || !wJson?.ok) {
        const errCode = String(wJson?.errorCode || "").trim();
        const status = Number(wRes?.status || 0);
        const isTerminalConfigOrAuthError =
          errCode === "NO_KEYS_CONFIGURED" ||
          errCode === "API_KEY_INVALID" ||
          errCode === "BETA_RESTRICTED" ||
          status === 403;
        const shouldAutoRetryForceRelay =
          !isTerminalConfigOrAuthError &&
          (wJson?.errorCode === "GEO_LOCATION_UNSUPPORTED" ||
            wJson?.errorCode === "NETWORK_UNREACHABLE" ||
            status === 502 ||
            status === 504);
        if (shouldAutoRetryForceRelay) {
          ({ wRes, wJson } = await sendDirectIdentifyPost({ ...payload, forceRelay: true }, timeoutMs));
        }
      }
      if (!wRes || !wRes.ok) {
        throw buildWorkerHttpError(wRes, wJson, "Direct HTTP ");
      }
      if (wJson?.userAiQuota && typeof window !== 'undefined') {
        window.__klevUserVipSnap = wJson.userAiQuota;
      }
      return parseWorkerResponseObj(wJson);
    };

    const callSingleShotCompactGetRelay = async () => {
      const compactImg = feat.microB64 || feat.relayB64 || pureB64;
      const sRes = await workerFetch('/api/ai/identify-fish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...authPayloadFields,
          basinCode,
          locLabel,
          dhash: feat.dhash,
          imageBase64: compactImg,
          bypassCache: true,
          ...(bypassCache === true ? { forceRelay: true } : {})
        })
      }, 18000, 1);
      const sData = sRes ? await sRes.json().catch(() => null) : null;
      recordWorkerErrorDiagnostic(sRes, sData);
      if (!sRes || !sRes.ok) throw buildWorkerHttpError(sRes, sData, 'Single-shot GET relay HTTP ');
      return parseWorkerResponseObj(sData);
    };

    const callPostProxyWorkerRelay = async () => {
      const relayUrl = `${RELAY_WORKER_URL}/api/ai/identify-fish`;
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), 14000) : null;
      try {
        const pRes = await fetch(relayUrl, {
          method: 'POST',
          headers: directAuthHeaders,
          body: JSON.stringify({ ...payload, forceRelay: true }),
          mode: 'cors',
          credentials: 'omit',
          signal: ctrl?.signal
        });
        if (timer) clearTimeout(timer);
        const pData = pRes ? await pRes.json().catch(() => null) : null;
        recordWorkerErrorDiagnostic(pRes, pData);
        if (!pRes || !pRes.ok) throw buildWorkerHttpError(pRes, pData, 'PostRelay HTTP ');
        return parseWorkerResponseObj(pData);
      } catch (e) {
        if (timer) clearTimeout(timer);
        throw e;
      }
    };

    const callChunkedCloudRelay = async () => {
      const b64ToSend = feat.relayB64 || pureB64;
      const chunkSize = 1350; // <= 1.35 КБ на чанк -> URL ?e2e= менее 2.2 КБ (укладывается в лимит 4 КБ стандартного HTTP GET)
      const chunks = [];
      for (let i = 0; i < b64ToSend.length; i += chunkSize) {
        chunks.push(b64ToSend.slice(i, i + chunkSize));
      }
      const scanId = `SC_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`.toUpperCase();
      try {
        // Сначала отправляем 0-й чанк и проверяем, поддерживает ли воркер пакетный режим chunkMode
        const firstRes = await workerFetch('/api/ai/identify-fish', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...authPayloadFields,
            chunkMode: 'put',
            scanId,
            idx: 0,
            total: chunks.length,
            data: chunks[0]
          })
        }, 7000, 1);
        const firstJson = firstRes ? await firstRes.json().catch(() => null) : null;
        recordWorkerErrorDiagnostic(firstRes, firstJson);
        if (!firstJson || !firstJson.ok || typeof firstJson.savedIdx !== 'number') {
          throw new Error(firstJson?.error || 'Worker chunkMode not active or chunk 0 failed');
        }
        // Загружаем остальные чанки батчами по 3 параллельно
        for (let bStart = 1; bStart < chunks.length; bStart += 3) {
          const batch = chunks.slice(bStart, bStart + 3);
          await Promise.all(batch.map(async (chunkData, offsetIdx) => {
            const idx = bStart + offsetIdx;
            const cRes = await workerFetch('/api/ai/identify-fish', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                ...authPayloadFields,
                chunkMode: 'put',
                scanId,
                idx,
                total: chunks.length,
                data: chunkData
              })
            }, 7000, 1);
            const cJson = cRes ? await cRes.json().catch(() => null) : null;
            if (!cJson || !cJson.ok || typeof cJson.savedIdx !== 'number') {
              throw new Error(`Chunk ${idx} upload failed`);
            }
          }));
        }
        // Запускаем распознавание собранного снимка на воркере (без передачи directPrompt в URL!)
        const execRes = await workerFetch('/api/ai/identify-fish', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...authPayloadFields,
            chunkMode: 'exec',
            scanId,
            total: chunks.length,
            basinCode,
            locLabel,
            dhash: feat.dhash,
            roiDhash: feat.roiDhash,
            ...(activeClientKey && activeClientKey.length >= 16 ? { geminiApiKey: activeClientKey } : {}),
            bypassCache: true,
            ...(bypassCache === true ? { forceRelay: true } : {})
          })
        }, 20000, 1);
        const execData = execRes ? await execRes.json().catch(() => null) : null;
        recordWorkerErrorDiagnostic(execRes, execData);
        if (!execRes || !execRes.ok) throw buildWorkerHttpError(execRes, execData, 'Chunked exec HTTP ');
        return parseWorkerResponseObj(execData);
      } catch (_chunkErr) {
        if (_chunkErr?.isTerminalWorkerError || _chunkErr?.errorCode === "USER_DAILY_LIMIT_REACHED") {
          throw _chunkErr;
        }
        // Если воркер ещё не обновлён или чанки не прошли — пробуем параллельно одиночный компактный E2E GET-пакет и POST-ретранслятор
        return await Promise.any([
          callSingleShotCompactGetRelay(),
          callPostProxyWorkerRelay()
        ]);
      }
    };

    try {
      let workerWinner = null;
      try {
        workerWinner = await callDirectPostFast(12000);
      } catch (_directErr) {
        if (_directErr?.isTerminalWorkerError || _directErr?.errorCode === "USER_DAILY_LIMIT_REACHED") {
          throw _directErr;
        }
        workerWinner = await callChunkedCloudRelay();
      }
      if (workerWinner && workerWinner.parsed) {
        const { data: cloudData, parsed: parsedFromRaw } = workerWinner;
        if (cloudData.aiQuota) incrementLocalGeminiQuotaUsed(cloudData.aiQuota);
        const engLabel = cloudData.engine || "Google Gemini Vision ИИ";
        if (cacheHashKey) {
          saveLocalVisionCache(cacheHashKey, { engine: engLabel, parsedResult: parsedFromRaw });
        }
        return {
          ok: true,
          engine: engLabel,
          sourceMode: engLabel,
          basinCode,
          basinName,
          sceneTitle: parsedFromRaw.sceneTitle,
          sizeText: parsedFromRaw.sizeText,
          fullText: parsedFromRaw.fullText,
          morphNote: parsedFromRaw.topMatches[0].reason,
          primaryMatch: parsedFromRaw.topMatches[0],
          topMatch: parsedFromRaw.topMatches[0],
          isMultipleFish: Boolean(parsedFromRaw.isMultipleFish),
          detectedFish: parsedFromRaw.detectedFish || parsedFromRaw.topMatches.filter(m => m.isFromMultiFishPhoto),
          topMatches: parsedFromRaw.topMatches,
          matches: parsedFromRaw.topMatches,
          estimatedLengthCm: parsedFromRaw.estimatedLengthCm,
          estimatedWeightKg: parsedFromRaw.estimatedWeightKg,
          thumbDataUrl: feat.thumbDataUrl || imgSrc,
          roiDataUrl: feat.thumbDataUrl || imgSrc
        };
      }
    } catch (e) {
      const innerErrs = Array.isArray(e?.errors) ? e.errors : [];
      const terminalInner = innerErrs.find((it) => it?.isTerminalWorkerError || it?.errorCode === "USER_DAILY_LIMIT_REACHED");
      const termErr = (e?.isTerminalWorkerError || e?.errorCode === "USER_DAILY_LIMIT_REACHED") ? e : terminalInner;
      if (termErr || lastWorkerErrorCode === "USER_DAILY_LIMIT_REACHED") {
        const errCode = termErr?.errorCode || lastWorkerErrorCode || "USER_DAILY_LIMIT_REACHED";
        const defaultLimitMsg = errCode === "USER_DAILY_LIMIT_REACHED"
          ? "Суточный лимит сканирований исчерпан. Обновится в 00:00 МСК."
          : "Запрос отклонён сервером.";
        return {
          ok: false,
          errorCode: errCode,
          error: termErr?.message || lastWorkerErrorMsg || defaultLimitMsg,
          thumbDataUrl: feat.thumbDataUrl || imgSrc,
          roiDataUrl: feat.thumbDataUrl || imgSrc
        };
      }
    }

    // 2Б. Вызов Google Gemini Pro/Flash Vision API с ключом пользователя (через резервный облачный канал)
    if (geminiQuota.hasKey && geminiQuota.remainingToday > 0) {
      const gKey = geminiQuota.keys[0];
      try {
        const smartRes = await callGeminiClientSmart(
          gKey,
          [{
            parts: [
              { text: DIRECT_FISH_PROMPT },
              { inline_data: { mime_type: "image/jpeg", data: pureB64 } }
            ]
          }],
          { temperature: 0.15, maxOutputTokens: 4096 },
          13000
        );
        if (smartRes && smartRes.ok && smartRes.text) {
          const parsed = parseGeminiFishResponse(smartRes.text);
          if (parsed && parsed.topMatches.length > 0) {
            incrementLocalGeminiQuotaUsed();
            notifyServerGeminiUsage(smartRes.usedKey || gKey, smartRes.model, {
              keySlot: (Number(smartRes.usedKeyIndex) || 0) + 1,
              httpStatus: 200,
              latencyMs: smartRes.latencyMs || 210,
              action: `Скан фото: ${parsed.topMatches[0]?.fish?.name || 'Рыба'}`
            });
            const engLabel = `Google ${smartRes.model || "Gemini Vision"} ИИ`;
            if (cacheHashKey) {
              saveLocalVisionCache(cacheHashKey, { engine: engLabel, parsedResult: parsed });
            }
            return {
              ok: true,
              engine: engLabel,
              sourceMode: engLabel,
              basinCode,
              basinName,
              sceneTitle: parsed.sceneTitle,
              sizeText: parsed.sizeText,
              fullText: parsed.fullText,
              morphNote: parsed.topMatches[0].reason,
              primaryMatch: parsed.topMatches[0],
              topMatch: parsed.topMatches[0],
              isMultipleFish: Boolean(parsed.isMultipleFish),
              detectedFish: parsed.detectedFish || parsed.topMatches.filter(m => m.isFromMultiFishPhoto),
              topMatches: parsed.topMatches,
              matches: parsed.topMatches,
              estimatedLengthCm: parsed.estimatedLengthCm,
              estimatedWeightKg: parsed.estimatedWeightKg,
              thumbDataUrl: feat.thumbDataUrl || imgSrc,
              roiDataUrl: feat.thumbDataUrl || imgSrc
            };
          }
        }
      } catch (e) {}
    }

    // 2В. Резервный мультимодальный облачный Vision-шлюз (Direct + US/EU Relay)
    const pollBodyStr = JSON.stringify({
      model: "openai",
      temperature: 0.15,
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: DIRECT_FISH_PROMPT },
            { type: "image_url", image_url: { url: `data:image/jpeg;base64,${pureB64}` } }
          ]
        }
      ]
    });
    const tryPollinations = async (pUrl, ms) => {
      const pCtrl = typeof AbortController !== "undefined" ? new AbortController() : null;
      const pTimer = pCtrl ? setTimeout(() => pCtrl.abort(), ms) : null;
      try {
        const pRes = await fetch(pUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: pollBodyStr,
          signal: pCtrl?.signal
        });
        if (pTimer) clearTimeout(pTimer);
        if (!pRes || !pRes.ok) throw new Error("poll failed");
        const pJson = await pRes.json();
        const rawTxt = String(pJson?.choices?.[0]?.message?.content || "").trim();
        const parsed = parseGeminiFishResponse(rawTxt);
        if (!parsed || !parsed.topMatches?.length) throw new Error("poll parse empty");
        return parsed;
      } catch (err) {
        if (pTimer) clearTimeout(pTimer);
        throw err;
      }
    };
    try {
      const pollParsed = await Promise.any([
        tryPollinations("https://text.pollinations.ai/openai", 9500)
      ]);
      if (pollParsed && pollParsed.topMatches.length > 0) {
        const engTitle = "Мультимодальная нейросеть Vision ИИ (резервный канал)";
        if (cacheHashKey) {
          saveLocalVisionCache(cacheHashKey, { engine: engTitle, parsedResult: pollParsed });
        }
        return {
          ok: true,
          engine: engTitle,
          sourceMode: engTitle,
          basinCode,
          basinName,
          sceneTitle: pollParsed.sceneTitle,
          sizeText: pollParsed.sizeText,
          fullText: pollParsed.fullText,
          morphNote: pollParsed.topMatches[0].reason,
          primaryMatch: pollParsed.topMatches[0],
          topMatch: pollParsed.topMatches[0],
          topMatches: pollParsed.topMatches,
          matches: pollParsed.topMatches,
          estimatedLengthCm: pollParsed.estimatedLengthCm,
          estimatedWeightKg: pollParsed.estimatedWeightKg,
          thumbDataUrl: feat.thumbDataUrl || imgSrc,
          roiDataUrl: feat.thumbDataUrl || imgSrc
        };
      }
    } catch (e) {}
  }

  return {
    ok: false,
    errorCode: lastWorkerErrorCode || "",
    error: lastWorkerErrorMsg || "Не удалось получить ответ от нейросети Vision ИИ. Проверьте подключение к интернету или нажмите «Повторить».",
    thumbDataUrl: feat.thumbDataUrl || imgSrc,
    roiDataUrl: feat.thumbDataUrl || imgSrc
  };
}
