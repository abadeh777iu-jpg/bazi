'use strict';

/* ------------------------------------------------------------------
   Shared helpers & world constants
------------------------------------------------------------------ */

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeIn = (a, b, p) => a + (b - a) * Math.pow(p, 2);
const easeInOut = (a, b, p) => a + (b - a) * ((-Math.cos(p * Math.PI) / 2) + 0.5);

function increase(start, inc, max) {
  let r = start + inc;
  while (r >= max) r -= max;
  while (r < 0) r += max;
  return r;
}

const percentRemaining = (n, total) => (n % total) / total;

function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

const exponentialFog = (d, density) => 1 / Math.pow(Math.E, d * d * density);

/* Persian number formatting */
const FA = new Intl.NumberFormat('fa-IR');
const FA1 = new Intl.NumberFormat('fa-IR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const fmt = (n) => FA.format(Math.round(n));
const fmt1 = (n) => FA1.format(n);
const faDigits = (s) => String(s).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[+d]);

/* Canvas helpers */
function roundRect(g, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function makeCanvas(w, h, scale = 2) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * scale));
  c.height = Math.max(1, Math.round(h * scale));
  const g = c.getContext('2d');
  g.scale(scale, scale);
  return { c, g };
}

/* World constants */
const SEG_LEN = 200;
const ROAD_W = 2200;
const LANES = 3;
const CAM_HEIGHT = 1100;
const CAM_DEPTH = 1 / Math.tan((100 / 2) * Math.PI / 180);
const PLAYER_Z = CAM_HEIGHT * CAM_DEPTH * 1.25;
const DRAW_DIST = 180;

const MAX_SPEED = 12500;
const BOOST_MAX = 16500;
const KM_PER_UNIT = 0.000005;
const KMH_FACTOR = 0.018;
