'use strict';
// 语言选项。离线单文件与网页版各走一遍。node qa/lang-browser.cjs [phone]
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.join(__dirname,'..'),phone=process.argv.includes('phone'),view={viewport:phone?{width:390,height:844}:{width:1180,height:820},isMobile:phone,hasTouch:phone,locale:'en-US'};
const types={'.html':'text/html','.js':'text/javascript','.webp':'image/webp','.avif':'image/avif','.png':'image/png','.jpg':'image/jpeg','.m4a':'audio/mp4','.ogg':'audio/ogg'};
const server=http.createServer((q,r)=>{
 const file=path.join(root,decodeURIComponent(new URL(q.url,'http://x').pathname).replace(/^\/$/,'/index.html'));
 if(!file.startsWith(root)||!fs.existsSync(file)){r.writeHead(404);return r.end()}
 r.writeHead(200,{'content-type':types[path.extname(file)]||'application/octet-stream'});fs.createReadStream(file).pipe(r);
});
// 露在外面的汉字，切回中文的按钮和标了 translate="no" 的原稿除外。
const left=p=>p.evaluate(()=>{
 const out=[],walk=document.createTreeWalker(document.body,4);
 while(walk.nextNode()){const e=walk.currentNode.parentElement;if(/[\u3400-\u9fff]/.test(walk.currentNode.data)&&!e.closest('script,style,textarea,[translate=no],[data-own]')&&e.checkVisibility())out.push(walk.currentNode.data.trim())}
 return out});
const words=p=>p.evaluate(()=>document.getElementById('stage').innerText);
const route=(p,a,v='')=>p.evaluate(([a,v])=>DeepseaApp.route(a,v),[a,v]);
const enter=p=>p.evaluate(()=>document.getElementById('opening-curtain')?.click());
async function tour(b,url,web){
 const c=await b.newContext(view),p=await c.newPage(),errors=[],asked=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('request',q=>{if(q.url().includes('/lang/'))asked.push(q.url())});p.setDefaultTimeout(15000);
 await p.goto(url);await p.waitForFunction(()=>window.DeepseaApp);await enter(p);
 // 英文系统打开也默认中文，不提前下载词典。
 assert.equal(await p.evaluate(()=>DeepseaLang.lang),'zh');assert.equal(asked.length,0);
 assert.match(await p.locator('#stage h1').first().innerText(),/对议牌/);
 await p.locator('.lang-switch').click();await p.waitForFunction(()=>DeepseaLang.lang==='en'&&DeepseaLang.ready);
 await p.waitForFunction(()=>/Councils/.test(document.querySelector('#stage h1').innerText));
 assert.equal(asked.length,web?1:0);assert.equal(await p.evaluate(()=>document.documentElement.lang),'en');assert.equal(await p.title(),'Councils');
 assert.deepEqual(await left(p),[]);
 for(const [a,v] of [['@settings'],['@journal'],['@saves'],['@help','pursuit'],['@manual'],['@comics'],['@music']]){
  await route(p,a,v);await p.waitForTimeout(80);assert.deepEqual(await left(p),[],a);
  assert(await p.evaluate(()=>{const x=document.querySelector('#overlay .modal-body');return x.scrollWidth<=x.clientWidth+1}),a+' 横向溢出');
 }
 await p.evaluate(()=>closePanel());
 // 新版界面既有模板文本，也有运行时拼接的句子。覆盖临时房提示和动态席位。
 const check=async(label,selector='#stage')=>{
   await p.waitForTimeout(100);
   const missing=await left(p);
   const wide=await p.locator(selector).first().evaluate(el=>el.scrollWidth-el.clientWidth);
   assert.deepEqual(missing,[],label+' '+missing.join(' / '));
   assert(wide<=1,label+' 溢出 '+wide+'px');
 };
 for(const id of ['apparition','adapt','extra:shift','extra:declare']){
   await route(p,'@help',id);
   await check('图解 '+id,'#overlay .modal-body');
   await route(p,'@close');
 }
 await route(p,'@setup','adapt');await check('随机应变');
 await p.locator('[name=n]').selectOption('12');await check('重复席位');
 if(web)assert(await p.locator('.hn-cloud').isDisabled(),'旧云房不能忽略自选名单');
 await p.locator('#adapt-mode').selectOption('apparition');await check('镜中异象');
 await p.locator('[data-a="@adapt"][data-v="roll"]').click();await check('随机规则');
 await route(p,'@setup','classic');
 await p.evaluate(()=>document.querySelectorAll('#config details').forEach(d=>d.open=true));
 for(const k of ['shift','declare']){
   const el=p.locator('input[name='+k+']');
   await el.check();await check('规则 '+k);
   if(web)assert(await p.locator('.hn-cloud').isDisabled());
   await el.uncheck();
 }
 if(web)assert(await p.locator('.hn-cloud').isEnabled());
 await route(p,'@home');
 // 存档仍是中文，换语言不影响进行中的牌局。
 await p.evaluate(()=>start('duel',{n:2,humans:1,level:1,cast:0,rounds:6,opt:{}},true));await p.evaluate(()=>closePanel());await p.waitForTimeout(150);
 assert.deepEqual(await left(p),[]);assert.match(await words(p),/Tit for Tat/);
 const saved=await p.evaluate(()=>{save();return JSON.stringify(game)});assert(!/Tit for Tat|Conviction/.test(saved));
 // 语言会记住，重新打开直接是英文。
 await p.reload();await p.waitForFunction(()=>window.DeepseaApp&&DeepseaLang.ready);await enter(p);
 assert.equal(await p.evaluate(()=>document.documentElement.classList.contains('lang-wait')),false);
 await route(p,'@home');await p.waitForTimeout(150);assert.deepEqual(await left(p),[]);
 await route(p,'@resume');await p.waitForTimeout(150);assert.match(await words(p),/Tit for Tat/);
 // 设置里换回中文，界面与原来一致。
 await route(p,'@home');await route(p,'@settings');await p.locator('#overlay [data-a="@setlang"][data-v="zh"]').click();
 await p.waitForFunction(()=>DeepseaLang.lang==='zh');assert.match(await p.locator('#overlay').innerText(),/设置/);
 await p.evaluate(()=>closePanel());await p.waitForTimeout(150);
 // 换回来的首页要和重新打开的中文首页一字不差。
 const back=await words(p);await p.reload();await p.waitForFunction(()=>window.DeepseaApp);await enter(p);await route(p,'@home');await p.waitForTimeout(150);
 assert.equal(back,await words(p));assert.equal(asked.length,web?2:0);
 assert.equal(await p.evaluate(()=>document.documentElement.lang),'zh-CN');
 assert.deepEqual(errors,[]);await c.close();
}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/';
 const b=await chromium.launch({channel:'chrome',headless:true});
 try{
  await tour(b,pathToFileURL(path.join(root,'dist/game.html')).href,false);
  await tour(b,base,true);
  // 词典下载失败时留在中文，并给出提示。
  const c=await b.newContext(view),p=await c.newPage();await p.route('**/lang/en.js*',r=>r.abort());
  await p.goto(base);await p.waitForFunction(()=>window.DeepseaApp);await enter(p);await p.locator('.lang-switch').click();
  await p.getByText('英文没能载入').first().waitFor();assert.equal(await p.evaluate(()=>DeepseaLang.lang),'zh');await c.close();
  console.log((phone?'手机':'桌面')+'语言切换、记忆、存档与断网测试通过');
 }finally{await b.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
