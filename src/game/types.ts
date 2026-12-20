export type GameMode = 'tdm' | 'survival' | 'range';
export type GamePhase = 'menu' | 'playing' | 'paused' | 'victory' | 'defeat';
export type WeaponId = 'ar' | 'sniper' | 'pistol';
export type CrosshairColor = '#34d399' | '#f8fafc' | '#38bdf8' | '#facc15' | '#fb7185';
export type GraphicsQuality = 'performance' | 'balanced' | 'ultra';
export type CameraPerspective = '1p' | '3p';

export interface WeaponSpec {
  id: WeaponId;
  slot: 1 | 2 | 3;
  name: string;
  shortName: string;
  caliber: string;
  category: string;
  damage: number;
  headshotMult: number;
  fireRate: number;        // shots per second
  automatic: boolean;
  magSize: number;
  maxReserve: number;
  reloadTime: number;      // seconds
  recoilPitch: number;     // radians kick up
  recoilYaw: number;       // random horizontal kick
  spreadBase: number;      // radians hipfire
  spreadAds: number;       // radians aiming
  spreadMove: number;      // added while moving
  adsFov: number;
  moveSpeedMult: number;
  range: number;
  swapTime: number;
  tracerColor: number;
}

export interface AABB {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  /** Optional ramp flag for watchtower stairs */
  isRamp?: boolean;
  rampAxis?: 'x' | 'z';
  rampDir?: 1 | -1; // +1 means height increases toward max, -1 toward min
  kind?: 'wall' | 'container' | 'barrier' | 'vehicle' | 'building' | 'tower' | 'tree' | 'barrel';
}

export interface MinimapRect {
  x: number;
  z: number;
  w: number;
  d: number;
  kind: 'road' | 'building' | 'container' | 'barrier' | 'vehicle' | 'tower' | 'range';
}

export interface MinimapEntity {
  x: number;
  z: number;
  yaw?: number;
  team: 'enemy' | 'ally' | 'target' | 'barrel';
  alive: boolean;
  firing?: boolean;
}

export interface KillFeedEntry {
  id: number;
  killer: string;
  victim: string;
  weapon: string;
  headshot: boolean;
  friendly: boolean;
  timestamp: number;
}

export interface DamageIndicator {
  id: number;
  angleRad: number; // angle relative to player forward (0 = ahead, PI = behind)
  alpha: number;
}

export interface GameSettings {
  sensitivity: number;   // 0.3 to 2.5
  fov: number;           // 65 to 105
  volume: number;        // 0 to 1
  invertY: boolean;
  crosshairColor: CrosshairColor;
  shadows: boolean;
  quality: GraphicsQuality;
  showFps: boolean;
}

export interface MatchStats {
  kills: number;
  deaths: number;
  headshots: number;
  shotsFired: number;
  shotsHit: number;
  score: number;
  wave: number;
  rangeHits: number;
  rangeScore: number;
  teamScore: number;
  enemyScore: number;
  timeRemaining: number;
  elapsedTime: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  mode: GameMode;
  pointerLocked: boolean;
  fps: number;
  frameMs: number;
  cameraMode: CameraPerspective;
  health: number;
  maxHealth: number;
  stamina: number;
  isSprinting: boolean;
  isTacSprint: boolean;
  isCrouching: boolean;
  isSliding: boolean;
  isAds: boolean;
  isHoldingBreath: boolean;
  activeWeapon: WeaponId;
  ammoInMag: number;
  ammoReserve: number;
  isReloading: boolean;
  reloadProgress: number; // 0..1
  spreadPx: number;
  aimingAtEnemy: boolean;
  aimDistance: number;
  hitMarker: 'none' | 'hit' | 'headshot' | 'kill';
  hitMarkerAlpha: number;
  damageFlash: number;
  damageIndicators: DamageIndicator[];
  eliminationBanner: { text: string; sub: string; headshot: boolean } | null;
  waveBanner: string | null;
  killFeed: KillFeedEntry[];
  stats: MatchStats;
  targetKills: number;
  enemiesAlive: number;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  minimapEntities: MinimapEntity[];
  mapHalfSize: number;
  weaponAmmoSnapshot: Record<WeaponId, { mag: number; reserve: number }>;
}

export const DEFAULT_SETTINGS: GameSettings = {
  sensitivity: 1.0,
  fov: 82,
  volume: 0.72,
  invertY: false,
  crosshairColor: '#34d399',
  shadows: true,
  quality: 'balanced',
  showFps: true,
};
