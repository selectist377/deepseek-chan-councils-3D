'use strict';
// 验证藏品来源、访客、牌面、柜子与航程数据。仅用一次性的浏览器环境。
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
  const meta=()=>ev("readKey('deepsea.v2')");
  const data=()=>ev("DeepseaApp.state.profile");
  const overlay=loc('#overlay');
  const checkCode=async(value,apply=true)=>{
    await go('@codes');await loc('#code-value').fill(value);
    await loc('#code-value').press('Enter');
    if(apply){
      assert.equal(await loc('[data-a="@applyCode"]').count(),1,value+' 应有补齐项');
      await click('@applyCode');
      assert.equal(await ev('panel'),'journal');
    }
  };
  p.on('pageerror',e=>errors.push(e.message));
  p.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url().split('?')[0])});
  p.setDefaultTimeout(9000);
  try{
    await open();await go('@court','14');
    assert.equal(await loc('.court-rail .illustrated').count(),18);
    for(const [i,actor] of ['MiniMax','MiniMax','Kimi','Kimi'].entries()){
      await go('@court',String(14+i));
      const info=await loc('.court-label').innerText();
      assert(info.includes(actor)&&info.includes('1 点'));
      assert.equal(await loc('.court-show [data-court]').getAttribute('data-court'),String(i*13));
      await p.waitForFunction(()=>document.querySelector('.court-show image')?.getAttribute('href')?.startsWith('blob:'));
      if(i===0||i===3)await shot('ace-'+i);
      await click('@inspectArt');
      assert(await loc('.original-view img').evaluate(async el=>{await el.decode();return el.naturalWidth>=500&&el.naturalHeight>=640}));
      await loc('.original-view [data-size]').click();assert.equal(await loc('.print-scroll.actual').count(),1);
      await loc('.original-view [data-exit]').click();
    }
    await click('@aceSkin');assert.deepEqual(await ev('[CourtArt.on,CourtArt.aces]'),[true,false]);
    await p.reload();await ev('document.getElementById("opening-curtain")?.click()');
    assert.deepEqual(await ev('[CourtArt.enabled(13),CourtArt.enabled(10),CourtArt.enabled(52)]'),[false,true,true]);
    await go('@court','14');await click('@aceSkin');await click('@courtSkin');
    assert.deepEqual(await ev('[CourtArt.enabled(0),CourtArt.enabled(10),CourtArt.enabled(53)]'),[true,false,false]);
    await click('@close');
    await go('@gallery','0');await click('@inspectArt');
    assert(await loc('.original-view img').evaluate(async el=>{await el.decode();return el.naturalHeight>=1200}));
    await loc('.original-view [data-exit]').click();await click('@close');
    await go('@room','apparition');await pause(1150);
    await go('@visit','glass');await pause(420);await click('@interact');
    assert((await overlay.innerText()).includes('Kimi'));
    await shot('moon-letter');await click('@letter');assert((await overlay.innerText()).includes('MiniMax'));
    await click('@close');
    for(const kind of ['wine','books']){
      await go('@visit',kind);await pause(320);await click('@interact');
      assert.equal(await loc('.pick-item').count(),3);
      await shot('choose-'+kind);
      const value=kind+'-1';
      const total=async()=>Object.values((await data()).boons).reduce((a,b)=>a+b,0);
      const before=await total();await click('@pullShelf',value);await shot('pull-'+kind);
      const after=await total();assert(after>before&&after<=before+2);
      await go('@pullShelf',value);await click('@close');await go('@shelf',kind);await click('@pullShelf',kind+'-0');
      assert.equal(await total(),after);await click('@close');
    }
    await go('@visit','music');await shot('brass');
    await go('@home');
    await ev("DeepseaLang.set('en')");
    for(const code of ['Harmony in Bloom','Gallery']){
      await checkCode(code,false);
      assert.equal(await loc('[data-a="@applyCode"]').count(),1);
    }
    await go('@close');await ev("DeepseaLang.set('zh')");
    if(!phone){
      // 联机完成一局会记玩法，无本地胜场统计，仍应按自然达成结算。
      await ev("DeepseaApp.creditMode('classic')");await go('@journal');
      assert.equal(await loc('.ach.unlocked:not(.assisted)[data-ach="first-game"]').count(),1);
    }
    await checkCode('<svg onload=alert()>',false);
    assert.equal(await overlay.locator('svg').count(),0);assert.equal(await loc('[data-a="@applyCode"]').count(),0);
    const baseline=(await meta()).progress;
    await checkCode('  ＫｉＭｉ  ',false);await shot('code-preview');assert.deepEqual(await roster(),[false,false]);
    await click('@applyCode');assert.deepEqual(await roster(),[true,false]);
    assert.equal((await data()).items.length,0);
    await checkCode('kimi',false);assert.equal(await loc('[data-a="@applyCode"]').count(),0);
    await checkCode('风华合韵');
    assert.equal(await loc('.ach.assisted[data-ach="first-game"]').count(),phone?1:0);
    for(const id of ['letters','pianist'])assert.equal(await loc('.ach.assisted[data-ach="'+id+'"]').count(),1);
    await checkCode('智谱');assert((await data()).items.includes('silent-token'));
    await checkCode('图鉴');
    const book=await data(),prog=(await meta()).progress;
    assert.deepEqual(prog.stats,baseline.stats);assert.equal(prog.xp,baseline.xp);
    assert.equal(book.items.length,13);assert.equal(book.endings.length,8);
    assert.equal(book.visited.length,16);assert.equal(book.flags.filter(x=>x.startsWith('game:')).length,16);
    assert.deepEqual(await roster(),[true,true]);
    assert(prog.achievements.includes('comics'));assert(prog.achievements.includes('full-collection'));
    assert(!prog.achievements.includes('first-win')&&!prog.achievements.includes('pursuit-boss'));
    assert.equal(book.assisted.includes('flags:game:classic'),phone);assert(!book.assisted.includes('visited:apparition'));
    assert.equal(await loc('.collection-grid .collection.assisted').count(),13);
    await loc('.ach.assisted').first().scrollIntoViewIfNeeded();await shot('achievements');
    await loc('.codex-book summary').click();await loc('.record-grid').first().scrollIntoViewIfNeeded();await shot('records');
    await go('@exhibition','hall');assert.equal(await loc('.art-preview.assisted').count(),3);
    await go('@comics');assert(await loc('.cm-cover.assisted').count()>0);
    await go('@close');await p.reload();await ev('document.getElementById("opening-curtain")?.click()');
    assert.deepEqual(await roster(),[true,true]);await go('@journal');
    assert.equal(await loc('[data-ach="allmodes"].assisted').count(),1);
    const backup=await p.evaluate(async()=>{
      const meta=readKey('deepsea.v2'),gallery=readKey('gallery');
      const d={type:'deepsea-councils-save',version:2,meta,gallery,slots:Array(8).fill(null)};
      await DeepseaApp.importSaves(new File([JSON.stringify(d)],'inn.json'));return d;
    });
    assert.equal(backup.gallery.seen.length,48);
    await click('@importconfirm');assert.deepEqual((await data()).assisted,book.assisted);
    await go('@journal');assert.equal(await loc('[data-ach="allmodes"].assisted').count(),1);
    await checkCode('永恒追讨');assert.equal(await loc('[data-ach="pursuit-boss"].assisted').count(),1);
    assert.deepEqual(requests,[]);assert.deepEqual(errors,[]);
    console.log('PASS',channel,width+'x'+height,'A 牌双开关、月宫寄语、柜藏防重、作弊码范围与导入标记、统计不变');
  }catch(e){if(shots)await p.screenshot({path:path.join(shots,'fail-inn-'+width+'.png')});console.error('场景',await ev('[screen,panel,chosen,game?.phase]'),errors);throw e}
  finally{await p.close()}
}
(async()=>{
  const b=await chromium.launch({channel,headless:true,args:['--enable-unsafe-swiftshader','--allow-file-access-from-files']});
  try{for(const phone of [false,true])await check(b,phone)}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
