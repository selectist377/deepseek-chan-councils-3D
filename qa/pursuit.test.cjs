'use strict';
// 永恒追讨：魔王血量与出手次数、花色与牌型、行动公式、阵亡、回归、高阶规则叠加、存档校验和按席位裁剪。
const assert=require('node:assert/strict');
const {MODES,make,pump}=require('../testkit.js'),M=MODES.pursuit;
// 点数 1–13 对应 A–K；花色 h d s c；大王 R，小王 B。
const card=t=>t==='R'?52:t==='B'?53:'hdsc'.indexOf(t[0])*13+Number(t.slice(1))-1;
const hand=t=>t.split(' ').filter(Boolean).map(card);
let groups=0;const ok=(name,fn)=>{fn();groups++;console.log('PASS '+name)};
const fresh=(cfg={})=>make('pursuit',{n:3,humans:0,rounds:30,level:1,cast:0,...cfg,opt:{...cfg.opt}});
function duel(a,b,{rouge=0,opt={},evt={}}={}){
  const s=fresh({n:2,opt});s.rouge=rouge;s.evt=evt;return M.clash(s,0,hand(a),hand(b));
}
// 把几席手牌换成指定牌，被换出的牌留在牌堆，两副牌总数不变。要的牌若都在其他席手里，就拿牌堆顶换过来。
function deal(s,rows){
  rows.forEach((want,i)=>{if(want)s.pile.push(...s.h[i].splice(0))});
  rows.forEach((want,i)=>{
    if(!want)return;
    for(const c of hand(want)){
      let at=s.pile.indexOf(c);
      if(at<0){
        const from=s.h.findIndex((h,k)=>!rows[k]&&h.includes(c));assert(from>=0,'两副牌里没有第三张');
        const spare=s.pile.findIndex(x=>!rows.some(r=>r&&hand(r).includes(x))),h=s.h[from];
        at=s.pile.push(c)-1;h[h.indexOf(c)]=s.pile.splice(spare,1)[0];at--;
      }
      s.h[i].push(s.pile.splice(at,1)[0]);
    }
  });
  return s;
}
const commit=(s,i,...picks)=>{for(const k of picks)assert(M.actAs(s,i,'card',String(k)));assert(M.actAs(s,i,'ok',''))};
const settleAll=s=>{let n=0;while(!s.over&&s.turn>=0&&n++<400)M.bot(s);assert(n<400)};

