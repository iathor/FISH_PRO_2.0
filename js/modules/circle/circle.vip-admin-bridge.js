/**
 * @file circle.vip-admin-bridge.js
 * @description Подмодуль VIP-статуса, миграции локальных данных между ID, выгрузки данных,
 * бета-реестра, версионирования политики и серверной веб-консоли (вынесен из circle.module.js).
 */
import {
  getLastActiveDbGatewayLabel,
  workerFetch
} from './circle.api.js?v=2.9.2-r286';
import { getCircleHexDecayState } from './circle.share-points.js?v=2.9.3-r342';
import { store } from '../../core/store.js?v=2.9.2-r286';
import { storage, safeJsonParse } from '../../core/storage.js?v=2.9.2-r286';
import { APP_VERSION, APP_REVISION, APP_DISPLAY_VERSION } from '../../core/config.js?v=2.9.2-r286';
import {
  escapeHtml,
  showToast,
  openModal,
  closeModal,
  downloadFileCrossPlatform,
  ACTIVE_POLICY_VERSION_DEFAULT,
  ACTIVE_APP_VERSION_DEFAULT,
  getRemotePolicyFromClientEnv,
  DEFAULT_POLICY_SECTIONS
} from '../../ui/components.js?v=2.9.2-r286';
import { openGlassLabScreen } from '../../ui/glass-lab-screen.js';
import {
  OWNER_BOUND_FISHER_ID,
  OWNER_SECONDARY_FISHER_ID,
  getSavedAdminCredentials,
  saveAdminCredentialsToStorage,
  isAdminContourActive,
  getActiveAdminToken,
  isOwnerFisherId,
  isOwnerAdmin,
  getServerAdminSessionToken,
  setServerAdminSessionToken,
  setAdminAuthRequired
} from '../admin/admin.auth.js?v=2.9.2-r286';
import {
  buildAuthHeadersForProfile,
  isTemporaryGuestFisherId
} from '../../core/auth.session.js?v=2.9.2-r286';
import { RELAY_WORKER_URL } from '../../core/telegram.js?v=2.9.2-r286';
import { decryptChatPayload } from './circle.crypto.js?v=2.9.2-r286';

let _host = {};
export function bindVipAdminBridgeHost(host = {}) {
  _host = host || {};
}

export function getLastAdminDashboardFetchTs() {
  return _lastAdminDashboardFetchTs;
}
export function setLastAdminDashboardFetchTs(ts) {
  _lastAdminDashboardFetchTs = Number(ts) || 0;
}
export function getCachedUserVipSnap() {
  return _cachedUserVipSnap;
}

let _lastAdminDashboardFetchTs = 0;
let _lastAdminDashboardSignature = '';
let _adminDashboardDeferredRenderTimer = null;
const _persistedWcModalScrollMap = new Map();
let _wcModalSearchFilterValue = '';

function computeAdminDashboardDataSignature(data) {
  if (!data || typeof data !== 'object') return '';
  const users = Array.isArray(data.users) ? data.users : [];
  const points = Array.isArray(data.points) ? data.points : [];
  const beta = Array.isArray(data.betaTesters) ? data.betaTesters : [];
  const uSig = users.map(u => `${u?.fisherId || ''}:${u?.lastSeen || 0}:${u?.isBetaTester ? 1 : 0}:${u?.sessionsCount || 0}:${u?.circlePostsCount || 0}`).join('|');
  const pSig = points.map(p => `${p?.id || ''}:${p?.fid || ''}:${p?.ts || 0}`).join('|');
  const bSig = beta.map(b => `${b?.id || ''}`).join('|');
  const d1Sig = `${data.d1Status || ''}:${data.authRequired ? 1 : 0}:${data.aiQuota?.usedToday || 0}`;
  return `${users.length}#${uSig}##${points.length}#${pSig}##${bSig}##${d1Sig}`;
}

/**
 * Открывает полную серверную Веб-консоль Супер-Админа напрямую через многоканальный шлюз workerFetch
 * (Стабильно работает в мобильных сетях, в Android APK и в Telegram Mini App в рамках политики безопасности CSP)
 */
