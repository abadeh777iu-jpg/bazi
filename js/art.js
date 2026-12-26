'use strict';

/* ------------------------------------------------------------------
   Procedural artwork: the Peykan, traffic, roadside props, Damavand,
   mountain strips and the golden-hour sky.
------------------------------------------------------------------ */

/* ============================ THE PEYKAN ============================ */
function createPeykanSprite() {
  const S = 2, W0 = 760, H0 = 560;
  const c = document.createElement('canvas');
  c.width = W0 * S; c.height = H0 * S;
  const g = c.getContext('2d');
  g.scale(S, S);
  g.lineJoin = 'round';

  // ---- rear tires (wide, stanced)
  for (const side of [-1, 1]) {
    const x = side < 0 ? 46 : 608;
    const tg = g.createLinearGradient(0, 400, 0, 520);
    tg.addColorStop(0, '#2b2a36'); tg.addColorStop(0.45, '#13131b'); tg.addColorStop(1, '#030307');
    g.fillStyle = tg;
    roundRect(g, x, 402, 106, 118, 26); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.06)'; g.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      g.beginPath(); g.moveTo(x + 14, 424 + i * 20); g.lineTo(x + 92, 424 + i * 20); g.stroke();
    }
    const lipX = side < 0 ? x - 3 : x + 97;
    const cg = g.createLinearGradient(0, 424, 0, 512);
    cg.addColorStop(0, '#fff1d6'); cg.addColorStop(0.5, '#98a5c2'); cg.addColorStop(1, '#2c3248');
    g.fillStyle = cg;
    roundRect(g, lipX, 424, 12, 82, 6); g.fill();
  }

  // ---- roof & C-pillars
  const roof = new Path2D();
  roof.moveTo(140, 240);
  roof.quadraticCurveTo(188, 100, 240, 84);
  roof.quadraticCurveTo(380, 66, 520, 84);
  roof.quadraticCurveTo(572, 100, 620, 240);
  roof.closePath();
  let gr = g.createLinearGradient(0, 66, 0, 242);
  gr.addColorStop(0, '#4b89ec'); gr.addColorStop(0.32, '#2253b1');
  gr.addColorStop(0.74, '#0d2960'); gr.addColorStop(1, '#081a42');
  g.fillStyle = gr; g.fill(roof);

  g.save(); g.clip(roof); g.globalCompositeOperation = 'screen';
  let sh = g.createLinearGradient(390, 66, 630, 210);
  sh.addColorStop(0, 'rgba(255,198,138,0)');
  sh.addColorStop(0.48, 'rgba(255,206,150,0.4)');
  sh.addColorStop(1, 'rgba(255,150,95,0)');
  g.fillStyle = sh; g.fillRect(200, 60, 450, 200);
  g.fillStyle = 'rgba(255,255,255,0.16)';
  g.beginPath(); g.ellipse(330, 92, 120, 8, -0.12, 0, Math.PI * 2); g.fill();
  g.restore();

  // ---- rear glass
  const glass = new Path2D();
  glass.moveTo(274, 98); glass.lineTo(486, 98);
  glass.quadraticCurveTo(506, 98, 516, 114);
  glass.lineTo(554, 178); glass.quadraticCurveTo(560, 190, 546, 190);
  glass.lineTo(214, 190); glass.quadraticCurveTo(200, 190, 206, 178);
  glass.lineTo(244, 114); glass.quadraticCurveTo(254, 98, 274, 98);
  glass.closePath();
  gr = g.createLinearGradient(0, 96, 0, 192);
  gr.addColorStop(0, '#36466f'); gr.addColorStop(0.42, '#18233f'); gr.addColorStop(1, '#070b17');
  g.fillStyle = gr; g.fill(glass);

  g.save(); g.clip(glass);
  g.fillStyle = 'rgba(8,10,18,0.88)';
  roundRect(g, 296, 136, 56, 54, 14); g.fill();
  roundRect(g, 408, 136, 56, 54, 14); g.fill();
  g.fillStyle = 'rgba(8,10,18,0.55)';
  g.beginPath(); g.ellipse(380, 160, 30, 22, 0, 0, Math.PI * 2); g.fill();
  sh = g.createLinearGradient(380, 96, 560, 190);
  sh.addColorStop(0, 'rgba(255,170,100,0)');
  sh.addColorStop(0.55, 'rgba(255,178,112,0.34)');
  sh.addColorStop(1, 'rgba(255,178,112,0)');
  g.fillStyle = sh; g.fillRect(190, 90, 380, 110);
  g.restore();
  g.strokeStyle = 'rgba(165,196,255,0.4)'; g.lineWidth = 2; g.stroke(glass);

  // ---- classic rear-window louvers
  const topY = 101, botY = 186, slats = 8;
  for (let i = 0; i < slats; i++) {
    const t = i / (slats - 1);
    const y = lerp(topY, botY, t);
    const xl = lerp(268, 212, t) + 6;
    const xr = lerp(492, 548, t) - 6;
    g.fillStyle = 'rgba(4,7,15,0.94)';
    roundRect(g, xl, y, xr - xl, 6.2, 3); g.fill();
    g.fillStyle = 'rgba(130,175,255,0.32)';
    g.fillRect(xl + 3, y, xr - xl - 6, 1.1);
    g.fillStyle = 'rgba(255,170,105,0.18)';
    g.fillRect(xl + 3, y + 4.6, xr - xl - 6, 1);
  }

  // ---- main body
  const body = new Path2D();
  body.moveTo(110, 212);
  body.quadraticCurveTo(82, 218, 70, 252);
  body.quadraticCurveTo(52, 300, 52, 366);
  body.lineTo(54, 420);
  body.quadraticCurveTo(56, 442, 82, 444);
  body.lineTo(678, 444);
  body.quadraticCurveTo(704, 442, 706, 420);
  body.lineTo(708, 366);
  body.quadraticCurveTo(708, 300, 690, 252);
  body.quadraticCurveTo(678, 218, 650, 212);
  body.closePath();
  gr = g.createLinearGradient(0, 208, 0, 446);
  gr.addColorStop(0, '#5092f5'); gr.addColorStop(0.08, '#2c63ca');
  gr.addColorStop(0.28, '#18449d'); gr.addColorStop(0.58, '#0e2f79');
  gr.addColorStop(0.84, '#081f56'); gr.addColorStop(1, '#05123a');
  g.fillStyle = gr; g.fill(body);

  g.save(); g.clip(body); g.globalCompositeOperation = 'screen';
  sh = g.createLinearGradient(350, 210, 730, 410);
  sh.addColorStop(0, 'rgba(255,184,114,0)');
  sh.addColorStop(0.4, 'rgba(255,184,114,0.2)');
  sh.addColorStop(0.5, 'rgba(255,228,188,0.34)');
  sh.addColorStop(0.66, 'rgba(255,150,90,0.1)');
  sh.addColorStop(1, 'rgba(255,150,90,0)');
  g.fillStyle = sh; g.fillRect(30, 200, 740, 270);
  sh = g.createLinearGradient(40, 214, 280, 390);
  sh.addColorStop(0, 'rgba(150,205,255,0.24)');
  sh.addColorStop(1, 'rgba(150,205,255,0)');
  g.fillStyle = sh; g.fillRect(30, 200, 300, 270);
  g.fillStyle = 'rgba(255,242,220,0.33)';
  g.beginPath(); g.ellipse(384, 236, 252, 9, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(120,170,255,0.2)';
  g.beginPath(); g.ellipse(260, 262, 150, 5, -0.04, 0, Math.PI * 2); g.fill();
  g.restore();

  // rim lights
  g.strokeStyle = 'rgba(255,192,132,0.42)'; g.lineWidth = 2.5;
  g.beginPath();
  g.moveTo(648, 214); g.quadraticCurveTo(680, 220, 690, 254);
  g.quadraticCurveTo(708, 300, 708, 368);
  g.stroke();
  g.strokeStyle = 'rgba(140,190,255,0.28)'; g.lineWidth = 2;
  g.beginPath();
  g.moveTo(112, 214); g.quadraticCurveTo(84, 220, 72, 254);
  g.quadraticCurveTo(54, 300, 54, 368);
  g.stroke();

  // panel seams
  g.strokeStyle = 'rgba(2,8,24,0.85)'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(76, 306); g.quadraticCurveTo(380, 299, 684, 306); g.stroke();
  g.strokeStyle = 'rgba(150,192,255,0.3)'; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(76, 310); g.quadraticCurveTo(380, 303, 684, 310); g.stroke();
  g.strokeStyle = 'rgba(2,8,24,0.55)'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(112, 236); g.lineTo(102, 303); g.moveTo(648, 236); g.lineTo(658, 303); g.stroke();

  function chrome(x, y, w, h, r) {
    const cg = g.createLinearGradient(0, y, 0, y + h);
    cg.addColorStop(0, '#ffffff');
    cg.addColorStop(0.28, '#cbd8ee');
    cg.addColorStop(0.5, '#ffd0a0');
    cg.addColorStop(0.68, '#5f6b86');
    cg.addColorStop(0.88, '#1c2438');
    cg.addColorStop(1, '#93a2bd');
    g.fillStyle = cg;
    roundRect(g, x, y, w, h, r); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.7)';
    roundRect(g, x + 4, y + 1, w - 8, Math.max(1.2, h * 0.16), 1); g.fill();
  }

  // trunk chrome strip
  chrome(84, 296, 592, 10, 5);

  // ---- dual vintage taillights
  for (const lx of [88, 516]) {
    const ly = 322, lw = 156, lh = 64;
    const bz = g.createLinearGradient(0, ly - 7, 0, ly + lh + 7);
    bz.addColorStop(0, '#f7fbff'); bz.addColorStop(0.35, '#aab8d2');
    bz.addColorStop(0.55, '#ffbf8c'); bz.addColorStop(0.8, '#4c5873'); bz.addColorStop(1, '#161d30');
    g.fillStyle = bz;
    roundRect(g, lx - 7, ly - 7, lw + 14, lh + 14, 18); g.fill();

    const lg = g.createLinearGradient(0, ly, 0, ly + lh);
    lg.addColorStop(0, '#ff8a52'); lg.addColorStop(0.3, '#f02b1d');
    lg.addColorStop(0.62, '#b4100d'); lg.addColorStop(1, '#560505');
    g.fillStyle = lg;
    roundRect(g, lx, ly, lw, lh, 13); g.fill();

    g.save();
    g.shadowColor = 'rgba(255, 86, 40, 0.95)'; g.shadowBlur = 22;
    g.fillStyle = 'rgba(255, 130, 74, 0.92)';
    roundRect(g, lx + 24, ly + 13, lw - 48, lh - 26, 12); g.fill();
    g.restore();

    g.strokeStyle = 'rgba(70, 4, 4, 0.5)'; g.lineWidth = 2;
    for (let i = 1; i <= 3; i++) {
      g.beginPath(); g.moveTo(lx + (lw * i) / 4, ly + 6); g.lineTo(lx + (lw * i) / 4, ly + lh - 6); g.stroke();
    }
    g.fillStyle = 'rgba(255,232,200,0.8)';
    roundRect(g, lx + 38, ly + 19, lw - 76, 7, 3.5); g.fill();
    const inner = lx < 300 ? lx + lw - 32 : lx + 10;
    g.fillStyle = 'rgba(240,236,222,0.75)';
    roundRect(g, inner, ly + lh - 26, 22, 12, 4); g.fill();
  }

  // ---- Tehran license plate
  {
    const px = 306, py = 330, pw = 148, ph = 60;
    const pg = g.createLinearGradient(0, py, 0, py + ph);
    pg.addColorStop(0, '#fbf8ef'); pg.addColorStop(1, '#cfc9b8');
    g.fillStyle = pg;
    roundRect(g, px, py, pw, ph, 6); g.fill();
    g.strokeStyle = '#171a22'; g.lineWidth = 2.5;
    roundRect(g, px, py, pw, ph, 6); g.stroke();

    g.fillStyle = '#1e4ba6';
    roundRect(g, px + 3, py + 3, 16, ph - 6, 3); g.fill();
    g.fillStyle = '#ffffff';
    g.font = '700 9px Tahoma'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.save(); g.translate(px + 11, py + ph / 2); g.rotate(-Math.PI / 2);
    g.fillText('ایران', 0, 0);
    g.restore();

    g.fillStyle = '#14161d';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '700 27px Tahoma';
    g.fillText('۱۲', px + 60, py + 33);
    g.font = '700 24px Tahoma';
    g.fillText('ب', px + 92, py + 33);
    g.font = '700 27px Tahoma';
    g.fillText('۴۵۶', px + 120, py + 33);

    g.fillStyle = 'rgba(60, 70, 100, 0.12)';
    g.fillRect(px + 3, py + ph - 16, pw - 6, 13);
    g.fillStyle = 'rgba(30,32,40,0.6)';
    g.beginPath(); g.arc(px + 9, py + 8, 2.4, 0, 7); g.fill();
    g.beginPath(); g.arc(px + pw - 9, py + 8, 2.4, 0, 7); g.fill();
  }

  // badge
  g.fillStyle = 'rgba(214, 228, 255, 0.85)';
  g.font = '700 17px Tahoma'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('پیکان جوانان', 380, 280);

  // ---- twin exhaust tips (peek below the bumper)
  for (const ex of [238, 470]) {
    const eg = g.createLinearGradient(0, 452, 0, 492);
    eg.addColorStop(0, '#dfe8f8'); eg.addColorStop(0.4, '#ffcb96');
    eg.addColorStop(0.62, '#58647e'); eg.addColorStop(1, '#1a2032');
    g.fillStyle = eg;
    roundRect(g, ex, 452, 52, 40, 12); g.fill();
    g.fillStyle = '#090b12';
    roundRect(g, ex + 8, 470, 36, 18, 9); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 1.5;
    roundRect(g, ex + 8, 470, 36, 18, 9); g.stroke();
  }

  // ---- gleaming chrome bumper
  {
    const bx = 44, by = 408, bw = 672, bh = 62;
    const bg = g.createLinearGradient(0, by, 0, by + bh);
    bg.addColorStop(0, '#ffffff');
    bg.addColorStop(0.16, '#cddaef');
    bg.addColorStop(0.36, '#ffca94');
    bg.addColorStop(0.52, '#77849e');
    bg.addColorStop(0.72, '#1d2539');
    bg.addColorStop(0.9, '#8d9cb8');
    bg.addColorStop(1, '#293046');
    g.fillStyle = bg;
    roundRect(g, bx, by, bw, bh, 22); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.85)';
    roundRect(g, bx + 26, by + 5, bw - 52, 5, 2.5); g.fill();
    g.fillStyle = 'rgba(10,12,22,0.38)';
    roundRect(g, bx + 14, by + bh - 18, bw - 28, 14, 7); g.fill();
    g.fillStyle = 'rgba(255,140,60,0.85)';
    roundRect(g, bx + 14, by + 20, 16, 16, 5); g.fill();
    roundRect(g, bx + bw - 30, by + 20, 16, 16, 5); g.fill();
  }
  for (const ox of [252, 490]) {
    const og = g.createLinearGradient(0, 400, 0, 478);
    og.addColorStop(0, '#3d4154'); og.addColorStop(0.5, '#12141f'); og.addColorStop(1, '#24273a');
    g.fillStyle = og;
    roundRect(g, ox, 400, 22, 76, 8); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.2)';
    roundRect(g, ox + 4, 404, 4, 66, 2); g.fill();
  }

  // ---- clear-coat gloss pass (sky + horizon reflected in the paint)
  g.save(); g.clip(body); g.globalCompositeOperation = 'screen';
  let cc = g.createLinearGradient(0, 238, 0, 306);
  cc.addColorStop(0, 'rgba(255, 200, 144, 0)');
  cc.addColorStop(0.34, 'rgba(255, 200, 144, 0.36)');
  cc.addColorStop(0.62, 'rgba(255, 152, 100, 0.12)');
  cc.addColorStop(1, 'rgba(255, 152, 100, 0)');
  g.fillStyle = cc; g.fillRect(60, 230, 640, 80);
  // crisp specular slash on the right shoulder
  cc = g.createLinearGradient(480, 216, 700, 304);
  cc.addColorStop(0, 'rgba(255,255,255,0)');
  cc.addColorStop(0.48, 'rgba(255,246,228,0.6)');
  cc.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = cc;
  g.beginPath(); g.ellipse(600, 262, 94, 8, -0.14, 0, Math.PI * 2); g.fill();
  // fender crease highlights
  g.strokeStyle = 'rgba(176, 214, 255, 0.4)'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(92, 252); g.quadraticCurveTo(76, 320, 76, 400); g.stroke();
  g.strokeStyle = 'rgba(255, 212, 168, 0.4)'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(668, 252); g.quadraticCurveTo(684, 320, 684, 400); g.stroke();
  g.restore();

  // roof clear-coat streak
  g.save(); g.clip(roof); g.globalCompositeOperation = 'screen';
  cc = g.createLinearGradient(0, 84, 0, 130);
  cc.addColorStop(0, 'rgba(190, 220, 255, 0.3)');
  cc.addColorStop(1, 'rgba(190, 220, 255, 0)');
  g.fillStyle = cc; g.fillRect(220, 76, 330, 60);
  cc = g.createLinearGradient(420, 80, 600, 140);
  cc.addColorStop(0, 'rgba(255, 214, 166, 0)');
  cc.addColorStop(0.5, 'rgba(255, 214, 166, 0.42)');
  cc.addColorStop(1, 'rgba(255, 214, 166, 0)');
  g.fillStyle = cc; g.fillRect(390, 76, 240, 80);
  g.restore();

  // ---- chrome side mirrors
  for (const side of [-1, 1]) {
    const mx = side < 0 ? 26 : 706;
    const mg = g.createLinearGradient(0, 212, 0, 246);
    mg.addColorStop(0, '#ffffff'); mg.addColorStop(0.4, '#c8d5ec');
    mg.addColorStop(0.65, '#ffc793'); mg.addColorStop(1, '#3a4359');
    g.fillStyle = mg;
    roundRect(g, mx, 214, 28, 26, 9); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.55)';
    roundRect(g, mx + 4, 218, 20, 5, 2.5); g.fill();
  }

  // ---- rear antenna
  g.strokeStyle = 'rgba(196, 208, 230, 0.85)'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(668, 258); g.lineTo(696, 122); g.stroke();
  g.fillStyle = '#e8eefb';
  g.beginPath(); g.arc(696, 122, 4.5, 0, 7); g.fill();

  // ---- bumper bolts
  for (const bx of [74, 190, 570, 686]) {
    g.fillStyle = 'rgba(24, 28, 42, 0.55)';
    g.beginPath(); g.arc(bx, 438, 4.5, 0, 7); g.fill();
    g.fillStyle = 'rgba(255, 255, 255, 0.5)';
    g.beginPath(); g.arc(bx - 1.2, 436.8, 1.6, 0, 7); g.fill();
  }

  // ---- wheel-arch ambient occlusion
  for (const side of [-1, 1]) {
    const wx = side < 0 ? 99 : 661;
    const ao = g.createRadialGradient(wx, 430, 8, wx, 438, 88);
    ao.addColorStop(0, 'rgba(2, 2, 8, 0.72)');
    ao.addColorStop(1, 'rgba(2, 2, 8, 0)');
    g.fillStyle = ao;
    g.beginPath(); g.ellipse(wx, 432, 86, 30, 0, 0, Math.PI * 2); g.fill();
  }

  return c;
}

