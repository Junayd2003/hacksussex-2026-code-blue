# CODE BLUE audio

Run `node server.cjs`, open `http://127.0.0.1:4173`, and click Start to hear the score. The speaker button in the lobby toggles sound. Settings shows Music and Effects as numbers out of 100. Expand Individual sound levels for the master-adjusted gain of each cue. Zero means silent. New profiles start with sound enabled, Music at 60 and Effects at 15. Returning players keep their saved levels and mute preference. Browsers require an interaction before playback.

## Score

Music by **DavidKBD** from *Code Injection Dark Techno Music Pack*. Naitsel named the tracks. The game uses the composer’s free loop editions, converted from Ogg Vorbis to MP3. The artist licenses the recordings for reuse, including commercial games, with attribution. [Original game loops](https://davidkbd.itch.io/code-injection-dark-techno-music-pack) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

| Scene | Track | Game file |
| --- | --- | --- |
| Lobby | Ghost Steps | `code-injection-ghost-steps.mp3` |
| Rainline 07 | Underbeat | `code-injection-underbeat.mp3` |
| Kitsune Express | Behind the Darkness | `code-injection-behind-the-darkness.mp3` |
| Jade Spillway | Into the Code Abyss | `code-injection-into-the-code-abyss.mp3` |
| Solstice Arena | Electric Inferno | `code-injection-electric-inferno.mp3` |

District music continues at the running volume through treatment instructions, puzzles and results. Boost slightly accelerates the track. Pausing holds its position. The score stops at game over and switches back to the menu theme on return to base.

## Effects

All 44 effect files are original mono WAVs in `assets/audio/`. Each filename starts with `sfx-`. The following names are the playback keys as well as the filename suffixes.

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
