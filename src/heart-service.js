// 云房由独立服务裁定。临时房由房主裁定，两种线路共用席位、邀请和重连流程。
const HeartChannel=(()=>{
  'use strict';
  const endpoint='https://qingxin-night-rooms.maplejoy8192.chatgpt.site/room';
  const prefix='councils.heart.room2.';
  const legacy=LegacyHeartChannel;
  const rules=createHeartTable(make,MODES.heart);
  const encoder=new TextEncoder(),decoder=new TextDecoder();
  const random=n=>crypto.getRandomValues(new Uint8Array(n));
  const encode=data=>btoa(String.fromCharCode(...new Uint8Array(data))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  const decode=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
  const valid=(x,n)=>typeof x==='string'&&x.length===n&&/^[A-Za-z0-9_-]+$/.test(x);
  const available=()=>!!window.isSecureContext&&!!globalThis.crypto?.subtle&&!!globalThis.fetch;
  const definition=k=>MODES[k]||(Object.hasOwn(INN_GAMES,k)?{...INN_GAMES[k],max:1,help:'<p>'+INN_GAMES[k].goal+'</p>'}:null);
  const isMode=k=>typeof k==='string'&&k!=='heart'&&!!definition(k);
  const spectator=s=>s.version===3?s.seat===-1:s.seat===2;
  const cache=new Map();
  function forget(id){
    if(!valid(id,22))return;
    cache.delete(id);
    try{
      localStorage.removeItem(prefix+id);
      if(localStorage.getItem(prefix+'last')===id)localStorage.removeItem(prefix+'last');
    }catch{}
  }
  function save(s){
    cache.set(s.id,s);
    try{
      localStorage.setItem(prefix+s.id,JSON.stringify(s));
      localStorage.setItem(prefix+'last',s.id);return true;
    }catch{return false}
  }
  function load(id){
    let key=id;
    try{key=key||localStorage.getItem(prefix+'last')}catch{}
    if(valid(key,22)){
      let s=cache.get(key);
      try{s=JSON.parse(localStorage.getItem(prefix+key))||s}catch{}
      if(s&&s.id===key&&s.until>Date.now()&&valid(s.token,43)&&
        (s.version===2&&[0,1,2].includes(s.seat)||
          s.version===3&&isMode(s.mode)&&Number.isInteger(s.seat)&&s.seat>=-1&&s.seat<definition(s.mode).max)
        &&(spectator(s)||valid(s.secret,43))
        &&(s.peer===undefined||TemporaryRoom.isPub(s.peer)&&(s.seat!==0||s.own)))return s;
      forget(key);
    }
    return legacy.load(id);
  }
  try{for(const k of Object.keys(localStorage))if(k.startsWith(prefix)&&valid(k.slice(prefix.length),22))load(k.slice(prefix.length))}catch{}
  function baseInvite(s){
    if(s.peer)return TemporaryRoom.invite(s);
    if(s.version===3)return location.origin+location.pathname+'#play=3.'+s.mode+'.'+s.id+'.'+s.secret;
    if(s.version!==2)return legacy.invite(s);
    return location.origin+location.pathname+'#heart=2.'+s.id+'.'+s.secret;
  }
  const theme=s=>globalThis.RoundTable?.valid(s.salon3d)?'.rt-'+s.salon3d:'';
  const invite=s=>baseInvite(s)+theme(s);
  const watchInvite=s=>(s.peer?TemporaryRoom.invite(s,true):location.origin+location.pathname+(s.version===3?'#watch=3.'+s.mode+'.':'#watch=2.')+s.id)+theme(s);
  function invitation(hash){
    // 可选的厅室名仅用于显示。原始邀请仍走各版本各自的完整校验。
    const suffix=/\.rt-([a-z]{1,12})$/.exec(hash);
    if(!suffix)return parseInvitation(hash);
    if(!globalThis.RoundTable?.valid(suffix[1]))return null;
    const info=parseInvitation(hash.slice(0,suffix.index));
    return info&&info.version>=2?{...info,salon3d:suffix[1]}:null;
  }
  function parseInvitation(hash){
    const fields=hash.slice(1).split('.');
    if(fields[0].endsWith('=4'))return TemporaryRoom.invitation(fields,valid,isMode);
    if(fields[0]==='heart=1')return legacy.invitation(hash);
    if(isMode(fields[1])&&valid(fields[2],22)){
      const next={version:3,mode:fields[1],id:fields[2]};
      if(fields[0]==='watch=3'&&fields.length===3)return {...next,watchOnly:true};
      if(fields[0]==='play=3'&&fields.length===4&&valid(fields[3],43))return {...next,secret:fields[3]};
    }
    if(!valid(fields[1],22))return null;
    if(fields[0]==='watch=2'&&fields.length===2)return {version:2,id:fields[1],watchOnly:true};
    if(fields[0]==='heart=2'&&fields.length===3&&valid(fields[2],43))return {version:2,id:fields[1],secret:fields[2]};
    return null;
  }
  const identity=(id,seat)=>({version:2,id,seat,token:encode(random(32)),until:Date.now()+7200000,started:false});
  async function create(cfg,temporary=false){
    return {...identity(encode(random(16)),0),secret:encode(random(32)),cfg,
      ...globalThis.RoundTable?.hint(cfg.mode||'heart'),
      ...(temporary?await TemporaryRoom.create():{}),
      ...(isMode(cfg.mode)?{version:3,mode:cfg.mode}:{})};
  }
  function saved(info){
    const s=load(info.id);
    if(s&&(s.peer!==info.peer||s.version!==info.version||s.mode!==info.mode))throw Error('房间不匹配');
    return s;
  }
  async function join(info){
    if(![2,3].includes(info.version))return legacy.join(info);
    if(info.watchOnly||!valid(info.secret,43))throw Error('需要玩家邀请链接');
    return saved(info)||{...identity(info.id,1),version:info.version,mode:info.mode,peer:info.peer,secret:info.secret,salon3d:info.salon3d};
  }
  async function watch(info,label){
    if(![2,3].includes(info.version)||!valid(info.id,22))throw Error('需要有效观战链接');
    return saved(info)||{...identity(info.id,info.version===3?-1:2),version:info.version,mode:info.mode,peer:info.peer,label,salon3d:info.salon3d};
  }
  function connect(s,events){
    if(![2,3].includes(s.version))return legacy.connect(s,events);
    const observer=spectator(s);
    let since=-1;
    let active=true,busy=false,connected=false,networkOK=false,lockRelease,key,initial;
    let seq=0,job=null,queuedMove=null,ctl,timer,failures=0,oldView='',lastPublic='',currentView=null;
    let persistent=true,watching=false,leaving=false,waitingSince=0,manual=false;
    let transport,dirty=false,hostPaused=false;
    const lostState=()=>!navigator.onLine?'offline':hostPaused?'paused':'reconnecting';
    function persist(){if(active)persistent=save(s)}
    function notice(status){if(active)events.status(status)}
    const purpose=k=>encoder.encode('heart/2/'+s.id+'/'+k);
    async function write(text,k){
      const iv=random(12);
      const raw=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:purpose(k)},key,encoder.encode(text));
      return encode(new Uint8Array([...iv,...new Uint8Array(raw)]));
    }
    async function read(encoded,k){
      const bytes=decode(encoded);
      return decoder.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12),additionalData:purpose(k)},key,bytes.slice(12)));
    }
    function stop(){
      if(!active)return;
      active=false;seq++;clearTimeout(timer);ctl?.abort();lockRelease?.();
      transport?.close();
      window.removeEventListener('offline',wake);window.removeEventListener('online',wake);
      window.removeEventListener('pageshow',wake);document.removeEventListener('visibilitychange',wake);
    }
    function fatal(reason){
      if(!active)return;
      stop();
      if(!['busy','network'].includes(reason))forget(s.id);
      events.error(reason);
    }
    // 页面进后台时只送出席位状态，不等待回包，不中断正在提交的选牌或聊天。
    let leftScreen=false;
    function leaveScreen(presence){
      if(!active||!s.started||observer||leaving||!navigator.onLine)return;
      if(leftScreen&&presence==='away')return;
      leftScreen=true;
      if(s.peer){
        return transport?.presence({op:'sync',since,token:s.token,id:s.id,presence});
      }
      fetch(endpoint,{method:'POST',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',keepalive:true,
        body:JSON.stringify({op:'sync',since,token:s.token,id:s.id,presence})}).catch(()=>{});
    }
    function away(){
      if(busy&&!job&&s.started){seq++;ctl?.abort();busy=false}
      leaveScreen('away');
    }
    async function request(data,abort,deadline=12500){
      const timeout=setTimeout(()=>abort.abort(),deadline);
      try{
        const payload={...data,token:s.token,id:s.id,presence:document.hidden?'away':'online'};
        let r;
        if(s.peer){
          r=await transport.request(payload,abort.signal);
        }else{
          const res=await fetch(endpoint,{method:'POST',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',
            signal:abort.signal,body:JSON.stringify(payload)});
          if(!res.ok)throw Error('暂时无法连接');
          r=await res.json();
        }
        if(!r||r.error==='retry'||r.error==='unavailable')throw Error('稍后重试');
        // 发布切换期间偶尔会收到旧接口的空桌面。保留席位和待确认的操作，按原步号重试。
        if(s.version===3&&['player','spectator'].includes(r.role)&&!r.view?.mode&&!r.messages)throw Error('等待房间同步');
        return r;
      }finally{clearTimeout(timeout)}
    }
    function use(data,force=false){
      if(s.peer&&s.seat!==0){
        // 临时房的数据来自另一台设备。禁止向外层模板插入任意文本或伪造的管理项。
        if(data.people!=null||data.count!=null&&!Number.isSafeInteger(data.count)||
           data.role==='waiting'&&(data.view!=null||data.messages!=null||data.seats!=null))return fatal('invalid');
        if(s.version===3&&data.view&&['n','humans','joined','ready','round','rounds','match','step'].some(k=>
          data.view[k]!=null&&!Number.isSafeInteger(data.view[k])))return fatal('invalid');
      }
      const status=()=>notice(observer?(watching?'watching':'pending'):currentView&&currentView.phase!=='waiting'?'connected':'waiting');
      if(data.unchanged&&since>=0&&since===data.rev){
        networkOK=true;connected=true;status();events.presence?.(data.seats);return;
      }
      if(s.version===3){
        if(!s.started&&s.seat===1&&Number.isInteger(data.seat)&&data.seat>=1&&data.seat<definition(s.mode).max)s.seat=data.seat;
        if(observer?!['spectator','waiting'].includes(data.role):data.role!=='player'||s.seat!==data.seat)return fatal('invalid');
        if(data.role!=='waiting'&&(data.view?.mode!==s.mode||!['waiting','play','result','finish','observe'].includes(data.view?.phase)))return fatal('invalid');
      }else if(observer){
        if(!['spectator','waiting'].includes(data.role)||
          (data.role==='spectator'&&!rules.validPublic(data.view)))return fatal('invalid');
      }else if(data.role!=='player'||s.seat!==data.seat||data.view&&!rules.validView(data.view,s.seat)){
        return fatal('invalid');
      }
      if(!s.started){
        s.started=true;
        if(Number.isSafeInteger(data.until))s.until=s.peer?Math.min(s.until,data.until):data.until;
        // 入座后不再保存申请时填写的昵称。
        delete s.label;persist();
      }
      networkOK=true;connected=true;watching=data.role==='spectator';currentView=data.view;
      status();
      events.presence?.(data.seats);
      if(data.role!=='waiting')events.chat?.(data.messages||[],data.viewer,data.mail,data.view);
      const meta={role:data.role,people:data.people||[],open:data.open,count:data.count||0};
      const metaJSON=JSON.stringify(meta);
      if(metaJSON!==lastPublic){lastPublic=metaJSON;events.audience(meta)}
      const viewJSON=JSON.stringify([data.role,data.view]);
      if(force||viewJSON!==oldView){
        oldView=viewJSON;
        if(observer)events.watch(data.view||null);
        else events.data(data.view||null);
      }
      since=Number.isInteger(data.rev)?data.rev:-1;
    }
    function schedule(delay){
      clearTimeout(timer);
      if(active&&!leaving)timer=setTimeout(pump,delay);
    }
    async function pump(){
      if(!active||!initial||busy||leaving)return;
      if(s.until<=Date.now())return fatal('expired');
      if((document.hidden||leftScreen)&&!job&&s.started){schedule(12000);return}
      if(!navigator.onLine&&!manual){networkOK=false;notice('offline');schedule(4000);return}
      manual=false;
      busy=true;dirty=false;
      const num=++seq;
      const task=job||(!s.started?initial:{op:'sync',since});
      ctl=new AbortController();
      let delay=1650;
      try{
        const data=await request(task,ctl);
        if(!active||num!==seq)return;
        if(task===job){job=queuedMove;queuedMove=null}
        failures=0;hostPaused=false;
        if(data.error){
          // 房主发出了链接，但建房请求可能仍在路上。只为尚未入座的访客短暂等候。
          if(data.error==='closed'&&!s.started&&['join','apply'].includes(task.op)){
            waitingSince||=Date.now();
            if(Date.now()-waitingSince<45000){notice('early');delay=2200;return}
            return fatal('notReady');
          }
          if(s.started&&['illegal','gone','watchFull','slow','chatInvalid'].includes(data.error)){
            if(task.op==='chat')events.sent?.(data.error);
            else{events.warning(data.error);oldView='';lastPublic='';since=-1}
            delay=50;return;
          }
          return fatal(data.error);
        }
        use(data,task.op==='move');
        if(task.op==='chat')events.sent?.();
        if(currentView?.phase==='done')delay=2400;
        else if(currentView?.active&&currentView.phase!=='meet')delay=2300;
        else if(watching)delay=1850;
        // 临时房在变化时主动通知。访客低频补同步，用于发现掉线或补回丢失的通知。
        if(s.peer)delay=s.seat===0?1200:3800;
      }catch{
        if(!active||num!==seq)return;
        networkOK=false;failures++;
        notice(lostState());
        delay=Math.min(8500,900*2**Math.min(failures-1,4));
      }finally{
        if(active&&num===seq){
          busy=false;ctl=null;
          schedule(job&&job!==task||dirty?0:delay);
        }
      }
    }
    function wake(force){
      if(!active||!initial||leaving)return;
      if(force===true)manual=true;
      if(!navigator.onLine){networkOK=false;notice('offline')}
      if(document.hidden){away();return}
      leftScreen=false;
      if(busy&&!job&&(s.started||manual)){seq++;ctl?.abort();busy=false}
      if(!busy)schedule(0);
    }
    function enqueue(data){
      if(!active||!s.started||!networkOK||leaving||observer&&(!watching||data.op!=='chat'))return false;
      // 互动回包比手指慢时，不丢掉紧接着的那次出牌，也不重复提交。
      if(job){
        if(job.op!=='chat'||queuedMove||data.op!=='move')return false;
        queuedMove=data;return true;
      }
      if(busy){seq++;ctl?.abort();busy=false}
      job=data;schedule(0);return true;
    }
    async function start(){
      if(!available())return fatal('unsupported');
      notice('connecting');
      if(navigator.locks){
        const acquired=await new Promise((resolve,reject)=>{
          navigator.locks.request(prefix+s.id,{ifAvailable:true},lock=>{
            if(!lock||!active){resolve(false);return}
            return new Promise(release=>{lockRelease=release;resolve(true)});
          }).catch(reject);
        });
        if(!acquired)return fatal('busy');
      }
      if(!active)return;
      persist();
      if(s.peer){
        if(!TemporaryRoom.available())return fatal('unsupported');
        transport=await TemporaryRoom.open(s,{
          persist,routes:(lines,primary)=>{if(active)events.routes?.(lines,primary)},
          refresh(){if(busy)dirty=true;else schedule(0)},
          disconnected(){networkOK=false;notice(lostState());if(!busy)schedule(500)},
          paused(){hostPaused=true;networkOK=false;notice(lostState());if(!busy)schedule(1800)},
          ended(){if(!leaving)fatal('closed')}
        });
        if(!active){transport.close();return}
      }
      if(!observer){
        if(s.version===2)key=await crypto.subtle.importKey('raw',decode(s.secret),'AES-GCM',false,['encrypt','decrypt']);
        // 服务仅收到入场凭证，问答解密密钥留在两个玩家的浏览器。
        const access=encode(await crypto.subtle.digest('SHA-256',purpose('play/'+s.secret)));
        initial=s.seat===0?{op:'create',access,cfg:s.cfg}:{op:'join',access};
      }else initial={op:'apply',label:s.label||''};
      if(!active)return;
      window.addEventListener('offline',wake);window.addEventListener('online',wake);
      window.addEventListener('pageshow',wake);document.addEventListener('visibilitychange',wake);
      pump();
    }
    async function leave(){
      if(!active||leaving)return false;
      leaving=true;seq++;clearTimeout(timer);ctl?.abort();busy=false;
      try{
        if(!navigator.onLine&&!(s.peer&&s.seat===0))throw Error('offline');
        const result=await request({op:'leave'},new AbortController(),8500);
        if(result.role!=='left'&&!['closed','unauthorized'].includes(result.error))throw Error('pending');
      }catch{
        // 服务器没有确认关闭时仍保留席位，允许原浏览器重试或刷新。
        if(s.started){
          leaving=false;networkOK=false;notice(lostState());
          events.warning('disconnect');schedule(1000);return false;
        }
      }
      forget(s.id);stop();return true;
    }
    start().catch(()=>fatal('network'));
    return {submit:move=>enqueue({op:'move',move}),manage:enqueue,leave,stop,retry:()=>wake(true),away,pause:()=>leaveScreen('offline'),read,write,
      chat:(text,stamp,to)=>enqueue({op:'chat',text,stamp,to,nonce:encode(random(16))}),
      get persistent(){return persistent},get connected(){return connected}};
  }
  return {available,load,save,forget,invite,watchInvite,invitation,create,join,watch,connect,spectator,definition};
})();
