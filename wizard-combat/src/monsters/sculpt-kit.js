// Sculpt kit: builds a whole creature as ONE skinned mesh from lofts, balls and blades.
// Colour is painted per vertex, with a baked top light so forms read like the painted rigs,
// two glow channels (eyes, sap) and a dark inverted-hull outline whose weight (`ink`) is set per piece. A creature costs two draw
// calls: body and outline. Geometry is built once per species and shared by every instance.
//
// Conventions: +z is forward, +y up, +x the creature's left; units are metres at the
// species' reference size. Bones only carry offsets at rest (no rest rotation), so an
// animation writes plain rotations in the creature's own axes.
import * as THREE from 'three';

const TAU=Math.PI*2,_c=new THREE.Color();
export const rgb=hex=>{_c.set(hex);return [_c.r,_c.g,_c.b];};
export const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x;
export const lerp=(a,b,t)=>a+(b-a)*t;
export const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
export const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
// Gradient through [t0,colour0,t1,colour1,...].
export function ramp(stops,t){
  if(t<=stops[0])return stops[1];
  for(let i=2;i<stops.length;i+=2)if(t<=stops[i])return mix(stops[i-1],stops[i+1],(t-stops[i-2])/(stops[i]-stops[i-2]));
  return stops[stops.length-1];
}
export const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const len=a=>Math.hypot(a[0],a[1],a[2]),norm=a=>{const l=len(a)||1;return [a[0]/l,a[1]/l,a[2]/l];};
// Cheap repeatable noise for speckle and placement.
export const hash=n=>{const s=Math.sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s);};
const _v=new THREE.Vector3();
export const turn=(q,p)=>{_v.set(p[0],p[1],p[2]).applyQuaternion(q);return [_v.x,_v.y,_v.z];};
// Quaternion that points local +z along `n`, keeping local +y as upright as it can, then rolls about n.
export function facing(n,roll=0,up=[0,1,0]){
  const z=norm(n);let x=cross(up,z);if(len(x)<1e-4)x=cross([0,0,1],z);x=norm(x);const y=cross(z,x);
  const q=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...x),new THREE.Vector3(...y),new THREE.Vector3(...z)));
  return roll?q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),roll)):q;
}
// n+1 points along a smooth curve through the control points.
export function path(points,n){
  const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)),false,'centripetal');
  return Array.from({length:n+1},(_,i)=>{const p=curve.getPoint(i/n);return [p.x,p.y,p.z];});
}

