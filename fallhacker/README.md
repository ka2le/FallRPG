# FallHacker

The main FallRPG game: a new mobile-first melee hack and slash in The Hollow. This first chapter is **The Weeping Hollow**, a short, branching cave of dripping stone, luminous fungi and drooping silk. It shares the world's lore and pixel-art direction with Between Seasons, with a separate combat implementation and save.

```powershell
cd fallhacker
npm ci
npm run dev
```

Open http://127.0.0.1:5178/. Run `npm test`, `npm run build`, and `npm run test:browser` here. Install the browser once with `npx playwright install chromium --only-shell` if needed.

Click/tap the ground to move, a creature to pursue it. Drag on touch, or use WASD/arrows. Standing still automatically attacks nearby enemies. Creatures lean back with a brief claw glint before striking; move out of reach to dodge. Silk slug trails slow movement. Enemies yield with soft separation, while movement follows visible waypoints so an eight-creature surround remains escapable.

Right-click, Space or the bottom ✦ button arms Charged Strike for the next regular swing: triple damage, double weapon reach, every creature in range, no damage through walls. The eight-second cooldown starts when it lands. Tap again to cancel before the swing. Q or the red vial restores 65 life over 1.25 seconds. I opens weapons; M toggles the explored cave map; Escape pauses.

Walk near ground loot to collect gold, potions and weapons. Weapons have small random damage rolls, different attack rhythms and reach. Select weapons directly in the pack. Better duplicate rolls replace the older weapon; weaker rolls become four gold. You gain a little maximum life every seven kills. Death returns you to the entrance with your equipment and gold, plus at least three potions; killed enemies stay dead. A fresh descent resets this game's run only.

The survivor has eight authored views with a sword gripped as part of the character, plus wind-up, contact and follow-through poses. The separate four-frame walk cycle alternates left/right foot contacts with passing steps between them. Walking follows actual distance traveled at a measured cadence, with a steady torso and a small overlap between facing directions to prevent flicker. All equipment uses the same sword animation while keeping its damage, reach, attack rhythm and inventory/loot sprite. Sheet prompts and registration are in [docs/survivor-art-prompt.json](docs/survivor-art-prompt.json) and [docs/survivor-walk-art-prompt.json](docs/survivor-walk-art-prompt.json).

The cave has six chambers, routes that split and rejoin, three creature types, guaranteed early sword/spear finds, and a lighted exit. Clearing it is an introduction, not an open world. Progress auto-saves locally. The procedural hit sounds can be switched off in Pause. The new generated sprite and floor assets, exact prompts, and runtime cell layout are recorded in [docs/art-prompts.json](docs/art-prompts.json). Source lore lives in `../wizard-combat/docs/lore/`.

The HUD uses a life bar, weapon sprite, vial and charge icon. Open the weapon sprite to choose directly from the live weapon rack; hovering/focusing a weapon shows its roll, reach and rhythm. Tap a weapon to equip and close, or tap outside to dismiss while still performing that world/control action. On phones, swipe the rack to browse, then tap to equip. Movement and combat continue while it is open. Arrow keys browse focused weapon choices; Enter/Space equips; Escape closes. Fullscreen is a corner icon; Pause exposes sound and a short **Start** action. Hover, keyboard-focus or hold touch controls for help. There are no circular selection/range/windup markers. Soft exploration fog is filtered separately from the pixel art.

Attacks have contact sparks, enemy recoil, layered hit sounds and a restrained camera kick (disabled with reduced motion). The spindler uses eight generated directional views with two alternating foot poses, registered in fixed cells. Its gait and turning advance with actual distance traveled, and stop when its feet are planted. See [docs/spindler-art-prompt.json](docs/spindler-art-prompt.json) for the built-in imagegen prompt and sheet layout.
