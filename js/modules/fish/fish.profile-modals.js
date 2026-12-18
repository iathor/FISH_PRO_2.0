import { store } from '../../core/store.js?v=2.9.2-r286';
import { openGlassLabScreen } from '../../ui/glass-lab-screen.js';
import { BASIN_CONFIGS, detectBasinByCoords, isCoastalInBasin, getSpotEcoregion, isSpeciesInGeoRange } from '../../data/basins.js?v=2.9.2-r286';
import { WATER_PROFILES, getAvailableWaterTypes } from '../../data/waters.js?v=2.9.2-r286';
import { RUSSIA_CITIES, findNearestRussianSettlement, getNearestRussianWaters } from '../../data/russia-waters.js?v=2.9.2-r286';
import { FISH_DB } from '../../data/species.js?v=2.9.2-r286';
import { showToast, openModal, closeModal, openUserAgreementModal, isUserAgreementAccepted, requestSystemNotificationsAccess } from '../../ui/components.js?v=2.9.2-r286';
import { setLocation, detectUserPosition } from '../geo/geo.module.js?v=2.9.2-r286';
import { installShortcut, isApkOrTmaContainer, isAppInstalledOrShortcutPresent } from '../../core/pwa.js?v=2.9.2-r286';
import {
  openAuthAndBackupModal,
  openNotificationsModal,
  openOffGridCommModal,
  getCurrentFisherIdentity,
  isOwnerAdmin,
  isUserAdmin,
  isCurrentUserBetaTester,
  syncCurrentProfileToCloudIfLoggedIn,
  renderSettingsZoneTabsHtml,
  bindSettingsZoneTabs
} from '../circle/circle.module.js?v=2.9.2-r286';
import { fetchWeather } from '../weather/weather.module.js?v=2.9.2-r286';
import { checkForReleaseUpdate, isAndroidWebsiteVisitor, isRuStoreBuild, getCachedApkManifest, triggerApkFileDownload } from '../../core/updater.js?v=2.9.2-r286';
import { REGIONAL_SIGNATURE_SPECIES, escapeHtml } from './fish.catalog.js?v=2.9.2-r286';

/**
 * Зона 3: « Параметры приложения и Тема оформления» (отдельно от рыб, снастей и логина/пароля)
 */
