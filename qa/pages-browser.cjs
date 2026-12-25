'use strict';
// 以项目子目录为站点根目录，验证图片、配乐和酒馆都能正常打开。也可传入部署地址。
const path = require('node:path');
const fs = require('node:fs');
const http = require('node:http');
const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const root = path.resolve(__dirname,'..');
const remote = process.argv.slice(2).find(arg=>arg.startsWith('https://'));
const prefix = '/deepseek-chan-councils-3D/';
const mime = {html:'text/html;charset=utf-8', js:'text/javascript', ogg:'audio/ogg', m4a:'audio/mp4', avif:'image/avif', mp4:'video/mp4', png:'image/png', jpg:'image/jpeg', webp:'image/webp'};
async function preview(){
  const server = http.createServer((req,res)=>{
    const uri = new URL(req.url,'http://localhost').pathname;
    const asset = uri.slice(prefix.length)||'index.html';
    const file = path.resolve(root,asset);
    const kind = mime[asset.split('.').pop()];
    if(!kind || !uri.startsWith(prefix)||!file.startsWith(root+path.sep)||!fs.existsSync(file)){
      res.writeHead(404).end();return;
    }
    res.writeHead(200,{'Content-Type':kind});
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((resolve,reject)=>server.on('error',reject).listen(0,'127.0.0.1',resolve));
  return server;
}
(async()=>{
  const site=remote?null:await preview();
  let browser;
  try{
    const url=remote||'http://127.0.0.1:'+site.address().port+prefix;
    browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--enable-unsafe-swiftshader']});
    const p=await browser.newPage({viewport:{width:1366,height:820},reducedMotion:'reduce'});
    const errs=[], requests=[];
    p.setDefaultTimeout(remote?55000:14000);
    p.on('pageerror',e=>errs.push(e.message));
    p.on('response',r=>{if(!r.ok() && r.status()>=400)errs.push([r.status(),r.url()]); requests.push(r.url())});
    const click=(k,v)=>p.locator(`[data-a="@${k}"]${v==null?'':'[data-v="'+v+'"]'}:visible`).first().click();
    const response=await p.goto(url,{waitUntil:'domcontentloaded'});
    assert(response.ok());
    await p.waitForSelector('.launchers');
    await p.evaluate(()=>document.getElementById('opening-curtain')?.click());
    await p.evaluate(()=>Promise.all([...document.images].map(el=>el.decode())));
    assert(!requests.some(url=>url.includes('/plates/')||/\.(ogg|m4a|mp4)(?:[?#]|$)/.test(url)));
    const modes=await p.locator('.mode-tile').count();
    assert(modes>=11);
    await click('manual');
    await p.locator('.plate-picture img').first().evaluate(el=>el.decode());
    await click('close');
    await click('music');await click('album','classic');await click('track','0');
    await p.waitForFunction(()=>DeepseaMusic.mode==='audio');await click('close');
    await click('world');await p.waitForSelector('.dot-character:visible');
    await click('rooms');await click('room',modes>11?'heart':'classic');
    await p.waitForSelector('.inn-actions');
    await click('home');
    if(modes>11){
      await click('setup','heart');
      await p.locator('#config').waitFor();
      assert.equal(await p.locator('#config [name="humans"]').inputValue(),'2');
      await p.locator('#config [type=submit]').click();
      await p.waitForFunction(()=>DeepseaApp.state.screen==='play' && document.querySelector('.heart-next'));
    }else{
      await click('quick');await p.waitForSelector('.felt');
    }
    assert.deepEqual(errs,[]);
    console.log('PASS 网页入口',url,'玩法',modes,'资源请求',requests.length,'手册、音乐、酒馆、牌局');
  }finally{
    if(browser)await browser.close();
    if(site)site.close();
  }
})().catch(err=>{console.error(err);process.exitCode=1});
