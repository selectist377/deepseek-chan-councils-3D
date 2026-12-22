/* 短谱用音频缓冲区无缝循环。长曲走媒体流，避免手机一次解码整张唱片。 */
(()=>{
'use strict';
let ctx, master, voice, pending=0, index=6, level=.36, playing=false, mode='off', film=false;
const tracks=()=>window.DeepseaContent?.tracks||[];
function resume(){
  if(!ctx||document.hidden||film)return;
  if(ctx.state!=='running')ctx.resume().catch(()=>{});
  if(voice?.media?.paused&&playing)voice.media.play().catch(()=>{});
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
    old.media.onerror=null;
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
  if(tracks()[i].format==='mp3'){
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
    const path=window.DEEPSEA_MEDIA?.music[tracks()[i].id];
    let raw;
    if(path){
      const response=await fetch(path);
      if(!response.ok)throw Error('暂时无法读取这首曲子');
      raw=await response.arrayBuffer();
    }else raw=bytes(i).buffer;
    if(ticket!==pending||!playing)return;
    const buffer=await ctx.decodeAudioData(raw);
    if(ticket!==pending||!playing)return;
    const lane=channel('audio',tracks()[i].gain), source=ctx.createBufferSource();
    source.buffer=buffer;
    source.loop=true;
    source.connect(lane.output);
    lane.source=source;
    source.start();
  }catch{
    if(ticket===pending&&playing)fallback(i);
  }
}
async function stream(i,ticket){
  const track=tracks()[i], path=window.DEEPSEA_MEDIA?.music[track.id];
  let lane;
  try{
    const media=new Audio();
    media.loop=true;
    const input=ctx.createMediaElementSource(media);
    lane=channel('loading',track.gain);
    Object.assign(lane,{media,input});input.connect(lane.output);
    if(!path)lane.url=URL.createObjectURL(new Blob([bytes(i)],{type:'audio/mpeg'}));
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
function play(i=index){
  if(!tracks().length||!init())return false;
  i=Math.max(0,Math.min(tracks().length-1,Math.trunc(Number(i))||0));
  if(playing&&i===index){resume();return true}
  index=i;playing=true;mode='loading';
  const ticket=++pending;
  if(tracks()[i].format==='mp3'&&ctx.createMediaElementSource)stream(i,ticket);
  else if(ctx.createBufferSource && ctx.decodeAudioData)decode(i,ticket);
  else fallback(i);
  return true;
}
function stop(){pending++;playing=false;mode='off';fadeOut(.19)}
function download(i=index){
  const path=window.DEEPSEA_MEDIA?.music[tracks()[i]?.id];
  const mp3=tracks()[i].format==='mp3';
  const name=tracks()[i].title+(mp3?'（AI音乐-禁止商用）.mp3':'.ogg');
  if(path){
    const a=document.createElement('a');
    a.href=path;a.download=name;a.click();return;
  }
  const file=new Blob([bytes(i)],{type:mp3?'audio/mpeg':'audio/ogg'});
  const url=URL.createObjectURL(file), a=document.createElement('a');
  a.href=url;a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}
window.DeepseaMusic={
  play,stop,download,get mode(){return mode},get playing(){return playing},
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
  else if(playing)resume();
}
document.addEventListener('visibilitychange',visibility);
window.addEventListener('pageshow',visibility);
window.addEventListener('pagehide',e=>{if(!e.persisted)stop()});
for(const evt of ['pointerdown','keydown'])document.addEventListener(evt,()=>{if(playing)resume()},{passive:true});
})();
