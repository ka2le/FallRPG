import './style.css';
import {Game,SAVE_KEY} from './game.js';
import {loadArt,Renderer} from './render.js';
import {icon} from './icons.js';
const $=id=>document.getElementById(id),esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let game=new Game(),renderer,started=false,paused=false,packOpen=false,terminalShown=false,lastSave=0,lastNotice=0;
const keys=new Set(),stick={x:0,y:0},welcome=$('welcome'),menu=$('menu');
let audio,muted=false;
let art;
for(const node of document.querySelectorAll('[data-icon]'))node.innerHTML=icon(node.dataset.icon);
try{muted=localStorage.getItem('fallhacker.muted')==='true';const raw=localStorage.getItem(SAVE_KEY);if(raw&&!game.restore(raw))setTimeout(()=>notice('The cave save could not be read. A new descent is ready.'),1000);}catch{setTimeout(()=>notice('Browser storage is unavailable. This descent will not save.'),1000);}
function sound(kind,weapon='dagger'){
  if(muted)return;
  try{
    audio??=new (window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume();
    const osc=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime;
    osc.type=kind==='hurt'?'triangle':'sine';osc.frequency.setValueAtTime(kind==='charge'?160:kind==='hurt'?82:weapon==='spear'?190:weapon==='sword'?125:240,t);osc.frequency.exponentialRampToValueAtTime(35,t+.1);
    gain.gain.setValueAtTime(kind==='charge'?.1:.065,t);gain.gain.exponentialRampToValueAtTime(.001,t+.17);osc.connect(gain);gain.connect(audio.destination);osc.start();osc.stop(t+.18);
    const buffer=audio.createBuffer(1,audio.sampleRate*.12,audio.sampleRate),samples=buffer.getChannelData(0);for(let i=0;i<samples.length;i++)samples[i]=(Math.random()*2-1)*(1-i/samples.length)**3;
    const source=audio.createBufferSource(),noiseGain=audio.createGain(),filter=audio.createBiquadFilter();source.buffer=buffer;filter.type='highpass';filter.frequency.value=kind==='charge'?600:1800;noiseGain.gain.value=kind==='charge'?.075:.04;source.connect(filter);filter.connect(noiseGain);noiseGain.connect(audio.destination);source.start(t);
  }catch{/* Audio is optional; movement and combat never depend on it. */}
}
function notice(text){$('notice').textContent=text;$('notice').classList.add('shown');lastNotice=performance.now();}
let saveFailed=false;
function save(){try{localStorage.setItem(SAVE_KEY,game.serialize());saveFailed=false;}catch{if(!saveFailed){notice('Progress could not save in this browser. Keep this tab open to continue.');saveFailed=true;}}}
function clearInput(){keys.clear();stick.x=stick.y=0;touch=null;holding=false;$('joystick').style.display='none';}
function positionPack(){
  const anchor=$('pack').getBoundingClientRect(),width=$('pack-panel').getBoundingClientRect().width;
  const center=Math.max(width/2+16,Math.min(innerWidth-width/2-16,anchor.left+anchor.width/2));
  $('pack-panel').style.left=`${center-anchor.left}px`;
}
function setPack(open,{focus=true}={}){
  packOpen=open;$('pack-panel').hidden=!open;$('pack').setAttribute('aria-expanded',String(open));hideHint();
  if(open){
    renderWeapons();positionPack();
    const selected=$('weapons').querySelector(`[data-index="${game.equipped}"]`);
    if(focus)selected.focus({preventScroll:true});selected.scrollIntoView({block:'nearest',inline:'center'});
  }else if(focus)$('pack').focus({preventScroll:true});
}
function paintWeapon(canvas,kind){if(!renderer)return;const c=canvas.getContext('2d');c.clearRect(0,0,canvas.width,canvas.height);c.imageSmoothingEnabled=false;renderer.sprite(c,['dagger','sword','spear'].indexOf(kind),canvas.width/2,canvas.height-7,kind==='spear'?68:kind==='sword'?58:45,{weapon:true});}
function weaponDetail(index){const w=game.weapons[index];$('weapon-detail').innerHTML=`<strong>${esc(w.name)}</strong><small>${w.min}–${w.max} damage · ${w.reach} reach · ${w.interval.toFixed(2)}s</small>`;}
let weaponSignature='';
function renderWeapons(){
  const rack=$('weapons'),scroll=rack.scrollLeft,focused=rack.contains(document.activeElement)?document.activeElement.dataset.index:null;
  const w=game.weapon;$('weapons').innerHTML=game.weapons.map((a,i)=>`<button class="weapon-row" data-index="${i}" aria-label="${esc(a.name)} · ${a.min}–${a.max} damage · ${a.reach} reach" aria-pressed="${game.equipped===i}"><canvas class="weapon-art" width="72" height="84" aria-hidden="true"></canvas></button>`).join('');
  for(const b of $('weapons').children)paintWeapon(b.firstElementChild,game.weapons[Number(b.dataset.index)].kind);
  paintWeapon($('pack').querySelector('canvas'),w.kind);weaponDetail(game.equipped);
  $('weapon-name').textContent=w.name;$('weapon-stats').textContent=`${w.min}–${w.max} damage · ${w.reach} reach`;
  weaponSignature=JSON.stringify(game.weapons);rack.scrollLeft=scroll;
  if(focused!==null)rack.querySelector(`[data-index="${focused}"]`)?.focus({preventScroll:true});
}
function pause(reason='pause'){
  if(!started||welcome.open||menu.open)return;
  if(packOpen)setPack(false);paused=true;clearInput();save();
  const dead=reason==='dead',complete=reason==='complete';
  hideHint();
  $('menu-content').innerHTML=`${dead||complete?`<h2>${dead?'Taken by the silk':'Beyond the silk'}</h2><p class="stats">${game.kills} defeated · ${game.player.gold} gold · Level ${game.player.level}</p>`:''}<div class="menu-tools"><button id="audio" class="icon-control" aria-label="${muted?'Enable sound':'Mute sound'}" aria-pressed="${!muted}" data-hint="${muted?'Enable sound':'Mute sound'}">${icon(muted?'muted':'sound')}</button><button id="menu-fullscreen" class="icon-control" aria-label="${document.fullscreenElement?'Exit fullscreen':'Enter fullscreen'}" data-hint="Fullscreen">${icon(document.fullscreenElement?'shrink':'fullscreen')}</button><button id="help" class="icon-control" aria-label="Show controls" aria-expanded="false" data-hint="Controls">${icon('help')}</button></div><div class="pause-actions"><button id="resume" aria-label="${dead?'Wake at the entrance':complete?'Explore the cave':'Return to the cave'}">${icon('play')}<span>${dead?'Wake':'Continue'}</span></button><button id="restart" aria-label="Start a fresh descent">${icon('sword')}<span>Start</span></button></div><div id="help-copy" class="help-copy" hidden><p>Click / tap ground to move. Tap a creature to pursue. Drag or use WASD / arrows to move.</p><p>Stop to attack automatically. Creatures lean back before striking; step out of reach to dodge. Silk slows movement.</p><p>Space / right-click / the blade icon arms your next swing: 3× damage, 2× reach, 8s cooldown.</p><p>Q / vial restores 65 life in 1.25s. I opens weapons. M shows the map. Hold any icon for help. Walk over loot to collect it.</p></div><a class="game-picker-link" href="../" aria-label="Choose another game" data-hint="Choose another game">${icon('back')}</a>`;
  $('resume').onclick=()=>{
    if(dead){Object.assign(game.player,{x:336,y:1440,hp:game.player.maxHp,heal:0,slow:0,armed:false,potions:Math.max(3,game.player.potions)});for(const m of game.monsters){m.aggro=false;m.windup=0;}game.path=[];game.target=null;renderer.camera={x:game.player.x,y:game.player.y};}
    if(complete){game.finished=false;game.player.y+=65;}
    terminalShown=false;menu.close();paused=false;save();$('world').focus();
  };
  $('audio').onclick=()=>{muted=!muted;$('audio').innerHTML=icon(muted?'muted':'sound');$('audio').setAttribute('aria-label',muted?'Enable sound':'Mute sound');$('audio').setAttribute('aria-pressed',String(!muted));$('audio').dataset.hint=muted?'Enable sound':'Mute sound';try{localStorage.setItem('fallhacker.muted',String(muted));}catch{}if(!muted)sound('hit');};
  $('menu-fullscreen').disabled=!document.fullscreenEnabled;$('menu-fullscreen').onclick=toggleFullscreen;
  $('help').onclick=()=>{const open=$('help-copy').hidden;$('help-copy').hidden=!open;$('help').setAttribute('aria-expanded',String(open));};
  $('restart').onclick=()=>{game=new Game();renderer.camera={x:game.player.x,y:game.player.y};terminalShown=false;menu.close();paused=false;renderWeapons();save();notice('A fresh descent');$('world').focus();};
  menu.showModal();
}
function updateHud(){
  const p=game.player,w=game.weapon;
  $('hp-number').textContent=`${Math.ceil(p.hp)} / ${p.maxHp}`;$('hp-fill').style.width=`${p.hp/p.maxHp*100}%`;
  $('hp-meter').setAttribute('aria-valuenow',String(Math.ceil(p.hp)));$('hp-meter').setAttribute('aria-valuemax',String(p.maxHp));
  $('condition').textContent=p.slow>0?'Silkbound':p.heal>0?'Healing':'';
  $('potion-count').textContent=p.potions;$('gold').textContent=p.gold;
  $('potion').disabled=p.potions<=0||p.hp>=p.maxHp||p.heal>0||p.hp<=0;
  $('potion-state').textContent=p.potions<=0?'Empty':p.heal>0?'Healing':p.hp>=p.maxHp?'Full life':'';
  $('potion').setAttribute('aria-label',p.potions<=0?'No health potions':p.heal>0?'Health potion restoring life':p.hp>=p.maxHp?`${p.potions} health potions. Life is full`:`Drink health potion. ${p.potions} remaining. Restores 65 life`);
  $('special').classList.toggle('armed',p.armed);$('special').classList.toggle('cooldown',p.charge>0);$('special').style.setProperty('--cooldown',String(1-p.charge/8));$('special').disabled=p.charge>0||p.hp<=0;
  $('special').setAttribute('aria-pressed',String(p.armed));$('special-state').textContent=p.charge>0?`${p.charge.toFixed(1)}`:'';
  $('special').setAttribute('aria-label',p.armed?'Cancel Charged Strike. Armed for next swing':p.charge>0?`Charged Strike recharging. ${Math.ceil(p.charge)} seconds`:'Arm Charged Strike. Next swing deals triple damage at double reach');
  $('weapon-name').textContent=w.name;$('weapon-stats').textContent=`${w.min}–${w.max} damage · ${w.reach} reach`;
  $('special').dataset.hint=p.armed?'Charged · next swing · tap to cancel':p.charge>0?'Charged Strike · recharging':'Charged Strike · next swing, 3× damage · Space / right-click';
  $('potion').dataset.hint=$('potion').getAttribute('aria-label');
  if($('pack').dataset.kind!==w.kind){paintWeapon($('pack').querySelector('canvas'),w.kind);$('pack').dataset.kind=w.kind;}
  if(packOpen&&weaponSignature!==JSON.stringify(game.weapons))renderWeapons();
}
let touch=null,holding=false,lastCommand=0;
let hintTimer=0,suppressClickUntil=0,lastTouch=0;
let hintAnchor=null;
function hideHint(){clearTimeout(hintTimer);hintAnchor=null;$('control-hint').hidden=true;}
function positionHint(){
  if(!hintAnchor)return;
  const hint=$('control-hint'),rect=hintAnchor.getBoundingClientRect();
  hint.style.left=`${Math.max(120,Math.min(innerWidth-120,rect.left+rect.width/2))}px`;
  hint.style.top=`${rect.top<80?rect.bottom+8:rect.top-54}px`;
}
function showHint(control){
  if(!control?.dataset.hint)return;
  const hint=$('control-hint');(menu.open?menu:welcome.open?welcome:$('game')).append(hint);
  hintAnchor=control;hint.textContent=control.dataset.hint;positionHint();hint.hidden=false;
}
document.addEventListener('pointerover',e=>{if(e.pointerType!=='touch')showHint(e.target.closest('[data-hint]'));});
document.addEventListener('pointerout',e=>{if(e.target.closest('[data-hint]'))hideHint();});
document.addEventListener('focusin',e=>{if(!lastTouch||performance.now()-lastTouch>700)showHint(e.target.closest('[data-hint]'));});
document.addEventListener('keydown',()=>{lastTouch=0;},true);
document.addEventListener('focusout',hideHint);
document.addEventListener('pointerdown',e=>{hideHint();if(e.pointerType==='touch')lastTouch=performance.now();const control=e.target.closest('[data-hint]');if(e.pointerType==='touch'&&control)hintTimer=setTimeout(()=>{showHint(control);suppressClickUntil=performance.now()+900;},450);},true);
document.addEventListener('pointerup',()=>clearTimeout(hintTimer),true);
document.addEventListener('pointercancel',hideHint,true);
document.addEventListener('click',e=>{if(performance.now()<suppressClickUntil&&e.target.closest('[data-hint]')){e.preventDefault();e.stopImmediatePropagation();}},true);
async function toggleFullscreen(){try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{notice('Fullscreen is unavailable in this browser.');}}
$('fullscreen').disabled=!document.fullscreenEnabled;$('fullscreen').onclick=toggleFullscreen;
document.addEventListener('fullscreenchange',()=>{for(const id of ['fullscreen','menu-fullscreen']){const b=$(id);if(b){b.innerHTML=icon(document.fullscreenElement?'shrink':'fullscreen');b.setAttribute('aria-label',document.fullscreenElement?'Exit fullscreen':'Enter fullscreen');b.setAttribute('aria-pressed',String(!!document.fullscreenElement));}}});
const active=()=>started&&!paused&&!welcome.open&&!menu.open;
// Dismiss without swallowing the same tap/click that moves, attacks or uses a
// control outside the rack. In-rack touch gestures remain native horizontal pan.
document.addEventListener('pointerdown',e=>{
  if(packOpen&&!e.target.closest('.weapon-anchor'))setPack(false,{focus:false});
},true);
function command(e){const p=renderer.toWorld(e.clientX,e.clientY);game.command(p.x,p.y);}
const canvas=$('world');
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('pointerdown',e=>{
  if(!active())return;e.preventDefault();canvas.focus({preventScroll:true});
  if(e.button===2){game.arm();return;}
  if(e.pointerType==='touch'){
    if(touch)return;touch={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};canvas.setPointerCapture(e.pointerId);
  }else if(e.button===0){holding=true;command(e);canvas.setPointerCapture(e.pointerId);}
});
canvas.addEventListener('pointermove',e=>{
  if(!active())return;
  if(touch?.id===e.pointerId){const dx=e.clientX-touch.x,dy=e.clientY-touch.y,len=Math.hypot(dx,dy);if(len>10)touch.moved=true;if(touch.moved){const strength=Math.min(1,len/42);stick.x=dx/(len||1)*strength;stick.y=dy/(len||1)*strength;$('joystick').style.cssText=`display:block;left:${touch.x-37}px;top:${touch.y-37}px`;$('joystick').firstElementChild.style.transform=`translate(${stick.x*27}px,${stick.y*27}px) rotate(45deg)`;}}
  else if(holding&&performance.now()-lastCommand>120){command(e);lastCommand=performance.now();}
});
function endPointer(e){
  if(touch?.id===e.pointerId){if(e.type==='pointerup'&&!touch.moved&&active())command(e);touch=null;stick.x=stick.y=0;$('joystick').style.display='none';}
  if(e.pointerType!=='touch')holding=false;
}
for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,endPointer);
window.addEventListener('keydown',e=>{
  const key=e.key.toLowerCase();
  if(key==='escape'){e.preventDefault();if(packOpen)setPack(false);else if(menu.open)$('resume')?.click();else if(started)pause();return;}
  if(!active())return;
  if(packOpen&&e.target.closest?.('#weapons')&&['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){
    e.preventDefault();const buttons=[...$('weapons').children],current=buttons.indexOf(document.activeElement);
    const index=e.key==='Home'?0:e.key==='End'?buttons.length-1:Math.max(0,Math.min(buttons.length-1,current+(e.key==='ArrowRight'?1:-1)));
    buttons[index].focus({preventScroll:true});buttons[index].scrollIntoView({block:'nearest',inline:'center'});return;
  }
  // Space activates a focused control; on the playfield it queues the next strike.
  if(key===' '&&e.target.closest?.('button,a,summary'))return;
  if([' ','arrowup','arrowdown','arrowleft','arrowright'].includes(key))e.preventDefault();
  if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(key))keys.add(key);
  if(!e.repeat){if(key===' ')game.arm();if(key==='q')game.drink();if(key==='i')setPack(true);if(key==='m')toggleMap();}
});
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
window.addEventListener('blur',()=>{clearInput();if(active())pause();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){clearInput();save();if(active())pause();}});
window.addEventListener('pagehide',save);
menu.addEventListener('cancel',e=>{e.preventDefault();$('resume')?.click();});welcome.addEventListener('cancel',e=>e.preventDefault());
$('special').onclick=()=>{if(active())game.arm();};$('potion').onclick=()=>{if(active())game.drink();};$('pack').onclick=()=>{if(started&&!paused)setPack(!packOpen);};$('close-pack').onclick=()=>setPack(false);$('pause').onclick=()=>pause();
let rackGesture=null,rackSwiped=false;
$('weapons').addEventListener('pointerdown',e=>{rackGesture={id:e.pointerId,x:e.clientX,y:e.clientY};rackSwiped=false;});
$('weapons').addEventListener('pointermove',e=>{
  if(rackGesture?.id===e.pointerId&&Math.hypot(e.clientX-rackGesture.x,e.clientY-rackGesture.y)>10){rackSwiped=true;hideHint();}
});
$('weapons').addEventListener('pointercancel',()=>{rackSwiped=true;rackGesture=null;});
$('weapons').addEventListener('pointerup',()=>{rackGesture=null;});
$('weapons').onclick=e=>{
  if(rackSwiped&&e.detail!==0){e.preventDefault();return;}
  const b=e.target.closest('[data-index]');
  if(b){game.equip(Number(b.dataset.index));renderWeapons();setPack(false,{focus:false});save();canvas.focus({preventScroll:true});}
};
for(const type of ['pointerover','focusin'])$('weapons').addEventListener(type,e=>{const b=e.target.closest('[data-index]');if(b)weaponDetail(Number(b.dataset.index));});
$('weapons').addEventListener('pointerleave',()=>weaponDetail(game.equipped));
function toggleMap(){const open=$('minimap').hidden;$('minimap').hidden=!open;$('map-toggle').setAttribute('aria-expanded',String(open));$('map-toggle').setAttribute('aria-label',open?'Hide cave map':'Show cave map');}
$('map-toggle').onclick=toggleMap;
$('enter').onclick=()=>{started=true;welcome.close();clearInput();canvas.focus();sound('hit');};
try {
  art=await loadArt();const vial=art.cells[12];
  const vialStyle=document.querySelector('.vial').style;
  vialStyle.width=`${vial.w/vial.h*30}px`;
  vialStyle.backgroundSize=`${art.atlas.width/vial.w*100}% ${art.atlas.height/vial.h*100}%`;
  vialStyle.backgroundPosition=`${vial.x/(art.atlas.width-vial.w)*100}% ${vial.y/(art.atlas.height-vial.h)*100}%`;
  renderer=new Renderer(canvas,art,game);window.addEventListener('resize',()=>{renderer.resize();clearInput();if(packOpen)positionPack();positionHint();});renderWeapons();updateHud();welcome.showModal();
  if(import.meta.env.DEV)window.fallhacker={get game(){return game;},get renderer(){return renderer;},get paused(){return !active();},save,command:(x,y)=>game.command(x,y)};
  let last=performance.now(),mapTime=0;
  function frame(now){
    const dt=Math.min(.05,(now-last)/1000);last=now;
    if(active()){
      const input={x:stick.x+Number(keys.has('d')||keys.has('arrowright'))-Number(keys.has('a')||keys.has('arrowleft')),y:stick.y+Number(keys.has('s')||keys.has('arrowdown'))-Number(keys.has('w')||keys.has('arrowup'))};
      game.moving=Math.hypot(input.x,input.y)>.05;game.tick(dt,input);
      const messages=game.events.splice(0);for(const message of messages)if(message.sound)sound(message.sound,message.weapon);else notice(message);
      if(game.player.hp<=0&&!terminalShown){terminalShown=true;pause('dead');}
      if(game.finished&&!terminalShown){terminalShown=true;pause('complete');}
      if(now-lastSave>4000){save();lastSave=now;}
    }
    renderer.draw(game,dt);updateHud();if(!$('minimap').hidden&&now-mapTime>180){renderer.minimap(game,$('minimap'));mapTime=now;}
    if(now-lastNotice>3400)$('notice').classList.remove('shown');requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}catch(error){$('load-error').hidden=false;$('load-error').textContent=`The cave art could not load. Reload the page to try again. ${error.message}`;}