export function openAppParamsModal(onBackToHub = null) {
  const backFn = typeof onBackToHub === 'function' ? onBackToHub : (() => openProfileHubModal());
  function renderParamsBody(bodyEl) {
    const s = store.getState();
    const ident = getCurrentFisherIdentity(s);
    const prefs = ident.notifSettings || {};
    let currentAppMode = s.appMode || 'angler';
    const curTheme = s.theme || 'auto';
    bodyEl.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:10px;font-size:var(--fs-sm);">
        ${renderSettingsZoneTabsHtml('app')}
        ${(isUserAdmin(s) || isCurrentUserBetaTester(s) || (typeof localStorage !== 'undefined' && localStorage.getItem('klev_pro_beta_tester_granted_v1') === '1')) ? `
          <div class="card" style="background:var(--card);padding:10px 12px;border:1.5px solid var(--accent);display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
            <div style="min-width:0;flex:1;">
              <div style="font-weight:800;font-size:var(--fs-xs);color:var(--accent);">GLASS LAB • 3D LIQUID GLASS</div>
              <div style="font-size:12px;color:var(--muted);">Экспериментальный стенд стекла (только бета-тест)</div>
            </div>
            <button type="button" class="btn btn-sm btn-accent" id="openGlassLabFromSystemBtn" style="min-height:40px;font-weight:800;flex-shrink:0;">
              Открыть стенд
            </button>
          </div>
        ` : ''}
        <div class="card" style="background:var(--card);padding:10px 12px;border:1px solid var(--border);display:flex;flex-direction:column;gap:6px;">
          <label style="display:block;font-weight:800;font-size:var(--fs-xs);color:var(--accent);">РЕЖИМ ПРОГНОЗА И УРОВЕНЬ ДЕТАЛИЗАЦИИ</label>
          <div id="onbModeContainer" class="modal-grid-3">
            <button type="button" class="btn btn-sm ${currentAppMode === 'novice' ? 'btn-good' : ''}" data-onb-mode="novice" style="flex-direction:column;min-height:44px;gap:2px;">
              <span>Новичок</span>
              <span style="font-size:12px;opacity:0.85;">Светофор + ТОП-3</span>
            </button>
            <button type="button" class="btn btn-sm ${currentAppMode === 'angler' ? 'btn-accent' : ''}" data-onb-mode="angler" style="flex-direction:column;min-height:44px;gap:2px;">
              <span>Рыбак</span>
              <span style="font-size:12px;opacity:0.85;">Полный + Круг</span>
            </button>
            <button type="button" class="btn btn-sm ${currentAppMode === 'pro' ? 'btn-accent' : ''}" data-onb-mode="pro" style="flex-direction:column;min-height:44px;gap:2px;">
              <span>Профи</span>
              <span style="font-size:12px;opacity:0.85;">8 факт. + GPX</span>
            </button>
          </div>
          <div id="onbModeDescBox" style="padding:8px;background:var(--panel);border:1px solid var(--border);border-radius:var(--r-sm);font-size:12px;line-height:1.35;color:var(--text);">
            ${currentAppMode === 'novice'
              ? 'Новичок: сводка клёва, ТОП-3 рыбы и готовая снасть.'
              : (currentAppMode === 'pro'
                  ? 'Профи: 8 факторов с весами, экспорт .GPX и архив 30 дней.'
                  : 'Рыбак: почасовой прогноз, карта, атлас 115 рыб, Круг и журнал.')}
          </div>
        </div>
        <!-- Компактный объединённый блок «Уведомления и Сигналы Круга» -->
        <div class="card" style="background:var(--card);padding:12px;border:1px solid var(--border);display:flex;flex-direction:column;gap:8px;">
          <div style="font-weight:800;font-size:var(--fs-xs);color:var(--accent);">УВЕДОМЛЕНИЯ И СИГНАЛЫ КРУГА</div>
          <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;align-items:stretch;">
            <button type="button" class="btn btn-sm btn-accent" id="appParamsReqSysNotifBtn" style="min-height:44px;font-size:12px;font-weight:800;">Системные Push</button>
            <button type="button" class="btn btn-sm" id="appParamsOpenNotifHistoryBtn" style="min-height:44px;font-size:12px;font-weight:800;">История сигналов</button>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(195px,1fr));gap:6px;font-size:12px;">
            <label style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 8px;background:var(--panel);border:1px solid var(--border);border-radius:6px;cursor:pointer;">
              <span>Сигналы SOS на воде</span>
              <span class="klev-switch"><input type="checkbox" id="notifBitePush" data-app-notif-toggle="sos" ${prefs.sos !== false ? 'checked' : ''}><span class="klev-switch-slider"></span></span>
            </label>
            <label style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 8px;background:var(--panel);border:1px solid var(--border);border-radius:6px;cursor:pointer;">
              <span>Экипажи и чат экипажа</span>
              <span class="klev-switch"><input type="checkbox" id="notifShockPush" data-app-notif-toggle="crew" ${prefs.crew !== false ? 'checked' : ''}><span class="klev-switch-slider"></span></span>
            </label>
            <label style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 8px;background:var(--panel);border:1px solid var(--border);border-radius:6px;cursor:pointer;">
              <span>Сводки Круга рядом</span>
              <span class="klev-switch"><input type="checkbox" id="notifWindAlert" data-app-notif-toggle="circle" ${prefs.circle !== false ? 'checked' : ''}><span class="klev-switch-slider"></span></span>
            </label>
            <label style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 8px;background:var(--panel);border:1px solid var(--border);border-radius:6px;cursor:pointer;">
              <span>Мастерская снастей</span>
              <span class="klev-switch"><input type="checkbox" id="notifReportReply" data-app-notif-toggle="workshop" ${prefs.workshop !== false ? 'checked' : ''}><span class="klev-switch-slider"></span></span>
            </label>
            <label style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 8px;background:var(--panel);border:1px solid var(--border);border-radius:6px;cursor:pointer;">
              <span>Личные чаты рыбаков</span>
              <span class="klev-switch"><input type="checkbox" id="notifDailyDigest" data-app-notif-toggle="dm" ${prefs.dm !== false ? 'checked' : ''}><span class="klev-switch-slider"></span></span>
            </label>
            <label style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 8px;background:var(--panel);border:1px solid var(--border);border-radius:6px;cursor:pointer;">
              <span>Звук сонара и вибро</span>
              <span class="klev-switch"><input type="checkbox" id="notifSmartMute" data-app-notif-toggle="sound" ${prefs.sound !== false ? 'checked' : ''}><span class="klev-switch-slider"></span></span>
            </label>
          </div>
        </div>
        ${(() => {
          const perms = (typeof window !== 'undefined' && typeof window.__KLEV_GET_BG_PERMS_STATUS__ === 'function')
            ? window.__KLEV_GET_BG_PERMS_STATUS__()
            : { sysGpsEnabled: true, bgLocGranted: false, batteryUnrestricted: false };
          const allActive = Boolean(perms.sysGpsEnabled && perms.bgLocGranted && perms.batteryUnrestricted);
          if (allActive) return '';
          return `
            <div class="card" id="appParamsRoutePermsCard" style="background:var(--card);padding:10px 12px;border:1.5px solid var(--warn);display:flex;flex-direction:column;gap:8px;">
              <div style="font-weight:900;font-size:12px;color:var(--warn);">
                Системные разрешения для безотказной записи маршрута (отображаются только неактивные):
              </div>
              <div style="display:grid;grid-template-columns:1fr;gap:6px;font-size:12px;">
                ${!perms.sysGpsEnabled ? `
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 9px;background:var(--panel);border-radius:6px;border:1px solid var(--border);">
                    <div>
                      <b>1. Системная геолокация (GPS/ГЛОНАСС)</b>
                      <div style="font-size:12px;color:var(--warn);">Геолокация выключена — включите GPS в настройках</div>
                    </div>
                    <button type="button" class="btn btn-sm" id="settingsOpenSysLocationBtn" style="min-height:44px;font-weight:800;flex-shrink:0;">Настройки GPS</button>
                  </div>
                ` : ''}
                ${!perms.bgLocGranted ? `
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 9px;background:var(--panel);border-radius:6px;border:1px solid var(--border);">
                    <div>
                      <b>2. Работа геолокации в фоновом режиме</b>
                      <div style="font-size:12px;color:var(--muted);">Необходимо для записи пути и ведения по маршруту при выключенном экране</div>
                    </div>
                    <button type="button" class="btn btn-sm btn-accent" id="settingsReqBgLocBtn" style="min-height:44px;font-weight:800;flex-shrink:0;">Разрешить фон</button>
                  </div>
                ` : ''}
                ${!perms.batteryUnrestricted ? `
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 9px;background:var(--panel);border-radius:6px;border:1px solid var(--border);">
                    <div>
                      <b>3. Отключение экономии заряда батареи</b>
                      <div style="font-size:12px;color:var(--warn);">Отключите экономию, чтобы система не останавливала запись маршрута</div>
                    </div>
                    <button type="button" class="btn btn-sm btn-good" id="settingsReqBatteryOptBtn" style="min-height:44px;font-weight:800;flex-shrink:0;">Настроить батарею</button>
                  </div>
                ` : ''}
              </div>
            </div>
          `;
        })()}
        ${(() => {
          const weights = s.proFactorWeights || { temp: 1.0, press: 1.0, archive_shock: 1.0, circle_field: 1.0 };
          return `
            <div class="card" id="appParamsFactorCalibCard" style="background:var(--card);padding:10px 12px;border:1px solid var(--border);display:flex;flex-direction:column;gap:8px;">
              <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
                <span style="font-weight:800;font-size:var(--fs-xs);color:var(--accent);">КАЛИБРОВКА ВЕСОВ ФАКТОРОВ ПРОГНОЗА</span>
                <button type="button" class="btn btn-sm" id="appParamsResetWeightsBtn" style="min-height:44px;padding:2px 8px;font-size:12px;">Сбросить (100%)</button>
              </div>
              <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:8px;font-size:12px;">
                <div style="background:var(--panel);padding:6px 8px;border-radius:6px;border:1px solid var(--border);">
                  <div style="display:flex;justify-content:space-between;"><span>Термика воды:</span><b id="calVal_temp">${Math.round((weights.temp ?? 1) * 100)}%</b></div>
                  <input type="range" data-cal-weight="temp" min="0.5" max="1.5" step="0.1" value="${weights.temp ?? 1.0}" style="width:100%;margin-top:4px;">
                </div>
                <div style="background:var(--panel);padding:6px 8px;border-radius:6px;border:1px solid var(--border);">
                  <div style="display:flex;justify-content:space-between;"><span>Атм. давление:</span><b id="calVal_press">${Math.round((weights.press ?? 1) * 100)}%</b></div>
                  <input type="range" data-cal-weight="press" min="0.5" max="1.5" step="0.1" value="${weights.press ?? 1.0}" style="width:100%;margin-top:4px;">
                </div>
                <div style="background:var(--panel);padding:6px 8px;border-radius:6px;border:1px solid var(--border);">
                  <div style="display:flex;justify-content:space-between;"><span>Барический шок:</span><b id="calVal_archive_shock">${Math.round((weights.archive_shock ?? 1) * 100)}%</b></div>
                  <input type="range" data-cal-weight="archive_shock" min="0.5" max="1.5" step="0.1" value="${weights.archive_shock ?? 1.0}" style="width:100%;margin-top:4px;">
                </div>
                <div style="background:var(--panel);padding:6px 8px;border-radius:6px;border:1px solid var(--border);">
                  <div style="display:flex;justify-content:space-between;"><span>Сигналы Круга:</span><b id="calVal_circle_field">${Math.round((weights.circle_field ?? 1) * 100)}%</b></div>
                  <input type="range" data-cal-weight="circle_field" min="0.5" max="1.5" step="0.1" value="${weights.circle_field ?? 1.0}" style="width:100%;margin-top:4px;">
                </div>
              </div>
            </div>
          `;
        })()}
        ${(() => {
          let blockedIds = [];
          let blockedMeta = {};
          try {
            const rawIds = localStorage.getItem('klev_blocked_fisher_ids_v1');
            if (rawIds) {
              const parsedIds = JSON.parse(rawIds);
              if (Array.isArray(parsedIds)) blockedIds = parsedIds.map(x => String(x || '').trim()).filter(Boolean);
            }
          } catch (_e) {}
          try {
            const rawMeta = localStorage.getItem('klev_blocked_fishers_meta_v1');
            if (rawMeta) {
              const parsedMeta = JSON.parse(rawMeta);
              if (parsedMeta && typeof parsedMeta === 'object') blockedMeta = parsedMeta;
            }
          } catch (_e) {}
          const allBlockedKeys = Array.from(new Set([...blockedIds, ...Object.keys(blockedMeta || {})])).filter(Boolean);
          return `
            <div class="card" id="appParamsBlockedUsersCard" style="background:var(--card);padding:12px;border:1px solid var(--border);display:flex;flex-direction:column;gap:8px;">
              <div style="font-weight:800;font-size:var(--fs-xs);color:var(--accent);">ЗАБЛОКИРОВАННЫЕ ПОЛЬЗОВАТЕЛИ</div>
              ${allBlockedKeys.length === 0 ? `
                <div style="font-size:12px;color:var(--muted);padding:4px 0;">Список заблокированных пуст</div>
              ` : `
                <div style="display:flex;flex-direction:column;gap:8px;">
                  ${allBlockedKeys.map(bid => {
                    const metaRec = blockedMeta[bid];
                    const callsign = (metaRec && typeof metaRec === 'object' ? (metaRec.callsign || metaRec.name || metaRec.login) : (typeof metaRec === 'string' ? metaRec : '')) || bid;
                    const labelText = (callsign && callsign !== bid) ? `${callsign} (${bid})` : bid;
                    return `
                      <div style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px;align-items:center;padding:8px;background:var(--panel);border:1px solid var(--border);border-radius:8px;">
                        <span style="font-size:12px;font-weight:800;color:var(--text);min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(labelText)}</span>
                        <button type="button" class="btn btn-sm" data-settings-unblock-id="${escapeHtml(bid)}" style="min-height:36px;padding:4px 10px;font-size:12px;font-weight:800;">Разблокировать</button>
                      </div>
                    `;
                  }).join('')}
                </div>
              `}
            </div>
          `;
        })()}
        <div class="card" style="background:var(--card);padding:12px;border:1px solid var(--border);display:flex;flex-direction:column;gap:8px;">
          <div style="font-weight:800;font-size:var(--fs-xs);color:var(--accent);">ПРОВЕРКА ВЕРСИИ И ПРИЛОЖЕНИЕ</div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:6px;">
            ${(isUserAdmin(s) || isCurrentUserBetaTester(s)) ? `<button type="button" class="btn btn-sm" id="onbRefreshWeatherBtn">Обновить погоду</button>` : ''}
            <button type="button" class="btn btn-sm" id="onbVersionCheckBtn">Проверить версию</button>
            ${(isApkOrTmaContainer() || isAppInstalledOrShortcutPresent()) ? '' : '<button type="button" class="btn btn-sm" id="onbInstallAppBtn" data-install-app>На экран</button>'}
          </div>
          <div style="padding-top:6px;border-top:1px dashed var(--border);display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <span style="font-size:12px;color:var(--muted);">Правовая информация, авторские права и Политика (152-ФЗ • 12+)</span>
            <button type="button" class="btn btn-sm" id="onbOpenLegalAgreementBtn" style="min-height:44px;padding:3px 10px;font-size:12px;">Прочитать</button>
          </div>
          ${(isAndroidWebsiteVisitor() && !isRuStoreBuild()) ? `
            <div style="padding:8px 10px;background:rgba(16,185,129,0.10);border:1px solid var(--good);border-radius:var(--r-sm);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-top:2px;">
              <div style="min-width:0;flex:1;">
                <div style="font-weight:800;font-size:12px;color:var(--good);">Приложение для Android (.APK)</div>
                <div style="font-size:12px;color:var(--muted);">Доступна версия: <b>v${getCachedApkManifest().version || '2.8.3'}</b> (${getCachedApkManifest().fileSize || '7.9 МБ'})</div>
              </div>
              <button type="button" class="btn btn-sm btn-good" id="onbDownloadAndroidApkBtn" style="font-weight:800;">Скачать APK (v${getCachedApkManifest().version || '2.8.3'})</button>
            </div>
          ` : ''}
        </div>
      </div>
    `;
    bindSettingsZoneTabs(bodyEl);
    bodyEl.querySelector('#openGlassLabFromSystemBtn')?.addEventListener('click', () => {
      closeModal();
      openGlassLabScreen();
    });
    bodyEl.querySelector('#settingsOpenSysLocationBtn')?.addEventListener('click', () => {
      if (typeof window !== 'undefined' && typeof window.__KLEV_REQ_ROUTE_PERMS__ === 'function') {
        window.__KLEV_REQ_ROUTE_PERMS__('gps', () => openAppParamsModal(onBackToHub));
      }
    });
    bodyEl.querySelector('#settingsReqBgLocBtn')?.addEventListener('click', () => {
      if (typeof window !== 'undefined' && typeof window.__KLEV_REQ_ROUTE_PERMS__ === 'function') {
        window.__KLEV_REQ_ROUTE_PERMS__('bg', () => openAppParamsModal(onBackToHub));
      }
    });
    bodyEl.querySelector('#settingsReqBatteryOptBtn')?.addEventListener('click', () => {
      if (typeof window !== 'undefined' && typeof window.__KLEV_REQ_ROUTE_PERMS__ === 'function') {
        window.__KLEV_REQ_ROUTE_PERMS__('battery', () => openAppParamsModal(onBackToHub));
      }
    });
    bodyEl.querySelectorAll('[data-onb-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (typeof window !== 'undefined' && typeof window.__KLEV_IS_MOBILE_GUEST__ === 'function' && window.__KLEV_IS_MOBILE_GUEST__()) {
          if (typeof window.__KLEV_PROMPT_GUEST_AUTH__ === 'function') {
            window.__KLEV_PROMPT_GUEST_AUTH__('Сначала войдите в аккаунт — переключение режимов «Новичок / Рыбак / Профи» доступно после авторизации');
          }
          return;
        }
        currentAppMode = btn.getAttribute('data-onb-mode') || 'angler';
        store.dispatch({ type: 'SET_APP_MODE', payload: currentAppMode });
        syncCurrentProfileToCloudIfLoggedIn();
        bodyEl.querySelectorAll('[data-onb-mode]').forEach(b => {
          const m = b.getAttribute('data-onb-mode');
          b.classList.remove('btn-good', 'btn-accent');
          if (m === currentAppMode) {
            b.classList.add(m === 'novice' ? 'btn-good' : 'btn-accent');
          }
        });
        const descBox = bodyEl.querySelector('#onbModeDescBox');
        if (descBox) {
          descBox.textContent = currentAppMode === 'novice'
            ? 'Новичок: сводка клёва, ТОП-3 рыбы и готовая снасть.'
            : (currentAppMode === 'pro'
                ? 'Профи: 8 факторов с весами, экспорт .GPX и архив 30 дней.'
                : 'Рыбак: почасовой прогноз, карта, атлас 115 рыб, Круг и журнал.');
        }
        showToast('Режим прогноза сохранён', 'good');
      });
    });
    bodyEl.querySelector('#onbToggleLiquidGlassBtn')?.addEventListener('click', (ev) => {
      const nextLg = !(store.getState().liquidGlass !== false);
      store.dispatch({ type: 'SET_LIQUID_GLASS', payload: nextLg });
      syncCurrentProfileToCloudIfLoggedIn();
      if (typeof window.__KLEV_APPLY_LIQUID_GLASS__ === 'function') {
        window.__KLEV_APPLY_LIQUID_GLASS__(nextLg, true);
      }
      const b = ev.currentTarget;
      b.classList.toggle('btn-good', nextLg);
      b.textContent = nextLg ? 'ВКЛ' : 'ВЫКЛ';
    });
    bodyEl.querySelectorAll('[data-settings-unblock-id]').forEach(btn => {
      btn.addEventListener('click', () => {
        const targetId = String(btn.getAttribute('data-settings-unblock-id') || '').trim();
        if (!targetId) return;
        try {
          const rawIds = localStorage.getItem('klev_blocked_fisher_ids_v1');
          if (rawIds) {
            const arr = JSON.parse(rawIds);
            if (Array.isArray(arr)) {
              const nextArr = arr.filter(x => String(x || '').trim() !== targetId);
              localStorage.setItem('klev_blocked_fisher_ids_v1', JSON.stringify(nextArr));
            }
          }
        } catch (_e) {}
        try {
          const rawMeta = localStorage.getItem('klev_blocked_fishers_meta_v1');
          if (rawMeta) {
            const obj = JSON.parse(rawMeta);
            if (obj && typeof obj === 'object') {
              delete obj[targetId];
              localStorage.setItem('klev_blocked_fishers_meta_v1', JSON.stringify(obj));
            }
          }
        } catch (_e) {}
        try {
          if (typeof window !== 'undefined' && typeof window.__KLEV_UNBLOCK_FISHER__ === 'function') {
            window.__KLEV_UNBLOCK_FISHER__(targetId);
          }
        } catch (_e) {}
        showToast('Пользователь разблокирован', 'good');
        renderParamsBody(bodyEl);
      });
    });
    bodyEl.querySelectorAll('[data-onb-theme]').forEach(btn => {
      btn.addEventListener('click', () => {
        const nextTheme = btn.getAttribute('data-onb-theme') || 'auto';
        store.dispatch({ type: 'SET_THEME', payload: nextTheme });
        syncCurrentProfileToCloudIfLoggedIn();
        if (typeof window.__KLEV_APPLY_THEME__ === 'function') {
          window.__KLEV_APPLY_THEME__(nextTheme, true);
        }
        bodyEl.querySelectorAll('[data-onb-theme]').forEach(b => {
          b.classList.toggle('btn-accent', b.getAttribute('data-onb-theme') === nextTheme);
        });
      });
    });
    bodyEl.querySelectorAll('[data-app-notif-toggle]').forEach(chk => {
      chk.addEventListener('change', () => {
        const key = chk.getAttribute('data-app-notif-toggle');
        store.dispatch({
          type: 'UPDATE_USER_PROFILE',
          payload: {
            notifSettings: { [key]: chk.checked }
          }
        });
        syncCurrentProfileToCloudIfLoggedIn();
        showToast('Настройки уведомлений сохранены', 'good');
      });
    });
    bodyEl.querySelector('#appParamsReqSysNotifBtn')?.addEventListener('click', async () => {
      await requestSystemNotificationsAccess();
    });
    bodyEl.querySelector('#appParamsOpenNotifHistoryBtn')?.addEventListener('click', () => {
      openNotificationsModal(() => openAppParamsModal(onBackToHub));
    });
    bodyEl.querySelector('#onbRefreshWeatherBtn')?.addEventListener('click', () => {
      const st = store.getState();
      closeModal();
      fetchWeather(st.lat, st.lon, true);
    });
    bodyEl.querySelector('#onbInstallAppBtn')?.addEventListener('click', () => {
      installShortcut();
    });
    bodyEl.querySelector('#onbVersionCheckBtn')?.addEventListener('click', () => {
      closeModal();
      checkForReleaseUpdate({ manual: true });
    });
    bodyEl.querySelector('#onbOpenLegalAgreementBtn')?.addEventListener('click', () => {
      openUserAgreementModal({ requireVerification: false });
    });
    bodyEl.querySelector('#onbDownloadAndroidApkBtn')?.addEventListener('click', () => {
      triggerApkFileDownload();
    });
    bodyEl.querySelectorAll('[data-cal-weight]').forEach(rng => {
      rng.addEventListener('input', (ev) => {
        const k = rng.getAttribute('data-cal-weight');
        const v = parseFloat(ev.target.value) || 1.0;
        const lbl = bodyEl.querySelector(`#calVal_${k}`);
        if (lbl) lbl.textContent = `${Math.round(v * 100)}%`;
        store.dispatch({ type: 'SET_PRO_FACTOR_WEIGHT', payload: { key: k, val: v } });
      });
    });
    bodyEl.querySelector('#appParamsResetWeightsBtn')?.addEventListener('click', () => {
      store.dispatch({ type: 'SET_PRO_FACTOR_WEIGHT', payload: null });
      renderParamsBody(bodyEl);
      showToast('Веса факторов прогноза сброшены на 100%', 'good');
    });

  }
  openModal('Система', '<div id="appParamsMount"></div>', (bodyEl) => {
    if (bodyEl) renderParamsBody(bodyEl);
  }, true, { onBack: backFn });
}
/**
 * Зона 2: « Моя рыбалка: Локация, Водоёмы, Снасти и Рыбы» (отдельно от логина/пароля и параметров приложения)
 */
