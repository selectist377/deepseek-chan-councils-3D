/* Page-side helpers used by qa/manual-capture.cjs. They only run on a real game page. */
(()=>{
'use strict';
const card=(suit,rank)=>suit*13+(rank-1);
const C={h:(r)=>card(0,r),d:(r)=>card(1,r),s:(r)=>card(2,r),c:(r)=>card(3,r),big:52,small:53};
/* Hide transient layers that are not part of the rule being illustrated (opening curtain, toasts, context hint, fx). */
function neutral(){
  try{if(typeof panel!=='undefined'&&panel==='tutorial')closePanel();}catch(e){}
  document.getElementById('manual-ann')?.remove();
  document.getElementById('opening-curtain')?.remove();
  document.body.classList.remove('opening');
  const t=document.getElementById('toast');if(t)t.hidden=true;
  document.getElementById('tip-bubble')?.setAttribute('hidden','');
  document.querySelectorAll('.ctx-hint,.fx-layer').forEach(e=>e.remove());
  if(!document.getElementById('manual-shot-css')){
    const st=document.createElement('style');st.id='manual-shot-css';
    st.textContent='#opening-curtain{display:none!important}*{animation-duration:0s!important;transition-duration:0s!important;caret-color:transparent!important}html{scroll-behavior:auto!important}';
    document.head.append(st);
  }
  return true;
}
/* Put a constructed real game state on screen without running step()/start() side effects. */
function show(s){
  try{if(panel)closePanel();}catch(e){}
  try{if(tut)tut=null;}catch(e){}
  try{pending=null;}catch(e){}
  covered=false;
  game=s;screen='play';chosen=s.id;document.getElementById('opening-curtain')?.remove();
  render(true);window.scrollTo(0,0);neutral();return s.id+'/'+s.phase;
}
function duel(id,opt,extra){
  const rounds=id==='night'?8:id==='classic'?16:12;
  return make(id,Object.assign({n:2,humans:1,cast:0,level:1,rounds,opt:Object.assign({base:'plain'},opt||{})},extra||{}));
}
/* Mirror of duel.js effective()/rule() (IIFE-scoped there) for constructing real settled states. */
function rule(s,k){return !!(s.cfg.opt&&s.cfg.opt[k])||s.temp===k;}
function effective(s,c){
  let side=+!red(c),pt=val(c),joker=c>=52||(s.base==='court'&&pt>=11);const e=s.evt||{};
  if(s.base==='tide'&&Math.floor(s.r/2)%2)side=1-side;
  if(rule(s,'color')&&val(c)%2!==s.r%2)side=1-side;
  if(joker)pt=0;else{
    if(s.base==='binary')pt%=2;
    if(s.base==='tide')pt=(pt+s.r)%13;
    if(e.change&&e.change.includes(pt))pt=e.change[1-e.change.indexOf(pt)];
    if(e.delta)pt+=(val(c)%2?-1:1)*e.delta;
    if(rule(s,'invert')&&s.r%2===+(s.cfg.opt.roundParity??1)&&val(c)%2===+(s.cfg.opt.cardParity??1))pt=-pt;
  }
  return {side,pt,joker,c};
}
function conv(s,x){return typeof x==='number'?effective(s,x):x;}
function tallyNow(s,list){
  const evt=Object.assign({},s.evt||{});
  return evaluate(list.map(x=>conv(s,x)),Object.assign({},evt,{buff:[s.red,1-s.red].map(i=>+(s.inv[i]>=2))}));
}
function evalNow(s,list,extra){
  const evt=Object.assign({},s.evt||{},extra||{});
  return evaluate(list.map(x=>conv(s,x)),evt);
}
/* Fill s.play / s.j / s.w / s.reveals directly so the real view() renders a settled hand. */
function result(s,p0,p1,o={}){
  s.play=[p0.map(x=>conv(s,x)),p1.map(x=>conv(s,x))];
  const j=tallyNow(s,p0.concat(p1));s.j=j;s.w=j.w<0?-1:j.w===0?s.red:1-s.red;
  s.bets=o.bets||s.bets||[[],[]];
  s.firstPlay=null;s.secondPlay=null;
  s.reveals=[{j,play:s.play,bets:s.bets,w:s.w}];
  s.phase=o.phase||'result';s.turn=o.turn==null?-1:o.turn;s.sel=[];s.sp='';
  if(o.score)s.score=o.score;if(o.h)s.h=o.h;if(o.lines)s.lines=o.lines;
  return j;
}
function classicResult(s,p0,p1,o={}){
  s.base=s.cfg.opt.base||'plain';s.battle=false;
  s.red=o.red!=null?o.red:(s.r-1)%2;
  const j=result(s,p0,p1,o);
  const label=p=>p.map(x=>face(x)).join(' ')||'空覆';
  if(!o.lines)s.lines=[`摊牌　${label(p0)} ／ ${label(p1)}　红 ${j.r} · 黑 ${j.b}${j.rev?' · 翻王':''}　${s.w<0?'平局':who(s,s.w)+'胜'}`];
  return j;
}
function roundsClassic(opt,extra){
  return duel('classic',Object.assign({base:'plain'},opt||{}),extra||{});
}
function setHands(s,h0,h1){s.h[0]=h0.slice();s.h[1]=h1.slice();}
function lines(s,arr){s.lines=arr.slice();}
function waitImg(){
  return Promise.all([...document.images].map(img=>img.complete&&img.naturalWidth?0:new Promise(res=>{img.addEventListener('load',res,{once:true});img.addEventListener('error',res,{once:true});setTimeout(res,1200)})));
}
// 用最终布局测量标注。小圆标放在控件边缘，文字说明跟着截图排版。
function annotate(items){
 document.getElementById('manual-ann')?.remove();
 const W=innerWidth,V=innerHeight;
 const layer=document.createElement('div');layer.id='manual-ann';
 layer.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:99990;font-family:var(--text-face)';
 const chat=document.querySelector('.tc-dialog[open],#inn-compass[open]');
 (chat||document.body).appendChild(layer);
 if(chat){const r=chat.getBoundingClientRect();layer.style.translate=(-r.x-chat.clientLeft)+'px '+(-r.y-chat.clientTop)+'px'}
 const issues=[],recs=[],labels=[];
 const bounds=(l,t,r,b)=>({l,t,r,b});
 const area=(a,b)=>Math.max(0,Math.min(a.r,b.r)-Math.max(a.l,b.l))*Math.max(0,Math.min(a.b,b.b)-Math.max(a.t,b.t));
 for(const [num,it] of items.entries()){
   const all=it.sel?[...document.querySelectorAll(it.sel)]:[];
   const els=it.all?all:(Array.isArray(it.idx)?it.idx:[it.idx??0]).map(i=>all[i]).filter(Boolean);
   const rects=els.map(e=>e.getBoundingClientRect()).filter(r=>r.width>0&&r.height>0);
   if(!rects.length){issues.push('未显示 '+it.sel);continue}
   const r=bounds(Math.min(...rects.map(v=>v.left)),Math.min(...rects.map(v=>v.top)),Math.max(...rects.map(v=>v.right)),Math.max(...rects.map(v=>v.bottom)));
   if(r.l<-1||r.t<-1||r.r>W+1||r.b>V+1)issues.push('超出窗口 '+it.sel+' '+[r.l,r.t,r.r,r.b].map(Math.round));
   const pad=it.pad??4;
   const outer=bounds(Math.max(2,r.l-pad),Math.max(2,r.t-pad),Math.min(W-2,r.r+pad),Math.min(V-2,r.b+pad));
   const box=document.createElement('div');
   box.style.cssText=`position:absolute;left:${outer.l}px;top:${outer.t}px;width:${outer.r-outer.l}px;height:${outer.b-outer.t}px;box-sizing:border-box;border:2.5px solid #ffcb63;border-radius:12px;box-shadow:0 0 0 1.5px #402015dd,inset 0 0 0 1px #311b12aa`;
   layer.append(box);
   recs.push({it,r,outer,num:num+1,content:els.map(x=>(x.innerText||x.getAttribute('aria-label')||'').replace(/\s+/g,' ')).join('/').slice(0,160)});
 }
 for(const {outer:r,num} of recs){
   const candidates=[[r.l-10,r.t+4],[r.r+10,r.t+4],[r.l-10,r.b-4],[r.r+10,r.b-4],[r.l,r.t],[r.r,r.t],[r.l,r.b],[r.r,r.b],[r.l,(r.t+r.b)/2],[r.r,(r.t+r.b)/2],[(r.r+r.l)/2,r.t],[(r.r+r.l)/2,r.b]];
   const options=candidates.map(([x,y],k)=>{
    let a=Math.max(3,Math.min(W-37,x-17)),b=Math.max(3,Math.min(V-37,y-17));
     if(chat){const d=chat.getBoundingClientRect();a=Math.max(d.left+4,Math.min(d.right-38,a));b=Math.max(d.top+4,Math.min(d.bottom-38,b))}
    const badge=bounds(a,b,a+34,b+34);
    const cost=labels.reduce((s,i)=>s+area(i,badge)*200,0)+recs.reduce((s,j)=>s+area(j.r,badge),0)+k*21;
    return {badge,cost};
   });
   const picked=options.sort((a,b)=>a.cost-b.cost)[0].badge;
   if(labels.some(x=>area(x,picked)>0))issues.push('编号重叠 '+num);
   labels.push(picked);
   const n=document.createElement('div');n.textContent=num;
   n.style.cssText=`position:absolute;left:${picked.l}px;top:${picked.t}px;width:34px;height:34px;display:grid;place-items:center;border-radius:50%;box-sizing:border-box;background:#ffcf6d;color:#271424;border:2px solid #2c1d22;font-weight:800;font-size:21px;line-height:1;box-shadow:0 2px 3px #0006`;
   layer.append(n);
 }
 return {issues,recs};
}

// 演示用固定牌序。凡涉及分池、棋盘旋移或裁判给分，直接驱动成品的行动函数。
function playCase(id, reveal=false){
 const {h,d,s:sp,c}=C;
 const n={orbit:2,team:4,referee:3,salon:4,guess:4,solo:1}[id];
 const g=make(id,{n,level:1,humans:1,cast:0,rounds:MODES[id].rounds,opt:{timer:'off'}});
 const act=(a,v='')=>MODES[id].act(g,a,String(v));
 const stack=(top,used=[])=>top.concat(Array.from({length:54},(_,i)=>i).filter(x=>!top.includes(x)&&!used.includes(x)));
 const bid=(side,num)=>{act('side',side);act('num',num);act('bid')};
 if(id==='orbit'){
  g.h=[[h(7),d(5),c(11),sp(2)],[sp(7),h(5),c(10),d(8)]];
  g.pile=stack([],g.h.flat());
  g.chosen=h(7);g.to=16;
  if(reveal){act('confirm');g.chosen=sp(7);g.to=25;act('confirm');if(!g.over||g.winningSeats[0]!==0)throw Error('共振结果不符')}
  else act('preview');
 }else if(id==='referee'||id==='team'){
  const team=id==='team';
  const cards=team?[[h(11),c(10)],[c(6),h(4)],[sp(5),d(3)],[d(8),sp(12)]]:[[c(6),h(11),sp(2),d(7)],[h(4),sp(9),c(10),d(6)],[d(5),sp(3),h(8),c(12)]];
  Object.assign(g,{r:2,turn:0,red:1,score:Array(n).fill(0),fighters:team?[0,1,2,3]:[0,1],ref:team?-1:2,h:cards,sel:[],play:cards.map(()=>[]),evt:{},details:[]});
  g.pile=stack([],cards.slice(0,team?4:2).flat()).slice(0,team?42:40);
  if(!team)g.other=stack([],cards[2]).slice(0,46);
  for(let i=0;i<n;i++){
   act('card',cards[i][0]);
   if(!team&&i>0)act('card',cards[i][1]);
   if(!reveal)break;
   act('ok');
  }
  if(reveal&&g.phase!=='reveal')throw Error('未触发判分');
 }else if(id==='salon'){
  Object.assign(g,{r:1,dealer:0,turn:0,common:[h(8),sp(6)],h:[d(4),sp(12),h(13),sp(8)]});
  g.pile=stack([c(10)],[...g.h,...g.common]);
  act('stake',1);
  if(reveal)for(const move of ['追证','应变','反诘','停论'])act('move',move);
 }else{
  const solo=id==='solo';
  Object.assign(g,{r:2,n:3,until:0,pile:stack([h(9),d(8),solo?c(10):sp(11)])});
  if(solo){
   g.sel=[0,1];act('buy');
   if(reveal){act('place',0);act('place',1);bid(1,9)}
  }else if(reveal){
   bid(0,9);bid(1,10);bid(1,13);bid(0,8);
  }else{g.sel=[0,2];g.side=0;g.num=9}
 }
 if(reveal&&['salon','solo','guess'].includes(id)&&g.phase!=='result')throw Error('未完成结算 '+id);
 return show(g);
}

function home(){
 game=null;covered=false;saved=null;host=0;goHome();neutral();window.scrollTo(0,0);
}
// 固定示例牌和身份，计分、揭示、共享胜利全部通过真实模式的操作推进。
function harmony(which){
 document.querySelector('.tc-dialog [data-chat="close"]')?.click();
 const h=MODES.harmony,n=which==='ballot'||which==='table'||which==='chat'?6:4;
 const s=make('harmony',{n,humans:1,cast:0,rounds:which==='unique'?2:6,opt:{minutes:'off',revealEvery:'0'}});
 s.side=Array.from({length:n},(_,k)=>k%2);
 s.job=n===6?[0,0,1,1,0,1]:which==='unique'?[1,0,0,1]:[0,1,1,0];
 const fixed=[[38,36],[8,7],[42,41],[14,15],[52,10],[23,12]].slice(0,n);
 const rest=[...s.h.flat(),...s.pile];
 for(const c of fixed.flat())rest.splice(rest.indexOf(c),1);
 s.h=fixed;s.pile=rest;
 function act(i,a,v){
   if(!h.actAs(s,i,a,v))throw Error('示例牌局行动未被接受 '+[i,s.r,s.phase,a,v]);
 }
 function council(plans=[]){s.side.forEach((_,i)=>{if(plans[i])act(i,'plan',plans[i]);act(i,'seal')})}
 function play(cards=[]){s.side.forEach((_,i)=>{if(cards[i]===undefined)act(i,'pass');else{act(i,'card',String(cards[i]));act(i,'ok')}})}
 const next=()=>act(0,'next');
 if(which==='ballot')council(['p2','p2']);
 if(which==='plans')act(0,'plan','p2');
 if(['shown','commit','empty','tie','unique'].includes(which)){
   council();
   if(which==='commit')act(0,'card','0');
   else{
     play([0,0,0,0]);
     if(which==='unique'){
       next();council(['switch',null,'defect','defect']);play([0]);
     }
     if(which==='empty'||which==='tie'){
       for(let i=0;i<(which==='tie'?4:3);i++){next();council();play()}
     }
   }
 }
 if(!h.valid(s))throw Error('图解状态无效 '+which);
 if(which==='table'){
   home();DeepseaApp.route('@setup','harmony');
   document.querySelector('[data-rt="three"]').click();
 }else document.querySelector('[data-rt="flat"]')?.click();
 show(s);
 if(which==='chat'){
   document.querySelector('.tc-toggle').click();
   const target=document.getElementById('tc-to');target.value='1';target.dispatchEvent(new Event('change',{bubbles:true}));
   document.getElementById('tc-input').value='想一起结盟吗？你打算帮哪边？';document.getElementById('tc-send').click();
 }
 return s.phase;
}
// 永恒追讨的示例牌局。手牌指定，其余全部走真实裁定。
function pursuit(which,size){
 document.querySelector('.tc-dialog [data-chat="close"]')?.click();
 const m=MODES.pursuit,{h,d,s:sp,c,small}=C,me=which==='boss'||which==='spent';
 const n=size||(which==='table'?6:4);
 const s=make('pursuit',{n,humans:1,cast:0,level:1,rounds:30,opt:{boss:me?'me':'ai',...(which==='invert'?{invert:'1',roundParity:'1',cardParity:'1'}:{})}});
 const plan={
  table:[[h(12),d(8),sp(5),c(3)]],
  commit:[[h(12),d(8),sp(5),c(3)]],
  hit:[[h(12),d(8),sp(5),c(3)],[h(6),h(7),sp(8),c(9)],[d(3),d(6),sp(2),c(10)],[sp(4),d(1),c(7),h(8)]],
  boss:[[sp(9),c(11),h(4),d(5)],[h(2),h(7),sp(8),c(9)],[h(3),d(6),sp(2),c(10)],[h(6),d(9),sp(6),c(2)]],
  spark:[[d(10),h(9),sp(5),c(3)],[h(6),h(7),sp(8),c(9)],[d(3),d(6),sp(2),c(10)],[h(4),sp(3),c(7),h(8)]],
  crown:[[h(2),small,sp(5),d(8)],[h(6),h(7),sp(8),c(9)],[d(3),d(6),sp(2),c(10)],[sp(13),d(4),c(7),h(8)]],
  invert:[[h(5),d(8),sp(6),c(4)],[h(6),h(7),sp(8),c(9)],[d(3),d(6),sp(2),c(10)],[sp(9),d(4),c(7),h(8)]],
  done:[[h(9),d(8),sp(5),c(3)],[h(6),h(7),sp(8),c(9)],[],[sp(4),d(2),c(7),h(8)]]
 };
 plan.spent=plan.boss;
 const rest=[...s.h.flat(),...s.pile],hands=[];
 for(let i=0;i<n;i++){
  const fixed=plan[which][i];
  if(fixed)for(const x of fixed)rest.splice(rest.indexOf(x),1);
  hands.push(fixed||null);
 }
 s.h=hands.map(x=>x||rest.splice(-4));s.pile=rest;
 if(which==='spark')s.hp=[22,16,40,s.hp[3]];
 if(which==='hit')s.hp=[31,24,40,s.hp[3]];
 if(which==='done'){s.hp=[27,18,0,12];s.picks[2]=[]}
 const act=(i,a,v='')=>{if(!m.actAs(s,i,a,String(v)))throw Error('示例牌局行动未被接受 '+[which,i,s.phase,a,v])};
 const cover=(i,...picks)=>{for(const k of picks)act(i,'card',k);act(i,'ok')};
 if(which==='commit')act(0,'card',0);
 else if(which!=='table'){
  const two={hit:[[0],[0],[0],[0,1]],spark:[[0,1],[0],[0],[0,1]],crown:[[0,1],[0],[0],[0]]}[which]||[[0],[0],[0],[0]];
  two.forEach((p,i)=>{if(s.hp[i]>0)cover(i,...p)});
  if(which==='spent')act(0,'deed','sweep');
  if(which==='done')act(0,'deed','hit');
 }
 const want={table:'commit',commit:'commit',spark:'spark',spent:'result',done:'done'}[which]||'deed';
 if(s.phase!==want||!m.valid(s))throw Error('图解状态无效 '+which+' '+s.phase);
 if(which==='table'){
  home();DeepseaApp.route('@setup','pursuit');document.querySelector('[data-rt="three"]').click();
 }else document.querySelector('[data-rt="flat"]')?.click();
 show(s);return s.phase;
}
function moon(id){
 home();DeepseaApp.route('@setup',id==='seats'?'adapt':'classic');document.querySelector('[data-rt="flat"]').click();
 if(id==='seats'){
  choose(2);DeepseaApp.route('@adapt','fill');
  const slot=document.querySelector('[data-cast-slot="2"]');
  slot.value='4';slot.dispatchEvent(new Event('change',{bubbles:true}));
  return;
 }
 if(id==='copies')return show(make('team',{n:4,humans:1,level:1,cast:2,adapt:true,lineup:[2,2,2]}));
 const lunar=['role','flat','anomaly'].includes(id);
 const s=make(lunar?'apparition':'classic',{humans:1,cast:0,opt:lunar?{}:['send','omit'].includes(id)?{shift:'1'}:{declare:'1'}});
 const m=MODES[s.id],act=(a,v='')=>m.act(s,a,String(v));
 s.red=s.turn=0;
 s.h=lunar?[[2,46,44,7],[35,26,18,5]]:[[12,11,3,7],[26,27,30,31]];
 s.pile=Array.from({length:54},(_,k)=>k).filter(c=>!s.h.flat().includes(c));
 if(lunar){
   act('select',2);act('select',46);act('role',46);
   if(id!=='role'){
    act('pose','tilt');act('select',35);act('pose','flat');
    if(id==='anomaly'){
     act('next');act('select',26);act('select',18);act('pose','tilt');
     act('select',44);act('select',7);act('pose','tilt');
    }
   }
 }else if(s.courier){
   act('select',3);act('ok');act('select',27);act('ok');act('next');act('select',12);
   if(id==='omit'){act('ok');act('select',26);act('ok');act('select',26)}
 }else{
   act('select',12);act('ok');act('select',26);act('ok');
   if(id==='announce'){act('suit',2);act('nameCard',29)}
   else{act('honest');act('honest');act('select',11)}
 }
 if(!m.valid(s))throw Error('示例牌局无效 '+id);
 return show(s);
}
window.H={moon,harmony,pursuit,home,playCase,C,card,neutral,show,duel,rule,effective,conv,tallyNow,evalNow,result,classicResult,roundsClassic,setHands,lines,waitImg,annotate};
})();
