# CODE BLUE game features

This guide describes the playable browser build. The [README](../README.md) includes launch instructions, screenshots and a quick control reference.

## From the lobby to the street

Choose a district, crew member, outfit and optional special ability, then select **Run**. The helicarrier drops the medic onto the street. The course generates ahead of the runner and continues until the last heart is lost or the player ends the shift from the pause menu. Distance is the score. The run begins at about 65 km/h, reaches 85 km/h after two minutes of running and approaches 100 km/h after ten minutes.

The optional tutorial teaches jump, double jump, slide, ground pound, street drop, dash and a patient rescue on a staged route. It disables damage, currency earnings, random patients, boosts and net doors. Completing the tutorial leads into a live shift. Tutorial runs do not count toward district ability unlocks.

## Districts and crew

| District | City | Unlock price | What changes on the course |
|---|---|---:|---|
| Rainline 07 | Neon Old Town | Free | Cables, drones and turrets between rooftops |
| Kitsune Express | Neo Kyoto | 4,500 Khrome | Timed gates, traffic, drones and turrets |
| Jade Spillway | Chongqing Canals | 9,000 Khrome | Moving presses alongside traffic, gates and mounted threats |
| Solstice Arena | Orbital Broadcast Arena | 15,000 Khrome | Fragile platforms mixed with presses, gates, traffic and shooters |

Each district has its own panorama, foreground palette and looping score. Each new shift generates a fresh layout. The runner can stay on the street or use platforms to reach coins and rooftop patients.

Reina, David, Lucy and Mako are available from the beginning and share movement and treatment stats. Outfits are bought for individual crew members. Field Issue is free. Neon Street costs 900, Night Wraith 1,800, Corp Security 2,700, Replicant 3,000 and Retro Pixel 4,200 Khrome. A bought outfit can be re-equipped at any time in the lobby.

## Movement, damage and boosts

| Action | Behaviour |
|---|---|
| Jump and double jump | W or ↑ jumps. Hold for height and press again in mid-air for the second jump. |
| Slide | Hold S or ↓ on the street for up to three seconds. The runner lowers their hitbox and slows down. Releasing, jumping or dashing ends the slide. |
| Drop and ground pound | Down on a platform drops through it. Down in mid-air accelerates the descent. Double-tap down within 0.3 seconds to drop through intervening platforms to street level. |
| Dash | D, → or the D circle triggers a short forward dodge. It recharges in two seconds of running time, including during slow motion. |
| Winged lightning pickup | Doubles running speed and protects against impacts for five seconds at base level. Extra coins form a street-level line. The boost gauge shows the remaining time. |

Boosts are scheduled at intervals of 15–20 seconds of running when the street is clear. A waiting net door or active net trial suppresses new boosts. Both dash and the equipped ability lock during a boost or net trial. Jumping, sliding and dropping remain available.

A shift starts with three hearts. An unprotected collision costs one heart, slows the runner for one second and grants two seconds of impact protection. Missing a patient also costs a heart. The flatline screen shows time, distance, Khrome and rescues, with options to replay or return to base. A new distance record gets its own presentation.

## Interface colours and selection

Lobby cards, dropdowns, market tabs, crew and outfit selectors, loadout controls, settings, pause actions and treatment controls share the title’s glass finish. Idle controls have a dim rim with a narrow reflection. Hover, keyboard focus and the active tab or puzzle control light the rim blue. Keyboard focus has an additional outline. Equipped items, purchases and stabilised targets use a small green pixel tick beside their status. In the lobby, the crew header and keyboard icon catch pink light, and the ability header catches blue. Dialogs, the controls dropdown and the HUD stats panel pick up both colours along the glass. Red marks danger and failed actions.

Green marks treatment targets and confirmed matches. Pulse Match uses a dashed green timing band. In Power Reroute, the input is cyan and the output label and final tile have dashed green outlines. Powered conductors turn green, and the final tile gains a solid rim when powered. In Neural Maze, a softly lit green square with a check marks the exit. Blood Flow shows each required percentage in green, with a dashed target badge that becomes solid and gains a tick when the large flow reading matches. Energy Balance marks the required charge with a green dashed line and target value. The battery fills green at the correct level. Vein Connect keeps its distinct colours and medical symbols for each pair. The same controls and cues appear in English and Korean.

## Blue and Red Net

When a door comes within reach at street level, time slows for up to one second and a lit Space key appears above the runner. Press Space while the runner is inside the doorway’s interaction area to enter. The same hitbox controls the key, the door highlight and the input. If the runner is still inside when normal speed returns, the key stays active.

