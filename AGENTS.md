# Workspace guide

- The default active application is **`fallhacker/` (FallHacker)**, the new mobile-first pixel melee game. Unless the user explicitly names another game, make gameplay, item, sprite and UI changes there and run commands from that directory. Read `fallhacker/AGENTS.md` before editing.
- `hollow-pixel/` (The Hollow: Between Seasons) is the previous pixel RPG and the reference for shared world, ecology and art direction. Preserve it; gradually adapt selected ideas into FallHacker. FallHacker has its own melee combat system and separate save.
- `ShatteredCodex-Feywild (1)/` and `shattered-codex-rpg (2)/` are reference prototypes. Keep their originals intact; adapt selected work into the active application.
- `wizard-combat/` is the independent original 3D game, not the default editing target. Its canonical lore in `wizard-combat/docs/lore/` remains shared reference material.
- Other collaborators may be editing gameplay, UI and art. Read the current files before modifying them, use focused edits, and preserve unrelated work.
- For FallHacker, validate gameplay with `npm test`, production compilation with `npm run build`, and browser interactions with `npm run test:browser`. Its local browser preview is **port 5178**. Ports 5174, 5175 and 5177 belong to the original wizard game, Between Seasons and Robot RPG respectively.
