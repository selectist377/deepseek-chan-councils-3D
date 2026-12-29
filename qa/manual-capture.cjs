'use strict';
// 在本机 Chrome 中加载离线成品，按真实游戏视图重拍。运行前 node build.js。
const path=require('node:path'),fs=require('node:fs'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const root=path.join(__dirname,'..');
const url=pathToFileURL(path.join(root,'dist/game.html')).href;
// 先存成 JPEG，再用 node tools/compress-media.cjs dist/capture plates 压进 src/plates。
const output=path.join(root,'dist/capture/src/plates');
const helpers=fs.readFileSync(path.join(__dirname,'manual-page-helpers.js'),'utf8');
const plans=[...require('./manual-plan-modes.cjs'),...require('./manual-plan-specials.cjs')];
if(fs.existsSync(path.join(__dirname,'manual-plan-tour.cjs')))plans.push(...require('./manual-plan-tour.cjs'));
const args=process.argv.slice(2);
const filters=args.filter(a=>!a.startsWith('--'));
const audit=args.includes('--audit');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--enable-unsafe-swiftshader']});
 const p=await browser.newPage({viewport:{width:1320,height:864},offline:true,deviceScaleFactor:1,reducedMotion:'reduce'});
 const log=[],errors=[];p.on('pageerror',e=>errors.push(e.message));
 p.setDefaultTimeout(8000);
 try{
  if(!audit)fs.mkdirSync(output,{recursive:true});
  await p.addInitScript(()=>{let n=25;Math.random=()=>((n=Math.imul(1664525,n)+1013904223>>>0)/4294967296)});
  await p.goto(url);await p.waitForSelector('.launchers');await p.evaluate(helpers);
  const call=(fn,id)=>p.evaluate('('+String(fn)+')(window.H,'+JSON.stringify(id??null)+')');
  for(const {key,shots} of plans)for(const s of shots){
   if(filters.length&&!filters.some(f=>key.startsWith(f)||s.file.startsWith(f)))continue;
   const data={key,file:s.file,issues:[]};log.push(data);
   try{
    const width=s.width||1320;
    let height=s.height||864;
    await p.setViewportSize({width,height});
    await p.evaluate(`(()=>{if(window.InnCompass?.active)InnCompass.leave();H.neutral();if(panel)closePanel();DeepseaWorld.toggleMap(false);covered=false;window.scrollTo(0,0);})()`);
    await call(s.setup,s.id);
    if(key==='mode:world'||s.world){
     await p.waitForSelector('.inn-actions');
     await p.waitForFunction(()=>DeepseaWorld.ready&&DeepseaWorld._test.actors.every(a=>!!a.mesh.material.map?.image));
     await p.waitForTimeout(135);
    }
    if(s.post)await call(s.post);
    await p.evaluate(()=>document.fonts.ready.then(()=>window.H.waitImg()));
    if(!s.tutorial)await p.evaluate(()=>window.H.neutral());
    if(s.wait)await p.waitForTimeout(s.wait);
    if(!s.fixed){
     const desired=await p.evaluate(()=>{
      const box=document.querySelector('#overlay:not([hidden]) .modal-body');
      if(box)return innerHeight+Math.max(0,box.scrollHeight-box.clientHeight+10);
      return document.documentElement.scrollHeight;
     });
     if(desired>height+16){height=Math.min(s.limit||1540,Math.ceil(desired/2)*2+24);await p.setViewportSize({width,height})}
    }
    if(s.seek)await call(s.seek);
    await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    const snapshot=await p.evaluate(ann=>{
     const box=document.querySelector('#overlay:not([hidden]) .modal-body');
     const {issues,recs}=window.H.annotate(ann);
     return {
      issues, marks:recs.map(o=>[o.it.label,o.content]),geometry:recs.map(o=>Object.values(o.r).map(Math.round)),
      copy:(box||document.querySelector('.felt')||document.getElementById('stage')).innerText.replace(/\s+/g,' ').slice(0,820),
      dims:[innerWidth,innerHeight],overflow:box?box.scrollHeight-box.clientHeight:document.documentElement.scrollHeight-innerHeight
     };
    },s.ann);
    Object.assign(data,snapshot);
    if(!audit&&!data.issues.length)await p.screenshot({type:'jpeg',quality:92,path:path.join(output,s.file)});
   }catch(e){data.issues.push(e.message.slice(0,170))}
   if(data.issues.length)console.error(data.file,data.issues);
  }
  if(!log.length)throw new Error('没有匹配的图解');
  const bad=log.filter(r=>r.issues.length);
  if(errors.length)console.warn(errors.slice(0,5));
  console.log(audit?'检查':'重拍',log.length,'张，异常',bad.length,'页，浏览器报错',errors.length);
  if(errors.length||bad.length)process.exitCode=1;
  fs.mkdirSync(path.join(root,'dist'),{recursive:true});
  fs.writeFileSync(path.join(root,'dist','capture-audit.json'),JSON.stringify(log,null,2));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
