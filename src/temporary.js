// 临时房只连接公共 MQTT 中转。房主运行同一套裁定，访客只接收自己有权看到的视图。
const TemporaryRoom=(()=>{
  'use strict';
  const {pair,shared,isPub,relay,library}=LegacyHeartChannel;
  const encoder=new TextEncoder(),decoder=new TextDecoder();
  const random=n=>crypto.getRandomValues(new Uint8Array(n));
  const encode=bytes=>{
    let raw='';
    for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
    return btoa(raw).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  };
  const decode=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
  const nonce=()=>encode(random(16));
  const available=()=>!!window.WebSocket&&!!crypto.subtle;
  const fail=()=>Error('临时房尚未连接');
  const maxRequest=4096,maxAnswer=512*1024;
  async function create(){
    if(!available())throw fail();
    const {pub,own}=await pair();
    return {peer:pub,own};
  }
  function invite(s,watch=false){
    const head=watch?'watch=4.'+(s.mode||'heart'):s.mode?'play=4.'+s.mode:'heart=4';
    return location.origin+location.pathname+'?room=4#'+head+'.'+s.id+'.'+s.peer+(watch?'':'.'+s.secret);
  }
  function invitation(fields,valid,isMode){
    const [type,...parts]=fields,watchOnly=type==='watch=4';
    if(!watchOnly&&type!=='heart=4'&&type!=='play=4')return null;
    const game=type==='heart=4'?'heart':parts.shift();
    const [id,peer,secret]=parts;
    if(parts.length!==(watchOnly?2:3)||!valid(id,22)||!isPub(peer)||!watchOnly&&!valid(secret,43))return null;
    if(game==='heart'?type==='play=4':!isMode(game))return null;
    return {id,peer,...(game==='heart'?{version:2}:{version:3,mode:game}),...(watchOnly?{watchOnly}:{secret})};
  }

  // 主题只含随机房号与公钥的摘要。每位来客使用独立密钥，方向、房间和收件人绑定到认证数据。
  async function seal(key,topic,data){
    const iv=random(12);
    const raw=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(topic)},key,encoder.encode(JSON.stringify(data)));
    const body=new Uint8Array(12+raw.byteLength);
    body.set(iv);body.set(new Uint8Array(raw),12);
    return encode(body);
  }
  async function read(key,topic,body){
    const bytes=decode(body);
    const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.subarray(0,12),additionalData:encoder.encode(topic)},key,bytes.subarray(12));
    return JSON.parse(decoder.decode(raw));
  }

  // 仅房主在原浏览器保存一张临时牌桌，重载时沿用版本和出牌步号。明确结束后删除。
  function localJudge(s,persist){
    const dispatch=createTemporaryJudge();
    const store={
      create(id,expires,data){
        if(s.desk||s.started)return false;
        s.desk={id,expires,data,rev:0};persist();return true;
      },
      read(id,at){return s.desk?.id===id&&s.desk.expires>at?s.desk:null},
      update(id,rev,data){
        if(s.desk?.id!==id||s.desk.rev!==rev)return false;
        s.desk={...s.desk,rev:rev+1,data};persist();return true;
      },
      remove(id,rev){
        if(s.desk?.id!==id||s.desk.rev!==rev)return false;
        delete s.desk;persist();return true;
      }
    };
    let queue=Promise.resolve();
    return m=>{
      const next=queue.then(()=>dispatch(m,store,Date.now()));
      queue=next.catch(()=>{});
      return next;
    };
  }

  async function open(s,{persist,refresh,disconnected,ended,paused,routes}){
    if(!available()||!isPub(s.peer))throw fail();
    const host=s.seat===0;
    const {pub,own}=host?{pub:s.peer,own:s.own}:await pair();
    const privateKey=await crypto.subtle.importKey('jwk',own,{name:'ECDH',namedCurve:'P-256'},false,['deriveKey']);
    const guestKey=host?null:await shared(privateKey,s.peer);
    const dispatch=host?localJudge(s,persist):null;
    const digest=await crypto.subtle.digest('SHA-256',encoder.encode(['councils',4,s.mode||'heart',s.id,s.peer].join('/')));
    const topic='councils/v4/'+encode(new Uint8Array(digest))+'/';
    const upstream=topic+'in',reply=key=>topic+'out/'+key,listen=host?upstream:reply(pub);
    const peers=new Map();
    let closed=false,closing=false,pending,challenge='',serial=0;
    let inflight=0,lastRev=-1,lastRefresh=0,refreshTimer;
    function nudge(){
      if(closed||closing||refreshTimer)return;
      refreshTimer=setTimeout(()=>{
        refreshTimer=null;lastRefresh=Date.now();refresh();
      },Math.max(30,250-(Date.now()-lastRefresh)));
    }
    // 房主在两处只监听自己的随机主题，来宾优先使用一条线路。失败时用相同请求序号改走另一路。
    const lines=[relay,'wss://test.mosquitto.org:8081/mqtt'].map((url,i)=>({i,url,errors:0,after:0}));
    const live=line=>!!line?.ready&&!!line.client?.connected;
    const online=()=>lines.some(live);
    let preferred=0;
    function report(){
      if(!closed&&!closing)routes?.(lines.map(l=>live(l)?'up':l.client?'trying':l.errors?'down':'idle'),preferred);
    }
    function channel(i=preferred){
      return live(lines[i])?lines[i]:lines.find(live);
    }
    function send(to,value,i){
      if(!closed)channel(i)?.client.publish(to,value,{retain:false,qos:0});
    }
    // 主动解散时等待中转确认最后一条消息再断开，避免手机关闭连接时丢掉退出回执。
    async function finalSend(to,value,i){
      const line=channel(i);
      if(closed||!line)return;
      await new Promise(resolve=>{
        const timer=setTimeout(resolve,2400);
        line.client.publish(to,value,{retain:false,qos:1},()=>{clearTimeout(timer);resolve()});
      });
    }
    function rejectPending(){
      if(pending)pending.finish(null);
    }
    function close(){
      if(closed)return;
      closed=true;clearTimeout(refreshTimer);
      rejectPending();peers.clear();
      for(const line of lines)line.drop?.(true);
    }
    async function dial(line){
      if(closed||closing)throw fail();
      if(live(line))return line.i;
      if(line.connecting)return line.connecting;
      if(line.client)line.drop(true);
      const openLine=async()=>{
        const mqtt=await library();
        if(closed||closing)throw fail();
        return new Promise((resolve,reject)=>{
          const c=line.client=mqtt.connect(line.url,{
            clientId:'t4'+encode(random(12)),protocolVersion:4,clean:true,connectTimeout:7800,
            keepalive:22,reconnectPeriod:0,resubscribe:false,queueQoSZero:false
          });
          report();
          const timer=setTimeout(drop,9600);
          function drop(quiet=false){
            if(line.client!==c)return;
            clearTimeout(timer);
            const wasReady=line.ready;
            line.ready=false;line.client=null;line.drop=null;
            if(!quiet){
              line.errors++;
              line.after=Date.now()+Math.min(90000,3000*2**Math.min(line.errors,5));
            }
            c.end(true);reject(fail());report();
            if(wasReady&&!quiet&&!closed&&!closing&&!online()){
              rejectPending();disconnected();
            }
          }
          line.drop=drop;
          c.on('error',()=>drop());c.on('close',()=>drop());
          c.on('connect',()=>{
            if(closed||line.client!==c)return;
            c.subscribe(listen,{qos:1},(err,granted)=>{
              if(closed||line.client!==c)return;
              if(err||![0,1].includes(granted?.[0]?.qos))return drop();
              clearTimeout(timer);line.ready=true;line.errors=0;line.after=0;report();resolve(line.i);
            });
          });
          c.on('message',(name,raw,packet)=>{
            if(line.client!==c||!line.ready||closed||closing||name!==listen||packet?.retain||
              !raw.length||raw.length>(host?8192:maxAnswer)||inflight>=24)return;
            inflight++;
            const text=decoder.decode(raw);
            (host?receiveRequest(text,line.i):receiveAnswer(text,line.i)).catch(()=>{}).finally(()=>inflight--);
          });
        });
      };
      line.connecting=openLine().finally(()=>{line.connecting=null});
      return line.connecting;
    }
    function select(i){
      if(!live(lines[i]))return;
      preferred=i;
      lines[1-i].drop?.(true);
      report();
    }
    async function ensure(){
      if(closed||closing)throw fail();
      if(host){
        if(online()){
          for(const line of lines)if(!live(line)&&line.after<=Date.now())dial(line).catch(()=>{});
        }else await Promise.any(lines.map(dial));
      }else if(!online()){
        // 首条线路连接慢时让备用线路也开始握手，拿到房主的有效回信才选定线路。
        let timer;
        const first=dial(lines[preferred]),backup=lines[1-preferred];
        const second=new Promise((resolve,reject)=>{
          let started=false;
          function start(){
            if(started||closed||closing)return reject(fail());
            started=true;clearTimeout(timer);dial(backup).then(resolve,reject);
          }
          timer=setTimeout(start,2800);
          first.catch(()=>{if(!started)start()});
        });
        try{preferred=await Promise.any([first,second])}finally{clearTimeout(timer)}
      }
    }
    // 连接内单调序号只接受一次。房主重载或清理旧连接后，先重新完成随机挑战再受理操作。
    async function peerFor(key){
      const old=peers.get(key);
      if(old)return old;
      const secret=await shared(privateKey,key);
      if(peers.has(key))return peers.get(key);
      if(peers.size>=48){
        const idle=[...peers.values()].sort((a,b)=>a.seen-b.seen).find(p=>!p.busy&&(!p.member||Date.now()-p.seen>60000));
        if(!idle)return null;
        peers.delete(idle.pub);
      }
      const p={pub:key,secret,challenge:nonce(),serial:0,seen:0,member:false};
      peers.set(key,p);return p;
    }
    async function tell(p,body,line=p.line){
      const to=reply(p.pub);
      const cipher=await seal(p.secret,to,body);
      if(body.ended||body.paused)await finalSend(to,cipher,line);
      else send(to,cipher,line);
    }
    // 刷新后，来宾可能还没发出新心跳。单独记住近期的回信地址，只用于暂离和结束通知。
    // 回信标识不参与新连接的请求验证，旧操作包不能在恢复的牌桌上重放。
    function remember(p){
      if(closing||closed)return;
      const now=Date.now(),all=s.contacts||[],prev=all.find(x=>x.pub===p.pub);
      if(p.member&&prev?.tag===p.challenge&&prev.line===p.line&&now-prev.at<15000)return;
      if(!p.member&&!prev)return;
      const recent=all.filter(x=>x.pub!==p.pub&&now-x.at<180000);
      if(p.member)recent.push({pub:p.pub,tag:p.challenge,line:p.line,at:now});
      s.contacts=recent.slice(-40);persist();
    }
    async function notifyMembers(kind,except){
      const targets=(s.contacts||[]).filter(x=>x.pub!==except?.pub&&isPub(x.pub)&&Date.now()-x.at<180000);
      // 首条线路一旦就绪即可恢复牌桌。若其他来宾使用的线路仍在握手，短暂等它接通。
      const needed=lines.filter(l=>!live(l)&&l.connecting&&targets.some(x=>x.line===l.i));
      if(needed.length){
        let timer;
        await Promise.race([Promise.allSettled(needed.map(l=>l.connecting)),
          new Promise(resolve=>{timer=setTimeout(resolve,4500)})]);
        clearTimeout(timer);
      }
      await Promise.allSettled(targets.map(async x=>{
        const secret=peers.get(x.pub)?.secret||await shared(privateKey,x.pub);
        const to=reply(x.pub);
        const body=await seal(secret,to,{[kind]:x.tag,...(kind==='ended'?{closedRoom:s.id}:{})});
        // 最后一帧不再有下一次心跳补发，覆盖来宾在此期间换线的情况。
        await Promise.all(lines.filter(live).map(l=>finalSend(to,body,l.i)));
      }));
    }
    async function broadcast(kind,except){
      if(kind!=='change')return notifyMembers(kind,except);
      const list=[...peers.values()].filter(p=>p!==except&&p.member&&Date.now()-p.seen<120000);
      await Promise.allSettled(list.map(p=>tell(p,{[kind]:p.challenge,rev:lastRev})));
    }
    async function judge(data,sender){
      const result=await dispatch(data);
      if(closed)return result;
      if(result.role==='left'&&!s.desk){
        closing=true;
        await broadcast('ended',sender);
      }else if(Number.isSafeInteger(result.rev)&&result.rev>lastRev){
        lastRev=result.rev;
        if(sender)nudge();
        broadcast('change',sender).catch(()=>{});
      }
      return result;
    }
    async function receiveRequest(text,line){
      if(text[87]!=='.')return;
      const from=text.slice(0,87);
      if(!isPub(from)||from===pub)return;
      const p=await peerFor(from);
      if(!p)return;
      const msg=await read(p.secret,upstream+'/'+from,text.slice(88));
      if(!Number.isSafeInteger(msg?.seq)||msg.seq<=0||closed||closing||peers.get(from)!==p)return;
      if(msg.challenge!==p.challenge)return tell(p,{seq:msg.seq,challenge:p.challenge},line);
      if(msg.seq<p.serial||p.busy)return;
      if(msg.seq===p.serial){
        if(p.answer)send(reply(from),p.answer,line);
        return;
      }
      const m=msg.request;
      if(!m||m.id!==s.id||m.op==='create'||m.token===s.token||JSON.stringify(m).length>maxRequest)return;
      p.line=line;p.serial=msg.seq;p.seen=Date.now();p.busy=true;p.answer=null;
      try{
        const result=await judge(m,p);
        if(closed)return;
        if(!result.error)p.member=result.role!=='left';
        else if(['denied','removed','unauthorized','disabled','closed'].includes(result.error))p.member=false;
        remember(p);
        p.answer=await seal(p.secret,reply(from),{seq:msg.seq,challenge:p.challenge,result});
        if(closing){
          await finalSend(reply(from),p.answer,line);
          ended();
        }else send(reply(from),p.answer,line);
      }finally{p.busy=false}
    }
    async function receiveAnswer(text,line){
      const msg=await read(guestKey,listen,text);
      if(closed||!msg)return;
      if(msg.closedRoom===s.id||challenge&&msg.ended===challenge)return ended();
      if(challenge&&msg.paused===challenge){rejectPending();paused?.();return}
      if(challenge&&msg.change===challenge&&Number.isSafeInteger(msg.rev)&&msg.rev>lastRev){
        lastRev=msg.rev;nudge();return;
      }
      if(!pending||msg.seq!==pending.seq||typeof msg.challenge!=='string'||msg.challenge.length!==22)return;
      if(msg.result&&msg.challenge!==challenge)return;
      select(line);pending.finish(msg);
    }
    async function exchange(request,signal){
      const seq=++serial;
      const cipher=await seal(guestKey,upstream+'/'+pub,{seq,challenge,request:challenge?request:undefined});
      if(signal.aborted||!online()||closed)throw fail();
      return new Promise((resolve,reject)=>{
        rejectPending();
        let retry;
        const finish=msg=>{
          if(pending?.seq!==seq)return;
          clearTimeout(retry);signal.removeEventListener('abort',cancel);pending=null;
          if(msg)resolve(msg);else reject(fail());
        };
        const cancel=()=>finish(null);
        pending={seq,finish};signal.addEventListener('abort',cancel,{once:true});
        let count=0;
        function publish(){
          if(signal.aborted||closed||!online())return cancel();
          const body=pub+'.'+cipher;
          send(upstream,body);
          if(count===1){
            const other=lines[1-preferred];
            dial(other).then(i=>{
              if(pending?.seq===seq&&!signal.aborted)send(upstream,body,i);
              else if(preferred!==i)other.drop?.(true);
            }).catch(()=>{});
          }else if(count>1&&live(lines[1-preferred]))send(upstream,body,1-preferred);
          if(++count<4)retry=setTimeout(publish,1800*count);
        }
        publish();
      });
    }
    async function request(data,signal){
      if(closed||closing)throw fail();
      if(host&&data.op==='leave')return judge(data);
      await ensure();
      if(signal.aborted||closed||!online())throw fail();
      if(host)return judge(data);
      for(let tries=0;tries<3;tries++){
        const msg=await exchange(data,signal);
        challenge=msg.challenge;
        if(msg.result){
          if(Number.isSafeInteger(msg.result.rev))lastRev=Math.max(lastRev,msg.result.rev);
          return msg.result;
        }
      }
      throw fail();
    }
    async function presence(data){
      if(closed||closing||!online())return;
      const pause=data.presence==='offline';
      try{
        if(host){
          if(pause){closing=true;await broadcast('paused')}
          else await judge(data);
          return;
        }
        if(!challenge||pending&&!pause)return;
        const seq=++serial;
        const body=pub+'.'+await seal(guestKey,upstream+'/'+pub,{seq,challenge,request:data});
        if(pause)await finalSend(upstream,body);
        else send(upstream,body);
      }catch{/* 切到后台时浏览器可能立刻挂起连接，仍可用原席位恢复。 */}
    }
    return {request,presence,close};
  }
  return {available,create,invite,invitation,open,isPub};
})();
