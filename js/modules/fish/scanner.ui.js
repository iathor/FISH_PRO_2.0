/**
 * @file scanner.ui.js
 * @description Модальное окно фотосканера («ИИ-определитель рыбы по фото»): камера, галерея, квоты, результат и переход в журнал/прогноз.
 */
import { store } from '../../core/store.js?v=2.9.2-r286';
import { router } from '../../core/router.js?v=2.9.2-r286';
import { triggerHaptic } from '../../core/telegram.js?v=2.9.2-r286';
import { workerFetch } from '../circle/circle.module.js?v=2.9.2-r286';
import { FISH_DB, getLocalizedFishDisplayName } from '../../data/species.js?v=2.9.2-r286';
import { renderFishVisual } from '../../ui/svg.js?v=2.9.2-r286';
import { escapeHtml, openModal, closeModal, showToast, flashHighlightElement, createSkeleton } from '../../ui/components.js?v=2.9.2-r286';
import {
  estimateWeightByLengthAndSpecies,
  formatWeightHuman,
  getDefaultTypicalLengthCm,
  requestAppCameraAndPhotoAccess
} from './scanner.vision.js?v=2.9.2-r286';
import {
  LOCAL_VISION_CACHE_KEY,
  saveStoredGeminiApiKey,
  ensureGeminiKeySyncedFromServer,
  getLocalGeminiQuotaState,
  analyzeFishPhotoHybrid
} from './scanner.ai.js?v=2.9.2-r286';

/**
 * Открывает модальное окно «ИИ-определитель рыбы по фото»
 * без дублирования карточек и без рамок/точек на фотографии
 */
