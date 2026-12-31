import * as THREE from 'three';
import {
  TRACK_LEN, ROAD_HALF, LANE_OFFSETS, curvature, roadPoint, tangent, rightVec,
  placeOnRoad, wrapS, signedWrapDelta,
} from './track.js';
import { createWorld } from './world.js';
import { createPlayerCar, createTrafficFactory } from './cars.js';
import { createContactShadowTexture, createPlateTexture } from './textures.js';
import { GameAudio } from './audio.js';
import { createPostFX } from './postfx.js';
import { loadSave, writeSave } from './core/save.js';

/* ==================================================================
   پیکان جوانان — جادهٔ دماوند
   Phase 1 (Steps 1–5): Three.js / WebGL scene, procedural road & terrain,
   normal-mapped 3D rocks, roughness-map puddles, ambient occlusion and
   a low sunset directional light with real shadow maps.
================================================================== */

const $ = (id) => document.getElementById(id);

const URL_PARAMS = new URLSearchParams(location.search);
const isTouchDevice = () => (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches) || ('ontouchstart' in window) || (navigator.maxTouchPoints || 0) > 0;
const MOBILE = isTouchDevice();
const LOWQ = URL_PARAMS.has('lowq') || (MOBILE && !URL_PARAMS.has('hq'));
const NOFX = LOWQ || URL_PARAMS.has('nofx');
const FORCE_HQ = URL_PARAMS.has('hq');

const canvas = $('view');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: !LOWQ,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: URL_PARAMS.has('still'),
});
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, 1, 0.3, 8000);

/* ---------------- DOM / UI ---------------- */
const ui = {
  hud: $('hud'), speed: $('hud-speed'), score: $('hud-score'), dist: $('hud-dist'), best: $('hud-best'),
  nitroFill: $('nitro-fill'), nitroGauge: $('nitro-gauge'),
  pips: Array.from(document.querySelectorAll('#health-pips i')),
  combo: $('combo'), toast: $('toast'), flash: $('flash'),
  menu: $('menu'), pause: $('pause'), over: $('over'),
  menuBest: $('menu-best'), overScore: $('over-score'), overDist: $('over-dist'), overBest: $('over-best'),
  overTitle: $('over-title'), overSub: $('over-sub'),
  btnPause: $('btn-pause'), btnMute: $('btn-mute'), touch: $('touch'),
};

const FA = new Intl.NumberFormat('fa-IR');
const FA1 = new Intl.NumberFormat('fa-IR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const fmt = (n) => FA.format(Math.round(n));
const fmt1 = (n) => FA1.format(n);
const faDigits = (s) => String(s).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[+d]);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/* ---------------- gameplay constants ---------------- */
const MAX_SPEED = 62.5;    // m/s  ≈ 225 km/h
const BOOST_MAX = 82.5;    // m/s  ≈ 297 km/h
const ACCEL = 11.5;
const BRAKE = 30.0;
const COAST = 4.2;
const OFFROAD_MAX = 24;
const STEER_SPEED = 13.5;
const MAX_LATERAL = ROAD_HALF + 5.5;

/* ---------------- game state ---------------- */
const S = {
  state: 'menu',
  s: 0,
  speed: 0,
  lateral: 0,
  totalDist: 0,
  score: 0,
  best: 0,
  combo: 1,
  comboTimer: 0,
  health: 3,
  nitro: 65,
  boosting: false,
  shake: 0,
  invuln: 0,
  crashFlash: 0,
  gameTime: 0,
  steerInput: 0,
  braking: false,
  offroadWarnCd: 0,
  lastToastAt: -10,
  yaw: 0,
  latVel: 0,
  drift: 0,
  driftWarnCd: 0,
};

const keys = Object.create(null);
let touchSteer = 0;
let touchBoost = false;

/* ---------------- 3D objects ---------------- */
let world = null;
let playerCar = null;
let trafficFactory = null;
let traffic = [];
let camSnap = true;
const camPos = new THREE.Vector3();
const camLook = new THREE.Vector3();

