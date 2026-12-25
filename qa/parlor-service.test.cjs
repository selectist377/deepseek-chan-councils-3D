'use strict';
const assert=require('node:assert/strict');
const {database,worker}=require('./room-service.test.cjs');
const {inputs}=require('./rooms-modes.test.cjs');
const token=n=>require('node:crypto').randomBytes(n).toString('base64url');
async function run(){
 const {db,env}=database(),handler=await worker();
 try{
  for(const mode of ['lamps','darts','tea','pairs']){
   const host=token(32),viewer=token(32),id=token(16),access=token(32);
   const send=async(who,op,fields={})=>{
    const request=new Request('https://example.invalid/room',{method:'POST',headers:{Origin:'https://selectist377.github.io'},
      body:JSON.stringify({op,id,token:who,...fields})});
    const result=await handler.fetch(request,env);return await result.json();
   };
   const cfg={mode,n:1,humans:1,rounds:0,level:1,cast:1,opt:{}};
   let {view}=await send(host,'create',{access,cfg});
   assert.equal(view?.mode,mode);
   assert.equal((await send(token(32),'join',{access})).error,'full');
   await send(viewer,'apply');await send(host,'review',{key:1,action:'allow'});
    await send(host,'sync',{presence:'away'});
    assert.deepEqual((await send(viewer,'sync')).seats,['away']);
    await send(host,'sync',{presence:'online'});
    assert.deepEqual((await send(viewer,'sync')).seats,['online']);
   let moves=0;
   const seen={};
   while(!view.over&&moves++<100){
    const observation=(await send(viewer,'sync')).view;
    assert.equal(inputs(observation.html).length,0);
    if(moves===1)assert.equal((await send(viewer,'move',{move:{a:'arcade',v:'0',step:view.step,match:1}})).error,'unauthorized');
    const choices=inputs(view.html).map(x=>x.v);
    let v=choices[0];
    if(mode==='lamps'){
      const answer=view.html.match(/试试按第 (\d+) 盏灯/)?.[1];
      v=answer?String(Number(answer)-1):'hint';
    }
    if(mode==='tea'){
     const recipe=view.html.match(/用料　([^<]+)/)?.[1].split(' ＋ '),count=(view.html.match(/--drop:transparent/g)||[]).length;
     v=!recipe?'hint':!count?'serve':'add'+['蜂蜜','薄荷','桃汁','乌龙'].indexOf(recipe[3-count]);
    }
    if(mode==='pairs'){
     if(moves===1)assert(!observation.html.includes('data-art='));
     for(const [,pos,label] of view.html.matchAll(/aria-label="第 (\d+) 张 ([^"]+)"/g)){
      if(label!=='未翻开')seen[+pos-1]=label;
     }
     const open=Array.from(view.html.matchAll(/match-tile flipped[^>]*data-v="(\d+)"/g),m=>m[1]);
     const pair=choices.find(x=>seen[x]&&choices.some(y=>x!==y&&seen[x]===seen[y]));
     if(choices.includes('reset'))v='reset';
     else v=(open.length?choices.find(x=>seen[x]===seen[open[0]]):pair)??choices.find(x=>!seen[x])??choices[0];
    }
    const step=view.step;
    const result=await send(host,'move',{move:{a:'arcade',v,elapsed:675,step,match:1}});
    assert(!result.error,mode+' '+moves+' '+v+' '+result.error);
    view=result.view;
   }
   assert(view.over,mode+' 没有结束');
   assert(Number.isSafeInteger(view.points));
   const observer=(await send(viewer,'sync')).view;
   assert.equal(observer.points,view.points);
   const next=(await send(host,'move',{move:{a:'again',v:'',step:view.step,match:1}})).view;
   assert.equal(next.match,2);
   await send(host,'leave');
   console.log('PASS',mode,moves,'步。观众只读、亮面信息、计分与重开');
  }
 }finally{db.close()}
}
run().catch(e=>{console.error(e.message.slice(0,230),e.stack.split('\n').filter(l=>l.includes('parlor-service.test.cjs')).slice(-2));process.exitCode=1});