export class Sculpt{
  constructor(){this.xf=null;this.P=[];this.N=[];this.C=[];this.G=[];this.SI=[];this.SW=[];this.I=[];this.bones=[];this.index={};}
  bone(name,parent,at){this.index[name]=this.bones.length;this.bones.push({name,parent:parent==null?-1:this.index[parent],at:[...at]});return this;}
  // Scale everything sculpted from here on about a pivot (null to stop): lets one part be enlarged whole.
  scaleAbout(pivot,k){this.xf=pivot?{pivot,k}:null;return this;}
  _skin(s){
    if(typeof s==='string'){if(!(s in this.index))throw new Error('unknown bone '+s);return [this.index[s],0,1,0];}
    if(!(s[0] in this.index)||!(s[1] in this.index))throw new Error('unknown bone '+s);
    return [this.index[s[0]],this.index[s[1]],1-s[2],s[2]];
  }
  // Parametric patch. f(u,v,i,j) returns {p, c, n?, g?, s}; u wraps unless told otherwise.
  // The surface normal is dP/du × dP/dv, so pieces must run counter-clockwise around their axis.
  surface(nu,nv,f,{wrap=true}={}){
    const base=this.P.length/3,cols=wrap?nu:nu+1,pts=[];
    for(let j=0;j<=nv;j++)for(let i=0;i<cols;i++){const q=f(i/nu,j/nv,i,j);if(this.xf)q.p=add(this.xf.pivot,mul(sub(q.p,this.xf.pivot),this.xf.k));pts.push(q);}
    const at=(i,j)=>pts[j*cols+(wrap?(i%nu+nu)%nu:clamp(i,0,nu))].p;
    const pole=[];for(let j=0;j<=nv;j++)pole.push(len(sub(at(0,j),at(1,j)))<1e-7&&len(sub(at(0,j),at(Math.floor(nu/2),j)))<1e-7);
    for(let j=0;j<=nv;j++)for(let i=0;i<cols;i++){
      const q=pts[j*cols+i];let n=q.n;
      if(!n){
        if(pole[j]){
          // A tip points away from the body of its piece: step inward until a ring centre differs.
          const step=j===0?1:j===nv?-1:(pole[j-1]?1:-1);n=[0,0,0];
          for(let k=j+step;k>=0&&k<=nv&&len(n)<1e-9;k+=step){let c=[0,0,0];for(let m=0;m<cols;m++)c=add(c,at(m,k));n=sub(q.p,mul(c,1/cols));}
          n=len(n)<1e-9?[0,1,0]:norm(n);}
        else{n=cross(sub(at(i+1,j),at(i-1,j)),sub(at(i,Math.min(nv,j+1)),at(i,Math.max(0,j-1))));
          // Next to a tip the lengthwise difference vanishes; reuse the pole direction.
          if(len(n)<1e-12)n=[0,1,0];n=norm(n);}
      }
      const s=this._skin(q.s),g=q.g==null?[0,0]:typeof q.g==='number'?[q.g,0]:q.g,ink=q.k??1;
      this.P.push(q.p[0],q.p[1],q.p[2]);this.N.push(n[0],n[1],n[2]);this.C.push(q.c[0],q.c[1],q.c[2]);this.G.push(g[0],g[1],ink);
      this.SI.push(s[0],s[1],0,0);this.SW.push(s[2],s[3],0,0);
    }
    for(let j=0;j<nv;j++)for(let i=0;i<(wrap?nu:nu);i++){
      const i1=wrap?(i+1)%nu:i+1,a=base+j*cols+i,b=base+j*cols+i1,c=base+(j+1)*cols+i,d=base+(j+1)*cols+i1;
      if(!pole[j])this.I.push(a,b,c);if(!pole[j+1])this.I.push(b,d,c);
    }
    return this;
  }
  // Tube through rings {p, r | rx,ry,ryb, c, s?, g?, fold?}. rx runs along `side`, ry along
  // tangent × side (up for a forward tube), ryb is the lower half when it differs.
  // cap: 0 open, 1 flat, 2 rounded. paint(ring,a,p,sin a) and skinAt(ring,a,p) override per vertex.
  loft(rings,o={}){
    const {sides=8,side=[1,0,0],skin,glow,ink,paint,ridge,skinAt,capA=2,capB=2}=o,n0=rings.length;
    let T=rings.map((r,i)=>{const a=rings[Math.max(0,i-1)].p,b=rings[Math.min(n0-1,i+1)].p;return sub(b,a);});
    for(let i=0;i<n0;i++)T[i]=len(T[i])>1e-9?norm(T[i]):(i?T[i-1]:[0,0,1]);
    const cap=(r,dir,kind)=>{const rx=r.rx??r.r,ry=r.ry??r.r,rb=r.ryb??ry,d=Math.min(rx,ry),z={...r,r:0,rx:0,ry:0,ryb:0};
      if(kind===1)return [z];
      return [{...r,p:add(r.p,mul(dir,d*.45)),rx:rx*.86,ry:ry*.86,ryb:rb*.86},{...r,p:add(r.p,mul(dir,d*.8)),rx:rx*.5,ry:ry*.5,ryb:rb*.5},{...z,p:add(r.p,mul(dir,d*.92))}];};
    let R=[...rings];
    if(capA&&(R[0].rx??R[0].r)>1e-6){const extra=cap(R[0],mul(T[0],-1),capA).reverse();R=[...extra,...R];T=[...extra.map(()=>T[0]),...T];}
    if(capB&&(R[R.length-1].rx??R[R.length-1].r)>1e-6){const last=R.length-1,extra=cap(R[last],T[last],capB);R=[...R,...extra];T=[...T,...extra.map(()=>T[last])];}
    const A=[],B=[];let a0=sub(side,mul(T[0],dot(side,T[0])));if(len(a0)<1e-4)a0=sub([0,0,1],mul(T[0],T[0][2]));if(len(a0)<1e-4)a0=sub([0,1,0],mul(T[0],T[0][1]));
    for(let i=0;i<R.length;i++){const prev=i?A[i-1]:a0;let a=sub(prev,mul(T[i],dot(prev,T[i])));a=len(a)<1e-6?prev:norm(a);A.push(a);B.push(cross(T[i],a));}
    return this.surface(sides,R.length-1,(u,v,i,j)=>{
      const r=R[j],a=u*TAU,ca=Math.cos(a),sa=Math.sin(a),rx=r.rx??r.r,ry=r.ry??r.r,rb=r.ryb??ry,k=ridge?ridge(r,a):1;
      const ex=ca*rx*k,ey=(sa*(sa>0?ry:rb)+(r.fold||0)*rx*ca*ca)*k,p=add(r.p,add(mul(A[j],ex),mul(B[j],ey)));
      return {p,c:paint?paint(r,a,p,sa):r.c,g:r.g??glow,k:ink,s:skinAt?skinAt(r,a,p):(r.s??skin)};
    });
  }
  // Ellipsoid; paint(ux,uy,uz) receives the unit-sphere point before rotation.
  ball(c,rad,o={}){
    const {q,nu=10,nv=6,skin,glow,ink,paint,color}=o;
    return this.surface(nu,nv,(u,v)=>{
      const a=u*TAU,f=(v-.5)*Math.PI,cf=Math.cos(f),ux=cf*Math.cos(a),uy=Math.sin(f),uz=-cf*Math.sin(a);
      let p=[ux*rad[0],uy*rad[1],uz*rad[2]],n=norm([ux/rad[0],uy/rad[1],uz/rad[2]]);
      if(q){p=turn(q,p);n=turn(q,n);}
      return {p:add(c,p),n,c:paint?paint(ux,uy,uz):color,g:glow,k:ink,s:skin};
    });
  }
  // Thorn, tooth or claw: a curved cone from `base` along `dir`.
  spike(base,dir,length,r,cBase,cTip,o={}){
    const {bend=[0,0,0],sides=6,skin,glow,ink,steps=4,side}=o,d=norm(dir),rings=[];
    for(let i=0;i<=steps;i++){const t=i/steps;rings.push({p:add(add(base,mul(d,length*t)),mul(bend,t*t)),r:i===steps?0:r*Math.pow(1-t,.75),c:mix(cBase,cTip,Math.pow(t,.8))});}
    return this.loft(rings,{sides,skin,glow,ink,capA:0,capB:0,side:side||(Math.abs(d[0])>.9?[0,1,0]:[1,0,0])});
  }
  // Leaf or tuft: a thin folded blade along a centreline. width(t) is the half width.
  blade(points,width,o={}){
    const {thick=.006,fold=.2,side=[0,0,-1],sides=8,skin,ink,paint,color,skinAt}=o,n=points.length-1;
    return this.loft(points.map((p,i)=>{const t=i/n,w=Math.max(0,width(t));return {p,rx:w,ry:w>1e-6?thick:0,fold,t,c:color,s:typeof skin==='function'?skin(t):skin};}),{sides,side,ink,paint,skinAt,capA:0,capB:0});
  }
  // Bake a soft top light into the vertex colours and hand back shared geometry.
  build({shade=[.6,1.08]}={}){
    const count=this.P.length/3,C=new Float32Array(this.C);
    for(let i=0;i<count;i++){if(this.G[i*3]+this.G[i*3+1]>.01)continue;const k=lerp(shade[0],shade[1],this.N[i*3+1]*.5+.5);C[i*3]*=k;C[i*3+1]*=k;C[i*3+2]*=k;}
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.N,3));
    g.setAttribute('color',new THREE.BufferAttribute(C,3));g.setAttribute('glow',new THREE.Float32BufferAttribute(this.G,3));
    g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(this.SI,4));g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(this.SW,4));
    g.setIndex(this.I);g.computeBoundingSphere();g.boundingSphere.radius*=1.7;g.userData.shared=true;
    return {geometry:g,bones:this.bones,triangles:this.I.length/3};
  }
}

