'use strict';
// 挂钟、海风琴、留声机进度条与本地歌曲。全程隔离浏览器，不接触玩家存档。
const path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
function wav(seconds,hz=330,rate=8000){
 const n=Math.floor(seconds*rate),b=Buffer.alloc(44+n*2);
 b.write('RIFF',0);b.writeUInt32LE(36+n*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);
 for(let i=0;i<n;i++)b.writeInt16LE(Math.round(6000*Math.sin(i/rate*hz*Math.PI*2)),44+i*2);
 return b;
}
(async()=>{
 const out=process.env.SHOTS;
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--autoplay-policy=no-user-gesture-required',...(process.env.GPU?['--use-angle=d3d11']:[])]});
 try{
  const phone=process.argv.includes('phone'),ctx=await browser.newContext({viewport:phone?{width:390,height:844}:{width:1200,height:760},hasTouch:phone,offline:true});
  const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(12000);
  const url=pathToFileURL(path.join(__dirname,'../dist/game.html')).href;
  await p.goto(url);await p.evaluate(()=>document.getElementById('opening-curtain')?.click());
  const route=(a,v='')=>p.evaluate(([a,v])=>DeepseaApp.route(a,v),[a,v]);
  const shot=n=>out?p.screenshot({path:path.join(out,(phone?'phone-':'desk-')+n+'.png')}):null;
  const fits=()=>p.evaluate(()=>{const b=document.querySelector('#overlay .modal-body');return b.scrollWidth<=b.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth+1});
  // 挂钟
  await route('@clock');assert(await fits());
  assert.equal(await p.locator('#clock-time').innerText(),'10:00');await shot('clock-day');
  const box=await p.locator('.clock-face').boundingBox(),cx=box.x+box.width/2,cy=box.y+box.height/2,r=box.width*.36;
  const at=deg=>[cx+Math.sin(deg*Math.PI/180)*r,cy-Math.cos(deg*Math.PI/180)*r];
  await p.mouse.move(...at(300));await p.mouse.down();
  for(let d=300;d<=540;d+=15)await p.mouse.move(...at(d));
  await p.mouse.up();
  assert.equal(await p.locator('#clock-time').innerText(),'18:00');
  assert.equal(await p.evaluate(()=>document.body.dataset.theme),'warm');
  await p.mouse.move(...at(0));await p.mouse.down();for(let d=0;d<=360;d+=15)await p.mouse.move(...at(d));await p.mouse.up();
  assert.equal(await p.locator('#clock-time').innerText(),'19:00');
  await p.locator('#clock-range').evaluate(e=>{e.value=1385;e.dispatchEvent(new Event('input',{bubbles:true}))});
  assert.equal(await p.evaluate(()=>document.body.dataset.theme),'night');await shot('clock-night');
  await p.waitForTimeout(350);await p.reload();await p.evaluate(()=>document.getElementById('opening-curtain')?.click());
  await route('@clock');assert.equal(await p.locator('#clock-time').innerText(),'23:05');
  await p.locator('#clock-follow').check();
  assert.equal(await p.locator('#clock-time').innerText(),await p.evaluate(()=>{const d=new Date();return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')}));
  await route('@settheme','bright');assert.equal(await p.evaluate(()=>DeepseaApp.state.ui.theme),'bright');
  console.log('PASS 挂钟：时针、分针、滑杆、刷新保留、跟随设备');
  // 海风琴
  await p.evaluate(()=>{window.hits=0;const s=OscillatorNode.prototype.start;OscillatorNode.prototype.start=function(...a){window.hits++;return s.apply(this,a)}});
  await p.evaluate(()=>DeepseaApp.route('@piano'));assert(await fits());
  assert.equal(await p.locator('.pk').count(),37);await shot('piano');
  const c4=await p.locator('[data-note="60"]').boundingBox(),e4=await p.locator('[data-note="64"]').boundingBox();
  const y=c4.y+c4.height*.85;
  await p.mouse.move(c4.x+c4.width/2,y);await p.mouse.down();
  assert.match(await p.locator('#hy-sound').innerText(),/中音 Do$/);
  await p.mouse.move(e4.x+e4.width/2,y,{steps:12});
  assert.match(await p.locator('#hy-sound').innerText(),/中音 Mi$/);assert.equal(await p.locator('.pk.hy-hit').count(),1);
  await p.mouse.up();assert.equal(await p.locator('.pk.hy-hit').count(),0);
  await p.locator('[data-note="61"]').click();assert.match(await p.locator('#hy-sound').innerText(),/Do♯$/);
  await p.keyboard.down('a');await p.keyboard.down('g');assert.equal(await p.locator('.pk.hy-hit').count(),2);await p.keyboard.up('a');await p.keyboard.up('g');
  await p.keyboard.press('x');await p.keyboard.press('a');assert.match(await p.locator('#hy-sound').innerText(),/高音 Do$/);await shot('piano-high');
  assert(await p.evaluate(()=>hits)>9);
  await p.locator('[data-a="@pianoTune"][data-v="star"]').click();await p.waitForTimeout(900);
  assert.match(await p.locator('#hy-sound').innerText(),/小星星 第 \d+ 音/);
  await route('@music');const quiet=await p.evaluate(()=>hits);await p.keyboard.press('g');await p.waitForTimeout(500);
  assert.equal(await p.evaluate(()=>hits),quiet,'离开琴凳后不应继续发声');
  console.log('PASS 海风琴：37 键、滑奏、黑键、键盘多键、音区、示范曲');
  // 留声机
  const state=()=>p.evaluate(()=>({at:DeepseaMusic.position,len:DeepseaMusic.duration,paused:DeepseaMusic.paused,on:DeepseaMusic.playing,mode:DeepseaMusic.mode,n:DeepseaMusic.library.length}));
  const drag=v=>p.locator('#music-seek').evaluate((e,v)=>{e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))},v);
  for(const [album,i] of [['classic',0],['winter',6]]){
   await route('@album',album);await route('@track',String(i));
   await p.waitForFunction(()=>DeepseaMusic.mode==='audio'&&DeepseaMusic.duration>5);
   await drag(500);await p.waitForTimeout(350);let s=await state();
   assert(Math.abs(s.at/s.len-.5)<.05,JSON.stringify(s));
   await p.locator('[data-a="@pausemusic"]').click();s=await state();await p.waitForTimeout(400);
   const later=await state();assert(later.paused&&Math.abs(later.at-s.at)<.05,JSON.stringify([s,later]));
   await drag(250);assert(Math.abs((await state()).at/s.len-.25)<.03);
   await p.locator('[data-a="@pausemusic"]').click();await p.waitForTimeout(700);
   const moved=await state();assert(!moved.paused&&moved.at/moved.len>.25&&moved.at-s.len*.25<2,JSON.stringify(moved));
  }
  await shot('music');
  await route('@album','local');
  await p.locator('#local-songs').setInputFiles([{name:'海边小调.wav',mimeType:'audio/wav',buffer:wav(9)},{name:'<b>第二首</b>.wav',mimeType:'audio/wav',buffer:wav(2,440)},{name:'说明.txt',mimeType:'text/plain',buffer:Buffer.from('x')}]);
  await p.waitForFunction(()=>DeepseaMusic.library.length===14);
  await p.locator('.track-grid .btn').first().waitFor();
  assert.equal(await p.locator('.track-grid .btn').count(),2);assert.equal(await p.locator('.track-grid b').count(),0,'歌名需转义');
  await p.locator('.track-grid .btn').first().click();await p.waitForFunction(()=>DeepseaMusic.mode==='audio'&&DeepseaMusic.duration>8);
  await drag(600);await p.waitForTimeout(200);assert((await state()).at>5);assert(await fits());await shot('music-local');
  await p.locator('[data-a="@musicorder"]').click();await p.locator('.track-grid .btn').nth(1).click();
  await p.waitForFunction(()=>DeepseaMusic.current===12,null,{timeout:9000});
  await p.reload();await p.evaluate(()=>DeepseaMusic.ready);assert.equal((await state()).n,14,'刷新后仍在');
  await p.evaluate(()=>document.getElementById('opening-curtain')?.click());
  await route('@music');await route('@album','local');await route('@track','12');await p.locator('[data-a="@musicdrop"]').click();
  await p.waitForFunction(()=>DeepseaMusic.library.length===13);assert.equal((await state()).on,false);
  console.log('PASS 留声机：拖动、暂停、本地载入、歌单循环、刷新保留、移除');
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
