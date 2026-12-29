import test from 'node:test';
import assert from 'node:assert/strict';
import { createRng, mulberry32, hashSeed } from '../src/core/rng.js';
import { createEventBus } from '../src/core/events.js';
import { createStateMachine, DEFAULT_TRANSITIONS } from '../src/core/state.js';
import { createStepper } from '../src/core/loop.js';
import {
  migrateSave, loadSave, writeSave, createDefaultSave, SAVE_KEY, LEGACY_BEST_KEY, SAVE_VERSION,
} from '../src/core/save.js';

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    dump: () => Object.fromEntries(map),
  };
}

test('seeded rng is deterministic and ranged', () => {
  const a = createRng(1234);
  const b = createRng(1234);
  const seqA = [a.next(), a.next(), a.next()];
  const seqB = [b.next(), b.next(), b.next()];
  assert.deepEqual(seqA, seqB);
  const c = createRng('seed-string');
  for (let i = 0; i < 50; i++) {
    const v = c.range(10, 20);
    assert.ok(v >= 10 && v <= 20);
  }
  assert.equal(mulberry32(7)(), mulberry32(7)());
  assert.notEqual(hashSeed('a'), hashSeed('b'));
});

test('event bus subscribe, once and unsubscribe', () => {
  const bus = createEventBus();
  const seen = [];
  const off = bus.on('hit', (p) => seen.push(p));
  bus.once('hit', (p) => seen.push('once:' + p));
  bus.emit('hit', 1);
  bus.emit('hit', 2);
  off();
  bus.emit('hit', 3);
  assert.deepEqual(seen, [1, 'once:1', 2]);
  assert.equal(bus.count('hit'), 0);
  assert.throws(() => bus.on('x', null), TypeError);
});

test('state machine only allows declared transitions', () => {
  const events = [];
  const sm = createStateMachine({ onChange: (e) => events.push(e.prev + '>' + e.state) });
  assert.equal(sm.state, 'menu');
  assert.equal(sm.go('paused'), false);
  assert.equal(sm.go('playing'), true);
  assert.equal(sm.go('paused'), true);
  assert.equal(sm.go('playing'), true);
  assert.equal(sm.go('over'), true);
  assert.equal(sm.go('menu'), true);
  assert.deepEqual(events, ['menu>playing', 'playing>paused', 'paused>playing', 'playing>over', 'over>menu']);
  assert.deepEqual(Object.keys(DEFAULT_TRANSITIONS), ['menu', 'playing', 'paused', 'over']);
});

test('fixed timestep stepper advances in fixed units', () => {
  let ticks = 0;
  const stepper = createStepper({ update: () => { ticks++; }, fixedDt: 1 / 60 });
  const first = stepper.advance(1 / 30);
  assert.equal(first.steps, 2);
  const second = stepper.advance(1 / 120);
  assert.equal(second.steps, 0);
  assert.ok(second.alpha > 0 && second.alpha < 1);
  const third = stepper.advance(10);
  assert.equal(third.steps, 8);
  assert.ok(ticks >= 10);
});

test('save migration handles legacy number, v2 object, partial and garbage', () => {
  assert.deepEqual(migrateSave(50, null), { ...createDefaultSave(), best: 50 });
  assert.equal(migrateSave('75', null).best, 75);
  const v2 = migrateSave({ best: 120, settings: { muted: true } }, null);
  assert.equal(v2.best, 120);
  assert.equal(v2.settings.muted, true);
  assert.equal(v2.settings.reducedMotion, false);
  assert.equal(v2.version, SAVE_VERSION);
  assert.equal(migrateSave({ best: -4 }, null).best, 0);
  assert.equal(migrateSave({ best: 'abc' }, 33).best, 33);
  assert.deepEqual(migrateSave(null, null), createDefaultSave());
  assert.deepEqual(migrateSave('not json at all', null), createDefaultSave());
});

test('loadSave migrates legacy key and survives corrupt payloads', () => {
  const legacyOnly = memoryStorage({ [LEGACY_BEST_KEY]: '420' });
  assert.equal(loadSave(legacyOnly).best, 420);

  const corrupt = memoryStorage({ [SAVE_KEY]: '{broken' });
  assert.deepEqual(loadSave(corrupt), createDefaultSave());

  const store = memoryStorage();
  const written = writeSave({ best: 99, settings: { muted: true, reducedMotion: true } }, store);
  assert.equal(written.best, 99);
  const loaded = loadSave(store);
  assert.equal(loaded.best, 99);
  assert.equal(loaded.settings.muted, true);
  assert.equal(loaded.settings.reducedMotion, true);

  const throwing = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
  assert.deepEqual(loadSave(throwing), createDefaultSave());
  assert.equal(writeSave({ best: 5 }, throwing).best, 5);
});
