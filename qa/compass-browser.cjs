'use strict';
// 验证原生全屏和回退，轮盘切换、按键、拖动和传屏保密。仅用一次性的浏览器环境。
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const src=pathToFileURL(path.resolve(__dirname,'../对议牌.html')).href;
const channel=process.argv.includes('edge')?'msedge':'chrome',shots=process.env.SHOTS;
if(shots)fs.mkdirSync(shots,{recursive:true});
async function check(browser,phone){
  const width=phone?390:1366,height=phone?844:768;
  const p=await browser.newPage({viewport:{width,height},isMobile:phone,hasTouch:phone,locale:'zh-CN'}),errors=[],requests=[];
  const loc=s=>p.locator(s),all=a=>'[data-a="'+a+'"]',ev=s=>p.evaluate(s);
  const click=(a,v)=>loc(all(a)+(v===undefined?'':'[data-v="'+v+'"]')+':visible').first().click();
  const pause=ms=>p.waitForTimeout(ms);
  const go=(a,v='')=>p.evaluate(([a,v])=>DeepseaApp.route(a,v),[a,v]);
  const roster=()=>ev('cast.map((c,i)=>canChoose(i)).slice(-2)');
  async function noOverflow(){
    const dx=await ev('document.documentElement.scrollWidth-innerWidth');
    assert(dx<=1,'屏幕横向溢出 '+dx);
  }
  async function shot(id){
    await noOverflow();
    if(!shots)return;
    await pause(420);
    await p.screenshot({path:path.join(shots,(phone?'phone':'desktop')+'-'+id+'.png'),animations:'disabled'});
  }
  async function open(){
    await p.goto(src);await ev('document.getElementById("opening-curtain")?.click()');
    await p.waitForFunction(()=>!!window.DeepseaApp);await pause(370);
  }
  const dial=loc('#inn-compass'),key=s=>p.keyboard.press(s),state=()=>ev('[InnCompass.active,!!document.fullscreenElement]');
  const rose=async()=>{
    await loc('[data-voyage=open]').click();await dial.waitFor();await pause(300);
    assert.equal(await loc('[data-direction]').count(),8);
    const ok=await ev("getComputedStyle(document.querySelector('.voyage-hub')).backgroundImage.startsWith('url(')");
    assert(ok,'罗盘徽章图片未加载');
  };
  const aim=i=>loc('[data-direction="'+i+'"]');
  const doDrag=async i=>{
    const [hub,end]=await Promise.all([loc('.voyage-hub').boundingBox(),aim(i).boundingBox()]);
    const point=b=>({x:b.x+b.width/2,y:b.y+b.height/2});
    const from=point(hub),to=point(end);
    if(phone){
      const session=await p.context().newCDPSession(p);
      const touch=(type,pt)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:pt?[pt]:[]});
      await touch('touchStart',from);await touch('touchMove',to);await touch('touchEnd');await session.detach();
    }else{
      await p.mouse.move(from.x,from.y);await p.mouse.down();await p.mouse.move(to.x,to.y,{steps:7});await p.mouse.up();
    }
  };
  p.setDefaultTimeout(8500);p.on('pageerror',e=>errors.push(e.message));
  p.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url().split('?')[0])});
  try{
    await open();
    await loc('[data-voyage=toggle]:visible').first().click();
    await p.waitForFunction(()=>!!document.fullscreenElement);assert.deepEqual(await state(),[true,true]);
    await shot('full-home');
    if(phone){
     await p.setViewportSize({width:568,height:320});await pause(240);
     await loc('[data-voyage=open]').tap();await pause(270);
     await loc('.voyage-hub').tap();await pause(190);
     assert.equal(await ev('!!panel'),false,'收起罗盘不应点开底下的立绘');
     assert.equal(await loc('[data-voyage=open]').isVisible(),true);
     await p.setViewportSize({width,height});await pause(190);
    }
    await key('q');await dial.waitFor();await pause(260);
    assert.equal(await loc('[data-direction].lit').count(),0);
    await key('ArrowRight');assert.equal(await loc('[data-direction].lit').getAttribute('data-direction'),'0');
    await key('Enter');await p.waitForFunction(()=>screen==='world'&&DeepseaWorld.ready);await pause(1200);
    await shot('full-room');await rose();
    if(!phone)await aim(2).hover();
    await shot('compass-room');await doDrag(2);
    await loc('[data-a="@visit"]').first().waitFor();assert.equal(await ev('panel'),'wander');
    await click('@close');await rose();await key('4');assert.equal(await ev('panel'),'inviteList');
    await click('@close');await rose();await key('Escape');await pause(200);
    assert(!await dial.isVisible());
    if(!await ev('InnCompass.active'))await key('Shift+f');
    await rose();await aim(0).click();assert(await loc('#world-map-panel').isVisible());
    await key('m');
    await go('@setup','apparition');
    await loc('#config [data-rt="three"]').first().click();
    await ev('start(chosen,gameConfig(),true);for(let i=0;i<12&&DeepseaApp.state.tutorial;i++)DeepseaApp.route("@tourskip")');
    await p.waitForFunction(()=>RoundTable.state?.painted>0);await pause(750);
    await shot('full-table');await rose();await shot('compass-table');
    await ev("(()=>{const a=document.querySelector('[data-rt=camera]');a.replaceWith(a.cloneNode(true))})()");
    await key('1');await p.waitForFunction(()=>RoundTable.state.mode==='eye');
    await rose();await key('2');await loc('.rt-tray:not([hidden])').waitFor();await shot('full-reactions');
    await go('@home');await go('@setup','apparition');
    await loc('#config [data-rt="flat"]').first().click();await loc('[name="humans"]').selectOption('2');
    await ev('start(chosen,gameConfig(),true);for(let i=0;i<12&&DeepseaApp.state.tutorial;i++)DeepseaApp.route("@tourskip")');
    if(await loc('.curtain').count())await click('@ready');
    await rose();await key('6');await loc('.curtain').waitFor();await key('q');
    assert(!await dial.isVisible());assert(!await loc('#inn-voyage').isVisible());assert(!await loc('.arena .pc').count());
    await click('@ready');await loc('[data-voyage=leave]').click();await p.waitForFunction(()=>!document.fullscreenElement);
    assert.deepEqual(await state(),[false,false]);
    await go('@home');await ev("Object.defineProperty(document.documentElement,'requestFullscreen',{value:()=>Promise.reject(new Error('blocked'))})");
    await ev("Object.defineProperty(document.getElementById('inn-compass'),'showModal',{value:null})");
    await key('Shift+f');assert.deepEqual(await state(),[true,false]);await rose();await key('5');
    assert.equal(await ev('panel'),'settings');await click('@close');await key('Escape');assert.deepEqual(await state(),[false,false]);
    await ev("DeepseaLang.set('en')");await key('Shift+f');await rose();
    assert(!/[\u3400-\u9fff]/.test(await dial.innerText()));
    await key('Escape');await key('Escape');
    assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
    console.log('PASS',channel,width+'x'+height,'全屏与拒绝回退、罗盘拖动/方向/数字键、地图、3D 互动、遮牌保密');
  }catch(e){if(shots)await p.screenshot({path:path.join(shots,'fail-compass-'+width+'.png')});console.error('场景',await ev('[screen,panel,chosen,game?.phase]'),errors);throw e}
  finally{await p.close()}
}
(async()=>{
  const b=await chromium.launch({channel,headless:true,args:['--enable-unsafe-swiftshader','--allow-file-access-from-files']});
  try{for(const phone of [false,true])await check(b,phone)}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