export async function openFullServerWebConsoleModal() {
  const s = store.getState();
  const ident = _host.getCurrentFisherIdentity(s);
  if (!ident.isOwner) {
    showToast('Доступ разрешён только Владельцу (iAthor / FP_89VIP089)', 'bad');
    return;
  }
  const bindWcScrollTracking = (rootEl) => {
    if (!rootEl || rootEl._klevWcScrollBound) return;
    rootEl._klevWcScrollBound = true;
    const onInteract = () => {
      if (typeof window !== 'undefined') {
        window.__KLEV_LAST_ADMIN_INTERACT_TS__ = Date.now();
      }
    };
    const onScrollCapture = (ev) => {
      onInteract();
      const t = ev && ev.target;
      if (t && typeof t.getAttribute === 'function') {
        const key = t.getAttribute('data-wc-scroll-box');
        if (key) {
          _persistedWcModalScrollMap.set(key, {
            top: Number(t.scrollTop) || 0,
            left: Number(t.scrollLeft) || 0
          });
        }
      }
    };
    try {
      rootEl.addEventListener('touchstart', onInteract, { capture: true, passive: true });
      rootEl.addEventListener('touchmove', onInteract, { capture: true, passive: true });
      rootEl.addEventListener('wheel', onInteract, { capture: true, passive: true });
      rootEl.addEventListener('scroll', onScrollCapture, { capture: true, passive: true });
    } catch (_e) {
      rootEl.addEventListener('touchstart', onInteract, true);
      rootEl.addEventListener('touchmove', onInteract, true);
      rootEl.addEventListener('wheel', onInteract, true);
      rootEl.addEventListener('scroll', onScrollCapture, true);
    }
  };
  const captureWcScrollSnapshot = (rootEl) => {
    const savedBoxes = new Map();
    if (!rootEl) return { savedBoxes, modalBodyTop: 0, modalBodyLeft: 0 };
    const modalBody = typeof rootEl.closest === 'function' ? rootEl.closest('.modal-body') : null;
    const modalBodyTop = modalBody ? (Number(modalBody.scrollTop) || 0) : (Number(rootEl.scrollTop) || 0);
    const modalBodyLeft = modalBody ? (Number(modalBody.scrollLeft) || 0) : (Number(rootEl.scrollLeft) || 0);
    rootEl.querySelectorAll('[data-wc-scroll-box]').forEach(el => {
      const key = el.getAttribute('data-wc-scroll-box');
      if (!key) return;
      const pos = {
        top: Number(el.scrollTop) || 0,
        left: Number(el.scrollLeft) || 0
      };
      savedBoxes.set(key, pos);
      _persistedWcModalScrollMap.set(key, pos);
    });
    return { savedBoxes, modalBodyTop, modalBodyLeft };
  };
  const restoreWcScrollSnapshot = (rootEl, snapshot) => {
    if (!rootEl || !snapshot) return;
    const { savedBoxes, modalBodyTop, modalBodyLeft } = snapshot;
    const apply = () => {
      rootEl.querySelectorAll('[data-wc-scroll-box]').forEach(el => {
        const key = el.getAttribute('data-wc-scroll-box');
        if (!key) return;
        const pos = (savedBoxes && savedBoxes.get(key)) || _persistedWcModalScrollMap.get(key);
        if (pos) {
          if (Number.isFinite(pos.top)) el.scrollTop = pos.top;
          if (Number.isFinite(pos.left)) el.scrollLeft = pos.left;
        }
      });
      const modalBody = typeof rootEl.closest === 'function' ? rootEl.closest('.modal-body') : null;
      if (modalBody) {
        if (Number.isFinite(modalBodyTop)) modalBody.scrollTop = modalBodyTop;
        if (Number.isFinite(modalBodyLeft)) modalBody.scrollLeft = modalBodyLeft;
      } else {
        if (Number.isFinite(modalBodyTop)) rootEl.scrollTop = modalBodyTop;
        if (Number.isFinite(modalBodyLeft)) rootEl.scrollLeft = modalBodyLeft;
      }
    };
    apply();
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => apply());
    }
  };
  const renderConsoleModalContent = (rootEl, dbData) => {
    if (!rootEl) return;
    bindWcScrollTracking(rootEl);
    const wcScrollSnap = captureWcScrollSnapshot(rootEl);
    const prevSearchInp = rootEl.querySelector('#wcModalSearchInput, #wcUserSearchInp');
    if (prevSearchInp && typeof prevSearchInp.value === 'string') {
      _wcModalSearchFilterValue = prevSearchInp.value;
    }
    const db = dbData || _host._adminDashboardCache || {};
    const users = Array.isArray(db.users) ? db.users : [];
    const points = Array.isArray(db.points) ? db.points : (store.getState().circleItems || []);
    const counters = db.counters || {};
    const reserveCounters = db.reserveCounters || {};
    const d1Connected = db.d1Status === 'CONNECTED';
    const now = Date.now();
    const active24h = users.filter(u => u && (now - (u.lastSeen || 0)) < 86400000).length;
    const active7d = users.filter(u => u && (now - (u.lastSeen || 0)) < 7 * 86400000).length;
    const inst = (db && db.installStats && typeof db.installStats === 'object') ? db.installStats : null;
    const rsInst = inst?.rustore || { total: 0, last24h: 0, last7d: 0 };
    const apkInst = inst?.apkDirect || { total: 0, last24h: 0, last7d: 0 };
    const webIosTotal = Number(inst?.iosPwa?.total || 0) + Number(inst?.web?.total || 0);
    const webIos24 = Number(inst?.iosPwa?.last24h || 0) + Number(inst?.web?.last24h || 0);
    const webIos7 = Number(inst?.iosPwa?.last7d || 0) + Number(inst?.web?.last7d || 0);
    const allInstTotal = Number(inst?.total || 0);
    const allInst24 = Number(inst?.last24h || 0);
    const allInst7 = Number(inst?.last7d || 0);
    const installStatsCardHtml = `
        <div class="card" id="wcUniqueInstallsCard" style="padding:8px 10px;background:var(--card);border:1px solid rgba(56,189,248,0.35);">
          <div style="font-weight:800;font-size:11px;color:var(--accent);margin-bottom:6px;">УНИКАЛЬНЫЕ УСТАНОВКИ (D1, НЕ УДАЛЯЮТСЯ ЧЕРЕЗ 24 Ч):</div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:6px;">
            <div style="padding:7px 9px;background:var(--panel);border:1px solid var(--border);border-radius:8px;">
              <div style="font-size:16px;font-weight:900;color:var(--ice);">${rsInst.total}</div>
              <div style="font-size:11px;font-weight:700;color:var(--text);">RuStore</div>
              <div style="font-size:10.5px;color:var(--muted);">+${rsInst.last24h} за 24ч / +${rsInst.last7d} за 7д</div>
            </div>
            <div style="padding:7px 9px;background:var(--panel);border:1px solid var(--border);border-radius:8px;">
              <div style="font-size:16px;font-weight:900;color:var(--good);">${apkInst.total}</div>
              <div style="font-size:11px;font-weight:700;color:var(--text);">APK (GitHub / сайт)</div>
              <div style="font-size:10.5px;color:var(--muted);">+${apkInst.last24h} за 24ч / +${apkInst.last7d} за 7д</div>
            </div>
            <div style="padding:7px 9px;background:var(--panel);border:1px solid var(--border);border-radius:8px;">
              <div style="font-size:16px;font-weight:900;color:var(--warn);">${webIosTotal}</div>
              <div style="font-size:11px;font-weight:700;color:var(--text);">iOS PWA / Web</div>
              <div style="font-size:10.5px;color:var(--muted);">+${webIos24} за 24ч / +${webIos7} за 7д</div>
            </div>
            <div style="padding:7px 9px;background:var(--panel);border:1px solid var(--border);border-radius:8px;">
              <div style="font-size:16px;font-weight:900;color:var(--text);">${allInstTotal}</div>
              <div style="font-size:11px;font-weight:700;color:var(--text);">Всего уникальных</div>
              <div style="font-size:10.5px;color:var(--muted);">+${allInst24} за 24ч / +${allInst7} за 7д</div>
            </div>
          </div>
        </div>`;
    const regStats = {};
    for (const u of users) {
      const rc = u.regionCode || 'РФ';
      regStats[rc] = (regStats[rc] || 0) + 1;
    }
    const regBadgesHtml = Object.entries(regStats)
      .sort((a, b) => b[1] - a[1])
      .map(([rc, cnt]) => `<span class="pill pill-neutral" style="font-size:11px;">Регион <b>${escapeHtml(rc)}</b>: ${cnt} чел. (след. #${(counters[rc] || 0) + 1} / RZ${(reserveCounters[rc] || 0) + 1})</span>`)
      .join(' ');
    const activeQueryNorm = (_wcModalSearchFilterValue || '').trim().toLowerCase();
    rootEl.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:10px;font-size:12px;">
        <div class="card" style="padding:10px 12px;border:1.5px solid ${d1Connected ? 'var(--good)' : 'var(--warn)'};background:${d1Connected ? 'rgba(16,185,129,0.12)' : 'rgba(245,158,11,0.12)'};">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
            <div>
              <div style="font-weight:900;color:${d1Connected ? 'var(--good)' : 'var(--warn)'};font-size:13px;">
                ${d1Connected ? 'Cloudflare D1 SQL: ПОДКЛЮЧЕНА (' + escapeHtml(db.d1BindingName || 'DB') + ')' : 'Автономная синхронизация (нажмите «Обновить с сервера»)'}
              </div>
              <div style="font-size:11px;color:var(--muted);margin-top:2px;">
                Активный канал связи: <b style="color:var(--accent);">${escapeHtml(getLastActiveDbGatewayLabel())}</b> • Версия ядра: <b>${escapeHtml(APP_DISPLAY_VERSION)}</b>
              </div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="btn btn-sm btn-accent" id="wcModalSyncBtn">Обновить с сервера</button>
              <button type="button" class="btn btn-sm" id="wcModalExportJsonBtn">Экспорт .JSON</button>
              <button type="button" class="btn btn-sm" id="wcModalExportCsvBtn">Экспорт .CSV</button>
            </div>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;">
          <div class="card" style="padding:8px 10px;background:var(--card);">
            <div style="font-size:18px;font-weight:900;color:var(--good);">${users.length}</div>
            <div style="font-size:11.5px;color:var(--muted);">Всего рыбаков в БД</div>
          </div>
          <div class="card" style="padding:8px 10px;background:var(--card);">
            <div style="font-size:18px;font-weight:900;color:var(--accent);">${active24h} / ${active7d}</div>
            <div style="font-size:11.5px;color:var(--muted);">Активны 24ч / 7д</div>
          </div>
          <div class="card" style="padding:8px 10px;background:var(--card);">
            <div style="font-size:18px;font-weight:900;color:var(--warn);">${points.length}</div>
            <div style="font-size:11.5px;color:var(--muted);">Точек Круга / Экипажей</div>
          </div>
        </div>
        ${installStatsCardHtml}
        <div class="card" style="padding:8px 10px;background:var(--card);">
          <div style="font-weight:800;font-size:11px;color:var(--accent);margin-bottom:6px;">РАСПРЕДЕЛЕНИЕ ID ПО РЕГИОНАМ РФ:</div>
          <div id="wcScrollBoxRegionsList" data-wc-scroll-box="wc_regions_list" style="display:flex;flex-wrap:wrap;gap:5px;max-height:110px;overflow-y:auto;">${regBadgesHtml || '<span style="color:var(--muted);">Данные загружаются...</span>'}</div>
        </div>
        <div class="card" style="padding:10px;background:var(--card);">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
            <span style="font-weight:900;color:var(--text);">РЕЕСТР ПОЛЬЗОВАТЕЛЕЙ D1 (${users.length}):</span>
            <input type="search" id="wcModalSearchInput" data-wc-user-search-inp="1" class="input" value="${escapeHtml(_wcModalSearchFilterValue)}" placeholder="Фильтр по ID, логину, @tg, городу..." style="max-width:240px;min-height:32px;font-size:12px;">
          </div>
          <div id="wcScrollBoxUsersTable" data-wc-scroll-box="wc_users_table" style="max-height:220px;overflow-y:auto;overflow-x:auto;border:1px solid var(--border);border-radius:8px;">
            <table style="width:100%;border-collapse:collapse;font-size:11.5px;">
              <thead>
                <tr style="background:var(--panel);color:var(--muted);text-align:left;">
                  <th style="padding:6px;">ID</th>
                  <th style="padding:6px;">Логин / TG</th>
                  <th style="padding:6px;">Регион</th>
                  <th style="padding:6px;">Платформа</th>
                  <th style="padding:6px;text-align:right;">Действие</th>
                </tr>
              </thead>
              <tbody id="wcModalUsersTbody">
                ${users.length === 0 ? '<tr><td colspan="5" style="padding:12px;text-align:center;color:var(--muted);">Нажмите «Обновить с сервера» для получения реестра D1</td></tr>' : users.map(u => {
                  const isOwn = isOwnerFisherId(u.fisherId);
                  const rawSearchStr = `${u.fisherId || ''} ${u.login || ''} ${u.callsign || ''} ${u.tgUsername || ''} ${u.locLabel || ''} ${u.regionCode || ''}`.toLowerCase();
                  const rowSearch = escapeHtml(rawSearchStr);
                  const hiddenByFilter = activeQueryNorm && !rawSearchStr.includes(activeQueryNorm);
                  return `
                    <tr data-wc-search="${rowSearch}" style="border-bottom:1px solid var(--border);${hiddenByFilter ? 'display:none;' : ''}">
                      <td style="padding:6px;font-family:var(--font-mono);font-weight:800;color:${isOwn ? 'var(--good)' : 'var(--accent)'};" data-copy-fisher-id="${escapeHtml(u.fisherId)}">${escapeHtml(u.fisherId)}</td>
                      <td style="padding:6px;"><b>${escapeHtml(u.login || u.callsign || 'Гость')}</b> ${u.tgUsername ? `<span style="color:var(--accent);">@${escapeHtml(u.tgUsername)}</span>` : ''}</td>
                      <td style="padding:6px;">[${escapeHtml(u.regionCode || 'РФ')}] ${escapeHtml(u.locLabel || 'РФ')}</td>
                      <td style="padding:6px;">${escapeHtml(u.platform || 'WEB')} <span style="color:var(--muted);font-size:11.5px;">v${escapeHtml(u.version || APP_VERSION)}</span></td>
                      <td style="padding:6px;text-align:right;">
                        ${isOwn ? '<span style="color:var(--good);font-weight:800;">Владелец</span>' : `<button type="button" class="btn btn-sm" data-wc-del-user="${escapeHtml(u.fisherId)}" style="min-height:44px;padding:1px 7px;color:var(--bad);border-color:var(--bad);">Удалить</button>`}
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
        <div class="card" style="padding:10px;background:var(--card);">
          <div style="font-weight:900;color:var(--text);margin-bottom:6px;">АКТИВНЫЕ ТОЧКИ И ГЕКСАГОНЫ НА СЕРВЕРЕ (${points.length}):</div>
          <div id="wcScrollBoxPointsList" data-wc-scroll-box="wc_points_list" style="max-height:190px;overflow-y:auto;display:flex;flex-direction:column;gap:5px;">
            ${points.length === 0 ? '<div style="padding:10px;text-align:center;color:var(--muted);">Активных точек сейчас нет</div>' : points.map(pt => {
              const decay = getCircleHexDecayState(pt, now);
              return `
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 8px;background:var(--panel);border:1px solid var(--border);border-radius:6px;">
                  <div style="min-width:0;flex:1;">
                    <b>[${escapeHtml(pt.t || 'circle')}] ${escapeHtml(pt.fn || 'Рыба')}</b> • ${escapeHtml(pt.wn || pt.lb || 'Водоём')} •
                    <span style="font-family:var(--font-mono);color:var(--accent);">${escapeHtml(pt.fid || '')}</span> •
                    <span style="color:var(--muted);font-size:11.5px;">осталось ~${decay.hoursLeft} ч</span>
                  </div>
                  <button type="button" class="btn btn-sm" data-wc-del-point="${escapeHtml(pt.id)}" style="min-height:44px;padding:1px 7px;color:var(--bad);border-color:var(--bad);">Удалить</button>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    `;
    restoreWcScrollSnapshot(rootEl, wcScrollSnap);
    rootEl.querySelector('#wcModalSyncBtn')?.addEventListener('click', async (ev) => {
      const btn = ev.currentTarget;
      btn.textContent = 'Синхронизация...';
      const fresh = await fetchSuperAdminDashboardData(true);
      renderConsoleModalContent(rootEl, fresh);
    });
    rootEl.querySelector('#wcModalExportJsonBtn')?.addEventListener('click', () => {
      const fname = `klev-pro-users-db-${new Date().toISOString().slice(0, 10)}.json`;
      downloadFileCrossPlatform(fname, JSON.stringify({ exportedAt: new Date().toISOString(), version: APP_VERSION, total: users.length, users, points }, null, 2), 'application/json;charset=utf-8');
      showToast(`База сохранена: ${fname}`, 'good');
    });
    rootEl.querySelector('#wcModalExportCsvBtn')?.addEventListener('click', () => {
      const header = ['fisherId', 'isTemporaryReserve', 'login', 'callsign', 'tgUsername', 'regionCode', 'locLabel', 'platform', 'installChannel', 'sessionsCount', 'circlePostsCount', 'lastSeen'];
      const inferChannel = (u) => {
        if (u?.installChannel) return u.installChannel;
        const p = String(u?.platform || '').toUpperCase();
        if (p.includes('RUSTORE')) return 'rustore';
        if (p.includes('ADMIN')) return 'admin_apk';
        if (p.includes('APK') || p.includes('ANDROID')) return 'apk_direct';
        if (p.includes('IOS')) return 'ios_pwa';
        return 'web';
      };
      const rows = users.map(u => header.map(k => `"${String((k === 'installChannel' ? inferChannel(u) : u[k]) ?? '').replace(/"/g, '""')}"`).join(','));
      const csv = "\uFEFF" + header.join(",") + "\n" + rows.join("\n");
      const fname = `klev-pro-users-db-${new Date().toISOString().slice(0, 10)}.csv`;
      downloadFileCrossPlatform(fname, csv, 'text/csv;charset=utf-8');
      showToast(`Таблица сохранена: ${fname}`, 'good');
    });
    rootEl.querySelector('#wcModalSearchInput, #wcUserSearchInp')?.addEventListener('input', (ev) => {
      const filterSnap = captureWcScrollSnapshot(rootEl);
      _wcModalSearchFilterValue = ev.target.value || '';
      const q = _wcModalSearchFilterValue.trim().toLowerCase();
      rootEl.querySelectorAll('#wcModalUsersTbody tr[data-wc-search]').forEach(tr => {
        const hay = tr.getAttribute('data-wc-search') || '';
        tr.style.display = (!q || hay.includes(q)) ? '' : 'none';
      });
      restoreWcScrollSnapshot(rootEl, filterSnap);
    });
    rootEl.querySelectorAll('[data-wc-del-user]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const targetFid = btn.getAttribute('data-wc-del-user');
        if (!targetFid) return;
        const tok = getActiveAdminToken();
        try {
          const res = await workerFetch('/api/admin/user/delete', {
            method: 'POST',
            body: JSON.stringify({ adminToken: tok, fisherId: targetFid, targetFisherId: targetFid })
          }, 5500, 1);
          if (res.ok) {
            showToast(`Пользователь ${targetFid} удалён из базы D1`, 'info');
            const fresh = await fetchSuperAdminDashboardData(false);
            renderConsoleModalContent(rootEl, fresh);
          }
        } catch (err) {
          showToast('Ошибка связи при удалении пользователя', 'bad');
        }
      });
    });
    rootEl.querySelectorAll('[data-wc-del-point]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const pid = btn.getAttribute('data-wc-del-point');
        if (!pid) return;
        await _host.deleteCircleItemFromServer(pid);
        showToast(`Точка ${pid} удалена с сервера`, 'info');
        const fresh = await fetchSuperAdminDashboardData(false);
        renderConsoleModalContent(rootEl, fresh);
      });
    });
  };
  openModal(
    'Серверная Веб-консоль Супер-Админа (D1 Cloud)',
    '<div id="wcModalRoot"><div style="padding:18px;text-align:center;color:var(--muted);">Подключение к базе D1 через многоканальный шлюз...</div></div>',
    async (bodyEl) => {
      const root = bodyEl?.querySelector('#wcModalRoot') || bodyEl;
      renderConsoleModalContent(root, _host._adminDashboardCache);
      const prevSig = computeAdminDashboardDataSignature(_host._adminDashboardCache);
      const fresh = await fetchSuperAdminDashboardData(false);
      if (fresh) {
        const nextSig = computeAdminDashboardDataSignature(fresh);
        const interactTs = (typeof window !== 'undefined' && Number(window.__KLEV_LAST_ADMIN_INTERACT_TS__)) || 0;
        const isInteracting = interactTs > 0 && (Date.now() - interactTs) < 3000;
        if (nextSig !== prevSig || !prevSig) {
          if (isInteracting) {
            setTimeout(() => renderConsoleModalContent(root, fresh), 3100);
          } else {
            renderConsoleModalContent(root, fresh);
          }
        }
      }
    },
    true
  );
}
export async function fetchSuperAdminDashboardData(forceToast = false) {
  const s = store.getState();
  if (!isOwnerAdmin(s)) return null;
  _host._adminDashboardLoading = true;
  _lastAdminDashboardFetchTs = Date.now();
  const saved = getSavedAdminCredentials();
  const candidateTokens = Array.from(new Set([
    getServerAdminSessionToken(),
    s?.userProfile?.adminSessionToken,
    saved?.adminSessionToken,
    getActiveAdminToken(s)
  ].filter(t => t && t !== 'OWNER_LOCAL_ADMIN')));

  let rejectedByAuth = false;
  for (const tok of candidateTokens) {
    try {
      const res = await workerFetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Token': tok },
        body: JSON.stringify({ adminToken: tok, compact: 1, limit: 250 })
      }, 7500, 1);
      if (res) {
        const data = await res.json().catch(() => null);
        if (data && data.ok && Array.isArray(data.users)) {
          setServerAdminSessionToken(tok);
          _host._adminDashboardCache = { ...data, authRequired: false };
          setAdminAuthRequired(false);
          try {
            const identAdm = _host.getCurrentFisherIdentity(store.getState());
            const dmPkts = Array.isArray(data.adminDmPackets) ? data.adminDmPackets : [];
            for (const pkt of dmPkts) {
              if (!pkt) continue;
              if (pkt.cipherPayload) {
                const candKeys = [];
                if (pkt.senderId) {
                  candKeys.push([identAdm.fisherId, pkt.senderId].sort().join(':'));
                  candKeys.push([OWNER_BOUND_FISHER_ID, pkt.senderId].sort().join(':'));
                  candKeys.push([OWNER_SECONDARY_FISHER_ID, pkt.senderId].sort().join(':'));
                }
                if (pkt.peerId) {
                  candKeys.push([identAdm.fisherId, pkt.peerId].sort().join(':'));
                  candKeys.push([OWNER_BOUND_FISHER_ID, pkt.peerId].sort().join(':'));
                  candKeys.push([OWNER_SECONDARY_FISHER_ID, pkt.peerId].sort().join(':'));
                }
                if (pkt.channelId && pkt.channelId.startsWith('DM_')) candKeys.push(pkt.channelId.replace(/^DM_/, ''));
                for (const k of candKeys) {
                  if (!k) continue;
                  const msgObj = decryptChatPayload(pkt.cipherPayload, k);
                  if (msgObj && msgObj.id && !msgObj.kind) {
                    _host.appendIncomingChatMessage(msgObj, false);
                    break;
                  }
                }
              } else if (pkt.id && pkt.text) {
                const peerId = pkt.senderId === identAdm.fisherId ? (pkt.peerId || pkt.targetUserId || '') : (pkt.senderId || '');
                const dmChan = _host.getCanonicalDmChannelId(identAdm.fisherId, peerId || OWNER_BOUND_FISHER_ID, store.getState().chatMessages || []);
                _host.appendIncomingChatMessage({
                  id: pkt.id,
                  channelId: dmChan,
                  type: 'dm',
                  senderId: pkt.senderId || peerId,
                  senderName: pkt.senderName || 'Рыболов',
                  peerId: peerId,
                  text: pkt.text,
                  ts: pkt.ts || Date.now()
                }, false);
              }
            }
            if (data.regionalChats && typeof data.regionalChats === 'object') {
              for (const [regKey, pktArr] of Object.entries(data.regionalChats)) {
                if (!Array.isArray(pktArr)) continue;
                const cleanReg = String(regKey || '').replace(/^CREW_/, '').toUpperCase();
                for (const pkt of pktArr) {
                  if (!pkt) continue;
                  if (pkt.cipherPayload) {
                    const msgObj = decryptChatPayload(pkt.cipherPayload, cleanReg);
                    if (msgObj && msgObj.id && !msgObj.kind) {
                      _host.appendIncomingChatMessage(msgObj, false);
                    }
                  } else if (pkt.id && pkt.text) {
                    _host.appendIncomingChatMessage({
                      id: pkt.id,
                      channelId: `crew:${cleanReg}`,
                      type: 'crew',
                      crewKey: cleanReg,
                      senderId: pkt.senderId || '',
                      senderName: pkt.senderName || 'Рыболов',
                      text: pkt.text,
                      ts: pkt.ts || Date.now()
                    }, false);
                  }
                }
              }
            }
            _host.pollEncryptedRelayPackets(false).catch(() => {});
          } catch (_e) {}
          if (data.aiQuota && data.aiQuota.rawApiKey && typeof localStorage !== 'undefined') {
            try {
              if (!localStorage.getItem('klev_gemini_api_key_v2')) {
                localStorage.setItem('klev_gemini_api_key_v2', String(data.aiQuota.rawApiKey).trim());
              }
            } catch (e) {}
          }
          _host._adminDashboardLoading = false;
          const nextSig = computeAdminDashboardDataSignature(_host._adminDashboardCache);
          const dataChanged = nextSig !== _lastAdminDashboardSignature;
          _lastAdminDashboardSignature = nextSig;
          if (forceToast) {
            showToast(`База D1 синхронизирована (${getLastActiveDbGatewayLabel()}): ${data.totalUsers || data.users.length} польз., ${(data.points || []).length} точек`, 'good');
            renderAdminSection();
            return _host._adminDashboardCache;
          }
          if (!dataChanged) {
            return _host._adminDashboardCache;
          }
          const lastInteractTs = (typeof window !== 'undefined' && Number(window.__KLEV_LAST_ADMIN_INTERACT_TS__)) || 0;
          if (lastInteractTs > 0 && (Date.now() - lastInteractTs) < 3000) {
            if (_adminDashboardDeferredRenderTimer) clearTimeout(_adminDashboardDeferredRenderTimer);
            _adminDashboardDeferredRenderTimer = setTimeout(() => {
              _adminDashboardDeferredRenderTimer = null;
              renderAdminSection();
            }, 3100);
            return _host._adminDashboardCache;
          }
          renderAdminSection();
          return _host._adminDashboardCache;
        }
        if (res.status === 401 || res.status === 403 || (data && data.ok === false && (data.error === 'Unauthorized' || data.error === 'Not found' || data.error === 'Forbidden'))) {
          rejectedByAuth = true;
          continue;
        }
      }
      break;
    } catch (_e) {
      break;
    }
  }

  // Мастер-пароль в localStorage не хранится; при истечении сессионного токена требуется повторный ввод

  // Если токен устарел или отсутствует — сбрасываем невалидную сессию и показываем форму входа Владельца
  _host._adminDashboardLoading = false;
  if (rejectedByAuth || candidateTokens.length === 0) {
    setServerAdminSessionToken('');
    saveAdminCredentialsToStorage({ adminSessionToken: '' });
    store.dispatch({ type: 'UPDATE_USER_PROFILE', payload: { adminSessionToken: '', ownerUnlocked: false } });
    _host._adminDashboardCache = {
      ...(_host._adminDashboardCache || {}),
      ok: false,
      authRequired: true,
      d1Status: 'AUTH_REQUIRED'
    };
    setAdminAuthRequired(true);
    if (forceToast) {
      showToast('Введите мастер-пароль Владельца в карточке ниже для загрузки базы пользователей D1', 'warn');
    }
    renderAdminSection();
    return _host._adminDashboardCache;
  }

  if (forceToast) {
    showToast('Не удалось связаться с D1. Нажмите «Проверить все 8 шлюзов» для выбора рабочего канала.', 'warn');
    renderAdminSection();
  }
  return _host._adminDashboardCache;
}
/**
 * Отрисовка выделенной вкладки Супер-Админа « Админ» (#secAdmin) со статистикой, реестром ID и базой
 */

