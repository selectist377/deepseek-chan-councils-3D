'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const build = require('../build.js');
const ids = ['deepseek','chatgpt','claude','gemini','qianwen','zhipu','grok','kimi','minimax'];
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
// AVIF 动图是 ISO 媒体文件：颜色和透明度各一条轨道，帧数在 stsz，时长在 mdhd。
function sequence(buf) {
  const boxes=(from,to)=>{
    const list=[];
    for(let i=from;i+8<=to;){
      const size=buf.readUInt32BE(i),type=buf.toString('latin1',i+4,i+8);
      assert(size>=8&&i+size<=to,'文件不完整');
      list.push({type,at:i+8,end:i+size});i+=size;
    }
    return list;
  };
  const dig=(box,...names)=>names.reduce((b,n)=>b&&boxes(b.at,b.end).find(x=>x.type===n),box);
  const top=boxes(0,buf.length);
  assert.equal(top[0].type,'ftyp');
  assert(buf.toString('latin1',top[0].at,top[0].end).includes('avis'),'不是动图');
  const tracks=boxes(...(({at,end})=>[at,end])(top.find(x=>x.type==='moov'))).filter(x=>x.type==='trak').map(t=>{
    const head=dig(t,'tkhd'),clock=dig(t,'mdia','mdhd'),frames=dig(t,'mdia','minf','stbl','stsz'),v1=buf[clock.at]===1;
    return {width:buf.readUInt32BE(head.end-8)>>>16,height:buf.readUInt32BE(head.end-4)>>>16,count:buf.readUInt32BE(frames.at+8),
      ms:1000*(v1?Number(buf.readBigUInt64BE(clock.at+24)):buf.readUInt32BE(clock.at+16))/buf.readUInt32BE(clock.at+(v1?20:12))};
  });
  assert.equal(tracks.length,2,'颜色和透明度应各有一条轨道');
  assert.deepEqual(tracks[0],tracks[1]);
  return tracks[0];
}
for (const id of ids) {
  const entries=Object.entries(media[id]);
  assert.equal(entries.length,['kimi','minimax'].includes(id)?18:12);
  for(const [action,url] of entries){
    const moving=/-(lite|wide)$/.test(action),avif=moving||action==='stand'||action.endsWith('-still');
    const file='characters/motion/'+id+'/'+action+(avif?'.avif':'.webp');
    assert.equal(url.split('?')[0],file);
    assert(included.has(file),'源码包缺少 '+file);
    const buf=fs.readFileSync(path.join(root,file));
    if(!moving&&avif){
      assert.equal(buf.toString('ascii',4,12),'ftypavif',file);
      assert(buf.includes('urn:mpeg:mpegB:cicp:systems:auxiliary:alpha'),file+' 没有透明背景');
      const i=buf.indexOf('ispe');
      assert(i>0);assert.equal(buf.readUInt32BE(i+12),action==='stand'?(id==='chatgpt'?816:930):400);
      continue;
    }
    if(!moving){
      const still=frames(buf);
      if(action.startsWith('ace-')){
        assert.equal(buf.toString('ascii',12,16),'VP8 ',file);
        assert((buf.readUInt16LE(26)&0x3fff)>=500,file);
        assert((buf.readUInt16LE(28)&0x3fff)>=640,file);
      }else if(action==='apple'||action.startsWith('stamp-')){
        assert.equal(buf.toString('ascii',12,16),'VP8 ',file);
        assert.equal(buf.readUInt16LE(26)&0x3fff,384,file);
        assert.equal(buf.readUInt16LE(28)&0x3fff,384,file);
      }else assert(still.alpha,file+' 没有透明背景');
      if(action==='thumb')thumbBytes+=buf.length;
      assert.equal(still.count,0,file);
      continue;
    }
    const m=sequence(buf);
    const idle=action.startsWith('idle'),light=action.endsWith('-lite');
    assert.equal(m.width,light?288:480,file);
    assert(m.count>=29&&m.count<=55,file);
    assert(m.ms>(idle?4380:2450)&&m.ms<(idle?4610:2750),file);
    assert.equal(m.height,idle?(light?460:768):(light?240:400),file);
    assert(buf.length<(light?(idle?450000:150000):(idle?1200000:350000)),file+' 超过体积上限');
    motionCount++;
  }
}
assert.equal(motionCount,54);
assert(thumbBytes<180000);
assert(!html.includes('data:image/webp;base64,'));
assert(!/type="image\/\w+" id="cast-/.test(html));
console.log('PASS 九人立绘 · 54 段透明 AVIF 动图，帧数、时长、尺寸、资源体积和网页按需加载清单通过');
