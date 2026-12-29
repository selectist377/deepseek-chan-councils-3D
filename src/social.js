'use strict';
// 共用聊天面板不随每次同步重建。表情只传递角色编号，图片复用设备已有的小图。
const TableChat=(()=>{
  let remote=null,panelEl=null,local=null,selected=0,read=0,sending=false,previous='',draft='',mute=false;
  const byId=id=>document.getElementById(id);
  const field=()=>byId('tc-input');
  // 公聊和密信始终分开。切换收件人时收起当前草稿，绝不把密信转成全房发言。
  let peer=-1,boxKey='';
  const drafts=new Map(),remoteSeen=new Map(),localSeen=new WeakMap();
  // 同屏换手后仍记得每席读到哪一封，旧信不会反复显示为新消息。
  const seenMap=()=>{
    if(remote||!local)return remoteSeen;
    if(!localSeen.has(local))localSeen.set(local,new Map());
    return localSeen.get(local);
  };
  const seenAt=(box,from)=>seenMap().get(box.key+'/'+from)||0;
  const markSeen=(box,from,seq)=>seenMap().set(box.key+'/'+from,Math.max(seenAt(box,from),seq));
  function mailbox(){
    if(remote){
      const v=remote.view;
      if(remote.role!=='player'||v?.mode!=='harmony'||v.phase==='waiting'||!Number.isInteger(v.n)||v.n<4||v.n>12)return;
      return {seat:remote.seat,n:v.n,humans:v.humans,cast:v.cast,adapt:v.adapt,lineup:v.lineup,mail:remote.mail,over:!!v.over,key:v.match+'-'+remote.seat};
    }
    if(local?.id!=='harmony'||covered||local.turn<0&&local.cfg.humans>1)return;
    const seat=Math.max(0,local.turn);
    return {seat,n:local.cfg.n,humans:local.cfg.humans,cast:local.cfg.cast,adapt:local.cfg.adapt,lineup:local.cfg.lineup,mail:local.letters,over:!!local.over,key:'local-'+seat};
  }
  const ownMail=box=>(Array.isArray(box?.mail)?box.mail:[]).filter(e=>e&&Number.isSafeInteger(e.seq)&&
    (e.to===box.seat||e.from===box.seat)&&Number.isInteger(e.to)&&Number.isInteger(e.from)&&typeof e.text==='string');
  function channels(box){
    const el=byId('tc-channels');
    if(!el)return;
    el.hidden=!box;
    if(!box)return;
    const unseen=ownMail(box).filter(m=>m.to===box.seat&&m.seq>seenAt(box,m.from));
    const key=box.key+','+box.over+','+peer+','+unseen.map(x=>x.seq).join(',');
    if(el.dataset.key===key)return;
    el.dataset.key=key;
    const opts=Array.from({length:box.n},(_,i)=>{
      if(i===box.seat)return '';
      const caption=(i+1)+' 号席'+(i>=box.humans?' · '+who({cfg:box},i):'');
      return '<option value="'+i+'">私信 '+esc(caption)+(unseen.some(x=>x.from===i)?' · 新消息':'')+'</option>';
    }).join('');
    el.innerHTML='<select id="tc-to" aria-label="发给谁"><option value="-1">全桌公聊</option>'+opts+'</select>'+
      '<small>'+(peer<0?'在座玩家和获准观众可见':box.over?'本局密信已封存':!remote?'只在当前席位显示，记录保存在本机。':remote.session?.peer?'仅双方界面可见，由房主设备处理。请勿发送敏感内容。':'仅双方界面可见，由房间服务处理。请勿发送敏感内容。')+'</small>';
    byId('tc-to').value=String(peer);
    const note=panelEl.querySelector('.tc-note');if(note)note.hidden=true;
    const talk=byId('tc-topics');
    talk.hidden=peer<0||box.over;
    if(!talk.hidden&&!talk.childElementCount)talk.innerHTML=HarmonyTalk.topics.map(([text,label])=>`<button type="button" class="btn small" data-chat="topic" data-text="${text}">${label}</button>`).join('')+
      `<select id="tc-plan" aria-label="推荐一条方针"><option value="">推荐方针…</option>${HarmonyTalk.plans.map(n=>'<option value="'+n+'">'+n+'</option>').join('')}</select>`;
    field().placeholder=peer<0?'发到全桌…':'私信 '+(peer+1)+' 号席…';
    field().disabled=peer>=0&&box.over;
    byId('tc-send').disabled=sending||field().disabled;
  }
  const artFor=(id,pose)=>window.DeepseaPortraits?.staticArt(id,pose)||art(id);
  function stamp(code){
    const item=TableVoices.sticker(code);
    if(!item)return '';
    return `<span class="tc-stamp tc-${item.id} tc-${item.pose}" role="img" aria-label="${item.name} · ${item.caption}"><img loading="lazy" decoding="async" src="${esc(artFor(item.id,item.pose))}" alt=""><strong>${item.caption}</strong></span>`;
  }
  const button=(key,label,cls='')=>`<button type="button" class="btn small ${cls}" data-chat="${key}">${label}</button>`;
  function picker(el){
    if(!canChoose(selected))selected=0;
    const actor=cast[selected][0];
    el.hidden=false;
    el.innerHTML=`<div class="tc-actors" aria-label="选角色">${cast.map(([id,name],i)=>!canChoose(i)?'':
      `<button type="button" data-chat="actor" data-index="${i}" aria-label="${name}" aria-pressed="${i===selected}"><img alt="" src="${esc(artFor(id,i>=foundingCast.length?'apple':'thumb'))}"></button>`).join('')}</div>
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
    peer=-1;remoteSeen.clear();boxKey='';drafts.clear();
  }
  function rows(){
    if(peer>=0)return ownMail(mailbox()).filter(m=>m.from===peer||m.to===peer);
    const entries=remote?.messages||local?.tableMessages;
    return Array.isArray(entries)?entries.slice(-40).filter(e=>e&&typeof e==='object'&&Number.isSafeInteger(e.seq)&&Number.isSafeInteger(e.seat)&&typeof e.text==='string'&&(!mute||e.role!=='ai')):[];
  }
  function describe(item){
    if(peer>=0&&item.from!=null)return [(item.from+1)+' 号席',item.from!==peer,'私信'];
    const i=Number(item.seat);
    const self=remote?item.role===remote.role&&i===remote.seat:item.role==='player'&&i===local.turn;
    if(item.role==='ai')return [cast[i]?.[1]||'议席',false,'角色'];
    if(item.role==='watch')return ['观众 '+i,self,'旁观'];
    if(item.role==='device')return ['同屏玩家',true,'本机'];
    return [local?.cfg.humans===1?'我':(i+1)+' 号席',self,i===0&&remote?'房主':'玩家'];
  }
  function update(){
    const box=mailbox();
    if(boxKey!==(box?.key||'')){
      if(boxKey){close();peer=-1;drafts.clear();draft=''}
      boxKey=box?.key||'';
    }
    const list=rows(),latest=list.at(-1)?.seq||0;
    const badge=byId('tc-badge');
    if(panelEl){
      if(peer<0)read=latest;else if(box)markSeen(box,peer,latest);
      channels(mailbox());
      const feed=byId('tc-feed'),key=peer+'/'+latest+'/'+list.length+'/'+mute;
      if(previous!==key){
        const last=list.at(-1),atEnd=feed.scrollHeight-feed.scrollTop-feed.clientHeight<60;
        const scroll=!previous||atEnd||last&&describe(last)[1];
        const gap=feed.scrollHeight-feed.scrollTop;
        feed.innerHTML=list.map(e=>{
          const [name,self,role]=describe(e);
          return `<div class="tc-row ${self?'tc-self':''}"><div class="tc-who">${esc(name)} <small>${self?'我':role}</small></div>
           ${stamp(e.stamp)||`<p${e.role==='ai'?'':' data-own'}>${esc(e.text)}</p>`}</div>`;
        }).join('')||(peer>=0?'<div class="tc-empty">可以商量阵营、提案和投票。对方的回答不一定是实话。</div>':`<div class="tc-empty">桌上还很安静。发张表情，或者选一位角色打个招呼吧。<div class="row">${button('askStyle','问问牌风')}${button('askRule','这局怎么玩？')}</div></div>`);
        feed.scrollTop=scroll?feed.scrollHeight:Math.max(0,feed.scrollHeight-gap);
        previous=key;
      }

    }
    if(badge){
      const count=(peer<0?list.filter(e=>e.seq>read&&!describe(e)[1]).length:0)+ownMail(box).filter(e=>e.to===box.seat&&e.seq>seenAt(box,e.from)).length;
      badge.hidden=!count;badge.textContent=count>9?'9+':String(count);
      badge.parentElement.classList.toggle('has-mail',!!box&&ownMail(box).some(e=>e.to===box.seat&&e.seq>seenAt(box,e.from)));
    }
  }
  function warning(text){
    if(byId('tc-status'))byId('tc-status').textContent=text;
  }
  function sent(error){
    sending=false;
    const submit=byId('tc-send');if(submit)submit.disabled=!!field()?.disabled;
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
    if(peer>=0&&(!mailbox()||mailbox().over))return warning('本局私信已关闭。');
    if(code&&!canChoose(TableVoices.sticker(code)?.index))return;
    if(!code&&!text)return warning('写一句话或挑一张表情。');
    if(remote){
      if(!remote.send(text,code,peer<0?undefined:peer))return warning('正在同步，等连接恢复后再发。');
      remote.outgoing=input.value;remote.stampOnly=!!code;
      sending=true;input.blur();byId('tc-send').disabled=true;warning('发送中…');
    }else if(peer>=0&&local&&game===local&&!covered){
      const s=local,me=mailbox().seat,to=peer,smart=to>=s.cfg.humans&&InnBrain.handles(s,to,'chat');
      if(!MODES.harmony.whisper(s,me,to,text,code,smart))return warning('请重新选收件席位。');
      if(smart)InnBrain.letter(s,me,to).catch(e=>{InnBrain.fail(e);return null}).then(a=>{
        if(!MODES.harmony.reply(s,to,me,text,code,a&&{say:a.say,stamp:a.sticker>=0?cast[portraitIndex(s,to)][0]+':'+a.sticker:''}))return;
        if(s===local){save();waiting('');update()}
      });
      if(!code)input.value='';
      save();waiting(smart?who(s,to)+' 正在回信…':'');update();
    }else if(local&&game===local&&!covered){
      const msgs=local.tableMessages=Array.isArray(local.tableMessages)?local.tableMessages.filter(e=>e&&typeof e==='object'&&Number.isSafeInteger(e.seq)&&typeof e.text==='string'):[];
      const push=(role,seat,text,stamp='')=>msgs.push({seq:(Number(msgs.at(-1)?.seq)||0)+1,role,seat,text,stamp});
      const seat=local.turn<0?0:local.turn;
      push(local.turn<0&&local.cfg.humans>1?'device':'player',seat,text,code);
      const target=TableVoices.mention(text);
      const actor=canChoose(target)?target:TableVoices.sticker(code)?.index??adviser(local);
      const n=msgs.filter(x=>x.role==='ai'&&x.seat===actor).length;
      const preset=()=>{
        const answer=TableVoices.reply(actor,{text,stamp:code,mode:s.id,turn:n});
        const last=msgs.at(-2);
        if(last?.text===answer||code&&n%2===1)push('ai',actor,'',cast[actor][0]+':'+(n+1)%3);
        else push('ai',actor,answer);
      };
      const s=local,smart=InnBrain.chats;
      if(smart)InnBrain.answer(s,actor,text,code).then(a=>{
        if(!a.say&&a.sticker<0)preset();
        if(a.say)push('ai',actor,a.say);
        if(a.sticker>=0)push('ai',actor,'',cast[actor][0]+':'+a.sticker);
        if(a.item&&a.seat>=0)InnBrain.perform(s,a.seat,{say:'',sticker:-1,item:a.item,to:a.to});
      }).catch(e=>{InnBrain.fail(e);preset()}).then(()=>{trim(msgs);if(s===local){save();waiting('');update()}});
      else preset();
      trim(msgs);
      if(!code)input.value='';
      save();waiting(smart?cast[actor][1]+' 正在回复…':'');update();
    }
    const tray=byId('tc-picker');if(tray)tray.hidden=true;
  }
  const trim=msgs=>{if(msgs.length>40)msgs.splice(0,msgs.length-40)};
  // 等待提示只清除自己写下的那一句，不盖掉发送失败的说明。
  let held='';
  function waiting(text){
    const at=byId('tc-status');
    if(text||at&&(window.DeepseaLang?.raw(at)??at.textContent)===held)warning(text);
    held=text;
  }
  // 角色主动说话。只写进当前这桌的公聊。
  function receive(s,actor,text,code=''){
    if(s!==local||remote||!cast[actor]||!text&&!TableVoices.sticker(code))return false;
    const msgs=s.tableMessages=Array.isArray(s.tableMessages)?s.tableMessages:[];
    msgs.push({seq:(Number(msgs.at(-1)?.seq)||0)+1,role:'ai',seat:actor,text:String(text).slice(0,160),stamp:code});
    trim(msgs);save();update();return true;
  }
  function sendTopic(text){
    const input=field(),keep=input.value;
    if(sending)return;
    input.value=text;send();
    if(!remote)input.value=keep;
  }
  function open(){
    if(panelEl||!remote&&(!game||game!==local||covered))return;
    // 角色来信直接翻到那一页。真人的来信只标新消息，由玩家自己点开。
    const box=mailbox(),fresh=box&&peer<0&&!draft?ownMail(box).filter(m=>m.to===box.seat&&m.from>=box.humans&&m.seq>seenAt(box,m.from)).at(-1):null;
    if(fresh)peer=fresh.from;
    const dialog=panelEl=document.createElement('dialog');
    dialog.className='tc-dialog';dialog.setAttribute('aria-label','牌桌聊天');
    const note=remote?'全房可见，含已批准的观众。保留最近 40 条，随房间清除。':'仅在这台设备上保存，传手机时同席也能看到。';
    dialog.innerHTML=`<div class="tc-top"><div><small>鲸灯酒馆</small><h2>牌桌聊天</h2></div>${button('mute',mute?'显示角色':'隐藏角色')}${button('close','关闭 ×')}</div>
      <p class="tc-note">${note}角色用预设台词回应，点「表情」可以 @ 她。</p>
      <div id="tc-channels" hidden></div><div id="tc-topics" aria-label="私信话题" hidden></div><div role="log" aria-live="polite" id="tc-feed"></div>
      <div id="tc-picker" hidden></div><div id="tc-status" role="status"></div>
      <form class="tc-compose" autocomplete="off">${button('tray','表情')}<input id="tc-input" aria-label="聊天内容" placeholder="说点什么…" maxlength="160" enterkeyhint="send"><button type="submit" class="btn small primary" id="tc-send">发送</button></form>`;
    document.body.append(dialog);document.body.classList.add('chat-showing');
    field().value=draft;byId('tc-send').disabled=sending;
    dialog.addEventListener('cancel',e=>{e.preventDefault();close()});
    dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()}});
    dialog.addEventListener('keydown',e=>e.stopPropagation());
    dialog.addEventListener('change',e=>{
      if(e.target.id==='tc-plan'){
        if(e.target.value&&peer>=0)sendTopic('下一轮我想推「'+e.target.value+'」，你帮我提吗？');
        e.target.value='';return;
      }
      if(e.target.id!=='tc-to')return;
      if(sending){e.target.value=String(peer);return}
      drafts.set(peer,field().value);peer=Number(e.target.value);
      draft=drafts.get(peer)||'';field().value=draft;
      previous='';warning('');update();
    });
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
  function room(session,messages,viewer,send,mail,view){
    if(remote?.session!==session){
      reset();
      remote={session,role:viewer?'watch':'player',seat:viewer||session.seat,send};
      selected=session.cfg?.cast||0;
    }
    if(!byId('tc-badge'))document.querySelector('.hn-nav .hn-exit')?.insertAdjacentHTML('beforebegin',trigger());
    remote.mail=mail;remote.view=view;remote.messages=messages;update();
  }
  function attach(){
    if(remote)reset();
    if(local!==game||covered){
      reset();local=game;selected=game?adviser(game):0;
    }
    if(!game||covered)return;
    if(game.phase!=='talk'&&!byId('tc-badge'))document.querySelector('#stage .table-top')?.insertAdjacentHTML('beforeend',trigger());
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
      case 'topic':if(peer>=0)sendTopic(b.dataset.text);return;
      case 'mute':mute=!mute;b.textContent=mute?'显示角色':'隐藏角色';return update();
      case 'tray':return toggleTray(byId('tc-picker'));
      case 'askRule':case 'askStyle':{
        const input=field();
        if(!input.value)input.value='@'+cast[selected][1]+' '+(b.dataset.chat==='askStyle'?'你是什么牌风？':'这局怎么玩？');
        return input.focus();
      }
      case 'localPicker':return toggleTray(byId('local-stickers'));
      case 'actor':if(!canChoose(+b.dataset.index))return;selected=+b.dataset.index;return picker(tray);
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
  return {attach,open,close,receive,reset,room,sent,stamp,interact,get visible(){return !!panelEl}};
})();
