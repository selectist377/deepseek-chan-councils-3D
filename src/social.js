'use strict';
// 共用聊天面板不随每次同步重建。表情只传递角色编号，图片复用设备已有的小图。
const TableChat=(()=>{
  let remote=null,panelEl=null,local=null,selected=0,read=0,sending=false,previous='',draft='',mute=false;
  const byId=id=>document.getElementById(id);
  const field=()=>byId('tc-input');
  const artFor=(id,pose)=>window.DeepseaPortraits?.staticArt(id,pose)||art(id);
  function stamp(code){
    const item=TableVoices.sticker(code);
    if(!item)return '';
    return `<span class="tc-stamp tc-${item.id} tc-${item.pose}" role="img" aria-label="${item.name} · ${item.caption}"><img loading="lazy" decoding="async" src="${esc(artFor(item.id,item.pose))}" alt=""><strong>${item.caption}</strong></span>`;
  }
  const button=(key,label,cls='')=>`<button type="button" class="btn small ${cls}" data-chat="${key}">${label}</button>`;
  function picker(el){
    const actor=cast[selected][0];
    el.hidden=false;
    el.innerHTML=`<div class="tc-actors" aria-label="选角色">${cast.map(([id,name],i)=>
      `<button type="button" data-chat="actor" data-index="${i}" aria-label="${name}" aria-pressed="${i===selected}"><img alt="" src="${esc(artFor(id,'thumb'))}"></button>`).join('')}</div>
      <div class="tc-picker-head"><b>${cast[selected][1]} · ${cast[selected][2]}</b>${el.id==='tc-picker'?button('mention','@ 她'):'<small>选择表情发送</small>'}</div>
      <div class="tc-stamps">${TableVoices.captions[selected].map((t,i)=>`<button data-chat="sendStamp" type="button" data-code="${actor}:${i}" aria-label="${t}">${stamp(actor+':'+i)}</button>`).join('')}</div>`;
  }
  function toggleTray(el){
    if(!el)return;
    if(!el.hidden){el.hidden=true;return}
    field()?.blur();picker(el);
    if(el.id==='local-stickers')el.scrollIntoView({block:'nearest'});
  }
  function close(){
    if(!panelEl)return;
    draft=field().value;
    panelEl.close?.();panelEl.remove();panelEl=null;previous='';
    document.body.classList.remove('chat-showing');
  }
  function reset(){
    close();remote=null;local=null;sending=false;draft='';read=0;previous='';selected=0;
  }
  function rows(){
    const entries=remote?.messages||local?.tableMessages;
    return Array.isArray(entries)?entries.slice(-40).filter(e=>e&&typeof e==='object'&&Number.isSafeInteger(e.seq)&&Number.isSafeInteger(e.seat)&&typeof e.text==='string'&&(!mute||e.role!=='ai')):[];
  }
  function describe(item){
    const i=Number(item.seat);
    const self=remote?item.role===remote.role&&i===remote.seat:item.role==='player'&&i===local.turn;
    if(item.role==='ai')return [cast[i]?.[1]||'议席',false,'角色'];
    if(item.role==='watch')return ['观众 '+i,self,'旁观'];
    if(item.role==='device')return ['同屏玩家',true,'本机'];
    return [local?.cfg.humans===1?'我':(i+1)+' 号席',self,i===0&&remote?'房主':'玩家'];
  }
  function update(){
    const list=rows(),latest=list.at(-1)?.seq||0;
    const badge=byId('tc-badge');
    if(panelEl){
      const box=byId('tc-feed'),key=latest+'/'+list.length+'/'+mute;
      if(previous!==key){
        const last=list.at(-1),atEnd=box.scrollHeight-box.scrollTop-box.clientHeight<60;
        const scroll=!previous||atEnd||last&&describe(last)[1];
        const gap=box.scrollHeight-box.scrollTop;
        box.innerHTML=list.map(e=>{
          const [name,self,role]=describe(e);
          return `<div class="tc-row ${self?'tc-self':''}"><div class="tc-who">${esc(name)} <small>${self?'我':role}</small></div>
           ${stamp(e.stamp)||`<p>${esc(e.text)}</p>`}</div>`;
        }).join('')||`<div class="tc-empty">桌上还很安静。发张表情，或者选一位角色打个招呼吧。<div class="row">${button('askStyle','问问牌风')}${button('askRule','这局怎么玩？')}</div></div>`;
        box.scrollTop=scroll?box.scrollHeight:Math.max(0,box.scrollHeight-gap);
        previous=key;
      }
      read=latest;
    }
    if(badge){
      const count=list.filter(e=>e.seq>read&&!describe(e)[1]).length;
      badge.hidden=!count;badge.textContent=count>9?'9+':String(count);
    }
  }
  function warning(text){
    if(byId('tc-status'))byId('tc-status').textContent=text;
  }
  function sent(error){
    sending=false;
    const submit=byId('tc-send');if(submit)submit.disabled=false;
    if(error){
      warning(error==='slow'?'发得有点快，稍等一下再发。':'这条没发出去，请重试。');return;
    }
    if(!remote?.stampOnly){
      if(field()&&field().value===remote?.outgoing)field().value='';
      if(draft===remote?.outgoing)draft='';
    }
    warning('');update();
  }
  function interact(text){
    if(!remote||sending||!remote.send(text,''))return false;
    remote.stampOnly=true;sending=true;
    return true;
  }
  function send(code=''){
    if(sending)return;
    const input=field(),text=code?'':input.value.trim();
    if(!code&&!text)return warning('写一句话或挑一张表情。');
    if(remote){
      if(!remote.send(text,code))return warning('正在同步，等连接恢复后再发。');
      remote.outgoing=input.value;remote.stampOnly=!!code;
      sending=true;input.blur();byId('tc-send').disabled=true;warning('发送中…');
    }else if(local&&game===local&&!covered){
      const msgs=local.tableMessages=Array.isArray(local.tableMessages)?local.tableMessages.filter(e=>e&&typeof e==='object'&&Number.isSafeInteger(e.seq)&&typeof e.text==='string'):[];
      const push=(role,seat,text,stamp='')=>msgs.push({seq:(Number(msgs.at(-1)?.seq)||0)+1,role,seat,text,stamp});
      const seat=local.turn<0?0:local.turn;
      push(local.turn<0&&local.cfg.humans>1?'device':'player',seat,text,code);
      const target=TableVoices.mention(text);
      const actor=target>=0?target:TableVoices.sticker(code)?.index??adviser(local);
      const n=msgs.filter(x=>x.role==='ai'&&x.seat===actor).length;
      const answer=TableVoices.reply(actor,{text,stamp:code,mode:local.id,turn:n});
      const last=msgs.at(-2);
      if(last?.text===answer||code&&n%2===1)push('ai',actor,'',cast[actor][0]+':'+(n+1)%3);
      else push('ai',actor,answer);
      if(msgs.length>40)msgs.splice(0,msgs.length-40);
      if(!code)input.value='';
      save();warning('');update();
    }
    const tray=byId('tc-picker');if(tray)tray.hidden=true;
  }
  function open(){
    if(panelEl||!remote&&(!game||game!==local||covered))return;
    const dialog=panelEl=document.createElement('dialog');
    dialog.className='tc-dialog';dialog.setAttribute('aria-label','牌桌聊天');
    const note=remote?'全房可见，含已批准的观众。保留最近 40 条，随房间清除。':'仅在这台设备上保存，传手机时同席也能看到。';
    dialog.innerHTML=`<div class="tc-top"><div><small>鲸灯酒馆</small><h2>牌桌聊天</h2></div>${button('mute',mute?'显示角色':'隐藏角色')}${button('close','关闭 ×')}</div>
      <p class="tc-note">${note}角色用预设台词回应，点「表情」可以 @ 她。</p>
      <div role="log" aria-live="polite" id="tc-feed"></div>
      <div id="tc-picker" hidden></div><div id="tc-status" role="status"></div>
      <form class="tc-compose" autocomplete="off">${button('tray','表情')}<input id="tc-input" aria-label="聊天内容" placeholder="说点什么…" maxlength="160" enterkeyhint="send"><button type="submit" class="btn small primary" id="tc-send">发送</button></form>`;
    document.body.append(dialog);document.body.classList.add('chat-showing');
    field().value=draft;byId('tc-send').disabled=sending;
    dialog.addEventListener('cancel',e=>{e.preventDefault();close()});
    dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()}});
    dialog.addEventListener('keydown',e=>e.stopPropagation());
    dialog.querySelector('form').addEventListener('submit',e=>{e.preventDefault();send()});
    if(dialog.showModal)dialog.showModal();else dialog.open=true;
    fit();update();
  }
  function fit(){
    if(!panelEl)return;
    const view=window.visualViewport;
    panelEl.style.setProperty('--chat-vh',(view?.height||innerHeight)+'px');
    panelEl.style.setProperty('--chat-top',(view?.offsetTop||0)+'px');
  }
  window.visualViewport?.addEventListener('resize',fit);
  window.visualViewport?.addEventListener('scroll',fit);
  const trigger=()=>button('toggle','聊天<span hidden id="tc-badge"></span>','tc-toggle');
  function room(session,messages,viewer,send){
    if(remote?.session!==session){
      reset();
      remote={session,role:viewer?'watch':'player',seat:viewer||session.seat,send};
      selected=session.cfg?.cast||0;
    }
    if(!byId('tc-badge'))document.querySelector('.hn-nav .hn-exit')?.insertAdjacentHTML('beforebegin',trigger());
    remote.messages=messages;update();
  }
  function attach(){
    if(remote)reset();
    if(local!==game||covered){
      reset();local=game;selected=game?adviser(game):0;
    }
    if(!game||covered)return;
    if(game.phase!=='talk')document.querySelector('#stage .table-top')?.insertAdjacentHTML('beforeend',trigger());
    if(panelEl&&game.phase==='talk')close();
    update();
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest?.('button[data-chat]');
    if(!b)return;
    e.preventDefault();e.stopImmediatePropagation();
    const tray=b.closest('#tc-picker,#local-stickers');
    switch(b.dataset.chat){
      case 'toggle':return open();
      case 'close':return close();
      case 'mute':mute=!mute;b.textContent=mute?'显示角色':'隐藏角色';return update();
      case 'tray':return toggleTray(byId('tc-picker'));
      case 'askRule':case 'askStyle':{
        const input=field();
        if(!input.value)input.value='@'+cast[selected][1]+' '+(b.dataset.chat==='askStyle'?'你是什么牌风？':'这局怎么玩？');
        return input.focus();
      }
      case 'localPicker':return toggleTray(byId('local-stickers'));
      case 'actor':selected=+b.dataset.index;return picker(tray);
      case 'mention':{
        const input=field(),name='@'+cast[selected][1]+' ';
        input.value=(name+input.value.replace(/^@\w+ /,'')).slice(0,160);tray.hidden=true;return input.focus();
      }
      case 'sendStamp':
        if(!TableVoices.sticker(b.dataset.code))return;
        if(tray?.id==='local-stickers'&&game?.phase==='talk'){
          const value=byId('chat-input')?.value||'';
          MODES.guess.act(game,'sticker',b.dataset.code);step(game.turn,false,true);
          if(byId('chat-input'))byId('chat-input').value=value;
          return;
        }
        return send(b.dataset.code);
    }
  },true);
  return {attach,open,close,reset,room,sent,stamp,interact,get visible(){return !!panelEl}};
})();
