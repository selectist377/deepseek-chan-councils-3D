'use strict';
// 默认只用本机 SQLite 房间与隔离的浏览器上下文。--temporary 才连真实公共中转。
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {database,worker}=require('./room-service.test.cjs');
const base=path.resolve(__dirname,'..'),site='https://selectist377.github.io/deepseek-chan-councils-3D/';
const args=process.argv.slice(2), live=args.find(x=>x.startsWith('https://')),temp=args.includes('--temporary');
const shots=process.env.ROUND_SHOTS,errors=[],devices=[];
const wait=ms=>new Promise(done=>setTimeout(done,ms));
const timeout=temp?56000:18000;
const rt=(p,name,arg)=>p.locator(`[data-rt="${name}"]${arg==null?'':'[data-arg="'+arg+'"]'}:visible`).first();
const btn=(p,name)=>p.locator(`[data-a="${name}"]:visible`).first();
const see=(p,selector)=>p.locator(selector).first().waitFor({state:'visible'});
async function photo(p,name) {
  if(!shots)return;
  fs.mkdirSync(shots,{recursive:true});
  await p.screenshot({path:path.join(shots,name+'.png'),mask:[p.locator('#hn-url:visible,#hn-watch-url:visible')],maskColor:'#152d45'});
}
async function roomTest(browser){
  const cloud=database(),service=await worker();
  async function phone(w,h,portable=false){
    const p=await browser.newPage({viewport:{width:w,height:h},deviceScaleFactor:1,locale:'zh-CN',isMobile:w<960,hasTouch:w<960});
    devices.push(p);p.setDefaultTimeout(timeout);
    p.on('pageerror',e=>errors.push(e.name+' '+e.message.slice(0,110)));
    p.on('console',m=>{if(/GL_INVALID|3D 牌桌初始化失败|INVALID_OPERATION/.test(m.text()))errors.push(m.text().slice(0,115))});
    if(!live)await p.route(site+'**',route=>{
      const rel=new URL(route.request().url()).pathname.slice(new URL(site).pathname.length)||'index.html';
      const f=path.resolve(base,rel);
      return f.startsWith(base+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile()?route.fulfill({path:f}):route.abort();
    });
    if(portable)await p.addInitScript(()=>Object.defineProperty(window,'ImageDecoder',{value:undefined,configurable:true}));
    if(!temp)await p.addInitScript(()=>{
      const timer=window.setTimeout;
      window.setTimeout=(fn,ms,...params)=>timer(fn,ms>=1500&&ms<=2600&&String(fn).includes('poll')?280:ms,...params);
    });
    await p.route('https://*.chatgpt.site/**',async r=>{
      if(temp){errors.push('临时房不应请求云房');return r.abort()}
      const req=r.request();
      if(req.method()==='OPTIONS')return r.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-methods':'POST'}});
      const data=req.postData();
      const resp=await service.fetch(new Request(req.url(),{method:'POST',headers:{Origin:new URL(site).origin},body:data}),cloud.env);
      if(data&&JSON.parse(data).op==='chat')await wait(320);
      await r.fulfill({status:resp.status,body:await resp.text(),headers:{'Content-Type':'application/json','Access-Control-Allow-Origin':'*'}}).catch(()=>{});
    });
    return p;
  }
  async function open(p,href){
    await p.goto(href,{waitUntil:'domcontentloaded',timeout:timeout+35000});
  }
  async function stage(p,n,room) {
    await see(p,'.rt-frame canvas');
    await p.waitForFunction(()=>RoundTable.state?.painted>0);
    const v=await p.evaluate(()=>({state:RoundTable.state,overflow:document.documentElement.scrollWidth-window.innerWidth}));
    assert.equal(v.state.room,room);assert.equal(v.state.seats,n);assert(v.overflow<=1,'牌桌超出屏幕');
    await p.evaluate(()=>{window.firstCanvas=document.querySelector('.rt-frame canvas');window.firstBoard=document.getElementById('hn-cards')});
  }
  const stable=p=>p.evaluate(()=>firstCanvas===document.querySelector('.rt-frame canvas')&&firstBoard===document.getElementById('hn-cards'));
  async function local(){
    const p=await phone(390,844,true);
    await open(p,(live||site)+'#open-classic');
    await see(p,'#config');
    if(await rt(p,'three').getAttribute('aria-pressed')!=='true')await rt(p,'three').tap();
    await p.selectOption('#rt-room','heart');await rt(p,'host',6).tap();
    await p.locator('#config button[type=submit]').tap();
    await p.waitForTimeout(470);
    await p.evaluate(()=>{for(let i=0;DeepseaApp.state.tutorial&&i<12;i++)DeepseaApp.route('@tourskip')});
    await stage(p,2,'heart');
    await p.waitForFunction(()=>RoundTable.state.faces.some(f=>f.animated));
    assert.equal(await p.evaluate(()=>RoundTable.state.pool.closeupBytes),0);
    await rt(p,'closeup').tap();
    await p.waitForFunction(()=>RoundTable.state?.pool.closeupBytes>0);
    await rt(p,'back').tap();
    await p.waitForFunction(()=>RoundTable.state?.pool.closeupBytes===0);
    assert.equal(await p.locator('.rt-target option').first().textContent(),'Grok');
    assert.equal(await p.locator('.rt-handy button').count(),4);
    await p.waitForTimeout(340);
    await photo(p,'01-classic');
    const start=await p.evaluate(()=>JSON.stringify(game));
    await rt(p,'tray','item').tap();await rt(p,'item','egg').tap();
    assert(await rt(p,'item','tomato').isDisabled());
    await p.waitForFunction(()=>RoundTable.state?.faces.some(f=>f.pose==='egg'));
    await photo(p,'02-egg');assert.equal(start,await p.evaluate(()=>JSON.stringify(game)),'互动不改变游戏');
    await rt(p,'close').tap();
    // 表情菜单里的小图逐个画出，而且都在动。先看自己的，再看对面角色的。
    const inks=()=>p.evaluate(()=>[...document.querySelectorAll('.rt-choices canvas')].map(c=>c.toDataURL()));
    for(const tray of ['mood','preview']){
      await rt(p,'tray',tray).tap();
      await p.waitForFunction(()=>{
        const all=[...document.querySelectorAll('.rt-choices canvas')];
        return all.length>=10&&all.every(c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(Boolean));
      });
      const seen=(await inks()).map(x=>new Set([x]));
      for(let i=0;i<4;i++){await p.waitForTimeout(260);(await inks()).forEach((x,k)=>seen[k].add(x))}
      assert(seen.every(x=>x.size>1),'表情菜单的小图应当在动');
      await photo(p,'03-'+tray);
    }
    await rt(p,'close').tap();
    const clickFirst=()=>p.locator('.rt-handy button').first().tap();
    await clickFirst();await p.waitForSelector('.rt-handy button[aria-pressed=true]');
    assert(await stable(p));
    assert.equal(await p.locator('.play .pc.select').count(),1);
    await p.locator('.rt-ops .rt-confirm').first().tap();
    assert(await stable(p));
    assert(await p.evaluate(()=>RoundTable.state.effects>0||game.turn<0));
    await rt(p,'flat').tap();
    assert.equal(await p.locator('.rt-frame').count(),0);
    const after=await p.evaluate(()=>JSON.stringify(game));
    await rt(p,'three').tap();await stage(p,2,'heart');
    assert.equal(after,await p.evaluate(()=>JSON.stringify(game)));
    console.log('本机通过 · 指定厅室和首位角色、兼容解码、点牌、冷却、动画与原地切换');
    await p.close();
  }

  async function pass(){
    const p=await phone(360,780);
    await open(p,(live||site)+'#open-heart');
    await rt(p,'three').tap();
    await p.locator('#config button[type=submit]').tap();
    await wait(450);
    await p.evaluate(()=>{for(let i=0;DeepseaApp.state.tutorial&&i<12;i++)DeepseaApp.route('@tourskip')});
    await btn(p,'@ready').tap();await stage(p,2,'heart');
    assert.equal(await p.evaluate(()=>RoundTable.state.visibleCards),4);
    await btn(p,'passQuestion').tap();await see(p,'.curtain');
    assert.equal(await p.locator('.rt-dock,.play .pc,.rt-handy').count(),0);
    assert.equal(await p.evaluate(()=>RoundTable.state.visibleCards),0);
    await btn(p,'@ready').tap();await see(p,'.rt-frame');
    assert(await stable(p),'同屏换人应复用画布');
    assert.deepEqual(await p.evaluate(()=>[RoundTable.state.me,RoundTable.state.visibleCards]),[1,4]);
    console.log('同屏交接通过 · 遮牌清空旧手牌，下一席使用同一画布');
    await p.close();
  }
  async function models(){
    const p=await phone(390,844);
    const pointer=async(x,y)=>{
      const box=await p.locator('.rt-frame canvas').boundingBox();
      await p.touchscreen.tap(box.x+x*box.width,box.y+y*box.height);
    };
    for(const mode of ['night','orbit','guess','banquet']){
      await open(p,(live||site)+'#open-'+mode);
      await see(p,'#config');
      if(await rt(p,'three').getAttribute('aria-pressed')!=='true')await rt(p,'three').tap();
      await p.selectOption('#rt-room',mode);
      if(mode==='guess')await p.selectOption('[name=n]','9');
      await p.locator('#config button[type=submit]').tap();
      if(await btn(p,'@replace').count())await btn(p,'@replace').tap();
      await wait(410);
      await p.evaluate(()=>{for(let i=0;DeepseaApp.state.tutorial&&i<12;i++)DeepseaApp.route('@tourskip')});
      await stage(p,mode==='guess'?9:2,mode);
      if(mode==='night'){
        for(const k of [0,2,1]){
          await pointer(.5+(k-1)*.094,.584);
          await p.waitForFunction(i=>game.glass===i,k);
        }
        await p.locator('.rt-ops button').first().tap();
        assert.equal(await p.evaluate(()=>game.peek),1);
      }else if(mode==='orbit'){
        await rt(p,'board').tap();await wait(700);
        for(const [x,y,i] of [[.25,.17,1],[.29,.81,57]]){
          await pointer(x,y);await p.waitForFunction(cell=>game.to===cell,i);
        }
        await photo(p,'03-orbit');
        await p.locator('.rt-ops .rt-confirm').tap();
        await p.waitForFunction(()=>game.phase!=='place'||game.board.some(Boolean));
      }else if(mode==='guess'){
        const time=await p.locator('.rt-state span').textContent();
        await p.waitForFunction(old=>document.querySelector('.rt-state span').textContent!==old,time);
        await p.locator('.rt-extra button').nth(1).tap();
        await p.locator('.rt-numbers button').nth(5).tap();
        assert.deepEqual(await p.evaluate(()=>[game.side,game.num]),[0,5]);
        await photo(p,'04-nine');
      }else{
        assert.equal(await p.locator('.rt-handy button').count(),4);
        await p.locator('.rt-handy button').first().tap();
        await p.waitForFunction(()=>game.phase==='blind');
        assert.equal(await p.locator('.rt-handy .rt-hidden').count(),4);
      }
      assert(await stable(p),'选杯、落子与买信息不能创建新画布');
      await p.evaluate(()=>DeepseaApp.route('@home'));
      await p.goto('about:blank');
    }
    await p.close();console.log('三杯、棋盘两侧、九席计时与荒宴盲扣通过');
  }
  async function multi(heart){
    const host=await phone(390,844),friend=await phone(360,800),watcher=await phone(412,880);
    const all=[host,friend,watcher],mode=heart?'heart':'salon',room=heart?'orbit':'night',count=heart?2:6;
    await open(host,(live||site)+'#open-'+mode);
    await rt(host,'three').tap();await host.selectOption('#rt-room',room);
    if(!heart)await host.selectOption('[name=n]','6');
    await host.fill('[name=rounds]','2');
    await btn(host,temp?'!temporary':'!create').tap();
    await see(host,'#hn-url');
    const [href,watch]=await Promise.all(['#hn-url','#hn-watch-url'].map(selector=>host.inputValue(selector)));
    assert(href.endsWith('.rt-'+room)&&watch.endsWith('.rt-'+room),'邀请保留指定房间');
    assert(!watch.includes(href.split('.rt-')[0].split('.').pop()),'观战不能带玩家邀请凭据');
    await see(host,'#hn-seats[data-states="online.empty"]');
    await open(watcher,watch);await watcher.fill('#hn-name','试坐观众');await btn(watcher,'!apply').tap();
    await see(host,'.hn-queue');assert.equal(await watcher.locator('.rt-dock').count(),0);
    await btn(host,'!allow').tap();
    await watcher.waitForFunction(()=>document.getElementById('hn-body').textContent.includes('已获准'));
    await open(friend,href);await btn(friend,'!join').tap();
    await Promise.all(all.map(p=>stage(p,count,room)));
    assert.equal(await watcher.evaluate(()=>RoundTable.state.me),-1);
    assert.equal(await watcher.locator('[data-rt=tray]').count(),0);
    assert.equal(await watcher.evaluate(()=>RoundTable.state.visibleCards),0);
    assert.equal(await friend.evaluate(()=>RoundTable.state.me),1);
    assert.equal(await host.evaluate(()=>RoundTable.state.me),0);
    for(const p of all)if(!await p.evaluate(()=>RoundTable.state.quiet))await rt(p,'quiet').tap();
    if(!heart)await Promise.all(all.map(p=>p.waitForFunction(()=>RoundTable.state.faces.filter(s=>s.animated).length===4)));
    await photo(host,mode+'-host');await photo(watcher,mode+'-watch');
    const log=async(p)=>p.evaluate(()=>{
      window.testActions=[];
      const note=new MutationObserver(()=>{
        const s=document.querySelector('.rt-caption')?.textContent||'';
        if(s.includes('→')&&!testActions.includes(s))testActions.push(s);
      });
      note.observe(document.querySelector('.rt-caption'),{subtree:true,childList:true});
    });
    await Promise.all(all.map(log));
    await rt(host,'tray','item').tap();await rt(host,'item','tomato').tap();
    await Promise.all(all.map(p=>p.waitForFunction(()=>testActions.some(text=>text.includes('番茄')))));
    await rt(host,'close').tap();
    await rt(friend,'tray','word').tap();await rt(friend,'word',1).tap();
    await Promise.all(all.map(p=>p.waitForFunction(()=>testActions.some(text=>text.includes('干得漂亮')))));
    await rt(friend,'close').tap();
    for(const p of all)assert(await stable(p),'互动不重建牌桌');
    console.log(mode,'房主、好友、观战审批与只读、道具、快捷语同步通过');
    if(heart){
      await friend.fill('#heart-question','测试私密题目');
      await Promise.all([btn(host,'passQuestion').tap(),btn(friend,'ask').tap()]);
      await Promise.all([host,friend].map(p=>see(p,'.heart-meet')));
      await see(watcher,'.hn-watching[data-stage=meet]');
      assert(!(await watcher.locator('#stage').innerText()).includes('测试私密题目'));
      await Promise.all([host,friend].map(p=>btn(p,'next').tap()));
      for(const p of [host,friend]){await see(p,'.heart-exchange');await btn(p,'passSwap').tap()}
      for(const p of [host,friend]){
        await see(p,'.heart-pledge');await p.locator('.rt-handy button').first().tap();
      }
      assert.equal(await watcher.evaluate(()=>RoundTable.state.visibleCards),0);
      await Promise.all([host,friend].map(p=>p.locator('.rt-ops .rt-confirm').first().tap()));
      await Promise.all(all.map(p=>see(p,'.heart-reveal')));
      for(const p of all)assert(await stable(p));
      console.log('倾心夜完成换牌和亮牌 · 观众无暗牌及私密问答，三端复用画布');
    }else{
      let p=await host.locator('#hn-cards [data-a=move]:enabled').count()?host:friend;
      const other=p===host?friend:host;
      await p.waitForFunction(()=>!document.querySelector('.rt-cool').textContent);
      await rt(p,'tray','mood').tap();
      await p.evaluate(()=>{
        const emoji=document.querySelector('[data-rt=mood][data-arg=love]');
        const move=document.querySelector('#hn-cards [data-a=move]:enabled');
        if(!emoji||!move)throw Error('未到行动回合');
        emoji.click();move.click();
      });
      await Promise.all(all.map(q=>q.waitForFunction(()=>testActions.some(t=>t.includes('比心')))));
      await see(other,'#hn-cards [data-a="move"]:enabled');
      await btn(other,'move').tap();
      await Promise.all([host,friend].map(q=>see(q,'[data-a="!nextRound"]')));
      for(const q of all)assert(await stable(q),'切换回合应保留同一画布与牌桌节点');
      await photo(host,'salon-result');
      await Promise.all([host,friend].map(q=>btn(q,'!nextRound').tap()));
      await Promise.all(all.map(q=>q.waitForFunction(()=>document.getElementById('hn-round')?.textContent.includes('第 2'))));
      await friend.reload({waitUntil:'domcontentloaded'});await stage(friend,count,room);
      assert.equal(await friend.locator('.rt-bubble:visible').count(),0,'恢复不重播过去的互动');
      await rt(friend,'flat').tap();
      assert.equal(await friend.locator('.rt-dock').count(),0);assert(await stable(host));
      if(!temp){
        await friend.reload({waitUntil:'domcontentloaded'});await see(friend,'#hn-cards');
        assert.equal(await friend.locator('.rt-dock').count(),0,'朋友切回 2D 后刷新应保持 2D');
      }
      await rt(friend,'three').tap();await stage(friend,count,room);
      console.log('群席联议完成一轮 · 即时发动作和出牌、换轮复用、刷新、朋友独立切换通过');
    }
    if(temp){
      await btn(host,'!exit').tap();
      await btn(host,'!leave').tap();await see(host,'.heart-home');
      console.log('临时房已结束');
    }
    for(const p of all)await p.close();
  }
  try{
    if(!temp&&!args.includes('--room')){await local();await pass();await models()}
    if(!args.includes('--local')){
      if(!args.includes('--heart'))await multi(false);
      if(!temp&&!args.includes('--salon'))await multi(true);
    }
    assert.deepEqual(errors,[]);
  }catch(e){
    for(const [i,p] of devices.entries())if(!p.isClosed()){
      await photo(p,'error-'+i).catch(()=>{});
      console.error(i,await p.evaluate(()=>[document.querySelector('#hn-round')?.textContent,document.querySelector('#hn-status')?.textContent,
        document.querySelector('.rt-caption')?.textContent,window.RoundTable?.state?.faces?.length,window.testActions?.length]).catch(()=>[]));
    }
    console.error(errors);throw e;
  }finally{cloud.db.close()}
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.ROUND_BROWSER||'chrome',headless:true,args:['--disable-background-networking','--enable-unsafe-swiftshader']});
  try{await roomTest(browser)}finally{await browser.close()}
})().catch(e=>{console.error((e.stack||String(e)).replace(/https?:\/\/[^\s]+/g,'[地址已省略]').slice(0,1050));process.exitCode=1});
