'use strict';
// 本机模拟消息中转。生产版临时房的组桌、裁判、席位投影、掉线重连及渲染仍由两个浏览器各自运行。
// 只转发本次测试中的不透明消息，不连接线上房间或公共中转。
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),site='https://selectist377.github.io/deepseek-chan-councils-3D/';
const errors=[];
const action=(p,a,v)=>p.locator('[data-a="'+a+'"]'+(v===undefined?'':'[data-v="'+v+'"]')+':visible').first().click();
const route=(p,a,v='')=>p.evaluate(([a,v])=>DeepseaApp.route(a,v),[a,v]);
const wait=(p,s)=>p.locator(s).first().waitFor({state:'visible'});
async function launch(browser,width,group){
  const p=await browser.newPage({viewport:{width,height:844},hasTouch:true,isMobile:true,locale:'zh-CN',reducedMotion:'reduce'});
  p.setDefaultTimeout(15000);
  group.push(p);
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',r=>{
    const url=r.request().url();
    if(!url.startsWith(site)){errors.push('非本地请求');return r.abort()}
    const rel=decodeURIComponent(new URL(url).pathname.slice(new URL(site).pathname.length))||'index.html';
    const file=path.resolve(root,rel);
    if(!file.startsWith(root+path.sep)||!fs.statSync(file,{throwIfNoEntry:false})?.isFile())return r.abort();
    return r.fulfill({path:file});
  });
  await p.routeWebSocket(/.*/,s=>{errors.push('意外连接公共线路');s.close()});
  await p.exposeFunction('forwardFrame',packet=>Promise.all(group.filter(other=>other!==p&&!other.isClosed()).map(other=>
    other.evaluate(frame=>window.deliverFrame?.(frame),packet).catch(()=>{}))));
  await p.addInitScript(()=>{
    const lines=new Set();
    window.deliverFrame=({url,topic,data})=>{
      for(const line of lines)if(line.connected&&line.url===url&&line.topic===topic){
        line.events.message(topic,new TextEncoder().encode(data),{retain:false});
      }
    };
    window.mqtt={connect(url){
      const line={url,events:{},connected:false,
        on(key,fn){this.events[key]=fn;return this},
        subscribe(topic,options,done){this.topic=topic;queueMicrotask(()=>done(null,[{qos:options.qos}]))},
        publish(topic,data,options,done){window.forwardFrame({url,topic,data}).then(()=>done?.()).catch(()=>{})},
        end(){line.connected=false;lines.delete(line)}
      };
      lines.add(line);
      queueMicrotask(()=>{line.connected=true;line.events.connect()});
      return line;
    }};
  });
  return p;
}
async function pair(browsers,id,setup){
  const peers=[];
  const h=await launch(browsers[0],390,peers),g=await launch(browsers[1],360,peers);
  try{
    await h.goto(site);await wait(h,'.launchers');await h.evaluate(()=>document.getElementById('opening-curtain')?.click());
    await setup(h);
    assert(await h.locator('.hn-cloud').isDisabled(),'新增配置不能回落到旧云房');
    await action(h,'!temporary');await wait(h,'.hn-lobby[data-ready="true"]');
    const link=await h.inputValue('#hn-url');
    assert(link.startsWith(site+'?room=4#play=4.'+id+'.'),'房间应使用实际规则');
    await g.goto(link);await action(g,'!join');
    await Promise.all(peers.map(p=>wait(p,'#hn-cards')));
    return peers;
  }catch(e){await close(peers);throw e}
}
async function close(pages){await Promise.all(pages.map(p=>p.close()))}
async function council(browsers){
  const players=await pair(browsers,'harmony',async p=>{
    await route(p,'@room','apparition');await route(p,'@talk','minimax');await action(p,'@reply',1);await route(p,'@close');
    await route(p,'@talk','kimi');await action(p,'@reply',0);await action(p,'@guestPlay',7);
    await route(p,'@setup','adapt');await p.selectOption('[name=n]','4');await action(p,'@adapt','fill');
    await p.fill('[name=rounds]','1');await p.click('#config [data-rt="three"]');
  });
  const [h,g]=players;
  try{
    const phase=k=>Promise.all(players.map(p=>wait(p,'.hy-table[data-phase="'+k+'"]')));
    await phase('counsel');
    assert.equal(await h.evaluate(()=>canChoose(7)),true);assert.equal(await g.evaluate(()=>canChoose(7)),false);
    for(const p of players){
      await p.waitForFunction(()=>window.RoundTable?.state?.seats===4);
      assert.match(await p.innerText('#hn-round'),/随机应变/);
      assert.match(await p.innerText('#hn-cards'),/Kimi Ⅱ/);
      await p.evaluate(()=>{window.holdCanvas=document.querySelector('.rt-frame canvas')});
    }
    // 验证在线桌在重绘后可以从罗盘打开聊天，随后继续完成本局。
    await h.locator('.hn-nav [data-voyage="toggle"]').tap();
    await h.locator('[data-voyage="open"]').tap();
    await h.locator('#inn-compass [data-direction="4"]').tap();
    await wait(h,'.tc-dialog[open]');await h.selectOption('#tc-to','-1');await h.click('[data-chat="tray"]');
    for(const [i,id] of [[7,'kimi'],[8,'minimax']]){
      const actor=h.locator('#tc-picker [data-index="'+i+'"]');
      await actor.click();
      assert.match(await actor.locator('img').getAttribute('src'),new RegExp(id+'/apple\\.webp'));
      const stamps=h.locator('#tc-picker .tc-stamps img');
      assert.equal(await stamps.count(),3);
      for(let k=0;k<3;k++){
        const image=stamps.nth(k);
        await image.scrollIntoViewIfNeeded();await image.evaluate(e=>e.decode());
        assert((await image.getAttribute('src')).includes('/'+id+'/stamp-'));
      }
    }
    await h.click('[data-code="minimax:2"]');await wait(h,'#tc-feed .tc-minimax img');await h.click('[data-chat="close"]');
    await g.click('.tc-toggle');await g.selectOption('#tc-to','-1');await wait(g,'#tc-feed .tc-minimax img');
    await g.locator('#tc-feed .tc-minimax img').first().evaluate(e=>e.decode());
    assert.equal(await g.evaluate(()=>canChoose(8)),false);
    await g.click('[data-chat="close"]');
    await Promise.all(players.map(p=>action(p,'seal')));
    await phase('commit');
    await Promise.all(players.map(p=>action(p,'card',0)));
    await Promise.all(players.map(p=>wait(p,'.hy-card .select')));
    await action(g,'ok');await wait(g,'#hn-pastime:not([hidden]) summary');
    await g.click('#hn-pastime summary');await g.click('#hn-pastime [data-pastime="1"]');
    assert.match(await g.innerText('#hn-pastime .pt-status'),/掷出了 [1-6]/);
    await action(h,'ok');await phase('done');
    for(const p of players){
      assert(await p.evaluate(()=>!!holdCanvas&&holdCanvas===document.querySelector('.rt-frame canvas')));
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    }
    await Promise.all(players.map(p=>wait(p,'.hn-result')));
    const results=await Promise.all(players.map(p=>p.innerText('.hn-result')));
    assert.equal(results[0],results[1]);
    await Promise.all(players.map(p=>action(p,'!rematch')));await phase('counsel');
    for(const p of players)assert.match(await p.innerText('#hn-cards'),/Kimi Ⅱ/);
    console.log('PASS 双浏览器临时房 · 两位 Kimi、两端独立解锁、等待掷骰、画布保留、共同结算与重赛');
  }finally{await close(players)}
}
async function palace(browsers){
  const players=await pair(browsers,'apparition',async p=>{
    await route(p,'@setup','apparition');await p.fill('[name=rounds]','2');
  });
  try{
    const order=await Promise.all(players.map(p=>p.locator('#hn-cards [data-a="pose"]').count()));
    assert.equal(order[0]+order[1],2);
    const i=order[0]?0:1;
    for(const p of [players[i],players[1-i]]){
      await wait(p,'#hn-cards .hand button.pc');
      const other=players.find(q=>q!==p);
      await other.waitForFunction(()=>document.querySelector('#hn-cards h3')?.textContent.includes('你的手牌'));
      // 等待中的玩家仍能查看自己的余牌。单副牌的两手不能重叠，也不能看到对方角色牌。
      const faces=page=>page.locator('#hn-cards .hand .pc').evaluateAll(els=>els.map(el=>el.getAttribute('aria-label')));
      const mine=await faces(p),theirs=await faces(other);
      assert.equal(mine.length,4);
      assert.equal(theirs.length,p===players[i]?4:3);
      assert(!theirs.some(x=>mine.includes(x)));
      assert.equal(await other.locator('#hn-cards button').count(),0);
      await p.locator('#hn-cards .hand button.pc').first().click();
      await wait(p,'#hn-cards [data-a="role"]');await action(p,'pose','tilt');
    }
    await Promise.all(players.map(p=>wait(p,'[data-a="!nextRound"]')));
    for(const p of players)assert.match(await p.innerText('#hn-cards'),/异象/);
    await Promise.all(players.map(p=>action(p,'!nextRound')));
    const red=players[1-i];
    await wait(red,'#hn-cards .hand button.pc');assert.match(await red.innerText('#hn-cards'),/异象轮/);
    await red.reload();await wait(red,'#hn-cards .hand button.pc');
    assert.match(await red.innerText('#hn-cards'),/异象轮/);
    console.log('PASS 临时房镜中异象 · 跨端暗牌隔离、秘密拟角、换色、异象轮和刷新恢复');
  }finally{await close(players)}
}
async function variants(browsers){
  const players=await pair(browsers,'classic',async p=>{
    await route(p,'@setup','classic');
    await p.evaluate(()=>document.querySelectorAll('#config details').forEach(d=>d.open=true));
    await p.fill('[name=rounds]','2');
    for(const name of ['shift','declare'])await p.check('input[name='+name+']');
  });
  const [h,g]=players;
  const first='#hn-cards .hand button.pc';
  const pick=async p=>{
    await wait(p,first);
    const card=p.locator(first).first(),id=await card.getAttribute('data-v');
    await card.click();await wait(p,first+'.select');
    return id;
  };
  const both=async a=>Promise.all(players.map(p=>action(p,a)));
  try{
    for(const p of players){await pick(p);await action(p,'ok')}
    await action(h,'honest');
    await wait(g,'.claim-box');
    assert.doesNotMatch(await g.innerText('#hn-cards'),/ · 通名 /,'第二席声明前不能看见第一席的声明');
    await action(g,'suit',2);await action(g,'nameCard',26);await action(g,'publish');
    await wait(h,'[data-a="keep"]');
    for(const p of players)await p.waitForFunction(()=>document.querySelector('#hn-cards').innerText.includes('♠A'));
    await action(h,'keep');await wait(g,'[data-a="replay"]');
    await pick(g);await action(g,'replay');
    await both('!nextRound');
    const sent=await pick(h);assert.match(await h.innerText('#hn-cards'),/移驾 · 剩余 8 次/);
    await action(h,'ok');await wait(g,first);
    assert.equal(await g.locator(first+'[data-v="'+sent+'"]').count(),0,'本轮收牌前不能回送');
    await action(g,'ok');
    await pick(h);await action(h,'ok');await wait(g,first);
    const received=g.locator(first+'[data-v="'+sent+'"]');
    await received.waitFor({state:'visible'});
    assert.match(await received.evaluate(e=>e.parentNode.innerText),/移驾免计/);
    await received.click();await action(g,'ok');await action(h,'silent');await action(g,'silent');await action(h,'keep');await action(g,'keep');
    await Promise.all(players.map(p=>wait(p,'[data-a="!nextRound"]')));
    for(const p of players)assert.match(await p.innerText('#hn-cards'),/移驾免计/);
    console.log('PASS 临时房通名实报、指定花色点数、改扣、沉默、移驾同时交接与次轮免计');
  }finally{await close(players)}
}
(async()=>{
  const browsers=[];
  try{
    for(const channel of ['chrome','msedge'])browsers.push(await chromium.launch({channel,headless:true,args:['--enable-unsafe-swiftshader','--disable-background-networking']}));
    await variants(browsers);await council(browsers);await palace(browsers);
    assert.deepEqual(errors,[]);
  }finally{await Promise.all(browsers.map(b=>b.close()))}
})().catch(e=>{console.error(e.stack.replace(/#(?:play|watch|table)=[^\s]+/g,'#…').slice(0,1100),errors);process.exitCode=1});
