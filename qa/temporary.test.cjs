'use strict';
// 内存中转只转发自己收到的字节。不连接公网，不打印房间私密数据。
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {randomBytes,createHash}=require('node:crypto');
const {EventEmitter}=require('node:events');
const {MODES,make}=require('../testkit.js');
const {authoritySource}=require('../tools/build-rooms.cjs');
const root=path.resolve(__dirname,'..'),read=name=>fs.readFileSync(path.join(root,name),'utf8');
const token=n=>randomBytes(n).toString('base64url');
const crypto=globalThis.crypto||require('node:crypto').webcrypto;
const delay=ms=>new Promise(done=>setTimeout(done,ms));
function broker(){
  const clients=new Set(),frames=[];
  const wire={frames,clients,drop:false,blocked:new Set()};
  wire.deliver=frame=>{
    for(const c of clients)if(c.connected&&c.url===frame.url&&c.subscription===frame.name){
      c.emit('message',frame.name,Buffer.from(frame.body),{retain:false});
    }
  };
  wire.connect=(url,options)=>{
    const c=new EventEmitter();
    assert.ok(url.startsWith('wss://')&&options.clean);
    c.url=url;clients.add(c);
    c.end=()=>{clients.delete(c);c.connected=false};
    c.subscribe=(name,opts,done)=>{c.subscription=name;queueMicrotask(()=>done(null,[{qos:opts.qos}]))};
    c.publish=(name,body,opts,ack)=>{
      assert.equal(opts.retain,false);
      const frame={url,name,body};
      frames.push(frame);
      if(wire.drop&&name.endsWith('/out/'+wire.drop))wire.drop=false;
      else queueMicrotask(()=>wire.deliver(frame));
      if(ack)queueMicrotask(()=>ack(null));
    };
    queueMicrotask(()=>{
      if(wire.blocked.has(url))c.emit('error',new Error('模拟某线路中断'));
      else{c.connected=true;c.emit('connect')}
    });
    return c;
  };
  return wire;
}
const code=['rooms/table.js','src/heart-channel.js','src/temporary.js','src/heart-service.js'].map(read).join('\n');
const judge=Function('crypto',authoritySource()+'\nreturn dispatchRoom;');
const api=Function('window','location','MODES','make','crypto','createTemporaryJudge','INN_GAMES','localStorage',code+'\nreturn {TemporaryRoom,HeartChannel};');
const mini={lamps:{},pairs:{},darts:{},tea:{}};
const home=new URL('https://example.invalid/game/');
async function run(){
  const wire=broker();
  const {TemporaryRoom:relay,HeartChannel:net}=api({mqtt:wire,WebSocket:true},home,MODES,make,crypto,()=>judge(crypto),mini,{});
  const rooms=[],sensitive=[],closed=new Set();
  const connect=async s=>{
    const channel=await relay.open(s,{persist(){},refresh(){},disconnected(){},ended:()=>closed.add(s)});
    rooms.push(channel);
    sensitive.push(s.token);
    return {
      close:()=>channel.close(),
      send:(op,fields={})=>channel.request({id:s.id,token:s.token,op,...fields},AbortSignal.timeout(6500))
    };
  };
  let count=0;
  try{
    for(const mode of [...Object.keys(MODES),...Object.keys(mini)]){
      const m=MODES[mode]||{solo:true,seats:1},humans=m.solo||m.max===1?1:mode==='guess'?9:mode==='harmony'?12:mode==='pursuit'?9:2;
      const cfg=mode==='heart'?{rounds:2,sea:'open',returned:'keep'}:
        {mode,humans,n:Math.max(m.seats,humans),rounds:m.rounds?1:0,cast:1,level:1,opt:{}};
      const owner=await net.create(cfg,true);
      const access=createHash('sha256').update('heart/2/'+owner.id+'/play/'+owner.secret).digest('base64url');
      const play=new URL(net.invite(owner)),watch=new URL(net.watchInvite(owner));
      const info=net.invitation(play.hash),see=net.invitation(watch.hash);
      assert.ok(info?.peer&&info.peer===owner.peer&&see?.peer===info.peer);
      assert.equal(info.mode,owner.mode);
      assert.ok(!watch.href.includes(owner.secret)&&see.watchOnly&&!see.secret);
      assert.ok(!net.invitation(watch.hash+'.'+owner.secret)&&!net.invitation(play.hash+'.'));
      assert.ok(!net.invitation(play.hash.slice(0,-1)));
      assert.ok(!net.invitation('#play=4.toString.'+[owner.id,owner.peer,owner.secret].join('.')));
      await assert.rejects(()=>net.join(see));
      sensitive.push(owner.id,owner.secret,owner.peer,owner.own.d,access);
      let host=await connect(owner);
      assert.equal((await host.send('create',{cfg,access})).role,'player');
      owner.started=true;
      const observer=await net.watch(see,'旁听席'),viewer=await connect(observer);
      assert.ok(!observer.secret&&!observer.own&&!observer.desk);
      const pending=await viewer.send('apply',{label:'旁听席'});
      assert.ok(pending.role==='waiting'&&!pending.view&&!pending.seats&&!pending.messages);
      assert.equal((await viewer.send('join',{access:token(32)})).error,'unauthorized');
      assert.equal((await viewer.send('chat',{nonce:token(16),text:'尚未入座'})).error,'unauthorized');
      const key=(await host.send('sync')).people[0].key;
      await host.send('review',{key,action:'allow'});
      const members=[];
      const guests=await Promise.all(Array.from({length:humans-1},async()=>{
        const s=await net.join(info),g=await connect(s);
        members.push(s);
        const reply=await g.send('join',{access});
        assert.ok(reply.seat>0&&reply.role==='player'&&!reply.people&&!s.desk&&!s.own);
        return g;
      }));
      const v=await viewer.send('sync');
      assert.equal(v.role,'spectator');
      assert.ok(!v.view.hand&&!v.view.prompts&&!v.view.notes&&!v.people);
      assert.equal((await viewer.send('move',{move:{}})).error,'unauthorized');
      assert.equal((await host.send('sync')).seats.join(','),Array(humans).fill('online').join(','));
      if(mode==='harmony'){
        const all=[host,...guests];
        const together=async a=>{
          const before=await Promise.all(all.map(p=>p.send('sync')));
          assert(before.every(r=>r.view.phase==='play'));
          await Promise.all(all.map(async(p,i)=>{
            const {match,step}=before[i].view;
            assert.ok(!(await p.send('move',{move:{a,v:'',match,step}})).error);
          }));
        };
        const text='合韵密信'+token(8);sensitive.push(text);
        await host.send('chat',{to:11,text,nonce:token(16)});
        const inbox=await Promise.all(guests.map(p=>p.send('sync')));
        assert.equal(inbox.find(m=>m.seat===11).mail[0].text,text);
        assert(inbox.filter(m=>m.seat!==11).every(m=>!m.mail.length));
        assert(!JSON.stringify(await viewer.send('sync')).includes(text));
        await together('seal');await together('pass');
        const end=(await viewer.send('sync')).view;
        assert.equal(end.over.headline,'全桌共同获胜');
        assert.equal((end.html.match(/hy-won/g)||[]).length,12);
      }
      if(mode==='heart'){
        const guest=guests[0],msg={nonce:token(16),text:'ONLY_PRIVATE_'+token(12)};
        sensitive.push(msg.text,msg.nonce);
        // 回执丢失时复用同一序号。原包重发、乱序及房主刷新后重放均不能重复推进。
        await guest.send('sync');
        const destination=wire.frames.filter(f=>f.name.endsWith('/in')).at(-1).body.slice(0,87);
        wire.drop=destination;
        const chat=await guest.send('chat',msg);
        assert.equal(wire.drop,false);
        assert.equal(chat.messages.filter(x=>x.text===msg.text).length,1);
        const attempts=wire.frames.filter(f=>f.name.endsWith('/in')&&f.body.startsWith(destination+'.'));
        const last=attempts.at(-1);
        assert.ok(last.body===attempts.at(-2).body,'丢失回执后应重发原请求');
        wire.deliver(last);wire.deliver({...last,body:last.body.slice(0,-9)+'invalid!!'});
        const hand=(await guest.send('sync')).view.hand;
        const snapshot=JSON.parse(JSON.stringify(owner));
        host.close();host=await connect(snapshot);
        await host.send('sync');
        wire.deliver(last);
        const recovered=await guest.send('sync');
        assert.deepEqual(recovered.view.hand,hand);
        assert.equal(recovered.messages.filter(x=>x.text===msg.text).length,1);
        assert.equal((await guest.send('sync',{since:recovered.rev})).unchanged,true);
        assert.equal((await guest.send('sync',{presence:'away'})).seats[1],'away');
        assert.equal((await guest.send('sync')).seats[1],'online');
      }
      assert.equal((await host.send('review',{key,action:'remove'})).count,0);
      assert.equal((await viewer.send('sync')).error,'removed');
      if(mode==='guess'||mode==='harmony'){
        // 大桌房主刷新后立即结束，来宾还没有发出刷新后的首次心跳。
        const recovered=JSON.parse(JSON.stringify(owner));
        host.close();host=await connect(recovered);
        await host.send('sync');
      }
      assert.equal((await host.send('leave')).role,'left');
      for(let i=0;i<50&&members.some(p=>!closed.has(p));i++)await delay(4);
      assert.ok(members.every(p=>closed.has(p)),mode+' 来宾没有收到结束通知');
      rooms.splice(0).forEach(x=>x.close());
      assert.equal(wire.clients.size,0);
      count++;
    }
    for(const {name,body} of wire.frames){
      assert.ok(!sensitive.some(x=>name.includes(x)||body.includes(x)),'私密字段出现在中转明文');
      assert.match(body,/^[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)?$/);
    }
    assert.ok(closed.size>0);
    console.log('临时房通过 · '+count+' 种玩法，含九人和十二人同桌，审批、丢包、重复消息、恢复和密文检查');
  }finally{rooms.forEach(c=>c.close())}
}
run().catch(e=>{console.error(e.message.slice(0,150),e.stack.split('\n').filter(l=>l.includes('temporary.test.cjs')).slice(0,2));process.exitCode=1});