/* ---------------- phase 2: post fx, reflections, nitro light ---------------- */
let postfx = null;
let reflRT = null;
const reflCam = new THREE.PerspectiveCamera(62, 1, 0.5, 8000);
let boostLight = null;
let REFLECT = !NOFX;
let qLevel = 0;
const reflMatrix = new THREE.Matrix4();
const reflBias = new THREE.Matrix4().set(
  0.5, 0, 0, 0.5,
  0, 0.5, 0, 0.5,
  0, 0, 0.5, 0.5,
  0, 0, 0, 1,
);
const reflTarget = new THREE.Vector3();

/* scratch vectors */
const _playerPos = new THREE.Vector3();
const _T = new THREE.Vector3();
const _R = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _look = new THREE.Vector3();

/* ---------------- helpers ---------------- */
let toastTimer = 0;
let lastHud = {};

function showToast(text, kind = '', force = false) {
  const now = performance.now() / 1000;
  if (!force && now - S.lastToastAt < 0.45) return;
  S.lastToastAt = now;
  ui.toast.textContent = text;
  ui.toast.className = 'toast show ' + kind;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { ui.toast.className = 'toast ' + kind; }, 1150);
}

function updatePips() {
  ui.pips.forEach((el, i) => el.classList.toggle('off', i >= S.health));
}

function updateHud() {
  const kmh = Math.round(S.speed * 3.6);
  const set = (el, key, v) => {
    if (lastHud[key] !== v) { el.textContent = v; lastHud[key] = v; }
  };
  set(ui.speed, 'sp', fmt(kmh));
  set(ui.score, 'sc', fmt(S.score));
  set(ui.dist, 'di', fmt1(S.totalDist / 1000) + ' کیلومتر');
  set(ui.best, 'be', fmt(S.best));

  ui.nitroFill.style.width = clamp(S.nitro, 0, 100).toFixed(1) + '%';
  ui.nitroGauge.classList.toggle('active', S.boosting);

  if (S.combo > 1) {
    set(ui.combo, 'co', `ضریب ${faDigits(S.combo)}×`);
    ui.combo.classList.add('show');
    ui.combo.classList.toggle('hot', S.combo >= 3);
  } else {
    ui.combo.classList.remove('show');
    delete lastHud.co;
  }
}

function currentSave() {
  return loadSave();
}
function loadBest() {
  return Math.max(0, currentSave().best);
}
function saveBest() {
  const save = currentSave();
  writeSave({ ...save, best: S.best });
}
function updateBestUi() {
  ui.best.textContent = fmt(S.best);
  ui.menuBest.textContent = fmt(S.best);
}

/* ---------------- traffic ---------------- */
function initTraffic() {
  for (const car of traffic) scene.remove(car.group);
  traffic = [];
  const N = 20;
  for (let i = 0; i < N; i++) {
    const type = i % 7 === 3 ? 'truck' : (i % 3 === 0 ? 'sedan' : 'hatch');
    const lane = LANE_OFFSETS[i % 3] + (hash(i * 7.3 + 0.5) - 0.5) * 1.0;
    const s = wrapS((i / N) * TRACK_LEN + hash(i * 3.1 + 2) * (TRACK_LEN / N) * 0.8 + 130);
    const speed = type === 'truck'
      ? 14 + hash(i * 5.7 + 1) * 8
      : 19 + hash(i * 9.1 + 3) * 15;
    const group = trafficFactory[type]();
    scene.add(group);
    const car = {
      type, s, lane, offset: lane, baseOffset: lane, speed,
      phase: hash(i * 4.1) * 10, group, prevRelS: 1e9,
    };
    placeOnRoad(group, car.s, car.offset);
    traffic.push(car);
  }
}

