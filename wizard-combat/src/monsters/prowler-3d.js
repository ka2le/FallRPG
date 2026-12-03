// Thorn Prowler in the round: a bark-plated hound with a moss ruff, thorn spines down the
// back and sap-lit veins along the ribs. Feet are planted by two-bone IK, so the crouch,
// pounce and gallop bend the legs for real. Matches the painted rig (prowler.js).
import * as THREE from 'three';
import {Sculpt,rgb,mix,ramp,lerp,clamp,smooth,add,mul,norm,cross,hash,facing,path} from './sculpt-kit.js';

const TAU=Math.PI*2;
const BARK=[0,rgb('#33261d'),.3,rgb('#684e37'),.7,rgb('#93755a'),1,rgb('#b89a78')],GROOVE=rgb('#1a120d');
const MOSS_L=[0,rgb('#cbe68a'),.5,rgb('#86aa50'),1,rgb('#48682f')],MOSS_D=[0,rgb('#84a84c'),.6,rgb('#4c6e30'),1,rgb('#2c4420')];
const SPINE_A=rgb('#5b4230'),SPINE_B=rgb('#f8efd0'),CLAW=rgb('#efe4c4'),SAP=rgb('#c9ff74'),DARK=rgb('#150e0a');
// Torso cross-sections from rump to chest: [z, centre y, half width, height above, depth below].
const TORSO=[[-.58,.86,.11,.09,.09],[-.47,.845,.21,.14,.19],[-.3,.835,.21,.135,.19],[-.1,.83,.23,.14,.23],[.08,.835,.262,.16,.3],[.24,.845,.27,.175,.335],[.37,.855,.245,.17,.31],[.46,.865,.195,.15,.25]];
// The head is sculpted at wolf scale, then enlarged about the neck joint for the painted rig's heavy skull.
const HEAD=[0,.99,.6],HS=1.3,LX=.225,hp=p=>add(HEAD,mul([p[0]-HEAD[0],p[1]-HEAD[1],p[2]-HEAD[2]],HS));
function torso(z){
  let i=1;while(i<TORSO.length-1&&TORSO[i][0]<z)i++;const a=TORSO[i-1],b=TORSO[i],t=smooth(0,1,clamp((z-a[0])/(b[0]-a[0])));
  return {z,yc:lerp(a[1],b[1],t),rx:lerp(a[2],b[2],t),rt:lerp(a[3],b[3],t),rb:lerp(a[4],b[4],t)};
}
// Point on the flank: `ang` runs from the spine (0) over the side (π/2) to the belly (π).
function flank(z,ang,sx,lift=0){
  const q=torso(z),c=Math.cos(ang),s=Math.sin(ang),ry=c>0?q.rt:q.rb,n=norm([sx*s/q.rx,c/ry,0]);
  return {p:add([sx*q.rx*s,q.yc+c*ry,z],mul(n,lift)),n};
}
const spineSkin=z=>['hips','chest',smooth(-.36,.12,z)];
const RIBS=[.07,-.06,-.19];
const LEGS=[{k:'FL',sx:1,fore:true,trot:.5,gallop:.5},{k:'FR',sx:-1,fore:true,trot:1,gallop:.58},{k:'HL',sx:1,fore:false,trot:0,gallop:0},{k:'HR',sx:-1,fore:false,trot:.5,gallop:.08}];
const gallop=move=>smooth(.35,.6,move);
const X=new THREE.Vector3(1,0,0),FORE_POLE=new THREE.Vector3(0,-.15,-1).normalize(),HIND_POLE=new THREE.Vector3(0,.1,1).normalize();
const _a=new THREE.Vector3(),_qa=new THREE.Quaternion(),_qb=new THREE.Quaternion(),_e=new THREE.Euler();
const LIMP={foreUp:[.55,0,0],foreLo:[-1,0,0],forePaw:[.5,0,0],hindUp:[-.5,0,0],hindLo:[.9,0,0],hindMeta:[-.6,0,0],hindPaw:[.4,0,0]};

