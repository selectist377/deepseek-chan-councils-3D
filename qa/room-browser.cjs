'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=path.resolve(__dirname,'..');
const remote=process.argv.slice(2).find(a=>a.startsWith('https://'));
const hidden=process.argv.includes('--hidden');
const temporary=process.argv.includes('--temporary');
const shots=process.env.ROOM_SHOTS;
// 本地模式把全部房间请求交给同一份内存数据库和真实 Worker，无需发布或消耗线上房间。
const local=process.argv.includes('--local');
if(local&&(remote||temporary))throw Error('--local 只用于本地云房测试');
let judge;
async function localRoom(r){
  const q=r.request();
  const res=await judge.handler.fetch(new Request(q.url(),{
    method:q.method(),headers:{Origin:new URL(site).origin},body:q.postData()??undefined
  }),judge.env);
  await r.fulfill({status:res.status,headers:Object.fromEntries(res.headers),body:await res.text()});
}
const issues=[];
const pref='/deepseek-chan-councils-3D/';
const warn=(...a)=>console.log(...a);
const site='https://selectist377.github.io'+pref;
// 预览只替换网页静态文件。临时房访问真实中转，并主动阻断云房，避免误用另一条线路。
async function staticPreview(route){
  const rel=new URL(route.request().url()).pathname.slice(pref.length)||'index.html';
  const file=path.resolve(base,rel);
  if(!file.startsWith(base+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return route.abort();
  return route.fulfill({path:file});
}
const click=(p,a,v)=>p.locator('[data-a="'+a+'"]'+(v===undefined?'':'[data-v="'+v+'"]')+':visible').first().click();
const see=(p,q)=>p.locator(q).first().waitFor({state:'visible'});
// 只对站点导航的网络超时重试。入座、扣牌、审批等动作都只发一次，断言失败直接报告。
async function openPage(p,target){
  const url=target||p.url(),opts={waitUntil:'domcontentloaded'};
  for(let attempt=0;;attempt++){
    try{
      return !attempt&&!target?await p.reload(opts):await p.goto(url,opts);
    }catch(e){
      if(!remote||attempt>=2||!e.message.includes('net::ERR_CONNECTION_TIMED_OUT'))throw e;
      warn('站点加载超时，重新打开同一页');
    }
  }
}
async function snap(p,name){
  if(!shots)return;
  fs.mkdirSync(shots,{recursive:true});
  await p.screenshot({path:path.join(shots,name+'.png'),fullPage:true,mask:[p.locator('#hn-url:visible,#hn-watch-url:visible')]});
}
async function page(b,w,h){
  const p=await b.newPage({viewport:{width:w,height:h},isMobile:true,hasTouch:true,reducedMotion:'reduce',locale:'zh-CN'});
  if(!remote)await p.route(site+'**',staticPreview);
  if(local)await p.route('https://*.chatgpt.site/**',localRoom);
  if(temporary)await p.route('https://*.chatgpt.site/**',r=>{issues.push('临时房请求了云房');return r.abort()});
  p.setDefaultTimeout(55000);
  p.on('pageerror',e=>{issues.push(e.message);warn('pageerror',e.message)});
  p.on('response',r=>{if(r.status()>=400)issues.push([r.status(),new URL(r.url()).pathname])});
  p.on('console',msg=>{if(msg.type()==='error')warn('browser',msg.text().split('#')[0].slice(0,120))});
  return p;
}
(async()=>{
  let a,b,c,visitor,browser,other;
  try{
    if(local){
      const {database,worker}=require('./room-service.test.cjs');
      judge={...database(),handler:await worker()};
    }
    const url=remote||site;
    const launch=channel=>chromium.launch({headless:true,channel,args:['--disable-background-networking','--enable-unsafe-swiftshader']});
    [browser,other]=await Promise.all([launch('chrome'),launch('msedge')]);
    a=await page(browser,390,844);b=await page(other,360,800);
    await openPage(a,url+(hidden?'#open-heart':''));
    if(!hidden)await a.locator('.heart-home').click();
    await see(a,'#config .hn-create');
    await a.fill('[name=rounds]','2');
    if(hidden)await a.selectOption('[name=sea]','hidden');
    assert.equal(await a.evaluate(()=>!!window.mqtt),false);
    await snap(a,'01-setup');await click(a,temporary?'!temporary':'!create');
    await see(a,'#hn-url');
    const link=await a.inputValue('#hn-url');
    assert.ok(link.startsWith(url.split('?')[0]+(temporary?'?room=4#heart=4.':'#heart=2.')));
    // 直达链接可能带版本参数。复制给好友的地址只需游戏路径和同一份入座邀请。
    const address=new URL(a.url());
    address.search=temporary?'?room=4':'';
    assert.ok(address.href===link,'候场页也可用手机浏览器的分享功能');
    await a.context().grantPermissions(['clipboard-write','clipboard-read'],{origin:new URL(url).origin});
    await click(a,'!copy');
    await a.waitForFunction(()=>document.getElementById('hn-copy-info').textContent.includes('已复制'));
    assert.ok(await a.evaluate(async link=>await navigator.clipboard.readText()===link,link));
    warn('房主已开房，复制出完整链接');await snap(a,'02-lobby');
    await a.waitForSelector('#hn-watch-url',{state:'attached'});
    const watchUrl=await a.inputValue('#hn-watch-url');
    assert.ok(watchUrl.startsWith(url.split('?')[0]+(temporary?'?room=4#watch=4.':'#watch=2.')));
    assert.ok(!watchUrl.includes(link.split('.').pop()));
    // 邀请地址在建房请求前就可复制；等服务确认房主已入座，再模拟房主断网。
    const seats=(page,value)=>see(page,'#hn-seats[data-states="'+value+'"]');
    await seats(a,'online.empty');
    await a.context().setOffline(true);
    await openPage(b,link);await see(b,'[data-a="!join"]');await snap(b,'03-join');
    await click(b,'!join');
    if(temporary){
      await see(b,'#hn-status[data-state="connecting"]');
      await a.context().setOffline(false);
    }
    await see(b,'.heart-look');
    await a.context().setOffline(false);
    await see(a,'.heart-look');warn(temporary?'房主恢复网络后好友顺利入座':'房主暂时掉线时也能入座');
    await Promise.all([seats(a,'online.online'),seats(b,'online.online')]);
    warn('两边都拿到牌');await snap(a,'04-host');await snap(b,'05-guest');
    const text=(p,q)=>p.locator(q).first().textContent();
    const connected=p=>see(p,'#hn-status[data-state="connected"]');
    const ready=async(p,q)=>{await see(p,q);await connected(p)};
    const both=async q=>Promise.all([ready(a,q),ready(b,q)]);
    const hands=p=>p.locator('.heart-hand .pc').evaluateAll(nodes=>nodes.map(x=>x.getAttribute('aria-label')));
    const balanced=async(p,name)=>{
      const fail=await p.evaluate(()=>{
        const bad=[];
        if(document.documentElement.scrollWidth>innerWidth+1)bad.push('document');
        for(const el of document.querySelectorAll('.heart-game button,.heart-game .pc,.heart-board,.heart-letter,.heart-game,.hn-reply,.hn-nav')){
          const b=el.getBoundingClientRect();
          if(!b.width)continue;
          if(b.right>innerWidth+1||b.x< -1||el.scrollWidth>el.clientWidth+3)bad.push([el.className,b.x,b.width,el.clientWidth,el.scrollWidth]);
        }
        return bad;
      });
      assert.deepEqual(fail,[],name+JSON.stringify(fail.slice(0,3)));
    };
    const ah=await hands(a),bh=await hands(b);
    assert.equal(new Set([...ah,...bh]).size,8);
    await balanced(a,'look');await balanced(b,'look');
    c=await page(browser,320,640);
    await openPage(c,link);await click(c,'!join');
    await see(c,'text=玩家席已满');assert.equal(await c.locator('.pc').count(),0);
    await snap(c,'06-full');
    await click(c,'!watch');await click(c,'!apply');await see(c,'text=申请已送达');
    await see(a,'[data-a="!deny"]');await click(a,'!deny');
    await see(c,'text=房主没有通过');await c.close();c=null;warn('满房后能申请，拒绝生效');
    visitor=await page(browser,320,665);
    visitor.on('response',async r=>{
      if(!r.url().endsWith('/room')||!r.ok())return;
      try{
        const payload=await r.json();
        if(payload.role==='waiting'&&(payload.view||payload.seats))issues.push('待审批收到牌局或席位状态');
        if(payload.view&&Object.keys(payload.view).some(k=>!['round','rounds','phase','score','red','match','cover','winner'].includes(k)))issues.push('观众收到了非公开字段');
      }catch{}
    });
    await openPage(visitor,watchUrl);
    assert.equal(await visitor.locator('[data-a="!join"]').count(),0);
    await visitor.fill('#hn-name','小鲸鱼');await snap(visitor,'11-apply');
    await click(visitor,'!apply');await see(visitor,'text=申请已送达');
    await see(a,'.hn-queue');await see(a,'text=小鲸鱼');
    assert.equal(await visitor.locator('.heart-score,.pc,.hn-presence').count(),0);
    await snap(a,'12-review');await click(a,'!allow');await see(visitor,'.hn-watching');
    await seats(visitor,'online.online');
    await balanced(visitor,'观众看牌');await snap(visitor,'13-watching');warn('观战申请、审批和隔离通过');
    await visitor.click('.tc-toggle');await visitor.click('[data-chat=tray]');
    await visitor.click('[data-index="6"]');await visitor.click('[data-code="grok:1"]');
    await see(visitor,'#tc-feed .tc-stamp');
    await see(a,'#tc-badge');await a.click('.tc-toggle');
    await see(a,'#tc-feed .tc-stamp');await a.fill('#tc-input','欢迎来观战');
    await a.click('#tc-send');await see(visitor,'text=欢迎来观战');
    for(const p of [a,visitor])await p.click('[data-chat=close]');
    warn('倾心夜房间的玩家与观众可以互发文字和表情');
    const q='今晚想听什么歌？ <b>冰海</b>',ans='鲸灯夜曲 ♥';
    await b.fill('#heart-question',q);await click(a,'passQuestion');await see(a,'.hn-waiting');
    await b.waitForFunction(()=>document.getElementById('hn-info').textContent.includes('已看完牌'));
    assert.equal(await b.inputValue('#heart-question'),q);
    await click(b,'ask');await both('.heart-meet');await see(a,'text=今晚想听什么歌');
    assert.equal(await a.locator('.heart-letter p b').count(),0);
    await a.fill('#hn-answer',ans);await click(a,'!answer');
    await see(b,'.hn-answer');assert.equal(await text(b,'.hn-answer p'),ans);
    for(const p of [a,b]){
      const serialized=await p.evaluate(()=>JSON.stringify(localStorage));
      assert.ok(!serialized.includes('冰海')&&!serialized.includes('鲸灯夜曲'));
    }
    await see(visitor,'.hn-watching[data-stage="meet"]');
    assert.ok(!(await text(visitor,'#hn-body')).includes('鲸灯夜曲'));
    assert.equal(await visitor.locator('.heart-letter,#heart-question,.pc,.sea-card').count(),0);
    await snap(a,'07-meet');
    await Promise.all([click(a,'next'),click(b,'next')]);
    await ready(a,'.heart-exchange');await see(b,'.hn-waiting');
    await see(visitor,'.hn-watching[data-stage="exchange"]');
    assert.equal(await visitor.locator('.pc,.sea-card,.heart-letter').count(),0);
    assert.equal(await b.locator('.sea-card,.heart-hand .pc').count(),0);
    assert.equal(await a.locator('.sea-card').count(),54);
    if(hidden){
      assert.equal(await a.locator('.sea-card.veiled').count(),54);
      assert.equal((await text(a,'.heart-sea')).replaceAll('✦','').trim(),'');
    }
    await click(a,'select',0);await click(a,'pickSea',0);
    await snap(a,'08-sea');await balanced(a,'sea');
    await click(a,'swap');await ready(b,'.heart-exchange');
    assert.equal(await b.locator('.sea-card:disabled').count(),1);
    await click(b,'select',1);if(hidden)await b.locator('.sea-card:enabled').first().click();else await click(b,'pickSea',1);await click(b,'swap');
    await both('.heart-pledge');await balanced(b,'commit');
    const keepA=await hands(a),keepB=await hands(b);
    if(!hidden){assert.equal(keepA[0],'♥A');assert.equal(keepB[1],'♥2')}
    else assert.equal(keepB.length+keepA.length,8);
    warn('双向问答、换牌与信息隔离已通过');
    await openPage(b);await ready(b,'.heart-pledge');
    assert.deepEqual(await hands(b),keepB);warn('来宾刷新续桌');
    await click(b,'select',1);await click(b,'select',2);await click(b,'pledge');await see(b,'.hn-waiting');
    assert.equal(await a.locator('.heart-reveal,.heart-reveal-pair,.pc.mini').count(),0);
    await openPage(visitor);await see(visitor,'.hn-watching[data-stage="commit"]');
    assert.equal(await visitor.locator('.pc,.sea-card,.heart-letter,[data-a="pledge"]').count(),0);
    await openPage(a);await ready(a,'.heart-pledge');
    assert.deepEqual(await hands(a),keepA);warn('房主刷新保留来宾暗扣');
    await click(a,'select',0);await click(a,'pledge');await both('.heart-reveal');
    const board=p=>p.locator('.heart-reveal-pair .pc').evaluateAll(nodes=>nodes.map(x=>x.getAttribute('aria-label')));
    const score=p=>p.locator('.heart-score strong').allTextContents();
    assert.deepEqual(await board(a),await board(b));assert.equal((await board(b)).length,3);
    assert.deepEqual(await score(a),await score(b));
    await see(visitor,'.hn-watching[data-stage="result"]');
    assert.deepEqual(await board(visitor),await board(a));assert.deepEqual(await score(visitor),await score(a));
    assert.ok(await visitor.locator('.heart-reveal-pair .pc').evaluateAll(cards=>cards.every(c=>getComputedStyle(c.querySelector('b')).color===getComputedStyle(c).color)),'观众牌面数字要与花色同色');
    await balanced(visitor,'亮牌');await snap(visitor,'14-public-reveal');
    await snap(a,'09-reveal');await balanced(b,'reveal');
    await click(b,'next');await see(b,'.hn-wait');
    assert.equal(await a.locator('.heart-look').count(),0);
    await click(a,'next');await both('.heart-look');
    assert.match(await text(b,'#hn-round'),/你执红/);
    assert.match(await text(a,'#hn-round'),/你执黑/);
    await b.context().setOffline(true);await see(b,'#hn-status[data-state="offline"]');
    await b.context().setOffline(false);await connected(b);warn('掉线恢复与次轮换色通过');
    await Promise.all([click(a,'passQuestion'),click(b,'passQuestion')]);await both('.heart-meet');
    await Promise.all([click(a,'next'),click(b,'next')]);await ready(b,'.heart-exchange');
    await click(b,'passSwap');await ready(a,'.heart-exchange');await click(a,'passSwap');
    await both('.heart-pledge');
    await Promise.all([click(a,'select',0),click(b,'select',1)]);
    await Promise.all([click(a,'pledge'),click(b,'pledge')]);await both('.hn-final');
    assert.deepEqual(await score(a),await score(b));assert.deepEqual(await board(a),await board(b));
    await see(visitor,'.hn-watching[data-stage="done"]');
    assert.deepEqual(await board(visitor),await board(a));assert.deepEqual(await score(visitor),await score(a));
    await snap(visitor,'15-public-done');
    await click(a,'!exit');await click(a,'!pause');await see(a,'.heart-home');
    if(temporary){
      await Promise.all([b,visitor].map(p=>see(p,'#hn-status[data-state="paused"]')));
      assert.equal(await b.locator('.hn-final').count(),1);
    }else await Promise.all([seats(b,'offline.online'),seats(visitor,'offline.online')]);
    await a.locator('.heart-home').click();await click(a,'!resume');await ready(a,'.hn-final');
    await Promise.all([seats(b,'online.online'),seats(visitor,'online.online')]);
    assert.deepEqual(await score(a),await score(b));warn('房主暂离和原浏览器续桌通过');
    await a.locator('summary').filter({hasText:'邀请观战'}).click();
    await snap(a,'16-spectators');
    await click(a,'!remove');await see(visitor,'text=房主已结束你的观战');
    assert.equal(await visitor.locator('.pc,.heart-score').count(),0);warn('观战刷新、亮牌同分、移出清屏通过');
    await snap(b,'10-gameover');await balanced(b,'gameover');
    await Promise.all([click(a,'!again'),click(b,'!again')]);await both('.heart-look');
    assert.deepEqual(await score(a),['0','0']);assert.deepEqual(await score(b),['0','0']);
    const exit=hidden?b:a,stay=hidden?a:b;
    await click(exit,'!exit');await click(exit,'!leave');await see(exit,'.heart-home');await see(stay,'text=对方已离开');
    warn('同步结算、再来一局和关闭房间通过');

    assert.deepEqual(issues,[]);warn('通过双浏览器联机验证');
  }catch(e){
    for(const [n,p] of [a,b,c,visitor].entries()){
      if(p&&!p.isClosed()){
        warn(n,await p.locator('#hn-status').textContent({timeout:1000}).catch(()=>'无状态'));
        await snap(p,'err-'+n);
      }
    }
    throw e;
  }finally{
    await browser?.close();await other?.close();judge?.db.close();
  }
})().catch(e=>{console.error(e.message.replace(/#(?:heart|play|watch|table)=[^\s]+/g,'#…').slice(0,700));process.exitCode=1});
