# Deep Dig

A minesweeper roguelike down one endless mine shaft.

Play it: https://dilantics.github.io/deep-dig/

- Numbers count the mines touching a tile. Click to dig, right-click or hold to flag.
- You can only dig next to your tunnel. Air bubbles are always safe. Ore and treasure are buried out of sight.
- Air is both the timer and your health. Mines knock some out, air pockets give some back.
- Cave bugs lay new mines in the walls. Click a bug to swat it.
- Where the shaft splits, pick one of two doors: a calm tunnel or a risky one that pays more. The other caves in.
- Cracked veins pay more with every hit, and each hit is likelier to bring the roof down. Both numbers are shown.
- If nothing can be worked out, a canary shows you a safe tile, so you never have to guess.
- Spend ore on gear at any time. Bosses guard relics, shrines offer cursed ones, and each layer has an optional job.
- Amber from each run buys permanent upgrades, and goals unlock new miners.

## Working on it

- `src/core.js` holds the rules and has no page code in it. `src/page.html` is the page.
- Content lives in its own files: `layers.js` (rock layers and treasures), `gear.js`, `bugs.js`, `jobs.js` (side jobs), `forks.js` (tunnels), `meta.js` (miners, workshop, goals).
- `art.js` draws everything and `audio.js` makes all the sound.
- Gear, layers, miners and jobs change the game through `mod` (numbers) and `on` (events), which `core.js` calls.
- `npm run build` joins them into `index.html`, which is the whole game.
- `npm test` runs the rule tests. Every push to `main` runs them and then deploys to GitHub Pages.
