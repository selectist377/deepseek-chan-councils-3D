'use strict';
const assert=require('node:assert/strict');
// 仅验证桌面规则，客户端不会加载此脚本。正数表示红牌，负数表示黑牌。
const {ports,edges,red,shortest,connected,lanes,route}=require('./tabletop-map.cjs');
let state=20261229;
const random=n=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return Math.floor(state*n/4294967296)};
function shuffle(list){
 const a=list.slice();
 for(let i=a.length-1;i>0;i--){const j=random(i+1);[a[i],a[j]]=[a[j],a[i]]}
 return a;
}
const deck=Array.from({length:52},(_,i)=>(i%13+1)*(i<26?1:-1));
const stones=Array.from({length:7},(_,j)=>Array.from({length:7-j},(_,i)=>[j,i+j])).flat();
assert.equal(stones.length,28);
function mean(cards){
 return [1,-1].map(sign=>{
  const pile=cards.filter(c=>Math.sign(c)===sign);
  return pile.length?Math.ceil(pile.reduce((sum,c)=>sum+Math.abs(c),0)/pile.length):0;
 });
}
function judge(r,b,cards){
 const targets=[0,1].map(i=>1+r[i]+b[i]);
 const points=mean(cards),delta=points.map((v,i)=>v?Math.abs(v-targets[i]):Infinity);
 const result=delta[0]===delta[1]?[1,1]:delta.map((d,i)=>d>delta[1-i]?0:2+Number(d===0&&!!points[1-i]));
 return {targets,points,delta,result};
}
const r=[2,5],b=[3,4],rr=[5,2];
assert.deepEqual(judge(r,b,[8,-13,-8]),{targets:[6,10],points:[8,11],delta:[2,1],result:[0,2]});
assert.deepEqual(judge(rr,b,[8,-13,-8]),{targets:[9,7],points:[8,11],delta:[1,4],result:[2,0]});
assert.deepEqual(judge(rr,b,[8,9,-5]).result,[3,0]);
assert.deepEqual(judge(rr,b,[8,-6]).result,[1,1]);
assert.deepEqual(judge(rr,b,[9,9]).result,[2,0]);
let pairs=0;
for(const u of stones)for(const v of stones)for(const i of [0,1])for(const k of [0,1]){
 if(u===v)continue;
 const a=i?u.slice().reverse():u,bb=k?v.slice().reverse():v;
 const {targets}=judge(a,bb,[1,-13]);
 assert(targets.every(c=>c>=1&&c<=13));pairs++;
}
assert.equal(pairs,3024);
function duel(){
 const pile=shuffle(deck),bag=shuffle(stones);
 const players=[0,1].map(()=>({hand:pile.splice(0,4),tiles:bag.splice(0,3),sum:0,bell:true}));
 for(let i=0;i<8;i++){
  const seats=[players[i%2],players[1-i%2]],cards=[];
  const t=seats.map(p=>{
   assert.equal(p.hand.length,4);assert.equal(p.tiles.length,3);
   const stone=p.tiles.splice(random(3),1)[0];
   cards.push(...p.hand.splice(0,1+random(2)));
   return random(2)?stone.slice():stone.slice().reverse();
  });
  seats.forEach((p,k)=>{if(p.bell&&t[k][0]!==t[k][1]&&!random(6)){p.bell=false;t[k].reverse()}});
  const score=judge(...t,cards);
  for(const [k,p] of seats.entries()){
   p.sum+=score.result[k];
   if(i<7){p.hand.push(...pile.splice(0,4-p.hand.length));p.tiles.push(bag.shift())}
  }
 }
 assert.equal(bag.length,8);assert(pile.length>=16);
 return players.map(p=>p.sum);
}
const runs=12000,wins=[0,0,0],means=[0,0];
for(let i=0;i<runs;i++){
 const [a,b]=duel();
 wins[a===b?2:a>b?0:1]++;means[0]+=a;means[1]+=b;
}
console.log({pairs,duels:runs,wins,mean:means.map(x=>x/runs)});
function capacity(cards){
 const [r,b]=mean(cards);
 return cards.map(c=>r&&b&&(c>0?r>=b:b>=r)?2:1);
}
function merge(permanent,strokes){
 const attempted=strokes.flat();
 const unique=new Set(attempted);
 for(const id of unique){
  assert(edges.includes(id),id);
  if(attempted.filter(k=>k===id).length===1)permanent.add(id);
 }
}
for(const north of ['B1','D1'])for(const south of ['B5','D5'])assert.equal(shortest(['A3',north,south,'E3']),11);
assert.equal(shortest(),11);assert(lanes.every(k=>edges.includes(k)));assert(connected(ports,lanes));
function valid(stroke,c,cap){
 assert(stroke.length<=cap);
 assert(stroke.every(e=>red(e)===(c>0)&&edges.includes(e)));
 if(stroke.length===2)assert(stroke[0]!==stroke[1]&&stroke[0].split('-').some(v=>stroke[1].includes(v)));
}
function dryRun(){
 const saved=new Set(),cards=new Set();
 const test=[
  [[8,5,-6],['A1-B1-C1','B1-C1-D1','A3-A2']],
  [[-9,2,-7],['E1-E2-E3','B1-C1','E3-E4-E5']],
  [[-4,6,7],['A2-A1','D1-E1','D5-E5']]
 ];
 for(const [drop,drawing] of test){
  const lengths=capacity(drop),moves=drawing.map(route);
  moves.forEach((s,k)=>{valid(s,drop[k],lengths[k]);assert(!cards.has(drop[k]));cards.add(drop[k])});
  merge(saved,moves);
  assert.equal(saved.size,[3,8,11][cards.size/3-1]);assert.equal(connected(ports,saved),cards.size===9);
 }
 assert.equal(saved.size,11);assert(connected(ports,saved));
 assert.deepEqual(capacity([7,-6,-7]),[2,2,2]);assert.deepEqual(capacity([7,6,11]),[1,1,1]);
}
dryRun();
const stored=new Set(['A1-B1']);
merge(stored,[['A1-B1','B1-C1'],['A1-B1','B1-C1'],['B1-C1']]);
assert.deepEqual([...stored],['A1-B1'],'旧线不消失，同一新段由三人画仍抵消');

