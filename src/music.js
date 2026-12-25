/* 短谱用音频缓冲区无缝循环。长曲走媒体流，避免手机一次解码整张唱片。 */
(()=>{
'use strict';
let ctx, master, voice, pending=0, index=6, level=.36, playing=false, paused=false, mode='off', film=false, order='one';
const tracks=()=>window.DeepseaContent?.tracks||[];
// 本机载入的歌曲排在内置曲目之后。文件留在这台设备，不上传，也不进入存档备份。
const locals=[];
const MAX_SONGS=40,MAX_BYTES=80*1024*1024;
const all=()=>tracks().concat(locals);
const kind=t=>t?.format==='local'?'local':t?.format==='m4a'?'winter':'classic';
function resume(){
  if(!ctx||document.hidden||film)return;
  if(ctx.state!=='running')ctx.resume().catch(()=>{});
  if(voice?.media?.paused&&playing&&!paused)voice.media.play().catch(()=>{});
}
function init(){
  try{
    if(!ctx){
      const Context=window.AudioContext||window.webkitAudioContext;
      if(!Context)return false;
      ctx=new Context();
      master=ctx.createGain();
      master.gain.value=level;
      master.connect(ctx.destination);
    }
    resume();
    return true;
  }catch{return false}
}
function bytes(i){
  const node=document.getElementById('music-'+tracks()[i].id);
  if(!node)throw new Error('缺少配乐文件');
  const raw=atob(node.textContent), data=new Uint8Array(raw.length);
  for(let n=0;n<data.length;n++)data[n]=raw.charCodeAt(n);
  return data;
}
function fadeOut(time){
  const old=voice;
  if(!old)return;
  voice=null;
  clearInterval(old.timer);
  const now=ctx.currentTime, amp=old.output.gain;
  if(amp.cancelAndHoldAtTime)amp.cancelAndHoldAtTime(now);
  else amp.cancelScheduledValues(now);
  amp.setTargetAtTime(0,now,time/5);
  if(old.media){
    old.media.onerror=old.media.onended=null;
    const release=()=>{
      old.media.pause();
      old.media.removeAttribute('src');
      old.media.load();
      if(old.url)URL.revokeObjectURL(old.url);
      old.input.disconnect();old.output.disconnect();
    };
    if(document.hidden||film)release();else setTimeout(release,time*1000+30);
  }else if(old.source){
    old.source.onended=()=>old.output.disconnect();
    old.source.stop(now+time);
  }else if(old.output.disconnect)setTimeout(()=>old.output.disconnect(),time*1000+50);
}
function channel(kind, gain=1){
  fadeOut(.47);
  const output=ctx.createGain();
  output.gain.setValueAtTime(.0001,ctx.currentTime);
  output.gain.setTargetAtTime(gain,ctx.currentTime,.084);
  output.connect(master);
  mode=kind;
  return voice={output};
}
function fallback(i){
  if(['m4a','local'].includes(all()[i]?.format)){
    stop();
    window.dispatchEvent(new Event('deepsea-music-error'));
    return;
  }
  const track=tracks()[i], beat=60/track.bpm, lane=channel('score');
  let at=ctx.currentTime+.03, cursor=0;
  function note(midi, offset, duration, volume, wave){
    const osc=ctx.createOscillator(), env=ctx.createGain();
    osc.type=wave;
    osc.frequency.value=440*2**((midi-69)/12);
    env.gain.setValueAtTime(.0001,offset);
    env.gain.exponentialRampToValueAtTime(volume,offset+.02);
    env.gain.exponentialRampToValueAtTime(.0001,offset+duration);
    osc.connect(env);env.connect(lane.output);
    osc.start(offset);osc.stop(offset+duration+.03);
  }
  function schedule(){
    if(document.hidden||lane!==voice)return;
    if(at<ctx.currentTime)at=ctx.currentTime+.015;
    while(at<ctx.currentTime+1.6){
      const n=track.melody[cursor%track.melody.length];
      if(Number.isFinite(n)){
        note(track.root+12+n,at,1.55*beat,.16,track.wave||'sine');
        note(track.root+24+n,at+.01,.7*beat,.024,'sine');
      }
      if(cursor%4===0){
        const b=track.bass[Math.floor(cursor/4)%track.bass.length];
        if(Number.isFinite(b))note(track.root-12+b,at,2.2*beat,.19,'sine');
      }
      cursor++;at+=beat/2;
    }
  }
  schedule();lane.timer=setInterval(schedule,350);
}
async function decode(i, ticket){
  try{
    const track=all()[i],path=window.DEEPSEA_MEDIA?.music[track.id];
    let raw;
    if(track.file)raw=await track.file.arrayBuffer();
    else if(path){
      const response=await fetch(path);
      if(!response.ok)throw Error('暂时无法读取这首曲子');
      raw=await response.arrayBuffer();
    }else raw=bytes(i).buffer;
    if(ticket!==pending||!playing)return;
    const buffer=await ctx.decodeAudioData(raw);
    if(ticket!==pending||!playing)return;
    const lane=channel('audio',track.gain);
    lane.buffer=buffer;
    spin(lane,0);
  }catch{
    if(ticket===pending&&playing)fallback(i);
  }
}
// 缓冲区音源只能启动一次。暂停、跳转和换循环方式都在原声道上换一个新音源。
function spin(lane,offset){
  if(lane.source){lane.source.onended=null;try{lane.source.stop()}catch{}}
  const source=ctx.createBufferSource();
  source.buffer=lane.buffer;source.loop=order==='one';
  source.connect(lane.output);
  source.onended=()=>{if(lane===voice&&lane.source===source&&!source.loop&&playing&&!paused)advance()};
  lane.source=source;lane.from=offset;lane.since=ctx.currentTime;
  if(offset)source.start(0,offset);else source.start();
}
function advance(){
  const list=all().map((t,i)=>[t,i]).filter(([t])=>kind(t)===kind(all()[index])).map(x=>x[1]);
  play(list[(list.indexOf(index)+1)%list.length],true);
  window.dispatchEvent(new Event('deepsea-music-change'));
}
function duration(){
  const d=voice?.media?voice.media.duration:voice?.buffer?.duration;
  return Number.isFinite(d)&&d>0?d:0;
}
function position(){
  const d=duration();
  if(!d)return 0;
  if(voice.media)return Math.min(d,voice.media.currentTime||0);
  return paused?voice.from:(voice.from+ctx.currentTime-voice.since)%d;
}
function seek(to){
  const d=duration();
  if(!d||!playing)return false;
  to=Math.max(0,Math.min(d-.05,Number(to)||0));
  if(voice.media)voice.media.currentTime=to;
  else if(paused)voice.from=to;
  else spin(voice,to);
  return true;
}
function pause(on=!paused){
  if(!playing||!duration()||on===paused)return paused;
  if(on){
    const at=position();paused=true;
    if(voice.media)voice.media.pause();
    else{voice.from=at;voice.source.onended=null;voice.source.stop();voice.source=null}
  }else{
    paused=false;
    if(voice.media)voice.media.play().catch(()=>{});else spin(voice,voice.from);
    resume();
  }
  return paused;
}
async function stream(i,ticket){
  const track=all()[i], path=window.DEEPSEA_MEDIA?.music[track.id];
  let lane;
  try{
    const media=new Audio();
    media.loop=order==='one';
    media.onended=()=>{if(ticket===pending&&playing)advance()};
    const input=ctx.createMediaElementSource(media);
    lane=channel('loading',track.gain);
    Object.assign(lane,{media,input});input.connect(lane.output);
    if(track.file)lane.url=URL.createObjectURL(track.file);
    else if(!path)lane.url=URL.createObjectURL(new Blob([bytes(i)],{type:'audio/mp4'}));
    media.src=path||lane.url;
    media.onerror=()=>{if(ticket===pending&&playing)fallback(i)};
    media.onplaying=()=>{if(ticket===pending&&playing)mode='audio'};
    if(!film&&!document.hidden)await media.play();
  }catch(e){
    if(ticket!==pending||!playing||document.hidden||film)return;
    if(lane||e.name==='NotAllowedError')fallback(i);
    else decode(i,ticket);
  }
}
function play(i=index,again=false){
  if(!tracks().length||!init())return false;
  i=Math.max(0,Math.min(all().length-1,Math.trunc(Number(i))||0));
  if(playing&&i===index&&!again){if(paused)pause(false);resume();return true}
  index=i;playing=true;paused=false;mode='loading';
  const ticket=++pending;
  if(['m4a','local'].includes(all()[i].format)&&ctx.createMediaElementSource)stream(i,ticket);
  else if(ctx.createBufferSource && ctx.decodeAudioData)decode(i,ticket);
  else fallback(i);
  return true;
}
function stop(){pending++;playing=paused=false;mode='off';fadeOut(.19)}
function download(i=index){
  if(all()[i]?.format==='local')return false;
  const path=window.DEEPSEA_MEDIA?.music[tracks()[i]?.id];
  const album=tracks()[i].format==='m4a';
  const name=tracks()[i].title+(album?'（AI音乐-禁止商用）.m4a':'.ogg');
  if(path){
    const a=document.createElement('a');
    a.href=path;a.download=name;a.click();return;
  }
  const file=new Blob([bytes(i)],{type:album?'audio/mp4':'audio/ogg'});
  const url=URL.createObjectURL(file), a=document.createElement('a');
  a.href=url;a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}
// 歌曲存进浏览器的 IndexedDB，刷新后还在。隐私模式不开放时只在本次打开期间保留。
let shelf;
const open=()=>shelf??=new Promise((yes,no)=>{
  if(!window.indexedDB)return no(Error('不支持本地曲库'));
  const q=indexedDB.open('whale.councils.music',1);
  q.onupgradeneeded=()=>q.result.createObjectStore('songs',{keyPath:'key',autoIncrement:true});
  q.onsuccess=()=>yes(q.result);q.onerror=()=>no(q.error);q.onblocked=()=>no(Error('曲库被占用'));
});
async function desk(write,fn){
  const db=await open();
  return new Promise((yes,no)=>{
    const tx=db.transaction('songs',write?'readwrite':'readonly'),q=fn(tx.objectStore('songs'));
    tx.oncomplete=()=>yes(q.result);tx.onerror=tx.onabort=()=>no(tx.error);
  });
}
const song=(file,title,key)=>({id:'local-'+(key??'m'+Math.random().toString(36).slice(2)),key,title,file,format:'local',gain:.9,mood:'本机音乐',length:''});
const changed=()=>window.dispatchEvent(new Event('deepsea-music-library'));
const ready=desk(false,s=>s.getAll()).then(rows=>{
  for(const r of rows)if(r?.file instanceof Blob&&typeof r.title==='string')locals.push(song(r.file,r.title,r.key));
  if(locals.length)changed();
}).catch(()=>{});
async function addLocal(files){
  await ready;
  const result={added:0,skipped:0,kept:true,first:-1};
  for(const file of files){
    const fits=(file.type.startsWith('audio/')||/\.(mp3|m4a|aac|ogg|oga|opus|wav|flac|webm)$/i.test(file.name))&&file.size>0&&file.size<=MAX_BYTES&&locals.length<MAX_SONGS;
    if(!fits){result.skipped++;continue}
    const title=file.name.replace(/\.[^.]+$/,'').replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g,' ').trim().slice(0,60)||'未命名';
    let key;
    try{key=await desk(true,s=>s.add({title,file}))}catch{result.kept=false}
    locals.push(song(file,title,key));
    if(result.first<0)result.first=all().length-1;
    result.added++;
  }
  if(result.added)changed();
  return result;
}
async function removeLocal(id){
  const at=locals.findIndex(t=>t.id===id);
  if(at<0)return false;
  const i=tracks().length+at,[gone]=locals.splice(at,1);
  if(index===i){stop();index=6}else if(index>i)index--;
  if(gone.key!=null)await desk(true,s=>s.delete(gone.key)).catch(()=>{});
  changed();return true;
}
window.DeepseaMusic={
  play,stop,download,pause,seek,addLocal,removeLocal,ready,kind,
  get paused(){return paused},get position(){return position()},get duration(){return duration()},
  get library(){return all()},track:i=>all()[i]||tracks()[6]||tracks()[0],
  get order(){return order},
  set order(v){
    order=v==='list'?'list':'one';
    if(voice?.media)voice.media.loop=order==='one';
    if(voice?.source)voice.source.loop=order==='one';
  },
get mode(){return mode},get playing(){return playing},
  setFilm(active){film=active;visibility()},
  get current(){return index},get tracks(){return tracks()},
  set volume(v){
    level=Math.max(0,Math.min(.8,Number(v)||0));
    if(master)master.gain.setTargetAtTime(level,ctx.currentTime,.045);
  },
  get volume(){return level}
};
function visibility(){
  if(!ctx)return;
  if(document.hidden||film){
    voice?.media?.pause();
    ctx.suspend().catch(()=>{});
  }
  else if(playing&&!paused)resume();
}
document.addEventListener('visibilitychange',visibility);
window.addEventListener('pageshow',visibility);
window.addEventListener('pagehide',e=>{if(!e.persisted)stop()});
for(const evt of ['pointerdown','keydown'])document.addEventListener(evt,()=>{if(playing&&!paused)resume()},{passive:true});
})();
