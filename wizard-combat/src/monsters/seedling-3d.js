// Briar Seedling in the round: a bark bulb under a dripping moss cap, a two-leaf sprout,
// amber eyes, a briar belt and four scurrying root feet. Matches the painted rig (seedling.js),
// which stays in use for portraits. Reference example for the sculpt format.
import * as THREE from 'three';
import {Sculpt,rgb,mix,ramp,lerp,clamp,smooth,add,mul,norm,cross,sub,hash,facing,path,turn} from './sculpt-kit.js';

const TAU=Math.PI*2;
const BARK=[0,rgb('#3a281b'),.35,rgb('#6a4a31'),.7,rgb('#93693f'),1,rgb('#b08456')],GROOVE=rgb('#24170e');
const MOSS=[0,rgb('#d0ea86'),.5,rgb('#8fbb52'),1,rgb('#4f7a36')],LEAF=[0,rgb('#dcf7a0'),.45,rgb('#97d05f'),1,rgb('#4c8a39')];
const THORN_A=rgb('#8f6f48'),THORN_B=rgb('#f6e9c2'),ROOT_A=rgb('#735238'),ROOT_B=rgb('#2f2118'),DARK=rgb('#170d08');
// Bulb profile: an egg, fuller below the middle. zs flattens it front to back.
const YC=.33,HB=.3,HT=.37,RMAX=.345,ZS=.93;
const bulbR=y=>{const k=(y-YC)/(y<YC?HB:HT);return RMAX*Math.sqrt(Math.max(0,1-k*k));};
// Point on the bulb at azimuth az (0 = front, toward +x) and height y, lifted off the surface.
function onBulb(az,y,lift=0){
  const at=(a,h)=>{const r=bulbR(h);return [Math.sin(a)*r,h,Math.cos(a)*r*ZS];};
  const p=at(az,y),n=norm(cross(sub(at(az+.02,y),at(az-.02,y)),sub(at(az,y+.01),at(az,y-.01))));
  return {p:add(p,mul(n,lift)),n};
}
const FEET=[['rootFL',1,1,0],['rootFR',-1,1,.5],['rootBL',1,-1,.5],['rootBR',-1,-1,0]];