export function openFishingPrefsModal(isEditMode = true, onBackToHub = null) {
  const s = store.getState();
  let currentLat = s.lat;
  let currentLon = s.lon;
  let currentBasin = s.basinCode || 'arctic_ob_taz';
  let currentCityName = ((s.locLabel && !String(s.locLabel).includes('определяется')) ? s.locLabel : '') || s.locAdmin2 || 'Водоём РФ';
  const currentAppMode = s.appMode || 'angler';
  const selectedWaters = new Set(
    (s.userProfile?.preferredWaters && s.userProfile.preferredWaters.length)
      ? s.userProfile.preferredWaters
      : [s.water || 'small_river']
  );
  const selectedMethods = new Set(
    (s.userProfile?.preferredMethods && s.userProfile.preferredMethods.length)
      ? s.userProfile.preferredMethods
      : [s.method || 'spin_micro']
  );
  const selectedFishes = new Set(
    isEditMode
      ? ((Array.isArray(s.userProfile?.targetSpecies) && s.userProfile.targetSpecies.length > 0)
          ? s.userProfile.targetSpecies
          : (s.favoritesExplicitlySet ? (s.favorites || []) : []))
      : []
  );
  const TACKLE_OPTIONS = [
    { val: 'spin_micro', text: 'Нано-джиг / Мормышинг / Ультралайт (0.2–5 г)' },
    { val: 'spin_jig', text: 'Спиннинг джиговый (средний и тяжёлый)' },
    { val: 'spin_lure', text: 'Спиннинг: блёсны и воблеры (твичинг / перекат)' },
    { val: 'bottom', text: 'Донная снасть (фидер / пикер / кормушка)' },
    { val: 'float', text: 'Поплавочная удочка (маховая / в проводку)' },
    { val: 'winter_jig', text: 'Зимняя мормышка / безмотылка' },
    { val: 'winter_lure', text: 'Зимнее блеснение (балансир / виб)' },
    { val: 'fly', text: 'Нахлыст / Бомбарда (мушка / нимфа)' },
    { val: 'sea_rock', text: 'Морской рокфишинг / прибрежный джиг' }
  ];
  function getSortedRegionalSpecies(basin) {
    const isSea = isCoastalInBasin(basin, currentLat, currentLon);
    const primaryW = Array.from(selectedWaters)[0] || s.water || 'small_river';
    const ecoreg = getSpotEcoregion(currentLat, currentLon, basin, primaryW, '');
    const sigOrder = ecoreg.signatureSpecies || REGIONAL_SIGNATURE_SPECIES[basin] || [];
    const sigMap = new Map(sigOrder.map((id, idx) => [id, idx]));
    const localTypes = new Set(['small_river', 'big_river', 'quarry', 'tundra_lake', ...(isSea ? ['sea_gulf', 'open_sea'] : [])]);
    return FISH_DB
      .filter(f => f.legal !== 'redbook' && isSpeciesInGeoRange(f, currentLat, currentLon, basin, primaryW, 120, localTypes, isSea, false, ''))
      .sort((a, b) => {
        const aSig = sigMap.has(a.id) ? sigMap.get(a.id) : 999;
        const bSig = sigMap.has(b.id) ? sigMap.get(b.id) : 999;
        if (aSig !== bSig) return aSig - bSig;
        return a.name.localeCompare(b.name, 'ru');
      });
  }
  function getFishingBodyHtml() {
    const availWaters = getAvailableWaterTypes(currentBasin, currentLat, currentLon);
    const regionalSpecies = getSortedRegionalSpecies(currentBasin);
    const isSeaCoastal = isCoastalInBasin(currentBasin, currentLat, currentLon);
    return `
      <div style="display:flex;flex-direction:column;gap:12px;font-size:var(--fs-sm);">
        ${renderSettingsZoneTabsHtml('fishing')}
        <!-- ШАГ 1: ЛОКАЦИЯ И РЕГИОН -->
        <div class="card" style="background:var(--card);padding:11px 12px;border:1px solid var(--border);">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;gap:6px;flex-wrap:wrap;">
            <label style="font-weight:800;font-size:var(--fs-xs);color:var(--accent);">1. ГОРОД / РЕГИОН ЛОВЛИ</label>
            <button type="button" class="btn btn-sm" id="onbGpsBtn">Мой GPS</button>
          </div>
          <select id="onbCitySelect" class="input" style="width:100%;min-height:44px;font-weight:800;">
            ${(() => {
              const sortedCities = [...RUSSIA_CITIES].sort((a, b) => {
                const aSel = (a.name === currentCityName || a.name === s.locLabel);
                const bSel = (b.name === currentCityName || b.name === s.locLabel);
                if (aSel && !bSel) return -1;
                if (!aSel && bSel) return 1;
                return 0;
              });
              return sortedCities.map((c, idx) => `
                <option value="${c.lat},${c.lon},${c.name},${c.admin1}" ${idx === 0 ? 'selected' : ''}>
                  ${idx === 0 ? '' : ''}${c.name} (${c.admin1})
                </option>
              `).join('');
            })()}
          </select>
          <div id="onbLocHint" style="font-size:var(--fs-xs);color:var(--accent);margin-top:5px;font-weight:700;line-height:1.35;">
            Бассейн: ${getSpotEcoregion(currentLat, currentLon, currentBasin, s.water, '').displayBasinName || BASIN_CONFIGS[currentBasin]?.name || 'РФ'} ${isSeaCoastal ? '• Морское побережье' : '• Пресноводный бассейн'}
          </div>
        </div>
        <!-- ШАГ 2: ТИПЫ ВОДОЁМОВ -->
        <div class="card" style="background:var(--card);padding:11px 12px;border:1px solid var(--border);">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;gap:6px;flex-wrap:wrap;">
            <label style="font-weight:800;font-size:var(--fs-xs);color:var(--accent);">2. ТИПЫ ВОДОЁМОВ</label>
            <span style="font-size:var(--fs-xs);color:var(--muted);font-weight:700;">отмечено: <b id="onbWatersCount">${selectedWaters.size}</b></span>
          </div>
          ${(() => {
            const nearW = getNearestRussianWaters(currentLat, currentLon, currentBasin, isSeaCoastal, 36, 120);
            const curWName = String(s.selectedWaterName || '').toLowerCase().trim();
            nearW.sort((a, b) => {
              const aExact = Boolean(curWName && String(a.name || '').toLowerCase() === curWName);
              const bExact = Boolean(curWName && String(b.name || '').toLowerCase() === curWName);
              if (aExact && !bExact) return -1;
              if (!aExact && bExact) return 1;
              return (a.distKm || 0) - (b.distKm || 0);
            });
            return `
              <div style="margin-bottom:8px;">
                <label for="onbSpecificWaterSelect" style="display:block;font-size:12px;color:var(--muted);font-weight:700;margin-bottom:4px;">Выбрать водоём из раскрывающегося списка (${nearW.length} в регионе):</label>
                <select id="onbSpecificWaterSelect" class="input" style="width:100%;min-height:44px;font-weight:800;">
                  ${nearW.map((w, idx) => {
                    const cleanLbl = String(w.label || w.name || '').replace(/<svg[\s\S]*?<\/svg>/gi, '').replace(/<[^>]+>/g, '').replace(/\s*\[[^\]]*\]/g, '').trim();
                    return `<option value="${w.wType}|${w.name}|${w.defDepth || 2.0}" ${idx === 0 ? 'selected' : ''}>${idx === 0 ? '' : ''}${cleanLbl}</option>`;
                  }).join('')}
                </select>
              </div>
            `;
          })()}
          <div id="onbWatersContainer" class="modal-chip-wrap">
            ${availWaters.map(w => {
              const active = selectedWaters.has(w.id);
              return `<button type="button" class="w-chip ${active ? 'active' : ''}" data-onb-water="${w.id}">${active ? '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4L12 2z" fill="rgba(251,191,36,0.32)" stroke="#fbbf24" stroke-width="1.8" stroke-linejoin="round"/></svg> ' : ''}${w.name}</button>`;
            }).join('')}
          </div>
        </div>
        <!-- ШАГ 3: СНАСТИ -->
        <div class="card" style="background:var(--card);padding:11px 12px;border:1px solid var(--border);">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;gap:6px;flex-wrap:wrap;">
            <label style="font-weight:800;font-size:var(--fs-xs);color:var(--accent);">3. ВАШИ СНАСТИ</label>
            <span style="font-size:var(--fs-xs);color:var(--muted);font-weight:700;">отмечено: <b id="onbMethodsCount">${selectedMethods.size}</b></span>
          </div>
          <div id="onbMethodsContainer" class="modal-chip-wrap">
            ${TACKLE_OPTIONS.map(m => {
              const active = selectedMethods.has(m.val);
              return `<button type="button" class="w-chip ${active ? 'active' : ''}" data-onb-method="${m.val}">${active ? '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4L12 2z" fill="rgba(251,191,36,0.32)" stroke="#fbbf24" stroke-width="1.8" stroke-linejoin="round"/></svg> ' : ''}${m.text}</button>`;
            }).join('')}
          </div>
        </div>
        <!-- ШАГ 4: ЦЕЛЕВЫЕ РЫБЫ В ИЗБРАННОЕ -->
        <div class="card" style="background:var(--card);padding:11px 12px;border:1px solid var(--border);">
          <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:8px;">
            <label style="font-weight:800;font-size:var(--fs-xs);color:var(--accent);">4. ИЗБРАННЫЕ ВИДЫ РЫБ РЕГИОНА</label>
            <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;width:100%;">
              <button type="button" class="btn btn-sm btn-accent" id="onbSelectTypicalBtn" style="min-height:44px;width:100%;justify-content:center;font-weight:800;">Топ-7 региона</button>
              <button type="button" class="btn btn-sm" id="onbClearFishBtn" style="min-height:44px;width:100%;justify-content:center;font-weight:800;"><svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg> Очистить</button>
            </div>
          </div>
          <div id="onbSpeciesChips" class="modal-chip-wrap" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;align-items:stretch;max-height:200px;overflow-y:auto;padding:4px 0;">
            ${regionalSpecies.map(f => {
              const active = selectedFishes.has(f.id);
              return `<button type="button" class="w-chip ${active ? 'active' : ''}" data-onb-fish="${f.id}" data-fish-label="${f.name}" style="justify-content:flex-start;min-height:44px;padding:6px 10px;">${active ? '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5-4.8-4.6 6.6-.9L12 2.5z" fill="#fbbf24" stroke="#f59e0b" stroke-width="1.6" stroke-linejoin="round"/></svg> ' : '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5-4.8-4.6 6.6-.9L12 2.5z" fill="none" stroke="rgba(251,191,36,0.82)" stroke-width="1.8" stroke-linejoin="round"/></svg> '}<span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${f.name}</span></button>`;
            }).join('')}
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:stretch;">
          ${!isEditMode ? `
            <button type="button" class="btn" id="onbLaterBtn" style="grid-column:1 / -1;min-height:44px;font-weight:800;">Заполню позже</button>
          ` : ''}
          <button type="button" class="btn btn-good" id="onbSaveBtn" style="min-height:44px;font-weight:800;">
            Сохранить настройки
          </button>
          <button type="button" class="btn" id="onbCopyDiagLogBtn" style="min-height:44px;font-weight:800;">
            Лог ошибок
          </button>
        </div>
      </div>
    `;
  }
  const backFn = typeof onBackToHub === 'function' ? onBackToHub : (isEditMode ? (() => openProfileHubModal()) : null);
  openModal(
    isEditMode ? 'Моя рыбалка: Локация, Снасти и Рыбы' : 'Стартовая настройка рыбалки',
    getFishingBodyHtml(),
    (bodyEl) => {
      if (!bodyEl) return;
      bindSettingsZoneTabs(bodyEl);
      function bindWaters(container) {
        if (!container) return;
        container.querySelectorAll('[data-onb-water]').forEach(btn => {
          btn.addEventListener('click', () => {
            const wid = btn.getAttribute('data-onb-water');
            if (selectedWaters.has(wid)) {
              if (selectedWaters.size > 1) {
                selectedWaters.delete(wid);
                btn.classList.remove('active');
                
              } else {
                showToast('Должен быть выбран хотя бы один тип водоёма', 'warn');
              }
            } else {
              selectedWaters.add(wid);
              btn.classList.add('active');
              
            }
            const cnt = bodyEl.querySelector('#onbWatersCount');
            if (cnt) cnt.textContent = selectedWaters.size;
          });
        });
      }
      function bindMethods(container) {
        if (!container) return;
        container.querySelectorAll('[data-onb-method]').forEach(btn => {
          btn.addEventListener('click', () => {
            const mid = btn.getAttribute('data-onb-method');
            if (selectedMethods.has(mid)) {
              if (selectedMethods.size > 1) {
                selectedMethods.delete(mid);
                btn.classList.remove('active');
                
              } else {
                showToast('Должна быть выбрана хотя бы одна снасть', 'warn');
              }
            } else {
              selectedMethods.add(mid);
              btn.classList.add('active');
              
            }
            const cnt = bodyEl.querySelector('#onbMethodsCount');
            if (cnt) cnt.textContent = selectedMethods.size;
          });
        });
      }
      function syncChipStarHtml(btn, isActive) {
        const fname = btn.getAttribute('data-fish-label') || btn.textContent.trim();
        btn.innerHTML = `${isActive ? '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5-4.8-4.6 6.6-.9L12 2.5z" fill="#fbbf24" stroke="#f59e0b" stroke-width="1.6" stroke-linejoin="round"/></svg> ' : '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5-4.8-4.6 6.6-.9L12 2.5z" fill="none" stroke="rgba(251,191,36,0.82)" stroke-width="1.8" stroke-linejoin="round"/></svg> '}<span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${fname}</span>`;
      }
      function bindFishChips(container) {
        if (!container) return;
        container.querySelectorAll('[data-onb-fish]').forEach(btn => {
          btn.addEventListener('click', () => {
            const fid = btn.getAttribute('data-onb-fish');
            if (selectedFishes.has(fid)) {
              selectedFishes.delete(fid);
              btn.classList.remove('active');
              syncChipStarHtml(btn, false);
            } else {
              selectedFishes.add(fid);
              btn.classList.add('active');
              syncChipStarHtml(btn, true);
            }
          });
        });
      }
      bindWaters(bodyEl.querySelector('#onbWatersContainer'));
      bindMethods(bodyEl.querySelector('#onbMethodsContainer'));
      bindFishChips(bodyEl.querySelector('#onbSpeciesChips'));
      bodyEl.querySelector('#onbSelectTypicalBtn')?.addEventListener('click', () => {
        const regionalSpecies = getSortedRegionalSpecies(currentBasin);
        const typical = regionalSpecies.slice(0, 7).map(f => f.id);
        selectedFishes.clear();
        typical.forEach(id => selectedFishes.add(id));
        const speciesContainer = bodyEl.querySelector('#onbSpeciesChips');
        if (speciesContainer) {
          speciesContainer.querySelectorAll('[data-onb-fish]').forEach(btn => {
            const fid = btn.getAttribute('data-onb-fish');
            const active = selectedFishes.has(fid);
            btn.classList.toggle('active', active);
            syncChipStarHtml(btn, active);
          });
        }
        showToast(`Отмечено ${typical.length} характерных видов региона`, 'good');
      });
      bodyEl.querySelector('#onbClearFishBtn')?.addEventListener('click', () => {
        selectedFishes.clear();
        const speciesContainer = bodyEl.querySelector('#onbSpeciesChips');
        if (speciesContainer) {
          speciesContainer.querySelectorAll('[data-onb-fish]').forEach(btn => {
            btn.classList.remove('active');
            syncChipStarHtml(btn, false);
          });
        }
        showToast('Список избранных рыб очищен', 'info');
      });
      const citySelect = bodyEl.querySelector('#onbCitySelect');
      function applyModalLocation(latVal, lonVal, cName, cAdmin, sourceType = 'manual') {
        currentLat = Math.round(latVal * 10000) / 10000;
        currentLon = Math.round(lonVal * 10000) / 10000;
        currentCityName = cName;
        currentBasin = detectBasinByCoords(currentLat, currentLon);
        store.dispatch({
          type: 'SET_LOCATION_LABELS',
          payload: { locLabel: cName, locAdmin1: cAdmin || cName, locAdmin2: cName }
        });
        setLocation(currentLat, currentLon, sourceType === 'manual');
        if (citySelect) {
          const opts = Array.from(citySelect.options);
          const matchOpt = opts.find(o => o.value.split(',')[2] === cName);
          if (matchOpt) {
            citySelect.value = matchOpt.value;
          } else {
            const customVal = `${currentLat},${currentLon},${cName},${cAdmin || 'Россия'}`;
            let customOpt = bodyEl.querySelector('#onbCustomGpsOpt');
            if (!customOpt) {
              customOpt = document.createElement('option');
              customOpt.id = 'onbCustomGpsOpt';
              citySelect.prepend(customOpt);
            }
            customOpt.value = customVal;
            customOpt.textContent = `${cName} (${cAdmin || 'По геолокации'})`;
            citySelect.value = customVal;
          }
        }
        const isSeaCoastal = isCoastalInBasin(currentBasin, currentLat, currentLon);
        const hint = bodyEl.querySelector('#onbLocHint');
        if (hint) {
          const coordPart = sourceType !== 'manual' ? `<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10z" fill="rgba(239,68,68,0.22)" stroke="#ef4444" stroke-width="1.9"/><circle cx="12" cy="11" r="2.3" fill="#ef4444"/></svg> ${cName} (${currentLat.toFixed(2)}°N, ${currentLon.toFixed(2)}°E) • ` : '';
          hint.innerHTML = `${coordPart}Бассейн: ${getSpotEcoregion(currentLat, currentLon, currentBasin, s.water, '').displayBasinName || BASIN_CONFIGS[currentBasin]?.name || 'РФ'} ${isSeaCoastal ? '• Морское побережье' : '• Пресноводный бассейн'}`;
        }
        const availWaters = getAvailableWaterTypes(currentBasin, currentLat, currentLon);
        const validWaterIds = new Set(availWaters.map(w => w.id));
        const filteredWaters = Array.from(selectedWaters).filter(w => validWaterIds.has(w));
        selectedWaters.clear();
        if (filteredWaters.length) {
          filteredWaters.forEach(w => selectedWaters.add(w));
        } else if (availWaters.length) {
          selectedWaters.add(availWaters[0].id);
        }
        const watersContainer = bodyEl.querySelector('#onbWatersContainer');
        if (watersContainer) {
          watersContainer.innerHTML = availWaters.map(w => {
            const active = selectedWaters.has(w.id);
            return `<button type="button" class="w-chip ${active ? 'active' : ''}" data-onb-water="${w.id}">${active ? '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4L12 2z" fill="rgba(251,191,36,0.32)" stroke="#fbbf24" stroke-width="1.8" stroke-linejoin="round"/></svg> ' : ''}${w.name}</button>`;
          }).join('');
          bindWaters(watersContainer);
          const cnt = bodyEl.querySelector('#onbWatersCount');
          if (cnt) cnt.textContent = selectedWaters.size;
        }
        const regionalSpecies = getSortedRegionalSpecies(currentBasin);
        const speciesContainer = bodyEl.querySelector('#onbSpeciesChips');
        if (speciesContainer) {
          speciesContainer.innerHTML = regionalSpecies.map(f => {
            const active = selectedFishes.has(f.id);
            return `<button type="button" class="w-chip ${active ? 'active' : ''}" data-onb-fish="${f.id}" data-fish-label="${f.name}" style="justify-content:flex-start;min-height:44px;padding:6px 10px;">${active ? '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5-4.8-4.6 6.6-.9L12 2.5z" fill="#fbbf24" stroke="#f59e0b" stroke-width="1.6" stroke-linejoin="round"/></svg> ' : '<svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.1 6.5L12 17.4l-5.8 3.1 1.1-6.5-4.8-4.6 6.6-.9L12 2.5z" fill="none" stroke="rgba(251,191,36,0.82)" stroke-width="1.8" stroke-linejoin="round"/></svg> '}<span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${f.name}</span></button>`;
          }).join('');
          bindFishChips(speciesContainer);
        }
      }
      if (citySelect) {
        citySelect.addEventListener('change', (e) => {
          const [latStr, lonStr, cName, cAdmin] = e.target.value.split(',');
          applyModalLocation(parseFloat(latStr), parseFloat(lonStr), cName, cAdmin, 'manual');
        });
      }
      const gpsBtn = bodyEl.querySelector('#onbGpsBtn');
      if (gpsBtn) {
        gpsBtn.addEventListener('click', async () => {
          gpsBtn.innerHTML = 'Поиск...';
          gpsBtn.disabled = true;
          try {
            const geoRes = await detectUserPosition();
            gpsBtn.disabled = false;
            if (geoRes && Number.isFinite(geoRes.lat) && Number.isFinite(geoRes.lon)) {
              const near = findNearestRussianSettlement(geoRes.lat, geoRes.lon);
              const cName = (near && near.distKm <= 75) ? near.name : (geoRes.city || 'Моя точка');
              const cAdmin = (near && near.distKm <= 75) ? near.admin1 : (geoRes.region || 'Россия');
              applyModalLocation(geoRes.lat, geoRes.lon, cName, cAdmin, geoRes.source);
              gpsBtn.innerHTML = geoRes.source === 'ip' ? 'По сети' : 'Найдено';
              showToast(` Локация определена: ${cName}`, 'good');
            } else {
              gpsBtn.innerHTML = 'Выберите в списке';
              showToast('Выберите город в списке Шага 1', 'info');
            }
          } catch (e) {
            gpsBtn.disabled = false;
            gpsBtn.innerHTML = 'Выберите в списке';
          }
        });
      }
      bodyEl.querySelector('#onbLaterBtn')?.addEventListener('click', () => {
        store.dispatch({
          type: 'SAVE_ONBOARDING',
          payload: {
            appMode: currentAppMode,
            water: s.water,
            method: s.method,
            fishId: s.fishId || 'pike',
            targetSpecies: isEditMode ? (s.favorites || []) : []
          }
        });
        closeModal();
        showToast('Профиль сохранён', 'info');
      });
      bodyEl.querySelector('#onbCopyDiagLogBtn')?.addEventListener('click', async () => {
        const ring = typeof window !== 'undefined' && typeof window.__KLEV_GET_DIAG_LOG__ === 'function'
          ? window.__KLEV_GET_DIAG_LOG__()
          : '';
        const txt = ring || 'Ошибок в текущей сессии не зафиксировано.';
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(txt);
          }
          showToast(ring ? 'Диагностический лог скопирован в буфер обмена' : 'Ошибок в текущей сессии нет', 'good');
        } catch (_e) {
          showToast('Не удалось скопировать лог', 'warn');
        }
      });
      bodyEl.querySelector('#onbSaveBtn')?.addEventListener('click', () => {
        const preferredWatersArr = Array.from(selectedWaters);
        const preferredMethodsArr = Array.from(selectedMethods);
        const primaryWater = preferredWatersArr[0] || s.water || 'small_river';
        const primaryMethod = preferredMethodsArr[0] || s.method || 'spin_micro';
        const favArray = Array.from(selectedFishes);
        const regionalSpecies = getSortedRegionalSpecies(currentBasin);
        const targetFish = favArray[0] || s.fishId || regionalSpecies[0]?.id || 'pike';
        store.dispatch({
          type: 'SAVE_ONBOARDING',
          payload: {
            appMode: store.getState().appMode || currentAppMode,
            water: primaryWater,
            method: primaryMethod,
            fishId: targetFish,
            targetSpecies: favArray,
            preferredWaters: preferredWatersArr,
            preferredMethods: preferredMethodsArr
          }
        });
        if (!Array.isArray(s.favorites) || s.favorites.length === 0) { store.dispatch({ type: 'SET_FAVORITES_LIST', payload: favArray }); }
        const specSelVal = bodyEl.querySelector('#onbSpecificWaterSelect')?.value || '';
        const [specWType, specWName, specDefD] = specSelVal.split('|');
        const effWaterType = specWType || primaryWater;
        const effDepth = parseFloat(specDefD) || WATER_PROFILES[effWaterType]?.defD || 1.5;
        store.dispatch({ type: 'SET_WATER', payload: { water: effWaterType, depth: effDepth, selectedWaterName: specWName || s.selectedWaterName || '' } });
        store.dispatch({ type: 'SET_METHOD', payload: primaryMethod });
        store.dispatch({ type: 'SET_FISH', payload: targetFish });
        syncCurrentProfileToCloudIfLoggedIn();
        closeModal();
        showToast(' Настройки рыбалки (локация, водоёмы, снасти, рыбы) сохранены!', 'good');
      });
    },
    true,
    { onBack: backFn }
  );
}
/**
 * Центральный хаб « Профиль и настройки» с разделением на 4 отдельные зоны ответственности
 */