const ADMIN_LOCAL_BETA_LIST_KEY = 'klev_pro_admin_beta_testers_v1';
const ADMIN_LOCAL_BETA_GATE_KEY = 'klev_pro_admin_beta_gate_v1';
export const ADMIN_LOCAL_POLICY_STATE_KEY = 'klev_pro_admin_policy_state_v1';

export function comparePolicyRevisions(polA, polB) {
  if (!polA && !polB) return 0;
  if (polA && !polB) return 1;
  if (!polA && polB) return -1;
  const extractScore = (p) => {
    const pv = String(p?.policyVersion || '').trim();
    const av = String(p?.appVersion || '').trim();
    if (/2026\.11\.06|2\.5\.6|2\.6(?:$|[^0-9])/i.test(pv) && !/2\.8/i.test(pv)) {
      return 1000;
    }
    const dateMatch = pv.match(/(\d{4})[.\-](\d{2})[.\-](\d{2})/);
    const dateNum = dateMatch ? (parseInt(dateMatch[1], 10) * 10000 + parseInt(dateMatch[2], 10) * 100 + parseInt(dateMatch[3], 10)) : 0;
    const verParts = (av || pv).replace(/[^0-9.]/g, '').split('.').map(n => parseInt(n, 10) || 0);
    const verScore = (verParts[0] || 0) * 10000 + (verParts[1] || 0) * 100 + (verParts[2] || 0);
    const hasSecs = (Array.isArray(p?.sections) && p.sections.length > 0) ? 10 : 0;
    return dateNum * 100000 + verScore * 10 + hasSecs;
  };
  const sA = extractScore(polA);
  const sB = extractScore(polB);
  if (sA !== sB) return sA > sB ? 1 : -1;
  const tA = Date.parse(polA?.updatedAt || '') || 0;
  const tB = Date.parse(polB?.updatedAt || '') || 0;
  if (tA !== tB) return tA > tB ? 1 : -1;
  return 0;
}