export const seedling3d={
  ref:1.4,outline:.009,
  // Metres travelled per full step cycle.
  stride:()=>.7,
  build(){
    const S=new Sculpt();
    S.bone('root',null,[0,0,0]).bone('hip','root',[0,.1,0]).bone('body','hip',[0,.06,0]).bone('stem','body',[0,.69,0])
      .bone('leafL','stem',[.012,.815,0]).bone('leafR','stem',[-.012,.815,0]).bone('leafBack','stem',[0,.815,-.008]).bone('tendril','stem',[.008,.775,.012])
      .bone('blossom','body',onBulb(.66,.6).p).bone('eyes','body',[0,.405,.31]).bone('mouth','body',[0,.275,.31]);
    for(const [name,sx,sz] of FEET)S.bone(name,'hip',[sx*.15,.115,sz*.12]);

    // Bark bulb with sixteen grooves that wander a little with height.
    S.surface(64,14,(u,v)=>{
      const a=u*TAU,f=(v-.5)*Math.PI,y=YC+Math.sin(f)*(f<0?HB:HT),g=Math.pow(.5+.5*Math.cos(16*a+1.6*Math.sin(y*9)),4)*Math.cos(f),r=RMAX*Math.cos(f)*(1-.04*g);
      const front=Math.max(0,-Math.sin(a)),cheek=front*front*smooth(.16,.3,y)*(1-smooth(.36,.5,y));
      let c=ramp(BARK,clamp((y-.03)/.66+cheek*.25));c=mix(c,GROOVE,g*.62);
      return {p:[Math.cos(a)*r,y,-Math.sin(a)*r*ZS],c,s:'body'};
    });
    // Moss cap: a shell that drips to a scalloped rim, tucked under at the edge.
    const rim=a=>.518+.035*Math.sin(3*a+.6)+.022*Math.sin(7*a+1.9);
    S.surface(48,8,(u,v,i,j)=>{
      const a=-u*TAU,t=Math.min(1,j/7),top=YC+HT+.012,y=top-(top-rim(a))*Math.pow(t,.85)+(j===8?.012:0),r=j===0?0:bulbR(Math.min(y,YC+HT-.002))+(j===8?-.004:.014+.012*Math.sin(t*Math.PI));
      const speck=hash(i*7.3+j*13.1)>.86?.16:0;
      return {p:[Math.cos(a)*r,y,-Math.sin(a)*r*ZS],c:mix(ramp(MOSS,t*.95),rgb('#f2fbc8'),speck),s:'body'};
    });
    // Face: sockets and brows stay on the bark; the lit eyes and the mouth sit on their own bones.
    for(const sx of [-1,1]){
      const e=onBulb(sx*.34,.405,.002),q=facing(e.n,sx*.3);
      S.ball(e.p,[.086,.052,.02],{q,color:DARK,skin:'body',nu:12,ink:.35});
      S.ball(add(e.p,mul(e.n,.012)),[.064,.033,.016],{q,nu:14,nv:8,glow:1,ink:0,skin:'eyes',paint:(x,y)=>ramp([0,rgb('#fff6c8'),.45,rgb('#ffd45e'),1,rgb('#ea8a22')],Math.hypot(x,y))});
      S.ball(add(e.p,mul(e.n,.026)),[.008,.024,.007],{q,color:rgb('#4a2106'),skin:'eyes',nu:6,nv:4,ink:0});
      const brow=[[sx*.6,.484,.012],[sx*.36,.47,.024],[sx*.1,.43,.018]].map(([az,y,l])=>onBulb(az,y,l).p);
      S.loft(path(brow,5).map((p,i)=>({p,r:.012+.011*Math.sin(i/5*Math.PI),c:mix(rgb('#7a5636'),rgb('#4a3220'),i/5)})),{sides:6,skin:'body',ink:.6});
    }
    const m=onBulb(0,.275,.004),mq=facing(m.n);
    S.ball(m.p,[.098,.032,.018],{q:mq,color:DARK,skin:'mouth',nu:12,ink:.5});
    S.ball(add(m.p,mul(m.n,.008)),[.08,.02,.014],{q:mq,nu:12,glow:.55,ink:0,skin:'mouth',paint:(x,y)=>ramp([0,rgb('#ffb04a'),.6,rgb('#b8451c'),1,rgb('#3a1408')],Math.hypot(x,y))});
    for(let i=0;i<5;i++){const x=(i-2)*.031,up=i%2===0;
      S.spike(add(m.p,[x,up?.021:-.021,.012-Math.abs(x)*.12]),[0,up?-1:1,.15],.03,.011,rgb('#cdb98a'),rgb('#fbf1cf'),{skin:'mouth',sides:5,steps:2,ink:.3});}
    // Thorns ring the sides and back; the face stays clear.
    for(const [az,y,l] of [[1.05,.33,.15],[1.4,.2,.12],[.95,.5,.11],[2,.37,.15],[2.5,.21,.12],[2.75,.52,.12],[Math.PI,.4,.16],[1.7,.56,.1]])
      for(const sx of az===Math.PI?[1]:[-1,1]){const t=onBulb(sx*az,y,-.01);S.spike(t.p,add(t.n,[0,.25,0]),l,.03,THORN_A,THORN_B,{bend:[0,l*.22,0],skin:'body'});}
    // Briar belt: a vine wound round the lower bulb, with its own small thorns.
    const belt=[];for(let i=0;i<=44;i++){const a=i/44*TAU;belt.push(onBulb(a,.178+.055*Math.sin(a-1.07),.012));}
    S.loft(belt.map(b=>({p:b.p,r:.017,c:rgb('#7a9a42')})),{sides:6,skin:'body',capA:0,capB:0,side:[0,1,0],paint:(r,a,p,sa)=>mix(rgb('#4c6a2a'),rgb('#b9d97c'),clamp(sa*.5+.5))});
    for(let i=0;i<11;i++){const b=belt[2+i*4],up=i%2?1:-1;S.spike(b.p,add(mul(b.n,.7),[0,up,0]),.045,.012,rgb('#b9a273'),THORN_B,{skin:'body',sides:5,steps:2,ink:.5});}
    // Root feet: each reaches out, then splits into a toe.
    for(const [name,sx,sz] of FEET){
      const k=sz>0?1:.88,pts=path([[sx*.15,.115,sz*.12],[sx*.25*k,.09,sz*.205*k],[sx*.335*k,.04,sz*.285*k],[sx*.42*k,.014,sz*.36*k]],6);
      S.loft(pts.map((p,i)=>({p,r:lerp(.062,.012,Math.pow(i/6,.8)),c:mix(ROOT_A,ROOT_B,i/6)})),{sides:7,skin:name,capA:0,side:[0,1,0]});
      const toe=path([pts[3],[sx*.36*k,.022,sz*.19*k],[sx*.43*k,.012,sz*.2*k]],4);
      S.loft(toe.map((p,i)=>({p,r:lerp(.03,.008,i/4),c:mix(ROOT_A,ROOT_B,.3+i/6)})),{sides:6,skin:name,capA:0,side:[0,1,0]});
    }
    // Sprout: stem, two broad leaves with raised midribs, a small back leaf and a curled tendril.
    S.loft(path([[0,.66,0],[.005,.745,.004],[0,.82,0]],5).map((p,i)=>({p,r:lerp(.026,.017,i/5),c:mix(rgb('#5d8a3a'),rgb('#a9d76c'),i/5),s:i<2?'body':'stem'})),{sides:7,capA:0});
    for(const sx of [-1,1]){
      const bone=sx>0?'leafL':'leafR',line=path([[sx*.012,.815,0],[sx*.14,.9,.014],[sx*.3,.955,.024],[sx*.45,.955,.014],[sx*.55,.92,0]],12);
      S.blade(line,t=>.09*Math.pow(Math.sin(Math.PI*Math.pow(t,.72)),.85),{side:[0,sx*.5,-sx*.87],fold:.24,thick:.007,sides:10,skin:bone,
        paint:(r,a,p,sa)=>{let c=ramp(LEAF,r.t*.9+Math.abs(Math.cos(a))*.18);return sa>0?c:mix(c,rgb('#2c5a22'),.45);}});
      S.loft(line.slice(0,11).map((p,i)=>({p:add(p,[0,.007,0]),r:lerp(.0075,.003,i/10),c:rgb('#efffca')})),{sides:5,skin:bone,capA:0,ink:0});
    }
    S.blade(path([[0,.815,-.008],[0,.9,-.05],[0,.985,-.1],[0,1.03,-.115]],8),t=>.05*Math.pow(Math.sin(Math.PI*Math.pow(t,.8)),.85),{side:[1,0,0],fold:.2,skin:'leafBack',
      paint:(r,a,p,sa)=>mix(rgb('#6aa147'),rgb('#3f7430'),r.t*.6+(sa>0?0:.3))});
    const curl=[[.008,.775,.012],[.07,.8,.05],[.115,.85,.082]];for(let i=1;i<=14;i++){const a=i/14*TAU*1.2-.4,r=.034*(1-i/17);curl.push([.1+Math.cos(a)*r*.8,.875+Math.sin(a)*r,.07+Math.cos(a)*r*.56]);}
    S.loft(path(curl,26).map((p,i)=>({p,r:lerp(.009,.004,i/26),c:mix(rgb('#86b850'),rgb('#c5ec88'),i/26)})),{sides:5,skin:'tendril',capA:0,ink:.7});
    // Blossom on the cap: five petals round a yellow heart.
    const b=onBulb(.66,.6,.03),bq=facing(b.n);
    for(let i=0;i<5;i++){const a=i/5*TAU,dir=[Math.sin(a),Math.cos(a),0];
      S.ball(add(b.p,turn(bq,[dir[0]*.036,dir[1]*.036,.004])),[.025,.04,.008],{q:bq.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),-a)),nu:8,nv:5,skin:'blossom',ink:.6,
        paint:(x,y)=>ramp([0,rgb('#fff3f8'),.6,rgb('#f6b8d3'),1,rgb('#d27fa8')],clamp(y*.5+.5))});}
    S.ball(add(b.p,mul(b.n,.012)),[.017,.017,.012],{q:bq,color:rgb('#ffd45a'),skin:'blossom',nu:8,nv:5,glow:[.12,0],ink:0});
    return S.build();
  },
  // s: rig state (see rig.js STATE). Bones start each frame at rest.
  animate(rig,s){
    const B=rig.bones,t=s.t,d=s.dead,m=s.move*(1-d),w=s.windup,a=s.attack,h=s.hurt,ph=s.phase;
    const breath=Math.sin(t*2.3),hop=Math.abs(Math.sin(ph))*m,stun=s.stun?Math.sin(t*26)*(1-d):0,shake=h*Math.sin(t*55),fall=d*d*(3-2*d);
    const hip=B.hip,body=B.body;
    hip.position.y+=hop*.06-w*.02+Math.sin(a*Math.PI)*.07-fall*.035;hip.position.z+=-w*.05+a*.1+h*-.05;hip.position.x+=s.dodge*.2;
    hip.rotation.set(m*.1-w*.2+a*.32-h*.22+fall*.18,Math.sin(t*.7)*.05*(1-m),Math.sin(ph)*.13*m+stun*.035+shake*.08-s.dodge*.3+fall*.42);
    const sy=1+breath*.025-w*.15+a*.17-h*.1-fall*.34,sx=1-breath*.012+w*.09-a*.07+h*.07+fall*.1;body.scale.set(sx,sy,sx);
    // Feet swing about the vertical like a lizard's, lifting on the way forward.
    for(const [name,sx2,sz,off] of FEET){
      const c=((ph/TAU+off)%1+1)%1,stance=.6,f=c<stance?c/stance*2-1:1-(c-stance)/(1-stance)*2,lift=c<stance?0:Math.sin((c-stance)/(1-stance)*Math.PI);
      const dir=norm([sx2,0,sz]),axis=new THREE.Vector3(-dir[2],0,dir[0]),strain=s.root?Math.sin(t*30+off*9)*.06:0;
      B[name].quaternion.setFromAxisAngle(new THREE.Vector3(0,1,0),sx2*f*.42*m+strain).multiply(new THREE.Quaternion().setFromAxisAngle(axis,lift*.4*m-w*.08+fall*.2-hop*.1));
      B[name].position.y-=hop*.06*.6;
    }
    // Sprout: lags the hop, cocks back on the wind-up, whips forward with the shot, wilts in death.
    B.stem.rotation.set(-w*.35+a*.5+Math.sin(ph*2)*.08*m+fall*.5,0,Math.sin(t*1.3+.4)*.07+stun*.05+fall*.3);B.stem.scale.y=1+a*.18-w*.1;
    const flutter=Math.sin(t*2.1)*.1+Math.sin(t*5.3)*.035,raise=w*.55-a*.6+hop*.25-fall*1.25;
    B.leafL.rotation.set(0,-w*.5+a*.55,flutter+raise);B.leafR.rotation.set(0,w*.5-a*.55,-flutter*.9-raise);
    B.leafBack.rotation.x=Math.sin(t*1.7)*.12-a*.3+w*.25-fall*.8;
    B.tendril.rotation.z=Math.sin(t*2.6)*.16;B.tendril.scale.setScalar(1+Math.sin(t*2.6)*.05);
    B.blossom.rotation.set(Math.sin(t*1.9)*.12,0,Math.sin(t*2.3)*.14);B.blossom.scale.setScalar(1+Math.sin(t*3.1)*.04-fall*.3);
    const k=t%(3.4+(s.seed%1)*1.3),blink=k<.13?Math.sin(k/.13*Math.PI):0;
    B.eyes.scale.set(1+w*.08,Math.max(.06,1-blink*.94-(s.stun?.5:0)+w*.2-h*.5-fall*.95),1);
    B.mouth.scale.set(1+w*.12+a*.1,1+w*1.3+a*2.4+h*.6,1);
    rig.uniforms.uGlow.value.set((.85+w*.9+a*.7+Math.sin(t*3)*.08)*(1-fall),0);
  },
};
