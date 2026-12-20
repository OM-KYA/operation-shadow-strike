import * as THREE from 'three';
import { AABB, MinimapRect } from './types';
import { TexturePack } from './textures';

export interface ExplosiveBarrel {
  id: number;
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  hp: number;
  alive: boolean;
  boxIndex: number;
}

export interface RangeTarget {
  id: number;
  group: THREE.Group;
  headMesh: THREE.Mesh;
  bodyMesh: THREE.Mesh;
  x: number;
  baseX: number;
  y: number;
  z: number;
  alive: boolean;
  respawnTimer: number;
  moveAmp: number;
  moveSpeed: number;
  phase: number;
  distanceLabel: number;
}

export interface MapData {
  halfSize: number;
  colliders: AABB[];
  minimapRects: MinimapRect[];
  playerSpawn: { x: number; y: number; z: number; yaw: number };
  allySpawns: { x: number; z: number }[];
  enemySpawns: { x: number; z: number }[];
  patrolPoints: { x: number; z: number }[];
  barrels: ExplosiveBarrel[];
  rangeTargets: RangeTarget[];
  rangePlayerSpawn: { x: number; y: number; z: number; yaw: number };
  dustPoints: THREE.Points;
}

export function buildBattlefield(scene: THREE.Scene, tex: TexturePack): MapData {
  const halfSize = 58;
  const colliders: AABB[] = [];
  const minimapRects: MinimapRect[] = [];
  const barrels: ExplosiveBarrel[] = [];
  const rangeTargets: RangeTarget[] = [];

  const root = new THREE.Group();
  scene.add(root);

  // Shared geometries for repeated details
  const contactGeo = new THREE.PlaneGeometry(1, 1);
  const contactMat = new THREE.MeshBasicMaterial({
    map: tex.contactShadowTex,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  });

  const addContactShadow = (x: number, z: number, sx: number, sz: number) => {
    const m = new THREE.Mesh(contactGeo, contactMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.028, z);
    m.scale.set(sx, sz, 1);
    root.add(m);
  };

  const addBox = (
    x: number, y: number, z: number,
    w: number, h: number, d: number,
    mat: THREE.Material,
    kind: AABB['kind'] = 'wall',
    addMinimap = true,
    castShadow = true
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    root.add(mesh);

    colliders.push({
      minX: x - w / 2,
      maxX: x + w / 2,
      minY: y - h / 2,
      maxY: y + h / 2,
      minZ: z - d / 2,
      maxZ: z + d / 2,
      kind,
    });

    if (addMinimap && (kind === 'building' || kind === 'container' || kind === 'barrier' || kind === 'vehicle' || kind === 'tower')) {
      minimapRects.push({ x, z, w, d, kind });
    }
    return mesh;
  };

  // Normal-mapped PBR World Materials
  const groundMat = new THREE.MeshStandardMaterial({
    map: tex.ground,
    normalMap: tex.groundNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.94,
    metalness: 0.02,
  });
  const roadMat = new THREE.MeshStandardMaterial({
    map: tex.asphalt,
    normalMap: tex.asphaltNormal,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughness: 0.88,
    metalness: 0.05,
  });
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xd6b75e });
  const wallMat = new THREE.MeshStandardMaterial({
    map: tex.buildingWall,
    normalMap: tex.buildingWallNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.9,
    metalness: 0.04,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    map: tex.concrete,
    normalMap: tex.concreteNormal,
    color: 0x7c7a74,
    roughness: 0.92,
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    map: tex.concrete,
    normalMap: tex.concreteNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.88,
    metalness: 0.05,
  });
  const sandbagMat = new THREE.MeshStandardMaterial({
    map: tex.sandbag,
    normalMap: tex.sandbagNormal,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughness: 0.96,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    map: tex.gunMetal,
    normalMap: tex.gunMetalNormal,
    roughness: 0.45,
    metalness: 0.78,
  });
  const crateMat = new THREE.MeshStandardMaterial({
    map: tex.crateWood,
    normalMap: tex.crateNormal,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughness: 0.86,
  });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3826, roughness: 0.95 });
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x425637, roughness: 0.88 });
  const foliageLightMat = new THREE.MeshStandardMaterial({ color: 0x556c44, roughness: 0.88 });

  const containerMats = {
    green: new THREE.MeshStandardMaterial({
      map: tex.containerGreen,
      normalMap: tex.containerNormal,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughness: 0.62,
      metalness: 0.42,
    }),
    rust: new THREE.MeshStandardMaterial({
      map: tex.containerRust,
      normalMap: tex.containerNormal,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughness: 0.68,
      metalness: 0.35,
    }),
    tan: new THREE.MeshStandardMaterial({
      map: tex.containerTan,
      normalMap: tex.containerNormal,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughness: 0.66,
      metalness: 0.32,
    }),
    blue: new THREE.MeshStandardMaterial({
      map: tex.containerBlue,
      normalMap: tex.containerNormal,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughness: 0.62,
      metalness: 0.42,
    }),
  };

  // --- GROUND ---
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(halfSize * 3.2, halfSize * 3.2), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  root.add(ground);

  // --- ROADS (Crossroad + Lane Markings) ---
  const ewRoad = new THREE.Mesh(new THREE.PlaneGeometry(halfSize * 2, 11), roadMat);
  ewRoad.rotation.x = -Math.PI / 2;
  ewRoad.position.set(0, 0.02, 2);
  ewRoad.receiveShadow = true;
  root.add(ewRoad);
  minimapRects.push({ x: 0, z: 2, w: halfSize * 2, d: 11, kind: 'road' });

  const nsRoad = new THREE.Mesh(new THREE.PlaneGeometry(10, halfSize * 2), roadMat);
  nsRoad.rotation.x = -Math.PI / 2;
  nsRoad.position.set(0, 0.022, 0);
  nsRoad.receiveShadow = true;
  root.add(nsRoad);
  minimapRects.push({ x: 0, z: 0, w: 10, d: halfSize * 2, kind: 'road' });

  const dashGeoEW = new THREE.PlaneGeometry(2.8, 0.22);
  const dashGeoNS = new THREE.PlaneGeometry(0.22, 2.8);
  for (let i = -halfSize + 6; i < halfSize - 4; i += 6) {
    if (Math.abs(i) >= 7) {
      const dashEW = new THREE.Mesh(dashGeoEW, lineMat);
      dashEW.rotation.x = -Math.PI / 2;
      dashEW.position.set(i, 0.03, 2);
      root.add(dashEW);
    }
    if (Math.abs(i - 2) >= 7) {
      const dashNS = new THREE.Mesh(dashGeoNS, lineMat);
      dashNS.rotation.x = -Math.PI / 2;
      dashNS.position.set(0, 0.03, i);
      root.add(dashNS);
    }
  }

  // --- PERIMETER WALLS & DISTANT DESERT RIDGES ---
  const wallH = 5.2;
  const wallT = 1.6;
  addBox(0, wallH / 2, -halfSize, halfSize * 2, wallH, wallT, concreteMat, 'wall', false, false);
  addBox(0, wallH / 2, halfSize, halfSize * 2, wallH, wallT, concreteMat, 'wall', false, false);
  addBox(-halfSize, wallH / 2, 0, wallT, wallH, halfSize * 2, concreteMat, 'wall', false, false);
  addBox(halfSize, wallH / 2, 0, wallT, wallH, halfSize * 2, concreteMat, 'wall', false, false);

  const hillMat = new THREE.MeshStandardMaterial({ color: 0x7b6a55, roughness: 1 });
  const hillPositions = [
    [-85, -85, 42, 18], [15, -92, 55, 22], [90, -70, 48, 20],
    [96, 15, 46, 17], [85, 90, 52, 21], [-20, 95, 60, 20],
    [-92, 72, 44, 19], [-96, -10, 50, 22],
  ];
  for (const [hx, hz, hr, hh] of hillPositions) {
    const hill = new THREE.Mesh(new THREE.ConeGeometry(hr, hh, 8), hillMat);
    hill.position.set(hx, hh / 2 - 2, hz);
    hill.rotation.y = Math.random() * Math.PI;
    root.add(hill);
  }

  // --- ABANDONED ENTERABLE BUILDINGS (4 corners) ---
  const buildRuin = (cx: number, cz: number, w: number, d: number, h: number, doorSide: 'S' | 'N' | 'E' | 'W') => {
    const t = 0.65;
    const doorW = 3.2;
    minimapRects.push({ x: cx, z: cz, w, d, kind: 'building' });
    addContactShadow(cx, cz, w + 2.4, d + 2.4);

    const floor = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, d), roofMat);
    floor.position.set(cx, 0.05, cz);
    floor.receiveShadow = true;
    root.add(floor);

    const buildWallWithDoor = (side: 'N' | 'S' | 'E' | 'W', hasDoor: boolean) => {
      const isNS = side === 'N' || side === 'S';
      const len = isNS ? w : d;
      const wx = side === 'W' ? cx - w / 2 : side === 'E' ? cx + w / 2 : cx;
      const wz = side === 'N' ? cz - d / 2 : side === 'S' ? cz + d / 2 : cz;

      if (!hasDoor) {
        const sillH = 1.25;
        const winH = 1.65;
        const topH = h - sillH - winH;
        const sideW = (len - 3.6) / 2;
        if (isNS) {
          addBox(wx, sillH / 2, wz, len, sillH, t, wallMat, 'building', false);
          addBox(wx, h - topH / 2, wz, len, topH, t, wallMat, 'building', false);
          addBox(wx - len / 2 + sideW / 2, sillH + winH / 2, wz, sideW, winH, t, wallMat, 'building', false);
          addBox(wx + len / 2 - sideW / 2, sillH + winH / 2, wz, sideW, winH, t, wallMat, 'building', false);
        } else {
          addBox(wx, sillH / 2, wz, t, sillH, len, wallMat, 'building', false);
          addBox(wx, h - topH / 2, wz, t, topH, len, wallMat, 'building', false);
          addBox(wx, sillH + winH / 2, wz - len / 2 + sideW / 2, t, winH, sideW, wallMat, 'building', false);
          addBox(wx, sillH + winH / 2, wz + len / 2 - sideW / 2, t, winH, sideW, wallMat, 'building', false);
        }
      } else {
        const sideW = (len - doorW) / 2;
        const lintelH = h - 2.65;
        if (isNS) {
          addBox(wx - len / 2 + sideW / 2, h / 2, wz, sideW, h, t, wallMat, 'building', false);
          addBox(wx + len / 2 - sideW / 2, h / 2, wz, sideW, h, t, wallMat, 'building', false);
          addBox(wx, h - lintelH / 2, wz, doorW, lintelH, t, wallMat, 'building', false);
        } else {
          addBox(wx, h / 2, wz - len / 2 + sideW / 2, t, h, sideW, wallMat, 'building', false);
          addBox(wx, h / 2, wz + len / 2 - sideW / 2, t, h, sideW, wallMat, 'building', false);
          addBox(wx, h - lintelH / 2, wz, t, lintelH, doorW, wallMat, 'building', false);
        }
      }
    };

    buildWallWithDoor('N', doorSide === 'N');
    buildWallWithDoor('S', doorSide === 'S');
    buildWallWithDoor('E', doorSide === 'E');
    buildWallWithDoor('W', doorSide === 'W');

    const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, 0.38, d + 0.35), roofMat);
    roof.position.set(cx, h + 0.19, cz);
    roof.castShadow = true;
    roof.receiveShadow = true;
    root.add(roof);

    addBox(cx - w * 0.22, 0.65, cz - d * 0.18, 1.3, 1.3, 1.3, crateMat, 'barrier', false);
  };

  buildRuin(-25, -20, 12, 10, 4.4, 'S');
  buildRuin(27, -21, 13, 10, 4.5, 'S');
  buildRuin(-26, 26, 12, 10, 4.4, 'N');
  buildRuin(26, 25, 11, 10, 4.3, 'W');

  // --- SHIPPING CONTAINERS (CQB Lanes with Corner Castings) ---
  const addContainer = (x: number, z: number, color: keyof typeof containerMats, rotated = false, stacked = false) => {
    const w = rotated ? 2.8 : 6.8;
    const d = rotated ? 6.8 : 2.8;
    addContactShadow(x, z, w + 1.6, d + 1.6);
    addBox(x, 1.45, z, w, 2.9, d, containerMats[color], 'container');
    if (stacked) {
      addBox(x + (rotated ? 0 : 0.2), 4.35, z, w, 2.9, d, containerMats.tan, 'container', false);
    }
  };

  addContainer(-13, 11, 'green', false, false);
  addContainer(13, 13, 'rust', true, false);
  addContainer(-12, -8, 'blue', true, false);
  addContainer(14, -9, 'tan', false, true);
  addContainer(-36, 4, 'rust', true, false);
  addContainer(37, 2, 'green', true, false);
  addContainer(0, 38, 'blue', false, false);
  addContainer(-18, 41, 'tan', false, false);
  addContainer(19, 40, 'green', false, false);

  // --- CONCRETE JERSEY BARRIERS & SANDBAGS ---
  const addBarrier = (x: number, z: number, w: number, d: number) => {
    addContactShadow(x, z, w + 0.8, d + 0.8);
    addBox(x, 0.65, z, w, 1.3, d, concreteMat, 'barrier');
  };
  addBarrier(-7.5, 2, 0.75, 4.2);
  addBarrier(7.5, 2, 0.75, 4.2);
  addBarrier(-2.5, -13, 4.0, 0.75);
  addBarrier(2.5, 18, 4.0, 0.75);
  addBarrier(-21, 13, 3.6, 0.75);
  addBarrier(22, -4, 0.75, 3.8);
  addBarrier(-40, -14, 4.0, 0.75);
  addBarrier(42, 16, 4.0, 0.75);

  const addSandbagWall = (x: number, z: number, horizontal: boolean) => {
    const w = horizontal ? 3.8 : 1.05;
    const d = horizontal ? 1.05 : 3.8;
    addContactShadow(x, z, w + 0.9, d + 0.9);
    addBox(x, 0.55, z, w, 1.1, d, sandbagMat, 'barrier');
    addBox(x, 1.05, z, w * 0.92, 0.35, d * 0.85, sandbagMat, 'barrier', false);
  };
  addSandbagWall(-8, 22, true);
  addSandbagWall(9, -18, true);
  addSandbagWall(-33, 14, false);
  addSandbagWall(34, -14, false);

  // --- DESTROYED ARMORED MRAP / HUMVEE WRECKS ---
  const addDestroyedVehicle = (x: number, z: number, yaw = 0) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = yaw;
    const armorTanMat = new THREE.MeshStandardMaterial({
      map: tex.corduraCoyote,
      normalMap: tex.concreteNormal,
      color: 0x70634d,
      roughness: 0.82,
      metalness: 0.35,
    });
    const burntMat = new THREE.MeshStandardMaterial({ color: 0x2c2f34, roughness: 0.88, metalness: 0.52 });
    const glassCracked = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.25, metalness: 0.85 });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.92 });

    // Lower armored hull + V-hull undercarriage
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.55, 1.02, 5.3), armorTanMat);
    hull.position.set(0, 1.02, 0);
    hull.castShadow = true;
    hull.receiveShadow = true;
    g.add(hull);

    // Engine hood + front bullbar
    const hood = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.52, 1.65), burntMat);
    hood.position.set(0, 1.56, -1.75);
    hood.rotation.x = 0.08;
    hood.castShadow = true;
    g.add(hood);

    const bullbar = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.65, 0.18), burntMat);
    bullbar.position.set(0, 0.95, -2.72);
    g.add(bullbar);

    // Armored crew cabin + sloped ballistic windshield + roof gunner turret ring
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.98, 2.55), armorTanMat);
    cab.position.set(0, 1.98, 0.25);
    cab.castShadow = true;
    g.add(cab);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.62, 0.12), glassCracked);
    windshield.position.set(0, 2.02, -1.04);
    windshield.rotation.x = -0.35;
    g.add(windshield);

    const turretShield = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.45, 8, 1, true), armorTanMat);
    turretShield.position.set(0, 2.68, 0.15);
    g.add(turretShield);

    // Heavy off-road tires + hubs
    for (const wx of [-1.28, 1.28]) {
      for (const wz of [-1.75, 1.65]) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.44, 14), wheelMat);
        w.rotation.z = Math.PI / 2;
        w.position.set(wx, 0.58, wz);
        w.castShadow = true;
        g.add(w);

        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.46, 10), burntMat);
        hub.rotation.z = Math.PI / 2;
        hub.position.set(wx, 0.58, wz);
        g.add(hub);
      }
    }
    root.add(g);

    const isEW = Math.abs(Math.sin(yaw)) > 0.6;
    const cw = isEW ? 5.3 : 2.7;
    const cd = isEW ? 2.7 : 5.3;
    addContactShadow(x, z, cw + 1.6, cd + 1.6);
    colliders.push({
      minX: x - cw / 2, maxX: x + cw / 2,
      minY: 0, maxY: 2.55,
      minZ: z - cd / 2, maxZ: z + cd / 2,
      kind: 'vehicle',
    });
    minimapRects.push({ x, z, w: cw, d: cd, kind: 'vehicle' });
  };

  addDestroyedVehicle(-1.8, 2.4, Math.PI / 2 + 0.14);
  addDestroyedVehicle(24, 5, 0.12);

  // --- 2 CLIMBABLE WATCHTOWERS ---
  const addWatchtower = (x: number, z: number) => {
    const deckY = 4.0;
    const size = 4.6;
    minimapRects.push({ x, z, w: size, d: size, kind: 'tower' });
    addContactShadow(x, z, size + 1.8, size + 1.8);

    for (const lx of [-size / 2 + 0.25, size / 2 - 0.25]) {
      for (const lz of [-size / 2 + 0.25, size / 2 - 0.25]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.32, deckY + 2.7, 0.32), metalMat);
        leg.position.set(x + lx, (deckY + 2.7) / 2, z + lz);
        leg.castShadow = true;
        root.add(leg);
      }
    }

    addBox(x, deckY - 0.15, z, size, 0.3, size, crateMat, 'tower', false);

    const railH = 1.05;
    addBox(x, deckY + railH / 2, z - size / 2 + 0.14, size, railH, 0.22, metalMat, 'tower', false);
    addBox(x - size / 2 + 0.14, deckY + railH / 2, z, 0.22, railH, size, metalMat, 'tower', false);
    addBox(x + size / 2 - 0.14, deckY + railH / 2, z, 0.22, railH, size, metalMat, 'tower', false);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(size + 0.6, 0.25, size + 0.6), roofMat);
    roof.position.set(x, deckY + 2.8, z);
    roof.castShadow = true;
    root.add(roof);

    const rampLen = 7.4;
    const rampW = 2.0;
    const rampAngle = Math.atan2(deckY, rampLen);
    const rampMesh = new THREE.Mesh(new THREE.BoxGeometry(rampW, 0.2, Math.hypot(rampLen, deckY)), crateMat);
    rampMesh.position.set(x, deckY / 2, z + size / 2 + rampLen / 2);
    rampMesh.rotation.x = rampAngle;
    rampMesh.castShadow = true;
    rampMesh.receiveShadow = true;
    root.add(rampMesh);

    colliders.push({
      minX: x - rampW / 2,
      maxX: x + rampW / 2,
      minY: 0,
      maxY: deckY,
      minZ: z + size / 2,
      maxZ: z + size / 2 + rampLen,
      isRamp: true,
      rampAxis: 'z',
      rampDir: -1,
      kind: 'tower',
    });
  };

  addWatchtower(-43, -34);
  addWatchtower(43, -34);

  // --- EXPLOSIVE RED FUEL BARRELS ---
  const barrelMat = new THREE.MeshStandardMaterial({ color: 0xc92a2a, roughness: 0.42, metalness: 0.48 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.55 });
  const barrelBodyGeo = new THREE.CylinderGeometry(0.46, 0.46, 1.32, 14);
  const barrelStripeGeo = new THREE.CylinderGeometry(0.472, 0.472, 0.18, 14);
  const barrelCoords = [
    [-6.5, 4.5], [7.5, -1.0], [16.5, 10], [-16.5, -6], [20, 2.5],
    [-20, 18], [28, -14], [-32, -12], [0, -16], [10, 22],
  ];
  barrelCoords.forEach(([bx, bz], idx) => {
    addContactShadow(bx, bz, 1.4, 1.4);
    const g = new THREE.Group();
    g.position.set(bx, 0, bz);
    const body = new THREE.Mesh(barrelBodyGeo, barrelMat);
    body.position.y = 0.66;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);
    const stripe = new THREE.Mesh(barrelStripeGeo, stripeMat);
    stripe.position.y = 0.85;
    g.add(stripe);
    root.add(g);

    const boxIndex = colliders.length;
    colliders.push({
      minX: bx - 0.5, maxX: bx + 0.5,
      minY: 0, maxY: 1.32,
      minZ: bz - 0.5, maxZ: bz + 0.5,
      kind: 'barrel',
    });
    barrels.push({ id: idx, mesh: g, x: bx, y: 0.66, z: bz, hp: 40, alive: true, boxIndex });
  });

  // --- MILITARY CRATE CLUSTERS ---
  const cratePositions = [
    [-19, -2], [19, 17], [-6, 30], [8, -28], [-39, 26], [42, -2], [0, -25],
  ];
  for (const [cx, cz] of cratePositions) {
    addContactShadow(cx + 0.5, cz + 0.1, 3.2, 2.2);
    addBox(cx, 0.65, cz, 1.3, 1.3, 1.3, crateMat, 'barrier', false);
    addBox(cx + 1.35, 0.55, cz + 0.2, 1.1, 1.1, 1.1, crateMat, 'barrier', false);
    addBox(cx + 0.4, 1.75, cz + 0.1, 0.95, 0.95, 0.95, crateMat, 'barrier', false);
  }

  // --- DESERT OLIVE TREES & LIGHT POLES ---
  const addTree = (x: number, z: number, scale = 1) => {
    addContactShadow(x, z, 3.6 * scale, 3.6 * scale);
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28 * scale, 0.42 * scale, 3.6 * scale, 7), trunkMat);
    trunk.position.y = 1.8 * scale;
    trunk.castShadow = true;
    g.add(trunk);

    const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.1 * scale, 0), foliageMat);
    c1.position.set(0, 4.2 * scale, 0);
    c1.scale.y = 0.85;
    c1.castShadow = true;
    g.add(c1);

    const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4 * scale, 0), foliageLightMat);
    c2.position.set(0.9 * scale, 5.1 * scale, 0.5 * scale);
    c2.castShadow = true;
    g.add(c2);
    root.add(g);

    colliders.push({
      minX: x - 0.55 * scale, maxX: x + 0.55 * scale,
      minY: 0, maxY: 3.6 * scale,
      minZ: z - 0.55 * scale, maxZ: z + 0.55 * scale,
      kind: 'tree',
    });
  };

  const treeCoords: [number, number, number][] = [
    [-46, 12, 1.1], [-48, -12, 1.0], [-42, 42, 1.2], [-28, -42, 1.05],
    [32, -44, 1.15], [48, -16, 1.05], [49, 14, 1.2], [44, 41, 1.1],
    [-12, -32, 0.9], [14, 30, 0.95], [-36, -24, 0.9], [36, 32, 0.95],
  ];
  for (const [tx, tz, ts] of treeCoords) addTree(tx, tz, ts);

  const poleMat = new THREE.MeshStandardMaterial({ color: 0x3b4048, metalness: 0.75, roughness: 0.45 });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4 });
  for (const [px, pz] of [[-18, -4.5], [18, -4.5], [-18, 8.5], [18, 8.5]]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 7.2, 6), poleMat);
    pole.position.set(px, 3.6, pz);
    pole.castShadow = true;
    root.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 1.2), poleMat);
    arm.position.set(px, 7.1, pz > 0 ? pz - 0.5 : pz + 0.5);
    root.add(arm);
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.45), lampMat);
    bulb.position.set(px, 7.0, pz > 0 ? pz - 0.85 : pz + 0.85);
    root.add(bulb);
  }

  // --- DEDICATED SHOOTING RANGE (North Yard: z = -42 to -54) ---
  const rangeFloor = new THREE.Mesh(new THREE.PlaneGeometry(36, 18), concreteMat);
  rangeFloor.rotation.x = -Math.PI / 2;
  rangeFloor.position.set(0, 0.03, -46);
  rangeFloor.receiveShadow = true;
  root.add(rangeFloor);
  minimapRects.push({ x: 0, z: -46, w: 36, d: 18, kind: 'range' });

  addBox(0, 0.55, -36, 16, 1.1, 1.0, concreteMat, 'barrier', false);

  const targetMat = new THREE.MeshStandardMaterial({ map: tex.targetBullseye, roughness: 0.72 });
  const targetHeadMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.6 });
  const targetSpecs = [
    { x: -11, z: -46, amp: 0, speed: 0, dist: 15 },
    { x: -5.5, z: -46, amp: 0, speed: 0, dist: 15 },
    { x: 0, z: -48, amp: 4.5, speed: 1.15, dist: 20 },
    { x: 6.5, z: -50, amp: 3.5, speed: 1.55, dist: 25 },
    { x: 12, z: -52, amp: 0, speed: 0, dist: 30 },
    { x: -9, z: -54, amp: 6.0, speed: 1.9, dist: 35 },
    { x: 4, z: -54, amp: 0, speed: 0, dist: 35 },
  ];
  targetSpecs.forEach((spec, idx) => {
    const group = new THREE.Group();
    group.position.set(spec.x, 0, spec.z);

    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.4, 0.14), metalMat);
    post.position.y = 0.7;
    group.add(post);

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.1, 0.12), targetMat);
    body.position.y = 1.45;
    body.castShadow = true;
    group.add(body);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.14), targetHeadMat);
    head.position.y = 2.22;
    head.castShadow = true;
    group.add(head);

    root.add(group);
    rangeTargets.push({
      id: idx,
      group,
      headMesh: head,
      bodyMesh: body,
      x: spec.x,
      baseX: spec.x,
      y: 1.45,
      z: spec.z,
      alive: true,
      respawnTimer: 0,
      moveAmp: spec.amp,
      moveSpeed: spec.speed,
      phase: idx * 1.1,
      distanceLabel: spec.dist,
    });
  });

  // --- ATMOSPHERIC DUST MOTES ---
  const dustCount = 220;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * halfSize * 1.9;
    dustPos[i * 3 + 1] = 0.6 + Math.random() * 14;
    dustPos[i * 3 + 2] = (Math.random() - 0.5) * halfSize * 1.9;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xe7d9be,
    size: 0.17,
    transparent: true,
    opacity: 0.4,
    depthWrite: false,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  scene.add(dustPoints);

  // --- STRATEGIC SPAWN & PATROL POINTS ---
  const playerSpawn = { x: -4, y: 0, z: 32, yaw: 0 };
  const rangePlayerSpawn = { x: 0, y: 0, z: -32, yaw: 0 };

  const allySpawns = [
    { x: -11, z: 31 },
    { x: 6, z: 31 },
    { x: -24, z: 36 },
    { x: 18, z: 33 },
  ];

  const enemySpawns = [
    { x: -8, z: -26 },
    { x: 10, z: -24 },
    { x: -28, z: -10 },
    { x: 30, z: -10 },
    { x: 0, z: -29 },
    { x: 38, z: 22 },
    { x: -40, z: 18 },
    { x: 20, z: 14 },
  ];

  const patrolPoints = [
    { x: -16, z: 2 }, { x: 16, z: 2 }, { x: 0, z: 12 }, { x: 0, z: -10 },
    { x: -24, z: -12 }, { x: 24, z: -12 }, { x: -22, z: 16 }, { x: 22, z: 16 },
    { x: -34, z: 2 }, { x: 34, z: 2 }, { x: -10, z: -22 }, { x: 12, z: -22 },
  ];

  return {
    halfSize,
    colliders,
    minimapRects,
    playerSpawn,
    allySpawns,
    enemySpawns,
    patrolPoints,
    barrels,
    rangeTargets,
    rangePlayerSpawn,
    dustPoints,
  };
}