function updateTraffic(dt) {
  S.gameTime += dt;
  for (const car of traffic) {
    car.s = wrapS(car.s + car.speed * dt);
    car.offset = car.baseOffset + Math.sin(S.gameTime * 0.5 + car.phase) * 0.35;
    placeOnRoad(car.group, car.s, car.offset);
    const wheels = car.group.userData.wheels;
    if (wheels) {
      const spin = -car.speed * dt / 0.33;
      for (const w of wheels) w.userData.spin.rotation.x += spin;
    }
  }
}

/* ---------------- run lifecycle ---------------- */
function resetRun(attract) {
  S.s = 0;
  S.yaw = 0;
  S.latVel = 0;
  S.drift = 0;
  S.driftWarnCd = 0;
  S.speed = attract ? 27 : 0;
  S.lateral = 0;
  S.totalDist = 0;
  S.score = 0;
  S.combo = 1;
  S.comboTimer = 0;
  S.health = 3;
  S.nitro = 65;
  S.boosting = false;
  S.shake = 0;
  S.invuln = 0;
  S.crashFlash = 0;
  S.gameTime = 0;
  S.offroadWarnCd = 0;
  S.braking = false;
  S.steerInput = 0;
  camSnap = true;
  initTraffic();
  updatePips();
  lastHud = {};
  updateHud();
}

function startGame() {
  GameAudio.init();
  GameAudio.start();
  S.state = 'playing';
  resetRun(false);
  ui.menu.classList.add('hidden');
  ui.over.classList.add('hidden');
  ui.pause.classList.add('hidden');
  ui.hud.classList.remove('hidden');
  ui.btnPause.classList.remove('hidden');
  ui.btnPause.textContent = 'II';
  if (isTouchDevice()) ui.touch.classList.remove('hidden');
  showToast('برو!', '', true);
  last = performance.now();
}

function toMenu() {
  S.state = 'menu';
  resetRun(true);
  ui.over.classList.add('hidden');
  ui.pause.classList.add('hidden');
  ui.hud.classList.add('hidden');
  ui.touch.classList.add('hidden');
  ui.btnPause.classList.add('hidden');
  ui.menu.classList.remove('hidden');
  updateBestUi();
}

function togglePause() {
  if (S.state === 'playing') {
    S.state = 'paused';
    ui.pause.classList.remove('hidden');
    ui.btnPause.textContent = '▶';
  } else if (S.state === 'paused') {
    S.state = 'playing';
    ui.pause.classList.add('hidden');
    ui.btnPause.textContent = 'II';
    last = performance.now();
  }
}

function toggleMute() {
  GameAudio.setMuted(!GameAudio.muted);
  ui.btnMute.textContent = GameAudio.muted ? '🔇' : '🔊';
  const save = currentSave();
  writeSave({ ...save, settings: { ...save.settings, muted: GameAudio.muted } });
}

function endGame() {
  if (S.state !== 'playing') return;
  S.state = 'over';
  S.speed = Math.min(S.speed, 27);
  GameAudio.over();
  GameAudio.update(0, 0, false);

  if (S.score > S.best) { S.best = Math.floor(S.score); saveBest(); }
  ui.overScore.textContent = fmt(S.score);
  ui.overDist.textContent = fmt1(S.totalDist / 1000) + ' کیلومتر';
  ui.overBest.textContent = fmt(S.best);
  ui.overTitle.textContent = 'پیکان داغ کرد!';
  ui.overSub.textContent = 'بدنه دیگه تحمل نکرد. دوباره امتحان کن.';
  updateBestUi();

  setTimeout(() => {
    if (S.state !== 'over') return;
    ui.over.classList.remove('hidden');
    ui.hud.classList.add('hidden');
    ui.btnPause.classList.add('hidden');
    ui.touch.classList.add('hidden');
  }, 560);
}

/* ---------------- events ---------------- */
function crash() {
  if (S.invuln > 0) return;
  S.health -= 1;
  S.invuln = 1.5;
  S.combo = 1;
  S.comboTimer = 0;
  S.speed *= 0.42;
  S.shake = Math.max(S.shake, 1);
  S.crashFlash = 1;
  updatePips();
  GameAudio.crash();
  if (S.health <= 0) endGame();
  else showToast('تصادف!', 'warn', true);
}

