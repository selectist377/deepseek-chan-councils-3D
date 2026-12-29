'use strict';
// 通过真实入口和按钮动作走完指定牌例，防止显示、结算和校验各用一套规则。
const assert = require('node:assert/strict');
const { MODES, make, who, portraitIndex, firstSeatWon, validAdapt, TableVariants } = require('../testkit.js');
const act = (s, a, v='') => MODES[s.id].act(s, a, String(v));
const copy = obj => JSON.parse(JSON.stringify(obj));
const seat = (s, hands) => {
  s.h = hands;
  s.pile = Array.from({length:54}, (_,k)=>k).filter(c=>!hands.flat().includes(c));
  assert.equal(s.pile.length,46);
  return s;
};
function choose(s,...cards) {
  for (const c of cards) act(s,'select',c);
  act(s,'ok');
}
function pose(s, cards, stance, role=cards[0]) {
  for(const c of cards)act(s,'select',c);
  act(s,'role',role);
  act(s,'pose',stance);
}
function round(opt={}){
  return seat(make('classic',{humans:2,rounds:20,opt}), [[12,11,3,7],[26,27,30,31]]);
}
{
  const s=round({declare:'1'}), m=MODES.classic;
  choose(s,12);choose(s,26);
  assert.equal(s.phase,'announce');
  const silent=copy(s);act(silent,'silent');act(s,'honest');
  assert.equal(m.view(s),m.view(silent),'未到声明结束不能先看到对席声明');
  act(s,'suit',3);act(s,'nameCard',53);act(s,'undoCall');act(s,'nameCard',40);act(s,'publish');
  assert.equal(s.phase,'recommit');assert.match(m.view(s),/♣2/);
  assert(m.valid(s));
  const bad=copy(s);bad.calls[0].list[0]=55;assert(!m.valid(bad));
  act(s,'keep');act(s,'keep');
  assert.deepEqual(s.score,[2,0]);
  assert.match(s.reveals[0].named,/属实.*虚报/);
  assert(!TableVariants.honest({list:[],changed:false},[]));
  assert(TableVariants.honest({list:[52,3],changed:false},[3,52]));
  for(const change of [false,true]){
    const t=round({declare:'1'});
    choose(t,12);choose(t,26);
    if(change)act(t,'honest');else{act(t,'nameCard',0);act(t,'publish')}
    act(t,'silent');
    if(change){act(t,'select',11);act(t,'replay')}else act(t,'keep');
    act(t,'keep');
    assert.deepEqual(t.score,[1,0],'虚报或改扣不加分');
    assert.equal(t.h[0].includes(12),change);
    assert.equal(t.bin.includes(11),change);
  }
  const t=round({declare:'1'});
  choose(t,12);choose(t,26);act(t,'honest');act(t,'honest');
  act(t,'select',3);act(t,'replay');act(t,'select',30);act(t,'replay');
  assert.deepEqual(t.score,[0,1],'改扣可改变胜者');
  const tied=round({declare:'1'});
  choose(tied,3);act(tied,'select',26);act(tied,'select',31);act(tied,'ok');
  act(tied,'honest');act(tied,'honest');act(tied,'keep');act(tied,'keep');
  assert.deepEqual(tied.score,[1,1],'红 4 对黑 1 与 6 均点向上为 4，平局没有通名奖励');
}
{
  const s=round({shift:'1'}),m=MODES.classic;
  choose(s,3);choose(s,27);act(s,'next');
  assert.equal(s.phase,'shift');
  choose(s,12);
  assert(s.h[0].includes(12)&&!s.h[1].includes(12),'另一席尚未决定时不可见');
  assert.doesNotMatch(m.view(s),/♥K/);
  choose(s,26);
  assert.deepEqual(s.courier.left,[7,7]);
  assert.equal(s.r,2);assert.deepEqual(s.h.map(h=>h.length),[4,4]);
  assert.match(m.view(s),/移驾免计/);
  choose(s,26,7);choose(s,12,30);
  assert.deepEqual([s.j.sr,s.j.nr,s.j.sb,s.j.nb],[8,1,5,1],'送出的牌不进分子或分母');
  assert.equal(s.play[1][0].pt,13,'不更改独立判定用的面值');
  act(s,'next');choose(s,11);choose(s);
  const held=s.h[1].find(c=>c!==11);
  choose(s,s.h[0][0]);choose(s,held);act(s,'next');choose(s);choose(s);
  choose(s,s.h[0][0]);choose(s,11);
  assert.equal(s.j.nr+s.j.nb,2,'移驾只免计紧接的一轮');
  const bad=copy(s);bad.courier.left[0]=9;assert(!m.valid(bad));
  // 对面留下三张历次移驾所得的牌，再补上第四张。每个新回合只判定一次。
  const t=round({shift:'1'});
  for(let r=1;r<=9;r++){
    choose(t,t.h[0][0]);
    const keep=t.h[1].find(c=>!t.courier.tags[c]);
    choose(t,keep??t.h[1][0]);act(t,'next');
    const pts=t.score[0];
    if(r<=8)choose(t,t.h[0][0]);
    assert.equal(t.turn,1);choose(t);
    assert.equal(t.score[0]-pts,r>=4&&r<=8?1:0,'整手来自对席才加分 · '+r);
    assert.equal(t.courier.left[0],Math.max(0,8-r));
  }
  assert.equal(t.courier.left[1],8,'放弃不消耗次数');
}
console.log('PASS 通名真伪、平局、改扣、私密声明与移驾免计、整手奖励、次数上限');

