'use strict';
// 实测 MP3 解码、流媒体切换、电影独占音频和离线回放，不依赖页面文案判断播放状态。
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

const args = process.argv.slice(2);
const web = args.find(x => /^https?:\/\//.test(x));
const url = web || pathToFileURL(path.resolve(args.find(x => x.endsWith('.html')) ||
  path.join(__dirname, '../dist/game.html'))).href;
const channel = args.includes('edge') ? 'msedge' : 'chrome';
const songs = ['圣诞轻响','星冕','月下追击','谐谑曲','追忆','逻辑的重量'];
const duration = [113.88,251.88,149.24,184.04,244,168.46];
(async () => {
  const browser = await chromium.launch({channel, headless:true, args:['--disable-background-networking','--enable-unsafe-swiftshader']});
  try {
    const p = await browser.newPage({
      offline: !web, hasTouch:true, reducedMotion:'reduce', viewport:{width:390,height:844}
    });
    const errors = [], requests = [];
    p.setDefaultTimeout(web ? 52000 : 15000);
    p.on('pageerror',e => errors.push(e.message));
    p.on('request',r => requests.push(r.url()));
    p.on('response',r => { if (r.status()>=400) errors.push([r.status(),r.url()]); });
    await p.addInitScript(() => {
      const make = AudioContext.prototype.createMediaElementSource;
      const connect = AudioNode.prototype.connect;
      window.activeBgm = null;
      window.playCount = 0;
      AudioContext.prototype.createMediaElementSource = function(el) {
        window.playerContext=this;window.activeBgm=el;window.playCount++;
        return make.call(this,el);
      };
      AudioNode.prototype.connect = function(...args) {
        const result=connect.apply(this,args);
        if (args[0]===this.context.destination && this instanceof GainNode) {
          const meter=this.context.createAnalyser();
          connect.call(this,meter);this.context.testMeter=meter;
        }
        return result;
      };
      window.hasSignal=()=>{
        const meter=window.playerContext?.testMeter;
        if (!meter)return false;
        const samples=new Float32Array(meter.fftSize);
        meter.getFloatTimeDomainData(samples);
        return samples.some(x=>Math.abs(x)>.001);
      };
    });
    const tap = async (a,v) => p.locator('[data-a="@'+a+'"]'+(v==null?'':'[data-v="'+v+'"]')+':visible').first().click();
    const current = () => p.evaluate(()=>({time:activeBgm.currentTime,duration:activeBgm.duration,index:DeepseaMusic.current,
      loop:activeBgm.loop,paused:activeBgm.paused,mode:DeepseaMusic.mode,created:playCount}));
    await p.goto(url,{waitUntil:'domcontentloaded'});
    await p.waitForSelector('.winter-start');
    await p.evaluate(()=>document.getElementById('opening-curtain')?.click());
    assert(!requests.some(s=>/\/media\/|\.(?:ogg|mp3|mp4)(?:[?#]|$)/.test(s)),'打开首页不应提前下载音视频');
    await tap('music');
    assert((await p.locator('.winter-rights').innerText()).includes('禁止商用'));
    assert.equal(await p.locator('.track-grid button').count(),6);
    for (let n=0;n<songs.length;n++) {
      const id=6+n;
      assert((await p.locator('.track-grid button').nth(n).innerText()).includes(songs[n]));
      await tap('track',id);
      await p.waitForFunction(()=>DeepseaMusic.mode==='audio'&&activeBgm.currentTime>.15&&hasSignal());
      const info=await current();
      assert(info.loop&&!info.paused&&info.index===id);
      assert(Math.abs(info.duration-duration[n])<.2,JSON.stringify(info));
      console.log('PASS',songs[n],info.duration.toFixed(2),'s');
    }
    await tap('track',6);
    await p.waitForFunction(()=>activeBgm.currentTime>.24&&hasSignal());
    const before=await current();
    await tap('track',6);
    await p.waitForTimeout(240);
    const after=await current();
    assert(after.time>before.time&&after.created===before.created);
    const vol=async val=>p.locator('#music-volume').evaluate((e,v)=>{e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))},''+val);
    await vol(0);await p.waitForTimeout(630);assert(!await p.evaluate(()=>hasSignal()));
    await vol(36);await p.waitForFunction(()=>hasSignal());
    if(!web) {
      const downloading=p.waitForEvent('download');
      await tap('musicexport');
      const d=await downloading;
      assert.equal(d.suggestedFilename(),'圣诞轻响（AI音乐-禁止商用）.mp3');
      assert.equal(await d.failure(),null);
    }
    await tap('close');
    if (!web) {
      await tap('world');await p.waitForSelector('.inn-actions');
      for(const id of ['west','east','main'])await tap('district',id);
      await tap('home');assert((await current()).time>after.time);
      assert.equal((await current()).created,after.created);
    }
    await tap('film');
    const moving=()=>p.waitForFunction(()=>{const v=document.querySelector('video');return v?.videoWidth>0&&v.currentTime>.22&&!v.paused});
    await moving();
    const paused=await current();assert(paused.paused,'放映时暂停留声机');
    await p.waitForTimeout(280);assert(Math.abs((await current()).time-paused.time)<.08);
    const result=await p.locator('video').evaluate(v=>[v.videoWidth,v.videoHeight,v.duration]);
    assert(result[0]>=1280&&Math.abs(result[2]-113.88)<.12);
    assert((await p.locator('.film-modal').innerText()).includes('直接使用'));
    assert((await p.locator('.winter-letter').textContent()).includes('高塔独塌之日，成败相论之时。'));
    if (!web) {
      await p.locator('video').evaluate(v=>v.currentTime=108);
      await p.waitForFunction(()=>{const v=document.querySelector('video');return v.currentTime>108.2&&v.readyState>=2});
    }
    for(const [width,height] of [[320,665],[390,844],[844,390],[1366,810]]) {
      await p.setViewportSize({width,height});
      const ok=await p.locator('video').evaluate(el=>{
        const r=el.getBoundingClientRect();
        return r.left>=-1&&r.right<=innerWidth+1&&r.height>130&&r.top>=0&&r.bottom<=innerHeight+2;
      });
      assert(ok,'视频超出屏幕 '+width+' × '+height);
    }
    await p.keyboard.press('Escape');
    await p.waitForFunction(t=>!activeBgm.paused&&activeBgm.currentTime>t+.1&&hasSignal(),paused.time);
    await tap('music');await tap('film','music');await moving();
    await p.locator('.film-modal [data-a="@music"]').click();
    await p.waitForFunction(()=>hasSignal()&&!activeBgm.paused);
    assert.equal((await current()).created,after.created);
    await tap('album','classic');await tap('track',0);
    await p.waitForFunction(()=>DeepseaMusic.mode==='audio'&&DeepseaMusic.current===0);
    await tap('album','winter');await tap('track',9);
    await p.waitForFunction(()=>DeepseaMusic.current===9&&hasSignal()&&activeBgm.currentTime>.15);
    await tap('stopmusic');
    await p.waitForTimeout(440);assert(!await p.evaluate(()=>DeepseaMusic.playing||hasSignal()));
    await tap('close');
    await p.evaluate(()=>DeepseaApp.route('@help','credit'));
    const credit=await p.locator('#overlay article').innerText();
    assert(songs.every(s=>credit.includes(s))&&credit.includes('直接使用')&&credit.includes('禁止商用'));
    if (!web)assert(!requests.some(s=>/^https?:/.test(s)));
    assert.deepEqual(errors,[]);
    console.log('PASS',channel,web?'网页':'本地','宣传片',result,'留声机、切歌、移动、音量、观影续播、授权与布局');
  } finally { await browser.close(); }
})().catch(e=>{ console.error(e);process.exitCode=1; });
