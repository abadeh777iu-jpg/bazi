# Repository Audit (baseline)

## Stack & inventory
| Area | Files | Notes |
| --- | --- | --- |
| Entry | index.html, styles.css | Persian RTL HUD, menus, touch controls |
| Runtime | src/main.js (≈740 lines) | renderer, gameplay state, input, HUD, quality ladder |
| Scene | src/world.js, src/track.js, src/textures.js | procedural world, ~600 lines each incl. shaders |
| Vehicles | src/cars.js | player Peykan (lofted shell) + 3 traffic builders |
| Post | src/postfx.js | RenderPass → UnrealBloom → radial blur → OutputPass |
| Audio | src/audio.js | GameAudio synthesis |
| Build | dist/game.js (~668 KB min), peykan-3d.html (~690 KB) | esbuild IIFE |
| Legacy | js/*.js, peykan-damavand.html | 2D Canvas fallback (kept) |

## Baseline build (before overhaul)
- `npx esbuild src/main.js --bundle --format=iife --minify --outfile=dist/game.js` → exit 0, 668 421 bytes.
- `peykan-3d.html` single-file build → 690 087 bytes.
- No tests, no linter, no CI, no docs at baseline.

## Debt table
| # | Location | Issue | Severity |
| --- | --- | --- | --- |
| 1 | src/main.js | Single 740-line module mixes rendering, physics, HUD and input | P2 |
| 2 | src/main.js | Best score stored as bare number in localStorage; no schema/version | P2 |
| 3 | src/audio.js | No throttling/cooldown on SFX; rapid crash/near-miss can stack voices | P2 |
| 4 | src/audio.js | No suspend on hidden tab; no dispose | P3 |
| 5 | src/main.js | Traffic layout uses hash() (deterministic but implicit) | P3 |
| 6 | src/main.js | Restart removes traffic groups but materials/textures are shared (safe) — verify no orphaned listeners | P3 |
| 7 | repo | No unit tests / CI | P1 |
| 8 | repo | No GDD / architecture / contracts | P1 |
| 9 | peykan-3d.html | Duplicated bundle (~690 KB) committed alongside dist/game.js | P3 (accepted: single-file delivery) |
| 10 | README.md | Still described the 2D game structure in parts | P2 |

## Leak / cleanup risks
- scene.remove() is used for traffic on restart (no GPU dispose needed: geometries/materials are per-factory-instance and garbage-collected after removal).
- Render target (reflRT) is recreated only on resize; composer targets are managed by EffectComposer.
- Pointer listeners on window/document are attached once in bindUi (never per run).

## Secret scan
- Scanned src/, js/, index.html, package.json for tokens/keys/passwords/.env: none found. Bot token kept out of the repo (environment variable only).

## Rescue order
P1: tests + CI (done in this overhaul), docs GDD/ARCHITECTURE/CONTRACTS (done).
P2: save schema + migration (done), audio throttling (done), split pure logic (partially: core/* extracted; gameplay modules deferred).
P3: audio suspend on hidden (done), README refresh (done), traffic RNG seeding (done via core/rng helper available for next pass).
