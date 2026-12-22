'use strict';
// 新手 User Journey 与升级功能回归：真实加载 dist/game.html，经 DOM 按钮与表单操作。
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
let jsdom;try{jsdom=require('jsdom')}catch{jsdom=require(process.env.JSDOM_PATH||'../../work5/testenv/node_modules/jsdom')}
const {JSDOM,VirtualConsole,ResourceLoader}=jsdom;
const html=fs.readFileSync(path.join(__dirname,'../dist/game.html'),'utf8');
const KEY='whale.councils.v1.';
let env,groups=0;const errors=[],requests=[];
class Offline extends ResourceLoader{fetch(url){requests.push(url);return null}}
function load(seed={},options={}){
  const vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e));
  const dom=new JSDOM(html,{url:options.url||'https://offline.test/game.html',runScripts:'dangerously',resources:new Offline(),pretendToBeVisual:true,virtualConsole:vc,beforeParse(w){
    w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};
    w.URL.createObjectURL=()=> 'blob:offline';w.URL.revokeObjectURL=()=>{};
    const param=()=>({value:0,setValueAtTime(){},exponentialRampToValueAtTime(){},cancelScheduledValues(){},setTargetAtTime(){}});
    w.AudioContext=class{constructor(){this.currentTime=0;this.state='running';this.destination={}}createOscillator(){return {frequency:param(),connect(){},start(){},stop(){}}}createGain(){return {gain:param(),connect(){}}}resume(){this.state='running';return Promise.resolve()}suspend(){this.state='suspended';return Promise.resolve()}};
    for(const [k,v] of Object.entries(seed))w.localStorage.setItem(k,v);
  }});
  return {w:dom.window,d:dom.window.document,eval:s=>dom.window.eval(s)};
}
const E=s=>env.eval(s),D=()=>env.d,S=()=>JSON.parse(E('JSON.stringify(game)')),state=()=>env.w.DeepseaApp.state,route=(a,v='')=>env.w.DeepseaApp.route(a,v);
function checkErrors(){assert.equal(errors.length,0,errors.map(x=>x.stack||String(x)).join('\n'))}
function click(a,v){const ov=D().getElementById('overlay'),target=ov.hidden?D().getElementById('stage'):ov;const b=[...target.querySelectorAll('[data-a]')].find(x=>x.dataset.a===a&&(v===undefined||x.dataset.v===String(v)));assert(b,'missing action '+a+' '+v+' / panel '+E('panel')+' overlayHidden '+ov.hidden+' screen '+state().screen+' available '+[...target.querySelectorAll('[data-a]')].map(x=>x.dataset.a+'='+x.dataset.v).join(','));assert(!b.disabled,'disabled '+a);b.click();checkErrors();return b}
function set(name,value){const field=D().querySelector('[name="'+name+'"]');assert(field,name);if(field.type==='checkbox')field.checked=!!value;else field.value=String(value);field.dispatchEvent(new env.w.Event('change',{bubbles:true}));checkErrors();return field}
function storage(){return Object.fromEntries(Object.keys(env.w.localStorage).map(k=>[k,env.w.localStorage.getItem(k)]))}
function reopen(seed={},options={}){env?.w.close();env=load(seed,options);checkErrors()}
function skipTours(){let n=0;while(state().tutorial&&n++<80)click('@tourskip');assert(n<80)}
function submitOk(){D().querySelector('#config').requestSubmit();checkErrors();if(E('panel')==='replace'){click('@replace');checkErrors()}skipTours()}
const plain=x=>JSON.parse(JSON.stringify(x));
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function ok(label,fn){await fn();checkErrors();groups++;console.log('PASS '+label)}
(async()=>{
  try{
    // 1. 首次进入：主菜单信息架构
    reopen();
    await ok('新手主菜单：开始/继续/选择玩法/读档/手册/设置/手记分组可见',()=>{
      const home=D().getElementById('stage');
      assert.equal(state().screen,'home');
      assert(home.querySelector('.launchers [data-a="@world"]').textContent.includes('开始游戏'));
      assert(!home.querySelector('.launchers [data-a="@resume"]'),'新航程不应有继续游戏');
      assert(home.querySelector('.launchers [data-a="@modes"]').textContent.includes('选择玩法'));
      assert(home.querySelector('.launchers [data-a="@setup"][data-v="classic"]'));
      assert(home.querySelector('.launchers [data-a="@tutorial"][data-v="world"]'));
      const dock=home.querySelector('.menu-dock');assert(dock);
      assert(dock.querySelector('[data-a="@saves"]').textContent.includes('读取存档'));
      assert(dock.querySelector('[data-a="@help"][data-v="world"]').textContent.includes('玩法手册'));
      assert(dock.querySelector('[data-a="@settings"]').textContent.includes('游戏设置'));
      assert(dock.querySelector('[data-a="@journal"]').textContent.includes('航海手记'));
      assert(dock.querySelector('[data-a="@settings"] small').textContent.includes('主题'));
      assert.equal(home.querySelectorAll('.mode-tile').length,11);
      assert(home.querySelector('.home-status').textContent.includes('存档 1'));
      assert(home.querySelector('.home-status').textContent.includes('自动保存已开启'));
      click('@settings');assert.equal(E('panel'),'settings');
      const ov=D().getElementById('overlay');
      for(const [a,v] of [['@settheme','bright'],['@settheme','warm'],['@settheme','night'],['@settext','md'],['@settext','lg'],['@settip','on'],['@settip','off'],['@setmotion','on'],['@setmotion','off'],['@glossary','']])assert(ov.querySelector(`[data-a="${a}"]${v?`[data-v="${v}"]`:''}`),a+v);
      click('@close');assert.equal(E('panel'),'');
      click('@help','world');assert.equal(E('panel'),'help');assert.equal(D().getElementById('overlay').querySelector('h2').textContent,'酒馆规则书');
      assert(D().getElementById('overlay').textContent.includes('术语速查'));
      click('@close');
      click('@journal');assert.equal(E('panel'),'journal');assert(D().getElementById('overlay').querySelector('.journal-stats'));
      click('@close');
    });

    // 2. 规则设置：分层、联动与预设
    await ok('开局设置：基础/方针说明、高级折叠、条件字段显隐与三套预设',()=>{
      click('@setup','duel');assert.equal(state().screen,'setup');
      assert(D().querySelector('.rule-pair'));
      assert.equal(D().querySelector('[name=base]').options.length,8);
      assert.equal(D().querySelector('[name=policy]').options.length,11);
      assert.equal(D().querySelectorAll('.rule-card').length,11);
      const adv=D().querySelector('details.advanced');assert(adv&&!adv.open);
      assert(D().querySelector('#base-desc').textContent.includes('原始花色'));
      assert(D().querySelector('#policy-desc').textContent.includes('关闭执行方针'));
      set('base','court');assert(D().querySelector('#base-desc').textContent.includes('花牌'));
      set('policy','7');assert(D().querySelector('#policy-desc').textContent.includes('向下取整'));
      // 条件数值只在对应规则勾选后显示
      assert.equal(D().querySelector('[data-cond="return"]').hidden,false);
      set('return',false);
      assert.equal(D().querySelector('[data-cond="return"]').hidden,true,'取消回归后目标应隐藏');
      assert.equal(D().querySelector('[data-cond="invert"]').hidden,true);
      set('invert',true);assert.equal(D().querySelector('[data-cond="invert"]').hidden,false);
      // 预设
      click('@preset','pure');
      assert.equal(D().querySelector('[name=return]').checked,false);
      assert.equal(D().querySelector('[name=invert]').checked,false);
      assert.equal(D().querySelector('[data-cond="return"]').hidden,true);
      assert.equal(D().querySelector('#extra-summary').textContent,'当前未启用');
      click('@preset','classic');
      assert.equal(D().querySelector('[name=return]').checked,true);
      assert.equal(D().querySelector('[data-cond="return"]').hidden,false);
      assert.equal(D().querySelector('[name=target]').value,'12');
      assert(D().querySelector('#extra-summary').textContent.includes('回归'));
      click('@preset','rich');
      assert.equal(D().querySelector('[name=policy]').value,'random');
      assert.deepEqual(plain([...D().querySelectorAll('.choices input:checked')].map(x=>x.name).sort()),['ask','bet','invest','return']);
      assert.equal(D().querySelector('[name=target]').value,'20');
      assert(D().querySelector('#extra-summary').textContent.includes('已启用 4 项'));
      // 难度说明
      set('level','0');const d0=D().querySelector('#level-desc').textContent;
      set('level','1');const d1=D().querySelector('#level-desc').textContent;
      set('level','2');const d2=D().querySelector('#level-desc').textContent;
      assert(d0.includes('随机')&&d1.includes('估算')&&d2.includes('采样')&&new Set([d0,d1,d2]).size===3,JSON.stringify([d0,d1,d2]));
      assert.equal(D().querySelector('#level').hidden,false);
      set('humans','2');assert.equal(D().querySelector('#level').hidden,true,'全部真人时无需电脑难度');
      set('humans','1');assert.equal(D().querySelector('#level').hidden,false);
      assert(D().querySelector('[name=trial]')&&D().querySelector('.trial-toggle'));
      click('@modes');assert.equal(state().screen,'home');
      click('@setup','classic');assert.equal(state().screen,'setup');
      assert(!D().querySelector('[name=trial]'),'潮汐试炼只属于针锋相对');
      click('@modes');
    });

    // 3. 首次开局主路径
    await ok('首次新手主路径：分步教学→上下文提示→对局→结算浮字→再来→继续游戏',async()=>{
      reopen();
      click('@setup','classic');set('rounds',1);
      D().querySelector('#config').requestSubmit();checkErrors();
      assert.equal(state().screen,'play');
      assert.equal(E('panel'),'tutorial');
      assert.equal(state().tutorial.key,'mode:classic');
      assert(D().getElementById('overlay').querySelector('.tutorial-progress'));
      click('@tournext');assert(state().tutorial&&state().tutorial.index===1);
      skipTours();
      assert.equal(state().tutorial,null);assert.equal(E('panel'),'');
      await wait(10);checkErrors();
      const hint=D().querySelector('.ctx-hint');assert(hint);assert(hint.textContent.includes('红黑怎么比'));
      assert(state().pendingHints.includes('commit'));
      hint.querySelector('[data-a="@hintclose"]').click();
      assert.equal(D().querySelector('.ctx-hint'),null);
      assert.equal(state().profile.tutorials['hint:commit'],true);
      assert(!state().pendingHints.includes('commit'));
      click('@help','classic');assert.equal(E('panel'),'help');
      click('@hintreset');assert.equal(E('panel'),'');
      assert(D().querySelector('.ctx-hint'));
      assert(state().pendingHints.includes('commit'));
      // 用界面按钮选牌并扣牌
      const first=D().querySelector('.play .hand button[data-a="select"]');assert(first);first.click();
      const second=D().querySelector('.play .hand button[data-a="select"]:not(.select)');assert(second);second.click();
      assert.equal(D().querySelectorAll('.play .hand button.select').length,2);
      click('ok');
      assert.equal(S().phase,'result');
      const fx=[...D().querySelectorAll('.play .fx-layer .fx-item')].map(x=>x.textContent);
      assert(fx.some(t=>/^\+\d+ 议点$/.test(t)),JSON.stringify(fx));
      click('next');
      assert(S().over);
      assert(D().querySelector('.endcap'));
      const fx2=[...D().querySelectorAll('.play .fx-layer .fx-item')].map(x=>x.textContent);
      assert(fx2.some(t=>t.includes('本局结束')),JSON.stringify(fx2));
      assert(D().querySelector('.endcap [data-a="@again"]'));
      click('@again');
      assert.equal(state().screen,'play');assert(!S().over);assert.equal(S().r,1);
      click('@menu');assert.equal(E('panel'),'menu');
      click('@home');assert.equal(state().screen,'home');
      const resume=D().querySelector('.launchers [data-a="@resume"]');assert(resume);assert(resume.textContent.includes('继续游戏'));
      click('@resume');assert.equal(state().screen,'play');assert.equal(S().r,1);assert(!S().over);
    });

    // 4. 术语 Tooltip
    await ok('术语 Tooltip：悬停/点按固定/键盘操作与设置开关即时生效',()=>{
      reopen();
      click('@setup','classic');
      assert.equal(state().ui.tips,true);
      const term=D().querySelector('#stage .term');assert(term);
      assert(term.dataset.tip.length>8);
      assert.equal(term.getAttribute('tabindex'),'0');
      assert.equal(term.getAttribute('role'),'button');
      const bubble=()=>D().getElementById('tip-bubble');
      term.dispatchEvent(new env.w.Event('pointerover',{bubbles:true}));
      assert(bubble());assert.equal(bubble().hidden,false);assert.equal(bubble().textContent,term.dataset.tip);
      term.dispatchEvent(new env.w.Event('pointerout',{bubbles:true}));
      assert.equal(bubble().hidden,true);
      // 触屏/点击固定
      term.click();assert.equal(bubble().hidden,false);assert(term.classList.contains('tip-open'));
      term.dispatchEvent(new env.w.Event('pointerout',{bubbles:true}));
      assert.equal(bubble().hidden,false,'固定后 pointerout 不应关闭');
      term.click();assert.equal(bubble().hidden,true);assert(!term.classList.contains('tip-open'));
      term.click();assert.equal(bubble().hidden,false);
      D().getElementById('stage').dispatchEvent(new env.w.Event('click',{bubbles:true}));
      assert.equal(bubble().hidden,true);assert(!term.classList.contains('tip-open'));
      // 键盘聚焦 + Enter
      const term2=D().querySelectorAll('#stage .term')[1]||term;
      term2.focus();
      assert.equal(bubble().hidden,false,'聚焦术语应显示提示');
      term2.dispatchEvent(new env.w.KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
      assert(term2.classList.contains('tip-open'));
      term2.dispatchEvent(new env.w.KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
      assert.equal(bubble().hidden,true);assert(!term2.classList.contains('tip-open'));
      // 在设置中关闭后立刻失效
      click('@settings');click('@settip','off');click('@close');
      assert.equal(state().ui.tips,false);
      const t3=D().querySelector('#stage .term');assert(t3);
      t3.dispatchEvent(new env.w.Event('pointerover',{bubbles:true}));
      assert(!bubble()||bubble().hidden===true);
      t3.click();assert(!t3.classList.contains('tip-open'));
      // 再开启后无需刷新页面即恢复
      click('@settings');click('@settip','on');click('@close');
      assert.equal(state().ui.tips,true);
      const t4=D().querySelector('#stage .term');t4.dispatchEvent(new env.w.Event('pointerover',{bubbles:true}));
      assert(bubble()&&bubble().hidden===false&&bubble().textContent===t4.dataset.tip);
      t4.dispatchEvent(new env.w.Event('pointerout',{bubbles:true}));
      assert.equal(bubble().hidden,true);
    });

    // 5. 设置持久化
    await ok('设置偏好：主题/字号/动效即时生效，重载后保留，照明数据默认提亮',()=>{
      reopen();
      assert.equal(D().body.dataset.theme,'bright');
      assert.equal(env.w.DeepseaWorld.theme,'bright');
      click('@settings');
      click('@settheme','warm');assert.equal(D().body.dataset.theme,'warm');assert.equal(env.w.DeepseaWorld.theme,'warm');
      click('@settheme','night');assert.equal(D().body.dataset.theme,'night');
      click('@settext','lg');assert(D().body.classList.contains('text-lg'));
      click('@setmotion','off');assert(D().body.classList.contains('no-motion'));
      assert.equal(E('panel'),'settings');
      click('@close');
      assert.deepEqual(plain(JSON.parse(env.w.localStorage.getItem(KEY+'ui'))),{theme:'night',text:'lg',tips:true,motion:'off'});
      const snap=storage();reopen(snap);
      assert.deepEqual(plain(state().ui),{theme:'night',text:'lg',tips:true,motionForce:true});
      assert.equal(D().body.dataset.theme,'night');assert(D().body.classList.contains('text-lg'));assert(D().body.classList.contains('no-motion'));
      assert.equal(env.w.DeepseaWorld.theme,'night');assert.equal(state().ui.theme,'night');
      const L=E('DeepseaWorld._test.LIGHTING');assert(L&&L.bright&&L.warm&&L.night);
      assert(L.bright.hemi>L.warm.hemi&&L.warm.hemi>L.night.hemi);
      assert(L.bright.key>L.warm.key&&L.warm.key>L.night.key);
      assert(L.bright.lamp>L.night.lamp&&L.warm.lamp>L.night.lamp);
      assert(L.bright.exposure>=L.warm.exposure&&L.warm.exposure>=L.night.exposure);
      assert(env.w.DeepseaWorld.setLighting('bright')===true);
      assert.equal(env.w.DeepseaWorld.theme,'bright');
      click('@settings');click('@settheme','bright');click('@settext','md');click('@setmotion','on');click('@close');
      assert.equal(D().body.dataset.theme,'bright');assert(!D().body.classList.contains('text-lg'));assert(!D().body.classList.contains('no-motion'));
    });

    // 6. 存档槽
    await ok('存档管理：两槽有进度时显示状态/进度/时间，继续此存档、新建槽与切换',()=>{
      reopen();
      click('@setup','classic');set('rounds',2);D().querySelector('#config').requestSubmit();checkErrors();skipTours();
      assert.equal(state().screen,'play');
      click('@menu');click('@home');assert.equal(state().screen,'home');
      const resume=()=>D().querySelector('.launchers [data-a="@resume"]');
      assert(resume()&&resume().textContent.includes('继续游戏'));
      click('@saves');assert.equal(E('panel'),'saves');
      assert(D().getElementById('overlay').querySelector('.save-summary'));
      const cards=()=>[...D().getElementById('overlay').querySelectorAll('.save-grid>.collection')];
      assert.equal(cards().length,8);
      assert(cards()[0].classList.contains('current')&&cards()[0].classList.contains('unlocked'));
      assert(cards()[0].querySelector('.slot-tag').textContent.includes('当前'));
      assert(cards()[0].textContent.includes('进行中'));
      assert(cards()[0].querySelector('.slot-progress').textContent.includes('经典对议'));
      assert(cards()[0].querySelector('.slot-meta').textContent.includes('最近保存：'));
      assert(cards()[1].textContent.includes('空闲'));
      assert(cards()[1].querySelector('[data-a="@slotnew"]'));
      click('@slotnew',1);
      assert.equal(state().slot,1);assert.equal(state().screen,'home');assert.equal(E('panel'),'');
      assert(!resume());assert(D().querySelector('.eyebrow').textContent.includes('存档 2'));
      click('@setup','duel');set('rounds',2);D().querySelector('#config').requestSubmit();checkErrors();skipTours();
      assert.equal(S().id,'duel');
      click('@menu');click('@home');click('@saves');
      assert.equal(cards().length,8);
      assert(cards()[0].querySelector('.slot-tag.other'));
      assert(cards()[0].textContent.includes('经典对议'));
      assert(cards()[1].querySelector('.slot-tag')&&!cards()[1].querySelector('.slot-tag.other'));
      assert(cards()[1].textContent.includes('针锋相对'));
      assert(cards()[0].querySelector('[data-a="@slot"]'),'非当前槽应有切换按钮');
      assert(!cards()[1].querySelector('[data-a="@slot"]'),'当前槽不应有切换按钮');
      assert(cards()[0].querySelector('[data-a="@slotplay"]').textContent.includes('继续此存档'));
      assert(cards()[0].querySelector('[data-a="@slotname"]'));
      assert(cards()[0].querySelector('[data-a="@slotclear"]'));
      assert(cards()[1].querySelector('[data-a="@slotplay"]').textContent.includes('继续此存档'));
      click('@slotplay',0);
      assert.equal(state().slot,0);assert.equal(state().screen,'play');assert.equal(S().id,'classic');
      assert(D().querySelector('.table-top').textContent.includes('经典对议'));
      click('@menu');click('@home');
      click('@saves');click('@slotnew',2);
      assert.equal(state().slot,2);assert.equal(state().screen,'home');assert(!resume());
      click('@saves');click('@slot',0);
      assert.equal(state().slot,0);assert.equal(state().screen,'home');
      assert(resume()&&resume().textContent.includes('继续游戏'));
      assert.equal(JSON.parse(env.w.localStorage.getItem(KEY+'deepsea.v2')).profiles.length,8);
      assert(env.w.localStorage.getItem(KEY+'slot.1'));
      // 清空确认仍可打开（不真正删除）
      click('@saves');click('@slotclear',2);assert.equal(E('panel'),'clear-slot');click('@close');
      assert.equal(state().slot,0);
    });

    // 7. 位置保持
    await ok('位置保持：离桌回到原处、重载与跨场景恢复、移动节流后自动保存、@room 重置厅室',async()=>{
      reopen();
      click('@world');assert.equal(state().screen,'world');assert.equal(state().location,'hall');
      assert(D().querySelector('.fallback-world'));
      E('DeepseaWorld.emit({scene:"hall",x:1.25,z:6.5,yaw:0.6})');
      assert.deepEqual(plain(state().profile.world),{scene:'hall',x:1.25,z:6.5,yaw:0.6});
      assert.deepEqual(plain(state().profile.spots.hall),{x:1.25,z:6.5,yaw:0.6});
      click('@setup','classic');set('rounds',1);D().querySelector('#config').requestSubmit();checkErrors();skipTours();
      assert.equal(state().screen,'play');
      assert(D().querySelector('.table-top [data-a="@leave"]'));
      click('@leave');
      assert.equal(state().screen,'world');assert.equal(state().location,'classic');assert.equal(E('game'),null);
      assert.deepEqual(plain(state().profile.world),{scene:'classic',x:0,z:8,yaw:0});
      E('DeepseaWorld.emit({scene:"classic",x:-2.4,z:5.5,yaw:0.9})');
      assert.deepEqual(plain(state().profile.spots.classic),{x:-2.4,z:5.5,yaw:0.9});
      // 刚移动后的 1.5 秒内只更新内存，页面隐藏（关闭/切后台）时立即落盘
      const rawSaved=()=>JSON.parse(env.w.localStorage.getItem(KEY+'deepsea.v2'));
      assert.deepEqual(rawSaved().profiles[0].world,{scene:'classic',x:0,z:8,yaw:0});
      env.w.dispatchEvent(new env.w.Event('pagehide'));
      const snap=storage();reopen(snap);
      click('@world');assert.equal(state().screen,'world');assert.equal(state().location,'classic');
      assert.deepEqual(plain(state().profile.world),{scene:'classic',x:-2.4,z:5.5,yaw:0.9});
      // 同场景入座再离桌
      click('@setup','classic');set('rounds',1);submitOk();
      click('@leave');assert.equal(state().location,'classic');
      assert.deepEqual(plain(state().profile.world),{scene:'classic',x:-2.4,z:5.5,yaw:0.9});
      // 跨场景：先去 duel 再回 classic，各自恢复
      route('@setup','duel');set('rounds',1);submitOk();
      click('@leave');assert.equal(state().location,'duel');
      assert.deepEqual(plain(state().profile.world),{scene:'duel',x:0,z:8,yaw:0});
      assert.deepEqual(plain(state().profile.spots.classic),{x:-2.4,z:5.5,yaw:0.9});
      E('DeepseaWorld.emit({scene:"duel",x:3,z:4,yaw:-0.3})');
      route('@setup','classic');set('rounds',1);submitOk();
      click('@leave');assert.equal(state().location,'classic');
      assert.deepEqual(plain(state().profile.world),{scene:'classic',x:-2.4,z:5.5,yaw:0.9});
      assert.deepEqual(plain(state().profile.spots.duel),{x:3,z:4,yaw:-0.3});
      // 持续移动超过 1.5 秒节流窗口后自动落盘
      await wait(1600);
      E('DeepseaWorld.emit({scene:"classic",x:1.5,z:2.5,yaw:0.2})');
      assert.deepEqual(rawSaved().profiles[0].spots.classic,{x:1.5,z:2.5,yaw:0.2});
      // 显式重新进入厅室才回起点
      route('@room','hall');assert.equal(state().location,'hall');
      assert.deepEqual(plain(state().profile.world),{scene:'hall',x:0,z:8,yaw:0});
    });

    // 8. 受击浮字（针锋相对）
    await ok('反馈浮字：针锋相对受击显示 −信念 浮字并同步血条',()=>{
      reopen();
      E('start("duel",{n:2,humans:1,level:2,rounds:4,opt:{base:"plain",return:"1",target:30}})');
      checkErrors();skipTours();assert.equal(state().screen,'play');
      let reached=false;
      for(let attempt=0;attempt<8&&!reached;attempt++){
        const r=E(`(()=>{const m=MODES.duel;let n=0;while(!game.over&&!(game.phase==='battle'&&game.turn===0)&&n++<300){if(game.turn>=0)m.bot(game);else if(game.phase==='result')m.act(game,'next','');else break}return {phase:game.phase,turn:game.turn,over:!!game.over};})()`);
        if(r.phase==='battle'&&r.turn===0){reached=true;break;}
        E('game=make("duel",{n:2,humans:1,level:2,rounds:4,opt:{base:"plain",return:"1",target:30}});covered=false;render(true)');
      }
      assert(reached,'应能在 8 次尝试内走到玩家胜出后的行动阶段');
      const before=E('game.hp[1]');
      E('MODES.duel.act(game,"fight","hit");render()');checkErrors();
      const after=E('game.hp[1]'),dmg=before-after;
      assert(dmg>=1,before+' -> '+after);
      const fx=[...D().querySelectorAll('.play .fx-layer .fx-item')].map(x=>x.textContent);
      assert(fx.includes('-'+dmg+' 信念'),JSON.stringify(fx));
      assert(D().querySelector('.fx-layer').getAttribute('aria-hidden')==='true');
      assert(D().querySelectorAll('.scores .hp').length===2);
    });

    // 9. 潮汐试炼
    await ok('潮汐试炼：设置联动→恩赐跨幕保留信念→止步与三幕通关条件',()=>{
      reopen();
      click('@setup','duel');assert(D().querySelector('[name=trial]'));
      set('trial',true);set('rounds',4);set('level',2);
      D().querySelector('#config').requestSubmit();checkErrors();skipTours();
      assert.equal(S().id,'duel');
      assert.equal(S().cfg.opt.trial,'1');
      assert.equal(S().trial.stage,1);assert.deepEqual(plain(S().trial.boons),[]);
      assert(D().querySelector('.play').textContent.includes('潮汐试炼 1/3'));
      assert(D().querySelector('.play').textContent.includes('试炼 1/3'));
      const trialCfg='{n:2,humans:1,level:2,rounds:4,opt:{base:"plain",return:"1",target:30,trial:"1"}}';
      // 守住一幕进入恩赐选择
      let info=null;
      for(let attempt=0;attempt<10;attempt++){
        E('game.hp=[20,1]');
        info=E(`(()=>{const m=MODES.duel;let n=0;while(!game.over&&game.phase!=='trial'&&n++<500){if(game.turn>=0)m.bot(game);else if(game.phase==='result')m.act(game,'next','');else break}return {phase:game.phase,turn:game.turn,over:game.over&&game.over.headline,stage:game.trial.stage};})()`);
        if(info.phase==='trial')break;
        E(`game=make('duel',${trialCfg});covered=false;panel='';screen='play';render(true)`);
      }
      assert.equal(info.phase,'trial',JSON.stringify(info));
      E('render()');checkErrors();
      assert.equal(E('panel'),'');
      assert.equal(D().querySelectorAll('.play .trial-boons .boon-btn').length,5,'首幕尚未拥有恩赐，应列出五项供挑选');
      assert(D().querySelector('.ctx-hint').textContent.includes('守住一幕'));
      const hpBefore=E('game.hp[0]');assert(hpBefore>0);
      click('boon','shell');
      assert.equal(S().phase,'commit');assert.equal(S().trial.stage,2);
      assert.deepEqual(plain(S().trial.boons),['shell']);
      assert.equal(S().hp[0],hpBefore,'未选恢复类恩赐时信念应原样保留到下一幕');
      assert.equal(S().hp[1],20,'对席在下一幕回满');
      assert(D().querySelector('.play').textContent.includes('试炼 2/3'));
      // 提前止步
      click('@menu');click('@end');click('@settle');
      assert(S().over);assert.equal(S().over.headline,'试炼提前结算');
      assert(D().querySelector('.endcap'));
      // 第 1 幕信念归零 → 试炼止步
      let stopped=null;
      for(let attempt=0;attempt<12&&!stopped;attempt++){
        E(`game=make('duel',${trialCfg});covered=false;panel='';screen='play';step(-2,true);game.hp=[1,20];`);
        const r=E(`(()=>{const m=MODES.duel;let n=0;while(!game.over&&game.phase!=='trial'&&n++<500){if(game.turn>=0){if(game.turn===1&&game.phase==='battle')m.act(game,'fight','hit');else m.bot(game)}else if(game.phase==='result')m.act(game,'next','');else break}return {phase:game.phase,over:game.over&&game.over.headline,hp:game.hp.slice()};})()`);
        if(r.over&&r.over.includes('试炼止步 · 第 1 幕'))stopped=r;
      }
      assert(stopped,'应能触发试炼止步');
      E('step(-1,true)');checkErrors();
      assert(D().querySelector('.endcap').textContent.includes('试炼止步')||S().over.headline.includes('试炼止步'));
      // 三幕通关（把当前幕设为第 3 幕后守住）
      let cleared=null;
      for(let attempt=0;attempt<12&&!cleared;attempt++){
        E(`game=make('duel',${trialCfg});covered=false;panel='';screen='play';step(-2,true);game.trial.stage=3;game.hp=[20,1];`);
        const r=E(`(()=>{const m=MODES.duel;let n=0;while(!game.over&&game.phase!=='trial'&&n++<500){if(game.turn>=0)m.bot(game);else if(game.phase==='result')m.act(game,'next','');else break}return {phase:game.phase,over:game.over&&game.over.headline,hp:game.hp.slice()};})()`);
        if(r.over&&r.over.includes('潮汐试炼 · 三幕通关'))cleared=r;
      }
      assert(cleared,'应能触发三幕通关');
      E('step(-1,true)');checkErrors();
      assert.equal(S().over.headline,'潮汐试炼 · 三幕通关');
      assert(D().querySelector('.endcap').textContent.includes('潮汐试炼 · 三幕通关'));
    });

    // 10. 移动端/可访问性静态检查
    await ok('触屏与窄屏：44px 触控目标、窄屏断点、reduced-motion 与浮字层级样式已内置',()=>{
      const css=[...D().querySelectorAll('style')].map(s=>s.textContent||'').join('\n')+'\n'+E('styles.join("\\n")');
      assert(css.includes('@media(pointer:coarse)'));
      assert(/@media\(pointer:coarse\)\{[^}]*min-height:44px/.test(css)||css.includes('.btn{min-height:44px}'),'触屏按钮至少 44px');
      assert(css.includes('@media(max-width:440px)')&&css.includes('@media(max-width:760px)'));
      assert(css.includes('@media(prefers-reduced-motion:reduce)'));
      assert(css.includes('body.no-motion *')&&css.includes('animation:none!important'));
      assert(css.includes('.fx-item')&&css.includes('@keyframes fxFloat')&&css.includes('.score.hit'));
      assert(css.includes('#tip-bubble')&&css.includes('.term>i'));
      assert(/\.world-tools \.btn\{[^}]*min-width:76px/.test(css));
      assert(D().querySelector('meta[name="viewport"]'));
    });

    assert.equal(requests.length,0,'不应发起外部请求');
    checkErrors();
    console.log('JOURNEY: '+groups+' groups passed, 0 external resource requests, 0 runtime errors. Layout/real-touch/GPU not simulated in jsdom.');
  }catch(e){console.error(e);process.exitCode=1}
  finally{env?.w.close()}
})();
