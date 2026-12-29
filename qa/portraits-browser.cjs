'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..');
const args=process.argv.slice(2),remote=args.find(x=>x.startsWith('https://'));
const offline=args.includes('--offline');
const founders=['deepseek','chatgpt','claude','gemini','qianwen','zhipu','grok'];
const guests=['kimi','minimax'];
const actors=[...founders,...guests];

async function unlockGuests(p,route){
  assert.equal(await p.locator('.gallery [data-a="@gallery"]').count(),founders.length);
  await route('close');await route('room','apparition');
  for(const id of guests){
    await route('talk',id);await route('reply',0);
    await p.locator('[data-a="@guestPlay"]').waitFor({state:'visible'});
    await route('close');
  }
  await route('home');await route('gallery',0);
  assert.equal(await p.locator('.gallery [data-a="@gallery"]').count(),actors.length);
}
const prefix='/deepseek-chan-councils-3D/';
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));

async function singleLayer(p,selector){
  const state=await p.locator(selector).evaluate(box=>{
    const images=[...box.querySelectorAll(':scope > img')];
    const visible=images.filter(el=>{
      const css=getComputedStyle(el);
      return css.visibility==='visible'&&css.display!=='none'&&css.opacity!=='0';
    });
    return [visible.length,images.every(el=>getComputedStyle(el).backgroundImage==='none')];
  });
  assert.deepEqual(state,[1,true],selector+' 透明立绘只能显示一层，切换时不能在图后平铺缩略图');
}

