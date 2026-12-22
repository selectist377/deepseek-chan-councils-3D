'use strict';
// 用 Node 22.13+ 内置的 SQLite 运行与 D1 一致的预编译语句。生产 Worker 无本地依赖。
const {DatabaseSync}=require('node:sqlite');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {randomBytes}=require('node:crypto');
const {serviceSource}=require('../tools/build-rooms.cjs');
const id=n=>randomBytes(n).toString('base64url');
const origin='https://selectist377.github.io';
function database(){
  const db=new DatabaseSync(':memory:');
  db.exec(fs.readFileSync(path.resolve(__dirname,'../rooms/schema.sql'),'utf8'));
  const prepare=sql=>{
    const statement=db.prepare(sql);
    function bind(...values){
      return {first:async()=>statement.get(...values),run:async()=>({meta:statement.run(...values)})};
    }
    return {...bind(),bind};
  };
  return {db,env:{DB:{prepare}}};
}
const worker=async()=>(await import('data:text/javascript;base64,'+Buffer.from(serviceSource()).toString('base64'))).default;
async function run(){
  const {db,env}=database(),handler=await worker();
  try{
    const host=id(32),guest=id(32),stranger=id(32),viewer=id(32),viewer2=id(32),room=id(16),access=id(32);
    const send=async(token,op,params={},from=origin)=>{
      const request=new Request('https://example.invalid/room',{method:'POST',headers:{Origin:from},
        body:JSON.stringify({token,id:room,op,...params})});
      const res=await handler.fetch(request,env);
      assert.equal(res.headers.get('Cache-Control'),'no-store, private');
      assert.equal(res.headers.get('Access-Control-Allow-Origin'),origin);
      return res.json();
    };
    const poll=token=>send(token,'sync');
    const settings={access,cfg:{sea:'hidden',rounds:2,returned:'keep'}};
    assert.equal((await send(host,'ping')).ok,true);
    assert.equal((await send(host,'ping',{},'https://example.invalid')).error,'origin');
    assert.equal((await send(host,'create',settings)).role,'player');
    assert.equal((await send(host,'create',settings)).seat,0);
    assert.equal((await send(guest,'create',settings)).error,'unauthorized');
    assert.equal((await poll(viewer)).error,'unauthorized');
    assert.equal((await send(viewer,'join',{access:id(32)})).error,'unauthorized');
    assert.equal((await send(viewer,'apply',{label:'<invalid>'})).error,'label');
    const pending=await send(viewer,'apply',{label:'蓝鲸'});
    assert.equal(pending.role,'waiting');assert.equal(pending.view,undefined);
    assert.equal((await send(viewer,'move')).error,'unauthorized');
    const key=(await poll(host)).people[0].key;
    assert.equal((await send(viewer,'review',{action:'allow',key})).error,'unauthorized');
    await send(host,'review',{action:'allow',key});
    assert.deepEqual((await poll(viewer)).view,{phase:'waiting'});
    const join=await send(guest,'join',{access});
    assert.equal(join.seat,1);assert.equal(join.view.hand.length,4);
    assert.equal(join.people,undefined);
    assert.equal((await send(guest,'review',{key,action:'remove'})).error,'unauthorized');
    assert.equal((await send(stranger,'join',{access})).error,'full');
    assert.equal((await send(stranger,'apply',{label:'访客'})).role,'waiting');
    const k2=(await poll(host)).people[1].key;
    await send(host,'review',{key:k2,action:'deny'});
    assert.equal((await poll(stranger)).error,'denied');
    await send(viewer2,'apply',{label:'备选'});
    const k3=(await poll(host)).people[1].key;
    await send(host,'review',{key:k3,action:'allow'});
    assert.equal((await poll(viewer2)).count,2);
    assert.equal((await send(viewer2,'leave')).role,'left');
    assert.equal((await poll(viewer)).count,1);
    assert.equal((await poll(host)).seat,0);
    const checkWatch=async phase=>{
      const p=await poll(viewer);
      assert.equal(p.role,'spectator');assert.equal(p.view.phase,phase);
      const fields=['phase','match','round','rounds','red','score'];
      if(['result','done'].includes(phase))fields.push('cover');
      if(phase==='done')fields.push('winner');
      assert.deepEqual(Object.keys(p.view).sort(),fields.sort());
      const s=JSON.stringify(p);
      for(const forbidden of ['hand','answers','prompts','letters','lock','sealed','pile','steps','access',host,guest,access,'privatepayload']){
        assert.ok(!s.includes(forbidden),'观众收到了非公开字段');
      }
      return p.view;
    };
    const action=async(token,kind,fields={})=>{
      const {view}=await poll(token);
      return send(token,'move',{move:{stage:view.stage,step:view.step,kind,...fields}});
    };
    for(let round=1;round<=2;round++){
      await checkWatch('look');
      const a=round===1?host:guest,b=round===1?guest:host;
      const both=await Promise.all([action(b,'passQuestion'),action(a,'ask',{prompt:3,letter:'privatepayload'})]);
      assert.ok(both.every(p=>!p.error));
      await checkWatch('meet');
      await action(b,'answer',{letter:'privatepayload'});
      assert.ok((await poll(a)).view.answers.includes('privatepayload'));
      await checkWatch('meet');
      await Promise.all([action(a,'next'),action(b,'next')]);
      await checkWatch('exchange');
      assert.ok(!db.prepare('SELECT data FROM heart_rooms').get().data.includes('privatepayload'));
      assert.equal((await action(b,'passSwap')).error,'illegal');
      assert.equal((await poll(a)).view.sea,undefined);
      const src=(await poll(a)).view;
      const move={stage:src.stage,step:src.step,kind:'passSwap'};
      await Promise.all([send(a,'move',{move}),send(a,'move',{move})]);
      assert.equal((await poll(b)).view.active,true);
      await action(b,'passSwap');await checkWatch('commit');
      await action(a,'pledge',{give:[0,1]});await checkWatch('commit');
      await action(b,'pledge',{give:[1]});
      const final=await checkWatch(round===2?'done':'result');
      assert.deepEqual(final.cover,(await poll(a)).view.cover);
      if(round===1)await Promise.all([action(b,'next'),action(a,'next')]);
    }
    await send(host,'review',{key,action:'remove'});
    assert.equal((await poll(viewer)).error,'removed');
    const spectators=Array.from({length:8},()=>id(32));
    for(const person of spectators){
      assert.equal((await send(person,'apply')).role,'waiting');
    }
    assert.equal((await send(id(32),'apply')).error,'watchFull');
    for(const e of (await poll(host)).people){
      await send(host,'review',{key:e.key,action:'allow'});
    }
    assert.equal((await poll(guest)).count,8);
    for(const person of spectators)assert.equal((await poll(person)).role,'spectator');
    assert.equal((await send(id(32),'apply')).error,'watchFull');
    await send(host,'access',{open:false});
    assert.equal((await send(id(32),'apply')).error,'disabled');
    for(const person of spectators)assert.equal((await poll(person)).error,'removed');
    assert.equal((await poll(guest)).count,0);
    assert.equal((await send(host,'leave')).role,'left');
    assert.equal((await poll(guest)).error,'closed');
    await send(host,'create',settings);
    db.prepare('UPDATE heart_rooms SET expires=1').run();
    assert.equal((await poll(host)).error,'closed');
    await send(host,'create',{...settings,id:id(16)});
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM heart_rooms').get().n,1);
    console.log('服务端通过 · 双席、观战审批与撤销、并发竞态、私密字段、轮换、解散和过期清理');
  }finally{db.close()}
}
if(require.main===module)run().catch(e=>{console.error(e.message.slice(0,440));process.exitCode=1});
module.exports={database,worker};
