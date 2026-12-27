'use strict';
const assert=require('node:assert/strict');
const {MODES,make}=require('../testkit.js');
const all=Array.from({length:54},(_,i)=>i);
const act=(s,a,v='')=>MODES[s.id].act(s,a,String(v));
function fixed(opt,h=[[12,0,4,5],[26,38,31,32]]){
 const s=make('classic',{humans:2,rounds:20,opt});
 Object.assign(s,{h:h.map(a=>a.slice()),pile:all.filter(c=>!h.flat().includes(c)),bin:[],sel:[],phase:'commit',turn:0,evt:{},lines:[]});return s;
}
function commit(s,c){act(s,'select',c);act(s,'ok')}
function intact(s){
 const physical=[...s.h.flat(),...s.pile,...s.bin];
 if(s.phase==='linkdrop')physical.push(s.top);
 assert.equal(new Set(physical).size,physical.length,`${s.id}/${s.r}/${s.phase} duplicated physical card`);
 const refs=[s.play,s.firstPlay,s.secondPlay].filter(Boolean).flat(2).filter(x=>x.c!=null).map(x=>x.c).concat(s.bets.flat());
 const represented=[...physical,...refs.filter(c=>!physical.includes(c))];
 assert.deepEqual([...new Set(represented)].sort((a,b)=>a-b),all,`${s.phase} lost card`);
 assert(s.h.every((h,i)=>h.length<=4+(s.courier?8-s.courier.left[1-i]:0)));
 if(s.courier)assert(s.courier.left.every(n=>Number.isInteger(n)&&n>=0&&n<=8));assert(s.hp.every(x=>x>=0&&x<=20));assert(s.score.every(x=>Number.isFinite(x)&&x>=0));
}
// The two debates have distinct scores, and only the first receives stakes.
let s=fixed({again:'1',bet:'1'});
commit(s,12);commit(s,26);assert.equal(s.phase,'again');act(s,'again',1);
commit(s,0);commit(s,38);assert.equal(s.phase,'bet');
commit(s,4);commit(s,31);assert.equal(s.phase,'result');
assert.deepEqual(s.score,[3,1]);assert.equal(s.reveals.length,2);
assert.deepEqual(s.reveals[0].play.map(h=>h[0].c),[12,26]);
assert.deepEqual(s.reveals[1].play.map(h=>h[0].c),[0,38]);
assert.deepEqual(s.reveals[1].bets,[[],[]]);intact(s);
// Empty-cover cannot gain extra hand cards or consume the pile.
s=fixed({base:'pass'});const before=JSON.stringify(s.h),left=s.pile.length;
for(let i=0;i<2;i++){act(s,'special');act(s,'ok')}
assert.deepEqual(s.score,[1,1]);assert(s.bothPass);act(s,'next');
assert.equal(JSON.stringify(s.h),before);assert.equal(s.pile.length,left);assert.deepEqual(s.uses,[2,2]);
// Kings are not the same suit as jokers; jokers still match by their zero value.
s=fixed({base:'snatch'},[[52,0,4,5],[38,26,31,32]]);commit(s,52);commit(s,38);assert.equal(s.snatch,false);
s=fixed({base:'snatch'},[[52,0,4,5],[53,26,31,32]]);commit(s,52);commit(s,53);assert.equal(s.snatch,true);
// Investment is checked at the new round even if it was blocked last round.
s=fixed({invest:'1'});s.r=7;s.inv=[8,0];s.phase='result';s.turn=-1;
act(s,'next');assert.equal(s.r,8);assert(s.over);assert.equal(s.winner,0);
// Negative means round-target and low-point logic still return finite values.
s=fixed({invert:'1',color:'1',gift:'1',roundParity:'1',cardParity:'1'});commit(s,12);commit(s,26);
assert(Number.isFinite(s.j.r)&&Number.isFinite(s.j.b));intact(s);
let seed=20261216;const previous=Math.random;
Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
try{
 let games=0,steps=0;
 const bases=['plain','court','pass','snatch','die','coin','binary','tide'];
 const ext=['return','ask','show','link','again','invert','color','browse','gift','bet','invest','shift','declare'];
 for(const id of ['classic','duel','night'])for(let k=0;k<88;k++){
  const opt={base:bases[k%8],policy:['','random',...Array.from({length:9},(_,i)=>String(i))][k%11],target:'30',roundParity:String(k%2),cardParity:String((k>>1)%2)};
  ext.forEach((key,j)=>{if(k<ext.length?k===j:k%4===0||((k*31+j*17)%7<3))opt[key]='1'});
  let state=make(id,{humans:2,rounds:12,level:k%3,opt}),count=0;intact(state);
  while(!state.over&&count++<3000){
   state=JSON.parse(JSON.stringify(state));assert.equal(typeof MODES[id].view(state),'string');
   if(state.turn<0)act(state,'next');else MODES[id].bot(state);
   intact(state);steps++;
  }
  assert(state.over,`${id} stuck at ${state.r}/${state.phase}`);assert.equal(state.turn,-1);games++;
 }
 console.log(`双人组合 · ${games} 局，${steps} 步。8 基础、13 扩展、9 方针、3 难度、连辩牌注、空覆、王花色、投资时机和逐步存档通过。`);
}finally{Math.random=previous}
