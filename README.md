# Brambleguard — The Hollow King & the Endless Siege

An original, dependency-free browser lane-defense game. Grow Wardens on a moonlit garden lawn, read the Hollow King's tells, hold five lanes against his Rotlings, then carry the same garden into **Endless Siege** — a never-ending battle that begins the moment the boss falls.

**▶ Play online:** https://dong-xiao.github.io/brambleguard/

**No Plants vs. Zombies, PopCap, or Nintendo assets, names, sounds, or code are used.** Every illustration is procedural Canvas art, every sound is synthesized WebAudio, and the game runs completely offline.

*Play beside the tank game: [Steel Bastion](https://dong-xiao.github.io/steel-bastion/).*

![Brambleguard title screen](screenshots/title.png)

## Run it

Open `index.html` directly in a modern browser, or serve the folder:

```bash
cd brambleguard
python3 -m http.server 8766
# open http://localhost:8766
```

No build step, no install, no network requests.

## The shape of the night

1. **The Hollow King** — a three-phase boss scene on a 5-lane × 9-column lawn.
2. **Endless Siege** — the boss's defeat unlocks endless waves. On the victory screen, `Enter` carries your exact garden into Endless: every surviving Warden is healed, the Hearthbloom regains 25%, you gain 100 sun, and every seed recharges. Endless is also selectable from the title screen once unlocked.
3. **Best Wave** and boss wins persist in `localStorage`.

## Controls

| Action | Input |
|---|---|
| Pick a seed | Click/tap a seed card, or press `1`–`6` |
| Plant | Click/tap an empty lawn tile with a seed selected |
| Plant preview | Hover a tile to see a ghost Warden; red tint means occupied/invalid |
| Gather sun | Click glowing sun tokens (they also settle on their own after 8s) |
| Trowel | Press `X` or click the Trowel button, then click a Warden to dig it up |
| Pause / resume | `P` or `Esc` (or Pause button) |
| Field Guide | `H` (or Field Guide button); `H`/`Esc`/the X/Back to the garden closes it |
| Sound | `M` (or Sound button); persisted |
| Start / continue / retry | `Enter`, `Space`, or the action buttons |
| Boss / Endless from title | `1` / `2` |
| Title screen | `T` (or Title button) from play, pause, victory or game over |
| Mute while the guide is open | Close the guide first |

The Field Guide dialog fits the game and freezes the simulation while open. The UI also scales to phones (desktop is recommended for the full lawn at a comfortable size).

## Wardens (defenders)

| Warden | Sun | Cooldown | HP | What it does |
|---|---:|---:|---:|---|
| **Sunbloom** | 50 | 5s | 180 | Drops a 25-sun token every 7.6s (first after 5s). Auto-collected after 8s. |
| **Thornspitter** | 100 | 5s | 240 | Fires a 22-damage thorn down its lane every 1.35s. |
| **Barkwall** | 50 | 12s | 900 | Pure wall; buy time and shield shooters. Stomp-resistant in practice. |
| **Frostbud** | 150 | 8s | 220 | 16 damage + **50% slow for 2.6s** every 1.55s. |
| **Twinspike** | 175 | 9s | 240 | Two 22-damage thorns per volley, every 1.55s. |
| **Emberpod** | 125 | 18s | 120 | After a 0.95s fuse, deals **1800 damage** to Rotlings in a 3×3 area around it. Consumed on use. |

- Seed cards recharge independently; a card can only be selected when its cost is gold and it is not cooling.
- Planted Wardens keep their lane's left-to-right position. Rotlings stop at the first Warden in their lane and bite it.
- **Sun:** light the garden with Sunblooms; the sky also drops a 25-sun token about every 5.2s. Tokens auto-collect after 8s. Start with 150 sun (300 for a fresh Endless from the title).
- **Bramble Mowers:** each lane has one emergency mower at the left of the lawn. It sweeps the whole lane the first time a Rotling reaches it, then is spent. After that, Rotlings reach the Hearthbloom.

## Rotlings (enemies)

| Rotling | HP | Speed | Bite | Notes |
|---|---:|---:|---:|---|
| **Mossling** | 220 | 21 px/s | 16 | Standard; appears from the start. |
| **Skitter** | 140 | 52 px/s | 11 | Fast, fragile; Endless from wave 2. |
| **Bulwark** | 720 | 16 px/s | 34 | Armoured; boss Phase II+, Endless from wave 3. |
| **Goliath** | 1500 | 12 px/s | 78 | Walking stump; boss Phase III, Endless every 5th wave (two every 10th). |

## The Hollow King

The King sits in the dark grove at the right of the lawn. Projectiles that leave the lawn strike him. He has **3,600 HP** and three phases at **66%** and **33%** remaining health.

| Phase | Name | Adds | Stomp | Boulder |
|---|---|---|---|---|
| I | **The Hollow King** | 1 add every ~4s | **Briar Stomp** every ~10.5–13.5s | — |
| II | **The Root Awakens** | 1–2 adds every ~3.1–3.8s; Bulwarks join | ~8.5–11s | One **Boulder Toss** every ~10.5–13.5s |
| III | **Root Rage** | 2 adds (50% +1) every ~2.4–3.0s; Goliaths join | ~6.5–8.5s | Two **Boulder Tosses** every ~8–10.5s |

- **Briar Stomp tell:** the target lane glows rose with marching root lines and a circular "STOMP" emblem (1.5s). The **rightmost Warden in that lane** is crushed for **260 damage**. A Barkwall can absorb it; a cheap Sunbloom in front can be sacrificed; or use the trowel to pull the target and re-plant after.
- **Boulder Toss tell:** the target tile gets a warm tinted border, a spinning rune circle, a "BOULDER" pill and a falling rock (1.7s). The Warden on that tile takes **300 damage**. Phase III marks two tiles at once.
- **Phase changes** announce themselves with a banner, shake, roar and a one-time ember shockwave. Boss adds scale up in health, speed and bite with each phase.
- **Weak points:** each thorn that leaves the lawn hits the boss (all lanes contribute). Twinspike volleys, Frostbud slows on adds, and keeping five lanes of fire on the boss while walls hold the front is the core loop.

## Endless Siege

- Unlocks the first time the Hollow King reaches 0 HP. On the victory overlay, `Enter`/`Space` (or click the button) continues the **same garden** into Endless; `T` returns to the title.
- Starting Endless fresh from the title gives a clean 300-sun garden with a fallen King's stump and ruin in the grove.
- Waves begin after a short intermission. A wave is cleared when all its Rotlings have spawned and fallen; you receive bonus sun and a short breather before the next.
- **Scaling:** wave budget grows ~4 + 1.9×wave (capped at 28 spawn-cost units), spawn pacing tightens from ~1.7s toward ~0.55s, enemy health scales +5% per wave, speed up to +20%, bite up to +2% per wave. Skitter joins at wave 2, Bulwark at 3, Goliath at 5; every 5th wave guarantees a Goliath (two on every 10th).
- **Best Wave** is saved locally and shown on the title screen once Endless is unlocked.
- The Hearthbloom carries damage from the boss fight into Endless; if it reaches 0%, the garden falls and you can retry your current mode.

## Tips from the field

- Spend your first 150 sun on three Sunblooms, then one Thornspitter per lane; the King's first add arrives around 11s and his first stomp around 16s.
- Use the trowel (`X`) proactively on a tile marked by a boulder — losing a plant is optional. Re-plant right after the impact.
- Barkwalls at column 7/8 absorb stomps and bites while Twinspikes/Frostbuds stay safe behind them. Frostbud in front of Twinspikes is a strong cheap core.
- Emberpod ignores lanes at a 3×3 scale; drop it two columns in front of a clump.
- On the victory screen, your plants are healed before Endless begins — no need to enter it with a broken board.
- When Endless gets crowded, spend recharged Emberpods on clumps and keep a Barkwall + Frostbud wall in the most-pressured lane.

## Screenshots

| | |
|---|---|
| ![Title locked](screenshots/title-locked.png) | ![Title unlocked](screenshots/title.png) |
| Title screen — Endless Siege locked | Title screen after defeating the King — Endless unlocked |
| ![Gameplay](screenshots/gameplay.png) | ![Victory](screenshots/victory.png) |
| Boss fight: stomp lane telegraph, Wardens and the Hollow King | Victory: carry the garden into Endless Siege |
| ![Endless](screenshots/endless.png) | ![Game over](screenshots/gameover.png) |
| Endless Siege with Goliath on the field | Endless game over with best wave and wave reached |
| ![Field guide](screenshots/guide.png) | |
| Field Guide dialog (H) — mechanics, boss tells and Endless rules | |

## Files

| File | Purpose |
|---|---|
| `index.html` | Page shell, masthead, action bar, field manual cards and Field Guide dialog |
| `styles.css` | Moonlit garden cabinet, screen frame, buttons, manual cards and guide dialog |
| `js/data.js` | Layout constants, Wardens, Rotlings, boss phases, Endless scaling and wave weights |
| `js/audio.js` | Synthesized WebAudio SFX + quiet pentatonic ambience (no files) |
| `js/art.js` | All procedural art: background, Wardens, Rotlings, Hollow King, telegraphs, HUD, overlays |
| `js/game.js` | Fixed 60 Hz simulation, economy, combat, AI/waves, boss, Endless, input, storage, QA hooks |
| `favicon.svg` | Leaf-and-bloom favicon |
| `screenshots/` | Captured from the live game |

## Technical notes

- **Fixed 60 Hz simulation:** `requestAnimationFrame` only renders; the simulation advances in fixed 1/60s steps via an accumulator so high-refresh displays or fast machines do not change pacing.
- **No dependencies:** vanilla JS, Canvas 2D, WebAudio, CSS. No images, fonts, audio files or network calls.
- **Persistence:** `localStorage['brambleguard.save.v1']` stores `{ endlessUnlocked, bestWave, bossWins, muted }`.
- **Responsive:** canvas internal resolution is 1280×720; CSS scales it to the viewport. Pointer coordinates are mapped through the canvas bounding box, so touch and mouse share the same planting/sun logic. Desktop is recommended for the full experience; on phones the canvas is small but all controls remain tap-accessible.
- **Reduced motion:** UI transitions are disabled under `prefers-reduced-motion`; in-canvas animation is unchanged.

## Tuning quick reference (`js/data.js`)

- `PLANTS` / `SEED_ORDER` — costs, cooldowns, HP, damage, fire intervals, slow and Emberpod blast values.
- `ENEMIES` — HP, speed, bite, bite interval and hit radius.
- `BOSS` — HP, stomp/boulder damage, phase thresholds, per-phase timers, add counts and weights, add scaling.
- `ENDLESS` — first delay, intermission, starting sun, scaling formulas, wave budget/interval, costs and weights.
- `SKY_SUN`, `START_SUN`, `MOWER_SPEED`, `MOWER_X`, `HOUSE_LINE`, `HEARTH_MAX`.
- `js/game.js` — boss ability scheduling (`scheduleStomp`, `scheduleBoulder`), wave building (`buildEndlessWave`), and the victory/endless transitions (`defeatBoss`, `continueEndlessFromVictory`, `startRun`).

## QA hooks

`window.__bramble` exposes deterministic test helpers: `snapshot()`, `start(mode)`, `unlockEndless()`, `addSun(n)`, `placePlant(type,row,col)`, `spawnEnemy(type,lane,x)`, `scheduleAbility('stomp'|'boulder')`, `damageBoss(n)`, `winBoss()`, `defeatBoss()`, `continueEndless()`, `startNextWave()`, `clearWave()`, `damageHearth(n)`, `endRun()`, `setStats()`, `setElapsed()`, `title()`, `retry()`, `togglePause()`, `openGuide()`, `closeGuide()`.

Verified in Chromium via Playwright: planting from seed cards and keyboard, trowel, sun-token collection, auto-collection, projectile damage, Frostbud slow, Barkwall biting, mower sweep, Hearthbloom damage/game-over, stomp and boulder telegraphs and damage, phase transitions, natural boss defeat, victory → Endless carry-over with healing/rewards/reset cooldowns, wave scaling/progression, endless best-wave persistence across reload, guide freeze/close, pause/resume, mute, locked/unlocked Endless, retry/title flows, mobile overflow check; zero console errors.