async function preview(){
  const types={'.html':'text/html;charset=utf-8','.js':'text/javascript','.webp':'image/webp','.avif':'image/avif','.jpg':'image/jpeg','.png':'image/png','.ogg':'audio/ogg','.m4a':'audio/mp4'};
  const site=http.createServer((req,res)=>{
    const uri=new URL(req.url,'http://localhost').pathname;
    const file=path.resolve(root,uri.slice(prefix.length)||'index.html');
    const type=types[path.extname(file)];
    if(!uri.startsWith(prefix)||!type||!file.startsWith(root+path.sep)||!fs.existsSync(file)){
      res.writeHead(404).end();return;
    }
    res.writeHead(200,{'Content-Type':type,'Cache-Control':'public, max-age=60'});
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((resolve,reject)=>site.on('error',reject).listen(0,'127.0.0.1',resolve));
  return site;
}

async function run(browser,url){
  const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,offline,deviceScaleFactor:2});
  p.setDefaultTimeout(remote?60000:14000);
  const errors=[],requests=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())});
  p.on('response',r=>{if(r.status()>=400)errors.push([r.status(),r.url()])});
  const act=(a,v)=>p.locator('[data-a="@'+a+'"]'+(v==null?'':'[data-v="'+v+'"]')+':visible').first().click();
  const route=(a,v)=>p.evaluate(([k,val])=>DeepseaApp.route('@'+k,val),[a,v]);
  const state=()=>p.evaluate(()=>DeepseaPortraits.state);
  const ready=async(actor,action)=>{
    await p.waitForFunction(([id,act])=>{
      const s=DeepseaPortraits.state;
      return s.actor===id&&s.action===act&&s.ready;
    },[actor,action]);
    if(action!=='world')assert.equal(await p.locator('img.cast-live').count(),1);
  };
  const load=async()=>{
    await p.goto(url,{waitUntil:'domcontentloaded'});
    await p.waitForSelector('#hero .figure');
    await p.evaluate(()=>document.getElementById('opening-curtain')?.click());
  };
  const skip=async()=>{await p.evaluate(()=>{for(let i=0;DeepseaApp.state.tutorial&&i<12;i++)DeepseaApp.route('@tourskip')})};
  await load();
  await ready('deepseek','idle');
  assert(await p.evaluate(()=>{
    const chip=document.querySelector('#hero .cast-hint').getBoundingClientRect();
    return chip.bottom<=document.querySelector('#hero .hero-bio').getBoundingClientRect().top;
  }),'互动立绘入口不应被人物简介遮挡');
  assert.equal((await state()).mode,'lite');
  assert(!requests.some(u=>u.includes('-wide.avif')||/\/characters\/(?:art\/)?\w+\.(?:png|webp|avif)/.test(u)), '首屏不应请求原始大图');
  const started=requests.filter(u=>u.includes('-lite.avif'));
  assert.equal(started.length,offline?0:1);
  await p.locator('#hero .figure').click();
  await ready('deepseek','idle');
  await unlockGuests(p,route);
  for(let i=0;i<actors.length;i++){
    if(i)await p.locator('.gallery [data-a="@gallery"][data-v="'+i+'"]').click();
    for(const pose of ['idle','guess','smile']){
      await act('pose',pose);
      await ready(actors[i],pose);
      await singleLayer(p,'.gallery');
      assert(await p.locator('.gallery .cast-live').evaluate(img=>img.complete&&img.naturalWidth>0));
    }
    const layout=await p.evaluate(()=>{
      const stage=document.querySelector('.gallery');
      const a=stage.querySelector('.cast-tabs').getBoundingClientRect();
      const b=stage.querySelector('.roster').getBoundingClientRect();
      return a.bottom<=b.top+1&&b.right<=innerWidth&&b.left>=0&&a.left>=0;
    });
    assert(layout,'动作和头像不应互相遮挡');
    console.log('通过',actors[i],'待机、猜牌、笑眼');
  }
  for(const [width,height] of [[320,568],[568,320],[844,390],[390,844]]){
    await p.setViewportSize({width,height});
    const visible=await p.locator('.gallery .roster button').evaluateAll(all=>{
      const panel=document.querySelector('.gallery').getBoundingClientRect();
      let right=panel.left;
      return all.every(b=>{
        const rect=b.getBoundingClientRect();
        const ok=rect.left>=right-.5&&rect.right<=panel.right+.5&&rect.width>=24;
        right=rect.right;
        return ok;
      });
    });
    assert(visible,'九席头像不得溢出或重叠 '+width+'×'+height);
  }
  await act('pose','original');
  await p.waitForFunction(()=>document.querySelector('.gallery>img[data-art]').getAttribute('src').includes('/art/')||!window.DEEPSEA_MEDIA);
  await p.locator('.gallery>img[data-art]').evaluate(img=>img.decode());
  await singleLayer(p,'.gallery');
  assert.equal((await state()).action,'');
  await act('close');
  await p.evaluate(()=>{for(let j=1;j<9;j++)DeepseaApp.route('@host',j);DeepseaApp.route('@host',1)});
  await ready('chatgpt','idle');
  assert((await state()).cachedBytes<=4*1024*1024);
  await act('settings');
  assert.equal((await state()).action,'');
  await act('portraitMode','still');
  await act('close');
  await delay(400);
  assert.equal((await state()).mode,'still');
  assert.equal((await state()).action,'');
  await act('settings');await act('portraitMode','auto');await act('close');
  await p.locator('#hero').scrollIntoViewIfNeeded();await ready('chatgpt','idle');
  await p.emulateMedia({reducedMotion:'reduce'});
  await p.locator('.cast-live').waitFor({state:'detached'});
  assert.equal((await state()).mode,'still');
  await p.emulateMedia({reducedMotion:'no-preference'});
  await p.locator('#hero img.cast-live').waitFor({state:'attached'});
  await ready('chatgpt','idle');
  const background=hidden=>p.evaluate(flag=>{
    if(flag)Object.defineProperty(document,'hidden',{configurable:true,value:true});
    else delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  },hidden);
  await background(true);
  assert.equal((await state()).action,'');
  await background(false);
  await ready('chatgpt','idle');
  await route('talk','chatgpt');await ready('chatgpt','idle');
  await p.locator('.dialogue-choices [data-a="@reply"]').first().click();
  await ready('chatgpt','guess');await act('close');
  await act('quick');await delay(100);await skip();
  await p.locator('.companion').scrollIntoViewIfNeeded();
  await ready('chatgpt','guess');
  const same=await p.evaluate(()=>{
    const before=document.querySelector('.companion img.cast-live'),card=()=>document.querySelector('.hand [data-a="select"]');
    card().click();card().click();card().click();
    return Promise.resolve().then(()=>before===document.querySelector('.companion img.cast-live'));
  });
  assert(same,'选牌时不要重启动画');
  await p.locator('[data-a="ok"]:visible').first().click();
  await skip();await p.locator('.companion').scrollIntoViewIfNeeded();
  await ready('chatgpt','smile');
  await p.waitForFunction(()=>DeepseaPortraits.state.action==='');
  await act('home');
  if(await p.locator('#overlay:not([hidden])').count())await route('close');
  await p.locator('#hero').scrollIntoViewIfNeeded();
  await ready('chatgpt','idle');
  await p.evaluate(()=>document.querySelector('#modes').scrollIntoView({behavior:'instant'}));
  await p.waitForFunction(()=>DeepseaPortraits.state.action==='');
  if(args.includes('--world')){
    const canvasCount=()=>p.evaluate(()=>DeepseaWorld._test.actors.filter(a=>a.mesh.material.map?.isCanvasTexture).length);
    const stopped=async()=>{
      await p.waitForFunction(()=>DeepseaPortraits.state.action==='');
      assert.equal(await canvasCount(),0);
      assert(await p.evaluate(()=>DeepseaWorld._test.actors.every(a=>!a.liveOffset&&a.mesh.scale.x===1&&a.mesh.scale.y===1)));
    };
    await route('room','hall');
    await p.waitForFunction(()=>DeepseaWorld.ready&&DeepseaWorld._test.actors.length===7);
    for(const id of founders){
      await route('visit',id);
      await ready(id,'world');
      assert.equal(await canvasCount(),1);
      await p.evaluate(()=>{window.lastPaint=DeepseaWorld._test.actors.find(a=>a.mesh.material.map?.isCanvasTexture).mesh.material.map.version});
      await p.waitForFunction(()=>DeepseaWorld._test.actors.some(a=>a.mesh.material.map?.isCanvasTexture&&a.mesh.material.map.version>window.lastPaint));
    }
    await p.evaluate(()=>DeepseaWorld.move(.1,0));await stopped();
    await p.evaluate(()=>DeepseaWorld.move(0,0));await route('visit','chatgpt');await ready('chatgpt','world');
    await p.evaluate(()=>DeepseaWorld.toggleMap(true));await stopped();
    await p.evaluate(()=>DeepseaWorld.toggleMap(false));await ready('chatgpt','world');
    await route('talk','chatgpt');await ready('chatgpt','idle');
    assert.equal(await canvasCount(),0);
    await route('close');await ready('chatgpt','world');
    await p.evaluate(()=>DeepseaWorld.setQuality(true));await delay(700);await stopped();
    await p.evaluate(()=>DeepseaWorld.setQuality(false));await ready('chatgpt','world');
    await route('portraitMode','lite');await route('close');await delay(900);await stopped();
    await route('talk','chatgpt');await ready('chatgpt','idle');
    console.log('PASS 七席漫游贴图切换、移动暂停、开地图、对话、流畅画质与轻量模式');
  }
  if(offline)assert.equal(requests.length,0);
  assert.deepEqual(errors,[]);
  console.log('PASS 单人播放、切换与关闭、按需请求、减少动态效果、剧情对话、选牌与揭示、后台与离屏暂停');
  await p.close();
}

