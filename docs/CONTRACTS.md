# Contracts (locked)

## States
`menu`, `playing`, `paused`, `over` — transitions: menu→playing; playing→paused|over; paused→playing|menu; over→playing|menu. Implemented by src/core/state.js.

## Input actions
| Action | Keyboard | Touch |
| --- | --- | --- |
| steerLeft | ArrowLeft, KeyA | [data-steer="-1"] |
| steerRight | ArrowRight, KeyD | [data-steer="1"] |
| throttle | ArrowUp, KeyW | auto (mobile) |
| brake | ArrowDown, KeyS | — |
| nitro | Space | #nitro-gauge (pointer down/up), [data-nitro] |
| pause | KeyP, Escape | #btn-pause |
| mute | KeyM | #btn-mute |
| start/retry | Enter | #btn-start, #btn-retry |
| quickRestart | KeyR | — |

## Event bus payloads (src/core/events.js)
| Event | Payload |
| --- | --- |
| state:change | { prev, state, payload } |
| run:start | { seed } |
| run:over | { score, distanceM, best } |
| crash | { health, x, z } |
| nearMiss | { combo, points } |
| drift | { amount } |
| boost | { active } |

## Save schema (src/core/save.js)
`{ version: 2, best: number, settings: { muted: boolean, reducedMotion: boolean } }`
Keys: peykan-damavand-save (v2 JSON), peykan-damavand-best (legacy number). Corrupt → defaults.

## Config defaults
See config/balance.json and config/levels.json.

## File ownership
| Role | Files |
| --- | --- |
| repo-auditor | docs/AUDIT.md |
| game-designer | docs/GDD.md, config/* |
| systems-architect | docs/ARCHITECTURE.md, docs/CONTRACTS.md, src/core/* |
| gameplay-engineer | src/gameplay/*, src/main.js |
| art-ui-engineer | index.html, styles.css, src/world.js, src/cars.js, src/textures.js, src/postfx.js, src/track.js, src/ui/* |
| audio-juice-engineer | src/audio.js, src/juice/* |
| qa-perf-engineer | tests/**, scripts/**, docs/QA_REPORT.md |
| devops-github-engineer | .github/**, README.md, CHANGELOG.md, package.json, scripts/build-single.mjs |

## Module APIs (src/core)
- rng.js: `createRng(seed?) → { next(), range(min,max), int(min,max), pick(list) }`, `mulberry32(seed)`, `hashSeed(text)`.
- events.js: `createEventBus() → { on(type, fn) → unsubscribe, once, off, emit(type, payload), count(type), clear() }`.
- state.js: `createStateMachine({ initial?, transitions?, onChange? }) → { state, can(next), go(next, payload), subscribe(fn) }`.
- save.js: `loadSave(storage?, legacyStorage?) → save`, `writeSave(save, storage?) → save`, `migrateSave(raw, legacyBest)`, `createDefaultSave()`.
- loop.js: `createStepper({ update, fixedDt?, maxSteps? }) → { advance(frameDt) → { steps, alpha }, alpha, reset() }`, `createLoop({ update, render, fixedDt?, maxSteps? })`.
