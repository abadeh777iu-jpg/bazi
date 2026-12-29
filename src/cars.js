import * as THREE from 'three';

/* ------------------------------------------------------------------
   Phase 2 vehicles.
   - Player: high-poly PBR Peykan Javanan (extruded body shell,
     chrome trim, glass, detailed wheels, clearcoat paint, emissive
     lamps and additive nitro flames).
   - Traffic: clean placeholder bodies sharing the same PBR materials.
------------------------------------------------------------------ */

function addBox(parent, w, h, d, x, y, z, mat, ry = 0, rx = 0, rz = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  parent.add(m);
  return m;
}

function addCyl(parent, rTop, rBot, h, seg, x, y, z, mat, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  parent.add(m);
  return m;
}

/* Extrude a car side profile given as [z, y] points across the width (x). */
function sideExtrude(points, width, bevel = 0.03, bevelSegs = 2) {
  let area = 0;
  for (let i = 0; i < points.length; i++) {
    const [x1, y1] = points[i], [x2, y2] = points[(i + 1) % points.length];
    area += x1 * y2 - x2 * y1;
  }
  const pts = area < 0 ? [...points].reverse() : points;
  const shape = new THREE.Shape();
  pts.forEach(([z, y], i) => (i === 0 ? shape.moveTo(z, y) : shape.lineTo(z, y)));
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.001, width - bevel * 2),
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: bevelSegs,
    steps: 1,
    curveSegments: 4,
  });
  geo.rotateY(-Math.PI / 2);
  geo.translate(width / 2 - bevel, 0, 0);
  return geo;
}


/* Rounded-rectangle cross-section ring, CCW seen from +Z. */
function roundedRing(halfW, y0, y1, corner, seg = 3) {
  const pts = [];
  const cy = (y0 + y1) / 2;
  const hh = (y1 - y0) / 2;
  const r = Math.min(corner, halfW, hh);
  const corners = [
    [halfW - r, cy + hh - r],
    [-halfW + r, cy + hh - r],
    [-halfW + r, cy - hh + r],
    [halfW - r, cy - hh + r],
  ];
  for (let c = 0; c < 4; c++) {
    const [cx, cyy] = corners[c];
    const a0 = (c * Math.PI) / 2;
    for (let i = 0; i <= seg; i++) {
      const a = a0 + (i / seg) * (Math.PI / 2);
      pts.push([cx + Math.cos(a) * r, cyy + Math.sin(a) * r]);
    }
  }
  return pts;
}

