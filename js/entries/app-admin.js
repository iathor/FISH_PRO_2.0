if (typeof window !== 'undefined') {
  window.__KLEV_BUILD_TARGET__ = 'admin';
  window.__KLEV_ADMIN_CONTOUR__ = true;
  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.setAttribute('data-admin-contour', '1');
    document.documentElement.setAttribute('data-desktop-web', '0');
  }
}
import '../app.js?v=2.9.2-r285';
import '../modules/admin/admin.module.js?v=2.9.2-r285';
