'use strict';
// 默认只用本机页面和内存房间。--cloud 或 --temporary 才使用公网，结束后关闭房间。
const {chromium}=require('playwright');
const {worker,database}=require('./room-service.test.cjs');
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),site='https://selectist377.github.io/deepseek-chan-councils-3D/';
const args=process.argv.slice(2),live=args.find(a=>a.startsWith(site)),shots=process.env.HARMONY_SHOTS;
const temp=args.includes('--temporary'),cloud=args.includes('--cloud'),publicRoom=temp||cloud;
const btn=(p,a,v)=>p.locator(`[data-a="${a}"]${v==null?'':'[data-v="'+v+'"]'}:visible`).first();
const rt=(p,a)=>p.locator(`[data-rt="${a}"]:visible`).first();
const shown=(p,s)=>p.locator(s).first().waitFor({state:'visible'});
const sleep=ms=>new Promise(done=>setTimeout(done,ms));
async function photo(p,name){
  if(!shots)return;
  fs.mkdirSync(shots,{recursive:true});
  await p.screenshot({path:path.join(shots,'web-'+name+'.jpg'),quality:91,
    mask:[p.locator('#hn-url:visible,#hn-watch-url:visible')],maskColor:'#19314a'});
}
const canvas=async p=>p.evaluate(()=>window.oldCanvas===document.querySelector('.rt-frame canvas'));
const overflow=async p=>p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
async function run(browser){
 const local=database(),server=await worker(),errors=[],phones=[];
 let host,opened=false;
 async function phone(w,h){
   const p=await browser.newPage({viewport:{width:w,height:h},locale:'zh-CN',hasTouch:true,isMobile:true,deviceScaleFactor:1});
   phones.push(p);p.setDefaultTimeout(publicRoom?58000:17000);
   p.on('pageerror',e=>errors.push(e.name+' '+e.message.slice(0,125)));
   p.on('console',e=>{if(/GL_INVALID|3D 牌桌初始化失败|INVALID_OPERATION/.test(e.text()))errors.push(e.text().slice(0,100))});
   if(!live)await p.route(site+'**',r=>{
     const rel=decodeURIComponent(new URL(r.request().url()).pathname.slice(new URL(site).pathname.length))||'index.html';
     const file=path.resolve(root,rel);
     return file.startsWith(root+path.sep)&&fs.statSync(file,{throwIfNoEntry:false})?.isFile()?r.fulfill({path:file}):r.abort();
   });
   if(!cloud)await p.route('https://*.chatgpt.site/**',async r=>{
     if(temp){errors.push('临时房请求了云房');return r.abort()}
     const headers={'access-control-allow-origin':'*','access-control-allow-methods':'POST'};
     if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers});
     const reply=await server.fetch(new Request(r.request().url(),{method:'POST',headers:{Origin:new URL(site).origin},body:r.request().postData()}),local.env);
     await r.fulfill({status:reply.status,headers:{...headers,'Content-Type':'application/json'},body:await reply.text()}).catch(()=>{});
   });
   return p;
 }
 const open=(p,url)=>p.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
 const phase=(p,s)=>shown(p,'.hy-table[data-phase="'+s+'"]');
 const action=async(p,a,v)=>{await btn(p,a,v).tap()};
 const send=async(p,text)=>{
   await p.fill('#tc-input',text);await p.tap('#tc-send');
   await p.waitForFunction(()=>!document.getElementById('tc-input')?.value&&!document.getElementById('tc-send')?.disabled);
 };
 const closeChat=async p=>p.tap('.tc-dialog [data-chat="close"]');
 // 直接测量两个视角中实际显示的名牌，避免只检查牌桌总宽而漏掉局部截字。
 async function seatLabels(){
   for(const n of [8,10,12]){
     const p=await phone(320,696);
     await p.emulateMedia({reducedMotion:'reduce'});
     await open(p,(live||site)+'#open-harmony');await shown(p,'#config');
     await p.selectOption('[name=n]',String(n));
     await rt(p,'three').tap();await rt(p,'start').tap();
     await p.evaluate(()=>{for(let i=0;i<10&&DeepseaApp.state.tutorial;i++)DeepseaApp.route('@tourskip')});
     await p.waitForFunction(n=>window.RoundTable?.state?.seats===n&&RoundTable.state.visibleCards===2,n);
     for(const eye of [false,true]){
       if(eye){await rt(p,'camera').tap();await sleep(520)}
       for(const width of [320,360,390]){
         await p.setViewportSize({width,height:770});await sleep(170);
         const metrics=await p.evaluate(()=>{
           const tags=[...document.querySelectorAll('.rt-tag:not([hidden])')],rects=tags.map(t=>t.getBoundingClientRect());
           return {
             count:tags.length,cut:tags.filter(t=>t.scrollWidth>t.clientWidth).map(t=>t.title),
             overlap:rects.some((a,i)=>rects.slice(i+1).some(b=>
               a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top))
           };
         });
         assert.deepEqual(metrics,{count:n-Number(eye),cut:[],overlap:false},n+' 席 / '+width+' px / '+(eye?'主视角':'围桌'));
       }
     }
     await p.close();phones.pop();
   }
   console.log('八、十、十二席通过 · 320、360、390 像素两种视角的名牌完整、互不遮挡');
 }
 // 同屏交接时，二维手牌、三维桌面和私信都要一起收起。做一次完整的穿插扣牌测试。
 async function passDevice(){
   const p=await phone(320,696);
   const start=new URL(live||site);start.searchParams.set('view','3d');
   await open(p,start.href+'#open-harmony');
   await shown(p,'.rt-settings');
   assert.match(await p.innerText('#rt-room option:checked'),/合韵乐馆/);
   await p.selectOption('[name=n]','4');await p.selectOption('[name=humans]','4');
   await p.selectOption('[name=minutes]','off');await p.fill('[name=revealEvery]','0');
   await p.tap('#config button[type=submit]');
   const skip=()=>p.evaluate(()=>{for(let i=0;i<10&&DeepseaApp.state.tutorial;i++)DeepseaApp.route('@tourskip')});
   await skip();
   const handoff=async(i,step)=>{
     await shown(p,'.curtain .seal');
     assert.equal(await p.innerText('.curtain .seal'),String(i+1));
     assert.equal(await p.locator('.hy-person,.hy-table,.rt-frame,.tc-dialog,.tc-toggle').count(),0);
     await action(p,'@ready');await skip();await phase(p,step);
     await p.waitForFunction(i=>window.RoundTable?.state?.me===i&&RoundTable.state.visibleCards===2,i);
     assert.equal(await p.locator('.hy-person').count(),1);
     assert.match(await p.innerText('.hy-id'),new RegExp((i+1)+' 号席'));
     assert(await overflow(p)<=1);
   };
   for(let round=1;round<=5;round++){
     for(let i=0;i<4;i++){
       await handoff(i,'counsel');
       if(round===1&&i===0){
         await p.tap('.tc-toggle');await p.selectOption('#tc-to','2');
         await send(p,'第三席才知道的约定');await closeChat(p);
         await action(p,'plan','defect');
       }
       if(round===1&&(i===1||i===2)){
         await p.tap('.tc-toggle');await p.selectOption('#tc-to','0');
         assert.equal((await p.innerText('#tc-feed')).includes('第三席才知道的约定'),i===2);
         await closeChat(p);
       }
       if(round===2&&i===0){
         await shown(p,'.hy-plans');assert(await btn(p,'plan','defect').isDisabled());
         await action(p,'@cover');await handoff(i,'counsel');
       }
       await action(p,'seal');
     }
     for(let i=0;i<4;i++){
       await handoff(i,'commit');
       if(round===1&&i===0)assert.match(await p.innerText('.hy-id'),/第 2 轮可提案/);
       if(round===2&&i===2){
         await action(p,'card','0');await shown(p,'.hy-card .select');await action(p,'ok');
       }else await action(p,'pass');
     }
     await phase(p,round===5?'done':'result');
     assert.equal(await p.locator('.hy-person').count(),0);
     assert.equal(await p.locator('.hy-beats .sounded').count(),round===1?1:round-1);
     if(round<5){
       assert.match(await p.innerText('.hy-board'),/议点暂未公开/);
       await action(p,'next');
     }
   }
   assert.match(await p.innerText('.endcap'),/全员不扣累计第 4 次/);
   await photo(p,'hotseat');await p.close();phones.pop();
   console.log('320 像素同屏通过 · 四人交接、遮牌、私信分席、第 2 轮恢复技能、第 5 轮累计四次全员不扣结束');
 }
 async function endRoom(){
   await action(host,'!exit');await action(host,'!leave');
   await shown(host,'.hy-home');opened=false;
 }
 try{
   if(!publicRoom){await seatLabels();await passDevice()}
   host=await phone(390,844);
   const friend=await phone(360,800),watcher=await phone(412,880),players=[host,friend];
   await open(host,(live||site)+'#open-harmony');
   await shown(host,'#hn-humans');
   assert.deepEqual(await host.locator('[name=n] option').evaluateAll(els=>els.map(n=>n.value)),['4','6','8','10','12']);
   await host.selectOption('[name=n]','12');
   assert.equal(await host.locator('#hn-humans option').count(),11);
   await host.selectOption('[name=n]','4');
   await host.selectOption('[name=minutes]','10');
   await host.selectOption('[name=variation]','2');
   assert.match(await host.innerText('#hy-variation'),/加 1/);
   await host.selectOption('[name=variation]','0');
   await host.fill('[name=revealEvery]','0');await host.fill('[name=rounds]','2');
   await rt(host,'three').tap();await host.selectOption('#rt-room','harmony');
   await host.locator('.hn-entry').scrollIntoViewIfNeeded();await photo(host,'entry');
   await action(host,temp?'!temporary':'!create');opened=true;
   await shown(host,'#hn-seats[data-states="online.empty"]');
   const href=await host.inputValue('#hn-url'),watch=await host.inputValue('#hn-watch-url');
   assert(href.endsWith('.rt-harmony')&&watch.endsWith('.rt-harmony'),'链接必须保留乐馆布景');
   await photo(host,'lobby');
   if(shots){
     await host.tap('.hn-watch-admin summary');await shown(host,'#hn-watch-url');
     await photo(host,'watch');await host.tap('.hn-watch-admin summary');
   }
   await open(watcher,watch);
   await watcher.fill('#hn-name','听众');await action(watcher,'!apply');await shown(host,'.hn-queue');
   await photo(host,'queue');
   await action(host,'!allow');
   await watcher.waitForFunction(()=>document.getElementById('hn-body')?.innerText.includes('已获准'));
   await open(friend,href);await action(friend,'!join');
   await Promise.all(phones.map(p=>phase(p,'counsel')));
   for(const [i,p] of phones.entries()){
     await p.waitForFunction(()=>window.RoundTable?.state?.seats===4);
     const state=await p.evaluate(()=>{window.oldCanvas=document.querySelector('.rt-frame canvas');return RoundTable.state});
     assert.equal(state.room,'harmony');assert.equal(state.me,i===2?-1:i);
     assert.equal(state.visibleCards,i===2?0:2);assert(await overflow(p)<=1);
     assert.equal(await p.locator('.hy-person').count(),i===2?0:1);
     assert.equal(await p.locator('.hy-switch').count(),i===2?0:1);
     await p.waitForFunction(()=>/^\d+:\d\d$/.test(document.querySelector('.hy-heading #clock')?.textContent));
     if(!state.quiet)await rt(p,'quiet').tap();
   }
   console.log('好友入座与观战审批通过，三端同厅，只有本人可见两张手牌');
   await host.tap('.tc-toggle');
   // 电脑席可能已经来信，这时会直接翻到那一页。真人来信不会自动翻开。
   assert([-1,2,3].includes(Number(await host.inputValue('#tc-to'))));
   await host.selectOption('#tc-to','-1');await host.fill('#tc-input','公聊草稿');
   await host.selectOption('#tc-to','1');assert.equal(await host.inputValue('#tc-input'),'');
   await send(host,'我打算提换位思考');
   await host.selectOption('#tc-to','-1');assert.equal(await host.inputValue('#tc-input'),'公聊草稿');
   await closeChat(host);
   await friend.tap('.tc-toggle');
   await friend.waitForFunction(()=>document.getElementById('tc-to')?.textContent.includes('新消息'));
   assert(!(await friend.innerText('#tc-feed')).includes('换位思考'));
   await friend.selectOption('#tc-to','0');
   await friend.waitForFunction(()=>document.getElementById('tc-feed').textContent.includes('我打算提换位思考'));
   await photo(friend,'letter');await closeChat(friend);
   await watcher.tap('.tc-toggle');
   assert.equal(await watcher.locator('#tc-to').count(),0);
   assert(!(await watcher.innerText('#tc-feed')).includes('换位思考'));
   await send(watcher,'开场顺利！');await closeChat(watcher);
   await friend.tap('.tc-toggle');await friend.selectOption('#tc-to','-1');
   await friend.waitForFunction(()=>document.getElementById('tc-feed').textContent.includes('开场顺利！'));
   await closeChat(friend);
   console.log('私信投递、草稿分离、观众公聊和私信不可见通过');
   await host.tap('.hy-plans summary');
   await friend.tap('.hy-plans summary');await action(friend,'plan','p2');
   await shown(friend,'.hy-plans .hy-picked');await action(friend,'seal');
   await host.waitForFunction(()=>document.querySelector('.hy-heading small')?.innerText.includes('1 / 2'));
   assert(await host.locator('.hy-plans').evaluate(e=>e.open),'他人提交不得收起我正在看的方针');
   await action(host,'plan','p2');await shown(host,'.hy-plans .hy-picked');await action(host,'seal');
   await Promise.all(phones.map(p=>phase(p,'ballot')));
   assert.equal(await watcher.locator('[data-a=vote]').count(),0);
   await Promise.all(players.map((p,i)=>action(p,'vote',i?'yes':'no')));
   await Promise.all(phones.map(p=>phase(p,'commit')));
   await Promise.all(players.map(async(p,i)=>{await action(p,'card',i);await shown(p,'.hy-card .select')}));
   await action(friend,'ok');await friend.waitForFunction(()=>document.querySelector('.hy-note')?.innerText.includes('已密封'));
   assert.equal(await watcher.locator('#hn-cards .pc').count(),0);
   await action(host,'ok');await Promise.all(phones.map(p=>phase(p,'result')));
   const views=await Promise.all(phones.map(p=>p.innerText('.hy-reveal')));
   assert(views.every(v=>v===views[0]));assert(views[0].includes('席'));
   for(const p of phones){
     assert(await canvas(p),'同步时必须保留围桌画布');
     assert.match(await p.innerText('.hy-board'),/议点暂未公开/);
   }
   console.log('同时提案、表决、暗扣与全桌揭示通过，未重建 3D 画布');
   await Promise.all(players.map(p=>action(p,'!nextRound')));
   await Promise.all(phones.map(p=>phase(p,'counsel')));
   await friend.reload({waitUntil:'domcontentloaded'});await phase(friend,'counsel');
   await friend.waitForFunction(()=>window.RoundTable?.state?.me===1);
   await rt(friend,'flat').tap();assert.equal(await friend.locator('.rt-dock').count(),0);
   assert(await canvas(host));
   await action(friend,'plan','defect');await shown(friend,'[data-a=plan][data-v=defect].hy-picked');
   await Promise.all(players.map(p=>action(p,'seal')));await Promise.all(phones.map(p=>phase(p,'commit')));
   await Promise.all(players.map(p=>action(p,'pass')));await Promise.all(phones.map(p=>phase(p,'done')));
   const winners=await Promise.all(phones.map(p=>p.innerText('.hn-result')));
   assert(winners.every(v=>v===winners[0]));assert.match(winners[0],/议点/);
   for(const [i,p] of phones.entries()){
     assert.equal(await p.evaluate(()=>DeepseaApp.state.profile.flags.includes('game:harmony')),i!==2);
     assert.equal(await p.locator('.hy-seat').count(),4);assert(await overflow(p)<=1);
   }
   await photo(friend,'finish');await endRoom();
   assert.deepEqual(errors,[]);
   console.log('刷新续局、独立 2D 切换、结算一致、只授予在座玩家进度、结束测试房通过');
 }catch(e){
   for(const [i,p] of phones.entries()){
     await photo(p,'error'+i).catch(()=>{});
     const info=await p.evaluate(()=>[document.querySelector('.hy-table')?.dataset.phase,document.querySelector('.hn-status')?.textContent,document.querySelector('#hn-round')?.textContent,document.querySelector('#hn-info')?.textContent?.slice(0,72)]).catch(()=>null);
     console.error('设备',i,info);
   }
   console.error('界面错误',errors.slice(0,3));throw e;
 }finally{
   if(opened&&host&&!host.isClosed()){host.setDefaultTimeout(4500);await endRoom().catch(()=>{})}
   local.db.close();
 }
}
(async()=>{
 const browser=await chromium.launch({channel:process.env.ROUND_BROWSER||'chrome',headless:true,args:['--disable-background-networking','--enable-unsafe-swiftshader']});
 try{await run(browser)}finally{await browser.close()}
})().catch(e=>{console.error((e.stack||String(e)).replace(/https?:\/\/\S+|#[a-z]+=.+/g,'[省略房号]').slice(0,850));process.exitCode=1});
