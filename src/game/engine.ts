import * as THREE from 'three';
import { soundEngine } from './audio';
import {
  FirstPersonBodyRig,
  SoldierRig,
  animateSoldierPose,
  createFirstPersonBodyRig,
  createSoldierRig,
  updateFirstPersonBodyRig,
} from './entities';
import { ExplosiveBarrel, MapData, buildBattlefield } from './mapBuilder';
import { hasLineOfSight, raycastAABB, raycastSphere, raycastWorld, resolveEntityCollisions } from './physics';
import { TexturePack, createSkyTexture, createTexturePack } from './textures';
import {
  CameraPerspective,
  DEFAULT_SETTINGS,
  DamageIndicator,
  GameMode,
  GamePhase,
  GameSettings,
  HudSnapshot,
  KillFeedEntry,
  MatchStats,
  MinimapEntity,
  MinimapRect,
  WeaponId,
} from './types';
import { WeaponViewModel } from './viewModel';
import { WEAPONS, WEAPON_ORDER } from './weapons';

interface Soldier {
  id: number;
  callsign: string;
  team: 'enemy' | 'ally';
  rig: SoldierRig;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  aimPitch: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  isCrouching: boolean;
  crouchDecisionTimer: number;
  deathTimer: number;
  respawnTimer: number;
  walkCycle: number;
  state: 'patrol' | 'chase' | 'engage';
  patrolTarget: { x: number; z: number };
  lastSeenPos: { x: number; z: number } | null;
  fireCooldown: number;
  burstRemaining: number;
  strafeDir: number;
  strafeTimer: number;
  flashTimer: number;
  flinchAmount: number;
  recoilKick: number;
  muzzleTimer: number;
  firingRecently: number;
  damageScale: number;
  accuracy: number;
}

interface PooledTracer {
  line: THREE.Line;
  posAttr: THREE.BufferAttribute;
  mat: THREE.LineBasicMaterial;
  active: boolean;
  life: number;
  maxLife: number;
}

interface PooledParticle {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  billboard: boolean;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  gravity: number;
  scaleStart: number;
  scaleEnd: number;
  baseOpacity: number;
}

interface PooledCasing {
  mesh: THREE.Mesh;
  active: boolean;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  life: number;
}

interface ExplosionRing {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  life: number;
  maxLife: number;
}

const MATCH_DURATION_SEC = 300; // 5 minutes
const TDM_TARGET_KILLS = 30;
const ENEMY_NAMES = ['VIPER', 'REAPER', 'JACKAL', 'KOBRA', 'WRAITH', 'PHANTOM', 'SPECTER', 'NOMAD', 'RAVEN', 'HYDRA'];
const ALLY_NAMES = ['ALPHA-1', 'BRAVO-2', 'CHARLIE-3', 'DELTA-4'];

export class GameEngine {
  private container: HTMLElement;
  private onHud: (snap: HudSnapshot) => void;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private sunLight: THREE.DirectionalLight;
  private sunTarget = new THREE.Object3D();
  private textures: TexturePack;
  private viewModel: WeaponViewModel;
  private fpBody: FirstPersonBodyRig;
  private playerRig: SoldierRig;
  private menuSquadGroup = new THREE.Group();
  private menuOperators: SoldierRig[] = [];
  private map: MapData;

  private phase: GamePhase = 'menu';
  private mode: GameMode = 'tdm';
  private cameraMode: CameraPerspective = '1p';
  private settings: GameSettings = { ...DEFAULT_SETTINGS };
  private pointerLocked = false;

  // High-FPS telemetry
  private fps = 60;
  private frameMs = 16.6;
  private fpsFrames = 0;
  private fpsAccum = 0;

  // Player state
  private px = 0;
  private py = 0;
  private pz = 30;
  private pvx = 0;
  private pvy = 0;
  private pvz = 0;
  private yaw = 0;
  private pitch = 0;
  private camRoll = 0;
  private landCamDip = 0;
  private landCamVel = 0;
  private playerWalkCycle = 0;
  private playerRecoilKick = 0;
  private grounded = true;
  private health = 100;
  private maxHealth = 100;
  private healthRegenDelay = 0;
  private stamina = 100;
  private tacSprintBudget = 3.2;
  private eyeHeight = 1.68;
  private isCrouching = false;
  private isSprinting = false;
  private isTacSprint = false;
  private isSliding = false;
  private slideTimer = 0;
  private slideCooldown = 0;
  private slideDirX = 0;
  private slideDirZ = 0;
  private isAds = false;
  private isHoldingBreath = false;
  private breathPhase = 0;
  private footstepTimer = 0;
  private screenShake = 0;
  private damageFlash = 0;
  private damageIndicators: DamageIndicator[] = [];
  private nextDamageIndId = 1;

  // Weapons
  private activeWeapon: WeaponId = 'ar';
  private ammo: Record<WeaponId, { mag: number; reserve: number }> = {
    ar: { mag: WEAPONS.ar.magSize, reserve: WEAPONS.ar.maxReserve },
    sniper: { mag: WEAPONS.sniper.magSize, reserve: WEAPONS.sniper.maxReserve },
    pistol: { mag: WEAPONS.pistol.magSize, reserve: WEAPONS.pistol.maxReserve },
  };
  private fireCooldown = 0;
  private isReloading = false;
  private reloadTimer = 0;
  private swapTimer = 0;
  private spreadBloom = 0;
  private mouseDownLeft = false;
  private semiAutoPending = false;
  private aimingAtEnemy = false;
  private aimDistance = 0;
  private wallBlocked = false;

  // Feedback
  private hitMarker: 'none' | 'hit' | 'headshot' | 'kill' = 'none';
  private hitMarkerAlpha = 0;
  private elimBanner: { text: string; sub: string; headshot: boolean; timer: number } | null = null;
  private waveBanner: { text: string; timer: number } | null = null;
  private killFeed: KillFeedEntry[] = [];
  private nextFeedId = 1;

  // Stats
  private stats: MatchStats = this.emptyStats();
  private waveActive = false;
  private waveTransitionTimer = 0;

  // Entities & Zero-Allocation Object Pools
  private soldiers: Soldier[] = [];
  private nextSoldierId = 1;

  private tracerPool: PooledTracer[] = [];
  private tracerCursor = 0;
  private sparkPool: PooledParticle[] = [];
  private sparkCursor = 0;
  private smokePool: PooledParticle[] = [];
  private smokeCursor = 0;
  private firePool: PooledParticle[] = [];
  private fireCursor = 0;
  private casingPool: PooledCasing[] = [];
  private casingCursor = 0;
  private ringPool: ExplosionRing[] = [];
  private ringCursor = 0;
  private bulletHoles: THREE.Mesh[] = [];
  private holeCursor = 0;

  // Reusable scratch vectors (zero GC in 120Hz+ loop)
  private vFwd = new THREE.Vector3();
  private vRight = new THREE.Vector3();
  private vUp = new THREE.Vector3();
  private vDir = new THREE.Vector3();
  private vTmp = new THREE.Vector3();
  private vAimPoint = new THREE.Vector3();
  private barrelOriginalY = new Map<number, number>();

  // Input state
  private keys = new Set<string>();
  private rafId = 0;
  private lastTime = 0;
  private hudEmitAccum = 0;
  private menuOrbitAngle = 0;
  private disposed = false;

  constructor(container: HTMLElement, onHud: (snap: HudSnapshot) => void) {
    this.container = container;
    this.onHud = onHud;

    // Scene & Atmosphere
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x9fb8c9);
    this.scene.fog = new THREE.FogExp2(0xb8b2a2, 0.0108);

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(this.settings.fov, w / h, 0.065, 290);
    this.scene.add(this.camera);

    // High-Performance WebGL Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = this.settings.shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;
    container.appendChild(this.renderer.domElement);

    // Procedural PBR & Normal Map Texture Pack
    this.textures = createTexturePack();

    // First-person weapon viewmodel + delayed bolt-action sniper casing callback
    this.viewModel = new WeaponViewModel(this.textures);
    this.viewModel.onDelayedCasingEject = () => {
      soundEngine.playBoltCycle();
      this.spawnShellCasing(1.35);
    };
    this.camera.add(this.viewModel.root);

    // First-person player lower body (visible when looking down) + full 3rd-person player operator
    this.fpBody = createFirstPersonBodyRig(this.textures);
    this.fpBody.group.visible = false;
    this.scene.add(this.fpBody.group);

    this.playerRig = createSoldierRig('player', this.textures);
    this.playerRig.group.visible = false;
    this.scene.add(this.playerRig.group);

    // Lighting (golden-hour desert sun + cool atmospheric sky bounce)
    const hemi = new THREE.HemisphereLight(0xdceeff, 0x7c6a53, 0.9);
    this.scene.add(hemi);

