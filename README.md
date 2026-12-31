# Deep Dig

A minesweeper roguelike down one endless mine shaft.

Play it: https://dilantics.github.io/deep-dig/

- Numbers count the mines touching a tile. Click to dig, right-click or hold to flag.
- You can only dig next to your tunnel. Ore and air pockets are always safe.
- Air is both the timer and your health. Mines knock some out, air pockets give some back.
- Cave bugs lay new mines in the walls. Click a bug to swat it.
- If nothing can be worked out, a canary shows you a safe tile, so you never have to guess.
- Spend ore on gear at any time.

## Working on it

- `src/core.js` holds the rules and has no page code in it. `src/page.html` is the page.
- `npm run build` joins them into `index.html`, which is the whole game.
- `npm test` runs the rule tests. Every push to `main` runs them and then deploys to GitHub Pages.