function nearMiss() {
  S.combo = Math.min(5, S.combo + 1);
  S.comboTimer = 5;
  const pts = 150 * S.combo;
  S.score += pts;
  S.nitro = Math.min(100, S.nitro + 16);
  showToast(`رد شدن نزدیک! +${fmt(pts)}`, 'blue');
  GameAudio.nearMiss();
}

function checkTrafficInteraction() {
  for (const car of traffic) {
    const ds = signedWrapDelta(car.s - S.s);
    const lateral = Math.abs(car.offset - S.lateral);
    const hitW = 1.85;

    if (S.invuln <= 0 && Math.abs(ds) < 4.2 && lateral < hitW) {
      crash();
    } else if (car.prevRelS > 0 && ds <= 0 && car.prevRelS < 70) {
      if (lateral >= hitW && lateral < hitW + 1.75) nearMiss();
    }
    car.prevRelS = ds;
  }
}

/* ---------------- update ---------------- */
function update(dt, t) {
  if (S.state === 'paused') return;
  ui.flash.classList.toggle('on', S.crashFlash > 0.25);

  const playing = S.state === 'playing';
  const attract = S.state === 'menu';
  const over = S.state === 'over';

  let steer = 0;
  if (playing) {
    if (keys.ArrowLeft || keys.KeyA) steer -= 1;
    if (keys.ArrowRight || keys.KeyD) steer += 1;
    steer += touchSteer;
    steer = clamp(steer, -1, 1);
  }
  S.steerInput = steer;

  const wantBoost = playing && (keys.Space || touchBoost) && S.nitro > 0.5 && S.speed > 2;
  const throttle = playing && (keys.ArrowUp || keys.KeyW) ? 1 : 0;
  const brake = playing && (keys.ArrowDown || keys.KeyS) ? 1 : 0;
  S.braking = !!brake;

  if (attract) {
    S.speed += (27 - S.speed) * Math.min(1, dt * 1.2);
  } else if (playing) {
    if (wantBoost) {
      if (!S.boosting) GameAudio.boost();
      S.speed += 19 * dt;
      S.nitro = Math.max(0, S.nitro - 24 * dt);
    } else if (throttle) {
      S.speed += ACCEL * dt;
    } else if (brake) {
      S.speed -= BRAKE * dt;
    } else {
      S.speed -= COAST * dt;
    }
    S.nitro = Math.min(100, S.nitro + 3.2 * dt);
  } else if (over) {
    S.speed -= 14 * dt;
  }

  const maxNow = (playing && wantBoost) ? BOOST_MAX : MAX_SPEED;
  S.speed = clamp(S.speed, 0, Math.max(maxNow, 0) + 2);
  if (S.speed > maxNow) S.speed += (maxNow - S.speed) * Math.min(1, dt * 3.5);
  S.boosting = playing && wantBoost && S.nitro > 0 && S.speed > 4;

  /* steering + drift (lateral velocity with tyre grip, slides at speed / on brakes) */
  if (playing) {
    const spdN = clamp(S.speed / MAX_SPEED, 0, 1.2);
    const grip = clamp(S.speed / 16, 0, 1);
    const targetVel = steer * STEER_SPEED * grip * 1.15;
    let gripRate = 8.0 - 4.6 * clamp(spdN, 0, 1);
    if (brake) gripRate *= 0.42;
    if (S.boosting) gripRate *= 0.72;
    S.latVel += (targetVel - S.latVel) * Math.min(1, dt * gripRate);
    S.lateral += S.latVel * dt;
    S.lateral -= S.speed * S.speed * curvature(S.s + 2.0) * 0.42 * dt;

    const slip = clamp(Math.abs(S.latVel - targetVel) / 9, 0, 1);
    S.drift += (slip - S.drift) * Math.min(1, dt * 5);
    const yawTarget = steer * (0.10 + 0.22 * clamp(spdN, 0, 1)) + clamp(S.latVel / 24, -0.34, 0.34);
    S.yaw += (yawTarget - S.yaw) * Math.min(1, dt * 6.5);

    if (S.drift > 0.45 && S.speed > 28) {
      S.score += dt * 95 * S.drift;
      if (S.driftWarnCd <= 0) { showToast('دریفت!', 'blue'); S.driftWarnCd = 1.8; }
    }
  } else if (attract) {
    S.lateral += (Math.sin(t * 0.45) * 1.9 - S.lateral) * Math.min(1, dt * 1.4);
    S.yaw += (0 - S.yaw) * Math.min(1, dt * 3);
    S.latVel = 0;
    S.drift *= Math.max(0, 1 - dt * 3);
  } else {
    S.lateral += (0 - S.lateral) * Math.min(1, dt * 2);
    S.yaw += (0 - S.yaw) * Math.min(1, dt * 3);
    S.latVel = 0;
    S.drift *= Math.max(0, 1 - dt * 3);
  }
  S.driftWarnCd = Math.max(0, S.driftWarnCd - dt);

  const offroad = Math.abs(S.lateral) > ROAD_HALF + 0.2;
  if (offroad && playing) {
    if (S.speed > OFFROAD_MAX) S.speed -= 16 * dt;
    S.shake = Math.max(S.shake, 0.22);
    if (S.offroadWarnCd <= 0) {
      showToast('از جاده خارج شدی!', 'warn');
      S.offroadWarnCd = 2.4;
    }
  }
  S.lateral = clamp(S.lateral, -MAX_LATERAL, MAX_LATERAL);

  /* advance along the loop */
  S.s = wrapS(S.s + dt * S.speed);
  if (playing) S.totalDist += dt * S.speed;

  /* timers */
  S.shake = Math.max(0, S.shake - dt * 2.4);
  S.invuln = Math.max(0, S.invuln - dt);
  S.offroadWarnCd = Math.max(0, S.offroadWarnCd - dt);
  S.crashFlash = Math.max(0, S.crashFlash - dt * 3.5);

  updateTraffic(dt);

  if (playing) {
    checkTrafficInteraction();
    if (S.combo > 1) {
      S.comboTimer -= dt;
      if (S.comboTimer <= 0) S.combo = 1;
    }
    S.score += dt * (S.speed / MAX_SPEED) * 24 * (1 + (S.combo - 1) * 0.35);
  }

  if (playing) GameAudio.update(clamp(S.speed / MAX_SPEED, 0, 1.2), throttle, S.boosting);
  else GameAudio.update(0, 0, false);

  if (playing) updateHud();
}

