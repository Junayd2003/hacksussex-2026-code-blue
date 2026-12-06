# CODE BLUE: Trauma Run

An endless rescue runner set in four cyberpunk districts. You play a street medic. Dodge traffic, collect Khrome, and reach patients in time to treat them. Lose your last heart and the shift ends.

![The lobby overlooking Rainline 07, with the crew, district selector and Run button](docs/images/lobby.jpg)

## Play locally

With [Node.js](https://nodejs.org/) installed, open a terminal in the game folder and run the following command.

```sh
npm start
```

Open [the game on localhost](http://127.0.0.1:4173/). Select **Tutorial** to learn the controls or **Run** to start a shift. The game has no package dependencies. Press **Ctrl+C** in the terminal to stop the server.

To try every district, outfit, and ability, open the [unlocked playtest](http://127.0.0.1:4173/?playtest=1). It uses a separate save. Regular play starts fresh on each server launch by default.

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

Reach a patient at their height to start treatment. The road stops while you solve a timed puzzle. In Pulse Match, land three beats in the green zone. A successful rescue earns Khrome to spend on districts, outfits, and special abilities.

![Pulse Match showing a patient, ECG trace, timing zone and Match Beat button](docs/images/triage.jpg)

See the [game feature guide](docs/FEATURES.md) for the full rules, unlocks, save options and test commands. District music by **Koichi Morita (MaouDamashii / 魔王魂)**. The lobby theme, *Carry the Dawn — Vigil*, uses VSCO 2 Community Edition recordings by Sam Gossner and Simon Dalzell. [Track list and music credits](SFX.md#score)
