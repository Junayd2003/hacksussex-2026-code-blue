# CODE BLUE: Neon Run

**CODE BLUE: Neon Run** is a neon-themed automatic runner built with HTML, CSS, JavaScript and Canvas 2D. Players race through futuristic cities, collect Khrome, rescue injured people and complete medical mini-games along the way.

The game features four unique cities, four playable characters, six outfits, equipment upgrades, collectible boosts, medical rescue challenges and a persistent personal wallet system.

**Language:** English (default), with Korean available as an optional language. Players can switch languages at any time using the language button.

## Getting Started

**Team playtest** — download the game ZIP from the [private tester release](https://github.com/Junayd2003/hacksussex-2026-code-blue/releases/tag/team-playtest-20261206), extract it, then open `PLAYTEST.html` in Chrome. All districts and outfits are available. No installation is required.

Run `node server.cjs` from the project folder and visit:

[http://127.0.0.1:4173/](http://127.0.0.1:4173/)

For the **all-unlocked playtest**, open [http://127.0.0.1:4173/?playtest=1](http://127.0.0.1:4173/?playtest=1). All four districts and all six outfits for each crew member are available immediately. Test selections, progress and Khrome are saved separately in this browser. For a static build, append `?playtest=1` to the game URL.

No additional packages need to be installed.

To play without a server, keep the assets and scripts in the same folder structure and open `index.html` directly in Chrome.

## Gameplay

In regular play, all four crew members are available from the start. Rainline and the base outfit are free. Other districts and each crew member’s additional outfits can be unlocked with Khrome in the market.

Once deployed, your character automatically runs to the right without requiring input. After crossing the finish line, you can retry the stage or proceed to the next city from the results screen.

Each stage consists of three sections. Your current position is displayed by the progress indicator on the right side of the screen.

### Stages

| Stage | Distance | Route |
|---|---:|---|
| Rainline 07 | 3.0 km | Night Market → Elevated Loop Line → Eastern Rescue Port |
| Kitsune Express Line | 3.2 km | Torii Street → Maglev Line → Fox Station |
| Jade Canal | 3.4 km | Lantern Wharf → Jade Floodgate → Upper Landing |
| Solstice Arena | 3.6 km | Qualifying Gate → Central Grandstand → Dusk Exit |

### Khrome and Rewards

- Collect gold K coins found on roads and rooftops to immediately earn 1 Khrome each.
- Rescuing a lightly injured person rewards 5 Khrome.
- Rescuing a seriously injured person rewards 15 Khrome.
- Rescuing a person on a raised platform grants an additional 5 Khrome.
- Optional supply rooms reward 35 Khrome.

### Boost

Collect winged lightning bolt icons to immediately double your current running speed and become invulnerable to collisions.

- Base duration: 4.5 seconds.
- Each equipment level adds 0.55 seconds.
- The remaining duration and boost gauge are displayed on screen.
- Collecting another lightning bolt while boosted refreshes the duration.

### Medical Treatment

When you come into contact with a patient displaying an exclamation mark at the same height, a treatment puzzle opens.

During treatment:

- The background, hazards and boosts are paused.
- The patient's timer and the puzzle timer continue running.
- Successfully completing the puzzle returns you to automatic running.
- Failure reduces the patient's remaining time by 30%.
- After passing a patient, you have a short window to retry using E.

### Lives

You start with three lives.

- Being hit by a projectile costs one life.
- Allowing a seriously injured patient's distress signal to expire costs one life.
- Ordinary obstacles temporarily slow you down.
- Rescuing patients can randomly grant an extra life.
- You can hold a maximum of five lives.

## Controls

| Action | Keyboard | Standard Gamepad / Touch |
|---|---|---|
| Dash | D (2-second cooldown) | X |
| Slide / Dive | S while on the ground (up to 3 seconds); S in the air | Down arrow |
| Jump | W. Press again mid-air for a double jump | A |
| Drop down from a platform | S while on a platform | Down arrow |
| Interact | Space (supply room / retry) | B |
| Supply room or treatment retry | E or Enter | B / Interact |
| Match the pulse | Press Space or Enter three times in the green zone | A / Match Pulse |
| Connect circuits / Remember signals | Tiles 1–9 or signals 1–4 | Directional arrows + A / Tap tiles |
| Connect blood vessels | Use directional arrows to select cells, then Enter to connect matching symbols. All 25 cells must be used. | Directional arrows + A / Drag |
| Pause | P or Esc | Start / Ⅱ |

If you leave the game window, both gameplay and puzzle timers are paused.

Use the musical note button to toggle background music and sound effects.

## Personal Wallet and Saving

When you first open the game through the local server, a personal player wallet is automatically created for that browser.

- A wallet access key is stored in your browser.
- The server stores each wallet's accumulated balance in the project's private `.players/` directory.
- Your balance carries over when you return using the same browser and address.
- A separate wallet is created for each different browser profile.
- Balances from previous builds are migrated into Khrome once, the first time you launch the new build.
- If you close the game during gameplay, coins already earned are retained.
- Any pending earnings that have not yet been transmitted are resent when the connection is restored.
- No Khrome is deducted when selecting courses, characters, outfits or equipment.

If you open `index.html` directly, gameplay and earnings records are stored locally in that browser.

To continue using your personal wallet, launch the game through the server at the same address. This build does not support logging in or transferring wallets between different devices.

## Development and Testing

Run the automated tests with:

```bash
node --test tests/core.test.cjs
```

These tests verify:

- Automatic running.
- Contact-based medical treatment.
- Completion of all stages.
- Coin collection.
- Boost functionality.
- Wallet-specific earnings.
- Earnings retransmission.
- Save-data compatibility.

### Browser Testing

To run browser validation, start the local server and a test Chrome instance with debugging enabled on port 9223.

Then run:

```bash
node tests/browser.cjs
```

Browser testing uses a separate context from the actual player.

### Project Structure

| File | Responsibility |
|---|---|
| `course.js` | Zone, platform and item placement |
| `core.js` | Movement, medical treatment and stage completion |
| `game.js` | User interface and game logic integration |
| `locale.js` | English and optional Korean translations |
| `scene.js` | Character and street rendering |

Character faces, outfits and coin textures used in the game are sampled from the character board and original Khrome assets provided by the user.
