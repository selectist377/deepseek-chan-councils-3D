'use strict';
// 纯本机的隔离页面，配合内存 SQLite 测试网络延迟和权限流转，不访问外网。
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {webcrypto}=require('node:crypto');
const {JSDOM,VirtualConsole}=require('jsdom');
const {database,worker}=require('./room-service.test.cjs');
const three=fs.readFileSync(path.resolve(__dirname,'../vendor/three.min.js'),'utf8');
const html=fs.readFileSync(path.resolve(__dirname,'../index.html'),'utf8')
  .replace('<script src="vendor/three.min.js"></script>',()=>'<script>'+three+'</script>');
const pages=[],errors=[];
const wait=ms=>new Promise(done=>setTimeout(done,ms));
const baseURL='https://selectist377.github.io/deepseek-chan-councils-3D/';
const get=(w,selector)=>w.document.querySelector(selector);
async function until(w,selector,expected=''){
  for(let i=0;i<350;i++){
    const el=get(w,selector);
    if(el&&el.textContent.includes(expected))return el;
    await wait(15);
  }
  throw Error('未找到 '+selector+' '+expected+' · '+get(w,'#stage').textContent.trim().slice(0,180)+' · '+errors.join(' ').slice(0,160));
}
async function click(w,a){
  const b=await until(w,'[data-a="'+a+'"]');
  assert.ok(!b.disabled,a+' 已禁用');
  b.click();
}
async function run(){
  const {db,env}=database(),handler=await worker();
  let stale=false,reviews=0,unreachable=false;
  function page(url){
    const vc=new VirtualConsole();
    vc.on('jsdomError',e=>{if(!e.message.includes('HTMLCanvasElement'))errors.push(e.message)});
    const w=new JSDOM(html,{url,runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,beforeParse(win){
      const timeout=win.setTimeout.bind(win);
      win.setTimeout=(fn,t,...args)=>timeout(fn,t>=1500&&t<=2600?40:t,...args);
      win.scrollTo=()=>{};win.HTMLElement.prototype.scrollIntoView=()=>{};
      win.confirm=()=>true;
      Object.defineProperty(win,'crypto',{value:webcrypto});
      Object.assign(win,{isSecureContext:true,TextEncoder,TextDecoder,AbortController});
      win.fetch=async(url,opt)=>{
        await wait(3);
        if(unreachable&&JSON.parse(opt.body).op==='create')throw Error('模拟房主暂时断网');
        const req=new Request(url,{...opt,headers:{Origin:'https://selectist377.github.io'}});
        const response=await handler.fetch(req,env);
        if(stale&&JSON.parse(opt.body).op==='review'){
          // 模拟请求已经生效，但第一次回复只包含旧版空桌面。
          if(++reviews===1)return Response.json({role:'player',seat:0,view:null});
        }
        return response;
      };
    }}).window;
    pages.push(w);return w;
  }
  try{
    // 手机房主在建房确认前就复制链接；提前到达的玩家等候同一张桌子。
    unreachable=true;
    const phone=page(baseURL+'#open-salon');
    await click(phone,'!create');
    const earlyLink=(await until(phone,'#hn-url')).value;
    await until(phone,'#hn-note','自动重试');
    assert.ok(earlyLink.startsWith(baseURL+'#play=3.salon.'));
    assert.equal(get(phone,'.hn-lobby').dataset.ready,'false');
    assert.equal(get(phone,'[data-a="!copy"]').disabled,false);
    let clipboard='';
    Object.defineProperty(phone.navigator,'clipboard',{value:{writeText:text=>{clipboard=text}}});
    await click(phone,'!copy');
    assert.equal(clipboard,earlyLink);
    const early=page(earlyLink);
    await click(early,'!join');
    await until(early,'#hn-status','等房主上线');
    assert.equal(get(early,'#hn-body [data-a="!exit"]').disabled,false);
    assert.equal(get(early,'#hn-url'),null);
    unreachable=false;
    await click(phone,'!retry');
    await until(phone,'.hn-lobby[data-ready="true"]');
    assert.equal(get(phone,'#hn-url').value,earlyLink);
    await until(early,'#hn-cards');
    await until(phone,'#hn-cards');
    await until(phone,'#hn-seats[data-states="online.online"]');
    Object.defineProperty(early.document,'hidden',{value:true,configurable:true});
    early.document.dispatchEvent(new early.Event('visibilitychange'));
    await until(phone,'#hn-seats[data-states="online.away"]');
    Object.defineProperty(early.document,'hidden',{value:false,configurable:true});
    early.document.dispatchEvent(new early.Event('visibilitychange'));
    await until(phone,'#hn-seats[data-states="online.online"]');
    await click(early,'!pause');
    await until(phone,'#hn-seats[data-states="online.offline"]');
    await click(phone,'!pause');
    phone.close();early.close();
    unreachable=true;
    const cancel=page(baseURL+'#open-salon');
    await click(cancel,'!create');
    await until(cancel,'#hn-note','自动重试');
    get(cancel,'#hn-body [data-a="!exit"]').click();
    await until(cancel,'.heart-home');
    assert.equal(cancel.localStorage.getItem('councils.heart.room2.last'),null);
    cancel.close();
    const switcher=page(baseURL+'#open-salon');
    let requested=0,released=0;
    Object.defineProperty(switcher.navigator,'wakeLock',{value:{async request(type){
      assert.equal(type,'screen');requested++;
      const lock=new switcher.EventTarget();
      lock.release=async()=>{released++;lock.dispatchEvent(new switcher.Event('release'))};
      return lock;
    }}});
    await click(switcher,'!create');
    const cloud=(await until(switcher,'#hn-url')).value;
    await until(switcher,'#hn-note','改开临时房');
    await click(switcher,'!switchRoom');
    await until(switcher,'.hn-temporary');
    assert.equal(requested,0);
    await click(switcher,'!light');await until(switcher,'#hn-light','已亮屏');
    Object.defineProperty(switcher.document,'hidden',{configurable:true,value:true});
    switcher.document.dispatchEvent(new switcher.Event('visibilitychange'));
    assert.equal(released,1);
    Object.defineProperty(switcher.document,'hidden',{configurable:true,value:false});
    switcher.document.dispatchEvent(new switcher.Event('visibilitychange'));
    await until(switcher,'#hn-light','已亮屏');
    assert.equal(requested,2);
    const fresh=(await until(switcher,'#hn-url')).value;
    assert.ok(fresh.startsWith(baseURL+'?room=4#play=4.salon.'));
    assert.ok(!fresh.includes(cloud.split('.').at(-1)));
    get(switcher,'#hn-body [data-a="!exit"]').click();
    await until(switcher,'.heart-home');
    assert.equal(requested,released);
    switcher.close();unreachable=false;
    const a=page(baseURL+'#open-heart');
    await click(a,'!create');
    const link=(await until(a,'#hn-url')).value,watch=(await until(a,'#hn-watch-url')).value;
    const v=page(watch);
    assert.equal(get(v,'[data-a="!join"]'),null);
    get(v,'#hn-name').value='看客';
    await click(v,'!apply');await until(a,'.hn-queue','看客');
    await until(v,'#hn-body','申请已送达');assert.equal(get(v,'.heart-score'),null);
    assert(get(v,'#hn-seats').hidden);
    await click(a,'!allow');await until(v,'#hn-body','已获准观战');
    const b=page(link);
    assert.ok(get(b,'[data-a="!watch"]'));
    await click(b,'!join');
    for(const w of [a,b])await until(w,'.heart-look');
    await until(v,'.hn-watching');
    assert.equal(get(v,'.pc'),null);
    const c=page(link);
    await click(c,'!join');await until(c,'#hn-body','玩家席已满');
    await click(c,'!watch');await click(c,'!apply');
    await until(a,'.hn-queue');await click(a,'!deny');await until(c,'#hn-body','没有通过');
    get(b,'#heart-question').value='私密问题';
    await Promise.all([click(a,'passQuestion'),click(b,'ask')]);
    await until(a,'.heart-meet','私密问题');await until(b,'.heart-meet');
    await until(v,'.hn-watching[data-stage="meet"]');
    assert.ok(!get(v,'#hn-body').textContent.includes('私密问题'));
    await Promise.all([click(a,'next'),click(b,'next')]);
    await until(a,'.heart-exchange');await click(a,'passSwap');
    await until(b,'.heart-exchange');await click(b,'passSwap');
    for(const w of [a,b]){await until(w,'.heart-pledge');await click(w,'select')}
    const selected=get(a,'[data-a="pledge"]');
    assert(!selected.disabled);
    b.dispatchEvent(new b.Event('pagehide'));
    await until(a,'#hn-seats[data-states="online.away"]');
    await until(v,'#hn-seats[data-states="online.away"]');
    b.dispatchEvent(Object.assign(new b.Event('pageshow'),{persisted:true}));
    await until(a,'#hn-seats[data-states="online.online"]');
    assert.equal(selected,get(a,'[data-a="pledge"]'));
    assert(!selected.disabled);
    await until(b,'.heart-pledge');
    if(get(b,'[data-a="pledge"]').disabled)await click(b,'select');
    for(const w of [a,b])await click(w,'pledge');
    for(const w of [a,b,v])await until(w,'.heart-reveal');
    assert.equal(v.document.querySelectorAll('.pc').length,2);
    await click(a,'!stopWatching');await until(v,'#hn-body','已结束你的观战');
    await until(a,'[data-a="!enableWatching"]');await click(a,'!enableWatching');
    await until(a,'#hn-watch-url');
    const v2=page(watch);
    await click(v2,'!apply');
    await until(v2,'#hn-body','申请已送达');
    Object.defineProperty(v2.navigator,'onLine',{value:false,configurable:true});
    await click(v2,'!exit');
    await until(v2,'#hn-info','已保留你的席位');
    assert.ok(v2.localStorage.getItem('councils.heart.room2.last'));
    Object.defineProperty(v2.navigator,'onLine',{value:true,configurable:true});
    await click(v2,'!exit');
    await until(v2,'.heart-home');
    assert.equal(v2.localStorage.getItem('councils.heart.room2.last'),null);
    const album=page(baseURL+'#court');
    await until(album,'.court-label','Grok');
    assert.equal(album.document.querySelectorAll('.court-rail .illustrated').length,18);
    await click(album,'@aceSkin');
    assert.equal(album.localStorage.getItem('councils.aces.1'),'plain');
    assert.equal(album.localStorage.getItem('councils.faces.1'),null);
    await click(album,'@courtSkin');
    assert.equal(album.localStorage.getItem('councils.faces.1'),'plain');
    const host=page(baseURL+'#open-classic');
    await click(host,'!create');
    const player=page((await until(host,'#hn-url')).value);
    const audience=page((await until(host,'#hn-watch-url')).value);
    await click(audience,'!apply');
    await until(host,'.hn-queue');
    assert.equal(get(audience,'.tc-toggle'),null);
    stale=true;
    await click(host,'!allow');
    await until(audience,'#hn-body','已获准观战');
    await until(host,'[data-a="!remove"]');
    assert.ok(reviews>=2);
    await click(player,'!join');
    const card=await until(host,'#hn-cards .pc');
    await until(audience,'#hn-cards');
    // 投掷和猜拳完全留在本机，围观者也能玩，轮到本席时自动收起。
    for(const w of [player,audience]){
      const games=await until(w,'#hn-pastime:not([hidden]) .pt-box');
      games.open=true;
      const play=k=>games.querySelector('[data-pastime="'+k+'"]').click();
      const status=()=>games.querySelector('.pt-status').textContent;
      play(0);assert.match(status(),/正面|反面/);
      play(1);assert.match(status(),/掷出了 [1-6] 点/);
      play(2);play(3);assert.match(status(),/你出石头/);
      play(4);play(5);assert.match(status(),/你出布/);
    }
    assert(get(host,'#hn-pastime').hidden);
    card.click();
    await until(host,'#hn-cards .pc.select');
    assert.equal(card,get(host,'#hn-cards .pc'),'只选牌时复用按钮');
    assert(get(player,'#hn-pastime details').open);
    await click(host,'ok');
    await until(player,'#hn-cards button.pc');
    assert(get(player,'#hn-pastime').hidden&&!get(player,'#hn-pastime details').open);
    await until(host,'#hn-pastime:not([hidden]) .pt-box');
    assert(get(audience,'#hn-pastime details').open);
    assert.match(get(audience,'#hn-pastime .pt-status').textContent,/你出布/);
    assert.equal(get(audience,'.pc'),null);
    for(const w of [host,audience])(await until(w,'.tc-toggle')).click();
    get(host,'#tc-input').value='草稿';
    get(audience,'[data-chat="tray"]').click();
    for(let i=0;i<7;i++){
      (await until(audience,'#tc-picker [data-index="'+i+'"]')).click();
      assert.equal(audience.document.querySelectorAll('#tc-picker [data-code]').length,3);
    }
    get(audience,'[data-code="grok:1"]').click();
    await until(host,'#tc-feed .tc-stamp','好戏开场');
    assert.equal(get(host,'#tc-input').value,'草稿');
    get(host,'#tc-input').value='@Grok 你敢吗？';
    get(host,'#tc-send').click();
    await until(audience,'#tc-feed','这口气我熟');
    get(host,'[data-chat="close"]').click();
    await click(host,'!remove');
    await until(audience,'#hn-body','已结束你的观战');
    assert.equal(get(audience,'#tc-feed'),null);
    assert.deepEqual(errors,[]);
    console.log('联机 UI 通过 · 观战审批与重试、问答隔离、花牌图鉴、聊天草稿、七席表情与移出观战');
  }finally{
    for(const w of pages){w.dispatchEvent(new w.Event('pagehide'));w.close()}
    db.close();
  }
}
run().catch(e=>{console.error(e.message.slice(0,530));process.exitCode=1});
