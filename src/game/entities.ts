import * as THREE from 'three';
import { TexturePack } from './textures';

export type OperatorTeam = 'enemy' | 'ally' | 'player';

export interface SoldierRig {
  group: THREE.Group;
  pelvisGroup: THREE.Group;
  torsoGroup: THREE.Group;
  head: THREE.Group;
  leftLeg: THREE.Group;
  leftShin: THREE.Group;
  rightLeg: THREE.Group;
  rightShin: THREE.Group;
  gunPivot: THREE.Group;
  weaponMeshGroup: THREE.Group;
  muzzleFlash: THREE.Group;
  contactShadow: THREE.Mesh;
  hpBarBg: THREE.Mesh;
  hpBarFill: THREE.Mesh;
  flashableMeshes: THREE.Mesh[];
  originalMaterials: Map<THREE.Mesh, THREE.Material>;
  hitFlashMat: THREE.Material;
}

export interface FirstPersonBodyRig {
  group: THREE.Group;
  leftLeg: THREE.Group;
  leftShin: THREE.Group;
  rightLeg: THREE.Group;
  rightShin: THREE.Group;
  beltMesh: THREE.Mesh;
}

interface OperatorCache {
  geos: Record<string, THREE.BufferGeometry>;
  mats: {
    enemySuit: THREE.MeshStandardMaterial;
    allySuit: THREE.MeshStandardMaterial;
    playerSuit: THREE.MeshStandardMaterial;
    enemyVest: THREE.MeshStandardMaterial;
    allyVest: THREE.MeshStandardMaterial;
    enemyHelmet: THREE.MeshStandardMaterial;
    allyHelmet: THREE.MeshStandardMaterial;
    enemyAccent: THREE.MeshStandardMaterial;
    allyAccent: THREE.MeshStandardMaterial;
    gearDark: THREE.MeshStandardMaterial;
    bootLeather: THREE.MeshStandardMaterial;
    skin: THREE.MeshStandardMaterial;
    balaclavaEnemy: THREE.MeshStandardMaterial;
    balaclavaAlly: THREE.MeshStandardMaterial;
    glassesDark: THREE.MeshStandardMaterial;
    glassesAmber: THREE.MeshStandardMaterial;
    nvgLens: THREE.MeshBasicMaterial;
    chemlightGreen: THREE.MeshBasicMaterial;
    chemlightRed: THREE.MeshBasicMaterial;
    gunMetal: THREE.MeshStandardMaterial;
    gunFde: THREE.MeshStandardMaterial;
    muzzleFlash: THREE.MeshBasicMaterial;
    contactShadow: THREE.MeshBasicMaterial;
    hitFlash: THREE.MeshStandardMaterial;
    hpBg: THREE.MeshBasicMaterial;
    hpEnemy: THREE.MeshBasicMaterial;
    hpAlly: THREE.MeshBasicMaterial;
  };
}

let cachedAssets: { tex: TexturePack; cache: OperatorCache } | null = null;

