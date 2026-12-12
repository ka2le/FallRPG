import {test,expect} from '@playwright/test';
const enter=async page=>{await page.goto('/');await page.getByRole('button',{name:'Enter the cave'}).click();await expect(page.locator('#welcome')).not.toBeVisible();};
test('desktop entry, click movement, queued special, weapon panel and keyboard recovery',async({page})=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));await enter(page);
  // Keep this keyboard-control check independent of creatures consuming the
  // queued strike while focus travels between the pack and playfield.
  await page.evaluate(()=>{fallhacker.game.monsters=[];});
  await page.keyboard.press('Space');await expect(page.locator('#special')).toHaveAttribute('aria-pressed','true');await expect(page.locator('#special')).toHaveClass(/armed/);
  const x=await page.evaluate(()=>fallhacker.game.player.x);await page.keyboard.down('d');await page.waitForTimeout(350);await page.keyboard.up('d');expect(await page.evaluate(()=>fallhacker.game.player.x)).toBeGreaterThan(x+20);
  await page.keyboard.press('i');await expect(page.locator('#pack-panel')).toBeVisible();await page.keyboard.press('Escape');await expect(page.locator('#pack-panel')).toBeHidden();
  const armed=await page.locator('#special').getAttribute('aria-pressed');await page.locator('#pack').focus();await page.keyboard.press('Space');await expect(page.locator('#pack-panel')).toBeVisible();await expect(page.locator('#special')).toHaveAttribute('aria-pressed',armed);await page.keyboard.press('Escape');await page.locator('#world').focus();
  await page.keyboard.press('m');await expect(page.locator('#minimap')).toBeVisible();await page.keyboard.press('Escape');await expect(page.locator('#menu')).toBeVisible();await page.getByRole('button',{name:'Return to the cave'}).click();
  await page.screenshot({path:'artifacts/desktop.png'});expect(errors).toEqual([]);
});
test('right-click arms without moving, targeted pursuit and charged swing happen on attack rhythm',async({page})=>{
  await enter(page);
  await page.evaluate(()=>{const g=fallhacker.game,p=g.player;g.monsters=g.monsters.slice(0,1);Object.assign(g.monsters[0],{x:p.x+75,y:p.y,hp:16,aggro:false,cooldown:5});p.attack=1;});
  const before=await page.evaluate(()=>({x:fallhacker.game.player.x,hp:fallhacker.game.monsters[0].hp}));await page.locator('#world').click({button:'right',position:{x:800,y:450}});
  expect(await page.evaluate(()=>fallhacker.game.player.x)).toBe(before.x);expect(await page.evaluate(()=>fallhacker.game.monsters[0].hp)).toBe(before.hp);
  const pos=await page.evaluate(()=>{const m=fallhacker.game.monsters[0];return fallhacker.renderer.toScreen(m.x,m.y);});await page.mouse.click(pos.x,pos.y);
  await expect.poll(()=>page.evaluate(()=>fallhacker.game.monsters[0].hp)).toBeLessThanOrEqual(0);await expect(page.locator('#special')).toBeDisabled();
});
test('potion button heals gradually, weapons equip directly, and progress reloads',async({page})=>{
  await enter(page);await page.evaluate(()=>{const g=fallhacker.game;g.player.hp=30;g.weapons.push({kind:'spear',name:'Cave spear',min:10,max:14,reach:82,interval:1.1});g.player.gold=23;});
  await page.locator('#potion').click();await expect.poll(()=>page.evaluate(()=>fallhacker.game.player.hp)).toBeGreaterThan(75);
  await page.locator('#pack').click();await page.getByRole('button',{name:/Cave spear/}).click();await expect(page.locator('#weapon-name')).toHaveText('Cave spear');await expect(page.locator('#pack-panel')).toBeHidden();await page.evaluate(()=>fallhacker.save());await page.reload();await page.getByRole('button',{name:'Enter the cave'}).click();await expect(page.locator('#weapon-name')).toHaveText('Cave spear');await expect(page.locator('#gold')).toHaveText('23');
});
test('touch portrait: drag movement, ability tap, potion, map and pack fit the screen',async({browser})=>{
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});const page=await context.newPage();await enter(page);
  await page.locator('#special').tap();await expect(page.locator('#special')).toHaveAttribute('aria-pressed','true');
  const before=await page.evaluate(()=>fallhacker.game.player.x);
  await page.locator('#world').dispatchEvent('pointerdown',{pointerId:7,pointerType:'touch',button:0,clientX:140,clientY:480});await page.locator('#world').dispatchEvent('pointermove',{pointerId:7,pointerType:'touch',clientX:190,clientY:480});await page.waitForTimeout(350);await page.locator('#world').dispatchEvent('pointerup',{pointerId:7,pointerType:'touch',clientX:190,clientY:480});
  expect(await page.evaluate(()=>fallhacker.game.player.x)).toBeGreaterThan(before+20);await expect(page.locator('#joystick')).toBeHidden();
  await page.locator('#pack').tap();await expect(page.locator('#pack-panel')).toBeVisible();await page.locator('#close-pack').tap();await page.locator('#map-toggle').tap();await expect(page.locator('#minimap')).toBeVisible();
  await expect(page.locator('#potion-state')).toHaveText('Full life');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  for(const id of ['potion','special','pack','pause']){const b=await page.locator(`#${id}`).boundingBox();expect(b.x).toBeGreaterThanOrEqual(0);expect(b.x+b.width).toBeLessThanOrEqual(390);expect(b.height).toBeGreaterThanOrEqual(44);}
  await page.screenshot({path:'artifacts/mobile.png'});await context.close();
});
test('touch landscape controls remain visible and death offers recovery',async({browser})=>{
  const context=await browser.newContext({viewport:{width:844,height:390},isMobile:true,hasTouch:true});const page=await context.newPage();await enter(page);await page.evaluate(()=>fallhacker.game.player.hp=0);await expect(page.locator('#menu')).toBeVisible();await page.getByRole('button',{name:'Wake at the entrance'}).tap();await expect(page.locator('#menu')).toBeHidden();expect(await page.evaluate(()=>fallhacker.game.player.hp)).toBe(100);const b=await page.locator('.hud').boundingBox();expect(b.y+b.height).toBeLessThanOrEqual(390);await page.screenshot({path:'artifacts/landscape.png'});await context.close();
});
test('pause uses short actions and icon tools; weapon choices are sprites beside the equipped weapon',async({page})=>{
  await enter(page);await expect(page.locator('.corner')).not.toContainText('Map');await expect(page.locator('#game h1')).toBeHidden();
  await page.locator('#fullscreen').focus();await expect(page.locator('#control-hint')).toHaveText('Fullscreen');
  await page.keyboard.press('Escape');await expect(page.locator('#restart')).toHaveText('Start');await expect(page.locator('#audio')).toHaveText('');await expect(page.locator('#menu-fullscreen')).toHaveText('');await expect(page.locator('#menu h2')).toHaveCount(0);
  await page.locator('#audio').click();await expect(page.locator('#audio')).toHaveAttribute('aria-label','Enable sound');await page.locator('#help').click();await expect(page.locator('#help-copy')).toBeVisible();await page.screenshot({path:'artifacts/pause-clean.png'});await page.locator('#resume').click();
  await page.evaluate(()=>{fallhacker.game.weapons.push({kind:'sword',name:'Short sword',min:10,max:14,reach:56,interval:.94},{kind:'spear',name:'Cave spear',min:9,max:14,reach:82,interval:1.1});});
  await page.locator('#pack').click();await expect(page.locator('#weapons canvas')).toHaveCount(3);await expect(page.locator('#pack-panel h2')).toHaveCount(0);await page.getByRole('button',{name:/Cave spear ·/}).hover();await expect(page.locator('#weapon-detail')).toContainText('82 reach');await page.screenshot({path:'artifacts/weapon-rack.png'});await page.getByRole('button',{name:/Cave spear ·/}).click();await expect(page.locator('#pack-panel')).toBeHidden();await page.locator('#pack').click();await page.getByRole('button',{name:/Short sword ·/}).click();await expect(page.locator('#weapon-name')).toHaveText('Short sword');await expect(page.locator('#pack-panel')).toBeHidden();
});
test('pause hint follows the focused sound button on resize and stays dismissed after blur',async({page})=>{
  await enter(page);
  await page.keyboard.press('Escape');
  const audio=page.locator('#audio'),hint=page.locator('#control-hint');
  await expect(hint).toHaveText('Mute sound');
  for(const [width,height] of [[390,844],[844,390],[1152,820]]){
    await page.setViewportSize({width,height});
    await expect(audio).toBeFocused();
    await expect.poll(async()=>{
      const b=await audio.boundingBox(),h=await hint.boundingBox();
      return h && Math.abs(h.x+h.width/2-b.x-b.width/2)<1 && h.y===b.y+b.height+8;
    }).toBe(true);
  }
  await page.locator('#resume').focus();
  await page.setViewportSize({width:390,height:844});
  await expect(hint).toBeHidden();
});
test('touch hold explains an action without arming it, and tapping still arms normally',async({browser})=>{
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const page=await context.newPage();await enter(page);
  await page.locator('#special').dispatchEvent('pointerdown',{pointerId:9,pointerType:'touch',button:0});await page.waitForTimeout(500);await expect(page.locator('#control-hint')).toContainText('Charged Strike');await expect(page.locator('#special')).toHaveAttribute('aria-pressed','false');await page.locator('#special').dispatchEvent('pointerup',{pointerId:9,pointerType:'touch'});await page.locator('#special').dispatchEvent('click');await expect(page.locator('#special')).toHaveAttribute('aria-pressed','false');
  await page.waitForTimeout(950);await page.locator('#special').tap();await expect(page.locator('#special')).toHaveAttribute('aria-pressed','true');await expect(page.locator('#control-hint')).toBeHidden();await context.close();
});
test('eight-creature encounter renders authored spider views, sword contact and an escapable crowd',async({page})=>{
  await enter(page);await page.evaluate(()=>{const g=fallhacker.game;Object.assign(g.player,{x:58*32,y:23*32,attack:.15});g.weapons.push({kind:'sword',name:'Short sword',min:10,max:14,reach:56,interval:.94});g.equipped=1;g.monsters=g.monsters.filter(m=>m.id>=18&&m.id<26);fallhacker.renderer.camera={x:g.player.x,y:g.player.y};});
  await page.waitForFunction(()=>fallhacker.game.monsters.some(m=>m.walk>5));await page.waitForFunction(()=>fallhacker.game.effects.some(e=>e.kind==='impact'));await page.screenshot({path:'artifacts/combat-contact.png'});
  const before=await page.evaluate(()=>fallhacker.game.player.x);await page.keyboard.down('d');await page.waitForTimeout(400);await page.keyboard.up('d');expect(await page.evaluate(()=>fallhacker.game.player.x)).toBeGreaterThan(before+30);await page.screenshot({path:'artifacts/crowd-movement.png'});
});
test('survivor renders one integrated sword sheet for every equipment type and attack direction',async({page})=>{
  await enter(page);await page.keyboard.press('i');
  const result=await page.evaluate(()=>{
    const {game:g,renderer:r}=fallhacker,c=document.createElement('canvas'),ctx=c.getContext('2d'),calls=[];
    c.width=160;c.height=160;const draw=ctx.drawImage.bind(ctx);
    ctx.drawImage=(sheet,...args)=>{calls.push({src:sheet.src,args});draw(sheet,...args);};
    const poses=[];
    for(const kind of ['dagger','sword','spear']){
      g.weapons.push({...g.weapon,kind});g.equipped=g.weapons.length-1;
      for(let dir=0;dir<8;dir++)for(const progress of [0,.25,.65,.95]){
        g.swing={kind,angle:dir*Math.PI/4,reach:56,charged:false,total:.24,ttl:.24*(1-progress)};
        calls.length=0;r.survivor(ctx,g);poses.push({kind,dir,progress,calls:[...calls]});
      }
    }
    return {loaded:r.art.survivor.complete,width:r.art.survivor.naturalWidth,height:r.art.survivor.naturalHeight,poses};
  });
  expect(result.loaded).toBe(true);expect(result.width/8).toBe(result.height/6);
  for(const pose of result.poses){
    expect(pose.calls).toHaveLength(1);expect(pose.calls[0].src).toContain('/assets/survivor-sword-actions.png');
    expect(pose.calls[0].args[0]).toBe(pose.dir*result.width/8);
    const row=pose.progress===0?3:pose.progress===.25?4:pose.progress===.65?5:0;
    expect(pose.calls[0].args[1]).toBe(row*result.height/6);
    const equivalent=result.poses.find(p=>p.kind==='dagger'&&p.dir===pose.dir&&p.progress===pose.progress);
    expect(pose.calls[0].args).toEqual(equivalent.calls[0].args);
  }
});
test('walking holds a steady body height and cadence through rendered movement',async({page})=>{
  await enter(page);
  await page.evaluate(()=>{
    const {game:g,renderer:r}=fallhacker;g.monsters=[];g.loot=[];g.swing=null;
    Object.assign(g.player,{x:58*32,y:23*32,attack:99});
    const animation=r.survivorAnimation,sample=animation.sample.bind(animation);
    window.walkFrames=[];animation.sample=game=>{
      const frame=sample(game);walkFrames.push({...frame,time:game.time,x:game.player.x,moving:game.moving});return frame;
    };
  });
  await page.keyboard.down('d');await page.waitForTimeout(700);await page.keyboard.up('d');
  const playback=await page.evaluate(()=>{
    const frames=walkFrames.filter(f=>f.moving&&f.x>58*32+8);
    return {phases:frames.map(f=>f.walkPhase),columns:[...new Set(frames.map(f=>f.column))],changes:frames.filter((f,i)=>i&&f.walkPhase!==frames[i-1].walkPhase).length};
  });
  expect(playback.phases.length).toBeGreaterThan(5);expect(playback.phases.every(phase=>phase!==null&&phase>=0&&phase<=3)).toBe(true);
  expect(new Set(playback.phases).size).toBe(4);expect(playback.columns).toEqual([0]);expect(playback.changes).toBeGreaterThanOrEqual(3);expect(playback.changes).toBeLessThanOrEqual(7);
  await page.waitForTimeout(100);
  expect(await page.evaluate(()=>walkFrames.at(-1).row)).toBe(0);
  const registration=await page.evaluate(async()=>{
    const {SurvivorAnimation}=await import('/src/survivor-animation.js'),r=fallhacker.renderer,previous=r.survivorAnimation;
    const c=document.createElement('canvas');c.width=160;c.height=160;const ctx=c.getContext('2d');ctx.imageSmoothingEnabled=false;
    const measurements=[];
    try{
      for(let direction=0;direction<8;direction++){
        r.survivorAnimation=new SurvivorAnimation();
        const game={time:0,player:{x:80,y:120,face:direction*Math.PI/4},swing:null},tops=[];
        for(const travel of [0,1,18,18,18]){
          game.time+=.02;game.player.x+=travel;ctx.clearRect(0,0,160,160);r.survivor(ctx,game);
          const data=ctx.getImageData(0,0,160,160).data;
          let top=160;for(let y=0;y<160;y++)for(let x=0;x<160;x++)if(data[(y*160+x)*4+3]>128)top=Math.min(top,y);
          tops.push(top);
        }
        measurements.push(tops);
      }
    }finally{r.survivorAnimation=previous;}
    return measurements;
  });
  for(const tops of registration)expect(Math.max(...tops)-Math.min(...tops)).toBeLessThanOrEqual(1);
  await page.screenshot({path:'artifacts/walking-stable.png'});
});
test('weapon rack stays live, equips and closes by keyboard, and lets outside actions through',async({page})=>{
  await enter(page);await page.evaluate(()=>{
    const g=fallhacker.game;g.monsters=[];g.loot=[];Object.assign(g.player,{x:58*32,y:23*32});
    g.weapons.push({...g.weapon,kind:'sword',name:'Short sword',reach:56});
    const command=g.command.bind(g);window.worldCommands=0;g.command=(...args)=>{worldCommands++;return command(...args);};
  });
  await page.keyboard.down('d');await page.keyboard.press('i');await expect(page.locator('#pack-panel')).toBeVisible();
  const before=await page.evaluate(()=>({x:fallhacker.game.player.x,time:fallhacker.game.time}));
  await page.waitForTimeout(250);await page.keyboard.up('d');
  expect(await page.evaluate(()=>fallhacker.game.player.x)).toBeGreaterThan(before.x+20);
  expect(await page.evaluate(()=>fallhacker.game.time)).toBeGreaterThan(before.time+.15);
  expect(await page.evaluate(()=>fallhacker.paused)).toBe(false);
  await page.keyboard.press('ArrowRight');await expect(page.getByRole('button',{name:/Short sword ·/})).toBeFocused();
  await page.keyboard.press('Enter');await expect(page.locator('#pack-panel')).toBeHidden();await expect(page.locator('#weapon-name')).toHaveText('Short sword');
  await page.locator('#pack').click();await page.locator('#map-toggle').click();await expect(page.locator('#pack-panel')).toBeHidden();await expect(page.locator('#minimap')).toBeVisible();
  await page.locator('#pack').click();
  const target=await page.evaluate(()=>{const p=fallhacker.game.player;return fallhacker.renderer.toScreen(p.x-70,p.y);});
  await page.mouse.click(target.x,target.y);await expect(page.locator('#pack-panel')).toBeHidden();
  expect(await page.evaluate(()=>worldCommands)).toBe(1);
  await expect.poll(()=>page.evaluate(()=>fallhacker.game.player.x)).toBeLessThan(before.x);
  await page.locator('#pack').click();await page.evaluate(async()=>{
    const {spawnMonster}=await import('/src/game.js'),g=fallhacker.game;g.path=[];g.target=null;g.player.attack=.25;
    g.monsters=[spawnMonster('slug',g.player.x+35,g.player.y,999)];
  });
  await expect.poll(()=>page.evaluate(()=>fallhacker.game.monsters[0].hp)).toBeLessThan(28);
  await expect(page.locator('#pack-panel')).toBeVisible();
});
test('phone weapon rack swipes without equipping, selects with one tap and closes on outside taps',async({browser})=>{
  for(const viewport of [{width:390,height:844},{width:844,height:390}]){
    const context=await browser.newContext({viewport,isMobile:true,hasTouch:true}),page=await context.newPage();await enter(page);
    await page.evaluate(()=>{
      const g=fallhacker.game;g.monsters=[];g.loot=[];g.player.hp=50;
      g.weapons.push({...g.weapon,name:'Dagger'}, {...g.weapon,kind:'sword',name:'Short sword'}, {...g.weapon,kind:'spear',name:'Cave spear',reach:82});
      const command=g.command.bind(g);window.worldCommands=0;g.command=(...args)=>{worldCommands++;return command(...args);};
    });
    await page.locator('#pack').tap();await expect(page.locator('#pack-panel')).toBeVisible();
    const panel=await page.locator('#pack-panel').boundingBox();expect(panel.x).toBeGreaterThanOrEqual(0);expect(panel.x+panel.width).toBeLessThanOrEqual(viewport.width);expect(panel.y).toBeGreaterThanOrEqual(0);
    expect(await page.locator('#weapons').evaluate(r=>r.scrollWidth>r.clientWidth)).toBe(true);
    const rack=await page.locator('#weapons').boundingBox(),session=await context.newCDPSession(page),x=rack.x+rack.width-15,y=rack.y+rack.height/2;
    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
    for(let step=1;step<=6;step++){await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-step*15,y}]});await page.waitForTimeout(20);}
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await expect.poll(()=>page.locator('#weapons').evaluate(r=>r.scrollLeft)).toBeGreaterThan(5);
    expect(await page.evaluate(()=>fallhacker.game.equipped)).toBe(0);expect(await page.evaluate(()=>worldCommands)).toBe(0);
    await expect(page.locator('#pack-panel')).toBeVisible();expect(await page.evaluate(()=>fallhacker.paused)).toBe(false);
    await page.screenshot({path:`artifacts/weapon-rack-swipe-${viewport.width}.png`});
    await page.getByRole('button',{name:/Cave spear ·/}).tap();await expect(page.locator('#pack-panel')).toBeHidden();await expect(page.locator('#weapon-name')).toHaveText('Cave spear');
    expect(await page.evaluate(()=>worldCommands)).toBe(0);
    await page.locator('#pack').tap();await page.locator('#potion').tap();await expect(page.locator('#pack-panel')).toBeHidden();
    await expect.poll(()=>page.evaluate(()=>fallhacker.game.player.hp)).toBeGreaterThan(50);
    await context.close();
  }
});
