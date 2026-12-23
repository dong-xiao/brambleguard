# Brambleguard — Four Crowns & the Endless Siege

**▶ Play online:** https://dong-xiao.github.io/brambleguard/  
**Repo:** https://github.com/dong-xiao/brambleguard  
**Play beside the tank game:** [Steel Bastion](https://dong-xiao.github.io/steel-bastion/)

An original, dependency-free browser lane-defense game: grow Wardens on a moonlit garden lawn, topple four crowned bosses across four increasingly hazardous scenes, then carry the same garden into **Endless Siege**.

**No Plants vs. Zombies, PopCap, or Nintendo assets, names, sounds, or code are used.** Every illustration is procedural Canvas art, every sound is synthesized WebAudio, and the game runs completely offline.

![Brambleguard title screen](screenshots/title.png)

## How many scenes are there?

Four story scenes plus Endless:

| # | Scene | Crown | Difficulty | Boss HP | Start sun | New twist |
|---:|---|---|---|---:|---:|---|
| 01 | **Moonlit Verge** | The Hollow King | Gentle ★ | 3,600 | 150 | Clear lawn — learn the tells. |
| 02 | **Drowned Orchard** | The Drowned Crown | Normal ★★ | 4,200 | 175 | Six **flooded tiles** cannot be planted. |
| 03 | **Cinder Hollow** | The Cinder Tyrant | Hard ★★★ | 4,800 | 200 | Two magma vents; **boulders scorch their landing tile for 4.5s**, blocking re-planting. |
| 04 | **Frostbound Spire** | The Frostbound Crown | Brutal ★★★★ | 5,400 | 225 | Six **frozen tiles**; **frost locks one ready seed card for 4.5s** every 6–9.5s. |
| ∞ | **Endless Siege** | — (unlocks after Scene 04) | Endless | scaling | 300 fresh | Never-ending waves. |

- Clear a scene to unlock the next. Each scene starts a fresh garden; the campaign is **not** a carry-over (only the final scene carries into Endless).
- Each scene has its own crown, phase names, ember/eye colours, attack timings, add weights, enemy cap, background grade and ambient fireflies.
- **Endless Siege unlocks after all four scenes are cleared.** Existing saves with the old `endlessUnlocked: true` trophy migrate automatically with all four scenes cleared.
- The Field Guide (`H`) and [README](README.md) describe every scene's hazards; difficulty pips are shown on the title cards.

### What stays the same across scenes

- 5 lanes × 9 columns, the Hearthbloom on the left, mowers in every lane, six Warden seed cards.
- Every crown has three phases at **66%** and **33%** HP. Each phase adds more health, faster abilities and heavier enemy mixes.
- **Briar Stomp** — target lane glows rose with root lines; after 1.5s the rightmost Warden in that lane is crushed for **260 / 280 / 300 / 320** damage (Scenes 1–4).
- **Boulder Toss** (Phase II+) — marked tiles show a rune circle, highlighted border, label and falling rock; after 1.7s the Warden there takes **300 / 320 / 340 / 360** damage and the tile is scorched in Cinder Hollow (Scenes 1–4). Phase III throws two at once.
- **Adds** — every crown summons Rotlings; counts, intervals, weights and caps differ per scene and phase. Bosses pause additional summons while their alive-add cap is full, so a full lawn never snowballs without limit.
- **Bramble Mowers** are one per lane, one use each. Spend them wisely; a spent lane leaves the Hearthbloom exposed.

### Crown phase table (all scenes)

| Phase | Adds | Stomp | Boulder |
|---|---|---|---|
| I — crown's own name | 1 add, base weights | only (earlier/faster in later scenes) | — |
| II — phase name | 1 add + chance of a second; Bulwarks join | faster | one boulder per cast |
| III — phase name | 2 adds + chance of a third; heavier mixes and Goliaths in tougher scenes | fastest | two boulders per cast |

Exact timings, weights and add caps live in `js/data.js` → `SCENES[i].boss.phases` and `addCaps`.

### Scene hazards in detail

- **Drowned Orchard (Normal)** — six flooded tiles at `(row,col)`: `(0,4) (1,5) (2,3) (2,6) (3,4) (4,5)`. They draw as ponds with lily pads, cannot be planted, but Rotlings can walk through. Plan lane coverage around the holes. Boss weights lean toward Bulwarks early and more Skitters overall.
- **Cinder Hollow (Hard)** — two magma vents at `(1,7)` and `(3,0)` refuse roots. Any boulder impact also scorches its landing tile for 4.5s (visible dark tile with glowing cracks and a countdown), and the scorched tile cannot be planted until it cools. Use the trowel to pull a Warden off a marked tile before impact; if you can't, re-plant after 4.5s. More Goliath pressure than Normal.
- **Frostbound Spire (Brutal)** — six frozen tiles at `(0,3) (1,4) (2,2) (3,5) (4,3) (2,6)`. On top of that, frost periodically locks one **ready** seed card for 4.5s (shown with an icy card, snowflakes, a countdown and a "FROZEN" banner). A frozen card cannot be selected; if it was selected, selection is cleared. Freeze cadence speeds up with each boss phase (9.5s → 7.8s → 6.2s, ±14%) and is 7.8s in Endless. Keep two or three cheap Wardens ready as backups.

## Run it

Open `index.html` directly in a modern browser, or serve the folder:

```bash
cd brambleguard
python3 -m http.server 8766
# open http://localhost:8766
```

No build step, no install, no network requests. Also playable from the hosted URL above.

## Controls

| Action | Mouse / keyboard | Touch (iPad, tablet, phone) |
|---|---|---|
| Choose a scene on the title | Click a scene card, `1`–`4`, or `←`/`→`; `Enter`/`Space` starts it | Tap a scene card, then **Start Scene** (or its golden `ENTER` button) |
| Endless from the title (once unlocked) | `E` or the Endless button | Tap **Endless Siege** |
| Pick a seed | Click a seed card, or `1`–`6` | Tap a seed card (handy backup: keep two cheap cards free for frost) |
| Plant | Click a lawn tile | Tap a lawn tile |
| Sun tokens | Click tokens (auto-settle after 8s) | Tap tokens |
| Trowel | `X`, then click a Warden; or click the on-canvas Trowel | Tap the on-canvas **Trowel**, then tap a Warden |
| Pause / resume | `P` or `Esc` | Tap **Pause / Resume** |
| Field Guide | `H` (freezes the sim; `H`/`Esc`/X/Back closes) | Tap **Field Guide**; scroll inside; tap X or **Back to the garden** |
| Sound | `M` | Tap **Sound** |
| Title / retry / next scene | `T` title · `Enter` start / next scene on victory / retry on game over | Tap **Title**; tap the victory / game-over action button |
| Endless from game over | `E` (if unlocked) | Tap **Endless Siege** |

The game also auto-pauses a live run when the browser tab/window becomes hidden (tab switch, lock screen, another window covering it).

## iPad / tablet support

**Yes — Brambleguard is touch-ready.** It uses Pointer Events for the canvas, so mouse, trackpad, Apple Pencil and finger taps go through the same planting, collecting and Trowel logic. Nothing requires hover or a physical keyboard.

What was added/changed for tablets:

- **Tap-first title and menus:** scene cards, Start Scene, Endless, Field Guide (scrollable modal with big close/back buttons), Pause, Sound and Title are all normal HTML buttons or canvas tap targets.
- **44–46 px touch targets** on coarse-pointer devices for the action bar, guide close and dialog buttons; action buttons no longer hide behind hover.
- **Compact tablet layout:** coarse-pointer media query trims page/cabinet padding so the canvas gets more of the screen (e.g. 978 px wide on a 1024×768 iPad landscape viewport vs 934 px before; 764 px wide in an 820×1180 portrait viewport) with no horizontal overflow.
- **Landscape recommended:** at 1024×768 the masthead, canvas and action bar fit on the first screen; the Field Guide and manual sit below on scroll. Desktop remains best for the largest Warden artwork and labels.
- **Touch hygiene:** `touch-action: none` on the canvas (no accidental scroll/zoom while planting), `touch-action: manipulation` on buttons, 16px-ish text scale lock (`text-size-adjust: 100%`), and safe pointer capture through the canvas bounding box.
- **Audio:** WebAudio is created/resumed on the first tap; the Sound toggle is persisted.
- **Persistence:** `localStorage` survives iPad Safari reloads (scene progress, best Endless wave, sound preference).
- **Auto-pause** when Safari backgrounds the tab or the iPad locks.
- **Dialog requirement:** the Field Guide uses native `<dialog>` (`showModal`); current iPadOS Safari (15.4+) is recommended. Modern Chrome/Edge on iPad works too.

**Testing note:** verified with Chromium touch emulation (real `touchStart`/`touchEnd` events, `pointer: coarse` / `hover: none` media) at 1024×768 and 820×1180 — tapping scene cards, Start Scene, seed cards, lawn tiles, Field Guide open/close, with 46 px action buttons and no horizontal overflow. Not physically tested on an iPad; keyboard shortcuts are optional there.

![Brambleguard on an iPad-sized touch viewport](screenshots/ipad.png)

## Wardens

| Warden | Sun | Cooldown | HP | What it does |
|---|---:|---:|---:|---|
| **Sunbloom** | 50 | 5s | 180 | Drops a 25-sun token every 7.6s (first after 5s). Auto-collected after 8s. |
| **Thornspitter** | 100 | 5s | 240 | 22 damage down its lane every 1.35s. |
| **Barkwall** | 50 | 12s | 900 | Pure wall; absorbs stomps, boulders and bites while shooters work. |
| **Frostbud** | 150 | 8s | 220 | 16 damage + 50% slow for 2.6s every 1.55s. |
| **Twinspike** | 175 | 9s | 240 | Two 22-damage thorns per volley every 1.55s. |
| **Emberpod** | 125 | 18s | 120 | After a 0.95s fuse, 1800 damage to Rotlings in a 3×3 area; consumed on use. |

Seed cards recharge independently; cards cannot be selected while cooling or frozen. Sun costs are deducted on planting. The sky drops a 25-sun token about every 5.2s (first at 3.6s).

## Rotlings

| Rotling | HP | Speed | Bite | Notes |
|---|---:|---:|---:|---|
| **Mossling** | 220 | 21 px/s | 16 | Standard. |
| **Skitter** | 140 | 52 px/s | 11 | Fast and fragile. |
| **Bulwark** | 720 | 16 px/s | 34 | Armoured; joins from Scene 2 onward and in boss Phase II+. |
| **Goliath** | 1500 | 12 px/s | 78 | Walking stump; boss Phase III (also Phase II in Scenes 3–4); Endless every 5th wave, two on every 10th. |

Boss adds scale with phase: **+7% HP, +3% speed, +7% bite per phase** (`addScale`). Each scene caps living adds (Scene 1: 6/8/10, Scene 2: 6/8/10, Scene 3: 7/9/11, Scene 4: 7/9/11 for Phases I/II/III).

## Endless Siege

- **Unlock:** clear all four scenes. The final victory screen reads *Endless Siege Unlocked*; pressing `Enter` (or the button) carries the **same garden** forward: every Warden heals to full, the Hearthbloom regains 25% (capped at 100), you gain +100 sun, and every seed recharges and thaws.
- **Fresh Endless from title:** after unlocking, press `E` / tap Endless on the title. It starts with 300 sun on the **selected scene's lawn and hazards** — e.g. Frozen Spire means frozen tiles and frost locks; Drowned Orchard means ponds.
- **Waves:** an intermission precedes each wave; a wave is cleared when all its Rotlings have spawned and fallen. Clearing grants bonus sun and a short breather.
- **Scaling:** the spawn budget is `min(28, 4 + 1.9n)` cost units; spawn pacing tightens toward 0.55s; enemy HP `+5%/wave`, speed up to `+20%`, bite `+2%/wave`. Skitters join at wave 2, Bulwarks at 3, Goliaths at 5; every 5th wave guarantees a Goliath, every 10th two.
- **Hazards carry over:** the selected/final scene's blocked tiles stay blocked, Cinder boulders aren't thrown in Endless (no boss), and Frostbound's frost-lock cadence runs at 7.8s.
- **Best Wave** is saved locally (`localStorage['brambleguard.save.v1']`) and shown on the title screen and Endless HUD.
- **Failure:** if the Hearthbloom hits 0%, the garden falls. `Enter` retries the current mode; `T` returns to title.

## Difficulty & balance

Difficulty is intended to climb through **boss HP, attack cadence, heavier add weights, stricter add caps, new hazards and frost interference** — not through hidden scaling:

| Scene | Boss HP | Start sun | Phase III adds | Add cap (I/II/III) | New hazard load |
|---|---:|---:|---|---|---|
| Moonlit Verge | 3,600 | 150 | 2 (+10% third) every 5.6–6.4s | 6 / 8 / 10 | none — learn the tells |
| Drowned Orchard | 4,200 | 175 | 2 (+10%) every 5.4–6.2s | 6 / 8 / 10 | 6 flooded tiles |
| Cinder Hollow | 4,800 | 200 | 2 (+10%) every 5.2–6.0s | 7 / 9 / 11 | vents + boulder scorch |
| Frostbound Spire | 5,400 | 225 | 2 (+10%) every 5.0–5.8s | 7 / 9 / 11 | frozen tiles + frost-locked cards |

**Reference calibration:** in fast simulation, a full 25-Warden reference garden (Sunblooms, Frostbuds, Thornspitters, Twinspikes, Barkwalls; no Emberpods, no player actions) defeated all four crowns with the Hearthbloom untouched:

| Scene | Reference finish time | Phase III end |
|---|---:|---|
| Moonlit Verge | ~26s | boss 0 HP |
| Drowned Orchard | ~21s | boss 0 HP |
| Cinder Hollow | ~26s | boss 0 HP |
| Frostbound Spire | ~30s | boss 0 HP |

Building that board under live pressure takes much longer than the simulation, which starts with it pre-built. This is the intended curve: Gentle forgives a slow start, Normal asks you to plan around ponds, Hard punishes ignored boulder marks, and Brutal asks you to manage frost locks and dense Bulwark/Goliath waves. Every constant is in `js/data.js` (`SCENES`) if you want to tune it.

## Screenshots

| | |
|---|---|
| ![Title locked](screenshots/title-locked.png) | ![Title unlocked](screenshots/title.png) |
| Title — only Moonlit Verge open | Title — all four scenes cleared, Endless unlocked |
| ![Moonlit Verge](screenshots/gameplay.png) | ![Drowned Orchard](screenshots/scene-drowned-orchard.png) |
| Scene 01 Moonlit Verge | Scene 02 Drowned Orchard — flooded tiles and boulder tell |
| ![Cinder Hollow](screenshots/scene-cinder-hollow.png) | ![Frostbound Spire](screenshots/scene-frostbound-spire.png) |
| Scene 03 Cinder Hollow — scorched tiles | Scene 04 Frostbound Spire — frozen seed cards and ice ponds |
| ![Scene cleared](screenshots/scene-cleared.png) | ![Victory](screenshots/victory.png) |
| Intermediate scene cleared — next scene unlocked | Final victory — Endless Siege unlocked |
| ![Endless](screenshots/endless.png) | ![Game over](screenshots/gameover.png) |
| Endless Siege on Frostbound Spire | Game over — Cinder Hollow, crown remaining |
| ![Field guide](screenshots/guide.png) | ![iPad layout](screenshots/ipad.png) |
| Field Guide with scene, hazard and crown sections | Touch layout at 1024×768 (coarse-pointer styles) |

## Files

| File | Purpose |
|---|---|
| `index.html` | Page shell, title/action bar, manual cards, seven-card Field Guide dialog |
| `styles.css` | Moonlit cabinet, responsive layout, coarse-pointer/touch rules, guide dialog |
| `js/data.js` | Layout, Wardens, Rotlings, four `SCENES` (boss configs, hazards, themes), Endless tuning |
| `js/audio.js` | Synthesized WebAudio SFX + quiet pentatonic ambience (no files) |
| `js/art.js` | Procedural art, per-scene backgrounds, blocked tiles, scorch, frost cards, title scene picker, overlays |
| `js/game.js` | Fixed 60 Hz simulation, scene/save progression, economy, combat, boss, hazards, Endless, input, QA hooks |
| `favicon.svg` | Leaf-and-bloom favicon |
| `screenshots/` | Captured from the live game |

## Technical notes

- **Fixed 60 Hz simulation:** `requestAnimationFrame` renders; the sim steps at 1/60s through an accumulator.
- **No dependencies:** vanilla JS, Canvas 2D, WebAudio, CSS. No images, fonts, audio files or network calls.
- **Scene art:** four 1280×720 backgrounds are built once at init. Drowned Orchard, Cinder Hollow and Frostbound Spire are graded from the base moonlit garden with colour blends, wash gradients, theme fireflies and painted blocked tiles; boss phase colours/names come from each scene.
- **Persistence:** `localStorage['brambleguard.save.v1']` now stores `{ scenesCleared:[bool×4], endlessUnlocked, bestWave, bossWins, muted, selectedScene }`. Older `{endlessUnlocked,bestWave,bossWins,muted}` saves are migrated (legacy Endless trophy ⇒ all four scenes cleared).
- **Accessibility:** native `<dialog>` Field Guide, 46px coarse-pointer targets, visible focus rings, ARIA labels on action buttons and canvas, skip link, reduced-motion CSS. Canvas gameplay is mouse/touch-driven; keyboard shortcuts are optional.

## Tuning quick reference (`js/data.js`)

- `SCENES` — per-scene name, difficulty, star count, accent, start sun, blocked cells, modifier (`water`/`scorch`/`frost`), frost cadence/duration, boss HP, stomp/boulder damage, phase names/colours, phase timings/weights and `addCaps`.
- `PLANTS` / `SEED_ORDER`, `ENEMIES`, `ENDLESS`, `SKY_SUN`, `BOSS` (shared addScale), `TITLE_SCENE_RECTS`, `TITLE_RECTS`, `TITLE_PANEL`.
- `js/game.js` — `startRun(mode, sceneIndex)`, `selectTitleScene`, `defeatBoss`, `advanceFromVictory`, `continueEndlessFromVictory`, `freezeRandomCard`, `updateFrost`, `addScorch`, `isCellBlocked`, `bossSpawnAdds`.

## QA hooks

`window.__bramble` exposes deterministic test helpers: `snapshot()`, `start(mode, sceneIndex)`, `selectScene(i)`, `cycleScene(dir)`, `startSelected()`, `unlockEndless()`, `addSun(n)`, `placePlant(type,row,col)`, `spawnEnemy(type,lane,x)`, `scheduleAbility('stomp'|'boulder')`, `damageBoss(n)`, `winBoss()`, `defeatBoss()`, `advanceVictory()`, `continueEndless()`, `startNextWave()`, `clearWave()`, `damageHearth(n)`, `endRun()`, `freezeCards(n)`, `triggerFrost()`, `scorchCell(row,col,d)`, `simulate(sec)` (fast-forward the simulation), `setStats()`, `setElapsed()`, `setAutoPause(bool)`, `title()`, `retry()`, `togglePause()`, `openGuide()`, `closeGuide()`.

Verified in Chromium via Playwright: locked/unlocked scene picker and notices, arrow/digit/click scene selection, title Start/Endless buttons and keyboard (`Enter`, `E`, `T`), scene progression 1→2→3→4, each intermediate victory and final victory carry-over, blocked tiles in Drowned Orchard and Frostbound Spire, magma vents + scorch block/expiry in Cinder Hollow, frost-lock trigger/selection denial/other-card selection, boss phase transitions, boulder/stomp damage, natural reference-garden defeats of all four crowns, old-save migration, retry/title, Endless waves and frost hazards in Endless, guide open/close/scroll with seven cards, touch events + coarse-pointer layout at 1024×768 and 820×1180, no horizontal overflow; zero console errors.
