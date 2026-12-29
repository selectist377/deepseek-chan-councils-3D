'use strict';
// 在隔离的浏览器中直接打开离线单文件，验证触屏、画幅和世界坐标。
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const args=process.argv.slice(2);
const url=args.find(v=>v.startsWith('https://'))||pathToFileURL(path.resolve(__dirname,'../dist/game.html')).href;
async function check(p){
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(url.startsWith('https:')?50000:15000);
  const route=(a,v)=>p.evaluate(([a,v])=>DeepseaApp.route('@'+a,v),[a,v]);
  const target=(a,v)=>p.locator('[data-a="@'+a+'"]'+(v===undefined?'':'[data-v="'+v+'"]')+':visible').first();
  const tap=(a,v)=>target(a,v).tap();
  const load=async()=>{
    await p.goto(url,{waitUntil:'domcontentloaded'});
    await p.waitForSelector('#hero .figure',{state:'attached'});
    await p.evaluate(()=>document.getElementById('opening-curtain')?.click());
  };
  const settle=()=>p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))));
  const enter=async()=>{
    await route('world');
    await p.waitForFunction(()=>DeepseaWorld.ready&&document.querySelector('.inn-actions'));
    await p.evaluate(()=>{for(let n=0;DeepseaApp.state.tutorial&&n<12;n++)DeepseaApp.route('@tourskip')});
    await settle();
  };
  await load();await route('settings');await tap('screenOptions');
  await tap('zoomStep','-5');await tap('frameRatio','3:4');
  assert.equal(await p.locator('#frame-options output').innerText(),'95%');
  await tap('close');await route('innFaces');await tap('setFace','all.smile');
  await tap('setFace','deepseek.guess');await tap('close');
  await load();await enter();
  const box=await p.evaluate(()=>InnDisplay.box);
  assert.equal(box.scale,.95);assert.equal(box.width/box.height,.75);
  await p.waitForFunction(()=>DeepseaWorld._test.actors.every(a=>a.pose===(a.id==='deepseek'?'guess':'smile')&&a.mesh.material.map?.image?.nodeName==='CANVAS'));
  const position=id=>p.evaluate(id=>{
    const t=DeepseaWorld._test;
    const pos=t.actors.find(a=>a.id===id).mesh.position,h=t.hotspots.find(v=>v.type==='character'&&v.id===id);
    return [pos.x,pos.z,h.x,h.z];
  },id);
  for(const [wing,id] of [['west','deepseek'],['east','grok']]){
    const initial=await position(id);await tap('district',wing);await settle();
    await p.locator('#sofa-call:visible, .dot-sofa:visible').first().tap();
    await tap('invite',id);await settle();
    const [x,z,x2,z2]=await position(id);
    assert.equal(x,x2);assert.equal(z,z2);assert.equal(x,wing==='west'?-12.83:12.83);
    assert(z>8.245&&z<8.807,'角色应该在沙发和茶几中间');
    assert.equal(await p.evaluate(()=>DeepseaWorld.position.yaw),Math.PI);
    assert.equal(await p.locator('.sofa-story .figure').count(),0);
    await tap('sofaView');await tap('sofaView');await tap('reply',0);
    assert.equal(await p.evaluate(()=>DeepseaWorld.guest),id);
    assert.deepEqual(await position(id),[x,z,x2,z2]);
    const lastLine=await p.locator('.sofa-story .dialogue-text').innerText();
    await tap('close');await settle();
    assert.equal(await p.evaluate(()=>DeepseaWorld.guest),id);
    await route('talk',id);
    assert.equal(await p.locator('.sofa-story .dialogue-text').innerText(),lastLine);
    if(wing==='east'){
      await tap('sofaBye');await settle();assert.deepEqual(await position(id),initial);
      await route('inviteList',wing);await tap('invite',id);
      assert.equal(await p.locator('.sofa-story .dialogue-text').innerText(),lastLine);
    }
    for(let turn=0;turn<6&&await p.evaluate(()=>DeepseaWorld.guest);turn++)await tap('reply',0);
    assert.deepEqual(await position(id),initial);assert.equal(await p.evaluate(()=>DeepseaWorld.guest),'');
    assert(await p.evaluate(id=>!!DeepseaApp.state.profile.storyBookmarks[id],id));
  }
  await tap('innMenu');await tap('exhibition');
  await p.locator('#art-room').selectOption('heart');
  await tap('findArt','heart.east');await settle();
  const [tx,ty]=await p.evaluate(()=>{
    const w=DeepseaWorld,t=w._test;
    const h=t.hotspots.find(h=>h.id==='art-east'),pt=t.project(h),f=InnDisplay.box;
    return [f.left+(pt.x+.52*pt.radius)*f.scale,f.top+(pt.y-.1*pt.radius)*f.scale];
  });
  await p.touchscreen.tap(tx,ty);await p.locator('.art-print').waitFor();
  const change=p.locator('.art-buttons .primary');
  assert.equal(await change.textContent(),'点亮夜景','打开画作的手势不应触发换景');
  await p.locator('.art-print').tap();
  assert.equal(await change.textContent(),'回到白昼');
  await tap('close');await settle();await p.keyboard.press('e');
  assert.equal(await change.textContent(),'回到白昼');
  await tap('close');
  // 逐厅走到 45 个机位，排除家具拦路、隔墙点选和错厅。
  for(const room of await p.evaluate(()=>InnGallery.rooms)){
    await route('room',room);
    await settle();
    for(const wing of ['main','west','east']){
      const id='art-'+wing;
      await route('visit',id);
      const actual=await p.evaluate(id=>{
        const w=DeepseaWorld,t=w._test,h=t.hotspots.find(v=>v.id===id),p=t.project(h);
        return [w.position.scene,w.zone,t.objectAt(p.x,p.y)?.id];
      },id);
      assert.deepEqual(actual,[room,wing,id]);
    }
  }
  await route('innFaces');await tap('setFace','all.');await tap('close');
  await p.waitForFunction(()=>DeepseaWorld._test.actors.every(a=>!a.pose));
  // 网页捏合放大再平移后，摇杆仍需在实际可见区域内。
  const cdp=await p.context().newCDPSession(p);
  await cdp.send('Emulation.setPageScaleFactor',{pageScaleFactor:2.2});
  await cdp.send('Input.dispatchMouseEvent',{type:'mouseWheel',x:106,y:152,deltaX:160,deltaY:318});
  await p.waitForFunction(()=>visualViewport.offsetTop>5);
  await settle();
  const visible=await p.evaluate(()=>{
    const v=visualViewport;
    return ['#joystick','.pad-shortcut'].every(s=>{
      const r=document.querySelector(s).getBoundingClientRect();
      return r.width>0&&r.left>=v.offsetLeft-1&&r.right<=v.offsetLeft+v.width+1&&r.top>=v.offsetTop-1&&r.bottom<=v.offsetTop+v.height+1;
    });
  });
  assert(visible,'缩放时需要显示摇杆和调整按钮');
  await cdp.send('Emulation.setPageScaleFactor',{pageScaleFactor:1});await settle();
  await route('screenOptions');await tap('frameRatio','16:9');await tap('frameReset');await tap('close');
  assert.equal(await p.evaluate(()=>InnDisplay.custom),false);
  await route('mini','tea');
  await p.locator('.empty-scoop select').first().selectOption('add0');
  assert.equal(await p.locator('.empty-scoop select').count(),2);
  await tap('miniAct','add0');await tap('miniAct','add0');
  assert.equal(await p.locator('.empty-scoop select').count(),0);
  assert(await target('miniAct','serve').isEnabled());
  assert.deepEqual(errors,[]);
  console.log('PASS 画幅与捏合缩放、七人表情、东西厅沙发邀约、45 个赏画位置、换景与触摸、连续加茶');
}
(async()=>{
  const b=await chromium.launch({channel:args.includes('--edge')?'msedge':'chrome',headless:true,args:['--disable-background-networking','--enable-unsafe-swiftshader']});
  try{
    const p=await b.newPage({viewport:{width:390,height:844},offline:url.startsWith('file:'),hasTouch:true,isMobile:true,deviceScaleFactor:1});
    await check(p);
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