function getOperatorCache(tex: TexturePack): OperatorCache {
  if (cachedAssets && cachedAssets.tex === tex) return cachedAssets.cache;

  const geos: Record<string, THREE.BufferGeometry> = {
    contactQuad: new THREE.PlaneGeometry(1.35, 1.35),
    thigh: new THREE.CapsuleGeometry(0.108, 0.27, 6, 12),
    cargoPocket: new THREE.BoxGeometry(0.055, 0.16, 0.14),
    holster: new THREE.BoxGeometry(0.072, 0.19, 0.115),
    holsterStrap: new THREE.BoxGeometry(0.24, 0.032, 0.24),
    kneePadCap: new THREE.BoxGeometry(0.125, 0.115, 0.055),
    shin: new THREE.CapsuleGeometry(0.088, 0.25, 6, 12),
    bootShaft: new THREE.CylinderGeometry(0.082, 0.088, 0.14, 10),
    bootFoot: new THREE.BoxGeometry(0.145, 0.095, 0.27),
    bootSole: new THREE.BoxGeometry(0.155, 0.032, 0.285),
    bootToe: new THREE.SphereGeometry(0.074, 10, 8),
    pelvis: new THREE.CylinderGeometry(0.2, 0.185, 0.18, 12),
    warBelt: new THREE.CylinderGeometry(0.222, 0.218, 0.085, 14),
    beltBuckle: new THREE.BoxGeometry(0.07, 0.055, 0.03),
    dumpPouch: new THREE.BoxGeometry(0.11, 0.15, 0.075),
    chest: new THREE.CylinderGeometry(0.235, 0.195, 0.54, 14),
    plateFront: new THREE.BoxGeometry(0.36, 0.39, 0.075),
    plateBevel: new THREE.BoxGeometry(0.28, 0.07, 0.072),
    plateBack: new THREE.BoxGeometry(0.35, 0.39, 0.07),
    cummerbund: new THREE.BoxGeometry(0.47, 0.15, 0.28),
    shoulderStrap: new THREE.BoxGeometry(0.075, 0.14, 0.26),
    magPouch: new THREE.BoxGeometry(0.092, 0.15, 0.055),
    magTop: new THREE.BoxGeometry(0.076, 0.045, 0.038),
    adminPouch: new THREE.BoxGeometry(0.19, 0.09, 0.035),
    iffPatch: new THREE.BoxGeometry(0.12, 0.048, 0.012),
    chemlight: new THREE.CylinderGeometry(0.008, 0.008, 0.11, 6),
    radio: new THREE.BoxGeometry(0.072, 0.16, 0.048),
    antenna: new THREE.CylinderGeometry(0.004, 0.007, 0.36, 6),
    packMain: new THREE.BoxGeometry(0.3, 0.37, 0.145),
    packPocket: new THREE.BoxGeometry(0.25, 0.18, 0.06),
    deltoid: new THREE.SphereGeometry(0.105, 10, 8),
    armPatch: new THREE.BoxGeometry(0.016, 0.065, 0.085),
    neck: new THREE.CylinderGeometry(0.078, 0.092, 0.12, 10),
    skull: new THREE.SphereGeometry(0.138, 14, 12),
    brow: new THREE.BoxGeometry(0.19, 0.036, 0.06),
    mask: new THREE.CylinderGeometry(0.128, 0.112, 0.15, 12),
    glassesFrame: new THREE.BoxGeometry(0.215, 0.052, 0.05),
    glassesSide: new THREE.BoxGeometry(0.02, 0.028, 0.13),
    helmetDome: new THREE.SphereGeometry(0.162, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.54),
    helmetRail: new THREE.BoxGeometry(0.022, 0.028, 0.16),
    helmetVelcro: new THREE.BoxGeometry(0.012, 0.05, 0.09),
    nvgShroud: new THREE.BoxGeometry(0.068, 0.068, 0.032),
    nvgArm: new THREE.BoxGeometry(0.032, 0.065, 0.045),
    nvgBridge: new THREE.BoxGeometry(0.155, 0.024, 0.03),
    nvgTube: new THREE.CylinderGeometry(0.022, 0.024, 0.088, 10),
    nvgGlass: new THREE.CircleGeometry(0.02, 10),
    batteryPack: new THREE.BoxGeometry(0.095, 0.068, 0.042),
    earMuff: new THREE.CylinderGeometry(0.052, 0.052, 0.042, 12),
    boomMic: new THREE.BoxGeometry(0.01, 0.01, 0.11),
    upperArm: new THREE.CapsuleGeometry(0.064, 0.19, 6, 10),
    elbowPad: new THREE.BoxGeometry(0.078, 0.078, 0.048),
    forearm: new THREE.CapsuleGeometry(0.056, 0.19, 6, 10),
    hand: new THREE.BoxGeometry(0.062, 0.068, 0.086),
    rec: new THREE.BoxGeometry(0.056, 0.086, 0.34),
    handguard: new THREE.BoxGeometry(0.048, 0.056, 0.28),
    barrel: new THREE.CylinderGeometry(0.013, 0.015, 0.26, 8),
    suppressor: new THREE.CylinderGeometry(0.02, 0.02, 0.14, 10),
    mag: new THREE.BoxGeometry(0.034, 0.155, 0.065),
    stock: new THREE.BoxGeometry(0.048, 0.095, 0.21),
    optic: new THREE.BoxGeometry(0.046, 0.046, 0.082),
    peq: new THREE.BoxGeometry(0.04, 0.022, 0.075),
    vfg: new THREE.CylinderGeometry(0.014, 0.015, 0.085, 8),
    flashPlane: new THREE.PlaneGeometry(0.42, 0.42),
    hpBg: new THREE.PlaneGeometry(0.76, 0.082),
    hpFill: new THREE.PlaneGeometry(0.72, 0.05),
  };

  const mats = {
    enemySuit: new THREE.MeshStandardMaterial({
      map: tex.camoEnemy,
      normalMap: tex.fabricNormal,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.86,
      metalness: 0.04,
    }),
    allySuit: new THREE.MeshStandardMaterial({
      map: tex.camoAlly,
      normalMap: tex.fabricNormal,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.86,
      metalness: 0.04,
    }),
    playerSuit: new THREE.MeshStandardMaterial({
      map: tex.camoPlayer,
      normalMap: tex.fabricNormal,
      normalScale: new THREE.Vector2(0.5, 0.5),
      roughness: 0.85,
      metalness: 0.04,
    }),
    enemyVest: new THREE.MeshStandardMaterial({
      map: tex.corduraBlack,
      normalMap: tex.fabricNormal,
      normalScale: new THREE.Vector2(0.55, 0.55),
      color: 0xffffff,
      roughness: 0.78,
      metalness: 0.1,
    }),
    allyVest: new THREE.MeshStandardMaterial({
      map: tex.corduraCoyote,
      normalMap: tex.fabricNormal,
      normalScale: new THREE.Vector2(0.55, 0.55),
      color: 0xffffff,
      roughness: 0.78,
      metalness: 0.08,
    }),
    enemyHelmet: new THREE.MeshStandardMaterial({
      color: 0x22252a,
      normalMap: tex.polymerNormal,
      normalScale: new THREE.Vector2(0.25, 0.25),
      roughness: 0.52,
      metalness: 0.24,
    }),
    allyHelmet: new THREE.MeshStandardMaterial({
      color: 0x6b624b,
      normalMap: tex.polymerNormal,
      normalScale: new THREE.Vector2(0.25, 0.25),
      roughness: 0.56,
      metalness: 0.18,
    }),
    enemyAccent: new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      roughness: 0.55,
      metalness: 0.15,
    }),
    allyAccent: new THREE.MeshStandardMaterial({
      color: 0x2563eb,
      roughness: 0.55,
      metalness: 0.15,
    }),
    gearDark: new THREE.MeshStandardMaterial({
      map: tex.polymerGrip,
      normalMap: tex.polymerNormal,
      normalScale: new THREE.Vector2(0.35, 0.35),
      color: 0x242830,
      roughness: 0.62,
      metalness: 0.28,
    }),
    bootLeather: new THREE.MeshStandardMaterial({
      map: tex.corduraBlack,
      color: 0x2b2622,
      roughness: 0.82,
      metalness: 0.08,
    }),
    skin: new THREE.MeshStandardMaterial({
      map: tex.skinTone,
      roughness: 0.76,
      metalness: 0.02,
    }),
    balaclavaEnemy: new THREE.MeshStandardMaterial({
      map: tex.corduraBlack,
      normalMap: tex.fabricNormal,
      color: 0x1c1e22,
      roughness: 0.92,
    }),
    balaclavaAlly: new THREE.MeshStandardMaterial({
      map: tex.corduraCoyote,
      normalMap: tex.fabricNormal,
      color: 0x5c5343,
      roughness: 0.92,
    }),
    glassesDark: new THREE.MeshStandardMaterial({
      color: 0x11161d,
      roughness: 0.1,
      metalness: 0.92,
    }),
    glassesAmber: new THREE.MeshStandardMaterial({
      color: 0x3b2a14,
      roughness: 0.12,
      metalness: 0.88,
    }),
    nvgLens: new THREE.MeshBasicMaterial({ color: 0x10b981 }),
    chemlightGreen: new THREE.MeshBasicMaterial({ color: 0x4ade80 }),
    chemlightRed: new THREE.MeshBasicMaterial({ color: 0xf87171 }),
    gunMetal: new THREE.MeshStandardMaterial({
      map: tex.gunMetal,
      normalMap: tex.gunMetalNormal,
      roughnessMap: tex.gunMetalRoughness,
      metalness: 0.84,
      roughness: 0.3,
    }),
    gunFde: new THREE.MeshStandardMaterial({
      map: tex.polymerGrip,
      normalMap: tex.polymerNormal,
      color: 0x8f7a58,
      metalness: 0.16,
      roughness: 0.68,
    }),
    muzzleFlash: new THREE.MeshBasicMaterial({
      map: tex.muzzleFlashTex,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    contactShadow: new THREE.MeshBasicMaterial({
      map: tex.contactShadowTex,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    }),
    hitFlash: new THREE.MeshStandardMaterial({
      color: 0xfff1e6,
      emissive: 0xffedd5,
      emissiveIntensity: 0.55,
      roughness: 0.5,
    }),
    hpBg: new THREE.MeshBasicMaterial({ color: 0x090d14, side: THREE.DoubleSide }),
    hpEnemy: new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide }),
    hpAlly: new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide }),
  };

  cachedAssets = { tex, cache: { geos, mats } };
  return cachedAssets.cache;
}

