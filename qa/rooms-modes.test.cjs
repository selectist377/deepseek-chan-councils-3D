'use strict';
const {database,worker}=require('./room-service.test.cjs');
const {MODES}=require('../testkit.js');
const {randomBytes}=require('node:crypto');
const assert=require('node:assert/strict');
const token=n=>randomBytes(n).toString('base64url');
const origin='https://selectist377.github.io';
function inputs(html){
  return Array.from(html.matchAll(/<button\b[^>]*>/g),([tag])=>({
    a:tag.match(/data-a="([^"]+)"/)?.[1],v:tag.match(/data-v="([^"]*)"/)?.[1]||'',
    selected:tag.includes('aria-pressed="true"'),tag
  })).filter(x=>x.a&&!/\sdisabled/.test(x.tag));
}
// 只根据本席收到的画面选择按钮，全程不从数据库获取暗牌。
function choose(view){
  const {html}=view,items=inputs(html),find=(a,v)=>items.find(x=>x.a===a&&(v===undefined||x.v===v));
  const plain=a=>items.find(x=>x.a===a&&!x.selected&&
    (view.mode!=='referee'||!items.some(y=>y.a==='card'&&y.selected&&y.tag.includes('ruby')===x.tag.includes('ruby'))));
  const ready=items.filter(x=>x.a==='cell'&&x.tag.includes('ready'));
  const open=items.filter(x=>x.a==='cell'&&x.tag.includes('空位')&&!/ring1 |mark/.test(x.tag));
  let move;
  if(view.mode==='orbit'){
    const primary=items.find(x=>x.a==='cell'&&x.tag.includes('mark'));
    if(find('confirm'))move=find('confirm');
    else if(find('card'))move=!html.includes('aria-pressed="true"')?find('card'):open[0];
    else move=primary?ready.find(x=>x.tag.includes('空位')):ready.find(x=>!x.tag.includes('空位'));
  }else{
    move=find('pose','flat')||find('honest')||find('silent')||find('seal')||find('vote','yes')||find('ok')||find('drink')||find('cup')||find('skip')||find('answer')||find('trust')||find('fight')||find('deed')||find('spark')||find('encore')||find('ask')||
      find('invest')||find('link','0')||find('again','0')||find('gift')||find('boon')||find('take')||find('keep')||
      find('draw')||find('next')||find('move','追证')||find('bid')||find('side')||plain('select')||plain('card');
  }
  if(!move)throw Error([view.mode,view.phase,items.map(x=>x.a).join(',').slice(0,115),'无下一步'].join(' '));
  return {a:move.a,v:move.v,match:view.match,step:view.step};
}
async function run(){
  const handler=await worker(),{db,env}=database();
  let total=0;
  try{
    for(const item of [...Object.keys(MODES).filter(k=>k!=='heart').map(mode=>({mode})),
        {mode:'classic',humans:2,opt:{declare:'1',shift:'1'}},{mode:'team',humans:4},{mode:'guess',humans:9},{mode:'harmony',humans:12},{mode:'pursuit',humans:9},{mode:'pursuit',humans:3,opt:{boss:'me',policy:'random',ask:'1',again:'1',bet:'1'}},{mode:'salon',humans:6},{mode:'referee',humans:3},
        {mode:'duel',humans:1,opt:{trial:'1'}},{mode:'team',humans:2,fill:true},{mode:'harmony',humans:2,adapt:true},{mode:'pursuit',humans:2,adapt:true,opt:{declare:'1'}}]){
      const {mode}=item,m=MODES[mode],id=token(16),access=token(32),observer=token(32);
      const humans=item.humans||(m.solo||m.max===1?1:2),players=Array.from({length:humans},()=>token(32));
      const cfg={mode,n:Math.max(m.seats,humans),humans,rounds:m.rounds?1:0,cast:2,level:1,opt:item.opt||{}};
      if(item.fill)cfg.humans=cfg.n;
      const send=async(key,op,fields={})=>{
        const res=await handler.fetch(new Request('https://example.invalid/room',{method:'POST',
          headers:{Origin:origin},body:JSON.stringify({op,id,token:key,...fields})}),env);
        const data=await res.json();
        assert.notEqual(data.error,'unavailable',mode+' '+op+' 服务端异常');
        return data;
      };
      const host=players[0],poll=key=>send(key,'sync'),chat=(key,fields)=>send(key,'chat',{nonce:token(16),...fields});
      if(item.adapt){
        Object.assign(cfg,{cast:7,adapt:true,lineup:Array(cfg.n-cfg.humans).fill(7)});
        assert(cfg.lineup.length>=2);
        assert.equal((await send(host,'create',{access,cfg:{...cfg,lineup:[7]}})).error,'invalid');
        if(mode==='pursuit')assert.equal((await send(host,'create',{access,cfg:{...cfg,opt:{shift:'1',declare:'1'}}})).error,'invalid');
      }
      const first=await send(host,'create',{access,cfg});
      assert.equal(first.role,'player',mode+' '+first.error);
      assert.deepEqual(first.seats,['online',...Array(cfg.humans-1).fill('empty')],mode+' 候场真人席');
      assert.equal((await send(host,'sync',{since:first.rev})).unchanged,true);
      assert.equal((await send(observer,'apply',{label:'旁听'})).role,'waiting');
      assert.equal((await poll(observer)).seats,undefined,mode+' 待审批不显示状态');
      assert.equal((await chat(observer,{text:'pending'})).error,'unauthorized');
      const key=(await poll(host)).people[0].key;
      await send(host,'review',{key,action:'allow'});
      const hello={nonce:token(16),text:item.adapt?'@Kimi 你好！':'@Grok 你好！'};
      await chat(observer,hello);await chat(observer,hello);
      const shared=(await chat(host,{stamp:'gemini:1'})).messages;
      assert.equal(shared.filter(x=>x.text===hello.text).length,1);
      assert.equal(shared[1].role,'ai');assert.equal(shared[1].seat,item.adapt?7:6);assert.equal(shared.at(-1).stamp,'gemini:1');
      assert.equal((await chat(observer,{stamp:'invalid:1'})).error,'chatInvalid');
      for(let i=1;i<players.length;i++)assert.equal((await send(players[i],'join',{access})).seat,i);
      if(item.fill){
        assert.equal((await poll(host)).view.phase,'waiting');
        assert.equal((await send(players[1],'fill')).error,'unauthorized');
        assert.equal((await send(host,'fill')).view.humans,humans);
      }
      const all=Array(humans).fill('online');
      assert.deepEqual((await poll(host)).seats,all,mode+' 电脑不占真人席');
      const last=players[players.length-1];
      await send(last,'sync',{presence:'away'});
      assert.deepEqual((await poll(observer)).seats,[...all.slice(0,-1),'away'],mode+' 最后一席暂离');
      await send(last,'sync',{presence:'offline'});
      assert.deepEqual((await poll(observer)).seats,[...all.slice(0,-1),'offline'],mode+' 最后一席离线');
      assert.deepEqual((await poll(last)).seats,all,mode+' 原席恢复');
      assert.equal((await send(token(32),'join',{access})).error,'full');
      assert.equal((await send(observer,'move',{move:{}})).error,'unauthorized');
      let count=0,view=(await poll(host)).view;
      if(item.adapt){
        assert.deepEqual(view.lineup,cfg.lineup);
        assert.equal(view.adapt,true);
        assert.match(view.html,/Kimi Ⅱ/);
      }
      while(view.phase!=='finish'&&count++<800){
        const publicView=(await poll(observer)).view;
        assert(!JSON.stringify(publicView).includes('data-a="select"')&&!publicView.notes&&!publicView.current);
        assert.equal(inputs(publicView.html).length,0,mode+' 观众收到了操作按钮');
        if(publicView.turn>=0&&!['salon','mirror','orbit','pursuit'].includes(mode)){
          assert(!publicView.html.includes('class="pc ')||publicView.html.includes('verdict'),mode+' 未揭示就出现牌面');
        }
        // 暗扣和押注时桌面只能有已公开过的牌；尚未开战的首个暗扣阶段一张牌面都不该出现。
        if(mode==='pursuit'&&publicView.html.includes('data-phase="commit"')&&!publicView.html.includes('pu-duel')&&!publicView.html.includes('pu-open'))assert(!publicView.html.includes('class="pc '));
        if(view.turn<0){
          const next={a:'next',match:view.match,step:view.step};
          for(const player of players)view=(await send(player,'move',{move:next})).view;
        }else{
          const person=players[view.turn],active=(await poll(person)).view;
          assert.equal(active.phase,'play',mode+' '+active.phase);
          const move=choose(active);
          if(count===1){
            assert.equal((await send(person,'move',{move:{...move,a:'absent'}})).error,'illegal');
            if(humans>1)assert.equal((await send(players[(view.turn+1)%humans],'move',{move})).error,'illegal');
          }
          let result=await send(person,'move',{move});
          if(mode==='orbit'&&move.a==='cell'&&result.error){
            for(const alt of inputs(active.html).filter(x=>x.a==='cell'&&x.tag.includes('空位'))){
              move.v=alt.v;result=await send(person,'move',{move});if(!result.error)break;
            }
          }
          assert(!result.error,mode+' '+move.a+' '+result.error);
          view=result.view;
          assert.deepEqual((await send(person,'move',{move})).view.step,view.step);
        }
      }
      assert.equal(view.phase,'finish',mode+' 未结算');
      for(const player of players)view=(await send(player,'move',{move:{match:1,a:'again',step:view.step}})).view;
      assert.equal(view.match,2);
      if(item.adapt)assert.deepEqual(view.lineup,cfg.lineup,'重赛保留同名角色座次');
      await send(host,'review',{key,action:'remove'});
      assert.equal((await chat(observer,{text:'removed'})).error,'unauthorized');
      assert.equal((await poll(observer)).error,'removed');
      await send(host,'leave');assert.equal((await poll(host)).error,'closed');
      total+=count;console.log(mode+' '+humans+' 人 '+count+' 步，旁观、聊天、重试及再来一局通过');
    }
  }finally{db.close()}
  console.log('总步数',total);
}
if(require.main===module)run().catch(e=>{console.error(e.message.slice(0,205),e.stack.split('\n').filter(l=>/rooms-modes/.test(l)).slice(-2));process.exitCode=1});
module.exports={choose,inputs};
