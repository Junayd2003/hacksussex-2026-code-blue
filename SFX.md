# CODE BLUE: sound effects guide

This is for whoever is making the SFX and music. Every sound in the game today is a **placeholder bleep**. Each one is generated in code, one line per game event. Your job is to replace those bleeps with real audio. This guide lists every sound cue, where it fires and how to hook up a file.

## 1. Running the game

You need Node.js (any recent version). There's nothing to install.

```
git clone https://github.com/Junayd2003/hacksussex-2026-code-blue.git
cd hacksussex-2026-code-blue
node server.cjs
```

Open http://127.0.0.1:4173 in your browser. Run `npm test` before you push, to check nothing broke.

## 2. Sound is off by default (read this first)

New players start **muted** (`muted: true` in `freshProfile()` in `core.js`). The Settings screen's Sound button is a disabled **"Coming soon"** placeholder, so you won't hear anything until you switch it on.

To hear sounds while you work, open the browser console on the game page and run this, then reload:

```js
const k='neon-drift.save.v1'; const p=JSON.parse(localStorage.getItem(k)||'{}'); p.muted=false; localStorage.setItem(k,JSON.stringify(p));
```

(`neon-drift.save.v1` is the save key, `KEY` in `core.js`.) The browser only allows audio after a click or key press, so sound starts when you press Start (`unlockAudio()` in `game.js`).

A real **Sound on/off** button (and maybe a volume slider) still needs adding to Settings. The handler already exists: `act==='sound'` in `game.js` toggles `profile.muted`. Only the button is missing.

## 3. How sound works now

Everything goes through one function near the top of `game.js`:

```js
function beep(freq, length=.11, shape='triangle', volume=.045)
```

It plays a short tone with the Web Audio API (`AudioContext`). It does nothing when muted or before audio is unlocked. Game events reach `event(key)` in `game.js`, a `switch` on the event name, and most cases call `beep(...)`.

## 4. Every sound cue

Line numbers are approximate; search for the event name in quotes.

### In a run

| Event (`case '...'` in `game.js`) | When it fires | Placeholder now |
|---|---|---|
| run start | Start pressed (in `start()`) | 330 Hz blip |
| `jump` | Jump and double jump | soft 245 Hz sine |
| `dash` | Dash (D / →) | 130 Hz sawtooth |
| `coin` | Khrome coin collected (very frequent, keep it short and quiet) | high 1175 Hz sine tick |
| `boost` | Boost pickup (×2 speed) | two-tone rising sawtooth + triangle |
| `warning` | Drone about to fire | 440 Hz square tick |
| `shot` | Drone fires | low 94 Hz sawtooth |
| `stagger`, `shotHit`, `incident` | Hit by an obstacle or a shot (lose a heart) | low 100 Hz thud |
| `netRun` | Red or blue net door entered (15 s event starts) | 520 Hz sawtooth |
| `netRunEnd` | Net door event ends | 300 Hz blip |
| `puzzle` | A treatment puzzle opens | 460 Hz blip |
| `lost` | Flatline (game over) | low 120 Hz tone |
| flatline strike | The crack across FLATLINED, about 2.2 s after death (in `deathFx()`) | 70 Hz sawtooth crunch |

### In puzzles

| Event | When it fires | Placeholder now |
|---|---|---|
| `beat` | Correct hit (pulse beat, correct step) | 600 Hz blip |
| `turn` | Neutral move (tile rotated, valve or energy moved) | 320 Hz blip |
| `miss` | Pulse beat missed | 175 Hz blip |
| `step` | Neural Maze: signal moves one cell | very short 360 Hz tick |
| `bump` | Neural Maze: signal hits a wall | 110 Hz square tick |
| `healed` | Patient saved (heal animation plays) | 740 Hz chime |
| `lifeUp` | Patient saved and a heart was earned | 960 Hz chime |
| `retry`, `criticalLost`, `lightLost`, `patientLost` | Puzzle failed or a patient lost | 155 Hz low blip |
| `vaultClear`, `vaultLost` | Old cache events (rarely used now) | 740 / 155 Hz |

### Menus

| Where | When it fires | Placeholder now |
|---|---|---|
| Market purchase | Item bought (in `act==='buy'`) | two-tone 880 + 1320 Hz chime |
| Market, too expensive | Buy pressed without enough Khrome | 150 Hz low blip |
| Crew or outfit change | Crew member put on duty, outfit worn | 520 Hz blip |
| Sound toggle | Settings sound switched on | 440 Hz blip |

