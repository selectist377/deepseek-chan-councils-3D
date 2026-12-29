'use strict';
// 对离线整包做真实 WebGL、触控视口、存档、牌桌和聊天验收。仅用一次性的浏览器环境。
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
  async function visit(i){
    await click('@room','apparition');
    await p.waitForFunction(()=>DeepseaApp.state.location==='apparition'&&DeepseaWorld.supported);
    await pause(1450);
    if(i===7)await shot('palace');
    const x=Math.round(width*(i===7?(phone?.217:.3):(phone?.78:.701))),y=Math.round(height*.503);
    if(phone)await p.touchscreen.tap(x,y);else await p.mouse.click(x,y);
    await loc('[data-a="@reply"]').first().waitFor({timeout:4200});
    assert(!((await roster())[i-7]),'打开对话尚未结识');
    await shot(i===7?'kimi':'minimax');
    await click('@reply',i-7);
    await loc('[data-a="@guestPlay"]').waitFor();
    assert.equal((await roster())[i-7],true);
    assert.deepEqual(await ev('Object.keys(DeepseaContent.characters).slice(7)'),[]);
    await click('@guestPlay',i);
    assert.equal(await ev('chosen'),'apparition');
    assert.equal(await ev('host'),i);
    await go('@home');
  }
  const skip=async()=>{await pause(170);for(let k=0;k<8&&await ev("panel==='tutorial'");k++)await go('@tourskip')};
  p.on('pageerror',e=>errors.push(e.stack));p.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())});
  p.setDefaultTimeout(8000);
  try{
    await open();assert.deepEqual(await roster(),[false,false]);await shot('home');
    await go('@comics');assert.equal(await loc('.cm-sealed').count(),4);await go('@close');
    await visit(7);await open();
    assert.deepEqual(await roster(),[true,false]);
    await go('@slot',3);await go('@home');assert.deepEqual(await roster(),[true,false]);
    await go('@comics');assert.equal(await loc('.cm-sealed').count(),3);await go('@close');
    await visit(8);await open();
    assert.deepEqual(await roster(),[true,true]);await go('@comics');
    assert.equal(await loc('.cm-sealed').count(),0);
    await loc('.cm-cover').last().scrollIntoViewIfNeeded();await shot('collection');
    await loc('.cm-cover').nth(-2).click();await shot('comic');
    await go('@close');await click('@room','apparition');await pause(850);
    await click('@wander');await click('@visit','light');
    await loc('#interact-hint:not([hidden])').waitFor();
    for(const phase of [1,2,3,0]){
      if(phone)await click('@interact');else await p.keyboard.press('e');
      await p.waitForFunction(v=>DeepseaWorld.moonPhase===v,phase);
    }
    await click('@district','main');await pause(300);
    await go('@inviteList','east');await click('@invite','minimax');
    assert.equal(await ev('DeepseaWorld.guest'),'minimax');
    await click('@reply','0');assert.equal(await ev('DeepseaWorld.guest'),'');
    await go('@close');await go('@home');await click('@setup','adapt');
    const pick=async id=>{await loc('#adapt-mode').selectOption(id);assert.equal(await ev('DeepseaApp.state.location'),id)};
    assert.equal(await loc('#adapt-mode option').count(),15);
    await click('@adapt','roll');assert.match(await loc('.adapt-pick').innerText(),/本次抽到/);
    await pick('harmony');
    await loc('#config select[name=n]').selectOption('12');
    await loc('[data-cast-slot="0"]').selectOption('7');await click('@adapt','fill');
    assert.deepEqual(await ev('gameConfig().lineup'),Array(11).fill(7));
    await loc('[data-cast-slot="4"]').selectOption('8');
    assert.equal(await ev('gameConfig().lineup[4]'),8);
    await shot('lineup');
    await pick('classic');
    await ev('document.querySelectorAll("#config details").forEach(d=>d.open=true)');
    await loc('input[name=shift]').check();await loc('input[name=declare]').check();
    assert.deepEqual(await ev('[gameConfig().opt.shift||null,gameConfig().opt.declare]'),[null,'1']);
    await loc('select[name=base]').selectOption('coin');
    assert.equal(await loc('input[name=declare]').isChecked(),false,'基础变体和扩展共享一个名额');
    await pick('apparition');
    await loc('[data-cast-slot="0"]').selectOption('8');
    await loc('#config [data-rt="three"]').first().click();
    await loc('#config button[type=submit]').click();await skip();
    await p.waitForFunction(()=>window.RoundTable?.state&&document.querySelector('.rt-dock canvas'));
    assert.equal(await ev('RoundTable.state.room'),'apparition');
    assert.equal(await ev('game.cfg.lineup[0]'),8);assert(await ev('game.cfg.adapt'));
    await ev('window.__moonTest={canvas:document.querySelector(".rt-dock canvas"),btn:document.querySelector(".rt-handy button")}');
    await loc(phone?'.rt-handy button':'.lunar-board .hand button').first().click();await pause(100);
    assert(await ev('__moonTest.canvas===document.querySelector(".rt-dock canvas")&&__moonTest.btn===document.querySelector(".rt-handy button")'));
    assert.equal(await ev('game.sel.length'),1);
    await shot('3d');
    if(phone)await loc('.rt-ops button').filter({hasText:'斜置'}).first().click();
    else await click('pose','tilt');
    await p.waitForFunction(()=>game.phase==='result');await shot('result');
    await click('@quicksave');await open();await click('@resume');await skip();
    assert.deepEqual(await ev('[game.id,game.cfg.lineup[0],game.phase]'),['apparition',8,'result']);
    await go('@home');await go('@setup','apparition');
    await loc('[data-rt="flat"]').first().click();await loc('[name="humans"]').selectOption('2');
    await ev('start(chosen,gameConfig(),true)');await skip();
    if(!await loc('.curtain').count())await click('@cover');
    assert.equal(await loc('.arena .pc').count(),0);
    const before=await ev('JSON.stringify(game)');
    await loc('.pt-local summary').click();
    for(const k of [0,1,2,3,4,5])await loc('[data-pastime="'+k+'"]').click();
    assert.equal(await ev('JSON.stringify(game)'),before);
    await shot('pastime');await click('@ready');
    await loc('.hand button.pc').first().click();
    await click('pose','tilt');
    assert.equal(await loc('.curtain').count(),1);assert.equal(await loc('.hand').count(),0);
    await click('@ready');await loc('.hand button.pc').first().click();
    await click('pose','flat');await p.waitForFunction(()=>game.phase==='result');
    await shot('shared');
    assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
    console.log('PASS',channel,width+'x'+height,'月宫结识与跨槽、漫画、15 套牌规、混排、3D 桌、传屏保密、离线零请求');
  }catch(e){if(shots)await p.screenshot({path:path.join(shots,'failed-'+width+'.png')});console.error('场景',await ev('[screen,panel,chosen,game?.phase]'),errors);throw e}
  finally{await p.close()}
}
(async()=>{
  const b=await chromium.launch({channel,headless:true,args:['--enable-unsafe-swiftshader','--allow-file-access-from-files']});
  try{for(const phone of [false,true])await check(b,phone)}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