export function resolveLatestAdminPolicyState(db = {}) {
  const baseline = {
    policyVersion: ACTIVE_POLICY_VERSION_DEFAULT || '2026.11.10-v2.8.3',
    appVersion: ACTIVE_APP_VERSION_DEFAULT || APP_VERSION || '2.8.3',
    appRevision: APP_REVISION || 'r237',
    summary: 'Редакция v2.8.3 (r235): сохранность пользовательских данных при очистке кэша, единый постоянный ID рыбака на всех устройствах по логину и паролю, расчёт гидрологии и льда по данным Росгидромета (meteoinfo.ru), правила гостевого доступа и Бета-теста.',
    sections: DEFAULT_POLICY_SECTIONS
  };
  let locPol = null;
  try {
    if (typeof localStorage !== 'undefined') {
      const rawP = localStorage.getItem(ADMIN_LOCAL_POLICY_STATE_KEY);
      if (rawP) locPol = JSON.parse(rawP);
    }
  } catch (e) {}
  const envPol = getRemotePolicyFromClientEnv();
  const srvPol = (db && db.policyState && typeof db.policyState === 'object') ? db.policyState : null;

  const candidates = [baseline, envPol, srvPol, locPol].filter(Boolean);
  let best = baseline;
  for (const cand of candidates) {
    if (comparePolicyRevisions(cand, best) >= 0) {
      best = cand;
    }
  }
  const resolved = {
    policyVersion: best.policyVersion || baseline.policyVersion,
    appVersion: (best.appVersion && best.appVersion !== '2.5.6') ? best.appVersion : baseline.appVersion,
    appRevision: best.appRevision || APP_REVISION || 'r237',
    summary: (best.summary && !/v2\.5\.6|\(r22[0-9]\)/i.test(best.summary)) ? best.summary : baseline.summary,
    sections: (Array.isArray(best.sections) && best.sections.length > 0) ? best.sections : DEFAULT_POLICY_SECTIONS,
    broadcastId: best.broadcastId || '',
    updatedAt: best.updatedAt || new Date().toISOString()
  };
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(ADMIN_LOCAL_POLICY_STATE_KEY, JSON.stringify(resolved));
    }
  } catch (e) {}
  return resolved;
}

const ADMIN_LOCAL_BETA_REMOVED_KEY = 'klev_pro_admin_beta_removed_v1';

export function getRemovedBetaTestersSet() {
  const set = new Set();
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(ADMIN_LOCAL_BETA_REMOVED_KEY);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) arr.forEach(id => { if (id) set.add(String(id).toUpperCase()); });
      }
    }
  } catch (e) {}
  return set;
}

export function saveRemovedBetaTestersSet(setOrArr) {
  try {
    if (typeof localStorage !== 'undefined') {
      const arr = Array.from(setOrArr || []);
      localStorage.setItem(ADMIN_LOCAL_BETA_REMOVED_KEY, JSON.stringify(arr));
    }
  } catch (e) {}
}

