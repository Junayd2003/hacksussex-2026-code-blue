# CODE BLUE: team designs (from the "Game Jam Team Ideas" doc)

Source: the team Google Doc, tabs *Chaerim - image*, *Giles - Concept* and *Rheas puzzle games*, read and screenshotted on 5 Dec 2026. Reference images are in `assets/reference/`. They are screenshots, so they are soft, include each sheet's dark background and labels, and are **references, not final sprites** (see "Asset quality" at the end).

Scope of this document: tasks (puzzles), characters, and sprite animations only.

---

## 1. Characters

### 1.1 The Phantom 4 (Giles) — `giles-phantom4-lineup.png`

Crew names (renamed 5 Dec): Rian is now **Reina**, Kai is now **David** and El is now **Lucy** (internal ids `rian`, `kai` and `el` unchanged, so saves carry over).

Four runners in white-and-black armoured medic suits with a blue cross on the helmet and chest, and glowing blue thruster packs on the back. They are the same four crew as the current build, re-dressed:

| Current crew | Phantom 4 look |
|---|---|
| Rian (dark ponytail) | White helmet, ponytail out the back, armour |
| Kai (visor) | White helmet with a blue visor |
| El (silver hair) | White helmet over silver hair, blue headset |
| Mako (beard) | Heavier armour, full beard, belt pouches |

**Open question for the team:** is the Phantom 4 suit the new default look for all four, or a seventh outfit alongside the six existing ones? The doc labels the sprite sheet "our previous character design", which could refer to either the Phantom 4 or Chaerim's earlier board.

### 1.2 Other characters (Giles) — `giles-other-characters.png`

Eight cyberpunk candidates. Six are labelled in Korean:

| Name (Korean label) | English | Look |
|---|---|---|
| — | Neon Skater | Purple ponytail, black suit with cyan neon lines, glowing skates |
| — | Medic Mech | Heavy white armour frame with a blue cross, oxygen tanks, mechanical claws |
| 네온 라이더 | Neon Rider | Blue helmet and riding jacket |
| 사이버 로닌 | Cyber Ronin | Samurai armour, glowing cyan katana |
| 그래피티 해커 | Graffiti Hacker | Hooded jacket, visor, spray paint |
| 드론 조련사 | Drone Tamer | Bearded soldier with a companion drone |
| 크롬 섀도우 | Chrome Shadow | Silver-haired, chrome bodysuit, arm blades |
| 스트릿 비트 | Street Beat | Headphones, speaker backpack, boombox |

Giles's text says Khrome buys characters, so these fit as **unlockable crew** bought with Khrome.

### 1.3 Off-theme variant sheet (Giles) — `giles-variants-offtheme.png`

Ten explorer-style characters (field botanist, mountain rescue, desert nomad, steampunk archivist, deep-sea diver; and "advanced specialist" versions: astronomer, airship medic, ancient stone guardian, desert wanderer, mushroom alchemist). These are fantasy or steampunk, not cyberpunk. **Recommendation:** leave out unless the team wants a themed event.

### 1.4 Chaerim's board (current build art) — `chaerim-*`

The board the current build already uses (`assets/character-board.png`): Rian, Kai, El and Mako portraits; six outfits (Field issue, Night Wraith, Neon Street, Corp Security, Replicant, Retro Pixel); and the four district panoramas.

---

## 2. Sprite animations

### 2.1 Runner frames (Giles) — `giles-phantom4-sprite-sheet.png`

16 labelled frames, mixed across the four characters (the final sheet needs every frame for every character):

| Frame | Game state it covers | Notes |
|---|---|---|
| Idle-A, Idle-B | Main menu, death screen background | 2-frame breathing loop, about 2 fps |
| Run-1 to Run-4 | Running | 4-frame loop; play rate follows speed |
| Crouch-Jump | Jump take-off (anticipation) | 1–2 frames before leaving the ground |
| Jump-Apex | Top of the jump | Hold while vertical speed is near 0 |
| Thruster-A, Thruster-B | Double jump; ground pound | Thruster flame: up for double jump, down for ground pound |
| Landing-Pose | Landing | 2–3 frames, then back to Run |
| Duck-Low | **Slide** | Replaces the current rotated-outfit slide pose |
| Duck-High | Slide start and end | Transition into and out of Duck-Low |
| Action-Ready | Treatment start (med kit) | The runner raises the tool; fits the "pull out med kit" beat before a puzzle |
| Dash-Start, Dash-End | **Dash (D)** | Speed streaks behind; Start on the first 0.1 s, End for the rest |