/* ---------------- phase 2 render effects ---------------- */
function updateBoostFx(t, dt) {
  const boosting = S.state === 'playing' && S.boosting;
  const flames = playerCar.userData.flames || [];
  for (let i = 0; i < flames.length; i++) {
    const f = flames[i];
    f.visible = boosting;
    if (boosting) {
      const flick = 0.72 + 0.45 * Math.abs(Math.sin(t * 27 + i * 2.1)) + 0.1 * Math.random();
      const len = (0.62 + 0.5 * flick) * (0.78 + 0.32 * clamp(S.speed / BOOST_MAX, 0, 1));
      f.scale.set(1 + (flick - 0.8) * 0.16, 1 + (flick - 0.8) * 0.16, len);
    }
  }
  if (boostLight) {
    const want = boosting ? 15 + Math.sin(t * 33) * 5 + Math.random() * 4 : 0;
    boostLight.intensity += (want - boostLight.intensity) * Math.min(1, dt * 14);
    boostLight.visible = boostLight.intensity > 0.15;
  }
  const tailMat = playerCar.userData.tailMat;
  if (tailMat) {
    const want = S.braking ? 5.2 : 3.2;
    tailMat.emissiveIntensity += (want - tailMat.emissiveIntensity) * Math.min(1, dt * 10);
  }
}

