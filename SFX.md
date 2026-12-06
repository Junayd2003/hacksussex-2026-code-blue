# CODE BLUE audio

Run `node server.cjs`, open `http://127.0.0.1:4173`, and click Start to hear the score. The speaker button in the lobby toggles sound. Settings shows Music and Effects as numbers out of 100. Expand Individual sound levels for the master-adjusted gain of each cue. Zero means silent. New profiles start with sound enabled, Music at 60 and Effects at 15. Returning players keep their saved levels and mute preference. Browsers require an interaction before playback.

## Score

Use team-made music or recordings licensed for free use and distribution inside the game. Check the jam organiser’s rules on pre-existing music before shipping a competition entry. For each external track, record the title, artist, source link and licence, and include any required attribution in the game credits.

District music by Koichi Morita (魔王魂 / MaouDamashii). Each stage loops the supplied MP3 from `assets/audio/`.

| Stage | Track | Game file |
| --- | --- | --- |
| 1 · Rainline 07 | [Fantasy 15 · 駆け抜ける戦場の嵐](https://maou.audio/bgm_fantasy15/) | `maou-fantasy15.mp3` |
| 2 · Kitsune Express | [Fantasy 11 · bravery heart](https://maou.audio/bgm_fantasy11/) | `maou-fantasy11.mp3` |
| 3 · Jade Spillway | [Fantasy 03 · 戦いのアーチ](https://maou.audio/bgm_fantasy03/) | `maou-fantasy03.mp3` |
| 4 · Solstice Arena | [Fantasy 12 · 戦術的構想](https://maou.audio/bgm_fantasy12/) | `maou-fantasy12.mp3` |

MaouDamashii permits this music in free and commercial games. Attribution is optional. The suggested credit is **音楽：魔王魂**. Redistributing a track as a standalone music asset is prohibited. [Official usage terms](https://maou.audio/rule/)

The lobby loops *Carry the Dawn — Vigil* (`music-menu.mp3`), an original CODE BLUE composition using recordings by Sam Gossner and Simon Dalzell from [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE/tree/440300901dfe9275fd84e0b7763af1f8443ae62e), released under [CC0](https://github.com/sgossner/VSCO-2-CE/blob/440300901dfe9275fd84e0b7763af1f8443ae62e/LICENSE).

District music continues at the running volume through treatment instructions, puzzles and results. Boost slightly accelerates the track. Pausing holds its position. The score stops at game over and switches back to the menu theme on return to base.

## Effects

All 44 effect files are original mono WAVs in `assets/audio/`. Codex helped write the Python synthesizer in `tools/render_audio.py`. It builds each cue from oscillators, filtered noise and percussion envelopes. Each filename starts with `sfx-`. The following names are the playback keys as well as the filename suffixes.

| Action | Cue keys |
| --- | --- |
| Dispatch and movement | `dispatch`, `foot`, `jump`, `double`, `land`, `fragile`, `slide`, `dash`, `drop`, `pound`, `slam` |
| Danger and pickups | `impact`, `shot-hit`, `incident`, `warning`, `shot`, `coin`, `boost` |
| Special abilities (activation, parry, warp, bomb) | `boost`, `link`, `net-in`, `slam` |
| Net doors | `door-slow`, `net-in`, `net-out` |
| Treatment instruments | `triage`, `beat`, `turn`, `valve`, `module`, `wave`, `step`, `link`, `bump`, `wrong` |
| Treatment result and game over | `retry`, `healed`, `life`, `patient-lost`, `flatline`, `fracture` |
| Market, menus and tutorial | `buy`, `denied`, `equip`, `menu-tap`, `back`, `tick`, `go` |

## Implementation

- `game.js` maps game events and menu actions to cues. `syncScore()` selects the track and mix for the current scene. `core.js` emits the gameplay events.
- `audio.js` controls playback, levels and repeat limits. On the local server it caches decoded effects and plays each hit independently through Web Audio. The direct-file build uses local media elements.
- `server.cjs` serves MP3 and WAV files under `assets/audio/` and handles byte ranges for music playback.
- To render the lobby music, run `python tools/orchestra.py /path/to/VSCO-2-CE menu` with NumPy and FFmpeg installed. Use the library revision in `tools/orchestra-bank.json`. The four licensed district recordings play directly from their MP3s.
- `tools/render_audio.py` regenerates the original effects independently of the score. The game plays the rendered files directly.
