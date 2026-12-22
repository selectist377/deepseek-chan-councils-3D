'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const build = require('../build.js');
const ids = ['deepseek','chatgpt','claude','gemini','qianwen','zhipu','grok'];
const included = new Set(build.sourceFiles());
const html = fs.readFileSync(path.join(root,'index.html'),'utf8');
const media = JSON.parse(html.match(/window\.DEEPSEA_PORTRAITS=(.*?);\n/)[1]);
let thumbBytes=0, motionCount=0;
assert.deepEqual(Object.keys(media).sort(),[...ids].sort());
function frames(buf) {
  assert.equal(buf.toString('ascii',0,4),'RIFF');
  assert.equal(buf.toString('ascii',8,12),'WEBP');
  assert.equal(buf.readUInt32LE(4)+8,buf.length);
  const result={ms:0,count:0};
  for(let i=12;i+8<=buf.length;){
    const tag=buf.toString('ascii',i,i+4),n=buf.readUInt32LE(i+4);
    assert(i+n+8<=buf.length);
    if(tag==='VP8X'){
      result.width=buf.readUIntLE(i+12,3)+1;
      result.height=buf.readUIntLE(i+15,3)+1;
      result.alpha=!!(buf[i+8]&16);
    }else if(tag==='ANIM')result.loop=buf.readUInt16LE(i+12);
    else if(tag==='ANMF'){
      result.ms+=buf.readUIntLE(i+20,3);
      result.count++;
    }else if(tag==='EXIF'||tag==='XMP ')assert.fail('立绘不应带生成流程或设备信息');
    i+=8+n+(n&1);
  }
  return result;
}
for (const id of ids) {
  const entries=Object.entries(media[id]);
  assert.equal(entries.length,12);
  for(const [action,url] of entries){
    const file='characters/motion/'+id+'/'+action+'.webp';
    assert.equal(url.split('?')[0],file);
    assert(included.has(file),'源码包缺少 '+file);
    const buf=fs.readFileSync(path.join(root,file)),m=frames(buf);
    assert(m.alpha,file+' 没有透明背景');
    if(action==='thumb')thumbBytes+=buf.length;
    if(!/-(lite|wide)$/.test(action)){
      assert.equal(m.count,0,file);
      continue;
    }
    const idle=action.startsWith('idle'),light=action.endsWith('-lite');
    assert.equal(m.loop,idle?0:1,file);
    assert.equal(m.width,light?288:480,file);
    assert(m.count>=29&&m.count<=55,file);
    assert(m.ms>(idle?4380:2450)&&m.ms<(idle?4610:2750),file);
    if(light)assert(buf.length<(idle?1800000:950000),file+' 超过轻量资源上限');
    motionCount++;
  }
}
assert.equal(motionCount,42);
assert(thumbBytes<180000);
assert(!html.includes('data:image/webp;base64,'));
assert(!html.includes('type="image/webp" id="cast-'));
console.log('PASS 七人立绘 · 42 段透明 WebP，循环次数、时长、尺寸、轻量资源体积和网页按需加载清单通过');
