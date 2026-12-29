# Changelog

## 1.1.0 — Overhaul (contract-first pass)
- Core: state machine, event bus, versioned save + legacy migration, seeded RNG, fixed-timestep stepper (src/core/*).
- Docs: GDD, ARCHITECTURE, CONTRACTS, AUDIT, QA_REPORT.
- Config: balance and level tables (config/balance.json, config/levels.json).
- Audio: throttle/cooldown on SFX, suspend on hidden tab, master gain safety.
- Build: npm scripts (build, build:single, test, smoke, verify), GitHub Actions CI, single-file build script.
- Tests: node:test suites for core modules.

## 1.0.0 — 3D cinematic rewrite
- Phase 1: Three.js scene, procedural asphalt/terrain textures, normal-mapped rocks, roughness-map puddles, contact AO, low sunset directional light with shadows.
- Phase 2: high-poly Peykan (lofted shell, clearcoat), planar puddle reflections, valley mist + sun shafts, radial motion blur, nitro flames + bloom, ACES tone mapping.
- Polish: sculpted traffic cars, brighter lane markings, steering yaw + drift physics, redesigned nitro button, closer chase camera.
- Performance: single shadow update per frame, 35 % reflection target, adaptive quality ladder, lighter mist/traffic.
- Shipped on GitHub Pages.
