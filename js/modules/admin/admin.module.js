/**
 * @file admin.module.js
 * @description Главный оркестратор изолированного админ-контура (#secAdmin), декомпозирован на security-d1, ugc, ui и events.
 */
import { safeModuleRun } from '../../core/events.js?v=2.9.2-r286';
import { isAdminContourActive } from './admin.auth.js?v=2.9.2-r286';
import { switchAdminWorkspaceTab } from '../circle/circle.module.js?v=2.9.2-r286';
import {
  bindSecurityD1Host,
  getMergedSecurityAuditReport,
  runLocalSevenFactorsSelfTest,
  buildClientReferenceD1DatabaseJson,
  runOnePassD1DatabaseImport
} from './admin.security-d1.js?v=2.9.2-r286';
import {
  bindAdminUgcHost,
  fetchAdminUgcReports
} from './admin.ugc.js?v=2.9.2-r286';
import {
  bindAdminUiHost,
  isAdminUserInteracting,
  scheduleDeferredAdminSectionRender,
  renderAdminSection
} from './admin.ui.js?v=2.9.2-r286';
import {
  bindAdminEventsHost,
  bindAdminSectionEvents
} from './admin.events.js?v=2.9.2-r286';

bindSecurityD1Host({ renderAdminSection });
bindAdminUgcHost({ renderAdminSection, isAdminUserInteracting, scheduleDeferredAdminSectionRender });
bindAdminUiHost({ bindAdminSectionEvents });
bindAdminEventsHost({ renderAdminSection });

export {
  renderAdminSection,
  runLocalSevenFactorsSelfTest,
  isAdminUserInteracting,
  scheduleDeferredAdminSectionRender,
  fetchAdminUgcReports,
  buildClientReferenceD1DatabaseJson,
  runOnePassD1DatabaseImport,
  getMergedSecurityAuditReport
};

export const adminModule = {
  render: (customContainer = null) => safeModuleRun('admin:render', () => renderAdminSection(customContainer)),
  switchTab: (tabId = 'dashboard', opts = {}) => safeModuleRun('admin:switchTab', () => switchAdminWorkspaceTab(tabId, opts)),
  importD1Database: (dbPayload = null, onProgress = null) => runOnePassD1DatabaseImport(dbPayload, onProgress)
};

if (typeof window !== 'undefined') {
  window.__KLEV_ADMIN_MODULE__ = adminModule;
  window.__KLEV_SWITCH_ADMIN_TAB__ = adminModule.switchTab;
  window.__KLEV_GET_SECURITY_AUDIT__ = getMergedSecurityAuditReport;
  window.__KLEV_RUN_SECURITY_SELFTEST__ = runLocalSevenFactorsSelfTest;
  window.__KLEV_IMPORT_D1_DB__ = runOnePassD1DatabaseImport;
  if (isAdminContourActive() && typeof document !== 'undefined') {
    const _triggerInitialAdminRender = () => {
      const sec = document.getElementById('secAdmin');
      if (sec && (!sec.innerHTML || sec.innerHTML.trim().length === 0)) {
        adminModule.render(sec);
      }
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', _triggerInitialAdminRender, { once: true });
    } else {
      _triggerInitialAdminRender();
    }
  }
}