// 手机点击「猜牌」时，上一张待机图还在屏幕上。让下一张图和动画都停在请求中。
async function testSlowPose(browser,url){
  const p=await browser.newPage({viewport:{width:360,height:608},deviceScaleFactor:3,isMobile:true,hasTouch:true});
  p.setDefaultTimeout(10000);
  let release;
  const gate=new Promise(resolve=>{release=resolve});
  await p.route(/\/deepseek\/(?:table\.webp|guess-lite\.avif)/,async route=>{
    await gate;
    await route.continue().catch(()=>{});
  });
  try{
    await p.goto(url,{waitUntil:'domcontentloaded'});
    await p.evaluate(()=>document.getElementById('opening-curtain')?.click());
    await p.locator('#hero .figure').click();
    await p.waitForFunction(()=>document.querySelector('.gallery>img[data-art]')?.currentSrc.includes('/poster.webp'));
    const requested=p.waitForRequest(/\/deepseek\/table\.webp/);
    await p.locator('[data-a="@pose"][data-v="guess"]').click();
    await requested;
    await p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))));
    await singleLayer(p,'.gallery');
    release();
    await p.waitForSelector('.gallery[data-playing="guess"]');
    await singleLayer(p,'.gallery');
    // 立绘册里循环播放，隔过一整段仍在原位，不会留下静止画面。
    await p.waitForTimeout(3100);
    assert.equal(await p.locator('.gallery .cast-live').count(),1);
    await singleLayer(p,'.gallery');
    // 部分浏览器图片已经可见，decode() 仍报告失败。静态表情也须保持单层。
    await p.evaluate(()=>{HTMLImageElement.prototype.decode=()=>Promise.reject(new Error('模拟解码失败'))});
    await p.locator('[data-a="@pose"][data-v="smile"]').click();
    await p.waitForFunction(()=>document.querySelector('.gallery>img[data-art]')?.currentSrc.includes('/smile-still.avif'));
    await singleLayer(p,'.gallery');
    console.log('PASS 手机立绘册待机切猜牌、慢网、播放结束和解码失败均只显示一个角色');
  }finally{release();await p.close()}
}