export function getEffectiveBetaTestersList(db = {}) {
  const removedSet = getRemovedBetaTestersSet();
  if (Array.isArray(db.removedBetaTesters)) {
    db.removedBetaTesters.forEach(id => { if (id) removedSet.add(String(id).toUpperCase()); });
  }
  const map = new Map([
    [OWNER_BOUND_FISHER_ID, { id: OWNER_BOUND_FISHER_ID, label: 'iAthor • Владелец (Супер-Админ)', addedAt: '2026-11-06' }],
    [OWNER_SECONDARY_FISHER_ID, { id: OWNER_SECONDARY_FISHER_ID, label: 'iAthor • Резервный ID Владельца', addedAt: '2026-11-06' }]
  ]);
  if (!removedSet.has('FP_89AAA014')) {
    map.set('FP_89AAA014', { id: 'FP_89AAA014', label: 'test89test • Бета-тестер', addedAt: '2026-11-06', phase2: true, phase3: true });
  }
  try {
    if (typeof localStorage !== 'undefined') {
      const locRaw = localStorage.getItem(ADMIN_LOCAL_BETA_LIST_KEY);
      if (locRaw) {
        const locArr = JSON.parse(locRaw);
        if (Array.isArray(locArr)) {
          locArr.forEach(it => {
            if (it && it.id) {
              const cid = String(it.id).toUpperCase();
              if (!removedSet.has(cid) || isOwnerFisherId(cid)) map.set(cid, it);
            }
          });
        }
      }
    }
  } catch (e) {}
  if (Array.isArray(db.betaTesters)) {
    db.betaTesters.forEach(it => {
      if (it && it.id) {
        const cid = String(it.id).toUpperCase();
        if (!removedSet.has(cid) || isOwnerFisherId(cid)) map.set(cid, it);
      }
    });
  }
  const wlSource = Array.isArray(db.whitelist) ? db.whitelist : (store.getState()?.userProfile?.adminWhitelist || []);
  if (Array.isArray(wlSource)) {
    wlSource.forEach(it => {
      if (it && it.id) {
        const cleanId = String(it.id).toUpperCase();
        if (removedSet.has(cleanId) && !isOwnerFisherId(cleanId)) return;
        if (String(it.label || '').startsWith('[BETA]') || !it.label) {
          if (!map.has(cleanId)) {
            map.set(cleanId, { id: cleanId, label: String(it.label || '').replace(/^\[BETA\]\s*/, '') || 'Бета-тестер', addedAt: it.addedAt || '2026-11-06' });
          }
        }
      }
    });
  }
  return Array.from(map.values());
}

export async function pushBetaRegistryToCloudRelay(betaList = null, gateCfg = null, removedIds = null) {
  try {
    const effList = Array.isArray(betaList) ? betaList : getEffectiveBetaTestersList(_host._adminDashboardCache || {});
    const effGate = gateCfg || getEffectiveBetaGateConfig(_host._adminDashboardCache || {});
    const effRem = Array.isArray(removedIds) ? removedIds : Array.from(getRemovedBetaTestersSet());
    const tok = getActiveAdminToken();
    const pktPayload = JSON.stringify({
      type: 'SYS_BETA_REGISTRY_V1',
      betaTesters: effList,
      betaGateConfig: effGate,
      removedIds: effRem,
      ts: Date.now()
    });
    await workerFetch('/relay/push', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: `SYS_BETA_CFG_${Date.now()}`,
        channelId: 'SYS_BETA_REGISTRY_V1',
        senderId: OWNER_BOUND_FISHER_ID,
        authTokenHash: tok,
        adminToken: tok,
        kind: 'sys_beta',
        cipherPayload: pktPayload
      })
    }, 5500, 1);
    return true;
  } catch (_e) {
    return false;
  }
}

export async function verifyBetaTesterStatusFromCloud(rawFid = '') {
  const s = store.getState();
  const targetFid = _host.normalizeFisherId(rawFid || s?.userProfile?.fisherId || '', _host.resolveRussianRegionCode(s)) || String(rawFid || s?.userProfile?.fisherId || '').trim().toUpperCase();
  if (_host.isCurrentUserBetaTester(s)) {
    try { localStorage.setItem('klev_pro_beta_tester_granted_v1', '1'); } catch (_e) {}
    if (!s?.userProfile?.isBetaTester) {
      store.dispatch({ type: 'UPDATE_USER_PROFILE', payload: { isBetaTester: true } });
    }
    return true;
  }
  if (!targetFid) return false;

  const grantNow = () => {
    try { localStorage.setItem('klev_pro_beta_tester_granted_v1', '1'); } catch (_e) {}
    store.dispatch({ type: 'UPDATE_USER_PROFILE', payload: { isBetaTester: true } });
    storage.saveSettings(store.getState());
    return true;
  };

  // 1. Проверка /api/beta/status через резервный облачный канал workerFetch
  try {
    const res = await workerFetch(`/api/beta/status?fid=${encodeURIComponent(targetFid)}`, { method: 'GET' }, 5000, 1);
    if (res && res.ok) {
      const d = await res.json().catch(() => null);
      if (d && d.ok === true) {
        if (Array.isArray(d.removedBetaTesters)) {
          const remSet = getRemovedBetaTestersSet();
          d.removedBetaTesters.forEach(id => { if (id) remSet.add(String(id).toUpperCase()); });
          saveRemovedBetaTestersSet(remSet);
        }
        if (Array.isArray(d.betaTesters) && d.betaTesters.length > 0) {
          saveLocalBetaTestersList(d.betaTesters);
        }
        if (d.betaGateConfig && typeof d.betaGateConfig === 'object') {
          saveLocalBetaGateConfig(d.betaGateConfig);
          if (d.betaGateConfig.phase3BetaOnly === false) {
            try { localStorage.setItem('klev_pro_phase3_public_unlocked_v1', '1'); } catch (_e) {}
          }
        }
        if (d.isBetaTester === true || d.betaGateConfig?.phase3BetaOnly === false || (Array.isArray(d.betaTesters) && d.betaTesters.some(x => String(x?.id || '').toUpperCase() === targetFid))) {
          return grantNow();
        }
      }
    }
  } catch (_e) {}

  // 2. Check D1 SQL transit_relay channel SYS_BETA_REGISTRY_V1 (works across all Worker isolates & versions)
  try {
    const pullRes = await workerFetch(`/relay/pull?viewer=${encodeURIComponent(`CHECK_${targetFid}`)}&boxes=SYS_BETA_REGISTRY_V1&since=0`, { method: 'GET' }, 5000, 1);
    if (pullRes && pullRes.ok) {
      const pullData = await pullRes.json().catch(() => null);
      if (pullData && Array.isArray(pullData.packets) && pullData.packets.length > 0) {
        const sortedPkts = [...pullData.packets].sort((a, b) => (Number(b?.ts) || 0) - (Number(a?.ts) || 0));
        for (const pkt of sortedPkts) {
          const parsed = safeJsonParse(pkt.cipherPayload || '', null);
          if (parsed && parsed.type === 'SYS_BETA_REGISTRY_V1') {
            if (Array.isArray(parsed.removedIds)) {
              saveRemovedBetaTestersSet(parsed.removedIds);
            }
            if (Array.isArray(parsed.betaTesters)) {
              saveLocalBetaTestersList(parsed.betaTesters);
            }
            if (parsed.betaGateConfig && typeof parsed.betaGateConfig === 'object') {
              saveLocalBetaGateConfig(parsed.betaGateConfig);
              if (parsed.betaGateConfig.phase3BetaOnly === false) {
                try { localStorage.setItem('klev_pro_phase3_public_unlocked_v1', '1'); } catch (_e) {}
              }
            }
            const remSet = new Set((parsed.removedIds || []).map(x => String(x).toUpperCase()));
            const inList = Array.isArray(parsed.betaTesters) && parsed.betaTesters.some(x => String(x?.id || '').toUpperCase() === targetFid);
            if (!remSet.has(targetFid) && (inList || parsed.betaGateConfig?.phase3BetaOnly === false)) {
              return grantNow();
            }
            break;
          }
        }
      }
    }
  } catch (_e) {}

  // 3. Check /admin/whitelist fallback
  try {
    const wlRes = await workerFetch('/admin/whitelist', { method: 'GET' }, 4500, 1);
    if (wlRes && wlRes.ok) {
      const wlData = await wlRes.json().catch(() => null);
      if (wlData && Array.isArray(wlData.whitelist)) {
        store.dispatch({ type: 'SET_ADMIN_WHITELIST', payload: wlData.whitelist });
        const remSet = getRemovedBetaTestersSet();
        if (!remSet.has(targetFid) && wlData.whitelist.some(x => String(x?.id || '').toUpperCase() === targetFid)) {
          return grantNow();
        }
      }
    }
  } catch (_e) {}

  return _host.isCurrentUserBetaTester(store.getState());
}

export function saveLocalBetaTestersList(list) {
  try {
    if (typeof localStorage !== 'undefined' && Array.isArray(list)) {
      localStorage.setItem(ADMIN_LOCAL_BETA_LIST_KEY, JSON.stringify(list));
    }
  } catch (e) {}
}

export function getEffectiveBetaGateConfig(db = {}) {
  let locCfg = null;
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(ADMIN_LOCAL_BETA_GATE_KEY);
      if (raw) locCfg = JSON.parse(raw);
    }
  } catch (e) {}
  return {
    phase2BetaOnly: locCfg && typeof locCfg.phase2BetaOnly === 'boolean'
      ? locCfg.phase2BetaOnly
      : (db.betaGateConfig && typeof db.betaGateConfig.phase2BetaOnly === 'boolean' ? db.betaGateConfig.phase2BetaOnly : true),
    phase3BetaOnly: locCfg && typeof locCfg.phase3BetaOnly === 'boolean'
      ? locCfg.phase3BetaOnly
      : (db.betaGateConfig && typeof db.betaGateConfig.phase3BetaOnly === 'boolean' ? db.betaGateConfig.phase3BetaOnly : true)
  };
}

export function saveLocalBetaGateConfig(cfg) {
  try {
    if (typeof localStorage !== 'undefined' && cfg) {
      localStorage.setItem(ADMIN_LOCAL_BETA_GATE_KEY, JSON.stringify(cfg));
    }
  } catch (e) {}
}

export function renderAdminSection(customContainer = null) {
  if (!isAdminContourActive()) return;
  const container = customContainer || (typeof document !== 'undefined' ? document.getElementById('secAdmin') : null);
  if (!container) return;
  if (typeof window !== 'undefined' && window.__KLEV_ADMIN_MODULE__ && typeof window.__KLEV_ADMIN_MODULE__.render === 'function') {
    return window.__KLEV_ADMIN_MODULE__.render(container);
  }
}

// ── Клиентский модуль VIP: заявка, анимация распада ID, миграция и выгрузка данных ──

let _cachedUserVipSnap = null;

