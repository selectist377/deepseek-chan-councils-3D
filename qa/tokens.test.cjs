'use strict';
const assert = require('node:assert/strict');
const {MODES,make,face,val,pump} = require('../testkit.js');
const act = (s,a,v='') => MODES[s.id].act(s,a,String(v));
const view = s => MODES[s.id].view(s);
const all = Array.from({length:54},(_,i)=>i);
function cardsIntact(s){
 const owned = s.id==='salon' ? [...s.h,...s.common] : [...s.held,...s.reveal,...(s.editing?s.info:[])];
 assert.deepEqual([...s.pile,...s.bin,...owned].sort((a,b)=>a-b),all);
 assert([...s.chips,s.pool].every(n=>Number.isSafeInteger(n)&&n>=0));
}
function fixedSalon(h,common,policy=''){
 const s=make('salon',{n:h.length,humans:h.length,opt:{policy}});
 Object.assign(s,{h,common,turn:0,dealer:0,pile:all.filter(c=>!h.includes(c)&&!common.includes(c)),bin:[]});
 return s;
}
function play(s,...moves){for(const x of moves)act(s,'move',x);assert.equal(s.turn,-1);cardsIntact(s)}
function predict(s,side,num){act(s,'side',side);act(s,'num',num);act(s,'bid')}
function buy(s,...indices){for(const k of indices)act(s,'mark',k);act(s,'buy')}
function ordered(id,n){const s=make(id,{n,humans:n});s.pile=all.slice();return s}
function withRandom(random,fn){const prev=Math.random;Math.random=random;try{return fn()}finally{Math.random=prev}}
function seed(n){return ()=>((n=(Math.imul(1664525,n)+1013904223)>>>0)/4294967296)}
function checkPolicies(){
 const event=policy=>withRandom(()=>0.999,()=>make('salon',{n:4,humans:4,opt:{policy}}));
 const plain=event('');assert.equal(plain.policy,null);
 const trade=event('0');assert.deepEqual(trade.h,[3,0,1,2]);
 const announce=event('1'),i=announce.turn,old=announce.h[i],next=announce.pile[0];
 assert(view(announce).includes(face(announce.h[(i+3)%4])));
 act(announce,'move','应变');assert.equal(announce.h[i],next);
 assert(view(announce).includes(face(old)));assert(!view(announce).includes(face(next)));
 assert(!announce.log.join('').includes(face(old)));
 act(announce,'move','停论');assert(!view(announce).includes(face(old)));
 const [a,b]=event('2').policy.swap;assert(a!==b&&a>=1&&b>=1&&a<=13&&b<=13);
 const adjust=event('5');assert.deepEqual(adjust.bin,[3,0,1,2]);assert.deepEqual(adjust.h,[7,8,9,6]);cardsIntact(adjust);
 const publicInfo=event('6');assert.match(publicInfo.policy.text,/4 号席 1，1 号席 1/);
 for(const x of publicInfo.h)assert(!publicInfo.policy.text.includes(face(x)));
 const weather=event('8');assert.equal(weather.policy.temp,'invert');
 play(weather,'追证','追证','追证','追证');assert.equal(weather.rows[0].r,0);
 const color=fixedSalon([2,9,27],[1,28],'8');color.policy.temp='color';
 play(color,'追证','追证','追证');assert.deepEqual(color.rows[0],{r:3,b:3,g:0});
 assert.equal(event('random').policy.k,8);
}
function checkGuess(){
 let now=1700000000000;const realNow=Date.now;Date.now=()=>now;
 try{
  let s=ordered('guess',3);assert.equal(s.until,now+480000);
  const deadline=s.until;
  assert.match(view(s),/公开交流/);act(s,'mark',9);assert.equal(s.sel.length,0);
  buy(s,1);assert.equal(s.chips[0],38);assert.deepEqual(s.info,[1]);act(s,'buy');assert.equal(s.chips[0],38);
  assert(view(s).includes('♥2'));assert.match(view(s),/data-a="talk"[^>]*>公开交流/);
  act(s,'side',0);act(s,'num',12);act(s,'talk');assert.equal(s.phase,'talk');
  const shared=view(s);assert.match(shared,/公开交流时间/);assert.doesNotMatch(shared,/♥2|data-a="(num|side|mark|bid|pass|buy)"/);
  assert.doesNotMatch(s.log.join(''),/♥2|红 12/);
  act(s,'pass');act(s,'side',1);assert.equal(s.turn,0);assert.equal(s.side,0);
  act(s,'back');assert.equal(s.phase,'guess');assert.equal(s.num,12);assert.match(view(s),/♥2/);
  act(s,'talk');assert.equal(s.phase,'guess');act(s,'bid');
  assert.equal(s.turn,1);assert(!s.buy);assert.deepEqual(s.info,[]);assert.equal(s.until,deadline);
  assert.doesNotMatch(view(s),/♥2|红 12/);assert.match(view(s),/data-a="talk"[^>]*disabled/);
  buy(s,0);assert.match(view(s),/♥A/);assert.doesNotMatch(view(s),/♥2/);
  now=deadline;act(s,'bid');assert.equal(s.phase,'result');assert.deepEqual(s.bids,[{side:0,num:12},null,null]);
  assert.deepEqual(s.chips,[42,36,38]);assert.equal(s.until,0);assert(!MODES.guess.tick(s));cardsIntact(s);
  act(s,'next');assert.equal(s.n,3);assert.equal(s.until,now+480000);assert(!s.talked);
  buy(s,1,2);act(s,'talk');now=s.until;assert(MODES.guess.tick(s));assert.equal(s.phase,'result');
  assert.deepEqual(s.bids,[null,null,null]);assert.equal(s.pool,6);cardsIntact(s);
  act(s,'next');buy(s,0);assert(!s.buy);buy(s,1,2);assert(s.buy);assert.equal(s.info.length,3);
  for(const id of ['guess','solo']){
   const off=make(id,{opt:{timer:'off'}});assert.equal(off.until,0);assert(!MODES[id].tick(off));
   off.chips[0]=1;act(off,'pass');assert(off.over);assert.equal(off.chips[0],1);
  }
  s=ordered('solo',1);assert.equal(s.until,now+180000);act(s,'talk');assert.equal(s.phase,'guess');
  buy(s,0);act(s,'place',4);assert(s.editing);act(s,'place','held');assert.deepEqual(s.held,[0]);
  predict(s,0,5);assert.equal(s.chips[0],44);assert.equal(s.pool,74);cardsIntact(s);
  act(s,'next');buy(s,0);assert(!s.buy);buy(s,2);assert(s.editing);assert.deepEqual(s.info,[3,5]);
  now=s.until;assert(MODES.solo.tick(s));assert.deepEqual(s.reveal,[3,5,4]);assert.deepEqual(s.bids,[null]);cardsIntact(s);
  act(s,'next');buy(s,0,1,2);act(s,'place',-4);assert.equal(s.pile.at(-4),6);act(s,'place','bin');act(s,'place',3);assert.equal(s.pile[3],8);cardsIntact(s);
  act(s,'pass');act(s,'next');assert.deepEqual(s.held,[0]);assert.equal(s.bin.length,0);cardsIntact(s);
 }finally{Date.now=realNow}
}
function checkSalon(){
 // No negative balances, even on a stale turn, a bot action or an invalid stake.
 for(const action of ['应变','反诘','停论','追证','bot']){
  const s=make('salon');s.chips[s.turn]=1;
  if(action==='bot')MODES.salon.bot(s);else act(s,'move',action);
  assert(s.over);assert.equal(Math.min(...s.chips),1);assert.equal(s.pool,0);
 }
 let s=fixedSalon([0,2,4],[1,28]);
 s.stake=30;act(s,'move','追证');assert.equal(s.chips[0],20);assert.equal(s.stake,2);
 act(s,'stake',17);play(s,'追证','追证','反诘');
 assert.equal(s.chips[0],1);act(s,'next');assert.match(s.over.detail,/不足 2/);assert.equal(s.r,1);
 s=fixedSalon([0,2,4],[1,28]);s.chips[1]=2;play(s,'反诘','追证','反诘');
 assert.equal(s.chips[1],8);act(s,'next');assert.equal(s.turn,1);assert(!s.over);
 s=fixedSalon([52,9,4],[1,2]);play(s,'停论','停论');
 assert.deepEqual(s.chips,[18,18,24]);assert.equal(s.shown,false);assert(!view(s).includes('大王'));
 act(s,'next');assert.deepEqual(s.h,[52,9,4]);cardsIntact(s);
 // Lower difference normally wins. A monochrome reveal reverses the winners;
 // a public joker then cancels that reversal. An unshown black card is ignored.
 s=fixedSalon([2,9,27],[0,1],'3');play(s,'追证','追证','停论');
 assert.deepEqual(s.chips,[18,26,18]);assert.match(view(s),/物极必反/);
 s=fixedSalon([2,9,27],[0,52],'3');play(s,'追证','反诘','停论');
 assert.deepEqual(s.chips,[26,22,18]);assert.match(view(s),/抵消/);
 s=fixedSalon([2,15,27],[0,52]);play(s,'追证','追证','停论');
 assert.match(view(s),/无人分池/);assert.deepEqual(s.chips,[18,18,18]);
 s=fixedSalon([2,9,27],[0,28],'7');play(s,'追证','追证','追证');assert.equal(s.rows[1].r,5);
 s=fixedSalon([2,9,27],[0,28],'2');s.policy.swap=[1,7];play(s,'追证','追证','追证');assert.equal(s.rows[0].r,5);
 s=fixedSalon([2,9,27],[0,28],'4');s.policy.even=1;play(s,'追证','追证','追证');assert.deepEqual(s.rows[0],{r:1,b:2,g:1});
}
function simulate(){
 let games=0,steps=0;
 for(const id of ['salon','guess','solo'])for(let k=0;k<66;k++){
  const m=MODES[id],n=m.min+k%(m.max-m.min+1);
  let s=make(id,{n,humans:n,rounds:12,level:k%3,opt:{policy:['','random',...Array.from({length:9},(_,i)=>String(i))][k%11],timer:'off',reshuffle:k%2?'short':'draft'}}),count=0;
  cardsIntact(s);
  while(!s.over&&count++<1500){
   s=JSON.parse(JSON.stringify(s));assert.equal(typeof view(s),'string');
   if(s.turn<0)act(s,'next');else m.bot(s);
   cardsIntact(s);steps++;
  }
  assert(s.over,`${id} failed to finish at ${s.r}/${s.phase}`);assert.equal(s.turn,-1);games++;
 }
 console.log(`筹码与预测 · ${games} 局，${steps} 步。方针、低余额、公开交流、信息隔离、调位、超时与逐步存档通过。`);
}
withRandom(seed(20261216),()=>{checkPolicies();checkGuess();checkSalon();simulate()});

