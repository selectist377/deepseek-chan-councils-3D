'use strict';
// 直接跑房间服务和内存数据库。只按各席实际收到的消息组装操作。
const {database,worker} = require('./room-service.test.cjs');
const {randomBytes} = require('node:crypto');
const assert = require('node:assert/strict');
const newToken = n => randomBytes(n).toString('base64url');
async function exercise(handler,n,humans){
  const {env,db}=database(),id=newToken(16),access=newToken(32);
  const cfg={mode:'harmony',n,humans,rounds:2,level:1,cast:2,opt:{minutes:'off',revealEvery:'0',variation:'1'}};
  const players=Array.from({length:humans},(_,i)=>i),observer=humans;
  const keys=Array.from({length:humans+1},()=>newToken(32));
  async function send(i,op,fields={}){
    for(let tries=0;tries<4;tries++){
      const res=await handler.fetch(new Request('https://local.invalid/room',{method:'POST',
        headers:{Origin:'https://selectist377.github.io'},body:JSON.stringify({id,token:keys[i],op,...fields})}),env);
      const message=await res.json();
      if(message.error==='retry')continue;
      assert.notEqual(message.error,'unavailable');
      return message;
    }
    throw Error('并发提交后未能恢复');
  }
  const sync=i=>send(i,'sync');
  const views=async()=>Promise.all(players.map(async i=>(await sync(i)).view));
  const act=(i,a,v,{match,step})=>send(i,'move',{move:{match,step,a,v}});
  const together=async(a,fn=()=>'')=>{
    const choices=await views();
    await Promise.all(players.map(async i=>assert(!(await act(i,a,fn(i),choices[i])).error,a)));
  };
  async function spectator(phase){
    const m=await sync(observer);
    assert.equal(m.role,'spectator');
    assert.equal(m.mail,undefined);
    assert.equal(m.view.step,undefined);
    assert.equal(m.view.phase,phase);
    assert.doesNotMatch(m.view.html,/hy-person|hy-hand|data-a="|仅自己可见|一对一|正要改变/);
    if(phase==='observe')assert.doesNotMatch(m.view.html,/class="pc |hy-won|我的手牌/);
    return m.view;
  }
  try{
    for(const c of [{...cfg,n:5},{...cfg,n:14},{...cfg,opt:{revealEvery:'-1'}},{...cfg,opt:{minutes:'1'}},{...cfg,opt:{variation:'3'}}]){
      assert.equal((await send(0,'create',{cfg:c,access})).error,'invalid');
    }
    assert.equal((await send(0,'create',{cfg,access})).role,'player');
    assert.equal((await send(observer,'apply',{label:'听众'})).role,'waiting');
    const key=(await sync(0)).people[0].key;
    await send(0,'review',{key,action:'allow'});
    for(const i of players.slice(1))assert.equal((await send(i,'join',{access})).seat,i);
    const initial=await views(),last=humans-1;
    assert(initial.every(x=>x.phase==='play'));
    assert.equal(new Set(initial.map(x=>x.step)).size,humans);
    assert.equal((await send(observer,'chat',{nonce:newToken(16),to:0,text:'试投'})).error,'chatInvalid');
    // 电脑席会主动来信，这里只数真人之间的信，并确认每个信箱都只有本人收发的内容。
    const human=(m,i)=>{assert(m.mail.every(x=>x.from===i||x.to===i),'信箱混入了别人的私信');return m.mail.filter(x=>x.from<humans&&x.to<humans)};
    const letter={to:1,text:'一对一密信',nonce:newToken(16)};
    assert.equal(human(await send(0,'chat',letter),0).length,1);
    assert.equal(human(await send(0,'chat',letter),0).length,1);
    const received=await sync(1);
    assert.equal(human(received,1)[0].text,letter.text);
    assert.deepEqual(received.messages,[]);
    assert(!JSON.stringify(await sync(observer)).includes(letter.text));
    if(humans>2){
      assert(!JSON.stringify(await sync(last)).includes(letter.text));
      const secret={to:last,stamp:'gemini:1',nonce:newToken(16)};
      await send(1,'chat',secret);
      assert(human(await sync(last),last).some(x=>x.stamp==='gemini:1'));
      assert.equal(human(await sync(0),0).length,1);
    }
    if(n>humans){
      const reply=await send(1,'chat',{to:humans,text:'提案',nonce:newToken(16)});
      assert.equal(reply.mail.at(-1).from,humans);assert.equal(reply.mail.at(-1).to,1);
      assert.equal(human(await sync(0),0).length,1);
    }
    const before=await spectator('observe');
    assert.equal((await act(observer,'seal','',initial[last])).error,'unauthorized');
    assert.equal((await act(0,'seal','',initial[last])).error,'illegal');
    assert.equal((await act(0,'plan','p9',initial[0])).error,'illegal');
    // 先让末席选择并锁定，再用旧页面重发。首席和观众的画面不能泄漏选择。
    const proposed=await act(last,'plan','p2',initial[last]);
    assert.match(proposed.view.html,/确认 · 提案 · 换位思考/);
    assert.deepEqual(await spectator('observe'),before);
    const discard=await act(last,'plan','switch',initial[last]);
    assert.deepEqual(discard.view,proposed.view);
    assert.equal((await act(last,'seal','',proposed.view)).view.phase,'observe');
    assert.equal((await sync(0)).view.step,initial[0].step);
    const host=await act(0,'plan','p3',initial[0]);
    const active=[...players.slice(1,-1),0];
    await Promise.all(active.map(async i=>assert(!(await act(i,'seal','',i?initial[i]:host.view)).error)));
    const ballot=await spectator('observe');
    assert.match(ballot.html,/data-phase="ballot"/);
    const pick=(await sync(last)).view;
    assert.equal((await act(last,'vote','no',pick)).view.phase,'observe');
    assert(!((await spectator('observe')).html.includes('反对 1 ·')));
    await act(last,'vote','yes',pick);
    const rest=await views();
    await Promise.all(active.map(i=>act(i,'vote','yes',rest[i])));
    const commit=await spectator('observe');
    assert.match(commit.html,/data-phase="commit"/);
    if(n===humans)assert.match(commit.html,/反对 1 · 弃权 0/);
    assert.match(commit.html,/议点暂未公开/);
    const pre=await views();
    await Promise.all(players.map(async i=>assert(!(await act(i,'card',String(i%2),pre[i])).error)));
    assert.deepEqual(await spectator('observe'),commit);
    await together('ok');
    const out=await spectator('result');
    assert.match(out.html,/议点暂未公开/);
    assert.equal((out.html.match(/class="hy-open"/g)||[]).length,n);
    assert.match(out.html,/class="pc /);
    await together('next');
    const final=await views();
    assert(final.every(x=>x.round===2&&!x.html.includes('class="hy-plans"')));
    await together('seal');await together('pass');
    const over=await spectator('finish');
    assert.match(over.html,/最终身份与议点/);
    if(n===humans){
      const first=(over.html.match(/第一 · 胜/g)||[]).length;
      assert(first>=2 && first<=n);
      assert.equal(over.over.headline,first===n?'全桌共同获胜':'并列第一 · 共同获胜');
      assert.equal((over.html.match(/hy-won/g)||[]).length,first);
      assert.match(over.html,/全员不扣　<b>1 \/ 4/);
    }
    await together('again');
    const restart=await sync(0);
    assert.equal(restart.view.match,2);
    // 上一局的私信要清空。新局开场只可能有电脑席刚寄来的一封。
    assert.deepEqual(human(restart,0),[]);
    assert(restart.mail.length<=1&&restart.mail.every(x=>x.round===1&&x.from>=humans));
    await act(0,'plan','switch',initial[0]);
    assert.deepEqual((await sync(0)).view,restart.view);
    await send(0,'leave');
    assert.equal((await sync(observer)).error,'closed');
    console.log('合韵联机通过 · '+humans+' 位玩家 / '+n+' 席，含并发、重试、私信、密票、亮牌、观众与再开');
  }finally{db.close()}
}
(async()=>{
  const service=await worker();
  for(const [n,h] of [[6,2],[4,4],[12,12]])await exercise(service,n,h);
})().catch(e=>{console.error(e.message.slice(0,220),e.stack.split('\n').filter(l=>l.includes('harmony-room.test')).slice(-3));process.exitCode=1});