export const prowler3d={
  ref:1.7,outline:.011,centre:.08,
  // Metres per full stride cycle: a short trot that opens into a long gallop.
  stride:move=>lerp(1.5,3.6,gallop(move)),
  build(){
    const S=new Sculpt();
    S.bone('root',null,[0,0,0]).bone('body','root',[0,.8,-.02]).bone('hips','body',[0,.84,-.36]).bone('chest','body',[0,.83,.24])
      .bone('ruff','chest',[0,.87,.36]).bone('neck','chest',[0,.9,.42]).bone('head','neck',HEAD).bone('jaw','head',hp([0,.928,.66])).bone('eyes','head',hp([0,1.03,.775]))
      .bone('earL','head',hp([.092,1.07,.62])).bone('earR','head',hp([-.092,1.07,.62]))
      .bone('tail1','hips',[0,.87,-.55]).bone('tail2','tail1',[0,.92,-.74]).bone('tail3','tail2',[0,.975,-.9]);
    for(const [n,sx] of [['L',1],['R',-1]]){
      S.bone('foreUp'+n,'chest',[sx*.21,.8,.3]).bone('foreLo'+n,'foreUp'+n,[sx*LX,.535,.185]).bone('forePaw'+n,'foreLo'+n,[sx*LX,.17,.255]);
      S.bone('hindUp'+n,'hips',[sx*.2,.8,-.4]).bone('hindLo'+n,'hindUp'+n,[sx*LX,.52,-.27]).bone('hindMeta'+n,'hindLo'+n,[sx*LX,.3,-.5]).bone('hindPaw'+n,'hindMeta'+n,[sx*LX,.065,-.445]);
    }
    const bark=(y,lo=.5,hi=1.02)=>ramp(BARK,clamp((y-lo)/(hi-lo)));

    // Torso: deep chest, tucked waist; rib grooves and plate seams are cut and darkened.
    const rings=[];for(let i=0;i<=40;i++){const q=torso(lerp(-.58,.46,i/40));rings.push({p:[0,q.yc,q.z],rx:q.rx,ry:q.rt,ryb:q.rb,z:q.z,s:spineSkin(q.z)});}
    const cut=(z,a)=>{let g=0;for(const r of RIBS)g=Math.max(g,1-Math.abs(z-r)/.022);g=Math.max(0,g)*smooth(.25,.6,Math.abs(Math.cos(a)));
      return Math.max(g,Math.pow(.5+.5*Math.cos(z*40+Math.sin(a)*1.5),14)*.6*smooth(-.2,.5,Math.sin(a)));};
    S.loft(rings,{sides:28,ridge:(r,a)=>1-.035*cut(r.z,a),paint:(r,a,p)=>mix(bark(p[1]),GROOVE,cut(r.z,a)*.7)});
    // Neck and head. The skull is a wedge; the muzzle's flat underside is the upper lip.
    S.loft([{p:[0,.855,.36],rx:.185,ry:.16,ryb:.22,s:'chest'},{p:[0,.905,.46],rx:.165,ry:.145,ryb:.17,s:['chest','neck',.6]},{p:[0,.955,.54],rx:.148,ry:.13,ryb:.14,s:'neck'},{p:[0,.99,.615],rx:.132,ry:.12,ryb:.112,s:['neck','head',.6]}],
      {sides:14,capA:0,capB:0,paint:(r,a,p)=>bark(p[1],.7,1.1)});
    S.scaleAbout(HEAD,HS);
    const SKULL=[[.555,.995,.092,.085,.08],[.63,1,.138,.105,.1],[.7,.997,.132,.1,.094],[.755,.986,.102,.083,.074],[.805,.966,.082,.062,.05],[.89,.953,.07,.052,.036],[.97,.945,.058,.044,.03],[1.008,.941,.042,.032,.022]];
    S.loft(SKULL.map(([z,y,rx,ry,ryb])=>({p:[0,y,z],rx,ry,ryb,z})),{sides:16,skin:'head',paint:(r,a,p,sa)=>mix(ramp(BARK,clamp(.35+sa*.5+(r.z-.6)*.25)),GROOVE,sa<-.3?.35:0)});
    S.ball([0,.951,1.024],[.031,.025,.022],{color:DARK,skin:'head',nu:8,nv:5,ink:.6});
    S.loft([[.66,.905,.088,.032],[.76,.903,.07,.026],[.88,.901,.056,.022],[.975,.902,.042,.018]].map(([z,y,rx,ry])=>({p:[0,y,z],rx,ry})),{sides:10,skin:'jaw',paint:(r,a,p,sa)=>ramp(BARK,sa>0?.3:.55)});
    // Mouth lining stretches between skull and jaw, so an open bite shows a dark red maw.
    S.loft([[.7,.03],[.82,.03],[.94,.022]].map(([z,rx])=>({p:[0,.917,z],rx,ry:.01})),{sides:8,ink:0,capA:1,capB:1,skinAt:(r,a)=>Math.sin(a)>0?'head':'jaw',paint:(r,a,p,sa)=>mix(rgb('#7a1c22'),rgb('#2a090c'),clamp(.5-sa*.5))});
    S.ball([0,.912,.84],[.02,.007,.085],{color:rgb('#a03338'),skin:'jaw',nu:8,nv:4,ink:0});
    for(const sx of [-1,1]){
      S.spike([sx*.042,.922,.968],[0,-1,.12],.062,.014,rgb('#d9cba4'),rgb('#fffbe6'),{skin:'head',sides:5,steps:3,ink:.4,bend:[0,0,-.012]});
      S.spike([sx*.034,.915,.94],[0,1,.1],.04,.01,rgb('#d9cba4'),rgb('#fffbe6'),{skin:'jaw',sides:5,steps:2,ink:.4});
      for(let i=0;i<4;i++){S.spike([sx*(.05+i*.006),.92,.925-i*.034],[0,-1,0],.024-i*.002,.009,rgb('#d9cba4'),rgb('#fffbe6'),{skin:'head',sides:4,steps:2,ink:.3});
        if(i<3)S.spike([sx*(.042+i*.006),.917,.905-i*.036],[0,1,0],.02,.008,rgb('#d9cba4'),rgb('#fffbe6'),{skin:'jaw',sides:4,steps:2,ink:.3});}
      // Eye under a heavy bark brow, set forward for a hunter's stare.
      const n=norm([sx*.72,.34,.6]),at=[sx*.083,1.027,.775],q=facing(n,-sx*.42);
      S.ball(at,[.048,.027,.014],{q,color:DARK,skin:'head',nu:10,nv:5,ink:.3});
      S.ball(add(at,mul(n,.008)),[.037,.018,.011],{q,nu:12,nv:6,glow:[1,0],ink:0,skin:'eyes',paint:(x,y)=>ramp([0,rgb('#fbffd8'),.45,rgb('#d8fb6a'),1,rgb('#7fae25')],Math.hypot(x,y))});
      S.ball(add(at,mul(n,.017)),[.0045,.013,.004],{q,color:rgb('#1d2a06'),skin:'eyes',nu:6,nv:4,ink:0});
      S.loft(path([[sx*.046,1.04,.812],[sx*.092,1.052,.775],[sx*.118,1.038,.715]],5).map((p,i)=>({p,r:.008+.009*Math.sin(i/5*Math.PI),c:mix(rgb('#a08363'),rgb('#5f4935'),i/5)})),{sides:6,skin:'head',ink:.6});
      // Moss tufts at the cheek, then the leaf ear.
      for(const [dz,L] of [[0,.1],[-.035,.085],[.03,.075]]){const b=[sx*.118,.945,.665+dz],tip=add(b,mul(norm([sx*.35,-.8,-.45+dz*4]),L));
        S.blade([b,add(mul(add(b,tip),.5),[sx*.012,0,0]),tip],t=>.028*Math.pow(Math.sin(Math.PI*Math.pow(t*.94+.03,.55)),.8),{side:[0,0,1],fold:.2,sides:6,skin:'head',paint:(r,a,p,sa)=>ramp(dz?MOSS_D:MOSS_L,clamp(r.t*.8+(sx*sa>0?0:.35)))});}
      S.blade(path([[sx*.092,1.065,.62],[sx*.125,1.13,.575],[sx*.155,1.18,.515],[sx*.175,1.205,.46]],8),t=>.046*Math.pow(Math.sin(Math.PI*Math.pow(t,.5)),1.15),{side:[-.85,0,sx*.5],fold:.3,thick:.008,skin:'ear'+(sx>0?'L':'R'),
        paint:(r,a,p,sa)=>sa>0?ramp(MOSS_L,r.t*.8+Math.abs(Math.cos(a))*.3):ramp(MOSS_D,.3+r.t*.6)});
    }
    S.scaleAbout(null);
    // Moss ruff: collars of leaf tufts swept back over the shoulders.
    const COLLAR=[[.53,.955,.155,.14,.15,10,'neck'],[.45,.905,.2,.175,.2,13,'ruff'],[.36,.868,.255,.19,.29,14,'ruff'],[.26,.85,.282,.185,.335,15,'ruff']];
    COLLAR.forEach(([z,yc,rx,rt,rb,count,bone],row)=>{for(let i=0;i<count;i++){
      const ang=(i+.5*(row%2))/count*TAU,c=Math.cos(ang),s=Math.sin(ang),ry=c>0?rt:rb,n=norm([s/rx,c/ry,0]),id=row*31+i,L=(.14+hash(id)*.07)*(c<-.5?.85:1);
      const base=[rx*s*.92,yc+c*ry*.92,z],dir=norm(add(mul(n,.55),[hash(id+.5)*.2-.1,-.12,-.85])),side=norm(cross(n,dir));
      S.blade([base,add(add(base,mul(dir,L*.5)),mul(n,.035)),add(add(base,mul(dir,L)),mul(n,.012))].flatMap((p,k,all)=>k?[mul(add(all[k-1],p),.5),p]:[p]),t=>(.042+hash(id+.3)*.014)*Math.pow(Math.sin(Math.PI*Math.pow(t*.94+.03,.55)),.8),
        {side,fold:.22,thick:.008,sides:6,skin:bone,paint:(r,a,p,sa)=>ramp(hash(id+.7)>.42?MOSS_L:MOSS_D,clamp(r.t*.8+(sa>0?-.12*(1-Math.abs(Math.cos(a))):.4)+Math.abs(Math.cos(a))*.2))});
    }});
    // Bib: tufts hanging down the front of the chest.
    [[0,.8,.5,.17],[.1,.77,.47,.15],[-.1,.77,.47,.15],[.05,.68,.5,.15],[-.06,.67,.5,.14],[.17,.69,.43,.13],[-.17,.69,.43,.13],[0,.58,.47,.13]].forEach(([x,y,z,L],i)=>{
      const base=[x,y,z],n=norm([x*2,-.1,1]),dir=norm([x*1.2,-1,.12]),tip=add(base,mul(dir,L));
      S.blade([base,add(mul(add(base,tip),.5),mul(n,.04)),tip].flatMap((p,k,all)=>k?[mul(add(all[k-1],p),.5),p]:[p]),t=>.05*Math.pow(Math.sin(Math.PI*Math.pow(t*.94+.03,.55)),.8),
        {side:norm(cross(n,dir)),fold:.2,thick:.008,sides:6,skin:'ruff',paint:(r,a,p,sa)=>ramp(i%3?MOSS_L:MOSS_D,clamp(r.t*.8+(sa>0?-.1*(1-Math.abs(Math.cos(a))):.4)+Math.abs(Math.cos(a))*.2))});
    });
    // Thorn spines: a tall row down the spine, a shorter row either side.
    [[.31,.19],[.2,.24],[.085,.235],[-.035,.21],[-.155,.18],[-.275,.155],[-.395,.125],[-.495,.095]].forEach(([z,h],i)=>{
      const q=torso(z);S.spike([0,q.yc+q.rt-.012,z],[0,1,-.5],h,.036,SPINE_A,SPINE_B,{bend:[0,-h*.12,-h*.34],skin:spineSkin(z),sides:7,steps:5,side:[1,0,0]});
      if(i%2===0&&i<7)for(const sx of [-1,1]){const f=flank(z-.06,.5,sx,-.01);S.spike(f.p,add(f.n,[0,.5,-.6]),h*.5,.022,SPINE_A,SPINE_B,{bend:[0,0,-h*.14],skin:spineSkin(z),sides:6,steps:3});}
    });
    // Sap veins: lit strands lying in the rib grooves, joined by one long line under the spine row.
    for(const sx of [-1,1]){
      for(const z of RIBS)S.loft(Array.from({length:9},(_,i)=>({p:flank(z-.012*Math.sin(i/8*Math.PI),lerp(.62,1.95,i/8),sx,.003).p,r:.0085*Math.sin((i+.6)/9.2*Math.PI)**.5,c:SAP})),{sides:5,glow:[0,1],ink:0,skin:spineSkin(z),capA:1,capB:1});
      S.loft(Array.from({length:12},(_,i)=>{const z=lerp(.14,-.44,i/11);return {p:flank(z,.62,sx,.003).p,r:.0065*Math.sin((i+.7)/12.4*Math.PI)**.5,c:SAP,s:spineSkin(z)};}),{sides:5,glow:[0,1],ink:0,capA:1,capB:1});
    }
    // Tail, with its own spines and a moss tip.
    const tailPts=path([[0,.86,-.5],[0,.895,-.66],[0,.945,-.82],[0,.99,-.95],[0,1.012,-1.04]],10);
    S.loft(tailPts.map((p,i)=>{const t=i/10;return {p,r:lerp(.076,.014,Math.pow(t,1.15)),c:bark(p[1]-.02*Math.cos(t*30),.8,1.05),s:t<.12?['hips','tail1',t/.12]:t<.45?['tail1','tail2',smooth(.25,.45,t)]:['tail2','tail3',smooth(.6,.8,t)]};}),{sides:10,capA:0});
    [[2,.1],[4,.11],[6,.09],[8,.065]].forEach(([i,h])=>S.spike(add(tailPts[i],[0,.03,0]),[0,1,-.6],h,.02,SPINE_A,SPINE_B,{bend:[0,0,-h*.3],skin:i<4?'tail1':i<7?'tail2':'tail3',sides:6,steps:3,side:[1,0,0]}));
    for(const [dx,dy,L] of [[0,.01,.17],[.035,-.02,.13],[-.035,-.02,.13]]){const b=tailPts[9];
      S.blade([b,add(b,[dx*1.4,dy+.03,-L*.5]),add(b,[dx*2,dy+.02,-L])].flatMap((p,k,all)=>k?[mul(add(all[k-1],p),.5),p]:[p]),t=>.04*Math.pow(Math.sin(Math.PI*Math.pow(t*.94+.03,.55)),.8),{side:[1,0,0],fold:.2,thick:.007,sides:6,skin:'tail3',
        paint:(r,a,p,sa)=>ramp(dx?MOSS_D:MOSS_L,clamp(r.t*.8+(sa>0?0:.35)))});}
    // Legs. Fore: shoulder, elbow, wrist, paw. Hind: haunch, stifle, hock, paw.
    for(const [n,sx] of [['L',1],['R',-1]]){
      // Bark sleeves: the legs are banded like jointed plates, each seam cut in and darkened.
      const band=y=>Math.pow(.5+.5*Math.cos(y*44+1),5),legRidge=r=>1-.085*band(r.p[1]);
      const legPaint=(r,a,p,sa)=>mix(ramp(BARK,clamp(.22+p[1]*.55+Math.cos(a)*sx*.14+sa*.12)),GROOVE,band(p[1])*.42);
      const dense=list=>list.flatMap((r,i)=>{if(!i)return [r];const q=list[i-1],s=typeof q.s==='string'?q.s:r.s;
        return [...[1/3,2/3].map(t=>({p:[0,1,2].map(k=>lerp(q.p[k],r.p[k],t)),rx:lerp(q.rx,r.rx,t),ry:lerp(q.ry,r.ry,t),s})),r];});
      const U='foreUp'+n,Lo='foreLo'+n,Pw='forePaw'+n;
      S.loft(dense([{p:[sx*.205,.86,.31],rx:.078,ry:.115,s:['chest',U,.5]},{p:[sx*.215,.745,.27],rx:.102,ry:.145,s:U},{p:[sx*LX,.63,.22],rx:.086,ry:.114,s:U},{p:[sx*LX,.535,.195],rx:.07,ry:.088,s:[U,Lo,.5]},
        {p:[sx*LX,.44,.21],rx:.062,ry:.07,s:Lo},{p:[sx*LX,.3,.238],rx:.052,ry:.057,s:Lo},{p:[sx*LX,.17,.255],rx:.047,ry:.052,s:[Lo,Pw,.5]},{p:[sx*LX,.08,.266],rx:.048,ry:.057,s:Pw},{p:[sx*LX,.04,.28],rx:.054,ry:.066,s:Pw}]),{sides:12,ridge:legRidge,paint:legPaint});
      S.spike([sx*LX,.55,.14],[0,.45,-1],.11,.028,SPINE_A,SPINE_B,{skin:U,bend:[0,.02,0]});
      const HU='hindUp'+n,HL='hindLo'+n,HM='hindMeta'+n,HP='hindPaw'+n;
      S.loft(dense([{p:[sx*.19,.88,-.42],rx:.072,ry:.14,s:['hips',HU,.5]},{p:[sx*.205,.76,-.385],rx:.108,ry:.2,s:HU},{p:[sx*.218,.63,-.315],rx:.09,ry:.142,s:HU},{p:[sx*.228,.52,-.27],rx:.07,ry:.09,s:[HU,HL,.5]},
        {p:[sx*.227,.43,-.355],rx:.058,ry:.073,s:HL},{p:[sx*LX,.355,-.445],rx:.048,ry:.058,s:HL},{p:[sx*LX,.3,-.5],rx:.042,ry:.052,s:[HL,HM,.5]},{p:[sx*LX,.2,-.482],rx:.039,ry:.044,s:HM},{p:[sx*LX,.1,-.457],rx:.04,ry:.046,s:HM},{p:[sx*LX,.045,-.432],rx:.046,ry:.057,s:[HM,HP,.6]}]),{sides:12,ridge:legRidge,paint:legPaint});
      S.spike([sx*LX,.31,-.535],[0,.6,-1],.095,.024,SPINE_A,SPINE_B,{skin:HL});
      S.spike([sx*.3,.74,-.46],[sx*.5,.45,-1],.13,.03,SPINE_A,SPINE_B,{skin:HU,bend:[0,.02,-.02]});
      for(const [bone,z] of [[Pw,.305],[HP,-.405]]){
        S.ball([sx*LX,.042,z],[.07,.045,.095],{skin:bone,nu:10,nv:5,paint:(x,y)=>ramp(BARK,.25+y*.2)});
        for(let c=-1;c<=1;c++)S.spike([sx*LX+c*.036,.034,z+.066-Math.abs(c)*.014],[c*.18,-.3,1],.062,.017,rgb('#c9b990'),CLAW,{skin:bone,sides:5,steps:3,ink:.5,bend:[0,-.014,0]});
      }
    }
    return S.build();
  },
  setup(rig){
    rig.legs={};for(const {k,fore} of LEGS){const n=k[1];rig.legs[k]=fore?rig.limb('chest','foreUp'+n,'foreLo'+n,'forePaw'+n,'forePaw'+n):rig.limb('hips','hindUp'+n,'hindLo'+n,'hindMeta'+n,'hindMeta'+n);}
    const hock=rig.at.hindMetaL,paw=rig.at.hindPawL;rig.meta={len:hock.distanceTo(paw),rest:Math.atan2(paw.z-hock.z,hock.y-paw.y)};
    rig.target=new THREE.Vector3();rig.footQ=new THREE.Quaternion();
  },
  animate(rig,s){
    const B=rig.bones,t=s.t,d=s.dead,fall=d*d*(3-2*d),w=s.windup,a=s.attack,h=s.hurt,dg=s.dodge,air=Math.abs(dg),live=1-fall;
    const m=s.move*live,g=gallop(m),mv=Math.min(1,m*5),trot=mv*(1-g),c=s.phase/TAU,stun=s.stun*live,bound=s.root*live;
    // Pounce: forward and up early in the strike, landing as it fades.
    const k=1-a,lunge=a>0?Math.sin(Math.PI*Math.pow(k,.7)):0,breath=Math.sin(t*2.2);
    const flex=Math.cos(TAU*(c+.1))*g,bob=Math.cos(2*TAU*(c-.4));
    const body=B.body;
    body.position.y+=breath*.004*(1-mv)-.05*mv-.03*g+bob*(.045*g+.014*trot)-w*.13+lunge*.1+air*.3-stun*.05+bound*Math.abs(Math.sin(t*9))*.03-fall*.6-Math.max(0,h-.4)*.03;
    body.position.z+=-w*.07+lunge*.42-h*.1+bound*Math.sin(t*9)*.03;body.position.x+=Math.sin(t*.9)*.008*(1-mv)+stun*Math.sin(t*38)*.004;
    body.rotation.set(-.09*Math.cos(TAU*(c-.15))*g+w*.17-lunge*.2-h*.1,0,Math.sin(TAU*c)*.035*trot-dg*.38+h*Math.sin(t*50)*.05+(s.seed%2<1?1:-1)*fall*1.42);
    B.hips.rotation.x=-.22*flex-w*.1+lunge*.12;B.chest.rotation.x=.14*flex+w*.06-lunge*.08;B.chest.rotation.y=Math.sin(TAU*c)*.05*trot;B.hips.rotation.y=-Math.sin(TAU*c)*.06*trot;
    B.ruff.rotation.x=Math.sin(2*TAU*(c-.4)+1.1)*.07*g+w*.08;B.ruff.scale.setScalar(1+breath*.012+w*.05);
    // Legs: each foot follows its stance and swing in rig space, then IK bends the limb to it.
    const stride=prowler3d.stride(m),duty=lerp(.42,.2,g),R=stride*duty/2*mv,tuck=air*.24;
    for(const leg of LEGS){
      const n=leg.k[1],limb=rig.legs[leg.k],u=((c-lerp(leg.trot,leg.gallop,g))%1+1)%1,sw=u<duty?0:(u-duty)/(1-duty),f=u<duty?1-2*u/duty:-Math.cos(Math.PI*sw),lift=u<duty?0:Math.sin(Math.PI*sw);
      const z=f*R*(1-air*.7),splay=1+stun*.3+w*.12,jit=bound*Math.sin(t*28+leg.sx)*.012;
      if(leg.fore){
        const W=rig.at['forePaw'+n];B['foreUp'+n].position.z+=f*.05*mv;
        rig.target.set(W.x*splay,W.y+lift*lerp(.1,.22,g)*mv+tuck+lunge*.2,W.z+z+lunge*.5+jit+w*.03);
        rig.footQ.setFromAxisAngle(X,lift*1.05*mv+air*.9-lunge*.7+Math.max(0,-f-.55)*mv*.8);
        rig.reach(limb,rig.target,FORE_POLE,rig.footQ);
      }else{
        const P=rig.at['hindPaw'+n],th=rig.meta.rest+(.35*f+.5*lift)*mv+air*.5-lunge*.25+w*.2;
        rig.target.set(P.x*splay,P.y+lift*lerp(.08,.17,g)*mv+tuck+Math.cos(th)*rig.meta.len,P.z+z+jit-Math.sin(th)*rig.meta.len);
        rig.footQ.setFromAxisAngle(X,-(th-rig.meta.rest));
        rig.reach(limb,rig.target,HIND_POLE,rig.footQ);
        // Toes stay flat in stance and droop through the swing.
        B['hindPaw'+n].quaternion.copy(rig.footQ).invert().multiply(_qa.setFromAxisAngle(X,lift*.7*mv+air*.6+Math.max(0,-f-.6)*mv*.9+lunge*.3));
      }
      if(fall>0)for(const part of leg.fore?['foreUp','foreLo','forePaw']:['hindUp','hindLo','hindMeta','hindPaw']){const r=LIMP[part];B[part+n].quaternion.slerp(_qb.setFromEuler(_e.set(r[0]*(leg.sx>0?1:.7),0,0)),fall);}
    }
    // Head stays level over the stride, drops to stalk, thrusts with the bite.
    const idle=(1-mv)*live*(1-w)*(1-stun),level=-(body.rotation.x+B.chest.rotation.x);
    B.neck.rotation.set(level*.7+.2*g+w*.32-lunge*.3-h*.3+stun*.5+bound*(-.25+Math.sin(t*9)*.15)+fall*.3,Math.sin(t*.6)*.22*idle+h*.4+stun*Math.sin(t*6)*.2,0);
    B.head.rotation.set(level*.3-w*.2+lunge*.15+Math.sin(t*.8+1)*.05*idle+fall*.2,Math.sin(t*.6-.5)*.18*idle+h*.3,Math.sin(t*.47)*.08*idle+stun*Math.sin(t*6+1)*.12);
    const pant=(.05+.05*Math.sin(t*8))*Math.max(mv,.2)*live,bite=a>.45?1:a/.45;
    B.jaw.rotation.x=pant+w*.5*(1-a)+(a>0?bite*.75:0)+h*.25+bound*(.2+.2*Math.sin(t*9))+fall*.3;
    const twitch=(x,every)=>{const q=(t+x)%every;return q<.22?Math.sin(q/.22*Math.PI):0;};
    for(const [n,sx] of [['L',1],['R',-1]])B['ear'+n].rotation.set(-.7*g-.3*trot-w*.75-h*.5-fall*.4+twitch(sx>0?.7:2.1,4.3)*-.35,0,-sx*(.15*w+.3*stun+.25*fall));
    const q=t%(3.9+(s.seed%1)),blink=q<.12?Math.sin(q/.12*Math.PI):0;
    B.eyes.scale.y=Math.max(.08,1-blink-h*.6-stun*.5+w*.12-fall);
    // Tail: slow sway at rest, streams and pumps with the gallop, stiffens before a pounce.
    const wag=Math.sin(t*1.6)*.22*(1-mv)*live;
    B.tail1.rotation.set(.12*g+.25*flex-w*.3+lunge*.35-h*.3-stun*.45-fall*.5,wag+dg*.5+Math.sin(TAU*c)*.12*trot,0);
    B.tail2.rotation.set(.1*g+.2*Math.cos(TAU*(c-.05))*g-w*.1-stun*.2-fall*.3,Math.sin(t*1.6-.7)*.25*(1-mv)*live+dg*.4,0);
    B.tail3.rotation.set(.18*Math.cos(TAU*(c-.2))*g-fall*.2,Math.sin(t*1.6-1.4)*.3*(1-mv)*live+dg*.3,0);
    rig.uniforms.uGlow.value.set((.95+w*.7+a*.5+Math.sin(t*2.6)*.08)*live,(.5+Math.sin(t*2.1)*.2+w*1+a*.6+g*.3)*live);
  },
};
