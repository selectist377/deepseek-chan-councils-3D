'use strict';
const assert=require('node:assert/strict');
const {MODES,make,judge,evaluate,deck,val,red,face}=require('../testkit.js');
let groups=0;
const test=(name,f)=>{f();groups++;console.log('✓ '+name)};
let seed=1633613;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
test('54 张牌的唯一性、王色和面值',()=>{const d=deck();assert.equal(d.length,54);assert.equal(new Set(d).size,54);assert.equal(d.filter(red).length,27);assert.equal(d.reduce((sum,c)=>sum+val(c),0),364);assert.equal(face(52),'大王');assert.equal(face(53),'小王');assert.equal(val(0),1);assert.equal(val(12),13)});
test('均点、单色、空牌和一王两王',()=>{
 for(const [cards,w,r,b] of [[[8,26,35],0,9,6],[[9,35],-1,10,10],[[], -1,0,0],[[52],1,0,0],[[53],0,0,0],[[52,53],-1,0,0],[[9,34,52],0,5,9],[[9,34,52,53],-1,5,5]]){const j=judge(cards);assert.equal(j.w,w,JSON.stringify(cards));assert.equal(j.r,r);assert.equal(j.b,b)}
 assert.equal(judge([52],false).w,0);
});
test('牌序、花色替代和双翻的等价性',()=>{for(let n=0;n<250;n++){const list=deck().slice(0,n%8),a=judge(list),b=judge(list.slice().reverse());assert.deepEqual(a,b);const alt=list.map(c=>c>=52?c:(c<26?(c+13)%26:26+(c-26+13)%26));assert.deepEqual(judge(alt),a);if(a.w>=0)assert.equal(judge(list,false).w,a.j%2?1-a.w:a.w)}});
test('取整、负分、无色王和投资加值',()=>{const raw=[{side:0,pt:8},{side:0,pt:9},{side:1,pt:8}];assert.equal(evaluate(raw).w,0);assert.equal(evaluate(raw,{floor:true}).w,-1);assert.equal(evaluate(raw,{low:true}).w,1);assert.equal(evaluate(raw.concat({side:-1,pt:0,joker:true})).w,1);assert.equal(evaluate([{side:0,pt:-5},{side:1,pt:-8}]).w,0);assert.equal(evaluate([{side:0,pt:3},{side:1,pt:3}],{buff:[1,0]}).r,4)});
test('旋驻棋中心禁落、预览不改状态及实落旋移',()=>{const s=make('orbit',{humans:2,level:0}),m=MODES.orbit,c=s.h[0][0];m.act(s,'card',String(c));m.act(s,'cell','27');m.act(s,'confirm','');assert.equal(s.turn,0);assert(!s.board[27]);m.act(s,'cell','0');const old=JSON.stringify(s.board);m.act(s,'preview','');m.view(s);assert.equal(JSON.stringify(s.board),old);m.act(s,'preview','');m.act(s,'confirm','');assert.equal(s.turn,1);assert.equal(s.board[0].c,c);const second=s.h[1][0];m.act(s,'card',String(second));m.act(s,'cell','7');m.act(s,'confirm','');assert.equal(s.turn,1);m.act(s,'cell','1');m.act(s,'confirm','');assert.equal(s.board[2].c,c);assert.equal(s.board[3].c,second)});
test('旋驻棋 60 局中牌总量、唯一性与可序列化恢复',()=>{const m=MODES.orbit;for(let k=0;k<60;k++){let s=make('orbit',{level:k%3}),n=0;while(!s.over&&n++<600){if(s.turn<0)m.act(s,'next','');else m.bot(s);const all=s.pile.concat(s.h.flat(),s.board.filter(Boolean).map(x=>x.c));assert.equal(all.length,54);assert.equal(new Set(all).size,54);assert(s.board.every(x=>!x||[0,1].includes(x.by)));if(n%7===0)s=JSON.parse(JSON.stringify(s))}assert(s.over,'orbit terminates');assert.equal(typeof m.view(s),'string')}});
test('反思最多六轮，不按总积分宣判胜负',()=>{const s=make('mirror',{rounds:99}),m=MODES.mirror;let n=0;while(!s.over&&n++<40)m.bot(s);assert.equal(s.entries.length,6);assert.equal(s.over.headline,'把问题还给自己');assert.equal(s.pile.length,6)});
console.log(`Core / orbit / mirror: ${groups} groups passed.`);
