'use strict';
// 通过真实按钮验证两人同机交接、暗牌、问句、读档和游戏结算。
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const input=process.argv.slice(2).find(x=>x.endsWith('.html')||x.startsWith('https://'));
const remote=input?.startsWith('https://');
const url=remote?input:pathToFileURL(input?path.resolve(input):path.resolve(__dirname,'../dist/game.html')).href;
const output=process.env.HEART_SHOTS;
if(output)fs.mkdirSync(output,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,channel:process.argv.includes('edge')?'msedge':'chrome',args:['--disable-background-networking','--enable-unsafe-swiftshader']});
 const p=await browser.newPage({offline:!remote,viewport:{width:1440,height:930},hasTouch:true,reducedMotion:'reduce'});
 const errors=[];
 p.setDefaultTimeout(remote?55000:9500);
 p.on('pageerror',e=>errors.push(e.message));
 p.on('response',r=>{if(r.status()>=400)errors.push(r.url()+' '+r.status())});
 const click=async(a,v)=>{
   const button=p.locator(`[data-a="${a}"]${v==null?'':'[data-v="'+v+'"]'}:visible`).first();
   await button.click();
 };
 const visible=s=>p.locator(s+':visible').count();
 const shot=async name=>{
  if(!output)return;
  await p.mouse.move(2,2);await p.waitForTimeout(100);
  await p.screenshot({path:path.join(output,name+'.png'),fullPage:true});
 };
 const state=()=>p.evaluate(()=>JSON.parse(JSON.stringify(game)));
 const closeIntro=async()=>{await p.waitForSelector('.launchers');await p.evaluate(()=>document.getElementById('opening-curtain')?.click())};
 const ready=async(i,phase)=>{
   const s=await state();
   assert.equal(s.turn,i);assert.equal(s.phase,phase);
   await p.locator('.curtain').waitFor();
   assert.equal(await p.locator('#stage .pc, #stage .sea-card, #heart-question, #stage .heart-letter').count(),0);
   await click('@ready');await p.locator('.heart-game').waitFor();
 };
 const layouts=async name=>{
   for(const [width,height] of [[390,844],[320,660],[768,1024],[844,390],[1366,768]]){
    await p.setViewportSize({width,height});
    const bad=await p.evaluate(()=>{
     const out=[];
     if(document.documentElement.scrollWidth>innerWidth+1)out.push('page '+document.documentElement.scrollWidth);
     for(const el of document.querySelectorAll('.heart-game button, .heart-game input, .heart-hand .pc,.heart-board,.heart-reveal-pair .pc,#config,.heart-home,.curtain')){
      const box=el.getBoundingClientRect(); if(!box.width)continue;
      if(box.x< -1||box.right>innerWidth+1||el.scrollWidth>el.clientWidth+3)out.push([el.className,Math.round(box.x),Math.round(box.right),el.scrollWidth,el.clientWidth]);
     }
     return out;
    });
    assert.deepEqual(bad,[],name+' '+width+' '+JSON.stringify(bad.slice(0,4)));
    if(width===390||width===320)await shot(name+width);
   }
   await p.setViewportSize({width:1440,height:930});
   await shot(name);
 };
 try{
  await p.goto(url);await closeIntro();
  await layouts('home');
  await p.locator('.heart-home').first().click();
  assert.equal(await p.locator('[name=humans]').inputValue(),'2');
  assert.equal(await p.locator('[name=rounds]').inputValue(),'0');
  assert.equal(await visible('.sea-preview-grid span'),54);
  await p.locator('[name=sea]').selectOption('hidden');
  assert.equal(await p.locator('.sea-preview-grid span').count(),0);
  await p.locator('[name=sea]').selectOption('open');
  assert.equal(await visible('.sea-preview-grid span'),54);
  await p.locator('[name=rounds]').fill('2');await layouts('setup');
  await p.locator('#config [type=submit]').click();await click('@tourskip');
  await shot('handoff');await ready(0,'look');await layouts('look');
  const q='这一局之后想去哪儿？ <b>一起</b>';
  await click('prompt');await p.locator('#heart-question').fill(q);await click('ask');
  assert(!(await p.locator('body').innerText()).includes(q));
  assert(!(await p.evaluate(()=>JSON.stringify(localStorage))).includes(q));
  await ready(1,'look');await click('ask');
  assert.equal(await visible('.heart-hand'),0);
  assert((await p.locator('.heart-meet').innerText()).includes(q));
  assert.equal(await p.locator('.heart-letter p b').count(),0);
  await p.locator('.heart-meet summary').click();assert.equal(await visible('.sea-preview-grid span'),54);
  await layouts('meet');await click('next');
  await ready(0,'exchange');
  assert.equal(await visible('.sea-card'),54);
  await click('select',0);await click('pickSea',12);
  await layouts('exchange');
  await click('select',1);
  assert(await p.locator('[data-a=swap]').isDisabled());
  await click('pickSea',35);await click('swap');await ready(1,'exchange');
  assert.equal(await p.locator('.sea-card:disabled').count(),2);
  await click('passSwap');await ready(0,'commit');await click('select',0);await click('select',1);await click('pledge');
  // 前一席已经暗扣，此时刷新后仍要交接，也不能得知该席扣下了几张。
  const before=await state();
  await p.reload();await closeIntro();await click('@resume');await ready(1,'commit');
  const restored=await state();
  assert.deepEqual(restored.lock,before.lock);assert.deepEqual(restored.h,before.h);
  assert.equal(await visible('.heart-hand .pc'),4);assert.equal(await visible('.pc.back'),0);
  await click('@log');assert(!(await p.locator('#overlay').innerText()).includes(q));await click('@close');
  await click('select',3);await layouts('pledge');await click('pledge');
  assert.equal((await state()).phase,'result');assert.equal(await visible('.heart-reveal-pair .pc'),3);
  await layouts('result');
  await click('next');await ready(1,'look');await click('passQuestion');
  await ready(0,'look');await click('passQuestion');await click('next');
  await ready(1,'exchange');await click('passSwap');await ready(0,'exchange');await click('passSwap');
  await ready(1,'commit');await click('select',2);await click('pledge');
  await ready(0,'commit');await click('select',0);await click('pledge');
  assert((await state()).over);await layouts('final');
  assert((await p.evaluate(()=>DeepseaApp.state.profile.flags)).includes('game:heart'));
  await click('@home');await p.locator('.heart-home').click();
  await p.locator('[name=humans]').selectOption('1');
  await p.locator('[name=sea]').selectOption('hidden');
  await p.locator('[name=rounds]').fill('3');
  await p.locator('#config [type=submit]').click();
  for(let n=0;n<3;n++){
    await click('passQuestion');await click('next');
    assert.equal(await visible('.sea-card.veiled'),54);
    assert.equal((await p.locator('.heart-sea').textContent()).replaceAll('✦','').trim(),'');
    await click('select',1);
    await p.locator('button.sea-card:not(:disabled)').first().click();
    if(!n)await layouts('dark');
    await click('swap');await click('select',0);await click('pledge');
    if(n<2)await click('next');
  }
  assert.equal((await state()).phase,'done');
  assert.deepEqual(errors,[]);
  console.log('PASS 倾心夜同机与人机完整流程、明暗海、隐私交接、刷新续局、五种视口、轮数与阵营交换');
 }catch(err){
  await shot('problem');
  console.error((await p.locator('body').innerText()).slice(0,470),errors);
  throw err;
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
