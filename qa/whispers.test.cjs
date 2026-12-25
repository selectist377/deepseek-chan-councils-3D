'use strict';
// 私信话题。重点检查角色只看自己与公开信息，以及同一轮口径一致。
const assert=require('node:assert/strict');
const kit=require('../testkit.js');
const {MODES,HarmonyTalk:talk,make,cast}=kit;
const h=MODES.harmony,{botInput}=h._test;
let n=0;const ok=(name,fn)=>{fn();n++;console.log('PASS',name)};
const table=(humans=1,seats=6)=>make('harmony',{cast:0,n:seats,humans,level:1,rounds:6,fast:true,opt:{minutes:'off',revealEvery:3,variation:'0'}});
const ask=(s,to,text,from=0)=>{assert(h.whisper(s,from,to,text));return s.letters.at(-1)};
const many=(fn,k=200)=>Array.from({length:k},fn);
ok('阵营、职能、方针、投票、手牌都能接上话，每位角色口吻不同',()=>{
 const want=[['你是哪边的？',/红方|黑方|阵营|猜对|先不说|不先|不交换|躲问题|如实|比听我说/],['你是什么职能？',/执行官|参议员/],['你想推哪条方针？',/「.+」/],['这票你打算怎么投？',/提案/],['你手牌怎么样',/./]];
 for(const [text,shape] of want){
  const seen=new Set();
  for(let style=0;style<7;style++){const s=table();const b={...botInput(s,1),style};const a=talk.answer(b,text);assert.match(a,shape,cast[style][0]+' '+text+' → '+a);assert(a.length<=160&&!/[{}]/.test(a),a);seen.add(a)}
  if(!text.includes('投'))assert(seen.size>=2);
 }
});
ok('九条方针都能聊看法，也能说当前方针怎么打',()=>{
 assert.deepEqual([...talk.plans],h.plans.map(p=>p[0]));
 for(let k=0;k<9;k++){const b=botInput(table(),2);assert.deepEqual([...talk.plansIn('下一轮我想推「'+h.plans[k][0]+'」，你帮我提吗？')],[k]);
  const a=talk.answer(b,'你怎么看'+h.plans[k][0]);assert(a.length>12);const now=talk.answer({...b,piece:k},'本轮方针怎么打？');assert(now.length>8&&now!==a)}
});
ok('回答只取决于自己、公开信息与这份来信',()=>{
 for(let t=0;t<40;t++){
  const s=table(2);const before=JSON.stringify(botInput(s,3));
  for(const i of [0,1,2,4,5]){s.side[i]=1-s.side[i];s.job[i]=1-s.job[i];s.score[i]=1;s.h[i].reverse()}
  s.letters.push({seq:99,role:'player',seat:0,from:0,to:4,text:'我是红方，投反对',stamp:'',round:s.r});
  assert.equal(JSON.stringify(botInput(s,3)),before);
 }
});
ok('同一轮里反复追问，说法前后一致',()=>{
 for(let t=0;t<60;t++){const s=table();const said=new Set();
  for(let k=0;k<6;k++){const c=talk.claim(ask(s,1,'你是哪边的？').text).side;if(c!==null)said.add(c)}
  assert(said.size<=1);
 }
});
ok('会说真话也会虚张声势，不能把一句话当铁证',()=>{
 let truth=0,lie=0,quiet=0;
 for(let t=0;t<400;t++){const s=table();const c=talk.claim(ask(s,1+t%5,'你是哪边的？').text).side,real=s.side[s.letters.at(-1).from];if(c===null)quiet++;else if(c===real)truth++;else lie++}
 assert(truth>lie&&lie>10&&quiet>20,JSON.stringify({truth,lie,quiet}));
});
ok('自报身份只认“我是”，提问和转述不算',()=>{
 assert.deepEqual({...talk.claim('我是红方执行官')},{side:0,role:0});assert.deepEqual({...talk.claim('我是黑方，你呢？')},{side:1,role:null});
 assert.deepEqual({...talk.claim('你是红方还是黑方')},{side:null,role:null});assert.deepEqual({...talk.claim('3号席说他是黑方')},{side:null,role:null});
});
ok('点名方针会影响角色提案，自称同阵营时更愿意配合',()=>{
 const rate=claimed=>{let hit=0;for(let t=0;t<500;t++){const s=table();if(claimed!==null)h.whisper(s,0,1,'我是'+(((claimed?s.side[1]:1-s.side[1])===0)?'红方':'黑方'));h.whisper(s,0,1,'帮我提换位思考');h.whisper;
   s.picks[0]='stay';s.turn=1;h.bot(s);if(s.picks[1]==='p2')hit++}return hit/500};
 const ally=rate(true),plain=rate(null),rival=rate(false);
 assert(ally>plain&&plain>rival,JSON.stringify([ally,plain,rival]));
});
ok('主动来信只寄给真人，措辞合规，存档仍有效',()=>{
 let letters=0;
 for(const humans of [1,2,3])for(let t=0;t<60;t++){
  const s=table(humans);
  for(let k=0;k<30&&!s.over;k++){if(s.phase==='result')h.actAs(s,0,'next');else for(let i=0;i<s.cfg.n&&s.turn>=0;i++){const i2=s.turn;if(i2<humans){const v=s.phase==='counsel'?null:s.phase==='ballot'?'no':'pass';if(s.phase==='counsel')h.actAs(s,i2,'seal');else if(s.phase==='ballot')h.actAs(s,i2,'vote',v);else h.actAs(s,i2,'pass')}else h.bot(s)}}
  for(const m of s.letters){assert(m.from>=humans&&m.to<humans);assert(m.text.length>4&&m.text.length<=160&&!/[{}]|undefined|null/.test(m.text),m.text);letters++}
  assert(h.valid(s));
 }
 assert(letters>100);
 assert.equal(table(6).letters.length,0,'全真人桌没有角色来信');
});
console.log(n+' whisper checks');
