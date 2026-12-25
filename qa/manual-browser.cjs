'use strict';
// 离线逐章加载图片，核对图号、解码、放大和窄屏操作。
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
const args=process.argv.slice(2),target=process.env.INN_SHOTS;
const file=path.resolve(args.find(x=>x.endsWith('.html'))||path.join(__dirname,'../dist/game.html'));
(async()=>{
 const browser=await chromium.launch({channel:args.includes('edge')?'msedge':'chrome',headless:true,args:['--disable-background-networking']});
 const p=await browser.newPage({viewport:{width:1366,height:880},offline:true,reducedMotion:'reduce',hasTouch:true});
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
 p.setDefaultTimeout(9500);
 const click=(a,v,area='#overlay')=>p.locator(`${area} [data-a="@${a}"]${v==null?'':'[data-v="'+v+'"]'}:visible`).first().click();
 const photo=async n=>{if(!target)return;fs.mkdirSync(target,{recursive:true});await p.screenshot({path:path.join(target,n+'.png')})};
 const layout=async n=>{
  const bad=await p.evaluate(()=>[...document.querySelectorAll('#overlay:not([hidden]) .modal-body, #stage, html, .plate,.dialogue-copy,.dialogue-choices,.plate-key')].filter(x=>x.clientWidth>0&&x.scrollWidth>x.clientWidth+5).map(x=>[x.className||x.tagName,x.scrollWidth,x.clientWidth]));
  if(bad.length)errors.push([n,bad]);
 };
 const zoom=async small=>{
  const selector='#overlay .plate-picture';
  await p.locator(selector).first().click();const dialog=p.locator('.print-view:visible');
  await dialog.waitFor();await dialog.locator('[data-size]').click();
  if(small)assert(await dialog.locator('.print-scroll').evaluate(el=>el.scrollWidth>el.clientWidth));
  if(small)await dialog.locator('[data-exit]').tap();else await p.keyboard.press('Escape');
  await p.locator('.print-view').waitFor({state:'detached'});assert(await p.locator(selector).first().isVisible());
 };
 try{
  await p.goto(pathToFileURL(file).href);await p.evaluate(()=>document.getElementById('opening-curtain')?.click());
  await click('audio',null,'header');await click('manual',null,'header');
  const chapters=await p.evaluate(()=>[...DEEPSEA_TOUR,...Object.entries(DEEPSEA_MANUAL_RULES).map(([key,shots])=>({key,shots}))]);
  const names=new Set();
  assert.equal(chapters.length,49);
  for(const {key,shots} of chapters){
   if(key.startsWith('tour:'))await click('manual',key,'.album-tabs');
   else await p.evaluate(key=>DeepseaApp.route('@help',key),key);
   const checks=await p.evaluate(()=>Promise.all([...document.querySelectorAll('.plate')].map(async f=>{
    const pic=f.querySelector('img');pic.loading='eager';await pic.decode();
    return [f.dataset.plate+'.jpg',pic.naturalWidth,pic.naturalHeight,f.querySelectorAll('li').length];
   })));
   assert.equal(checks.length,shots.length,key);
   for(const [i,[name,w,h,n]] of checks.entries()){
    const shot=shots[i];assert.equal(shot.file,name);assert(w>=1024&&h>=700);assert(!names.has(name));
    names.add(name);assert.equal(n,shot.notes.length);assert(n>=2);
   }
   if(key==='tour:start'){await photo('manual');await zoom(false)}
   if(key==='mode:night')await photo('chapter');
    if(key==='mode:pursuit'){assert.equal(shots.length,10);await photo('pursuit');await click('hyJump','finish');
     await p.locator('[data-plate="rule-mode-pursuit-10"]').waitFor();await click('hyJump','rules');assert.match(await p.locator('#hy-rule-text').innerText(),/详细规则/)}
    if(key==='mode:harmony'){
     assert.equal(shots.length,11);await click('hyJump','finish');
     await p.locator('[data-plate="rule-mode-harmony-9"]').waitFor();
     await click('hyJump','rules');assert.match(await p.locator('#hy-rule-text').innerText(),/详细规则/);
    }
   await layout(key);
  }
  assert.equal(names.size,133);
  await click('manual','rules');assert.equal(await p.locator('.rule-index-grid button').count(),43);
  await click('help','mode:guess');await p.locator('#chapter').selectOption('classic');await click('close');
  for(const [width,height] of [[320,660],[390,844],[768,1024],[844,390],[1366,880]]){
   await p.setViewportSize({width,height});await layout('首页'+width);
   await click('manual',null,'header');await layout('手册'+width);await zoom(width<900);
   if(width===390)await photo('phone-guide');
   await click('manual','tour:settings','.album-tabs');await layout('手册设置'+width);await click('close');
   await p.evaluate(()=>DeepseaApp.route('@help','mode:harmony'));await layout('合韵手册'+width);
   await click('hyJump','finish');await p.waitForFunction(()=>{const r=document.querySelector('[data-plate="rule-mode-harmony-9"]').getBoundingClientRect();return r.y>0&&r.y<innerHeight*.8});
   await click('close');
   await click('music',null,'header');await layout('音乐'+width);if(width===390||width===1366)await photo('music-'+width);
   assert.equal(await p.locator('.track-grid .btn').count(),6);await click('close');
   await p.evaluate(()=>DeepseaApp.route('@talk','deepseek'));await layout('剧情'+width);
   if(width===390||width===1366)await photo('story-'+width);
   await click('reply','0');await click('close');
   await click('settings',null,'#stage');await layout('设置'+width);await click('close');
  }
  const font=await p.evaluate(()=>[...new Set([...document.querySelectorAll('button, p, .tide-bio b, .menu-dock button, .verse, header, footer')].map(e=>getComputedStyle(e).fontFamily))]);
  console.log('字体',font);
  assert(font.length===1);
  assert.deepEqual(errors,[]);console.log('PASS 全部 133 张解码、49 组标题与图号、原图缩放返回、5 种视口、剧情选项、配乐与设置');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
