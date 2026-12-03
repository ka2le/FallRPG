// Sculpted (true 3D) versions of the original roster. A species listed here is drawn as a
// skinned model in the world; its painted rig remains the portrait in the HUD and bestiary.
// Add a species by writing a `<name>-3d.js` definition (see seedling-3d.js) and listing it.
import * as THREE from 'three';
import {Rig} from './sculpt-kit.js';
import {STATE} from './rig.js';
import {terrain} from '../landscape.js';
import {seedling3d} from './seedling-3d.js';
import {prowler3d} from './prowler-3d.js';

export const SCULPTED={seedling:seedling3d,prowler:prowler3d};
const TAU=Math.PI*2,models=new Map();
// Geometry is built once per species and shared by every instance.
export function sculptModel(type){let m=models.get(type);if(!m){m=SCULPTED[type].build();models.set(type,m);}return m;}
export function createSculpted(type,size){
  const def=SCULPTED[type],rig=new Rig(sculptModel(type),{outline:def.outline});
  rig.root.scale.setScalar(size/def.ref);rig.root.position.y=-size/2;rig.root.rotation.order='YXZ';def.setup?.(rig);
  return {type,def,rig,root:rig.root,pose(state){rig.reset();def.animate(rig,state);}};
}

const HIT=new THREE.Color(2.3,2.2,2),STUN=new THREE.Color(.78,.92,1.18),DRAIN=new THREE.Color(1.12,.84,1.22),ROOT=new THREE.Color(.86,1.06,.78),SLOW=new THREE.Color(.82,.96,1.16),PLAIN=new THREE.Color(1,1,1);
const turnTo=(from,to)=>{let d=(to-from)%TAU;if(d>Math.PI)d-=TAU;if(d<-Math.PI)d+=TAU;return d;};
// Per-enemy record kept by the world; `attack`, `hurt` are pulsed by combat events.
export function sculptVisual(type,size,e){
  return {sculpt:createSculpted(type,size),state:STATE(),seed:(e.id*.6180339)%1*20,lastX:e.x,lastZ:e.z,speed:0,attack:0,hurt:0,prevWindup:0,deadT:0,heading:(e.id*2.399)%TAU};
}
// Turns combat state into the rig state, faces the model and poses it. Returns false once the death has played out.
export function updateSculpted(v,e,dt,def,game,distance){
  dt=Math.max(0,Math.min(.1,dt));
  const st=v.state,model=v.sculpt,p=game.player,dx=e.x-v.lastX,dz=e.z-v.lastZ,moved=Math.hypot(dx,dz),alive=e.hp>0;
  v.lastX=e.x;v.lastZ=e.z;v.deadT=alive?0:v.deadT+dt;
  if(v.deadT>1.5){model.root.visible=false;return false;}
  model.root.visible=true;
  const speed=dt>0&&moved<3?moved/dt:0;v.speed+=(speed-v.speed)*(1-Math.exp(-10*dt));
  const dodging=e.dodgeTime>0&&!!def.dodge,frac=Math.min(1,v.speed/def.speed);
  if(moved<3&&!dodging)st.phase+=moved/model.def.stride(frac)*TAU;
  // Melee strikes land when the wind-up runs out; ranged shots arrive as events.
  if(v.prevWindup>0&&e.windup<=0&&alive)v.attack=1;v.prevWindup=e.windup;
  v.attack=Math.max(0,v.attack-dt*3.2);v.hurt=Math.max(0,v.hurt-dt*4.5);
  // Face the way it travels; square up to the player to attack, dodge or stand its ground.
  if(alive&&e.freeze<=0){
    const engaged=e.aggro&&(dodging||e.windup>0||v.attack>0||v.speed<def.speed*.25);
    const want=engaged?Math.atan2(p.x-e.x,p.z-e.z):moved>1e-4&&v.speed>.4&&!dodging?Math.atan2(dx,dz):v.heading;
    v.heading+=turnTo(v.heading,want)*(1-Math.exp(-(engaged?14:9)*dt));
  }
  // Lean with the ground so feet stay on a slope.
  const span=def.size*.45,sh=Math.sin(v.heading),ch=Math.cos(v.heading),ease=1-Math.exp(-8*dt);
  const pitch=-Math.atan2(terrain(e.x+sh*span,e.z+ch*span)-terrain(e.x-sh*span,e.z-ch*span),span*2),roll=Math.atan2(terrain(e.x+ch*span,e.z-sh*span)-terrain(e.x-ch*span,e.z+sh*span),span*2);
  v.pitch=(v.pitch||0)+(Math.max(-.5,Math.min(.5,pitch))-(v.pitch||0))*ease;v.roll=(v.roll||0)+(Math.max(-.4,Math.min(.4,roll))-(v.roll||0))*ease;
  model.root.rotation.set(def.flying?0:v.pitch,v.heading,def.flying?0:v.roll);
  st.t=game.time+v.seed;st.seed=v.seed;st.move=alive&&!dodging?frac:0;
  st.windup=e.windup>0?Math.min(1,st.windup+dt*5):Math.max(0,st.windup-dt*7);
  st.attack=v.attack;st.hurt=v.hurt;st.stun=alive&&e.freeze>0?1:0;st.root=e.root>0?1:0;st.slow=e.slow>0?1:0;st.dead=alive?0:Math.min(1,v.deadT/.85);
  // Sideways leap, signed toward the creature's own left.
  st.dodge=dodging?Math.sign(e.dodgeX*Math.cos(v.heading)-e.dodgeZ*Math.sin(v.heading))*Math.sin((1-e.dodgeTime/def.dodge.duration)*Math.PI):0;
  model.pose(st);
  const rig=model.rig,flash=e.flash>0||v.hurt>.75;
  rig.mesh.material.color.copy(flash?HIT:e.freeze>0?STUN:game.beam.time>0&&game.beam.target===e.id?DRAIN:e.root>0?ROOT:e.slow>0?SLOW:PLAIN);
  rig.uniforms.uFlash.value=flash?.1:0;rig.uniforms.uDissolve.value=alive?0:Math.min(1,Math.max(0,(v.deadT-.95)/.5));
  rig.hull.visible=distance<(rig.hull.visible?54:48);
  return true;
}