    this.sunLight = new THREE.DirectionalLight(0xfff2d8, 2.15);
    this.sunLight.position.set(42, 56, 30);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1536, 1536);
    this.sunLight.shadow.camera.near = 8;
    this.sunLight.shadow.camera.far = 155;
    const d = 46;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.00045;
    this.scene.add(this.sunTarget);
    this.sunLight.target = this.sunTarget;
    this.scene.add(this.sunLight);

    this.addSkyDome();
    this.map = buildBattlefield(this.scene, this.textures);
    for (const b of this.map.barrels) {
      this.barrelOriginalY.set(b.id, b.mesh.position.y);
    }

    // Build Main Menu Hero Tactical Squad Showcase & Pre-Allocated FX Pools
    this.buildMenuSquadShowcase();
    this.initObjectPools();
    this.applySettings(this.settings);

    this.bindEvents();
    this.lastTime = performance.now();
    this.loop(this.lastTime);
    this.emitHud();
  }

  private buildMenuSquadShowcase() {
    // Stage 3 Special Forces operators on the right side of the Main Menu camera view
    const hero = createSoldierRig('player', this.textures);
    hero.group.position.set(5.05, 0, 14.8);
    hero.group.rotation.y = 0.34;

    const wingLeft = createSoldierRig('ally', this.textures);
    wingLeft.group.position.set(3.55, 0, 13.5);
    wingLeft.group.rotation.y = 0.52;

    const wingRight = createSoldierRig('ally', this.textures);
    wingRight.group.position.set(6.45, 0, 13.4);
    wingRight.group.rotation.y = 0.12;

    // Subtle warm spotlight on menu squad so helmets, GPNVGs & rifles gleam on title screen
    const squadRim = new THREE.PointLight(0xffdca8, 2.2, 12);
    squadRim.position.set(4.5, 2.8, 17.2);

    this.menuSquadGroup.add(hero.group, wingLeft.group, wingRight.group, squadRim);
    this.menuOperators = [hero, wingLeft, wingRight];
    this.scene.add(this.menuSquadGroup);
  }

  private initObjectPools() {
    // 1. Tracer Pool (32 lines)
    for (let i = 0; i < 32; i++) {
      const arr = new Float32Array(6);
      const geo = new THREE.BufferGeometry();
      const posAttr = new THREE.BufferAttribute(arr, 3);
      posAttr.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('position', posAttr);
      const mat = new THREE.LineBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0 });
      const line = new THREE.Line(geo, mat);
      line.visible = false;
      line.frustumCulled = false;
      this.scene.add(line);
      this.tracerPool.push({ line, posAttr, mat, active: false, life: 0, maxLife: 0.065 });
    }

    // 2. Spark Pool (64 cubes)
    const sparkGeo = new THREE.BoxGeometry(0.085, 0.085, 0.085);
    for (let i = 0; i < 64; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0 });
      const mesh = new THREE.Mesh(sparkGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.sparkPool.push({
        mesh, mat, active: false, billboard: false,
        vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.3, gravity: 16, scaleStart: 1, scaleEnd: 0.1, baseOpacity: 0.95,
      });
    }

    // 3. Soft Volumetric Smoke Puff Pool (36 alpha sprites)
    const smokeGeo = new THREE.PlaneGeometry(0.28, 0.28);
    for (let i = 0; i < 36; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.textures.smokePuffTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(smokeGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.smokePool.push({
        mesh, mat, active: false, billboard: true,
        vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.5, gravity: -0.5, scaleStart: 0.6, scaleEnd: 2.8, baseOpacity: 0.42,
      });
    }

    // 4. Explosion Fireball Pool (36 polyhedra)
    const fireGeo = new THREE.DodecahedronGeometry(0.45, 0);
    for (let i = 0; i < 36; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0 });
      const mesh = new THREE.Mesh(fireGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.firePool.push({
        mesh, mat, active: false, billboard: false,
        vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.6, gravity: 9, scaleStart: 1, scaleEnd: 2.2, baseOpacity: 0.95,
      });
    }

    // 5. Brass Shell Casing Pool (36 cylinders)
    const casingGeo = new THREE.CylinderGeometry(0.0075, 0.0075, 0.034, 8);
    const casingMat = new THREE.MeshStandardMaterial({ color: 0xd9a938, metalness: 0.94, roughness: 0.22 });
    for (let i = 0; i < 36; i++) {
      const mesh = new THREE.Mesh(casingGeo, casingMat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.casingPool.push({ mesh, active: false, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, life: 0 });
    }

    // 6. Shockwave Ring Pool (6 rings)
    const ringGeo = new THREE.RingGeometry(0.4, 1.0, 24);
    for (let i = 0; i < 6; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffb703,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(ringGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      this.scene.add(mesh);
      this.ringPool.push({ mesh, mat, active: false, life: 0, maxLife: 0.55 });
    }

    // 7. Bullet Impact Decal Pool (64 craters)
    const holeGeo = new THREE.PlaneGeometry(0.16, 0.16);
    const holeMat = new THREE.MeshBasicMaterial({
      map: this.textures.bulletHoleTex,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    for (let i = 0; i < 64; i++) {
      const m = new THREE.Mesh(holeGeo, holeMat);
      m.visible = false;
      this.scene.add(m);
      this.bulletHoles.push(m);
    }
  }

  public getMinimapRects(): MinimapRect[] {
    return this.map.minimapRects;
  }

  private addSkyDome() {
    const skyTex = createSkyTexture();
    const domeGeo = new THREE.SphereGeometry(215, 32, 20);
    const domeMat = new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false });
    const dome = new THREE.Mesh(domeGeo, domeMat);
    this.scene.add(dome);

    try {
      const envScene = new THREE.Scene();
      const envDome = new THREE.Mesh(new THREE.SphereGeometry(40, 16, 12), domeMat);
      envScene.add(envDome);
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const envRT = pmrem.fromScene(envScene, 0.04);
      this.scene.environment = envRT.texture;
      pmrem.dispose();
    } catch {
      // Ignore if PMREM unsupported
    }
  }

  private emptyStats(): MatchStats {
    return {
      kills: 0,
      deaths: 0,
      headshots: 0,
      shotsFired: 0,
      shotsHit: 0,
      score: 0,
      wave: 1,
      rangeHits: 0,
      rangeScore: 0,
      teamScore: 0,
      enemyScore: 0,
      timeRemaining: MATCH_DURATION_SEC,
      elapsedTime: 0,
    };
  }

  public applySettings(next: GameSettings) {
    this.settings = { ...next };
    soundEngine.setVolume(next.volume);

    const dpr = window.devicePixelRatio || 1;
    const maxRatio =
      next.quality === 'performance' ? 1.0 : next.quality === 'balanced' ? 1.5 : 2.0;
    this.renderer.setPixelRatio(Math.min(dpr, maxRatio));

    const wantShadows = next.shadows && next.quality !== 'performance';
    this.sunLight.castShadow = wantShadows;
    this.renderer.shadowMap.enabled = wantShadows;

    const targetMapSize = next.quality === 'ultra' ? 2048 : 1536;
    if (wantShadows && this.sunLight.shadow.mapSize.x !== targetMapSize) {
      this.sunLight.shadow.mapSize.set(targetMapSize, targetMapSize);
      this.sunLight.shadow.map?.dispose();
      this.sunLight.shadow.map = null;
    }

    this.map.dustPoints.visible = next.quality !== 'performance';

    if (!this.isAds) {
      this.camera.fov = next.fov;
      this.camera.updateProjectionMatrix();
    }
  }

  public toggleCameraPerspective() {
    this.cameraMode = this.cameraMode === '1p' ? '3p' : '1p';
    this.emitHud();
  }

  public startMatch(mode: GameMode) {
    soundEngine.unlock();
    soundEngine.setAmbienceActive(true);
    this.mode = mode;
    this.phase = 'playing';
    this.stats = this.emptyStats();
    this.killFeed = [];
    this.elimBanner = null;
    this.waveBanner = null;
    this.damageIndicators = [];
    this.damageFlash = 0;
    this.hitMarker = 'none';
    this.hitMarkerAlpha = 0;
    this.keys.clear();
    this.mouseDownLeft = false;
    this.isAds = false;
    this.isReloading = false;
    this.isSliding = false;
    this.slideTimer = 0;
    this.tacSprintBudget = 3.2;
    this.reloadTimer = 0;
    this.swapTimer = 0;
    this.spreadBloom = 0;
    this.screenShake = 0;

    this.activeWeapon = 'ar';
    this.viewModel.setWeapon('ar');
    this.ammo = {
      ar: { mag: WEAPONS.ar.magSize, reserve: WEAPONS.ar.maxReserve },
      sniper: { mag: WEAPONS.sniper.magSize, reserve: WEAPONS.sniper.maxReserve },
      pistol: { mag: WEAPONS.pistol.magSize, reserve: WEAPONS.pistol.maxReserve },
    };

    for (const b of this.map.barrels) {
      b.alive = true;
      b.hp = 40;
      b.mesh.visible = true;
      b.mesh.position.y = this.barrelOriginalY.get(b.id) ?? 0;
      const box = this.map.colliders[b.boxIndex];
      if (box) {
        box.minY = 0;
        box.maxY = 1.32;
      }
    }

    for (const t of this.map.rangeTargets) {
      t.alive = true;
      t.respawnTimer = 0;
      t.group.visible = true;
      t.group.rotation.x = 0;
    }

    for (const m of this.bulletHoles) m.visible = false;
    this.clearSoldiers();

    const sp = mode === 'range' ? this.map.rangePlayerSpawn : this.map.playerSpawn;
    this.px = sp.x;
    this.py = sp.y;
    this.pz = sp.z;
    this.pvx = 0;
    this.pvy = 0;
    this.pvz = 0;
    this.yaw = sp.yaw;
    this.pitch = 0;
    this.health = this.maxHealth;
    this.stamina = 100;
    this.grounded = true;
    this.isCrouching = false;

    if (mode === 'tdm') {
      for (let i = 0; i < 4; i++) {
        const s = this.map.allySpawns[i % this.map.allySpawns.length];
        this.spawnSoldier('ally', ALLY_NAMES[i], s.x, s.z, 100, 1.0, 0.72);
      }
      for (let i = 0; i < 5; i++) {
        const s = this.map.enemySpawns[i % this.map.enemySpawns.length];
        this.spawnSoldier('enemy', ENEMY_NAMES[i], s.x, s.z, 100, 0.85, 0.65);
      }
    } else if (mode === 'survival') {
      this.spawnSurvivalWave(1);
    } else if (mode === 'range') {
      this.waveBanner = { text: 'SHOOTING RANGE — LIVE TARGETS', timer: 3.0 };
    }

    this.requestLock();
    this.emitHud();
  }

  private spawnSurvivalWave(wave: number) {
    this.stats.wave = wave;
    const count = Math.min(10, 3 + wave * 2);
    const hp = Math.round(90 + (wave - 1) * 14);
    const dmgScale = 0.7 + (wave - 1) * 0.1;
    const acc = Math.min(0.92, 0.56 + (wave - 1) * 0.06);

    for (let i = 0; i < count; i++) {
      const base = this.map.enemySpawns[i % this.map.enemySpawns.length];
      const jitterX = (Math.random() - 0.5) * 4;
      const jitterZ = (Math.random() - 0.5) * 4;
      this.spawnSoldier(
        'enemy',
        `${ENEMY_NAMES[i % ENEMY_NAMES.length]}-${wave}`,
        base.x + jitterX,
        base.z + jitterZ,
        hp,
        dmgScale,
        acc
      );
    }
    this.waveActive = true;
    this.waveBanner = { text: `WAVE ${wave} — ${count} HOSTILES INBOUND`, timer: 3.2 };
  }

  private clearSoldiers() {
    for (const s of this.soldiers) {
      this.scene.remove(s.rig.group);
    }
    this.soldiers = [];
  }

  private spawnSoldier(
    team: 'enemy' | 'ally',
    callsign: string,
    x: number,
    z: number,
    hp: number,
    damageScale: number,
    accuracy: number
  ): Soldier {
    const rig = createSoldierRig(team, this.textures);
    rig.group.position.set(x, 0, z);
    this.scene.add(rig.group);
    const wp = this.map.patrolPoints[Math.floor(Math.random() * this.map.patrolPoints.length)];
    const soldier: Soldier = {
      id: this.nextSoldierId++,
      callsign,
      team,
      rig,
      x,
      y: 0,
      z,
      vx: 0,
      vz: 0,
      yaw: team === 'enemy' ? Math.PI : 0,
      aimPitch: 0,
      hp,
      maxHp: hp,
      alive: true,
      isCrouching: false,
      crouchDecisionTimer: 1.5 + Math.random() * 2.5,
      deathTimer: 0,
      respawnTimer: 0,
      walkCycle: Math.random() * Math.PI * 2,
      state: 'patrol',
      patrolTarget: { x: wp.x, z: wp.z },
      lastSeenPos: null,
      fireCooldown: 0.6 + Math.random() * 0.8,
      burstRemaining: 3,
      strafeDir: Math.random() > 0.5 ? 1 : -1,
      strafeTimer: 1.5,
      flashTimer: 0,
      flinchAmount: 0,
      recoilKick: 0,
      muzzleTimer: 0,
      firingRecently: 0,
      damageScale,
      accuracy,
    };
    this.soldiers.push(soldier);
    return soldier;
  }

  public resumeGame() {
    if (this.phase !== 'paused') return;
    soundEngine.unlock();
    this.phase = 'playing';
    this.requestLock();
    this.emitHud();
  }

  public pauseGame() {
    if (this.phase !== 'playing') return;
    this.phase = 'paused';
    this.keys.clear();
    this.mouseDownLeft = false;
    this.isAds = false;
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.emitHud();
  }

  public returnToMenu() {
    this.phase = 'menu';
    this.keys.clear();
    this.mouseDownLeft = false;
    this.isAds = false;
    this.fpBody.group.visible = false;
    this.playerRig.group.visible = false;
    soundEngine.setAmbienceActive(false);
    this.clearSoldiers();
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.emitHud();
  }

  public requestLock() {
    try {
      soundEngine.unlock();
      if (this.renderer.domElement.requestPointerLock) {
        const res = this.renderer.domElement.requestPointerLock() as unknown as Promise<void> | undefined;
        if (res && typeof res.catch === 'function') res.catch(() => {});
      }
    } catch {
      // Ignore pointer lock rejection in automated browsers
    }
  }

  private bindEvents() {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('wheel', this.onWheel, { passive: true });
    window.addEventListener('contextmenu', this.onContextMenu);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('contextmenu', this.onContextMenu);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
    this.renderer.dispose();
  }

  private onResize = () => {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onPointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    if (!this.pointerLocked && this.phase === 'playing') {
      this.keys.clear();
      this.mouseDownLeft = false;
      this.isAds = false;
    }
    this.emitHud();
  };

  private onContextMenu = (e: MouseEvent) => {
    if (this.phase === 'playing') e.preventDefault();
  };

  private onKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    if (['Space', 'ControlLeft', 'ControlRight'].includes(code) && this.phase === 'playing') {
      e.preventDefault();
    }
    if (code === 'Escape' || code === 'KeyP') {
      if (this.phase === 'playing') this.pauseGame();
      else if (this.phase === 'paused') this.resumeGame();
      return;
    }
    if (this.phase !== 'playing') return;

    const wasDown = this.keys.has(code);
    this.keys.add(code);

    if (code === 'KeyR') this.startReload();
    else if (code === 'KeyF') this.viewModel.triggerInspect();
    else if (code === 'KeyV' && !wasDown) this.toggleCameraPerspective();
    else if (code === 'Digit1') this.switchWeapon('ar');
    else if (code === 'Digit2') this.switchWeapon('sniper');
    else if (code === 'Digit3') this.switchWeapon('pistol');
    else if ((code === 'KeyC' || code === 'ControlLeft' || code === 'ControlRight') && !wasDown) {
      const hSpeed = Math.hypot(this.pvx, this.pvz);
      if (this.isSprinting && this.grounded && hSpeed > 6.8 && this.slideCooldown <= 0) {
        // Trigger CoD-style Combat Slide!
        this.isSliding = true;
        this.slideTimer = 0.58;
        this.slideCooldown = 0.95;
        this.isCrouching = true;
        const inv = 1 / Math.max(0.01, hSpeed);
        this.slideDirX = this.pvx * inv;
        this.slideDirZ = this.pvz * inv;
        soundEngine.playSlide();
      } else if (code === 'KeyC') {
        this.isCrouching = !this.isCrouching;
      }
    } else if (code === 'Space' && this.grounded) {
      this.isSliding = false;
      this.isCrouching = false;
      this.pvy = 8.9;
      this.grounded = false;
      soundEngine.playFootstep(true);
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onMouseMove = (e: MouseEvent) => {
    if (this.phase !== 'playing' || !this.pointerLocked) return;
    const adsSensMult = this.isAds ? (this.activeWeapon === 'sniper' ? 0.28 : 0.62) : 1.0;
    const sens = 0.0022 * this.settings.sensitivity * adsSensMult;
    this.yaw -= e.movementX * sens;
    const dy = this.settings.invertY ? -e.movementY : e.movementY;
    this.pitch = Math.max(-1.42, Math.min(1.42, this.pitch - dy * sens));
    this.viewModel.addSway(e.movementX, e.movementY);
  };

  private onMouseDown = (e: MouseEvent) => {
    if (this.phase !== 'playing') return;
    if (!this.pointerLocked) {
      if ((e.target as HTMLElement)?.closest('button')) return;
      this.requestLock();
      return;
    }
    if (e.button === 0) {
      this.mouseDownLeft = true;
      this.semiAutoPending = true;
    } else if (e.button === 2) {
      this.isAds = true;
    }
  };

  private onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) this.mouseDownLeft = false;
    else if (e.button === 2) this.isAds = false;
  };

  private onWheel = (e: WheelEvent) => {
    if (this.phase !== 'playing') return;
    const idx = WEAPON_ORDER.indexOf(this.activeWeapon);
    const nextIdx = (idx + (e.deltaY > 0 ? 1 : -1) + WEAPON_ORDER.length) % WEAPON_ORDER.length;
    this.switchWeapon(WEAPON_ORDER[nextIdx]);
  };

  private switchWeapon(id: WeaponId) {
    if (this.activeWeapon === id) return;
    this.activeWeapon = id;
    this.isReloading = false;
    this.reloadTimer = 0;
    this.isAds = false;
    this.swapTimer = WEAPONS[id].swapTime;
    this.viewModel.setWeapon(id);
    this.emitHud();
  }

  private startReload() {
    if (this.isReloading || this.swapTimer > 0) return;
    const spec = WEAPONS[this.activeWeapon];
    const slot = this.ammo[this.activeWeapon];
    if (slot.mag >= spec.magSize) return;
    if (slot.reserve <= 0 && this.mode !== 'range') return;
    this.isReloading = true;
    this.reloadTimer = 0;
    this.isAds = false;
    soundEngine.playReload(this.activeWeapon);
  }

  private loop = (now: number) => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);
    const rawDt = Math.max(0.0005, (now - this.lastTime) / 1000);
    const dt = Math.min(0.05, rawDt);
    this.lastTime = now;

    // Rolling real-time FPS & frame-time measurement
    this.fpsFrames += 1;
    this.fpsAccum += rawDt;
    if (this.fpsAccum >= 0.28) {
      this.fps = Math.round(this.fpsFrames / this.fpsAccum);
      this.frameMs = Number(((this.fpsAccum / this.fpsFrames) * 1000).toFixed(1));
      this.fpsFrames = 0;
      this.fpsAccum = 0;
    }

    if (this.map.dustPoints.visible) {
      this.map.dustPoints.rotation.y += dt * 0.015;
    }

    if (this.phase === 'menu') {
      this.viewModel.root.visible = false;
      this.fpBody.group.visible = false;
      this.playerRig.group.visible = false;
      this.menuSquadGroup.visible = true;

      this.menuOrbitAngle += dt * 0.45;
      // Subtle breathing & tactical stance on the 3 menu operators
      animateSoldierPose(this.menuOperators[0], dt, 0, this.menuOrbitAngle * 3.2, true, -0.04, false, 0, 0, 0);
      animateSoldierPose(this.menuOperators[1], dt, 0, this.menuOrbitAngle * 2.8 + 1, true, 0.02, true, 0, 0, 0);
      animateSoldierPose(this.menuOperators[2], dt, 0, this.menuOrbitAngle * 3.0 + 2, false, 0, false, 0, 0, 0);

      // Frame hero squad on the right side of the viewport with Outpost Kestrel behind them
      this.camera.fov = 52;
      this.camera.updateProjectionMatrix();
      this.camera.position.set(
        3.55 + Math.sin(this.menuOrbitAngle * 0.65) * 0.48,
        1.52 + Math.cos(this.menuOrbitAngle * 0.5) * 0.06,
        17.85 + Math.cos(this.menuOrbitAngle * 0.4) * 0.22
      );
      this.camera.lookAt(3.75, 1.32, 12.2);

      this.sunTarget.position.set(4, 0, 14);
      this.sunLight.position.set(46, 58, 44);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    this.menuSquadGroup.visible = false;

    if (this.phase === 'victory' || this.phase === 'defeat') {
      this.viewModel.root.visible = false;
      this.fpBody.group.visible = false;
      this.playerRig.group.visible = false;
      this.menuOrbitAngle += dt * 0.15;
      const r = 34;
      this.camera.position.set(
        Math.cos(this.menuOrbitAngle) * r,
        14 + Math.sin(this.menuOrbitAngle * 0.7) * 2.5,
        Math.sin(this.menuOrbitAngle) * r
      );
      this.camera.lookAt(0, 2.2, 2);
      this.updateParticlePools(dt);
      this.updateTracers(dt);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (this.phase === 'playing') {
      this.updateMatchTimer(dt);
      this.updatePlayer(dt);
      this.updateWeapons(dt);
      this.updateRangeTargets(dt);
      this.updateSoldiers(dt);
      this.updateParticlePools(dt);
      this.updateTracers(dt);
      this.updateCasings(dt);
      this.updateRings(dt);
      this.updateFeedback(dt);
    }

    this.renderer.render(this.scene, this.camera);

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.05) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  };

  private updateMatchTimer(dt: number) {
    this.stats.elapsedTime += dt;
    this.stats.timeRemaining = Math.max(0, this.stats.timeRemaining - dt);

    if (this.mode === 'tdm') {
      if (this.stats.teamScore >= TDM_TARGET_KILLS) {
        this.endMatch('victory');
      } else if (this.stats.enemyScore >= TDM_TARGET_KILLS) {
        this.endMatch('defeat');
      } else if (this.stats.timeRemaining <= 0) {
        this.endMatch(this.stats.teamScore >= this.stats.enemyScore ? 'victory' : 'defeat');
      }
    } else if (this.mode === 'survival') {
      let aliveEnemies = 0;
      for (let i = 0; i < this.soldiers.length; i++) {
        if (this.soldiers[i].team === 'enemy' && this.soldiers[i].alive) aliveEnemies++;
      }
      if (this.waveActive && aliveEnemies === 0) {
        this.waveActive = false;
        this.waveTransitionTimer = 3.2;
        this.health = Math.min(this.maxHealth, this.health + 35);
        for (const id of WEAPON_ORDER) {
          this.ammo[id].reserve = Math.min(
            WEAPONS[id].maxReserve,
            this.ammo[id].reserve + WEAPONS[id].magSize * 2
          );
        }
        this.waveBanner = { text: `WAVE ${this.stats.wave} CLEARED! +35 HP & AMMO`, timer: 2.8 };
      } else if (!this.waveActive) {
        this.waveTransitionTimer -= dt;
        if (this.waveTransitionTimer <= 0) {
          this.spawnSurvivalWave(this.stats.wave + 1);
        }
      }
      if (this.stats.timeRemaining <= 0) {
        this.endMatch('victory');
      }
    } else if (this.mode === 'range' && this.stats.timeRemaining <= 0) {
      this.endMatch('victory');
    }
  }

  private endMatch(result: 'victory' | 'defeat') {
    this.phase = result;
    this.keys.clear();
    this.mouseDownLeft = false;
    this.isAds = false;
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.emitHud();
  }

  private updatePlayer(dt: number) {
    const spec = WEAPONS[this.activeWeapon];
    if (this.slideCooldown > 0) this.slideCooldown = Math.max(0, this.slideCooldown - dt);

    const holdingCtrl = this.keys.has('ControlLeft') || this.keys.has('ControlRight');
    const holdingShift = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');

    let moveF = 0;
    let moveR = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveF += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveF -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveR += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveR -= 1;
    const moving = moveF !== 0 || moveR !== 0;

    if (this.isSliding) {
      this.slideTimer -= dt;
      if (this.slideTimer <= 0 || !this.grounded) {
        this.isSliding = false;
      }
    }

    const crouchNow = this.isSliding || this.isCrouching || holdingCtrl;

    // Sniper Hold-Breath Steady Aim vs Tactical/Standard Sprint
    const scopedSniper = this.activeWeapon === 'sniper' && this.isAds && !this.isReloading;
    this.isHoldingBreath = scopedSniper && holdingShift && this.stamina > 6;

    const wantsSprint =
      holdingShift &&
      moveF > 0 &&
      !crouchNow &&
      !this.isAds &&
      this.stamina > 8;
    this.isSprinting = wantsSprint;

    if (this.isSprinting && this.tacSprintBudget > 0.1) {
      this.isTacSprint = true;
      this.tacSprintBudget = Math.max(0, this.tacSprintBudget - dt);
    } else {
      this.isTacSprint = false;
      if (!this.isSprinting) {
        this.tacSprintBudget = Math.min(3.2, this.tacSprintBudget + dt * 1.15);
      }
    }

    if (this.isSprinting) {
      this.stamina = Math.max(0, this.stamina - dt * (this.isTacSprint ? 27 : 21));
    } else if (this.isHoldingBreath) {
      this.stamina = Math.max(0, this.stamina - dt * 18);
    } else {
      this.stamina = Math.min(100, this.stamina + dt * (moving ? 15 : 28));
    }

    // Sniper optic breathing sway
    if (scopedSniper) {
      this.breathPhase += dt * (this.isHoldingBreath ? 0.5 : 2.1);
      const swayMult = this.isHoldingBreath ? 0.08 : 1.0;
      this.pitch += Math.cos(this.breathPhase * 1.3) * 0.0024 * swayMult * dt * 60 * 0.025;
      this.yaw += Math.sin(this.breathPhase * 0.85) * 0.002 * swayMult * dt * 60 * 0.025;
    }

    const fwdX = -Math.sin(this.yaw);
    const fwdZ = -Math.cos(this.yaw);
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);

    if (this.isSliding) {
      const slideSpd = 6.2 + (this.slideTimer / 0.58) * 5.8;
      this.pvx = this.slideDirX * slideSpd;
      this.pvz = this.slideDirZ * slideSpd;
    } else {
      const baseSpeed = crouchNow
        ? 3.85
        : this.isTacSprint
          ? 11.2
          : this.isSprinting
            ? 9.8
            : 6.75;
      const adsMult = this.isAds ? 0.58 : 1.0;
      const speed = baseSpeed * spec.moveSpeedMult * adsMult;

      let dirX = fwdX * moveF + rightX * moveR;
      let dirZ = fwdZ * moveF + rightZ * moveR;
      const len = Math.hypot(dirX, dirZ);
      if (len > 0) {
        dirX /= len;
        dirZ /= len;
      }

      const accel = this.grounded ? 14.5 : 5.2;
      this.pvx = THREE.MathUtils.lerp(this.pvx, dirX * speed, Math.min(1, dt * accel));
      this.pvz = THREE.MathUtils.lerp(this.pvz, dirZ * speed, Math.min(1, dt * accel));
    }

    // Gravity, landing detection & collision resolution
    const prevGrounded = this.grounded;
    const prevVy = this.pvy;
    this.pvy -= 24 * dt;
    this.px += this.pvx * dt;
    this.pz += this.pvz * dt;
    this.py += this.pvy * dt;

    const bodyHeight = this.isSliding ? 0.95 : crouchNow ? 1.25 : 1.82;
    const tmpPos = { x: this.px, y: this.py, z: this.pz };
    const col = resolveEntityCollisions(
      tmpPos,
      0.42,
      bodyHeight,
      this.map.colliders,
      this.map.halfSize
    );
    this.px = tmpPos.x;
    this.pz = tmpPos.z;

    if (this.py <= col.groundY) {
      this.py = col.groundY;
      if (!prevGrounded && prevVy < -3.2) {
        this.viewModel.triggerLandingImpulse(-prevVy);
        this.landCamVel -= Math.min(2.6, -prevVy * 0.22);
        soundEngine.playFootstep(true);
      }
      this.pvy = 0;
      this.grounded = true;
    } else {
      this.grounded = false;
    }

    // Landing camera spring
    const fLand = -160 * this.landCamDip - 18 * this.landCamVel;
    this.landCamVel += fLand * dt;
    this.landCamDip += this.landCamVel * dt;

    // Out-of-combat health regen
    if (this.healthRegenDelay > 0) {
      this.healthRegenDelay -= dt;
    } else if (this.health < this.maxHealth && this.health > 0) {
      this.health = Math.min(this.maxHealth, this.health + dt * 11);
    }

    // Smooth eye height, strafe banking & dynamic sprint/slide FOV
    const targetEye = this.isSliding ? 0.78 : crouchNow ? 1.08 : 1.68;
    this.eyeHeight = THREE.MathUtils.lerp(this.eyeHeight, targetEye, Math.min(1, dt * 15));

    const targetRoll = this.isSliding ? -0.055 : -moveR * 0.018;
    this.camRoll = THREE.MathUtils.lerp(this.camRoll, targetRoll, Math.min(1, dt * 10));

    const fovBoost = this.isTacSprint ? 10 : this.isSprinting || this.isSliding ? 6.5 : 0;
    const targetFov = this.isAds && !this.isReloading ? spec.adsFov : this.settings.fov + fovBoost;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, dt * 14));
      this.camera.updateProjectionMatrix();
    }

    const hSpeed = Math.hypot(this.pvx, this.pvz);
    this.playerWalkCycle += dt * (hSpeed > 0.4 ? hSpeed * 1.95 : 1.8);
    this.playerRecoilKick = THREE.MathUtils.lerp(this.playerRecoilKick, 0, Math.min(1, dt * 18));

    // Footsteps
    if (this.grounded && !this.isSliding && hSpeed > 1.2) {
      this.footstepTimer -= dt;
      if (this.footstepTimer <= 0) {
        soundEngine.playFootstep(this.isSprinting);
        this.footstepTimer = this.isTacSprint ? 0.26 : this.isSprinting ? 0.31 : crouchNow ? 0.56 : 0.44;
      }
    }

    // Screen shake decay
    this.screenShake = Math.max(0, this.screenShake - dt * 3.8);
    const sx = (Math.random() - 0.5) * this.screenShake * 0.16;
    const sy = (Math.random() - 0.5) * this.screenShake * 0.16;

    // Position Camera + Update 1st-Person Lower Body OR 3rd-Person Operator Rig!
    const hideScope = scopedSniper;
    if (this.cameraMode === '1p' || hideScope) {
      this.viewModel.root.visible = true;
      this.playerRig.group.visible = false;
      this.camera.position.set(this.px + sx, this.py + this.eyeHeight + this.landCamDip + sy, this.pz);
      this.camera.rotation.order = 'YXZ';
      this.camera.rotation.set(this.pitch + sy * 0.35, this.yaw + sx * 0.25, this.camRoll);

      updateFirstPersonBodyRig(
        this.fpBody,
        dt,
        this.px,
        this.py,
        this.pz,
        this.yaw,
        this.pitch,
        hSpeed,
        this.playerWalkCycle,
        crouchNow,
        this.isSliding,
        !hideScope
      );
    } else {
      // Tactical Over-the-Shoulder 3rd-Person Camera!
      this.viewModel.root.visible = false;
      this.fpBody.group.visible = false;
      this.playerRig.group.visible = true;
      this.playerRig.group.position.set(this.px, this.py, this.pz);
      this.playerRig.group.rotation.y = this.yaw;

      animateSoldierPose(
        this.playerRig,
        dt,
        hSpeed,
        this.playerWalkCycle,
        true,
        -this.pitch,
        crouchNow,
        this.playerRecoilKick,
        0,
        0
      );

      const pivotX = this.px + rightX * 0.58;
      const pivotY = this.py + (crouchNow ? 1.28 : 1.66);
      const pivotZ = this.pz + rightZ * 0.58;

      this.camera.rotation.order = 'YXZ';
      this.camera.rotation.set(this.pitch + sy * 0.3, this.yaw + sx * 0.2, 0);
      this.vFwd.set(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();

      const desiredDist = this.isAds ? 1.45 : 2.55;
      const camBackHit = raycastWorld(
        pivotX,
        pivotY,
        pivotZ,
        -this.vFwd.x,
        -this.vFwd.y,
        -this.vFwd.z,
        desiredDist,
        this.map.colliders
      );
      const safeDist = camBackHit ? Math.max(0.45, camBackHit.distance - 0.22) : desiredDist;
      this.camera.position.set(
        pivotX - this.vFwd.x * safeDist,
        Math.max(0.35, pivotY - this.vFwd.y * safeDist),
        pivotZ - this.vFwd.z * safeDist
      );
    }

    // Texel-snapped sun shadow frustum follows player for razor-sharp shadows
    if (this.sunLight.castShadow) {
      const snap = 2.0;
      const tx = Math.round(this.px / snap) * snap;
      const tz = Math.round(this.pz / snap) * snap;
      this.sunTarget.position.set(tx, 0, tz);
      this.sunLight.position.set(tx + 42, 56, tz + 30);
    }

    // Check wall proximity for viewmodel barrel tuck & enemy rangefinder probe
    this.updateAimProbe();
  }

  private updateAimProbe() {
    this.vDir.set(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    const ox = this.camera.position.x;
    const oy = this.camera.position.y;
    const oz = this.camera.position.z;
    const worldHit = raycastWorld(ox, oy, oz, this.vDir.x, this.vDir.y, this.vDir.z, 190, this.map.colliders);
    let maxD = worldHit ? worldHit.distance : 190;
    this.wallBlocked = this.cameraMode === '1p' && worldHit !== null && worldHit.distance < 0.92;

    let found = false;
    for (let i = 0; i < this.soldiers.length; i++) {
      const s = this.soldiers[i];
      if (!s.alive || s.team !== 'enemy') continue;
      const topY = s.y + (s.isCrouching ? 1.48 : 1.95);
      const box = { minX: s.x - 0.42, maxX: s.x + 0.42, minY: s.y, maxY: topY, minZ: s.z - 0.42, maxZ: s.z + 0.42 };
      const hit = raycastAABB(ox, oy, oz, this.vDir.x, this.vDir.y, this.vDir.z, maxD, box);
      if (hit) {
        maxD = hit.distance;
        found = true;
      }
    }

    if (this.mode === 'range') {
      for (let i = 0; i < this.map.rangeTargets.length; i++) {
        const t = this.map.rangeTargets[i];
        if (!t.alive) continue;
        const box = { minX: t.x - 0.55, maxX: t.x + 0.55, minY: 0.85, maxY: 2.45, minZ: t.z - 0.25, maxZ: t.z + 0.25 };
        const hit = raycastAABB(ox, oy, oz, this.vDir.x, this.vDir.y, this.vDir.z, maxD, box);
        if (hit) {
          maxD = hit.distance;
          found = true;
        }
      }
    }

    this.aimingAtEnemy = found;
    this.aimDistance = Math.round(maxD);
    this.vAimPoint.set(ox + this.vDir.x * maxD, oy + this.vDir.y * maxD, oz + this.vDir.z * maxD);
  }

  private updateWeapons(dt: number) {
    const spec = WEAPONS[this.activeWeapon];
    const slot = this.ammo[this.activeWeapon];

    if (this.swapTimer > 0) this.swapTimer = Math.max(0, this.swapTimer - dt);
    if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.spreadBloom = Math.max(0, this.spreadBloom - dt * 0.085);

    if (this.isReloading) {
      this.reloadTimer += dt;
      if (this.reloadTimer >= spec.reloadTime) {
        const needed = spec.magSize - slot.mag;
        if (this.mode === 'range') {
          slot.mag = spec.magSize;
        } else {
          const take = Math.min(needed, slot.reserve);
          slot.mag += take;
          slot.reserve -= take;
        }
        this.isReloading = false;
        this.reloadTimer = 0;
      }
    }

    const wantsFire = spec.automatic ? this.mouseDownLeft : this.semiAutoPending;
    if (wantsFire && this.pointerLocked && this.swapTimer <= 0 && !this.isReloading && this.fireCooldown <= 0) {
      this.semiAutoPending = false;
      if (slot.mag > 0) {
        this.firePlayerWeapon();
      } else {
        soundEngine.playEmptyClick();
        this.fireCooldown = 0.28;
        this.startReload();
      }
    } else if (!spec.automatic && this.semiAutoPending && this.fireCooldown > 0) {
      this.semiAutoPending = false;
    }

    const hSpeed = Math.hypot(this.pvx, this.pvz);
    const hideForScope = this.activeWeapon === 'sniper' && this.isAds && !this.isReloading;
    const reloadProgress = this.isReloading ? Math.min(1, this.reloadTimer / spec.reloadTime) : 0;
    const swapProgress = spec.swapTime > 0 ? Math.min(1, 1 - this.swapTimer / spec.swapTime) : 1;

    this.viewModel.update(
      dt,
      hSpeed,
      this.isSprinting,
      this.isTacSprint,
      this.isSliding,
      this.isAds,
      this.isReloading,
      reloadProgress,
      swapProgress,
      hideForScope,
      this.wallBlocked
    );
  }

  private firePlayerWeapon() {
    const spec = WEAPONS[this.activeWeapon];
    const slot = this.ammo[this.activeWeapon];
    slot.mag -= 1;
    this.stats.shotsFired += 1;
    this.fireCooldown = 1 / spec.fireRate;
    this.isSprinting = false;
    this.isTacSprint = false;
    this.playerRecoilKick = 1.0;

    soundEngine.playGunshot(this.activeWeapon, 0);
    this.viewModel.triggerShot();

    // AR & Pistol eject immediately; Sniper ejects mid-bolt-cycle via callback!
    if (this.activeWeapon !== 'sniper') {
      this.spawnShellCasing(1.0);
    }
    this.spawnMuzzleSmoke();

    const hSpeed = Math.hypot(this.pvx, this.pvz);
    const baseSpread = this.isAds ? spec.spreadAds : spec.spreadBase;
    const totalSpread = baseSpread + (hSpeed > 1.2 && !this.isAds ? spec.spreadMove : 0) + this.spreadBloom;
    this.spreadBloom = Math.min(0.044, this.spreadBloom + (this.activeWeapon === 'sniper' ? 0.024 : 0.0055));

    this.vFwd.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
    this.vRight.set(1, 0, 0).applyQuaternion(this.camera.quaternion);
    this.vUp.set(0, 1, 0).applyQuaternion(this.camera.quaternion);

    const sx = (Math.random() - 0.5) * 2 * totalSpread;
    const sy = (Math.random() - 0.5) * 2 * totalSpread;
    this.vDir
      .copy(this.vFwd)
      .addScaledVector(this.vRight, sx)
      .addScaledVector(this.vUp, sy)
      .normalize();

    const ox = this.camera.position.x;
    const oy = this.camera.position.y;
    const oz = this.camera.position.z;

    const worldHit = raycastWorld(ox, oy, oz, this.vDir.x, this.vDir.y, this.vDir.z, spec.range, this.map.colliders);
    let bestDist = worldHit ? worldHit.distance : spec.range;
    let hitType: 'none' | 'world' | 'enemy' | 'barrel' | 'target' = worldHit ? 'world' : 'none';
    let hitSoldier: Soldier | null = null;
    let hitHeadshot = false;
    let hitBarrel: ExplosiveBarrel | null = null;
    let hitTarget: typeof this.map.rangeTargets[number] | null = null;

    for (let i = 0; i < this.soldiers.length; i++) {
      const s = this.soldiers[i];
      if (!s.alive || s.team !== 'enemy') continue;
      const headOffsetY = s.isCrouching ? 1.42 : 1.72;
      const bodyMaxY = s.isCrouching ? 1.28 : 1.56;

      const headHit = raycastSphere(ox, oy, oz, this.vDir.x, this.vDir.y, this.vDir.z, s.x, s.y + headOffsetY, s.z, 0.27, bestDist);
      if (headHit !== null && headHit < bestDist) {
        bestDist = headHit;
        hitType = 'enemy';
        hitSoldier = s;
        hitHeadshot = true;
        continue;
      }
      const bodyBox = {
        minX: s.x - 0.36, maxX: s.x + 0.36,
        minY: s.y, maxY: s.y + bodyMaxY,
        minZ: s.z - 0.36, maxZ: s.z + 0.36,
      };
      const bodyHit = raycastAABB(ox, oy, oz, this.vDir.x, this.vDir.y, this.vDir.z, bestDist, bodyBox);
      if (bodyHit && bodyHit.distance < bestDist) {
        bestDist = bodyHit.distance;
        hitType = 'enemy';
        hitSoldier = s;
        hitHeadshot = false;
      }
    }

    for (let i = 0; i < this.map.barrels.length; i++) {
      const b = this.map.barrels[i];
      if (!b.alive) continue;
      const box = { minX: b.x - 0.52, maxX: b.x + 0.52, minY: 0, maxY: 1.38, minZ: b.z - 0.52, maxZ: b.z + 0.52 };
      const bh = raycastAABB(ox, oy, oz, this.vDir.x, this.vDir.y, this.vDir.z, bestDist + 0.08, box);
      if (bh && bh.distance <= bestDist + 0.08) {
        bestDist = bh.distance;
        hitType = 'barrel';
        hitBarrel = b;
        hitSoldier = null;
      }
    }

    for (let i = 0; i < this.map.rangeTargets.length; i++) {
      const t = this.map.rangeTargets[i];
      if (!t.alive) continue;
      const headHit = raycastAABB(ox, oy, oz, this.vDir.x, this.vDir.y, this.vDir.z, bestDist, {
        minX: t.x - 0.24, maxX: t.x + 0.24, minY: 2.0, maxY: 2.45, minZ: t.z - 0.16, maxZ: t.z + 0.16,
      });
      if (headHit && headHit.distance < bestDist) {
        bestDist = headHit.distance;
        hitType = 'target';
        hitTarget = t;
        hitHeadshot = true;
        hitSoldier = null;
        hitBarrel = null;
        continue;
      }
      const bodyHit = raycastAABB(ox, oy, oz, this.vDir.x, this.vDir.y, this.vDir.z, bestDist, {
        minX: t.x - 0.52, maxX: t.x + 0.52, minY: 0.9, maxY: 2.0, minZ: t.z - 0.16, maxZ: t.z + 0.16,
      });
      if (bodyHit && bodyHit.distance < bestDist) {
        bestDist = bodyHit.distance;
        hitType = 'target';
        hitTarget = t;
        hitHeadshot = false;
        hitSoldier = null;
        hitBarrel = null;
      }
    }

    const endX = ox + this.vDir.x * bestDist;
    const endY = oy + this.vDir.y * bestDist;
    const endZ = oz + this.vDir.z * bestDist;

    if (this.cameraMode === '3p') {
      this.spawnTracer(this.px, this.py + 1.38, this.pz, endX, endY, endZ, spec.tracerColor);
    } else {
      this.vTmp
        .set(ox, oy, oz)
        .addScaledVector(this.vRight, this.isAds ? 0.0 : 0.17)
        .addScaledVector(this.vUp, this.isAds ? -0.05 : -0.13)
        .addScaledVector(this.vFwd, 0.72);
      this.spawnTracer(this.vTmp.x, this.vTmp.y, this.vTmp.z, endX, endY, endZ, spec.tracerColor);
    }

    if (hitType === 'enemy' && hitSoldier) {
      this.stats.shotsHit += 1;
      const dmg = Math.round(spec.damage * (hitHeadshot ? spec.headshotMult : 1));
      this.damageSoldier(hitSoldier, dmg, hitHeadshot, 'YOU', spec.shortName);
      this.spawnSparks(endX, endY, endZ, hitHeadshot ? 0xfacc15 : 0xef4444, hitHeadshot ? 9 : 5);
    } else if (hitType === 'barrel' && hitBarrel) {
      this.stats.shotsHit += 1;
      this.showHitMarker('hit');
      this.spawnSparks(endX, endY, endZ, 0xff9f1c, 7);
      hitBarrel.hp -= spec.damage;
      if (hitBarrel.hp <= 0) this.detonateBarrel(hitBarrel);
    } else if (hitType === 'target' && hitTarget) {
      this.stats.shotsHit += 1;
      this.stats.rangeHits += 1;
      const pts = hitHeadshot ? 150 : 100;
      this.stats.rangeScore += pts;
      this.stats.score += pts;
      if (hitHeadshot) this.stats.headshots += 1;
      hitTarget.alive = false;
      hitTarget.respawnTimer = 2.6;
      hitTarget.group.rotation.x = -Math.PI / 2;
      this.showHitMarker(hitHeadshot ? 'headshot' : 'kill');
      this.spawnSparks(endX, endY, endZ, hitHeadshot ? 0xfacc15 : 0x38bdf8, 7);
      this.elimBanner = {
        text: hitHeadshot ? 'BULLSEYE HEADSHOT' : 'TARGET DOWN',
        sub: `+${pts} • ${hitTarget.distanceLabel}m`,
        headshot: hitHeadshot,
        timer: 1.4,
      };
    } else if (hitType === 'world' && worldHit) {
      this.spawnSparks(endX, endY, endZ, 0xd6ccb8, 4);
      this.spawnBulletHole(endX, endY, endZ, worldHit.nx, worldHit.ny, worldHit.nz);
    }

    this.pitch = Math.min(1.42, this.pitch + spec.recoilPitch * (this.isAds ? 0.65 : 1));
    this.yaw += (Math.random() - 0.5) * spec.recoilYaw * (this.isAds ? 0.55 : 1);
    this.screenShake = Math.min(0.65, this.screenShake + (this.activeWeapon === 'sniper' ? 0.42 : 0.075));

    if (slot.mag === 0 && (slot.reserve > 0 || this.mode === 'range')) {
      window.setTimeout(() => {
        if (this.phase === 'playing' && this.ammo[this.activeWeapon].mag === 0) {
          this.startReload();
        }
      }, 220);
    }
  }

  private restoreSoldierMaterials(s: Soldier) {
    for (let i = 0; i < s.rig.flashableMeshes.length; i++) {
      const m = s.rig.flashableMeshes[i];
      const orig = s.rig.originalMaterials.get(m);
      if (orig) m.material = orig;
    }
  }

  private damageSoldier(s: Soldier, dmg: number, headshot: boolean, killer: string, weaponName: string) {
    if (!s.alive) return;
    s.hp -= dmg;
    s.flashTimer = 0.065;
    s.flinchAmount = headshot ? 1.0 : 0.72;
    s.state = 'engage';
    if (killer === 'YOU') {
      s.lastSeenPos = { x: this.px, z: this.pz };
    }

    // Zero-allocation material pointer swap for crisp hit highlight
    for (let i = 0; i < s.rig.flashableMeshes.length; i++) {
      s.rig.flashableMeshes[i].material = s.rig.hitFlashMat;
    }

    const ratio = Math.max(0, s.hp / s.maxHp);
    s.rig.hpBarBg.visible = s.team === 'enemy' && ratio < 1;
    s.rig.hpBarFill.visible = s.team === 'enemy' && ratio < 1;
    s.rig.hpBarFill.scale.x = Math.max(0.01, ratio);
    s.rig.hpBarFill.position.x = -(1 - ratio) * 0.36;

    if (s.hp <= 0) {
      this.restoreSoldierMaterials(s);
      s.alive = false;
      s.deathTimer = 0.001;
      s.respawnTimer = 4.2;
      s.rig.hpBarBg.visible = false;
      s.rig.hpBarFill.visible = false;
      s.rig.muzzleFlash.visible = false;

      if (s.team === 'enemy') {
        this.stats.teamScore += 1;
        if (killer === 'YOU') {
          this.stats.kills += 1;
          if (headshot) this.stats.headshots += 1;
          const pts = headshot ? 150 : 100;
          this.stats.score += pts;
          this.showHitMarker(headshot ? 'headshot' : 'kill');
          this.elimBanner = {
            text: headshot ? 'HEADSHOT ELIMINATION' : 'ENEMY ELIMINATED',
            sub: `${s.callsign} • +${pts}`,
            headshot,
            timer: 1.9,
          };
        }
      } else {
        this.stats.enemyScore += 1;
      }

      this.pushKillFeed(killer, s.callsign, weaponName, headshot, s.team === 'enemy');
    } else if (killer === 'YOU') {
      this.showHitMarker(headshot ? 'headshot' : 'hit');
    }
  }

  private detonateBarrel(b: ExplosiveBarrel) {
    if (!b.alive) return;
    b.alive = false;
    b.mesh.visible = false;
    const col = this.map.colliders[b.boxIndex];
    if (col) {
      col.minY = -50;
      col.maxY = -49;
    }

    const distToPlayer = Math.hypot(b.x - this.px, b.z - this.pz);
    soundEngine.playExplosion(distToPlayer);
    this.screenShake = Math.min(1.0, this.screenShake + Math.max(0.15, 0.9 - distToPlayer * 0.03));

    for (let i = 0; i < 20; i++) {
      const p = this.firePool[this.fireCursor];
      this.fireCursor = (this.fireCursor + 1) % this.firePool.length;
      const colHex = i % 3 === 0 ? 0xfacc15 : i % 3 === 1 ? 0xf97316 : 0x374151;
      p.mat.color.setHex(colHex);
      p.mat.opacity = 0.95;
      p.mesh.position.set(b.x, b.y + 0.4, b.z);
      p.mesh.visible = true;
      p.active = true;
      const ang = Math.random() * Math.PI * 2;
      const spd = 2 + Math.random() * 9;
      p.vx = Math.cos(ang) * spd;
      p.vy = 3 + Math.random() * 9;
      p.vz = Math.sin(ang) * spd;
      p.life = 0;
      p.maxLife = 0.5 + Math.random() * 0.55;
      p.scaleStart = 0.8 + Math.random() * 0.9;
      p.scaleEnd = 2.2;
    }

    const r = this.ringPool[this.ringCursor];
    this.ringCursor = (this.ringCursor + 1) % this.ringPool.length;
    r.mesh.position.set(b.x, 0.15, b.z);
    r.mesh.scale.set(1, 1, 1);
    r.mat.opacity = 0.85;
    r.mesh.visible = true;
    r.active = true;
    r.life = 0;

    const blastRadius = 9.5;
    for (let i = 0; i < this.soldiers.length; i++) {
      const s = this.soldiers[i];
      if (!s.alive) continue;
      const d = Math.hypot(s.x - b.x, s.z - b.z);
      if (d < blastRadius) {
        const dmg = Math.round((1 - d / blastRadius) * 165);
        this.damageSoldier(s, dmg, false, 'YOU', 'EXPLOSION');
      }
    }

    if (distToPlayer < blastRadius * 0.75) {
      const pDmg = Math.round((1 - distToPlayer / (blastRadius * 0.75)) * 45);
      this.damagePlayer(pDmg, b.x, b.z);
    }

    for (const other of this.map.barrels) {
      if (other.alive && Math.hypot(other.x - b.x, other.z - b.z) < 6.5) {
        window.setTimeout(() => this.detonateBarrel(other), 180);
      }
    }
  }

  private damagePlayer(dmg: number, fromX: number, fromZ: number) {
    if (this.phase !== 'playing' || dmg <= 0) return;
    this.health = Math.max(0, this.health - dmg);
    this.healthRegenDelay = 3.5;
    this.damageFlash = Math.min(0.85, this.damageFlash + 0.42);
    this.screenShake = Math.min(0.8, this.screenShake + 0.25);
    soundEngine.playPlayerHurt();

    const worldAngle = Math.atan2(-(fromX - this.px), -(fromZ - this.pz));
    const rel = worldAngle - this.yaw;
    this.damageIndicators.push({ id: this.nextDamageIndId++, angleRad: rel, alpha: 1 });
    if (this.damageIndicators.length > 4) this.damageIndicators.shift();

    if (this.health <= 0) {
      this.stats.deaths += 1;
      if (this.mode === 'survival') {
        this.endMatch('defeat');
      } else {
        this.stats.enemyScore += 1;
        this.pushKillFeed('HOSTILE', 'YOU', 'M4A1', false, false);
        const sp = this.map.playerSpawn;
        this.px = sp.x + (Math.random() - 0.5) * 4;
        this.py = sp.y;
        this.pz = sp.z;
        this.pvx = 0;
        this.pvy = 0;
        this.pvz = 0;
        this.health = this.maxHealth;
        this.ammo.ar.mag = WEAPONS.ar.magSize;
        this.ammo.sniper.mag = WEAPONS.sniper.magSize;
        this.ammo.pistol.mag = WEAPONS.pistol.magSize;
        this.waveBanner = { text: 'REDEPLOYED', timer: 1.5 };
      }
    }
  }

  private updateSoldiers(dt: number) {
    for (let idx = 0; idx < this.soldiers.length; idx++) {
      const s = this.soldiers[idx];
      if (!s.alive) {
        s.deathTimer += dt;
        animateSoldierPose(s.rig, dt, 0, s.walkCycle, false, 0, false, 0, 0, s.deathTimer);

        if (this.mode === 'tdm') {
          s.respawnTimer -= dt;
          if (s.respawnTimer <= 0) {
            const list = s.team === 'enemy' ? this.map.enemySpawns : this.map.allySpawns;
            const sp = list[Math.floor(Math.random() * list.length)];
            s.x = sp.x + (Math.random() - 0.5) * 3;
            s.z = sp.z + (Math.random() - 0.5) * 3;
            s.y = 0;
            s.hp = s.maxHp;
            s.alive = true;
            s.deathTimer = 0;
            s.isCrouching = false;
            s.state = 'patrol';
            s.lastSeenPos = null;
            s.rig.group.visible = true;
            s.rig.group.position.set(s.x, 0, s.z);
          }
        } else if (s.deathTimer > 4.0) {
          s.rig.group.visible = false;
        }
        continue;
      }

      if (s.flashTimer > 0) {
        s.flashTimer -= dt;
        if (s.flashTimer <= 0) this.restoreSoldierMaterials(s);
      }
      if (s.flinchAmount > 0) s.flinchAmount = Math.max(0, s.flinchAmount - dt * 5.5);
      if (s.recoilKick > 0) s.recoilKick = Math.max(0, s.recoilKick - dt * 16);
      if (s.muzzleTimer > 0) {
        s.muzzleTimer -= dt;
        if (s.muzzleTimer <= 0) s.rig.muzzleFlash.visible = false;
      }
      if (s.firingRecently > 0) s.firingRecently = Math.max(0, s.firingRecently - dt);

      if (s.rig.hpBarBg.visible) {
        s.rig.hpBarBg.lookAt(this.camera.position);
        s.rig.hpBarFill.lookAt(this.camera.position);
      }

      let targetX = 0, targetY = 0, targetZ = 0, targetDist = Infinity;
      let targetIsPlayer = false;
      let targetSoldier: Soldier | null = null;
      let hasLOS = false;

      if (s.team === 'enemy' && this.mode !== 'range') {
        const dp = Math.hypot(this.px - s.x, this.pz - s.z);
        if (dp < 56 && hasLineOfSight(s.x, s.y + 1.5, s.z, this.px, this.py + 1.35, this.pz, this.map.colliders)) {
          targetDist = dp;
          targetX = this.px;
          targetY = this.py + (this.isCrouching ? 0.95 : 1.35);
          targetZ = this.pz;
          targetIsPlayer = true;
          hasLOS = true;
        }
      }

      for (let j = 0; j < this.soldiers.length; j++) {
        const other = this.soldiers[j];
        if (!other.alive || other.team === s.team) continue;
        const d = Math.hypot(other.x - s.x, other.z - s.z);
        if (d < targetDist && d < 54) {
          if (hasLineOfSight(s.x, s.y + 1.5, s.z, other.x, other.y + 1.35, other.z, this.map.colliders)) {
            targetDist = d;
            targetX = other.x;
            targetY = other.y + (other.isCrouching ? 0.95 : 1.35);
            targetZ = other.z;
            targetSoldier = other;
            targetIsPlayer = false;
            hasLOS = true;
          }
        }
      }

      let desiredVx = 0;
      let desiredVz = 0;

      if (hasLOS) {
        s.state = 'engage';
        s.lastSeenPos = { x: targetX, z: targetZ };
        const angleToTarget = Math.atan2(-(targetX - s.x), -(targetZ - s.z));
        s.yaw = angleToTarget;
        s.aimPitch = Math.atan2(targetY - (s.y + 1.4), Math.max(1, targetDist));

        // Tactical combat crouch decision
        s.crouchDecisionTimer -= dt;
        if (s.crouchDecisionTimer <= 0) {
          s.crouchDecisionTimer = 1.6 + Math.random() * 2.4;
          s.isCrouching = targetDist > 13 && Math.random() < 0.36;
        }

        s.strafeTimer -= dt;
        if (s.strafeTimer <= 0) {
          s.strafeDir = -s.strafeDir;
          s.strafeTimer = 1.2 + Math.random() * 1.4;
        }
        const rx = Math.cos(s.yaw);
        const rz = -Math.sin(s.yaw);
        const fx = -Math.sin(s.yaw);
        const fz = -Math.cos(s.yaw);
        let push = 0;
        if (targetDist > 24) push = 0.72;
        else if (targetDist < 9) push = -0.52;
        const moveMult = s.isCrouching ? 2.2 : 3.65;
        desiredVx = (rx * s.strafeDir * 0.75 + fx * push) * moveMult;
        desiredVz = (rz * s.strafeDir * 0.75 + fz * push) * moveMult;

        s.fireCooldown -= dt;
        if (s.fireCooldown <= 0) {
          this.fireSoldierWeapon(s, targetX, targetY, targetZ, targetDist, targetIsPlayer, targetSoldier);
          s.burstRemaining -= 1;
          if (s.burstRemaining <= 0) {
            s.burstRemaining = 2 + Math.floor(Math.random() * 3);
            s.fireCooldown = 0.88 + Math.random() * 0.85;
          } else {
            s.fireCooldown = 0.15 + Math.random() * 0.08;
          }
        }
      } else if (s.lastSeenPos) {
        s.state = 'chase';
        s.isCrouching = false;
        s.aimPitch = 0;
        const dx = s.lastSeenPos.x - s.x;
        const dz = s.lastSeenPos.z - s.z;
        const d = Math.hypot(dx, dz);
        if (d < 2.2) {
          s.lastSeenPos = null;
          s.state = 'patrol';
        } else {
          s.yaw = Math.atan2(-dx, -dz);
          desiredVx = (dx / d) * 4.55;
          desiredVz = (dz / d) * 4.55;
        }
      } else {
        s.state = 'patrol';
        s.isCrouching = false;
        s.aimPitch = 0;
        const dx = s.patrolTarget.x - s.x;
        const dz = s.patrolTarget.z - s.z;
        const d = Math.hypot(dx, dz);
        if (d < 2.5) {
          const wp = this.map.patrolPoints[Math.floor(Math.random() * this.map.patrolPoints.length)];
          s.patrolTarget = { x: wp.x, z: wp.z };
        } else {
          s.yaw = Math.atan2(-dx, -dz);
          desiredVx = (dx / d) * 3.45;
          desiredVz = (dz / d) * 3.45;
        }
      }

      for (let j = 0; j < this.soldiers.length; j++) {
        const other = this.soldiers[j];
        if (other.id === s.id || !other.alive) continue;
        const dx = s.x - other.x;
        const dz = s.z - other.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.01 && d < 1.8) {
          desiredVx += (dx / d) * (1.8 - d) * 2.2;
          desiredVz += (dz / d) * (1.8 - d) * 2.2;
        }
      }

      s.vx = THREE.MathUtils.lerp(s.vx, desiredVx, Math.min(1, dt * 8.5));
      s.vz = THREE.MathUtils.lerp(s.vz, desiredVz, Math.min(1, dt * 8.5));
      s.x += s.vx * dt;
      s.z += s.vz * dt;

      const tmp = { x: s.x, y: s.y, z: s.z };
      const col = resolveEntityCollisions(tmp, 0.44, 1.82, this.map.colliders, this.map.halfSize);
      s.x = tmp.x;
      s.z = tmp.z;
      s.y = col.groundY;

      if (col.collided && s.state === 'patrol') {
        const wp = this.map.patrolPoints[Math.floor(Math.random() * this.map.patrolPoints.length)];
        s.patrolTarget = { x: wp.x, z: wp.z };
      }

      const spd = Math.hypot(s.vx, s.vz);
      s.walkCycle += dt * (spd > 0.4 ? spd * 2.35 : 1.8);

      animateSoldierPose(
        s.rig,
        dt,
        spd,
        s.walkCycle,
        s.state === 'engage',
        s.aimPitch,
        s.isCrouching,
        s.recoilKick,
        s.flinchAmount,
        0
      );

      s.rig.group.position.set(s.x, s.y, s.z);
      s.rig.group.rotation.y = s.yaw;
    }
  }

  private fireSoldierWeapon(
    s: Soldier,
    tx: number, ty: number, tz: number,
    dist: number,
    isPlayer: boolean,
    targetSoldier: Soldier | null
  ) {
    s.rig.muzzleFlash.visible = true;
    s.rig.muzzleFlash.rotation.z = Math.random() * Math.PI * 2;
    s.muzzleTimer = 0.055;
    s.recoilKick = 1.0;
    s.firingRecently = 1.6;

    const dToPlayer = Math.hypot(s.x - this.px, s.z - this.pz);
    soundEngine.playGunshot('ar', dToPlayer);

    const spread = (1 - s.accuracy) * 2.4;
    const endX = tx + (Math.random() - 0.5) * spread;
    const endY = ty + (Math.random() - 0.5) * spread * 0.6;
    const endZ = tz + (Math.random() - 0.5) * spread;
    const muzzleY = s.y + (s.isCrouching ? 1.06 : 1.38);
    this.spawnTracer(s.x, muzzleY, s.z, endX, endY, endZ, s.team === 'enemy' ? 0xff7043 : 0x60a5fa);

    const hitChance = Math.max(0.18, s.accuracy * (1 - dist * 0.008));
    if (Math.random() < hitChance) {
      if (isPlayer) {
        const dmg = Math.round((8 + Math.random() * 6) * s.damageScale);
        this.damagePlayer(dmg, s.x, s.z);
      } else if (targetSoldier) {
        const dmg = Math.round((14 + Math.random() * 8) * s.damageScale);
        this.damageSoldier(targetSoldier, dmg, false, s.callsign, 'M4A1');
      }
    }
  }

  private updateRangeTargets(dt: number) {
    const tNow = this.stats.elapsedTime;
    for (let i = 0; i < this.map.rangeTargets.length; i++) {
      const t = this.map.rangeTargets[i];
      if (t.moveAmp > 0) {
        t.x = t.baseX + Math.sin(tNow * t.moveSpeed + t.phase) * t.moveAmp;
        t.group.position.x = t.x;
      }
      if (!t.alive) {
        t.respawnTimer -= dt;
        if (t.respawnTimer <= 0) {
          t.alive = true;
          t.group.rotation.x = 0;
        }
      }
    }
  }

  private spawnTracer(x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, color: number) {
    const t = this.tracerPool[this.tracerCursor];
    this.tracerCursor = (this.tracerCursor + 1) % this.tracerPool.length;
    const arr = t.posAttr.array as Float32Array;
    arr[0] = x1; arr[1] = y1; arr[2] = z1;
    arr[3] = x2; arr[4] = y2; arr[5] = z2;
    t.posAttr.needsUpdate = true;
    t.mat.color.setHex(color);
    t.mat.opacity = 0.82;
    t.line.visible = true;
    t.active = true;
    t.life = 0;
  }

  private spawnSparks(x: number, y: number, z: number, color: number, count: number) {
    for (let i = 0; i < count; i++) {
      const p = this.sparkPool[this.sparkCursor];
      this.sparkCursor = (this.sparkCursor + 1) % this.sparkPool.length;
      p.mat.color.setHex(color);
      p.mat.opacity = p.baseOpacity;
      p.mesh.position.set(x, y, z);
      p.mesh.scale.setScalar(1);
      p.mesh.visible = true;
      p.active = true;
      p.vx = (Math.random() - 0.5) * 6;
      p.vy = 1.5 + Math.random() * 5;
      p.vz = (Math.random() - 0.5) * 6;
      p.life = 0;
      p.maxLife = 0.22 + Math.random() * 0.2;
    }
  }

  private spawnShellCasing(scale = 1.0) {
    if (this.cameraMode === '3p') return;
    if (this.activeWeapon === 'sniper' && this.isAds) return;

    const c = this.casingPool[this.casingCursor];
    this.casingCursor = (this.casingCursor + 1) % this.casingPool.length;
    const pos = this.viewModel.getEjectionWorldPosition(this.vTmp);
    c.mesh.position.copy(pos);
    c.mesh.scale.setScalar(scale);
    c.mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.PI / 2);
    c.mesh.visible = true;
    c.active = true;

    this.vRight.set(1, 0, 0).applyQuaternion(this.camera.quaternion);
    this.vUp.set(0, 1, 0).applyQuaternion(this.camera.quaternion);
    const spdR = 1.8 + Math.random() * 1.1;
    const spdU = 1.15 + Math.random() * 0.85;
    c.vx = this.vRight.x * spdR + (Math.random() - 0.5) * 0.4;
    c.vy = this.vUp.y * spdU + 0.8;
    c.vz = this.vRight.z * spdR + (Math.random() - 0.5) * 0.4;
    c.rx = 12 + Math.random() * 10;
    c.ry = 10 + Math.random() * 8;
    c.life = 0;
  }

  private spawnMuzzleSmoke() {
    if (this.cameraMode === '3p') return;
    if (this.activeWeapon === 'sniper' && this.isAds) return;

    const p = this.smokePool[this.smokeCursor];
    this.smokeCursor = (this.smokeCursor + 1) % this.smokePool.length;
    const pos = this.viewModel.getMuzzleWorldPosition(this.vTmp);
    p.mesh.position.copy(pos);
    p.mesh.quaternion.copy(this.camera.quaternion);
    p.mesh.scale.setScalar(p.scaleStart);
    p.mat.opacity = p.baseOpacity;
    p.mesh.visible = true;
    p.active = true;
    p.vx = (Math.random() - 0.5) * 0.35;
    p.vy = 0.65 + Math.random() * 0.4;
    p.vz = (Math.random() - 0.5) * 0.35;
    p.life = 0;
    p.maxLife = 0.46;
  }

  private spawnBulletHole(x: number, y: number, z: number, nx: number, ny: number, nz: number) {
    const mesh = this.bulletHoles[this.holeCursor];
    this.holeCursor = (this.holeCursor + 1) % this.bulletHoles.length;
    mesh.position.set(x + nx * 0.014, y + ny * 0.014, z + nz * 0.014);
    mesh.lookAt(x + nx * 2, y + ny * 2, z + nz * 2);
    mesh.visible = true;
  }

  private updateCasings(dt: number) {
    for (let i = 0; i < this.casingPool.length; i++) {
      const c = this.casingPool[i];
      if (!c.active) continue;
      c.life += dt;
      if (c.life >= 2.0) {
        c.active = false;
        c.mesh.visible = false;
        continue;
      }
      c.vy -= 14 * dt;
      c.mesh.position.x += c.vx * dt;
      c.mesh.position.y += c.vy * dt;
      c.mesh.position.z += c.vz * dt;
      c.mesh.rotation.x += c.rx * dt;
      c.mesh.rotation.y += c.ry * dt;
      if (c.mesh.position.y < 0.025) {
        c.mesh.position.y = 0.025;
        c.vy = -c.vy * 0.42;
        c.vx *= 0.65;
        c.vz *= 0.65;
        c.rx *= 0.5;
        c.ry *= 0.5;
      }
    }
  }

  private updateTracers(dt: number) {
    for (let i = 0; i < this.tracerPool.length; i++) {
      const t = this.tracerPool[i];
      if (!t.active) continue;
      t.life += dt;
      if (t.life >= t.maxLife) {
        t.active = false;
        t.line.visible = false;
      } else {
        t.mat.opacity = 0.82 * (1 - t.life / t.maxLife);
      }
    }
  }

  private updateSinglePool(pool: PooledParticle[], dt: number) {
    for (let i = 0; i < pool.length; i++) {
      const p = pool[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      const k = p.life / p.maxLife;
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      if (p.billboard) {
        p.mesh.quaternion.copy(this.camera.quaternion);
      }
      const sc = THREE.MathUtils.lerp(p.scaleStart, p.scaleEnd, k);
      p.mesh.scale.setScalar(sc);
      p.mat.opacity = p.baseOpacity * (1 - k);
    }
  }

  private updateParticlePools(dt: number) {
    this.updateSinglePool(this.sparkPool, dt);
    this.updateSinglePool(this.smokePool, dt);
    this.updateSinglePool(this.firePool, dt);
  }

  private updateRings(dt: number) {
    for (let i = 0; i < this.ringPool.length; i++) {
      const r = this.ringPool[i];
      if (!r.active) continue;
      r.life += dt;
      if (r.life >= r.maxLife) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const k = r.life / r.maxLife;
      const sc = 1 + k * 9.5;
      r.mesh.scale.set(sc, sc, 1);
      r.mat.opacity = (1 - k) * 0.82;
    }
  }

  private showHitMarker(kind: 'hit' | 'headshot' | 'kill') {
    this.hitMarker = kind;
    this.hitMarkerAlpha = 1;
    soundEngine.playHitMarker(kind);
  }

  private pushKillFeed(killer: string, victim: string, weapon: string, headshot: boolean, friendly: boolean) {
    this.killFeed.unshift({
      id: this.nextFeedId++,
      killer,
      victim,
      weapon,
      headshot,
      friendly,
      timestamp: performance.now(),
    });
    if (this.killFeed.length > 5) this.killFeed.pop();
  }

  private updateFeedback(dt: number) {
    this.hitMarkerAlpha = Math.max(0, this.hitMarkerAlpha - dt * 4.5);
    if (this.hitMarkerAlpha === 0) this.hitMarker = 'none';
    this.damageFlash = Math.max(0, this.damageFlash - dt * 2.2);

    for (let i = this.damageIndicators.length - 1; i >= 0; i--) {
      this.damageIndicators[i].alpha -= dt * 1.6;
      if (this.damageIndicators[i].alpha <= 0) this.damageIndicators.splice(i, 1);
    }

    if (this.elimBanner) {
      this.elimBanner.timer -= dt;
      if (this.elimBanner.timer <= 0) this.elimBanner = null;
    }
    if (this.waveBanner) {
      this.waveBanner.timer -= dt;
      if (this.waveBanner.timer <= 0) this.waveBanner = null;
    }
  }

  private emitHud() {
    const spec = WEAPONS[this.activeWeapon];
    const slot = this.ammo[this.activeWeapon];
    const hSpeed = Math.hypot(this.pvx, this.pvz);
    const spreadRad =
      (this.isAds ? spec.spreadAds : spec.spreadBase) +
      (hSpeed > 1.2 && !this.isAds ? spec.spreadMove : 0) +
      this.spreadBloom;
    const spreadPx = Math.round(spreadRad * 460 + (this.isAds ? 4 : 8));

    const minimapEntities: MinimapEntity[] = [];
    let enemiesAlive = 0;
    for (let i = 0; i < this.soldiers.length; i++) {
      const s = this.soldiers[i];
      if (!s.alive) continue;
      if (s.team === 'enemy') enemiesAlive++;
      minimapEntities.push({
        x: s.x,
        z: s.z,
        yaw: s.yaw,
        team: s.team,
        alive: true,
        firing: s.firingRecently > 0,
      });
    }
    if (this.mode === 'range') {
      for (let i = 0; i < this.map.rangeTargets.length; i++) {
        const t = this.map.rangeTargets[i];
        if (t.alive) minimapEntities.push({ x: t.x, z: t.z, team: 'target', alive: true });
      }
    }
    for (let i = 0; i < this.map.barrels.length; i++) {
      const b = this.map.barrels[i];
      if (b.alive) minimapEntities.push({ x: b.x, z: b.z, team: 'barrel', alive: true });
    }

    const nowMs = performance.now();
    const recentFeed = this.killFeed.filter((k) => nowMs - k.timestamp < 7500);

    this.onHud({
      phase: this.phase,
      mode: this.mode,
      pointerLocked: this.pointerLocked,
      fps: this.fps,
      frameMs: this.frameMs,
      cameraMode: this.cameraMode,
      health: Math.round(this.health),
      maxHealth: this.maxHealth,
      stamina: Math.round(this.stamina),
      isSprinting: this.isSprinting,
      isTacSprint: this.isTacSprint,
      isCrouching: this.isCrouching,
      isSliding: this.isSliding,
      isAds: this.isAds,
      isHoldingBreath: this.isHoldingBreath,
      activeWeapon: this.activeWeapon,
      ammoInMag: slot.mag,
      ammoReserve: slot.reserve,
      isReloading: this.isReloading,
      reloadProgress: this.isReloading ? Math.min(1, this.reloadTimer / spec.reloadTime) : 0,
      spreadPx,
      aimingAtEnemy: this.aimingAtEnemy,
      aimDistance: this.aimDistance,
      hitMarker: this.hitMarker,
      hitMarkerAlpha: this.hitMarkerAlpha,
      damageFlash: this.damageFlash,
      damageIndicators: this.damageIndicators.map((d) => ({ ...d })),
      eliminationBanner: this.elimBanner
        ? { text: this.elimBanner.text, sub: this.elimBanner.sub, headshot: this.elimBanner.headshot }
        : null,
      waveBanner: this.waveBanner ? this.waveBanner.text : null,
      killFeed: recentFeed,
      stats: { ...this.stats },
      targetKills: TDM_TARGET_KILLS,
      enemiesAlive,
      playerX: this.px,
      playerZ: this.pz,
      playerYaw: this.yaw,
      minimapEntities,
      mapHalfSize: this.map.halfSize,
      weaponAmmoSnapshot: {
        ar: { ...this.ammo.ar },
        sniper: { ...this.ammo.sniper },
        pistol: { ...this.ammo.pistol },
      },
    });
  }
}
