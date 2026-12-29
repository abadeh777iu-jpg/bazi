# Game Design Document — پیکان جوانان: جادهٔ دماوند

## Vision
A short-session, arcade-style endless drive along a wet mountain road at sunset: you hold the wheel of a blue Peykan Javanan, thread through traffic, chain near-misses, boost on nitro and drift through the bends while Mount Damavand fills the horizon. Cinematic look, Persian RTL interface, instant restart.

## Core loop
1. Menu (attract mode drives the car automatically) → Start.
2. Drive: accelerate (↑/W), brake (↓/S), steer (←/→ or A/D), nitro (Space, or press the nitro button).
3. Near-misses raise the score multiplier (×1 → ×5) and refill nitro.
4. Drifting (hard steering at speed, or brake + steer) adds slip angle and bonus score.
5. Three crashes (traffic or off-road) end the run → stats → Retry (Enter) or Menu.

## States & flow
menu → playing → paused (P/Esc, blur, tab hidden) → playing | menu
playing → over (health = 0) → playing (retry) | menu

## Controls & accessibility
- Keyboard: ←/→ A/D steer, ↑/↓ W/S throttle & brake, Space nitro, Enter start/retry, P/Esc pause, M mute, R quick restart.
- Touch: on-screen steer left/right, nitro button (bottom HUD), pause & mute buttons.
- Accessibility: persistent mute, reduced-motion flag in the save schema (disables shake/motion blur when implemented), large touch targets (≥ 44 px), contrast-checked HUD chips.

## Balance (source of truth: config/balance.json)
| Parameter | Value |
| --- | --- |
| Max speed | 62.5 m/s (225 km/h), boost 82.5 m/s (297 km/h) |
| Acceleration / brake / coast | 11.5 / 30 / 4.2 m/s² |
| Nitro | start 65, max 100, burn 24/s, regen 3.2/s, near-miss +16 |
| Health | 3 hits, 1.5 s invulnerability, crash speed ×0.42 |
| Score | 24/s at max speed, combo bonus +35 % per level, near-miss 150 × combo, drift 95/s |
| Traffic | 20 vehicles, 3 lanes at −7 / 0 / +7 m, hatches 19–34 m/s, trucks 14–22 m/s |
| Drift | grip 8.0 − 4.6 × speedNorm, brake ×0.42, boost ×0.72 |

## Difficulty ramp
Speed rises to 225 km/h within ~6 s; traffic density stays constant, but the multiplier and nitro economy reward faster, riskier driving. Off-road caps speed at 24 m/s and bleeds health.

## Juice specification
- Crash: hitstop 90 ms, camera shake 1.0, red flash, crash sound (low-pass noise + sine drop).
- Near-miss: whoosh blip, blue toast, combo chip pulses.
- Drift: toast + score trickle, rear tyres smoke (planned pooled particles).
- Nitro: additive blue flame cones, blue point light, bloom, radial speed blur, FOV kick (+7°).
- Retry: instant reset, traffic re-seeded deterministically.

## UX copy (Persian, RTL)
| Context | Text |
| --- | --- |
| Start button | شروع رانندگی |
| Pause title | نفس بگیر |
| Resume | ادامه بده |
| Game over title | پیکان داغ کرد! |
| Retry | دوباره |
| Near miss | رد شدن نزدیک! +{points} |
| Drift | دریفت! |
| Off-road warning | از جاده خارج شدی! |
| Crash | تصادف! |
| Nitro | نیترو |

## Acceptance criteria
- Game reachable at the GitHub Pages URL and via peykan-3d.html without console errors.
- All controls work on keyboard and touch; pause stops the sim; retry is leak-free.
- 60 fps target on mid-range GPUs; adaptive quality keeps interaction responsive on low-end.
- Build, unit tests and CI pass.
