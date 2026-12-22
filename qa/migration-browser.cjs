'use strict';
// 用隔离的临时浏览器建立旧版存档，走界面导出和导入。参数为旧版和新版 HTML 的路径。
const path=require('node:path'),assert=require('node:assert/strict'),fs=require('node:fs');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const files=process.argv.slice(2);assert.equal(files.length,2);
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking']});
 const errors=[];
 const open=async name=>{
  const p=await browser.newPage({viewport:{width:1366,height:820},acceptDownloads:true,reducedMotion:'reduce',offline:true});
  p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(9500);
  await p.goto(pathToFileURL(path.resolve(name)).href);
  await p.waitForSelector('.launchers');
  await p.evaluate(()=>document.getElementById('opening-curtain')?.click());
  return p;
 };
 const click=(p,key,v)=>p.locator(`[data-a="@${key}"]${v===undefined?'':'[data-v="'+v+'"]'}:visible`).first().click();
 const getData=async p=>{
  const wait=p.waitForEvent('download');
  await click(p,'export');
  const file=await wait;
  return JSON.parse(fs.readFileSync(await file.path(),'utf8'));
 };
 try{
  const a=await open(files[0]);
  await click(a,'quick');
  await a.locator('.hand button[data-a="select"]').first().click();await a.locator('.felt [data-a="ok"]').click();
  await a.locator('button[data-a="next"]').first().click();await a.waitForFunction(()=>game?.r===2);
  await a.evaluate(()=>DeepseaApp.route('@saves'));
  const data=await getData(a);assert.equal(data.slots[0].r,2);assert.equal(data.slots.length,8);
  const b=await open(files[1]);assert.equal(await b.locator('[data-a="@resume"]').count(),0);
  await click(b,'saves');await b.locator('#save-import').setInputFiles({name:'test.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
  await click(b,'importconfirm');await b.waitForSelector('.inn-actions');
  await click(b,'home');await click(b,'resume');
  const loaded=await b.evaluate(()=>[game.id,game.r,game.h,game.score,game.pile]);
  const {id,r,h,score,pile}=data.slots[0];
  assert.deepEqual(loaded,[id,r,h,score,pile]);
  await b.locator('.hand button[data-a="select"]').first().click();await b.locator('.felt [data-a="ok"]').click();
  await b.locator('button[data-a="next"]').first().click();await b.waitForFunction(()=>game?.r===3);
  await b.evaluate(()=>DeepseaApp.route('@saves'));
  const again=await getData(b);assert.equal(again.slots[0].r,3);assert.equal(again.meta.profiles.length,8);
  assert.deepEqual(errors,[]);console.log('PASS 旧版第二轮导出与 B2 导入。手牌、双方分数与牌堆相同，续至第三轮后八槽再次导出。');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
