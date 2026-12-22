
'use strict';
// 可选实机验收。需 playwright 与本地 Chrome 或 Edge。所有页面禁用联网。
const path=require('node:path'),fs=require('node:fs'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const args=process.argv.slice(2),file=pathToFileURL(path.resolve(args.find(x=>x.endsWith('.html'))||path.join(__dirname,'../dist/game.html'))).href;
const target=process.env.INN_SHOTS||(args.includes('photos')?path.join(__dirname,'../dist/photos'):null);
(async()=>{
 const browser=await chromium.launch({channel:args.includes('edge')?'msedge':'chrome',headless:true,args:['--no-first-run','--enable-unsafe-swiftshader','--disable-background-networking']});
 const page=await browser.newPage({viewport:{width:1366,height:820},deviceScaleFactor:1,offline:true,hasTouch:true,reducedMotion:args.includes('motion')?'no-preference':'reduce'});
 page.setDefaultTimeout(12500);
 const errors=[];
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack?.slice(0,300))});
 page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url().slice(0,80))});
 const shot=async n=>{
  if(!target)return;
  fs.mkdirSync(target,{recursive:true});await page.waitForTimeout(240);
  await page.screenshot({path:path.join(target,n+'.png')});
 };
 const click=(name,v,area='')=>page.locator(`${area} [data-a="@${name}"]${v==null?'':'[data-v="'+v+'"]'}:visible`.trim()).first().click();
 const act=v=>click('miniAct',v,'#overlay'),close=()=>click('close'),metric=()=>page.locator('.play-meter').textContent();
 const profile=()=>page.evaluate(()=>window.DeepseaApp.state.profile);
 const spot=id=>page.locator(`[data-spot="${id}"]:visible`).click();
 const board=async id=>page.locator(`[data-mini="${id}"]`).waitFor();
 const prove=async id=>{
  await page.locator(`[data-stamp="${id}"]`).waitFor();
  console.log('通关',id,(await profile()).arcade[id]);await close();
 };
 const zone=async id=>{
  await click('district',id);
  await page.locator(`[data-a="@district"][data-v="${id}"][aria-pressed="true"]`).waitFor();
 };
 const aimAt=async id=>{
  const p=await page.evaluate(id=>{const w=window.DeepseaWorld._test,h=w.hotspots.find(a=>a.id===id);const pt=w.project(h);return [pt?.x,pt?.y,pt&&w.objectAt(pt.x,pt.y)?.id]},id);
  assert.equal(p[2],id,'投影对应物件 '+id+' '+p);await page.mouse.click(p[0],p[1]);
 };
 try{
  if(args.includes('fallback'))await page.addInitScript(()=>{window.WebGLRenderingContext=undefined;window.WebGL2RenderingContext=undefined});
  await page.goto(file);await page.waitForSelector('.launchers');
  if(args.includes('motion'))await page.waitForTimeout(2000);
  await shot('home');await click('world');
  if(args.includes('fallback')){
   await page.waitForSelector('.fallback-world');await shot('fallback');await click('playBook');
   for(const id of ['pairs','darts','tea','lamps']){await click('mini',id);await board(id);await click('playBook',null,'#overlay')}
   await close();await click('setup','classic');await page.waitForSelector('#config');
   assert.deepEqual(errors,[]);console.log('PASS 兼容模式与四种直达入口');return;
  }
  assert.equal(await page.evaluate(()=>window.DeepseaWorld.supported),true);
  await page.waitForSelector('.dot-character:visible');await shot('hall');
  if(args.includes('mobile')){
   for(const [w,h] of [[390,844],[320,660],[844,390],[768,1024]]){
    await page.setViewportSize({width:w,height:h});
    for(const z of ['main','west','east']){
     await zone(z);await shot(w+'-'+z);
     if(z!=='main')assert.equal(await page.locator('.dot-arcade:visible').count(),2,'机台标签 '+w);
     const nav=await page.locator('.inn-nav .btn').evaluateAll(b=>b.map(x=>x.getBoundingClientRect().top));
     assert(Math.max(...nav)-Math.min(...nav)<4,'导航跨行 '+nav);
     assert(await page.evaluate(()=>Array.from(document.querySelectorAll('.inn-bar button,.inn-nav button')).every(b=>b.getBoundingClientRect().right<=innerWidth+.5)));
    }
    await page.locator('.dot-arcade:visible').first().tap();await board('tea');await close();
    await click('playBook');await shot(w+'-book');
    for(const k of ['pairs','darts','tea','lamps']){
     await click('mini',k);await board(k);await shot(w+'-'+k);
     const layout=await page.locator('.inn-modal .modal-body').evaluate(b=>[b.clientWidth,b.scrollWidth,b.clientHeight,b.scrollHeight]);
     assert(layout[1]<=layout[0]+1,k+' 横向溢出 '+layout);
     if(layout[3]>layout[2]+1)console.log('纵向滚动',w,k,layout);
     await click('playBook',null,'#overlay');
    }
    await close();
   }
   assert.deepEqual(errors,[]);console.log('PASS 4 种视口、触摸入口与全部游戏排版');return;
  }
  if(args.includes('photos')){
   const capture=async n=>{
    await page.mouse.move(6,100);await page.waitForTimeout(440);
    await page.screenshot({type:'jpeg',quality:92,path:path.join(target,n+'.jpg')});
   };
   await page.setViewportSize({width:1440,height:900});
   await zone('main');await capture('world');
   await click('wander');await shot('wander');await click('visit','cat');await capture('rule-mode-world-1');
   await page.keyboard.press('e');await shot('happy-cat');
   await click('wander');await click('visit','music');await page.keyboard.press('e');
   await click('track','1');await close();await shot('music-play');
   await click('wander');await click('visit','light');await page.keyboard.press('e');await zone('main');
   await page.waitForTimeout(2400);await capture('amber');
   await click('wander');await click('visit','light');await page.keyboard.press('e');await zone('main');
   await page.waitForTimeout(2300);await capture('blue');
   await aimAt('light');await zone('west');await page.waitForTimeout(2300);await capture('mode-world-1');
   await zone('east');await capture('mode-world-2');
   await click('rooms');await click('room','orbit');await zone('main');await page.keyboard.press('m');
   await page.waitForSelector('#world-map-panel:visible');await capture('rule-mode-world-2');await page.keyboard.press('m');
   await click('rooms');await click('room','hall');await zone('main');
   for(const id of ['deepseek','chatgpt','claude','gemini','zhipu','qianwen','grok']){
    await click('wander');await click('visit',id);await page.waitForTimeout(480);await capture('pose-'+id);
    await page.keyboard.press('e');await page.waitForSelector('.dialogue-layout');await close();
   }
   await zone('main');await aimAt('0');await page.waitForTimeout(2200);await shot('new-seat');
   assert.deepEqual(errors,[]);console.log('PASS 手册取景、七人对话、留声机、三种光照');return;
  }
  if(args.includes('tour')){
   await aimAt('deepseek');await page.waitForSelector('.dialogue-layout');await shot('talk');await close();
   await click('innMenu');await click('quality');await shot('paper');assert((await profile()).economy);
   await click('innMenu');await click('quality');assert(!(await profile()).economy);
   for(const id of ['cat','music','fire','bar','glass','light']){
    await click('wander');await click('visit',id);await shot('see-'+id);
    const p=await page.evaluate(()=>window.DeepseaWorld.position);
    const label=await page.locator('#interact-hint').innerText();
    console.log(id,p.x,p.z,label);
    assert(await page.locator('#interact-hint').isVisible(),id);await page.keyboard.press('e');
    if(id==='music'){await page.waitForSelector('.track-grid');await close()}
    if(id==='bar'){await board('tea');await close()}
    if(id==='glass'){await page.waitForSelector('.inn-letter');await click('letter');assert.equal((await profile()).letters,2);await close()}
    if(id==='cat')assert((await page.locator('#toast').textContent()).length>0);
    if(id==='fire'){assert.equal((await profile()).flame,false);await shot('off');await aimAt(id);assert.equal((await profile()).flame,true)}
    if(id==='light'){assert.equal(await page.evaluate(()=>window.DeepseaWorld.theme),'warm');await aimAt(id);await zone('main');await shot('night');await aimAt(id);assert.equal(await page.evaluate(()=>window.DeepseaWorld.theme),'bright')}
   }
   await aimAt('0');await page.waitForSelector('[data-a="@stand"]');await shot('seat');await click('stand');
   await zone('main');await page.keyboard.press('m');await page.waitForSelector('#world-map-panel:visible');await shot('map');await page.keyboard.press('m');
   await page.keyboard.down('w');await page.waitForTimeout(530);await page.keyboard.up('w');
   assert((await page.evaluate(()=>window.DeepseaWorld.position.z))<8);
   await zone('main');await aimAt('classic');await page.waitForSelector('#config');
   assert.deepEqual(errors,[]);console.log('PASS 实物投影、立绘、画质切换、六处互动、坐下起身、地图、走动与牌桌');return;
  }
  await zone('west');await shot('west');await spot('pairs');await board('pairs');await shot('pairs');
  const seen=new Map();let turns=0;
  while(await page.locator('.match-grid').count()){
   assert(++turns<=20);
   await page.waitForSelector('.match-tile:enabled');
   const choices=await page.locator('.match-tile:enabled').evaluateAll(b=>b.map(t=>t.dataset.v));
   const pick=choices.find(i=>!seen.has(i))??choices[0];await act(pick);
   const a=await page.locator('.match-tile.flipped img').getAttribute('data-art');seen.set(pick,a);
   const other=choices.find(i=>i!==pick&&seen.get(i)===a)??choices.find(i=>!seen.has(i))??choices.find(i=>i!==pick);
   await act(other);
   if(await page.locator('.match-grid').count()){
    const b=await page.locator(`.match-tile[data-v="${other}"] img`).getAttribute('data-art');seen.set(other,b);
    if(turns===1)await shot('pairs2');
   }
  }
  await prove('pairs');await aimAt('darts');await board('darts');await shot('darts');
  for(let i=0;i<10;i++){await page.waitForTimeout(375);if(i%2===1)await page.keyboard.press('Space');else await act('aim')}
  await prove('darts');await zone('east');await shot('east');await spot('tea');await board('tea');await shot('tea');
  const names=['蜂蜜','薄荷','桃汁','乌龙'];
  await act('add0');await act('undo');
  for(let i=0;i<3;i++){
   await act('hint');const recipe=(await page.locator('.tea-state').innerText()).match(/蜂蜜|薄荷|桃汁|乌龙/g);
   assert.equal(recipe.length,3);for(const n of recipe)await act('add'+names.indexOf(n));
   if(!i)await shot('tea2');await act('serve');
  }
  await prove('tea');assert.equal((await profile()).arcade.tea.best,270);
  await aimAt('lamps');await board('lamps');await shot('lamps');await act('0');await act('undo');
  for(let i=0;i<12;i++){
   await act('hint');await page.locator('.lantern.suggested').click();
  }
  await prove('lamps');assert.equal((await profile()).arcade.lamps.best,12);
  const record=(await profile()).arcade;
  await click('playBook');await shot('complete');await close();
  await page.reload();await click('playBook');assert.deepEqual((await profile()).arcade,record);await close();
  await click('saves');await click('slot','1');assert.deepEqual((await profile()).arcade??{},{});
  await click('saves');await click('slot','0');assert.deepEqual((await profile()).arcade,record);
  assert.deepEqual(errors,[]);console.log('PASS 四项通关、刷新、两存档切换、零外部资源请求与运行错误');
 }catch(e){await shot('error-'+(args.find(x=>!x.endsWith('html'))||'play'));console.log('当前画面',await page.locator('body').innerText().then(t=>t.slice(0,600)));throw e}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