/**
 * Builds an articulated, realistic modern Special Forces operator rig:
 * - Crye combat uniform + AirFlex knee/elbow pads + sculpted boots + drop-leg holster
 * - JPC 2.0 Plate Carrier, STANAG shingle pouches, PRC-152 radio + whip antenna, chemlights, assault pack
 * - Ops-Core FAST high-cut helmet, Peltor ComTac headset + boom mic, flipped-up GPNVG-18 panoramic NVGs, ballistic eyewear
 * - Shared GPU geometries & zero-allocation hit-flash swapping for 120+ FPS combat
 */
export function createSoldierRig(team: OperatorTeam, tex: TexturePack): SoldierRig {
  const { geos, mats } = getOperatorCache(tex);
  const group = new THREE.Group();
  const isEnemy = team === 'enemy';

  const suitMat = team === 'player' ? mats.playerSuit : isEnemy ? mats.enemySuit : mats.allySuit;
  const vestMat = isEnemy ? mats.enemyVest : mats.allyVest;
  const helmetMat = isEnemy ? mats.enemyHelmet : mats.allyHelmet;
  const accentMat = isEnemy ? mats.enemyAccent : mats.allyAccent;
  const balaclavaMat = isEnemy ? mats.balaclavaEnemy : mats.balaclavaAlly;
  const glassesMat = isEnemy ? mats.glassesDark : mats.glassesAmber;

  const flashableMeshes: THREE.Mesh[] = [];
  const registerFlashable = (m: THREE.Mesh) => {
    flashableMeshes.push(m);
    return m;
  };

  // Ground contact AO shadow
  const contactShadow = new THREE.Mesh(geos.contactQuad, mats.contactShadow);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.025;
  group.add(contactShadow);

  // Pelvis / Hips root so crouch & death collapse drop the whole body naturally
  const pelvisGroup = new THREE.Group();
  pelvisGroup.position.set(0, 0.9, 0);
  group.add(pelvisGroup);

  const buildLeg = (side: -1 | 1): { hip: THREE.Group; knee: THREE.Group } => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.138, -0.02, 0);
    pelvisGroup.add(hip);

    const thigh = registerFlashable(new THREE.Mesh(geos.thigh, suitMat));
    thigh.position.set(0, -0.2, 0);
    thigh.castShadow = true;
    hip.add(thigh);

    if (side === 1) {
      // Safariland drop-leg holster + leg strap on right thigh
      const strap = new THREE.Mesh(geos.holsterStrap, mats.gearDark);
      strap.position.set(0, -0.18, 0);
      hip.add(strap);
      const holster = new THREE.Mesh(geos.holster, mats.gearDark);
      holster.position.set(0.115, -0.18, -0.01);
      hip.add(holster);
    } else {
      // Cargo pocket on left thigh
      const pocket = new THREE.Mesh(geos.cargoPocket, suitMat);
      pocket.position.set(-0.105, -0.19, 0);
      hip.add(pocket);
    }

    const knee = new THREE.Group();
    knee.position.set(0, -0.43, 0);
    hip.add(knee);

    // Crye AirFlex contoured knee pad
    const kneePad = new THREE.Mesh(geos.kneePadCap, mats.gearDark);
    kneePad.position.set(0, 0.01, -0.095);
    knee.add(kneePad);

    const shin = registerFlashable(new THREE.Mesh(geos.shin, suitMat));
    shin.position.set(0, -0.2, 0);
    shin.castShadow = true;
    knee.add(shin);

    // Sculpted tactical boot (ankle shaft + foot + tread sole + rounded toe)
    const bootShaft = new THREE.Mesh(geos.bootShaft, mats.bootLeather);
    bootShaft.position.set(0, -0.34, 0);
    knee.add(bootShaft);

    const bootFoot = new THREE.Mesh(geos.bootFoot, mats.bootLeather);
    bootFoot.position.set(0, -0.4, -0.055);
    bootFoot.castShadow = true;
    knee.add(bootFoot);

    const bootToe = new THREE.Mesh(geos.bootToe, mats.gearDark);
    bootToe.scale.set(0.95, 0.62, 1.05);
    bootToe.position.set(0, -0.405, -0.165);
    knee.add(bootToe);

    const bootSole = new THREE.Mesh(geos.bootSole, mats.gearDark);
    bootSole.position.set(0, -0.438, -0.055);
    knee.add(bootSole);

    return { hip, knee };
  };

  const legL = buildLeg(-1);
  const legR = buildLeg(1);

  // Pelvis + MOLLE War Belt
  const pelvis = registerFlashable(new THREE.Mesh(geos.pelvis, suitMat));
  pelvis.scale.set(1.16, 1, 0.76);
  pelvis.castShadow = true;
  pelvisGroup.add(pelvis);

  const warBelt = new THREE.Mesh(geos.warBelt, vestMat);
  warBelt.scale.set(1.18, 1, 0.8);
  warBelt.position.set(0, 0.045, 0);
  pelvisGroup.add(warBelt);

  const buckle = new THREE.Mesh(geos.beltBuckle, mats.gearDark);
  buckle.position.set(0, 0.045, -0.18);
  pelvisGroup.add(buckle);

  const dumpPouch = new THREE.Mesh(geos.dumpPouch, vestMat);
  dumpPouch.position.set(-0.14, -0.02, 0.17);
  pelvisGroup.add(dumpPouch);

  // Torso / Spine Group
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.06, 0);
  pelvisGroup.add(torsoGroup);

  const chest = registerFlashable(new THREE.Mesh(geos.chest, suitMat));
  chest.scale.set(1.15, 1, 0.74);
  chest.position.set(0, 0.28, 0);
  chest.castShadow = true;
  torsoGroup.add(chest);

  // JPC 2.0 Ballistic Plate Carrier
  const cummerbund = new THREE.Mesh(geos.cummerbund, vestMat);
  cummerbund.position.set(0, 0.2, 0);
  torsoGroup.add(cummerbund);

  const plateFront = registerFlashable(new THREE.Mesh(geos.plateFront, vestMat));
  plateFront.position.set(0, 0.3, -0.148);
  plateFront.castShadow = true;
  torsoGroup.add(plateFront);

  const plateBevel = new THREE.Mesh(geos.plateBevel, vestMat);
  plateBevel.position.set(0, 0.51, -0.142);
  torsoGroup.add(plateBevel);

  const plateBack = new THREE.Mesh(geos.plateBack, vestMat);
  plateBack.position.set(0, 0.31, 0.148);
  torsoGroup.add(plateBack);

  for (const sx of [-0.135, 0.135]) {
    const strap = new THREE.Mesh(geos.shoulderStrap, vestMat);
    strap.position.set(sx, 0.53, 0);
    torsoGroup.add(strap);
  }

  // Chest Admin Pouch + Tactical IFF Callsign Patch
  const adminPouch = new THREE.Mesh(geos.adminPouch, vestMat);
  adminPouch.position.set(0, 0.41, -0.192);
  torsoGroup.add(adminPouch);

  const iffPatch = new THREE.Mesh(geos.iffPatch, accentMat);
  iffPatch.position.set(0, 0.415, -0.212);
  torsoGroup.add(iffPatch);

  // 3 STANAG Rifle Mag Pouches with protruding PMAG baseplates
  for (const px of [-0.112, 0, 0.112]) {
    const pouch = new THREE.Mesh(geos.magPouch, vestMat);
    pouch.position.set(px, 0.19, -0.2);
    torsoGroup.add(pouch);
    const magTop = new THREE.Mesh(geos.magTop, mats.gearDark);
    magTop.position.set(px, 0.28, -0.2);
    torsoGroup.add(magTop);
  }

  // Clipped IR / Visible Chemlight Stick
  const chem = new THREE.Mesh(geos.chemlight, isEnemy ? mats.chemlightRed : mats.chemlightGreen);
  chem.rotation.z = 0.25;
  chem.position.set(0.175, 0.36, -0.195);
  torsoGroup.add(chem);

  // PRC-152 Tactical Radio + Flexible Blade Antenna
  const radio = new THREE.Mesh(geos.radio, mats.gearDark);
  radio.position.set(-0.205, 0.32, -0.13);
  torsoGroup.add(radio);
  const antenna = new THREE.Mesh(geos.antenna, mats.gearDark);
  antenna.position.set(-0.22, 0.56, -0.12);
  antenna.rotation.z = 0.06;
  torsoGroup.add(antenna);

  // Sculpted Hydration / Assault Pack on back
  const packMain = new THREE.Mesh(geos.packMain, vestMat);
  packMain.position.set(0, 0.32, 0.235);
  packMain.castShadow = true;
  torsoGroup.add(packMain);
  const packPocket = new THREE.Mesh(geos.packPocket, mats.gearDark);
  packPocket.position.set(0, 0.24, 0.315);
  torsoGroup.add(packPocket);
  const backIff = new THREE.Mesh(geos.iffPatch, accentMat);
  backIff.position.set(0, 0.43, 0.312);
  torsoGroup.add(backIff);

  // Sculpted Deltoid Shoulders + Tactical Unit Patch / Armband
  for (const sx of [-0.275, 0.275]) {
    const deltoid = registerFlashable(new THREE.Mesh(geos.deltoid, suitMat));
    deltoid.scale.set(0.88, 1.05, 0.96);
    deltoid.position.set(sx, 0.48, 0);
    deltoid.castShadow = true;
    torsoGroup.add(deltoid);

    const patch = new THREE.Mesh(geos.armPatch, accentMat);
    patch.position.set(sx + (sx > 0 ? 0.088 : -0.088), 0.47, 0);
    torsoGroup.add(patch);
  }

  // Neck + Realistic Human Head + Ops-Core FAST Helmet + GPNVG-18
  const neck = new THREE.Mesh(geos.neck, balaclavaMat);
  neck.position.set(0, 0.58, 0);
  torsoGroup.add(neck);

  const head = new THREE.Group();
  head.position.set(0, 0.72, 0);
  torsoGroup.add(head);

  const skull = registerFlashable(new THREE.Mesh(geos.skull, mats.skin));
  skull.scale.set(0.93, 1.06, 0.98);
  skull.castShadow = true;
  head.add(skull);

  const brow = new THREE.Mesh(geos.brow, mats.skin);
  brow.position.set(0, 0.032, -0.115);
  head.add(brow);

  // Lower-face tactical balaclava gaiter
  const mask = new THREE.Mesh(geos.mask, balaclavaMat);
  mask.scale.set(0.95, 1, 1.02);
  mask.position.set(0, -0.062, -0.008);
  head.add(mask);

  // Wraparound Ballistic Eyewear (Oakley M-Frame / Smoked Goggles)
  const glasses = new THREE.Mesh(geos.glassesFrame, glassesMat);
  glasses.position.set(0, 0.015, -0.128);
  head.add(glasses);
  for (const gx of [-0.112, 0.112]) {
    const temple = new THREE.Mesh(geos.glassesSide, mats.gearDark);
    temple.position.set(gx, 0.02, -0.065);
    head.add(temple);
  }

  // Ops-Core FAST High-Cut Ballistic Helmet
  const helmet = registerFlashable(new THREE.Mesh(geos.helmetDome, helmetMat));
  helmet.position.set(0, 0.032, 0.008);
  helmet.castShadow = true;
  head.add(helmet);

  // ARC Side Rails + Velcro Callsign Strips
  for (const rx of [-0.152, 0.152]) {
    const rail = new THREE.Mesh(geos.helmetRail, mats.gearDark);
    rail.position.set(rx, 0.055, -0.01);
    head.add(rail);
    const velcro = new THREE.Mesh(geos.helmetVelcro, accentMat);
    velcro.position.set(rx + (rx > 0 ? 0.008 : -0.008), 0.088, 0.01);
    head.add(velcro);
  }

  // Wilcox NVG Mount + Flipped-Up Quad/Dual-Tube Night Vision Goggles (GPNVG-18)
  const shroud = new THREE.Mesh(geos.nvgShroud, mats.gearDark);
  shroud.position.set(0, 0.095, -0.155);
  head.add(shroud);

  const nvgArm = new THREE.Mesh(geos.nvgArm, mats.gearDark);
  nvgArm.position.set(0, 0.135, -0.172);
  nvgArm.rotation.x = -0.35;
  head.add(nvgArm);

  const nvgBridge = new THREE.Mesh(geos.nvgBridge, mats.gearDark);
  nvgBridge.position.set(0, 0.168, -0.185);
  head.add(nvgBridge);

  const tubeOffsets = isEnemy ? [-0.042, 0.042] : [-0.068, -0.024, 0.024, 0.068];
  for (const tx of tubeOffsets) {
    const tube = new THREE.Mesh(geos.nvgTube, mats.gearDark);
    tube.rotation.x = Math.PI / 3.2;
    tube.position.set(tx, 0.182, -0.195);
    head.add(tube);

    const lens = new THREE.Mesh(geos.nvgGlass, mats.nvgLens);
    lens.rotation.x = -Math.PI / 5.5;
    lens.position.set(tx, 0.218, -0.222);
    head.add(lens);
  }

  // Rear NVG Counterweight Battery Box
  const battery = new THREE.Mesh(geos.batteryPack, mats.gearDark);
  battery.position.set(0, 0.082, 0.165);
  head.add(battery);

  // Peltor ComTac Tactical Ear-Pro + Boom Mic
  for (const ex of [-0.148, 0.148]) {
    const muff = new THREE.Mesh(geos.earMuff, mats.gearDark);
    muff.rotation.z = Math.PI / 2;
    muff.position.set(ex, -0.005, 0.008);
    head.add(muff);
  }
  const mic = new THREE.Mesh(geos.boomMic, mats.gearDark);
  mic.position.set(-0.115, -0.055, -0.065);
  mic.rotation.y = -0.45;
  head.add(mic);

  // Articulated Dual-Segment Arms + Shouldered Tactical Carbine Pivot
  const gunPivot = new THREE.Group();
  gunPivot.position.set(0.2, 0.43, -0.04);
  torsoGroup.add(gunPivot);

  // Right Trigger Arm (Upper arm + elbow pad + forearm + gloved hand)
  const rUpper = registerFlashable(new THREE.Mesh(geos.upperArm, suitMat));
  rUpper.position.set(0.065, -0.075, -0.06);
  rUpper.rotation.set(0.75, 0, -0.18);
  rUpper.castShadow = true;
  gunPivot.add(rUpper);

  const rElbow = new THREE.Mesh(geos.elbowPad, mats.gearDark);
  rElbow.position.set(0.075, -0.155, -0.13);
  gunPivot.add(rElbow);

  const rForearm = registerFlashable(new THREE.Mesh(geos.forearm, suitMat));
  rForearm.position.set(0.015, -0.11, -0.21);
  rForearm.rotation.set(Math.PI / 2 - 0.25, 0.28, 0);
  gunPivot.add(rForearm);

  const rHand = new THREE.Mesh(geos.hand, mats.gearDark);
  rHand.position.set(-0.055, -0.07, -0.25);
  gunPivot.add(rHand);

  // Left Support Arm reaching across to vertical foregrip
  const lUpper = registerFlashable(new THREE.Mesh(geos.upperArm, suitMat));
  lUpper.position.set(-0.44, -0.065, -0.08);
  lUpper.rotation.set(1.12, 0, -0.42);
  lUpper.castShadow = true;
  gunPivot.add(lUpper);

  const lElbow = new THREE.Mesh(geos.elbowPad, mats.gearDark);
  lElbow.position.set(-0.34, -0.135, -0.24);
  gunPivot.add(lElbow);

  const lForearm = registerFlashable(new THREE.Mesh(geos.forearm, suitMat));
  lForearm.position.set(-0.21, -0.095, -0.37);
  lForearm.rotation.set(Math.PI / 2 - 0.14, 0, 0.58);
  gunPivot.add(lForearm);

  const lHand = new THREE.Mesh(geos.hand, mats.gearDark);
  lHand.position.set(-0.085, -0.055, -0.49);
  gunPivot.add(lHand);

  // Detailed 3rd-Person Suppressed M4A1 / AK-105 Carbine
  const weaponMeshGroup = new THREE.Group();
  weaponMeshGroup.position.set(-0.075, -0.018, -0.29);
  gunPivot.add(weaponMeshGroup);

  const rec = new THREE.Mesh(geos.rec, mats.gunMetal);
  rec.castShadow = true;
  weaponMeshGroup.add(rec);

  const hg = new THREE.Mesh(geos.handguard, isEnemy ? mats.gearDark : mats.gunFde);
  hg.position.set(0, 0.008, -0.29);
  weaponMeshGroup.add(hg);

  const peq = new THREE.Mesh(geos.peq, isEnemy ? mats.gearDark : mats.gunFde);
  peq.position.set(0, 0.048, -0.34);
  weaponMeshGroup.add(peq);

  const vfg = new THREE.Mesh(geos.vfg, mats.gearDark);
  vfg.position.set(0, -0.058, -0.26);
  weaponMeshGroup.add(vfg);

  const barrel = new THREE.Mesh(geos.barrel, mats.gunMetal);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.01, -0.49);
  weaponMeshGroup.add(barrel);

  const sup = new THREE.Mesh(geos.suppressor, mats.gunMetal);
  sup.rotation.x = Math.PI / 2;
  sup.position.set(0, 0.01, -0.62);
  weaponMeshGroup.add(sup);

  const mag = new THREE.Mesh(geos.mag, isEnemy ? mats.gearDark : mats.gunFde);
  mag.position.set(0, -0.1, -0.09);
  mag.rotation.x = 0.22;
  weaponMeshGroup.add(mag);

  const stock = new THREE.Mesh(geos.stock, isEnemy ? mats.gearDark : mats.gunFde);
  stock.position.set(0, -0.008, 0.24);
  weaponMeshGroup.add(stock);

  const optic = new THREE.Mesh(geos.optic, mats.gearDark);
  optic.position.set(0, 0.068, -0.02);
  weaponMeshGroup.add(optic);

  // Volumetric starburst 3D muzzle flash
  const muzzleFlash = new THREE.Group();
  muzzleFlash.position.set(-0.075, -0.008, -1.02);
  const mf1 = new THREE.Mesh(geos.flashPlane, mats.muzzleFlash);
  const mf2 = new THREE.Mesh(geos.flashPlane, mats.muzzleFlash);
  mf2.rotation.y = Math.PI / 2;
  const mf3 = new THREE.Mesh(geos.flashPlane, mats.muzzleFlash);
  mf3.rotation.x = Math.PI / 2;
  muzzleFlash.add(mf1, mf2, mf3);
  muzzleFlash.visible = false;
  gunPivot.add(muzzleFlash);

  // Floating tactical health bar
  const hpBarBg = new THREE.Mesh(geos.hpBg, mats.hpBg);
  hpBarBg.position.set(0, 2.18, 0);
  hpBarBg.visible = false;
  group.add(hpBarBg);

  const hpBarFill = new THREE.Mesh(geos.hpFill, isEnemy ? mats.hpEnemy : mats.hpAlly);
  hpBarFill.position.set(0, 2.18, 0.005);
  hpBarFill.visible = false;
  group.add(hpBarFill);

  const originalMaterials = new Map<THREE.Mesh, THREE.Material>();
  for (const m of flashableMeshes) {
    originalMaterials.set(m, m.material as THREE.Material);
  }

  return {
    group,
    pelvisGroup,
    torsoGroup,
    head,
    leftLeg: legL.hip,
    leftShin: legL.knee,
    rightLeg: legR.hip,
    rightShin: legR.knee,
    gunPivot,
    weaponMeshGroup,
    muzzleFlash,
    contactShadow,
    hpBarBg,
    hpBarFill,
    flashableMeshes,
    originalMaterials,
    hitFlashMat: mats.hitFlash,
  };
}