function buildVipRequestAuthMeta(stateObj = null, overrideFid = '') {
  const st = stateObj || store.getState();
  const ident = _host.getCurrentFisherIdentity(st);
  const up = st?.userProfile || {};
  const fid = String(overrideFid || ident.fisherId || '').trim().toUpperCase();
  const authToken = String(up.authTokenHash || up.sessionToken || '').trim();
  const headers = buildAuthHeadersForProfile({ ...up, fisherId: fid }, fid ? { 'X-Fisher-Id': fid } : {});
  return { st, ident, up, fid, authToken, headers };
}

export function renderProfileVipSlot(slotEl, ident, vipSnap = null) {
  if (!slotEl) return;
  const isGuest = !ident || !ident.isRegistered || ident.isTemporaryReserve || isTemporaryGuestFisherId(ident.fisherId);
  if (isGuest) {
    slotEl.style.borderColor = 'var(--border)';
    slotEl.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
        <span style="font-weight:900;font-size:var(--fs-xs);color:var(--accent);">VIP-СТАТУС</span>
        <span class="pill" style="font-size:11px;">Гость</span>
      </div>
      <div style="font-size:12px;color:var(--muted);line-height:1.4;">
        Заявка на VIP-статус и красивый ID доступна после регистрации постоянного ID рыбака.
      </div>
    `;
    return;
  }

  const vip = vipSnap && typeof vipSnap === 'object' ? vipSnap : null;
  const status = String(vip?.vipStatus || 'none');
  const isGrace = status === 'grace_7d';
  const isReserved = status === 'expired_reserved_30d';
  const isVipActive = Boolean(vip && vip.isVip && !isGrace);
  const hasBeta = Boolean(
    vip?.betaAccess ||
    vip?.betaPermanent ||
    vip?.isOwner ||
    ident?.isOwner ||
    _host.isCurrentUserBetaTester(store.getState()) ||
    (typeof localStorage !== 'undefined' && localStorage.getItem('klev_pro_beta_tester_granted_v1') === '1')
  );
  if (hasBeta && typeof localStorage !== 'undefined') {
    try { localStorage.setItem('klev_pro_beta_tester_granted_v1', '1'); } catch (_e) {}
  }
  const glassLabProfileBtnHtml = hasBeta ? `
      <button type="button" class="btn btn-sm btn-accent" id="openGlassLabFromProfileBtn" style="width:100%;min-height:42px;font-weight:800;justify-content:space-between;padding:8px 12px;">
        <span>Glass Lab • 3D Liquid Glass</span>
        <span class="pill" style="font-size:10.5px;padding:2px 8px;border:1px solid var(--border);">БЕТА-ТЕСТ</span>
      </button>
    ` : '';
  const bindGlassLabBtn = () => {
    slotEl.querySelector('#openGlassLabFromProfileBtn')?.addEventListener('click', () => {
      closeModal();
      openGlassLabScreen();
    });
  };
  const usedToday = Number(vip?.usedToday ?? 0);
  const dailyLimit = Number(vip?.dailyLimit ?? (isVipActive ? 30 : 3));

  if (isVipActive) {
    const isForever = Boolean(vip.plan === 'forever' || vip.isOwner);
    const termText = isForever
      ? 'Навсегда'
      : (vip.vipUntil ? `до ${new Date(vip.vipUntil).toLocaleDateString('ru-RU')}` : 'Активен');
    slotEl.style.borderColor = 'rgba(245,158,11,0.6)';
    slotEl.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <span class="pill" style="background:rgba(245,158,11,0.2);border:1px solid rgba(245,158,11,0.65);color:var(--warn);font-weight:900;font-size:11.5px;">VIP</span>
          <span style="font-weight:900;font-size:var(--fs-xs);color:var(--text);font-family:var(--font-mono);">${escapeHtml(vip.activeFisherId || ident.fisherId)}</span>
        </div>
        <span style="font-size:11.5px;font-weight:800;color:var(--warn);">${escapeHtml(termText)}</span>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:8px;font-size:11.5px;color:var(--muted);">
        <span>Бета-доступ: <b style="color:${hasBeta ? 'var(--good)' : 'var(--text)'};">${hasBeta ? 'активен' : 'не подключён'}</b></span>
        <span>•</span>
        <span>Сканов ИИ: <b>${vip.isOwner ? 'без лимита' : `${usedToday} из ${dailyLimit}`}</b></span>
      </div>
      <button type="button" class="btn btn-sm" id="profileVipRenewBtn" style="width:100%;min-height:38px;font-weight:800;justify-content:center;border-color:rgba(245,158,11,0.55);background:rgba(245,158,11,0.14);color:#fde68a;">
        Продлить VIP
      </button>
      ${glassLabProfileBtnHtml}
    `;
    slotEl.querySelector('#profileVipRenewBtn')?.addEventListener('click', () => openVipRequestModal(vip));
    bindGlassLabBtn();
    return;
  }

  if (isGrace || isReserved) {
    slotEl.style.borderColor = isGrace ? 'rgba(239,68,68,0.6)' : 'rgba(245,158,11,0.6)';
    const warnMsg = isGrace
      ? `Срок VIP истёк. Льготный период: осталось ${vip.graceDaysLeft || 7} дн. После этого номер и данные сохранятся в резерве 30 дн.`
      : `Срок VIP завершён. Номер ${escapeHtml(vip.vipFisherId || '')} и серверные данные в резерве ещё ${vip.reserveDaysLeft || 30} дн.`;
    slotEl.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
        <span style="font-weight:900;font-size:var(--fs-xs);color:${isGrace ? 'var(--bad)' : 'var(--warn)'};">VIP: ${isGrace ? 'ЛЬГОТНЫЙ ПЕРИОД' : 'РЕЗЕРВ 30 ДН.'}</span>
        ${hasBeta ? '<span class="pill pill-good" style="font-size:11px;">Бета-доступ сохранён</span>' : ''}
      </div>
      <div style="font-size:12px;line-height:1.4;color:var(--text);">${warnMsg}</div>
      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;">
        <button type="button" class="btn btn-sm btn-good" id="profileVipRenewBtn" style="min-height:38px;font-weight:800;justify-content:center;">
          Продлить VIP
        </button>
        <button type="button" class="btn btn-sm btn-accent" id="profileVipExportBtn" style="min-height:38px;font-weight:800;justify-content:center;">
          Получить мои данные (30 дн.)
        </button>
      </div>
      ${glassLabProfileBtnHtml}
    `;
    slotEl.querySelector('#profileVipRenewBtn')?.addEventListener('click', () => openVipRequestModal(vip));
    slotEl.querySelector('#profileVipExportBtn')?.addEventListener('click', () => exportUserServerDataToFile(vip.activeFisherId || ident.fisherId));
    bindGlassLabBtn();
    return;
  }

  slotEl.style.borderColor = 'var(--border)';
  slotEl.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
      <span style="font-weight:900;font-size:var(--fs-xs);color:var(--accent);">VIP-СТАТУС И ЛИМИТ ИИ</span>
      ${hasBeta ? '<span class="pill pill-good" style="font-size:11px;">Бета-доступ активен</span>' : ''}
    </div>
    ${vip ? `<div style="font-size:12px;color:var(--muted);">Сканов ИИ сегодня: <b>${usedToday} из ${dailyLimit}</b></div>` : ''}
    <button type="button" class="btn btn-sm" id="profileVipApplyBtn" style="width:100%;min-height:38px;font-weight:800;justify-content:center;border-color:rgba(245,158,11,0.55);background:rgba(245,158,11,0.14);color:#fde68a;">
      Оформить VIP
    </button>
    ${glassLabProfileBtnHtml}
  `;
  slotEl.querySelector('#profileVipApplyBtn')?.addEventListener('click', () => openVipRequestModal(vip));
  bindGlassLabBtn();
}

export async function exportUserServerDataToFile(fisherIdRaw = '') {
  const { st, ident, fid, headers } = buildVipRequestAuthMeta(store.getState(), fisherIdRaw);
  if (!fid || isTemporaryGuestFisherId(fid)) {
    showToast('Выгрузка доступна для постоянного ID рыбака', 'warn');
    return;
  }
  showToast('Загружаю данные с сервера...', 'good');
  let serverData = null;
  try {
    const qDev = ident.deviceId ? `&deviceId=${encodeURIComponent(ident.deviceId)}` : '';
    const res = await workerFetch(`/api/vip/export-my-data?fisherId=${encodeURIComponent(fid)}${qDev}`, {
      method: 'GET',
      headers
    }, 9000, 1);
    if (res && res.ok) {
      const j = await res.json().catch(() => null);
      if (j && j.ok && j.data) serverData = j.data;
    }
  } catch (_) {}
  const combinedBackup = {
    format: 'klev-pro-full-backup-v2',
    exportedAt: new Date().toISOString(),
    fisherId: fid,
    localProfile: st.userProfile || {},
    localJournal: Array.isArray(st.journal) ? st.journal : [],
    localPoints: Array.isArray(st.savedPoints) ? st.savedPoints : [],
    localRoutes: Array.isArray(st.savedRoutes) ? st.savedRoutes : [],
    serverSnapshot: serverData
  };
  const fname = `klev-pro-my-data-${fid}-${new Date().toISOString().slice(0, 10)}.json`;
  try {
    downloadFileCrossPlatform(fname, JSON.stringify(combinedBackup, null, 2), 'application/json;charset=utf-8');
    showToast(`Данные сохранены в файл: ${fname}`, 'good');
  } catch (_) {
    showToast('Не удалось сохранить файл на устройство', 'warn');
  }
}

function openVipDissolveModal(vipSnap) {
  if (!vipSnap || document.getElementById('klevVipDissolveBackdrop')) return;
  if (!document.getElementById('klevVipDissolveStyle')) {
    const st = document.createElement('style');
    st.id = 'klevVipDissolveStyle';
    st.textContent = `
      @keyframes klevVipBlurOut {
        0% { opacity: 1; filter: blur(0px); transform: scale(1); }
        45% { opacity: 1; filter: blur(0px); transform: scale(1.04); }
        70% { opacity: 0.15; filter: blur(12px); transform: scale(0.92); }
        100% { opacity: 0; filter: blur(16px); transform: scale(0.85); }
      }
      @keyframes klevBaseFadeIn {
        0%, 55% { opacity: 0; filter: blur(10px); transform: scale(0.9); }
        100% { opacity: 1; filter: blur(0px); transform: scale(1); }
      }
    `;
    document.head.appendChild(st);
  }
  const bd = document.createElement('div');
  bd.id = 'klevVipDissolveBackdrop';
  bd.style.cssText = 'position:fixed;inset:0;z-index:99990;background:rgba(6,11,22,0.84);backdrop-filter:blur(10px);display:flex;align-items:center;justify-content:center;padding:16px;';
  bd.innerHTML = `
    <div style="width:100%;max-width:400px;background:var(--card,#0f172a);border:1px solid rgba(245,158,11,0.5);border-radius:20px;padding:20px;display:flex;flex-direction:column;gap:12px;color:var(--text,#f8fafc);box-shadow:0 20px 50px rgba(0,0,0,0.6);">
      <div style="font-size:16px;font-weight:900;text-align:center;">Срок действия VIP-статуса завершён</div>
      <div style="position:relative;height:56px;display:flex;align-items:center;justify-content:center;background:var(--panel,rgba(255,255,255,0.05));border-radius:14px;overflow:hidden;">
        <div style="position:absolute;font-family:monospace;font-size:20px;font-weight:900;color:var(--warn);animation:klevVipBlurOut 2.8s ease forwards;">${escapeHtml(vipSnap.vipFisherId || 'VIP')}</div>
        <div style="position:absolute;font-family:monospace;font-size:20px;font-weight:900;color:var(--ice);animation:klevBaseFadeIn 2.8s ease forwards;">${escapeHtml(vipSnap.baseFisherId || vipSnap.activeFisherId)}</div>
      </div>
      <div style="font-size:12.5px;line-height:1.45;color:var(--muted,#cbd5e1);display:flex;flex-direction:column;gap:6px;">
        <div>Ваш красивый номер <b>${escapeHtml(vipSnap.vipFisherId)}</b> зарезервирован за вами на <b>${vipSnap.reserveDaysLeft || 30} дн.</b> При продлении вы вернёте его без потерь.</div>
        ${vipSnap.betaPermanent ? '<div style="color:#4ade80;font-weight:700;">Доступ к Бета-тесту сохранён за вами навсегда.</div>' : ''}
        <div>Локальные данные в приложении не удаляются. Облачная копия на сервере будет удалена через ${vipSnap.reserveDaysLeft || 30} дн. — вы можете скачать файл резервной копии в любое время из Профиля.</div>
      </div>
      <button type="button" id="klevVipDissolveExportBtn" class="btn btn-accent" style="width:100%;min-height:42px;font-weight:900;justify-content:center;">Получить мои данные (.json)</button>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
        <button type="button" id="klevVipDissolveRenewBtn" class="btn btn-good" style="min-height:38px;font-weight:800;justify-content:center;">Продлить VIP</button>
        <button type="button" id="klevVipDissolveCloseBtn" class="btn" style="min-height:38px;font-weight:800;justify-content:center;">Понятно</button>
      </div>
    </div>
  `;
  document.body.appendChild(bd);
  const ack = () => {
    bd.remove();
    const { ident, fid, authToken, headers } = buildVipRequestAuthMeta(store.getState(), vipSnap.activeFisherId);
    workerFetch('/api/vip/ack-dissolve', {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fisherId: fid,
        authTokenHash: authToken,
        deviceId: ident.deviceId || ''
      })
    }, 5000, 0).catch(() => {});
  };
  bd.querySelector('#klevVipDissolveExportBtn')?.addEventListener('click', () => exportUserServerDataToFile(vipSnap.activeFisherId));
  bd.querySelector('#klevVipDissolveRenewBtn')?.addEventListener('click', () => {
    ack();
    openVipRequestModal(vipSnap);
  });
  bd.querySelector('#klevVipDissolveCloseBtn')?.addEventListener('click', ack);
}

