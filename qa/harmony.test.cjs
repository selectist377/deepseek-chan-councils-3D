'use strict';
const assert = require('node:assert/strict');
const {MODES,make,red,val,firstSeatWon} = require('../testkit');
const h = MODES.harmony;
const {judge,value,classify,botInput,votePass,allowed} = h._test;
const table = (n=4,rounds=40,opt={}) => make('harmony',{n,humans:n,rounds,opt:{minutes:'off',...opt}});
const valid = s => assert(h.valid(JSON.parse(JSON.stringify(s))),s.phase+' 第 '+s.r+' 轮存档');
const all = (s,fn) => s.side.forEach((_,i)=>fn(i));
function council(s,plans=[]){
  assert.equal(s.phase,'counsel');
  all(s,i=>{
    if(plans[i])assert(h.actAs(s,i,'plan',plans[i]));
    assert(h.actAs(s,i,'seal'));
  });
  valid(s);
}
function play(s,picks=[]){
  assert.equal(s.phase,'commit');
  all(s,i=>{
    if(picks[i]==null)assert(h.actAs(s,i,'pass'));
    else {
      assert(h.actAs(s,i,'card',String(picks[i])));
      assert(h.actAs(s,i,'ok'));
    }
  });
  valid(s);
}
function next(s){
  assert.equal(s.phase,'result');
  assert(h.act(s,'next'));
  valid(s);
}
// 固定一手示例牌时从两副牌里抽走相应实牌，避免改变总数。
function dealFirst(s,shown){
  const pool=[...s.h.flat(),...s.pile], rest=shown.map(c=>{
    assert(pool.includes(c));
    return pool.splice(pool.indexOf(c),1)[0];
  });
  s.h=rest.map(c=>[c,pool.pop()]);s.pile=pool;
  valid(s);
}
assert.deepEqual(h.sizes,[4,6,8,10,12]);
for(const n of [0,2,3,5,7,9,11,13,14])assert.throws(()=>table(n));
for(const n of h.sizes){
  const s=table(n);
  assert.equal(s.side.reduce((a,b)=>a+b),n/2);
  assert.equal(s.job.reduce((a,b)=>a+b),n/2);
  assert.equal(s.pile.length,108-2*n);
  assert(s.h.every(v=>v.length===2));
  valid(s);
  for(let k=0;k<=n;k++){
    assert.equal(votePass(0,k,n),k>n/2);
    assert.equal(votePass(1,k,n),k<=n/2);
  }
  while(!s.over){
    council(s);
    play(s,s.side.map(()=>0));
    assert(s.r<=Math.floor((108-2*n)/n)+1);
    if(!s.over)next(s);
  }
  assert.equal(s.r,Math.floor((108-2*n)/n)+1);
  assert.match(s.resultReason,/无法补齐/);
  assert.equal(s.pile.length,0);
}
{
  const s=table();
  s.side=[0,1,0,1];s.job=[0,0,1,1];
  dealFirst(s,[38,8,42,14]); // ♠K、♥9、♣4、♦2。每人都出了另一方的牌。
  council(s);play(s,[0,0,0,0]);
  assert.deepEqual(s.outcome.groups.map(g=>g.total),[6,9]);
  assert.deepEqual(s.score,[0,1,0,1]);
  assert.equal(s.snapshot,null);
  assert.equal(judge(s,[12,1,1,null]).groups[0].total,8);
  assert.equal(judge(s,[12,52,31,null]).groups[0].total,7);
  assert.equal(judge(s,[12,52,31,null]).winner,0);
  assert.equal(judge(s,[52,null,null,null]).winner,-1);
  assert.equal(judge(s,[53,39,39,null]).groups[1].total,1);
  assert.equal(judge(s,[0,26,null,null]).winner,-1);
  assert.equal(judge(s,[0,null,null,null]).winner,0);
  for(let a=0;a<54;a++)for(let b=0;b<54;b++){
    const g=judge(s,[a,b]).groups;
    for(const [idx,color] of [true,false].entries()){
      const values=[a,b].filter(c=>red(c)===color).map(val);
      assert.equal(g[idx].total,Math.ceil(values.reduce((a,b)=>a+b,0)/(values.length||1)));
    }
  }
}
{
  const s=table(4,12,{revealEvery:'2'});
  dealFirst(s,[52,8,19,53]);
  for(const [round,empty,card] of [[1,1,null],[2,2,null],[3,2,0],[4,3,null],[5,3,1],[6,4,null]]){
    council(s);play(s,card===0?[0]:card===1?[null,0]:[]);
    assert.equal(s.emptyCount,empty);
    assert.equal(s.snapshot?.round||0,round-round%2);
    if(round===3)assert.deepEqual(s.outcome.shown,[52,null,null,null]);
    if(round===5)assert.deepEqual(s.snapshot.totals,[0,0,0,0]);
    if(round<6){assert(!s.over);next(s)}
  }
  assert.match(s.resultReason,/累计第 4 次/);
  assert.equal(s.r,6);
  assert.deepEqual(s.winningSeats,s.score.flatMap((p,i)=>p===Math.max(...s.score)?[i]:[]));
  assert(!h.actAs(s,1,'next'));assert(!h.tick(s));
}
{
  const s=table();
  s.score=[0,3,3,1];s.side=[1,0,0,1];s.job=[0,0,0,1];
  assert.deepEqual(classify(s).leaders,[1,2]);
  assert.deepEqual(classify(s).winners,[1,2]);
  s.score=[3,2,2,0];s.side=[0,0,1,1];s.job=[0,1,0,1];
  assert.deepEqual(classify(s).winners,[0,1]);
  s.job=[0,0,0,1];
  assert.deepEqual(classify(s).winners,[0,1,2]);
  s.side=[0,0,0,1];s.job=[0,0,0,0];
  assert.deepEqual(classify(s).winners,[0,3]);
  s.score=[0,3,3,1];s.r=3;
  h.end(s,'终局测试');
  assert(!firstSeatWon(s));
  assert.equal(s.over.headline,'并列第一 · 共同获胜');
  assert.deepEqual(s.winningSeats,[1,2]);valid(s);
}
for(const [role,no,pass] of [[0,2,false],[0,3,true],[1,2,true],[1,3,false]]){
  const s=table();s.job=[role,role,1-role,1-role];
  council(s,['p8','p0','stay','stay']);
  assert.equal(s.phase,'ballot');
  const before=h.viewFor(s,-1);
  assert(!before.includes('仅自己可见'));
  assert.equal(s.powerAt.filter(v=>!v).length,1);
  assert.equal(s.powerAt[s.motion.plan===8?0:1],0);
  assert(!h.actAs(s,1,'vote','?'));
  all(s,i=>assert(h.actAs(s,i,'vote',i<no?'no':i===no?'abstain':'yes')));
  assert.equal(s.tally.no,no);
  assert.equal(s.tally.passed,pass);
  assert.equal(s.nextPlan,pass?s.motion.plan:-1);
  assert.equal(s.piece,-1);
  valid(s);
}
for(const kind of ['defect','switch']){
  const s=table(4,6,{revealEvery:'0'});
  s.side=[0,0,1,1];s.job=[0,1,0,1];s.powerAt[0]=0;
  assert(!h.actAs(s,0,'plan','p0'));
  assert(h.actAs(s,0,'plan',kind));
  assert(h.actAs(s,0,'seal'));
  assert.equal(s.side[0],0);assert.equal(s.job[0],0);
  assert(!h.actAs(s,0,'plan','stay'));
  for(const i of [3,2,1])assert(h.actAs(s,i,'seal'));
  assert.equal(s.side[0],+(kind==='defect'));assert.equal(s.job[0],+(kind==='switch'));
  assert.equal(s.powerAt[0],2);
  assert(!botInput(s,0).available);
  assert(!h.actAs(s,0,'plan','p1'));
  play(s,[null,0]);next(s);
  assert.equal(s.snapshot,null);
  assert(botInput(s,0).available);
  assert(!allowed(s,0,'defect'));assert(!allowed(s,0,'switch'));
  council(s,['p3']);assert.equal(s.nextPlan,3);assert.equal(s.powerAt[0],0);
}
assert.equal(h.plans.length,9);
for(let i=0;i<h.plans.length;i++){
  const s=table(8,4);
  council(s,['p'+i]);assert.equal(s.phase,'commit');assert.equal(s.nextPlan,i);
  assert.equal(s.piece,-1);play(s);
  const before=s.h.flat().sort((a,b)=>a-b);
  next(s);assert.equal(s.piece,i);assert.equal(s.nextPlan,-1);
  assert(s.effect);
  if(i===0||i===1)assert(s.privateNote.every(Boolean));
  if(i!==6)assert.deepEqual(s.h.flat().sort((a,b)=>a-b),before);
  if(i===2){
    const [a,b]=s.mapping;
    assert.notEqual(a,b);assert.equal(value(s,a-1),b);assert.equal(value(s,b-1),a);
  }
  if(i===3)assert.equal(Math.abs(value(s,8)-9),1);
  if(i===4)assert.deepEqual(s.redCounts,s.h.map(hand=>hand.filter(red).length));
  if(i===5){
    assert.equal(judge(s,[1,null]).winner,1);
    assert.equal(judge(s,[1,26]).winner,0);
    assert.equal(judge(s,[52]).winner,-1);
  }
  if(i===7)assert.equal(judge(s,[8,1]).groups[0].total,5);
  assert.equal(value(s,52),0);assert.equal(value(s,53),0);
  council(s);play(s,[0]);next(s);assert.equal(s.piece,-1);
  assert.equal(s.effect,'');assert(s.privateNote.every(v=>!v));
}
{
  const s=table(4,1,{variation:'1'});
  assert(!allowed(s,0,'p0'));
  for(const [cards,bonus] of [[[0,13,0,13],1],[[52,52],0],[[0,26],0]])assert.equal(judge(s,cards).groups[0].bonus,bonus);
  s.cfg.opt.variation='2';
  assert.deepEqual(judge(s,[0,26]).groups.map(v=>v.bonus),[1,1]);
  assert.equal(judge(s,[12,52]).groups[0].bonus,0);
  assert.equal(judge(s,[52]).groups[0].bonus,0);
  council(s);play(s);assert.match(s.resultReason,/轮上限/);assert(firstSeatWon(s));
}
{
  const s=table(4,6,{minutes:'10'});s.job=[0,0,1,1];
  assert(Math.abs(s.until-Date.now()-420000)<1000);
  assert(h.actAs(s,2,'plan','p4'));assert(h.actAs(s,2,'seal'));
  assert(h.actAs(s,3,'plan','p6'));assert(h.actAs(s,3,'seal'));
  assert(h.actAs(s,1,'plan','defect'));
  assert(!h.tick(s));s.until=1;assert(h.tick(s));assert.equal(s.phase,'ballot');
  assert(!s.change[1]);assert(Math.abs(s.until-Date.now()-60000)<1000);
  assert(h.actAs(s,3,'vote','no'));s.until=1;h.tick(s);
  assert.deepEqual(s.tally,{yes:0,no:1,abstain:3,passed:true});
  assert(Math.abs(s.until-Date.now()-120000)<1000);
  assert(h.actAs(s,2,'card','1'));assert(h.actAs(s,2,'ok'));
  const c=s.h[2][1];s.until=1;h.tick(s);
  assert.deepEqual(s.outcome.shown,[null,null,c,null]);assert.equal(s.until,0);
  valid(s);
}
{
  const s=table();s.cfg.humans=2;
  const own=botInput(s,2);
  s.side[0]=1-s.side[0];s.job[1]=1-s.job[1];s.h[0].reverse();s.score[0]=1;
  h.actAs(s,0,'plan','p2');h.actAs(s,0,'seal');
  assert.deepEqual(botInput(s,2),own);
  assert(h.whisper(s,0,1,'请反对'));assert.deepEqual(botInput(s,2),own);
  assert(h.whisper(s,1,2,'投票赞成'));assert.equal(botInput(s,2).advice,'投票赞成');
  assert.equal(s.letters.length,3);
  assert(!h.whisper(s,0,0,'自己'));assert(!h.whisper(s,2,1,'冒名'));assert(!h.whisper(s,1,8,'越界'));
  assert(!h.whisper(s,0,2,'超'.repeat(161)));
  const hidden=h.viewFor(s,-1);
  for(const key of ['请反对','hy-person','data-a="seal"','暗扣一张'])assert(!hidden.includes(key));
  for(const mutate of [x=>x.pile.pop(),x=>x.h[0].push(2),x=>x.emptyCount=5,x=>x.ticket.pop(),x=>x.side[0]=-1,x=>x.cfg.opt.variation='4']){
    const copy=structuredClone(s);
    mutate(copy);assert(!h.valid(copy));
  }
}
console.log('风华合韵通过 · 五档席位、双副牌、2916 组点数、九条方针及变奏、密票门槛、换身份延迟、超时、累计空轮和并列者共赢');