async function testFallbacks(browser,url){
  const p=await browser.newPage({viewport:{width:360,height:608},isMobile:true,hasTouch:true});
  const errors=[],loads=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{
    const link=new EventTarget();
    Object.defineProperty(navigator,'connection',{value:link});
    link.effectiveType='4g';link.saveData=true;
  });
  await p.route(/-(lite|wide)\.avif/,async r=>{
    const pathName=new URL(r.request().url()).pathname;
    loads.push(pathName);
    if(pathName.includes('/claude/'))return r.continue();
    if(pathName.includes('/chatgpt/'))await delay(900);
    return r.abort('failed').catch(()=>{});
  });
  let releasePoster;
  const holdPoster=new Promise(resolve=>{releasePoster=resolve});
  await p.route('**/motion/chatgpt/poster.webp*',async r=>{
    await holdPoster;
    await r.continue().catch(()=>{});
  });
  await p.goto(url,{waitUntil:'domcontentloaded'});
  const route=(a,v)=>p.evaluate(([k,val])=>DeepseaApp.route('@'+k,val),[a,v]);
  const noMotion=async()=>{
    await delay(390);
    assert.equal(await p.locator('.cast-live').count(),0);
    assert.equal(await p.evaluate(()=>DeepseaPortraits.state.mode),'still');
  };
  const change=(type)=>p.evaluate(type=>{
    Object.assign(navigator.connection,{saveData:false,effectiveType:type});
    navigator.connection.dispatchEvent(new Event('change'));
  },type);
  await p.evaluate(()=>document.getElementById('opening-curtain')?.click());
  await noMotion();await route('gallery',0);await route('pose','smile');
  const still=p.locator('.gallery>img[data-art]');
  await still.evaluate(img=>img.decode());
  assert((await still.getAttribute('src')).includes('smile-still.avif'));
  await change('2g');await noMotion();assert.equal(loads.length,0);
  await change('4g');await route('pose','guess');await delay(340);
  await still.evaluate(img=>img.decode());
  assert((await still.getAttribute('src')).includes('guess-still.avif'));
  assert(await still.isVisible());
  await route('close');await route('host',1);
  await p.waitForFunction(()=>DeepseaPortraits.state.actor==='chatgpt');
  const poster=p.locator('#hero .figure img[data-art]');
  await p.waitForFunction(()=>{
    const img=document.querySelector('#hero .figure img[data-art]');
    return img.currentSrc.startsWith('data:image/')&&img.naturalWidth>0;
  });
  await singleLayer(p,'#hero .figure');
  releasePoster();
  await p.waitForFunction(()=>document.querySelector('#hero .figure img[data-art]').currentSrc.includes('/chatgpt/poster.webp'));
  await poster.evaluate(img=>img.decode());
  await singleLayer(p,'#hero .figure');
  await delay(360);await route('host',2);
  await p.locator('#hero img.cast-live').waitFor({state:'attached'});
  await delay(760);
  assert.equal(await p.evaluate(()=>DeepseaPortraits.state.actor),'claude');
  assert(loads.some(u=>u.includes('/chatgpt/')));
  await route('host',0);await route('quick');
  await p.evaluate(()=>{for(let i=0;i<12&&DeepseaApp.state.tutorial;i++)DeepseaApp.route('@tourskip')});
  await p.locator('.companion').scrollIntoViewIfNeeded();
  await delay(540);
  const count=loads.length;
  await p.evaluate(()=>{for(let i=0;i<3;i++)document.querySelector('.hand [data-a="select"]').click()});
  await delay(460);
  assert.equal(loads.length,count,'动作失败时，选牌不重复请求');
  const table=p.locator('.companion img[data-art]').first();
  await table.evaluate(img=>img.decode());assert(await table.isVisible());
  await p.locator('[data-a="ok"]:visible').first().click();
  await p.waitForSelector('.companion [data-pose="smile"]');
  assert.deepEqual(errors,[]);
  await p.close();
  console.log('PASS 省流量与 2G 不下载动作，损坏资源保留静态表情，慢请求不串席，加载失败仍可出牌');
}
// 立绘册里的十四种表情动图：逐席逐个播放；断线会重试；系统减少动态时说明原因，由玩家决定是否播放。
async function testReactions(browser,url){
  const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  p.setDefaultTimeout(12000);
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const route=(a,v)=>p.evaluate(([k,val])=>DeepseaApp.route('@'+k,val),[a,v]);
  const pose=v=>p.locator('.gallery [data-a="@pose"][data-v="'+v+'"]').click();
  const playing=v=>p.waitForFunction(v=>{const s=DeepseaPortraits.state;return s.ready&&s.action===v&&!!document.querySelector('.gallery>.cast-live')},v);
  const line=()=>p.locator('.gallery .cast-state');
  const text=t=>p.waitForFunction(t=>{const e=document.querySelector('.gallery .cast-state');return !e.hidden&&e.textContent.includes(t)},t);
  const quiet=()=>p.waitForFunction(()=>document.querySelector('.gallery .cast-state').hidden);
  // 画面真的在变，而不只是有一层画布。
  const moves=()=>p.evaluate(async()=>{
    const el=document.querySelector('.gallery>.cast-live'),c=document.createElement('canvas');c.width=102;c.height=85;
    if(getComputedStyle(el).visibility!=='visible')return 0;
    const x=c.getContext('2d',{willReadFrequently:true}),seen=new Set();
    for(let i=0;i<8;i++){x.clearRect(0,0,102,85);x.drawImage(el,0,0,102,85);let h=0;for(const b of x.getImageData(0,0,102,85).data)h=(h*31+b)|0;seen.add(h);await new Promise(r=>setTimeout(r,130))}
    return seen.size;
  });
  let broken=0,tries=0;
  await p.route(/\/reactions\/[a-z]+\/(idle|smile)\.avif/,r=>{tries++;return broken-->0?r.abort('connectionreset'):r.continue()});
  await p.goto(url,{waitUntil:'domcontentloaded'});await p.evaluate(()=>document.getElementById('opening-curtain')?.click());
  await route('gallery',0);
  const strips=await p.evaluate(()=>Object.keys(DeepseaPortraits.strips));assert.equal(strips.length,14);
  await unlockGuests(p,route);
  for(let i=0;i<actors.length;i++){
    if(i)await p.locator('.gallery [data-a="@gallery"][data-v="'+i+'"]').click();
    for(const v of strips){await pose(v);await playing(v);await singleArt()}
  }
  async function singleArt(){assert.equal(await p.locator('.gallery>img[data-art]').evaluate(e=>getComputedStyle(e).visibility),'hidden')}
  await pose('dance');await playing('dance');assert(await moves()>3,'动图应当在动');
  // 三段原始动作由浏览器自己换帧，隔一会儿各截一张图，画面应当不同。
  for(const v of ['idle','guess','smile']){
    await pose(v);await playing(v);
    const shot=()=>p.locator('.gallery>.cast-live').screenshot(),seen=new Set();
    for(let i=0;i<5;i++){seen.add((await shot()).toString('base64'));await delay(330)}
    assert(seen.size>2,'动图应当在动 '+v);
  }
  if(await p.evaluate(()=>!!window.DEEPSEA_MEDIA)){
    // 换一席避开缓存。前两次断线，第三次成功。
    await route('close');await p.reload({waitUntil:'domcontentloaded'});await p.evaluate(()=>document.getElementById('opening-curtain')?.click());
    await route('gallery',4);tries=0;broken=2;await pose('love');await text('正在重新载入');await playing('love');await quiet();assert.equal(tries,3);
    broken=99;await pose('hello');await text('没有载入成功');assert.equal(await p.locator('.gallery .cast-live').count(),0);
    assert(await p.locator('.gallery>img[data-art]').isVisible());
    broken=0;await line().locator('button').click();await playing('hello');await quiet();assert(await moves()>2);
  }
  await p.emulateMedia({reducedMotion:'reduce'});
  await pose('hello');await playing('hello');await text('减少动态效果');assert.equal(await moves(),1);
  await line().locator('button').click();await quiet();await playing('hello');assert(await moves()>3);
  for(const v of ['idle','guess','smile']){await pose(v);await playing(v);await singleArt();assert.equal(await p.locator('.gallery>.cast-live').evaluate(e=>getComputedStyle(e).visibility),'visible')}
  const box=await p.evaluate(()=>{const a=document.querySelector('.gallery');return a.scrollWidth<=a.clientWidth+1});assert(box);
  await route('close');await p.waitForTimeout(60);await route('gallery',2);await pose('smile');await text('减少动态效果');
  assert.equal(await p.locator('.gallery .cast-live').count(),0,'关掉立绘册后恢复系统设置');
  assert.deepEqual(errors,[]);await p.close();
  console.log('PASS 九席十四种表情动图逐个播放，断线重试，失败可再试，减少动态时说明原因并可手动播放');
}
(async()=>{
  let browser,server;
  try{
    if(!remote&&!offline)server=await preview();
    const url=remote||(offline?pathToFileURL(path.join(root,'dist/game.html')).href:'http://127.0.0.1:'+server.address().port+prefix);
    browser=await chromium.launch({headless:true,channel:args.includes('--edge')?'msedge':'chrome',
      args:['--disable-background-networking','--enable-unsafe-swiftshader']});
    await run(browser,url);
    if(!remote&&!offline){
      await testSlowPose(browser,url);
      await testFallbacks(browser,url);
    }
    if(!remote)await testReactions(browser,url);
  }finally{
    if(browser)await browser.close();
    if(server)server.close();
  }
})().catch(e=>{console.error(String(e.stack||e).slice(0,1300));process.exitCode=1});