/* ============================ TRAFFIC ============================ */
function createTrafficSprites() {
  const sprites = {};

  // --- modern white hatchback
  {
    const { c, g } = makeCanvas(440, 360, 2);
    g.fillStyle = '#09090f';
    roundRect(g, 34, 268, 76, 62, 14); g.fill();
    roundRect(g, 330, 268, 76, 62, 14); g.fill();

    let grad = g.createLinearGradient(0, 70, 0, 210);
    grad.addColorStop(0, '#eef1f5'); grad.addColorStop(1, '#9aa3b5');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(82, 208); g.quadraticCurveTo(104, 100, 140, 82);
    g.lineTo(300, 82); g.quadraticCurveTo(336, 100, 358, 208); g.closePath(); g.fill();

    const wg = g.createLinearGradient(0, 92, 0, 172);
    wg.addColorStop(0, '#1d2a49'); wg.addColorStop(1, '#080d1a');
    g.fillStyle = wg;
    roundRect(g, 130, 98, 180, 74, 14); g.fill();
    g.fillStyle = 'rgba(255,170,105,0.3)';
    g.beginPath(); g.moveTo(240, 98); g.lineTo(310, 98); g.lineTo(280, 172); g.lineTo(210, 172); g.closePath(); g.fill();

    grad = g.createLinearGradient(0, 170, 0, 320);
    grad.addColorStop(0, '#f6f8fb'); grad.addColorStop(0.35, '#cfd5e0');
    grad.addColorStop(0.72, '#8e97aa'); grad.addColorStop(1, '#5b6376');
    g.fillStyle = grad;
    roundRect(g, 22, 164, 396, 150, 26); g.fill();

    for (const lx of [36, 320]) {
      g.save(); g.shadowColor = 'rgba(255,60,30,0.9)'; g.shadowBlur = 18;
      g.fillStyle = '#e21c14';
      roundRect(g, lx, 196, 84, 42, 10); g.fill();
      g.restore();
      g.fillStyle = 'rgba(255,150,90,0.85)';
      roundRect(g, lx + 8, 206, 68, 10, 5); g.fill();
    }
    g.fillStyle = '#f1eddf'; roundRect(g, 180, 222, 80, 30, 4); g.fill();
    g.strokeStyle = '#1b1d24'; g.lineWidth = 2; roundRect(g, 180, 222, 80, 30, 4); g.stroke();
    g.fillStyle = '#1b1d24';
    g.font = '700 15px Tahoma'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('۱۲ ب ۳۴', 220, 238);

    grad = g.createLinearGradient(0, 280, 0, 316);
    grad.addColorStop(0, '#4b4f5f'); grad.addColorStop(1, '#14161f');
    g.fillStyle = grad;
    roundRect(g, 18, 280, 404, 34, 12); g.fill();

    sprites.hatch = c;
  }

  // --- vintage cream Paykan-ish sedan
  {
    const { c, g } = makeCanvas(460, 360, 2);
    g.fillStyle = '#0a0a10';
    roundRect(g, 28, 272, 80, 62, 14); g.fill();
    roundRect(g, 352, 272, 80, 62, 14); g.fill();

    let grad = g.createLinearGradient(0, 70, 0, 200);
    grad.addColorStop(0, '#e6d8b8'); grad.addColorStop(1, '#9d8c6e');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(76, 198); g.quadraticCurveTo(96, 92, 138, 76);
    g.lineTo(322, 76); g.quadraticCurveTo(364, 92, 384, 198); g.closePath(); g.fill();

    const wg = g.createLinearGradient(0, 88, 0, 160);
    wg.addColorStop(0, '#26324e'); wg.addColorStop(1, '#0a0e19');
    g.fillStyle = wg;
    roundRect(g, 124, 92, 212, 68, 10); g.fill();
    g.fillStyle = 'rgba(255,175,110,0.32)';
    g.beginPath(); g.moveTo(250, 92); g.lineTo(336, 92); g.lineTo(310, 160); g.lineTo(224, 160); g.closePath(); g.fill();

    grad = g.createLinearGradient(0, 156, 0, 320);
    grad.addColorStop(0, '#f2e8cf'); grad.addColorStop(0.36, '#d3c3a0');
    grad.addColorStop(0.72, '#97866a'); grad.addColorStop(1, '#5f5443');
    g.fillStyle = grad;
    roundRect(g, 14, 154, 432, 164, 16); g.fill();

    // chrome trim strip
    const cg = g.createLinearGradient(0, 206, 0, 216);
    cg.addColorStop(0, '#ffffff'); cg.addColorStop(0.5, '#c7d2e6'); cg.addColorStop(0.6, '#ffcf9c'); cg.addColorStop(1, '#5b657d');
    g.fillStyle = cg; roundRect(g, 30, 206, 400, 10, 5); g.fill();

    for (const lx of [34, 344]) {
      g.save(); g.shadowColor = 'rgba(255,60,30,0.9)'; g.shadowBlur = 18;
      g.fillStyle = '#d8201a';
      roundRect(g, lx, 228, 82, 46, 12); g.fill();
      g.restore();
      g.fillStyle = 'rgba(255,150,90,0.85)';
      roundRect(g, lx + 10, 238, 62, 10, 5); g.fill();
    }
    g.fillStyle = '#f1eddf'; roundRect(g, 190, 240, 80, 30, 4); g.fill();
    g.strokeStyle = '#1b1d24'; g.lineWidth = 2; roundRect(g, 190, 240, 80, 30, 4); g.stroke();
    g.fillStyle = '#1b1d24';
    g.font = '700 15px Tahoma'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('۴۵ ج ۱۲', 230, 256);

    // chrome bumper
    const bg = g.createLinearGradient(0, 292, 0, 330);
    bg.addColorStop(0, '#ffffff'); bg.addColorStop(0.3, '#cdd8ea');
    bg.addColorStop(0.55, '#ffc793'); bg.addColorStop(0.75, '#3e4860'); bg.addColorStop(1, '#8b98b2');
    g.fillStyle = bg;
    roundRect(g, 10, 292, 440, 38, 12); g.fill();

    sprites.sedan = c;
  }

  // --- cargo truck
  {
    const { c, g } = makeCanvas(460, 430, 2);
    g.fillStyle = '#09090f';
    roundRect(g, 38, 330, 96, 78, 14); g.fill();
    roundRect(g, 326, 330, 96, 78, 14); g.fill();

    // cargo box
    let grad = g.createLinearGradient(0, 30, 0, 330);
    grad.addColorStop(0, '#42767a'); grad.addColorStop(0.5, '#2b565c'); grad.addColorStop(1, '#17333b');
    g.fillStyle = grad;
    roundRect(g, 26, 26, 408, 304, 12); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 3;
    roundRect(g, 40, 40, 380, 276, 6); g.stroke();
    // doors
    g.strokeStyle = 'rgba(8, 20, 24, 0.6)'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(230, 44); g.lineTo(230, 316); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.14)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(235, 44); g.lineTo(235, 316); g.stroke();
    // door locks
    g.fillStyle = '#d5dde8';
    roundRect(g, 208, 176, 10, 44, 4); g.fill();
    roundRect(g, 242, 176, 10, 44, 4); g.fill();
    // text
    g.fillStyle = 'rgba(235, 245, 240, 0.6)';
    g.font = '700 26px Tahoma'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('باربری دماوند', 230, 100);
    // lights
    for (const lx of [42, 376]) {
      g.save(); g.shadowColor = 'rgba(255,40,20,0.9)'; g.shadowBlur = 16;
      g.fillStyle = '#e5221a';
      roundRect(g, lx, 292, 42, 24, 6); g.fill();
      g.restore();
    }
    g.fillStyle = '#f0ecde'; roundRect(g, 190, 286, 80, 28, 4); g.fill();
    g.strokeStyle = '#17191f'; g.lineWidth = 2; roundRect(g, 190, 286, 80, 28, 4); g.stroke();
    g.fillStyle = '#17191f';
    g.font = '700 14px Tahoma'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('۲۴ د ۷۸', 230, 301);

    // rear bumper bar
    grad = g.createLinearGradient(0, 330, 0, 356);
    grad.addColorStop(0, '#4b4f5f'); grad.addColorStop(1, '#14161f');
    g.fillStyle = grad;
    roundRect(g, 14, 330, 432, 26, 8); g.fill();
    g.fillStyle = 'rgba(255,140,60,0.9)';
    roundRect(g, 24, 328, 16, 12, 4); g.fill();
    roundRect(g, 420, 328, 16, 12, 4); g.fill();

    sprites.truck = c;
  }

  return sprites;
}

