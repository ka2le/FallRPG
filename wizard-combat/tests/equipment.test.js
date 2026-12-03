import test from 'node:test';
import assert from 'node:assert/strict';
import {Combat} from '../src/combat.js';
import {ITEMS,SLOTS} from '../src/journey.js';
import {EXTRA_ITEMS,CAMP_BONUS_LOOT} from '../src/equipment.js';
import {ACTIONS,SPELLS,SHIELD,terrain,COVER} from '../src/data.js';
import {ITEM_CATALOG} from '../src/art/item-catalog.js';
import {itemIcon,slotIcon} from '../src/art/items.js';
import {paperdoll} from '../src/art/figure.js';

function wear(g,...ids){for(const id of ids){if(!g.inventory.includes(id))g.inventory.push(id);assert.ok(g.equip(id));}}
function clear(g,index){for(const e of g.enemies.filter(e=>e.camp===index))g.hurtEnemy(e,99999);}
test('all extra equipment is obtainable once and fits one of twelve independent slots',()=>{
 const g=new Combat();assert.equal(SLOTS.length,12);
 for(let i=0;i<CAMP_BONUS_LOOT.length;i++)clear(g,i);
 for(const id of Object.keys(EXTRA_ITEMS)){assert.equal(g.inventory.filter(v=>v===id).length,1,id);assert.ok(g.equip(id));}
 const equipment={...g.equipment},h=new Combat();assert.ok(h.restore(g.save()));assert.deepEqual(h.equipment,equipment);assert.equal(h.inventory.length,new Set(h.inventory).size);
 const power=g.power();wear(g,'eclipsering');const hp=g.player.maxHp;wear(g,'amberring');assert.ok(g.power()<power);assert.equal(g.player.maxHp,hp+15);assert.equal(g.equipment.relic,'foxtotem');
});
test('legacy saves receive bonus drops for completed camps without replaying or duplicate loot',()=>{
 const g=new Combat();clear(g,3);const saved=g.save();saved.inventory=saved.inventory.filter(id=>!EXTRA_ITEMS[id]);
 const h=new Combat();assert.ok(h.restore(saved));for(const id of CAMP_BONUS_LOOT[3])assert.ok(h.inventory.includes(id));
 const roundTrip=h.save(),j=new Combat();assert.ok(j.restore(roundTrip));assert.deepEqual(j.inventory,h.inventory);assert.equal(j.inventory.includes('starcloak'),false);
});
test('utility cooldown gear changes real cooldowns while Firebolt and mana costs stay fixed',()=>{
 const g=new Combat();g.known=new Set(Object.keys(ACTIONS));wear(g,'starcloak','hourglass');const s=SPELLS[ACTIONS.shield],mana=g.player.mana;
 assert.ok(g.use('shield'));assert.ok(Math.abs(g.cooldowns[ACTIONS.shield]-s.rate*.86)<1e-9);assert.equal(g.player.mana,mana-s.cost);
 assert.ok(g.use('attack'));assert.equal(g.cooldowns[ACTIONS.attack],SPELLS[0].rate);
 g.cooldowns[ACTIONS.shield]=0;g.unequip('relic');g.unequip('cloak');g.player.mana=g.player.maxMana;g.use('shield');assert.equal(g.cooldowns[ACTIONS.shield],s.rate);
});
test('watchfire lantern adds real shield charges and firefly recovery waits for six unharmed seconds',()=>{
 const g=new Combat();g.known.add('shield');wear(g,'wardlantern');g.use('shield');assert.equal(g.player.wardHits,SHIELD.charges+2);
 g.unequip('lantern');g.cooldowns[ACTIONS.shield]=0;g.use('shield');assert.equal(g.player.wardHits,SHIELD.charges);
 wear(g,'glowlantern');g.player.hp=50;g.player.lastHit=10;g.time=15;g.updateUtility(1);assert.equal(g.player.hp,50);
 g.time=17;g.updateUtility(2);assert.equal(g.player.hp,51.4);g.hurtPlayer(2);const hurt=g.player.hp;g.updateUtility(1);assert.equal(g.player.hp,hurt);
 g.time+=7;g.player.hp=g.player.maxHp-.1;g.updateUtility(1);assert.equal(g.player.hp,g.player.maxHp);
});
test('compass extends Blink on open ground while still respecting walls',()=>{
 const g=new Combat();g.known.add('blink');g.enemies=[];wear(g,'blinkcompass');Object.assign(g.player,{x:0,z:0,y:terrain(0,0)+1.7,yaw:0});
 assert.ok(g.use('blink',{x:1,z:0}));assert.ok(Math.abs(g.player.x-(SPELLS[ACTIONS.blink].range+4))<.01);
 const r=COVER[2];g.cooldowns[ACTIONS.blink]=0;g.player.mana=g.player.maxMana;Object.assign(g.player,{x:r.x,z:r.z+6,y:r.base+1.7,yaw:0});g.use('blink');assert.ok(g.player.z>r.z,'extended Blink cannot cross solid cover');
});
test('fox keepsake increases actual companion damage by forty percent',()=>{
 const run=id=>{const g=new Combat();g.enemies=[];g.known.add('companion');if(id)wear(g,id);const e=g.spawn('spitter',0,18);e.aggro=true;g.use('companion');const hp=e.hp;g.updateUtility(.01);return hp-e.hp;};
 assert.ok(Math.abs(run('foxtotem')/run()-1.4)<1e-9);
});
test('sprite library has unique assets, valid paint references, slot silhouettes and paperdoll attachments',()=>{
 assert.equal(ITEM_CATALOG.length,100);assert.equal(new Set(ITEM_CATALOG.map(it=>it.id)).size,100);
 for(const item of ITEM_CATALOG){assert.ok(!/undefined|NaN/.test(item.art),item.id);const defs=[...item.art.matchAll(/id="([^"]+)"/g)].map(m=>m[1]);for(const ref of item.art.matchAll(/url\(#([^)]+)\)/g))assert.ok(defs.includes(ref[1]),`${item.id}: ${ref[1]}`);}
 for(const [slot] of SLOTS){assert.ok(!slotIcon(slot).includes('undefined'));assert.ok(Object.values(ITEMS).some(it=>it.slot===slot));}
 const a=itemIcon('glowlantern'),b=itemIcon('glowlantern');assert.notEqual(a.match(/id="([^"]+)"/)[1],b.match(/id="([^"]+)"/)[1]);
 const eq={cloak:'starcloak',gloves:'icegloves',belt:'moonbelt',ring:'eclipsering',relic:'blinkcompass',lantern:'wardlantern'},doll=paperdoll(eq);
 for(const slot of Object.keys(eq))assert.ok(doll.includes(`data-gear="${slot}"`));
});
