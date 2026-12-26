'use strict';

/* ==================================================================
   پیکان جوانان — جادهٔ دماوند
   A cinematic pseudo-3D rear-chase driving game.
================================================================== */

(() => {
  /* ---------------- DOM ---------------- */
  const $ = (id) => document.getElementById(id);
  const canvas = $('view');
  const ctx = canvas.getContext('2d');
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

  /* ---------------- viewport ---------------- */
  let W = 0, H = 0, DPR = 1;

  /* ---------------- sprites & layers ---------------- */
  let peykanImg = null;
  let peykanRefl = null;
  let trafficSprites = null;
  let trafficRefl = null;
  let propSprites = null;
  let damavandImg = null;
  let skyImg = null;
  let farStrip = null, nearStrip = null;
  let fogBank = null;
  let mbCanvas = null, mbCtx = null;
  let glowBlue = null, glowRed = null, glowWarm = null;

  /* ---------------- world ---------------- */
  let segments = [];
  let TRACK_LENGTH = 0;
  let traffic = [];

  /* ---------------- game state ---------------- */
  const S = {
    state: 'menu',
    position: 0,
    speed: 0,
    playerX: 0,
    cameraX: 0,
    playerY: 0,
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
    skyShift: 0,
    playerRoadX: 0,
    playerScreenX: 0,
    crashFlash: 0,
    gameTime: 0,
    steerInput: 0,
    braking: false,
    offroadWarnCd: 0,
    sprayAcc: 0,
    lastToastAt: -10,
  };

  const keys = Object.create(null);
  let touchSteer = 0;
  let touchBoost = false;
  let isCoarse = false;
  let disableBlur = false, disableAces = false, pinQuality = false;

  const spray = [];
  const sparks = [];
  const drops = [];
  let toastTimer = 0;
  let lastHud = {};

  /* ---------------- track ---------------- */
  const lastY = () => (segments.length ? segments[segments.length - 1].p2.world.y : 0);

  function addSegment(curve, y) {
    const n = segments.length;
    segments.push({
      index: n,
      p1: { world: { x: 0, y: lastY(), z: n * SEG_LEN }, camera: {}, screen: {} },
      p2: { world: { x: 0, y: y, z: (n + 1) * SEG_LEN }, camera: {}, screen: {} },
      curve,
      fog: 1,
      clip: 0,
      visible: false,
      props: [],
      cars: [],
      puddle: 0,
      puddleLane: 0,
    });
  }

  function addRoad(enter, hold, leave, curve, y) {
    const startY = lastY();
    const endY = startY + y;
    const total = enter + hold + leave;
    for (let n = 0; n < enter; n++) addSegment(easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
    for (let n = 0; n < hold; n++) addSegment(curve, easeInOut(startY, endY, (enter + n) / total));
    for (let n = 0; n < leave; n++) addSegment(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
  }

  function buildTrack() {
    segments = [];

    addRoad(20, 50, 20, 0, 0);          // gentle opening straight
    addRoad(35, 55, 35, 2.0, 700);      // sweeping right, climbing
    addRoad(25, 50, 25, 0, 900);        // long climb
    addRoad(35, 55, 35, -2.6, -500);    // left sweeper
    addRoad(25, 40, 25, -3.6, -400);    // tighter left
    addRoad(25, 40, 25, 3.6, 0);        // S back to the right
    addRoad(25, 55, 25, 0, 1100);       // crest climb
    addRoad(30, 45, 30, 2.7, -200);     // fast right
    addRoad(30, 45, 30, -2.7, -400);    // fast left
    addRoad(25, 55, 25, 0, 400);        // breather
    addRoad(30, 50, 30, 3.2, -300);     // climbing right bend
    addRoad(30, 50, 30, -2.4, -300);    // left bend
    addRoad(40, 70, 40, 0, 0);          // long straight
    addRoad(30, 50, 30, 0, 800);        // rise
    addRoad(30, 45, 30, -2.8, -100);    // downhill left
    addRoad(30, 45, 30, 2.8, -300);     // downhill right
    addRoad(30, 50, 30, 0, -700);       // descent
    addRoad(35, 65, 35, 0, -lastY());   // back to the start elevation

    for (let n = 0; n < segments.length; n++) {
      const s = segments[n];
      // procedural noise fields (used by the renderer)
      s.terrainTint = hash(n * 2.71 + 9.1);
      s.roadTint = hash(n * 5.57 + 2.3);
      s.streakA = hash(n * 8.2 + 7.7);
      s.streakB = hash(n * 6.4 + 3.9);
      // roughness map: smooth low-frequency noise decides wet & dry strips
      const wn = 0.5 + 0.34 * Math.sin(n * 0.075 + 0.9) + 0.16 * Math.sin(n * 0.27 + 2.1);
      s.rough = clamp(0.12 + 0.8 * wn, 0.08, 0.95);
      s.puddleLane = Math.floor(hash(Math.floor(n / 7) * 5.31 + 1.7) * 3);

      // cypresses / pines / normal-mapped rocks
      if (n % 9 === 3) {
        const side = hash(n * 1.7 + 0.3) < 0.5 ? -1 : 1;
        const pick = hash(n * 4.9 + 2.2);
        const rockImg = hash(n * 8.6 + 1.2) < 0.5 ? propSprites.rock : propSprites.rock2;
        const img = pick < 0.5 ? propSprites.cypress : (pick < 0.78 ? propSprites.pine : rockImg);
        const worldW = pick < 0.78 ? 760 : 1020;
        s.props.push({ img, worldW, offset: side * (1.42 + hash(n * 2.3 + 1.1) * 1.5) });
      }
      if (n % 11 === 6) {
        const side = hash(n * 3.7 + 5.5) < 0.5 ? -1 : 1;
        s.props.push({ img: propSprites.cypress, worldW: 660, offset: side * (1.6 + hash(n * 5.3 + 2.9) * 1.4) });
      }
      // reflector posts
      if (n % 10 === 0) {
        s.props.push({ img: propSprites.post, worldW: 90, offset: -1.24 });
        s.props.push({ img: propSprites.post, worldW: 90, offset: 1.24 });
      }
      // occasional destination sign
      if (n % 330 === 160) {
        s.props.push({ img: propSprites.sign, worldW: 940, offset: 1.62 });
      }
    }

    TRACK_LENGTH = segments.length * SEG_LEN;
  }

  function findSegment(z) {
    return segments[Math.floor(z / SEG_LEN) % segments.length];
  }

  /* ---------------- traffic ---------------- */
  function initTraffic() {
    for (const s of segments) s.cars = [];
    traffic = [];
    const N = 36;
    const lanes = [-0.68, 0, 0.68];
    for (let i = 0; i < N; i++) {
      const type = i % 8 === 0 ? 'truck' : (i % 3 === 0 ? 'sedan' : 'hatch');
      const lane = lanes[i % 3] + (hash(i * 7.3 + 0.5) - 0.5) * 0.16;
      let z = (i / N) * TRACK_LENGTH + hash(i * 3.1 + 2) * (TRACK_LENGTH / N) * 0.8 + 6400;
      z = ((z % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH;
      const sp = type === 'truck'
        ? 2500 + hash(i * 5.7 + 1) * 800
        : 3400 + hash(i * 9.1 + 3) * 2600;
      const car = {
        type, offset: lane, baseOffset: lane, z, speed: sp,
        percent: 0, prevRelZ: 1e9, seg: null, phase: hash(i * 4.1) * 10,
      };
      car.seg = findSegment(z);
      car.seg.cars.push(car);
      traffic.push(car);
    }
  }

  /* ---------------- resize & layers ---------------- */
  function resize() {
    W = Math.max(320, window.innerWidth);
    H = Math.max(240, window.innerHeight);
    DPR = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';

    skyImg = createSky(W, H);
    const farH = Math.max(90, Math.round(H * 0.2));
    const nearH = Math.max(50, Math.round(H * 0.11));
    farStrip = createRangeStrip(Math.round(W * 1.25), farH, '#7c5674', '#d18a72', 1.3, 0.55);
    nearStrip = createRangeStrip(Math.round(W * 1.25), nearH, '#2c2440', '#4c3448', 3.1, 0.5);
    fogBank = createFogBank(Math.round(W * 1.25), Math.max(70, Math.round(H * 0.12)));

    // temporal motion-blur buffer
    const mbW = Math.min(1440, Math.round(W * DPR));
    const mbH = Math.max(1, Math.round(mbW * H / W));
    if (!mbCanvas) {
      mbCanvas = document.createElement('canvas');
      mbCtx = mbCanvas.getContext('2d');
    }
    mbCanvas.width = mbW;
    mbCanvas.height = mbH;
  }

  /* ---------------- projection ---------------- */
  function project(p, cameraX, cameraY, cameraZ) {
    p.camera.x = (p.world.x || 0) - cameraX;
    p.camera.y = (p.world.y || 0) - cameraY;
    p.camera.z = (p.world.z || 0) - cameraZ;
    p.screen.scale = CAM_DEPTH / p.camera.z;
    p.screen.x = Math.round(W / 2 + (p.screen.scale * p.camera.x * W / 2));
    p.screen.y = Math.round(H / 2 - (p.screen.scale * p.camera.y * H / 2));
    p.screen.w = Math.round(p.screen.scale * ROAD_W * W / 2);
  }

  /* ---------------- road rendering ---------------- */
  const COL = {
    roadA: '#2e3347',
    roadB: '#282d40',
    terrainA: '#2d2435',
    terrainB: '#292132',
    curbA: '#c8a684',
    curbB: '#7c2f34',
    railA: '#b8a595',
    railB: '#776863',
    lane: 'rgba(248, 234, 212, 0.86)',
  };

  const TRAFFIC_LAMPS = {
    hatch: [[-0.32, 0.603], [0.32, 0.603]],
    sedan: [[-0.335, 0.697], [0.335, 0.697]],
    truck: [[-0.36, 0.707], [0.36, 0.707]],
  };

  function quad(x1, y1, x2, y2, x3, y3, x4, y4, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
    ctx.closePath();
    ctx.fill();
  }

  function renderSegment(seg) {
    const p1 = seg.p1.screen, p2 = seg.p2.screen;
    const x1 = p1.x, y1 = p1.y, w1 = p1.w;
    const x2 = p2.x, y2 = p2.y, w2 = p2.w;
    const idx = seg.index;
    const bandH = y1 - y2 + 1;

    /* ---- terrain: procedural noise patches instead of flat bands ---- */
    const tt = seg.terrainTint;
    ctx.fillStyle = tt < 0.34 ? '#2d2436' : (tt < 0.68 ? '#292132' : '#33283a');
    ctx.fillRect(0, y2, W, bandH);
    if (w2 > 12) {
      const sx = (seg.streakA * 0.9 + 0.05) * W;
      ctx.fillStyle = seg.streakB < 0.5 ? 'rgba(10, 7, 20, 0.2)' : 'rgba(196, 124, 96, 0.06)';
      ctx.fillRect(sx, y2, W * (0.06 + seg.streakB * 0.2), bandH);
    }

    /* ---- curbs ---- */
    const cw1 = w1 * 0.11, cw2 = w2 * 0.11;
    const curbCol = Math.floor(idx / 4) % 2 === 0 ? COL.curbA : COL.curbB;
    quad(x1 - w1, y1, x1 - w1 - cw1, y1, x2 - w2 - cw2, y2, x2 - w2, y2, curbCol);
    quad(x1 + w1, y1, x1 + w1 + cw1, y1, x2 + w2 + cw2, y2, x2 + w2, y2, curbCol);

    /* ---- asphalt: roughness-driven wetness + procedural grain ---- */
    const wet = clamp((1 - seg.rough) * 1.1, 0, 1);
    const baseL = 45 - wet * 10 + (seg.roadTint - 0.5) * 10;
    const rr = Math.round(baseL * 0.9);
    const gc = Math.round(baseL * 0.97 + 2);
    const bc = Math.round(baseL * 1.3 + 8);
    ctx.fillStyle = `rgb(${rr},${gc},${bc})`;
    ctx.beginPath();
    ctx.moveTo(x1 - w1, y1); ctx.lineTo(x1 + w1, y1);
    ctx.lineTo(x2 + w2, y2); ctx.lineTo(x2 - w2, y2);
    ctx.closePath(); ctx.fill();

    // aggregate grain: translucent dark / light patches driven by noise
    if (w1 > 26) {
      const a = -0.92 + seg.streakA * 1.84, bw = 0.1 + seg.streakB * 0.24;
      quad(x1 + w1 * a, y1, x1 + w1 * (a + bw), y1, x2 + w2 * (a + bw), y2, x2 + w2 * a, y2, 'rgba(255,255,255,0.03)');
      const c2 = -0.92 + seg.streakB * 1.84, d2 = 0.08 + seg.streakA * 0.26;
      quad(x1 + w1 * c2, y1, x1 + w1 * (c2 + d2), y1, x2 + w2 * (c2 + d2), y2, x2 + w2 * c2, y2, 'rgba(0,0,0,0.1)');
    }

    // directional sunset light: cool shadow left, warm light from the right
    quad(x1 - w1, y1, x1 - w1 * 0.2, y1, x2 - w2 * 0.2, y2, x2 - w2, y2, 'rgba(20, 22, 64, 0.1)');
    quad(x1 + w1 * 0.3, y1, x1 + w1, y1, x2 + w2, y2, x2 + w2 * 0.3, y2, 'rgba(255, 162, 96, 0.055)');

    // wet specular sheen — intensity follows the roughness map
    const sheen = 0.03 + wet * 0.12;
    quad(x1 - w1 * 0.22, y1, x1 + w1 * 0.22, y1, x2 + w2 * 0.22, y2, x2 - w2 * 0.22, y2, `rgba(255,168,104,${sheen.toFixed(3)})`);
    quad(x1 - w1 * 0.06, y1, x1 + w1 * 0.06, y1, x2 + w2 * 0.06, y2, x2 - w2 * 0.06, y2, `rgba(255,216,166,${(sheen * 1.3).toFixed(3)})`);

    /* ---- puddles: low-roughness regions with gradient reflections ---- */
    if (seg.rough < 0.33) {
      const depth = clamp((0.33 - seg.rough) / 0.24, 0, 1);
      const l = seg.puddleLane;
      const a = -1 + l * (2 / 3) + 0.1 + hash(idx * 1.1) * 0.08;
      const b = a + (2 / 3) - 0.24 - hash(idx * 2.7) * 0.1;
      // dark wet rim
      quad(x1 + w1 * (a - 0.04), y1, x1 + w1 * (b + 0.04), y1, x2 + w2 * (b + 0.04), y2, x2 + w2 * (a - 0.04), y2, 'rgba(4, 5, 14, 0.28)');
      // mirrored sky gradient
      const grad = ctx.createLinearGradient(0, y2, 0, y1 + 1);
      grad.addColorStop(0, `rgba(255, 208, 154, ${(0.18 + depth * 0.24).toFixed(3)})`);
      grad.addColorStop(0.55, `rgba(176, 112, 122, ${(0.12 + depth * 0.16).toFixed(3)})`);
      grad.addColorStop(1, `rgba(54, 42, 84, ${(0.1 + depth * 0.16).toFixed(3)})`);
      quad(x1 + w1 * a, y1, x1 + w1 * b, y1, x2 + w2 * b, y2, x2 + w2 * a, y2, grad);
      // sharp sun glint on the water
      const mx = (a + b) / 2 + 0.13, half = (b - a) * 0.15;
      quad(x1 + w1 * (mx - half), y1, x1 + w1 * (mx + half), y1, x2 + w2 * (mx + half * 0.7), y2, x2 + w2 * (mx - half * 0.7), y2, `rgba(255, 242, 218, ${(0.12 + depth * 0.28).toFixed(3)})`);
    }

    /* ---- dashed lane markings ---- */
    if (Math.floor(idx / 5) % 2 === 0) {
      const lw1 = Math.max(1.1, w1 * 0.017), lw2 = Math.max(0.8, w2 * 0.017);
      for (const f of [-1 / 3, 1 / 3]) {
        quad(
          x1 + w1 * f - lw1, y1, x1 + w1 * f + lw1, y1,
          x2 + w2 * f + lw2, y2, x2 + w2 * f - lw2, y2,
          COL.lane
        );
      }
    }

    /* ---- ambient occlusion where the asphalt meets the curbs ---- */
    quad(x1 - w1, y1, x1 - w1 * 0.93, y1, x2 - w2 * 0.93, y2, x2 - w2, y2, 'rgba(2, 4, 12, 0.22)');
    quad(x1 + w1 * 0.93, y1, x1 + w1, y1, x2 + w2, y2, x2 + w2 * 0.93, y2, 'rgba(2, 4, 12, 0.22)');

    /* ---- distance fog ---- */
    if (seg.fog < 0.995) {
      const a = 1 - seg.fog;
      ctx.fillStyle = `rgba(236, 158, 116, ${a.toFixed(3)})`;
      ctx.fillRect(0, y2, W, bandH);
    }
  }

  function renderRoad() {
    const baseSeg = findSegment(S.position);
    const basePct = percentRemaining(S.position, SEG_LEN);
    const playerSeg = findSegment(S.position + PLAYER_Z);
    const playerPct = percentRemaining(S.position + PLAYER_Z, SEG_LEN);
    const playerY = lerp(playerSeg.p1.world.y, playerSeg.p2.world.y, playerPct);

    let maxy = H;
    let x = 0;
    let dx = -(baseSeg.curve * basePct);
    const camX = S.cameraX;
    const camY = playerY + CAM_HEIGHT;
    const camZ = S.position;
    const playerSegIdx = Math.floor((S.position + PLAYER_Z) / SEG_LEN) % segments.length;
    let playerRoadX = null;

    for (let n = 0; n < DRAW_DIST; n++) {
      const seg = segments[(baseSeg.index + n) % segments.length];
      if (seg.index === playerSegIdx && playerRoadX === null) playerRoadX = x;
      const looped = seg.index < baseSeg.index;
      seg.looped = looped;
      seg.fog = exponentialFog(n / DRAW_DIST, 5.6);
      seg.clip = maxy;
      seg.visible = false;

      const zAdj = camZ - (looped ? TRACK_LENGTH : 0);
      project(seg.p1, camX - x, camY, zAdj);
      project(seg.p2, camX - x - dx, camY, zAdj);

      x += dx;
      dx += seg.curve;

      if (seg.p1.camera.z <= CAM_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxy) continue;
      seg.visible = true;
      renderSegment(seg);
      maxy = seg.p2.screen.y;
    }
    S.playerRoadX = playerRoadX === null ? 0 : playerRoadX;

    // rails, props & traffic, far to near
    for (let n = DRAW_DIST - 1; n >= 0; n--) {
      const seg = segments[(baseSeg.index + n) % segments.length];
      if (!seg.visible) continue;
      drawRail(seg);
      for (const prop of seg.props) drawProp(seg, prop);
      for (const car of seg.cars) drawTraffic(seg, car);
    }
  }

  function drawRail(seg) {
    const p1 = seg.p1.screen, p2 = seg.p2.screen;
    const x1 = p1.x, y1 = p1.y, w1 = p1.w;
    const x2 = p2.x, y2 = p2.y, w2 = p2.w;
    const railH1 = 360 * p1.scale * H / 2;
    const railH2 = 360 * p2.scale * H / 2;
    if (railH1 < 0.6) return;
    const idx = seg.index;
    const alpha = clamp(seg.fog * 1.12, 0, 1);
    const baseCol = Math.floor(idx / 5) % 2 === 0 ? COL.railA : COL.railB;
    ctx.save();
    ctx.globalAlpha = alpha;
    for (const side of [-1, 1]) {
      const g1 = x1 + side * w1 * 1.2;
      const g2 = x2 + side * w2 * 1.2;
      const t1 = railH1, b1 = railH1 * 0.46;
      const t2 = railH2, b2 = railH2 * 0.46;

      // long directional shadow cast toward the left by the low sunset sun
      const sh1 = Math.max(2, w1 * 0.24), sh2 = Math.max(1, w2 * 0.24);
      const shg = ctx.createLinearGradient(g1 - sh1, 0, g1, 0);
      shg.addColorStop(0, 'rgba(2, 3, 10, 0)');
      shg.addColorStop(1, 'rgba(2, 3, 10, 0.34)');
      ctx.fillStyle = shg;
      ctx.beginPath();
      ctx.moveTo(g1, y1); ctx.lineTo(g1 - sh1, y1);
      ctx.lineTo(g2 - sh2, y2); ctx.lineTo(g2, y2);
      ctx.closePath(); ctx.fill();

      // contact AO at the rail base
      ctx.fillStyle = 'rgba(2, 3, 10, 0.4)';
      ctx.beginPath();
      ctx.moveTo(g1 - w1 * 0.02, y1); ctx.lineTo(g1 + w1 * 0.02, y1);
      ctx.lineTo(g2 + w2 * 0.02, y2); ctx.lineTo(g2 - w2 * 0.02, y2);
      ctx.closePath(); ctx.fill();

      // post
      if (idx % 3 === 0 && railH1 > 3) {
        ctx.fillStyle = 'rgba(46, 38, 44, 0.8)';
        const pw = Math.max(1.2, w1 * 0.02);
        ctx.fillRect(g1 - pw / 2, y1 - t1, pw, t1);
      }
      // metallic band
      ctx.fillStyle = baseCol;
      ctx.beginPath();
      ctx.moveTo(g1, y1 - b1); ctx.lineTo(g1, y1 - t1);
      ctx.lineTo(g2, y2 - t2); ctx.lineTo(g2, y2 - b2);
      ctx.closePath(); ctx.fill();
      // underside shadow on the rail
      ctx.fillStyle = 'rgba(18, 14, 26, 0.42)';
      ctx.beginPath();
      ctx.moveTo(g1, y1 - b1 * 0.72); ctx.lineTo(g1, y1 - b1);
      ctx.lineTo(g2, y2 - b2); ctx.lineTo(g2, y2 - b2 * 0.72);
      ctx.closePath(); ctx.fill();
      // warm sunlit top edge
      if (railH1 > 2.5) {
        ctx.strokeStyle = 'rgba(255, 226, 190, 0.55)';
        ctx.lineWidth = Math.max(0.8, w1 * 0.014);
        ctx.beginPath();
        ctx.moveTo(g1, y1 - t1);
        ctx.lineTo(g2, y2 - t2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawProp(seg, prop) {
    const p = seg.p1.screen;
    if (p.scale <= 0) return;
    const img = prop.img;
    const destW = prop.worldW * p.scale * W / 2;
    if (destW < 2.5) return;
    const destH = destW * (img.height / img.width);
    const destX = p.x + (prop.offset * ROAD_W) * p.scale * W / 2;
    const destY = p.y;
    if (destX + destW / 2 < -50 || destX - destW / 2 > W + 50) return;
    const alpha = clamp(seg.fog * 1.25, 0, 1);
    if (alpha < 0.04) return;
    const clipH = Math.max(0, destY - seg.clip);
    if (clipH >= destH) return;

    // ambient occlusion + long directional shadow toward the left
    const shR = destW * 0.42;
    ctx.save();
    ctx.globalAlpha = alpha * 0.8;
    ctx.translate(destX, destY);
    ctx.scale(1, 0.3);
    const sg = ctx.createLinearGradient(0, 0, -shR * 2.6, 0);
    sg.addColorStop(0, 'rgba(4, 3, 12, 0.52)');
    sg.addColorStop(0.5, 'rgba(4, 3, 12, 0.2)');
    sg.addColorStop(1, 'rgba(4, 3, 12, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath(); ctx.ellipse(-shR * 1.1, 0, shR * 1.7, shR * 0.42, 0, 0, Math.PI * 2); ctx.fill();
    const ao = ctx.createRadialGradient(0, 0, 0, 0, 0, shR * 0.55);
    ao.addColorStop(0, 'rgba(2, 2, 8, 0.58)');
    ao.addColorStop(1, 'rgba(2, 2, 8, 0)');
    ctx.fillStyle = ao;
    ctx.beginPath(); ctx.arc(0, 0, shR * 0.55, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    const srcH = img.height * (1 - clipH / destH);
    ctx.globalAlpha = alpha;
    ctx.drawImage(img, 0, 0, img.width, srcH, destX - destW / 2, destY - destH, destW, destH - clipH);
    ctx.globalAlpha = 1;
  }

  function drawTraffic(seg, car) {
    const img = trafficSprites[car.type];
    const p1 = seg.p1.screen, p2 = seg.p2.screen;
    const pct = car.percent;
    const scale = lerp(p1.scale, p2.scale, pct);
    if (scale <= 0) return;
    const destW = 940 * scale * W / 2;
    if (destW < 3 || destW > W * 1.1) return;
    const destH = destW * (img.height / img.width);
    const cx = lerp(p1.x, p2.x, pct) + scale * car.offset * ROAD_W * W / 2;
    const gy = lerp(p1.y, p2.y, pct);
    if (cx + destW / 2 < -20 || cx - destW / 2 > W + 20) return;
    const alpha = clamp(seg.fog * 1.35, 0, 1);
    if (alpha < 0.04) return;

    // directional contact shadow (low sun on the right → shadow stretches left)
    ctx.save();
    ctx.globalAlpha = alpha * 0.62;
    ctx.translate(cx - destW * 0.1, gy);
    ctx.scale(1.22, 0.24);
    const sg = ctx.createRadialGradient(0, 0, 0, 0, 0, destW * 0.62);
    sg.addColorStop(0, 'rgba(0,0,0,0.72)');
    sg.addColorStop(0.55, 'rgba(0,0,0,0.36)');
    sg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sg;
    ctx.beginPath(); ctx.arc(0, 0, destW * 0.62, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // planar reflection on the wet asphalt (blurred, flattened mirror)
    const reflImg = trafficRefl[car.type];
    ctx.save();
    ctx.globalAlpha = alpha * 0.36;
    ctx.translate(cx, gy + 1);
    ctx.scale(1, -0.44);
    ctx.drawImage(reflImg, -destW / 2, -destH, destW, destH);
    ctx.restore();

    const clipH = Math.max(0, gy - seg.clip);
    if (clipH >= destH) return;
    const srcH = img.height * (1 - clipH / destH);
    ctx.globalAlpha = alpha;
    ctx.drawImage(img, 0, 0, img.width, srcH, cx - destW / 2, gy - destH, destW, destH - clipH);
    ctx.globalAlpha = 1;

    // emissive tail-light bloom for nearby traffic
    if (destW > W * 0.05) {
      const lm = TRAFFIC_LAMPS[car.type];
      const gs = destW * 0.3;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.44 * alpha;
      for (const [lx, ly] of lm) {
        ctx.drawImage(glowRed, cx + lx * destW - gs / 2, gy - destH + ly * destH - gs / 2, gs, gs);
      }
      ctx.restore();
    }
  }

  /* ---------------- background ---------------- */
  function drawBackground(t) {
    const horizon = H * 0.5;
    const time = t || 0;

    ctx.drawImage(skyImg, 0, 0, W, H);

    // far range
    const fw = farStrip.w, fh = farStrip.h;
    let off = -((((S.skyShift * 0.3 + S.cameraX * 0.00022 * W) % fw) + fw) % fw);
    for (let x = off; x < W; x += fw) ctx.drawImage(farStrip.c, x, horizon - fh + 4, fw, fh);

    // Mount Damavand
    const growth = 0.95 + Math.min(0.18, (S.totalDist * KM_PER_UNIT) / 60 * 0.18);
    const dH = H * 0.36 * growth;
    const dW = dH * (damavandImg.width / damavandImg.height);
    const dX = W * 0.51 - dW / 2 - S.skyShift * 0.09;
    const dY = horizon - dH + H * 0.035;
    ctx.drawImage(damavandImg, dX, dY, dW, dH);

    // volumetric fog banks drifting along the foot of the mountain
    if (fogBank) {
      const fbw = fogBank.width, fbh = fogBank.height;
      const drift = time * 9 + S.skyShift * 0.7;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const fy = horizon - fbh * 0.66;
      let fx = -((((drift % fbw) + fbw) % fbw));
      ctx.globalAlpha = 0.82;
      for (let x = fx; x < W; x += fbw) ctx.drawImage(fogBank, x, fy, fbw, fbh);
      ctx.globalAlpha = 0.5;
      let fx2 = -(((((drift * 0.6 + fbw * 0.4) % fbw) + fbw) % fbw));
      for (let x = fx2; x < W; x += fbw) ctx.drawImage(fogBank, x, fy - fbh * 0.22, fbw, fbh);
      ctx.restore();
    }

    // near hills
    const nw = nearStrip.w, nh = nearStrip.h;
    let off2 = -((((S.skyShift * 0.65 + S.cameraX * 0.0006 * W) % nw) + nw) % nw);
    for (let x = off2; x < W; x += nw) ctx.drawImage(nearStrip.c, x, horizon - nh + H * 0.028, nw, nh);

    // volumetric sun rays: soft animated light shafts over the ridges
    const sunX = W * 0.615, sunY = horizon * 0.9;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(sunX, sunY);
    for (let i = 0; i < 12; i++) {
      const base = -Math.PI * 0.97 + (i / 11) * Math.PI * 0.94;
      const a = base + Math.sin(time * 0.22 + i * 1.7) * 0.028;
      const spread = 0.012 + hash(i * 3.1) * 0.024;
      const len = H * (0.4 + hash(i * 8.7) * 0.42);
      const alpha = 0.03 + 0.045 * (0.5 + 0.5 * Math.sin(time * 0.55 + i * 2.1));
      const rg = ctx.createLinearGradient(0, 0, Math.cos(a) * len, Math.sin(a) * len);
      rg.addColorStop(0, `rgba(255, 212, 156, ${alpha.toFixed(3)})`);
      rg.addColorStop(0.5, `rgba(255, 190, 126, ${(alpha * 0.45).toFixed(3)})`);
      rg.addColorStop(1, 'rgba(255, 180, 110, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a - spread) * len, Math.sin(a - spread) * len);
      ctx.lineTo(Math.cos(a + spread) * len, Math.sin(a + spread) * len);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();

    // ground base
    const gg = ctx.createLinearGradient(0, horizon, 0, H);
    gg.addColorStop(0, 'rgba(214, 132, 96, 0.95)');
    gg.addColorStop(0.07, '#7a4a52');
    gg.addColorStop(0.2, '#3a2b3d');
    gg.addColorStop(0.55, '#241d30');
    gg.addColorStop(1, '#13111e');
    ctx.fillStyle = gg;
    ctx.fillRect(0, horizon, W, H - horizon);

    // horizon haze
    const hg = ctx.createLinearGradient(0, horizon - H * 0.07, 0, horizon + H * 0.055);
    hg.addColorStop(0, 'rgba(255, 176, 110, 0)');
    hg.addColorStop(0.55, 'rgba(255, 168, 104, 0.46)');
    hg.addColorStop(1, 'rgba(255, 160, 96, 0)');
    ctx.fillStyle = hg;
    ctx.fillRect(0, horizon - H * 0.07, W, H * 0.13);
  }

  /* ---------------- player car ---------------- */
  const EXHAUST_L = -0.152, EXHAUST_R = 0.152, EXHAUST_Y = 0.155;
  const LAMP_L = -0.284, LAMP_R = 0.284, LAMP_Y = 0.375;

  function drawNitroFlames(carW, carH, t) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const side of [-1, 1]) {
      const ex = side * Math.abs(EXHAUST_L) * carW;
      const ey = -EXHAUST_Y * carH;
      const flick = 0.72 + 0.28 * Math.sin(t * 47 + side * 2.1) + 0.16 * Math.sin(t * 91 + side);
      const len = carH * 0.27 * flick;

      // bloom halo around the flame
      const bw = len * 2.7;
      ctx.globalAlpha = 0.85;
      ctx.drawImage(glowBlue, ex - bw / 2, ey + len * 0.42 - bw / 2, bw, bw * 1.15);
      ctx.globalAlpha = 1;

      let gr = ctx.createRadialGradient(ex, ey + len * 0.4, 0, ex, ey + len * 0.4, len * 1.15);
      gr.addColorStop(0, 'rgba(186, 238, 255, 0.95)');
      gr.addColorStop(0.25, 'rgba(62, 168, 255, 0.85)');
      gr.addColorStop(0.6, 'rgba(30, 86, 255, 0.35)');
      gr.addColorStop(1, 'rgba(20, 60, 255, 0)');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.ellipse(ex, ey + len * 0.42, carW * 0.032, len * 0.85, 0, 0, Math.PI * 2);
      ctx.fill();

      gr = ctx.createRadialGradient(ex, ey + len * 0.12, 0, ex, ey + len * 0.12, len * 0.5);
      gr.addColorStop(0, 'rgba(255,255,255,0.95)');
      gr.addColorStop(0.5, 'rgba(160,225,255,0.7)');
      gr.addColorStop(1, 'rgba(80,160,255,0)');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.ellipse(ex, ey + len * 0.14, carW * 0.017, len * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();

      gr = ctx.createRadialGradient(ex, ey + len * 0.9, 0, ex, ey + len * 0.9, len * 1.9);
      gr.addColorStop(0, 'rgba(70, 160, 255, 0.34)');
      gr.addColorStop(1, 'rgba(40, 90, 255, 0)');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.ellipse(ex, ey + len * 0.9, len * 1.9, len * 1.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawPlayerCar(t) {
    const sp = CAM_DEPTH / PLAYER_Z;
    const portrait = H > W;
    const groundY = portrait ? H * 0.835 : H / 2 + sp * CAM_HEIGHT * H / 2;
    const px = W / 2 + sp * (S.playerX * ROAD_W + S.playerRoadX - S.cameraX) * W / 2;
    S.playerScreenX = px;

    const carW = portrait ? Math.min(W * 0.36, H * 0.2) : Math.min(W * 0.27, H * 0.47);
    const carH = carW * (560 / 760);

    const speedPct = clamp(S.speed / MAX_SPEED, 0, 1.35);
    const steer = (S.state === 'playing') ? S.steerInput : 0;
    const lean = steer * clamp(speedPct, 0, 1) * 0.05;
    const bounce = Math.sin(t * 13) * 1.2 * speedPct + Math.sin(t * 29 + 1.3) * (S.boosting ? 2.2 : 0.5) * speedPct;
    const bobX = Math.sin(t * 7.3) * 1.2 * speedPct;

    // directional shadow on the wet asphalt (stretched toward the shadow side)
    ctx.save();
    ctx.translate(px - carW * 0.1, groundY - 4);
    ctx.scale(1.22, 0.22);
    const sg = ctx.createRadialGradient(0, 0, 0, 0, 0, carW * 0.64);
    sg.addColorStop(0, 'rgba(0,0,0,0.7)');
    sg.addColorStop(0.55, 'rgba(0,0,0,0.38)');
    sg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sg;
    ctx.beginPath(); ctx.arc(0, 0, carW * 0.64, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // planar reflection in the wet road (blurred, flattened mirror with ripple)
    const ripple = Math.sin(t * 2.6) * carW * 0.004;
    ctx.save();
    ctx.globalAlpha = 0.34;
    ctx.translate(px + ripple, groundY + 2);
    ctx.scale(1, -0.5);
    ctx.drawImage(peykanRefl, -carW / 2, -carH, carW, carH);
    ctx.restore();

    // the car itself
    ctx.save();
    ctx.translate(px + bobX, groundY);
    ctx.rotate(lean);
    ctx.drawImage(peykanImg, -carW / 2, -carH + bounce, carW, carH);

    // warm tail-light bloom (stronger under braking)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glowA = S.braking ? 0.85 : 0.4;
    const gSize = carW * 0.36;
    for (const lx of [LAMP_L, LAMP_R]) {
      const gx = lx * carW, gy = -LAMP_Y * carH;
      ctx.globalAlpha = glowA;
      ctx.drawImage(glowRed, gx - gSize / 2, gy - gSize / 2, gSize, gSize);
    }
    ctx.restore();

    if (S.boosting) drawNitroFlames(carW, carH, t);

    ctx.restore();
  }

  /* ---------------- particles ---------------- */
  function emitSpray(dt, speedPct, boost) {
    const rate = speedPct * (boost ? 95 : 46);
    S.sprayAcc += rate * dt;
    const carW = Math.min(W * 0.27, H * 0.47);
    const px = S.playerScreenX || W / 2;
    while (S.sprayAcc >= 1) {
      S.sprayAcc -= 1;
      const side = Math.random() < 0.5 ? -1 : 1;
      spray.push({
        x: px + side * carW * 0.36 + (Math.random() - 0.5) * 22,
        y: H * 0.9 - Math.random() * 10,
        vx: side * (20 + Math.random() * 85) + (Math.random() - 0.5) * 30,
        vy: -(30 + Math.random() * 110) * (0.45 + speedPct),
        life: 0,
        max: 0.45 + Math.random() * 0.5,
        r: 9 + Math.random() * 18,
        a: 0.07 + Math.random() * 0.1,
      });
    }
    for (let i = spray.length - 1; i >= 0; i--) {
      const p = spray[i];
      p.life += dt;
      if (p.life > p.max) { spray.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= (1 - dt * 1.5);
      p.vy *= (1 - dt * 1.2);
      p.r += dt * 42;
    }
    if (spray.length > 140) spray.splice(0, spray.length - 140);
  }

  function drawSpray() {
    for (const p of spray) {
      const k = p.life / p.max;
      const a = p.a * (1 - k);
      if (a <= 0.002) continue;
      const gr = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
      gr.addColorStop(0, `rgba(255, 236, 216, ${a.toFixed(3)})`);
      gr.addColorStop(1, 'rgba(255, 236, 216, 0)');
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
  }

  function spawnSparks() {
    const cx = S.playerScreenX || W / 2;
    for (let i = 0; i < 28; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 180 + Math.random() * 520;
      sparks.push({
        x: cx + (Math.random() - 0.5) * W * 0.14,
        y: H * 0.74 + (Math.random() - 0.5) * H * 0.05,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 140,
        life: 0,
        max: 0.35 + Math.random() * 0.45,
        len: 6 + Math.random() * 14,
      });
    }
    if (sparks.length > 120) sparks.splice(0, sparks.length - 120);
  }

  function updateSparks(dt) {
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      p.life += dt;
      if (p.life > p.max) { sparks.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 900 * dt;
      p.vx *= (1 - dt * 1.2);
    }
  }

  function drawSparks() {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of sparks) {
      const k = 1 - p.life / p.max;
      const a = Math.min(1, k * 1.5);
      ctx.strokeStyle = `rgba(255, ${Math.round(150 + 90 * k)}, ${Math.round(70 + 90 * k)}, ${a.toFixed(3)})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.03 * p.len * 0.3, p.y - p.vy * 0.03 * p.len * 0.3);
      ctx.stroke();
    }
    ctx.restore();
  }

  function initDrops() {
    if (drops.length) return;
    for (let i = 0; i < 48; i++) {
      drops.push({
        x: Math.random(),
        y: Math.random(),
        len: 12 + Math.random() * 26,
        sp: 0.7 + Math.random() * 0.9,
        a: 0.05 + Math.random() * 0.12,
      });
    }
  }

  function drawRain(dt) {
    ctx.save();
    ctx.lineWidth = 1.3;
    for (const d of drops) {
      d.y += d.sp * dt * 1.7;
      d.x -= d.sp * dt * 0.22;
      if (d.y > 1.05) { d.y = -0.06; d.x = Math.random() * 1.1; }
      if (d.x < -0.06) d.x += 1.1;
      const x = d.x * W, y = d.y * H;
      ctx.strokeStyle = `rgba(255, 226, 200, ${d.a.toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - d.len * 0.22, y + d.len);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawSpeedLines(t) {
    const sp = clamp(S.speed / MAX_SPEED, 0, 1.4);
    const intensity = clamp((sp - 0.5) / 0.6, 0, 1) + (S.boosting ? 0.55 : 0);
    if (intensity <= 0.02) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const cx = W / 2, cy = H * 0.48;
    const rBase = Math.min(W, H);
    for (let i = 0; i < 22; i++) {
      const seed = Math.floor(t * 20) * 31 + i * 13;
      const ang = hash(seed * 1.7) * Math.PI * 2;
      const r0 = rBase * (0.34 + hash(seed * 2.3) * 0.5);
      const len = rBase * (0.12 + hash(seed * 3.1) * 0.22) * (0.6 + intensity);
      const a = (0.05 + hash(seed * 4.7) * 0.13) * intensity;
      ctx.strokeStyle = S.boosting
        ? `rgba(160, 215, 255, ${a.toFixed(3)})`
        : `rgba(255, 235, 205, ${a.toFixed(3)})`;
      ctx.lineWidth = 1 + hash(seed * 5.9) * 1.6;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0 * 0.72);
      ctx.lineTo(cx + Math.cos(ang) * (r0 + len), cy + Math.sin(ang) * (r0 + len) * 0.72);
      ctx.stroke();
    }
    ctx.restore();
  }

  /* ---------------- rendering ---------------- */
  function render(t) {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const sh = S.shake;
    const sx = (Math.random() - 0.5) * sh * 18;
    const sy = (Math.random() - 0.5) * sh * 12;

    ctx.save();
    ctx.translate(sx, sy);

    drawBackground(t);
    renderRoad();
    drawSpeedLines(t);
    drawSpray();

    // temporal camera motion blur: long trails on the world, the car stays sharp
    const blurAmt = S.state === 'playing'
      ? Math.min(0.42, clamp((S.speed / MAX_SPEED - 0.3) / 0.7, 0, 1) * 0.26 + (S.boosting ? 0.12 : 0))
      : 0;
    if (!disableBlur && blurAmt > 0.02 && S.state !== 'paused' && mbCanvas) {
      ctx.save();
      ctx.globalAlpha = blurAmt;
      ctx.drawImage(mbCanvas, 0, 0, W, H);
      ctx.restore();
    }
    if (!disableBlur && mbCanvas && S.state !== 'paused') {
      mbCtx.clearRect(0, 0, mbCanvas.width, mbCanvas.height);
      mbCtx.drawImage(canvas, 0, 0, mbCanvas.width, mbCanvas.height);
    }

    drawSparks();
    drawPlayerCar(t);
    drawRain(1 / 60);

    ctx.restore();
  }

  /* ---------------- ACES Filmic tone mapping ---------------- */
  function srgbToLinear(c) {
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  }
  function linearToSrgb(c) {
    c = clamp(c, 0, 1);
    return c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  }
  function acesFilm(x) {
    // Narkowicz 2015 ACES filmic fitting curve
    return (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);
  }
  function setupAcesGrade() {
    if (disableAces) {
      // lightweight fallback grade (used when the SVG filmic LUT is too costly)
      canvas.style.filter = 'contrast(1.08) saturate(1.14) brightness(1.02)';
      return;
    }
    const filterEl = document.getElementById('aces-grade');
    if (!filterEl) return;
    const makeTable = (gain, lift) => {
      const n = 33, vals = [];
      for (let i = 0; i < n; i++) {
        const s = i / (n - 1);
        const lin = srgbToLinear(s) * gain + lift;
        vals.push(linearToSrgb(clamp(acesFilm(lin), 0, 1)).toFixed(4));
      }
      return vals.join(' ');
    };
    filterEl.querySelector('feFuncR').setAttribute('tableValues', makeTable(1.0 * 1.03, 0.002));
    filterEl.querySelector('feFuncG').setAttribute('tableValues', makeTable(1.0, 0.001));
    filterEl.querySelector('feFuncB').setAttribute('tableValues', makeTable(1.0 * 0.97, 0));
    canvas.style.filter = 'url(#aces-grade) saturate(1.1) contrast(1.03)';
  }

  /* ---------------- game logic ---------------- */
  function loadBest() {
    try { return Math.max(0, Number(localStorage.getItem('peykan-damavand-best')) || 0); } catch (e) { return 0; }
  }
  function saveBest() {
    try { localStorage.setItem('peykan-damavand-best', String(S.best)); } catch (e) { /* ignore */ }
  }

  function updateBestUi() {
    ui.best.textContent = fmt(S.best);
    ui.menuBest.textContent = fmt(S.best);
  }

  function updatePips() {
    ui.pips.forEach((el, i) => el.classList.toggle('off', i >= S.health));
  }

  function updateHud() {
    const kmh = Math.round(S.speed * KMH_FACTOR);
    const set = (el, key, v) => {
      if (lastHud[key] !== v) { el.textContent = v; lastHud[key] = v; }
    };
    set(ui.speed, 'sp', fmt(kmh));
    set(ui.score, 'sc', fmt(S.score));
    set(ui.dist, 'di', fmt1(S.totalDist * KM_PER_UNIT) + ' کیلومتر');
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

  function showToast(text, kind = '', force = false) {
    const now = performance.now() / 1000;
    if (!force && now - S.lastToastAt < 0.45) return;
    S.lastToastAt = now;
    ui.toast.textContent = text;
    ui.toast.className = 'toast show ' + kind;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { ui.toast.className = 'toast ' + kind; }, 1150);
  }

  function resetRun(attract) {
    S.position = 0;
    S.speed = attract ? 5400 : 0;
    S.playerX = 0;
    S.cameraX = 0;
    S.totalDist = 0;
    S.score = 0;
    S.combo = 1;
    S.comboTimer = 0;
    S.health = 3;
    S.nitro = 65;
    S.boosting = false;
    S.shake = 0;
    S.invuln = 0;
    S.skyShift = 0;
    S.crashFlash = 0;
    S.gameTime = 0;
    S.offroadWarnCd = 0;
    S.sprayAcc = 0;
    S.braking = false;
    S.steerInput = 0;
    spray.length = 0;
    sparks.length = 0;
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
    if (isCoarse) ui.touch.classList.remove('hidden');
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
  }

  function endGame() {
    if (S.state !== 'playing') return;
    S.state = 'over';
    S.speed = Math.min(S.speed, 5200);
    GameAudio.over();
    GameAudio.update(0, 0, false);

    if (S.score > S.best) { S.best = Math.floor(S.score); saveBest(); }
    ui.overScore.textContent = fmt(S.score);
    ui.overDist.textContent = fmt1(S.totalDist * KM_PER_UNIT) + ' کیلومتر';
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

  function nearMiss() {
    S.combo = Math.min(5, S.combo + 1);
    S.comboTimer = 5;
    const pts = 150 * S.combo;
    S.score += pts;
    S.nitro = Math.min(100, S.nitro + 16);
    showToast(`رد شدن نزدیک! +${fmt(pts)}`, 'blue');
    GameAudio.nearMiss();
  }

  function crash() {
    if (S.invuln > 0) return;
    S.health -= 1;
    S.invuln = 1.5;
    S.combo = 1;
    S.comboTimer = 0;
    S.speed *= 0.42;
    S.shake = Math.max(S.shake, 1);
    S.crashFlash = 1;
    spawnSparks();
    updatePips();
    GameAudio.crash();
    if (S.health <= 0) endGame();
    else showToast('تصادف!', 'warn', true);
  }

  function checkTrafficInteraction() {
    const playerWorldZ = S.position + PLAYER_Z;
    for (const car of traffic) {
      let rel = car.z - playerWorldZ;
      if (rel > TRACK_LENGTH / 2) rel -= TRACK_LENGTH;
      if (rel < -TRACK_LENGTH / 2) rel += TRACK_LENGTH;

      const lateral = Math.abs(car.offset - S.playerX);
      const hw = 0.34;

      if (S.invuln <= 0 && Math.abs(rel) < 175 && lateral < hw) {
        crash();
      } else if (car.prevRelZ > 0 && rel <= 0 && car.prevRelZ < 1400) {
        if (lateral >= hw && lateral < hw + 0.36) nearMiss();
      }
      car.prevRelZ = rel;
    }
  }

  function updateTraffic(dt) {
    S.gameTime += dt;
    for (const car of traffic) {
      car.z = increase(car.z, car.speed * dt, TRACK_LENGTH);
      const seg = findSegment(car.z);
      if (seg !== car.seg) {
        const arr = car.seg.cars;
        const i = arr.indexOf(car);
        if (i >= 0) arr.splice(i, 1);
        seg.cars.push(car);
        car.seg = seg;
      }
      car.percent = percentRemaining(car.z, SEG_LEN);
      car.offset = car.baseOffset + Math.sin(S.gameTime * 0.5 + car.phase) * 0.035;
    }
  }

  function update(dt, t) {
    if (S.state === 'paused') return;

    const playing = S.state === 'playing';
    const attract = S.state === 'menu';
    const over = S.state === 'over';

    // inputs
    let steer = 0;
    if (playing) {
      if (keys.ArrowLeft || keys.KeyA) steer -= 1;
      if (keys.ArrowRight || keys.KeyD) steer += 1;
      steer += touchSteer;
      steer = clamp(steer, -1, 1);
    }
    S.steerInput = steer;

    const wantBoost = playing && (keys.Space || touchBoost) && S.nitro > 0.5 && S.speed > 600;
    const throttle = playing && (keys.ArrowUp || keys.KeyW) ? 1 : 0;
    const brake = playing && (keys.ArrowDown || keys.KeyS) ? 1 : 0;
    S.braking = !!brake;

    // speed
    if (attract) {
      S.speed += (5400 - S.speed) * Math.min(1, dt * 1.2);
    } else if (playing) {
      if (wantBoost) {
        if (!S.boosting) GameAudio.boost();
        S.speed += 6800 * dt;
        S.nitro = Math.max(0, S.nitro - 24 * dt);
      } else if (throttle) {
        S.speed += 4300 * dt;
      } else if (brake) {
        S.speed -= 10500 * dt;
      } else {
        S.speed -= 1900 * dt;
      }
      S.nitro = Math.min(100, S.nitro + 3.2 * dt);
    } else if (over) {
      S.speed -= 5200 * dt;
    }

    const maxNow = (playing && wantBoost) ? BOOST_MAX : MAX_SPEED;
    S.speed = clamp(S.speed, 0, Math.max(maxNow, 0) + 300);
    if (S.speed > maxNow) S.speed += (maxNow - S.speed) * Math.min(1, dt * 3.5);
    S.boosting = playing && wantBoost && S.nitro > 0 && S.speed > 1800;

    const speedPct = clamp(S.speed / MAX_SPEED, 0, 1.35);

    // player ground height
    const playerSeg = findSegment(S.position + PLAYER_Z);
    const playerPct = percentRemaining(S.position + PLAYER_Z, SEG_LEN);
    S.playerY = lerp(playerSeg.p1.world.y, playerSeg.p2.world.y, playerPct);

    // steering + centrifugal drift
    if (playing) {
      const sp = clamp(S.speed / MAX_SPEED, 0, 1);
      const dx = dt * 1.85 * sp;
      S.playerX += dx * steer;
      S.playerX -= dt * sp * sp * playerSeg.curve * 0.18;
    } else if (attract) {
      S.playerX += (Math.sin(t * 0.45) * 0.16 - S.playerX) * Math.min(1, dt * 1.4);
    } else {
      S.playerX += (0 - S.playerX) * Math.min(1, dt * 2);
    }

    // off-road
    const offroad = Math.abs(S.playerX) > 1.08;
    if (offroad && playing) {
      if (S.speed > 4200) S.speed -= 7000 * dt;
      S.shake = Math.max(S.shake, 0.22);
      if (S.offroadWarnCd <= 0) {
        showToast('از جاده خارج شدی!', 'warn');
        S.offroadWarnCd = 2.4;
      }
    }
    S.playerX = clamp(S.playerX, -1.75, 1.75);

    // advance along the track
    S.position = increase(S.position, dt * S.speed, TRACK_LENGTH);
    if (playing) S.totalDist += dt * S.speed;

    // trailing camera
    S.cameraX += (S.playerX * ROAD_W - S.cameraX) * Math.min(1, dt * 11);

    // background parallax
    S.skyShift += playerSeg.curve * clamp(S.speed / MAX_SPEED, 0, 1) * dt * 2.6;

    // timers
    S.shake = Math.max(0, S.shake - dt * 2.4);
    S.invuln = Math.max(0, S.invuln - dt);
    S.offroadWarnCd = Math.max(0, S.offroadWarnCd - dt);
    S.crashFlash = Math.max(0, S.crashFlash - dt * 3.5);
    ui.flash.classList.toggle('on', S.crashFlash > 0.25);

    updateTraffic(dt);

    if (playing) {
      checkTrafficInteraction();

      if (S.combo > 1) {
        S.comboTimer -= dt;
        if (S.comboTimer <= 0) S.combo = 1;
      }

      S.score += dt * (S.speed / 1000) * 3.2 * (1 + (S.combo - 1) * 0.35);
    }

    emitSpray(dt, speedPct, S.boosting);
    updateSparks(dt);

    if (playing) GameAudio.update(clamp(S.speed / MAX_SPEED, 0, 1.2), throttle, S.boosting);
    else GameAudio.update(0, 0, false);

    if (playing) updateHud();
  }

  /* ---------------- events ---------------- */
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

    // touch controls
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

    window.addEventListener('resize', () => { resize(); });
  }

  /* ---------------- main loop ---------------- */
  let last = 0;
  let perfFrames = 0, perfStart = 0, perfChecks = 0;

  function frame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    const t = now / 1000;
    update(dt, t);
    render(t);

    // adaptive quality: shed the costliest post effects when the device struggles
    if (S.state === 'playing') {
      if (!perfStart) { perfStart = now; perfFrames = 0; }
      perfFrames++;
      if (!pinQuality && now - perfStart > 3200 && perfChecks < 2) {
        const fps = perfFrames * 1000 / (now - perfStart);
        perfFrames = 0; perfStart = now; perfChecks++;
        if (fps < 34) {
          if (!disableBlur) disableBlur = true;
          else if (!disableAces) { disableAces = true; setupAcesGrade(); }
        }
      }
    }

    requestAnimationFrame(frame);
  }

  /* ---------------- boot ---------------- */
  function init() {
    isCoarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    const params = new URLSearchParams(location.search);
    disableBlur = params.has('noblur') || params.has('lowfx');
    disableAces = params.has('noaces') || params.has('lowfx');
    pinQuality = params.has('hq');
    S.best = loadBest();

    peykanImg = createPeykanSprite();
    peykanRefl = blurredCopy(peykanImg, 12);
    trafficSprites = createTrafficSprites();
    trafficRefl = {};
    for (const k in trafficSprites) trafficRefl[k] = blurredCopy(trafficSprites[k], 10);
    propSprites = createPropSprites();
    damavandImg = createDamavandSprite();

    glowBlue = createGlowSprite([[0, 'rgba(196, 242, 255, 0.95)'], [0.22, 'rgba(86, 176, 255, 0.72)'], [0.58, 'rgba(30, 92, 255, 0.26)'], [1, 'rgba(20, 60, 255, 0)']]);
    glowRed = createGlowSprite([[0, 'rgba(255, 220, 185, 0.95)'], [0.2, 'rgba(255, 124, 72, 0.72)'], [0.55, 'rgba(255, 70, 40, 0.28)'], [1, 'rgba(255, 40, 20, 0)']]);
    glowWarm = createGlowSprite([[0, 'rgba(255, 246, 225, 0.9)'], [0.3, 'rgba(255, 200, 140, 0.5)'], [1, 'rgba(255, 170, 100, 0)']]);

    resize();
    initDrops();
    buildTrack();
    bindUi();
    setupAcesGrade();

    S.state = 'menu';
    resetRun(true);
    updateBestUi();

    if (isCoarse) ui.touch.classList.add('hidden');

    last = performance.now();
    requestAnimationFrame(frame);

    if (params.has('autostart')) startGame();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
