'use strict';
// 控制房间收到请求的时间，验证慢网状态切换不会推进牌局或泄露玩家身份。
const assert=require('node:assert/strict');
const {randomBytes}=require('node:crypto');
const {database}=require('./room-service.test.cjs');
const {serviceSource}=require('../tools/build-rooms.cjs');
async function test(){
  const {db,env}=database();
  try{
    const {handleRoom}=await import('data:text/javascript;base64,'+Buffer.from(serviceSource()+'\nexport {handleRoom};').toString('base64'));
    const key=()=>randomBytes(32).toString('base64url');
    const [host,guest,applicant,access]=[key(),key(),key(),key()];
    const id=randomBytes(16).toString('base64url'),start=Date.now();
    const act=(token,second,op='sync',params={})=>handleRoom({id,token,op,...params},env.DB,start+second*1000);
    assert.deepEqual((await act(host,0,'create',{cfg:{sea:'hidden',rounds:2,returned:'keep'},access})).seats,['online','empty']);
    const waiting=await act(applicant,1,'apply');
    assert.equal(waiting.seats,undefined);
    assert.equal((await act(applicant,1,'sync',{since:waiting.rev})).seats,undefined);
    const participant=await act(guest,2,'join',{access});
    assert.deepEqual(participant.seats,['online','online']);
    const first=await act(host,3),keyOfViewer=first.people[0].key;
    const approved=await act(host,4,'review',{action:'allow',key:keyOfViewer});
    const since=approved.rev;
    const sync=(token,at,presence)=>act(token,at,'sync',{since,presence});
    const ok=await sync(host,8);
    assert(ok.unchanged&&ok.rev===since);assert.equal(ok.view,undefined);
    const bg=await sync(guest,9,'away');
    assert.deepEqual(bg.seats,['online','away']);
    assert.deepEqual((await sync(applicant,10)).seats,['online','away']);
    assert.deepEqual((await sync(guest,11,'online')).seats,['online','online']);
    assert.deepEqual((await sync(host,26)).seats,['online','online']);
    assert.deepEqual((await sync(host,27)).seats,['online','away']);
    assert.deepEqual((await sync(host,51)).seats,['online','offline']);
    assert.deepEqual((await sync(guest,52)).seats,['online','online']);
    assert.deepEqual((await sync(guest,53,'offline')).seats,['online','offline']);
    const resume=await act(guest,54);
    assert.deepEqual(resume.seats,['online','online']);
    assert.equal(resume.rev,since);
    assert.deepEqual(resume.view,participant.view);
    assert(!JSON.stringify(resume).includes(host));
    assert(!JSON.stringify(resume).includes('activity'));
    assert.equal((await act(key(),55,'sync',{presence:'online',since})).error,'unauthorized');
    await act(host,56,'review',{action:'remove',key:keyOfViewer});
    assert.equal((await sync(applicant,57)).seats,undefined);
    console.log('真人席状态通过 · 未入座、后台、断线、重连、观战审批、撤销、心跳不改牌局');
  }finally{db.close()}
}
test().catch(e=>{console.error(e.message);process.exitCode=1});
