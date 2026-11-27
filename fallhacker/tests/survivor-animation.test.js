import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SurvivorAnimation} from '../src/survivor-animation.js';

const scene=()=>({player:{x:100,y:100,face:0},swing:null});
test('survivor has eight authored views, including wrapped and negative headings',()=>{
  const g=scene(),animation=new SurvivorAnimation();
  for(let i=-8;i<16;i++){g.player.face=i*Math.PI/4;assert.equal(animation.sample(g).column,(i+8)%8);}
});
test('walking advances with actual distance, stops at rest and ignores teleports',()=>{
  const g=scene(),animation=new SurvivorAnimation();assert.equal(animation.sample(g).row,0);
  g.moving=true;g.path=[{x:200,y:100}];assert.equal(animation.sample(g).row,0,'pushing against a wall is not walking');
  g.player.x+=6;assert.equal(animation.sample(g).row,1);
  g.player.x+=7;assert.equal(animation.sample(g).row,2);
  assert.equal(animation.sample(g).row,0,'stopping returns to ready');
  g.player.x+=500;assert.equal(animation.sample(g).row,0);
  g.player={x:0,y:0,face:0};assert.equal(animation.sample(g).row,0,'new run resets gait');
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
