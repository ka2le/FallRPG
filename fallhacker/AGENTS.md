# FallHacker — default active game

- **This is the main application of the FallRPG workspace.** Unless a request explicitly names another version, work here, in `fallhacker/`. Start new gameplay, item, sprite, combat and UI work here.
- FallHacker is an independent, mobile-first top-down melee hack and slash. The opening is a short branching silk cave, The Weeping Hollow. Do not port the old pixel game's battle system.
- Shared canonical lore remains in `../wizard-combat/docs/lore/`. `../hollow-pixel/` is a reference for world, ecology and pixel art; preserve it and the other games.
- Read current files before edits. Other collaborators may be working in any game.
- `src/world.js` owns the cave mask, pathfinding, visibility and collision. `src/game.js` owns deterministic gameplay; rendering and DOM must not change its rules.
- Keep click/tap ground movement, explicit enemy targeting, automatic melee and touch drag movement. Movement takes priority. Monsters have soft separation, not hard crowd locks.
- Charged Strike arms the **next regular swing**: 3× rolled damage, 2× weapon reach, all reachable enemies in radius, 8s cooldown from execution. Right-click / Space on desktop and the bottom action on touch. Do not turn it into an instant cast.
- Preserve the lightweight loot loop: visible ground drops, walk-by pickup, common fast potions, gold, slightly rolled daggers/swords/spears. Better duplicate rolls replace old ones; weaker duplicates become gold.
- Generated art is in `public/assets/`; exact prompts and atlas layout are in `docs/art-prompts.json`. Preserve alpha; sprite coordinates derive from normalized atlas cells.
- Run `npm test`, `npm run build`, and `npm run test:browser`. Browser captures go to ignored `artifacts/`. Local preview is **5178**; 5174, 5175 and 5177 belong to the other games.
- Apply the workspace UI skills proportionately. Keep the playfield primary, frequent actions near the bottom, and tap targets at least 44px. Test portrait and landscape.
- Preserve the user's pared-back game UI: no persistent room title, framed HUD, weapon rows/cards, or circular selection/charge/windup markers. Weapons are actual sprite choices in an inline rack. Fullscreen and sound are icons; the new-run action reads **Start**. Explain icons on hover/focus or touch hold, not through permanent labels.
- Spider locomotion uses `public/assets/spindler-turn-walk.png`: eight authored views × two leg poses. Never spin/rotate the walking spider sprite in screen space. Fixed-cell registration and distance-driven gait/turning preserve its contact with the floor. Prompt/layout: `docs/spindler-art-prompt.json`.
- The survivor uses `public/assets/survivor-sword-actions.png`: eight views × six body/hand/sword poses. All equipped weapons share this integrated sword animation; equipment still determines combat stats and rack/drop sprites. Never overlay a detached weapon on the player. Registration and distance-driven gait: `src/survivor-animation.js`; prompt/layout: `docs/survivor-art-prompt.json`.
- Saves use `fallhacker.weeping-hollow.v1`, separate from every other game. Development-only `window.fallhacker` supports browser tests; production builds do not expose it.