/* Loft a smooth car shell from cross-sections along Z. */
function loftBody(sections, seg = 3) {
  const rings = sections.map((s) => roundedRing(s.halfW, s.y0, s.y1, s.r ?? 0.1, seg));
  const n = rings[0].length;
  const pos = [];
  const idx = [];
  for (let i = 0; i < sections.length; i++) {
    for (let j = 0; j < n; j++) pos.push(rings[i][j][0], rings[i][j][1], sections[i].z);
  }
  for (let i = 0; i < sections.length - 1; i++) {
    for (let j = 0; j < n; j++) {
      const a = i * n + j;
      const b = i * n + ((j + 1) % n);
      const c = (i + 1) * n + j;
      const d = (i + 1) * n + ((j + 1) % n);
      idx.push(a, b, c, b, d, c);
    }
  }
  const cap = (ringIndex, flip) => {
    const base = ringIndex * n;
    let cx = 0, cy = 0;
    for (let j = 0; j < n; j++) { cx += rings[ringIndex][j][0]; cy += rings[ringIndex][j][1]; }
    cx /= n; cy /= n;
    const ci = pos.length / 3;
    pos.push(cx, cy, sections[ringIndex].z);
    for (let j = 0; j < n; j++) {
      const a = base + j;
      const b = base + ((j + 1) % n);
      if (flip) idx.push(ci, b, a); else idx.push(ci, a, b);
    }
  };
  cap(0, true);
  cap(sections.length - 1, false);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function addContactPlane(parent, w, d, contactTex, opacity = 0.85) {
  const mat = new THREE.MeshBasicMaterial({
    map: contactTex,
    transparent: true,
    opacity,
    depthWrite: false,
    color: 0x000000,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.03;
  m.renderOrder = 2;
  parent.add(m);
  return m;
}

/* ---------------- PBR materials ---------------- */
const paintMat = (color, opts = {}) => new THREE.MeshPhysicalMaterial({
  color,
  metalness: opts.metalness ?? 0.55,
  roughness: opts.roughness ?? 0.3,
  clearcoat: opts.clearcoat ?? 1.0,
  clearcoatRoughness: opts.clearcoatRoughness ?? 0.06,
  envMapIntensity: opts.envMapIntensity ?? 1.15,
  side: opts.side ?? THREE.FrontSide,
});

const chromeMat = () => new THREE.MeshPhysicalMaterial({
  color: 0xeadff0,
  metalness: 1.0,
  roughness: 0.12,
  clearcoat: 0.6,
  clearcoatRoughness: 0.05,
  envMapIntensity: 1.5,
});

const glassMat = () => new THREE.MeshPhysicalMaterial({
  color: 0x07101d,
  metalness: 0.25,
  roughness: 0.04,
  clearcoat: 1.0,
  clearcoatRoughness: 0.02,
  envMapIntensity: 1.7,
  transparent: true,
  opacity: 0.86,
  side: THREE.DoubleSide,
});

const tireMat = () => new THREE.MeshStandardMaterial({ color: 0x0b0b10, roughness: 0.94, metalness: 0.0, envMapIntensity: 0.3 });
const rimMat = () => new THREE.MeshStandardMaterial({ color: 0xb9c2d0, roughness: 0.24, metalness: 1.0, envMapIntensity: 1.3 });
const rimDarkMat = () => new THREE.MeshStandardMaterial({ color: 0x1b1e26, roughness: 0.5, metalness: 0.85, envMapIntensity: 0.7 });
const darkMat = () => new THREE.MeshStandardMaterial({ color: 0x111116, roughness: 0.85, metalness: 0.15 });
const seamMat = () => new THREE.MeshStandardMaterial({ color: 0x0a0b11, roughness: 0.9, metalness: 0.0 });

const tailLampMat = () => new THREE.MeshStandardMaterial({
  color: 0x520b07,
  emissive: 0xff2a10,
  emissiveIntensity: 3.2,
  roughness: 0.3,
  metalness: 0.1,
});
const headLampMat = () => new THREE.MeshStandardMaterial({
  color: 0xfff6dc,
  emissive: 0xffe6ae,
  emissiveIntensity: 1.7,
  roughness: 0.12,
  metalness: 0.2,
});
const amberLampMat = () => new THREE.MeshStandardMaterial({
  color: 0xd27a10,
  emissive: 0xff8a12,
  emissiveIntensity: 1.2,
  roughness: 0.3,
  metalness: 0.1,
});

/* ---------------- badge ---------------- */
function createBadgeTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 96;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 256, 96);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#eef3ff';
  g.font = '700 56px Tahoma';
  g.fillText('جوانان', 128, 34);
  g.fillStyle = '#ffd166';
  g.font = '700 26px Tahoma';
  g.fillText('GT', 128, 78);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ---------------- wheels ---------------- */
function makeWheel(radius, width, tire, rim, detailed = false) {
  const pivot = new THREE.Group();
  const spin = new THREE.Group();
  pivot.add(spin);

  const tyre = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, detailed ? 26 : 18), tire);
  tyre.rotation.z = Math.PI / 2;
  tyre.castShadow = true;
  spin.add(tyre);

  if (detailed) {
    for (const sx of [-1, 1]) {
      const shoulder = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.86, radius * 0.14, 8, 22), tire);
      shoulder.rotation.y = Math.PI / 2;
      shoulder.position.x = sx * width * 0.5;
      spin.add(shoulder);
    }
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.66, radius * 0.66, width * 1.01, 22), rimDarkMat());
    dish.rotation.z = Math.PI / 2;
    spin.add(dish);
    const well = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width * 1.03, 20), rimDarkMat());
    well.rotation.z = Math.PI / 2;
    spin.add(well);
    for (let k = 0; k < 4; k++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(width * 1.04, radius * 0.22, radius * 0.62), rim);
      spoke.rotation.x = (k * Math.PI * 2) / 4;
      spin.add(spoke);
    }
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.2, radius * 0.2, width * 1.08, 14), chromeMat());
    cap.rotation.z = Math.PI / 2;
    spin.add(cap);
  } else {
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width + 0.015, 16), rim);
    hub.rotation.z = Math.PI / 2;
    spin.add(hub);
  }

  pivot.userData.spin = spin;
  return pivot;
}

