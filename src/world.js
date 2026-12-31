import * as THREE from 'three';
import {
  TRACK_LEN, ROAD_HALF, centerX, centerY, centerPos, tangent, rightVec, roadPoint,
} from './track.js';
import {
  createRoadTextures, createGroundTextures, createSkyEquirect, smoothstep,
} from './textures.js';

/* Sun sits low, ahead-right of the driving direction (driving is -Z). */
export const SUN_DIR = new THREE.Vector3(0.56, 0.17, -0.81).normalize();

const TAU = Math.PI * 2;
const _p = new THREE.Vector3();
const _p2 = new THREE.Vector3();
const _t = new THREE.Vector3();
const _r = new THREE.Vector3();
const _sunPos = new THREE.Vector3();
const _sunTarget = new THREE.Vector3();
const _m4 = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3(1, 1, 1);

function rnd(seed) {
  const n = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return n - Math.floor(n);
}

/* ============================ SKY DOME ============================ */
function createSkyDome() {
  const geo = new THREE.SphereGeometry(3600, 48, 24);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uSunDir: { value: SUN_DIR.clone() },
      cZenith: { value: new THREE.Color('#070b22') },
      cUpper: { value: new THREE.Color('#3a2a5e') },
      cMid: { value: new THREE.Color('#b7554b') },
      cHorizon: { value: new THREE.Color('#ffb15e') },
      cSun: { value: new THREE.Color('#fff0cc') },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vDir;
      uniform vec3 uSunDir;
      uniform vec3 cZenith; uniform vec3 cUpper; uniform vec3 cMid; uniform vec3 cHorizon; uniform vec3 cSun;
      float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float vn(vec2 p){
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        float a = h21(i), b = h21(i + vec2(1.0, 0.0)), c = h21(i + vec2(0.0, 1.0)), d = h21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -0.05, 1.0);
        vec3 col = mix(cHorizon, cMid, smoothstep(0.0, 0.16, h));
        col = mix(col, cUpper, smoothstep(0.12, 0.42, h));
        col = mix(col, cZenith, smoothstep(0.42, 0.9, h));
        float sd = max(dot(d, uSunDir), 0.0);
        col += cSun * pow(sd, 900.0) * 5.0;
        col += cSun * pow(sd, 64.0) * 0.5;
        col += cHorizon * pow(sd, 6.0) * 0.26;
        // volumetric sun shafts fanning out from the sun
        vec3 sdn = normalize(uSunDir);
        vec3 rel = d - sdn;
        vec3 su = normalize(cross(sdn, vec3(0.0, 1.0, 0.0)));
        vec3 sv = cross(sdn, su);
        float ang = atan(dot(rel, sv), dot(rel, su));
        float rlen = length(rel);
        float rays = pow(0.5 + 0.5 * sin(ang * 11.0 + 1.3), 7.0) * 0.62
                   + pow(0.5 + 0.5 * sin(ang * 23.0 - 0.7), 12.0) * 0.38;
        float rayMask = pow(sd, 3.0) * (1.0 - smoothstep(0.05, 0.62, rlen));
        col += mix(cSun, cHorizon, 0.55) * rays * rayMask * 0.7;
        // stretched sunset cloud bands
        vec2 p = d.xz / max(0.14, d.y + 0.22);
        float n = vn(p * 1.5 + vec2(3.0, 1.0)) * 0.6 + vn(p * 3.3 + vec2(8.0, 4.0)) * 0.4;
        float band = smoothstep(0.012, 0.07, h) * (1.0 - smoothstep(0.2, 0.42, h));
        float cl = smoothstep(0.54, 0.84, n + 0.14 * pow(sd, 2.0)) * band;
        vec3 cloudCol = mix(cMid, cSun, 0.55);
        col = mix(col, cloudCol, cl * 0.5);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return mesh;
}

