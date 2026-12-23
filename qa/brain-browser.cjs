'use strict';
// API 角色。所有请求由本测试在浏览器内拦截并假扮服务，不会连接任何真实服务，也不需要密钥。
const path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const SECRET='test-key-not-real-123';
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking',...(process.env.GPU?['--use-angle=d3d11']:[])]});
 try{
  const ctx=await browser.newContext({viewport:{width:1180,height:760}}),p=await ctx.newPage(),errors=[],sent=[];
  p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(15000);
  let mode='good',delay=0;
  const cors={'access-control-allow-origin':'*','access-control-allow-headers':'*'};
  await ctx.route(/^https?:/,async r=>{
   const q=r.request();
   if(q.method()==='OPTIONS')return r.fulfill({status:204,headers:cors});
   const url=q.url();
   if(!/^https:\/\/(api\.anthropic\.com|api\.example\.test)\//.test(url)){sent.push({url,stray:true});return r.abort()}
   if(/\/models$/.test(url))return r.fulfill({status:200,headers:cors,json:{data:[{id:'demo-small'},{id:'demo-large'}]}});
   const body=q.postDataJSON();sent.push({url,body,headers:q.headers()});
   if(delay)await new Promise(go=>setTimeout(go,delay));
   if(mode==='denied')return r.fulfill({status:401,headers:cors,json:{error:{message:'bad key'}}}).catch(()=>{});
   if(mode==='down')return r.abort().catch(()=>{});
   const claude=url.includes('anthropic'),user=claude?body.messages[0].content:body.messages[1].content;
   // 假扮的角色总是选前两个能按的键，并尝试按一个不存在的键。
   const keys=[...user.matchAll(/^\[([^\]]+)\]/gm)].map(m=>m[1]);
   const cards=keys.filter(k=>/^(select|card):/.test(k)),end=keys.find(k=>/^(ok|seal|vote:no)$/.test(k));
   const moves=mode==='nonsense'?['ok:999','@home']:cards.length?[cards[0],'ok']:end?[end]:keys.slice(0,1);
   const text=JSON.stringify({moves:keys.length?moves:[],say:mode==='evil'?'<img src=x onerror=alert(1)>':'我先看你怎么出。',sticker:keys.length?-1:1,throw_item:'none',throw_to:0});
   const usage=claude?{input_tokens:100,output_tokens:20}:{prompt_tokens:100,completion_tokens:20};
   return r.fulfill({status:200,headers:cors,json:claude?{content:[{type:'thinking',thinking:''},{type:'text',text}],stop_reason:'end_turn',usage}:{choices:[{message:{content:'<think>{"moves":["bad"]}</think>```json\n'+text+'\n```'}}],usage}}).catch(()=>{});
  });
  await p.goto(pathToFileURL(path.join(__dirname,'../dist/game.html')).href);await p.evaluate(()=>document.getElementById('opening-curtain')?.click());
  const route=(a,v='')=>p.evaluate(([a,v])=>DeepseaApp.route(a,v),[a,v]);
  const T=(fn,arg)=>p.evaluate(fn,arg);
  const idle=()=>p.waitForFunction(()=>!InnBrain.busy);
  // 真人席用本地打法真实出一手，再交给界面推进。返回是否轮到了接入 API 的席位。
  const hand=()=>T(()=>{const s=game;if(s.over)return false;if(s.turn===-1){MODES[s.id].act(s,'next','');step(-1,true)}else{MODES[s.id].bot(s);step(0)}return InnBrain.busy});
  const skipTips=()=>T(()=>{for(let i=0;i<12&&DeepseaApp.state.tutorial;i++)DeepseaApp.route('@tourskip')});
  // 默认关闭，不发任何请求
  assert.equal(await T(()=>InnBrain.summary()),'未启用');
  await T(()=>start('classic',{cast:0,n:2,humans:1,level:1,rounds:3,fast:true,opt:{base:'plain'}},true));
  await p.locator('.arena').waitFor();assert.equal(sent.length,0);
  console.log('PASS 默认关闭，不联网');
  // 地址与回复解析
  const unit=await T(()=>{const t=InnBrain._test;return {
   ok:['https://a.com/v1/','https://a.com/v1/chat/completions','http://localhost:11434/v1','http://192.168.1.5:1234/v1'].map(t.address),
   no:['http://a.com/v1','ftp://a.com','javascript:alert(1)','https://u:p@a.com','https://a.com/?key=1','nonsense','http://localhost.evil.com/v1'].map(t.address),
   parse:[t.parse('前言 {"moves":["[ok]"],"say":"好\\u202e的","sticker":9,"throw_item":"bomb","throw_to":2} 后记'),t.parse('没有'),t.parse('{"a":1}{"moves":[],"say":"嗯"}')?.say]}});
  assert.deepEqual(unit.ok,['https://a.com/v1','https://a.com/v1','http://localhost:11434/v1','http://192.168.1.5:1234/v1']);assert(unit.no.every(x=>x===''));
  assert.deepEqual(unit.parse[0],{moves:['ok'],say:'好 的',sticker:-1,item:'',to:1});assert.equal(unit.parse[1],null);assert.equal(unit.parse[2],'嗯');
  console.log('PASS 地址只收 https 与本机地址，回复只取约定字段');
  // 所有玩法用随机按键驱动角色席，检查按键核对、回退和暗牌隔离
  const drive=await T(()=>{const {rehearse,look,moved,restore}=InnBrain._test,out={};
   for(const id of Object.keys(MODES)){const m=MODES[id];if(m.max<2)continue;let turns=0,done=0,leak=0;
    for(let g=0;g<4;g++){const n=m.sizes?m.sizes[0]:Math.max(2,m.min),s=make(id,{n,humans:1,level:1,cast:g,opt:{}});let k=0;
     while(!s.over&&k++<160){if(s.turn===-1){m.act(s,'next','');continue}if(s.turn<1){m.bot(s);continue}
      const seat=s.turn,snap=structuredClone(s);turns++;let ok=false;
      // 荒宴互抽时手牌朝向对席，按规则能看对席、不能看自己。
      const facing=id==='banquet'&&s.phase==='exchange',other=structuredClone(s);if(other.h){other.h.forEach((h,i)=>{if((i===seat)===facing&&Array.isArray(h))other.h[i]=h.map(c=>Number.isInteger(c)?(c+7)%52:c)});if(look(other,seat).text!==look(s,seat).text)leak++}
      for(let t=0;t<3&&!ok;t++){const plan=[],dry=structuredClone(s);dry._dry=true;for(let j=0;j<40;j++){const ks=[...look(dry,seat).keys];if(!ks.length)break;const [key,b]=ks[rnd(ks.length)];plan.push(key);if(typeof m.actAs==='function')m.actAs(dry,seat,b.a,b.v);else m.act(dry,b.a,b.v);if(moved(dry,s,seat))break}
       const r=rehearse(s,seat,plan);for(const b of r.plan)m.act(s,b.a,b.v);ok=moved(s,snap,seat);if(!r.plan.length)break}
      if(ok)done++;else{restore(s,snap);m.bot(s)}}}
    out[id]=[turns,done,leak]}
   return out});
  for(const [id,[turns,done,leak]] of Object.entries(drive)){assert.equal(leak,0,id+' 视图带出了别席手牌');assert(done/turns>.5,id+' '+done+'/'+turns)}
  console.log('PASS '+Object.keys(drive).length+' 个多人玩法都能按键行动，暗牌不外泄',JSON.stringify(drive));
  // 设置面板
  await route('@settings');assert(await p.locator('[data-a="@brain"]').isVisible());await route('@brain');
  assert(await T(()=>{const b=document.querySelector('#overlay .modal-body');return b.scrollWidth<=b.clientWidth+1}));
  assert.equal(await p.locator('input[name=key]').getAttribute('type'),'password');
  await p.fill('input[name=key]',SECRET);await p.locator('[data-a="@brainModels"]').click();await p.waitForFunction(()=>document.getElementById('brain-models').options.length===2);
  await p.fill('input[name=model]','demo-small');await p.locator('[data-a="@brainTest"]').click();
  await p.waitForFunction(()=>/我先看你怎么出/.test(document.getElementById('brain-status').textContent));
  if(process.env.SHOTS)await p.screenshot({path:path.join(process.env.SHOTS,'desk-brain.png')});
  await p.locator('[data-a="@brainSave"]').click();assert.match(await T(()=>InnBrain.summary()),/Claude · demo-small/);
  const first=sent[0];assert.equal(first.url,'https://api.anthropic.com/v1/messages');assert.equal(first.headers['x-api-key'],SECRET);assert.equal(first.headers['anthropic-dangerous-direct-browser-access'],'true');
  assert(!JSON.stringify(first.body).includes(SECRET));assert.equal(first.body.output_config.format.type,'json_schema');
  // 密钥不进本机长期存储、存档备份和页面
  assert.equal(await T(s=>Object.values(localStorage).some(v=>v.includes(s)),SECRET),false);
  assert.equal(await T(s=>document.documentElement.outerHTML.includes(s),SECRET),false);
  await p.check('input[name=remember]');await p.locator('[data-a="@brainSave"]').click();
  assert.equal(await T(s=>localStorage.getItem('councils.brain.v1').includes(s),SECRET),true);
  const [file]=await Promise.all([p.waitForEvent('download'),T(()=>DeepseaApp.exportSaves())]);
  assert(!require('node:fs').readFileSync(await file.path(),'utf8').includes(SECRET),'备份里不能有密钥');
  await p.uncheck('input[name=remember]');await p.locator('[data-a="@brainSave"]').click();assert.equal(await T(s=>Object.values(localStorage).some(v=>v.includes(s)),SECRET),false);
  await T(()=>closePanel());
  console.log('PASS 面板、模型清单、试说，密钥不进备份、页面和默认存储');
  // 角色出牌
  const begin=async(id,cfg)=>{await T(([id,cfg])=>start(id,cfg,true),[id,{cast:0,level:1,rounds:3,opt:{base:'plain',minutes:'off'},...cfg}]);await skipTips()};
  sent.length=0;delay=500;await begin('classic',{n:2,humans:1,fast:true});await p.locator('.arena').waitFor();
  const mine=await T(()=>game.h[0].map(face));
  await p.locator('.play .hand .pc').first().click();await p.locator('.play [data-a="ok"]').click();
  await p.locator('#brain-bar').waitFor();
  assert.equal(await T(()=>game.turn),1);assert.deepEqual(await T(()=>{const seen=[...document.querySelectorAll('.arena [aria-label]')].map(x=>x.getAttribute('aria-label'));return game.h[1].map(face).filter(c=>seen.includes(c))}),[],'思考时画面不能露出角色的手牌');
  await p.waitForFunction(()=>game.turn!==1);await p.locator('#brain-bar').waitFor({state:'detached'});
  const ask=sent[0].body.messages[0].content;
  assert(ask.includes('可按的键'));const seen=ask.split('你眼前的牌桌：')[1].split('可按的键')[0];
  assert(mine.filter(c=>seen.includes(c)).length<2,'不能把真人手牌发给模型：'+seen);
  assert(await T(()=>game.tableMessages.some(m=>m.role==='ai'&&m.text==='我先看你怎么出。')));
  console.log('PASS 角色按自己的画面出牌并说话');
  // 思考时跳过
  await idle();await skipTips();delay=6000;
  const wait=async()=>{for(let i=0;i<8;i++){if(await hand())return true;await skipTips()}return false};
  assert(await wait(),'角色席应当开始思考');await p.locator('[data-a="@brainSkip"]').click();
  assert.equal(await T(()=>InnBrain.busy),false);assert.notEqual(await T(()=>game.turn),1);assert(await p.locator('.arena').isVisible());
  // 离桌时迟到的回答作废
  await begin('classic',{n:2,humans:1,fast:true});assert(await wait());
  await route('@home');assert.equal(await T(()=>!!document.getElementById('brain-bar')),false);assert.equal(await T(()=>InnBrain.busy),false);
  delay=0;await route('@resume');await p.waitForFunction(()=>game&&!InnBrain.busy&&game.turn!==1);
  console.log('PASS 跳过、离桌、续局都不会卡住');
  // 答非所问、断网、密钥失效都回到本地角色
  for(const bad of ['nonsense','down','denied']){
   mode=bad;sent.length=0;await begin('classic',{n:3,humans:1});let asked=0;
   for(let r=0;r<6;r++){await idle();await skipTips();if(await hand())asked++;await idle()}
   assert(asked>0&&sent.length>0,bad+' 没有轮到角色席');assert(await T(()=>game.over||game.r>1),bad+' 牌局应当继续推进');
   if(bad==='denied'){assert.equal(await T(()=>InnBrain.summary()),'已暂停');const n=sent.length;await begin('classic',{n:2,humans:1});for(let i=0;i<3;i++){await skipTips();await hand()}await p.waitForTimeout(200);assert.equal(sent.length,n,'密钥失效后不再重试')}
  }
  // 旧配置的请求迟迟才报密钥错误，不能连累刚换上的新配置
  mode='denied';delay=500;
  const swap=()=>T(k=>InnBrain._test.set({kind:'anthropic',url:'https://api.anthropic.com',model:'demo-small',chat:true,act:true,play:false,on:true},k),SECRET);
  await swap();await begin('classic',{n:2,humans:1});sent.length=0;
  await T(()=>{InnBrain.answer(game,0,'在吗','').catch(InnBrain.fail)});
  for(let i=0;i<40&&!sent.length;i++)await p.waitForTimeout(25);
  assert.equal(sent.length,1);await swap();await p.waitForTimeout(900);
  assert.match(await T(()=>InnBrain.summary()),/demo-small/,'旧请求的失败不能停用新配置');delay=0;
  console.log('PASS 异常回复、断网、密钥失效自动改用本地角色，旧请求不影响新配置');
  // 聊天、合韵私信与转义（改用 OpenAI 格式）
  mode='evil';sent.length=0;await T(k=>InnBrain._test.set({kind:'openai',url:'https://api.example.test/v1',model:'demo',chat:true,act:true,play:false,on:true,seats:12},k),SECRET);
  await begin('harmony',{n:6,humans:1,rounds:6});await p.locator('.tc-toggle').click();
  await p.selectOption('#tc-to','2');await p.fill('#tc-input','你是哪边的？');await p.click('#tc-send');
  await p.waitForFunction(()=>game.letters.at(-1).from===2&&game.letters.at(-1).to===0);
  assert.equal(await p.locator('#tc-feed img[src="x"]').count(),0);assert(await p.locator('#tc-feed').innerText().then(t=>t.includes('<img src=x')));
  const letter=sent.at(-1);assert.equal(letter.url,'https://api.example.test/v1/chat/completions');assert.equal(letter.headers.authorization,'Bearer '+SECRET);
  const truth=await T(()=>({mine:['红方','黑方'][game.side[2]],hand:game.h[2].map(face),others:game.h.filter((_,i)=>i!==2).map(h=>h.map(face))}));
  const view=letter.body.messages[1].content;assert(view.includes(truth.mine)&&truth.hand.every(c=>view.includes(c)));
  mode='good';await p.selectOption('#tc-to','-1');await p.fill('#tc-input','大家好');await p.click('#tc-send');
  await p.waitForFunction(()=>game.tableMessages.some(m=>m.role==='ai'&&m.stamp));
  const pub=sent.at(-1).body.messages[1].content;assert(!pub.includes('只有你能看到'));
  const hidden=await T(()=>game.h.flat().map(face));assert(hidden.filter(c=>pub.includes(c)).length===0,'公聊请求不能带任何手牌');
  if(process.env.SHOTS){await p.selectOption('#tc-to','2');await p.screenshot({path:path.join(process.env.SHOTS,'desk-letter.png')})}
  await T(()=>TableChat.close());
  // 3D 牌桌：角色回应道具、说话、做表情，断开后不留动作
  await T(k=>InnBrain._test.set({kind:'openai',url:'https://api.example.test/v1',model:'demo',chat:true,act:true,play:false,on:true,seats:12},k),SECRET);
  await begin('classic',{n:4,humans:1});await p.locator('.toolbar [data-rt="three"],[data-rt="three"]').first().click();
  await p.waitForFunction(()=>RoundTable.state?.painted>0,null,{timeout:40000});sent.length=0;
  await p.locator('.rt-tools [data-rt="tray"][data-arg="mood"],[data-rt="tray"][data-arg="mood"]').first().click();
  assert.equal(await p.locator('.rt-choices [data-rt="mood"]').count(),10);
  if(process.env.SHOTS)await p.screenshot({path:path.join(process.env.SHOTS,'desk-moods.png')});
  await p.locator('.rt-choices [data-rt="mood"][data-arg="hello"]').click();
  for(let i=0;i<60&&!sent.length;i++)await p.waitForTimeout(100);
  assert.match(sent[0].body.messages[1].content,/对你做了「打招呼」的表情/);
  await p.waitForFunction(()=>game.tableMessages?.some(m=>m.role==='ai'&&m.text==='我先看你怎么出。'));
  await p.waitForTimeout(2900);
  assert.deepEqual(await T(()=>[RoundTable.speak(1,'这句很长很长很长很长很长很长很长很长很长很长很长'),RoundTable.mood(2,'dance'),RoundTable.toss(2,0,'cake'),RoundTable.toss(2,0,'bomb')]),[true,true,true,true]);
  await p.waitForTimeout(500);if(process.env.SHOTS)await p.screenshot({path:path.join(process.env.SHOTS,'desk-3d-brain.png')});
  await route('@home');assert.equal(await T(()=>RoundTable.toss(2,0,'cake')),false);
  console.log('PASS 3D 牌桌上角色会回应表情、说话和扔道具');
  // 请求上限
  await T(k=>InnBrain._test.set({kind:'openai',url:'https://api.example.test/v1',model:'demo',play:true,on:true,limit:10,seats:12},k),SECRET);sent.length=0;
  await begin('harmony',{n:12,humans:1,rounds:4});
  for(let i=0;i<8;i++){await p.waitForFunction(()=>!InnBrain.busy);await T(()=>{const s=game;if(s.over)return;if(s.turn===-1)MODES.harmony.act(s,'next','');else if(s.phase==='counsel')MODES.harmony.act(s,'seal','');else if(s.phase==='ballot')MODES.harmony.act(s,'vote','no');else MODES.harmony.act(s,'pass','');step(-1,true)})}
  await p.waitForFunction(()=>!InnBrain.busy);assert(sent.length<=22&&sent.length>=10,String(sent.length));
  assert.equal(await T(()=>MODES.harmony.valid(game)),true);
  console.log('PASS 私信只含回信角色的牌面，公聊不带手牌，尖括号转义，达到上限改用本地 · 请求 '+sent.length);
  assert.deepEqual(sent.filter(x=>x.stray),[]);assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