/* ============================ PLAYER PEYKAN ============================ */
export function createPlayerCar(ctx) {
  const { contactTex, plateTex } = ctx;
  const group = new THREE.Group();

  const paint = paintMat(0x1650c8, { metalness: 0.62, roughness: 0.26 });
  const paintDS = paintMat(0x1650c8, { metalness: 0.62, roughness: 0.26, side: THREE.DoubleSide });
  const chrome = chromeMat();
  const glass = glassMat();
  const tire = tireMat();
  const rim = rimMat();
  const dark = darkMat();
  const seam = seamMat();
  const tail = tailLampMat();
  const head = headLampMat();
  const amber = amberLampMat();

  /* ---- sculpted body shell (lofted rounded cross-sections) ---- */
  const bodySections = [
    { z: -2.16, halfW: 0.66, y0: 0.40, y1: 0.58, r: 0.07 },
    { z: -2.10, halfW: 0.79, y0: 0.34, y1: 0.72, r: 0.10 },
    { z: -1.90, halfW: 0.845, y0: 0.30, y1: 0.80, r: 0.12 },
    { z: -1.30, halfW: 0.86, y0: 0.29, y1: 0.84, r: 0.13 },
    { z: -0.92, halfW: 0.86, y0: 0.29, y1: 0.86, r: 0.13 },
    { z: 0.10, halfW: 0.86, y0: 0.29, y1: 0.87, r: 0.13 },
    { z: 1.20, halfW: 0.86, y0: 0.29, y1: 0.86, r: 0.13 },
    { z: 1.85, halfW: 0.83, y0: 0.30, y1: 0.83, r: 0.12 },
    { z: 2.10, halfW: 0.76, y0: 0.34, y1: 0.77, r: 0.10 },
    { z: 2.16, halfW: 0.64, y0: 0.40, y1: 0.70, r: 0.07 },
  ];
  const body = new THREE.Mesh(loftBody(bodySections, 3), paint);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  /* ---- greenhouse ---- */
  const cabinSections = [
    { z: -0.98, halfW: 0.80, y0: 0.78, y1: 0.84, r: 0.05 },
    { z: -0.60, halfW: 0.77, y0: 0.78, y1: 1.13, r: 0.08 },
    { z: -0.26, halfW: 0.71, y0: 0.78, y1: 1.39, r: 0.10 },
    { z: 0.42, halfW: 0.71, y0: 0.78, y1: 1.41, r: 0.10 },
    { z: 0.84, halfW: 0.74, y0: 0.78, y1: 1.32, r: 0.10 },
    { z: 1.22, halfW: 0.79, y0: 0.78, y1: 0.86, r: 0.06 },
  ];
  const cabin = new THREE.Mesh(loftBody(cabinSections, 3), paintDS);
  cabin.castShadow = true;
  group.add(cabin);

  /* ---- glass ---- */
  const winds = addBox(group, 1.36, 0.03, 0.90, 0, 1.115, -0.62, glass, 0, -0.652);
  winds.castShadow = false;
  const rglass = addBox(group, 1.33, 0.03, 0.62, 0, 1.095, 1.02, glass, 0, 0.866);
  rglass.castShadow = false;

  const frontSideWin = [[-0.86, 0.90], [-0.44, 1.30], [0.02, 1.30], [0.02, 0.88]];
  const rearSideWin = [[0.10, 0.88], [0.10, 1.30], [0.80, 1.30], [1.14, 0.88]];
  for (const sx of [-1, 1]) {
    const f = new THREE.Mesh(sideExtrude(frontSideWin, 0.014, 0.001, 1), glass);
    f.position.x = sx * 0.724;
    const r = new THREE.Mesh(sideExtrude(rearSideWin, 0.014, 0.001, 1), glass);
    r.position.x = sx * 0.724;
    group.add(f, r);

    addBox(group, 0.022, 0.50, 0.07, sx * 0.726, 1.08, 0.06, paint);
    addBox(group, 0.016, 0.026, 2.00, sx * 0.728, 0.865, 0.14, chrome);
    addBox(group, 0.014, 0.028, 1.50, sx * 0.715, 1.365, 0.14, chrome);
    addBox(group, 0.020, 0.040, 4.00, sx * 0.862, 0.665, 0.0, chrome);
    addBox(group, 0.008, 0.40, 0.014, sx * 0.861, 0.59, -0.42, seam);
    addBox(group, 0.008, 0.40, 0.014, sx * 0.861, 0.59, 0.50, seam);
    addBox(group, 0.008, 0.40, 0.014, sx * 0.861, 0.59, 1.34, seam);
    addBox(group, 0.024, 0.032, 0.17, sx * 0.866, 0.735, -0.10, chrome);
    addBox(group, 0.024, 0.032, 0.17, sx * 0.866, 0.735, 0.64, chrome);
    addBox(group, 0.03, 0.028, 0.11, sx * 0.865, 0.90, -0.82, chrome);
    addBox(group, 0.15, 0.09, 0.05, sx * 0.945, 0.955, -0.80, paint);
    for (const wz of [-1.38, 1.40]) {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(0.415, 0.036, 7, 20, Math.PI), paint);
      arch.rotation.y = Math.PI / 2;
      arch.position.set(sx * 0.862, 0.335, wz);
      arch.castShadow = true;
      group.add(arch);
    }
  }

  /* ---- bumpers ---- */
  addBox(group, 1.80, 0.115, 0.16, 0, 0.455, -2.20, chrome);
  addBox(group, 1.80, 0.12, 0.16, 0, 0.455, 2.20, chrome);
  for (const sx of [-1, 1]) {
    addBox(group, 0.07, 0.22, 0.09, sx * 0.43, 0.50, -2.255, chrome);
    addBox(group, 0.07, 0.22, 0.09, sx * 0.43, 0.50, 2.255, chrome);
  }

  /* ---- underbody + valance (closes the gap to the road) ---- */
  addBox(group, 1.52, 0.2, 3.5, 0, 0.24, 0, dark);
  addBox(group, 1.56, 0.2, 0.24, 0, 0.34, 2.0, dark);
  addBox(group, 1.5, 0.18, 0.24, 0, 0.34, -2.0, dark);

  /* ---- youngan GT badges ---- */
  const badgeMat = new THREE.MeshBasicMaterial({ map: createBadgeTexture(), transparent: true, depthWrite: false });
  const rearBadge = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.16), badgeMat);
  rearBadge.position.set(0, 0.885, 2.02);
  rearBadge.rotation.set(-0.2, Math.PI, 0);
  group.add(rearBadge);
  for (const sx of [-1, 1]) {
    const sideBadge = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.13), badgeMat);
    sideBadge.position.set(sx * 0.866, 0.6, -1.5);
    sideBadge.rotation.y = sx * Math.PI / 2;
    group.add(sideBadge);
  }

  /* ---- front end ---- */
  addBox(group, 0.62, 0.15, 0.06, 0, 0.60, -2.145, dark);
  for (const y of [0.555, 0.60, 0.645]) addBox(group, 0.62, 0.011, 0.075, 0, y, -2.155, chrome);
  for (const sx of [-1, 1]) {
    for (const lx of [0.42, 0.64]) {
      addCyl(group, 0.075, 0.075, 0.05, 18, sx * lx, 0.635, -2.15, head, Math.PI / 2);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.015, 6, 18), chrome);
      ring.position.set(sx * lx, 0.635, -2.163);
      group.add(ring);
    }
    addBox(group, 0.12, 0.06, 0.035, sx * 0.765, 0.575, -2.055, amber);
  }

  /* ---- rear end ---- */
  addBox(group, 1.30, 0.34, 0.05, 0, 0.70, 2.128, dark);
  for (const sx of [-1, 1]) {
    addBox(group, 0.17, 0.30, 0.045, sx * 0.54, 0.70, 2.15, tail);
    addBox(group, 0.17, 0.05, 0.05, sx * 0.54, 0.875, 2.15, amber);
    addBox(group, 0.07, 0.09, 0.05, sx * 0.66, 0.52, 2.14, head);
  }
  addBox(group, 1.34, 0.032, 0.035, 0, 0.80, 2.125, chrome);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.28), new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.5, metalness: 0.1 }));
  plate.position.set(0, 0.60, 2.172);
  group.add(plate);

  /* ---- exhausts + nitro flames ---- */
  const flames = [];
  for (const sx of [-1, 1]) {
    addCyl(group, 0.042, 0.042, 0.26, 12, sx * 0.30, 0.285, 2.24, chrome, Math.PI / 2);

    const flameGeo = new THREE.ConeGeometry(0.085, 0.9, 10, 1, true);
    flameGeo.rotateX(Math.PI / 2);
    flameGeo.translate(0, 0, 0.45);
    const flame = new THREE.Mesh(flameGeo, new THREE.MeshBasicMaterial({
      color: 0x5cc4ff,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    }));
    flame.position.set(sx * 0.30, 0.285, 2.36);
    flame.visible = false;
    group.add(flame);

    const coreGeo = new THREE.ConeGeometry(0.042, 0.55, 8, 1, true);
    coreGeo.rotateX(Math.PI / 2);
    coreGeo.translate(0, 0, 0.275);
    const core = new THREE.Mesh(coreGeo, new THREE.MeshBasicMaterial({
      color: 0xe6f6ff,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    }));
    flame.add(core);
    flames.push(flame);
  }

  /* ---- wheels ---- */
  const wheels = [];
  for (const [wx, wz, front] of [[-0.83, -1.38, true], [0.83, -1.38, true], [-0.83, 1.40, false], [0.83, 1.40, false]]) {
    const w = makeWheel(0.335, 0.23, tire, rim, true);
    w.position.set(wx, 0.335, wz);
    w.userData.front = front;
    group.add(w);
    wheels.push(w);
  }

  /* ---- antenna ---- */
  addCyl(group, 0.006, 0.008, 0.95, 5, 0.72, 1.24, 1.55, dark, 0.18);

  /* ---- contact AO ---- */
  addContactPlane(group, 3.0, 6.0, contactTex, 0.85);
  for (const sx of [-1, 1]) for (const sz of [-1.38, 1.40]) {
    const blob = new THREE.Mesh(
      new THREE.PlaneGeometry(0.9, 1.0),
      new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, opacity: 0.75, depthWrite: false, color: 0x000000 }),
    );
    blob.rotation.x = -Math.PI / 2;
    blob.position.set(sx * 0.83, 0.035, sz);
    blob.renderOrder = 2;
    group.add(blob);
  }

  group.userData = { wheels, bodyMat: paint, flames, tailMat: tail, headMat: head };
  return group;
}

