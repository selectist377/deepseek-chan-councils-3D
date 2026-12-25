// 网页专用。公共中转仅转发密文，房主本机运行原有裁定，另一端只接收自己的视图。
const LegacyHeartChannel=(()=>{
  'use strict';
  const engine=createHeartTable(make,MODES.heart);
  const relay='wss://broker.emqx.io:8084/mqtt';
  const prefix='councils.heart.r1.';
  const lifetime=2*60*60*1000;
  const ec={name:'ECDH',namedCurve:'P-256'};
  const aes={name:'AES-GCM',length:256};
  const encoder=new TextEncoder(),decoder=new TextDecoder();
  const random=n=>crypto.getRandomValues(new Uint8Array(n));
  const encode=data=>btoa(String.fromCharCode(...new Uint8Array(data))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  const decode=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
  const isPub=k=>typeof k==='string'&&/^B[A-Za-z0-9_-]{86}$/.test(k);
  const isID=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{22}$/.test(s);
  const available=()=>!!window.isSecureContext&&!!globalThis.crypto?.subtle&&!!window.WebSocket;
  function invite(session){
    return location.origin+location.pathname+'#heart=1.'+session.id+'.'+session.host;
  }
  function invitation(hash){
    const parts=hash.slice(1).split('.');
    if(parts.length!==3||parts[0]!=='heart=1'||!isID(parts[1])||!isPub(parts[2]))return null;
    return {id:parts[1],host:parts[2]};
  }
  async function pair(){
    const keys=await crypto.subtle.generateKey(ec,true,['deriveKey']);
    return {pub:encode(await crypto.subtle.exportKey('raw',keys.publicKey)),
      own:await crypto.subtle.exportKey('jwk',keys.privateKey)};
  }
  async function shared(secret,pub){
    if(!isPub(pub))throw Error('邀请信息无效');
    const publicKey=await crypto.subtle.importKey('raw',decode(pub),ec,false,[]);
    return crypto.subtle.deriveKey({name:'ECDH',public:publicKey},secret,aes,false,['encrypt','decrypt']);
  }
  async function seal(key,label,plain){
    const iv=random(12);
    const raw=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(label)},key,encoder.encode(plain));
    return encode(new Uint8Array([...iv,...new Uint8Array(raw)]));
  }
  async function unseal(key,label,body){
    if(typeof body!=='string'||body.length<38||body.length>12500)throw Error('无效消息');
    const data=decode(body);
    return decoder.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:data.slice(0,12),additionalData:encoder.encode(label)},key,data.slice(12)));
  }
  // 仅按随机房间标识保存临时恢复凭据，不进入游戏存档或导出包。
  const cache=new Map();
  function forget(id){
    if(!isID(id))return;
    cache.delete(id);
    try{
      localStorage.removeItem(prefix+id);
      if(localStorage.getItem(prefix+'last')===id)localStorage.removeItem(prefix+'last');
    }catch{}
  }
  function load(id){
    try{
      id=id||localStorage.getItem(prefix+'last');
      if(!isID(id))return null;
      const raw=localStorage.getItem(prefix+id);
      const s=raw?JSON.parse(raw):cache.get(id);
      if(s&&s.id===id&&s.until>Date.now()&&isPub(s.host)&&isPub(s.pub)&&s.own)return s;
      forget(id);
    }catch{return cache.get(id)||null}
    return null;
  }
  function clean(){
    try{
      for(const key of Object.keys(localStorage)){
        if(key.startsWith(prefix)&&isID(key.slice(prefix.length)))load(key.slice(prefix.length));
      }
    }catch{}
  }
  function persist(s){
    cache.set(s.id,s);
    try{
      localStorage.setItem(prefix+s.id,JSON.stringify(s));localStorage.setItem(prefix+'last',s.id);
      return true;
    }catch{return false}
  }
  async function create(cfg){
    const {pub,own}=await pair();
    return {id:encode(random(16)),host:pub,pub,own,seat:0,cfg,until:Date.now()+lifetime,
      guest:null,table:null,rev:0};
  }
  async function join(info){
    const prev=load(info.id);
    if(prev){if(prev.host!==info.host)throw Error('房间标识不匹配');return prev}
    const {pub,own}=await pair();
    return {...info,pub,own,seat:1,until:Date.now()+lifetime};
  }
  let loading;
  function library(){
    if(window.mqtt?.connect)return Promise.resolve(window.mqtt);
    if(!loading)loading=new Promise((resolve,reject)=>{
      const el=document.createElement('script');
      el.src='vendor/mqtt-5.18.0.min.js';
      el.integrity='sha384-fPaUMi3iVOFDLUr6NLsuH7txZoGCxmmPYGMA00IgHv50R98C91hlsgiFF7MR08iR';
      // 静态资源请求也可能超时。清掉未完成的加载，让房间原地重试，不一直卡在准备中。
      const timer=setTimeout(failed,10000);
      function failed(){
        clearTimeout(timer);el.onerror=el.onload=null;
        el.remove();loading=null;reject(Error('加载失败'));
      }
      el.onload=()=>{
        clearTimeout(timer);
        if(window.mqtt?.connect)resolve(window.mqtt);
        else failed();
      };
      el.onerror=failed;
      document.head.appendChild(el);
    });
    return loading;
  }
  function connect(session,events){
    const s=session,isHost=s.seat===0;
    let key,privateKey,channel,client,lockRelease,alive=true,subscribed=false,ever=false;
    let lastSeen=0,lastSend=0,revision=-1,retryTimer,clock,attempt=0,pending=null,requestID='';
    let chain=Promise.resolve(),receiving=0,ready=false,ending=false,localReady=true;
    const tab=encode(random(12));
    const scope=purpose=>'councils/1/'+s.id+'/'+purpose;
    const current=()=>alive&&s.until>Date.now();
    const notify=value=>{if(alive)events.status(value)};
    const update=state=>{if(alive)events.data(state)};
    const stopped=()=>{if(!current()){if(alive)fatal('expired');return true}return false};
    function remember(){
      if(!persist(s))localReady=false;
    }
    function teardown(){
      if(!alive)return;
      alive=false;clearInterval(clock);clearTimeout(retryTimer);
      client?.end(true);client=null;
      lockRelease?.();
      window.removeEventListener('online',awaken);
      window.removeEventListener('offline',offline);
      window.removeEventListener('pageshow',awaken);
      document.removeEventListener('visibilitychange',resume);
    }
    function fatal(code){
      if(!alive)return;
      teardown();
      if(['expired','full','closed','invalid'].includes(code))forget(s.id);
      events.error(code);
    }
    function publish(payload){
      if(!subscribed||!client?.connected||!alive)return false;
      client.publish(channel+(isHost?'guest':'host'),payload,{qos:0,retain:false});
      return true;
    }
    async function emit(data,k=key){
      if(!alive||!subscribed||!k)return;
      const encrypted=await seal(k,scope(isHost?'host':'guest'),JSON.stringify(data));
      publish(isHost?encrypted:s.pub+'.'+encrypted);
    }
    async function signal(){
      if(isHost||!subscribed||ending||stopped())return;
      lastSend=Date.now();
      await emit({type:'sync',tab,rev:revision,move:pending});
    }
    async function sendView(force=false){
      if(!isHost||!s.table||!subscribed||!requestID||ending||stopped())return;
      await emit({type:'state',tab:requestID,rev:s.rev,until:s.until,
        view:force?engine.project(s.table,1):null});
    }
    function showHost(){
      if(s.table)update(engine.project(s.table,0));
      else if(subscribed)update(null);
    }
    function commit(seat,move){
      if(!s.table||!engine.move(s.table,seat,move))return false;
      s.rev++;remember();showHost();return true;
    }
    function seen(){
      lastSeen=Date.now();ever=true;notify('connected');
    }
    async function receive(text){
      if(stopped()||ending)return;
      if(isHost){
        if(text[87]!=='.')return;
        const guest=text.slice(0,87);
        if(!isPub(guest))return;
        const k=s.guest===guest&&key?key:await shared(privateKey,guest);
        const msg=JSON.parse(await unseal(k,scope('guest'),text.slice(88)));
        if(!current()||ending||!msg||typeof msg.tab!=='string'||!/^[\w-]{16}$/.test(msg.tab))return;
        if(s.guest&&s.guest!==guest){await emit({type:'full',tab:msg.tab},k);return}
        if(msg.type==='leave'){if(s.guest===guest)fatal('closed');return}
        if(msg.type!=='sync'||!Number.isInteger(msg.rev))return;
        requestID=msg.tab;
        if(!s.guest){
          key=k;s.guest=guest;s.table=engine.start(s.cfg);s.rev=1;remember();showHost();
        }
        seen();
        if(msg.move)commit(1,msg.move);
        await sendView(msg.rev!==s.rev||!!msg.move);
      }else{
        const msg=JSON.parse(await unseal(key,scope('host'),text));
        if(!current()||ending||!msg||msg.tab!==tab)return;
        if(msg.type==='full'||msg.type==='closed'){fatal(msg.type);return}
        if(msg.type!=='state'||!Number.isSafeInteger(msg.rev)||msg.rev<revision)return;
        seen();
        if(!msg.view)return;
        if(!engine.validView(msg.view,1)){fatal('invalid');return}
        if(Number.isSafeInteger(msg.until)&&msg.until<s.until){s.until=msg.until;remember()}
        if(pending&&(pending.stage!==msg.view.stage||pending.step!==msg.view.step))pending=null;
        if(msg.rev>revision){revision=msg.rev;update(msg.view)}
      }
    }
    function packet(raw){
      if(raw.length<38||raw.length>13000||receiving>14||!alive||ending)return;
      receiving++;
      // 同一房主串行处理入座与操作，避免两个标签同时抢到第二席。
      chain=chain.then(()=>receive(raw.toString())).catch(()=>{}).finally(()=>{receiving--});
    }
    function status(){
      if(!alive||ending)return;
      if(!navigator.onLine)notify('offline');
      else if(!subscribed)notify(attempt>0||ever?'reconnecting':'connecting');
      else if(isHost&&!s.guest)notify('waiting');
      else if(lastSeen&&Date.now()-lastSeen<21000)notify('connected');
      else notify(ever||s.table?'lost':'finding');
    }
    function tick(){
      if(stopped()||ending)return;
      status();
      if(subscribed&&!isHost&&Date.now()-lastSend>(pending?2400:ever?7200:2900))signal().catch(()=>{});
    }
    function redial(){
      if(!current()||ending||!ready)return;
      clearTimeout(retryTimer);
      const prior=client;
      client=null;subscribed=false;lastSeen=0;
      prior?.end(true);
      if(navigator.onLine===false){status();return}
      status();
      const c=client=window.mqtt.connect(relay,{
        clientId:'qn'+encode(random(12)),protocolVersion:4,clean:true,connectTimeout:12500,
        keepalive:18,resubscribe:false,reconnectPeriod:0,queueQoSZero:false
      });
      const backoff=()=>{
        if(!alive||client!==c||ending)return;
        client=null;subscribed=false;attempt++;
        c.end(true);status();
        clearTimeout(retryTimer);
        retryTimer=setTimeout(redial,Math.min(12000,900*2**Math.min(attempt,4)));
      };
      c.on('connect',()=>{
        if(!alive||client!==c)return;
        c.subscribe(channel+(isHost?'host':'guest'),{qos:0},(error,granted)=>{
          if(!alive||client!==c)return;
          if(error||granted?.[0]?.qos===128){backoff();return}
          attempt=0;subscribed=true;status();
          if(isHost){showHost();sendView(true).catch(()=>{})}
          else signal().catch(()=>{});
        });
      });
      c.on('message',(topic,raw)=>{if(c===client&&subscribed&&topic===channel+(isHost?'host':'guest'))packet(raw)});
      c.on('close',backoff);c.on('error',backoff);
    }
    function awaken(){
      if(stopped()||ending||!ready)return;
      if(!subscribed||!client?.connected||Date.now()-lastSeen>21000&&lastSeen)redial();
      else if(isHost)sendView(true).catch(()=>{});
      else signal().catch(()=>{});
    }
    function offline(){if(ready)redial()}
    function resume(){if(!document.hidden)awaken()}
    async function begin(){
      if(stopped())return;
      if(navigator.locks){
        const granted=await new Promise((resolve,reject)=>{
          navigator.locks.request(prefix+s.id,{ifAvailable:true},lock=>{
            if(!lock||!alive){resolve(false);return}
            return new Promise(release=>{lockRelease=release;resolve(true)});
          }).catch(reject);
        });
        if(!granted){fatal('busy');return}
      }
      if(!current())return;
      remember();
      if(isHost&&s.table)showHost();
      notify('connecting');
      privateKey=await crypto.subtle.importKey('jwk',s.own,ec,false,['deriveKey']);
      if(!isHost||s.guest)key=await shared(privateKey,isHost?s.guest:s.host);
      channel='councils/qx1/'+encode(await crypto.subtle.digest('SHA-256',encoder.encode(s.id)))+'/';
      await library();
      if(stopped())return;
      ready=true;
      document.addEventListener('visibilitychange',resume);
      window.addEventListener('pageshow',awaken);
      window.addEventListener('online',awaken);window.addEventListener('offline',offline);
      clock=setInterval(tick,1000);redial();
    }
    async function submit(move){
      if(stopped()||ending||pending||!subscribed||!key)return false;
      if(isHost){
        if(!commit(0,move))return false;
        await sendView(true);
      }else{
        pending=move;
        try{await signal()}catch{pending=null;return false}
      }
      return true;
    }
    async function leave(){
      if(!alive||ending)return;
      ending=true;
      try{
        if(subscribed&&key){
          await emit(isHost?{type:'closed',tab:requestID}:{type:'leave',tab});
          await new Promise(resolve=>setTimeout(resolve,180));
        }
      }finally{forget(s.id);teardown()}
    }
    begin().catch(()=>fatal('network'));
    return {submit,leave,stop:teardown,retry:redial,
      get persistent(){return localReady},
      write:(text,purpose)=>seal(key,scope(purpose),text),
      read:(text,purpose)=>unseal(key,scope(purpose),text)};
  }
  clean();
  return {library,relay,pair,shared,isPub,available,invite,invitation,load,forget,create,join,connect};
})();
