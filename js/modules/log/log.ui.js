/**
 * @file log.ui.js
 * @description Рендеринг интерфейса журнала уловов, фильтров, корзины и обработчики событий.
 */
import { triggerHaptic } from '../../core/telegram.js?v=2.9.2-r286';
import { events } from '../../core/events.js?v=2.9.2-r286';
import { router } from '../../core/router.js?v=2.9.2-r286';
import { storage } from '../../core/storage.js?v=2.9.2-r286';
import { store } from '../../core/store.js?v=2.9.2-r286';
import { setLocation } from '../geo/geo.module.js?v=2.9.2-r286';
import { formatLocalYYYYMMDD } from '../../core/format.js?v=2.9.2-r286';
import { FISH_DB } from '../../data/species.js?v=2.9.2-r286';
import { escapeHtml, createPill, showToast, openConfirmDeleteModal, downloadFileCrossPlatform, flashHighlightElement } from '../../ui/components.js?v=2.9.2-r286';
import { sliceWindowedItems, renderVirtualSentinelHtml, bindInfiniteScrollSentinel } from '../../ui/virtual-list.js?v=2.9.2-r286';
import { captureScrollAndFocusState, restoreScrollAndFocusState } from '../../ui/render-scheduler.js?v=2.9.2-r286';
import { openFishPhotoScannerModal } from '../fish/scanner.js?v=2.9.2-r286';
import {
  resolveCatchPhotoSrc,
  openCatchPhotoViewerModal,
  downloadPhotoCrossPlatform,
  filterState,
  LOG_TACKLE_CATEGORIES,
  LOG_SEASON_CATEGORIES,
  cleanCatchDateLabel,
  classifyCatchSeasonCategory,
  getMethodDisplayLabel,
  markCatchForDeletion,
  restoreCatchFromTrash,
  deleteCatch,
  getCatches,
  logBlankTrip,
  getPersonalStats,
  isGuestJournalRestricted,
  isDesktopLogViewOnlyMode
} from './log.data.js?v=2.9.2-r286';
import { openCatchWizard } from './log.wizard.js?v=2.9.2-r286';

const escHtml = escapeHtml;
let activeLogTab = 'active'; // 'active' | 'trash'
const expandedEntryIds = new Set();
let activeLogDropdownMenu = null; // 'fish' | 'tackle' | 'season' | null
let isLogBackupMenuOpen = false;

function buildCatchFilterPopoverHtml(menuKey, activeRecords) {
  if (!menuKey) return '';
  if (menuKey === 'fish') {
    const caughtIds = new Set(activeRecords.map(c => c.fishId).filter(Boolean));
    const mainIds = ['pike', 'zander', 'perch', 'bream', 'crucian', 'carp', 'roach', 'burbot', 'chub', 'asp', 'tench', 'catfish', 'trout', 'grayling', 'whitefish', 'peled'];
    const fishOptions = [];
    const seen = new Set();
    FISH_DB.forEach(f => {
      if (caughtIds.has(f.id) && !seen.has(f.id)) {
        seen.add(f.id);
        const cnt = activeRecords.filter(c => c.fishId === f.id).length;
        fishOptions.push({ id: f.id, label: `${f.name} (${cnt})` });
      }
    });
    mainIds.forEach(fid => {
      if (!seen.has(fid)) {
        const f = FISH_DB.find(x => x.id === fid);
        if (f) {
          seen.add(f.id);
          fishOptions.push({ id: f.id, label: f.name });
        }
      }
    });
    return `
      <div class="glass-panel" id="logFilterPopoverBox" style="padding:10px 12px;margin-bottom:10px;border:1.5px solid var(--accent);border-radius:14px;background:var(--panel);display:flex;flex-direction:column;gap:8px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <span style="font-size:12.5px;font-weight:900;color:var(--accent);">Фильтр по видам рыб</span>
          <div style="display:flex;gap:6px;">
            <button type="button" class="pill-btn" data-filter-select-all="fish" style="padding:4px 9px;font-size:12px;">Выбрать все</button>
            <button type="button" class="pill-btn" data-filter-clear="fish" style="padding:4px 9px;font-size:12px;">Сбросить</button>
            <button type="button" class="pill-btn active" data-filter-done="1" style="padding:4px 10px;font-size:12px;font-weight:800;">Готово</button>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:6px;max-height:230px;overflow-y:auto;padding-right:2px;">
          ${fishOptions.map(opt => {
            const isChecked = filterState.fishIds.has(opt.id);
            return `
              <label style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 9px;border-radius:10px;background:var(--card);border:1px solid ${isChecked ? 'var(--accent)' : 'var(--border)'};cursor:pointer;font-size:12px;">
                <span style="font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(opt.label)}</span>
                <span class="klev-switch" style="flex-shrink:0;">
                  <input type="checkbox" data-log-filter-item="fish" value="${escHtml(opt.id)}" ${isChecked ? 'checked' : ''}>
                  <span class="klev-switch-slider"></span>
                </span>
              </label>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }
  if (menuKey === 'tackle') {
    return `
      <div class="glass-panel" id="logFilterPopoverBox" style="padding:10px 12px;margin-bottom:10px;border:1.5px solid var(--accent);border-radius:14px;background:var(--panel);display:flex;flex-direction:column;gap:8px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <span style="font-size:12.5px;font-weight:900;color:var(--accent);">Фильтр по снасти</span>
          <div style="display:flex;gap:6px;">
            <button type="button" class="pill-btn" data-filter-select-all="tackle" style="padding:4px 9px;font-size:12px;">Выбрать все</button>
            <button type="button" class="pill-btn" data-filter-clear="tackle" style="padding:4px 9px;font-size:12px;">Сбросить</button>
            <button type="button" class="pill-btn active" data-filter-done="1" style="padding:4px 10px;font-size:12px;font-weight:800;">Готово</button>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:6px;">
          ${LOG_TACKLE_CATEGORIES.map(tName => {
            const isChecked = filterState.tackles.has(tName);
            return `
              <label style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 9px;border-radius:10px;background:var(--card);border:1px solid ${isChecked ? 'var(--accent)' : 'var(--border)'};cursor:pointer;font-size:12px;">
                <span style="font-weight:700;">${escapeHtml(tName)}</span>
                <span class="klev-switch" style="flex-shrink:0;">
                  <input type="checkbox" data-log-filter-item="tackle" value="${escHtml(tName)}" ${isChecked ? 'checked' : ''}>
                  <span class="klev-switch-slider"></span>
                </span>
              </label>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }
  if (menuKey === 'season') {
    return `
      <div class="glass-panel" id="logFilterPopoverBox" style="padding:10px 12px;margin-bottom:10px;border:1.5px solid var(--accent);border-radius:14px;background:var(--panel);display:flex;flex-direction:column;gap:8px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <span style="font-size:12.5px;font-weight:900;color:var(--accent);">Фильтр по сезону</span>
          <div style="display:flex;gap:6px;">
            <button type="button" class="pill-btn" data-filter-select-all="season" style="padding:4px 9px;font-size:12px;">Выбрать все</button>
            <button type="button" class="pill-btn" data-filter-clear="season" style="padding:4px 9px;font-size:12px;">Сбросить</button>
            <button type="button" class="pill-btn active" data-filter-done="1" style="padding:4px 10px;font-size:12px;font-weight:800;">Готово</button>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;">
          ${LOG_SEASON_CATEGORIES.map(sName => {
            const isChecked = filterState.seasons.has(sName);
            return `
              <label style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 9px;border-radius:10px;background:var(--card);border:1px solid ${isChecked ? 'var(--accent)' : 'var(--border)'};cursor:pointer;font-size:12px;">
                <span style="font-weight:700;">${escapeHtml(sName)}</span>
                <span class="klev-switch" style="flex-shrink:0;">
                  <input type="checkbox" data-log-filter-item="season" value="${escHtml(sName)}" ${isChecked ? 'checked' : ''}>
                  <span class="klev-switch-slider"></span>
                </span>
              </label>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }
  return '';
}

