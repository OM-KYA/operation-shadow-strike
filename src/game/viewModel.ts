import * as THREE from 'three';
import { TexturePack } from './textures';
import { WeaponId } from './types';

interface WeaponRig {
  group: THREE.Group;
  muzzlePoint: THREE.Vector3;
  ejectPoint: THREE.Vector3;
  hipPos: THREE.Vector3;
  adsPos: THREE.Vector3;
  muzzleFlash: THREE.Group;
  muzzleLight: THREE.PointLight;
  boltPart?: THREE.Object3D;
  boltRestZ: number;
  boltKickZ: number;
  chargePart?: THREE.Object3D;
  chargeRestZ?: number;
  triggerPart?: THREE.Object3D;
  magPart?: THREE.Object3D;
  magRestPos: THREE.Vector3;
  leftHand: THREE.Group;
  leftHandRestPos: THREE.Vector3;
  leftHandRestRot: THREE.Euler;
  magGrabOffset: THREE.Vector3;
  chargeGrabOffset: THREE.Vector3;
  laserBeam?: THREE.Mesh;
}

/**
 * AAA Call-of-Duty-style First-Person Weapon ViewModels:
 * - Finger-articulated Oakley/Mechanix tactical gloves, carbon-fiber knuckles, GPS watch & MultiCam sleeves
 * - Multi-stage left-hand reload choreography (mag grab, drop, seat jolt, charging-handle/slide rack)
 * - 4-stage bolt-action rotation & pull cycle on MSR-50 .338 Sniper
 * - Tactical Sprint high-ready pose, Combat Slide Dutch-cant pose, Landing spring & Wall-proximity tuck
 * - Framerate-independent spring-damper recoil/sway for buttery 60–240Hz High-FPS feel
 */
export class WeaponViewModel {
  public readonly root = new THREE.Group();
  private rigs: Record<WeaponId, WeaponRig>;
  private activeId: WeaponId = 'ar';

  // Spring-damper state for ultra-smooth High-FPS motion
  private recoilZ = 0;
  private recoilVelZ = 0;
  private recoilPitch = 0;
  private recoilVelPitch = 0;
  private recoilRoll = 0;
  private recoilVelRoll = 0;
  private landDipY = 0;
  private landVelY = 0;

  private boltKick = 0;
  private sniperBoltTimer = 0;
  private readonly sniperBoltDuration = 0.72;
  private sniperEjectedForCycle = true;
  public onDelayedCasingEject?: () => void;

  private bobTime = 0;
  private adsAlpha = 0;
  private tacSprintAlpha = 0;
  private slideAlpha = 0;
  private wallTuckAlpha = 0;
  private swayX = 0;
  private swayY = 0;
  private swayRoll = 0;
  private flashTimer = 0;
  private inspectTimer = 0;
  private readonly inspectDuration = 2.7;

  // Shared PBR Materials
  private gunMetalMat: THREE.MeshStandardMaterial;
  private steelMat: THREE.MeshStandardMaterial;
  private bronzeSuppressorMat: THREE.MeshStandardMaterial;
  private brassMat: THREE.MeshStandardMaterial;
  private polymerMat: THREE.MeshStandardMaterial;
  private fdeMat: THREE.MeshStandardMaterial;
  private carbonMat: THREE.MeshStandardMaterial;
  private gloveMat: THREE.MeshStandardMaterial;
  private skinMat: THREE.MeshStandardMaterial;
  private sleeveMat: THREE.MeshStandardMaterial;
  private flashTexMat: THREE.MeshBasicMaterial;