/* ============================ ROAD / TERRAIN / CURBS ============================ */
function buildRibbon(offsetLeft, offsetRight, step, uvScale, yFn, sStart = -64, sEnd = TRACK_LEN + 64) {
  const count = Math.floor((sEnd - sStart) / step) + 1;
  const positions = new Float32Array(count * 2 * 3);
  const uvs = new Float32Array(count * 2 * 2);
  const indices = [];
  for (let i = 0; i < count; i++) {
    const s = Math.min(sStart + i * step, sEnd);
    roadPoint(s, offsetLeft, yFn ? yFn(s, offsetLeft) : 0, _p);
    roadPoint(s, offsetRight, yFn ? yFn(s, offsetRight) : 0, _p2);
    positions.set([_p.x, _p.y, _p.z, _p2.x, _p2.y, _p2.z], i * 6);
    const v = s / uvScale;
    uvs.set([0, v, 1, v], i * 4);
    if (i < count - 1) {
      const a = i * 2, b = i * 2 + 1, c = (i + 1) * 2, d = (i + 1) * 2 + 1;
      indices.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function buildTerrainSide(sign) {
  const cols = sign > 0
    ? [ROAD_HALF + 1.0, 24, 46, 78, 120]
    : [-120, -78, -46, -24, -(ROAD_HALF + 1.0)];
  const step = 3.0;
  const sStart = -66, sEnd = TRACK_LEN + 66;
  const count = Math.floor((sEnd - sStart) / step) + 1;
  const nc = cols.length;
  const positions = new Float32Array(count * nc * 3);
  const uvs = new Float32Array(count * nc * 2);
  const indices = [];

  const terrainHeight = (s, lat) => {
    const d = Math.abs(lat) - (ROAD_HALF + 1.0);
    if (d <= 0.01) return 0;
    const t = (s / TRACK_LEN) * TAU;
    const und = Math.sin(t * 5 + lat * 0.085) * 0.5 + Math.sin(t * 11 - lat * 0.16 + 1.7) * 0.5;
    return d * 0.045 + d * 0.12 * (0.5 + 0.5 * und);
  };

  for (let i = 0; i < count; i++) {
    const s = Math.min(sStart + i * step, sEnd);
    for (let j = 0; j < nc; j++) {
      const lat = cols[j];
      roadPoint(s, lat, terrainHeight(s, lat), _p);
      const k = (i * nc + j) * 3;
      positions[k] = _p.x; positions[k + 1] = _p.y; positions[k + 2] = _p.z;
      const ku = (i * nc + j) * 2;
      uvs[ku] = lat / 20; uvs[ku + 1] = s / 20;
    }
    if (i < count - 1) {
      for (let j = 0; j < nc - 1; j++) {
        const a = i * nc + j, b = a + 1, c = (i + 1) * nc + j, d = c + 1;
        indices.push(a, b, c, b, d, c);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function createCurbTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 64, 0);
  grad.addColorStop(0, '#b98d72');
  grad.addColorStop(0.5, '#e1c2a4');
  grad.addColorStop(1, '#a77a62');
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#8f2f31'; g.fillRect(0, 64, 64, 64);
  // noise streaks
  for (let i = 0; i < 90; i++) {
    g.fillStyle = `rgba(${rnd(i) > 0.5 ? '255,255,255' : '0,0,0'}, ${0.04 + rnd(i * 2.3) * 0.07})`;
    g.fillRect(rnd(i * 3.1) * 64, rnd(i * 5.7) * 128, 1 + rnd(i) * 3, 2 + rnd(i + 1) * 6);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ============================ ROCKS / TREES / RAILS ============================ */
function noise3(x, y, z) {
  const h = (a, b, c) => {
    const n = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
    return n - Math.floor(n);
  };
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const lerp = (a, b, t) => a + (b - a) * t;
  const x00 = lerp(h(xi, yi, zi), h(xi + 1, yi, zi), u);
  const x10 = lerp(h(xi, yi + 1, zi), h(xi + 1, yi + 1, zi), u);
  const x01 = lerp(h(xi, yi, zi + 1), h(xi + 1, yi, zi + 1), u);
  const x11 = lerp(h(xi, yi + 1, zi + 1), h(xi + 1, yi + 1, zi + 1), u);
  return lerp(lerp(x00, x10, v), lerp(x01, x11, v), w);
}

function makeRockGeometry(seed) {
  const geo = new THREE.IcosahedronGeometry(1, 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const n1 = noise3(x * 1.5 + seed, y * 1.5, z * 1.5);
    const n2 = noise3(x * 3.7 + seed * 2.1, y * 3.7, z * 3.7 + 4.2);
    const n3 = noise3(x * 8.0, y * 8.0 + seed, z * 8.0);
    const r = 0.72 + 0.34 * n1 + 0.14 * n2 + 0.05 * n3;
    let px = x * r * 1.15, py = y * r * 0.82, pz = z * r;
    if (py < -0.35) py = -0.35 - (py + 0.35) * 0.2;
    pos.setXYZ(i, px, py, pz);
    // cavity AO baked into vertex colours
    const ao = Math.max(0.42, Math.min(1, 0.62 + 0.42 * smoothstep(-0.45, 0.35, y) + (n1 - 0.5) * 0.4));
    colors[i * 3] = ao; colors[i * 3 + 1] = ao; colors[i * 3 + 2] = ao;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  // rough spherical UVs for the procedural stone maps
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const len = Math.hypot(x, y, z) || 1;
    uv[i * 2] = Math.atan2(z, x) / (Math.PI * 2) + 0.5;
    uv[i * 2 + 1] = Math.asin(Math.max(-1, Math.min(1, y / len))) / Math.PI + 0.5;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

function buildRocks(scene, rockMatA, rockMatB, perMesh = 72) {
  const geoA = makeRockGeometry(1.7);
  const geoB = makeRockGeometry(5.3);
  const meshA = new THREE.InstancedMesh(geoA, rockMatA, perMesh);
  const meshB = new THREE.InstancedMesh(geoB, rockMatB, perMesh);
  meshA.castShadow = meshA.receiveShadow = true;
  meshB.castShadow = meshB.receiveShadow = true;

  const place = (mesh, offsetSeed, minLat, maxLat, minScale, maxScale) => {
    for (let i = 0; i < perMesh; i++) {
      const s = ((i + rnd(offsetSeed + i * 1.7)) / perMesh) * TRACK_LEN;
      const side = rnd(offsetSeed + i * 2.9 + 1) < 0.5 ? -1 : 1;
      const lat = side * (minLat + rnd(offsetSeed + i * 4.1) * (maxLat - minLat));
      const sc = minScale + Math.pow(rnd(offsetSeed + i * 5.3), 1.6) * (maxScale - minScale);
      roadPoint(s, lat, -0.35 * sc, _p);
      _q.setFromEuler(new THREE.Euler(
        (rnd(offsetSeed + i * 6.1) - 0.5) * 0.5,
        rnd(offsetSeed + i * 7.3) * TAU,
        (rnd(offsetSeed + i * 8.9) - 0.5) * 0.5,
      ));
      _s.set(sc * (0.8 + rnd(offsetSeed + i * 2.3) * 0.6), sc * (0.75 + rnd(offsetSeed + i * 3.3) * 0.5), sc);
      _m4.compose(_p, _q, _s);
      mesh.setMatrixAt(i, _m4);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
  place(meshA, 10.1, 15, 46, 0.8, 3.4);
  place(meshB, 77.7, 17, 60, 1.0, 4.8);
  scene.add(meshA, meshB);
}

function buildTrees(scene) {
  // cypress foliage (tall narrow cone) + trunks
  const foliageGeo = new THREE.ConeGeometry(1.0, 5.6, 8, 3);
  foliageGeo.translate(0, 2.8 + 0.9, 0);
  const trunkGeo = new THREE.CylinderGeometry(0.12, 0.2, 1.5, 6);
  trunkGeo.translate(0, 0.75, 0);
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x1c2d28, roughness: 0.92, metalness: 0.0 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x35261f, roughness: 0.95, metalness: 0.0 });
  const N = 84;
  const foliage = new THREE.InstancedMesh(foliageGeo, foliageMat, N);
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, N);
  foliage.castShadow = true; trunks.castShadow = true;

  for (let i = 0; i < N; i++) {
    const s = ((i + rnd(i * 1.3 + 4) * 0.8) / N) * TRACK_LEN;
    const side = rnd(i * 2.7 + 1.2) < 0.5 ? -1 : 1;
    const lat = side * (15 + rnd(i * 3.9 + 7) * 26);
    const sc = 0.75 + rnd(i * 5.1 + 2) * 1.15;
    roadPoint(s, lat, -0.1, _p);
    _q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd(i * 6.1) * TAU);
    _s.set(sc * (0.85 + rnd(i * 7.3) * 0.3), sc, sc * (0.85 + rnd(i * 8.1) * 0.3));
    _m4.compose(_p, _q, _s);
    foliage.setMatrixAt(i, _m4);
    trunks.setMatrixAt(i, _m4);
  }
  foliage.instanceMatrix.needsUpdate = true;
  trunks.instanceMatrix.needsUpdate = true;
  scene.add(foliage, trunks);
}

function buildGuardrails(scene, aoGroup) {
  const step = 2.0;
  const sStart = -64, sEnd = TRACK_LEN + 64;
  const count = Math.floor((sEnd - sStart) / step) + 1;
  const railMat = new THREE.MeshStandardMaterial({
    color: 0xcfc5b4,
    roughness: 0.32,
    metalness: 0.85,
    envMapIntensity: 1.25,
    side: THREE.DoubleSide,
  });

  for (const side of [-1, 1]) {
    const positions = new Float32Array(count * 2 * 3);
    const indices = [];
    const lat = side * (ROAD_HALF + 1.55);
    for (let i = 0; i < count; i++) {
      const s = Math.min(sStart + i * step, sEnd);
      roadPoint(s, lat, 0.42, _p);
      roadPoint(s, lat, 0.95, _p2);
      positions.set([_p.x, _p.y, _p.z, _p2.x, _p2.y, _p2.z], i * 6);
      if (i < count - 1) {
        const a = i * 2, b = i * 2 + 1, c = (i + 1) * 2, d = (i + 1) * 2 + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    const rail = new THREE.Mesh(g, railMat);
    rail.castShadow = true;
    rail.receiveShadow = true;
    scene.add(rail);

    // contact AO strip where the rail meets the ground
    const aoMat = new THREE.MeshBasicMaterial({
      color: 0x000000, transparent: true, opacity: 0.34, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    });
    const aoGeo = buildRibbon(
      side > 0 ? ROAD_HALF + 1.25 : -(ROAD_HALF + 1.55),
      side > 0 ? ROAD_HALF + 1.55 : -(ROAD_HALF + 1.25),
      4.0, 32, null
    );
    const aoStrip = new THREE.Mesh(aoGeo, aoMat);
    aoStrip.position.y = 0.012;
    aoStrip.renderOrder = 1;
    aoGroup.add(aoStrip);
  }

  // guardrail posts (instanced)
  const postGeo = new THREE.BoxGeometry(0.12, 0.92, 0.12);
  postGeo.translate(0, 0.46, 0);
  const postMat = new THREE.MeshStandardMaterial({ color: 0x8b8177, roughness: 0.55, metalness: 0.6 });
  const postsPerSide = Math.floor((TRACK_LEN + 120) / 6);
  const posts = new THREE.InstancedMesh(postGeo, postMat, postsPerSide * 2);
  posts.castShadow = true;
  let pi = 0;
  for (const side of [-1, 1]) {
    for (let i = 0; i < postsPerSide; i++) {
      const s = -60 + i * 6 + 1.2;
      roadPoint(s, side * (ROAD_HALF + 1.66), 0, _p);
      tangent(s, _t);
      _r.set(-_t.z, 0, _t.x).normalize();
      _q.setFromRotationMatrix(_m4.makeBasis(_r, new THREE.Vector3(0, 1, 0), new THREE.Vector3().copy(_t).negate()));
      _s.set(1, 1, 1);
      _m4.compose(_p, _q, _s);
      posts.setMatrixAt(pi++, _m4);
    }
  }
  posts.instanceMatrix.needsUpdate = true;
  scene.add(posts);
}

/* ============================ MOUNTAINS ============================ */
function makeMountainGeometry(radius, height, seed, snowLine, palette) {
  const geo = new THREE.ConeGeometry(radius, height, 64, 9, false);
  geo.translate(0, height / 2, 0);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cRockA = new THREE.Color(palette.rockA);
  const cRockB = new THREE.Color(palette.rockB);
  const cSnowA = new THREE.Color(palette.snowA);
  const cSnowB = new THREE.Color(palette.snowB);
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const ty = Math.min(1, Math.max(0, y / height));
    const ang = Math.atan2(z, x);
    const rad = Math.hypot(x, z);
    if (rad > 0.001) {
      const k = 1 + 0.17 * Math.sin(ang * 5 + seed) * (1 - ty) + 0.07 * Math.sin(ang * 11 + seed * 2.3) * (1 - ty);
      x *= k; z *= k;
      const rn = (Math.sin(ang * 17 + ty * 23 + seed) + Math.sin(ang * 31 - ty * 13 + seed * 3.1)) * 0.5;
      const off = rn * radius * 0.035 * (1 - ty * 0.45);
      x += Math.cos(ang) * off; z += Math.sin(ang) * off;
    }
    // slight vertical noise so the snowline isn't a perfect ring
    y += (Math.sin(ang * 9 + seed) * 0.5 + Math.sin(ang * 21 + seed * 1.7) * 0.5) * height * 0.02 * (1 - ty);
    pos.setXYZ(i, x, y, z);

    const jag = (Math.sin(ang * 13 + seed) * 0.5 + Math.sin(ang * 29 + seed * 2.7) * 0.5) * 0.07;
    const snow = smoothstep(snowLine - 0.02, snowLine + 0.07, ty + jag);
    // light from sun azimuth
    const sunAz = Math.atan2(SUN_DIR.x, -SUN_DIR.z);
    const lit = 0.5 + 0.5 * Math.cos(ang - sunAz + 0.6);
    tmp.copy(cRockA).lerp(cRockB, lit * (0.35 + 0.65 * (1 - ty)));
    const snowCol = new THREE.Color().copy(cSnowA).lerp(cSnowB, 1 - lit);
    tmp.lerp(snowCol, snow);
    colors[i * 3] = tmp.r; colors[i * 3 + 1] = tmp.g; colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

function buildMountains(scene) {
  const group = new THREE.Group();

  // Mount Damavand — towering cone with a jagged snow cap beyond the end of the loop
  const damavandMat = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.95, metalness: 0.0, fog: false,
  });
  const damavand = new THREE.Mesh(makeMountainGeometry(1550, 1120, 2.2, 0.64, {
    rockA: '#3c2f61', rockB: '#a2687e', snowA: '#ffe6d2', snowB: '#d9b4d1',
  }), damavandMat);
  damavand.position.set(300, -40, -TRACK_LEN - 900);
  group.add(damavand);

  // distant hazy ranges around the valley
  const ranges = [
    [-2300, -1500, 1100, 460, 4.1], [2600, -2000, 1300, 500, 7.7], [-3200, -3100, 1600, 620, 9.3],
    [3300, -3700, 1500, 560, 12.4], [-1600, -4700, 1500, 580, 15.2], [1900, -5600, 1400, 540, 18.6],
    [-2400, -5800, 1400, 520, 21.1],
  ];
  for (const [x, z, rad, h, seed] of ranges) {
    const m = new THREE.Mesh(makeMountainGeometry(rad, h, seed, 0.72, {
      rockA: '#463764', rockB: '#9a5f76', snowA: '#f3cdbf', snowB: '#c39bbd',
    }), damavandMat);
    m.position.set(x, -30, z);
    group.add(m);
  }
  scene.add(group);
}

/* ============================ VALLEY MIST (volumetric fog) ============================ */
function createMistTexture() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const g = c.getContext('2d');
  g.clearRect(0, 0, S, S);
  for (let i = 0; i < 34; i++) {
    const x = S * (0.14 + rnd(i * 3.7) * 0.72);
    const y = S * (0.3 + rnd(i * 5.3) * 0.5);
    const rx = S * (0.1 + rnd(i * 7.1) * 0.22);
    const ry = S * (0.06 + rnd(i * 9.3) * 0.14);
    const a = 0.05 + rnd(i * 11.7) * 0.09;
    const grd = g.createRadialGradient(x, y, 1, x, y, Math.max(rx, ry));
    grd.addColorStop(0, `rgba(255,255,255,${a.toFixed(3)})`);
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.save();
    g.translate(x, y);
    g.scale(rx / Math.max(rx, ry), ry / Math.max(rx, ry));
    g.translate(-x, -y);
    g.fillStyle = grd;
    g.beginPath();
    g.arc(x, y, Math.max(rx, ry), 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function buildMist(scene, count = 10) {
  const tex = createMistTexture();
  const group = new THREE.Group();
  group.name = 'valley-mist';
  scene.add(group);
  const patches = [];
  const N = count;
  for (let i = 0; i < N; i++) {
    const s = ((i + rnd(i * 2.3 + 6.1)) / N) * TRACK_LEN;
    const side = i % 2 === 0 ? -1 : 1;
    const lat = side * (18 + rnd(i * 4.7 + 2) * 90);
    const w = 60 + rnd(i * 6.1) * 110;
    const h = 18 + rnd(i * 8.3) * 22;
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0.3 + rnd(i * 9.9) * 0.22,
      depthWrite: false,
      color: i % 3 === 0 ? 0xffc79a : 0xe6a98c,
      fog: false,
      blending: THREE.NormalBlending,
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(0, 0, 0);
    m.renderOrder = 3;
    group.add(m);
    patches.push({
      mesh: m, mat, s, lat, h,
      baseOpacity: mat.opacity,
      speed: (0.6 + rnd(i * 12.1) * 1.8) * (i % 2 === 0 ? 1 : -1),
      phase: rnd(i * 13.7) * 6.28,
    });
  }

  let t = 0;
  const update = (dt) => {
    t += dt;
    for (const p of patches) {
      p.lat += p.speed * dt;
      if (Math.abs(p.lat) > 130) p.lat = -Math.sign(p.lat) * 130;
      roadPoint(p.s, p.lat, p.h * 0.34, _p);
      p.mesh.position.copy(_p);
      // keep the billboard facing the road
      p.mesh.rotation.y = 0;
      p.mat.opacity = p.baseOpacity * (0.78 + 0.22 * Math.sin(t * 0.35 + p.phase));
    }
  };
  return { update };
}

/* ============================ GROUND CONTACT AO ============================ */
function aoGroundY(s, lat) {
  const d = Math.abs(lat) - (ROAD_HALF + 1.0);
  if (d <= 0.01) return 0;
  const t = (s / TRACK_LEN) * TAU;
  const und = Math.sin(t * 5 + lat * 0.085) * 0.5 + Math.sin(t * 11 - lat * 0.16 + 1.7) * 0.5;
  return d * 0.045 + d * 0.12 * (0.5 + 0.5 * und);
}

function buildGroundAO(group, contactTex) {
  if (!contactTex) return;
  const plane = new THREE.PlaneGeometry(1, 1);
  plane.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: contactTex, transparent: true, opacity: 0.62, depthWrite: false, color: 0x000000,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });

  const instanced = (count) => {
    const mesh = new THREE.InstancedMesh(plane, mat, count);
    mesh.renderOrder = 1;
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  };
  const put = (mesh, i, s, lat, size) => {
    roadPoint(s, lat, aoGroundY(s, lat) + 0.03, _p);
    _q.identity();
    _s.set(size, 1, size);
    _m4.compose(_p, _q, _s);
    mesh.setMatrixAt(i, _m4);
  };

  // rock bases (same seeds as buildRocks)
  const rockA = instanced(72), rockB = instanced(72);
  for (let i = 0; i < 72; i++) {
    let s = ((i + rnd(10.1 + i * 1.7)) / 72) * TRACK_LEN;
    let side = rnd(10.1 + i * 2.9 + 1) < 0.5 ? -1 : 1;
    let lat = side * (15 + rnd(10.1 + i * 4.1) * (46 - 15));
    let sc = 0.8 + Math.pow(rnd(10.1 + i * 5.3), 1.6) * (3.4 - 0.8);
    put(rockA, i, s, lat, sc * 3.1);

    s = ((i + rnd(77.7 + i * 1.7)) / 72) * TRACK_LEN;
    side = rnd(77.7 + i * 2.9 + 1) < 0.5 ? -1 : 1;
    lat = side * (17 + rnd(77.7 + i * 4.1) * (60 - 17));
    sc = 1.0 + Math.pow(rnd(77.7 + i * 5.3), 1.6) * (4.8 - 1.0);
    put(rockB, i, s, lat, sc * 3.4);
  }
  rockA.instanceMatrix.needsUpdate = true;
  rockB.instanceMatrix.needsUpdate = true;

  // cypress tree bases (same seeds as buildTrees)
  const trees = instanced(84);
  for (let i = 0; i < 84; i++) {
    const s = ((i + rnd(i * 1.3 + 4) * 0.8) / 84) * TRACK_LEN;
    const side = rnd(i * 2.7 + 1.2) < 0.5 ? -1 : 1;
    const lat = side * (15 + rnd(i * 3.9 + 7) * 26);
    const sc = 0.75 + rnd(i * 5.1 + 2) * 1.15;
    put(trees, i, s, lat, sc * 2.6);
  }
  trees.instanceMatrix.needsUpdate = true;
}

/* ============================ WORLD ASSEMBLY ============================ */
export function createWorld(scene, renderer, opts = {}) {
  // ---- environment reflections (PMREM from a procedural sunset sky)
  const sunEquirect = createSkyEquirect();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromEquirectangular(sunEquirect);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.75;
  sunEquirect.dispose();
  pmrem.dispose();

  // ---- sky + atmosphere
  const sky = createSkyDome();
  scene.add(sky);
  scene.fog = new THREE.Fog(0xe99268, 130, 1300);
  scene.background = new THREE.Color(0x1a1530);

  // ---- lights
  const hemi = new THREE.HemisphereLight(0x9c7cc0, 0x2b1f2e, 0.75);
  scene.add(hemi);

  const sunLight = new THREE.DirectionalLight(0xffb377, 3.6);
  sunLight.castShadow = true;
  const shadowSize = opts.shadowSize || 2048;
  sunLight.shadow.mapSize.set(shadowSize, shadowSize);
  sunLight.shadow.camera.left = -46;
  sunLight.shadow.camera.right = 46;
  sunLight.shadow.camera.top = 46;
  sunLight.shadow.camera.bottom = -46;
  sunLight.shadow.camera.near = 20;
  sunLight.shadow.camera.far = 320;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.06;
  scene.add(sunLight);
  scene.add(sunLight.target);

  // cool rim/fill from the opposite side (no shadows)
  const fill = new THREE.DirectionalLight(0x6a78c8, 0.55);
  fill.position.set(-0.6, 0.4, 0.5);
  scene.add(fill);

  // ---- road
  const roadTex = createRoadTextures();
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTex.map,
    normalMap: roadTex.normalMap,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughnessMap: roadTex.roughnessMap,
    roughness: 1.0,
    metalness: 0.0,
    envMapIntensity: 1.0,
  });
  // world-space procedural puddles from noise (irregular, non-repeating)
  const reflUniforms = {
    tReflect: { value: null },
    uReflMatrix: { value: new THREE.Matrix4() },
    uReflStrength: { value: 0 },
  };
  roadMat.onBeforeCompile = (shader) => {
    shader.uniforms.tReflect = reflUniforms.tReflect;
    shader.uniforms.uReflMatrix = reflUniforms.uReflMatrix;
    shader.uniforms.uReflStrength = reflUniforms.uReflStrength;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRoadWPos;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvRoadWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vRoadWPos;
        uniform sampler2D tReflect;
        uniform mat4 uReflMatrix;
        uniform float uReflStrength;
        float rh21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float rvn(vec2 p){
          vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          float a = rh21(i), b = rh21(i + vec2(1.0, 0.0)), c = rh21(i + vec2(0.0, 1.0)), d = rh21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }
        float roadPuddle(vec2 w){
          float n = rvn(w * 0.075) * 0.5 + rvn(w * 0.21 + 13.7) * 0.3 + rvn(w * 0.47 + 7.1) * 0.2;
          return smoothstep(0.55, 0.68, n);
        }
      `)
      .replace('#include <map_fragment>', `#include <map_fragment>
        float pmWet = roadPuddle(vRoadWPos.xz);
        diffuseColor.rgb *= mix(1.0, 0.6, pmWet);
      `)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.035, roadPuddle(vRoadWPos.xz));
      `)
      .replace('#include <opaque_fragment>', `
        {
          vec4 rp = uReflMatrix * vec4(vRoadWPos, 1.0);
          vec2 ruv = rp.xy / max(rp.w, 0.0001);
          ruv += (vec2(rvn(vRoadWPos.xz * 2.3), rvn(vRoadWPos.xz * 2.3 + 11.3)) - 0.5) * 0.02;
          vec3 reflCol = texture2D(tReflect, clamp(ruv, 0.003, 0.997)).rgb;
          float wet = pmWet * uReflStrength;
          outgoingLight = mix(outgoingLight, outgoingLight * 0.42 + reflCol * 0.8, wet);
        }
        #include <opaque_fragment>
      `);
  };

  const roadGeo = buildRibbon(-ROAD_HALF, ROAD_HALF, 2.0, 32, null);
  const road = new THREE.Mesh(roadGeo, roadMat);
  road.receiveShadow = true;
  scene.add(road);

  // curbs
  const curbTex = createCurbTexture();
  const curbMat = new THREE.MeshStandardMaterial({ map: curbTex, roughness: 0.8, metalness: 0.0 });
  const curbs = [];
  for (const [a, b] of [[-ROAD_HALF - 1.0, -ROAD_HALF], [ROAD_HALF, ROAD_HALF + 1.0]]) {
    const g = buildRibbon(a, b, 2.0, 4, null);
    const curb = new THREE.Mesh(g, curbMat);
    curb.receiveShadow = true;
    curbs.push(curb);
    scene.add(curb);
  }

  // terrain strips
  const groundTex = createGroundTextures({ seed: 5.5, palette: { r: 98, g: 66, b: 74, rr: 46, rg: 31, rb: 40 } });
  groundTex.map.repeat.set(1, 1);
  const terrainMat = new THREE.MeshStandardMaterial({
    map: groundTex.map,
    normalMap: groundTex.normalMap,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughnessMap: groundTex.roughnessMap,
    roughness: 1.0,
    metalness: 0.0,
    envMapIntensity: 0.4,
  });
  for (const side of [-1, 1]) {
    const m = new THREE.Mesh(buildTerrainSide(side), terrainMat);
    m.receiveShadow = true;
    scene.add(m);
  }

  // rocks (normal-mapped, real shadows) — one shared stone texture, two tints
  const rockTex = createGroundTextures({ seed: 31.7, palette: { r: 132, g: 100, b: 104, rr: 52, rg: 42, rb: 68 } });
  rockTex.map.repeat.set(2.0, 1.4);
  rockTex.normalMap.repeat.set(2.0, 1.4);
  rockTex.roughnessMap.repeat.set(2.0, 1.4);
  const rockMatA = new THREE.MeshStandardMaterial({
    map: rockTex.map, normalMap: rockTex.normalMap, normalScale: new THREE.Vector2(1.25, 1.25),
    roughnessMap: rockTex.roughnessMap, roughness: 1.0, metalness: 0.0,
    vertexColors: true, envMapIntensity: 0.5,
  });
  const rockMatB = new THREE.MeshStandardMaterial({
    map: rockTex.map, normalMap: rockTex.normalMap, normalScale: new THREE.Vector2(1.25, 1.25),
    roughnessMap: rockTex.roughnessMap, roughness: 1.0, metalness: 0.0,
    color: 0xd9cbe6, vertexColors: true, envMapIntensity: 0.5,
  });
  buildRocks(scene, rockMatA, rockMatB, opts.lowq ? 36 : 72);

  // trees & guardrails + ground contact AO
  buildTrees(scene);
  const aoGroup = new THREE.Group();
  aoGroup.name = 'contact-ao';
  scene.add(aoGroup);
  buildGuardrails(scene, aoGroup);
  buildGroundAO(aoGroup, opts.contactTex);

  // mountains + valley mist
  buildMountains(scene);
  const mist = buildMist(scene, opts.lowq ? 5 : 10);

  const update = (dt, camera, playerPos, forward) => {
    sky.position.copy(camera.position);
    mist.update(dt);

    // keep the shadow frustum centred on the action
    _sunTarget.copy(playerPos).addScaledVector(forward, 16);
    sunLight.target.position.copy(_sunTarget);
    sunLight.target.updateMatrixWorld();
    sunLight.position.copy(_sunTarget).addScaledVector(SUN_DIR, 155);
    sunLight.updateMatrixWorld();
  };

  return { update, sunLight, sky, road, curbs, aoGroup, reflUniforms };
}
