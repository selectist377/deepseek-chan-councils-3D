'use strict';
const assert=require('node:assert/strict');
const {MODES,make,judge,pump,firstSeatWon}=require('../testkit.js');

// 真实 12 轮，前六手命中、后六手落空，核验原版漏记的筹码胜场。
for(let n=0;n<100;n++){
  const s=make('solo',{opt:{timer:'off',reshuffle:'short'}});
  s.pile=Array.from({length:54},(_,i)=>(i+n%3*4)%54);
  const act=(a,v='')=>MODES.solo.act(s,a,String(v));
  for(let r=0;r<12;r++){
    const j=judge(s.pile.slice(0,s.n),false);
    const side=j.w<0?0:r<6?j.w:1-j.w;
    act('side',side);
    act('num',side?j.b:j.r);
    act('bid');
    act('next');
  }
  assert.equal(s.over.headline,'挑战成功');
  assert.equal(s.chips[0],64);
  assert.equal(s.pool,56);
  assert.equal(firstSeatWon(s),true);
}
assert.equal(firstSeatWon({id:'mirror',score:[3,0]}),false);
assert.equal(firstSeatWon({id:'referee',score:[5,3,6]}),false);
assert.equal(firstSeatWon({id:'team',score:[1,3,6,2]}),true);
assert.equal(firstSeatWon({id:'orbit',winningSeats:[1,0]}),true);
assert.equal(firstSeatWon({id:'guess',chips:[10,10,10]}),false);
assert.equal(firstSeatWon({id:'classic',winner:-1,score:[12,11]}),false);
console.log('PASS 100 局筹码获胜，及平手、组队、棋盘、反思局的胜场口径。');

function seeded(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
const rand=Math.random;
try{
 const counts=[];
 for(let cast=0;cast<7;cast++){
   let pairs=0;
   for(let run=1;run<=50;run++){
     Math.random=seeded(run);
     const s=make('classic',{rounds:5,humans:1,level:1,cast,fast:true,opt:{base:'plain'}});
     const m=MODES.classic;
     for(let r=1;r<=5;r++){
       assert.equal(s.phase,'commit');assert.equal(s.turn,0);
       assert(!m.view(s).includes('replay-row'));
       m.act(s,'select',String(s.h[0][0]));m.act(s,'ok','');pump(s);
       assert.equal(s.phase,'result');
       if(s.reveals[0].play[1].length===2)pairs++;
       const before=JSON.stringify(s);
       const html=m.view(s);
       assert.equal((html.match(/replay-row /g)||[]).length,10);
       assert.equal((html.match(/· 原手/g)||[]).length,1);
       assert.equal(JSON.stringify(s),before);
       m.act(s,'next','');
     }
     assert(s.over);assert.equal(firstSeatWon(s),s.winner===0);
   }
   counts.push(pairs);
 }
 console.log('七席各 250 手，双牌次数',counts);
 assert(counts[3]>counts[2]);
 assert(new Set(counts).size>=5);
 const g=make('guess',{n:3,level:2,humans:1,opt:{timer:'off'}});
 const b=structuredClone(g);b.pile.reverse();
 for(const state of [g,b]){
   Math.random=seeded(3491);
   MODES.guess.act(state,'talk','');
   for(let n=0;n<10;n++)MODES.guess.act(state,'chatmore','');
 }
 assert(g.talkLog.length>3);assert.deepEqual(g.talkLog,b.talkLog);
 console.log('PASS 350 局快速对战、1750 手推演、竞猜发言暗牌隔离。');
}finally{Math.random=rand}