  constructor(tex: TexturePack) {
    this.gunMetalMat = new THREE.MeshStandardMaterial({
      map: tex.gunMetal,
      normalMap: tex.gunMetalNormal,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughnessMap: tex.gunMetalRoughness,
      color: 0xffffff,
      metalness: 0.88,
      roughness: 0.3,
    });
    this.steelMat = new THREE.MeshStandardMaterial({
      map: tex.gunMetal,
      normalMap: tex.gunMetalNormal,
      color: 0xaab2bd,
      metalness: 0.95,
      roughness: 0.2,
    });
    this.bronzeSuppressorMat = new THREE.MeshStandardMaterial({
      map: tex.gunMetal,
      normalMap: tex.gunMetalNormal,
      roughnessMap: tex.gunMetalRoughness,
      color: 0x8d7964,
      metalness: 0.82,
      roughness: 0.34,
    });
    this.brassMat = new THREE.MeshStandardMaterial({
      color: 0xd9a938,
      metalness: 0.94,
      roughness: 0.22,
    });
    this.polymerMat = new THREE.MeshStandardMaterial({
      map: tex.polymerGrip,
      normalMap: tex.polymerNormal,
      normalScale: new THREE.Vector2(0.55, 0.55),
      color: 0x242830,
      metalness: 0.14,
      roughness: 0.68,
    });
    this.fdeMat = new THREE.MeshStandardMaterial({
      map: tex.polymerGrip,
      normalMap: tex.polymerNormal,
      normalScale: new THREE.Vector2(0.4, 0.4),
      color: 0xa28b67,
      metalness: 0.14,
      roughness: 0.66,
    });
    this.carbonMat = new THREE.MeshStandardMaterial({
      map: tex.carbonFiber,
      metalness: 0.45,
      roughness: 0.36,
    });
    this.gloveMat = new THREE.MeshStandardMaterial({
      map: tex.corduraBlack,
      normalMap: tex.fabricNormal,
      normalScale: new THREE.Vector2(0.55, 0.55),
      color: 0x22262c,
      roughness: 0.82,
      metalness: 0.08,
    });
    this.skinMat = new THREE.MeshStandardMaterial({
      map: tex.skinTone,
      roughness: 0.74,
      metalness: 0.02,
    });
    this.sleeveMat = new THREE.MeshStandardMaterial({
      map: tex.sleeveCamo,
      normalMap: tex.fabricNormal,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.88,
      metalness: 0.03,
    });
    this.flashTexMat = new THREE.MeshBasicMaterial({
      map: tex.muzzleFlashTex,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    // Studio-grade 2-point viewmodel rim + cool sky fill so gun bevels pop in all lighting
    const vmKey = new THREE.DirectionalLight(0xfff4de, 1.05);
    vmKey.position.set(1.4, 2.4, 1.4);
    this.root.add(vmKey);

    const vmRim = new THREE.DirectionalLight(0xbae6fd, 0.48);
    vmRim.position.set(-1.6, 0.8, -0.5);
    this.root.add(vmRim);

    this.rigs = {
      ar: this.buildAR(),
      sniper: this.buildSniper(),
      pistol: this.buildPistol(),
    };
    (Object.keys(this.rigs) as WeaponId[]).forEach((id) => {
      this.rigs[id].group.visible = id === 'ar';
      this.root.add(this.rigs[id].group);
    });
  }

  private createStarburstFlash(scale = 1): { group: THREE.Group; light: THREE.PointLight } {
    const group = new THREE.Group();
    const p1 = new THREE.Mesh(new THREE.PlaneGeometry(0.26 * scale, 0.26 * scale), this.flashTexMat);
    const p2 = new THREE.Mesh(new THREE.PlaneGeometry(0.32 * scale, 0.16 * scale), this.flashTexMat);
    p2.rotation.y = Math.PI / 2;
    const p3 = new THREE.Mesh(new THREE.PlaneGeometry(0.32 * scale, 0.16 * scale), this.flashTexMat);
    p3.rotation.x = Math.PI / 2;
    p3.position.z = -0.06 * scale;

    group.add(p1, p2, p3);
    group.visible = false;
    const light = new THREE.PointLight(0xffb74d, 0, 11);
    return { group, light };
  }

  /** Builds articulated trigger right hand + dynamic left support hand with sculpted fingers & GPS watch */
  private buildOperatorArms(
    parent: THREE.Group,
    leftPos: THREE.Vector3,
    leftRot: THREE.Euler,
    rightPos: THREE.Vector3,
    isPistol = false
  ): THREE.Group {
    // --- RIGHT TRIGGER HAND & SLEEVE ---
    const rHand = new THREE.Group();
    rHand.position.copy(rightPos);

    const rPalm = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.066, 0.088), this.gloveMat);
    rHand.add(rPalm);

    // Molded carbon-fiber knuckle armor
    const rKnuckles = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.018, 0.064), this.carbonMat);
    rKnuckles.position.set(0.008, 0.025, -0.012);
    rHand.add(rKnuckles);

    // Index trigger finger reaching forward onto trigger
    const idxProx = new THREE.Mesh(new THREE.CapsuleGeometry(0.0075, 0.032, 4, 6), this.gloveMat);
    idxProx.rotation.x = Math.PI / 2;
    idxProx.position.set(0.016, 0.02, -0.058);
    rHand.add(idxProx);
    const idxDist = new THREE.Mesh(new THREE.CapsuleGeometry(0.0068, 0.024, 4, 6), this.gloveMat);
    idxDist.rotation.z = Math.PI / 2;
    idxDist.position.set(0.002, 0.018, -0.076);
    rHand.add(idxDist);

    // 3 wrapped grip fingers + opposable thumb
    for (let i = 0; i < 3; i++) {
      const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.0078, 0.038, 4, 6), this.gloveMat);
      f.rotation.z = Math.PI / 2;
      f.position.set(-0.014, -0.002 - i * 0.0165, -0.042 + i * 0.004);
      rHand.add(f);
    }
    const rThumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.0085, 0.034, 4, 6), this.gloveMat);
    rThumb.rotation.set(0.5, 0.3, 0.3);
    rThumb.position.set(-0.024, 0.028, -0.018);
    rHand.add(rThumb);

    // Exposed wrist + Velcro cuff + MultiCam forearm
    const rWrist = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.031, 0.058, 10), this.skinMat);
    rWrist.rotation.x = Math.PI / 2 + 0.1;
    rWrist.position.set(0.01, -0.014, 0.062);
    rHand.add(rWrist);

    const rCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.036, 0.035, 12), this.polymerMat);
    rCuff.rotation.x = Math.PI / 2 + 0.14;
    rCuff.position.set(0.014, -0.022, 0.09);
    rHand.add(rCuff);

    const rSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.041, 0.054, 0.38, 12), this.sleeveMat);
    rSleeve.rotation.x = Math.PI / 2 + 0.17;
    rSleeve.position.set(0.03, -0.072, 0.26);
    rHand.add(rSleeve);
    parent.add(rHand);

    // --- LEFT DYNAMIC SUPPORT HAND, FINGERS, TACTICAL GPS WATCH & SLEEVE ---
    const lHand = new THREE.Group();
    lHand.position.copy(leftPos);
    lHand.rotation.copy(leftRot);

    const lPalm = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.056, 0.084), this.gloveMat);
    lHand.add(lPalm);

    const lKnuckles = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.016, 0.06), this.carbonMat);
    lKnuckles.position.set(-0.01, -0.022, -0.008);
    lHand.add(lKnuckles);

    // Thumb-over-bore / C-clamp thumb + 4 wrapped fingers
    const lThumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.0085, 0.038, 4, 6), this.gloveMat);
    lThumb.rotation.set(0.2, -0.4, -0.55);
    lThumb.position.set(0.016, isPistol ? 0.032 : 0.048, -0.025);
    lHand.add(lThumb);

    for (let i = 0; i < 4; i++) {
      const lf = new THREE.Mesh(new THREE.CapsuleGeometry(0.0072, 0.036, 4, 6), this.gloveMat);
      lf.rotation.z = Math.PI / 2;
      lf.position.set(0.018, -0.016 + i * 0.011, -0.034 + i * 0.014);
      lHand.add(lf);
    }

    const lWrist = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.068, 10), this.skinMat);
    lWrist.rotation.x = Math.PI / 2 - 0.08;
    lWrist.rotation.z = -0.32;
    lWrist.position.set(-0.024, -0.016, 0.06);
    lHand.add(lWrist);

    // Garmin Foretrex / Tactical Digital Watch with bezel & illuminated telemetry bar
    const watchStrap = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.028, 14), this.polymerMat);
    watchStrap.rotation.x = Math.PI / 2 - 0.08;
    watchStrap.rotation.z = -0.32;
    watchStrap.position.set(-0.026, -0.016, 0.072);
    lHand.add(watchStrap);

    const watchBezel = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.012, 0.028), this.carbonMat);
    watchBezel.position.set(-0.022, 0.015, 0.072);
    lHand.add(watchBezel);

    const watchScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.026, 0.02),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    watchScreen.rotation.x = -Math.PI / 2;
    watchScreen.position.set(-0.022, 0.0215, 0.072);
    lHand.add(watchScreen);

    const lCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.036, 0.035, 12), this.polymerMat);
    lCuff.rotation.x = Math.PI / 2 + 0.14;
    lCuff.rotation.z = -0.36;
    lCuff.position.set(-0.042, -0.03, 0.098);
    lHand.add(lCuff);

    const lSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.054, 0.44, 12), this.sleeveMat);
    lSleeve.rotation.x = Math.PI / 2 + 0.16;
    lSleeve.rotation.z = -0.38;
    lSleeve.position.set(-0.115, -0.078, 0.26);
    lHand.add(lSleeve);

    parent.add(lHand);
    return lHand;
  }

  private buildAR(): WeaponRig {
    const g = new THREE.Group();

    // Forged Upper & Lower Receiver + Magwell Flare
    const upperRec = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.255), this.gunMetalMat);
    upperRec.position.set(0, 0.018, 0);
    g.add(upperRec);

    const upperChamfer = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.012, 0.255), this.gunMetalMat);
    upperChamfer.position.set(0, 0.044, 0);
    g.add(upperChamfer);

    const lowerRec = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.046, 0.235), this.gunMetalMat);
    lowerRec.position.set(0, -0.024, 0.012);
    g.add(lowerRec);

    const magwellFlare = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.022, 0.088), this.gunMetalMat);
    magwellFlare.position.set(0, -0.044, -0.078);
    g.add(magwellFlare);

    // Trigger Guard + Curved Steel Trigger + Fire Selector Switch
    const tGuard = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.006, 0.056), this.polymerMat);
    tGuard.position.set(0, -0.066, 0.018);
    g.add(tGuard);
    const trigger = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.024, 0.008), this.steelMat);
    trigger.position.set(0, -0.052, 0.024);
    trigger.rotation.x = 0.25;
    g.add(trigger);
    const selector = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.008, 0.022), this.steelMat);
    selector.position.set(0, -0.018, 0.068);
    selector.rotation.x = 0.4;
    g.add(selector);

    // Picatinny top rail teeth
    for (let z = -0.4; z <= 0.11; z += 0.028) {
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.008, 0.014), this.gunMetalMat);
      tooth.position.set(0, 0.052, z);
      g.add(tooth);
    }

    // Ejection port + Reciprocating Chrome Bolt Carrier + Dust Cover + Forward Assist
    const portRecess = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.02, 0.078), this.polymerMat);
    portRecess.position.set(0.023, 0.02, -0.022);
    g.add(portRecess);

    const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.017, 0.064), this.steelMat);
    bolt.position.set(0.025, 0.02, -0.024);
    g.add(bolt);

    const dustCover = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.018, 0.076), this.gunMetalMat);
    dustCover.position.set(0.027, 0.006, -0.022);
    dustCover.rotation.z = 0.55;
    g.add(dustCover);

    const deflector = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.018, 0.022), this.gunMetalMat);
    deflector.position.set(0.028, 0.02, 0.036);
    g.add(deflector);

    const fwdAssist = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.008, 0.032, 8), this.gunMetalMat);
    fwdAssist.rotation.x = Math.PI / 2;
    fwdAssist.rotation.y = 0.38;
    fwdAssist.position.set(0.026, 0.016, 0.078);
    g.add(fwdAssist);

    // Radian Raptor Ambidextrous Charging Handle (animated on reload!)
    const chargeHandle = new THREE.Group();
    chargeHandle.position.set(0, 0.042, 0.125);
    const chStem = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.008, 0.08), this.gunMetalMat);
    chStem.position.z = -0.03;
    chargeHandle.add(chStem);
    const chLatch = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.01, 0.02), this.fdeMat);
    chargeHandle.add(chLatch);
    g.add(chargeHandle);

    // Geissele URG-I Octagonal FDE M-LOK Handguard + Internal Gas Tube
    const hgCore = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.048, 0.32), this.fdeMat);
    hgCore.position.set(0, 0.015, -0.29);
    g.add(hgCore);

    const gasTube = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.28, 6), this.steelMat);
    gasTube.rotation.x = Math.PI / 2;
    gasTube.position.set(0, 0.032, -0.26);
    g.add(gasTube);

    for (let z = -0.18; z >= -0.4; z -= 0.044) {
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.047, 0.013, 0.026), this.polymerMat);
      slot.position.set(0, 0.015, z);
      g.add(slot);
    }

    // Flip-down backup iron sights (MBUS front & rear)
    const mbusRear = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.014, 0.038), this.polymerMat);
    mbusRear.position.set(0, 0.06, 0.092);
    g.add(mbusRear);
    const mbusFront = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.014, 0.038), this.polymerMat);
    mbusFront.position.set(0, 0.06, -0.42);
    g.add(mbusFront);

    // AN/PEQ-15 Tactical Laser Box + Hipfire Visible Green Laser Beam
    const peq = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.022, 0.082), this.fdeMat);
    peq.position.set(0.008, 0.062, -0.34);
    g.add(peq);
    const peqKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.008, 10), this.polymerMat);
    peqKnob.position.set(0.008, 0.076, -0.33);
    g.add(peqKnob);
    const laserLens = new THREE.Mesh(
      new THREE.CircleGeometry(0.0045, 8),
      new THREE.MeshBasicMaterial({ color: 0x34d399 })
    );
    laserLens.position.set(0.018, 0.062, -0.382);
    g.add(laserLens);

    // Subtle volumetric tactical green laser beam
    const laserGeo = new THREE.CylinderGeometry(0.0012, 0.0022, 9.0, 6);
    laserGeo.rotateX(Math.PI / 2);
    laserGeo.translate(0, 0, -4.5);
    const laserBeam = new THREE.Mesh(
      laserGeo,
      new THREE.MeshBasicMaterial({
        color: 0x34d399,
        transparent: true,
        opacity: 0.24,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    laserBeam.position.set(0.018, 0.062, -0.384);
    g.add(laserBeam);

    // BCM Stubby Angled Vertical Foregrip
    const vfg = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.082, 12), this.polymerMat);
    vfg.position.set(0, -0.048, -0.29);
    vfg.rotation.x = -0.14;
    g.add(vfg);

    // Barrel + SureFire SOCOM556-RC2 Suppressor in Heat-Bronze
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 0.18, 12), this.steelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.015, -0.5);
    g.add(barrel);

    const supCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.0225, 0.0225, 0.026, 16), this.gunMetalMat);
    supCollar.rotation.x = Math.PI / 2;
    supCollar.position.set(0, 0.015, -0.555);
    g.add(supCollar);

    const suppressor = new THREE.Mesh(new THREE.CylinderGeometry(0.0205, 0.0205, 0.155, 16), this.bronzeSuppressorMat);
    suppressor.rotation.x = Math.PI / 2;
    suppressor.position.set(0, 0.015, -0.64);
    g.add(suppressor);

    // Ergonomic Magpul MOE+ Pistol Grip
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.112, 0.05), this.polymerMat);
    grip.position.set(0, -0.08, 0.082);
    grip.rotation.x = 0.27;
    g.add(grip);

    // Windowed 30-Round PMAG Gen M3 with visible brass 5.56mm rounds inside!
    const mag = new THREE.Group();
    const magRestPos = new THREE.Vector3(0, -0.096, -0.082);
    mag.position.copy(magRestPos);

    const magBody = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.148, 0.066), this.fdeMat);
    magBody.rotation.x = 0.19;
    mag.add(magBody);

    // Mag window recess + stacked brass cartridges visible from right/left!
    const windowRecess = new THREE.Mesh(new THREE.BoxGeometry(0.033, 0.068, 0.022), this.polymerMat);
    windowRecess.rotation.x = 0.19;
    mag.add(windowRecess);
    for (let r = -2; r <= 2; r++) {
      const round = new THREE.Mesh(new THREE.CylinderGeometry(0.0038, 0.0038, 0.034, 6), this.brassMat);
      round.rotation.z = Math.PI / 2;
      round.position.set(0, r * 0.011, r * 0.002);
      mag.add(round);
    }

    const magBase = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.018, 0.072), this.polymerMat);
    magBase.position.set(0, -0.072, -0.015);
    magBase.rotation.x = 0.19;
    mag.add(magBase);
    g.add(mag);

    // Buffer Tube + Castle Nut + B5 SOPMOD Stock
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.0175, 0.0175, 0.22, 12), this.gunMetalMat);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, 0.01, 0.22);
    g.add(tube);

    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.098, 0.185), this.fdeMat);
    stock.position.set(0, -0.008, 0.285);
    g.add(stock);

    const cheekSlope = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.18, 12), this.fdeMat);
    cheekSlope.rotation.x = Math.PI / 2;
    cheekSlope.position.set(0, 0.032, 0.285);
    g.add(cheekSlope);

    const buttPad = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.112, 0.02), this.polymerMat);
    buttPad.position.set(0, -0.01, 0.382);
    g.add(buttPad);

    // EOTech EXPS3 Holographic Sight (FDE Hood + Illuminated 68 MOA Ring & 1 MOA Dot)
    const opticGroup = new THREE.Group();
    opticGroup.position.set(0, 0.076, -0.022);
    const opticBase = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.018, 0.088), this.polymerMat);
    opticBase.position.y = -0.022;
    opticGroup.add(opticBase);
    const hoodTop = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.006, 0.072), this.fdeMat);
    hoodTop.position.y = 0.023;
    opticGroup.add(hoodTop);
    const hoodL = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.044, 0.072), this.fdeMat);
    hoodL.position.x = -0.022;
    opticGroup.add(hoodL);
    const hoodR = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.044, 0.072), this.fdeMat);
    hoodR.position.x = 0.022;
    opticGroup.add(hoodR);
    const lens = new THREE.Mesh(
      new THREE.PlaneGeometry(0.038, 0.036),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.11, side: THREE.DoubleSide })
    );
    lens.position.z = -0.03;
    opticGroup.add(lens);

    const retRing = new THREE.Mesh(
      new THREE.RingGeometry(0.0062, 0.0073, 24),
      new THREE.MeshBasicMaterial({ color: 0xff3b30, side: THREE.DoubleSide })
    );
    retRing.position.z = -0.031;
    opticGroup.add(retRing);
    const retDot = new THREE.Mesh(
      new THREE.CircleGeometry(0.0016, 10),
      new THREE.MeshBasicMaterial({ color: 0xff6b5e })
    );
    retDot.position.z = -0.031;
    opticGroup.add(retDot);
    g.add(opticGroup);

    const leftRestPos = new THREE.Vector3(-0.022, -0.038, -0.29);
    const leftRestRot = new THREE.Euler(0, 0, 0);
    const leftHand = this.buildOperatorArms(
      g,
      leftRestPos,
      leftRestRot,
      new THREE.Vector3(0.014, -0.072, 0.088),
      false
    );

    const flash = this.createStarburstFlash(1.0);
    flash.group.position.set(0, 0.015, -0.75);
    flash.light.position.set(0, 0.02, -0.8);
    g.add(flash.group, flash.light);

    return {
      group: g,
      muzzlePoint: new THREE.Vector3(0, 0.015, -0.73),
      ejectPoint: new THREE.Vector3(0.046, 0.024, -0.02),
      hipPos: new THREE.Vector3(0.21, -0.205, -0.42),
      adsPos: new THREE.Vector3(0, -0.076, -0.29),
      muzzleFlash: flash.group,
      muzzleLight: flash.light,
      boltPart: bolt,
      boltRestZ: -0.024,
      boltKickZ: 0.058,
      chargePart: chargeHandle,
      chargeRestZ: 0.125,
      triggerPart: trigger,
      magPart: mag,
      magRestPos,
      leftHand,
      leftHandRestPos: leftRestPos,
      leftHandRestRot: leftRestRot,
      magGrabOffset: new THREE.Vector3(-0.015, -0.11, -0.085),
      chargeGrabOffset: new THREE.Vector3(-0.025, 0.04, 0.14),
      laserBeam,
    };
  }

  private buildSniper(): WeaponRig {
    const g = new THREE.Group();

    // Precision CNC FDE Modular Chassis + Forend KeyMod/M-LOK Slots
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.066, 0.46), this.fdeMat);
    g.add(chassis);
    for (let z = -0.08; z >= -0.2; z -= 0.05) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.059, 0.016, 0.03), this.polymerMat);
      vent.position.set(0, 0.005, z);
      g.add(vent);
    }

    const action = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.26, 16), this.gunMetalMat);
    action.rotation.x = Math.PI / 2;
    action.position.set(0, 0.025, -0.02);
    g.add(action);

    // Trigger Guard + Match Flat Trigger
    const tGuard = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.006, 0.06), this.gunMetalMat);
    tGuard.position.set(0, -0.054, 0.06);
    g.add(tGuard);
    const trigger = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.022, 0.006), this.steelMat);
    trigger.position.set(0, -0.042, 0.065);
    g.add(trigger);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.115, 0.052), this.polymerMat);
    grip.position.set(0, -0.078, 0.125);
    grip.rotation.x = 0.24;
    g.add(grip);

    // Heavy Fluted Match Barrel + 3-Chamber Tank Muzzle Brake
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.0135, 0.019, 0.74, 16), this.steelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.025, -0.54);
    g.add(barrel);

    const brake = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.03, 0.098), this.gunMetalMat);
    brake.position.set(0, 0.025, -0.93);
    g.add(brake);
    for (const bz of [-0.9, -0.93, -0.96]) {
      const port = new THREE.Mesh(new THREE.BoxGeometry(0.041, 0.014, 0.016), this.polymerMat);
      port.position.set(0, 0.025, bz);
      g.add(port);
    }

    // Folding Harris Bipod Legs + Feet
    for (const bx of [-0.034, 0.034]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.0075, 0.23, 8), this.gunMetalMat);
      leg.rotation.x = Math.PI / 2;
      leg.position.set(bx, -0.036, -0.36);
      g.add(leg);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.022, 8), this.polymerMat);
      foot.rotation.x = Math.PI / 2;
      foot.position.set(bx, -0.036, -0.48);
      g.add(foot);
    }

    // Schmidt & Bender PM II Precision Scope + Cantilever Rings + Turrets
    for (const rz of [-0.12, 0.02]) {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.026, 16), this.gunMetalMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0, 0.088, rz);
      g.add(ring);
      const riser = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.034, 0.026), this.gunMetalMat);
      riser.position.set(0, 0.056, rz);
      g.add(riser);
    }

    const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.36, 18), this.gunMetalMat);
    scopeTube.rotation.x = Math.PI / 2;
    scopeTube.position.set(0, 0.088, -0.06);
    g.add(scopeTube);

    const bellFront = new THREE.Mesh(new THREE.CylinderGeometry(0.039, 0.025, 0.115, 18), this.gunMetalMat);
    bellFront.rotation.x = Math.PI / 2;
    bellFront.position.set(0, 0.088, -0.27);
    g.add(bellFront);

    const bellRear = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.032, 0.08, 18), this.gunMetalMat);
    bellRear.rotation.x = Math.PI / 2;
    bellRear.position.set(0, 0.088, 0.13);
    g.add(bellRear);

    const turretTop = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.028, 14), this.carbonMat);
    turretTop.position.set(0, 0.118, -0.05);
    g.add(turretTop);
    const turretSide = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.028, 14), this.carbonMat);
    turretSide.rotation.z = Math.PI / 2;
    turretSide.position.set(0.032, 0.088, -0.05);
    g.add(turretSide);

    const lensGlass = new THREE.Mesh(
      new THREE.CircleGeometry(0.028, 18),
      new THREE.MeshBasicMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.22 })
    );
    lensGlass.position.set(0, 0.088, 0.171);
    g.add(lensGlass);

    // 4-Stage Articulated Fluted Chrome Bolt Body + Bolt Handle
    const bolt = new THREE.Group();
    bolt.position.set(0, 0.025, 0.065);
    const boltCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.13, 12), this.steelMat);
    boltCyl.rotation.x = Math.PI / 2;
    boltCyl.position.z = -0.02;
    bolt.add(boltCyl);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.058, 8), this.steelMat);
    stem.rotation.z = Math.PI / 2;
    stem.position.set(0.038, -0.004, 0.025);
    bolt.add(stem);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 10), this.carbonMat);
    knob.position.set(0.068, -0.01, 0.025);
    bolt.add(knob);
    g.add(bolt);

    // Detachable .338 Box Magazine
    const mag = new THREE.Group();
    const magRestPos = new THREE.Vector3(0, -0.078, -0.075);
    mag.position.copy(magRestPos);
    const magBox = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.115, 0.098), this.gunMetalMat);
    mag.add(magBox);
    const magFloor = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.016, 0.104), this.polymerMat);
    magFloor.position.y = -0.058;
    mag.add(magFloor);
    g.add(mag);

    // Skeletonized Precision Buttstock + Adjustable Cheek Riser + Monopod
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.088, 0.28), this.fdeMat);
    stock.position.set(0, -0.012, 0.34);
    g.add(stock);
    const riser = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.034, 0.16), this.polymerMat);
    riser.position.set(0, 0.044, 0.32);
    g.add(riser);
    const buttPad = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.11, 0.024), this.polymerMat);
    buttPad.position.set(0, -0.014, 0.49);
    g.add(buttPad);

    const leftRestPos = new THREE.Vector3(-0.024, -0.042, -0.32);
    const leftRestRot = new THREE.Euler(0, 0, 0);
    const leftHand = this.buildOperatorArms(
      g,
      leftRestPos,
      leftRestRot,
      new THREE.Vector3(0.018, -0.072, 0.125),
      false
    );

    const flash = this.createStarburstFlash(1.7);
    flash.group.position.set(0, 0.025, -1.02);
    flash.light.position.set(0, 0.03, -1.08);
    g.add(flash.group, flash.light);

    return {
      group: g,
      muzzlePoint: new THREE.Vector3(0, 0.025, -0.99),
      ejectPoint: new THREE.Vector3(0.052, 0.032, 0.01),
      hipPos: new THREE.Vector3(0.23, -0.215, -0.44),
      adsPos: new THREE.Vector3(0, -0.088, -0.28),
      muzzleFlash: flash.group,
      muzzleLight: flash.light,
      boltPart: bolt,
      boltRestZ: 0.065,
      boltKickZ: 0.092,
      triggerPart: trigger,
      magPart: mag,
      magRestPos,
      leftHand,
      leftHandRestPos: leftRestPos,
      leftHandRestRot: leftRestRot,
      magGrabOffset: new THREE.Vector3(-0.015, -0.095, -0.075),
      chargeGrabOffset: new THREE.Vector3(0.04, 0.02, 0.09),
    };
  }

  private buildPistol(): WeaponRig {
    const g = new THREE.Group();

    // Machined Nitron Slide with Cocking Serrations & Ejection Port Cutout
    const slide = new THREE.Group();
    slide.position.set(0, 0.022, -0.045);

    const slideBody = new THREE.Mesh(new THREE.BoxGeometry(0.033, 0.036, 0.215), this.gunMetalMat);
    slide.add(slideBody);
    const slideTop = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.008, 0.212), this.gunMetalMat);
    slideTop.position.y = 0.02;
    slide.add(slideTop);

    // Rear slide serration grooves
    for (let z = 0.045; z <= 0.09; z += 0.011) {
      const groove = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.024, 0.004), this.polymerMat);
      groove.position.set(0, 0, z);
      slide.add(groove);
    }

    // Stainless Barrel Hood visible inside ejection port
    const barrelHood = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.014, 0.052), this.steelMat);
    barrelHood.position.set(0.008, 0.016, -0.015);
    slide.add(barrelHood);

    // Glowing 3-Dot Tritium Night Sights
    const sightBodyMat = this.polymerMat;
    const tritiumMat = new THREE.MeshBasicMaterial({ color: 0x4ade80 });
    const frontPost = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.009, 0.012), sightBodyMat);
    frontPost.position.set(0, 0.028, -0.095);
    slide.add(frontPost);
    const frontDot = new THREE.Mesh(new THREE.CircleGeometry(0.0022, 8), tritiumMat);
    frontDot.position.set(0, 0.029, -0.088);
    slide.add(frontDot);

    for (const sx of [-0.0085, 0.0085]) {
      const rearPost = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.009, 0.012), sightBodyMat);
      rearPost.position.set(sx, 0.028, 0.092);
      slide.add(rearPost);
      const rearDot = new THREE.Mesh(new THREE.CircleGeometry(0.002, 8), tritiumMat);
      rearDot.position.set(sx, 0.029, 0.099);
      slide.add(rearDot);
    }
    g.add(slide);

    // Exposed Barrel Crown
    const muzzleBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.04, 12), this.steelMat);
    muzzleBarrel.rotation.x = Math.PI / 2;
    muzzleBarrel.position.set(0, 0.02, -0.148);
    g.add(muzzleBarrel);

    // Lower Alloy Frame + Beaver-Tail + Trigger Guard + Curved Trigger + Hammer
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.031, 0.024, 0.2), this.polymerMat);
    frame.position.set(0, -0.006, -0.035);
    g.add(frame);

    const beaverTail = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.012, 0.035), this.polymerMat);
    beaverTail.position.set(0, 0.004, 0.072);
    beaverTail.rotation.x = -0.25;
    g.add(beaverTail);

    const hammer = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.018, 0.014), this.steelMat);
    hammer.position.set(0, 0.016, 0.068);
    hammer.rotation.x = -0.45;
    g.add(hammer);

    const tGuardBottom = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.005, 0.052), this.polymerMat);
    tGuardBottom.position.set(0, -0.042, -0.012);
    g.add(tGuardBottom);
    const tGuardFront = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.028, 0.006), this.polymerMat);
    tGuardFront.position.set(0, -0.028, -0.038);
    g.add(tGuardFront);
    const trigger = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.02, 0.007), this.steelMat);
    trigger.position.set(0, -0.026, -0.008);
    trigger.rotation.x = 0.28;
    g.add(trigger);

    // SureFire X300U Under-Barrel Tactical Light
    const tacLight = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.082, 12), this.gunMetalMat);
    tacLight.rotation.x = Math.PI / 2;
    tacLight.position.set(0, -0.025, -0.105);
    g.add(tacLight);
    const lightLens = new THREE.Mesh(
      new THREE.CircleGeometry(0.011, 12),
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe })
    );
    lightLens.position.set(0, -0.025, -0.147);
    g.add(lightLens);

    // Stippled Ergonomic Grip + Detachable 15-Round Steel Magazine
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.033, 0.11, 0.052), this.polymerMat);
    grip.position.set(0, -0.066, 0.036);
    grip.rotation.x = 0.22;
    g.add(grip);

    const mag = new THREE.Group();
    const magRestPos = new THREE.Vector3(0, -0.072, 0.038);
    mag.position.copy(magRestPos);
    const magSteel = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.105, 0.038), this.steelMat);
    magSteel.rotation.x = 0.22;
    mag.add(magSteel);
    const magPad = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.014, 0.054), this.polymerMat);
    magPad.position.set(0, -0.055, 0.012);
    magPad.rotation.x = 0.22;
    mag.add(magPad);
    g.add(mag);

    const leftRestPos = new THREE.Vector3(-0.022, -0.074, 0.026);
    const leftRestRot = new THREE.Euler(0, 0.15, 0);
    const leftHand = this.buildOperatorArms(
      g,
      leftRestPos,
      leftRestRot,
      new THREE.Vector3(0.015, -0.078, 0.048),
      true
    );

    const flash = this.createStarburstFlash(0.68);
    flash.group.position.set(0, 0.022, -0.2);
    flash.light.position.set(0, 0.022, -0.26);
    g.add(flash.group, flash.light);

    return {
      group: g,
      muzzlePoint: new THREE.Vector3(0, 0.022, -0.18),
      ejectPoint: new THREE.Vector3(0.028, 0.038, -0.015),
      hipPos: new THREE.Vector3(0.19, -0.195, -0.36),
      adsPos: new THREE.Vector3(0, -0.05, -0.28),
      muzzleFlash: flash.group,
      muzzleLight: flash.light,
      boltPart: slide,
      boltRestZ: -0.045,
      boltKickZ: 0.064,
      triggerPart: trigger,
      magPart: mag,
      magRestPos,
      leftHand,
      leftHandRestPos: leftRestPos,
      leftHandRestRot: leftRestRot,
      magGrabOffset: new THREE.Vector3(-0.012, -0.135, 0.055),
      chargeGrabOffset: new THREE.Vector3(-0.016, 0.028, 0.04),
    };
  }

  public setWeapon(id: WeaponId) {
    this.activeId = id;
    this.inspectTimer = 0;
    this.sniperBoltTimer = 0;
    (Object.keys(this.rigs) as WeaponId[]).forEach((k) => {
      this.rigs[k].group.visible = k === id;
      this.rigs[k].muzzleFlash.visible = false;
      this.rigs[k].muzzleLight.intensity = 0;
    });
  }

  public triggerInspect() {
    this.inspectTimer = this.inspectDuration;
  }

  public triggerLandingImpulse(fallSpeed: number) {
    const strength = Math.min(0.65, Math.max(0.08, fallSpeed * 0.045));
    this.landVelY -= strength * 1.4;
  }

  public triggerShot() {
    this.inspectTimer = 0;
    if (this.activeId === 'sniper') {
      this.recoilVelZ += 2.35;
      this.recoilVelPitch += 3.8;
      this.recoilVelRoll += (Math.random() - 0.5) * 1.6;
      this.sniperBoltTimer = this.sniperBoltDuration;
      this.sniperEjectedForCycle = false;
    } else if (this.activeId === 'pistol') {
      this.recoilVelZ += 1.25;
      this.recoilVelPitch += 2.6;
      this.recoilVelRoll += (Math.random() - 0.5) * 1.3;
      this.boltKick = 1.0;
    } else {
      this.recoilVelZ += 0.96;
      this.recoilVelPitch += 1.18;
      this.recoilVelRoll += (Math.random() - 0.5) * 1.15;
      this.boltKick = 1.0;
    }

    this.flashTimer = 0.052;
    const rig = this.rigs[this.activeId];
    rig.muzzleFlash.visible = true;
    rig.muzzleFlash.rotation.z = Math.random() * Math.PI * 2;
    rig.muzzleLight.intensity = this.activeId === 'sniper' ? 7.5 : 4.2;
  }

  public getEjectionWorldPosition(out: THREE.Vector3): THREE.Vector3 {
    const rig = this.rigs[this.activeId];
    rig.group.updateMatrixWorld(true);
    out.copy(rig.ejectPoint);
    return rig.group.localToWorld(out);
  }

  public getMuzzleWorldPosition(out: THREE.Vector3): THREE.Vector3 {
    const rig = this.rigs[this.activeId];
    rig.group.updateMatrixWorld(true);
    out.copy(rig.muzzlePoint);
    return rig.group.localToWorld(out);
  }

  public addSway(dx: number, dy: number) {
    this.swayX = Math.max(-0.044, Math.min(0.044, this.swayX - dx * 0.00022));
    this.swayY = Math.max(-0.034, Math.min(0.034, this.swayY + dy * 0.00022));
    this.swayRoll = Math.max(-0.085, Math.min(0.085, this.swayRoll - dx * 0.00045));
  }

  public update(
    dt: number,
    moveSpeed: number,
    isSprinting: boolean,
    isTacSprint: boolean,
    isSliding: boolean,
    isAds: boolean,
    isReloading: boolean,
    reloadProgress: number,
    swapProgress: number,
    hideForScope: boolean,
    wallBlocked: boolean
  ) {
    const rig = this.rigs[this.activeId];
    rig.group.visible = !hideForScope;

    // Toggle visible hipfire PEQ-15 green laser on AR
    if (rig.laserBeam) {
      rig.laserBeam.visible = !isAds && !isReloading && !isSprinting && !hideForScope;
    }

    // High-FPS spring-damper integration (sub-stepped if frame > 16ms for unconditional stability)
    const steps = dt > 0.02 ? 2 : 1;
    const sdt = dt / steps;
    for (let i = 0; i < steps; i++) {
      // Recoil Z spring
      const fZ = -260 * this.recoilZ - 26 * this.recoilVelZ;
      this.recoilVelZ += fZ * sdt;
      this.recoilZ += this.recoilVelZ * sdt;

      // Recoil Pitch spring
      const fP = -230 * this.recoilPitch - 24 * this.recoilVelPitch;
      this.recoilVelPitch += fP * sdt;
      this.recoilPitch += this.recoilVelPitch * sdt;

      // Recoil Roll spring
      const fR = -210 * this.recoilRoll - 22 * this.recoilVelRoll;
      this.recoilVelRoll += fR * sdt;
      this.recoilRoll += this.recoilVelRoll * sdt;

      // Landing knee-compression dip spring
      const fL = -165 * this.landDipY - 19 * this.landVelY;
      this.landVelY += fL * sdt;
      this.landDipY += this.landVelY * sdt;
    }

    this.boltKick = THREE.MathUtils.lerp(this.boltKick, 0, Math.min(1, dt * 26));
    this.swayX = THREE.MathUtils.lerp(this.swayX, 0, Math.min(1, dt * 12));
    this.swayY = THREE.MathUtils.lerp(this.swayY, 0, Math.min(1, dt * 12));
    this.swayRoll = THREE.MathUtils.lerp(this.swayRoll, 0, Math.min(1, dt * 10));

    this.adsAlpha = THREE.MathUtils.lerp(this.adsAlpha, isAds && !isReloading ? 1 : 0, Math.min(1, dt * 16));
    this.tacSprintAlpha = THREE.MathUtils.lerp(
      this.tacSprintAlpha,
      isTacSprint && !isAds && !isReloading && !isSliding ? 1 : 0,
      Math.min(1, dt * 12)
    );
    this.slideAlpha = THREE.MathUtils.lerp(this.slideAlpha, isSliding ? 1 : 0, Math.min(1, dt * 14));
    this.wallTuckAlpha = THREE.MathUtils.lerp(
      this.wallTuckAlpha,
      wallBlocked && !isAds ? 1 : 0,
      Math.min(1, dt * 12)
    );

    if (isAds || isSprinting || isReloading || isSliding) this.inspectTimer = 0;

    // Trigger finger pull feedback
    if (rig.triggerPart) {
      rig.triggerPart.rotation.x = 0.25 + this.boltKick * 0.32;
    }

    // 4-Stage Bolt-Action Sniper Rechamber OR Semi/Auto Reciprocating Bolt/Slide
    if (this.activeId === 'sniper' && rig.boltPart) {
      if (this.sniperBoltTimer > 0) {
        this.sniperBoltTimer = Math.max(0, this.sniperBoltTimer - dt);
        const p = 1 - this.sniperBoltTimer / this.sniperBoltDuration; // 0 -> 1
        let handleLift = 0;
        let pullBack = 0;
        if (p < 0.16) {
          // Wait briefly right after muzzle blast
          handleLift = 0;
        } else if (p < 0.36) {
          // 1. Lift bolt handle up 60 deg
          handleLift = ((p - 0.16) / 0.2) * 1.05;
        } else if (p < 0.6) {
          // 2. Pull chrome bolt straight back & eject .338 casing!
          handleLift = 1.05;
          pullBack = Math.sin(((p - 0.36) / 0.24) * (Math.PI / 2));
          if (p > 0.5 && !this.sniperEjectedForCycle) {
            this.sniperEjectedForCycle = true;
            this.onDelayedCasingEject?.();
          }
        } else if (p < 0.82) {
          // 3. Push fresh round forward into battery
          handleLift = 1.05;
          pullBack = 1 - (p - 0.6) / 0.22;
        } else {
          // 4. Lock bolt handle down
          handleLift = (1 - (p - 0.82) / 0.18) * 1.05;
          pullBack = 0;
        }
        rig.boltPart.rotation.z = handleLift;
        rig.boltPart.position.z = rig.boltRestZ + pullBack * rig.boltKickZ;
      } else {
        rig.boltPart.rotation.z = 0;
        rig.boltPart.position.z = rig.boltRestZ;
      }
    } else if (rig.boltPart) {
      rig.boltPart.position.z = rig.boltRestZ + this.boltKick * rig.boltKickZ;
    }

    // Multi-Stage Left-Hand Tactical Reload + Magazine & Charging Handle Choreography
    let reloadDrop = 0;
    let reloadRotZ = 0;
    let reloadRotX = 0;
    let seatJoltY = 0;

    if (isReloading) {
      const p = reloadProgress;
      if (rig.magPart) {
        if (p < 0.18) {
          // Left hand moves from handguard to grasp magazine
          const k = p / 0.18;
          rig.leftHand.position.lerpVectors(rig.leftHandRestPos, rig.magGrabOffset, k);
          rig.magPart.position.copy(rig.magRestPos);
        } else if (p < 0.44) {
          // Pull spent mag down out of magwell
          const k = (p - 0.18) / 0.26;
          const dropY = Math.sin(k * (Math.PI / 2)) * 0.24;
          rig.magPart.position.set(rig.magRestPos.x, rig.magRestPos.y - dropY, rig.magRestPos.z + dropY * 0.2);
          rig.leftHand.position.set(rig.magGrabOffset.x, rig.magGrabOffset.y - dropY, rig.magGrabOffset.z + dropY * 0.2);
        } else if (p < 0.66) {
          // Drive fresh mag up & seat into magwell
          const k = (p - 0.44) / 0.22;
          const dropY = (1 - k) * 0.24;
          rig.magPart.position.set(rig.magRestPos.x, rig.magRestPos.y - dropY, rig.magRestPos.z + dropY * 0.15);
          rig.leftHand.position.set(rig.magGrabOffset.x, rig.magGrabOffset.y - dropY, rig.magGrabOffset.z + dropY * 0.15);
          if (k > 0.85) seatJoltY = Math.sin(((k - 0.85) / 0.15) * Math.PI) * 0.026;
        } else if (p < 0.86) {
          // Reach up & rack charging handle / slide / bolt!
          rig.magPart.position.copy(rig.magRestPos);
          const k = (p - 0.66) / 0.2;
          const rackPull = Math.sin(k * Math.PI);
          rig.leftHand.position.lerpVectors(rig.magGrabOffset, rig.chargeGrabOffset, Math.min(1, k * 1.8));
          rig.leftHand.position.z += rackPull * 0.055;
          if (rig.chargePart) {
            rig.chargePart.position.z = (rig.chargeRestZ ?? 0) + rackPull * 0.068;
          } else if (rig.boltPart) {
            rig.boltPart.position.z = rig.boltRestZ + rackPull * rig.boltKickZ;
            if (this.activeId === 'sniper') rig.boltPart.rotation.z = rackPull * 0.95;
          }
        } else {
          // Smooth return to C-clamp grip
          if (rig.chargePart) rig.chargePart.position.z = rig.chargeRestZ ?? 0;
          const k = (p - 0.86) / 0.14;
          rig.leftHand.position.lerpVectors(rig.chargeGrabOffset, rig.leftHandRestPos, k);
        }
      }

      const env = Math.sin(p * Math.PI);
      reloadDrop = -env * 0.065 + seatJoltY;
      reloadRotZ = env * 0.44;
      reloadRotX = env * 0.16;
    } else {
      if (rig.magPart) rig.magPart.position.copy(rig.magRestPos);
      if (rig.chargePart) rig.chargePart.position.z = rig.chargeRestZ ?? 0;
      rig.leftHand.position.lerp(rig.leftHandRestPos, Math.min(1, dt * 18));
      rig.leftHand.rotation.copy(rig.leftHandRestRot);
    }

    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0) {
        rig.muzzleFlash.visible = false;
        rig.muzzleLight.intensity = 0;
      }
    }

    // Natural Lissajous figure-8 walk/sprint bob & idle breathing
    const bobRate = isTacSprint ? 15.2 : isSprinting ? 13.0 : 8.6;
    const bobAmp =
      moveSpeed > 0.35 && !isSliding
        ? isAds
          ? 0.0018
          : isTacSprint
            ? 0.024
            : isSprinting
              ? 0.017
              : 0.0085
        : 0.0018;
    this.bobTime += dt * (moveSpeed > 0.35 && !isSliding ? bobRate : 1.65);
    const bobX = Math.cos(this.bobTime * 0.5) * bobAmp;
    const bobY = Math.abs(Math.sin(this.bobTime)) * bobAmp * 1.15;

    const tx = THREE.MathUtils.lerp(rig.hipPos.x, rig.adsPos.x, this.adsAlpha);
    const ty = THREE.MathUtils.lerp(rig.hipPos.y, rig.adsPos.y, this.adsAlpha);
    const tz = THREE.MathUtils.lerp(rig.hipPos.z, rig.adsPos.z, this.adsAlpha);

    // Weapon Inspect animation (press F)
    let inspX = 0, inspY = 0, inspRotY = 0, inspRotZ = 0;
    if (this.inspectTimer > 0) {
      this.inspectTimer = Math.max(0, this.inspectTimer - dt);
      const t = 1 - this.inspectTimer / this.inspectDuration;
      const env = Math.sin(t * Math.PI);
      inspX = -env * 0.085;
      inspY = env * 0.055;
      inspRotY = Math.sin(t * Math.PI * 2) * 0.52;
      inspRotZ = env * 0.48;
    }

    const swapDrop = swapProgress < 1 ? -Math.pow(1 - swapProgress, 2) * 0.32 : 0;

    // Standard Sprint vs Tactical Sprint (CoD Modern Warfare high-port rifle pose)
    const normalSprintAlpha = isSprinting && !isTacSprint && !isAds && !isSliding ? 1 : 0;
    const sprintRotY = normalSprintAlpha * 0.42 + this.tacSprintAlpha * 0.18;
    const sprintRotX = normalSprintAlpha * -0.22 + this.tacSprintAlpha * 0.58;
    const sprintRotZ = this.tacSprintAlpha * -0.42;
    const tacPosX = -this.tacSprintAlpha * 0.08;
    const tacPosY = this.tacSprintAlpha * 0.075;

    // Combat Slide Dutch-cant pose
    const slideCantZ = -this.slideAlpha * 0.54;
    const slidePosX = -this.slideAlpha * 0.06;
    const slidePosY = -this.slideAlpha * 0.035;

    // Wall-proximity tuck
    const wallBackZ = this.wallTuckAlpha * 0.14;
    const wallPitchX = this.wallTuckAlpha * 0.45;

    rig.group.position.set(
      tx + bobX + this.swayX * (1 - this.adsAlpha * 0.78) + inspX + tacPosX + slidePosX,
      ty - bobY + this.swayY * (1 - this.adsAlpha * 0.78) + reloadDrop + swapDrop + inspY + this.landDipY + tacPosY + slidePosY,
      tz + this.recoilZ + wallBackZ
    );

    rig.group.rotation.set(
      this.recoilPitch + sprintRotX + reloadRotX + wallPitchX,
      THREE.MathUtils.lerp(rig.group.rotation.y, sprintRotY + inspRotY, Math.min(1, dt * 12)),
      this.recoilRoll + this.swayRoll * (1 - this.adsAlpha * 0.8) + reloadRotZ + inspRotZ + sprintRotZ + slideCantZ
    );
  }
}
