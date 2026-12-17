/**
 * @file scanner.js
 * @description Тонкий фасад-координатор модуля «Ихтио-Сканер» (v2.9.3 r353).
 * Реэкспортирует 100% публичного API из scanner.vision.js, scanner.ai.js и scanner.ui.js.
 */
export {
  estimateWeightByLengthAndSpecies,
  formatWeightHuman,
  getDefaultTypicalLengthCm,
  requestAppCameraAndPhotoAccess,
  hammingDistanceHex64,
  extractPhotoVisualFeatures,
  matchSpeciesInAtlas,
  parseGeminiFishResponse
} from './scanner.vision.js?v=2.9.2-r286';

export {
  getScannerAuthContext,
  getStoredGeminiApiKey,
  saveStoredGeminiApiKey,
  ensureGeminiKeySyncedFromServer,
  getLocalGeminiQuotaState,
  notifyServerGeminiUsage,
  incrementLocalGeminiQuotaUsed,
  callGeminiClientSmart,
  analyzeFishPhotoHybrid
} from './scanner.ai.js?v=2.9.2-r286';

export {
  openFishPhotoScannerModal
} from './scanner.ui.js?v=2.9.2-r286';
