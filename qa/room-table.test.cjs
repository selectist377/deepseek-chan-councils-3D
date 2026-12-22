'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {make,MODES}=require('../testkit');
const createTable=Function(fs.readFileSync(path.join(__dirname,'../rooms/table.js'),'utf8')+'\nreturn createHeartTable')();
const game=createTable(make,MODES.heart);
const cfg={rounds:2,sea:'open',returned:'keep'};
const view=(t,i)=>{
 const v=game.project(t,i);assert.ok(game.validView(v,i),v.phase);return v;
};
const msg=(t,i,kind,data={})=>({stage:view(t,i).stage,step:view(t,i).step,kind,...data});
function play(t,i,kind,data){
 const m=msg(t,i,kind,data);
 assert.ok(game.move(t,i,m),[i,kind,t.s.phase].join(' '));
 assert.ok(MODES.heart.valid(t.s));
 assert.equal(game.move(t,i,m),false,'重发必须无效');
}
function reject(t,i,kind,data){
 const before=JSON.stringify(t);assert.equal(game.move(t,i,msg(t,i,kind,data)),false);
 assert.equal(JSON.stringify(t),before);
}
for(const invalid of [{},null,{...cfg,sea:'both'},{...cfg,rounds:-1},{...cfg,rounds:100},{...cfg,rounds:1.1}]){
 assert.throws(()=>game.start(invalid));
}
const room=game.start(cfg);
assert.throws(()=>view(room,2));
for(const patch of [{score:['<b>',2]},{left:'x'},{hand:[-1]},{seat:0},{cover:[[1],[2]]},{sea:[0]},{round:'2'},{cfg:{sea:'a'}}]){
 assert.equal(game.validView({...view(room,1),...patch},1),false);
}
assert.equal(game.move(room,-1,null),false);
assert.equal(view(room,0).hand.length,4);
reject(room,1,'ask',{prompt:99,letter:''});
reject(room,1,'ask',{prompt:1,letter:'<abc>'});
play(room,1,'ask',{prompt:3,letter:'abc'});
assert.equal(view(room,1).hand,undefined);
assert.equal(view(room,0).letters,undefined);
reject(room,1,'passQuestion');
play(room,0,'passQuestion');
assert.deepEqual(view(room,0).letters,[null,'abc']);
assert.equal(view(room,1).sea.length,54);
play(room,0,'next');play(room,1,'answer',{letter:'cde'});
assert.deepEqual(view(room,0).answers,[null,'cde']);
reject(room,1,'answer',{letter:'xyz'});play(room,1,'next');
assert.ok(!JSON.stringify(room).includes('"abc"')&&!JSON.stringify(room).includes('"cde"'));
assert.equal(view(room,1).sea,undefined);
reject(room,1,'passSwap');
for(const give of [[1,1],[4],[0,1,2],[-1],['1'],[0.3],[],null]){
 reject(room,0,'swap',{give,take:[2]});
}
reject(room,0,'swap',{give:[0,1],take:[1,1]});
play(room,0,'swap',{give:[1,0],take:[52,18]});
assert.equal(view(room,0).sea,undefined);
reject(room,1,'swap',{give:[0],take:[18]});
play(room,1,'passSwap');
const firstBlack=msg(room,1,'pledge',{give:[1]});
reject(room,1,'pledge',{give:[4]});play(room,1,'pledge',{give:[1,2]});
assert.equal(view(room,0).cover,undefined);
assert.equal(view(room,1).hand,undefined);
assert.deepEqual(Object.keys(view(room,0)).sort(),['seat','stage','step','round','phase','match','red','cfg','score','left','active','otherReady','hand'].sort());
play(room,0,'pledge',{give:[0]});assert.equal(room.s.phase,'result');
assert.deepEqual(view(room,0).cover,view(room,1).cover);
play(room,1,'next');play(room,0,'next');assert.equal(room.s.red,1);
assert.equal(game.move(room,1,firstBlack),false);
let count=0;
for(let n=0;n<64;n++){
 const t=game.start({rounds:n%2?0:1+n%8,sea:n%4<2?'hidden':'open',returned:n%8<4?'keep':'free'});
 while(!t.s.over){
   const s=t.s;
   for(const i of [0,1]){
     const p=view(t,i);
     assert.equal(p.hand.length,s.h[i].length);assert.deepEqual(p.hand,s.h[i]);
     assert.equal(p.pile,undefined);assert.equal(p.h,undefined);
     play(t,i,'passQuestion');
   }
   for(const i of [1,0]){
     if(s.cfg.opt.sea==='hidden')assert.equal(view(t,i).sea,undefined);
     play(t,i,'next');
   }
   for(const i of [s.red,1-s.red]){
     const p=view(t,i);
     if(s.cfg.opt.sea==='hidden')assert.equal(p.sea,undefined);
     const take=p.sealed.flatMap((used,k)=>used?[]:[k]).slice(0,Math.min(2,p.hand.length));
     if(take.length)play(t,i,'swap',{give:take.map((_,k)=>k),take});
     else play(t,i,'passSwap');
   }
   for(const i of [1,0])play(t,i,'pledge',{give:s.h[i].length>1&&n%3?[0,1]:[0]});
   if(!s.over)for(const i of [0,1])play(t,i,'next');
   count++;
 }
 for(const i of [1,0])play(t,i,'again');
 assert.equal(t.match,2);assert.equal(t.s.phase,'look');assert.deepEqual(t.s.score,[0,0]);
}
console.log('联机裁定通过 · 64 场，'+count+' 轮 · 并发、重发、越权、隐藏信息、跨轮换色和再来一局');
