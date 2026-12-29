// 3D 对战的入口。
'use strict';
// 所有显示选项独立于 game.cfg。开局、再来一局和网络裁判仍然接收旧版配置。
window.RoundTable = (() => {
  const $=id=>document.getElementById(id);
  const key='councils.table3d.v1';
  const rooms=DeepseaWorld.SCENES;
  const valid=id=>typeof id==='string'&&Object.hasOwn(rooms,id);
  const requested=typeof location!=='undefined'&&new URLSearchParams(location.search).get('view')==='3d';
  let prefs={};
  try{prefs=JSON.parse(localStorage.getItem(key))||{}}catch{}
  let enabled=!!(requested||prefs.enabled),preferred=valid(prefs.room)?prefs.room:'';
  let quiet=!!prefs.quiet,defaultRoom='',online=null,session=null,scene=null,social=null,dock=null,previous=null;
  let target=-1,tray='',until=0,unlock=0,feedbackTimer=0,lastSeq=-1,display=null,manual=false;
  let mode='classic',origin='',observer=null,actionList=[],suspended=false;
  const seatTimers=new Map();
  const captions=RoundSocial.moods,items=RoundSocial.items,words=RoundSocial.words;
  const store=()=>{try{localStorage.setItem(key,JSON.stringify({enabled,room:preferred,quiet}))}catch{}};
  const choice=id=>preferred||(valid(defaultRoom)?defaultRoom:valid(id)?id:'hall');
  const hint=(mode)=>enabled&&valid(mode)?{salon3d:choice(mode)}:{};
  const control=(act,label,value='',extra='')=>`<button type="button" data-rt="${act}" data-arg="${esc(value)}" ${extra}>${label}</button>`;
  const vector={
    word:'<path d="M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H10l-6 4v-4H3a1 1 0 0 1-1-1V6q0-2 2-2ZM7 9h10M7 13h6"/>',
    item:'<path d="M15 6c8-1 8 15-3 15S1 5 9 6m3 1-1-5m1 5 6-4m-6 4L6 3m6 4-3 3m3-3 3 3M6 13q0 3 3 4"/>',
    mood:'<circle cx="12" cy="12" r="9.5"/><path d="M7 14q5 7 10 0M8 9h.5m7 0h.5"/>',
    eye:'<path d="M2 12Q12-3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    expand:'<path d="M3 9V3h6M15 3h6v6M3 15v6h6M21 15v6h-6"/>',
    stage:'<path d="m12 2 9 5v10l-9 5-9-5V7l9-5ZM3 7l9 5 9-5m-9 5v10"/>',
    mute:'<path d="M3 9h4l5-5v16l-5-5H3zm13 0q3 3 0 6m3-10q6 7 0 14"/>',
    seat:'<path d="M4 21v-2q0-5 8-5t8 5v2"/><circle cx="12" cy="7" r="4"/>'
  };
  const icon=k=>`<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${vector[k]}</svg>`;
  const itemsArt={
    tomato:'<path fill="#f45046" d="M23 12C41 4 49 35 25 40 5 44-4 9 19 12Z"/><path fill="#74ce79" d="M21 11 12 6 20 7 23 1 25 9 34 5 30 12 33 16 23 13 15 18Z"/><path d="M11 24q-1 5 4 7" fill="none" stroke="#ffc8a9" stroke-width="3" stroke-linecap="round"/>',
    egg:'<path d="M24 3C9 5-2 38 18 41 44 45 39 5 24 3" fill="#ffe2b3"/><path fill="#fff6dd" d="M22 4C11 8 1 29 17 33 32 36 35 7 22 4"/><ellipse cx="17" cy="16" rx="3" ry="6" fill="white" transform="rotate(20 17 16)"/>',
    cake:'<path fill="#fec477" d="M3 19h37v19H3z"/><path fill="#f87983" d="M3 27h37v5H3z"/><path fill="#fff0dc" d="M3 19 31 7 40 18V24Q35 28 31 23T21 24T11 23L3 24Z"/><circle cx="27" cy="10" r="7" fill="#ff5269"/><path fill="#5bcca3" d="m26 6-6-4 6 1 6-3-2 6Z"/>',
    glass:'<path fill="none" stroke="#ffdd85" stroke-width="5" d="M29 19H40V32H30"/><path fill="#efa433" d="M5 13h26v27H5z"/><path stroke="#fff49f" stroke-width="3" d="M11 21v14m7-14v14m7-14v14"/><path fill="#fff1dc" d="M4 16Q-2 5 9 6Q15-3 22 5Q32 1 33 13Q38 18 29 20L25 16Q17 13 18 22Q11 28 11 16Z"/>',
    duck:'<path fill="#ffca41" d="M1 23Q9 27 17 19C10-5 43 0 37 20Q43 37 24 40Q3 44 1 23"/><circle cx="31" cy="13" r="2" fill="#302444"/><path fill="#f58330" d="M35 15 44 16 40 21 34 19Z"/><path fill="#fff091" d="M10 27Q20 30 24 24Q33 30 22 34Q13 35 10 27"/>'
  };
  function setup(id){
    mode=id;
    return `<div class="rt-config" role="group" aria-label="对战画面">
      <div class="rt-switch">${control('flat','经典 2D','',`aria-pressed="${!enabled}"`)}${control('three',icon('stage')+'3D 对战','',`aria-pressed="${enabled}"`)}</div>
      <div class="rt-settings" ${enabled?'':'hidden'}><label>入座厅室<select id="rt-room" aria-label="3D 对战厅室">
        <option value="">跟随当前厅 · ${rooms[defaultRoom||id]?.name||rooms.hall.name}</option>
        ${Object.entries(rooms).map(([room,data])=>`<option value="${room}" ${preferred===room?'selected':''}>${data.name}</option>`).join('')}
      </select></label>
      <div class="rt-cast" aria-label="选择首位 AI 娘">${cast.map(([id,label],i)=>!canChoose(i)?'':
        control('host',`<img src="${esc(DeepseaPortraits.staticArt(id,i>=foundingCast.length?'apple':'thumb'))}" alt="" loading="lazy">`,i,
          `aria-label="选择 ${label}" title="${label}" aria-pressed="${i===host}"`)).join('')}</div>
      <small><b id="rt-companion">${cast[host][1]}</b>${MODES[id].solo?' 会在旁边陪你挑战。':' 有电脑席时优先入座。'}选厅只换布景。</small>
      <div class="rt-start">${control('start',MODES[id].solo?'开始单人挑战':'1 人开局 · AI 补齐','','class="btn primary"')}
        ${control('prefs','对局设置 ↓','','class="btn"')}</div>
      </div>
    </div>`;
  }
  function setOrigin(room){defaultRoom=valid(room)?room:''}
  function syncHost(){
    const label = $('rt-companion');if(!label)return;
    label.textContent=cast[host][1];
    for(const b of $('config').querySelectorAll('[data-rt="host"]'))b.setAttribute('aria-pressed',String(+b.dataset.arg===host));
  }
  function setKind(on){
    enabled=on;store();
    const form=$('config')?.querySelector('.rt-config');
    if(form){
      form.querySelector('[data-rt="three"]').setAttribute('aria-pressed',String(on));
      form.querySelector('[data-rt="flat"]').setAttribute('aria-pressed',String(!on));
      form.querySelector('.rt-settings').hidden=!on;
      return;
    }
    if(online){
      manual=on;
      // 邀请里只带布景，是否开 3D 由每台设备自行决定，重连也尊重上次选择。
      if(online.token&&online.id){
        online.prefer3d=on;
        HeartChannel.save(online);
      }
      if(display)network(online,display);
    }else if(typeof game!=='undefined'&&game)render();
  }
  function lineup(cfg,me){
    const out=[];
    for(let i=0;i<cfg.n;i++){
      if(i<cfg.humans){
        out.push({seat:i,actor:'user',name:i===me?'你':(i+1)+' 号席'});
      }else{
        const index=portraitIndex({cfg},i);
        const name=who({cfg},i),short=cast[index][window.DeepseaLang?.lang==='en'?1:2];
        out.push({seat:i,actor:cast[index][0],name,index,short:short+seatSuffix({cfg},i).trim()});
      }
    }
    if(out.length===1){
      const index=adviser({cfg});
      out.push({seat:1,actor:cast[index][0],name:cast[index][1]+' · 旁听',index,guest:true,short:'旁听'});
    }
    return out;
  }
  // 投影只信任当前可见的按钮。按钮失效、交接手机或观战时，不保留前一席手牌。
  function visibleCards(el,info){
    const hand=[],middle=[];
    if(!el)return {hand,middle};
    const pick=(node,allow)=>{
      const label=window.DeepseaLang?.label(node)??node.getAttribute('aria-label');
      return {value:InnCards.fromLabel(label),selected:node.getAttribute('aria-pressed')==='true',
        button:allow&&node.matches('button[data-a]')?node:null};
    };
    if(info.mode==='pursuit'){
      // 手边只放本席可见的牌，桌心放正在结算的那组对决。
      if(info.me>=0)for(const n of el.querySelectorAll('.pu-act>.hand .pc'))if(hand.length<10)hand.push(pick(n,true));
      for(const n of el.querySelector('.pu-duel')?.querySelectorAll('.pc')||[])middle.push(pick(n,false));
      return {hand,middle,cells:[],cups:[]};
    }
    const candidates=Array.from(el.querySelectorAll('.pc[aria-label]')).filter(n=>
      !n.closest('.sea-grid,.sea-preview,.smallpool,[hidden],details:not([open]),.court-shelf,.tc-dialog'));
    const clickable=candidates.filter(n=>n.matches('button[data-a]')&&!n.closest('.scores'));
    if(!info.reveal&&info.me>=0){
      const row=clickable[0]?.closest('.hand')||el.querySelector('.heart-hand,.hy-hand');
      if(row){
        for(const n of candidates)if(row.contains(n)&&hand.length<10)hand.push(pick(n,true));
      }else if(info.mode==='salon'){
        const own=candidates.find(n=>!n.closest('.hand,.scores'));
        if(own)hand.push(pick(own,false));
      }else if(info.phase!=='observe'&&info.mode!=='banquet'){
        const first=candidates.find(n=>n.closest('.hand')&&!n.closest('.scores,.flipin'))?.closest('.hand');
        if(first)for(const n of candidates)if(first.contains(n)&&hand.length<10)hand.push(pick(n,false));
      }
    }
    if(info.mode==='mirror'){
      const rows=el.querySelectorAll('.scores .hand');
      for(const n of rows[0]?.querySelectorAll('.pc')||[])hand.push(pick(n,false));
      for(const n of rows[1]?.querySelectorAll('.pc')||[])middle.push(pick(n,false));
    }else if(info.reveal||info.mode==='salon'){
      for(const n of candidates){
        if(middle.length>=12||!info.reveal&&!n.closest('.hand'))continue;
        middle.push(pick(n,false));
      }
    }
    // 荒宴记一开始只能抽对席的牌，旁敲侧击选的是牌堆位置，都放在桌子另一侧。
    const exposed=hand[0]?.button?.dataset.a;
    if(exposed==='take'||exposed==='mark'||['guess','solo'].includes(info.mode))middle.push(...hand.splice(0));
    if(info.mode==='banquet'&&info.me>=0&&!info.reveal&&exposed==='hand'){
      for(const n of clickable)if(n.dataset.a==='slot')middle.push(pick(n,true));
    }
    const cells=info.mode==='orbit'?[...el.querySelectorAll('.ogrid .oc')]:[];
    const cups=[...el.querySelectorAll('button.cup')];
    return {hand,middle,cells,cups};
  }
  const shortcuts=new WeakMap();
  let clockObserver;
  function syncLocks(){
    if(!online||!dock)return;
    for(const copy of dock.querySelectorAll('[data-rt="action"]')){
      const source=shortcuts.get(copy);
      copy.disabled=!source?.isConnected||source.disabled;
    }
  }
  function commandBar(info,visible,board){
    clockObserver?.disconnect();
    const live=dock.querySelector('.rt-commands'),bar=document.createDocumentFragment();
    const hide=()=>{live.replaceChildren();live.hidden=true};
    if(info.me<0||!board)return hide();
    const groups=['rt-handy','rt-extra','rt-numbers','rt-ops'].map(cls=>{
      const row=document.createElement('div');row.className=cls;bar.append(row);return row;
    });
    function shortcut(group,source,text,style){
      const copy=document.createElement('button');
      copy.type='button';copy.dataset.rt='action';copy.className=style;
      copy.textContent=text;copy.disabled=source.disabled;
      copy.setAttribute('aria-label','桌边 · '+text);
      if(source.getAttribute('aria-pressed'))copy.setAttribute('aria-pressed',source.getAttribute('aria-pressed'));
      if(source.classList.contains('on'))copy.setAttribute('aria-pressed','true');
      shortcuts.set(copy,source);groups[group].append(copy);
    }
    const commands=[...board.querySelectorAll('button[data-a]')].filter(b=>
      /^(seal|vote|ok|clear|move|stake|pledge|next|!nextRound|!rematch|!again|!previous|special|draw|confirm|preview|drink|peek|buy|num|side|pass|bid|keep|replace|withdraw|swap|passSwap|deed|spark|aim|answer|trust|encore|link|pose|role|honest|silent|suit|nameCard|undoCall|publish|replay|shift)$/.test(b.dataset.a)&&!b.closest('details,[hidden]'));
    const extras=visible.middle.filter(c=>c.button);
    const form=board.querySelector('.heart-letter,.heart-sea,input#heart-question');
    if(!commands.length&&!extras.length&&!form)return hide();
    // 说明栏抄的是桌面上的字，先让译文就位。
    window.DeepseaLang?.apply(board);
    // 英文更长，截断时停在单词边界。
    const latin=window.DeepseaLang?.lang==='en',brief=(t,n)=>!latin?t.slice(0,n):t.length<=n*1.8?t:t.slice(0,t.lastIndexOf(' ',n*1.8))+'…';
    const title=board.querySelector('.felt h2,.heart-box h2,.heart-box h3,.orbitBox h3,.panel h2,.panel h3');
    const line=document.createElement('div');line.className='rt-state';
    const duel=info.mode==='pursuit'&&!info.reveal&&board.querySelector('.pu-duel:not(.pu-brief) .pu-mid');
    let caption=document.createElement('span');
    const pot=info.mode==='salon'&&!info.reveal&&visible.hand[0];
    const publicFaces=visible.middle.filter(c=>c.value>=0).map(c=>face(c.value)).join(' ');
    if(pot)caption.textContent='公共牌 '+publicFaces+'　·　你的暗牌 '+(pot.value<0?'暗置':face(pot.value));
    else caption.textContent=brief(title?.textContent?.trim()||'',44)||(info.reveal?'本轮亮牌 · '+publicFaces:'本席行动');
    if(info.mode==='pursuit')caption.textContent=duel?[...duel.children].map(n=>n.textContent).join(' · '):
      (title?.textContent||'')+' · '+brief(board.querySelector('.pu-act>p')?.textContent||(info.reveal?'确认后进入下一轮':''),30);
    const hyHeader=()=>[board.querySelector('.hy-id b')?.textContent,board.querySelector('.hy-proposal b')?.textContent,title?.textContent.trim()].filter(Boolean).join(' · ');
    if(info.mode==='harmony'&&!info.reveal)caption.textContent=hyHeader();
    const clock=title?.querySelector('#clock');
    if(clock){
      const syncClock=()=>{caption.textContent=info.mode==='harmony'?hyHeader():brief(title.textContent.trim(),44)};
      clockObserver=new MutationObserver(syncClock);
      clockObserver.observe(clock,{childList:true,subtree:true,characterData:true});
    }
    if(visible.cups.length){
      const cup=visible.cups.find(c=>c.classList.contains('on'));
      if(cup)caption.textContent='已选第 '+(Number(cup.dataset.v)+1)+' 杯 · '+cup.textContent.trim();
    }
    if(info.mode==='orbit'){
      const tile=board.querySelector('.oc.mark');
      if(tile)caption.textContent+=' · '+tile.getAttribute('aria-label');
    }
    const sea=board.querySelector('.heart-sea');
    if(sea)caption.textContent='已选手牌 '+visible.hand.filter(c=>c.selected).length+' 张 · 海牌 '+sea.querySelectorAll('.picked').length+' 张';
    line.append(caption);
    const section=board.querySelector('.hy-switch [data-a="vote"]')?'看表决条件 ↓':
      board.querySelector('.hy-plans')?'选方针或换身份 ↓':board.querySelector('.hy-switch [data-a="plan"]')?'换身份 ↓':'看牌局 ↓';
    const entry=info.mode==='harmony'&&!info.reveal?section:sea?'去情感海 ↓':form?'提问或跳过 ↓':'看详情 ↓';
    line.insertAdjacentHTML('beforeend',control('detail',entry));bar.prepend(line);
    for(const [i,c] of [...visible.hand,...extras].entries()){
      if(c.button){
        const position=Number(c.button.dataset.v);
        shortcut(0,c.button,c.value<0?'暗 '+(Number.isInteger(position)?position+1:i+1):face(c.value),
          c.value<0?'rt-hidden':red(c.value)?'rt-ruby':'rt-ink');
      }
    }
    for(const b of commands){
      const label=b.textContent.trim();
      const group=/^(num|nameCard)$/.test(b.dataset.a)?2:/^(buy|side|suit|role|undoCall)$/.test(b.dataset.a)?1:3;
      shortcut(group,b,label,b.classList.contains('primary')?'rt-confirm':'');
    }
    // 同回合只更新文本、禁用状态和选中标记，并重新绑定到本次实际可见的动作。
    const actions=Array.from(bar.querySelectorAll('[data-rt="action"]'),b=>shortcuts.get(b));
    TableUI.updateTree(live,bar,false);
    live.querySelectorAll('[data-rt="action"]').forEach((b,i)=>shortcuts.set(b,actions[i]));
    caption=live.querySelector('.rt-state span');live.hidden=false;
  }
  function updateTip(text){
    if(!dock)return;
    const el=dock.querySelector('.rt-caption');
    el.textContent=text;
    clearTimeout(feedbackTimer);
    feedbackTimer=setTimeout(()=>{feedbackTimer=0;if(dock)el.textContent=tip()},3650);
  }
  function tip(){
    if(session?.me<0)return '观战中 · 点人物看近景';
    if(session?.mode==='orbit')return '选手牌，点「棋盘」放大落子';
    if(session?.mode==='night'&&session.phase==='cups')return '点杯子选杯，再决定给谁喝';
    if(session?.mode==='banquet'&&session.phase==='exchange')return '点桌上的牌，从对席抽一张';
    if(session?.mode==='heart'&&session.phase==='look')return '看完手牌，点下方「提问或跳过」';
    if(session?.mode==='solo'||session?.mode==='guess')return '可点牌背买信息，再选胜色与点数';
    return '点人物选对象，点手牌可选牌';
  }
  const selected=()=>session?.seats.find(s=>s.seat===target);
  function pick(index){
    if(!dock||!scene)return;
    if(index==null){camera('table');return}
    const s=session.seats.find(p=>p.seat===index);
    if(!s)return;
    if(index!==session.me){
      const again=target===index;
      target=index;scene.setTarget(index);
      const sel=dock.querySelector('.rt-target');if(sel)sel.value=String(index);
      if(tray)openTray(tray,true);
      if(!again&&session.me>=0){
        updateTip('互动对象 · '+s.name);
        if(scene.cameraMode==='focus')camera('focus',index);
        return;
      }
    }
    if(scene.cameraMode==='focus'&&scene.stats().chosen===index)camera('table');
    else camera('focus',index);
  }
  function camera(which,seat){
    if(!scene)return;
    if(which==='focus')scene.showSeat(seat);else scene.camera(which);
    const key=dock.querySelector('[data-rt="camera"]');
    key.innerHTML=icon('eye')+(which==='table'?'主视角':'看全桌');
    const back=dock.querySelector('[data-rt="back"]');
    back.hidden=which!=='focus'&&which!=='board';
  }
  function openTray(next,force=false){
    if(!dock)return;
    tray=!force&&tray===next?'':next;
    const box=dock.querySelector('.rt-tray'),s=selected();
    for(const b of dock.querySelectorAll('[data-rt="tray"]'))b.setAttribute('aria-expanded',String(b.dataset.arg===tray));
    box.hidden=!tray;
    if(!tray){box.replaceChildren();return}
    const preview=tray==='preview'&&s?.actor!=='user';
    const label=preview?'仅预览 · '+s.name:tray==='item'?'投给 '+s.name:tray==='word'?'对 '+s.name+' 说':'向 '+s.name+' 发表情';
    const opts=tray==='word'?words.map((word,i)=>control('word',word,i)).join(''):
      tray==='item'?Object.entries(items).map(([k,v])=>control('item',`<svg viewBox="0 0 44 44" aria-hidden="true">${itemsArt[k]}</svg>${v}`,k)).join(''):
      Object.entries(captions).map(([k,v])=>control(preview?'pose':'mood',`<canvas width="108" height="90" aria-hidden="true" data-mood="${preview?s.actor:'user'}/${k}"></canvas>${v}`,k)).join('');
    box.innerHTML=`<div class="rt-tray-head"><b>${esc(label)}</b>
      ${(tray==='mood'||preview)&&s.actor!=='user'?control('tray',preview?'我的表情':'看她的表情',preview?'mood':'preview'):''}
      ${control('close','收起 ×')}</div><div class="rt-choices rt-${tray}">${opts}</div>`;
    InnReactions.animate(box);
    setLock();
  }


  function setLock(){
    clearTimeout(unlock);
    if(!dock)return;
    const wait=until-performance.now(),locked=wait>0;
    dock.classList.toggle('rt-wait',locked);
    for(const b of dock.querySelectorAll('.rt-choices button:not([data-rt="pose"])'))b.disabled=locked;
    const status=dock.querySelector('.rt-cool');
    if(status)status.textContent=locked?'冷却 '+(Math.ceil(wait/100)/10).toFixed(1)+'s':'';
    if(locked)unlock=setTimeout(setLock,Math.min(wait+5,120));
  }
  function emit(kind,arg){
    if(!session||session.me<0||!selected()||performance.now()<until)return;
    const text=RoundSocial.message(target,kind,arg);
    if(!text||target===session.me)return;
    if(online){
      if(!TableChat.interact(text)){
        updateTip('房间正在同步，稍后再试。');
        return;
      }
      updateTip('正在发送给 '+selected().name+'…');
    }else{
      const smart=InnBrain.handles(game,target);
      if(!social.perform(session.me,target,kind,arg,false,++lastSeq,smart))return;
      if(smart)InnBrain.poked(game,target,kind,arg);
    }
    until=performance.now()+RoundSocial.cooldown;seatTimers.set(session.me,until);setLock();
  }
  function quietButton(){
    const b=dock?.querySelector('[data-rt="quiet"]');
    if(!b)return;
    b.innerHTML=icon('mute')+(quiet?'已安静':'热闹');
    b.setAttribute('aria-pressed',String(quiet));
    b.title=quiet?'开启 AI 主动互动':'暂停 AI 主动互动';
  }
  const targetName=s=>s.short&&matchMedia('(max-width:360px)').matches?s.short:s.name;
  function createDock(info){
    session=info;
    const rivals=info.seats.filter(s=>s.seat!==info.me);
    target=rivals[0].seat;
    dock=document.createElement('section');
    dock.className='rt-dock';dock.setAttribute('aria-label','酒馆 3D 对战');
    dock.innerHTML=`<div class="rt-head"><strong>${icon('stage')}${esc(rooms[info.room].name)}</strong>
        ${control('camera',icon('eye')+'主视角')}${control('expand',icon('expand'),'','aria-label="放大牌桌" aria-pressed="false"')}
        ${control('flat','切回 2D')}</div>
      <div class="rt-frame">
        <canvas aria-label="围桌对战，点选角色或手牌"></canvas>
        <div class="rt-labels"></div>${control('back','‹ 全桌','','hidden')}
      </div>
      <div class="rt-actions">
        <div class="rt-tools">
          <label>${icon('seat')}<select class="rt-target" aria-label="互动对象">${rivals.map(s=>`<option value="${s.seat}">${esc(targetName(s))}</option>`).join('')}</select></label>
          ${info.me<0?'<b>只读观战</b>':control('tray',icon('mood')+'表情','mood')+control('tray',icon('item')+'道具','item')+control('tray',icon('word')+'喊话','word')}
          ${control('quiet','安静')}
        </div>
        <div class="rt-tray" hidden></div>
        <div class="rt-footer"><span class="rt-caption" role="status">${tip()}</span><b class="rt-cool"></b>
          ${info.mode==='orbit'?control('board','棋盘'):''}${control('closeup','特写')}${info.me>=0?control('myself','看我'):''}</div>
      </div><div class="rt-commands" hidden></div>`;
    quietButton();setLock();
  }
  function shutdown(){
    clearTimeout(unlock);clearTimeout(feedbackTimer);feedbackTimer=0;
    social?.dispose();social=null;
    observer?.disconnect();observer=null;
    clockObserver?.disconnect();clockObserver=null;
    scene?.dispose();scene=null;dock?.remove();dock=null;
    document.body.classList.remove('rt-live','rt-expanded');
    session=previous=null;origin='';tray='';target=-1;suspended=false;seatTimers.clear();
  }
  function leave(){
    shutdown();online=display=null;lastSeq=-1;manual=false;
    actionList=[];until=0;
  }
  function unavailable(){
    shutdown();enabled=false;manual=false;
    if(online&&online.token){online.prefer3d=false;HeartChannel.save(online)}
    if(online&&display)network(online,display);else if(typeof game!=='undefined'&&game)render();
    if(typeof say==='function')say('此设备暂时无法显示 3D，已切回 2D，牌局已保留。');
  }
  function pause(){
    scene?.pause(suspended||!!root.inert||!!document.querySelector('.tc-dialog[open],#hn-confirm[open]'));
  }
  function present(info,slot,board,actions){
    const key=[info.mode,info.room,info.seats.map(s=>s.actor).join('.')].join('/');
    if(key!==origin){
      shutdown();createDock(info);origin=key;
    }else if(suspended||session.me!==info.me){
      // 同屏换席保留画布、房间、座椅和已解码立绘，只更换座次和本席能操作的按钮。
      suspended=false;session=info;previous=null;
      scene.reseat(info);
      const rivals=info.seats.filter(s=>s.seat!==info.me);
      target=rivals[0].seat;scene.setTarget(target);
      dock.querySelector('.rt-target').replaceChildren(...rivals.map(s=>new Option(targetName(s),String(s.seat))));
      dock.querySelector('.rt-caption').textContent=tip();
      until=seatTimers.get(info.me)||0;setLock();
      social?.dispose();social=RoundSocial.create(scene,session,{quiet:()=>quiet,feedback:updateTip});
      camera('table');pause();
    }
    if(dock.parentElement!==slot)slot.prepend(dock);
    document.body.classList.add('rt-live');
    if(!scene){
      try{
        scene=RoundScene.create(dock.querySelector('.rt-frame'),session,pick,unavailable);
        scene.setTarget(target);
        social=RoundSocial.create(scene,session,{quiet:()=>quiet,feedback:updateTip});
        observer=new MutationObserver(pause);
        observer.observe(root,{attributes:true,attributeFilter:['inert']});
        observer.observe(document.body,{attributes:true,attributeFilter:['class']});
        pause();
      }catch(err){console.warn('3D 牌桌初始化失败',err);return unavailable()}
    }
    session=info;
    if(!feedbackTimer)dock.querySelector('.rt-caption').textContent=tip();
    const visible=visibleCards(board,info);
    scene.showCards({...visible,turn:info.turn,reveal:info.reveal});
    commandBar(info,visible,board);
    social.update(info,previous,actions);
    previous=info;
  }
  function local(s,screen,covered){
    if(!s||screen!=='play'){if(dock||online)leave();return}
    const actions=actionList;actionList=[];
    if(covered){
      if(dock&&scene){
        suspended=true;scene.conceal();social?.dispose();social=null;
        clockObserver?.disconnect();clockObserver=null;
        clearTimeout(feedbackTimer);clearTimeout(unlock);feedbackTimer=0;
        openTray('');dock.querySelector('.rt-commands').replaceChildren();
        dock.querySelector('.rt-caption').textContent='';
        dock.remove();document.body.classList.remove('rt-live');
      }
      return;
    }
    const top=root.querySelector('.table-top'),arena=root.querySelector('.arena');
    if(!arena||!top)return;
    if(!enabled){
      if(dock)shutdown();
      if(!top.querySelector('.rt-enable'))top.insertAdjacentHTML('beforeend',control('three','3D 对战','','class="btn small rt-enable"'));
      return;
    }
    const me=s.turn>=0&&s.turn<s.cfg.humans?s.turn:0;
    const info={mode:s.id,room:choice(s.id),me,seats:lineup(s.cfg,me),humans:s.cfg.humans,
      round:s.r,turn:s.turn,phase:s.phase,reveal:s.turn<0||!!s.over,ended:!!s.over};
    present(info,arena,arena.querySelector('.play'),actions);
  }

  function track(s,from,phase,action,bot){
    if(!enabled||!scene||s!==game||from<0||!Number.isInteger(from))return;
    if(s.id==='harmony'&&(phase!=='commit'||s.turn>=0||!s.outcome))return;
    if(s.id==='pursuit'){
      // 扣牌只在全员交齐后播一次，避免从动画看出谁先想好了。
      if(phase==='commit'&&s.phase!=='commit'&&!actionList.length)actionList.push(...s.order.concat(s.boss).slice(0,12));
      return;
    }
    if(s.id==='harmony'){actionList.push(...s.outcome.shown.flatMap((c,k)=>c==null?[]:[k]));return}
    if(bot||(s.turn!==from||s.phase!==phase)&&!/^(select|mark|draft|talk|chat|answer|ask|skip|say|undo|hint|next|again|previous)$/.test(action)){
      if(actionList.at(-1)!==from&&actionList.length<12)actionList.push(from);
    }
  }
  // 接入 API 的角色说话、做表情和扔道具都走这里。返回假表示当前没有 3D 牌桌。
  const onStage=()=>!!scene&&!online&&!suspended;
  // 气泡放得下 26 个汉字，或三行左右的英文。英文停在单词边界。
  const short=t=>/[\u3400-\u9fff]/.test(t)?t.length>26?t.slice(0,25)+'…':t:t.length>84?t.slice(0,Math.max(40,t.lastIndexOf(' ',82)))+'…':t;
  function speak(seat,text){if(!onStage())return false;if(!quiet)scene.talk(seat,short(text),3600);return true}
  function mood(seat,name){if(!onStage())return false;if(!quiet)scene.react(seat,name,2400);return true}
  function toss(from,to,item){if(!onStage())return false;if(!quiet)social.perform(from,to,'item',item,true,0,true);return true}
  function connect(s){
    leave();
    online=s;manual=typeof s.prefer3d==='boolean'?s.prefer3d:valid(s.salon3d)||enabled;
  }
  function network(s,v){
    if(!s||!v||v.phase==='waiting')return;
    if(s!==online)connect(s);
    mode=v.mode||'heart';display=v;
    const slot=$('hn-stage');
    if(!slot||!valid(mode))return;
    const cfg=v.mode?{n:v.n,humans:v.humans,cast:v.cast,adapt:v.adapt,lineup:v.lineup}:{n:2,humans:2,cast:0};
    if(!Number.isInteger(cfg.n)||cfg.n<1||cfg.n>12||!Number.isInteger(cfg.humans))return;
    const me=HeartChannel.spectator(s)?-1:s.seat;
    const info={mode,room:valid(s.salon3d)?s.salon3d:choice(mode),me,
      seats:lineup(cfg,me),humans:cfg.humans,turn:v.mode?v.turn:v.active?me:-1,
      phase:v.phase,round:v.round,match:v.match,step:v.step,
      reveal:['result','done','finish'].includes(v.phase),ended:!!v.over||v.phase==='done'};
    if(!manual){
      if(dock)shutdown();
      slot.hidden=false;
      if(!slot.querySelector('.rt-enable'))slot.insertAdjacentHTML(
        'afterbegin',control('three','3D 对战','','class="btn small rt-enable"'));
      return;
    }
    const actions=[];
    if(previous&&previous.match===info.match&&previous.round===info.round&&!previous.reveal){
      if(mode==='harmony'&&info.reveal){for(const el of root.querySelectorAll('.hy-open'))if(el.querySelector('.pc'))actions.push(parseInt(window.DeepseaLang?.raw(el.querySelector('small'))??el.querySelector('small').textContent,10)-1)}
      if(mode==='pursuit'&&previous.phase==='play'&&info.phase!=='play')actions.push(...info.seats.map(s=>s.seat));
      if(mode!=='harmony'&&mode!=='pursuit'&&previous.turn>=0&&previous.turn!==info.turn)actions.push(previous.turn);
      if(!v.mode&&info.reveal)actions.push(0,1);
      if(mode!=='harmony'&&mode!=='pursuit'&&v.mode&&cfg.n>cfg.humans&&previous.step!=null&&v.step!=null&&v.step>previous.step+1){
        for(let i=cfg.humans;i<cfg.n;i++)actions.push(i);
      }
    }
    root.querySelector('.rt-enable')?.remove();
    slot.hidden=false;
    present(info,slot,$('hn-body'),actions);
  }
  function messages(s,list){
    if(online!==s||!Array.isArray(list))return;
    const mark=lastSeq;
    if(lastSeq<0)lastSeq=0;
    for(const entry of list){
      if(!Number.isSafeInteger(entry?.seq)||entry.seq<=lastSeq)continue;
      lastSeq=entry.seq;
      if(mark<0||!session||!social||!manual||document.hidden||entry.seq<list.at(-1).seq-4)continue;
      const event=RoundSocial.decode(entry,session.seats.length);
      if(event)social.perform(event.from,event.target,event.kind,event.arg,false,entry.seq);
      else if(entry.stamp&&entry.role==='player'&&entry.seat>=0&&entry.seat<session.humans){
        const stamp=TableVoices.sticker(entry.stamp);
        if(stamp){scene.react(entry.seat,'smile');scene.talk(entry.seat,stamp.caption)}
      }
    }
  }
  function expand(){
    const large=document.body.classList.toggle('rt-expanded');
    const b=dock.querySelector('[data-rt="expand"]');
    b.setAttribute('aria-pressed',String(large));b.setAttribute('aria-label',large?'缩小牌桌':'放大牌桌');
    b.innerHTML=large?'缩小':icon('expand');
    dock.scrollIntoView({block:'nearest'});
  }
  document.addEventListener('change',e=>{
    if(e.target.id==='rt-room'){preferred=valid(e.target.value)?e.target.value:'';store()}
    if(dock&&e.target.matches?.('.rt-target'))pick(Number(e.target.value));
  });
  document.addEventListener('click',e=>{
    const b=e.target.closest?.('button[data-rt]');
    if(!b||b.disabled)return;
    const {rt,arg,seat}=b.dataset;
    if(rt==='host'&&b.closest('#config')&&canChoose(+arg)){choose(+arg);syncHost();return}
    if(b.closest('#config')&&(rt==='start'||rt==='prefs')){
      const form=$('config');
      if(rt==='prefs')return form.querySelector('.fields')?.scrollIntoView({block:'start'});
      const humans=form.elements.humans;
      if(humans&&humans.value!=='1'){
        humans.value='1';humans.dispatchEvent(new Event('change',{bubbles:true}));
      }
      form.querySelector('button[type="submit"]').click();
      return;
    }
    if(rt==='flat'||rt==='three')return setKind(rt==='three');
    if(!dock||!scene||!dock.contains(b))return;
    switch(rt){
      case 'action':{
        const source=shortcuts.get(b);
        if(source?.isConnected&&!source.disabled)source.click();
        return;
      }
      case 'detail':{
        const panel=online?$('hn-body'):root.querySelector('.arena>.play');
        return (panel?.querySelector('.heart-letter,.heart-exchange')||panel)?.scrollIntoView({block:'start'});
      }
      case 'seat':return pick(Number(seat));
      case 'tray':return openTray(arg);
      case 'close':return openTray('');
      case 'back':return camera('table');
      case 'board':return camera('board');
      case 'camera':return camera(scene.cameraMode==='table'?'eye':'table');
      case 'myself':return camera('focus',session.me);
      case 'closeup':return camera('focus',target);
      case 'expand':return expand();
      case 'quiet':
        quiet=!quiet;store();quietButton();updateTip(quiet?'已暂停 AI 主动互动':'已开启 AI 主动互动');return;
      case 'pose':
        if(Object.hasOwn(captions,arg)){camera('focus',target);scene.react(target,arg,3200)}
        return;
      case 'item':case 'mood':case 'word':return emit(rt,rt==='word'?Number(arg):arg);
    }
  });
  return {speak,mood,toss,setup,setOrigin,syncHost,syncLocks,local,track,leave,connect,network,messages,hint,valid,
    get enabled(){return enabled},get state(){return scene?{...scene.stats(),room:session.room,me:session.me,target,quiet}:null}};
})();