/* ============================ PROCEDURAL NOISE & ROCK ============================ */
function makeValueNoise(seed) {
  return (x, y) => {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const a = hash(seed + ix * 12.9898 + iy * 78.233);
    const b = hash(seed + (ix + 1) * 12.9898 + iy * 78.233);
    const c = hash(seed + ix * 12.9898 + (iy + 1) * 78.233);
    const d = hash(seed + (ix + 1) * 12.9898 + (iy + 1) * 78.233);
    return lerp(lerp(a, b, sx), lerp(c, d, sx), sy);
  };
}

/* Normal-mapped rock: build a heightfield from value noise, derive
   surface normals and shade them against the low sunset sun. */
function createRockSprite(seed = 3.7) {
  const W0 = 360, H0 = 200, S = 2;
  const c = document.createElement('canvas');
  c.width = W0 * S; c.height = H0 * S;
  const g = c.getContext('2d');
  const img = g.createImageData(c.width, c.height);
  const data = img.data;

  const nA = makeValueNoise(seed);
  const nB = makeValueNoise(seed + 11.3);
  const nEdge = makeValueNoise(seed + 5.1);
  const nFine = makeValueNoise(seed + 23.7);

  const topAt = (xn) => {
    const env = Math.pow(Math.max(0, Math.sin(Math.PI * clamp(xn, 0, 1))), 0.5);
    const n = nEdge(xn * 8.0, 0.5) * 0.5 + nEdge(xn * 19.0 + 7, 0.5) * 0.36 + 0.14;
    return env * (0.34 + 0.64 * n);
  };
  const heightAt = (xn, yn) => {
    const h1 = nA(xn * 5.2, yn * 4.2);
    const h2 = nB(xn * 11.0, yn * 9.0);
    const h3 = nFine(xn * 28.0, yn * 24.0);
    return h1 * 0.56 + h2 * 0.28 + h3 * 0.16;
  };

  // precompute the height field (device pixels)
  const CW = c.width, CH = c.height;
  const HG = new Float32Array(CW * CH);
  for (let y = 0; y < CH; y++) {
    const yn = y / CH;
    for (let x = 0; x < CW; x++) {
      HG[y * CW + x] = heightAt((x + 0.5) / CW, yn);
    }
  }

  // low sunset sun from the right, slightly toward the camera
  const LX = 0.7, LY = -0.32, LZ = 0.64;
  const ll = Math.hypot(LX, LY, LZ);
  const lx = LX / ll, ly = LY / ll, lz = LZ / ll;

  for (let py = 0; py < CH; py++) {
    const yn = (py + 0.5) / CH;
    const yl = yn * H0;
    for (let px = 0; px < CW; px++) {
      const xn = (px + 0.5) / CW;
      const topY = H0 * (1 - topAt(xn));
      if (yl < topY) continue;

      // anti-aliased silhouette
      const edge = clamp((yl - topY) / 2.6, 0, 1);
      const sideFade = clamp(Math.min(xn, 1 - xn) / 0.028, 0, 1);
      const alpha = Math.min(edge, sideFade);
      if (alpha <= 0.01) continue;

      const cx2 = Math.min(CW - 3, Math.max(2, px));
      const cy2 = Math.min(CH - 3, Math.max(2, py));
      const hL = HG[cy2 * CW + cx2 - 2];
      const hR = HG[cy2 * CW + cx2 + 2];
      const hU = HG[Math.max(0, cy2 - 2) * CW + cx2];
      const hD = HG[Math.min(CH - 1, cy2 + 2) * CW + cx2];
      const hC = HG[cy2 * CW + cx2];

      const nx = -(hR - hL) * 9.0;
      const ny = -(hD - hU) * 9.0;
      const nz = 1;
      const nl = Math.hypot(nx, ny, nz);
      const nnx = nx / nl, nny = ny / nl, nnz = nz / nl;

      const diff = Math.max(0, nnx * lx + nny * ly + nnz * lz);
      const cavity = clamp(0.55 + (hC - 0.5) * 0.85, 0.3, 1.05);
      const lit = Math.min(1.15, (0.12 + diff * 0.95) * cavity);

      // specular glint on wet rock facets
      const hx = lx + 0, hy = ly, hz = lz + 1;
      const hl = Math.hypot(hx, hy, hz);
      const spec = Math.pow(Math.max(0, (nnx * hx + nny * hy + nnz * hz) / hl), 22) * 0.5;

      const l2 = lit * lit;
      let r = 26 + lit * 148 + l2 * 48 + spec * 180;
      let gg = 22 + lit * 96 + l2 * 12 + spec * 110;
      let b = 46 + lit * 84 - l2 * 20 + spec * 60;
      r = Math.min(255, r); gg = Math.min(255, gg); b = Math.min(255, b);

      const i = (py * CW + px) * 4;
      data[i] = r; data[i + 1] = gg; data[i + 2] = b;
      data[i + 3] = Math.round(alpha * 255);
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

/* Soft additive glow sprites for bloom (nitro, tail lights, sun). */
function createGlowSprite(colorStops) {
  const size = 192;
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [stop, col] of colorStops) gr.addColorStop(stop, col);
  g.fillStyle = gr;
  g.fillRect(0, 0, size, size);
  return c;
}

/* Soft horizontal fog banks that drift along the horizon. */
function createFogBank(w, h) {
  const { c, g } = makeCanvas(w, h, 1);
  g.save();
  g.filter = 'blur(14px)';
  for (let i = 0; i < 16; i++) {
    const x = (i / 16) * w + (hash(i * 4.3) - 0.5) * w * 0.08;
    const y = h * (0.48 + Math.sin(i * 1.9) * 0.16 + (hash(i * 2.1) - 0.5) * 0.16);
    const rx = w * (0.05 + hash(i * 6.7) * 0.11);
    const ry = h * (0.16 + hash(i * 3.3) * 0.16);
    g.fillStyle = `rgba(255, 214, 178, ${(0.16 + hash(i * 5.1) * 0.22).toFixed(3)})`;
    g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill();
  }
  g.restore();
  return c;
}

/* Blurred copy used for wet-road planar reflections. */
function blurredCopy(src, blurPx) {
  const c = document.createElement('canvas');
  c.width = src.width; c.height = src.height;
  const g = c.getContext('2d');
  g.filter = `blur(${blurPx}px)`;
  g.drawImage(src, 0, 0);
  return c;
}

/* ============================ PROPS ============================ */
function createPropSprites() {
  const props = {};

  // cypress tree
  {
    const { c, g } = makeCanvas(200, 560, 2);
    g.fillStyle = '#151320';
    g.fillRect(88, 486, 24, 74);
    const p = new Path2D();
    p.moveTo(100, 14);
    p.bezierCurveTo(142, 110, 158, 300, 140, 470);
    p.quadraticCurveTo(130, 520, 100, 540);
    p.quadraticCurveTo(70, 520, 60, 470);
    p.bezierCurveTo(42, 300, 58, 110, 100, 14);
    p.closePath();
    const gr = g.createLinearGradient(40, 0, 170, 0);
    gr.addColorStop(0, '#111526'); gr.addColorStop(0.55, '#1f2038'); gr.addColorStop(1, '#3a2b3c');
    g.fillStyle = gr; g.fill(p);
    g.save(); g.clip(p);
    const rg = g.createLinearGradient(120, 0, 170, 0);
    rg.addColorStop(0, 'rgba(255,150,90,0)'); rg.addColorStop(1, 'rgba(255,150,90,0.42)');
    g.fillStyle = rg; g.fillRect(110, 0, 80, 560);
    g.fillStyle = 'rgba(8,10,20,0.35)';
    for (let i = 0; i < 22; i++) {
      const yy = 60 + i * 21;
      const ww = 30 + Math.sin(i * 1.7) * 16;
      g.beginPath(); g.ellipse(100 + Math.cos(i * 2.3) * 16, yy, ww * 0.6, 13, 0.2, 0, Math.PI * 2); g.fill();
    }
    g.restore();
    props.cypress = c;
  }

  // bushy pine
  {
    const { c, g } = makeCanvas(340, 420, 2);
    g.fillStyle = '#161320';
    g.fillRect(156, 330, 28, 86);
    const blobs = [
      [170, 220, 132, 120], [120, 260, 86, 84], [238, 250, 90, 92],
      [170, 130, 92, 96], [105, 160, 70, 70], [240, 150, 72, 76], [170, 60, 62, 74],
    ];
    for (const [bx, by, brx, bry] of blobs) {
      const gr = g.createLinearGradient(bx - brx, by - bry, bx + brx, by + bry);
      gr.addColorStop(0, '#1c1f33'); gr.addColorStop(0.6, '#262641'); gr.addColorStop(1, '#4a3340');
      g.fillStyle = gr;
      g.beginPath(); g.ellipse(bx, by, brx, bry, 0, 0, Math.PI * 2); g.fill();
    }
    props.pine = c;
  }

  // rock outcrops (normal-mapped heightfield, see createRockSprite)
  props.rock = createRockSprite(3.7);
  props.rock2 = createRockSprite(8.9);

  // reflector post
  {
    const { c, g } = makeCanvas(60, 170, 2);
    g.fillStyle = '#cfc6b6'; g.fillRect(24, 40, 12, 130);
    g.fillStyle = 'rgba(20, 16, 24, 0.5)'; g.fillRect(33, 40, 3, 130);
    g.save(); g.shadowColor = 'rgba(255, 140, 50, 0.95)'; g.shadowBlur = 14;
    g.fillStyle = '#ff9b45'; roundRect(g, 19, 20, 22, 26, 6); g.fill();
    g.restore();
    g.fillStyle = '#fff3d4'; roundRect(g, 24, 25, 12, 14, 4); g.fill();
    props.post = c;
  }

  // green destination sign
  {
    const { c, g } = makeCanvas(420, 300, 2);
    g.fillStyle = '#4a4d5c'; g.fillRect(128, 160, 12, 140); g.fillRect(280, 160, 12, 140);
    const gr = g.createLinearGradient(0, 20, 0, 190);
    gr.addColorStop(0, '#1e6a5e'); gr.addColorStop(1, '#0e3f44');
    g.fillStyle = gr; roundRect(g, 28, 24, 364, 152, 14); g.fill();
    g.strokeStyle = '#e9f4ee'; g.lineWidth = 5; roundRect(g, 40, 36, 340, 128, 10); g.stroke();
    g.fillStyle = '#f7fbf8'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '700 42px Tahoma';
    g.fillText('دماوند ۱۲', 210, 90);
    g.font = '600 20px Tahoma';
    g.fillText('کیلومتر', 210, 134);
    g.strokeStyle = '#f7fbf8'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(86, 96); g.lineTo(58, 96); g.moveTo(70, 84); g.lineTo(58, 96); g.lineTo(70, 108); g.stroke();
    props.sign = c;
  }

  return props;
}

/* ============================ MOUNTAINS ============================ */
function createDamavandSprite() {
  const { c, g } = makeCanvas(1000, 520, 2);

  const p = new Path2D();
  p.moveTo(40, 512);
  p.lineTo(110, 470); p.lineTo(190, 392); p.lineTo(270, 300); p.lineTo(330, 220);
  p.lineTo(392, 130); p.lineTo(442, 62); p.lineTo(470, 30);
  p.lineTo(502, 78); p.lineTo(548, 156); p.lineTo(612, 236); p.lineTo(688, 330);
  p.lineTo(768, 414); p.lineTo(848, 474); p.lineTo(960, 512); p.closePath();

  const gr = g.createLinearGradient(0, 20, 0, 520);
  gr.addColorStop(0, '#f6dcc9');
  gr.addColorStop(0.16, '#f0c6bc');
  gr.addColorStop(0.3, '#b98ab3');
  gr.addColorStop(0.48, '#6f5390');
  gr.addColorStop(0.72, '#443563');
  gr.addColorStop(1, '#2a2347');
  g.fillStyle = gr; g.fill(p);

  g.save(); g.clip(p);
  // shadowed left face
  g.fillStyle = 'rgba(36, 28, 82, 0.42)';
  g.beginPath();
  g.moveTo(470, 30); g.lineTo(432, 90); g.lineTo(350, 240); g.lineTo(250, 400);
  g.lineTo(120, 512); g.lineTo(40, 520); g.lineTo(300, 520); g.lineTo(392, 330);
  g.lineTo(452, 160); g.closePath(); g.fill();
  // warm lit right face
  const lg = g.createLinearGradient(430, 60, 700, 360);
  lg.addColorStop(0, 'rgba(255,196,136,0.55)'); lg.addColorStop(1, 'rgba(255,140,90,0)');
  g.fillStyle = lg; g.fillRect(400, 0, 560, 520);
  g.restore();

  // snow cap with jagged snow line
  const cap = new Path2D();
  cap.moveTo(470, 30);
  cap.lineTo(502, 78); cap.lineTo(548, 156); cap.lineTo(584, 202); cap.lineTo(614, 240);
  cap.lineTo(586, 220); cap.lineTo(560, 190); cap.lineTo(534, 208); cap.lineTo(512, 160);
  cap.lineTo(488, 190); cap.lineTo(468, 142); cap.lineTo(444, 166); cap.lineTo(424, 114);
  cap.lineTo(404, 128); cap.lineTo(426, 78); cap.lineTo(446, 62);
  cap.closePath();
  const sg = g.createLinearGradient(360, 40, 560, 240);
  sg.addColorStop(0, '#fff4e6'); sg.addColorStop(0.5, '#f3d2cf'); sg.addColorStop(1, '#cfa3bd');
  g.fillStyle = sg; g.fill(cap);
  g.save(); g.clip(cap);
  g.fillStyle = 'rgba(92, 80, 150, 0.38)';
  g.beginPath(); g.moveTo(470, 30); g.lineTo(404, 128); g.lineTo(440, 180); g.lineTo(462, 110); g.lineTo(492, 70); g.closePath(); g.fill();
  g.restore();

  // ridges
  g.strokeStyle = 'rgba(255,240,225,0.28)'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(470, 30); g.lineTo(430, 200); g.lineTo(360, 380); g.lineTo(300, 500); g.stroke();
  g.strokeStyle = 'rgba(20, 14, 50, 0.28)'; g.lineWidth = 4;
  g.beginPath(); g.moveTo(470, 30); g.lineTo(520, 200); g.lineTo(590, 360); g.lineTo(660, 500); g.stroke();
  g.lineWidth = 2; g.strokeStyle = 'rgba(20, 14, 50, 0.2)';
  g.beginPath(); g.moveTo(502, 100); g.lineTo(470, 240); g.lineTo(430, 420); g.stroke();

  // faint summit steam
  g.fillStyle = 'rgba(255, 244, 235, 0.35)';
  g.beginPath(); g.ellipse(492, 22, 20, 12, -0.3, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(255, 244, 235, 0.16)';
  g.beginPath(); g.ellipse(522, 4, 34, 16, -0.2, 0, Math.PI * 2); g.fill();

  // fade the base into the horizon haze
  g.globalCompositeOperation = 'destination-out';
  const fg = g.createLinearGradient(0, 380, 0, 520);
  fg.addColorStop(0, 'rgba(0,0,0,0)'); fg.addColorStop(1, 'rgba(0,0,0,0.88)');
  g.fillStyle = fg; g.fillRect(0, 360, 1000, 160);
  g.globalCompositeOperation = 'source-over';

  return c;
}

function createRangeStrip(w, h, topColor, bottomColor, seed, amp) {
  const { c, g } = makeCanvas(w, h, 1.5);
  g.beginPath(); g.moveTo(0, h);
  for (let x = 0; x <= w; x += 3) {
    const t = (x / w) * Math.PI * 2;
    const y = h * (0.64 - amp * (
      0.46 * Math.sin(t * 3 + seed) +
      0.3 * Math.sin(t * 7 + seed * 2.1) +
      0.17 * Math.sin(t * 13 + seed * 3.7) +
      0.08 * Math.sin(t * 29 + seed * 5.3)
    ));
    g.lineTo(x, y);
  }
  g.lineTo(w, h); g.closePath();
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, topColor); gr.addColorStop(1, bottomColor);
  g.fillStyle = gr; g.fill();
  return { c, w, h };
}

/* ============================ SKY ============================ */
function createSky(W, H) {
  const horizon = H * 0.5;
  const { c, g } = makeCanvas(W, H, 1);

  let gr = g.createLinearGradient(0, 0, 0, horizon);
  gr.addColorStop(0, '#070c24');
  gr.addColorStop(0.28, '#171a3d');
  gr.addColorStop(0.5, '#3a2757');
  gr.addColorStop(0.68, '#7b3a55');
  gr.addColorStop(0.84, '#c85f46');
  gr.addColorStop(0.94, '#f08a48');
  gr.addColorStop(1, '#ffb45e');
  g.fillStyle = gr; g.fillRect(0, 0, W, horizon + 2);

  // stars
  for (let i = 0; i < 90; i++) {
    const x = hash(i * 3.1 + 1) * W;
    const y = Math.pow(hash(i * 7.7 + 2), 2) * horizon * 0.55;
    const a = (1 - y / (horizon * 0.55)) * 0.55;
    g.fillStyle = `rgba(255, 240, 220, ${a.toFixed(3)})`;
    const r = 0.6 + hash(i * 2.3) * 1.1;
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }

  // sun
  const sx = W * 0.615, sy = horizon * 0.9;
  const sunR = Math.max(26, H * 0.055);
  gr = g.createRadialGradient(sx, sy, 0, sx, sy, sunR * 9);
  gr.addColorStop(0, 'rgba(255, 216, 150, 0.75)');
  gr.addColorStop(0.22, 'rgba(255, 170, 95, 0.42)');
  gr.addColorStop(0.55, 'rgba(255, 130, 80, 0.14)');
  gr.addColorStop(1, 'rgba(255, 120, 70, 0)');
  g.fillStyle = gr; g.fillRect(0, 0, W, horizon * 1.2);

  gr = g.createRadialGradient(sx - sunR * 0.25, sy - sunR * 0.25, sunR * 0.08, sx, sy, sunR);
  gr.addColorStop(0, '#fffdf2'); gr.addColorStop(0.6, '#ffe1a2'); gr.addColorStop(1, '#ffb160');
  g.fillStyle = gr;
  g.beginPath(); g.arc(sx, sy, sunR, 0, 7); g.fill();

  // horizontal flare line
  gr = g.createLinearGradient(sx - W * 0.35, 0, sx + W * 0.35, 0);
  gr.addColorStop(0, 'rgba(255, 190, 120, 0)');
  gr.addColorStop(0.5, 'rgba(255, 214, 160, 0.42)');
  gr.addColorStop(1, 'rgba(255, 190, 120, 0)');
  g.fillStyle = gr; g.fillRect(sx - W * 0.35, sy - 2, W * 0.7, 4);

  // clouds, warm-lit underside
  g.save();
  g.filter = 'blur(10px)';
  for (let i = 0; i < 11; i++) {
    const cy = horizon * (0.2 + hash(i * 5.3 + 7) * 0.62);
    const cx = hash(i * 9.1 + 3) * W;
    const cw = W * (0.1 + hash(i * 4.7) * 0.22);
    const ch = Math.max(8, H * (0.012 + hash(i * 2.9) * 0.022));
    const cgr = g.createLinearGradient(0, cy - ch, 0, cy + ch);
    cgr.addColorStop(0, 'rgba(52, 40, 92, 0.55)');
    cgr.addColorStop(0.55, 'rgba(120, 66, 96, 0.5)');
    cgr.addColorStop(1, 'rgba(255, 158, 100, 0.62)');
    g.fillStyle = cgr;
    g.beginPath(); g.ellipse(cx, cy, cw, ch, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(cx + cw * 0.5, cy + ch * 0.25, cw * 0.55, ch * 0.8, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(cx - cw * 0.5, cy - ch * 0.1, cw * 0.5, ch * 0.7, 0, 0, Math.PI * 2); g.fill();
  }
  g.restore();

  // god rays
  g.save();
  g.globalCompositeOperation = 'screen';
  g.translate(sx, sy);
  for (let i = 0; i < 16; i++) {
    const a = -Math.PI * 0.98 + (i / 15) * Math.PI * 0.96 + (hash(i * 6.3) - 0.5) * 0.08;
    const spread = 0.018 + hash(i * 3.1) * 0.04;
    const len = H * (0.5 + hash(i * 8.7) * 0.45);
    const rg = g.createLinearGradient(0, 0, Math.cos(a) * len, Math.sin(a) * len);
    rg.addColorStop(0, 'rgba(255, 208, 150, 0.28)');
    rg.addColorStop(0.5, 'rgba(255, 190, 125, 0.1)');
    rg.addColorStop(1, 'rgba(255, 180, 110, 0)');
    g.fillStyle = rg;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(Math.cos(a - spread) * len, Math.sin(a - spread) * len);
    g.lineTo(Math.cos(a + spread) * len, Math.sin(a + spread) * len);
    g.closePath(); g.fill();
  }
  g.restore();

  return c;
}
