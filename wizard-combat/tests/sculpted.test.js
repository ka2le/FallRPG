import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {SCULPTED,sculptModel,createSculpted,sculptVisual,updateSculpted} from '../src/monsters/sculpted.js';
import {MONSTER_ART} from '../src/monsters/index.js';
import {STATE} from '../src/monsters/rig.js';
import {SPECIES} from '../src/data.js';
import {Combat} from '../src/combat.js';

const states={idle:{},walk:{move:.3,phase:1.1},run:{move:1,phase:4.2},windup:{windup:1},attack:{attack:.7},bite:{attack:.2},hurt:{hurt:1},stun:{stun:1},root:{root:1},dodge:{dodge:-1},dying:{dead:.5},dead:{dead:1}};
const finite=root=>{root.updateMatrixWorld(true);let ok=true;root.traverse(o=>{if(!o.matrixWorld.elements.every(Number.isFinite))ok=false;});return ok;};

test('sculpted species keep their painted portrait and stay on the original hit region',()=>{
  for(const type of Object.keys(SCULPTED)){assert.ok(SPECIES[type],type);assert.ok(MONSTER_ART[type],`${type} needs its rig for portraits`);assert.ok(!SPECIES[type].model3d,`${type} keeps the painted roster's hit sphere`);}
});
test('sculpted geometry is valid, skinned to real bones and within budget',()=>{
  for(const type of Object.keys(SCULPTED)){
    const m=sculptModel(type),g=m.geometry,n=g.attributes.position.count;
    assert.ok(m.triangles>1500&&m.triangles<16000,`${type}: ${m.triangles} triangles`);assert.equal(sculptModel(type),m,'geometry is built once');assert.equal(g.userData.shared,true);
    for(const name of ['position','normal','color','glow','skinWeight'])assert.ok(g.attributes[name].array.every(Number.isFinite),`${type}.${name}`);
    for(let i=0;i<n;i++){
      const w=g.attributes.skinWeight,s=g.attributes.skinIndex,nx=g.attributes.normal.getX(i),ny=g.attributes.normal.getY(i),nz=g.attributes.normal.getZ(i);
      assert.ok(Math.abs(w.getX(i)+w.getY(i)-1)<1e-5,`${type}: weights at ${i}`);assert.ok(s.getX(i)<m.bones.length&&s.getY(i)<m.bones.length);
      assert.ok(Math.abs(Math.hypot(nx,ny,nz)-1)<1e-3,`${type}: normal at ${i}`);
    }
    assert.ok(g.index.array.every(i=>i<n));
    // The model stands on the ground and is roughly as tall as its species size says.
    g.computeBoundingBox();assert.ok(g.boundingBox.min.y>-.03&&g.boundingBox.min.y<.05,`${type} feet at ${g.boundingBox.min.y}`);
    const height=g.boundingBox.max.y/SCULPTED[type].ref;assert.ok(height>.55&&height<.95,`${type} height ${height}`);
  }
});
test('a sculpted creature is two draw calls sharing one geometry and skeleton',()=>{
  for(const type of Object.keys(SCULPTED)){
    const a=createSculpted(type,SPECIES[type].size),b=createSculpted(type,SPECIES[type].size),meshes=[];a.root.traverse(o=>{if(o.isMesh)meshes.push(o);});
    assert.equal(meshes.length,2);assert.equal(meshes[0].geometry,meshes[1].geometry);assert.equal(meshes[0].skeleton,meshes[1].skeleton);
    assert.equal(a.rig.mesh.geometry,b.rig.mesh.geometry);assert.notEqual(a.rig.skeleton,b.rig.skeleton);assert.notEqual(a.rig.mesh.material,b.rig.mesh.material);
  }
});
test('every combat state poses a sculpted creature with finite transforms and returns to rest',()=>{
  for(const type of Object.keys(SCULPTED)){
    const model=createSculpted(type,SPECIES[type].size),rest=model.rig.list.map(b=>b.position.clone());
    for(const [name,extra] of Object.entries(states))for(const t of [0,.37,2.9,13.1]){
      model.pose(Object.assign(STATE(),{t,seed:3},extra));assert.ok(finite(model.root),`${type} in ${name}`);
      assert.ok(model.rig.uniforms.uGlow.value.x>=0&&Number.isFinite(model.rig.uniforms.uGlow.value.y),`${type} glow in ${name}`);
    }
    model.rig.reset();model.rig.list.forEach((b,i)=>{assert.ok(b.position.distanceTo(rest[i])<1e-9);assert.equal(b.quaternion.w,1);});
  }
});
test('Prowler feet stay planted while the body crouches, and reach the ground through the gallop',()=>{
  const model=createSculpted('prowler',1.7),rig=model.rig,paws=['forePawL','forePawR','hindPawL','hindPawR'],at=name=>{rig.root.updateMatrixWorld(true);return rig.root.worldToLocal(rig.bones[name].getWorldPosition(new THREE.Vector3()));};
  model.pose(STATE());const stand=paws.map(at),chest=at('chest').y;
  model.pose(Object.assign(STATE(),{windup:1}));
  assert.ok(at('chest').y<chest-.08,'the wind-up lowers the chest');
  paws.forEach((name,i)=>assert.ok(at(name).distanceTo(stand[i])<.09,`${name} slid ${at(name).distanceTo(stand[i])}`));
  // Over one stride every paw touches down and lifts clear.
  const low=paws.map(()=>9),high=paws.map(()=>0);
  for(let i=0;i<48;i++){model.pose(Object.assign(STATE(),{move:1,phase:i/48*Math.PI*2}));paws.forEach((name,k)=>{const y=at(name).y;low[k]=Math.min(low[k],y);high[k]=Math.max(high[k],y);});}
  paws.forEach((name,k)=>{assert.ok(low[k]<stand[k].y+.06,`${name} never lands: ${low[k]}`);assert.ok(high[k]>stand[k].y+.1,`${name} never lifts: ${high[k]}`);});
});
test('the world driver faces, animates and retires sculpted enemies',()=>{
  const g=new Combat();
  for(const type of Object.keys(SCULPTED)){
    const e=g.enemies.find(e=>e.type===type),def=SPECIES[type],v=sculptVisual(type,def.size,e),scale=def.size/SCULPTED[type].ref;
    assert.equal(updateSculpted(v,e,1/60,def,g,10),true);assert.ok(Math.abs(v.sculpt.root.scale.x-scale)<1e-9);assert.equal(v.sculpt.rig.hull.visible,true);
    // Walking east turns it east; a hostile wind-up squares it up to the player.
    const walker={...e};for(let i=0;i<90;i++){walker.x+=def.speed/60;updateSculpted(v,walker,1/60,def,g,10);}
    assert.ok(Math.abs(Math.sin(v.heading)-1)<.05,`${type} heading ${v.heading}`);assert.ok(v.state.move>.8);assert.ok(v.state.phase>1);
    const p=g.player,hostile={...walker,aggro:true,windup:.3};for(let i=0;i<60;i++)updateSculpted(v,hostile,1/60,def,g,10);
    const want=Math.atan2(p.x-hostile.x,p.z-hostile.z);assert.ok(Math.abs(Math.sin(v.heading-want))<.05&&Math.cos(v.heading-want)>0,`${type} faces the player`);assert.ok(v.state.windup>.9);
    updateSculpted(v,{...hostile,windup:0},1/60,def,g,10);assert.ok(v.attack>.9,'a finished wind-up strikes');
    assert.equal(updateSculpted(v,e,1/60,def,g,80),true);assert.equal(v.sculpt.rig.hull.visible,false,'no outline far away');
    assert.equal(updateSculpted(v,e,-2,def,g,10),true);assert.ok(finite(v.sculpt.root),'a negative first frame is harmless');
    const dead={...e,hp:0};for(let i=0;i<6;i++)assert.equal(updateSculpted(v,dead,.1,def,g,10),true);assert.ok(v.state.dead>.5);
    for(let i=0;i<12;i++)updateSculpted(v,dead,.1,def,g,10);assert.equal(v.sculpt.root.visible,false);
    assert.equal(updateSculpted(v,e,1/60,def,g,10),true);assert.equal(v.sculpt.root.visible,true);assert.equal(v.sculpt.rig.uniforms.uDissolve.value,0);
  }
});