function updateReflection() {
  if (!REFLECT || !reflRT) return;
  const planeY = _playerPos.y;
  reflCam.position.set(camera.position.x, 2 * planeY - camera.position.y, camera.position.z);
  reflTarget.set(camLook.x, 2 * planeY - camLook.y, camLook.z);
  reflCam.up.set(0, 1, 0);
  reflCam.lookAt(reflTarget);
  reflCam.fov = camera.fov;
  reflCam.aspect = camera.aspect;
  reflCam.near = 0.5;
  reflCam.far = camera.far;
  reflCam.updateProjectionMatrix();
  reflCam.updateMatrixWorld();

  world.road.visible = false;
  for (const c of world.curbs) c.visible = false;
  world.aoGroup.visible = false;

  const prevRT = renderer.getRenderTarget();
  renderer.setRenderTarget(reflRT);
  renderer.clear();
  renderer.render(scene, reflCam);
  renderer.setRenderTarget(prevRT);

  world.road.visible = true;
  for (const c of world.curbs) c.visible = true;
  world.aoGroup.visible = true;

  reflMatrix.copy(reflBias).multiply(reflCam.projectionMatrix).multiply(reflCam.matrixWorldInverse);
  world.reflUniforms.tReflect.value = reflRT.texture;
  world.reflUniforms.uReflMatrix.value.copy(reflMatrix);
  world.reflUniforms.uReflStrength.value = 0.85;
}

/* ---------------- render ---------------- */
function render(dt, t) {
  roadPoint(S.s, S.lateral, 0, _playerPos);
  tangent(S.s, _T);
  rightVec(S.s, _R);

  /* player car on the road */
  placeOnRoad(playerCar, S.s, S.lateral, 0);
  playerCar.rotateY(S.yaw + clamp(S.latVel / 34, -0.22, 0.22));
  const speedN = clamp(S.speed / MAX_SPEED, 0, 1.25);
  const lean = (S.state === 'playing' ? S.steerInput : 0) * clamp(speedN, 0, 1) * 0.05 - clamp(S.latVel / 90, -0.05, 0.05);
  const pitch = (S.braking ? 0.018 : 0) - (speedN > 0.15 ? 0.012 : 0);
  playerCar.rotateZ(lean);
  playerCar.rotateX(pitch);
  playerCar.position.y += Math.sin(t * 13) * 0.012 * speedN + Math.sin(t * 29 + 1.3) * (S.boosting ? 0.02 : 0.005) * speedN;

  const wheels = playerCar.userData.wheels;
  for (const w of wheels) {
    w.userData.spin.rotation.x -= (S.speed * dt) / 0.33;
    if (w.userData.front) w.rotation.y = S.steerInput * 0.45 - clamp(S.yaw * 0.4, -0.2, 0.2);
  }

  /* chase camera */
  _v1.copy(_playerPos).addScaledVector(_T, -7.0);
  _v1.y += 2.08;
  _v1.addScaledVector(_R, -S.steerInput * 0.45); // gentle lag opposite to steering
  _v2.copy(_playerPos).addScaledVector(_T, 9.0);
  _v2.y += 1.05;

  if (camSnap) {
    camPos.copy(_v1);
    camLook.copy(_v2);
    camSnap = false;
  } else {
    const k = 1 - Math.exp(-dt * 9);
    camPos.lerp(_v1, k);
    camLook.lerp(_v2, 1 - Math.exp(-dt * 12));
  }

  camera.position.copy(camPos);
  if (S.shake > 0.001) {
    camera.position.x += (Math.random() - 0.5) * S.shake * 0.32;
    camera.position.y += (Math.random() - 0.5) * S.shake * 0.22;
  }
  camera.up.set(0, 1, 0);
  camera.lookAt(camLook);

  /* speed-based FOV kick */
  const targetFov = 60 + (S.boosting ? 7 : 0) + clamp((speedN - 0.6) * 7, 0, 4);
  camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 4);
  camera.updateProjectionMatrix();

  world.update(dt, camera, _playerPos, _T);

  updateBoostFx(t, dt);
  updateReflection();
  world.sunLight.shadow.needsUpdate = true;

  if (postfx && !NOFX) {
    const playing = S.state === 'playing';
    const blur = clamp(0.014 + speedN * 0.05 + (playing && S.boosting ? 0.055 : 0), 0, 0.14) * (playing ? 1 : 0.3);
    postfx.motion.uniforms.uStrength.value = blur;
    postfx.render(dt);
  } else {
    renderer.render(scene, camera);
  }
}

