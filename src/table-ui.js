'use strict';
// 2D 与 3D 共用的局部更新。只有当前席、同一局、同一可见区域才复用节点。
const TableUI=(()=>{
  // 确保在复用按钮时也能撤掉上个回合的动作、选中标记、牌值和临时锁。
  function updateTree(parent,fresh,first=true) {
    if(first)window.DeepseaLang?.apply(fresh);
    let old=parent.firstChild;
    for(const next of Array.from(fresh.childNodes)){
      if(!old){parent.append(next);continue}
      const after=old.nextSibling;
      const swap=old.nodeType!==next.nodeType||old.nodeName!==next.nodeName||
        old.nodeType===1&&(old.id!==next.id||old.classList[0]!==next.classList[0]||
        old.matches('input,textarea,select,svg')&&!old.isEqualNode(next)||old.dataset.art!==next.dataset.art);
      if(swap){old.replaceWith(next)}
      else if(old.nodeType===3){
        if(old.data!==next.data)old.data=next.data;
      }else if(old.nodeType===1&&!old.isEqualNode(next)){
        // 相同头像和已加载的花牌插画不会被心跳、确认数和按钮状态打断。
        const art=old.matches('img[data-art][src]');
        const face=old.matches('.pc.illustrated[data-court]')&&old.dataset.court===next.dataset.court&&
          old.getAttribute('aria-label')===next.getAttribute('aria-label')&&old.classList.contains('mini')===next.classList.contains('mini');
        if(face)next.classList.add('illustrated');
        for(const {name} of Array.from(old.attributes)){
          if(name==='open'&&old.matches('details.hy-plans,details.hy-tips,details.pu-log'))continue;
          if(!next.hasAttribute(name)&&!(art&&['src','loading','decoding'].includes(name)))old.removeAttribute(name);
        }
        for(const {name,value} of Array.from(next.attributes))if(old.getAttribute(name)!==value)old.setAttribute(name,value);
        if(!art&&!face)updateTree(old,next,false);
      }
      old=after;
    }
    while(old){const after=old.nextSibling;old.remove();old=after}
  }
  function updateBox(box,markup,reuse,content=null){
    const t=document.createElement('template');
    t.innerHTML=markup;
    if(content)t.content.querySelector('#hn-cards').append(content);
    if(reuse)updateTree(box,t.content);
    else box.replaceChildren(t.content);
  }
  let current=null;
  function paint(markup,session){
    const arena=root.querySelector('.arena');
    const reuse=session&&current===session&&!covered&&arena&&root.classList.contains('play')&&
      !!arena.querySelector('.companion')===!window.RoundTable?.enabled;
    current=session&&!covered?session:null;
    if(!reuse){root.innerHTML=markup;return}
    const t=document.createElement('template');t.innerHTML=markup;
    const fresh=t.content;
    const live=arena.querySelector('.play'),next=fresh.querySelector('.play');
    if(!live||!next){root.replaceChildren(fresh);return}
    root.querySelector('.ctx-hint')?.remove();
    // 交接、出入世界或换局时从不进入这条路径。保留画布与已解码的人物节点。
    updateTree(root.querySelector('header'),fresh.querySelector('header'));
    const top=root.querySelector('.table-top'),nextTop=fresh.querySelector('.table-top');
    // 聊天入口、离桌和视角由外层在绘制后挂接。保持同一个顺序，避免按钮跳位。
    for(const el of top.querySelectorAll('[data-a="@leave"],.tc-toggle,.rt-enable')){
      if(session.phase!=='talk'||!el.matches('.tc-toggle'))nextTop.append(el.cloneNode(true));
    }
    updateTree(top,nextTop);
    const actor=arena.querySelector('.companion'),profile=fresh.querySelector('.companion');
    if(actor&&profile){
      const figure=actor.querySelector('.figure'),target=profile.querySelector('.figure');
      if(figure.dataset.cue!==target.dataset.cue||figure.dataset.v!==target.dataset.v)figure.replaceWith(target);
      updateTree(actor.querySelector('.quote'),profile.querySelector('.quote'));
    }
    updateTree(live,next);
  }
  return {updateTree,updateBox,paint};
})();

// 等待时的小游戏只在这台设备运行，不读取牌桌、发送网络动作或消耗发牌随机数。
const Pastime=(()=>{
  let seed=Date.now()>>>0;
  function roll(n){
    if(globalThis.crypto?.getRandomValues){
      const a=new Uint32Array(1),end=2**32-2**32%n;
      do{crypto.getRandomValues(a)}while(a[0]>=end);
      return a[0]%n;
    }
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    return Math.floor(seed*n/2**32);
  }
  const names=['抛硬币','掷骰子','猜拳'],signs=['石头','剪刀','布'],shapes=['✊','✌','✋'];
  const key=(name,n)=>`<button type="button" data-pastime="${n}">${name}</button>`;
  function mount(el){
    el.innerHTML=`<details class="pt-box"><summary><i aria-hidden="true">⚄</i> 等待小玩 <small>只在本机 · 不计入牌局</small></summary>
      <div class="pt-body"><div class="pt-display" aria-hidden="true">☾</div><div class="pt-right">
        <div class="pt-actions">${names.map(key).join('')}</div>
        <div class="pt-hands" hidden>${signs.map((name,i)=>key(shapes[i]+' '+name,i+3)).join('')}</div>
        <div class="pt-status" role="status">选一个小游戏，轮到你时自动收起。</div>
      </div></div></details>`;
    const stage=el.querySelector('.pt-display'),hands=el.querySelector('.pt-hands'),status=el.querySelector('.pt-status');
    let wins=0,losses=0,ties=0,last='';
    el.addEventListener('click',event=>{
      const b=event.target.closest('[data-pastime]');
      if(!b||el.hidden)return;
      const k=+b.dataset.pastime;
      hands.hidden=k<2;
      const mode=Math.min(2,k);
      for(const tab of el.querySelectorAll('.pt-actions button'))tab.setAttribute('aria-pressed',String(+tab.dataset.pastime===mode));
      if(k===0){
        const side=roll(2);
        stage.textContent=side?'☾':'☀';last=side?'反面 · 月亮':'正面 · 太阳';
      }else if(k===1){
        const points=roll(6);
        stage.textContent=String.fromCodePoint(0x2680+points);last='掷出了 '+(points+1)+' 点';
      }else if(k===2){
        stage.textContent='✌';last='猜拳 · 选一手，和本机比一比。';
      }else{
        const me=k-3,ai=roll(3),result=(ai-me+3)%3;
        if(!result)ties++;else if(result===1)wins++;else losses++;
        stage.textContent=shapes[ai];last=`你出${signs[me]}，本机出${signs[ai]}。${['平局','你赢啦','本机胜'][result]} · ${wins} 胜 ${losses} 负 ${ties} 平`;
      }
      status.textContent=last;
      stage.dataset.kind=String(mode);
      if(!document.body.classList.contains('no-motion')&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
        stage.getAnimations?.().forEach(a=>a.cancel());
        stage.animate?.([{transform:'scale(.76) rotate(-18deg)'},{transform:mode?'rotate(22deg)':'rotateY(270deg)'},{transform:'none'}],{duration:310,easing:'ease-out'});
      }
    });
  }
  function sync(el,waiting){
    if(!el)return;
    if(waiting&&!el.firstChild)mount(el);
    if(!waiting&&el.firstChild){
      el.querySelector('details').open=false;
      el.querySelector('.pt-display').getAnimations?.().forEach(a=>a.cancel());
    }
    el.hidden=!waiting;
  }
  return {sync};
})();