/** Smoothly updates an operator rig's skeletal pose (locomotion, combat aim, recoil, flinch, crouch & multi-joint collapse) */
export function animateSoldierPose(
  rig: SoldierRig,
  dt: number,
  speed: number,
  walkCycle: number,
  engaged: boolean,
  aimPitch: number,
  isCrouching: boolean,
  recoilKick: number,
  flinchAmount: number,
  deathTimer: number
) {
  if (deathTimer > 0) {
    // Realistic multi-joint collapse (knees buckle, hips drop, torso twists onto ground)
    const k = Math.min(1, deathTimer * 2.8);
    const ease = 1 - Math.pow(1 - k, 3);
    rig.pelvisGroup.position.y = THREE.MathUtils.lerp(0.9, 0.22, ease);
    rig.pelvisGroup.rotation.x = THREE.MathUtils.lerp(0, -1.32, ease);
    rig.pelvisGroup.rotation.z = THREE.MathUtils.lerp(0, 0.35, ease);
    rig.leftLeg.rotation.x = THREE.MathUtils.lerp(0, -0.65, ease);
    rig.leftShin.rotation.x = THREE.MathUtils.lerp(0.08, 1.45, ease);
    rig.rightLeg.rotation.x = THREE.MathUtils.lerp(0, -0.35, ease);
    rig.rightShin.rotation.x = THREE.MathUtils.lerp(0.08, 1.15, ease);
    rig.torsoGroup.rotation.x = THREE.MathUtils.lerp(0.1, -0.22, ease);
    rig.torsoGroup.rotation.y = THREE.MathUtils.lerp(0, 0.38, ease);
    rig.head.rotation.x = THREE.MathUtils.lerp(0, 0.42, ease);
    rig.gunPivot.rotation.x = THREE.MathUtils.lerp(0, 0.55, ease);
    return;
  }

  // Reset collapse transforms if alive
  rig.pelvisGroup.rotation.set(0, 0, 0);

  const crouchPelvisY = isCrouching ? 0.62 : 0.9;
  const strideBounce = speed > 0.35 ? Math.abs(Math.sin(walkCycle)) * 0.038 : Math.sin(walkCycle) * 0.012;
  rig.pelvisGroup.position.y = THREE.MathUtils.lerp(
    rig.pelvisGroup.position.y,
    crouchPelvisY + strideBounce,
    Math.min(1, dt * 14)
  );

  if (speed > 0.35) {
    const amp = isCrouching ? 0.38 : Math.min(0.66, 0.28 + speed * 0.045);
    const sL = Math.sin(walkCycle);
    const sR = Math.sin(walkCycle + Math.PI);
    const crouchHipBias = isCrouching ? -0.48 : 0;
    const crouchKneeBias = isCrouching ? 0.78 : 0.1;

    rig.leftLeg.rotation.x = crouchHipBias + sL * amp;
    rig.rightLeg.rotation.x = crouchHipBias + sR * amp;
    rig.leftShin.rotation.x = crouchKneeBias + Math.max(0, -sL * amp * 1.35);
    rig.rightShin.rotation.x = crouchKneeBias + Math.max(0, -sR * amp * 1.35);
    rig.torsoGroup.rotation.y = Math.sin(walkCycle) * 0.06;
  } else {
    const idleHipL = isCrouching ? -0.62 : -0.05;
    const idleHipR = isCrouching ? -0.42 : 0.06;
    const idleKneeL = isCrouching ? 1.15 : 0.1;
    const idleKneeR = isCrouching ? 0.95 : 0.12;
    rig.leftLeg.rotation.x = THREE.MathUtils.lerp(rig.leftLeg.rotation.x, idleHipL, Math.min(1, dt * 10));
    rig.rightLeg.rotation.x = THREE.MathUtils.lerp(rig.rightLeg.rotation.x, idleHipR, Math.min(1, dt * 10));
    rig.leftShin.rotation.x = THREE.MathUtils.lerp(rig.leftShin.rotation.x, idleKneeL, Math.min(1, dt * 10));
    rig.rightShin.rotation.x = THREE.MathUtils.lerp(rig.rightShin.rotation.x, idleKneeR, Math.min(1, dt * 10));
    rig.torsoGroup.rotation.y = THREE.MathUtils.lerp(rig.torsoGroup.rotation.y, engaged ? -0.14 : 0, Math.min(1, dt * 8));
  }

  // Combat lean + hit flinch
  const targetLean = (engaged ? 0.13 : 0.05) + (isCrouching ? 0.14 : 0) - flinchAmount * 0.36;
  rig.torsoGroup.rotation.x = THREE.MathUtils.lerp(rig.torsoGroup.rotation.x, targetLean, Math.min(1, dt * 16));
  rig.torsoGroup.rotation.z = flinchAmount * 0.14;

  // Head tracks target pitch & tucks into cheek-weld when engaged
  const targetHeadPitch = engaged ? -aimPitch * 0.65 - 0.08 : 0;
  rig.head.rotation.x = THREE.MathUtils.lerp(rig.head.rotation.x, targetHeadPitch - flinchAmount * 0.25, Math.min(1, dt * 14));
  rig.head.rotation.z = engaged ? 0.09 : 0;

  // Rifle pitch + low-ready patrol relax + firing recoil impulse
  const targetGunPitch = engaged ? -aimPitch - 0.1 : 0.22;
  rig.gunPivot.rotation.x = THREE.MathUtils.lerp(rig.gunPivot.rotation.x, targetGunPitch + recoilKick * 0.18, Math.min(1, dt * 16));
  rig.weaponMeshGroup.position.z = -0.29 + recoilKick * 0.055;
}