export function renderLog(container) {
  if (!container) return;
  const s = store.getState();
  const activeFish = FISH_DB.find(f => f.id === s.fishId) || FISH_DB[0];
  const allRecords = Array.isArray(s.catches) ? s.catches : [];
  const activeRecords = allRecords.filter(c => c && !c.markedForDeletion);
  const trashRecords = allRecords.filter(c => c && c.markedForDeletion);
  const filteredCatches = getCatches(filterState);
  const filtered = filteredCatches;
  const windowedCatches = sliceWindowedItems('log-catches', filteredCatches, 40);
  const visibleCatches = windowedCatches.visibleItems;
  const isDesktopViewOnly = isDesktopLogViewOnlyMode();
  if (isDesktopViewOnly && activeLogTab === 'trash') {
    activeLogTab = 'active';
  }
  const statsAll = getPersonalStats('all');
  const statsFish = getPersonalStats(activeFish.id);

  const fishCount = filterState.fishIds.size;
  const tackleCount = filterState.tackles.size;
  const seasonCount = filterState.seasons.size;
  const hasAnyFilter = fishCount > 0 || tackleCount > 0 || seasonCount > 0 || (filterState.fishId && filterState.fishId !== 'all') || (filterState.cond && filterState.cond !== 'all');

  container.innerHTML = `
    <div class="card">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:nowrap;margin-bottom:10px;">
        <h2 style="font-size:clamp(18px,4.8vw,22px);font-weight:900;margin:0;letter-spacing:-0.4px;white-space:nowrap;flex-shrink:0;">Журнал</h2>
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:nowrap;flex-shrink:0;">
          <button type="button" class="pill-btn" id="logOpenAiScannerBtn" style="padding:7px 11px;font-size:clamp(11.5px,3vw,13px);white-space:nowrap;flex-shrink:0;" title="Определить вид рыбы и вес по фотографии">
            <span>По фото (ИИ)</span>
          </button>
          <button type="button" class="pill-btn active" id="logOpenWizardBtn" style="padding:7px 11px;font-size:clamp(11.5px,3vw,13px);white-space:nowrap;flex-shrink:0;">
            <span>+ Запись</span>
          </button>
        </div>
      </div>

      <!-- 3 KPI-карточки в ряд строго по макету ux_journal.jpg -->
      ${(() => {
        const totalKg = Math.round(activeRecords.reduce((acc, r) => acc + (parseFloat(r.weightKg) || 0), 0) * 10) / 10;
        const bestPressVal = statsAll.avgPress || statsFish.avgPress || 756;
        return `
          <div class="journal-kpi-grid" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-bottom:10px;">
            <div class="glass-panel" style="position:relative;padding:11px 12px;border-radius:18px;">
              <span style="position:absolute;top:9px;right:10px;color:var(--muted);opacity:0.85;"><svg class="k-svg" style="width:18px;height:18px;"><use href="#icon-forecast"></use></svg></span>
              <div style="font-size:20px;font-weight:900;line-height:1.15;margin-top:6px;">${activeRecords.length}</div>
              <div style="font-size:12px;color:var(--muted);font-weight:700;">выездов (${statsAll.successCount}/${statsAll.blankCount})</div>
            </div>
            <div class="glass-panel" style="position:relative;padding:11px 12px;border-radius:18px;">
              <span style="position:absolute;top:9px;right:10px;color:var(--muted);opacity:0.85;"><svg class="k-svg" style="width:18px;height:18px;"><use href="#ui-scale"></use></svg></span>
              <div style="font-size:20px;font-weight:900;line-height:1.15;margin-top:6px;">${totalKg} кг</div>
              <div style="font-size:12px;color:var(--muted);font-weight:700;">общий улов</div>
            </div>
            <div class="glass-panel" style="position:relative;padding:11px 12px;border-radius:18px;">
              <span style="position:absolute;top:9px;right:10px;color:var(--muted);opacity:0.85;"><svg class="k-svg" style="width:18px;height:18px;"><use href="#icon-fish"></use></svg></span>
              <div style="font-size:20px;font-weight:900;line-height:1.15;margin-top:6px;">${bestPressVal} мм</div>
              <div style="font-size:12px;color:var(--muted);font-weight:700;">лучший клёв</div>
            </div>
          </div>
        `;
      })()}

      <!-- Блок автоматического подтягивания 4-часового метеоархива (00:00..20:00) и статус D1 / Гость -->
      ${(() => {
        const guestLocked = isGuestJournalRestricted();
        const curDay = (s.weatherDays && (s.weatherDays[s.dayIdx] || s.weatherDays[2] || s.weatherDays[0])) || null;
        const hrs = (curDay && Array.isArray(curDay.hours)) ? curDay.hours : [];
        const slices4h = [0, 4, 8, 12, 16, 20].map(h => {
          const hObj = hrs.find(x => Number(x.hour) === h) || hrs[h] || { hour: h, tAir: curDay?.tDay ?? 8, press: curDay?.pressAvg ?? 754, wind: curDay?.windMax ?? 3 };
          return { hour: h, tAir: Math.round(Number(hObj.tAir ?? 8)), press: Math.round(Number(hObj.press ?? 754)), wind: Math.round(Number(hObj.wind ?? 3)) };
        });
        return `
          <div class="glass-panel" id="logDesktopMeteoArchiveCard" style="padding:10px 12px;margin-bottom:10px;border-radius:14px;border:1px solid ${guestLocked ? 'var(--warn)' : 'var(--accent)'};">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
              <div>
                <div style="font-size:12.5px;font-weight:900;color:${guestLocked ? 'var(--warn)' : 'var(--accent)'};">
                  ${guestLocked ? 'ДЕМО-РЕЖИМ ЖУРНАЛА (СТАТУС: ЗАКРЫТО • ГОСТЕВОЙ ID)' : 'МЕТЕОАРХИВ 4Ч ДЛЯ БЫСТРОЙ ЗАПИСИ УЛОВА (D1 ВКЛ)'}
                </div>
                <div style="font-size:12px;color:var(--muted);font-weight:700;">
                  ${guestLocked
                    ? 'Для сохранения уловов и привязки метеоархива войдите в постоянный Рыболовный ID'
                    : 'Нажмите на 4-часовой срез погоды, чтобы открыть запись улова с автоподстановкой давления и температуры'}
                </div>
              </div>
              ${guestLocked ? `
                <button type="button" class="btn btn-sm btn-accent" id="logGuestOpenGlassAuthBtn" style="min-height:44px;padding:4px 12px;font-size:12px;font-weight:800;">
                  Войти в Рыболовный ID
                </button>
              ` : `<span class="pill pill-good" style="font-size:12px;font-weight:900;">D1 ВКЛ</span>`}
            </div>
            <div style="display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:6px;">
              ${slices4h.map(sl => `
                <button type="button" class="btn btn-sm" data-log-prefill-hour="${sl.hour}" style="padding:6px 4px;border-radius:10px;display:flex;flex-direction:column;align-items:center;gap:2px;min-width:0;">
                  <span style="font-size:12px;font-weight:900;color:var(--accent);">${String(sl.hour).padStart(2, '0')}:00</span>
                  <span style="font-size:12px;font-weight:800;color:var(--text);">${sl.tAir > 0 ? '+' + sl.tAir : sl.tAir}°C</span>
                  <span style="font-size:12px;color:var(--muted);font-weight:700;">${sl.press} мм</span>
                </button>
              `).join('')}
            </div>
          </div>
        `;
      })()}

      <!-- Панель вкладок Активные / Корзина и единой кнопки меню «Резервная копия и перенос ▾» -->
      <div class="glass-panel" style="padding:10px 12px;margin-bottom:10px;display:flex;flex-direction:column;gap:8px;position:relative;">
        <div style="display:flex;flex-direction:column;gap:6px;">
          <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;">
            <button type="button" class="pill-btn ${activeLogTab === 'active' ? 'active' : ''}" style="padding:6px 6px;font-size:12px;justify-content:center;width:100%;" id="logTabActiveBtn">
              Активные (${activeRecords.length})
            </button>
            <button type="button" class="pill-btn ${activeLogTab === 'trash' ? 'active' : ''}" style="padding:6px 6px;font-size:12px;justify-content:center;width:100%;" id="logTabTrashBtn">
              Корзина (${trashRecords.length})
            </button>
            <button type="button" class="pill-btn" id="logBlankTripBtn" style="padding:6px 6px;font-size:12px;justify-content:center;width:100%;" title="Зафиксировать выезд без поклёвок">
              0 поклёвок
            </button>
          </div>
          <div style="display:grid;grid-template-columns:${activeLogTab === 'trash' && trashRecords.length > 0 ? 'repeat(2,minmax(0,1fr))' : '1fr'};gap:6px;position:relative;">
            ${activeLogTab === 'trash' && trashRecords.length > 0 ? `
              <button type="button" class="pill-btn" id="logPurgeAllTrashBtn" style="padding:6px 10px;font-size:12px;color:var(--bad);border-color:var(--bad);justify-content:center;width:100%;">
                Очистить корзину
              </button>
            ` : ''}
            <button type="button" class="pill-btn ${isLogBackupMenuOpen ? 'active' : ''}" style="padding:6px 11px;font-size:12px;font-weight:800;white-space:nowrap;justify-content:center;width:100%;" id="logBackupMenuBtn">
              Резервная копия и перенос ▾
            </button>
          </div>
        </div>

        <!-- Выпадающее меню (поповер) резервного копирования -->
        <div id="logBackupMenuPopover" style="display:${isLogBackupMenuOpen ? 'flex' : 'none'};flex-direction:column;gap:6px;padding:10px;border-radius:12px;background:var(--card);border:1.5px solid var(--accent);margin-top:2px;">
          <button type="button" class="btn btn-sm" id="logExportBtn" data-log-export-json="1" style="width:100%;display:flex;flex-direction:column;align-items:flex-start;gap:2px;padding:8px 10px;text-align:left;min-height:44px;">
            <span id="logExportJsonBtn" style="font-weight:800;font-size:12.5px;color:var(--text);">Сохранить резервную копию (.JSON)</span>
            <span style="font-size:12px;color:var(--muted);font-weight:500;">Все уловы, фото, точки и маршруты для переноса на другое устройство</span>
          </button>
          <button type="button" class="btn btn-sm" id="logExportCsvBtn" style="width:100%;display:flex;flex-direction:column;align-items:flex-start;gap:2px;padding:8px 10px;text-align:left;min-height:44px;">
            <span style="font-weight:800;font-size:12.5px;color:var(--text);">Выгрузить таблицу для Excel (.CSV)</span>
            <span style="font-size:12px;color:var(--muted);font-weight:500;">Таблица уловов для анализа на компьютере</span>
          </button>
          <button type="button" class="btn btn-sm" id="logImportBtn" style="width:100%;display:flex;flex-direction:column;align-items:flex-start;gap:2px;padding:8px 10px;text-align:left;min-height:44px;">
            <span id="logImportFileLabel" style="font-weight:800;font-size:12.5px;color:var(--accent);">Восстановить данные из файла</span>
            <span style="font-size:12px;color:var(--muted);font-weight:500;">Загрузить ранее сохранённую копию .JSON или .CSV</span>
          </button>
          <input type="file" id="logImportInput" data-log-import-input="1" accept=".json,.csv,application/json,text/csv,*/*" style="display:none;">
          <input type="file" id="logImportFileInput" data-log-import-input="1" accept=".json,.csv,application/json,text/csv,*/*" style="display:none;">
        </div>

        ${statsAll.top3Baits.length > 0 ? `
          <div style="font-size:12px;color:var(--muted);padding-top:4px;border-top:1px solid var(--border);">
            Рабочие приманки: <b style="color:var(--accent);">${statsAll.top3Baits.map(escapeHtml).join(' • ')}</b>
            ${statsAll.matchRate !== null ? ` • Точность прогноза: <b style="color:var(--good);">${statsAll.matchRate}%</b>` : ''}
          </div>
        ` : ''}
      </div>

      ${activeLogTab === 'trash' ? `
        <div style="padding:10px 12px;margin-bottom:10px;background:rgba(245,158,11,0.10);border:1px solid var(--warn);border-radius:var(--r-sm);font-size:var(--fs-xs);color:var(--text);line-height:1.42;">
          <b>Защита от случайного удаления:</b> помеченные записи хранятся здесь до вашего подтверждения. Вы можете вернуть любую запись обратно в журнал или окончательно удалить её (вместе с публикацией в «Круге»).
        </div>
        ${trashRecords.length === 0 ? `
          <div style="padding:18px;text-align:center;background:var(--card);border:1px dashed var(--border);border-radius:var(--r-sm);color:var(--muted);font-size:var(--fs-sm);">
            В разделе «Помеченные на удаление» сейчас пусто.
          </div>
        ` : `
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(265px,1fr));gap:10px;">
            ${trashRecords.map(c => {
              const cleanDateStr = cleanCatchDateLabel(c.dateLabel || c.date, c);
              return `
              <div class="glass-panel" style="background:var(--card);padding:10px 12px;border:1.5px dashed var(--warn);border-radius:16px;display:flex;flex-direction:column;gap:6px;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
                  <span style="font-weight:800;font-size:var(--fs-md);color:var(--warn);"><svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg> ${escapeHtml(c.fishName)} ${c.weightKg ? `• ${c.weightKg} кг` : ''}</span>
                  <span class="pill pill-warn" style="font-size:12px;">На удаление</span>
                </div>
                <div style="font-size:var(--fs-xs);color:var(--muted);">
                  <svg class="k-ico" viewBox="0 0 24 24" fill="none"><rect x="3" y="5" width="18" height="16" rx="3" fill="rgba(56,189,248,0.14)" stroke="currentColor" stroke-width="1.8"/><path d="M3 10h18M8 3v4M16 3v4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><rect x="7" y="13" width="3" height="3" rx="0.8" fill="#38bdf8"/><rect x="14" y="13" width="3" height="3" rx="0.8" fill="#10b981"/></svg> ${escapeHtml(cleanDateStr)}, ${String(c.hour ?? 12).padStart(2, '0')}:00 • <svg class="k-ico" viewBox="0 0 24 24" fill="none"><path d="M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10z" fill="rgba(239,68,68,0.22)" stroke="#ef4444" stroke-width="1.9"/><circle cx="12" cy="11" r="2.3" fill="#ef4444"/></svg> ${escapeHtml(c.locLabel || 'Водоём')}
                </div>
                <div style="font-size:var(--fs-xs);color:var(--accent);">Наживка / приманка: <b>${escapeHtml(c.bait || '—')}</b></div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px;">
                  <button type="button" class="pill-btn active" data-restore-catch="${escHtml(c.id)}" data-fish="${escHtml(c.fish || c.fishName || '')}" data-water="${escHtml(c.water || c.waterName || '')}" style="flex:1;padding:6px 10px;font-size:12px;color:var(--good);border-color:var(--good);">Восстановить</button>
                  <button type="button" class="pill-btn" data-purge-catch="${escHtml(c.id)}" style="flex:1;padding:6px 10px;font-size:12px;color:var(--bad);border-color:var(--bad);">Удалить навсегда</button>
                </div>
              </div>
            `;
            }).join('')}
          </div>
        `}
      ` : `

        <!-- 3 выпадающих мультиселект-фильтра (Рыбы, Снасть, Сезон) -->
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:10px;">
          <button type="button" class="pill-btn ${activeLogDropdownMenu === 'fish' || fishCount > 0 ? 'active' : ''}" data-log-filter-menu="fish" style="flex:1;min-width:92px;justify-content:space-between;padding:6px 10px;font-size:12px;font-weight:800;white-space:nowrap;">
            <span>Рыбы${fishCount > 0 ? ` (${fishCount})` : ''}</span>
            <span style="font-size:12px;opacity:0.8;">▾</span>
          </button>
          <button type="button" class="pill-btn ${activeLogDropdownMenu === 'tackle' || tackleCount > 0 ? 'active' : ''}" data-log-filter-menu="tackle" style="flex:1;min-width:92px;justify-content:space-between;padding:6px 10px;font-size:12px;font-weight:800;white-space:nowrap;">
            <span>Снасть${tackleCount > 0 ? ` (${tackleCount})` : ''}</span>
            <span style="font-size:12px;opacity:0.8;">▾</span>
          </button>
          <button type="button" class="pill-btn ${activeLogDropdownMenu === 'season' || seasonCount > 0 ? 'active' : ''}" data-log-filter-menu="season" style="flex:1;min-width:92px;justify-content:space-between;padding:6px 10px;font-size:12px;font-weight:800;white-space:nowrap;">
            <span>Сезон${seasonCount > 0 ? ` (${seasonCount})` : ''}</span>
            <span style="font-size:12px;opacity:0.8;">▾</span>
          </button>
          ${hasAnyFilter ? `
            <button type="button" class="pill-btn" id="logResetAllFiltersBtn" style="padding:6px 10px;font-size:12px;color:var(--warn);border-color:var(--warn);white-space:nowrap;">
              Сбросить
            </button>
          ` : ''}
        </div>

        ${buildCatchFilterPopoverHtml(activeLogDropdownMenu, activeRecords)}

        ${filtered.length === 0 ? `
          <div style="padding:16px;text-align:center;background:var(--card);border-radius:var(--r-sm);color:var(--muted);font-size:var(--fs-sm);">
            ${hasAnyFilter ? 'Нет записей, подходящих под выбранные фильтры. Нажмите «Сбросить», чтобы показать все уловы.' : 'Записей пока нет. Нажмите <b>«+ Запись»</b>, чтобы выбрать дату за последние 5 дней (или сегодня) — почасовой прогноз подставится автоматически!'}
          </div>
        ` : `
          <div style="display:flex;flex-direction:column;gap:8px;">
            ${visibleCatches.map(c => {
              const isExpanded = expandedEntryIds.has(c.id);
              const cleanDate = cleanCatchDateLabel(c.dateLabel || c.date, c);
              const timeStr = `${String(c.hour ?? 12).padStart(2, '0')}:00`;
              const catchPhotoSrc = resolveCatchPhotoSrc(c);
              const hasPhoto = Boolean(catchPhotoSrc);
              const badgeText = c.isBlankTrip
                ? '0 поклёвок'
                : ([c.weightKg ? `${c.weightKg} кг` : '', c.lengthCm ? `${c.lengthCm} см` : '', c.count ? `${c.count} шт.` : ''].filter(Boolean).join(' • ') || 'Улов');
              const waterLabel = c.waterName || c.locLabel || 'Водоём';
              const tackleName = getMethodDisplayLabel(c.method);
              const seasonName = classifyCatchSeasonCategory(c);

              return `
              <div class="glass-panel catch-item ${isExpanded ? 'expanded' : 'collapsed'}" data-catch-card-id="${escHtml(c.id)}" style="background:var(--card);padding:10px 12px;border-radius:16px;border:1px solid ${isExpanded ? 'var(--accent)' : 'var(--border)'};display:flex;flex-direction:column;gap:8px;cursor:pointer;transition:border-color 0.2s ease;">
                <!-- Компактная строка-шапка карточки улова -->
                <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;" data-toggle-catch-card="${escHtml(c.id)}">
                  <div style="display:flex;align-items:center;gap:10px;min-width:0;flex:1;">
                    ${hasPhoto ? `
                      <img src="${escapeHtml(catchPhotoSrc)}" alt="${escHtml(c.fishName)}" data-catch-Photo-zoom="${escHtml(c.id)}" data-view-catch-photo="${escHtml(c.id)}" style="width:44px;height:44px;border-radius:10px;object-fit:cover;border:1px solid var(--border);flex-shrink:0;">
                    ` : `
                      <div style="width:44px;height:44px;border-radius:10px;background:rgba(56,189,248,0.10);border:1px solid var(--border);display:flex;align-items:center;justify-content:center;flex-shrink:0;color:var(--accent);overflow:hidden;padding:3px;">
                        <img src="assets/fish/${escHtml(c.fish || 'pike')}.png" alt="${escHtml(c.fishName)}" style="width:100%;height:100%;object-fit:contain;display:block;" onerror="this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.style.display='block';">
                        <svg class="k-svg" style="width:20px;height:20px;display:none;"><use href="#icon-fish"></use></svg>
                      </div>
                    `}
                    <div style="min-width:0;flex:1;display:flex;flex-direction:column;gap:2px;">
                      <div class="catch-item-row1-date" style="font-size:12px;color:var(--muted);font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                        ${escapeHtml(cleanDate)}, ${timeStr} • ${escapeHtml(waterLabel)}
                      </div>
                      <div class="catch-item-row2-fish" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                        <span style="font-weight:800;font-size:14px;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(c.fishName)}</span>
                        <span class="pill ${c.isBlankTrip ? 'pill-warn' : 'pill-good'}" style="font-size:12px;padding:1px 7px;font-weight:800;">${escapeHtml(badgeText)}</span>
                      </div>
                    </div>
                  </div>

                </div>

                <!-- Полный блок деталей (показывается при раскрытии) -->
                <div class="catch-item-details" style="display:${isExpanded ? 'flex' : 'none'};flex-direction:column;gap:8px;padding-top:8px;border-top:1px solid var(--border);">
                  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:6px;font-size:12px;">
                    <div style="padding:6px 8px;border-radius:10px;background:var(--panel);border:1px solid var(--border);">
                      <div style="color:var(--muted);font-size:12px;">Снасть и сезон</div>
                      <div style="font-weight:800;color:var(--text);margin-top:1px;">${escapeHtml(tackleName)} • ${escapeHtml(seasonName)}</div>
                    </div>
                    <div style="padding:6px 8px;border-radius:10px;background:var(--panel);border:1px solid var(--border);">
                      <div style="color:var(--muted);font-size:12px;">Приманка / насадка</div>
                      <div style="font-weight:800;color:var(--accent);margin-top:1px;">${escapeHtml(c.bait || 'По сезону')}</div>
                    </div>
                    <div style="padding:6px 8px;border-radius:10px;background:var(--panel);border:1px solid var(--border);">
                      <div style="color:var(--muted);font-size:12px;">Локация и глубина</div>
                      <div style="font-weight:800;color:var(--text);margin-top:1px;">${escapeHtml(c.locLabel || waterLabel)} (${Number(c.depth || 2).toFixed(1)} м)</div>
                    </div>
                  </div>

                  <div style="display:flex;gap:4px;flex-wrap:wrap;">
                    ${createPill({ text: `Воздух ${(c.tAir ?? 10) > 0 ? '+' + (c.tAir ?? 10) : (c.tAir ?? 10)}°C`, tone: 'neutral' })}
                    ${createPill({ text: `Вода ${c.waterTemp ?? 10}°C`, tone: 'neutral' })}
                    ${createPill({ text: `${c.press ?? 754} мм (Δ${c.dP ?? 0})`, tone: 'neutral' })}
                    ${createPill({ text: `${c.windDir || 'З'} ${c.wind ?? 3} м/с`, tone: 'neutral' })}
                    ${Number.isFinite(c.predictedScore) ? createPill({ text: `Прогноз: ${c.predictedScore}%`, tone: c.predictedScore >= 60 ? 'good' : (c.predictedScore >= 35 ? 'ice' : 'warn') }) : ''}
                    ${createPill({ text: c.matchedForecast ? 'Прогноз совпал' : 'Вопреки прогнозу', tone: c.matchedForecast ? 'good' : 'warn' })}
                  </div>

                  ${c.notes ? `
                    <div style="font-size:12px;color:var(--text);padding:6px 8px;border-radius:8px;background:var(--panel);border:1px solid var(--border);">
                      <b>Заметка:</b> ${escapeHtml(c.notes)}
                    </div>
                  ` : ''}

                  ${hasPhoto ? `
                    <div style="display:flex;flex-direction:column;gap:6px;">
                      <div style="position:relative;cursor:pointer;overflow:hidden;border-radius:10px;border:1px solid var(--border);background:#050811;" data-catch-Photo-zoom="${escHtml(c.id)}" data-view-catch-photo="${escHtml(c.id)}" title="Нажмите для полноэкранного просмотра фото">
                        <img src="${escapeHtml(catchPhotoSrc)}" alt="Улов ${escHtml(c.fishName || c.fish)}" style="width:100%;max-height:175px;object-fit:cover;display:block;">
                      </div>
                      <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;">
                        <button type="button" class="pill-btn" data-catch-Photo-zoom="${escHtml(c.id)}" data-view-catch-photo="${escHtml(c.id)}" style="min-height:44px;padding:5px 10px;font-size:12px;font-weight:800;">
                          Посмотреть фото
                        </button>
                        <button type="button" class="pill-btn active" data-download-catch-photo="${escHtml(c.id)}" style="min-height:44px;padding:5px 10px;font-size:12px;font-weight:800;">
                          Скачать фото
                        </button>
                      </div>
                    </div>
                  ` : ''}

                  <!-- Кнопки действий в раскрытой карточке -->
                  <div style="display:flex;gap:6px;flex-wrap:wrap;padding-top:4px;">
                    <button type="button" class="pill-btn active" style="min-height:44px;padding:5px 10px;font-size:12px;font-weight:800;" data-share-circle-id="${escHtml(c.id)}" data-share-catch="${escHtml(c.id)}" title="Отправить улов в Круг с размытием координат ±5 км">
                      Поделиться в Круге
                    </button>
                    <button type="button" class="pill-btn" style="min-height:44px;padding:5px 10px;font-size:12px;font-weight:800;" data-chat-share-catch="${escHtml(c.id)}" title="Отправить карточку улова в чат">
                      В чат
                    </button>
                    <button type="button" class="pill-btn" style="min-height:44px;padding:5px 10px;font-size:12px;font-weight:800;" data-goto-map-lat="${Number(c.lat ?? s.lat)}" data-goto-map-lon="${Number(c.lon ?? s.lon)}" data-goto-map-id="${escHtml(c.id)}" title="Показать точку улова на карте">
                      На карте
                    </button>
                    <button type="button" class="pill-btn" style="min-height:44px;padding:5px 10px;font-size:12px;color:var(--good);border-color:rgba(16,185,129,0.45);font-weight:800;" data-clone-id="${escHtml(c.id)}" data-apply-catch-rig="${escHtml(c.id)}" data-fish="${escHtml(c.fish || c.fishName || '')}" data-water="${escHtml(c.water || c.waterName || '')}" title="Повторить запись или применить снасть">
                      Дубль
                    </button>
                    <button type="button" class="pill-btn" style="min-height:44px;padding:5px 10px;font-size:12px;color:var(--bad);border-color:rgba(239,68,68,0.45);font-weight:800;" data-delete-id="${escHtml(c.id)}" data-del-catch="${escHtml(c.id)}" title="Пометить на удаление">
                      Удалить
                    </button>
                  </div>
                </div>
              </div>
            `;
            }).join('')}
            ${renderVirtualSentinelHtml('log-catches', windowedCatches.remainingCount, 'Показать ещё уловы')}
          </div>
        `}
      `}
    </div>
  `;
  bindLogEvents(container);
  bindInfiniteScrollSentinel(container, 'log-catches', () => {
    const snap = captureScrollAndFocusState(container);
    renderLog(container);
    restoreScrollAndFocusState(container, snap);
  });
}

