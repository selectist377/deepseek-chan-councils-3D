// 两种房间共用同一套鉴权、裁定和席位投影。存储接口仅接触一个房间的版本化记录。
const rules=createHeartTable(make,MODES.heart);
const lifetime=2*60*60*1000;
const limits={waiting:8,watching:8};
const tokenValue=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{43}$/.test(x);
const idValue=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{22}$/.test(x);
const fault=error=>({error});
async function mark(x){
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(x));
  return Array.from(new Uint8Array(bytes),c=>c.toString(16).padStart(2,'0')).join('');
}
const visiblePeople=room=>room.people.filter(p=>p.status==='waiting'||p.status==='watching');
const watching=room=>room.people.filter(p=>p.status==='watching').length;
// 复用房间同步，不另开定时请求。心跳只更新自己的席位，时间留在服务端。
function markSeat(room,who,m,now){
  const seat=room.players.indexOf(who);
  if(seat<0)return;
  const slots=room.activity??=[];
  const previous=slots[seat];
  const state=m.presence==='away'||m.presence==='offline'?m.presence:'online';
  if(!previous||previous.state!==state||now-previous.at>=8000)slots[seat]={state,at:now};
}
function visibleSeats(room,who,now){
  if(!room.players.includes(who)&&!room.people.some(p=>p.who===who&&p.status==='watching'))return {};
  return {seats:Array.from({length:room.cfg.humans||2},(_,i)=>{
    if(!room.players[i])return 'empty';
    const entry=room.activity?.[i];
    if(!entry)return 'unknown';
    const age=now-entry.at;
    if(age>=40000||entry.state==='offline')return 'offline';
    if(age>=16000||entry.state==='away')return 'away';
    return 'online';
  })};
}
function responseFor(room,who,until){
  const seat=room.players.indexOf(who);
  const count=watching(room);
  const messages=room.messages||[];
  if(seat<0){
    const person=room.people.find(p=>p.who===who);
    if(!person)return fault('unauthorized');
    if(person.status==='waiting')return {role:'waiting',until};
    if(person.status!=='watching')return fault(person.status);
    return {role:'spectator',until,count,viewer:person.key,messages,
      view:room.cfg.mode?roomModes.project(room,-1):rules.publicView(room.table)};
  }
  const result={role:'player',until,seat,count,messages,view:room.cfg.mode?roomModes.project(room,seat):room.table?rules.project(room.table,seat):null};
  if(room.table?.s?.id==='harmony'){
    result.mail=room.table.s.letters.filter(x=>x.from===seat||x.to===seat);
  }
  if(seat===0){
    result.open=room.open;
    result.people=visiblePeople(room).map(({key,label,status})=>({key,label,status}));
  }
  return result;
}
function requestWatch(room,who,m,now){
  if(room.players.includes(who))return 'player';
  const previous=room.people.find(p=>p.who===who);
  if(previous)return previous.status==='waiting'||previous.status==='watching'?'':previous.status;
  if(!room.open)return 'disabled';
  const clean=typeof m.label==='string'?m.label.trim().normalize('NFC'):'';
  if(clean&&!/^[\p{L}\p{N} ·_.-]{1,12}$/u.test(clean))return 'label';
  if(room.people.filter(p=>p.status==='waiting').length>=limits.waiting||watching(room)>=limits.watching)return 'watchFull';
  const number=++room.nextGuest;
  room.people.push({key:number,label:clean||'观众 '+number,who,status:'waiting',last:now});
  return '';
}
function sendChat(room,seat,viewer,m,now){
  if(seat<0&&viewer?.status!=='watching')return 'unauthorized';
  if(!idValue(m.nonce))return 'invalid';
  const text=typeof m.text==='string'?m.text.replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,' ').trim():'';
  const stamp=TableVoices.sticker(m.stamp)?m.stamp:'';
  if((!!text===!!stamp)||text.length>160)return 'chatInvalid';
  const author=seat>=0?room:(viewer||{}),key=seat>=0?'sent'+seat:'sent';
  const last=author[key];
  if(last?.ids.includes(m.nonce))return '';
  if(last&&now-last.time<420)return 'slow';
  if(m.to!=null){
    const s=room.table?.s;
    if(seat<0||s?.id!=='harmony'||!MODES.harmony.whisper(s,seat,m.to,text,stamp))return 'chatInvalid';
    author[key]={time:now,ids:[...(last?.ids||[]).slice(-7),m.nonce]};
    return '';
  }
  author[key]={time:now,ids:[...(last?.ids||[]).slice(-7),m.nonce]};
  const messages=room.messages??=[];
  function append(item){
    const seq=(messages.at(-1)?.seq||0)+1;
    messages.push({seq,...item});
    if(messages.length>40)messages.shift();
  }
  append({role:seat>=0?'player':'watch',seat:seat>=0?seat:viewer.key,text,stamp});
  const cfg=room.cfg,mentioned=TableVoices.mention(text);
  const mention=mentioned<foundingCast.length||cfg.cast===mentioned||cfg.lineup?.includes(mentioned)?mentioned:-1;
  // 只有点名或与电脑同桌时才有角色接话。只读公共发言，不把牌局状态交给对白逻辑。
  if(mention>=0||seat>=0&&room.table&&cfg.humans<cfg.n&&messages.slice(-3).every(x=>x.role!=='ai')){
    const actor=mention>=0?mention:portraitIndex({cfg},cfg.humans+messages.at(-1).seq%(cfg.n-cfg.humans));
    const turn=messages.filter(x=>x.role==='ai'&&x.seat===actor).length;
    const reply=TableVoices.reply(actor,{text,stamp,mode:cfg.mode||'heart',turn});
    const echo=messages.at(-2)?.text===reply||stamp&&turn%2===1;
    append({role:'ai',seat:actor,text:echo?'':reply,stamp:echo?cast[actor][0]+':'+(turn+1)%3:''});
  }
  return '';
}
function changeRoom(room,who,m,now){
  const seat=room.players.indexOf(who);
  const viewer=room.people.find(p=>p.who===who);
  if(m.op==='leave'){
    if(seat>=0)return 'end';
    if(!viewer)return 'left';
    room.people=room.people.filter(p=>p.who!==who);
    return 'left';
  }
  if(m.op==='apply')return requestWatch(room,who,m,now);
  if(m.op==='join'){
    if(seat>=0)return '';
    if(!tokenValue(m.access)||room.access!==m.access)return 'unauthorized';
    if(room.players.length>=(room.cfg.humans||2))return 'full';
    room.people=room.people.filter(p=>p.who!==who);
    room.players.push(who);
    if(room.players.length===(room.cfg.humans||2))room.table=room.cfg.mode?roomModes.start(room.cfg):rules.start(room.cfg);
    return '';
  }
  if(m.op==='chat')return sendChat(room,seat,viewer,m,now);
  if(m.op==='sync'){
    if(seat<0&&!viewer)return 'unauthorized';
    if(viewer&&now-viewer.last>30000)viewer.last=now;
    return '';
  }
  if(seat<0)return 'unauthorized';
  if(m.op==='create')return seat===0?'':'unauthorized';
  if(m.op==='fill'){
    if(seat!==0)return 'unauthorized';
    if(room.table)return '';
    if(!room.cfg.mode||room.players.length<2)return 'illegal';
    if(room.cfg.adapt){
      const missing=room.cfg.humans-room.players.length;
      room.cfg.lineup.push(...Array(missing).fill(room.cfg.cast));
    }
    room.cfg.humans=room.players.length;
    room.table=roomModes.start(room.cfg);return '';
  }
  if(m.op==='move'){
    if(!room.table)return 'invalid';
    if(room.cfg.mode)return roomModes.move(room,seat,m.move);
    // 已经提交的动作返回当前画面，允许回包丢失时原样重试。
    if(!rules.move(room.table,seat,m.move)){
      const p=rules.project(room.table,seat);
      if(m.move?.stage===p.stage&&m.move?.step===p.step)return 'illegal';
    }
    return '';
  }
  if(seat!==0)return 'unauthorized';
  if(m.op==='access'&&typeof m.open==='boolean'){
    room.open=m.open;
    if(!room.open)for(const p of visiblePeople(room)){
      p.status=p.status==='watching'?'removed':'denied';p.last=now;
    }
    return '';
  }
  if(m.op==='review'&&Number.isSafeInteger(m.key)){
    const p=room.people.find(x=>x.key===m.key);
    if(!p)return 'gone';
    if(m.action==='allow'&&p.status==='waiting'&&room.open){
      if(watching(room)>=limits.watching)return 'watchFull';
      p.status='watching';
    }else if(m.action==='deny'&&p.status==='waiting')p.status='denied';
    else if(m.action==='remove'&&p.status==='watching')p.status='removed';
    else return '';
    p.last=now;
    return '';
  }
  return 'invalid';
}
async function dispatchRoom(m,store,now){
  if(!m||!idValue(m.id)||!tokenValue(m.token)||typeof m.op!=='string')return fault('invalid');
  const who=await mark('player/'+m.token);
  const id=await mark('room/'+m.id);
  if(m.op==='create'){
    const multi=m.cfg?.mode!=null;
    const options=multi?roomModes.config(m.cfg):null;
    if((multi?!options:!rules.validConfig(m.cfg))||!tokenValue(m.access))return fault('invalid');
    const {rounds,sea,returned}=m.cfg;
    const room={players:[who],boardRev:0,access:m.access,cfg:options||{rounds,sea,returned},open:true,people:[],nextGuest:0,table:null};
    markSeat(room,who,m,now);
    if(options?.humans===1)room.table=roomModes.start(options);
    const expires=now+lifetime;
    if(await store.create(id,expires,JSON.stringify(room),now))return {...responseFor(room,who,expires),...visibleSeats(room,who,now),rev:0};
  }
  // 同时请求按版本号比较再写入，只有成功提交的一方推进状态，冲突时重读并复核。
  for(let tries=0;tries<6;tries++){
    const row=await store.read(id,now);
    if(!row)return fault('closed');
    const room=JSON.parse(row.data);
    room.people=room.people.filter(p=>now-p.last<(p.status==='watching'?180000:p.status==='waiting'?120000:60000));
    if(room.cfg.mode&&room.table)roomModes.tick(room.table);
    const result=changeRoom(room,who,m,now);
    if(result&&result!=='left'&&result!=='end')return fault(result);
    if(result==='end'){
      if(await store.remove(id,row.rev))return {role:'left'};
      continue;
    }
    // 存储版本处理并发，桌面版本只在对局或房间内容改变时推进。心跳不会打断选牌。
    const rev=JSON.stringify(room)===row.data?(room.boardRev??row.rev):row.rev+1;
    markSeat(room,who,m,now);
    room.boardRev=rev;
    const data=JSON.stringify(room);
    const changed=data!==row.data;
    if(changed){
      if(!await store.update(id,row.rev,data))continue;
    }
    if(result==='left')return {role:'left'};
    const presence=visibleSeats(room,who,now);
    if(m.op==='sync'&&m.since===rev&&
       (room.players.includes(who)||room.people.some(p=>p.who===who&&['watching','waiting'].includes(p.status)))){
      return {unchanged:true,rev,until:row.expires,...presence};
    }
    return {...responseFor(room,who,row.expires),...presence,rev};
  }
  return fault('retry');
}
