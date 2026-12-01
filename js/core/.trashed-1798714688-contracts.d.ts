/**
 * @file contracts.d.ts
 * @description Строгие TypeScript-контракты состояния, профилей, точек, маршрутов, офлайн-карт и фоновых задач Клёв ПРО 2.0.
 */

export type AppMode = 'novice' | 'angler' | 'pro';
export type ThemeMode = 'auto' | 'dark' | 'light';
export type SpotCategoryKey = 'slip' | 'snag' | 'camp' | 'danger' | 'bite' | 'shop';
export type TransportModeKey = 'walk' | 'bike' | 'boat' | 'snowmobile' | 'car';

export interface NotificationSettings {
  sos: boolean;
  crew: boolean;
  circle: boolean;
  workshop: boolean;
  dm: boolean;
  sound: boolean;
}

export interface AdminWhitelistEntry {
  id: string;
  label: string;
  addedAt: string;
}

export interface UserProfile {
  onboarded: boolean;
  appMode: AppMode;
  login: string;
  callsign: string;
  fisherId: string;
  pinHash: string;
  authTokenHash: string;
  sessionToken?: string;
  adminSessionToken?: string;
  regionCode?: string;
  tgLinkedId: string;
  tgUsername: string;
  isAdmin: boolean;
  ownerUnlocked: boolean;
  adminShowAllCrews: boolean;
  adminWhitelist: AdminWhitelistEntry[];
  hiddenCircleIds: string[];
  unlockedCrewKeys: string[];
  deletedChatChannels?: string[];
  notifSettings: NotificationSettings;
  preferredWater: string;
  preferredMethod: string;
  preferredWaters?: string[];
  preferredMethods?: string[];
  targetSpecies: string[];
  liquidGlass?: boolean;
}

export interface CatchEntry {
  id: string;
  fishId: string;
  fishName?: string;
  weightKg?: number;
  lengthCm?: number;
  count?: number;
  water?: string;
  waterName?: string;
  method?: string;
  bait?: string;
  depth?: number;
  lat: number;
  lon: number;
  locLabel?: string;
  press?: number;
  temp?: number;
  waterTemp?: number;
  wind?: number;
  note?: string;
  photoDataUrl?: string;
  createdAt: number;
  dateIso?: string;
  fid?: string;
}

export interface SpotItem {
  id: string;
  name: string;
  category: SpotCategoryKey;
  lat: number;
  lon: number;
  water?: string;
  waterName?: string;
  depth?: number;
  note?: string;
  showOnMainMap?: boolean;
  createdAt: number;
  fid?: string;
}

export interface RouteTrackPoint {
  lat: number;
  lon: number;
  ts?: number;
  acc?: number;
  ele?: number;
  snapped?: boolean;
}

export interface RouteTrackPayload {
  id: string;
  title: string;
  name?: string;
  status: 'recording' | 'returning' | 'navigating_to_spot' | 'completed' | 'paused';
  transport?: TransportModeKey;
  points: RouteTrackPoint[];
  rawGpsTrace?: RouteTrackPoint[];
  recordedBreadcrumbPoints?: RouteTrackPoint[];
  startLat: number;
  startLon: number;
  destLat?: number;
  destLon?: number;
  startPoint?: { lat: number; lon: number } | null;
  endPoint?: { lat: number; lon: number } | null;
  totalDistKm: number;
  recordedDistKm?: number;
  reversed?: boolean;
  startedAt: number;
  finishedAt?: number;
}

export interface OfflineMapPackBBox {
  north: number;
  south: number;
  east: number;
  west: number;
  radiusKm: 50 | 120;
}

export interface OfflineMapPack {
  id: string;
  title: string;
  centerLat: number;
  centerLon: number;
  radiusKm: 50 | 120;
  bbox: OfflineMapPackBBox;
  bounds?: [[number, number], [number, number]];
  layerMode: 'scheme' | 'satellite' | 'hybrid';
  totalTiles: number;
  completedTiles: number;
  uniqueBytes?: number;
  logicalBytes?: number;
  tileKeys?: string[];
  status: 'ready' | 'downloading' | 'partial' | 'error';
  createdAt: number;
  updatedAt: number;
}

export interface ProFactorWeights {
  temp: number;
  press: number;
  archive_shock: number;
  circle_field: number;
}

export interface KlevState {
  route: string;
  appMode: AppMode;
  hasUserLocation: boolean;
  lat: number;
  lon: number;
  locCountry: string;
  locAdmin1: string;
  locAdmin2: string;
  locLabel: string;
  basinCode: string;
  basinName: string;
  isCoastal: boolean;
  water: string;
  waterRadiusKm: 50 | 120;
  selectedWaterName: string;
  method: string;
  selectedBait: string;
  depth: number;
  fishId: string;
  dayIdx: number;
  selectedHour: number;
  showAllSpecies: boolean;
  onlyFavoritesFilter: boolean;
  fishSearch: string;
  fishGroup: string;
  favorites: string[];
  favoritesExplicitlySet: boolean;
  pinnedDays: number[];
  compareSpeciesIds: string[];
  calendarMode: string;
  theme: ThemeMode;
  liquidGlass: boolean;
  elevation: number;
  normPress: number;
  iceState: string;
  iceThickness: number;
  weatherSource: string;
  weatherUpdatedAt: number;
  weatherDays: unknown[];
  weatherArchive5Days?: unknown[];
  hasRealArchive?: boolean;
  nearbyWaters: unknown[];
  nearbyPlaces: unknown[];
  savedSpots: SpotItem[];
  catches: CatchEntry[];
  circleItems: unknown[];
  chatMessages: unknown[];
  notifications: unknown[];
  proFactorWeights: ProFactorWeights;
  userProfile: UserProfile;
}

export interface ComputeTaskRequest<TPayload = Record<string, unknown>> {
  taskId: string;
  kind: 'route_grid' | 'route_boat' | 'navmesh_build' | 'bite_forecast' | 'track_simplify' | string;
  payload: TPayload;
  timeoutMs?: number;
  createdAt?: number;
}

export interface ComputeTaskResponse<TResult = unknown> {
  taskId: string;
  kind: string;
  ok: boolean;
  result?: TResult;
  error?: string;
  durationMs: number;
}
