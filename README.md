# CODE BLUE: Trauma Run

An endless rescue runner set in four cyberpunk districts. You play a street medic. Dodge traffic, collect Khrome, and reach patients in time to treat them. Lose your last heart and the shift ends.

![The lobby overlooking Rainline 07, with the crew, district selector and Run button](docs/images/lobby.jpg)

## Gameplay video

[![Watch the CODE BLUE gameplay video on YouTube](https://img.youtube.com/vi/QcQWYpVNvlE/hqdefault.jpg)](https://www.youtube.com/watch?v=QcQWYpVNvlE)

[Watch the gameplay video on YouTube](https://www.youtube.com/watch?v=QcQWYpVNvlE)

## Play locally

With [Node.js](https://nodejs.org/) installed, open a terminal in the game folder and run the following command.

```sh
npm start
```

Choose a version once the server starts.

- [Regular game](http://127.0.0.1:4173/) — New players start in Rainline 07 with **0 Khrome**, base outfits, level-zero gear and no special abilities. Choose **Tutorial** to learn the controls or **Run** to start a shift.
- Team demo (creators only) — Every district, outfit and special ability is unlocked. It needs the team's private playtest key, which is not in this repository. Put the key in a `.playtest-key` file in the game folder (or set `CODE_BLUE_PLAYTEST_KEY`) and the server prints the demo link when it starts. The demo has its own save. Its Khrome, purchases and loadout stay separate from regular play.

Regular play starts fresh on each server launch by default. Press **Ctrl+C** to stop the server.

## How to play

| Input | Action |
|---|---|
| W or ↑ | Jump. Press again in the air to double-jump. |
| S or ↓ | Slide on the street, drop from a platform, or ground-pound in the air. Double-tap to drop straight to the street. |
| D or → | Dash. The round D button also works. |
| E | Use your equipped special ability, or click its round E button. |
| Space | Enter a nearby net door or retry a patient. |
| P or Esc | Pause. Click the play icon in the same corner to resume. |

A net door temporarily changes the run. Blue gives **×1.5 Khrome** and **25% more speed**. Red gives **×3 Khrome** and **50% more speed**, with one heart for the trial.

![The runner entering Blue Net with its Khrome multiplier and speed bonus visible](docs/images/blue-net.jpg)

Reach a patient at their height to start treatment. The road stops while you solve a timed puzzle. Each round includes seven different treatments. Match three beats in the green zone in Pulse Match, or tune a waveform in Neural Signal Repair. A successful rescue earns Khrome to spend on districts, outfits, and special abilities.

![Pulse Match showing a patient, ECG trace, timing zone and Match Beat button](docs/images/triage.jpg)

See the [game feature guide](docs/FEATURES.md) for the full rules, unlocks, save options and test commands.

## Creators

- **Junayd Ismail** — Led the team, shaped the game concept and mechanics, and managed the codebase and GitHub repository.
- **Chaerim Kwak** — Developed the business concept, designed the pages and sound, and managed the product.
- **Rhea** — Developed the treatment minigames.
- **Giles Aguguesi** — Designed characters, the user interface and puzzles.

## Music

The menu and four districts use five tracks from *Code Injection Dark Techno Music Pack* by **DavidKBD**. **Naitsel** named the tracks. The game uses MP3 conversions of the original loops. [Music source](https://davidkbd.itch.io/code-injection-dark-techno-music-pack) · [CC BY 4.0 licence](https://creativecommons.org/licenses/by/4.0/) · [Track list by scene](SFX.md#score)