/**
 * First-person lower-body presence (visible when the player looks down in 1st-person):
 * Tactical battle belt, Crye trousers, knee pads, drop-leg holster & combat boots!
 */
export function createFirstPersonBodyRig(tex: TexturePack): FirstPersonBodyRig {
  const { geos, mats } = getOperatorCache(tex);
  const group = new THREE.Group();

  const beltMesh = new THREE.Mesh(geos.warBelt, mats.allyVest);
  beltMesh.scale.set(1.12, 1, 0.78);
  beltMesh.position.set(0, 0.92, 0.08);
  group.add(beltMesh);

  const buildFpLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.14, 0.88, 0.08);
    group.add(hip);

    const thigh = new THREE.Mesh(geos.thigh, mats.playerSuit);
    thigh.position.set(0, -0.2, 0);
    hip.add(thigh);

    if (side === 1) {
      const holster = new THREE.Mesh(geos.holster, mats.gearDark);
      holster.position.set(0.11, -0.18, -0.01);
      hip.add(holster);
    }

    const knee = new THREE.Group();
    knee.position.set(0, -0.43, 0);
    hip.add(knee);

    const pad = new THREE.Mesh(geos.kneePadCap, mats.gearDark);
    pad.position.set(0, 0.01, -0.095);
    knee.add(pad);

    const shin = new THREE.Mesh(geos.shin, mats.playerSuit);
    shin.position.set(0, -0.2, 0);
    knee.add(shin);

    const bootFoot = new THREE.Mesh(geos.bootFoot, mats.bootLeather);
    bootFoot.position.set(0, -0.4, -0.06);
    knee.add(bootFoot);

    const bootToe = new THREE.Mesh(geos.bootToe, mats.gearDark);
    bootToe.scale.set(0.95, 0.62, 1.05);
    bootToe.position.set(0, -0.405, -0.17);
    knee.add(bootToe);

    const bootSole = new THREE.Mesh(geos.bootSole, mats.gearDark);
    bootSole.position.set(0, -0.438, -0.06);
    knee.add(bootSole);

    return { hip, knee };
  };

  const legL = buildFpLeg(-1);
  const legR = buildFpLeg(1);

  return {
    group,
    leftLeg: legL.hip,
    leftShin: legL.knee,
    rightLeg: legR.hip,
    rightShin: legR.knee,
    beltMesh,
  };
}

