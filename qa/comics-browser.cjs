'use strict';
// 漫游集与新成就。node qa/comics-browser.cjs [phone]
const path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const phone=process.argv.includes('phone');
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:process.env.GPU?['--use-angle=d3d11']:[]});
 try{
  const p=await b.newPage({viewport:phone?{width:390,height:844}:{width:1180,height:820},isMobile:phone,hasTouch:phone}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(15000);
  await p.goto(pathToFileURL(path.join(__dirname,'../dist/game.html')).href);await p.evaluate(()=>document.getElementById('opening-curtain')?.click());
  const shot=n=>process.env.SHOTS?p.screenshot({path:path.join(process.env.SHOTS,(phone?'phone-':'desk-')+n+'.png')}):0;
  const route=(a,v='')=>p.evaluate(([a,v])=>DeepseaApp.route(a,v),[a,v]);
  await route('@comics');assert.equal(await p.locator('.cm-sealed').count(),4);
  await route('@close');await route('@room','apparition');
  for(const [id,remain] of [['minimax',3],['kimi',0]]){
    await route('@talk',id);await route('@reply','0');await route('@close');await route('@comics');
    assert.equal(await p.locator('.cm-sealed').count(),remain);
    await route('@close');
  }
  await route('@home');
  const count=await p.evaluate(()=>InnComics.books.length);
  await route('@settings');await p.locator('[data-a="@comics"]').click();
  await p.waitForFunction(()=>[...document.querySelectorAll('.cm-cover img')].every(i=>i.complete&&[408,672].includes(i.naturalWidth)));
  assert.equal(await p.locator('.cm-cover').count(),count);
  assert(await p.evaluate(()=>[...document.querySelectorAll('.cm-cover .cm-stage')].every(x=>x.getBoundingClientRect().height>90)),'封面要露出人物');await shot('comics');
  await p.locator('.cm-cover').first().click();
  for(let i=0;i<count;i++){
   await p.waitForFunction(()=>[...document.querySelectorAll('.cm-page img')].every(x=>x.complete&&[408,672].includes(x.naturalWidth)));
   // complete 只代表下载完毕，异步解码尚未上屏时截图会留下白格。
   await p.locator('.cm-page img').evaluateAll(async images=>{
     if(!images.length)throw new Error('本话缺少插画');
     await Promise.all(images.map(img=>img.decode()));
     await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
   });
   const bad=await p.evaluate(()=>{
    const out=[],body=document.querySelector('#overlay .modal-body');if(body.scrollWidth>body.clientWidth+1)out.push('横向溢出');
    document.querySelectorAll('.cm-panel').forEach((f,k)=>{
     if(f.querySelector('.cm-print')){
       const img=f.querySelector('img'),caption=f.querySelector('figcaption');
       if(!caption.textContent.trim()||img.getBoundingClientRect().bottom>caption.getBoundingClientRect().top+1)out.push(k+' 图文重叠');
       return;
     }
     const box=f.getBoundingClientRect(),stage=f.querySelector('.cm-stage').getBoundingClientRect(),says=[...f.querySelectorAll('.cm-say')].map(x=>x.getBoundingClientRect());
     says.forEach((r,n)=>{if(r.left<box.left||r.right>box.right||r.bottom>stage.top+2)out.push(k+' 台词越界');if(n&&r.top<says[n-1].bottom)out.push(k+' 台词重叠')});
     for(const w of f.querySelectorAll('.cm-who')){const r=w.getBoundingClientRect();if(r.top<stage.top-46)out.push(k+' 人物顶到台词 '+Math.round(stage.top-r.top))}
    });return out});
   assert.deepEqual(bad,[],'第 '+(i+1)+' 话');await shot('comic-'+(i+1));
   if(phone&&process.env.SHOTS&&i===0){await p.locator('.cm-panel').nth(3).scrollIntoViewIfNeeded();await shot('comic-1b')}
   const next=p.locator('[data-a="@comic"]',{hasText:'下一话'});if(i<count-1)await next.click();else assert.equal(await next.count(),0);
  }
  await route('@comics');assert.equal(await p.getByText('· 已读').count(),count);
  // 其余新成就
  await route('@clock');await route('@clockStep','60');
  await route('@piano');await p.evaluate(()=>{for(let i=0;i<24;i++)document.querySelectorAll('.pk')[i].dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:1,button:0,isPrimary:true}))});
  await p.evaluate(()=>closePanel());
  // 走真实结算：挑战者获胜、当魔王获胜、寄出三封私信
  const finish=(id,n,opt,prepare)=>p.evaluate(([id,n,opt,src])=>{start(id,{n,humans:1,level:1,cast:0,rounds:6,opt},true);const s=game;(0,eval)('('+src+')')(s);MODES[id].end(s);save();return [s.over?.headline,firstSeatWon(s)]},[id,n,opt,prepare.toString()]);
  const party=await finish('pursuit',4,{boss:'ai'},s=>{s.hp[s.boss]=1});assert.equal(party[1],true,party[0]);
  const boss=await finish('pursuit',4,{boss:'me'},s=>{s.hp=s.hp.map((h,i)=>i===s.boss?h:1)});assert.equal(boss[1],true,boss[0]);
  await finish('harmony',6,{},s=>{for(let i=1;i<4;i++)MODES.harmony.whisper(s,0,i,'你是哪边的？')});
  await route('@journal');
  const got=await p.evaluate(()=>[...document.querySelectorAll('.ach')].map(a=>[a.classList.contains('unlocked'),a.textContent]));
  assert.equal(got.length,22);
  for(const name of ['追更的人','偷来的时辰','弦外之音','潮水会回来','王座未凉','见信如晤'])assert(got.some(([ok,t])=>ok&&t.includes(name)),name);
  for(const name of ['她真的在想','自带唱片'])assert(got.some(([ok,t])=>!ok&&t.includes(name)),name);
  assert(got.some(([,t])=>t.includes('追更的人读完「漫游集」全部 '+count+' 话 · '+count+' / '+count)));
  await p.locator('.ach').first().scrollIntoViewIfNeeded();await shot('achievements');
  // 进度随存档保留
  await p.reload();await p.evaluate(()=>document.getElementById('opening-curtain')?.click());await route('@journal');
  assert.equal(await p.locator('.ach.unlocked').count(),got.filter(x=>x[0]).length);
  assert.deepEqual(errors,[]);console.log('PASS 漫游集 '+count+' 话排版、已读记录与新成就 · '+(phone?'手机':'桌面'));
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)});
