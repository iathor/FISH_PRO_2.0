import { store } from '../../core/store.js?v=2.9.2-r286';
import { openFishPhotoScannerModal, analyzeFishPhotoHybrid, estimateWeightByLengthAndSpecies } from './scanner.js?v=2.9.2-r286';
import {
  normalizeSearchText,
  matchesFishQuery,
  pickBestDefaultFish,
  getFilteredFishList,
  openFishDetail,
  openFavoritesEditorModal
} from './fish.catalog.js?v=2.9.2-r286';
import {
  openAppParamsModal,
  openFishingPrefsModal,
  openProfileHubModal,
  openOnboardingModal
} from './fish.profile-modals.js?v=2.9.2-r286';
import {
  renderFishStrip,
  render,
  updateActiveFishSelectionOnly
} from './fish.ui.js?v=2.9.2-r286';

export {
  normalizeSearchText,
  matchesFishQuery,
  pickBestDefaultFish,
  getFilteredFishList,
  openFishDetail,
  openFavoritesEditorModal,
  openAppParamsModal,
  openFishingPrefsModal,
  openProfileHubModal,
  openOnboardingModal,
  renderFishStrip,
  render
};

let unsub = null;
let _fishNeedsRender = false;
export function init(container) {
  if (typeof window !== 'undefined') { window.__KLEV_RENDER_FISH__ = render; }
  if (typeof window !== 'undefined') {
    window.__KLEV_OPEN_FISH_DETAIL__ = openFishDetail;
    window.__KLEV_OPEN_FISH_SCANNER__ = (opts = {}) => openFishPhotoScannerModal({ onOpenDetail: openFishDetail, ...opts });
  }
  const s = store.getState();
  if (!s.fishId) {
    const defId = pickBestDefaultFish(getFilteredFishList(s));
    store.dispatch({ type: 'SET_FISH', payload: defId });
  }
  render(container);
  unsub = store.subscribe(
    st => ({
      route: st.route,
      lat: st.lat,
      lon: st.lon,
      basinCode: st.basinCode,
      water: st.water,
      waterRadiusKm: st.waterRadiusKm,
      nearbyWaters: st.nearbyWaters,
      method: st.method,
      depth: st.depth,
      fishId: st.fishId,
      dayIdx: st.dayIdx,
      showAllSpecies: st.showAllSpecies,
      onlyFavoritesFilter: st.onlyFavoritesFilter,
      fishSearch: st.fishSearch,
      fishGroup: st.fishGroup,
      favorites: st.favorites,
      weatherDays: st.weatherDays,
      theme: st.theme
    }),
    (next, prev) => {
      const visibleRoutes = ['fish', 'forecast'];
      const isVisible = !next.route || visibleRoutes.includes(next.route);
      if (!isVisible) {
        _fishNeedsRender = true;
        return;
      }
      if (_fishNeedsRender) {
        _fishNeedsRender = false;
        render(container);
        return;
      }
      if (prev &&
          next.lat === prev.lat &&
          next.lon === prev.lon &&
          next.basinCode === prev.basinCode &&
          next.water === prev.water &&
          next.waterRadiusKm === prev.waterRadiusKm &&
          next.nearbyWaters === prev.nearbyWaters &&
          next.method === prev.method &&
          next.depth === prev.depth &&
          next.dayIdx === prev.dayIdx &&
          next.showAllSpecies === prev.showAllSpecies &&
          next.onlyFavoritesFilter === prev.onlyFavoritesFilter &&
          next.fishSearch === prev.fishSearch &&
          next.fishGroup === prev.fishGroup &&
          next.favorites === prev.favorites &&
          next.weatherDays === prev.weatherDays &&
          next.theme === prev.theme) {
        if (next.fishId !== prev.fishId && updateActiveFishSelectionOnly(container, next.fishId)) {
          return;
        }
        if (next.route !== prev.route) {
          if (typeof window.syncFishDockState === 'function') window.syncFishDockState(false, next.route);
          return;
        }
      }
      render(container);
    }
  );
}
export function destroy() {
  if (unsub) unsub();
}
export const fishModule = {
  normalizeSearchText,
  matchesFishQuery,
  pickBestDefaultFish,
  getFilteredFishList,
  openFishDetail,
  openFishPhotoScannerModal,
  analyzeFishPhotoHybrid,
  estimateWeightByLengthAndSpecies,
  openFavoritesEditorModal,
  openProfileHubModal,
  openFishingPrefsModal,
  openAppParamsModal,
  openOnboardingModal,
  renderFishStrip,
  init,
  render,
  destroy
};