export function openFishPhotoScannerModal(options = {}) {
  const stNow = store.getState();
  const up = stNow?.userProfile || {};
  const fid = String(up.fisherId || '').trim().toUpperCase();
  const isTempId = !fid || /^FP_\d{2}RZ\d{4}$/i.test(fid) || (!up.login && !up.pinHash && !up.authTokenHash && fid !== 'FP_89VIP089' && fid !== 'FP_FMP089');
  if (isTempId) {
    showToast('Определение рыбы по фото (ИИ) доступно только зарегистрированным пользователям. Войдите или создайте постоянный ID в Профиле!', 'warn');
    return;
  }
  requestAppCameraAndPhotoAccess();
  ensureGeminiKeySyncedFromServer().catch(() => {});
  let activeResult = null;
  let selectedMatchIdx = 0;
  let currentImgSrc = options.initialImageSrc || "";
  let activeVideoStream = null;
  let cameraFacingMode = "environment";
  let isAnalyzingNow = false;
  let onVipQuotaUpdated = null;

  const syncScannerVipQuota = async () => {
    try {
      let snap = null;
      if (typeof window !== "undefined" && typeof window.__klevSyncVipStatus === "function") {
        snap = await window.__klevSyncVipStatus(false);
      } else if (typeof window !== "undefined" && typeof window.__klevSyncUserVipStatus === "function") {
        snap = await window.__klevSyncUserVipStatus(false);
      } else if (fid) {
        const res = await workerFetch(`/api/vip/status?fisherId=${encodeURIComponent(fid)}`, { method: "GET" }, 7000, 0);
        if (res && res.ok) {
          const j = await res.json().catch(() => null);
          if (j && j.ok && j.vip) {
            snap = j.vip;
            if (typeof window !== "undefined") window.__klevUserVipSnap = snap;
          }
        }
      }
      if (snap && typeof onVipQuotaUpdated === "function") {
        onVipQuotaUpdated(snap);
      }
    } catch (_e) {}
  };
  syncScannerVipQuota();

  const stopCameraStream = () => {
    if (activeVideoStream) {
      try {
        activeVideoStream.getTracks().forEach(t => t.stop());
      } catch (e) {}
      activeVideoStream = null;
    }
  };

  const html = `
    <div id="fishScannerModalRoot" style="display:flex;flex-direction:column;gap:10px;font-size:var(--fs-sm);">
      <div style="padding:12px;text-align:center;color:var(--muted);">Запуск ИИ-определителя...</div>
    </div>
  `;

  openModal(
    'ИИ-определитель рыбы по фото',
    html,
    async (bodyEl) => {
      const root = bodyEl.querySelector("#fishScannerModalRoot") || bodyEl;

      const runAnalysisAndRender = async (imgSrc, forceFresh = false) => {
        stopCameraStream();
        currentImgSrc = imgSrc;
        if (!currentImgSrc) {
          renderScannerView();
          return;
        }
        root.innerHTML = `
          <div class="glass-panel" style="padding:16px 12px;text-align:center;background:var(--panel);border:1px solid var(--border);border-radius:14px;">
            <div style="margin-bottom:10px;border-radius:10px;overflow:hidden;max-height:220px;display:flex;justify-content:center;background:#090f1d;">
              <img src="${currentImgSrc}" alt="Фото" style="max-width:100%;max-height:220px;object-fit:contain;">
            </div>
            <div style="font-weight:900;font-size:14.5px;color:var(--accent);margin-bottom:4px;">
              Gemini Vision ИИ определяет вид рыбы, длину и вес...
            </div>
            <div style="font-size:12px;color:var(--muted);margin-bottom:10px;">
              Анализ морфологических признаков и масштаба снимка
            </div>
            ${createSkeleton(3)}
          </div>
        `;
        isAnalyzingNow = true;
        try {
          activeResult = await analyzeFishPhotoHybrid(currentImgSrc, forceFresh);
        } finally {
          isAnalyzingNow = false;
        }
        selectedMatchIdx = 0;
        if (activeResult && activeResult.ok && activeResult.topMatches?.length > 0) {
          triggerHaptic("success");
          const topFish = activeResult.topMatches[0].fish;
          if (topFish && topFish.id) {
            store.dispatch({ type: "SET_FISH", payload: topFish.id });
          }
        }
        renderScannerView();
      };

      if (typeof window !== "undefined") {
        window.__KLEV_ON_NATIVE_CAMERA_PHOTO__ = (nativeDataUrl) => {
          if (nativeDataUrl && typeof nativeDataUrl === "string" && nativeDataUrl.startsWith("data:image/")) {
            runAnalysisAndRender(nativeDataUrl);
          }
        };
      }

      const startLiveCameraViewfinder = () => {
        stopCameraStream();
        if (typeof window !== "undefined" && window.AndroidBridge && typeof window.AndroidBridge.openNativeCamera === "function") {
          window.AndroidBridge.openNativeCamera();
          return;
        }
        const camInp = root.querySelector("#scannerCameraCaptureInput");
        if (camInp) {
          camInp.value = "";
          camInp.click();
        }
      };

      const renderScannerView = () => {
        const hasPhoto = Boolean(currentImgSrc);
        const hasValidResult = Boolean(hasPhoto && activeResult && activeResult.ok && activeResult.topMatches?.length);
        const activeMatch = hasValidResult ? (activeResult.topMatches[selectedMatchIdx] || activeResult.topMatches[0]) : null;
        const fish = activeMatch ? activeMatch.fish : FISH_DB[0];
        const isRedBook = fish.legal === "redbook";
        const isLicense = fish.legal === "license";
        const curLen = activeMatch ? (activeMatch.estimatedLengthCm || getDefaultTypicalLengthCm(fish.id)) : 25;
        const curWeight = activeMatch ? (activeMatch.estimatedWeightKg || estimateWeightByLengthAndSpecies(fish.id, curLen)) : 0.25;
        const displayTitle = activeMatch?.displayTitle || fish.name;
        const displayLatin = activeMatch?.displayLatin || fish.latin || "";
        const sizeSummaryText = activeMatch?.sizeSummaryText || activeResult?.sizeText || `Длина: ~${curLen} см • Вес: ${formatWeightHuman(curWeight)}`;
        const fullAnalysisText = activeMatch?.fullAnalysisText || activeResult?.fullText || activeMatch?.reason || "";
        const qState = getLocalGeminiQuotaState();
        const vipSnap = (typeof window !== "undefined" && window.__klevUserVipSnap) ? window.__klevUserVipSnap : null;
        const usedToday = Math.max(0, Number(vipSnap?.usedToday ?? 0));
        const dailyLimit = Math.max(1, Number(vipSnap?.dailyLimit ?? (vipSnap?.isVip ? 30 : 3)));
        const remainingToday = vipSnap
          ? Math.max(0, Number(vipSnap.remainingToday ?? (dailyLimit - usedToday)))
          : null;
        const isLimitReached = Boolean(
          activeResult?.errorCode === "USER_DAILY_LIMIT_REACHED" ||
          (vipSnap && !vipSnap.isOwner && remainingToday !== null && remainingToday <= 0)
        );
        const quotaBadgeText = vipSnap
          ? (vipSnap.isOwner
              ? "Владелец: без лимита"
              : (vipSnap.isVip ? `VIP: ${usedToday} из ${dailyLimit}` : `Сканов сегодня: ${usedToday} из ${dailyLimit}`))
          : "";
        const vipLimitBannerHtml = isLimitReached ? `
          <div class="glass-panel" style="padding:10px 12px;border-radius:12px;background:rgba(245,158,11,0.12);border:1px solid rgba(245,158,11,0.55);display:flex;flex-direction:column;gap:8px;text-align:left;">
            <div style="font-size:12px;font-weight:800;color:#fde68a;line-height:1.35;">
              ${escapeHtml(activeResult?.error || `Суточный лимит сканов (${dailyLimit} из ${dailyLimit}) исчерпан. Обновится в 00:00 МСК.`)}
            </div>
            <button type="button" class="pill-btn" id="scannerOpenVipReqBtn" style="width:100%;min-height:40px;font-weight:900;justify-content:center;border-color:rgba(245,158,11,0.65);background:rgba(245,158,11,0.2);color:#fde68a;">
              Оформить VIP
            </button>
          </div>
        ` : "";

        root.innerHTML = `
          <input type="file" id="scannerFileInput" accept="image/*" style="display:none;">
          <input type="file" id="scannerCameraCaptureInput" accept="image/*" capture="environment" style="display:none;">
          ${quotaBadgeText ? `
            <div id="scannerVipQuotaBar" style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 10px;border-radius:10px;background:var(--panel);border:1px solid ${isLimitReached ? "rgba(245,158,11,0.55)" : "var(--border)"};font-size:12px;font-weight:800;">
              <span style="color:${isLimitReached ? "#fbbf24" : (vipSnap?.isVip ? "#fde68a" : "var(--muted)")};">${escapeHtml(quotaBadgeText)}</span>
              ${!vipSnap?.isVip && !vipSnap?.isOwner ? `<button type="button" class="btn btn-sm" id="scannerQuotaVipLinkBtn" style="min-height:44px;padding:2px 8px;font-size:12px;font-weight:800;border-color:rgba(245,158,11,0.5);color:#fde68a;">VIP</button>` : ""}
            </div>
          ` : ""}

          ${!hasPhoto ? `
            <!-- Единая стартовая карточка без дублирования -->
            <div class="glass-panel" style="padding:16px 14px;text-align:center;background:var(--card);border:1px solid var(--border);border-radius:14px;display:flex;flex-direction:column;gap:10px;">
              <div style="display:flex;justify-content:center;">
                <span class="pill pill-good" style="font-size:12px;font-weight:800;">
                   Нейросеть Gemini Vision ИИ готова к распознаванию
                </span>
              </div>
              <div style="font-weight:900;font-size:15px;color:var(--text);">
                Сфотографируйте улов или выберите фото
              </div>
              <div style="font-size:12px;color:var(--muted);max-width:420px;margin:0 auto;line-height:1.45;">
                Gemini Vision ИИ автоматически определит вид рыбы, оценит длину и вес по масштабу кадра и заполнит карточку.
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:2px;">
                <button type="button" class="pill-btn active" id="scannerOpenLiveCamBtn" style="min-height:44px;font-weight:800;width:100%;">
                  <svg class="k-svg" style="width:16px;height:16px;"><use href="#ui-camera"></use></svg>
                  <span>Камера</span>
                </button>
                <button type="button" class="pill-btn" id="scannerHeroGalleryBtn" style="min-height:44px;font-weight:800;width:100%;">
                  <span>Из галереи</span>
                </button>
              </div>
              <div style="font-size:12px;color:var(--muted);line-height:1.35;margin-top:8px;">
                Загружайте фото улова без лиц и документов (EXIF удаляется автоматически)
              </div>
              ${vipLimitBannerHtml}
            </div>
          ` : `
            <!-- Компактная карточка загруженного снимка + кнопки управления в одну строку -->
            <div class="glass-panel" style="padding:10px 12px;background:var(--panel);border:1px solid var(--border);border-radius:14px;display:flex;flex-direction:column;gap:8px;">
              <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
                <span style="font-size:12px;font-weight:800;color:${hasValidResult ? "var(--accent)" : "var(--warn)"};">
                  ${hasValidResult ? escapeHtml(activeResult.sourceMode || "Google Gemini Vision ИИ") : "Повторный запрос к Vision ИИ"}
                </span>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  <button type="button" class="pill-btn active" id="scannerOpenLiveCamBtn" style="min-height:44px;padding:4px 10px;font-size:12px;font-weight:800;">Камера</button>
                  <button type="button" class="pill-btn" id="scannerHeroGalleryBtn" style="min-height:44px;padding:4px 10px;font-size:12px;font-weight:800;">Галерея</button>
                  <button type="button" class="pill-btn" id="scannerRetryBtn" style="min-height:44px;padding:4px 10px;font-size:12px;font-weight:800;">Повторить</button>
                </div>
              </div>
              <div style="width:100%;border-radius:10px;overflow:hidden;background:#090f1d;border:1px solid var(--border);display:flex;justify-content:center;align-items:center;max-height:230px;">
                <img src="${currentImgSrc}" alt="Фото улова" style="max-width:100%;max-height:230px;object-fit:contain;display:block;">
              </div>

              ${!hasValidResult ? (isLimitReached ? vipLimitBannerHtml : `
                <div class="glass-panel" style="padding:10px 12px;border-radius:14px;background:var(--card);border:1px solid var(--border);text-align:center;display:flex;flex-direction:column;gap:8px;">
                  <div style="font-weight:800;font-size:12.5px;color:var(--warn);">
                    ${escapeHtml(activeResult?.error || "Не удалось получить ответ от нейросети Vision ИИ")}
                  </div>
                  <button type="button" class="pill-btn active" id="scannerRetryMainBtn" style="min-height:44px;font-weight:800;width:100%;">
                    Повторить анализ снимка
                  </button>
                </div>
              `) : ""}
            </div>
          `}

          ${hasValidResult ? `
            <!-- Результат распознавания нейросетью и карточка вида -->
            <div class="glass-panel" style="padding:12px 14px;background:var(--panel);border:1px solid var(--border);border-radius:14px;display:flex;flex-direction:column;gap:10px;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
                <span style="font-size:12px;font-weight:900;color:var(--muted);">РЕЗУЛЬТАТ РАСПОЗНАВАНИЯ:</span>
                <div style="display:flex;gap:6px;align-items:center;">
                  <span class="pill pill-good" style="font-size:12px;">Точность: ${activeMatch.confidence}%</span>
                  ${isRedBook
                    ? `<span class="pill pill-bad" style="font-size:12px;">Красная книга • Отпусти!</span>`
                    : (isLicense
                        ? `<span class="pill pill-warn" style="font-size:12px;">По путёвке / Лицензия</span>`
                        : `<span class="pill pill-good" style="font-size:12px;">Разрешённый вид</span>`)}
                </div>
              </div>
              <div style="display:grid;grid-template-columns:110px 1fr;gap:10px;align-items:center;">
                <div style="width:110px;height:78px;border-radius:10px;background:var(--card);display:flex;align-items:center;justify-content:center;padding:6px;border:1px solid var(--border);">
                  <img src="assets/fish/${fish.id}.png" alt="${escapeHtml(fish.name)}" style="max-width:100%;max-height:100%;object-fit:contain;" onerror="this.style.display='none'">
                </div>
                <div>
                  <div style="font-size:16px;font-weight:900;color:var(--text);">${escapeHtml(displayTitle)}</div>
                  <div style="font-size:12px;color:var(--muted);font-style:italic;">${escapeHtml(displayLatin)}</div>
                  <div style="margin-top:5px;padding:5px 8px;border-radius:7px;background:rgba(16,185,129,0.14);border:1px solid var(--good);font-weight:900;font-size:12px;color:var(--good);" id="scannerCalcSummaryBadge">
                    ${escapeHtml(sizeSummaryText)}
                  </div>
                </div>
              </div>
              <div style="padding:9px 11px;border-radius:8px;background:var(--card);border:1px solid var(--border);font-size:12px;line-height:1.45;color:var(--text);white-space:pre-line;">
                <b style="color:var(--accent);">Заключение ИИ по фото:</b>
${escapeHtml(fullAnalysisText || activeMatch.reason || fish.idTraits || "")}
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;padding-top:4px;border-top:1px dashed var(--border);">
                <div>
                  <label style="display:block;font-size:12px;color:var(--muted);font-weight:700;margin-bottom:2px;">ДЛИНА ОСНОВНОЙ РЫБЫ (СМ):</label>
                  <input type="number" id="scannerLenInput" class="input" min="1" max="220" step="0.5" value="${curLen}" style="width:100%;min-height:44px;padding:4px 8px;font-weight:800;">
                </div>
                <div>
                  <label style="display:block;font-size:12px;color:var(--muted);font-weight:700;margin-bottom:2px;">ВЕС (КГ, напр. 0.005 = 5 г):</label>
                  <input type="number" id="scannerWeightInput" class="input" min="0.001" max="100" step="0.005" value="${curWeight}" style="width:100%;min-height:44px;padding:4px 8px;font-weight:800;color:var(--good);">
                </div>
              </div>
              <div style="padding:8px 10px;border-radius:8px;background:${isRedBook ? "rgba(239,68,68,0.14)" : "rgba(16,185,129,0.09)"};border:1px solid ${isRedBook ? "var(--bad)" : "var(--good)"};font-size:12px;line-height:1.4;">
                <b style="color:${isRedBook ? "var(--bad)" : "var(--good)"};">
                  ${isRedBook ? "ВНИМАНИЕ: КРАСНАЯ КНИГА! ВЫЛОВ ЗАПРЕЩЁН!" : "Справка из Атласа РФ (" + escapeHtml(getLocalizedFishDisplayName(fish, store.getState()?.basinCode, store.getState()?.locAdmin1, store.getState()?.lat, store.getState()?.lon)) + "):"}
                </b>
                ${isRedBook
                  ? escapeHtml(fish.handlingAdvice || "Немедленно освободите рыбу от крючка прямо в воде и бережно отпустите.")
                  : escapeHtml(fish.sizeInfo || "Разрешён к любительскому лову с соблюдением суточной нормы.")}
              </div>
            </div>
            ${(() => {
              const detectedList = Array.isArray(activeResult.detectedFish) && activeResult.detectedFish.length > 1
                ? activeResult.detectedFish
                : (activeResult.isMultipleFish && activeResult.topMatches.length > 1 ? activeResult.topMatches : []);
              if (detectedList.length > 1) {
                return `
                  <div class="glass-panel" style="padding:11px 13px;background:var(--accent-soft-bg, rgba(56,189,248,0.10));border:1px solid var(--border);border-radius:14px;display:flex;flex-direction:column;gap:8px;">
                    <div style="font-weight:900;font-size:12.5px;color:var(--accent);line-height:1.35;">
                      На фото несколько рыб! Сейчас показан расчёт для: «${escapeHtml(displayTitle)}»${activeMatch?.positionLabel ? ` (${escapeHtml(activeMatch.positionLabel)})` : ""}.
                    </div>
                    <div style="font-size:12px;color:var(--text);line-height:1.35;">
                      Если вы спрашивали не про «${escapeHtml(displayTitle)}», выберите другую рыбу с этого фото кнопкой ниже:
                    </div>
                    <div style="display:flex;flex-direction:column;gap:6px;">
                      ${detectedList.map((m, idx) => {
                        const isSel = idx === selectedMatchIdx;
                        const wStr = formatWeightHuman(m.estimatedWeightKg || estimateWeightByLengthAndSpecies(m.fish.id, m.estimatedLengthCm || 25));
                        const posTag = m.positionLabel ? ` • ${m.positionLabel}` : "";
                        return `
                          <button type="button" class="pill-btn ${isSel ? "active" : ""}" data-pick-scanner-match="${idx}" style="width:100%;justify-content:space-between;text-align:left;padding:8px 10px;min-height:44px;border-radius:12px;display:flex;align-items:center;gap:8px;">
                            <span style="display:flex;align-items:center;gap:8px;min-width:0;flex:1;">
                              <img src="assets/fish/${m.fish.id}.png" alt="" style="width:36px;height:22px;object-fit:contain;flex-shrink:0;" onerror="this.style.display='none'">
                              <span style="font-weight:800;font-size:12.5px;white-space:normal;line-height:1.25;">
                                ${isSel ? "[Выбрано] " : ""}${idx + 1}. ${escapeHtml(m.displayTitle || m.fish.name)}${escapeHtml(posTag)}
                              </span>
                            </span>
                            <span class="pill ${isSel ? "pill-good" : "pill-neutral"}" style="font-weight:900;font-size:12px;flex-shrink:0;">
                              ~${m.estimatedLengthCm || 25} см • ${wStr}
                            </span>
                          </button>
                        `;
                      }).join("")}
                    </div>
                  </div>
                `;
              }
              if (activeResult.topMatches.length > 1) {
                return `
                  <div class="glass-panel" style="padding:10px 12px;background:var(--card);border:1px solid var(--border);border-radius:14px;">
                    <div style="font-weight:900;font-size:12px;color:var(--accent);text-transform:uppercase;margin-bottom:6px;">
                      ДРУГИЕ ВАРИАНТЫ / СХОДНЫЕ ВИДЫ (НАЖМИТЕ, ЕСЛИ СРАВНИВАЕТЕ):
                    </div>
                    <div style="display:flex;flex-direction:column;gap:6px;">
                      ${activeResult.topMatches.map((m, idx) => `
                        <button type="button" class="pill-btn ${idx === selectedMatchIdx ? "active" : ""}" data-pick-scanner-match="${idx}" style="width:100%;padding:7px 10px;border-radius:12px;display:flex;justify-content:space-between;align-items:center;gap:8px;text-align:left;">
                          <div style="display:flex;align-items:center;gap:8px;min-width:0;flex:1;">
                            <img src="assets/fish/${m.fish.id}.png" alt="" style="width:40px;height:24px;object-fit:contain;flex-shrink:0;" onerror="this.style.display='none'">
                            <div style="min-width:0;flex:1;">
                              <div style="font-weight:800;font-size:12.5px;color:var(--text);">
                                ${idx + 1}. ${escapeHtml(m.displayTitle || m.fish.name)}
                              </div>
                              <div style="font-size:12px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                                ${escapeHtml(m.reason)}
                              </div>
                            </div>
                          </div>
                          <span class="pill ${m.confidence >= 80 ? "pill-good" : "pill-neutral"}" style="font-weight:900;font-size:12px;">${m.confidence}%</span>
                        </button>
                      `).join("")}
                    </div>
                  </div>
                `;
              }
              return "";
            })()}
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:8px;">
              ${!isRedBook ? `
                <button type="button" class="pill-btn active" id="scannerApplyToLogBtn" style="min-height:44px;font-weight:800;">
                  <svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M4 20C5 11 11 5 20 4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M20 4v7c0 1.7-1.3 3-3 3s-3-1.3-3-3" stroke="#38bdf8" stroke-width="1.8" stroke-linecap="round"/><circle cx="14" cy="16" r="2.2" fill="#10b981"/></svg> + Записать в Журнал
                </button>
              ` : ""}
              <button type="button" class="pill-btn" id="scannerSelectForForecastBtn" style="min-height:44px;font-weight:800;">
                Прогноз и снасти
              </button>
              <button type="button" class="pill-btn" id="scannerOpenPassportBtn" style="min-height:44px;font-weight:800;">
                Паспорт вида
              </button>
            </div>
          ` : ""}
        `;

        const handleFileSelected = (file) => {
          if (!file) return;
          const reader = new FileReader();
          reader.onload = () => {
            runAnalysisAndRender(String(reader.result || ""));
          };
          reader.readAsDataURL(file);
        };
        const fileInp = root.querySelector("#scannerFileInput");
        if (fileInp) {
          fileInp.addEventListener("change", (e) => handleFileSelected(e.target.files?.[0]));
        }
        const camCapInp = root.querySelector("#scannerCameraCaptureInput");
        if (camCapInp) {
          camCapInp.addEventListener("change", (e) => handleFileSelected(e.target.files?.[0]));
        }
        root.querySelector("#scannerOpenLiveCamBtn")?.addEventListener("click", () => startLiveCameraViewfinder());
        root.querySelector("#scannerHeroGalleryBtn")?.addEventListener("click", () => {
          requestAppCameraAndPhotoAccess();
          fileInp?.click();
        });
        const retryHandler = () => {
          try {
            if (typeof localStorage !== "undefined") {
              localStorage.removeItem(LOCAL_VISION_CACHE_KEY);
              localStorage.removeItem("klev_gemini_active_model_v2");
            }
          } catch (e) {}
          if (currentImgSrc) runAnalysisAndRender(currentImgSrc, true);
        };
        root.querySelector("#scannerRetryBtn")?.addEventListener("click", retryHandler);
        root.querySelector("#scannerRetryMainBtn")?.addEventListener("click", retryHandler);
        const openVipFromScanner = () => {
          stopCameraStream();
          closeModal();
          if (typeof window !== "undefined" && typeof window.__klevOpenVipRequestModal === "function") {
            window.__klevOpenVipRequestModal(vipSnap);
          } else if (typeof window !== "undefined" && typeof window.__KLEV_OPEN_SETTINGS_ZONE__ === "function") {
            window.__KLEV_OPEN_SETTINGS_ZONE__("auth");
          }
        };
        root.querySelector("#scannerOpenVipReqBtn")?.addEventListener("click", openVipFromScanner);
        root.querySelector("#scannerQuotaVipLinkBtn")?.addEventListener("click", openVipFromScanner);
        root.querySelector("#scannerInlineSaveKeyBtn")?.addEventListener("click", () => {
          const val = (root.querySelector("#scannerInlineGeminiKeyInp")?.value || "").trim();
          if (!val || val.length < 16) {
            showToast("Вставьте корректный ключ Google AI Studio (AIzaSy...)", "warn");
            return;
          }
          saveStoredGeminiApiKey(val);
          showToast("Ключ Gemini API сохранён и синхронизирован!", "good");
          if (currentImgSrc) runAnalysisAndRender(currentImgSrc);
          else renderScannerView();
        });



        if (!hasValidResult) return;

        const lenInp = root.querySelector("#scannerLenInput");
        const weightInp = root.querySelector("#scannerWeightInput");
        const badge = root.querySelector("#scannerCalcSummaryBadge");
        lenInp?.addEventListener("input", (e) => {
          const L = Math.max(1, Math.min(220, parseFloat(e.target.value) || curLen));
          const W = estimateWeightByLengthAndSpecies(fish.id, L);
          activeMatch.estimatedLengthCm = L;
          activeMatch.estimatedWeightKg = W;
          if (weightInp) weightInp.value = String(W);
          if (badge) badge.textContent = `Длина: ~${L} см • Вес: ${formatWeightHuman(W)}`;
        });
        weightInp?.addEventListener("input", (e) => {
          const W = Math.max(0.001, parseFloat(e.target.value) || curWeight);
          activeMatch.estimatedWeightKg = W;
          if (badge) badge.textContent = `Длина: ~${activeMatch.estimatedLengthCm || curLen} см • Вес: ${formatWeightHuman(W)}`;
        });
        root.querySelectorAll("[data-pick-scanner-match]").forEach(el => {
          el.addEventListener("click", () => {
            selectedMatchIdx = parseInt(el.getAttribute("data-pick-scanner-match"), 10) || 0;
            const picked = activeResult?.topMatches?.[selectedMatchIdx]?.fish;
            if (picked && picked.id) {
              store.dispatch({ type: "SET_FISH", payload: picked.id });
            }
            triggerHaptic("selection");
            renderScannerView();
          });
        });
        root.querySelector("#scannerApplyToLogBtn")?.addEventListener("click", () => {
          stopCameraStream();
          const finalLen = parseFloat(lenInp?.value) || curLen;
          const finalWeight = parseFloat(weightInp?.value) || curWeight;
          if (typeof options.onSelectResult === "function") {
            options.onSelectResult({
              fishId: fish.id,
              fishName: displayTitle,
              lengthCm: finalLen,
              weightKg: finalWeight,
              photoDataUrl: activeResult.thumbDataUrl
            });
            return;
          }
          closeModal();
          store.dispatch({ type: "SET_FISH", payload: fish.id });
          if (typeof window !== "undefined" && typeof window.__KLEV_OPEN_CATCH_WIZARD__ === "function") {
            window.__KLEV_OPEN_CATCH_WIZARD__({
              fishId: fish.id,
              lengthCm: finalLen,
              weightKg: finalWeight,
              photoDataUrl: activeResult.thumbDataUrl
            });
          }
          showToast(`Вид «${displayTitle}» (${formatWeightHuman(finalWeight)}, ${finalLen} см) передан в Журнал уловов!`, "good");
        });
        root.querySelector("#scannerSelectForForecastBtn")?.addEventListener("click", () => {
          stopCameraStream();
          store.dispatch({ type: "SET_FISH", payload: fish.id });
          closeModal();
          router.navigate("forecast");
          showToast(`Выбрана рыба: ${fish.name}`, "good");
          flashHighlightElement(["#bentoSwipeHeroCard", "#bentoWaveChartCard"], { scroll: true, block: "center", delayMs: 110 });
        });
        root.querySelector("#scannerOpenPassportBtn")?.addEventListener("click", () => {
          stopCameraStream();
          if (typeof options.onOpenDetail === "function") {
            options.onOpenDetail(fish.id);
          } else if (typeof window !== "undefined" && typeof window.__KLEV_OPEN_FISH_DETAIL__ === "function") {
            window.__KLEV_OPEN_FISH_DETAIL__(fish.id);
          }
        });
      };

      onVipQuotaUpdated = () => {
        if (!root.isConnected || isAnalyzingNow) return;
        renderScannerView();
      };
      if (currentImgSrc) {
        await runAnalysisAndRender(currentImgSrc);
      } else {
        renderScannerView();
      }
    }
  );
}