function bindLogEvents(container) {
  const openBtn = container.querySelector('#logOpenWizardBtn');
  if (openBtn) openBtn.addEventListener('click', () => openCatchWizard());
  const aiScanBtn = container.querySelector('#logOpenAiScannerBtn');
  if (aiScanBtn) aiScanBtn.addEventListener('click', () => openFishPhotoScannerModal());
  const blankBtn = container.querySelector('#logBlankTripBtn');
  if (blankBtn) blankBtn.addEventListener('click', () => logBlankTrip());

  container.querySelector('#logTabActiveBtn')?.addEventListener('click', () => {
    activeLogTab = 'active';
    renderLog(container);
  });
  container.querySelector('#logTabTrashBtn')?.addEventListener('click', () => {
    activeLogTab = 'trash';
    renderLog(container);
  });

  // Меню «Резервная копия и перенос ▾»
  const backupMenuBtn = container.querySelector('#logBackupMenuBtn');
  if (backupMenuBtn) {
    backupMenuBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      isLogBackupMenuOpen = !isLogBackupMenuOpen;
      const pop = container.querySelector('#logBackupMenuPopover');
      if (pop) {
        pop.style.display = isLogBackupMenuOpen ? 'flex' : 'none';
      }
      backupMenuBtn.classList.toggle('active', isLogBackupMenuOpen);
    });
  }

  // Мультиселект-фильтры: открытие / закрытие поповеров
  container.querySelectorAll('[data-log-filter-menu]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      triggerHaptic('selection');
      e.stopPropagation();
      const key = btn.getAttribute('data-log-filter-menu');
      activeLogDropdownMenu = (activeLogDropdownMenu === key) ? null : key;
      renderLog(container);
    });
  });

  container.querySelectorAll('[data-filter-done]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      activeLogDropdownMenu = null;
      renderLog(container);
    });
  });

  container.querySelectorAll('[data-filter-select-all]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const key = btn.getAttribute('data-filter-select-all');
      if (key === 'fish') {
        container.querySelectorAll('input[data-log-filter-item="fish"]').forEach(inp => {
          filterState.fishIds.add(inp.value);
        });
      } else if (key === 'tackle') {
        LOG_TACKLE_CATEGORIES.forEach(t => filterState.tackles.add(t));
      } else if (key === 'season') {
        LOG_SEASON_CATEGORIES.forEach(s => filterState.seasons.add(s));
      }
      renderLog(container);
    });
  });

  container.querySelectorAll('[data-filter-clear]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const key = btn.getAttribute('data-filter-clear');
      if (key === 'fish') {
        filterState.fishIds.clear();
        filterState.fishId = 'all';
      } else if (key === 'tackle') {
        filterState.tackles.clear();
      } else if (key === 'season') {
        filterState.seasons.clear();
      }
      renderLog(container);
    });
  });

  container.querySelector('#logResetAllFiltersBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    filterState.fishIds.clear();
    filterState.tackles.clear();
    filterState.seasons.clear();
    filterState.fishId = 'all';
    filterState.cond = 'all';
    activeLogDropdownMenu = null;
    renderLog(container);
  });

  container.querySelectorAll('input[data-log-filter-item]').forEach(inp => {
    inp.addEventListener('change', (e) => {
      triggerHaptic('selection');
      e.stopPropagation();
      const group = inp.getAttribute('data-log-filter-item');
      const val = inp.value;
      const targetSet = group === 'fish' ? filterState.fishIds : (group === 'tackle' ? filterState.tackles : filterState.seasons);
      if (inp.checked) {
        targetSet.add(val);
      } else {
        targetSet.delete(val);
      }
      if (group === 'fish') {
        filterState.fishId = filterState.fishIds.size === 1 ? Array.from(filterState.fishIds)[0] : 'all';
      }
      renderLog(container);
    });
  });

  // Сворачивание / разворачивание карточек улова
  container.querySelectorAll('.catch-item[data-catch-card-id]').forEach(cardEl => {
    cardEl.addEventListener('click', (e) => {
      if (e.target.closest('[data-delete-id], [data-del-catch], [data-clone-id], [data-apply-catch-rig], [data-share-circle-id], [data-share-catch], [data-chat-share-catch], [data-goto-map-lat], [data-catch-Photo-zoom], [data-view-catch-photo], [data-download-catch-photo]')) {
        return;
      }
      const id = cardEl.getAttribute('data-catch-card-id');
      if (!id) return;
      if (expandedEntryIds.has(id)) {
        expandedEntryIds.delete(id);
      } else {
        expandedEntryIds.add(id);
      }
      renderLog(container);
    });
  });

  container.querySelector('#logPurgeAllTrashBtn')?.addEventListener('click', () => {
    const trashList = (store.getState().catches || []).filter(c => c && c.markedForDeletion);
    if (!trashList.length) return;
    openConfirmDeleteModal({
      title: 'Очистить «Помеченные на удаление»?',
      message: `Вы действительно хотите безвозвратно удалить все помеченные записи (${trashList.length} шт.) из журнала уловов?`,
      confirmLabel: `Удалить все (${trashList.length})`,
      extraCheckboxLabel: 'Также удалить связанные с этими уловами публикации из «Круга» и с карты',
      extraCheckboxDefault: true,
      onConfirm: async (removeCircle) => {
        for (const item of trashList) {
          await deleteCatch(item.id, removeCircle);
        }
        activeLogTab = 'active';
        showToast(' Все помеченные записи окончательно удалены', 'info');
        renderLog(container);
      }
    });
  });

  const handleExportJson = (e) => {
    if (e) e.stopPropagation();
    const sNow = store.getState();
    const fullBackup = storage.exportFullProfileBackup(sNow);
    const cCount = fullBackup.summary?.catchesCount || 0;
    const pCount = fullBackup.summary?.catchesWithPhotoCount || 0;
    const spCount = (fullBackup.summary?.savedSpotsCount || 0) + (fullBackup.summary?.personalMapPointsCount || 0);
    const fname = `klev-pro-backup-full-${new Date().toISOString().slice(0, 10)}.json`;
    downloadFileCrossPlatform(fname, JSON.stringify(fullBackup, null, 2), 'application/json;charset=utf-8');
    isLogBackupMenuOpen = false;
    showToast(`Сохранён полный архив: уловов ${cCount} (с фото: ${pCount}), личных точек/слипов: ${spCount}`, 'good');
    renderLog(container);
  };
  container.querySelector('#logExportBtn')?.addEventListener('click', handleExportJson);

  const expCsvBtn = container.querySelector('#logExportCsvBtn');
  if (expCsvBtn) {
    expCsvBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const list = (store.getState().catches || []).filter(c => c && !c.markedForDeletion);
      const header = ['date', 'hour', 'fishId', 'fishName', 'weightKg', 'lengthCm', 'locLabel', 'waterName', 'depth', 'method', 'bait', 'tAir', 'waterTemp', 'press', 'wind', 'matchedForecast'];
      const rows = list.map(c => header.map(k => `"${String(c[k] ?? '').replace(/"/g, '""')}"`).join(','));
      const csv = '\uFEFF' + header.join(',') + '\n' + rows.join('\n');
      const fname = `klev-pro-catches-${new Date().toISOString().slice(0, 10)}.csv`;
      downloadFileCrossPlatform(fname, csv, 'text/csv;charset=utf-8');
      isLogBackupMenuOpen = false;
      showToast(` Таблица уловов (${list.length} зап.) сохранена в файл ${fname}`, 'good');
      renderLog(container);
    });
  }

  const impBtn = container.querySelector('#logImportBtn');
  const impInputPrimary = container.querySelector('#logImportInput') || container.querySelector('#logImportFileInput');
  if (impBtn && impInputPrimary) {
    impBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      impInputPrimary.click();
    });
  }

  container.querySelectorAll('input[data-log-import-input]').forEach(impLogInput => {
    impLogInput.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const text = String(reader.result || '').trim();
          let incoming = [];
          let restoredSpotsCount = 0;
          let restoredRoutesCount = 0;
          if (text.startsWith('[') || text.startsWith('{')) {
            const parsed = JSON.parse(text);
            if (parsed && !Array.isArray(parsed) && (parsed.schema === 'KlevProFullBackup_v3' || parsed.schema === 'KlevProProfileBackup_v2' || Array.isArray(parsed.savedSpots) || Array.isArray(parsed.personalMapPoints))) {
              await storage.importFullProfileBackup(parsed, true);
              const allSpots = await storage.getAllFromStore('spots');
              if (Array.isArray(allSpots) && allSpots.length > 0) {
                store.dispatch({ type: 'SET_SAVED_SPOTS', payload: allSpots });
                restoredSpotsCount += allSpots.length;
              }
              const allCir = storage.loadCircleItems();
              if (Array.isArray(allCir) && allCir.length > 0) {
                store.dispatch({ type: 'SET_CIRCLE_ITEMS', payload: allCir });
                restoredSpotsCount += allCir.filter(x => x && x.t === 'spot').length;
              }
              if (Array.isArray(parsed.savedRoutes)) {
                restoredRoutesCount = parsed.savedRoutes.length;
              }
              if (Array.isArray(parsed.favorites) && parsed.favorites.length > 0) {
                store.dispatch({ type: 'SET_FAVORITES', payload: parsed.favorites });
              }
            }
            incoming = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.catches) ? parsed.catches : (Array.isArray(parsed?.data?.catches) ? parsed.data.catches : []));
          } else {
            const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter(Boolean);
            if (lines.length > 1) {
              const cols = lines[0].split(',').map(s => s.replace(/^"|"$/g, '').trim());
              for (let i = 1; i < lines.length; i++) {
                const vals = lines[i].match(/(".*?"|[^",]+)(?=\s*,|\s*$)/g) || [];
                const obj = {};
                cols.forEach((colName, idx) => {
                  obj[colName] = (vals[idx] || '').replace(/^"|"$/g, '').replace(/""/g, '"').trim();
                });
                if (obj.fishId || obj.fishName) {
                  incoming.push({
                    id: `catch_csv_${Date.now()}_${i}`,
                    date: obj.date || formatLocalYYYYMMDD(new Date()),
                    hour: parseInt(obj.hour, 10) || 12,
                    fishId: obj.fishId || 'pike',
                    fishName: obj.fishName || 'Рыба',
                    weightKg: parseFloat(obj.weightKg) || 0,
                    lengthCm: parseFloat(obj.lengthCm) || 0,
                    locLabel: obj.locLabel || '',
                    waterName: obj.waterName || '',
                    depth: parseFloat(obj.depth) || 2.0,
                    method: obj.method || 'spin_jig',
                    bait: obj.bait || '',
                    tAir: parseFloat(obj.tAir) || 10,
                    waterTemp: parseFloat(obj.waterTemp) || 10,
                    press: parseFloat(obj.press) || 754,
                    wind: parseFloat(obj.wind) || 3,
                    matchedForecast: obj.matchedForecast !== 'false',
                    timestamp: Date.now()
                  });
                }
              }
            }
          }
          let addedCount = 0;
          for (const rec of incoming) {
            if (rec && (rec.fishId || rec.fishName)) {
              const cleanRec = {
                ...rec,
                id: rec.id || `catch_imp_${Date.now()}_${addedCount}`,
                dateLabel: cleanCatchDateLabel(rec.dateLabel || rec.date, rec),
                timestamp: rec.timestamp || Date.now()
              };
              await storage.putToStore('catches', cleanRec);
              addedCount++;
            }
          }
          isLogBackupMenuOpen = false;
          if (addedCount > 0 || restoredSpotsCount > 0 || restoredRoutesCount > 0) {
            const all = await storage.getAllFromStore('catches');
            store.dispatch({ type: 'SET_CATCHES', payload: all });
            const photosRestored = (all || []).filter(c => c && c.photoDataUrl).length;
            renderLog(container);
            showToast(`Загружено с устройства: уловов ${addedCount} шт. (с фото: ${photosRestored}), точек/слипов: ${restoredSpotsCount}, маршрутов: ${restoredRoutesCount}`, 'good');
          } else {
            showToast('Не найдено записей уловов или точек в выбранном файле (.JSON / .CSV)', 'warn');
          }
        } catch (err) {
          showToast('Ошибка чтения файла журнала уловов', 'bad');
        }
        impLogInput.value = '';
      };
      reader.readAsText(file);
    });
  });

  container.querySelectorAll('[data-clone-id], [data-apply-catch-rig]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.getAttribute('data-clone-id') || btn.getAttribute('data-apply-catch-rig');
      const cObj = (store.getState().catches || []).find(x => x && x.id === id);
      if (cObj) {
        if (cObj.fishId) store.dispatch({ type: 'SET_FISH', payload: cObj.fishId });
        if (cObj.method) store.dispatch({ type: 'SET_METHOD', payload: cObj.method });
        if (cObj.bait) store.dispatch({ type: 'SET_BAIT', payload: cObj.bait });
        if (Number.isFinite(Number(cObj.depth))) store.dispatch({ type: 'SET_DEPTH', payload: Number(cObj.depth) });
        openCatchWizard({
          date: cObj.date,
          hour: cObj.hour,
          fishId: cObj.fishId,
          method: cObj.method,
          bait: cObj.bait,
          waterName: cObj.waterName || cObj.locLabel,
          weightKg: cObj.weightKg,
          lengthCm: cObj.lengthCm
        });
      }
    });
  });

  container.querySelectorAll('[data-goto-map-lat]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const lat = parseFloat(btn.getAttribute('data-goto-map-lat'));
      const lon = parseFloat(btn.getAttribute('data-goto-map-lon'));
      if (Number.isFinite(lat) && Number.isFinite(lon)) {
        setLocation(lat, lon, true);
      }
      router.navigate('geo');
      flashHighlightElement('#mapBox', { scroll: true, block: 'center', delayMs: 100 });
    });
  });

  container.querySelectorAll('[data-chat-share-catch]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.getAttribute('data-chat-share-catch');
      const cObj = (store.getState().catches || []).find(x => x.id === id);
      if (cObj) {
        events.emit('circle:shareCatchToChat', { catchObj: cObj });
      }
    });
  });

  container.querySelectorAll('[data-share-circle-id], [data-share-catch]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.getAttribute('data-share-circle-id') || btn.getAttribute('data-share-catch');
      const cObj = (store.getState().catches || []).find(x => x.id === id);
      if (cObj) {
        events.emit('circle:openShareModal', { mode: 'circle', catchObj: cObj });
      }
    });
  });

  container.querySelectorAll('[data-download-catch-photo]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.getAttribute('data-download-catch-photo');
      const cObj = (store.getState().catches || []).find(x => x.id === id);
      const dlSrc = resolveCatchPhotoSrc(cObj);
      if (dlSrc) {
        const safeFish = (cObj.fishName || 'улов').replace(/[^0-9A-Za-zА-Яа-я_-]/g, '_').toLowerCase();
        const safeDate = (cObj.date || 'photo').replace(/[^0-9A-Za-zА-Яа-я_-]/g, '_');
        downloadPhotoCrossPlatform(`klev_catch_${safeFish}_${safeDate}.jpg`, dlSrc);
      }
    });
  });

  container.querySelectorAll('[data-catch-Photo-zoom], [data-view-catch-photo]').forEach(el => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = el.getAttribute('data-catch-Photo-zoom') || el.getAttribute('data-view-catch-photo');
      const cObj = (store.getState().catches || []).find(x => x.id === id);
      const viewSrc = resolveCatchPhotoSrc(cObj);
      if (viewSrc) {
        openCatchPhotoViewerModal({
          photoUrl: viewSrc,
          fishName: cObj.fishName || 'Улов',
          dateLabel: cleanCatchDateLabel(cObj.dateLabel || cObj.date || '', cObj),
          weightKg: cObj.weightKg || 0,
          lengthCm: cObj.lengthCm || 0
        });
      }
    });
  });

  container.querySelectorAll('[data-delete-id], [data-del-catch]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.getAttribute('data-delete-id') || btn.getAttribute('data-del-catch');
      const cObj = (store.getState().catches || []).find(x => x && x.id === id);
      if (!cObj) return;
      openConfirmDeleteModal({
        title: 'Пометить улов на удаление?',
        message: `Запись «${escapeHtml(cObj.fishName)}${cObj.weightKg ? ' (' + cObj.weightKg + ' кг)' : ''}» будет перемещена в раздел «Помеченные на удаление», откуда её можно восстановить или удалить навсегда.`,
        confirmLabel: 'В помеченные на удаление',
        extraCheckboxLabel: 'Также сразу удалить связанную публикацию из «Круга» и с карты (если вы делились этим уловом)',
        extraCheckboxDefault: true,
        onConfirm: async (removeShared) => {
          await markCatchForDeletion(id, removeShared);
        }
      });
    });
  });

  container.querySelectorAll('[data-restore-catch]').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const id = btn.getAttribute('data-restore-catch');
      if (id) await restoreCatchFromTrash(id);
    });
  });

  container.querySelectorAll('[data-purge-catch]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.getAttribute('data-purge-catch');
      const cObj = (store.getState().catches || []).find(x => x && x.id === id);
      if (!cObj) return;
      openConfirmDeleteModal({
        title: 'Удалить запись об улове навсегда?',
        message: `Запись «${escapeHtml(cObj.fishName)}${cObj.weightKg ? ' (' + cObj.weightKg + ' кг)' : ''}» будет окончательно удалена без возможности восстановления.`,
        confirmLabel: 'Удалить навсегда',
        extraCheckboxLabel: 'Также удалить связанную публикацию из «Круга» и с карты',
        extraCheckboxDefault: true,
        onConfirm: async (removeShared) => {
          await deleteCatch(id, removeShared);
          showToast(' Запись окончательно удалена из журнала', 'info');
        }
      });
    });
  });
}
export function render(container) {
  renderLog(container);
}
