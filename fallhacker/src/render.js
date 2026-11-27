import { TILE,COLS,ROWS,EXIT,floorAt } from './world.js';
import { MONSTERS } from './game.js';
import { SurvivorAnimation,SURVIVOR_SHEET,SURVIVOR_WALK_SHEET } from './survivor-animation.js';
const noise=(x,y)=>{const n=Math.sin(x*127.1+y*311.7)*43758.5453;return n-Math.floor(n);};
export async function loadArt() {
  const load=src=>new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>reject(new Error(`Could not load ${src}`));i.src=src;});
  const [atlas,floor,spider,survivor,survivorWalk]=await Promise.all([load(`${import.meta.env.BASE_URL}assets/cave-atlas.png`),load(`${import.meta.env.BASE_URL}assets/cave-floor.png`),load(`${import.meta.env.BASE_URL}assets/spindler-turn-walk.png`),load(`${import.meta.env.BASE_URL}assets/survivor-sword-actions.png`),load(`${import.meta.env.BASE_URL}assets/survivor-walk-cycle.png`)]);
  const c=document.createElement('canvas');c.width=atlas.width;c.height=atlas.height;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(atlas,0,0);const data=ctx.getImageData(0,0,c.width,c.height).data;
  const trim=(x,y,w,h)=>{
    let x1=x+w,y1=y+h,x2=x,y2=y;
    for(let py=Math.ceil(y);py<y+h;py++)for(let px=Math.ceil(x);px<x+w;px++)if(data[(py*c.width+px)*4+3]>35){x1=Math.min(x1,px);y1=Math.min(y1,py);x2=Math.max(x2,px);y2=Math.max(y2,py);}
    return {x:x1,y:y1,w:Math.max(1,x2-x1+1),h:Math.max(1,y2-y1+1)};
  };
  const cells=Array.from({length:16},(_,i)=>trim(Math.round((i%4)*atlas.width/4),Math.round(Math.floor(i/4)*atlas.height/4),Math.floor(atlas.width/4),Math.floor(atlas.height/4)));
  const cell=atlas.width/4,row=atlas.height*3/4;
  const weapons=[trim(cell*2,row,cell*.34,atlas.height/4),trim(cell*2.34,row,cell*.32,atlas.height/4),trim(cell*2.66,row,cell*.34,atlas.height/4)];
  return {atlas,floor,cells,weapons,spider,survivor,survivorWalk};
}
export class Renderer {
  constructor(canvas,art,game) {
    this.canvas=canvas;this.ctx=canvas.getContext('2d');this.art=art;this.camera={x:game.player.x,y:game.player.y};this.props=[];this.buildTerrain(game.world);this.resize();this.reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.fog=document.createElement('canvas');this.fog.width=COLS;this.fog.height=ROWS;this.fogMask=document.createElement('canvas');this.fogMask.width=COLS;this.fogMask.height=ROWS;this.nextFog=-1;
    this.survivorAnimation=new SurvivorAnimation();
  }
  resize() {
    this.scale=innerWidth<600?1.2:1.65;
    this.width=Math.ceil(innerWidth/this.scale);this.height=Math.ceil(innerHeight/this.scale);
    this.canvas.width=this.width;this.canvas.height=this.height;this.ctx.imageSmoothingEnabled=false;
  }
  sprite(ctx,index,x,y,height,options={}) {
    const b=options.weapon?this.art.weapons[index]:this.art.cells[index];if(!b)return;
    const w=b.w/b.h*height;
    ctx.save();ctx.translate(Math.round(x),Math.round(y));if(options.rotate){ctx.translate(0,-height/2);ctx.rotate(options.rotate);ctx.translate(0,height/2);}ctx.globalAlpha=options.alpha??1;
    if(options.flash)ctx.filter='brightness(2)';
    ctx.drawImage(this.art.atlas,b.x,b.y,b.w,b.h,-w/2,-height,w,height);ctx.restore();
  }
  buildTerrain(world) {
    const terrain=document.createElement('canvas');terrain.width=COLS*TILE;terrain.height=ROWS*TILE;const c=terrain.getContext('2d');c.imageSmoothingEnabled=false;
    c.fillStyle='#101b21';c.fillRect(0,0,terrain.width,terrain.height);
    for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++) {
      const n=noise(x,y),px=x*TILE,py=y*TILE;
      if(world.tiles[y*COLS+x]) {
        c.drawImage(this.art.floor,(x%8)*this.art.floor.width/8,(y%8)*this.art.floor.height/8,this.art.floor.width/8,this.art.floor.height/8,px,py,TILE,TILE);
        c.fillStyle='rgba(10,26,29,.2)';c.fillRect(px,py,TILE,TILE);
        if(n>.96){c.fillStyle='#33575b';c.fillRect(px+10,py+18,2,1);}
      }else{
        const tone=15+Math.floor(n*9);c.fillStyle=`rgb(${tone},${tone+9},${tone+13})`;
        c.beginPath();c.moveTo(px+1,py+9);c.lineTo(px+14,py+2);c.lineTo(px+31,py+7);c.lineTo(px+29,py+24);c.lineTo(px+13,py+29);c.lineTo(px+2,py+22);c.fill();
        // Keep buried stone quiet instead of outlining a repeating grid.
      }
    }
    // Vertical cliff faces show the collision edge instead of hiding it with scenery.
    for(let y=1;y<ROWS-1;y++)for(let x=1;x<COLS-1;x++)if(!world.tiles[y*COLS+x]) {
      const px=x*TILE,py=y*TILE,n=noise(x,y);
      if(world.tiles[(y+1)*COLS+x]) {
        c.fillStyle='#070f15';c.fillRect(px,py+TILE-8,TILE,12);
        c.fillStyle='#31434b';c.fillRect(px+1,py+TILE-14,TILE-2,3);c.fillStyle='#23343d';c.fillRect(px+1,py+TILE-11,TILE-2,9);
        c.strokeStyle='#49616a';c.beginPath();c.moveTo(px+3,py+18);c.lineTo(px+15,py+16);c.lineTo(px+29,py+18);c.stroke();
        if(n>.3)this.props.push({x:px+16,y:py+30,index:n>.77?7:n>.55?8:9,h:n>.77?54:40+n*24});
      }
      // Irregular edge stones soften stair-stepped tile silhouettes. They only
      // overlap the collision boundary by a few pixels, so paths stay readable.
      for(const [dx,dy] of [[1,0],[-1,0],[0,-1],[0,1]])if(world.tiles[(y+dy)*COLS+x+dx]){
        for(let i=0;i<3;i++){const offset=5+i*10,r=5+noise(x+i,y)*4,cx=dx?px+(dx>0?TILE-3:3):px+offset,cy=dy?py+(dy>0?TILE-3:3):py+offset;
          const stone=c.createLinearGradient(cx,cy-r,cx,cy+r);stone.addColorStop(0,'#35434a');stone.addColorStop(.4,'#23343c');stone.addColorStop(1,'#102029');c.fillStyle=stone;c.beginPath();c.moveTo(cx-r,cy-r*.4);c.lineTo(cx-r*.3,cy-r);c.lineTo(cx+r*.7,cy-r*.7);c.lineTo(cx+r,cy+r*.5);c.lineTo(cx,cy+r*.8);c.lineTo(cx-r,cy+r*.2);c.fill();}
      }
      if(n>.73&&[[1,0],[-1,0],[0,-1],[0,1]].some(([dx,dy])=>world.tiles[(y+dy)*COLS+x+dx]))this.props.push({x:px+16,y:py+20,index:n>.9?11:10,h:24+n*20});
    }
    this.terrain=terrain;
  }
  toWorld(clientX,clientY){return {x:clientX/innerWidth*this.width+this.camera.x-this.width/2,y:clientY/innerHeight*this.height+this.camera.y-this.height/2};}
  toScreen(x,y){return {x:(x-this.camera.x+this.width/2)*innerWidth/this.width,y:(y-this.camera.y+this.height/2)*innerHeight/this.height};}
  shadow(c,x,y,r){const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'#01060980');g.addColorStop(1,'#01060900');c.save();c.translate(x,y);c.scale(1,.4);c.fillStyle=g;c.translate(-x,-y);c.fillRect(x-r,y-r,r*2,r*2);c.restore();}
  spider(c,m,size){
    const sheet=this.art.spider,dir=((Math.round((m.turn||0)/(Math.PI/4))%8)+8)%8,gait=Math.floor((m.walk||0)/7)%2;
    const sw=sheet.width/8,sh=sheet.height/2;c.save();if(m.flash>0)c.filter='brightness(1.9)';
    // Fixed cell bounds preserve planted-foot registration across every view.
    const height=size*1.65,width=height*sw/sh;
    c.drawImage(sheet,dir*sw,gait*sh,sw,sh,m.x-width/2,m.y+17-height,width,height);c.restore();
  }
  survivor(c,game){
    const p=game.player,swing=game.swing,{column,row,walkPhase,progress,anchorX,anchorY}=this.survivorAnimation.sample(game);
    if(swing&&progress>=.14&&progress<.72){
      const f=(progress-.14)/.58,reach=swing.charged?Math.min(swing.reach,90):36;
      c.save();c.translate(p.x,p.y-16);c.rotate(swing.angle);c.scale(1,.65);
      c.globalAlpha=Math.sin(f*Math.PI)*.65;c.strokeStyle=swing.charged?'#f8dfac':'#d0eee4';c.lineWidth=swing.charged?3:2;
      c.beginPath();c.arc(0,0,reach,-.9+f*.6,.15+f*.8);c.stroke();c.restore();
    }
    c.save();if(p.flash>0)c.filter='brightness(2)';else if(swing?.charged)c.filter='brightness(1.3)';
    // A whole authored cell keeps body, elbow, fingers and blade together.
    if(walkPhase!==null){
      const sheet=this.art.survivorWalk,layout=SURVIVOR_WALK_SHEET,cell=sheet.width/layout.columns,scale=layout.height/cell;
      const sx=Math.round(walkPhase*cell),sy=Math.round(column*sheet.height/layout.rows),width=Math.round((walkPhase+1)*cell)-sx;
      // Keep a fixed scale and registration. Isolate the clear gap above each
      // head, allowing the few boot pixels below the nominal row to stay intact.
      const top=layout.insetTop/layout.sourceCell*cell,bottom=layout.extendBottom/layout.sourceCell*cell,sourceHeight=cell+bottom-top;
      c.drawImage(sheet,sx,sy+top,width,sourceHeight,Math.round(p.x-anchorX*layout.height),Math.round(p.y+5-anchorY*layout.height+top*scale),width*scale,sourceHeight*scale);
    }else{
      const sheet=this.art.survivor,layout=SURVIVOR_SHEET,sw=sheet.width/layout.columns,sh=sheet.height/layout.rows,height=layout.height,width=height*sw/sh;
      c.drawImage(sheet,column*sw,row*sh,sw,sh,Math.round(p.x-anchorX*width),Math.round(p.y+5-anchorY*height),width,height);
    }
    c.restore();
  }
  draw(game,dt) {
    const c=this.ctx,p=game.player,w=this.width,h=this.height;
    const blend=1-Math.exp(-dt*10);this.camera.x+=(p.x-this.camera.x)*blend;this.camera.y+=(p.y+15-this.camera.y)*blend;
    const left=Math.round(this.camera.x-w/2),top=Math.round(this.camera.y-h/2);
    const impact=game.impact&&!this.reducedMotion?game.impact:null,kick=impact?impact.strength*(impact.ttl/impact.total)*Math.sin((1-impact.ttl/impact.total)*Math.PI*2):0;
    c.clearRect(0,0,w,h);c.fillStyle='#0a1118';c.fillRect(0,0,w,h);c.save();c.translate(-left+kick*Math.cos(impact?.angle||0),-top+kick*Math.sin(impact?.angle||0));c.drawImage(this.terrain,0,0);
    for(const t of game.trails){c.strokeStyle=`rgba(180,197,204,${t.ttl/5*.3})`;c.lineWidth=2;c.beginPath();c.moveTo(t.x-17,t.y+4);c.bezierCurveTo(t.x-7,t.y-7,t.x+7,t.y+7,t.x+17,t.y-3);c.stroke();c.lineWidth=1;c.strokeStyle=`rgba(213,221,211,${t.ttl/5*.28})`;c.beginPath();c.moveTo(t.x-12,t.y+6);c.quadraticCurveTo(t.x,t.y-4,t.x+13,t.y+1);c.stroke();}
    // Threshold glow is also the actual exit position.
    const glow=c.createRadialGradient(EXIT.x,EXIT.y,4,EXIT.x,EXIT.y,90);glow.addColorStop(0,'#b3efc07a');glow.addColorStop(1,'#9fefbf00');c.fillStyle=glow;c.fillRect(EXIT.x-90,EXIT.y-90,180,180);
    c.fillStyle='#b4d7b1';for(let i=0;i<5;i++)c.fillRect(EXIT.x-12+i*6,EXIT.y-9-i%2*4,1,15+i%3*5);
    for(const d of game.loot) {
      if(!this.visible(d,left,top))continue;
      const color=d.kind==='gold'?'#cda557':d.kind==='potion'?'#ad4d65':'#98b9c7';
      c.fillStyle=color+'80';c.fillRect(d.x-1,d.y-19,1,4);
      this.sprite(c,d.kind==='gold'?13:d.kind==='potion'?12:['dagger','sword','spear'].indexOf(d.weapon.kind),d.x,d.y, d.kind==='weapon'?25:14,{weapon:d.kind==='weapon'});
      if(d.kind==='weapon'){c.fillStyle='#bcd2cc';c.font='8px monospace';c.textAlign='center';c.fillText(d.weapon.name,d.x,d.y+14);}
    }
    for(const e of game.effects)if(e.kind==='death'){const f=1-e.ttl/e.total;this.sprite(c,e.sprite,e.x+Math.cos(e.angle)*f*12,e.y+9+f*7,39*(1-f*.2),{alpha:(1-f)*.6,rotate:e.angle*.15});}
    const objects=this.props.filter(o=>this.visible(o,left,top));
    for(const m of game.monsters)if(m.hp>0&&this.visible(m,left,top))objects.push({...m,monster:m});
    objects.push({x:p.x,y:p.y,player:true});objects.sort((a,b)=>a.y-b.y);
    for(const o of objects) {
      if(o.monster) {
        const m=o.monster,d=MONSTERS[m.kind],size=m.kind==='slug'?40:m.kind==='spider'?49:42;
        this.shadow(c,m.x,m.y+4,m.radius+8);
        const bob=m.kind==='bat'?Math.sin(game.time*13+m.phase)*4:Math.sin(m.phase*11)*1.2;
        const anticipation=m.windup>0?Math.sin((1-m.windup/d.windup)*Math.PI)*4:0;
        if(m.kind==='spider')this.spider(c,m,size);
        else this.sprite(c,d.sprite,m.x,m.y+8+bob-anticipation,size,{flash:m.flash>0});
        if(m.windup>0){c.strokeStyle='#e5ad80';c.lineWidth=1.4;c.beginPath();c.moveTo(m.x-8,m.y-size-1);c.lineTo(m.x-3,m.y-size-6);c.moveTo(m.x+3,m.y-size-6);c.lineTo(m.x+8,m.y-size-1);c.stroke();}
        if(m.hp<m.maxHp||m.id===game.target){c.fillStyle='#0a0d12';c.fillRect(m.x-15,m.y-size-6,30,4);c.fillStyle='#b8626d';c.fillRect(m.x-14,m.y-size-5,28*m.hp/m.maxHp,2);}
      }else if(o.player) {
        this.shadow(c,p.x,p.y+5,18);
        this.survivor(c,game);
        if(p.heal>0){c.strokeStyle='#d88c9b';c.lineWidth=1;for(let i=0;i<3;i++){const y=p.y-8-((game.time*20+i*11)%38);c.beginPath();c.moveTo(p.x-13+i*12,y);c.lineTo(p.x-13+i*12,y-3);c.stroke();}}
      }else this.sprite(c,o.index,o.x,o.y,o.h);
    }
    for(const e of game.effects) {
      const f=1-e.ttl/e.total;c.globalAlpha=Math.min(1,e.ttl*6);
      if(e.kind==='impact') {
        c.save();c.translate(e.x,e.y);c.rotate(e.angle);c.strokeStyle=e.charged?'#ffe1a2':'#e7f3de';
        for(let i=0;i<(e.charged?9:5);i++){const a=(i-2)*1.17,r=(e.charged?25:14)*f,seed=noise(i,e.x),x=Math.cos(a)*r,y=Math.sin(a)*r*.7;c.lineWidth=i%2?1:2;c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(a)*(3+seed*6)*(1-f),y+Math.sin(a)*4);c.stroke();}
        c.restore();
      }else if(e.kind==='move'){c.strokeStyle='#a0c0b7';c.lineWidth=1;c.beginPath();c.moveTo(e.x-4,e.y-3);c.lineTo(e.x,e.y);c.lineTo(e.x+4,e.y-3);c.stroke();}
    }
    c.globalAlpha=1;
    // Draw darkness in world space so the light stays with the survivor.
    const light=c.createRadialGradient(p.x,p.y,95,p.x,p.y,Math.max(280,w*.64));light.addColorStop(0,'#040a1000');light.addColorStop(.65,'#02070d30');light.addColorStop(1,'#02060bd9');c.fillStyle=light;c.fillRect(left,top,w,h);
    if(this.fogWorld!==game.world||game.time>=this.nextFog){
      this.fogWorld=game.world;const mask=this.fogMask.getContext('2d'),fc=this.fog.getContext('2d');mask.clearRect(0,0,COLS,ROWS);mask.fillStyle='#040910ee';
      for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++)if(!game.world.seen[y*COLS+x])mask.fillRect(x,y,1,1);
      fc.clearRect(0,0,COLS,ROWS);fc.filter='blur(1px)';fc.drawImage(this.fogMask,0,0);fc.filter='none';this.nextFog=game.time+.15;
    }
    // Blur the tiny exploration mask on updates, then sample smoothly. Avoid
    // a full-world blur every frame, particularly on mobile GPUs.
    c.save();c.imageSmoothingEnabled=true;c.drawImage(this.fog,0,0,COLS*TILE,ROWS*TILE);c.restore();
    for(let i=0;i<22;i++) {
      const x=p.x-330+noise(i,8)*660,y=p.y-220+((game.time*23+noise(i,4)*480)%440);
      if(floorAt(game.world,x,y)){c.strokeStyle='#94cbdc33';c.lineWidth=1;c.beginPath();c.moveTo(x,y);c.lineTo(x,y+4);c.stroke();}
    }
    for(const e of game.effects)if(e.kind==='number'){c.globalAlpha=Math.min(1,e.ttl*3);c.font='bold 12px monospace';c.textAlign='center';c.strokeStyle='#0b1016';c.lineWidth=3;c.strokeText(e.text,e.x,e.y-(1-e.ttl/e.total)*22);c.fillStyle=e.color;c.fillText(e.text,e.x,e.y-(1-e.ttl/e.total)*22);}
    c.globalAlpha=1;c.restore();
    if(p.flash>0){c.strokeStyle=`rgba(187,45,65,${p.flash*1.8})`;c.lineWidth=16;c.strokeRect(0,0,w,h);}
  }
  visible(o,left,top){return o.x>left-80&&o.x<left+this.width+80&&o.y>top-80&&o.y<top+this.height+80;}
  minimap(game,canvas) {
    const c=canvas.getContext('2d');c.clearRect(0,0,canvas.width,canvas.height);
    const explored=[];
    let x1=COLS,y1=ROWS,x2=0,y2=0;
    for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++)if(game.world.seen[y*COLS+x]&&game.world.tiles[y*COLS+x]){explored.push({x,y});x1=Math.min(x1,x);y1=Math.min(y1,y);x2=Math.max(x2,x+1);y2=Math.max(y2,y+1);}
    // Fit known passages with equal scale on both axes, leaving a small edge margin.
    const scale=Math.min((canvas.width-20)/Math.max(10,x2-x1),(canvas.height-20)/Math.max(10,y2-y1));
    const ox=(canvas.width-(x2-x1)*scale)/2-x1*scale,oy=(canvas.height-(y2-y1)*scale)/2-y1*scale;
    c.fillStyle='#54706f';for(const {x,y} of explored)c.fillRect(ox+x*scale,oy+y*scale,scale+.2,scale+.2);
    if(game.world.seen[Math.floor(EXIT.y/TILE)*COLS+Math.floor(EXIT.x/TILE)]){c.fillStyle='#c7e0a4';c.fillRect(ox+EXIT.x/TILE*scale-2,oy+EXIT.y/TILE*scale-2,4,4);}
    const px=ox+game.player.x/TILE*scale,py=oy+game.player.y/TILE*scale;
    c.save();c.translate(px,py);c.rotate(game.player.face);c.fillStyle='#f4d19b';c.strokeStyle='#17242b';c.lineWidth=1;c.beginPath();c.moveTo(4,0);c.lineTo(-3,-3);c.lineTo(-2,0);c.lineTo(-3,3);c.closePath();c.fill();c.stroke();c.restore();
  }
}