export function openVipRequestModal(vipSnap = null) {
  const { st, ident, fid, authToken, headers } = buildVipRequestAuthMeta(store.getState());
  if (!ident.isRegistered || isTemporaryGuestFisherId(fid)) {
    showToast('Форма заявки на VIP откроется после регистрации постоянного ID', 'warn');
    return;
  }
  const old = document.getElementById('klevVipReqBackdrop');
  if (old) old.remove();
  const regCode = String(fid || '').slice(3, 5).replace(/[^0-9]/g, '') || _host.resolveRussianRegionCode(st) || '89';
  const defDigits = (vipSnap?.vipFisherId && /VIP(\d{3})$/.test(vipSnap.vipFisherId))
    ? vipSnap.vipFisherId.slice(-3)
    : '007';
  const bd = document.createElement('div');
  bd.id = 'klevVipReqBackdrop';
  bd.style.cssText = 'position:fixed;inset:0;z-index:99985;background:rgba(6,11,22,0.82);backdrop-filter:blur(10px);display:flex;align-items:center;justify-content:center;padding:16px;';
  bd.innerHTML = `
    <div style="width:100%;max-width:400px;background:var(--card,#0f172a);border:1px solid rgba(245,158,11,0.45);border-radius:20px;padding:18px;display:flex;flex-direction:column;gap:10px;color:var(--text,#f8fafc);">
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <div style="font-size:16px;font-weight:900;">Заявка на VIP-статус</div>
        <button type="button" id="klevVipReqCloseBtn" class="btn btn-sm" style="min-height:44px;padding:0 10px;">Закрыть</button>
      </div>
      <div style="font-size:11.5px;color:var(--muted);">Ваш текущий ID: <b>${escapeHtml(fid)}</b>. Заявка придёт администратору в ЛС приложения и в Telegram.</div>
      <div style="display:grid;grid-template-columns:1fr auto;gap:6px;align-items:center;">
        <div style="display:flex;align-items:center;gap:4px;background:var(--panel);border:1px solid var(--border);border-radius:10px;padding:0 10px;min-height:40px;">
          <span style="font-family:monospace;font-weight:900;color:var(--warn);">FP_${escapeHtml(regCode)}VIP</span>
          <input type="text" id="klevVipDigitsInp" maxlength="3" inputmode="numeric" value="${escapeHtml(defDigits)}" style="width:54px;background:transparent;border:none;outline:none;color:var(--text);font-family:monospace;font-size:15px;font-weight:900;">
        </div>
        <button type="button" id="klevVipCheckBtn" class="btn btn-sm btn-accent" style="min-height:40px;font-weight:800;">Проверить</button>
      </div>
      <div id="klevVipCheckHint" style="font-size:11.5px;font-weight:700;min-height:16px;"></div>
      <select id="klevVipPlanSel" class="input" style="width:100%;min-height:38px;font-size:13px;">
        <option value="month">Срок: 1 месяц</option>
        <option value="year">Срок: 1 год</option>
        <option value="forever">Срок: Навсегда</option>
      </select>
      <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;font-weight:700;cursor:pointer;">
        <input type="checkbox" id="klevVipBetaChk" checked style="width:18px;height:18px;">
        <span>Подключить Бета-тест (остаётся навсегда)</span>
      </label>
      <textarea id="klevVipMsgInp" class="input" rows="3" placeholder="Сообщение администратору (контакт, вопрос, пожелание)..." style="width:100%;font-size:12.5px;resize:vertical;"></textarea>
      <button type="button" id="klevVipSendBtn" class="btn btn-good" style="width:100%;min-height:42px;font-weight:900;justify-content:center;">Отправить заявку администратору</button>
    </div>
  `;
  document.body.appendChild(bd);
  bd.addEventListener('click', (e) => { if (e.target === bd) bd.remove(); });
  bd.querySelector('#klevVipReqCloseBtn')?.addEventListener('click', () => bd.remove());
  const digitsInp = bd.querySelector('#klevVipDigitsInp');
  const hintEl = bd.querySelector('#klevVipCheckHint');
  const getFullVipId = () => `FP_${regCode}VIP${String(digitsInp?.value || '').replace(/[^0-9]/g, '').padStart(3, '0').slice(0, 3)}`;
  bd.querySelector('#klevVipCheckBtn')?.addEventListener('click', async () => {
    const vid = getFullVipId();
    if (hintEl) { hintEl.style.color = 'var(--muted)'; hintEl.textContent = 'Проверяю...'; }
    try {
      const r = await workerFetch(`/api/vip/check-id?id=${encodeURIComponent(vid)}&fisherId=${encodeURIComponent(fid)}`, {
        method: 'GET',
        headers
      }, 7000, 0);
      const j = r ? await r.json().catch(() => null) : null;
      if (hintEl && j) {
        hintEl.style.color = j.ok ? 'var(--good)' : 'var(--warn)';
        hintEl.textContent = `${vid}: ${j.message || (j.ok ? 'Свободен' : 'Занят')}`;
      }
    } catch (_) {
      if (hintEl) { hintEl.style.color = 'var(--warn)'; hintEl.textContent = 'Ошибка связи с сервером'; }
    }
  });
  bd.querySelector('#klevVipSendBtn')?.addEventListener('click', async () => {
    const vid = getFullVipId();
    const plan = bd.querySelector('#klevVipPlanSel')?.value || 'month';
    const wantBeta = Boolean(bd.querySelector('#klevVipBetaChk')?.checked);
    const message = (bd.querySelector('#klevVipMsgInp')?.value || '').trim();
    const sendBtn = bd.querySelector('#klevVipSendBtn');
    if (sendBtn) { sendBtn.disabled = true; sendBtn.textContent = 'Отправка...'; }
    try {
      const r = await workerFetch('/api/vip/request', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fisherId: fid,
          callsign: ident.callsign || ident.login || 'Рыболов',
          tgUsername: ident.tgUsername || '',
          authTokenHash: authToken,
          deviceId: ident.deviceId || '',
          desiredVipId: vid,
          plan,
          wantBeta,
          message
        })
      }, 9000, 1);
      const j = r ? await r.json().catch(() => null) : null;
      if (r && r.ok && j && j.ok) {
        showToast(`Заявка на ${vid} отправлена администратору`, 'good');
        bd.remove();
      } else {
        showToast(j?.error || 'Не удалось отправить заявку', 'warn');
        if (sendBtn) { sendBtn.disabled = false; sendBtn.textContent = 'Отправить заявку администратору'; }
      }
    } catch (_) {
      showToast('Нет связи с сервером', 'warn');
      if (sendBtn) { sendBtn.disabled = false; sendBtn.textContent = 'Отправить заявку администратору'; }
    }
  });
}