Passing the far edge or jumping above the doorway without pressing Space immediately locks that door. The street freezes for 0.4 seconds as a red X appears over the key and fades. Space cannot enter the missed door during the freeze or after play resumes, even if the runner lands back in range. Each new door offers a fresh attempt.

Entering either colour starts a 15-second trial. A single popup shows the dimension name, Khrome multiplier and speed increase for the first three seconds of trial time. It then clears for the rest of the trial. Opening the pause menu also freezes an in-progress miss animation or trial timer.

| Door | Usual spacing | Speed | Khrome | Hearts |
|---|---|---:|---:|---|
| Blue Net | 500–700 m between scheduled blue doors | ×1.25 | ×1.5 | Keep current hearts |
| Red Net | 850–1,150 m between scheduled red doors | ×1.5 | ×3 | Enter with one heart. On surviving the trial, recover the prior count plus extra hearts earned, up to five. |

The game spaces doors apart and defers them during boosts. Fractional Khrome carries into later net awards so two one-Khrome pickups in Blue Net pay three in total. Both dimensions add a light colour tint, grid and digital streaks while keeping platforms, hazards and pickups visible.

## Special abilities and HUD

Starting five regular runs in a district makes its ability available to buy for 3,000 Khrome. Select one owned ability in the lobby. It travels with the runner to any district. Use E or click the equipped ability's circle to activate it.

| Ability | Effect | Cooldown | Recovery cue |
|---|---|---:|---|
| Overclock | For five seconds, maintain running speed while threats slow, obstacle groups spread out and extra street coins appear | 25 s | Blue |
| Ronin Guard | A katana parries incoming impacts for five seconds | 25 s | Pink |
| Singularity Jump | Travels 350 m through a portal and grants one second of protection on exit | 30 s | Violet |
| Scrap Bomb | Shatters platforms and obstacles, clears shots and holds new obstacles and platforms for five seconds | 45 s | Red |

Overclock keeps your normal distance, stride, jumps and dash. Weather, moving hazards, turret warnings, projectiles and moving platforms run at 35% speed. Secondary barriers already ahead dim and become passable as soon as Overclock starts. Newly generated obstacle groups start 20% farther apart and omit that extra street barrier. Extra coins appear along the street about 180 pixels ahead, with one placement opportunity every 52 pixels travelled. A spot is skipped if a coin is already close or a hazard occupies it. You can collect them during the five-second effect. Opening the pause menu or treating a patient holds the ability timer.

The top-left pause circle sits beside a stats panel showing Khrome, hearts, rescues and speed. Dash and special ability have separate round buttons outside the panel. A shade shows remaining cooldown, and world effects visibly lock both controls. The special control appears when an ability is equipped. A coloured ring and **Ability ready** label mark the first usable moment after each recharge. The dash double chevron and its circular rim are yellow. After its two-second cooldown, an electric-blue flash spreads across the button and out through a ring, accompanied by a blue **Dash ready** label. If the runner is stunned or a world effect is still locking dash, the cue waits until dash is usable. Reduced motion keeps the label and steady ready state.

Click pause or press P or Esc to open the pause menu. The same corner control remains sharp above the blurred game, displays a play triangle and resumes the previous activity when clicked. The pause menu also links to controls, settings and ending the run. Leaving the window pauses active running or treatment. A gamepad supports jump (A), dash (X), interact (B), down on the D-pad and pause (Start).

## Patient care and rewards

Street and rooftop patients are marked before contact. Reaching a patient at their height starts treatment automatically. The first encounter with a puzzle explains it before its timer begins. During active treatment the street and the patient’s countdown freeze. The puzzle has its own timer.

Street, rooftop and incident patients share seven treatments. In each round, the game chooses at random from the types you have yet to start. Each type appears once per completed round. The first treatment in the next round differs from the last one you played. A patient you pass does not spend a slot. Retrying the same patient keeps their treatment and counts only once. Your save carries this rotation across runs, district changes and page reloads. The tutorial has its own draw.

| Treatment | What the player does | Base time |
|---|---|---:|
| Pulse Match | Hit Space or the beat button in the green zone three times. Light patients allow progress across misses as the zone narrows. Critical patients need three consecutive hits. | 12 s |
| Power Reroute | Rotate tiles to complete a powered path on a 4×4 board. | 15 s |
| Vein Connect | Draw paths between matching endpoints and cover the board without crossing. Drag or hold Space and steer. Light boards are 5×5 with three vessels. Critical boards are 6×6 with four. | 15 s light, 22 s critical |
| Neural Maze | Steer the signal through open cells to the exit. Hitting a wall costs a second. | 8 s |
| Blood Flow Control | Select an organ and adjust its valve to meet the displayed demand. | 12 s |
| Neural Signal Repair | Adjust amplitude, frequency and phase with W/S and A/D, the arrow keys or the on-screen controls. Align the dashed pink waveform with the solid blue reference. | 15 s |
| Implant Energy Balance | Select a source and destination to transfer 10 EU at a time. Match all four targets while conserving the 120 EU total. | 18 s |