/* ---------------- input ---------------- */
function bindUi() {
  const on = (id, fn) => {
    const el = $(id);
    if (el) el.addEventListener('click', (e) => { e.currentTarget.blur(); fn(); });
  };
  on('btn-start', startGame);
  on('btn-retry', startGame);
  on('btn-resume', togglePause);
  on('btn-restart-pause', startGame);
  on('btn-menu', toMenu);
  ui.btnPause.addEventListener('click', (e) => { e.currentTarget.blur(); togglePause(); });
  const nitroDown = (e) => { e.preventDefault(); touchBoost = true; };
  const nitroUp = (e) => { e.preventDefault(); touchBoost = false; };
  ui.nitroGauge.addEventListener('pointerdown', nitroDown);
  ui.nitroGauge.addEventListener('pointerup', nitroUp);
  ui.nitroGauge.addEventListener('pointercancel', nitroUp);
  ui.nitroGauge.addEventListener('pointerleave', nitroUp);
  ui.btnMute.addEventListener('click', (e) => { e.currentTarget.blur(); toggleMute(); });

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    keys[e.code] = true;
    if (e.repeat) return;

    if (e.code === 'Enter') {
      if (S.state === 'menu' || S.state === 'over') startGame();
      else if (S.state === 'paused') togglePause();
    } else if (e.code === 'KeyP' || e.code === 'Escape') {
      togglePause();
    } else if (e.code === 'KeyM') {
      toggleMute();
    } else if (e.code === 'KeyR' && S.state !== 'menu') {
      startGame();
    }
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });
  window.addEventListener('blur', () => {
    for (const k in keys) keys[k] = false;
    if (S.state === 'playing') togglePause();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && S.state === 'playing') togglePause();
  });

  /* drag anywhere on the road to steer (mobile) */
  let dragId = -1, dragStartX = 0;
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    dragId = e.pointerId;
    dragStartX = e.clientX;
    try { canvas.setPointerCapture(e.pointerId); } catch (error) { /* capture unsupported */ }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== dragId) return;
    const span = Math.min(120, Math.max(60, window.innerWidth * 0.16));
    touchSteer = clamp((e.clientX - dragStartX) / span, -1, 1);
  });
  const endDrag = (e) => {
    if (e.pointerId !== dragId) return;
    dragId = -1;
    touchSteer = 0;
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  for (const b of document.querySelectorAll('[data-steer]')) {
    const v = Number(b.dataset.steer);
    const down = (ev) => { ev.preventDefault(); touchSteer = v; };
    const up = (ev) => { ev.preventDefault(); if (touchSteer === v) touchSteer = 0; };
    b.addEventListener('pointerdown', down);
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    b.addEventListener('pointerleave', up);
  }
  for (const b of document.querySelectorAll('[data-nitro]')) {
    const down = (ev) => { ev.preventDefault(); touchBoost = true; };
    const up = (ev) => { ev.preventDefault(); touchBoost = false; };
    b.addEventListener('pointerdown', down);
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    b.addEventListener('pointerleave', up);
  }
}

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  const cap = qLevel >= 2 ? 0.8 : (qLevel >= 1 ? 1.0 : 1.25);
  const pr = LOWQ ? (MOBILE ? 0.85 : 0.5) : Math.min(window.devicePixelRatio || 1, cap);
  renderer.setPixelRatio(pr);
  renderer.setSize(w, h, false);
  canvas.style.width = w + 'px';
  canvas.style.height = h + 'px';
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  if (postfx) postfx.setSize(w, h, pr);
  if (REFLECT) {
    const rw = Math.max(256, Math.floor(w * pr * 0.35));
    const rh = Math.max(144, Math.floor(h * pr * 0.35));
    if (!reflRT) reflRT = new THREE.WebGLRenderTarget(rw, rh, { type: THREE.HalfFloatType, depthBuffer: true });
    else reflRT.setSize(rw, rh);
  }
}

