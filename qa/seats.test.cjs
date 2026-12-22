'use strict';
const assert=require('node:assert/strict');
const {MODES,make,face,red,val,who}=require('../testkit.js');
const act=(s,a,v='')=>MODES[s.id].act(s,a,String(v));
const view=s=>MODES[s.id].view(s);
const policies=['底牌交易','临界宣告','换位思考','物极必反','局部微操','定向调节','互通有无','低位妥协','风云突变'];
function choose(s,cs){
 const before=s.turn;for(const c of cs)act(s,'card',c);
 act(s,'ok');assert.notEqual(s.turn,before,'应能确认合法选择');
}
function rng(seed,fn){
 const saved=Math.random;
 Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 try{return fn()}finally{Math.random=saved}
}
function complete(cs){
 assert.equal(cs.length,54);assert.equal(new Set(cs).size,54);
 assert(cs.every(c=>Number.isInteger(c)&&c>=0&&c<54));
}
function checkPiles(s){
 const held=i=>s.h[i].concat(s.phase==='reveal'?[]:s.play[i]);
 complete(s.pile.concat(s.bin,s.fighters.flatMap(held)));
 if(s.id==='referee')complete(s.other.concat(s.otherBin,held(s.ref)));
}
function teamFixture(event,plays=[7,32,null,null]){
 const s=make('team');s.red=0;s.evt=event;s.h=plays.map((c,i)=>[c??i+39,15+i]);
 plays.forEach(c=>choose(s,c==null?[]:[c]));assert.equal(s.turn,-1);return s;
}
function testEventEffects(){
 const j=event=>teamFixture(event).j;
 assert.deepEqual([j({}).r,j({}).b],[8,7]);
 assert.equal(j({change:[8,1]}).r,1);
 assert.equal(j({change:[8,7]}).b,8);
 assert.equal(j({low:true}).w,1);
 assert.equal(j({delta:1}).r,9);assert.equal(j({delta:-1}).b,8);
 assert.equal(j({invert:1}).b,-7);assert.equal(j({invert:0}).r,-8);
 assert.equal(j({color:true}).nr,0);
 assert.equal(teamFixture({floor:true},[6,32,7,null]).j.r,7);
 assert.equal(teamFixture({mono:true},[3,null,null,null]).j.w,1);
 const double=teamFixture({mono:true},[52,null,null,null]).j;
 assert(double.rev&&double.swap);assert.equal(double.w,0);
 assert.equal(teamFixture({delta:1},[52,32,null,null]).j.r,0);
 const pass=teamFixture({mono:true},[null,null,null,null]);
 assert.equal(pass.j.w,-1);assert(pass.extra);assert.deepEqual(pass.score,[.5,1,.5,1]);
 const temp=teamFixture({exchange:true});assert.deepEqual(temp.score,[0,.5,0,.5]);
 act(temp,'next');assert.deepEqual(temp.evt,{});assert.equal(temp.red,1);
 const short=teamFixture({},[1,2,28,30]);short.pile=[9];
 const old=JSON.stringify(short.h);act(short,'next');assert(short.over);assert.equal(JSON.stringify(short.h),old);
}
function testReferee(){
 const s=make('referee',{opt:{seat:'judge'}});
 s.h=[[4,52,27,28],[12,30,2,5],[32,37,8,9]];
 act(s,'ok');assert.equal(s.turn,0);
 act(s,'card',52);act(s,'ok');assert.equal(s.turn,0,'裁判必须覆盖两色');
 act(s,'card',4);assert.deepEqual(s.sel,[4]);act(s,'card',27);act(s,'ok');
 choose(s,[12,30]);choose(s,[32]);
 assert.equal(s.j.w,0);assert.equal(s.j.nr,1);assert.equal(s.j.nb,2);
 assert.deepEqual(s.score,[.5,1,0],'攻方异色 5 同点，守方 7 超过裁定 2');
 assert.match(s.details[1],/同点/);
 s.pile=[0];s.other=[11];act(s,'next');assert(s.over);
 assert.deepEqual(s.h.map(h=>h.length),[3,3,3],'两副牌堆各自补到用尽');
 const b=make('referee');b.h=[[0,1,2,3],[37,36,35,34],[52,30,5,6]];
 b.evt={change:[1,13]};choose(b,[0]);choose(b,[37]);choose(b,[52,30]);
 assert.equal(b.j.w,0);assert.equal(b.j.j,0);assert.equal(b.j.r,13);
 assert.match(b.details[1],/己色和 1，裁定 0/);assert.equal(b.score[2],0);
 const missing=make('referee');missing.h=[[52,0,1,2],[26,27,28,29],[40,41,42,43]];
 choose(missing,[52]);choose(missing,[26]);choose(missing,[40]);assert.equal(missing.score[2],1);
}
function testSettings(){
 for(const id of ['team','referee']){
  const mode=MODES[id];assert.match(mode.options,/name="policy"/);assert.match(mode.options,/value="random"/);
  for(const [k,p] of policies.entries()){
   assert(mode.options.includes(`value="${k}">固定 · ${p}`));assert(mode.help.includes(p));
   const s=make(id,{opt:{policy:String(k)}});assert.equal(s.evt.id,k);assert(view(s).includes(p));
   if(k===2){assert.equal(new Set(s.evt.change).size,2);assert(s.evt.change.every(n=>n>=1&&n<=13))}
   if(k===6){assert.equal(s.evt.stats.length,s.cfg.n);for(const item of s.evt.stats)assert(view(s).includes(item))}
  }
  const s=make(id,{humans:mode.seats,opt:{policy:'1'}});
  const high=s.evt.text.includes('最高');
  for(let i=0;i<s.cfg.n;i++){
   const prev=(i+s.cfg.n-1)%s.cfg.n,c=s.evt.show[prev];
   assert.equal(val(c),(high?Math.max:Math.min)(...s.h[prev].concat(s.play[prev]).map(val)));
   assert(view(s).includes(`仅你可见 · ${who(s,prev)} 展示了 ${face(c)}`));
   assert.equal((view(s).match(/展示了/g)||[]).length,1);assert(!s.log.some(t=>t.includes(face(c))));
   mode.bot(s);
  }
  assert(!view(s).includes('仅你可见'));
  const early=make(id,{opt:{policy:'1'}});mode.bot(early);mode.end(early);
  assert.doesNotMatch(view(early),/仅你可见|class="pc |data-a="ok"/);
  const cfg={opt:{seat:'judge'}};
  const plain=rng(38,()=>make(id,cfg)),trade=rng(38,()=>make(id,{opt:{...cfg.opt,policy:'0'}}));
  const n=Number(trade.evt.text.match(/\d+/)[0]);assert(n>=1&&n<=(id==='team'?2:4));
  const g=plain.fighters;
  g.forEach((i,j)=>assert.equal(trade.h[i].filter(c=>plain.h[g[(j+g.length-1)%g.length]].includes(c)).length,n));
  if(id==='referee')assert.deepEqual(trade.h[trade.ref],plain.h[plain.ref]);
 }
}
function simulate(){
 let games=0,steps=0;const variants=new Set();
 for(const id of ['team','referee'])for(const policy of ['',...policies.map((_,i)=>String(i)),'random'])for(let level=0;level<=2;level++){
  const mode=MODES[id];let s=make(id,{level,rounds:32,opt:{seat:level===1?'judge':'attack',policy}}),n=0,judgeScore=0;
  while(!s.over){
   assert(++n<200);checkPiles(s);assert.equal(typeof view(s),'string');
   if(s.evt.id===8)variants.add(s.evt.exchange?'exchange':s.evt.color?'color':s.evt.invert!=null?'invert':'mix');
   if(s.turn===-1){
    if(id==='team'){assert.equal(s.score[0],s.score[2]);assert.equal(s.score[1],s.score[3])}
    else{assert([0,.5,1].includes(s.score[s.ref]-judgeScore));judgeScore=s.score[s.ref]}
    act(s,'next');
   }else mode.bot(s);
   s=JSON.parse(JSON.stringify(s));
  }
  checkPiles(s);assert(s.over.headline);assert(!view(s).includes('data-a="next"'));steps+=n;games++;
 }
 assert.deepEqual([...variants].sort(),['color','exchange','invert','mix']);
 console.log(`多人议席 · ${games} 局，${steps} 步。九条方针、三档电脑、逐步存档与独立牌堆通过。`);
}
rng(20261216,()=>{testSettings();testEventEffects();testReferee();simulate()});