// ---------- Materials ----------
const DISSOLVE='if(uDissolve>0.){vec2 cell=floor(gl_FragCoord.xy*.5);if(fract(sin(dot(cell,vec2(12.9898,78.233)))*43758.5453)<uDissolve)discard;}\n';
function bodyMaterial(u){
  const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.84,metalness:0});
  m.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,u);
    sh.vertexShader='attribute vec3 glow;varying vec2 vGlow;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvGlow=glow.xy;');
    sh.fragmentShader='uniform vec2 uGlow;uniform vec3 uRim;uniform float uDissolve;uniform float uFlash;uniform float uFill;varying vec2 vGlow;\n'+sh.fragmentShader
      .replace('#include <clipping_planes_fragment>',DISSOLVE+'#include <clipping_planes_fragment>')
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vColor.rgb*(dot(vGlow,uGlow)+uFill)+vec3(uFlash);')
      .replace('#include <opaque_fragment>','outgoingLight+=uRim*pow(1.-saturate(dot(normalize(vViewPosition),normal)),3.);\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey=()=>'sculpt-body';return m;
}
function hullMaterial(u,color){
  const m=new THREE.MeshBasicMaterial({color,side:THREE.BackSide});
  m.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,u);
    sh.vertexShader='attribute vec3 glow;uniform float uOutline;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed+=normalize(normal)*uOutline*glow.z;');
    sh.fragmentShader='uniform float uDissolve;\n'+sh.fragmentShader.replace('#include <clipping_planes_fragment>',DISSOLVE+'#include <clipping_planes_fragment>');
  };
  m.customProgramCacheKey=()=>'sculpt-hull';return m;
}

