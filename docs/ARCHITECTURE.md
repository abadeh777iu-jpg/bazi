# Architecture

## Modules and dependency direction
```
index.html / styles.css        UI shell (Persian RTL HUD, menus, touch controls)
        │
src/main.js                    orchestration: renderer, camera, input, HUD bindings,
        │                      quality ladder, post-processing wiring
        ├── src/core/*         pure helpers: state machine, events, save, rng, fixed loop
        ├── src/track.js       road centerline math (no rendering)
        ├── src/world.js       sky, terrain, road, rocks, trees, mist, lights, AO, reflections
        ├── src/cars.js        player Peykan (lofted shell) + traffic vehicles
        ├── src/textures.js    procedural albedo/normal/roughness/AO/canvas textures
        ├── src/postfx.js      EffectComposer: RenderPass → Bloom → radial blur → ACES output
        └── src/audio.js       GameAudio (Web Audio synthesis, throttled)
```
No module imports main.js. core/* has no Three.js or DOM dependency (except guarded storage access in save.js) and is unit-tested with node:test.

## Lifecycle
- init(): builds renderer, world, cars, postfx, UI bindings, loads save, starts the loop.
- update(dt): physics/state (fixed steps via core/loop stepper in the refactor).
- render(dt): place cars/camera → reflection pass → composer (bloom → motion blur → ACES).
- destroy(): stop loop, remove listeners, dispose render targets and geometries (see QA notes).

## Render pipeline
1. Reflection pass: mirrored camera renders the scene (road, curbs and decal AO hidden) into a half-res HalfFloat target at 35 % resolution.
2. Road shader samples the reflection only inside the procedural puddle mask.
3. Shadow map updates once per frame (autoUpdate disabled, needsUpdate set before the main pass).
4. EffectComposer: RenderPass (HDR) → UnrealBloomPass → radial motion-blur ShaderPass → OutputPass (ACES filmic).

## Quality ladder (src/main.js maybeDegrade)
Window of ~1.1 s after 1.2 s warm-up:
- fps < 46 → level 1: pixel ratio cap 1.0
- fps < 32 → level 2: reflections off, bloom off, pixel ratio cap 0.8
- fps < 22 → level 3: motion blur off
URL flags: ?lowq=1 (fixed low), ?hq=1 (disable adaptive), ?still=1 (single frame), ?nofx=1 (no postfx).

## Save
Schema v2 in localStorage key peykan-damavand-save: { version, best, settings{muted, reducedMotion} }; migration reads legacy peykan-damavand-best number; corrupt payloads fall back to defaults.

## RNG
createRng(seed) (mulberry32) makes traffic layout deterministic per seed.
