'use strict';
// 运行 node qa/measure-browser.cjs dist/game.html [soft]。下列统计仅限固定窗口的本机浏览器。
const {chromium}=require('playwright');
const {pathToFileURL}=require('url'),path=require('path');
const args=process.argv.slice(2);
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--enable-unsafe-swiftshader',...(args.includes('soft')?['--use-gl=angle','--use-angle=swiftshader']:[])]});
 try{
  const page=await browser.newPage({viewport:{width:1366,height:768},deviceScaleFactor:1,offline:true,reducedMotion:'no-preference'});
  page.on('pageerror',e=>console.log(e.stack.slice(0,340)));
  await page.addInitScript(()=>{
   const stat=window.perfLog={long:[],frames:[],calls:0,tris:0,tex:0,bytes:0,sets:0};
   new PerformanceObserver(list=>stat.long.push(...list.getEntries().map(e=>Math.round(e.duration)))).observe({entryTypes:['longtask']});
   for(const gl of [WebGL2RenderingContext,WebGLRenderingContext]){
    const proto=gl.prototype;
    for(const k of ['drawArrays','drawElements']){
     const fn=proto[k];
     proto[k]=function(...x){stat.calls++;stat.tris+=(k==='drawArrays'?x[2]:x[1])/3;return fn.apply(this,x)};
    }
    const img=proto.texImage2D;
    proto.texImage2D=function(...x){stat.tex++;return img.apply(this,x)};
   }
   const fn=Storage.prototype.setItem;
   Storage.prototype.setItem=function(...x){stat.sets++;stat.bytes+=x[1].length;return fn.apply(this,x)};
  });
  const link=pathToFileURL(path.resolve(args[0]||'dist/game.html')).href;
  await page.goto(link);await page.waitForSelector('.launchers');await page.evaluate(()=>document.getElementById('opening-curtain')?.click());
  const stats=await page.evaluate(async()=>{
   const w=window.DeepseaWorld,stats=window.perfLog;
   const frame=()=>new Promise(r=>requestAnimationFrame(r)),delay=t=>new Promise(r=>setTimeout(r,t)),t=performance.now();
   const home={t:Math.round(t),long:stats.long.slice(),context:document.body.classList.contains('webgl-ready')};
   document.querySelector('[data-a="@world"]').click();const sync=Math.round(performance.now()-t);
   for(let i=0;i<600&&(!w.supported||!stats.calls||w._test.actors.some(v=>v.mesh.visible&&v.mesh.material.map&&!v.mesh.material.map.image));i++)await frame();
   await frame();await frame();
   const ready=Math.round(performance.now()-t),canvas=document.getElementById('world3d'),gl=canvas.getContext('webgl2')||canvas.getContext('webgl'),gpu=gl.getExtension('WEBGL_debug_renderer_info');
   const card=gpu&&gl.getParameter(gpu.UNMASKED_RENDERER_WEBGL);
   const start={home,sync,ready,card,size:[canvas.width,canvas.height],long:stats.long.slice(),tex:stats.tex};
   await delay(700);
   const clear=()=>{stats.calls=stats.tris=stats.sets=stats.bytes=0;stats.long=[]};
   async function sample(moving){
    clear();const gaps=[],faces=[],calls=[];let t0=await frame(),last=t0,prev=stats.tris,pc=stats.calls;
    while(performance.now()-t0<3400){
     if(moving){const elapsed=(performance.now()-t0)/1000;w.move(.53*Math.cos(elapsed*2),-.35*Math.sin(elapsed*2))}
     const t=await frame();
     if(stats.calls>pc){calls.push(stats.calls-pc);faces.push(Math.round(stats.tris-prev));gaps.push(t-last);prev=stats.tris;pc=stats.calls;last=t}
    }
    w.move(0,0);const dur=performance.now()-t0;
    const pct=(k,n=.5)=>Math.round(k.sort((a,b)=>a-b)[Math.floor(n*k.length)]*10)/10;
    return {fps:Math.round(gaps.length/dur*10000)/10,p50:pct(gaps),p95:pct(gaps,.95),triangles:pct(faces),calls:pct(calls),long:stats.long.slice(0,6),writes:stats.sets,bytes:stats.bytes,size:[canvas.width,canvas.height]};
   }
   const moving=await sample(true);
   const idle=await sample(false);
   DeepseaApp.route('@playBook');await delay(400);clear();await delay(1150);
   const modal=stats.calls;DeepseaApp.route('@close');const levels=[];
   for(const id of ['classic','duel','orbit','hall']){const now=performance.now();DeepseaApp.route('@room',id);levels.push(Math.round(performance.now()-now));await frame();await frame()}
   return {start,moving,idle,modal,levels};
  });
  console.log(JSON.stringify(stats,null,2));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
