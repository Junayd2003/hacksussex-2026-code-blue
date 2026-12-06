# CODE BLUE: Trauma Run

## Play

Extract the whole ZIP, then open `index.html` in Chrome. English is the default. Choose a district, pick your crew and outfit, then select **Run**. The runner moves automatically.

For a persistent server-backed Khrome wallet, use Node.js (tested with Node 24). In a terminal opened in the extracted game folder, run:

```sh
node server.cjs
```

Open **http://127.0.0.1:4173/** in your browser. The game runs locally and uses the bundled artwork. There are no packages to install. Reopen the same address in the same browser profile to continue with that wallet. Direct-file play keeps a separate local save.

## On the course

- **W** to jump. Press **W** again in mid-air for a double jump.
- **S** slides on the street (hold, up to 3 s), drops through a rooftop, or ground-pounds in the air. **D** dashes (2 s cooldown). **P / Esc** pauses.
- Run into a marked patient at the same height to start triage. Solve the puzzle to resume the run. **Space** enters a net dimension or retries an eligible patient. **E** activates your equipped special ability.
- Each gold K coin adds one Khrome. A winged lightning pickup doubles your speed and lets you pass through hazards for a base five seconds.
- The run is endless: it ends only when you lose your last life. Team members with the private playtest key can try every district and outfit immediately: put the key in a `.playtest-key` file in the game folder and open the demo link the server prints.
- **Every server start is a fresh start.** Each time `node server.cjs` boots, players begin at 0 Khrome, 0 m best distance and only the default district and outfit (language, sound and reduce-motion settings are kept). The playtest link above is never reset. To keep progress between boots instead, start the server with `CODE_BLUE_KEEP_PROGRESS=1 node server.cjs`.

## For the team

The English **Gameplay Review Draft – EN-GB.docx** contains annotated screenshots and the implementation walkthrough. The Korean edition and original README are also included. The build's browser captures are in `tests/screenshots/code-blue/`.

`course.js` defines districts, platforms and hazard placements. `core.js` handles movement, triage and run results. `scene.js` renders the game using artwork from `assets/`. `game.js`, `locale.js`, `index.html` and `style.css` implement the interface. `wallet.js`, `wallet.cjs` and `server.cjs` handle saving and local hosting.

Read the [game feature guide](docs/FEATURES.md) for the full rules. Run the mechanics and wallet tests with `npm test`. The separate browser suite in `tests/browser.cjs` uses a local server on port 4173 and a test instance of Chrome with remote debugging on port 9223.
