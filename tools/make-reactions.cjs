'use strict';
// 用项目原有的七组透明表演做动作帧。只有重做动图时需要 sharp >= 0.34.3。
// 每条动作独立编码，玩家没有点到的表情不占网络和解码资源。
const path = require('node:path');
const fs = require('node:fs');
const root = path.join(__dirname, '..', 'characters');
const faces = {
  deepseek: [115, 68], chatgpt: [122, 57], claude: [120, 54],
  gemini: [118, 69], qianwen: [121, 61], zhipu: [120, 65], grok: [134, 80],
  user: [120, 105]
};
const clips = {
  idle: ['idle', 18, 250], guess: ['guess', 14, 180], smile: ['smile', 14, 190],
  love: ['smile', 12, 130], angry: ['guess', 12, 130], bravo: ['smile', 12, 130],
  play: ['guess', 10, 110], tomato: ['guess', 10, 140], egg: ['guess', 10, 140],
  cake: ['smile', 10, 140], glass: ['guess', 10, 140], duck: ['smile', 10, 140]
};
module.exports = {names:Object.keys(clips), actors:Object.keys(faces)};
const tau = Math.PI * 2;
const heart = '<path fill="#ff5380" stroke="#ffe4dc" stroke-width="2" d="M0-6C-15-23-28-3 0 15C28-3 15-23 0-6Z"/>';
const gleam = '<path fill="#ffe580" stroke="white" stroke-width="1.6" d="M0-16Q3-3 14 0Q3 3 0 16Q-3 3-14 0Q-3-3 0-16Z"/>';
const duck = '<g stroke="#8c5128" stroke-width="2" stroke-linejoin="round"><path fill="#ffce3c" d="M-20 0Q-14 5-7 1A12 12 0 1 1 14 0C26 20-18 24-20 0"/><path d="M14-7L24-6Q21 1 13-2" fill="#ff852f"/><circle cx="9" cy="-10" r="1.7"/><path fill="#ffe97c" d="M-10 5Q-5 15 7 7Q5 2-10 5"/></g>';
const spot = (x,y,r,color,edge='none',stroke=2)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" stroke="${edge}" stroke-width="${stroke}"/>`;
const place = (art,x,y,scale=1,deg=0)=>`<g transform="translate(${x} ${y}) rotate(${deg}) scale(${scale})">${art}</g>`;
const repeat = (n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');

function sailor(name,t) {
  const wink = name==='idle' && t>.65 && t<.8;
  const hit = ['egg','glass','tomato'].includes(name);
  const happy = ['bravo','smile','cake','love','duck'].includes(name);
  const face = [-1,1].map(side=>{
    const eye = hit?'<path d="M-9-10L8 0L-9 10"/>':wink?'<path d="M-8 0L8 0"/>':happy?
      '<path d="M-10 2Q0-16 10 2"/>':`<ellipse rx="6" ry="10" fill="#102443"/>${spot(2,-5,1.7,'#fff','white')}`;
    const brow = ['angry','guess'].includes(name)?'<path d="M-12-21L9-16"/>':'';
    return `<g transform="translate(${side*27} 0) scale(${-side} 1)" stroke="#102443" stroke-width="4" stroke-linecap="round" fill="none">${eye}${brow}<ellipse cy="15" cx="-13" rx="10" ry="5" stroke="none" fill="#f88b82"/></g>`;
  }).join('');
  return place(`<g stroke="#172943" stroke-width="4" stroke-linejoin="round">
    <path fill="#0e5b83" d="M-51 99Q-52 34 0 38T51 99"/><path fill="#fff8da" d="M-45 53L0 81L45 53"/>
    <path fill="#f25e51" d="M-8 69H8L13 97H-13Z"/>
    <path fill="#36a6c3" d="M-18-59Q-43-65-37-84Q-12-85 0-70Q12-85 37-84Q44-65 18-59"/>
    <ellipse rx="76" ry="66" fill="#1676a6"/><ellipse cy="-15" rx="68" ry="46" fill="#32add0" stroke="none"/>
    <ellipse cy="8" rx="60" ry="42" fill="#ffddb2"/><path d="M-62-3Q-50-41 0-36Q53-40 62-3Q46-6 35-18L30-9Q10-16 5-23L-8-7L-7-18Q-30-6-62-3Z" fill="#15344f"/>
    <path d="${hit?'M-5 24Q0 15 6 24':happy?'M-9 17Q0 35 9 17Z':'M-6 19Q0 24 6 19'}" fill="#ee605e" stroke-linecap="round"/></g>
    ${face}<g transform="rotate(-7 0 -45)"><rect x="-36" y="-58" width="72" height="28" rx="5" fill="#ffdd83" stroke="#782f2c" stroke-width="2"/>
    <text x="0" y="-36" font-size="24" font-family="Arial,sans-serif" font-weight="bold" text-anchor="middle" fill="#17324b">user</text></g>`,
    120,105+Math.sin(t*tau)*3,1,Math.sin(t*tau)*(hit?8:3));
}

function effect(name, id, t){
  const [x,y] = faces[id], wave=Math.sin(t*tau), punch=Math.sin(t*Math.PI), jump=4*t*(1-t);
  const stars = repeat(5,i=>{
    const a=i*2.4 + t*1.7;
    return place(gleam,x+Math.cos(a)*(53+20*t),y+Math.sin(a)*(36+17*t),(.3+.42*punch)*(1-i*.06),30*wave);
  });
  if(name==='idle'||name==='smile')return '';
  if(name==='guess')return place('<path d="M-10-9Q-9-22 5-18C15-15 14-6 5 0Q0 3 0 7M0 16V17" fill="none" stroke-width="8" stroke="#fff6bf" stroke-linecap="round"/>',x+50,y-25+3*wave,.79,12+11*wave);
  if(name==='love')return repeat(5,i=>{const a=(t+i/5)%1;return place(heart,x+(i%2?1:-1)*(47+8*Math.sin(a*tau)),y+58-118*a,.3+Math.sin(a*Math.PI)*.7,20*wave)});
  if(name==='angry')return place(repeat(4,i=>place('<path stroke="#fff1df" stroke-width="9" fill="none" d="M-14-3Q-4-3-4-14"/><path stroke="#fc4a3d" stroke-width="5" fill="none" d="M-14-3Q-4-3-4-14"/>',0,0,1,i*90)),x+39,y-29,1+.2*wave,-12+8*wave);
  if(name==='bravo')return stars+repeat(12,i=>place(`<rect x="-2" y="-5" width="4" height="10" rx="1" fill="${['#ff8a87','#ffd766','#64efec'][i%3]}"/>`,12+19*i,((i*.34+t)%1)*197,1,t*580+i*91));
  if(name==='play')return stars+place(`<rect x="-21" y="-30" width="42" height="60" rx="5" fill="#fff7da" stroke="#c49457" stroke-width="2"/>${heart}`,x+30+40*t,155-95*jump,1-t*.23,-24+t*90);
  const splash = (color,edge)=>repeat(11,i=>{
    const a=1.71*i, r=18+(i%3+2)*22*Math.sin(Math.min(t*1.5,1)*Math.PI/2);
    return spot(x+Math.sin(a)*r,y-10+Math.cos(a)*r+103*t*t,(1-t)*((i%4)+4),color,edge,1);
  });
  const front=1+.35*Math.exp(-6*t)*Math.sin(t*16);
  if(name==='tomato')return splash('#fe5845','#bb3732')+place(`<path fill="#f94337" stroke="#a32b35" stroke-width="2" d="M-27-1C-35-19-5-21 0-15C19-23 30-11 23 1Q18 11 17 24Q13 33 10 21L9 10Q2 18-13 12Q-23 22-25 13Z"/>
    <path fill="#78b346" d="M-6-15L-14-23L-1-19L4-25L6-18L16-15L-2-12L-9-7Z"/>${spot(-15,-7,4,'#ffa38b')}`,x+21,y-28+30*t*t,front,-23+10*t);
  if(name==='egg')return splash('#fff7ce','#ffd572')+place(`<path fill="white" stroke="#efd2ad" stroke-width="2" d="M-19-12Q1-27 24-11Q33 3 16 12L13 26Q7 32 5 13Q-5 8-14 18Q-32 20-19-12Z"/>${spot(1,-2,12,'#ffb314','#f18d19')}${spot(-4,-6,3,'#fff7bd')}`,x-19,y-26+t*39,front,5*wave);
  if(name==='cake')return splash('#fff1e0','#ff9cba')+place(`<path d="M-30 1Q-32-12-18-14Q0-31 18-11Q35-9 32 5L28 14Q23 25 19 9Q9 5 3 10Q-2 28-6 12Q-19 14-30 1Z" fill="#fffaf0" stroke="#ffaac1" stroke-width="3"/>${spot(0,-17,9,'#ec3b52','#aa2747')}<path d="M0-22Q1-35 7-32" stroke="#61a04c" stroke-width="4" fill="none"/>`,x,y-27+t*8,front,-10);
  if(name==='glass')return splash('#6adeff','#d4faff')+repeat(4,i=>place('<path fill="#82ddff" stroke="#effffd" stroke-width="2" d="M0-8Q14 8 0 10Q-14 8 0-8Z"/>',x+(i%2?1:-1)*(27+6*i),y-29+78*t*t+7*i,.96-t*.4,0));
  if(name==='duck')return stars+place(duck,x-38+83*t,Math.max(21,y-31-21*jump),1.23-.25*t,wave*25);
  throw Error(name);
}
async function make(id) {
  const sharp = require('sharp');
  const source = {};
  if(id!=='user')for(const pose of ['idle','guess','smile']){
    const full=await sharp(path.join(root,'motion',id,pose+'-wide.webp'),{animated:true}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
    const h=full.info.pageHeight;
    source[pose] = Array.from({length:full.info.pages},(_,i)=>{
      const start=(i*h+(pose==='idle'?29:0))*480*4;
      return full.data.subarray(start,start+480*400*4);
    });
  }
  const folder=path.join(root,'reactions',id);
  fs.mkdirSync(folder,{recursive:true});
  let bytes=0;
  for(const [name,[pose,count,delay]] of Object.entries(clips)){
    const width=name==='idle'?264:name==='smile'||name==='guess'?240:192,height=width*5/6;
    const frames=[],details=[];
    const onlyFocus=process.argv.includes('--focus');
    if(onlyFocus&&id==='user')continue;
    for(let i=0;i<count;i++){
      const t=i/count;
      const svg=Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 200" width="480" height="400">${id==='user'?sailor(name,t):''}${effect(name,id,t)}</svg>`);
      const base=id==='user'?sharp(svg):sharp(source[pose][Math.floor(t*source[pose].length)],{raw:{width:480,height:400,channels:4}});
      const pic=id==='user'?base:base.composite([{input:svg}]);
      const raw=await pic.ensureAlpha().raw().toBuffer();
      const frame=sharp(raw,{raw:{width:480,height:400,channels:4}});
      if(!onlyFocus)frames.push(await frame.clone().resize(width,height).raw().toBuffer());
      if(id!=='user')details.push({
        input:await frame.resize(408,340).raw().toBuffer(),raw:{width:408,height:340,channels:4},
        left:i%4*408,top:Math.floor(i/4)*340
      });
    }
    // 特写只需当前角色当前动作的一张帧图。索引与 GIF 一一对应，切近景不重启动画。
    if(details.length){
      const sheet=sharp({create:{width:408*4,height:Math.ceil(count/4)*340,channels:4,background:'#00000000'}});
      const {size}=await sheet.composite(details).webp({quality:78,alphaQuality:86,effort:4})
        .toFile(path.join(folder,name+'.webp'));
      bytes+=size;
    }
    if(onlyFocus)continue;
    const anim=sharp(Buffer.concat(frames),{raw:{width,height:height*count,pageHeight:height,channels:4}});
    const {size}=await anim.gif({loop:0,delay:Array(count).fill(delay),colours:128,effort:6,dither:.07,interFrameMaxError:4}).toFile(path.join(folder,name+'.gif'));
    bytes+=size;
  }
  console.log(id, Object.keys(clips).length, Math.round(bytes/1024)+' KiB');
}
if(require.main===module)(async()=>{
  const selected=process.argv.slice(2).filter(a=>!a.startsWith('--'));
  for(const id of Object.keys(faces))if(!selected.length||selected.includes(id))await make(id);
})().catch(error=>{console.error(error); process.exitCode=1});
