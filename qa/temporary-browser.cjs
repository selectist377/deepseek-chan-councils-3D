'use strict';
// 仅手动运行。真实公共中转，全程拦截云房请求。只在当前测试页模拟某一路不可用。
const {chromium}=require('playwright');
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),prefix='/deepseek-chan-councils-3D/';
const live=process.argv.slice(2).find(s=>s.startsWith('https://'));
const origin='https://selectist377.github.io'+prefix;
const split=process.argv.includes('--split'),fallback=process.argv.includes('--fallback');
const errors=[],pages=[];
const click=(p,a)=>p.locator('[data-a="!'+a+'"]:visible').first().click();
const wait=(p,selector)=>p.locator(selector).first().waitFor({state:'visible'});
async function screen(p,k){
  if(!process.env.ROOM_SHOTS)return;
  fs.mkdirSync(process.env.ROOM_SHOTS,{recursive:true});
  await p.screenshot({path:path.join(process.env.ROOM_SHOTS,k+'.png'),mask:[p.locator('#hn-url:visible,#hn-watch-url:visible')],maskColor:'#102236'});
}
async function phone(b,width,block){
  const p=await b.newPage({viewport:{width,height:width===320?620:800},isMobile:true,hasTouch:true,locale:'zh-CN',reducedMotion:'reduce'});
  pages.push(p);p.setDefaultTimeout(38000);
  p.on('pageerror',e=>errors.push(e.name));
  if(!live)await p.route(origin+'**',r=>{
    const f=path.resolve(root,new URL(r.request().url()).pathname.slice(prefix.length)||'index.html');
    if(!f.startsWith(root+path.sep)||!fs.existsSync(f))return r.abort();
    return r.fulfill({path:f});
  });
  await p.route('https://*.chatgpt.site/**',r=>{errors.push('访问了云房');return r.abort()});
  if(block)await p.routeWebSocket(block==='A'?/^wss:\/\/broker\.emqx\.io/:/^wss:\/\/test\.mosquitto\.org/,ws=>ws.close());
  return p;
}
async function go(p,url){
  await p.goto(url,{waitUntil:'domcontentloaded'});
}
async function run(){
  const b=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--enable-unsafe-swiftshader']});
  try{
    const h=await phone(b,390,split?'B':fallback?'A':null);
    await go(h,(live||origin)+'#open-salon');
    await h.selectOption('#hn-humans',split||fallback?'2':'3');
    await screen(h,'setup');await click(h,'temporary');
    await wait(h,'#hn-url');
    const url=await h.inputValue('#hn-url');
    assert.ok(url.startsWith(origin+'?room=4#play=4.salon.'));
    const ready=split?'A':fallback?'B':'A、B';
    await wait(h,'#hn-routes[data-up="'+ready+'"]');
    await wait(h,'.hn-lobby[data-ready="true"]');
    console.log('房主线路',ready);await screen(h,'lobby');
    const g=await phone(b,360,fallback?null:'A');
    await go(g,url);await wait(g,'[data-a="!join"]');await screen(g,'join');await click(g,'join');
    if(split){
      await wait(g,'#hn-routes[data-up="B"]');
      await wait(g,'#hn-note:not([hidden])');
      assert.match(await g.locator('#hn-note').innerText(),/房主.*相同的可用线路/);
      assert.equal(await g.locator('#hn-cards').count(),0);
      await screen(g,'split');
      console.log('没有共同线路时有说明，来宾没有误入其他房间');
      await g.close();
    }else{
      if(!fallback){
        const a=await phone(b,320,'B');
        await go(a,url);await click(a,'join');
        await wait(a,'#hn-routes[data-up="A"]');
      }
      const all=pages.map(()=>'online').join('.');
      for(const p of pages){
        await wait(p,'#hn-cards');
        await wait(p,'#hn-seats[data-states="'+all+'"]');
        assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      }
      await wait(g,'#hn-routes[data-up="B"]');
      await screen(h,'table');await screen(g,'guest');
      console.log(pages.length+' 位真人同桌，备用线路入座，在线状态一致');
      await Promise.all(pages.map(p=>p.click('.tc-toggle')));
      await g.fill('#tc-input','鲸灯已点亮');await g.click('#tc-send');
      for(const p of pages)await wait(p,'#tc-feed p:text-is("鲸灯已点亮")');
      await Promise.all(pages.map(p=>p.click('[data-chat="close"]')));
      console.log('群席联议聊天同步通过');
      await h.reload({waitUntil:'domcontentloaded'});
      await wait(h,'#hn-cards');
      await wait(h,'#hn-seats[data-states="'+all+'"]');
      if(!process.argv.includes('--quick')){
        await g.click('.tc-toggle');await g.fill('#tc-input','接着玩');await g.click('#tc-send');
        await h.click('.tc-toggle');await wait(h,'#tc-feed p:text-is("接着玩")');
        for(const p of [g,h])await p.click('[data-chat="close"]');
        console.log('房主刷新后同一席位继续收发');
      }else console.log('测试房主刷新后立即解散');
    }
    await click(h,'exit');await click(h,'leave');await wait(h,'.heart-home');
    for(const p of pages.slice(1))if(!p.isClosed())await wait(p,'text=对方已离开');
    assert.deepEqual(errors,[]);
    console.log('通过房主解散、无云房访问检查');
  }catch(e){
    for(const [i,p] of pages.entries())if(!p.isClosed()){
      console.log(i,await p.locator('#hn-status,#hn-routes,#hn-note').allTextContents());
      await screen(p,'failed-'+i);
    }
    throw e;
  }finally{await b.close()}
}
run().catch(e=>{console.error(e.message.replace(/#(?:heart|play|watch|table)=[^\s]+/g,'#…').slice(0,420));process.exitCode=1});