function _migrateLocalDataBetweenFisherIds(oldIdRaw = '', newIdRaw = '') {
  const oldId = String(oldIdRaw || '').trim().toUpperCase();
  const newId = String(newIdRaw || '').trim().toUpperCase();
  if (!oldId || !newId || oldId === newId) return { pointsChanged: false, chatsChanged: false };
  const s = store.getState();
  let pointsChanged = false;
  let chatsChanged = false;
  try {
    const curItems = Array.isArray(s.circleItems) ? s.circleItems : [];
    const nextItems = curItems.map((it) => {
      if (!it) return it;
      const itFid = String(it.fid || '').trim().toUpperCase();
      const itFisherId = String(it.fisherId || '').trim().toUpperCase();
      if (itFid === oldId || itFisherId === oldId) {
        pointsChanged = true;
        return {
          ...it,
          fid: itFid === oldId ? newId : it.fid,
          ...(it.fisherId ? { fisherId: itFisherId === oldId ? newId : it.fisherId } : {})
        };
      }
      return it;
    });
    if (pointsChanged) {
      _host.commitCircleItems(nextItems, 'vip_id_migration', true);
    }
  } catch (_e) {}
  try {
    const curMsgs = Array.isArray(s.chatMessages) ? s.chatMessages : [];
    const nextMsgs = curMsgs.map((m) => {
      if (!m) return m;
      let changed = false;
      const copy = { ...m };
      if (String(copy.senderId || '').trim().toUpperCase() === oldId) {
        copy.senderId = newId;
        changed = true;
      }
      if (String(copy.peerId || '').trim().toUpperCase() === oldId) {
        copy.peerId = newId;
        changed = true;
      }
      if (typeof copy.channelId === 'string' && copy.channelId.startsWith('dm:')) {
        const parts = copy.channelId.slice(3).split(':').map(p => String(p || '').trim().toUpperCase());
        if (parts.includes(oldId)) {
          const mapped = parts.map(p => (p === oldId ? newId : p)).filter(Boolean).sort();
          if (mapped.length >= 2) {
            copy.channelId = `dm:${mapped[0]}:${mapped[1]}`;
            changed = true;
          }
        }
      }
      if (changed) chatsChanged = true;
      return copy;
    });
    if (chatsChanged) {
      storage.saveChatMessages(nextMsgs);
      store.dispatch({ type: 'SET_CHAT_MESSAGES', payload: nextMsgs });
    }
  } catch (_e) {}
  return { pointsChanged, chatsChanged };
}

export async function syncUserVipStatusOnBoot(showAlerts = true) {
  const { st, ident, fid, headers } = buildVipRequestAuthMeta(store.getState());
  if (!ident.isRegistered || isTemporaryGuestFisherId(fid)) return null;
  try {
    const res = await workerFetch(`/api/vip/status?fisherId=${encodeURIComponent(fid)}`, {
      method: 'GET',
      headers
    }, 7000, 0);
    if (!res || !res.ok) return _cachedUserVipSnap;
    const j = await res.json().catch(() => null);
    if (!j || !j.ok || !j.vip) return _cachedUserVipSnap;
    const vip = j.vip;
    _cachedUserVipSnap = vip;
    if (typeof window !== 'undefined') window.__klevUserVipSnap = vip;

    const hasBeta = Boolean(vip.betaAccess || vip.betaPermanent);
    if (hasBeta) {
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem('klev_pro_beta_tester_granted_v1', '1');
        }
      } catch (_e) {}
    }

    // Сохраняем baseFisherId и автоматически самовосстанавливаем локальные точки и чаты при VIP-перепривязке
    const newId = String(vip.activeFisherId || '').trim().toUpperCase();
    const vipBaseId = String(vip.baseFisherId || '').trim().toUpperCase();
    const effectiveActiveId = newId || fid;
    if (vipBaseId && vipBaseId !== effectiveActiveId) {
      const curBaseSaved = String(store.getState()?.userProfile?.baseFisherId || '').trim().toUpperCase();
      if (curBaseSaved !== vipBaseId) {
        store.dispatch({
          type: 'UPDATE_USER_PROFILE',
          payload: {
            baseFisherId: vipBaseId,
            isVip: Boolean(vip.isVip),
            isBetaTester: hasBeta
          }
        });
        storage.saveSettings(store.getState());
      }
      const healedLocal = _migrateLocalDataBetweenFisherIds(vipBaseId, effectiveActiveId);
      if (healedLocal.chatsChanged || healedLocal.pointsChanged) {
        _host.lastRelayPullTs = 0;
        _host.pollRelayBoxes(false).catch(() => {});
        _host.syncNearbyCirclePointsFromServer(false).catch(() => {});
      }
    }
    // Атомарная миграция ID на клиенте при переназначении сервером (base -> VIP или VIP -> base)
    if (vip.migrated && newId && newId !== fid) {
      const oldId = fid;
      store.dispatch({
        type: 'UPDATE_USER_PROFILE',
        payload: {
          fisherId: newId,
          baseFisherId: vipBaseId || oldId,
          isVip: Boolean(vip.isVip),
          isBetaTester: hasBeta
        }
      });
      _migrateLocalDataBetweenFisherIds(oldId, newId);
      _host.lastRelayPullTs = 0;
      _host.pollRelayBoxes(false).catch(() => {});
      _host.syncNearbyCirclePointsFromServer(false).catch(() => {});
      _host.syncCurrentProfileToCloudIfLoggedIn().catch(() => {});
      const updatedState = store.getState();
      if (updatedState && updatedState.settings && typeof updatedState.settings === 'object') {
        updatedState.settings.fisherId = newId;
        if ('fisherPermanentId' in updatedState.settings) {
          updatedState.settings.fisherPermanentId = newId;
        }
      }
      if (typeof storage.saveState === 'function') {
        storage.saveState(updatedState);
      } else {
        storage.saveSettings(updatedState);
      }
      if (!isTemporaryGuestFisherId(newId)) {
        try {
          if (typeof localStorage !== 'undefined') {
            localStorage.removeItem(_host.DEVICE_RESERVE_ID_STORAGE_KEY);
          }
        } catch (_e) {}
      }
      try {
        _host.syncBackgroundChatStateWithWorkers();
      } catch (_e) {}
      try {
        const regCode = _host.resolveRussianRegionCode(updatedState);
        window.KlevAndroidNav?.setBackgroundChatIdentity?.(newId, regCode, RELAY_WORKER_URL);
        window.AndroidBridge?.setBackgroundChatIdentity?.(newId, regCode, RELAY_WORKER_URL);
      } catch (_e) {}
      try {
        _host.syncMobileGuestDomState(updatedState);
      } catch (_e) {}
      if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
        window.dispatchEvent(new CustomEvent('klev:vip-id-migrated', {
          detail: { oldId, newId, vip }
        }));
      }
      if (vip.isVip) {
        showToast(`Вам присвоен VIP ID: ${newId}`, 'good');
      }
    }
    if (showAlerts) {
      if (vip.triggerVipDissolveModal) {
        openVipDissolveModal(vip);
      } else if (vip.vipStatus === 'grace_7d') {
        showToast(`Срок VIP истёк. Льготный период: осталось ${vip.graceDaysLeft} дн. Откройте Профиль для продления или сохранения данных.`, 'warn');
      }
    }
    return vip;
  } catch (_) {
    return _cachedUserVipSnap;
  }
}

if (typeof window !== 'undefined') {
  window.__klevOpenVipRequestModal = openVipRequestModal;
  window.__klevExportUserServerData = exportUserServerDataToFile;
  window.__klevSyncUserVipStatus = syncUserVipStatusOnBoot;
  window.__klevSyncVipStatus = syncUserVipStatusOnBoot;
  if (!window.__klevVipMigrationListenerInstalled) {
    window.__klevVipMigrationListenerInstalled = true;
    window.addEventListener('klev:vip-id-migrated', (ev) => {
      try {
        const { oldId, newId } = ev?.detail || {};
        _host.syncMobileGuestDomState(store.getState());
        if (typeof document !== 'undefined' && oldId && newId) {
          document.querySelectorAll(`[data-copy-fisher-id="${oldId}"]`).forEach((el) => {
            el.setAttribute('data-copy-fisher-id', newId);
            if (el.textContent && el.textContent.includes(oldId)) {
              el.textContent = el.textContent.replaceAll(oldId, newId);
            }
          });
          const secCir = document.getElementById('secCircle');
          if (secCir && secCir.offsetParent !== null) _host.render(secCir);
          const secChats = document.getElementById('secChats');
          if (secChats && secChats.offsetParent !== null) _host.renderChatsSection(secChats);
        }
      } catch (_e) {}
    });
  }
  setTimeout(() => { syncUserVipStatusOnBoot(true).catch(() => {}); }, 4500);
}

