import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Game,MONSTERS,WEAPONS,rollWeapon,spawnMonster,distance} from '../src/game.js';
import {START,EXIT,ROOMS,TILE,walkable,pathTo,lineClear,moveBody,reveal} from '../src/world.js';
const advance=(g,seconds,input)=>{for(let t=0;t<seconds;t+=.02)g.tick(.02,input);};
const arena=()=>{const g=new Game({rng:()=>.5});g.monsters=[];g.loot=[];g.player.x=36*TILE;g.player.y=20*TILE;return g;};
test('every room, exit, spawn and guaranteed item is reachable on the collision mask',()=>{
  const g=new Game();for(const r of [...ROOMS.map(r=>({x:r.x*TILE,y:r.y*TILE})),EXIT,...g.monsters,...g.loot]){
    assert.ok(walkable(g.world,r.x,r.y,r.radius??9),JSON.stringify(r));assert.ok(pathTo(g.world,START,r,r.radius??9).length);
  }
  // Removing a middle-room route still leaves the alternate branch connected.
  for(let y=29;y<=42;y++)for(let x=28;x<=40;x++)g.world.tiles[y*76+x]=0;
  assert.ok(pathTo(g.world,START,EXIT).length,'upper branch remains connected');
});
test('charged strike queues, obeys current rhythm, hits all in 2x reach, then cools down',()=>{
  const g=arena(),p=g.player;p.attack=.5;
  g.monsters=[spawnMonster('slug',p.x+40,p.y,1),spawnMonster('slug',p.x-80,p.y,2),spawnMonster('slug',p.x,p.y+120,3)];
  for(const m of g.monsters)m.cooldown=99;
  const before=g.monsters.map(m=>m.hp);assert.ok(g.arm());assert.deepEqual(g.monsters.map(m=>m.hp),before);advance(g,.3);assert.ok(p.armed);assert.equal(p.charge,0);
  // Freeze movement in this range test, so its assertions describe the strike.
  g.monsters.forEach(m=>{m.aggro=false;m.repath=999;});g.monsters[2].x=p.x+150;
  g.tick(.05);p.attack=0;g.tick(.02);
  assert.equal(p.armed,false);assert.equal(p.charge,8);assert.equal(g.monsters[0].hp,28-27);assert.equal(g.monsters[1].hp,28-27);assert.equal(g.monsters[2].hp,28);assert.equal(g.arm(),false);
  g.monsters=[];advance(g,8.1);assert.ok(g.arm());assert.ok(g.arm());assert.equal(p.armed,false,'arming can be cancelled');
});
test('single-target attacks cannot cleave; movement cancels pursuit and prevents attack',()=>{
  const g=arena(),p=g.player;g.monsters=[spawnMonster('spider',p.x+35,p.y,1),spawnMonster('spider',p.x-35,p.y,2)];g.tick(.02);
  assert.equal(g.monsters.filter(m=>m.hp<22).length,1);
  g.target=1;g.player.attack=0;const hp=g.monsters.map(m=>m.hp);g.tick(.02,{x:0,y:1});assert.equal(g.target,null);assert.deepEqual(g.monsters.map(m=>m.hp),hp);
});
test('potions are fast healing over time and never exceed maximum; silk expires',()=>{
  const g=arena(),p=g.player;p.hp=25;assert.ok(g.drink());assert.equal(p.potions,4);assert.equal(p.hp,25);assert.equal(g.drink(),false);advance(g,1.3);assert.equal(Math.round(p.hp),90);
  assert.ok(g.drink());advance(g,1.3);assert.equal(p.hp,100);assert.equal(g.drink(),false);p.slow=1;advance(g,1.1);assert.equal(p.slow,0);
});
test('all eight surrounding enemies can land attacks without infinite overlap or wall escape',()=>{
  const g=arena(),p=g.player;p.hp=1000;p.maxHp=1000;p.attack=100;
  const attackers=new Set(),update=g.updateMonster.bind(g);
  g.updateMonster=(m,dt)=>{const before=p.hp;update(m,dt);if(p.hp<before)attackers.add(m.id);};
  for(let i=0;i<8;i++){const a=i*Math.PI/4;g.monsters.push(spawnMonster('spider',p.x+Math.cos(a)*100,p.y+Math.sin(a)*100,i));}
  advance(g,3);assert.ok(p.hp<=920,`all eight should attack, hp=${p.hp}`);
  assert.equal(attackers.size,8,'every surrounding creature lands a hit');
  for(const m of g.monsters){assert.ok(walkable(g.world,m.x,m.y,m.radius));assert.ok(distance(m,p)>18);assert.ok(Number.isFinite(m.x));}
  const x=p.x;advance(g,.3,{x:1,y:0});assert.ok(p.x>x+35,'player can escape a surround');
});
test('typical opening monsters get an attack and die within three dagger hits',()=>{
  for(const kind of ['bat','spider']){
    const g=arena(),p=g.player;g.monsters=[spawnMonster(kind,p.x+130,p.y,1)];advance(g,5);
    assert.ok(g.monsters[0].hp<=0,kind);assert.ok(p.hp<100,`${kind} should get an attack`);assert.ok(p.hp>=80,`${kind} should only get one or two attacks`);
  }
});
test('weapon rolls stay inside small ranges; spear has greater reach',()=>{
  for(const kind of Object.keys(WEAPONS))for(const rng of [()=>0,()=>.5,()=>.99999]){const w=rollWeapon(kind,rng),d=WEAPONS[kind];assert.ok(w.min>=d.min[0]&&w.min<=d.min[1]);assert.ok(w.max>=d.max[0]&&w.max<=d.max[1]);assert.ok(w.min<=w.max);}
  assert.ok(WEAPONS.spear.reach>WEAPONS.sword.reach);
});
test('loot stays visible briefly, then auto-collects; better rolls replace weaker weapons',()=>{
  const g=arena(),p=g.player;g.loot=[{kind:'gold',amount:8,x:p.x,y:p.y,born:g.time},{kind:'potion',x:p.x,y:p.y,born:g.time},{kind:'weapon',weapon:rollWeapon('spear',()=>0),x:p.x,y:p.y,born:-10}];
  g.tick(.02);assert.equal(g.loot.length,2);assert.equal(g.weapons.length,2);advance(g,.6);assert.equal(g.loot.length,0);assert.equal(p.gold,8);assert.equal(p.potions,6);
  g.loot.push({kind:'weapon',weapon:rollWeapon('spear',()=>.999),x:p.x,y:p.y,born:-10});g.tick(.02);assert.equal(g.weapons.length,2);assert.equal(g.weapons[1].max,15);
});
test('save roundtrip preserves the cave, drops, weapons, cooldown and explored map',()=>{
  const g=new Game();g.player.charge=4.5;g.kills=3;g.player.gold=29;g.weapons.push(rollWeapon('spear'));g.equipped=1;
  const loaded=new Game();assert.ok(loaded.restore(g.serialize()));assert.equal(loaded.serialize(),g.serialize());assert.equal(loaded.restore('{broken'),false);assert.equal(loaded.restore('{"version":9}'),false);
});
test('walls block movement, path targets, and line-of-sight attacks',()=>{
  const g=arena(),p=g.player;
  const before={...p};moveBody(g.world,p,10000,0);assert.ok(walkable(g.world,p.x,p.y,p.radius));assert.ok(p.x<76*TILE);assert.equal(pathTo(g.world,before,{x:0,y:0}).length,0);
  assert.equal(lineClear(g.world,START,{x:0,y:0}),false);
});
test('hits create bounded recoil and a weapon-specific swing without locking player movement',()=>{
  const g=arena(),p=g.player,m=spawnMonster('slug',p.x+40,p.y,1);g.monsters=[m];g.tick(.02);
  assert.equal(g.swing.kind,'dagger');assert.ok(g.effects.some(e=>e.kind==='impact'));assert.ok(m.impulseX>0);const x=p.x;
  advance(g,.3,{x:1,y:0});assert.ok(p.x>x+35);assert.ok(g.swing===null);assert.ok(walkable(g.world,m.x,m.y,m.radius));
});
test('holding the same enemy target does not keep resetting the attack timer',()=>{
  const g=arena(),p=g.player,m=spawnMonster('slug',p.x+38,p.y,1);g.monsters=[m];reveal(g.world,p);g.target=m.id;p.attack=.08;g.command(m.x,m.y);assert.equal(p.attack,.08);g.tick(.05);g.command(m.x,m.y);g.tick(.05);assert.ok(m.hp<28);
});
test('spider gait advances while walking, stops when planted, and crowd motion is stable across frame rates',()=>{
  const g=arena(),p=g.player,m=spawnMonster('spider',p.x+140,p.y,1);g.monsters=[m];p.attack=99;advance(g,.4);assert.ok(m.walk>0);assert.ok(m.turn>Math.PI/4);const walked=m.walk;g.monsters[0].aggro=false;m.x=p.x+400;advance(g,.2);assert.equal(m.walk,walked);
  const simulate=dt=>{const a=arena();a.player.hp=a.player.maxHp=1000;a.player.attack=99;for(let i=0;i<8;i++){const angle=i*Math.PI/4;a.monsters.push(spawnMonster('spider',a.player.x+Math.cos(angle)*50,a.player.y+Math.sin(angle)*50,i));}for(let t=0;t<1;t+=dt)a.tick(dt,{x:1,y:0});return a.player.x;};
  assert.ok(Math.abs(simulate(1/30)-simulate(1/120))<7,'surround escape speed is frame-rate independent');
});
