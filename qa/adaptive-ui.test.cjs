'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
let jsdom;try{jsdom=require('jsdom')}catch{jsdom=require(process.env.JSDOM_PATH||'../../work5/testenv/node_modules/jsdom')}
const {JSDOM,VirtualConsole}=jsdom,html=fs.readFileSync(path.join(__dirname,'../dist/game.html'),'utf8');
let env,interaction,downloads=[],groups=0;
function load(url='file:///offline/game.html'){
 env?.window.close();const errors=[];interaction=null;
 env=new JSDOM(html,{url,runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:new VirtualConsole().on('jsdomError',e=>errors.push(e)),beforeParse(w){
  w.scrollTo=()=>{};w.HTMLElement.prototype.scrollIntoView=()=>{};w.URL.createObjectURL=()=> 'blob:local';w.URL.revokeObjectURL=()=>{};
  w.HTMLAnchorElement.prototype.click=function(){if(this.download)downloads.push(this.download)};
  let world;Object.defineProperty(w,'DeepseaWorld',{configurable:true,get:()=>world,set(v){world=v;const init=v.init;v.init=c=>{interaction=c.onInteract;return init(c)}}});
 }});
 const e=s=>env.window.eval(s),d=env.window.document;
 return {w:env.window,d,e,errors};
}
let t;const route=(a,v='')=>t.w.DeepseaApp.route(a,v),state=()=>t.w.DeepseaApp.state;
function close(){t.e('closePanel()')}
function skip(){let n=0;while(state().tutorial&&n++<100)route('@tourskip');assert(n<100)}
function fresh(id){close();t.e('goHome();saved=null;store("slot."+DeepseaApp.state.slot,null)');route('@setup',id)}
function set(n,v){const x=t.d.querySelector(`[name="${n}"]`);if(x.type==='checkbox')x.checked=v;else x.value=v;x.dispatchEvent(new t.w.Event('change',{bubbles:true}));return x}
function start(){t.d.querySelector('#config button[type=submit]').click();skip();assert.equal(state().screen,'play');assert.equal(t.errors.length,0,t.errors.map(String).join('\n'))}
function ok(name,fn){fn();groups++;console.log('PASS '+name)}
(async()=>{try{
 t=load();
 ok('file:// 首次真实按钮入座、四槽内存保存、切换继续、导出不是空槽',()=>{
  fresh('classic');start();assert.equal(t.e('persistent'),false);assert(t.d.querySelector('.table-top [data-a="@saves"]'));
  route('@saves');assert(t.d.querySelector('.slot-progress').textContent.includes('经典对议'));route('@slotnew',1);fresh('guess');set('timer','off');start();
  route('@saves');route('@slotplay',0);skip();assert.equal(t.e('game.id'),'classic');route('@saves');
  const a=t.e('readKey("slot.0")'),b=t.e('readKey("slot.1")');assert.equal(a.id,'classic');assert.equal(b.id,'guess');
  route('@export');assert.equal(downloads.at(-1),'对议牌-航程备份.json');
 });
 // Reload because the previous test intentionally inspected storage only; do not mutate closure meta.
 t=load();
 ok('隐藏无效扩展不阻止入座；启用且无效时展开高级规则并显示提示',()=>{
  fresh('classic');const target=set('target','0');set('return',false);assert(target.disabled);assert(t.d.querySelector('#config').checkValidity());start();
  fresh('classic');set('return',true);const advanced=t.d.querySelector('details.advanced');set('target','0');advanced.open=false;
  t.d.querySelector('#config button[type=submit]').click();assert.equal(state().screen,'setup');assert(advanced.open);assert(t.d.querySelector('#toast').textContent.includes('请检查开局设置'));
  set('target','12');start();
 });
 ok('事件仅交互领取、去重、存档字段持久于会话；匹配开局自动消费',()=>{
  close();route('@world');skip();const world=t.w.DeepseaWorld;let consumed=0;world.consumeEvent=()=>{consumed++;return true};
  const event={type:'event',eventKey:'regression-insight',title:'拾起一束微光',text:'你认出了一行手记。',reward:{kind:'insight',amount:2}};
  assert.equal(state().profile.boons.insight,0);interaction(event);assert.equal(state().profile.boons.insight,2);assert(t.d.querySelector('#overlay').textContent.includes('灵感 +2'));close();
  interaction(event);assert.equal(state().profile.boons.insight,2);assert.equal(consumed,2);assert(state().profile.seenEvents.includes('hall:regression-insight'));
  fresh('night');start();assert.equal(state().profile.boons.insight,0);assert(t.e('game.log.some(x=>x.includes("航程发现生效"))'));
 });
 ok('大量探索储备遵守上限，定心转为首轮临时盾',()=>{
   close();route('@world');skip();for(const kind of ['insight','resolve'])for(let i=0;i<11;i++){interaction({type:'event',eventKey:'cap-'+kind+'-'+i,reward:{kind,amount:9}});close()}
   fresh('classic');start();assert.equal(state().profile.boons.insight,99);assert.equal(state().profile.boons.resolve,99);
   fresh('night');start();assert.equal(t.e('game.power[0]'),6);assert.equal(t.e('game.hp[0]'),20);assert.equal(t.e('game.shield[0]'),1);
   assert.equal(state().profile.boons.insight,94);assert.equal(state().profile.boons.resolve,94);
   route('@saves');route('@slotplay',state().slot);skip();assert.equal(state().screen,'play');assert.equal(t.e('game.power[0]'),6);
  });
  ok('椅子坐下后提供站起入口，站起调用世界恢复位置',()=>{
  close();route('@world');skip();let seated=false;Object.defineProperty(t.w.DeepseaWorld,'seated',{configurable:true,get:()=>seated});t.w.DeepseaWorld.sit=()=>{seated=true;return true};t.w.DeepseaWorld.stand=()=>{seated=false;return true};
  interaction({type:'chair',id:'chair-0',label:'坐下'});assert(seated);const stand=t.d.querySelector('[data-a="@stand"]');assert(stand);stand.click();assert(!seated);assert(!t.d.querySelector('[data-a="@stand"]'));
 });
 ok('角色聚焦保留转义后的全部选择与可访问对话语义',()=>{
  route('@talk','deepseek');assert(t.d.querySelector('.character-focus[role=dialog]'));assert(t.d.querySelector('.dialogue-portrait img[data-art=deepseek]'));assert(t.d.querySelector('.dialogue-choices[role=group]'));assert(t.d.querySelectorAll('.dialogue-choices [data-a="@reply"]').length>0);close();
 });
 ok('探索导入校验拒绝畸形奖励且不替换当前航程',()=>{
  // Full async import check follows below.
  assert(state().profile.boons&&Array.isArray(state().profile.seenEvents));
 });
 const payload=t.e('({type:"deepsea-councils-save",version:2,meta:readKey("deepsea.v2"),slots:Array.from({length:8},(_,i)=>readKey("slot."+i))})');payload.meta.profiles[0].boons={insight:-1};await t.w.DeepseaApp.importSaves({size:100,text:async()=>JSON.stringify(payload)});assert(t.d.querySelector('#toast').textContent.includes('探索奖励无效'));assert.equal(t.e('panel'),'');
 assert.equal(t.errors.length,0,t.errors.map(String).join('\n'));console.log('ADAPTIVE UI: '+groups+' groups passed. DOM mocks; no GPU/layout claim.');
}finally{env?.window.close()}})().catch(e=>{console.error(e);process.exitCode=1});