Frames the sheet does not cover yet, still needed: **hurt** (hit reaction), **death** (falls before the flatline), and **hop out of the ambulance** (spawn).

### 2.2 Chaerim's main animations — `chaerim-animations-skins-gimmicks.png`

Five reference poses for Rian: run (달리기), jump (점프), jetpack flight (제트팩 비행), dash/power-up (대시), item pickup (아이템 획득). The jetpack pose is unused because the jetpack was cut; the pickup pose could play when collecting a boost.

### 2.3 Injured patients (Giles) — `giles-injured-*.png`

Two patients, a woman and a man, sitting injured beside a supply crate with bandages and torn clothes, surrounded by a soft blue glow.

**Heal animation**, 8 frames each:
1. Sitting, in pain (injured idle)
2. Blue particles appear (treatment starts)
3. Glow strengthens; posture straightens
4. Kneeling up
5. Rising
6. Standing, glow fading
7. Standing, smiling
8. Standing, healed

Game mapping: frame 1 is the **injured idle** shown with the red `!` marker. Frames 2–8 play after a successful puzzle (the `patient_healed` animation), then the patient walks off. On a failed or expired patient, hold frame 1 and fade out.

### 2.4 Flying ambulance (Giles) — `giles-flying-ambulance.png`

Black armoured hover-ambulance with a blue star of life, eight frames:

| Frames | Meaning |
|---|---|
| 1 | Hovering, engines idle |
| 2–3 | Thrusters firing downward (descending) |
| 4 | Lower hover with thrusters |
| 5 | Touch-down: strong thrusters with dust clouds |
| 6–8 | Departure: horizontal boost trail, shrinking into the distance |

**Spawn sequence** (start of every run; respawn only if respawning is added):
1. Ambulance flies in from the top right (frame 1), about 0.6 s.
2. Descends with thrusters (frames 2–4), about 0.5 s.
3. Touches down with dust (frame 5), about 0.3 s.
4. Runner hops out (needs a hop-out frame), about 0.4 s.
5. Ambulance boosts away to the right (frames 6–8), about 0.6 s, as the run starts.

Total about 2.4 s; inputs locked until the runner lands. Reduce motion: skip to step 5.

---

## 3. Tasks (treatment puzzles, Rhea)

Rhea designed six puzzles. Two match puzzles already in the build; four are new.

| # | Puzzle | Time | In build? | How it plays | Input (WASD + Space) |
|---|---|---|---|---|---|
| 1 | Blood Flow Control | 20 s | **Built (5 Dec)** | Three organs (Brain, Heart, Lungs) show a flow %; a central pump feeds them. Adjust each valve with − / + until it reaches its required flow. Correct organs turn green. | W/S choose valve, A/D −/+ (or click) |
| 2 | Neural Maze | 25 s | **Built (5 Dec)** | 9×9 grid with blocked cells. Move the cyan signal from the start to the green exit. A move counter shows steps. | WASD move |
| 3 | Implant Energy Balance | 30 s | **Built (5 Dec)** | Four modules (Neural Core, Heart Implant, Motor System, Sensory Chip) with batteries and targets; total stays 120 EU. Click a source, then a target, to move 10 EU. Win when all four are green (Overloaded / Low energy / Stable labels). | WASD choose module, Space select source then target |
| 4 | Power Reroute | 25 s | **Updated to 4×4, 25 s (5 Dec)** | **4×4** grid of pipe tiles; rotate tiles 90° clockwise to connect POWER IN (top left) to MED-KIT OUT (bottom right). Powered tiles glow green. | WASD move cursor, Space rotate |
| 5 | Pulse Match | 20 s | **Updated to 20 s (5 Dec)** | Heart monitor with a moving line; press Space in the green band for 3 beats in a row; 2 misses fail. Rhea's mock-up adds a LIGHT / HEAVY (BPM) toggle and a "Start treatment" button. | Space |
| 6 | Neural Signal Repair | 25 s (chosen) | **Built (5 Dec)** | A healthy wave (blue, solid) and a damaged wave (pink, dashed). Three sliders (amplitude, frequency, phase) move the pink wave until it lines up with the blue one. | W/S choose slider, A/D adjust |

