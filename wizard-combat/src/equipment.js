// Additional equipment keeps encounter layouts and their original rewards intact.
export const EXTRA_SLOTS=[['cloak','Cloak','⌁'],['gloves','Hands','✧'],['belt','Belt','▰'],['ring','Ring','○'],['relic','Relic','⌘'],['lantern','Lantern','☼']];
export const SLOT_ROLES={weapon:'Shape your spell damage.',focus:'Store mana or weather incoming blows.',head:'Tune your magic.',robe:'Protect your health.',boots:'Keep moving.',charm:'Specialize a spell.',cloak:'Choose mobility or protection.',gloves:'Strengthen spellcraft or control.',belt:'Carry reserves of health and mana.',ring:'Trade raw power for magical endurance.',relic:'Change how your utility magic works.',lantern:'Carry recovery, warding or winter light.'};
const gear=(name,slot,stats,lore,level,rarity)=>({name,slot,stats,lore,level,rarity});
export const EXTRA_ITEMS={
 leafcloak:gear('Leafdrift cape','cloak',{move:.05,mana:8},'Every falling leaf is going somewhere.',1,1),
 duskcloak:gear('Duskwing shroud','cloak',{armor:.06,move:-.03,hp:10},'A little heavier than its shadow.',5,2),
 starcloak:gear('Aurora veil','cloak',{cooldown:.06,mana:15},'The northern lights fold neatly at the shoulders.',9,4),
 briargloves:gear('Briarkeeper grips','gloves',{bind:1,power:.02},'Thorns curl away from the fingertips.',2,1),
 cindergloves:gear('Kilnhand mitts','gloves',{power:.10,mana:-10},'A bright answer to a short conversation.',5,2),
 icegloves:gear('Glacial signet gloves','gloves',{area:1,bind:1.5},'Each gesture leaves a moment of winter.',8,3),
 seedbelt:gear('Seedkeeper girdle','belt',{hp:10,regen:.5},'Tiny pockets, each waiting for spring.',3,1),
 moonbelt:gear('Moonspool sash','belt',{mana:20,hp:-5},'An extra hour, wound around your waist.',6,2),
 ironbelt:gear('Oathroot buckle','belt',{armor:.05,hp:15,move:-.02},'It tightens when you forget a promise.',7,3),
 amberring:gear('Amber spark band','ring',{power:.05},'A spark held still inside a drop of summer.',4,1),
 dewring:gear('Dewcatcher loop','ring',{regen:1.5,siphon:.05},'It always gathers one more drop.',6,2),
 eclipsering:gear('Eclipse covenant','ring',{power:.12,hp:-15},'Borrowed brilliance always asks for something.',10,4),
 hourglass:gear('Pocket hourglass','relic',{cooldown:.08},'The sand falls toward the spell you have not cast.',4,2),
 blinkcompass:gear('Elsewhere compass','relic',{blink:4},'Its needle points to the next footstep.',7,3),
 foxtotem:gear('Nine-tail keepsake','relic',{companion:.40,mana:10},'A friend remembers the shape of your hand.',8,3),
 glowlantern:gear('Firefly refuge','lantern',{recovery:.7},'Its light mends you after six seconds without taking damage.',4,1),
 wardlantern:gear('Watchfire cage','lantern',{ward:2,mana:8},'Two small lights stand watch beside the flame.',5,2),
 frostlantern:gear('Stillwinter beacon','lantern',{area:1.5,recovery:.4},'Even the snow comes closer to be warm.',10,4),
};

// One-time bonus drops, ordered by camp. Old rewards remain available as before.
export const CAMP_BONUS_LOOT=[['leafcloak'],['briargloves'],['seedbelt'],['amberring','hourglass'],['glowlantern'],['wardlantern'],['dewring'],['cindergloves'],['duskcloak'],['moonbelt'],['blinkcompass'],['ironbelt'],['icegloves'],['foxtotem'],['starcloak'],['eclipsering'],['frostlantern']];