// 分别移除四种花色的航标牌。用一条已验证的路线分配落笔，检查补牌、容量与轮数。
// 这是无撞线的理想协作场景，真实玩家不能看同伴的画，结果不能解释成人类胜率。
const maps=[['B1','D5'],['D1','B5'],['B1','B5'],['D1','D5']].map(([north,south],suit)=>{
 const goals=['A3',north,south,'E3'];
 const path=route('A3-A2-A1-B1-C1-D1-E1-E2-E3 '+(south==='D5'?'E3-E4-E5-D5':'A3-A4-A5-B5'));
 assert(path.every(k=>edges.includes(k))&&connected(goals,path));
 assert.equal(shortest(goals),path.length);
 return {suit,goals,path};
});
function coOp(n,{suit,goals,path},loose){
 const pack=deck.slice();
 const [beacon]=pack.splice(suit*13+random(13),1);
 assert.equal(Math.sign(beacon),suit<2?1:-1);
 const pile=shuffle(pack),hands=Array.from({length:n},()=>pile.splice(0,4)),saved=new Set();
 const rounds=12/n+1;
 for(let round=1;round<=rounds;round++){
  const open=path.filter(e=>!saved.has(e));
  const horizontal=open.filter(red).length;
  const drop=hands.map(h=>{
   assert.equal(h.length,4);
   const wish=random(open.length)<horizontal?1:-1;
   const options=h.filter(c=>c*wish>0).sort((a,b)=>Math.abs(b)-Math.abs(a));
   const pick=loose||!options.length?h[0]:options[0];
   h.splice(h.indexOf(pick),1);
   return pick;
  });
  const lengths=capacity(drop),all=[];
  for(const [i,c] of drop.entries()){
   const choice=open.filter(e=>red(e)===(c>0)),action=[];
   const j=choice.findIndex((e,j)=>choice[j+1]&&e.split('-').some(p=>choice[j+1].includes(p)));
   if(lengths[i]===2&&j>=0)action.push(...choice.slice(j,j+2));
   else if(choice.length)action.push(choice[0]);
   for(const part of action)open.splice(open.indexOf(part),1);
   valid(action,c,lengths[i]);all.push(action);
  }
  merge(saved,all);
  if(connected(goals,saved))return round;
  if(round<rounds)for(const hand of hands)hand.push(pile.shift());
  assert.equal(pile.length,51-n*(4+Math.min(round,rounds-1)));
 }
 return 0;
}
let trials=0;
for(const n of [2,3,4])for(const map of maps){
 const results=Array.from({length:1250},(_,i)=>coOp(n,map,i%2===1));
 trials+=results.length;
 assert(results.some(v=>v>0&&v<=12/n));
 console.log(n+' 人',map.goals.join(' '),'最短 11 段，算例校验 '+results.length+' 局');
}
assert.equal(trials,15000);
console.log('PASS 两套桌面规则、算例、补牌与灯位。未计真人胜率。');