Differences to resolve with the build: Power Reroute grows from 3×3 to 4×4 and from 18 s to 25 s; Pulse Match goes from 10 s to 20 s. **Suggested build order** for the new ones: Neural Maze (simplest), Blood Flow Control, Neural Signal Repair, Implant Energy Balance.

### 3.1 In-run gimmicks (Chaerim, later)

Chaerim's board also sketches small puzzle beats during the run itself: a switch that opens a door or moves a platform, a colour/order pattern lock, pushing a box to open a path, and a quick hack (short input or timing). These fit as environmental puzzles; park them until the treatment puzzles are done.

---

## 4. Other design notes (Giles)

- **Khrome coin** (`giles-khrome-coin.jpg`): gold coin with a neon "K" and circuit rim. Matches the build's coin.
- **Gameplay mock-up** (`giles-gameplay-mockup.jpg`): HUD with green hearts, DIST and KROME counters; a patient sitting on the street with a "25s" timer tag above them.
- **Krome Marketplace**: after Game Over, spend Khrome on permanent upgrades (+5 s puzzle time, a 4th heart, a coin magnet).

---

## 5. Build plan (one small step at a time)

1. **Get original sprite files** from Giles: Phantom 4 frames per character, injured heal frames, ambulance frames, as transparent PNGs. Screenshots are too soft to ship. *Status (5 Dec): a teammate is drawing more character sprites; wait for them before building step 2, so the frame list matches the final art.*
2. **Frame-based sprite system**: load a sheet plus a frame list (JSON), and play named animations per runner state (run, jump, apex, land, slide, dash, thruster, action-ready, hurt, death).
3. **Patients**: injured idle with the `!` marker; heal animation after a save.
4. **Ambulance spawn** at run start.
5. **New puzzles**, one per step: Neural Maze, Blood Flow Control, Neural Signal Repair, Implant Energy Balance; then resize Power Reroute and Pulse Match.
6. **Unlockable characters** from the "other characters" set, bought with Khrome.

## Asset quality

The references were captured from the Google Doc in Chrome because the doc is too large to export through the Drive API. They are the doc's displayed size, zoomed, so they are blurry, include backgrounds and labels, and mix characters across frames. They are good enough to plan from and to use as temporary placeholders, not for the final game. Three puzzle mock-ups (Power Reroute, Pulse Match, Neural Signal Repair) were viewed but not saved; their details are in section 3.

---

## 6. Rules for abilities and world effects (decided 5 Dec)

- **World effects lock character abilities.** While any world effect is active, no character ability can be used. Current world effects: the ×2 boost and the red and blue net door events. Any new world effect must be added to `worldEffectActive` in `core.js`.
- **Every character ability checks `abilitiesLocked`.** That covers dash today and every future character-specific ability (for example ones tied to the new crew members).
- **Basic movement is not an ability.** Jump, double jump, slide and ground pound stay available during world effects.
- The HUD dash icon greys out and is struck through while abilities are locked.
- **No power-ups around net doors (5–6 Dec).** From the moment a red or blue door appears, through its timed event, no boost (or any future power-up) spawns, and any boost on the road is removed when the door appears. Every power-up spawn must check `powerupsAllowed` in `core.js`.
- **Mistakes (6 Dec).** Only Neural Maze (wall bump) and Pulse Match (missed beat) react to mistakes: 1 s off the treatment timer, a "-1 s" pop, a shake, a red patient flinch and a buzz. Power Reroute, Vein Connect, Energy Balance and Blood Flow have no mistake effects or time damage at all.
- **Net doors by distance (6 Dec).** Blue about every 600 m (each gap random, 500-700 m); red about every 1,000 m (each gap random, 850-1,150 m). Red goes first if both are due, and the other then waits at least 200 m; a door due during an event appears when it ends. During its slow-down a beige spacebar prompt (orange down arrow, pressing itself) sits above the runner; a miss crosses it out with a red X, greys it, and it fades as the slow-down ends.
- **Maps are random every run (6 Dec).** The level generator uses the run's random source: pattern order, platform heights and widths, gaps, low cables and coin rows all vary. The tutorial and tests use fixed seeds, so they stay repeatable.
- **Critical saves heal (5 Dec).** Saving a critical patient always gives 1 heart back (up to 5). Light saves keep the random chance.
- **Treatment timers shortened (5 Dec):** Pulse Match 12 s, Power Reroute 15 s, Vein Connect 15 s (critical 6x6: 22 s), Neural Maze 8 s, Blood Flow 12 s, Energy Balance 18 s. The decoder upgrade still adds 1.5 s per level. These replace the times in the section 3 table.
- **Patients never spawn on an obstacle (5 Dec).** A street patient's spawn shifts right until the ground is clear.

