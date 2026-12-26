import * as THREE from 'three';

/* ------------------------------------------------------------------
   Procedural texture toolkit (Phase 1 — Steps 1, 2, 3)
   - tileable value-noise / fBm
   - asphalt albedo + normal + roughness (with irregular puddles)
   - terrain / rock albedo + normal + roughness
   - contact-shadow AO texture, license plate, equirect sky for PMREM
------------------------------------------------------------------ */

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const smoothstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

function hash2(x, y, seed = 0) {
  // integer hash (much faster than trig while remaining deterministic)
  const xi = Math.round(x * 1000) | 0;
  const yi = Math.round(y * 1000) | 0;
  const si = Math.round(seed * 1000) | 0;
  let h = Math.imul(xi, 374761393) ^ Math.imul(yi, 668265263) ^ Math.imul(si, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = (h ^ (h >>> 16)) >>> 0;
  return h / 4294967295;
}

export function makeTileNoise(seed, px, py) {
  return (x, y) => {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const wrap = (a, p) => ((a % p) + p) % p;
    const ax = wrap(ix, px), bx = wrap(ix + 1, px), ay = wrap(iy, py), by = wrap(iy + 1, py);
    const a = hash2(ax, ay, seed), b = hash2(bx, ay, seed), c = hash2(ax, by, seed), d = hash2(bx, by, seed);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
}

export function tileFbm(seed, px, py, octaves = 4, gain = 0.5) {
  const layers = [];
  let amp = 1, norm = 0, f = 1;
  for (let i = 0; i < octaves; i++) {
    layers.push({ fn: makeTileNoise(seed + i * 7.77, px * f, py * f), amp, f });
    norm += amp; amp *= gain; f *= 2;
  }
  return (x, y) => {
    let sum = 0;
    for (const L of layers) sum += L.amp * L.fn(x * px * L.f, y * py * L.f);
    return sum / norm;
  };
}

function newCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function textureFromCanvas(canvas, srgb) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

/* height Float32Array -> RGB tangent-space normal map canvas */
function heightToNormalCanvas(height, w, h, strength) {
  const c = newCanvas(w, h);
  const g = c.getContext('2d');
  const img = g.createImageData(w, h);
  const d = img.data;
  const wrap = (v, m) => ((v % m) + m) % m;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const hl = height[y * w + wrap(x - 1, w)];
      const hr = height[y * w + wrap(x + 1, w)];
      const hu = height[wrap(y - 1, h) * w + x];
      const hd = height[wrap(y + 1, h) * w + x];
      let nx = -(hr - hl) * strength;
      let ny = (hd - hu) * strength;
      let nz = 1;
      const len = Math.hypot(nx, ny, nz);
      nx /= len; ny /= len; nz /= len;
      const i = (y * w + x) * 4;
      d[i] = Math.round((nx * 0.5 + 0.5) * 255);
      d[i + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      d[i + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      d[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

function greyCanvasFromBytes(bytes, w, h) {
  const c = newCanvas(w, h);
  const g = c.getContext('2d');
  const img = g.createImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    const v = Math.max(0, Math.min(255, Math.round(bytes[i] * 255)));
    img.data[i * 4] = v;
    img.data[i * 4 + 1] = v;
    img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}

/* ============================ ROAD ============================ */
/* Texture spans the whole road width (u) and 32 m of length (v). */
export function createRoadTextures() {
  const W = 256, H = 512;
  const fL = tileFbm(3.1, 3, 6, 3, 0.55);
  const fM = tileFbm(9.4, 8, 16, 2, 0.5);
  const fF = tileFbm(17.2, 32, 64, 2, 0.5);
  const fP = tileFbm(41.7, 2, 4, 2, 0.55);

  const albedoC = newCanvas(W, H);
  const ag = albedoC.getContext('2d');
  const aImg = ag.createImageData(W, H);
  const a = aImg.data;
  const height = new Float32Array(W * H);
  const roughBytes = new Float32Array(W * H);
  const puddleArr = new Float32Array(W * H);

  for (let y = 0; y < H; y++) {
    const v = y / H;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const nL = fL(u, v);
      const nM = fM(u, v);
      const nF = fF(u, v);
      // irregular puddle pools baked into the roughness map
      const pn = fP(u, v);
      const puddle = smoothstep(0.52, 0.64, pn);
      puddleArr[y * W + x] = puddle;

      // crust / crack field from mid-frequency noise ridges
      const ridge = 1 - Math.abs(nM * 2 - 1);
      const crack = smoothstep(0.955, 0.995, ridge) * 0.55;

      // cool slate asphalt
      let r = 34 + nM * 18 + nF * 14 + nL * 8;
      let g = 37 + nM * 19 + nF * 15 + nL * 8;
      let b = 50 + nM * 22 + nF * 17 + nL * 10;

      // wheel-track wet darkening (two tracks per lane)
      for (const tr of [0.115, 0.27, 0.445, 0.6, 0.775, 0.93]) {
        const d = Math.abs(u - tr);
        if (d < 0.055) { const k = 1 - d / 0.055; r -= 6 * k; g -= 6 * k; b -= 6 * k; }
      }

      // darken + cool puddles
      r = r * (1 - 0.34 * puddle) - crack * 32;
      g = g * (1 - 0.32 * puddle) - crack * 32;
      b = b * (1 - 0.24 * puddle) - crack * 26;

      // ambient occlusion near the edges (curb / guardrail contact)
      const edgeAO = 1 - smoothstep(0.0, 0.055, u) * 0.45 - smoothstep(1.0, 0.945, u) * 0.45;
      r *= edgeAO; g *= edgeAO; b *= edgeAO;

      const i = (y * W + x) * 4;
      a[i] = Math.max(0, Math.min(255, r));
      a[i + 1] = Math.max(0, Math.min(255, g));
      a[i + 2] = Math.max(0, Math.min(255, b));
      a[i + 3] = 255;

      // height field (finer grain + ridge cracks)
      height[y * W + x] = nM * 0.55 + nF * 0.55 - crack * 1.6;

      // roughness map: dry matte asphalt vs glossy puddles
      const dryR = 0.68 + nM * 0.2 + nF * 0.08;
      roughBytes[y * W + x] = dryR + (0.06 + nF * 0.05 - dryR) * puddle;
    }
  }
  ag.putImageData(aImg, 0, 0);

  // ---- cracks & tar repairs drawn on top of the albedo
  ag.lineCap = 'round';
  const rnd = (seed) => hash2(seed, 1.37, 5.1);
  for (let k = 0; k < 9; k++) {
    let cx = W * (0.08 + rnd(k * 3.1) * 0.84);
    let cy = rnd(k * 5.7) * H;
    ag.beginPath();
    ag.moveTo(cx, cy);
    for (let s = 0; s < 26; s++) {
      cx += (rnd(k * 11 + s) - 0.5) * 26;
      cy += 10 + rnd(k * 13 + s) * 22;
      ag.lineTo(cx, cy);
      if (rnd(k * 17 + s) > 0.86) {
        const bx = cx + (rnd(k + s) - 0.5) * 40;
        const by = cy + rnd(k * 2 + s) * 26;
        ag.moveTo(bx, by); ag.lineTo(cx, cy);
      }
    }
    ag.strokeStyle = 'rgba(5, 6, 12, 0.62)';
    ag.lineWidth = 1.6;
    ag.stroke();
    ag.strokeStyle = 'rgba(120, 140, 175, 0.14)';
    ag.lineWidth = 0.8;
    ag.stroke();
  }
  // faint tar patches
  for (let k = 0; k < 4; k++) {
    const px = rnd(k * 7.7 + 2) * W * 0.75 + W * 0.08;
    const py = rnd(k * 4.3 + 9) * H;
    ag.fillStyle = 'rgba(10, 11, 18, 0.22)';
    ag.beginPath();
    ag.roundRect(px, py, 40 + rnd(k) * 60, 26 + rnd(k + 5) * 44, 8);
    ag.fill();
  }

  // ---- lane markings (edge lines + dashed dividers), weathered
  const paint = (x, y, w, h) => {
    const grd = ag.createLinearGradient(x, 0, x + w, 0);
    grd.addColorStop(0, 'rgba(232, 223, 202, 0.72)');
    grd.addColorStop(0.5, 'rgba(244, 236, 216, 0.9)');
    grd.addColorStop(1, 'rgba(232, 223, 202, 0.72)');
    ag.fillStyle = grd;
    ag.fillRect(x, y, w, h);
  };
  const lineW = 4;
  paint(5, 0, lineW, H);           // left edge line
  paint(W - 5 - lineW, 0, lineW, H); // right edge line
  for (let seg = 0; seg < 8; seg++) {
    if (seg % 2 === 0) {
      const y = (seg / 8) * H;
      paint(Math.round(W / 3 - lineW / 2), y, lineW, H / 8);
      paint(Math.round((2 * W) / 3 - lineW / 2), y, lineW, H / 8);
    }
  }
  // wear: scratches over paint
  for (let k = 0; k < 130; k++) {
    ag.fillStyle = `rgba(24, 27, 38, ${(0.25 + rnd(k * 2.1) * 0.5).toFixed(2)})`;
    ag.fillRect(rnd(k * 9.3) * W, rnd(k * 3.7) * H, 1 + rnd(k) * 2, 1 + rnd(k + 4) * 3);
  }

  // puddle darkening overlay on albedo (matching roughness pools)
  const pImg = ag.getImageData(0, 0, W, H);
  for (let i = 0; i < W * H; i++) {
    const puddle = puddleArr[i];
    pImg.data[i * 4] *= 1 - 0.22 * puddle;
    pImg.data[i * 4 + 1] *= 1 - 0.22 * puddle;
    pImg.data[i * 4 + 2] *= 1 - 0.18 * puddle;
  }
  ag.putImageData(pImg, 0, 0);

  const normalC = heightToNormalCanvas(height, W, H, 1.1);
  const roughC = greyCanvasFromBytes(roughBytes, W, H);

  return {
    map: textureFromCanvas(albedoC, true),
    normalMap: textureFromCanvas(normalC, false),
    roughnessMap: textureFromCanvas(roughC, false),
  };
}

/* ============================ TERRAIN / ROCK ============================ */
export function createGroundTextures(opts = {}) {
  const S = 256;
  const seed = opts.seed ?? 5.5;
  const palette = opts.palette ?? { r: 60, g: 44, b: 58, rr: 34, rg: 24, rb: 30 };
  const fA = tileFbm(seed, 4, 4, 4, 0.55);
  const fB = tileFbm(seed + 21.3, 8, 8, 3, 0.5);
  const fC = tileFbm(seed + 37.9, 24, 24, 2, 0.5);

  const albedoC = newCanvas(S, S);
  const ag = albedoC.getContext('2d');
  const aImg = ag.createImageData(S, S);
  const a = aImg.data;
  const height = new Float32Array(S * S);
  const rough = new Float32Array(S * S);
  const ao = new Float32Array(S * S);

  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S;
      const nA = fA(u, v), nB = fB(u, v), nC = fC(u, v);
      const strata = 0.5 + 0.5 * Math.sin((v * 14 + nA * 5.5) * Math.PI);
      const mixK = smoothstep(0.35, 0.72, nA * 0.6 + nB * 0.4);
      let r = palette.rr + (palette.r - palette.rr) * mixK;
      let g = palette.rg + (palette.g - palette.rg) * mixK;
      let b = palette.rb + (palette.b - palette.rb) * mixK;
      const shade = 0.78 + nB * 0.28 + nC * 0.16 + strata * 0.1;
      r *= shade; g *= shade; b *= shade;
      const i = (y * S + x) * 4;
      a[i] = Math.max(0, Math.min(255, r));
      a[i + 1] = Math.max(0, Math.min(255, g));
      a[i + 2] = Math.max(0, Math.min(255, b));
      a[i + 3] = 255;
      height[y * S + x] = nA * 0.6 + nB * 0.35 + strata * 0.35 + nC * 0.25;
      rough[y * S + x] = 0.78 + nB * 0.18 + nC * 0.06;
      ao[y * S + x] = 0.6 + smoothstep(0.3, 0.75, nA * 0.5 + nB * 0.5) * 0.4;
    }
  }
  ag.putImageData(aImg, 0, 0);

  return {
    map: textureFromCanvas(albedoC, true),
    normalMap: textureFromCanvas(heightToNormalCanvas(height, S, S, 2.0), false),
    roughnessMap: textureFromCanvas(greyCanvasFromBytes(rough, S, S), false),
    aoMap: textureFromCanvas(greyCanvasFromBytes(ao, S, S), false),
  };
}

/* ============================ MISC ============================ */
export function createContactShadowTexture() {
  const S = 256;
  const c = newCanvas(S, S);
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(S / 2, S / 2, S * 0.04, S / 2, S / 2, S * 0.5);
  gr.addColorStop(0, 'rgba(0, 0, 0, 0.82)');
  gr.addColorStop(0.45, 'rgba(0, 0, 0, 0.56)');
  gr.addColorStop(0.78, 'rgba(0, 0, 0, 0.18)');
  gr.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(c);
  return t;
}

export function createPlateTexture() {
  const W = 256, H = 128;
  const c = newCanvas(W, H);
  const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#fbf8ef');
  bg.addColorStop(1, '#cfc9b8');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = '#171a22';
  g.lineWidth = 7;
  g.strokeRect(3.5, 3.5, W - 7, H - 7);
  // blue country strip
  g.fillStyle = '#1e4ba6';
  g.fillRect(8, 8, 32, H - 16);
  g.fillStyle = '#ffffff';
  g.font = '700 20px Tahoma';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.save();
  g.translate(24, H / 2);
  g.rotate(-Math.PI / 2);
  g.fillText('ایران', 0, 0);
  g.restore();
  // digits / letter / digits
  g.fillStyle = '#14161d';
  g.font = '700 54px Tahoma';
  g.fillText('۱۲', 108, 68);
  g.font = '700 48px Tahoma';
  g.fillText('ب', 166, 68);
  g.font = '700 54px Tahoma';
  g.fillText('۴۵۶', 216, 68);
  g.font = '700 16px Tahoma';
  g.fillStyle = 'rgba(30, 75, 166, 0.85)';
  g.fillText('تهران', 165, 24);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/* Equirectangular sunset map used for PMREM environment reflections */
export function createSkyEquirect() {
  const W = 1024, H = 512;
  const c = newCanvas(W, H);
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0.0, '#0a1130');
  gr.addColorStop(0.32, '#3a2a60');
  gr.addColorStop(0.46, '#a04a52');
  gr.addColorStop(0.52, '#f08a48');
  gr.addColorStop(0.56, '#ffb862');
  gr.addColorStop(0.62, '#6b4350');
  gr.addColorStop(1.0, '#161320');
  g.fillStyle = gr;
  g.fillRect(0, 0, W, H);
  // sun glow at the equirect location of the directional sun
  const sx = W * 0.5 + 0.16 * W, sy = H * 0.49;
  const sg = g.createRadialGradient(sx, sy, 4, sx, sy, 210);
  sg.addColorStop(0, 'rgba(255, 250, 230, 1)');
  sg.addColorStop(0.12, 'rgba(255, 222, 160, 0.95)');
  sg.addColorStop(0.4, 'rgba(255, 150, 80, 0.42)');
  sg.addColorStop(1, 'rgba(255, 120, 60, 0)');
  g.fillStyle = sg;
  g.fillRect(0, 0, W, H);
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
