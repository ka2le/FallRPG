# FallRPG — FallHacker and The Hollow

**FallHacker (`fallhacker/`) is the new main version.** A fresh mobile-first melee hack and slash in a short, branching silk cave, based on the lore and art direction of the pixel RPG. It has its own combat system, generated cave art and independent save. See [FallHacker's guide](fallhacker/README.md).

```powershell
cd fallhacker
npm ci
npm run dev
```

Open http://127.0.0.1:5178/. Run `npm test`, `npm run build`, and `npm run test:browser` there. Click/tap ground to move or a creature to pursue; nearby enemies are attacked automatically. Touch drag or WASD/arrows moves. Right-click / Space / ✦ queues Charged Strike for the next swing. Q / the vial heals; I opens weapons; M shows the cave map.

The [game picker](https://ka2le.github.io/FallRPG/) opens four independent games after the updated source is published:

- **FallHacker — main game**: mobile-first cave melee adventure. Source and controls: [fallhacker](fallhacker/).

- **[Feywild Journey — 3D](https://ka2le.github.io/FallRPG/wizard-combat/)**: a first-person wizard action RPG. Source and controls: [wizard-combat](wizard-combat/).
- **[Between Seasons — pixel art](https://ka2le.github.io/FallRPG/hollow-pixel/)**: a top-down RPG with villagers, living habitats and tactical spells. Source and controls: [hollow-pixel](hollow-pixel/).
- **Robot RPG — pixel art + AutumNation robots**: a complete clone of Between Seasons with passive leaf-picker crews, shared bins and replenishing pixel leaves across the map. Source and controls: [robot-rpg](robot-rpg/). Run `npm ci` and `npm run dev` there; preview at **http://127.0.0.1:5177/**.

All four games have a **Choose another game** link in their pause menu. Each uses a separate browser save key; moving the 3D game into its own URL preserves existing saves on the same origin.

Use the small **Fullscreen** button at the top right of the picker, in the 3D game's **Settings (T)**, or in the pixel game's **pause menu**. It switches to **Exit fullscreen** while active; browsers without fullscreen support show it disabled.

**[Play FallRPG in your browser](https://ka2le.github.io/FallRPG/)** · [Source on GitHub](https://github.com/ka2le/FallRPG)

All four games support desktop and touch controls. FallHacker uses tap-to-move, enemy taps and drag movement, with potion and Charged Strike actions along the bottom. The 3D game uses an invisible movement joystick in the bottom third and swipe-to-look above; the previous pixel game uses an immediate joystick in the bottom third, taps for interaction, and pinch zoom started before moving. The 3D game requires WebGL. Progress saves in the current browser.

```powershell
cd wizard-combat
npm install
npm run dev -- --port 5174
```

Open http://127.0.0.1:5174/. Run `npm test` and `npm run build` in the same folder.

## Publishing

Pushing changes to any game, `game-picker/`, `scripts/`, or the Pages workflow on `main` runs all four gameplay test suites, builds all four games and publishes the assembled `dist/` directory to GitHub Pages. The workflow can also be started manually from GitHub Actions. Reference prototypes stay in source control. The old [bestiary.html](https://ka2le.github.io/FallRPG/bestiary.html) URL redirects to the 3D game's preview.

To assemble the same static site locally, run `npm ci`, `npm test`, and `npm run build` in each game's directory, then run `node scripts/build-site.mjs` from the repository root. Serve `dist/` with any static HTTP server. `game-picker/index.html` is the shared landing page; the games live in `dist/fallhacker/`, `dist/wizard-combat/`, `dist/hollow-pixel/`, and `dist/robot-rpg/`.

After installing Chromium with `npx playwright install chromium --only-shell` in `hollow-pixel/`, run `node scripts/check-site.mjs` from the root. It uses port 5174 to check production startup, asset paths, return links, the narrow picker layout and the legacy bestiary redirect under `/FallRPG/`. The 3D animation loop is suspended during this routing check. Publishing runs this check before uploading the site.

Builds use relative asset URLs so the game works under the repository's `/FallRPG/` address and on a local static server. Local dependencies, builds, screenshots, design exports and temporary backups are ignored by Git.

## Reference prototypes

These are older examples to learn from, not alternate versions of the active game:

| Folder | Purpose |
| --- | --- |
| `ShatteredCodex-Feywild (1)/` | Visual reference: procedural landscape materials, seasonal world, flora and rendering techniques. |
| `shattered-codex-rpg (2)/` | Design reference: equipment slots, quests, monsters and utility spells. |

Keep reference originals and the previous games intact. Adapt selected world and art ideas into `fallhacker`; its melee combat, mobile controls and performance requirements decide how they are used. Canonical lore remains in `wizard-combat/docs/lore/`.

## Exploration tools

In the original 3D game (`wizard-combat/`), open **Settings (T) → Testing mode**. **G** toggles flight, **WASD** moves, **Space / Ctrl** ascends / descends, and **Shift** accelerates. Ground running and flight are much faster while testing. Switching flight off lands on the surface below. Testing mode resets when the page reloads; game progress still saves normally.