## 7. Sprite delivery (v2.4.0, 5 Dec)

Ported from the team's v2.4.0 zip: `runner.js` (jointed runner rig: run, dash and slide poses), `assets/responders.png`, `assets/response-armour.png` (white response armour, now the default outfit) and `assets/patient-care.png` (technician and courier: injured, looking up, rising, waving). The rest of v2.4.0 was not merged, because it reverts decisions made since (finish line, Space to jump, arrow-key pace, X dash, E interact).

## 8. Market prices (agreed 5 Dec; raised to 3x on 6 Dec)

Raised on 6 Dec: after the speed-ups and net doors, runs earn far more (151 K average in the logged runs, and single runs of 900 K+ with net doors). Prices now assume about 300 K per run, keeping the same run counts as the original plan.

Based on the team's playtest wallet: 102 runs, 11,138 Khrome, about 109 K per run on average (152 K for real runs of 25 K or more). New players are planned at about 100 K per run. Maps are the long grind (only four of them); outfits are the shorter one. Outfits are cosmetic and bought per crew member (Night Wraith for Rian does not unlock it for Kai), so the full wardrobe is 4,200 x 4 = 16,800. The Market has two tabs, Districts and Outfits, and Outfits has a tab per crew member.

| Maps | Price | Runs at ~100 K |
|---|---|---|
| 01 Rainline 07 | Free | 0 |
| 02 Kitsune Express | 4,500 | ~15 |
| 03 Jade Spillway | 9,000 | ~30 |
| 04 Solstice Arena | 15,000 | ~50 |

| Outfits | Price | Runs at ~100 K |
|---|---|---|
| Field issue (white armour, default) | Free | 0 |
| Neon Street | 900 | ~3 |
| Night Wraith | 1,800 | ~6 |
| Corp Security | 2,700 | ~9 |
| Replicant | 3,000 | ~10 |
| Retro Pixel | 4,200 | ~14 |

Totals: maps 28,500, outfits 12,600 per crew member (50,400 for the whole crew).

## 9. Parked ideas (noted, not to build yet)

- **District-specific boosters and powers (5 Dec):** each map could have its own unique boosters or powers, so unlocking a district changes how a run plays, not just how it looks. Not designed yet. When designed, they must follow the world-effect rule in section 6 (anything that counts as a world effect goes in `worldEffectActive`, and character abilities check `abilitiesLocked`).

## 10. Special abilities (framework built 6 Dec; effects and prices still to design)

- One ability per district (Rainline, Kitsune, Jade, Solstice).
- **Unlock:** run that district **5 times** (tutorial runs don't count); then it can be bought in the Market's **Abilities** tab.
- **Use:** once bought it works **in every district**. **One equipped at a time** (Equip in the Market). Fired with **E**, then recharges on its own cooldown (shown by the round purple E icon next to dash on the HUD).
- Follows the abilities rule in section 6: locked during boosts and net events (`abilitiesLocked`).
- **Placeholders:** each ability currently does nothing besides its cooldown (12 s), and costs 3,000 Khrome. Names are "<District> ability". To design next: each ability's effect, cooldown and price.