export function openProfileHubModal() {
  openAuthAndBackupModal(null);
  return;
  const s = store.getState();
  const ident = getCurrentFisherIdentity(s);
  const ownerMode = isOwnerAdmin(s);
  const adminMode = isUserAdmin(s);
  const savedLogin = s.userProfile?.login || (ident.callsign !== 'Рыболов' ? ident.callsign : '');
  const modeLabels = { novice: 'Новичок', angler: 'Рыбак', pro: 'Профи' };
  const themeLabels = { auto: 'Авто (День/Ночь)', dark: 'Тёмная', light: 'Светлая', contrast: 'OLED (Контраст)' };
  const favCount = Array.isArray(s.favorites) ? s.favorites.length : 0;
  const uaAccepted = isUserAgreementAccepted() || ident.isRegistered;
  const html = `
    <div style="display:flex;flex-direction:column;gap:10px;font-size:var(--fs-sm);">
      <div style="padding:10px 12px;background:var(--accent-soft-bg);border:1.5px solid var(--accent);border-radius:var(--r-sm);">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
          <div style="font-weight:800;font-size:var(--fs-md);color:var(--accent);">
            <svg class="k-ico" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="8" r="4" fill="rgba(56,189,248,0.22)" stroke="currentColor" stroke-width="1.8"/><path d="M4 20c0-3.8 3.6-6.5 8-6.5s8 2.7 8 6.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg> ${savedLogin || ident.callsign} ${ownerMode ? '• Владелец' : (adminMode ? '• Админ' : '')}
          </div>
          <button type="button" class="btn btn-sm btn-good fisher-id-copy-badge" data-copy-fisher-id="${ident.fisherId}" title="Нажмите для автокопирования вашего ID рыбака" style="min-height:44px;padding:3px 10px;font-family:var(--font-mono);font-weight:900;">
            ${ident.fisherId} Копировать ID
          </button>
        </div>
        <div style="font-size:var(--fs-xs);color:var(--muted);margin-top:4px;line-height:1.4;">
          Управление вашим профилем, рыбалкой, настройками приложения и соглашениями:
        </div>
      </div>
      <!-- ЗОНА 1: ЛОГИН, ПАРОЛЬ И МОЙ ID -->
      <button type="button" class="settings-hub-card" data-open-hub-zone="auth">
        <div class="settings-hub-card-icon"><svg class="k-ico" viewBox="0 0 24 24" fill="none"><rect x="5" y="11" width="14" height="10" rx="2.5" fill="rgba(251,191,36,0.22)" stroke="#fbbf24" stroke-width="1.8"/><path d="M8 11V7a4 4 0 0 1 8 0v4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></div>
        <div class="settings-hub-card-body">
          <div class="settings-hub-card-title">Профиль (${ident.fisherId})</div>
          <div class="settings-hub-card-sub">
            ${ident.isAuthenticated
              ? `Вход выполнен (${savedLogin || ident.callsign}) • Доступ со всех устройств, ${ownerMode ? 'База Супер-Админа и ' : ''}Бэкап`
              : 'Временный резервный ID (гостевой режим): войдите или зарегистрируйтесь для открытия прогноза на 10 дней, слоёв карт, Круга, Чатов и режимов'}
          </div>
        </div>
        <div class="settings-hub-card-arrow">›</div>
      </button>
      <!-- ЗОНА 2: МОЯ РЫБАЛКА (ЛОКАЦИЯ, ВОДОЁМЫ, СНАСТИ, РЫБЫ) -->
      <button type="button" class="settings-hub-card" data-open-hub-zone="fishing">
        <div class="settings-hub-card-icon"><svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M4 20C5 11 11 5 20 4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M20 4v7c0 1.7-1.3 3-3 3s-3-1.3-3-3" stroke="#38bdf8" stroke-width="1.8" stroke-linecap="round"/><circle cx="14" cy="16" r="2.2" fill="#10b981"/></svg></div>
        <div class="settings-hub-card-body">
          <div class="settings-hub-card-title">Рыбалка: Локация, Снасти и Рыбы</div>
          <div class="settings-hub-card-sub">
            <svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10z" fill="rgba(239,68,68,0.22)" stroke="#ef4444" stroke-width="1.9"/><circle cx="12" cy="11" r="2.3" fill="#ef4444"/></svg> ${s.locLabel} • Избранных рыб: ${favCount} • Выбрать водоёмы, рабочие снасти и виды рыб
          </div>
        </div>
        <div class="settings-hub-card-arrow">›</div>
      </button>
      <!-- ЗОНА 3: НАСТРОЙКИ ПРИЛОЖЕНИЯ (РЕЖИМ, ТЕМА И УВЕДОМЛЕНИЯ) -->
      <button type="button" class="settings-hub-card" data-open-hub-zone="app">
        <div class="settings-hub-card-icon"><svg class="k-ico" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="3.2" stroke="currentColor" stroke-width="1.9"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1.05 1.41 1.19H21a2 2 0 1 1 0 4h-.09c-.64.14-1.15.59-1.51 1.21z" stroke="currentColor" stroke-width="1.6"/></svg></div>
        <div class="settings-hub-card-body">
          <div class="settings-hub-card-title">Система</div>
          <div class="settings-hub-card-sub">
            Режим: ${modeLabels[s.appMode] || 'Рыбак'} • Тема: ${themeLabels[s.theme || 'auto']} • Уведомления и сигналы Круга
          </div>
        </div>
        <div class="settings-hub-card-arrow">›</div>
      </button>
      <!-- ЗОНА 4: ФАЗА 2 И 3 (ДОСТУПНО АДМИНУ И УЧАСТНИКАМ БЕТА-ТЕСТА) -->
      ${(adminMode || isCurrentUserBetaTester(s) || (typeof localStorage !== 'undefined' && localStorage.getItem('klev_pro_beta_tester_granted_v1') === '1')) ? `
      <button type="button" class="settings-hub-card" data-open-hub-zone="offgrid" id="hubZoneOffGridBtn" style="border-color:var(--accent);">
        <div class="settings-hub-card-icon"><svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5M19.1 4.9C23 8.8 23 15.2 19.1 19.1" stroke="#38bdf8" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="12" r="2.2" fill="#ef4444"/></svg></div>
        <div class="settings-hub-card-body">
          <div class="settings-hub-card-title" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <span>SOS (Автономная связь • Тайга / Море)</span>
            <span class="pill pill-good" style="font-size:12px;padding:1px 6px;">АДМИН-ТЕСТ</span>
          </div>
          <div class="settings-hub-card-sub">
            Контрольный таймер возвращения, радиомодем AFSK через рацию, пробой 2G/SMS, LoRa/P2P-эстафета, крипто-защита Zero-Trust и маяк выживания
          </div>
        </div>
        <div class="settings-hub-card-arrow">›</div>
      </button>
      <button type="button" class="settings-hub-card" id="hubZoneGlassLabBtn" style="border-color:var(--accent);">
        <div class="settings-hub-card-icon"><svg class="k-ico" viewBox="0 0 24 24" fill="none"><rect x="3.5" y="4.5" width="17" height="15" rx="4" stroke="#38bdf8" stroke-width="1.8"/><path d="M7.5 9.5L11.5 6.5M8 14.5L16.5 8" stroke="#e0f2fe" stroke-width="1.6" stroke-linecap="round"/></svg></div>
        <div class="settings-hub-card-body">
          <div class="settings-hub-card-title" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <span>Glass Lab • 3D Liquid Glass</span>
            <span class="pill pill-good" style="font-size:12px;padding:1px 6px;">БЕТА-ТЕСТ</span>
          </div>
          <div class="settings-hub-card-sub">
            Экспериментальная лаборатория эталонного 3D-стекла и 6 динамических сцен (изолированный стенд)
          </div>
        </div>
        <div class="settings-hub-card-arrow">›</div>
      </button>
      ` : `
      <button type="button" class="settings-hub-card" id="hubZoneOffGridDisabledBtn" disabled aria-disabled="true" style="opacity:0.62;cursor:not-allowed;border-style:dashed;">
        <div class="settings-hub-card-icon"><svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5M19.1 4.9C23 8.8 23 15.2 19.1 19.1" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/></svg></div>
        <div class="settings-hub-card-body">
          <div class="settings-hub-card-title" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <span>SOS (Автономная связь • Тайга / Море)</span>
            <span class="pill pill-warn" style="font-size:12px;padding:1px 7px;font-weight:900;">Скоро</span>
          </div>
          <div class="settings-hub-card-sub">
            Контрольный таймер возвращения, передача координат через рацию, пробой 2G/SMS и маяк выживания — скоро станет доступно
          </div>
        </div>
      </button>
      `}
      <!-- СОГЛАШЕНИЯ И ПРАВИЛА БЕЗОПАСНОСТИ (В НАСТРОЙКАХ ПРОФИЛЯ) -->
      <div class="card" style="background:var(--card);padding:10px 12px;border:1px solid var(--border);display:flex;flex-direction:column;gap:8px;font-size:12px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
          <span style="font-weight:800;color:var(--accent);">ПОЛЬЗОВАТЕЛЬСКОЕ СОГЛАШЕНИЕ И БЕЗОПАСНОСТЬ</span>
          <span class="pill ${uaAccepted ? 'pill-good' : 'pill-warn'}" style="font-size:12px;">
            ${uaAccepted ? 'Ознакомлен и принято' : 'Требуется при регистрации'}
          </span>
        </div>
        <div style="color:var(--muted);line-height:1.38;">
          Личные точки и уловы хранятся на вашем устройстве и в защищённом профиле. Расчёт толщины льда и прогноза носит справочный характер (проверяйте лёд пешнёй и сверяйтесь со сводками МЧС РФ).
        </div>
        <button type="button" class="btn btn-sm" id="hubOpenUserAgreementBtn" style="width:100%;">
          Открыть Пользовательское соглашение
        </button>
      </div>
    </div>
  `;
  openModal('Профиль и настройки', html, (bodyEl) => {
    if (!bodyEl) return;
    bodyEl.querySelectorAll('[data-open-hub-zone]').forEach(card => {
      card.addEventListener('click', () => {
        const zone = card.getAttribute('data-open-hub-zone');
        if (zone === 'fishing' && typeof window !== 'undefined' && typeof window.__KLEV_IS_MOBILE_GUEST__ === 'function' && window.__KLEV_IS_MOBILE_GUEST__()) {
          if (typeof window.__KLEV_PROMPT_GUEST_AUTH__ === 'function') {
            window.__KLEV_PROMPT_GUEST_AUTH__('Сначала войдите в аккаунт — персональная настройка водоёмов, снастей и избранных рыб доступна после авторизации');
          }
          return;
        }
        openOnboardingModal(true, zone);
      });
    });
    bodyEl.querySelector('#hubZoneGlassLabBtn')?.addEventListener('click', () => {
      const canOpenGlassLab = Boolean(
        adminMode ||
        isCurrentUserBetaTester(s) ||
        (typeof localStorage !== 'undefined' && localStorage.getItem('klev_pro_beta_tester_granted_v1') === '1')
      );
      if (!canOpenGlassLab) return;
      if (typeof closeModal === 'function') closeModal();
      openGlassLabScreen();
    });
    bodyEl.querySelector('#hubOpenUserAgreementBtn')?.addEventListener('click', () => {
      openUserAgreementModal({ requireVerification: false });
    });
  }, true);
}
export function openOnboardingModal(isEditMode = false, initialZone = '') {
  if (!isEditMode) {
    openFishingPrefsModal(false, () => openProfileHubModal());
    return;
  }
  if (initialZone === 'auth') {
    openAuthAndBackupModal(null);
    return;
  }
  if (initialZone === 'fishing') {
    openFishingPrefsModal(true, null);
    return;
  }
  if (initialZone === 'app' || initialZone === 'notif') {
    openAppParamsModal(null);
    return;
  }
  if (initialZone === 'notif_history') {
    openNotificationsModal(() => openAppParamsModal());
    return;
  }
  if (initialZone === 'offgrid') {
    const st = store.getState();
    const hasBetaAccess = Boolean(isUserAdmin(st) || isCurrentUserBetaTester(st) || (typeof localStorage !== 'undefined' && localStorage.getItem('klev_pro_beta_tester_granted_v1') === '1'));
    if (!hasBetaAccess) {
      showToast('Раздел «Фаза 2 и 3» доступен участникам бета-тестирования.');
      return;
    }
    openOffGridCommModal('timer');
    return;
  }
  openAuthAndBackupModal(null);
}
if (typeof window !== 'undefined') {
  window.__KLEV_OPEN_SETTINGS_ZONE__ = (zone) => {
    openOnboardingModal(true, zone);
  };
}
