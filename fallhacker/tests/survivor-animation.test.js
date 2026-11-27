import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SurvivorAnimation,SURVIVOR_SHEET} from '../src/survivor-animation.js';

const scene=()=>({time:0,player:{x:100,y:100,face:0},swing:null});
test('survivor has eight authored views, including wrapped and negative headings',()=>{
  const g=scene(),animation=new SurvivorAnimation();
  for(let i=-8;i<16;i++){g.player.face=i*Math.PI/4;assert.equal(animation.sample(g).column,(i+8)%8);}
});
test('walking advances with actual distance, stops at rest and ignores teleports',()=>{
  const g=scene(),animation=new SurvivorAnimation();assert.equal(animation.sample(g).row,0);
  g.moving=true;g.path=[{x:200,y:100}];assert.equal(animation.sample(g).row,0,'pushing against a wall is not walking');
  g.player.x+=6;assert.equal(animation.sample(g).row,1);
  g.player.x+=23;assert.equal(animation.sample(g).row,2);
  assert.equal(animation.sample(g).row,2,'drawing the same tick keeps the walk pose');
  g.time+=.08;assert.equal(animation.sample(g).row,0,'stopping settles to ready');
  g.player.x+=500;assert.equal(animation.sample(g).row,0);
  g.player={x:0,y:0,face:0};assert.equal(animation.sample(g).row,0,'new run resets gait');
});
test('walking has a measured cadence at different render rates and does not flicker during short gaps',()=>{
  for(const fps of [30,60,144]){
    const g=scene(),animation=new SurvivorAnimation();animation.sample(g);
    let previous=0,transitions=0;
    for(let i=1;i<=fps;i++){
      g.time=i/fps;g.player.x+=145/fps;
      const {row}=animation.sample(g);assert.ok(row===1||row===2);
      if(previous&&row!==previous)transitions++;previous=row;
      assert.equal(animation.sample(g).row,row,'an extra render cannot insert idle');
    }
    assert.equal(transitions,5,`${fps} fps: about five step changes per second`);
    g.time+=.04;assert.equal(animation.sample(g).row,previous,'a short path pause retains the step');
    g.time+=.04;assert.equal(animation.sample(g).row,0);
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
test('walking registration keeps the upper body level in all eight views',()=>{
  // Measured opaque head tops in the existing source sheet, before registration.
  const heads=[[65,65,65,67,67,66,66,66],[61,62,62,63,63,63,63,63],[60,61,61,63,62,62,62,62]];
  for(let column=0;column<8;column++){
    const g=scene(),animation=new SurvivorAnimation();g.player.face=column*Math.PI/4;
    const idle=animation.sample(g),top=heads[0][column]/181-idle.anchorY;
    for(const travel of [5,24]){
      g.player.x+=travel;const frame=animation.sample(g);
      const walkTop=heads[frame.row][column]/181-frame.anchorY;
      assert.ok(Math.abs(walkTop-top)*SURVIVOR_SHEET.height<.01,'head stays level while the feet step');
    }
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
