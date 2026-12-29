'use strict';
// node qa/round-profile.cjs [离线 HTML 路径]。手机档只模拟视口、内存与触摸输入，仍用本机 GPU。
// 固定发牌随机序列。计数窗口从动画队列空闲后开始，避免把首次读盘计入选牌。
const assert=require('node:assert/strict');
const {chromium}=require('playwright'),path=require('node:path'),{pathToFileURL}=require('node:url');
const file=process.argv[2]?path.resolve(process.argv[2]):path.resolve(__dirname,'../对议牌.html');
const round=n=>Math.round(n*10)/10;
(async()=>{
 const b=await chromium.launch({headless:true,channel:'chrome',args:['--enable-unsafe-swiftshader','--disable-background-networking']});
 try{
 for(const mobile of [false,true]){
 const p=await b.newPage({viewport:mobile?{width:390,height:844}:{width:1366,height:850},hasTouch:mobile,isMobile:mobile,deviceScaleFactor:mobile?2:1,locale:'zh-CN',offline:true});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 p.setDefaultTimeout(12000);
 await p.addInitScript(m=>{
   let seed=20261229;
   Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
   if(m)for(const k of ['hardwareConcurrency','deviceMemory'])Object.defineProperty(navigator,k,{value:k==='deviceMemory'?2:4});
   const orig=WebGL2RenderingContext.prototype.texSubImage2D,of=WebGL2RenderingContext.prototype.texImage2D;
   window.__calls={upload:0};
   for(const [name,fn] of [['texSubImage2D',orig],['texImage2D',of]])WebGL2RenderingContext.prototype[name]=function(...args){if(args.at(-1) instanceof HTMLCanvasElement)__calls.upload++;return fn.apply(this,args)};
 },mobile);
 await p.goto(pathToFileURL(file).href);
 await p.evaluate(()=>{document.getElementById('opening-curtain')?.click();DeepseaApp.route('@setup','harmony')});
 await p.selectOption('#config [name=n]','12');
 await p.evaluate(()=>{document.querySelector('#config [data-rt=three]').click();start(chosen,gameConfig(),true);for(let i=0;i<12&&DeepseaApp.state.tutorial;i++)DeepseaApp.route('@tourskip')});
 await p.waitForFunction(()=>window.RoundTable?.state?.seats===12&&RoundTable.state.painted>0);
 await p.evaluate(()=>{document.querySelector('.rt-frame').scrollIntoView({block:'center'});const seal=document.querySelector('.arena [data-a=seal]');seal?.click()});
 await p.waitForFunction(()=>{if(document.querySelector('.arena [data-a=vote]')){document.querySelector('.arena [data-a=vote]').click();return false}return document.querySelector('.arena [data-a=card]')&&RoundTable.state.pool.queued===0&&RoundTable.state.pool.active===0}).catch(async e=>{console.log(await p.evaluate(()=>[document.querySelector('.arena')?.innerText.slice(-220),RoundTable.state.pool,document.body.innerText.slice(-150)]));throw e});
 await p.waitForTimeout(550);
 const info=await p.evaluate(async()=>{
  const frame=document.querySelector('.rt-frame canvas'),get=()=>document.querySelector('.arena [data-a=card]'),old=get();
  let last=performance.now(),startAt=last,clicks=[],deltas=[],swaps=0,renders=0,prev=-1,stop=false;
  const watch=new MutationObserver(events=>{for(const e of events)for(const n of e.removedNodes)if(n.nodeType===1)swaps+=Number(n.matches('.pc,img,canvas,.hy-card'))+n.querySelectorAll('.pc,img,canvas,.hy-card').length});
  watch.observe(document.querySelector('.arena'),{childList:true,subtree:true});__calls.upload=0;
  function loop(t){if(stop)return;const value=RoundTable.state?.painted||0;if(value!==prev)renders++;prev=value;if(last>0&&t>last)deltas.push(t-last);last=t;requestAnimationFrame(loop)}
  requestAnimationFrame(loop);
  for(let i=0;i<30;i++){
    const t=performance.now();get().click();clicks.push(performance.now()-t);
    if(i%7===0)RoundTable.mood((i%10)+1,'hello');
    await new Promise(ok=>setTimeout(ok,85));
  }
  await new Promise(ok=>setTimeout(ok,340));stop=true;watch.disconnect();
  const stats=RoundTable.state;
  const gl=frame.getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
  return {renderer:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),mobile:innerWidth<600,seats:stats.seats,pixels:stats.width*stats.height,draws:stats.draws,triangles:stats.triangles,swaps,sameBtn:get()===old,stableCanvas:frame===document.querySelector('.rt-frame canvas'),ms:Math.round(performance.now()-startAt),uploads:__calls.upload,renders,deltas,clicks,active:stats.active};
 });
 for(const k of ['clicks','deltas']){const a=info[k].sort((a,b)=>a-b);info[k]={n:a.length,avg:round(a.reduce((a,b)=>a+b,0)/a.length),p95:round(a[Math.floor(a.length*.95)]),slow:a.filter(v=>v>=50).length}}
 assert.equal(info.seats,12);
 assert(info.stableCanvas&&info.sameBtn&&info.active);
 assert.equal(info.clicks.n,30);
 assert(info.deltas.n>0&&info.renders>0&&info.draws>0);
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify(info));
 await p.close()
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e.stack.slice(0,700));process.exit(1)})