const M=MODES.apparition;
function lunar(hands,rounds=12){
  const s=seat(make('apparition',{humans:2,rounds}),hands);
  s.red=s.turn=0;
  return s;
}
{
  const hands=[[2,33,5,41],[9,26,18,36]];
  const s=lunar(hands),other=copy(s);
  act(s,'select',9);act(s,'pose','flat');assert.equal(s.turn,0,'不能扣对方手牌');
  pose(s,[2],'tilt');pose(other,[33,5],'flat',5);
  assert.equal(M.view(s),M.view(other),'未亮牌时看不到对方的张数、牌或拟角方式');
  assert(M.valid(s));const bad=copy(s);bad.masks[0].role=8;assert(!M.valid(bad));
  pose(s,[9],'flat');
  assert.equal(s.nextAnomaly,true);
  assert.deepEqual([s.j.r,s.j.b,s.j.w],[7,0,0]);
  const top=s.pile.at(-1);act(s,'next');
  assert.equal(s.red,1);assert.equal(s.turn,1);assert(s.h[1].includes(top));
  assert(s.anomaly);
  pose(s,[26,18],'tilt',18);pose(s,[33,5],'tilt');
  assert.deepEqual([s.j.r,s.j.b,s.j.w],[4,7,1],'新红方 1、6 向上取整为 4，新黑方 8、6 为 7');
  assert.equal(s.nextAnomaly,false);act(s,'next');assert(!s.anomaly);
  pose(s,[41],'tilt');pose(s,[36],'tilt');act(s,'next');
  assert(s.anomaly);
  pose(s,[s.h[1][0]],'tilt');pose(s,[s.h[0][0]],'tilt');act(s,'next');
  assert(s.anomaly,'连续触发');
  const max=lunar([[0,1,2,3],[38,26,27,31]]);
  pose(max,[0],'flat');pose(max,[38,26],'flat');
  assert.match(max.lines[0],/1 ≤ 13\/2 ✓/);
  assert.match(max.lines[1],/7 > 13\/2 ×/);
  const pass=lunar([[0,12,2,33],[27,26,28,30]]);
  pose(pass,[12,0],'flat');pose(pass,[27],'flat');assert(pass.nextAnomaly);
  const tilt=lunar([[0,6,2,33],[27,26,28,30]]);
  pose(tilt,[0,6],'tilt');pose(tilt,[27,26],'tilt');assert(tilt.nextAnomaly,'同花色不算斜置成功');
  const tie=lunar([[0,2,3,4],[26,27,28,29]],1);
  pose(tie,[0],'flat');pose(tie,[26],'flat');act(tie,'next');
  assert.equal(tie.winner,-1);assert.deepEqual(tie.score,[1,1]);
  const flip=lunar([[52,0,2,3],[27,26,4,5]],1);
  pose(flip,[52],'flat');pose(flip,[27],'flat');
  assert.equal(flip.j.rev,true);assert.equal(flip.j.w,0);act(flip,'next');
  assert(firstSeatWon(flip));
  const tail=lunar([[0,1,2,3],[26,27,28,29]]);
  tail.bin.push(...tail.pile.splice(1));
  pose(tail,[0,1],'tilt');pose(tail,[26,27],'tilt');act(tail,'next');
  assert(tail.over);assert.equal(tail.pile.length,0);assert(M.valid(tail));
}
console.log('PASS 镜中异象 · 暗牌、红方顺序、拟角、王、异象连锁、恢复、耗尽与局限');

{
  const n=12,lineup=Array(n-1).fill(7);
  const c={n,humans:1,cast:7,adapt:true,lineup,opt:{}};
  assert(validAdapt(c));
  assert(!validAdapt({...c,lineup:lineup.slice(1)}));assert(!validAdapt({...c,cast:8}));
  assert(!validAdapt({...c,lineup:lineup.map((k,i)=>i===1?9:k)}));
  for(const pair of [{shift:'1',declare:'1'},{base:'coin',ask:'1'},{policy:'0',trial:'1'},{variation:'1',show:'1'}]){
    assert(!validAdapt({...c,opt:pair}));
  }
  assert(validAdapt({...c,opt:{base:'plain',policy:'',declare:'1'}}));
  const table=make('harmony',c);
  assert.equal(new Set(lineup.map((_,k)=>who(table,k+1))).size,n-1);
  assert.equal(who(table,11),'Kimi Ⅺ');
  const mix=make('harmony',{...c,lineup:lineup.map((k,i)=>i===3?8:k)});
  assert.equal(who(mix,4),'MiniMax');assert.equal(who(mix,5),'Kimi Ⅳ');
  for(const [id,m] of Object.entries(MODES)){
    for(const k of [7,8]){
      const n=m.max,humans=1;
      const s=make(id,{n,humans,level:1,cast:k,adapt:true,lineup:Array(n-1).fill(k),opt:{}});
      for(let i=1;i<n;i++)assert.equal(portraitIndex(s,i),k,id);
      let steps=0;
      while(!s.over){
        assert(++steps<3500,id);
        if(s.turn<0)m.act(s,'next','');else m.bot(s);
      }
      assert.doesNotMatch(m.view(s),/undefined|NaN/,id);
    }
  }
}
console.log('PASS 随机应变 · 15 套规则，Kimi 与 MiniMax 各跑一遍，全同席和混排，特殊规则互斥');
