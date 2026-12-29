# QA & Performance Report

## Test matrix
| Check | Command | Result |
| --- | --- | --- |
| Unit tests (core) | `npm run test` | PASS — 6 tests (rng, events, state, loop, save migration, save IO) |
| Production build | `npm run build` | PASS — esbuild exit 0 |
| Single-file build | `npm run build:single` | PASS — no external refs |
| Smoke checks | `npm run smoke` | PASS — DOM ids, bundle parse, self-contained single file |
| Headless render (lowq) | Chrome + SwiftShader `?still=1&lowq=1` | PASS — console errors: 0 |
| Headless render (full) | Chrome + SwiftShader `?still=1&hq=1` | PASS — console errors: 0, canvas 944×445 |
| Drive + steer smoke | CDP keydown ArrowUp/ArrowRight | PASS — speed/score update, no errors |

## Performance notes
- Draw calls: road/terrain/rails ~12, rocks 2 instanced, trees 2 instanced, mist 10, player ≈ 60 meshes, traffic 20 × ≈ 12 meshes.
- Shadow map: 1536² (1024 lowq), one update per frame.
- Reflection target: 35 % of canvas; disabled at quality level ≥ 2.
- Adaptive ladder: FPS < 46 → pixel ratio 1.0; < 32 → no reflections/bloom, ratio 0.8; < 22 → no motion blur.
- Bundle: dist/game.js ≈ 670 KB minified, single file ≈ 690 KB.

## Manual checklist (resize / blur / restart spam)
1. Resize window repeatedly while playing → canvas and composer resize, no exceptions.
2. Alt-tab / lose focus → game pauses; returning does not fast-forward.
3. Press R (restart) 10× quickly → traffic resets, no duplicated meshes, HUD resets.
4. Hold Space + steer on a straight → drift toast and bonus score.
5. Mobile portrait → touch steering + nitro button visible and functional.

## Bug list
| Severity | Item | Status |
| --- | --- | --- |
| BLOCKER | none | — |
| DEFERRED | gameplay physics still lives inside src/main.js (module split into src/gameplay/*) | DEFERRED (next pass) |
| DEFERRED | pooled drift smoke particles | DEFERRED |
| ACCEPTED_RISK | SwiftShader headless is too slow for perf profiling; FPS verified on real GPU by user | ACCEPTED_RISK |