Completing a patient puzzle displays a small dark-green badge over the solved board. Its lime outline and glowing “Stabilised ✓” label sit above the Khrome reward and any heart gained.

Each coin pays one Khrome before multipliers. A light rescue awards five, a critical rescue awards 15, and a rooftop rescue adds five. Success grants one second of impact protection. A critical rescue restores one heart when below three. A light rescue can grant a bonus heart up to a maximum of five. A failed treatment reduces the patient's remaining time to 70% and allows a manual Space retry while eligible. An expired or missed patient costs one life.

Four gear settings have levels 0–3. Field supplies raises the light-rescue heart chance from 12% by seven percentage points per level. Pulse stabiliser widens the beat window. Overdrive cell adds 0.55 seconds of boost per level. Triage timer adds 1.5 seconds to each treatment per level.

## Music, effects and settings

Open **Settings → Creators** from the lobby or pause menu to see the roles of Junayd Ismail, Chaerim Kwak, Rhea and Giles Aguguesi. The names appear in the same order in English and Korean, with each role described in the selected language. The [README](../README.md#creators) carries the same credits. The music credits appear directly below the team.

The lobby and four districts loop five instrumental dark techno tracks from DavidKBD’s *Code Injection*. The lobby plays *Ghost Steps*. Rainline 07 uses *Underbeat*, Kitsune Express uses *Behind the Darkness*, Jade Spillway uses *Into the Code Abyss*, and Solstice Arena uses *Electric Inferno*. The English and Korean music credits name DavidKBD as the composer and Naitsel for the track titles. They link to the original pack and its CC BY 4.0 licence. Treatment keeps the district track. Boost increases playback speed slightly. A regular pause holds the music, and returning to base restores the lobby theme. Click or press a key to enable browser audio.

The game plays 44 bundled WAV effects. Effects cover movement, pickups, weapons and hazards, doors, triage instruments, patient outcomes and menu feedback. Settings provides separate music and effects sliders, initially 60/100 and 15/100, plus a breakdown of individual cue levels. The speaker control mutes both. The interface supports English and Korean, fullscreen, keyboard menu navigation and the system reduced-motion preference. See the [audio inventory and music credits](../SFX.md).

## Saves and playtesting

A first visit to the regular localhost address starts with 0 Khrome, no purchased items, level-zero gear and no special ability equipped. Rainline 07 and the crew’s base outfits are available from the start.

Regular play uses a browser profile and a server wallet under `.players/`. Earnings and purchases use the wallet associated with that browser and address. Pending transactions can retry after reconnecting. Purchases use the server's price list. The browser also saves crew, loadout, district progress and preferences.

By default a new server boot starts a fresh regular session while retaining language, motion and sound preferences. Regular play also resets the displayed best distance when the game page loads. To keep the wallet and progression across server restarts, launch with `CODE_BLUE_KEEP_PROGRESS=1 npm start`. Opening `index.html` directly uses browser storage. The team playtest uses its own browser save, unlocks maps, outfits and abilities, and bypasses the regular wallet. It only works through the local server with the team's private key (`.playtest-key` file or `CODE_BLUE_PLAYTEST_KEY`, never committed): the server prints the `?playtest=<key>` link at startup. Without the key, or when opening `index.html` directly, the playtest stays locked.

## Verification and maintenance

Run `npm test` for the rules, economy, wallet and mechanics checks. For browser integration, start the game and a separate Chrome test profile with remote debugging on localhost port 9223, then run `node tests/browser.cjs`. Set `CODE_BLUE_TEST_URL` or `CODE_BLUE_TEST_CHROME` when using different local ports. The browser suite checks that first-time regular players receive the starter loadout even after using the unlocked demo in the same browser. It also exercises music playback, purchases, mobile input, menu selection and focus, both net popups and miss lockouts, recharge feedback, pause/resume and treatment. It follows a scheduled Neural Signal Repair patient from the controls prompt through a completed rescue.

For every gameplay change, update this guide and verify the affected behaviour before committing and pushing. Refresh the README screenshots when the screens they illustrate change.
