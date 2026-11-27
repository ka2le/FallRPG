import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SurvivorAnimation} from '../src/survivor-animation.js';

const scene=()=>({time:0,player:{x:100,y:100,face:0},swing:null});
test('survivor has eight authored views, including wrapped and negative headings',()=>{
  const g=scene(),animation=new SurvivorAnimation();
  for(let i=-8;i<16;i++){g.player.face=i*Math.PI/4;assert.equal(animation.sample(g).column,(i+8)%8);}
});
test('walking advances with actual distance, stops at rest and ignores teleports',()=>{
  const g=scene(),animation=new SurvivorAnimation();assert.equal(animation.sample(g).walkPhase,null);
  g.moving=true;g.path=[{x:200,y:100}];assert.equal(animation.sample(g).walkPhase,null,'pushing against a wall is not walking');
  g.player.x+=6;assert.equal(animation.sample(g).walkPhase,0);
  g.player.x+=23;assert.equal(animation.sample(g).walkPhase,1);
  assert.equal(animation.sample(g).walkPhase,1,'drawing the same tick keeps the walk pose');
  g.time+=.08;assert.equal(animation.sample(g).walkPhase,null,'stopping settles to ready');
  g.player.x+=500;assert.equal(animation.sample(g).walkPhase,null);
  g.player={x:0,y:0,face:0};assert.equal(animation.sample(g).walkPhase,null,'new run resets gait');
});
test('walking has a measured cadence at different render rates and does not flicker during short gaps',()=>{
  for(const fps of [30,60,144]){
    const g=scene(),animation=new SurvivorAnimation();animation.sample(g);
    let previous=null,transitions=0;
    for(let i=1;i<=fps;i++){
      g.time=i/fps;g.player.x+=145/fps;
      const {walkPhase}=animation.sample(g);assert.ok(walkPhase>=0&&walkPhase<=3);
      if(previous!==null&&walkPhase!==previous)transitions++;previous=walkPhase;
      assert.equal(animation.sample(g).walkPhase,walkPhase,'an extra render cannot insert idle');
    }
    assert.equal(transitions,8,`${fps} fps: four alternating contacts and their passing frames`);
    g.time+=.04;assert.equal(animation.sample(g).walkPhase,previous,'a short path pause retains the step');
    g.time+=.04;assert.equal(animation.sample(g).walkPhase,null);
  }
});
test('small heading changes do not flicker between views, but deliberate turns respond immediately',()=>{
  const g=scene(),animation=new SurvivorAnimation();animation.sample(g);
  for(let i=0;i<20;i++){g.player.face=Math.PI/8+(i%2?.025:-.025);assert.equal(animation.sample(g).column,0);}
  g.player.face=Math.PI/4;assert.equal(animation.sample(g).column,1);
  for(let i=0;i<20;i++){g.player.face=Math.PI/8+(i%2?.025:-.025);assert.equal(animation.sample(g).column,1);}
  g.player.face=-Math.PI/2;assert.equal(animation.sample(g).column,6);
  g.player.face=Math.PI-.01;assert.equal(animation.sample(g).column,4);
  g.player.face=-Math.PI+.01;assert.equal(animation.sample(g).column,4);
});
test('walking visits left contact, right passing, right contact and left passing in every direction',()=>{
  for(let column=0;column<8;column++){
    const g=scene(),animation=new SurvivorAnimation();g.player.face=column*Math.PI/4;
    animation.sample(g);const phases=[];
    for(const travel of [1,18,18,18,18]){g.player.x+=travel;const f=animation.sample(g);phases.push(f.walkPhase);assert.ok(Number.isFinite(f.anchorX)&&Number.isFinite(f.anchorY));}
    assert.deepEqual(phases,[0,1,2,3,0]);
    g.swing={angle:column*Math.PI/4,total:.24,ttl:.12};assert.equal(animation.sample(g).walkPhase,null,'attacks retain their own authored frames');
  }
});
test('every weapon shares the full sword cut, and charged attacks use their own duration',()=>{
  for(const kind of ['dagger','sword','spear'])for(const total of [.24,.34]){
    const g=scene(),animation=new SurvivorAnimation();g.player.face=Math.PI;
    for(const [progress,row] of [[0,3],[.2,4],[.6,5],[.95,0]]){
      g.swing={kind,angle:-Math.PI/2,total,ttl:total*(1-progress)};
      const frame=animation.sample(g);assert.equal(frame.row,row);assert.equal(frame.column,6,'attack faces the target');
    }
    g.swing=null;assert.equal(animation.sample(g).column,4,'movement facing resumes');
  }
});
