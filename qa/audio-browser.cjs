'use strict';
// 从真实 Web Audio 输出总线取样，覆盖换区、坐下、换厅、手动换曲与抢点。
const path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({channel:process.argv.includes('edge')?'msedge':'chrome',headless:true,args:['--disable-background-networking']});
 try{
  const p=await browser.newPage({viewport:{width:1366,height:820},offline:true,reducedMotion:'reduce'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(12500);
  await p.addInitScript(()=>{
   const counters=window.checkSound={starts:0,stops:0,samples:[],duration:[]};
   const start=AudioBufferSourceNode.prototype.start,stop=AudioBufferSourceNode.prototype.stop;
   AudioBufferSourceNode.prototype.start=function(...args){
    counters.starts++;counters.duration.push([this.loop,this.buffer.duration]);
    return start.apply(this,args);
   };
   AudioBufferSourceNode.prototype.stop=function(...args){counters.stops++;return stop.apply(this,args)};
   const connect=AudioNode.prototype.connect,targets=new WeakMap();
   AudioNode.prototype.connect=function(...args){
    const result=connect.apply(this,args);
    targets.set(this,args[0]);
    if(this instanceof AudioBufferSourceNode && !window.measured){
     const bus=targets.get(args[0]);
     if(!bus||targets.get(bus)!==this.context.destination)throw new Error('请检查配乐输出总线');
     window.measured=this.context;
     const filter=this.context.createAnalyser();filter.fftSize=4096;
     connect.call(bus,filter);const x=new Float32Array(filter.fftSize);
     setInterval(()=>{
      filter.getFloatTimeDomainData(x);
      const rms=Math.sqrt(x.reduce((a,v)=>a+v*v,0)/x.length);
      counters.samples.push(+rms.toFixed(5));
     },45);
    }
    return result;
   }
  });
  await p.goto(pathToFileURL(path.resolve(process.argv.find(s=>s.endsWith('.html'))||path.join(__dirname,'../dist/game.html'))).href);
  await p.evaluate(()=>document.getElementById('opening-curtain')?.click());
  const click=(key,v)=>p.locator(`[data-a="@${key}"]${v==null?'':'[data-v="'+v+'"]'}:visible`).first().click();
  const info=()=>p.evaluate(()=>({playing:DeepseaMusic.playing,mode:DeepseaMusic.mode,index:DeepseaMusic.current,state:window.measured?.state,...checkSound}));
  const waitAudio=()=>p.waitForFunction(()=>DeepseaMusic.mode==='audio');
  await click('music');await click('album','classic');await click('track','0');await waitAudio();await p.waitForTimeout(520);
  await p.evaluate(()=>checkSound.samples.length=0);
  await click('track','0');await click('close');await click('world');await p.waitForSelector('.inn-actions');
  await p.keyboard.down('w');await p.waitForTimeout(560);await p.keyboard.up('w');
  assert.ok((await p.evaluate(()=>DeepseaWorld.position.z))<8);
  await p.mouse.move(560,360);await p.mouse.down();await p.mouse.move(705,317,{steps:10});await p.mouse.up();
  for(const id of ['west','east','main'])await click('district',id);
  const [x,y]=await p.evaluate(()=>{const w=DeepseaWorld._test,d=w.project(w.hotspots.find(h=>h.id==='0'));return [d.x,d.y]});
  await p.mouse.click(x,y);await click('stand');
  await click('rooms');await click('room','orbit');await click('rooms');await click('room','hall');
  await click('home');await click('quick');await p.waitForSelector('.felt');
  const live=await info();
  console.log('连续播放',live.starts,live.stops,live.state,live.samples.length,'次取样，最小 RMS',Math.min(...live.samples));
  assert.equal(live.starts,1);assert.equal(live.stops,0);assert(live.samples.length>10&&Math.min(...live.samples)>.001);
  assert.equal(live.state,'running');await click('music');
  for(let k=1;k<6;k++){
   await click('track',k);await waitAudio();await p.waitForTimeout(595);
   const t=await info();assert.equal(t.index,k);assert.equal(t.starts,k+1);assert.equal(t.stops,k);
   assert(t.duration[k][0]&&t.duration[k][1]>35);assert(t.samples.at(-1)>.001);
  }
  const vol=async n=>p.locator('#music-volume').evaluate((el,n)=>{el.value=n;el.dispatchEvent(new Event('input',{bubbles:true}))},String(n));
  await vol(0);await p.waitForTimeout(720);assert((await info()).samples.at(-1)<.00005);
  await click('track',5);assert.equal(await p.locator('#music-volume').inputValue(),'0');await vol(36);
  await p.evaluate(()=>{for(let i=0;i<5;i++)DeepseaMusic.play(i);DeepseaMusic.stop()});
  await p.waitForTimeout(1050);const end=await info();assert(!end.playing);assert.equal(end.starts,6);
  assert.equal(end.stops,6);assert.equal(end.samples.at(-1),0);
  assert.deepEqual(errors,[]);console.log('PASS 离线播放、移动、入座、换厅、入局、连续点曲、音量与停止',end.duration);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