/* ============================ TRAFFIC ============================ */
function cabinGeometry(bw, bd, tw, td, h, topZ = 0) {
  const g = new THREE.BufferGeometry();
  const bl = [-bw / 2, 0, -bd / 2], br = [bw / 2, 0, -bd / 2], rr = [bw / 2, 0, bd / 2], rl = [-bw / 2, 0, bd / 2];
  const tlf = [-tw / 2, h, -td / 2 + topZ], trf = [tw / 2, h, -td / 2 + topZ];
  const trr = [tw / 2, h, td / 2 + topZ], tlr = [-tw / 2, h, td / 2 + topZ];
  const v = [bl, br, rr, rl, tlf, trf, trr, tlr];
  const idx = [4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7];
  g.setAttribute('position', new THREE.Float32BufferAttribute(v.flat(), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/* Classic Peykan-style traffic car built from extruded profiles */
function createClassicCar(contactTex, plateTex, cfg) {
  const group = new THREE.Group();
  const paint = paintMat(cfg.color, { metalness: 0.5, roughness: 0.34 });
  const paintDS = paintMat(cfg.color, { metalness: 0.5, roughness: 0.34, side: THREE.DoubleSide });
  const chrome = chromeMat();
  const glass = glassMat();
  const tire = tireMat();
  const rim = rimMat();
  const tail = tailLampMat();

  const body = new THREE.Mesh(sideExtrude(cfg.body, 1.68, 0.04, 2), paint);
  body.castShadow = true;
  group.add(body);

  const cabin = new THREE.Mesh(sideExtrude(cfg.cabin, 1.44, 0.045, 2), paintDS);
  cabin.castShadow = true;
  group.add(cabin);

  const sideGlass = new THREE.Mesh(sideExtrude(cfg.sideGlass, 0.014, 0.001, 1), glass);
  sideGlass.position.x = 0.72;
  const sideGlassL = new THREE.Mesh(sideExtrude(cfg.sideGlass, 0.014, 0.001, 1), glass);
  sideGlassL.position.x = -0.72;
  group.add(sideGlass, sideGlassL);

  addBox(group, 1.24, 0.03, cfg.rearGlassLen, 0, cfg.rearGlassY, cfg.rearGlassZ, glass, 0, cfg.rearGlassTilt);

  addBox(group, 1.78, 0.115, 0.16, 0, 0.46, cfg.rearZ + 0.08, chrome);
  addBox(group, 1.78, 0.115, 0.16, 0, 0.46, cfg.frontZ - 0.08, chrome);

  for (const sx of [-1, 1]) addBox(group, 0.17, 0.28, 0.04, sx * 0.70, 0.67, cfg.rearZ + 0.01, tail);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.27), new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.5 }));
  plate.position.set(0, 0.60, cfg.rearZ + 0.02);
  group.add(plate);
  addBox(group, 1.48, 0.035, 0.03, 0, 0.78, cfg.rearZ - 0.01, chrome);

  const wheels = [];
  for (const [wx, wz] of [[-0.80, cfg.wheelFront], [0.80, cfg.wheelFront], [-0.80, cfg.wheelRear], [0.80, cfg.wheelRear]]) {
    const w = makeWheel(0.32, 0.21, tire, rim);
    w.position.set(wx, 0.32, wz);
    group.add(w);
    wheels.push(w);
  }
  addContactPlane(group, 3.0, cfg.aoLen, contactTex, 0.82);
  group.userData = { wheels };
  return group;
}

