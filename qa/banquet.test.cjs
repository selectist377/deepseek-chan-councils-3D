'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const test=require('node:test');
const root=path.resolve(__dirname,'..');
const source=['core','banquet'].map(n=>fs.readFileSync(path.join(root,'src',n+'.js'),'utf8')).join('\n');
function engine(seed=1){
 let state=seed>>>0;
 const math=Object.create(Math);math.random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296};
 const ctx=vm.createContext({Math:math});
 const api=vm.runInContext(source+'\n;({MODES,make,pump,deck,judge,face})',ctx);
 return {...api,reset(n){state=n>>>0}};
}
const plain=x=>JSON.parse(JSON.stringify(x));
function cardsIn(s){return [...s.pile,...s.bin,...s.h.flat(),...s.cover.flat()]}
function invariant(s){
 const cs=cardsIn(s);assert.equal(cs.length,54,'54 张牌守恒');assert.equal(new Set(cs).size,54,'每张牌只能处于一个牌区');assert(cs.every(c=>Number.isInteger(c)&&c>=0&&c<54));
 assert(s.h.every(h=>h.length<=4));assert(s.cover.every(h=>h.length<=2));assert(s.score.every(Number.isInteger));
 if(s.over)assert.equal(s.turn,-1);else if(s.phase==='result')assert.equal(s.turn,-1);else assert(s.turn===0||s.turn===1);
 JSON.stringify(s);
}
function visibleFaces(html){return Array.from(html.matchAll(/aria-label="([^"]+)"/g),m=>m[1]).filter(x=>x!=='暗牌').sort()}
function privacy(api,m,s){
 const html=m.view(s);assert.equal(typeof html,'string');assert(!/undefined|NaN/.test(html));
 let cs=[];
 if(s.phase==='exchange')cs=s.h[1-s.turn];
 else if(s.phase==='adjust')cs=s.h[s.turn];
 else if(s.revealed)cs=s.cover.flat();
 assert.deepEqual(visibleFaces(html),Array.from(cs,api.face).sort(),'页面只含当前阶段可见牌面');
 // Hidden selections use slot indices; a card's ID must not become a back's value.
 if(s.phase==='blind')for(const v of html.matchAll(/data-a="select" data-v="([^"]+)"/g))assert(+v[1]>=0&&+v[1]<s.h[s.turn].length);
 if(['exchange','blind','adjust'].includes(s.phase)&&s.r===1)assert.equal(s.log.length,0,'揭示前不写牌面或秘密动作到公共日志');
 return html;
}
function toBlind(api,s){const m=api.MODES.banquet;m.act(s,'take','0');m.act(s,'take','0');assert.equal(s.phase,'blind')}
function cover(m,s,a=0,b=1){m.act(s,'select',String(a));m.act(s,'select',String(b));m.act(s,'ok','')}
function toAdjust(api,s){toBlind(api,s);cover(api.MODES.banquet,s);cover(api.MODES.banquet,s);assert.equal(s.phase,'adjust')}
function forced(api,covers,{round=1,rounds=8}={}){
 const s=api.make('banquet',{rounds});s.r=round;s.red=(round-1)%2;
 s.cover=covers.map(cs=>cs.slice());const used=new Set(covers.flat()),remaining=Array.from({length:54},(_,i)=>i).filter(c=>!used.has(c));
 s.h=[remaining.splice(0,2),remaining.splice(0,2)];s.sizes=[4,4];s.pile=remaining;s.bin=[];s.phase='adjust';s.turn=1;s.sel=[];s.handSel=-1;s.slotSel=-1;s.score=[0,0];s.revealed=false;s.lines=[];s.log=[];
 return s;
}
function mutateHidden(s){
 const copy=plain(s),p=s.phase,i=s.turn;
 const zones=[copy.pile,copy.bin];
 if(p==='exchange')zones.push(copy.h[i]);
 if(p==='blind')zones.push(...copy.h,...copy.cover);
 if(p==='adjust')zones.push(copy.h[1-i],...copy.cover);
 const all=zones.flat().reverse();let at=0;
 for(const z of zones)for(let n=0;n<z.length;n++)z[n]=all[at++];
 invariant(copy);return copy;
}
function actionTrace(m,s){
 const before=plain(s);m.bot(s);
 return {phase:s.phase,turn:s.turn,sel:plain(s.sel),handSel:s.handSel,slotSel:s.slotSel,taken:plain(s.taken),counts:s.h.map(h=>h.length),covers:s.cover.map(h=>h.length),before};
}
function random(seed){let x=seed>>>0;return n=>{x=(Math.imul(x,1103515245)+12345)>>>0;return Math.floor(x/4294967296*n)}}
function randomAction(m,s,rng){
 const i=s.turn;
 if(s.phase==='exchange')return m.act(s,'take',String(rng(s.h[1-i].length)));
 if(s.phase==='blind'){
  if(s.sel.length===2)return m.act(s,'ok','');
  const choices=Array.from({length:s.h[i].length},(_,k)=>k).filter(k=>!s.sel.includes(k));return m.act(s,'select',String(choices[rng(choices.length)]));
 }
 if(s.phase==='adjust'){
  const k=rng(3);
  if(k===0)return m.act(s,'keep','');
  m.act(s,'slot',String(rng(s.cover[i].length)));
  if(k===1&&s.h[i].length){m.act(s,'hand',String(rng(s.h[i].length)));return m.act(s,'replace','')}
  return m.act(s,'withdraw','');
 }
 throw Error('未知随机阶段 '+s.phase);
}

test('core + banquet 可纯 VM 加载；接口、双人配置与原稿存在',()=>{
 const a=engine(),m=a.MODES.banquet;
 assert.deepEqual(Object.keys(a.MODES),['banquet']);
 for(const name of ['init','act','bot','view','end'])assert.equal(typeof m[name],'function');
 assert.deepEqual([m.seats,m.min,m.max,m.rounds],[2,2,2,8]);assert.equal(typeof m.options,'string');
 for(const text of ['同时','互换','收回','奇数','补至 4','不足 2'])assert(m.help.includes(text));
 const original=fs.readFileSync(path.join(root,'input','荒宴记原稿.txt'),'utf8');assert(original.includes('游戏所需扑克牌牌堆：54张'));assert(original.includes('秘密决定是否更换/拿走'));
});

test('初始按席位轮流暗摸 4 张；交换按双方选择前的手牌同时执行',()=>{
 const a=engine();a.reset(51);const d=Array.from(a.deck()),expected=[[],[]];for(let n=0;n<4;n++)for(let i=0;i<2;i++)expected[i].push(d.pop());
 a.reset(51);const s=a.make('banquet'),m=a.MODES.banquet;assert.deepEqual(plain(s.h),expected);invariant(s);privacy(a,m,s);
 const before=plain(s.h);m.act(s,'take','2');assert.deepEqual(plain(s.h),before);assert.equal(s.turn,1);privacy(a,m,s);
 m.act(s,'take','1');assert.equal(s.phase,'blind');
 const sorted=cs=>Array.from(cs).sort((x,y)=>x-y);
 assert.deepEqual(sorted(s.h[0]),sorted([before[0][0],before[0][2],before[0][3],before[1][2]]));
 assert.deepEqual(sorted(s.h[1]),sorted([before[1][0],before[1][1],before[1][3],before[0][1]]));invariant(s);privacy(a,m,s);
});

test('盲扣必须恰好两张，余牌到双方盲扣完成才可见，非法动作无效',()=>{
 const a=engine(9),s=a.make('banquet'),m=a.MODES.banquet;toBlind(a,s);
 const bad=['-1','01','4','54','1.5','NaN','1e0','0,1',''];
 for(const v of bad){const before=JSON.stringify(s);m.act(s,'select',v);assert.equal(JSON.stringify(s),before)}
 m.act(s,'ok','');assert.equal(s.turn,0);m.act(s,'select','0');m.act(s,'ok','');assert.equal(s.turn,0);
 m.act(s,'select','1');m.act(s,'select','2');assert.equal(s.sel.length,2);m.act(s,'ok','');
 assert.equal(s.phase,'blind');assert.equal(s.turn,1);assert.equal(s.cover[0].length,2);privacy(a,m,s);
 cover(m,s);assert.equal(s.phase,'adjust');assert.equal(s.turn,0);privacy(a,m,s);invariant(s);
 const before=JSON.stringify(s);m.act(s,'replace','');m.act(s,'withdraw','');m.act(s,'ok','');m.act(s,'take','0');assert.equal(JSON.stringify(s),before);
});

test('更换将所选明余牌与暗扣牌一换一；收回保留暗牌；对席看不到调整方式',()=>{
 const a=engine(99),s=a.make('banquet'),m=a.MODES.banquet;toAdjust(a,s);
 const own=plain(s.h[0]),covered=plain(s.cover[0]),otherView=m.view({...plain(s),turn:1});
 m.act(s,'hand','1');m.act(s,'slot','0');m.act(s,'replace','');
 assert.equal(s.h[0][1],covered[0]);assert.equal(s.cover[0][0],own[1]);assert.equal(s.h[0].length,2);assert.equal(s.cover[0].length,2);
 assert.equal(m.view(s),otherView);privacy(a,m,s);invariant(s);
 const taken=s.cover[1][1];m.act(s,'slot','1');m.act(s,'withdraw','');
 assert.equal(s.h[1].length,3);assert(s.h[1].includes(taken));assert.equal(s.cover[1].length,1);assert.equal(s.phase,'result');assert.equal(s.turn,-1);privacy(a,m,s);invariant(s);
 const t=a.make('banquet');toAdjust(a,t);const pending=m.view({...plain(t),turn:1});m.act(t,'slot','0');m.act(t,'withdraw','');assert.equal(m.view(t),pending,'对席界面不泄露先手收回导致的牌数变化');
});

test('公开后按纯净均点、单色、王牌翻转、平局与轮换阵营计分',()=>{
 const a=engine(4),m=a.MODES.banquet;
 for(const [cs,round,w,score] of [
  [[[7,8],[33]],1,0,[1,0]], // ceil((8+9)/2)=9 > black 8
  [[[7],[33]],1,-1,[1,1]],
  [[[0],[1]],1,0,[1,0]],
  [[[52],[12,31]],1,1,[0,1]],
  [[[52],[53]],1,-1,[1,1]],
  [[[7,8],[33]],2,1,[0,1]],
  [[[52],[0]],1,1,[0,1]]
 ]){
  const s=forced(a,cs,{round});m.act(s,'keep','');assert.equal(s.w,w);assert.deepEqual(plain(s.score),score);assert.deepEqual(plain(s.j),plain(a.judge(cs.flat())));privacy(a,m,s);invariant(s);
 }
});

test('轮末弃置公开牌、按席位补至4、换色；到轮限仍完成补牌并终局',()=>{
 const a=engine(3),m=a.MODES.banquet,s=forced(a,[[7,8],[33]]);m.act(s,'keep','');
 const h=plain(s.h),pile=plain(s.pile),cs=plain(s.cover.flat());const expected=h.map(x=>x.slice());for(let i=0;i<2;i++)while(expected[i].length<4)expected[i].push(pile.pop());
 m.act(s,'next','');assert.deepEqual(plain(s.h),expected);assert.deepEqual(plain(s.pile),pile);assert.deepEqual(plain(s.bin),cs);assert.equal(s.r,2);assert.equal(s.red,1);assert.equal(s.phase,'exchange');invariant(s);privacy(a,m,s);
 const t=forced(a,[[7],[33]],{rounds:1});m.act(t,'keep','');m.act(t,'next','');assert(t.over);assert.equal(t.winner,-1);assert(t.over.detail.includes('达到指定轮数'));assert.deepEqual(plain(t.h.map(h=>h.length)),[4,4]);invariant(t);privacy(a,m,t);
});

test('牌堆耗尽即结束，补不满的席位不再开轮；提前结算不公开隐藏手牌',()=>{
 const a=engine(8),m=a.MODES.banquet,s=forced(a,[[7,8],[33]]);
 s.bin.push(...s.pile.splice(0,s.pile.length-1));m.act(s,'keep','');m.act(s,'next','');assert(s.over.detail.includes('牌堆耗尽'));assert.equal(s.pile.length,0);invariant(s);privacy(a,m,s);
 const t=a.make('banquet');t.pile.push(...t.h[0].splice(1));t.phase='result';t.turn=-1;t.cover=[[],[]];t.pile.splice(0).forEach(c=>t.bin.push(c));m.act(t,'next','');assert(t.over);invariant(t);privacy(a,m,t);
 for(const phase of ['exchange','blind','adjust']){const u=a.make('banquet');if(phase==='blind')toBlind(a,u);if(phase==='adjust')toAdjust(a,u);m.end(u);assert(u.over);assert.equal(u.turn,-1);assert.deepEqual(visibleFaces(m.view(u)),[]);invariant(u);const frozen=JSON.stringify(u);m.act(u,'next','');m.bot(u);assert.equal(JSON.stringify(u),frozen)}
});

test('UI 和 AI 对不可见牌值、牌堆顺序及对席秘密选择满足非干扰',()=>{
 const a=engine(20),m=a.MODES.banquet;
 for(let level=0;level<3;level++)for(const phase of ['exchange','blind','adjust'])for(let actor=0;actor<2;actor++){
  const s=a.make('banquet',{level});
  if(phase==='exchange'&&actor===1)m.act(s,'take','0');
  if(phase==='blind'){toBlind(a,s);if(actor===1)cover(m,s)}
  if(phase==='adjust'){toAdjust(a,s);if(actor===1)m.act(s,'keep','')}
  const t=mutateHidden(s);assert.equal(m.view(s),m.view(t));
  for(let n=0;n<8;n++){
   const l=plain(s),r=plain(t);a.reset(901+n);const lt=actionTrace(m,l);a.reset(901+n);const rt=actionTrace(m,r);delete lt.before;delete rt.before;
   assert.deepEqual(lt,rt,`${phase} / 席 ${actor} / 级别 ${level}`);
  }
 }
});

test('720 局随机/AI对局覆盖所有阶段；每一步检查54牌唯一与页面保密',()=>{
 const a=engine(654),m=a.MODES.banquet,branches=new Set();let steps=0,rounds=0;
 for(let n=0;n<720;n++){
  const s=a.make('banquet',{humans:n%2+1,level:n%3,rounds:[1,4,8,16,99][n%5]}),rng=random(n+771);let t=0;
  while(!s.over){
   assert(t++<1000,'必须有限步终局');branches.add(s.phase);invariant(s);privacy(a,m,s);
   if(s.turn===-1){rounds++;m.act(s,'next','')}else if(n%2)m.bot(s);else randomAction(m,s,rng);
  }
  invariant(s);privacy(a,m,s);assert.equal(s.winner,s.score[0]>s.score[1]?0:s.score[0]<s.score[1]?1:-1);steps+=t;
 }
 assert.deepEqual([...branches].sort(),['adjust','blind','exchange','result']);assert(rounds>3000);assert(steps>30000);
 console.log(`荒宴记随机测试：720 局 / ${rounds} 轮 / ${steps} 步；全程 54 牌唯一、视图保密。`);
});

test('兼容 core make/pump；单真人连续交接不会触发200步保护',()=>{
 const a=engine(6),m=a.MODES.banquet;
 for(let n=0;n<120;n++){
  const s=a.make('banquet',{humans:1,rounds:8,level:n%3});let turns=0;
  while(!s.over){assert(turns++<500);a.pump(s);assert(s.turn===0||s.turn===-1);invariant(s);privacy(a,m,s);if(s.turn===-1)m.act(s,'next','');else m.bot(s)}
  invariant(s);
 }
});