ok('2 至 9 席、一位魔王、挑战者 40 信念、魔王为总人数 × 20、每人四张、首轮挑战者执红',()=>{
  for(let n=2;n<=9;n++){
    const s=fresh({n});
    assert(s.hp.every((x,i)=>x===(i===s.boss?n*20:40)));assert.deepEqual(s.max,s.hp);assert(!/二百/.test(s.speech));
    assert(s.h.every(h=>h.length===4));assert.equal(s.pile.length,108-4*n);assert.equal(s.rouge,0);assert(M.valid(s));
  }
  assert.equal(fresh({opt:{boss:'me'}}).boss,0);
  assert.equal(new Set(Array.from({length:60},()=>fresh({n:4,opt:{boss:'random'}}).boss)).size,4);
});
ok('红黑合并求均点并向上取整，单色获胜，同点无人行动',()=>{
  let c=duel('h12','s4 d1');assert.deepEqual([c.j.r,c.j.b,c.win],[7,4,0]);
  assert.equal(duel('h5','d9').win,0);assert.equal(duel('s5','c9').win,1);
  c=duel('h6','s6');assert.equal(c.win,-1);assert.equal(c.x,0);
  assert.equal(duel('h12','s4 d1',{rouge:1}).win,1);
});
ok('数字牌伤害与回复翻倍，花牌按牌型组数增加伤害',()=>{
  let c=duel('h9','s4');assert.deepEqual([c.x,c.hit,c.aid],[9,18,18]);
  c=duel('h12','s8');assert.deepEqual([c.shape,c.hit,c.aid],[[],12,12]);
  c=duel('h12','s4 d1');assert.deepEqual([c.shape,c.x,c.hit,c.aid],[['殊对','环律'],7,21,7]);
  c=duel('h13','s2');assert.deepEqual([c.shape,c.hit],[['殊对'],26]);
  c=duel('h11','s2');assert.deepEqual([c.shape,c.hit],[['环律'],22]);
  assert.deepEqual(duel('h10','s1').shape,[]);
  c=duel('h12','s1 d1',{opt:{faces:'off'}});assert.deepEqual([c.shape,c.hit,c.suit.out],[[],7,[0,0]]);
});
ok('王牌让本方赢下这一组，双王抵消，关闭牌面效果后按 0 点计算',()=>{
  let c=duel('B','h9');assert(c.crown);assert.equal(c.win,0);assert.equal(c.x,9);assert.equal(c.hit,18);
  assert.equal(duel('h13','R').win,1);
  c=duel('R h9','B s4');assert(!c.crown);assert.deepEqual([c.j.r,c.j.b,c.win],[5,2,0]);
  assert.equal(duel('B','h9',{opt:{faces:'off'}}).win,0);
  assert.equal(duel('R','s9',{opt:{faces:'off'}}).win,1);
  assert.equal(duel('R','B').hit,0);
});
ok('四种花色效果各自判断，并列极值同样触发',()=>{
  const out=(a,b)=>duel(a,b).suit.out;
  assert.deepEqual(out('h9','h4'),[1,0]);assert.deepEqual(out('h9 h2','h4'),[0,0]);assert.deepEqual(out('h9','h9'),[0,0]);
  assert.deepEqual(out('s9','s4'),[0,1]);assert.deepEqual(out('s9','s4 s2'),[0,0]);
  assert.deepEqual(out('d9','h4'),[1,0]);assert.deepEqual(out('d9','h9'),[1,0]);assert.deepEqual(out('d9','h10'),[0,0]);
  assert.deepEqual(out('d9','d4'),[0,0]);
  assert.deepEqual(out('c2','s4'),[1,0]);assert.deepEqual(out('c4','s4'),[1,0]);assert.deepEqual(out('c5','s4'),[0,0]);
  assert.deepEqual(out('d9 c2','s4'),[2,0]);
});
ok('挑战者的攻击、回复、加盾与魔王的群攻、单体、回血',()=>{
  const at=(boss,a,b)=>{const s=fresh({n:3});deal(s,[a,'s5 s6 s7 s8',b]);if(boss)s.rouge=1;return s};
  // 轮值从 0 号挑战者开始；黑方均点压低，红方必胜。
  let s=at(0,'h9 h2 h3 h5','s4 c13 c12 c11');commit(s,0,0);commit(s,1,0);commit(s,2,0);
  assert.equal(s.phase,'deed');assert.equal(s.turn,0);
  assert(!M.actAs(s,1,'deed','hit'));assert(!M.actAs(s,0,'deed','sweep'));assert(!M.actAs(s,0,'aim','2'));
  assert(M.actAs(s,0,'deed','hit'));assert.equal(s.hp[2],42);
  s=at(0,'h9 h2 h3 h5','s4 c13 c12 c11');s.hp[1]=30;commit(s,0,0);commit(s,1,0);commit(s,2,0);
  assert(M.actAs(s,0,'aim','1'));assert(M.actAs(s,0,'deed','mend'));assert.equal(s.hp[1],40);
  s=at(0,'h9 h2 h3 h5','s4 c13 c12 c11');commit(s,0,0);commit(s,1,0);commit(s,2,0);
  assert(M.actAs(s,0,'aim','1'));assert(M.actAs(s,0,'deed','guard'));assert.equal(s.shield[1],18);
  const boss=(v,aim)=>{const s=at(1,'s4 s2 s3 s9','h9 h2 h3 h5');s.shield[1]=5;commit(s,0,0);commit(s,1,0);commit(s,2,0);
    assert.equal(s.turn,2);if(aim!=null)assert(M.actAs(s,2,'aim',String(aim)));assert(M.actAs(s,2,'deed',v));return s};
  s=boss('sweep');assert.deepEqual(s.hp.slice(0,2),[31,36]);
  s=boss('strike',1);assert.equal(s.hp[1],27);assert.equal(s.hp[0],40);
});
ok('每 2 议点换 10 点伤害或 5 点回复',()=>{
  const s=fresh({n:2});deal(s,['h9 h2 h3 h5','s4 c13 c12 c11']);s.pts[0]=2;s.hp[0]=20;
  commit(s,0,0);commit(s,1,0);assert.equal(s.phase,'spark');
  assert(!M.actAs(s,0,'spark','invest'));assert(M.actAs(s,0,'spark','bolt'));
  assert.equal(s.hp[1],30);assert.equal(s.pts[0],0);assert.equal(s.phase,'deed');
  const t=fresh({n:2});deal(t,['h9 h2 h3 h5','s4 c13 c12 c11']);t.pts[0]=2;t.hp[0]=20;
  commit(t,0,0);commit(t,1,0);assert(M.actAs(t,0,'spark','calm'));assert.equal(t.hp[0],25);
});
ok('信念归零离席，不再摸牌出牌；一方全灭当即结束',()=>{
  const s=fresh({n:3});deal(s,['s4 s2 s3 s9','s5 s6 s7 s8','h9 h2 h3 h5']);s.rouge=1;s.hp[0]=10;
  commit(s,0,0);commit(s,1,0);commit(s,2,0);assert(M.actAs(s,2,'aim','0'));assert(M.actAs(s,2,'deed','strike'));
  assert.equal(s.hp[0],0);assert(!s.over);settleAll(s);
  if(!s.over){assert.equal(s.h[0].length,0);M.act(s,'next','');assert(!M.canAct(s,0));assert(!s.order.includes(0));assert(M.valid(s))}
  const t=fresh({n:2});deal(t,['h9 h2 h3 h5','s4 c13 c12 c11']);t.hp[1]=18;commit(t,0,0);commit(t,1,0);
  assert(M.actAs(t,0,'deed','hit'));assert(t.over);assert.deepEqual(t.winningSeats,[0]);
});
ok('每轮换色，盾只留到下一轮，回归每四轮洗回弃牌',()=>{
  const s=fresh({n:5});for(const i of [0,1,2,3,4]){s.max[i]=400;s.hp[i]=400}
  let last=0;
  for(let r=1;r<=9;r++){
    assert.equal(s.r,r);assert.equal(s.rouge,(r-1)%2);s.hp=[...s.max];settleAll(s);assert(!s.over);
    if(r%4===0)assert.equal(s.bin.length,0);else assert(s.bin.length>0);
    assert(M.valid(s));last=r;s.shield[0]=7;s.guard={r};M.act(s,'next','');assert.equal(s.shield[0],7);
  }
  assert.equal(last,9);
});
ok('轮限按剩余信念的比例裁定',()=>{
  const s=fresh({n:2});s.hp=[30,20];M.end(s);assert.deepEqual(s.winningSeats,[0]);
  const t=fresh({n:2});t.hp=[20,20];M.end(t);assert.deepEqual(t.winningSeats,[]);
});
ok('魔王每轮只出手一次，可先忍住，群攻减半、单体一倍，下一轮恢复',()=>{
  const s=fresh({n:3});
  deal(s,['s4 s2 s3 s9','s5 s6 s7 s8','h9 h2 h3 h5']);s.rouge=1;
  commit(s,0,0);commit(s,1,0);commit(s,2,0);
  assert(M.actAs(s,2,'deed','hold'));settleTo(s,'deed');assert.equal(s.at,1);
  assert(!M.actAs(s,2,'deed','hold'));assert(M.actAs(s,2,'deed','sweep'));
  assert.deepEqual(s.hp.slice(0,2),[31,31]);
  // 第一组就出手后，后面赢下的组只比牌，不再行动。
  const t=fresh({n:4});deal(t,['s4 s2 s3 s9','s5 s6 s7 s8','c4 c5 c6 c7','h9 h2 h3 h5']);t.rouge=1;
  for(const i of [0,1,2,3])commit(t,i,0);
  assert.equal(t.phase,'deed');assert(M.actAs(t,3,'aim','0'));assert(M.actAs(t,3,'deed','strike'));
  assert.equal(t.phase,'result');assert.equal(t.duels.length,3);assert(t.duels.every(d=>d.win===1));
  assert.deepEqual(t.hp.slice(0,3),[22,40,40]);assert(t.duels.slice(1).every(d=>/不再出手/.test(d.deed)));
  // 每局任何一轮，魔王的出手记录都不超过一次。
  for(let k=0;k<40;k++){
    const g=fresh({n:2+k%8,opt:{again:'1'}});let n=0;
    while(!g.over&&n++<9000){
      if(g.turn<0||g.over){assert(g.duels.filter(d=>d.win===1&&/^(群攻|单体攻击|为自己)/.test(d.deed)).length<=1);M.act(g,'next','')}else M.bot(g);
    }
  }
  function settleTo(s,phase){let n=0;while(s.phase!==phase&&n++<20)M.bot(s);assert(n<20)}
});
ok('反述让议事点数变负时，胜负看原数，行动值取绝对值',()=>{
  const odd={opt:{invert:'1',roundParity:'1',cardParity:'1'}};
  let c=duel('h9','s5',odd);assert.deepEqual([c.j.r,c.j.b,c.win,c.x,c.hit,c.aid],[-9,-5,1,5,10,10]);
  c=duel('h9','s5',{...odd,rouge:1});assert.deepEqual([c.win,c.x],[0,5]);
  c=duel('h9','s4',odd);assert.deepEqual([c.win,c.x],[1,4]);
  c=duel('h9','d7',odd);assert.deepEqual([c.j.r,c.win,c.x,c.hit],[-8,0,8,16]);
  c=duel('h13','s1',odd);assert.deepEqual([c.j.r,c.j.b,c.win,c.x,c.shape,c.hit,c.aid],[-13,-1,1,1,['殊对'],2,1]);
  c=duel('h9 h4','s3',odd);assert.deepEqual([c.j.r,c.j.b,c.win,c.x],[-2,-3,0,2]);
  c=duel('B','h9',odd);assert(c.crown);assert.deepEqual([c.win,c.x,c.hit],[0,9,18]);
  c=duel('h9','s9',odd);assert.deepEqual([c.win,c.x,c.hit],[-1,0,0]);
  c=duel('h8','s6',odd);assert.deepEqual([c.win,c.x],[0,8]);
  const s=fresh({n:2,...odd});deal(s,['s5 s2 s3 s4','h9 c13 c12 c11']);s.rouge=1;commit(s,0,0);commit(s,1,0);
  assert.equal(s.phase,'deed');assert.equal(s.turn,0);assert(M.actAs(s,0,'deed','hit'));assert.equal(s.hp[1],30);
});
ok('旧存档：选过原稿数值的那一局照旧打完，新开的局不再带旧选项',()=>{
  const s=fresh({n:3,opt:{balance:'base'}});assert.equal(s.hp[2],60);assert.equal(s.cfg.opt.balance,undefined);
  s.cfg.opt.balance='base';s.max[2]=s.hp[2]=200;deal(s,['s4 s2 s3 s9','s5 s6 s7 s8','h9 h2 h3 h5']);s.rouge=1;assert(M.valid(s));
  for(const i of [0,1,2])commit(s,i,0);
  assert(!M.actAs(s,2,'deed','hold'));assert(M.actAs(s,2,'aim','0'));assert(M.actAs(s,2,'deed','strike'));assert.equal(s.hp[0],4);
  assert.equal(s.phase,'deed');assert(M.actAs(s,2,'deed','sweep'));assert.equal(s.hp[1],22);
  assert.doesNotMatch(M.options,/balance|双方数值/);assert.match(M.help,/总人数 × 20/);
});
ok('全部高阶规则与九条方针叠加也能完局，单轮步数低于电脑连续行动上限',()=>{
  const all=Object.fromEntries(Object.keys(M.extra).map(k=>[k,'1']));let top=0;
  for(let k=0;k<54;k++){
    const s=fresh({n:2+k%8,level:k%3,opt:{...all,policy:k%3?String(k%9):'random',roundParity:String(k%2),cardParity:'0',boss:'random'}});
    let n=0,run=0;
    while(!s.over&&n++<9000){
      if(s.turn<0){top=Math.max(top,run);run=0;M.act(s,'next','')}else{run++;M.bot(s)}
      if(n%7===0){assert(M.valid(JSON.parse(JSON.stringify(s))),s.phase);for(let i=-1;i<s.cfg.n;i++)assert.equal(typeof M.viewFor(s,i,true),'string')}
    }
    assert(s.over);assert(M.valid(s));
  }
  assert(top<190,'单轮 '+top+' 步');
});
ok('观众和其他席位拿不到手牌、密选与可用按钮，电脑只看自己的牌',()=>{
  const s=fresh({n:4,humans:3});pump(s);
  const mark=deal(s,['h1 h2 h3 h4','d1 d2 d3 d4','s1 s2 s3 s4','c1 c2 c3 c4']);
  assert(M.actAs(mark,1,'card','2'));
  const own=M.viewFor(s,0,true),other=M.viewFor(s,1,true),watch=M.viewFor(s,-1,true);
  assert.match(own,/aria-label="♥A"/);assert.doesNotMatch(own,/aria-label="[♦♠♣]/);
  assert.match(other,/aria-label="♦3"/);assert.doesNotMatch(other,/aria-label="[♥♠♣]/);
  assert.doesNotMatch(watch,/aria-label="[♥♦♠♣]|data-a=/);assert.doesNotMatch(own,/已选|aria-pressed="true"/);
  assert(M.actAs(s,1,'ok',''));assert.match(M.viewFor(s,-1,true),/已交/);assert.doesNotMatch(M.viewFor(s,0,true),/♦/);
  const input=M.botInput(s,3);assert.deepEqual(input.mine,s.h[3]);assert.equal(input.hidden.length,104);
  assert(!M.actAs(s,3,'aim','9'));assert(!M.actAs(s,0,'card','99'));assert(!M.actAs(s,0,'__proto__',''));
});
ok('改坏的存档会被拒绝',()=>{
  const s=fresh({n:3}),bad=fn=>{const c=JSON.parse(JSON.stringify(s));fn(c);assert.equal(M.valid(c),false)};
  assert(M.valid(s));bad(c=>c.pile.pop());bad(c=>{c.hp[0]=999});bad(c=>{c.boss=7});bad(c=>{c.turn=2});bad(c=>{c.phase='x'});
  bad(c=>{c.pile[0]=c.pile[0]===5?6:5});bad(c=>{c.duels=[{}]});
});
console.log('永恒追讨检查通过 · '+groups+' 组');