/* adaptive quality: drop resolution first, then the heaviest effects */
let perfWarm = 0, perfAcc = 0, perfFrames = 0;
function maybeDegrade(dt) {
  if (FORCE_HQ || LOWQ) return;
  perfWarm += dt;
  if (perfWarm < 1.2) return;
  perfAcc += dt;
  perfFrames++;
  if (perfAcc < 1.1) return;
  const fps = perfFrames / perfAcc;
  perfAcc = 0;
  perfFrames = 0;
  if (qLevel >= 3) return;
  const need = fps < 22 ? 3 : fps < 32 ? 2 : fps < 46 ? 1 : 0;
  if (need > qLevel) {
    qLevel = Math.min(3, need);
    if (qLevel === 1) {
      resize();
    } else {
      REFLECT = false;
      world.reflUniforms.uReflStrength.value = 0;
      if (postfx) postfx.bloom.enabled = false;
      if (qLevel >= 3 && postfx) postfx.motion.enabled = false;
      resize();
    }
  }
}

/* ---------------- main loop ---------------- */
let last = 0;

function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;
  const t = now / 1000;
  maybeDegrade(dt);
  update(dt, t);
  render(dt, t);
  requestAnimationFrame(frame);
}

/* ---------------- boot ---------------- */
function init() {
  const saved = currentSave();
  S.best = Math.max(0, saved.best);
  if (saved.settings.muted) {
    GameAudio.setMuted(true);
    ui.btnMute.textContent = '🔇';
  }

  const contactTex = createContactShadowTexture();
  const plateTex = createPlateTexture();
  trafficFactory = createTrafficFactory({ contactTex, plateTex });
  playerCar = createPlayerCar({ contactTex, plateTex });
  scene.add(playerCar);

  world = createWorld(scene, renderer, { shadowSize: LOWQ ? 1024 : 1536, lowq: LOWQ, contactTex });
  world.sunLight.shadow.autoUpdate = false;
  world.sunLight.shadow.needsUpdate = true;

  boostLight = new THREE.PointLight(0x4aa8ff, 0, 16, 2);
  boostLight.position.set(0, 0.42, 2.7);
  boostLight.visible = false;
  playerCar.add(boostLight);

  if (!NOFX) postfx = createPostFX(renderer, scene, camera, { bloomStrength: 0.24, bloomRadius: 0.4, bloomThreshold: 1.02 });

  resize();
  window.addEventListener('resize', resize);

  bindUi();
  S.state = 'menu';
  resetRun(true);
  updateBestUi();

  last = performance.now();
  if (URL_PARAMS.has('autostart')) startGame();

  // single-frame still mode for visual QA (?still=1&s=120&v=45&x=0)
  if (URL_PARAMS.has('still')) {
    if (S.state !== 'playing') startGame();
    ui.toast.className = 'toast';
    S.s = parseFloat(URL_PARAMS.get('s') || '90');
    S.speed = parseFloat(URL_PARAMS.get('v') || '45');
    S.lateral = parseFloat(URL_PARAMS.get('x') || '0');
    S.nitro = 100;
    update(0.016, 0);
    render(0.016, 0);
    return;
  }
  requestAnimationFrame(frame);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
