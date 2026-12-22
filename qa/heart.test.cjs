'use strict';
// 两副牌的实体数量、特殊裁定、交接顺序和暗海可见范围。
const assert = require('node:assert/strict');
const {make,MODES,firstSeatWon} = require('../testkit.js');
const M=MODES.heart;
const game=(rounds=0,opt={})=>make('heart',{n:2,humans:2,rounds,level:1,opt});
const act=(s,a,v='')=>M.act(s,a,String(v));
const step=(s,a,v='')=>{act(s,a,v);assert.ok(M.valid(s),a+' at '+s.phase)};
const clone=x=>JSON.parse(JSON.stringify(x));
function meet(s){
  const red=s.red;
  assert.equal(s.phase,'look');assert.equal(s.turn,red);
  step(s,'ask');assert.equal(s.turn,1-red);step(s,'passQuestion');
  assert.equal(s.turn,-1);assert.equal(s.phase,'meet');step(s,'next');
  assert.equal(s.turn,red);assert.equal(s.phase,'exchange');
}
function commit(s,n=1){
  assert.equal(s.phase,'commit');
  for(let i=0;i<n;i++)step(s,'select',i);
  step(s,'pledge');
}
// 对照函数独立算分。先分色算总和后按王数逐次交换，不调用游戏的 judge。
function reference(cs){
  const nums=[[],[]];
  for(const c of cs)nums[(c<26||c===52)?0:1].push(c>51?0:1+c%13);
  if(!nums[0].length)return 0;
  if(!nums[1].length)return 1;
  const mean=a=>Math.ceil(a.reduce((t,n)=>t+n,0)/a.length);
  let x=mean(nums[0]),y=mean(nums[1]);
  for(const c of cs)if(c>=52)[x,y]=[y,x];
  return x===y?-1:x>y?0:1;
}
for(const [cards,winner] of [
  [[0,12],1],[[51,53],0],[[12,52],1],[[52,52],1],[[53,53],0],
  [[0,26],-1],[[12,52,34],0],[[12,52,53,34],0],[[52,53],-1],
  [[52,53,52,51],0],[[52,52,53,53],-1],[[6,7,33],-1],
  [[12,12,51,51],-1],[[26,38,7],0],[[52,51],0]
])assert.equal(M.settle(cards).w,winner,JSON.stringify(cards));
let checked=0;
function eachCard(from,cs){
  if(cs.length>=2){assert.equal(M.settle(cs).w,reference(cs));checked++}
  if(cs.length===4)return;
  for(let c=from;c<54;c++){
    if(cs.length>=2&&cs.at(-2)===c)continue;
    eachCard(c,cs.concat(c));
  }
}
eachCard(0,[]);
console.log('PASS 每种合法的 2 至 4 张亮牌组合各一次，共',checked);
{
  const s=game();
  assert.equal(s.pile.length,46);
  assert.equal(s.sea.length,54);assert.deepEqual(s.h.map(h=>h.length),[4,4]);
  assert.equal(new Set(s.pile.concat(s.h.flat())).size,54);
  assert.equal(new Set(s.sea).size,54);
  meet(s);
  for(const bad of ['','0x1','+1','1.5','54','-2','2e0','01','3abc']){step(s,'select',bad);step(s,'pickSea',bad)}
  assert.deepEqual(s.sel,[]);assert.deepEqual(s.picks,[]);
  const old=s.h[0].slice();
  step(s,'select',0);step(s,'select',1);step(s,'select',2);
  assert.deepEqual(s.sel,[0,1]);step(s,'pickSea',old[3]);step(s,'swap');
  assert.equal(s.turn,0);step(s,'pickSea',old[2]);step(s,'swap');
  assert.equal(s.turn,1);
  assert.deepEqual(s.h[0],[old[3],old[2],old[2],old[3]]);
  assert.equal(s.sea[old[3]],old[0]);assert.equal(s.sea[old[2]],old[1]);
  step(s,'pickSea',old[2]);assert.deepEqual(s.picks,[]);
  step(s,'passSwap');step(s,'select',2);step(s,'pledge');
  assert.deepEqual(s.lock[0],[2]);assert.equal(s.cover[0].length,0);
  assert(!M.view(s).includes('heart-reveal-pair'));
  commit(s,2);assert.equal(s.phase,'result');
  assert.equal(s.cover[0][0],old[2]);assert.deepEqual(s.h[0].slice(0,3),[old[3],old[2],old[3]]);
  const a=clone(s);act(s,'pledge');assert.deepEqual(s,a);
  step(s,'next');assert.equal(s.red,1);assert.equal(s.turn,1);assert.equal(s.sealed.filter(Boolean).length,2);
  assert.equal(s.bin.length,3);
}
{
  const s=game(0,{returned:'free'});meet(s);
  const given=s.h[0][0];
  step(s,'select',0);step(s,'pickSea',5);step(s,'swap');
  step(s,'select',3);step(s,'pickSea',5);step(s,'swap');
  assert.equal(s.h[1][3],given);assert.equal(s.sealed.filter(Boolean).length,0);
}
{
  const s=game(0,{sea:'hidden'});meet(s);
  const a=M.view(s),before=s.sea.slice();s.sea.reverse();
  assert.equal(a,M.view(s),'暗海的 DOM 不随隐藏牌面变化');
  assert.equal((a.match(/data-a="pickSea"/g)||[]).length,54);
  step(s,'passSwap');assert.notDeepEqual(s.sea,before.slice().reverse());
  const card=s.h[1][0];step(s,'select',0);step(s,'pickSea',1);step(s,'swap');
  assert.equal(s.sea[s.sealed.indexOf(true)],card);
  const t=clone(s);M.act(t,'select',0);M.act(t,'pledge');
  M.act(s,'select',0);M.act(s,'select',1);M.act(s,'pledge');
  assert.equal(M.view(s),M.view(t),'另一席不能得知已扣张数');
}
{
  const s=game(0);
  for(let i=1;i<=27;i++){
    assert.equal(s.r,i);meet(s);step(s,'passSwap');step(s,'passSwap');
    const before=clone(s),pile=s.pile.slice();commit(s);commit(s);
    if(i<24){
      assert.equal(s.h[s.red].at(-1),pile.at(-1));
      assert.equal(s.h[1-s.red].at(-1),pile.at(-2));
    }
    if(i===23){assert.equal(s.pile.length,0);assert(!s.over)}
    if(i===26){assert.equal(s.h[0].length,1);assert(!s.over)}
    const win=reference([before.h[0][0],before.h[1][0]]);
    assert.deepEqual(s.score,before.score.map((n,k)=>n+Number(win<0||win===(k===s.red?0:1))));
    if(i<27)step(s,'next');
  }
  assert.ok(s.over);assert.equal(s.h[0].length,0);
  assert.equal(firstSeatWon(s),s.score[0]>s.score[1]);
}
{
  const s=game();
  for(let i=0;i<5;i++){
    meet(s);
    for(const turn of [0,1]){
      const seat=s.turn;
      if(seat===1-turn && i%2===0)throw Error('顺序错误');
      for(const k of [0,1]){step(s,'select',k);step(s,'pickSea',4*i+2*turn+k)}
      step(s,'swap');
    }
    commit(s);commit(s);step(s,'next');
  }
  for(const corrupt of [
    x=>x.sea.pop(),x=>x.sea[0]=55,x=>x.turn=-1,x=>x.sealed[0]=0,x=>x.pile.reverse().push(2),
    x=>x.h[0]=[],x=>x.lock[1]=[8],x=>x.red=1-x.red,x=>x.picks=[0],x=>x.score[0]=999
  ]){const x=clone(s);corrupt(x);assert(!M.valid(x),'拒绝破损存档')}
}
{
  let seed=282072;
  const prev=Math.random;
  Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  let states=0,emptySea=false;
  try{
    for(let n=0;n<620;n++){
      const s=game(n%3===0?1+n%18:0,{sea:n%2?'hidden':'open',returned:n%5?'keep':'free'});
      s.cfg.level=n%3;
      for(let steps=0;!s.over&&steps<250;steps++){
        const phase=s.phase;
        if(s.turn<0)act(s,'next');
        else if(n===1&&phase==='exchange'){
          const open=s.sealed.flatMap((v,i)=>v?[]:[i]).slice(0,Math.min(2,s.h[s.turn].length));
          if(open.length){
            open.forEach((k,i)=>{act(s,'select',i);act(s,'pickSea',k)});
            act(s,'swap');
          }else{emptySea=true;act(s,'passSwap')}
        }else if(n===1&&phase==='commit')commit(s);
        else M.bot(s);
        assert.ok(M.valid(s),n+' '+s.r+' '+phase);
        states++;
      }
      assert(s.over);
      assert(s.cfg.rounds&&s.r===s.cfg.rounds||s.h.some(h=>h.length===0));
      assert.equal(s.winner,s.score[0]===s.score[1]?-1:s.score[0]>s.score[1]?0:1);
    }
  }finally{Math.random=prev}
  assert(emptySea,'情感海 54 张都留海后仍能继续暗扣');
  console.log('PASS 620 局明海与暗海，共',states,'个状态，双副牌守恒、手牌耗尽、留海耗尽与轮限均通过');
}
console.log('PASS 同面双牌、红方优先、轮流补牌、无牌前继续、奇偶王、单色反判、同分与交接隐私。');
