import { createWorld, START, EXIT, TILE, moveBody, pathTo, lineClear, reveal, walkable } from './world.js';
export const SAVE_KEY='fallhacker.weeping-hollow.v1';
export const WEAPONS={
  dagger:{name:'Dagger',min:[7,10],max:[10,13],reach:46,interval:.76,icon:'†'},
  sword:{name:'Short sword',min:[9,12],max:[13,16],reach:56,interval:.94,icon:'⚔'},
  spear:{name:'Cave spear',min:[8,11],max:[12,15],reach:82,interval:1.1,icon:'↟'},
};
export const MONSTERS={
  bat:{name:'Singlewing',hp:16,speed:110,damage:9,range:30,interval:1.32,windup:.32,radius:11,sprite:4},
  spider:{name:'Spindler',hp:22,speed:73,damage:10,range:34,interval:1.58,windup:.42,radius:13,sprite:5},
  slug:{name:'Silk slug',hp:28,speed:38,damage:12,range:40,interval:1.9,windup:.62,radius:17,sprite:6},
};
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export function rollWeapon(kind,rng=Math.random) {
  const d=WEAPONS[kind],roll=([a,b])=>a+Math.floor(rng()*(b-a+1));
  return {kind,name:d.name,min:roll(d.min),max:roll(d.max),reach:d.reach,interval:d.interval};
}
export function spawnMonster(kind,x,y,id) {
  const d=MONSTERS[kind];return {id,kind,x,y,hp:d.hp,maxHp:d.hp,radius:d.radius,cooldown:.4+(id%5)*.13,windup:0,aggro:false,flash:0,phase:id*1.7,path:[],repath:0};
}
export class Game {
  constructor({rng=Math.random}={}) {
    this.rng=rng;this.world=createWorld();this.time=0;this.effects=[];this.events=[];this.loot=[];this.trails=[];this.kills=0;this.finished=false;this.swing=null;this.impact=null;
    this.player={...START,radius:10,hp:100,maxHp:100,potions:5,gold:0,level:1,heal:0,slow:0,attack:0,charge:0,armed:false,face:1,flash:0};
    this.weapons=[{kind:'dagger',name:'Worn dagger',min:7,max:10,reach:46,interval:.8}];this.equipped=0;this.target=null;this.path=[];
    this.monsters=[];let id=0;
    const add=(kind,x,y)=>this.monsters.push(spawnMonster(kind,x*TILE,y*TILE,id++));
    add('bat',14,40);add('spider',16,32);add('bat',19,29);add('slug',14,28);
    add('spider',25,23);add('bat',28,21);
    for(const [kind,x,y] of [['spider',31,36],['spider',35,34],['bat',37,37],['slug',36,39],['spider',39,35]])add(kind,x,y);
    for(const [kind,x,y] of [['bat',32,19],['spider',36,17],['slug',39,21],['bat',41,19]])add(kind,x,y);
    add('spider',46,36);add('slug',50,33);add('bat',48,18);
    // Eight enemies can occupy the chamber's attack ring without hard body locks.
    for(let i=0;i<8;i++)add(['bat','spider','spider','slug'][i%4],58+Math.cos(i*Math.PI/4)*4,23+Math.sin(i*Math.PI/4)*3.5);
    add('slug',64,10);add('spider',67,8);
    this.loot.push({id:'first-potion',kind:'potion',x:13*TILE,y:41*TILE,born:-10});
    this.loot.push({id:'first-sword',kind:'weapon',weapon:rollWeapon('sword',rng),x:17*TILE,y:30*TILE,born:-10});
    this.loot.push({id:'first-spear',kind:'weapon',weapon:rollWeapon('spear',rng),x:34*TILE,y:36*TILE,born:-10});
    reveal(this.world,this.player);
  }
  get weapon(){return this.weapons[this.equipped];}
  emit(text){this.events.push(text);}
  command(x,y) {
    if(this.player.hp<=0||this.finished)return;
    const point={x,y},enemy=this.monsters.filter(m=>m.hp>0&&distance(m,point)<Math.max(25,m.radius+9)&&this.world.seen[Math.floor(m.y/TILE)*76+Math.floor(m.x/TILE)]).sort((a,b)=>distance(a,point)-distance(b,point))[0];
    if(enemy){if(this.target!==enemy.id)this.player.attack=Math.max(this.player.attack,.12);this.target=enemy.id;this.path=[];}
    else if(walkable(this.world,x,y,10)) {this.target=null;this.path=pathTo(this.world,this.player,point);this.effects.push({kind:'move',x,y,ttl:.55,total:.55});}
    else this.emit('The cave wall blocks the way.');
  }
  arm(){if(this.player.hp>0&&!this.finished&&this.player.charge<=0){this.player.armed=!this.player.armed;return true;}return false;}
  drink(){const p=this.player;if(p.hp<=0||p.hp>=p.maxHp||p.potions<=0||p.heal>0)return false;p.potions--;p.heal=65;this.emit('Restoring 65 life');return true;}
  equip(index){if(index>=0&&index<this.weapons.length){this.equipped=index;this.emit(`${this.weapon.name} equipped`);}}
  attack(enemy) {
    const p=this.player,w=this.weapon,charged=p.armed,range=w.reach*(charged?2:1);
    const victims=charged?this.monsters.filter(m=>m.hp>0&&distance(p,m)<=range+m.radius&&lineClear(this.world,p,m)): [enemy];
    const damage=w.min+Math.floor(this.rng()*(w.max-w.min+1));
    p.attack=w.interval;p.face=Math.atan2(enemy.y-p.y,enemy.x-p.x);
    this.swing={kind:w.kind,charged,angle:p.face,reach:range,ttl:charged?.34:.24,total:charged?.34:.24,side:(this.swingCount=(this.swingCount||0)+1)%2?1:-1};
    this.impact={ttl:charged?.16:.09,total:charged?.16:.09,strength:charged?2.6:1.15,angle:p.face};
    if(charged){p.armed=false;p.charge=8;}
    this.events.push({sound:charged?'charge':'hit',weapon:w.kind});
    for(const m of victims) {
      const hit=damage*(charged?3:1);m.hp-=hit;m.flash=.15;
      const angle=Math.atan2(m.y-p.y,m.x-p.x),force=charged?125:48;
      m.impulseX=Math.cos(angle)*force;m.impulseY=Math.sin(angle)*force;m.stagger=charged?.09:.045;
      this.effects.push({kind:'impact',x:m.x,y:m.y-18,angle,charged,ttl:charged?.3:.2,total:charged?.3:.2});
      this.effects.push({kind:'number',text:`${hit}`,x:m.x,y:m.y-26,ttl:.7,total:.7,color:charged?'#e4c489':'#e4e9dd'});
      if(m.hp<=0)this.kill(m);
    }
  }
  kill(m) {
    this.kills++;this.effects.push({kind:'death',x:m.x,y:m.y,angle:Math.atan2(m.y-this.player.y,m.x-this.player.x),ttl:.65,total:.65,sprite:MONSTERS[m.kind].sprite});
    const offset=()=>this.rng()*22-11;
    this.loot.push({id:`gold-${m.id}`,kind:'gold',amount:3+Math.floor(this.rng()*9),x:m.x+offset(),y:m.y+offset(),born:this.time});
    if(this.rng()<.72)this.loot.push({id:`potion-${m.id}`,kind:'potion',x:m.x+offset(),y:m.y+offset(),born:this.time});
    if(this.rng()<.22)this.loot.push({id:`weapon-${m.id}`,kind:'weapon',weapon:rollWeapon(['dagger','sword','spear'][Math.floor(this.rng()*3)],this.rng),x:m.x+offset(),y:m.y+offset(),born:this.time});
    if(this.kills%7===0){this.player.level++;this.player.maxHp+=5;this.player.hp=Math.min(this.player.maxHp,this.player.hp+15);this.emit(`Level ${this.player.level} · +5 maximum life`);}
    if(this.target===m.id)this.target=null;
  }
  tick(dt,input={x:0,y:0}) {
    dt=Math.min(dt,.05);this.time+=dt;const p=this.player;
    if(this.swing){this.swing.ttl-=dt;if(this.swing.ttl<=0)this.swing=null;}
    if(this.impact){this.impact.ttl-=dt;if(this.impact.ttl<=0)this.impact=null;}
    for(const e of this.effects)e.ttl-=dt;this.effects=this.effects.filter(e=>e.ttl>0);
    if(p.hp<=0||this.finished)return;
    for(const key of ['attack','charge','slow','flash'])p[key]=Math.max(0,p[key]-dt);
    if(p.heal>0){const h=Math.min(p.heal,52*dt);p.hp=Math.min(p.maxHp,p.hp+h);p.heal-=h;}
    const target=this.monsters.find(m=>m.id===this.target&&m.hp>0);
    const manual=Math.hypot(input.x,input.y)>.05;
    if(manual){this.path=[];this.target=null;const len=Math.max(1,Math.hypot(input.x,input.y));this.movePlayer(input.x/len,input.y/len,dt);}
    else {
      if(target&&distance(p,target)>this.weapon.reach+target.radius-5){
        if(!this.path.length||this.time>(this.nextPath||0)){this.path=pathTo(this.world,p,target);this.nextPath=this.time+.35;}
      }else if(target)this.path=[];
      // Follow the furthest visible waypoint instead of stepping tile-to-tile.
      while(this.path.length>1&&lineClear(this.world,p,this.path[1],p.radius))this.path.shift();
      while(this.path.length&&distance(p,this.path[0])<4)this.path.shift();
      if(this.path.length){const dest=this.path[0],d=distance(p,dest);this.movePlayer((dest.x-p.x)/d,(dest.y-p.y)/d,Math.min(dt,d/(p.slow>0?82:145)));}
    }
    // Walk orders take priority; stopping naturally resumes auto-attacks.
    if(!manual&&!this.path.length&&p.attack<=0) {
      const range=this.weapon.reach*(p.armed?2:1),eligible=m=>m.hp>0&&distance(p,m)<=range+m.radius&&lineClear(this.world,p,m);
      const enemy=target&&eligible(target)?target:this.monsters.filter(eligible).sort((a,b)=>distance(p,a)-distance(p,b))[0];
      if(enemy)this.attack(enemy);
    }
    for(const m of this.monsters)if(m.hp>0){m.stepX=m.x;m.stepY=m.y;this.updateMonster(m,dt);}
    this.separate(dt);
    for(const m of this.monsters)if(m.hp>0){const travel=Math.hypot(m.x-m.stepX,m.y-m.stepY);m.walk=(m.walk||0)+travel;m.turn=(m.turn??m.id*Math.PI/4)+travel*.025;m.moving=travel>.1;}
    for(const t of this.trails)t.ttl-=dt;this.trails=this.trails.filter(t=>t.ttl>0);
    if(this.trails.some(t=>distance(t,p)<t.radius+5))p.slow=Math.max(p.slow,.65);
    this.loot=this.loot.filter(drop=>{
      if(distance(p,drop)>36||this.time-drop.born<.5)return true;
      if(drop.kind==='gold'){p.gold+=drop.amount;this.emit(`+${drop.amount} gold`);}
      if(drop.kind==='potion'){p.potions++;this.emit('+1 health potion');}
      if(drop.kind==='weapon'){
        const w=drop.weapon,existing=this.weapons.findIndex(a=>a.kind===w.kind&&a.name!=='Worn dagger');
        if(existing<0){this.weapons.push(w);this.emit(`Found ${w.name.toLowerCase()} · ${w.min}–${w.max}`);}
        else if(w.min+w.max>this.weapons[existing].min+this.weapons[existing].max){this.weapons[existing]=w;this.emit(`Better ${w.name.toLowerCase()} · ${w.min}–${w.max}`);}
        else {p.gold+=4;this.emit('Spare weapon salvaged · +4 gold');}
      }
      return false;
    });
    reveal(this.world,p);
    if(distance(p,EXIT)<44){this.finished=true;this.path=[];this.emit('The silk parts. You have found the way out.');}
  }
  movePlayer(x,y,dt){const p=this.player,speed=p.slow>0?82:145;moveBody(this.world,p,x*speed*dt,y*speed*dt);p.face=Math.atan2(y,x);}
  updateMonster(m,dt) {
    const d=MONSTERS[m.kind],p=this.player,dist=distance(m,p);m.flash=Math.max(0,m.flash-dt);m.phase+=dt;m.cooldown=Math.max(0,m.cooldown-dt);
    if(Math.hypot(m.impulseX||0,m.impulseY||0)>1){moveBody(this.world,m,(m.impulseX||0)*dt,(m.impulseY||0)*dt);const decay=Math.exp(-dt*19);m.impulseX*=decay;m.impulseY*=decay;}
    if(m.stagger>0){m.stagger=Math.max(0,m.stagger-dt);return;}
    if(!m.aggro&&dist<220&&lineClear(this.world,m,p)){m.aggro=true;m.cooldown=Math.max(m.cooldown,.45);}
    if(!m.aggro)return;
    if(dist>560){m.aggro=false;return;}
    if(m.windup>0) {
      m.windup-=dt;
      if(m.windup<=0) {
        if(distance(m,p)<=d.range+p.radius+12&&lineClear(this.world,m,p)) {
          p.hp=Math.max(0,p.hp-d.damage);p.flash=.22;
          if(m.kind==='slug')p.slow=2.5;
          this.effects.push({kind:'number',text:`−${d.damage}`,x:p.x,y:p.y-30,ttl:.75,total:.75,color:'#ff8f88'});
          this.events.push({sound:'hurt'});
        }
        m.cooldown=d.interval;
      }
      return;
    }
    if(dist<d.range+p.radius&&lineClear(this.world,m,p)) {if(m.cooldown<=0)m.windup=d.windup;return;}
    // Stable individual approach angles create a soft eight-sided attack ring.
    const angle=m.id*2.399963,ring=d.range+p.radius-8;
    let dest={x:p.x+Math.cos(angle)*ring,y:p.y+Math.sin(angle)*ring};
    if(!walkable(this.world,dest.x,dest.y,m.radius))dest=p;
    m.repath-=dt;
    if(lineClear(this.world,m,dest,m.radius))m.path=[dest];
    else if(m.repath<=0){m.path=pathTo(this.world,m,p,m.radius);m.repath=.6+(m.id%3)*.08;}
    while(m.path.length&&distance(m,m.path[0])<6)m.path.shift();
    const next=m.path[0];if(next){const len=distance(m,next),step=Math.min(len,d.speed*dt);if(len>.01)moveBody(this.world,m,(next.x-m.x)/len*step,(next.y-m.y)/len*step);}
    if(m.kind==='slug'&&this.time>(m.nextTrail||0)){this.trails.push({x:m.x,y:m.y,radius:19,ttl:5});m.nextTrail=this.time+.4;}
  }
  separate(dt) {
    const alive=this.monsters.filter(m=>m.hp>0);
    // Accumulate separation first: pair iteration order must not shove a crowd
    // back and forth. Only creatures yield; player movement stays authoritative.
    const pushes=alive.map(()=>({x:0,y:0}));
    for(let i=0;i<alive.length;i++) {
      const a=alive[i];
      for(let j=i+1;j<alive.length;j++) {
        const b=alive[j],d=distance(a,b),min=(a.radius+b.radius)*.72;
        if(d>=min)continue;
        const angle=d>.001?Math.atan2(a.y-b.y,a.x-b.x):i*2.4;
        const push=(min-d)*5*dt,dx=Math.cos(angle)*push,dy=Math.sin(angle)*push;
        pushes[i].x+=dx;pushes[i].y+=dy;pushes[j].x-=dx;pushes[j].y-=dy;
      }
      const d=distance(a,this.player),min=a.radius+this.player.radius-6;
      if(d<min){const angle=d>.001?Math.atan2(a.y-this.player.y,a.x-this.player.x):a.id*2.4,push=(min-d)*(1-Math.exp(-dt*18));pushes[i].x+=Math.cos(angle)*push;pushes[i].y+=Math.sin(angle)*push;}
    }
    for(let i=0;i<alive.length;i++){const push=pushes[i],len=Math.hypot(push.x,push.y),scale=len>65*dt?65*dt/len:1;moveBody(this.world,alive[i],push.x*scale,push.y*scale);}
  }
  serialize(){return JSON.stringify({version:1,player:this.player,weapons:this.weapons,equipped:this.equipped,monsters:this.monsters,loot:this.loot,kills:this.kills,finished:this.finished,seen:Array.from(this.world.seen),time:this.time});}
  restore(raw){
    try {
      const s=JSON.parse(raw);
      if(s.version!==1||!Array.isArray(s.weapons)||!s.weapons.length||!Array.isArray(s.monsters)||s.monsters.length!==this.monsters.length||s.seen?.length!==this.world.seen.length||!Number.isFinite(s.player?.hp)||!Number.isFinite(s.player?.x)||!Number.isFinite(s.player?.y)||!walkable(this.world,s.player.x,s.player.y,10))return false;
      if(!s.weapons.every(w=>WEAPONS[w.kind]&&Number.isFinite(w.min)&&Number.isFinite(w.max)&&w.min>0&&w.max>=w.min&&Number.isFinite(w.reach)&&w.reach>0&&Number.isFinite(w.interval)&&w.interval>0)||!s.monsters.every(m=>MONSTERS[m.kind]&&Number.isFinite(m.hp)&&Number.isFinite(m.x)&&Number.isFinite(m.y))||!Array.isArray(s.loot))return false;
      this.player={...this.player,...s.player};this.weapons=s.weapons;this.equipped=clamp(s.equipped||0,0,s.weapons.length-1);this.monsters=s.monsters;this.loot=s.loot;this.kills=s.kills;this.finished=!!s.finished;this.time=s.time||0;this.world.seen.set(s.seen);return true;
    }catch{return false;}
  }
}
