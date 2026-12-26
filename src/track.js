import * as THREE from 'three';

/* ------------------------------------------------------------------
   Track centerline math. The road runs along -Z (Three.js forward),
   with periodic lateral curves and hills so the loop is seamless.
------------------------------------------------------------------ */

export const TRACK_LEN = 4200; // meters per lap
export const ROAD_HALF = 10.5; // half road width (m) — 3 lanes of 7 m
export const LANE_OFFSETS = [-7, 0, 7];
const TAU = Math.PI * 2;

export function centerX(s) {
  const t = (s / TRACK_LEN) * TAU;
  return 78 * Math.sin(t * 2 + 0.35) + 26 * Math.sin(t * 5 + 1.1) + 8 * Math.sin(t * 9 + 2.0);
}

export function centerY(s) {
  const t = (s / TRACK_LEN) * TAU;
  return 6.5 * Math.sin(t * 2 + 0.9) + 2.6 * Math.sin(t * 4 + 2.2) + 0.8 * Math.sin(t * 7 + 0.3);
}

export function centerPos(s, out = new THREE.Vector3()) {
  return out.set(centerX(s), centerY(s), -s);
}

export function tangent(s, out = new THREE.Vector3()) {
  const e = 0.6;
  const dx = centerX(s + e) - centerX(s - e);
  const dy = centerY(s + e) - centerY(s - e);
  return out.set(dx, dy, -2 * e).normalize();
}

/* horizontal right-hand vector for the driving direction */
export function rightVec(s, out = new THREE.Vector3()) {
  const e = 0.6;
  const tx = centerX(s + e) - centerX(s - e);
  const tz = -2 * e;
  const len = Math.hypot(tx, tz);
  return out.set(-tz / len, 0, tx / len);
}

/* lateral curvature d²x/ds² (positive = road bends right) */
export function curvature(s) {
  const e = 1.4;
  return (centerX(s + e) - 2 * centerX(s) + centerX(s - e)) / (e * e);
}

const _r = new THREE.Vector3();
export function roadPoint(s, lateral, up = 0, out = new THREE.Vector3()) {
  centerPos(s, out);
  rightVec(s, _r);
  out.x += _r.x * lateral;
  out.z += _r.z * lateral;
  out.y += up;
  return out;
}

const _t = new THREE.Vector3();
const _rv = new THREE.Vector3();
const _up = new THREE.Vector3();
const _back = new THREE.Vector3();
const _basis = new THREE.Matrix4();
const _pos = new THREE.Vector3();

/* world position + orientation (basis aligned to the road, including slope) */
export function placeOnRoad(obj, s, lateral, up = 0) {
  roadPoint(s, lateral, up, _pos);
  tangent(s, _t);
  rightVec(s, _rv);
  _up.crossVectors(_rv, _t).normalize();
  _back.copy(_t).negate();
  _basis.makeBasis(_rv, _up, _back);
  obj.position.copy(_pos);
  obj.quaternion.setFromRotationMatrix(_basis);
}

export function wrapS(s) {
  s %= TRACK_LEN;
  return s < 0 ? s + TRACK_LEN : s;
}

export function signedWrapDelta(d) {
  d %= TRACK_LEN;
  if (d > TRACK_LEN / 2) d -= TRACK_LEN;
  if (d < -TRACK_LEN / 2) d += TRACK_LEN;
  return d;
}