function createHatch(contactTex, plateTex) {
  return createClassicCar(contactTex, plateTex, {
    color: 0xdfe2e8,
    body: [[-2.00, 0.36], [-2.01, 0.60], [-1.95, 0.70], [-1.55, 0.76], [-0.85, 0.82], [0.30, 0.83], [1.40, 0.82], [1.90, 0.76], [2.00, 0.60], [1.98, 0.36], [1.70, 0.31], [-1.70, 0.31]],
    cabin: [[-1.05, 0.78], [-0.55, 1.20], [-0.22, 1.42], [0.55, 1.42], [1.15, 1.30], [1.62, 0.82], [1.20, 0.78]],
    sideGlass: [[-0.88, 0.90], [-0.42, 1.30], [0.04, 1.30], [0.04, 0.90]],
    rearGlassLen: 0.68, rearGlassY: 1.06, rearGlassZ: 1.39, rearGlassTilt: 0.79,
    rearZ: 2.00, frontZ: -2.00, wheelFront: -1.30, wheelRear: 1.34, aoLen: 5.6,
  });
}

function createSedan(contactTex, plateTex) {
  return createClassicCar(contactTex, plateTex, {
    color: 0xc9b48f,
    body: [[-2.16, 0.36], [-2.17, 0.58], [-2.10, 0.68], [-1.72, 0.74], [-0.94, 0.80], [0.20, 0.82], [1.28, 0.81], [1.98, 0.79], [2.15, 0.72], [2.16, 0.54], [2.12, 0.36], [1.80, 0.31], [-1.80, 0.31]],
    cabin: [[-1.00, 0.76], [-0.52, 1.18], [-0.20, 1.40], [0.52, 1.41], [0.86, 1.30], [1.26, 0.79], [1.00, 0.76]],
    sideGlass: [[-0.86, 0.88], [-0.40, 1.29], [0.82, 1.29], [1.16, 0.88]],
    rearGlassLen: 0.66, rearGlassY: 1.045, rearGlassZ: 1.055, rearGlassTilt: 0.91,
    rearZ: 2.16, frontZ: -2.16, wheelFront: -1.38, wheelRear: 1.40, aoLen: 6.0,
  });
}