// ---------- Instance ----------
const _m=new THREE.Matrix4(),_t=new THREE.Vector3(),_p=new THREE.Vector3(),_u=new THREE.Vector3(),_q=new THREE.Vector3(),_j=new THREE.Vector3(),_s=new THREE.Vector3();
const _qa=new THREE.Quaternion(),_qm=new THREE.Quaternion();
export class Rig{
  constructor(model,{outline=.009,outlineColor='#1c130d',rim='#3c4a50',fill=.3}={}){
    const list=model.bones.map(b=>{const o=new THREE.Bone();o.name=b.name;return o;});
    this.bones={};this.rest={};this.list=list;
    model.bones.forEach((b,i)=>{const p=b.parent<0?[0,0,0]:model.bones[b.parent].at;list[i].position.set(b.at[0]-p[0],b.at[1]-p[1],b.at[2]-p[2]);if(b.parent>=0)list[b.parent].add(list[i]);
      this.bones[b.name]=list[i];this.rest[b.name]=list[i].position.clone();});
    const tops=list.filter(b=>!b.parent);tops.forEach(b=>b.updateMatrixWorld(true));
    this.uniforms={uGlow:{value:new THREE.Vector2(1,1)},uRim:{value:new THREE.Color(rim)},uDissolve:{value:0},uFlash:{value:0},uFill:{value:fill},uOutline:{value:outline}};
    this.skeleton=new THREE.Skeleton(list);
    this.mesh=new THREE.SkinnedMesh(model.geometry,bodyMaterial(this.uniforms));tops.forEach(b=>this.mesh.add(b));this.mesh.bind(this.skeleton,new THREE.Matrix4());
    this.hull=new THREE.SkinnedMesh(model.geometry,hullMaterial(this.uniforms,outlineColor));this.hull.bind(this.skeleton,new THREE.Matrix4());this.hull.name='outline';
    this.root=new THREE.Group();this.root.add(this.mesh,this.hull);this.at=model.bones.reduce((o,b)=>(o[b.name]=new THREE.Vector3(...b.at),o),{});
  }
  reset(){for(const b of this.list){b.position.copy(this.rest[b.name]);b.quaternion.identity();b.scale.set(1,1,1);}}
  // A two-bone limb between named bones; lengths and rest directions come from the rest pose.
  limb(parent,upper,lower,end,foot){
    const U=this.at[upper],L=this.at[lower],E=this.at[end];
    return {parent:this.bones[parent],upper:this.bones[upper],lower:this.bones[lower],foot:foot?this.bones[foot]:null,
      l1:U.distanceTo(L),l2:L.distanceTo(E),restU:L.clone().sub(U).normalize(),restL:E.clone().sub(L).normalize(),world:new THREE.Quaternion()};
  }
  // Two-bone IK. `target` is where the limb's end joint should be, in rig space; the middle
  // joint bends toward `pole`. `footQuat` (rig space) keeps the foot level whatever the body does.
  reach(limb,target,pole,footQuat){
    const {parent,upper,lower,foot,l1,l2}=limb;
    parent.updateWorldMatrix(true,false);_m.copy(parent.matrixWorld).invert().multiply(this.root.matrixWorld);
    _t.copy(target).applyMatrix4(_m).sub(upper.position);_p.copy(pole).transformDirection(_m);
    const L=clamp(_t.length(),Math.abs(l1-l2)+1e-4,l1+l2-1e-4);_u.copy(_t).normalize();
    _q.copy(_p).addScaledVector(_u,-_p.dot(_u));if(_q.lengthSq()<1e-8)_q.set(0,0,1).addScaledVector(_u,-_u.z);_q.normalize();
    const cosH=clamp((l1*l1+L*L-l2*l2)/(2*l1*L),-1,1),sinH=Math.sqrt(1-cosH*cosH);
    _j.copy(_u).multiplyScalar(cosH).addScaledVector(_q,sinH);upper.quaternion.setFromUnitVectors(limb.restU,_j);
    _s.copy(_u).multiplyScalar(L).addScaledVector(_j,-l1).normalize();limb.world.setFromUnitVectors(limb.restL,_s);
    lower.quaternion.copy(upper.quaternion).invert().multiply(limb.world);
    if(foot&&footQuat){_m.decompose(_t,_qm,_s);_qa.copy(_qm).multiply(footQuat);foot.quaternion.copy(limb.world).invert().multiply(_qa);}
  }
  dispose(){this.mesh.material.dispose();this.hull.material.dispose();this.skeleton.dispose();}
}
