/* Lightweight smoke checks: bundle parses, required DOM ids exist, single-file build is self-contained. */
import fs from 'node:fs';

const checks = [];
function check(name, ok, detail = '') {
  checks.push({ name, ok: !!ok, detail });
}

const html = fs.readFileSync('index.html', 'utf8');
const requiredIds = ['view', 'hud', 'hud-speed', 'hud-score', 'hud-dist', 'nitro-fill', 'nitro-gauge', 'menu', 'btn-start', 'pause', 'over', 'btn-retry', 'toast', 'health-pips'];
for (const id of requiredIds) check('index.html #' + id, html.includes('id="' + id + '"'));

const js = fs.readFileSync('dist/game.js', 'utf8');
check('dist/game.js non-empty', js.length > 100000, js.length + ' bytes');
check('dist/game.js IIFE', js.trimStart().startsWith('(') || js.includes('(()=>{') || js.includes('(function'));

const single = fs.readFileSync('peykan-3d.html', 'utf8');
check('single-file has no external script', !single.includes('src="dist/game.js"'));
check('single-file has no external stylesheet', !single.includes('href="styles.css"'));
check('single-file contains HUD', single.includes('id="hud"'));

const failed = checks.filter((c) => !c.ok);
for (const c of checks) console.log((c.ok ? 'ok   ' : 'FAIL ') + c.name + (c.detail ? ' (' + c.detail + ')' : ''));
if (failed.length > 0) process.exit(1);
console.log('smoke: ' + checks.length + ' checks passed');
