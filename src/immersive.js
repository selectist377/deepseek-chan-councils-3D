'use strict';
// 罗盘只调用当前界面允许的操作。它不持有手牌、问答、房间密钥或裁判状态。
window.InnCompass=(()=>{
 const body=document.body;
 const icons={
  map:'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3ZM9 3v15m6-12v15',
  rooms:'M2 11 12 3l10 8M5 10v11h14V10M9 21v-8h6v8',
  compass:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0Zm-4-4-6 2-2 6 6-2ZM12 2v2m0 16v2M2 12h2m16 0h2',
  invite:'M3 14V8q0-4 4-4h10q4 0 4 4v6M6 16v-3a2 2 0 0 0-4 0v6h20v-6a2 2 0 0 0-4 0v3ZM5 19v2m14-2v2M12 4v12',
  cards:'M6 17l-3-1 3-13 11 2M9 7h12v14H9Zm6 3-3 4 3 4 3-4Z',
  book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1Zm0 0v14',
  music:'M9 17a3.5 2.5 0 1 1-7 0 3.5 2.5 0 0 1 7 0Zm0 0V6l12-3v11a3.5 2.5 0 1 1-7 0 3.5 2.5 0 0 1 7 0ZM9 10l12-3',
  menu:'M4 6h16M4 12h16M4 18h16',
  expand:'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',
  camera:'M2 12Q12-2 22 12 12 26 2 12Zm14 0a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z',
  mood:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM8 10v1m8-1v1m-8 4q4 4 8 0',
  gift:'M3 9h18v4H3Zm2 4v8h14v-8m-7 8V9Q2 7 6 4q3-2 6 5 3-7 6-5 4 3-6 5',
  talk:'M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-8l-6 4v-4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm2 5h10M7 13h6',
  focus:'M7 4H4v4m13-4h3v4M7 20H4v-4m13 4h3v-4M12 7a3 3 0 1 1 0 6 3 3 0 1 1 0-6Zm-5 11q5-8 10 0',
  sound:'M3 9h4l6-5v16l-6-5H3Zm13 0q3 3 0 6m3-9q6 6 0 12',
  save:'M4 4h14l3 3v14H4ZM8 4v6h8V4M8 21v-7h9v7',
  cover:'M5 10h14v10H5Zm3 0V7a4 4 0 0 1 8 0v3m-4 4v2',
  star:'M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3ZM12 9v6'
 };
 const icon=key=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.65" aria-hidden="true"><path d="${icons[key]}"/></svg>`;
 const online=()=>root.classList.contains('heart-online');
 const inPrivacy=()=>!online()&&!!game&&covered;
 const canOpen=()=>!panel&&!root.inert&&!inPrivacy()&&!document.querySelector('dialog[open]:not(#inn-compass),#opening-curtain:not(.leaving)');
 const toolButton=()=>`<button class="btn small enter-inn" type="button" data-voyage="toggle" aria-label="全屏沉浸" title="全屏沉浸 · Shift + F">${icon('expand')}<span>全屏沉浸</span></button>`;
 const dial=document.createElement('dialog'),dock=document.createElement('aside');
 dial.id='inn-compass';dial.setAttribute('aria-label','鲸灯罗盘');dock.id='inn-voyage';dock.hidden=true;
 dock.innerHTML=`<button type="button" data-voyage="open" aria-label="打开罗盘" aria-keyshortcuts="Q" title="打开罗盘 · Q">${icon('compass')}<small>罗盘</small></button>
  <button type="button" data-voyage="leave" aria-label="退出沉浸模式" title="退出沉浸模式">${icon('expand')}<small>退出</small></button>`;
 body.append(dock,dial);
 let active=false,owned=false,selected=-1,items=[],pointer=null,hotkey=false,context='',previousFocus=null;
 const native=()=>document.fullscreenElement||document.webkitFullscreenElement;
 function refresh(value){
  active=value;dock.hidden=!value;body.classList.toggle('inn-immersive',value);
  if(value)window.DeepseaLang?.apply(dock);
  window.dispatchEvent(new Event('resize'));
 }
 function leave(){
  dismiss();refresh(false);
  if(owned&&native()){
   const exit=document.exitFullscreen||document.webkitExitFullscreen;
   try{Promise.resolve(exit?.call(document)).catch(()=>{})}catch{}
  }
  owned=false;
 }
 function enter(){
  if(active||inPrivacy())return;
  if(panel)closePanel();
  refresh(true);
  const el=document.documentElement,request=el.requestFullscreen||el.webkitRequestFullscreen;
  const fallback=()=>{owned=false;if(active)say('浏览器未允许全屏，已在窗口中启用沉浸操作。')};
  if(native()){say('已开启沉浸操作。点罗盘或按 Q。');return}
  if(!request)return fallback();
  try{
   owned=true;
   Promise.resolve(request.call(el)).then(()=>{
    if(active)say('已进入全屏。点罗盘或按 Q，按 Esc 退出。');
    else if(native()){owned=true;leave()}
   },fallback);
  }catch{fallback()}
 }
 function nativeChange(){
  if(!native()&&owned){owned=false;dismiss();refresh(false)}
 }
 document.addEventListener('fullscreenchange',nativeChange);
 document.addEventListener('webkitfullscreenchange',nativeChange);
 const byAction=(label,key,a,v='')=>({label,key,run:()=>route(a,v)});
 const byClick=(label,key,selector)=>{
  // 等待点选时联机房间可能刷新，执行前重新查找当前席位可用的按钮。
  const find=()=>{
   const el=root.querySelector(selector);
   return el&&!el.disabled&&!el.closest('[hidden]')?el:null;
  };
  return {label,key,disabled:!find(),run:()=>find()?.click()};
 };
 // 跨模式通过现有按钮转发，不复制出牌、结算或观战权限的判断。
 function options(){
  const menu=byAction('菜单','menu','@innMenu');
  const music=byAction('配乐','music','@music'),journal=byAction('手记','book','@journal');
  const chat=byClick('聊天','talk','.tc-toggle');
  if(online()||screen==='play'){
   const rt=(label,key,action,arg)=>byClick(label,key,'[data-rt="'+action+'"]'+(arg?'[data-arg="'+arg+'"]':''));
   if(root.querySelector('.rt-dock'))return [
    rt('视角','camera','camera'),rt('表情','mood','tray','mood'),rt('道具','gift','tray','item'),
    rt('喊话','sound','tray','word'),chat,rt('特写','focus','closeup'),
    rt(body.classList.contains('rt-expanded')?'还原':'放大','expand','expand'),
    rt(window.RoundTable?.state?.quiet?'热闹':'安静','star','quiet')
   ];
   const hand={label:'看牌',key:'cards',run:()=>root.querySelector('.hand,#hn-cards,.arena,#hn-body')?.scrollIntoView({block:'center'})};
   if(online()){
    const jump=(label,key,selector)=>({label,key,disabled:!root.querySelector(selector),run:()=>root.querySelector(selector)?.scrollIntoView({block:'center'})});
    return [jump('房间','rooms','.hn-nav'),jump('座位','invite','#hn-seats'),rt('3D 桌','star','three'),chat,hand,
     jump('牌面','camera','#hn-body'),jump('记录','book','#hn-body details,.chronicle,.smallpool'),
     {label:'退出沉浸',key:'expand',run:leave}];
   }
   return [byAction('规则','book','@help',game.id),byClick('记录','map','[data-a="@log"]'),
    rt('3D 桌','star','three'),chat,hand,byClick('遮牌','cover','[data-a="@cover"]'),
    music,byAction('菜单','menu','@menu')];
  }
  if(screen==='world'&&window.DeepseaWorld?.supported)return [
   {label:'地图',key:'map',run:()=>DeepseaWorld.toggleMap(true)},byAction('换厅室','rooms','@rooms'),
   byAction('逛逛','compass','@wander'),byAction('邀约','invite','@inviteList'),
   byClick('入座','cards','.sit-play'),journal,music,menu
  ];
  return [byAction('酒馆','rooms','@world'),byAction('玩法','cards','@modes'),byAction('手册','book','@manual'),
   byAction('漫画','talk','@comics'),byAction('设置','menu','@settings'),journal,music,byAction('牌面','star','@court','0')];
 }
 const rad=Math.PI/180;
 const at=(r,a)=>[200+Math.sin(a*rad)*r,200-Math.cos(a*rad)*r];
 const pt=(r,a)=>at(r,a).map(t=>t.toFixed(2)).join(' ');
 function crown(){
  const ring=`M${pt(182,-21.9)}A182 182 0 0 1 ${pt(182,21.9)}L${pt(80,21.2)}A80 80 0 0 0 ${pt(80,-21.2)}Z`;
  const ticks=Array.from({length:96},(_,i)=>{
   const a=i*3.75;
   return 'M'+pt(i%12===0?182:i%3?189:186,a)+'L'+pt(i%12===0?199:193,a);
  }).join('');
  const rim=items.map(({disabled},i)=>`<g transform="rotate(${45*i} 200 200)">
   <path d="${ring}" class="voyage-slice${disabled?' muted':''}"/>
   <path d="M198 10l2-9 2 9-2 5zM200 110l-4 5 4-10 4 10z" fill="#f8cf8c"/>
   <path d="M${pt(177,-16)}A177 177 0 0 1 ${pt(177,16)}" fill="none" stroke="#f1d99e" opacity=".37"/></g>`).join('');
  return `<svg class="voyage-crown" viewBox="0 0 400 400" aria-hidden="true">
   <defs>
    <radialGradient id="wheel-water" gradientUnits="userSpaceOnUse" cx="200" cy="200" r="184">
     <stop offset=".4" stop-color="#24516a"/><stop offset=".7" stop-color="#10283f"/><stop offset="1" stop-color="#173853"/>
    </radialGradient>
    <linearGradient id="wheel-awake" x1="0" y1="0" x2=".8" y2="1"><stop stop-color="#fbd797"/><stop offset="1" stop-color="#a5ece1"/></linearGradient>
   </defs>
   <circle cx="200" cy="200" r="194" fill="#09172d" stroke="#deb779"/>
   <path d="${ticks}" stroke="#e1ba79" stroke-width="1.25"/>
   ${rim}
   <g stroke="#e7bd79" fill="none"><circle cx="200" cy="200" r="76"/><circle cx="200" cy="200" r="72" stroke-dasharray="1 3.71" stroke-width="4"/><circle cx="200" cy="200" r="67"/></g>
  </svg>`;
 }
 function signature(){return [online()?'room':screen,!!root.querySelector('.rt-dock'),inPrivacy(),game?.id].join('/')}
 function open(fromKey=false){
  if(!active||dial.hasAttribute('open')||!canOpen())return;
  context=signature();previousFocus=document.activeElement;
  if(screen==='world'&&!online())window.DeepseaWorld?.setBlocked?.(true);
  hotkey=fromKey;items=options();selected=-1;
  const buttons=items.map(({label,key,disabled},i)=>{
   const [x,y]=at(131,45*i);
   return `<button type="button" data-direction="${i}" ${disabled?'disabled':''} style="left:${x/4}%;top:${y/4}%" aria-keyshortcuts="${i+1}">${icon(key)}<span>${esc(label)}</span><kbd>${i+1}</kbd></button>`;
  }).join('');
  dial.innerHTML=`<div class="voyage-title">鲸灯罗盘</div>
    <div class="voyage-ring">${crown()}${buttons}<button type="button" autofocus class="voyage-hub" aria-label="收起罗盘"><span>收起</span></button></div>
    <div class="voyage-tips"><span>拖向扇区松开，也可点选</span><small>按 1–8 选择　·　Q 收起</small></div>`;
  if(dial.showModal)dial.showModal();
  else{
   dial.setAttribute('open','');dial.setAttribute('role','dialog');
   dial.setAttribute('aria-modal','true');dial.classList.add('voyage-fallback');
  }
  dial.querySelector('.voyage-hub').focus({preventScroll:true});highlight(-1);
  window.DeepseaLang?.apply(dial);
 }
 function dismiss(){
  if(!dial.hasAttribute('open'))return;
  hotkey=false;pointer=null;
  if(dial.classList.contains('voyage-fallback')){
   dial.removeAttribute('open');dial.classList.remove('voyage-fallback');
  }else dial.close();
  if(screen==='world'&&!online()&&!panel)window.DeepseaWorld?.setBlocked?.(false);
  if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true});
  previousFocus=null;items=[];selected=-1;
 }
 function highlight(i){
  if(i===selected)return;
  selected=i;
  dial.querySelectorAll('.voyage-slice').forEach((p,n)=>p.classList.toggle('lit',i===n&&!items[n].disabled));
  dial.querySelectorAll('[data-direction]').forEach((b,n)=>b.classList.toggle('lit',i===n&&!items[n].disabled));
 }
 function choose(i){
  if(signature()!==context||!canOpen())return dismiss();
  const action=items[i];
  if(action?.disabled)return;
  dismiss();action?.run();
 }
 function direction(e){
  const r=dial.querySelector('.voyage-ring').getBoundingClientRect();
  const x=e.clientX-r.x-r.width/2,y=e.clientY-r.y-r.height/2;
  const radius=Math.hypot(x,y)/r.width;
  if(radius<.193||radius>.5)return -1;
  return (Math.round(Math.atan2(x,-y)/(45*rad))+8)%8;
 }
 // 触屏已由 Pointer Events 处理。若允许浏览器再合成一次点击，
 // 指针抬起后轮盘已收起，点击可能穿透到下方的手牌或头像。
 dial.addEventListener('touchstart',e=>{if(e.cancelable)e.preventDefault()},{passive:false});
 dial.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0)return;
  pointer=e.pointerId;dial.setPointerCapture?.(pointer);highlight(direction(e));
 });
 dial.addEventListener('pointermove',e=>{
  if(dial.hasAttribute('open')&&e.isPrimary&&(e.pointerType==='mouse'||pointer===e.pointerId))highlight(direction(e));
 });
 dial.addEventListener('pointerup',e=>{
  if(!dial.hasAttribute('open')||pointer!==e.pointerId)return;
  e.preventDefault();pointer=null;
  choose(direction(e));
 });
 dial.addEventListener('pointercancel',()=>{pointer=null;highlight(-1)});
 dial.addEventListener('click',e=>{
  // 键盘和读屏器触发的 click 没有指针坐标。
  if(!dial.hasAttribute('open')||e.detail)return;
  const btn=e.target.closest('button');
  if(btn)choose(Number(btn.dataset.direction??-1));
 });
 dial.addEventListener('cancel',e=>{e.preventDefault();dismiss()});
 dial.addEventListener('focusin',e=>highlight(Number(e.target.dataset.direction??-1)));
 document.addEventListener('click',e=>{
  const trigger=e.target.closest?.('[data-voyage]');
  if(!trigger||trigger.disabled||panel&&!overlay.contains(trigger))return;
  e.preventDefault();e.stopImmediatePropagation();
  const a=trigger.dataset.voyage;
  if(a==='open')return open();
  if(a==='leave'||active)leave();else enter();
 },true);
 window.addEventListener('keydown',e=>{
  if(e.isComposing||e.metaKey||e.altKey||e.ctrlKey)return;
  if(dial.hasAttribute('open')){
   if(e.key==='Tab'){
    if(dial.classList.contains('voyage-fallback')){
     e.preventDefault();
     const keys=[...dial.querySelectorAll('button:not(:disabled)')];
     const i=keys.indexOf(document.activeElement);
     keys[(i+(e.shiftKey?-1:1)+keys.length)%keys.length].focus({preventScroll:true});
    }
    return;
   }
   e.preventDefault();e.stopImmediatePropagation();
   if(e.repeat&&!e.key.startsWith('Arrow'))return;
   if(e.key==='Escape'||e.code==='KeyQ')return dismiss();
   if(/^[1-8]$/.test(e.key))return choose(Number(e.key)-1);
   if(e.key==='Enter'||e.key===' ')return choose(selected);
   if(e.key.startsWith('Arrow')){
    const step=['ArrowLeft','ArrowUp'].includes(e.key)?-1:1;
    let i=selected<0?(step>0?-1:0):selected;
    for(let n=0;n<8;n++){i=(i+step+8)%8;if(!items[i].disabled)break}
    highlight(i);dial.querySelector('[data-direction="'+i+'"]').focus({preventScroll:true});
   }
   return;
  }
  if(e.repeat||e.target.closest?.('input,textarea,select,[contenteditable="true"]'))return;
  if(!active&&!(e.shiftKey&&e.code==='KeyF'))return;
  if(e.key!=='Escape'&&e.code!=='KeyQ'&&!(e.shiftKey&&e.code==='KeyF'))return;
  if(!canOpen())return;
  e.preventDefault();e.stopImmediatePropagation();
  if(e.code==='KeyQ')open(true);else if(active)leave();else enter();
 },true);
 window.addEventListener('keyup',e=>{
  if(e.code==='KeyQ'&&dial.hasAttribute('open')&&hotkey){
   hotkey=false;if(selected>=0)choose(selected);
  }
 },true);
 // 传屏、切换席次、进入确认页时立刻移除操作盘，不得沿用前一席的按钮。
 const watch=new MutationObserver(()=>{
  if(dial.hasAttribute('open')&&(!canOpen()||signature()!==context))dismiss();
  dock.hidden=!active||inPrivacy();
 });
 watch.observe(root,{childList:true,attributes:true,attributeFilter:['class','inert']});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)dismiss()});
 return {toolButton,enter,leave,open,get active(){return active}};
})();