### Events that are silent today (good spots for new SFX)

These already fire from `core.js`, but nothing plays a sound for them:

| Event | When |
|---|---|
| `slide` | Slide starts (S / ↓ on the street) |
| `pound` | Ground pound starts (S / ↓ in the air) |
| `poundLand` | Ground pound hits the ground |
| `doorSlow` | Slow-motion as you approach a net door |
| `doubleJump` | Second jump in the air (fires after `jump`) |
| `streetDrop` | Double-tap down: falls through platforms to the street |
| `spawned` | Runner lands after hopping out of the helicarrier (run starts). The helicarrier fly-in (about 1.5 s before) and fly-away would suit engine or thruster sounds. |

To add one, add a `case` for it in `event(key)` in `game.js`.

### Music

There's a placeholder **bass loop** in `frame()` in `game.js`. It plays 8 notes per district, faster during boost, using `beep(..., 'triangle', .023)`. Look for `bassTick` and `notes`. Each of the four districts (Rainline, Kitsune, Jade, Solstice) has its own note list. A real music track per district, plus a menu track, would replace this.

## 5. Swapping a bleep for a real file

1. Put audio files in `assets/`, for example `assets/sfx-coin.ogg`. Keep names lowercase with dashes.
2. **Allow the file type on the server.** `server.cjs` only serves listed file types (currently png, svg, ttf and webp). Add your format to both:
   - the `types` map, for example `'.ogg': 'audio/ogg'`, `'.mp3': 'audio/mpeg'`, `'.wav': 'audio/wav'`
   - the `assets/` pattern, for example `(png|svg|ttf|webp|ogg|mp3)`

   Without this the server answers 403 and the sound silently won't load.
3. Load and play the file through the same `audio` context that `beep()` uses, so mute and unlock keep working. Load it once, then play a fresh copy each time:

```js
const sfx = {};
async function loadSfx(name, file){
  const data = await (await fetch(file)).arrayBuffer();
  sfx[name] = await audio.decodeAudioData(data);
}
function play(name, volume=.5){
  if(profile.muted || !audio || audio.state!=='running' || !sfx[name]) return;
  const src = audio.createBufferSource(), gain = audio.createGain();
  src.buffer = sfx[name]; gain.gain.value = volume;
  src.connect(gain); gain.connect(audio.destination); src.start();
}
```

Call `loadSfx(...)` after `audio` exists (in `unlockAudio()`). Then change a case, for example:

```js
case 'coin': ... play('coin', .3); break;   // instead of beep(1175, ...)
```

## 6. Tips for the files

- **Formats:** `.ogg` and `.mp3` both work in Chrome, Firefox (Zen) and Safari for the itch.io web build. `.mp3` is the safest single choice. Keep SFX short (under 1 s for most cues) and small.
- **Loudness:** some cues fire very often (`coin`, `step`, `jump`), so keep those quiet and short. Hits, `healed`, `lost` and the flatline strike can be bigger.
- **Theme:** cyberpunk paramedic. Think neon, synths, glitchy digital UI, heart-monitor beeps for the pulse puzzle, and a heavy glitchy hit for the flatline.
- **Pause:** the game pauses during puzzles and menus. Longer sounds aren't cut off automatically, so keep that in mind for music.
- **Music sourcing:** music is either **made by the team** or **copyright-free**: public domain / CC0, or a licence that clearly allows free use and redistribution inside a game (for example CC BY, with credit). Avoid anything marked non-commercial-only, no-derivatives or "for personal use". For each external track, record the title, artist, source link and licence in a credits list, and include any required attribution in the game credits. **Check the HackSussex jam rules first:** they ask for game content to be made during the jam, so confirm with the organisers that pre-made, freely licensed music is allowed before shipping it.

## 7. Where things are

| File | What it holds |
|---|---|
| `game.js` | `beep()`, `unlockAudio()`, `event(key)` (all sound cues), the bass loop in `frame()`, Settings |
| `core.js` | game rules; sends the events (`this.notify('...')`); `freshProfile()` (default `muted`) |
| `server.cjs` | local server; the file type allowlist (step 5.2) |
| `docs/DESIGNS.md` | team designs, puzzles, market prices |
