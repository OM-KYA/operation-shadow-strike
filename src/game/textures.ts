import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  return [canvas, ctx];
}

function addNoise(ctx: CanvasRenderingContext2D, w: number, h: number, amount = 18) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * amount * 2;
    d[i] = Math.max(0, Math.min(255, d[i] + n));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
  }
  ctx.putImageData(img, 0, 0);
}

function wrapColorTexture(canvas: HTMLCanvasElement, rx = 1, ry = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function wrapDataTexture(canvas: HTMLCanvasElement, rx = 1, ry = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.anisotropy = 4;
  return tex;
}

/** Converts grayscale luminance of a canvas into a crisp tangent-space RGB normal map */
function createNormalFromCanvas(src: HTMLCanvasElement, strength = 2.4, rx = 1, ry = 1): THREE.CanvasTexture {
  const w = src.width;
  const h = src.height;
  const sCtx = src.getContext('2d', { willReadFrequently: true })!;
  const sData = sCtx.getImageData(0, 0, w, h).data;

  const [nCv, nCtx] = makeCanvas(w, h);
  const out = nCtx.createImageData(w, h);
  const oData = out.data;

  const lumAt = (x: number, y: number): number => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    const idx = (wy * w + wx) * 4;
    return (sData[idx] * 0.299 + sData[idx + 1] * 0.587 + sData[idx + 2] * 0.114) / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = lumAt(x - 1, y - 1);
      const t = lumAt(x, y - 1);
      const tr = lumAt(x + 1, y - 1);
      const l = lumAt(x - 1, y);
      const r = lumAt(x + 1, y);
      const bl = lumAt(x - 1, y + 1);
      const b = lumAt(x, y + 1);
      const br = lumAt(x + 1, y + 1);

      const dX = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const dY = (bl + 2 * b + br) - (tl + 2 * t + tr);

      let nx = -dX * strength;
      let ny = -dY * strength;
      let nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const idx = (y * w + x) * 4;
      oData[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      oData[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      oData[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      oData[idx + 3] = 255;
    }
  }
  nCtx.putImageData(out, 0, 0);
  return wrapDataTexture(nCv, rx, ry);
}

export interface TexturePack {
  ground: THREE.CanvasTexture;
  groundNormal: THREE.CanvasTexture;
  asphalt: THREE.CanvasTexture;
  asphaltNormal: THREE.CanvasTexture;
  concrete: THREE.CanvasTexture;
  concreteNormal: THREE.CanvasTexture;
  buildingWall: THREE.CanvasTexture;
  buildingWallNormal: THREE.CanvasTexture;
  containerGreen: THREE.CanvasTexture;
  containerRust: THREE.CanvasTexture;
  containerTan: THREE.CanvasTexture;
  containerBlue: THREE.CanvasTexture;
  containerNormal: THREE.CanvasTexture;
  crateWood: THREE.CanvasTexture;
  crateNormal: THREE.CanvasTexture;
  sandbag: THREE.CanvasTexture;
  sandbagNormal: THREE.CanvasTexture;
  metalDark: THREE.CanvasTexture;
  targetBullseye: THREE.CanvasTexture;
  camoEnemy: THREE.CanvasTexture;
  camoAlly: THREE.CanvasTexture;
  camoPlayer: THREE.CanvasTexture;
  corduraCoyote: THREE.CanvasTexture;
  corduraBlack: THREE.CanvasTexture;
  fabricNormal: THREE.CanvasTexture;
  gunMetal: THREE.CanvasTexture;
  gunMetalBump: THREE.CanvasTexture;
  gunMetalNormal: THREE.CanvasTexture;
  gunMetalRoughness: THREE.CanvasTexture;
  polymerGrip: THREE.CanvasTexture;
  polymerNormal: THREE.CanvasTexture;
  carbonFiber: THREE.CanvasTexture;
  sleeveCamo: THREE.CanvasTexture;
  skinTone: THREE.CanvasTexture;
  muzzleFlashTex: THREE.CanvasTexture;
  smokePuffTex: THREE.CanvasTexture;
  contactShadowTex: THREE.CanvasTexture;
  bulletHoleTex: THREE.CanvasTexture;
}

export function createCamoTexture(palette: [string, string, string, string, string]): THREE.CanvasTexture {
  const [cv, ctx] = makeCanvas(256, 256);
  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, palette[0]);
  grad.addColorStop(1, palette[1]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // MultiCam-style layered organic macro + micro shapes
  for (let i = 0; i < 85; i++) {
    ctx.fillStyle = palette[1 + (i % 4)];
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const rw = 10 + Math.random() * 34;
    const rh = 5 + Math.random() * 18;
    ctx.beginPath();
    ctx.ellipse(x, y, rw, rh, Math.random() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  // Micro-flecks (Crye precision spots)
  for (let i = 0; i < 140; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(235,228,205,0.35)' : 'rgba(24,26,22,0.42)';
    ctx.beginPath();
    ctx.arc(Math.random() * 256, Math.random() * 256, 1.5 + Math.random() * 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Ripstop tactical fabric cross-grid
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  for (let y = 0; y < 256; y += 4) ctx.fillRect(0, y, 256, 1);
  for (let x = 0; x < 256; x += 4) ctx.fillRect(x, 0, 1, 256);
  addNoise(ctx, 256, 256, 8);
  return wrapColorTexture(cv, 2, 2);
}

function createCorduraTexture(baseHex: string, rx = 2, ry = 2): THREE.CanvasTexture {
  const [cv, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 128);
  // 1000D ballistic nylon basketweave
  for (let y = 0; y < 128; y += 4) {
    for (let x = 0; x < 128; x += 4) {
      const alt = ((x + y) / 4) % 2 === 0;
      ctx.fillStyle = alt ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(x, y, 3, 2);
    }
  }
  addNoise(ctx, 128, 128, 9);
  return wrapColorTexture(cv, rx, ry);
}

function createFabricNormal(): THREE.CanvasTexture {
  const [cv, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 4) {
    for (let x = 0; x < 128; x += 4) {
      ctx.fillStyle = ((x + y) / 4) % 2 === 0 ? '#a2a2a2' : '#5e5e5e';
      ctx.fillRect(x, y, 3, 2);
    }
  }
  return createNormalFromCanvas(cv, 1.5, 4, 4);
}

export function createGunMetalTextures(): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const [cv, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#20242b';
  ctx.fillRect(0, 0, 256, 256);
  // Anodized CNC brushed grain
  for (let y = 0; y < 256; y++) {
    const shade = 28 + Math.floor(Math.random() * 12);
    ctx.fillStyle = `rgb(${shade},${shade + 3},${shade + 7})`;
    ctx.fillRect(0, y, 256, 1);
  }
  // Subtle metallic wear scratches & oil sheen variation
  ctx.strokeStyle = 'rgba(205,215,230,0.16)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 70; i++) {
    const sx = Math.random() * 256;
    const sy = Math.random() * 256;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + (Math.random() - 0.5) * 34, sy + (Math.random() - 0.5) * 6);
    ctx.stroke();
  }
  addNoise(ctx, 256, 256, 6);

  const [rCv, rCtx] = makeCanvas(256, 256);
  rCtx.fillStyle = '#5c5c5c';
  rCtx.fillRect(0, 0, 256, 256);
  // Smudges / oil patches (darker = shinier)
  for (let i = 0; i < 24; i++) {
    rCtx.fillStyle = i % 2 === 0 ? 'rgba(30,30,30,0.3)' : 'rgba(135,135,135,0.22)';
    rCtx.beginPath();
    rCtx.ellipse(Math.random() * 256, Math.random() * 256, 18 + Math.random() * 32, 8 + Math.random() * 18, 0.2, 0, Math.PI * 2);
    rCtx.fill();
  }
  addNoise(rCtx, 256, 256, 18);

  return {
    map: wrapColorTexture(cv, 1, 1),
    bump: wrapDataTexture(rCv, 1, 1),
    normal: createNormalFromCanvas(cv, 1.6, 2, 2),
    roughness: wrapDataTexture(rCv, 1, 1),
  };
}

export function createPolymerGripTexture(): { map: THREE.CanvasTexture; normal: THREE.CanvasTexture } {
  const [cv, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = '#1b1e23';
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 2; y < 128; y += 4) {
    for (let x = (y % 8 === 2 ? 1 : 3); x < 128; x += 4) {
      ctx.fillStyle = 'rgba(255,255,255,0.09)';
      ctx.fillRect(x, y, 2, 2);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(x + 1, y + 1, 2, 2);
    }
  }
  addNoise(ctx, 128, 128, 6);
  return {
    map: wrapColorTexture(cv, 3, 3),
    normal: createNormalFromCanvas(cv, 2.2, 3, 3),
  };
}

function createCarbonFiberTexture(): THREE.CanvasTexture {
  const [cv, ctx] = makeCanvas(64, 64);
  ctx.fillStyle = '#16191e';
  ctx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 8) {
    for (let x = 0; x < 64; x += 8) {
      const shift = (y / 8) % 2 === 0 ? 0 : 4;
      ctx.fillStyle = '#282d36';
      ctx.fillRect((x + shift) % 64, y, 4, 6);
      ctx.fillStyle = '#383f4b';
      ctx.fillRect((x + shift) % 64, y, 4, 2);
    }
  }
  return wrapColorTexture(cv, 3, 3);
}

function createSkinTexture(): THREE.CanvasTexture {
  const [cv, ctx] = makeCanvas(128, 128);
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, '#c69372');
  grad.addColorStop(0.5, '#cf9d7c');
  grad.addColorStop(1, '#b48162');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  // Subtle warm subsurface variation & pores
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(185,110,92,0.08)' : 'rgba(235,195,165,0.07)';
    ctx.beginPath();
    ctx.arc(Math.random() * 128, Math.random() * 128, 3 + Math.random() * 9, 0, Math.PI * 2);
    ctx.fill();
  }
  addNoise(ctx, 128, 128, 5);
  return wrapColorTexture(cv, 1, 1);
}

function createMuzzleFlashTexture(): THREE.CanvasTexture {
  const [cv, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);
  const cx = 128;
  const cy = 128;

  // Outer fiery orange corona
  const outer = ctx.createRadialGradient(cx, cy, 4, cx, cy, 122);
  outer.addColorStop(0, 'rgba(255,255,240,1)');
  outer.addColorStop(0.18, 'rgba(255,232,145,0.95)');
  outer.addColorStop(0.45, 'rgba(255,145,25,0.55)');
  outer.addColorStop(0.78, 'rgba(235,68,12,0.14)');
  outer.addColorStop(1, 'rgba(235,68,12,0)');
  ctx.fillStyle = outer;
  ctx.beginPath();
  ctx.arc(cx, cy, 122, 0, Math.PI * 2);
  ctx.fill();

  // Sharp gas-jet spikes (suppressor/brake vents)
  for (let i = 0; i < 8; i++) {
    const ang = (i * Math.PI) / 4 + (i % 2 === 0 ? 0 : 0.08);
    const len = i % 2 === 0 ? 124 : 86;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    const spikeGrad = ctx.createLinearGradient(0, 0, len, 0);
    spikeGrad.addColorStop(0, 'rgba(255,252,220,0.95)');
    spikeGrad.addColorStop(0.5, 'rgba(255,175,55,0.65)');
    spikeGrad.addColorStop(1, 'rgba(255,90,10,0)');
    ctx.fillStyle = spikeGrad;
    ctx.beginPath();
    ctx.moveTo(0, -13);
    ctx.lineTo(len, 0);
    ctx.lineTo(0, 13);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSmokePuffTexture(): THREE.CanvasTexture {
  const [cv, ctx] = makeCanvas(128, 128);
  ctx.clearRect(0, 0, 128, 128);
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  g.addColorStop(0, 'rgba(225,228,232,0.65)');
  g.addColorStop(0.45, 'rgba(195,200,206,0.32)');
  g.addColorStop(1, 'rgba(160,165,172,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(64, 64, 60, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const [cv, ctx] = makeCanvas(128, 128);
  ctx.clearRect(0, 0, 128, 128);
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  g.addColorStop(0, 'rgba(8,10,14,0.62)');
  g.addColorStop(0.55, 'rgba(8,10,14,0.28)');
  g.addColorStop(1, 'rgba(8,10,14,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(64, 64, 60, 0, Math.PI * 2);
  ctx.fill();
  return new THREE.CanvasTexture(cv);
}

function createBulletHoleTexture(): THREE.CanvasTexture {
  const [cv, ctx] = makeCanvas(64, 64);
  ctx.clearRect(0, 0, 64, 64);
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 28);
  g.addColorStop(0, 'rgba(10,12,15,0.95)');
  g.addColorStop(0.32, 'rgba(25,28,32,0.85)');
  g.addColorStop(0.58, 'rgba(95,90,82,0.45)');
  g.addColorStop(1, 'rgba(95,90,82,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(32, 32, 28, 0, Math.PI * 2);
  ctx.fill();
  // Radial spall cracks
  ctx.strokeStyle = 'rgba(20,22,26,0.55)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 + Math.random() * 0.4;
    ctx.beginPath();
    ctx.moveTo(32, 32);
    ctx.lineTo(32 + Math.cos(a) * 24, 32 + Math.sin(a) * 24);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSkyTexture(): THREE.CanvasTexture {
  const [cv, ctx] = makeCanvas(1024, 512);
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#163558');
  grad.addColorStop(0.24, '#3d6f9c');
  grad.addColorStop(0.45, '#9ab5c7');
  grad.addColorStop(0.54, '#e5d4ba');
  grad.addColorStop(0.66, '#bfa382');
  grad.addColorStop(1.0, '#7d6952');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  // Layered high-altitude clouds
  for (let i = 0; i < 55; i++) {
    const cx = Math.random() * 1024;
    const cy = 58 + Math.random() * 185;
    const rx = 45 + Math.random() * 125;
    const ry = 7 + Math.random() * 22;
    const cGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, rx);
    cGrad.addColorStop(0, 'rgba(255, 249, 238, 0.28)');
    cGrad.addColorStop(1, 'rgba(255, 249, 238, 0)');
    ctx.fillStyle = cGrad;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Warm golden-hour sun corona
  const sunX = 720;
  const sunY = 172;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 3, sunX, sunY, 150);
  sunGlow.addColorStop(0, 'rgba(255, 253, 240, 1)');
  sunGlow.addColorStop(0.1, 'rgba(255, 232, 178, 0.78)');
  sunGlow.addColorStop(0.4, 'rgba(255, 198, 120, 0.2)');
  sunGlow.addColorStop(1, 'rgba(255, 198, 120, 0)');
  ctx.fillStyle = sunGlow;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 150, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTexturePack(): TexturePack {
  // 1. Arid desert hardpack + gravel stones
  const [gC, gCtx] = makeCanvas(512, 512);
  gCtx.fillStyle = '#8b7a61';
  gCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 150; i++) {
    gCtx.fillStyle = i % 2 === 0 ? 'rgba(104,89,66,0.38)' : 'rgba(164,148,118,0.3)';
    gCtx.beginPath();
    gCtx.arc(Math.random() * 512, Math.random() * 512, 8 + Math.random() * 34, 0, Math.PI * 2);
    gCtx.fill();
  }
  for (let i = 0; i < 950; i++) {
    gCtx.fillStyle = Math.random() > 0.5 ? '#655642' : '#b2a084';
    gCtx.fillRect(Math.random() * 512, Math.random() * 512, 2 + Math.random() * 3.5, 2 + Math.random() * 2.5);
  }
  addNoise(gCtx, 512, 512, 13);

  // 2. Weathered Asphalt road
  const [aC, aCtx] = makeCanvas(256, 256);
  aCtx.fillStyle = '#2a2d33';
  aCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 280; i++) {
    aCtx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.12)';
    aCtx.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 6, 2);
  }
  // Tar repair cracks
  aCtx.strokeStyle = 'rgba(16,18,22,0.55)';
  aCtx.lineWidth = 1.5;
  for (let i = 0; i < 6; i++) {
    aCtx.beginPath();
    let cx = Math.random() * 256;
    let cy = 0;
    aCtx.moveTo(cx, cy);
    while (cy < 256) {
      cy += 24;
      cx += (Math.random() - 0.5) * 18;
      aCtx.lineTo(cx, cy);
    }
    aCtx.stroke();
  }
  addNoise(aCtx, 256, 256, 14);

  // 3. Formwork tactical concrete
  const [cC, cCtx] = makeCanvas(256, 256);
  cCtx.fillStyle = '#8b8e92';
  cCtx.fillRect(0, 0, 256, 256);
  cCtx.strokeStyle = 'rgba(38,40,44,0.38)';
  cCtx.lineWidth = 2;
  cCtx.strokeRect(2, 2, 252, 252);
  cCtx.beginPath();
  cCtx.moveTo(0, 128);
  cCtx.lineTo(256, 128);
  cCtx.stroke();
  // Formwork tie holes
  for (const [hx, hy] of [[36, 44], [220, 44], [36, 212], [220, 212]]) {
    cCtx.fillStyle = 'rgba(35,38,42,0.55)';
    cCtx.beginPath();
    cCtx.arc(hx, hy, 4, 0, Math.PI * 2);
    cCtx.fill();
  }
  for (let i = 0; i < 22; i++) {
    cCtx.fillStyle = 'rgba(52,55,58,0.13)';
    cCtx.fillRect(Math.random() * 256, Math.random() * 256, 10 + Math.random() * 28, 28 + Math.random() * 64);
  }
  addNoise(cCtx, 256, 256, 13);

  // 4. Abandoned plaster/block building wall
  const [bC, bCtx] = makeCanvas(256, 256);
  bCtx.fillStyle = '#a59a88';
  bCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    bCtx.strokeStyle = 'rgba(62,55,46,0.28)';
    bCtx.lineWidth = 2;
    bCtx.beginPath();
    bCtx.moveTo(0, y);
    bCtx.lineTo(256, y);
    bCtx.stroke();
    const off = (y / 32) % 2 === 0 ? 0 : 32;
    for (let x = off; x < 256; x += 64) {
      bCtx.beginPath();
      bCtx.moveTo(x, y);
      bCtx.lineTo(x, y + 32);
      bCtx.stroke();
    }
  }
  const grad = bCtx.createLinearGradient(0, 165, 0, 256);
  grad.addColorStop(0, 'rgba(52,46,38,0)');
  grad.addColorStop(1, 'rgba(52,46,38,0.48)');
  bCtx.fillStyle = grad;
  bCtx.fillRect(0, 165, 256, 91);
  addNoise(bCtx, 256, 256, 12);

  // Corrugated height reference for 3D container ribs normal map
  const [ribCv, ribCtx] = makeCanvas(256, 256);
  ribCtx.fillStyle = '#808080';
  ribCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 16) {
    ribCtx.fillStyle = '#d4d4d4';
    ribCtx.fillRect(x, 14, 7, 228);
    ribCtx.fillStyle = '#383838';
    ribCtx.fillRect(x + 7, 14, 7, 228);
  }
  ribCtx.fillStyle = '#b8b8b8';
  ribCtx.fillRect(0, 0, 256, 14);
  ribCtx.fillRect(0, 242, 256, 14);

  const makeContainer = (base: string, dark: string, light: string, code: string) => {
    const [cv, ctx] = makeCanvas(256, 256);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 16) {
      ctx.fillStyle = dark;
      ctx.fillRect(x, 14, 5, 228);
      ctx.fillStyle = light;
      ctx.fillRect(x + 5, 14, 3, 228);
    }
    ctx.fillStyle = dark;
    ctx.fillRect(0, 0, 256, 14);
    ctx.fillRect(0, 242, 256, 14);
    ctx.fillStyle = 'rgba(242,242,236,0.65)';
    ctx.font = 'bold 20px monospace';
    ctx.fillText(code, 22, 54);
    ctx.font = 'bold 11px monospace';
    ctx.fillText('22G1  MAX GROSS 30,480KG', 22, 72);
    for (let i = 0; i < 18; i++) {
      ctx.fillStyle = 'rgba(65,36,18,0.18)';
      ctx.fillRect(Math.random() * 256, Math.random() * 220, 4 + Math.random() * 14, 24 + Math.random() * 52);
    }
    addNoise(ctx, 256, 256, 8);
    return wrapColorTexture(cv, 1, 1);
  };

  // 5. Military wooden supply crate
  const [wC, wCtx] = makeCanvas(256, 256);
  wCtx.fillStyle = '#8b6a46';
  wCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    wCtx.strokeStyle = 'rgba(48,32,16,0.6)';
    wCtx.lineWidth = 3;
    wCtx.strokeRect(0, y, 256, 32);
  }
  wCtx.strokeStyle = '#5c4329';
  wCtx.lineWidth = 18;
  wCtx.strokeRect(9, 9, 238, 238);
  wCtx.beginPath();
  wCtx.moveTo(12, 12);
  wCtx.lineTo(244, 244);
  wCtx.stroke();
  addNoise(wCtx, 256, 256, 10);

  // 6. Sandbag weave
  const [sC, sCtx] = makeCanvas(128, 128);
  sCtx.fillStyle = '#b4a282';
  sCtx.fillRect(0, 0, 128, 128);
  sCtx.strokeStyle = 'rgba(102,88,62,0.42)';
  for (let i = 0; i < 128; i += 6) {
    sCtx.beginPath();
    sCtx.moveTo(i, 0);
    sCtx.lineTo(i, 128);
    sCtx.moveTo(0, i);
    sCtx.lineTo(128, i);
    sCtx.stroke();
  }
  // Horizontal bag seam
  sCtx.strokeStyle = 'rgba(68,56,38,0.55)';
  sCtx.lineWidth = 3;
  sCtx.beginPath();
  sCtx.moveTo(0, 64);
  sCtx.lineTo(128, 64);
  sCtx.stroke();
  addNoise(sCtx, 128, 128, 10);

  // 7. Scratched dark gunmetal
  const [mC, mCtx] = makeCanvas(128, 128);
  mCtx.fillStyle = '#292e36';
  mCtx.fillRect(0, 0, 128, 128);
  addNoise(mCtx, 128, 128, 14);

  // 8. Shooting range bullseye target
  const [tC, tCtx] = makeCanvas(256, 256);
  tCtx.fillStyle = '#f3f0e6';
  tCtx.fillRect(0, 0, 256, 256);
  const rings = [
    { r: 112, col: '#1f2937' },
    { r: 88, col: '#f3f0e6' },
    { r: 64, col: '#1f2937' },
    { r: 42, col: '#0284c7' },
    { r: 22, col: '#dc2626' },
    { r: 8, col: '#facc15' },
  ];
  for (const ring of rings) {
    tCtx.fillStyle = ring.col;
    tCtx.beginPath();
    tCtx.arc(128, 128, ring.r, 0, Math.PI * 2);
    tCtx.fill();
  }
  tCtx.strokeStyle = 'rgba(0,0,0,0.4)';
  tCtx.lineWidth = 4;
  tCtx.strokeRect(2, 2, 252, 252);

  const gunMetalTex = createGunMetalTextures();
  const polyTex = createPolymerGripTexture();

  return {
    ground: wrapColorTexture(gC, 24, 24),
    groundNormal: createNormalFromCanvas(gC, 2.2, 24, 24),
    asphalt: wrapColorTexture(aC, 8, 8),
    asphaltNormal: createNormalFromCanvas(aC, 1.8, 8, 8),
    concrete: wrapColorTexture(cC, 2, 1),
    concreteNormal: createNormalFromCanvas(cC, 2.0, 2, 1),
    buildingWall: wrapColorTexture(bC, 2, 1),
    buildingWallNormal: createNormalFromCanvas(bC, 2.4, 2, 1),
    containerGreen: makeContainer('#465840', 'rgba(26,38,22,0.58)', 'rgba(138,162,126,0.24)', 'US-408'),
    containerRust: makeContainer('#8a402e', 'rgba(52,20,12,0.58)', 'rgba(186,112,86,0.22)', 'KST-19'),
    containerTan: makeContainer('#9c8661', 'rgba(60,48,30,0.55)', 'rgba(198,178,138,0.22)', 'OPS-07'),
    containerBlue: makeContainer('#3b5168', 'rgba(20,32,44,0.58)', 'rgba(124,156,188,0.22)', 'NATO-3'),
    containerNormal: createNormalFromCanvas(ribCv, 3.2, 1, 1),
    crateWood: wrapColorTexture(wC, 1, 1),
    crateNormal: createNormalFromCanvas(wC, 2.2, 1, 1),
    sandbag: wrapColorTexture(sC, 2, 1),
    sandbagNormal: createNormalFromCanvas(sC, 2.1, 2, 1),
    metalDark: wrapColorTexture(mC, 1, 1),
    targetBullseye: wrapColorTexture(tC, 1, 1),
    camoEnemy: createCamoTexture(['#2b2728', '#3e3535', '#1d1a1c', '#573632', '#44464b']),
    camoAlly: createCamoTexture(['#6b664f', '#545d46', '#8d8064', '#3f4736', '#a49678']),
    camoPlayer: createCamoTexture(['#586149', '#756c54', '#3c4434', '#94876a', '#4a523e']),
    corduraCoyote: createCorduraTexture('#877455', 3, 3),
    corduraBlack: createCorduraTexture('#1f2228', 3, 3),
    fabricNormal: createFabricNormal(),
    gunMetal: gunMetalTex.map,
    gunMetalBump: gunMetalTex.bump,
    gunMetalNormal: gunMetalTex.normal,
    gunMetalRoughness: gunMetalTex.roughness,
    polymerGrip: polyTex.map,
    polymerNormal: polyTex.normal,
    carbonFiber: createCarbonFiberTexture(),
    sleeveCamo: createCamoTexture(['#4c5641', '#69624c', '#353d2e', '#867a5e', '#434b39']),
    skinTone: createSkinTexture(),
    muzzleFlashTex: createMuzzleFlashTexture(),
    smokePuffTex: createSmokePuffTexture(),
    contactShadowTex: createContactShadowTexture(),
    bulletHoleTex: createBulletHoleTexture(),
  };
}