function createTruck(contactTex, plateTex) {
  const group = new THREE.Group();
  const cargoMat = paintMat(0x2f5f63, { metalness: 0.35, roughness: 0.6, clearcoat: 0.4 });
  const cabMat = paintMat(0x223f4a, { metalness: 0.5, roughness: 0.42 });
  const doorMat = paintMat(0x274f54, { metalness: 0.35, roughness: 0.58, clearcoat: 0.3 });
  const dark = darkMat();
  const tire = tireMat();
  const rim = rimMat();
  const tail = tailLampMat();
  const chrome = chromeMat();

  addBox(group, 2.3, 2.35, 5.3, 0, 1.72, 0.5, cargoMat);
  addBox(group, 1.02, 2.05, 0.03, -0.54, 1.72, 3.16, doorMat);
  addBox(group, 1.02, 2.05, 0.03, 0.54, 1.72, 3.16, doorMat);
  addBox(group, 0.04, 2.05, 0.05, 0, 1.72, 3.17, dark);
  addBox(group, 2.16, 1.5, 1.8, 0, 1.12, -2.9, cabMat);
  addBox(group, 2.0, 0.62, 0.06, 0, 1.45, -3.82, glassMat());
  addBox(group, 2.2, 0.32, 5.0, 0, 0.44, 0.3, dark);
  addBox(group, 2.34, 0.18, 0.2, 0, 0.52, 3.2, new THREE.MeshStandardMaterial({ color: 0x2c2f36, roughness: 0.6, metalness: 0.4 }));
  for (const sx of [-1, 1]) addBox(group, 0.34, 0.16, 0.04, sx * 0.86, 0.84, 3.21, tail);
  addBox(group, 0.84, 0.05, 0.04, 0, 0.66, 3.21, chrome);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.25), new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.5 }));
  plate.position.set(0, 0.98, 3.215);
  group.add(plate);

  const wheels = [];
  for (const [wx, wz] of [[-0.97, -2.7], [0.97, -2.7], [-0.97, 1.5], [0.97, 1.5]]) {
    const w = makeWheel(0.46, 0.3, tire, rim);
    w.position.set(wx, 0.46, wz);
    group.add(w);
    wheels.push(w);
  }
  addContactPlane(group, 3.9, 8.6, contactTex, 0.9);
  group.userData = { wheels };
  return group;
}

export function createTrafficFactory(ctx) {
  return {
    hatch: () => createHatch(ctx.contactTex, ctx.plateTex),
    sedan: () => createSedan(ctx.contactTex, ctx.plateTex),
    truck: () => createTruck(ctx.contactTex, ctx.plateTex),
  };
}