export function updateFirstPersonBodyRig(
  fp: FirstPersonBodyRig,
  dt: number,
  px: number,
  py: number,
  pz: number,
  yaw: number,
  pitch: number,
  speed: number,
  walkCycle: number,
  isCrouching: boolean,
  isSliding: boolean,
  visible: boolean
) {
  // Only render first-person legs when in 1P and not scoped in or looking steeply upward
  fp.group.visible = visible && pitch < 0.15;
  if (!fp.group.visible) return;

  fp.group.position.set(px, py, pz);
  fp.group.rotation.y = yaw;

  const hipY = isSliding ? 0.44 : isCrouching ? 0.62 : 0.88;
  fp.beltMesh.position.y = hipY + 0.04;
  fp.leftLeg.position.y = hipY;
  fp.rightLeg.position.y = hipY;

  if (isSliding) {
    // Tactical slide kick-out pose!
    fp.leftLeg.rotation.x = 0.95;
    fp.leftShin.rotation.x = 0.12;
    fp.rightLeg.rotation.x = 0.45;
    fp.rightShin.rotation.x = 1.05;
    return;
  }

  if (speed > 0.4) {
    const amp = isCrouching ? 0.36 : Math.min(0.62, 0.25 + speed * 0.042);
    const sL = Math.sin(walkCycle);
    const sR = Math.sin(walkCycle + Math.PI);
    const bias = isCrouching ? -0.42 : 0;
    fp.leftLeg.rotation.x = bias + sL * amp;
    fp.rightLeg.rotation.x = bias + sR * amp;
    fp.leftShin.rotation.x = (isCrouching ? 0.72 : 0.08) + Math.max(0, -sL * amp * 1.25);
    fp.rightShin.rotation.x = (isCrouching ? 0.72 : 0.08) + Math.max(0, -sR * amp * 1.25);
  } else {
    const targetHip = isCrouching ? -0.52 : 0;
    const targetKnee = isCrouching ? 0.98 : 0.06;
    fp.leftLeg.rotation.x = THREE.MathUtils.lerp(fp.leftLeg.rotation.x, targetHip - 0.04, Math.min(1, dt * 12));
    fp.rightLeg.rotation.x = THREE.MathUtils.lerp(fp.rightLeg.rotation.x, targetHip + 0.04, Math.min(1, dt * 12));
    fp.leftShin.rotation.x = THREE.MathUtils.lerp(fp.leftShin.rotation.x, targetKnee, Math.min(1, dt * 12));
    fp.rightShin.rotation.x = THREE.MathUtils.lerp(fp.rightShin.rotation.x, targetKnee, Math.min(1, dt * 12));
  }
}
