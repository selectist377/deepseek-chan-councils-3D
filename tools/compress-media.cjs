'use strict';
// 把原始素材压成游戏里用的版本。只有换素材时才需要运行，需要 sharp 与 ffmpeg（含 libaom）。
// 用法：node tools/compress-media.cjs <原始素材目录> [motion] [moods] [art] [stills] [plates] [audio] [film] [pdf]
// 原始素材保存在 git 记录里：git archive e7c618a characters src media docs | tar -x -C <原始素材目录>
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{spawn}=require('node:child_process');
const sharp=require('sharp');
const root=path.join(__dirname,'..'),moods=require('./moods.cjs');
const cast=moods.actors.filter(id=>id!=='user');
sharp.concurrency(2);

function ffmpeg(args,input){
  return new Promise((yes,no)=>{
    const p=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y',...args],{stdio:['pipe','ignore','pipe']});
    let err='';
    p.stderr.on('data',d=>err+=d);p.stdin.on('error',()=>{});
    p.on('error',no);p.on('close',code=>code?no(Error(err.slice(-800))):yes());
    p.stdin.end(input);
  });
}
const put=(name,data)=>{const p=path.join(root,name);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,data)};
const names=(dir,ext)=>fs.readdirSync(dir).filter(n=>n.endsWith(ext)).sort();

// 颜色与透明度各存一路，帧间只记变化的部分。
async function clip(from,to,crf){
  const {data,info}=await sharp(from,{animated:true}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const {delay}=await sharp(from,{animated:true}).metadata();
  const fps=1000*delay.length/delay.reduce((a,b)=>a+b);
  const tag='setparams=range=pc:color_primaries=bt709:color_trc=iec61966-2-1:colorspace=bt709';
  await ffmpeg(['-f','rawvideo','-pix_fmt','rgba','-s',info.width+'x'+info.pageHeight,'-r',fps.toFixed(3),'-i','-',
    '-filter_complex',`[0:v]split[a][b];[a]scale=out_color_matrix=bt709:out_range=full,format=yuv420p,${tag}[c];[b]alphaextract,format=gray,${tag}[d]`,
    '-map','[c]','-map','[d]','-c:v','libaom-av1','-crf',String(crf),'-b:v','0','-cpu-used','3','-row-mt','1','-threads','4',
    '-g','400','-lag-in-frames','25','-loop','0',path.join(root,to)],data);
}

// 风华合韵手册的插图原先转成了文本存放，体积多出四分之一。改回二进制并重压，文字、链接和版面不动。
async function manual(from,to){
  const raw=fs.readFileSync(from),text=raw.toString('latin1');
  const start=Number(text.match(/startxref\s+(\d+)\s+%%EOF\s*$/)[1]);
  const [,first,count]=text.slice(start).match(/^xref\s+(\d+) (\d+)\s/).map(Number);
  const rows=text.slice(start).match(/\d{10} \d{5} [nf]/g);
  if(first!==0||rows.length!==count)throw Error('无法识别的 PDF 结构');
  const places=rows.map((r,id)=>({id,at:Number(r.slice(0,10)),live:r.endsWith('n')})).filter(x=>x.live).sort((a,b)=>a.at-b.at);
  const out=[raw.subarray(0,places[0].at)];
  let size=out[0].length;
  for(const [i,item] of places.entries()){
    let part=raw.subarray(item.at,places[i+1]?.at??start);
    const head=part.toString('latin1').match(/^([\s\S]*?\/Filter )\[ \/ASCII85Decode \/DCTDecode \]([\s\S]*?\/Length )(\d+)([\s\S]*?>>\s*stream\r?\n)/);
    if(head){
      const packed=part.subarray(head[0].length,head[0].length+Number(head[3])).toString('latin1').replace(/\s|~>[\s\S]*$/g,'').replace(/z/g,'!!!!!');
      const bytes=[],pad=(5-packed.length%5)%5,full=packed+'u'.repeat(pad);
      for(let p=0;p<full.length;p+=5){
        let n=0;for(let k=0;k<5;k++)n=n*85+full.charCodeAt(p+k)-33;
        bytes.push(n/16777216&255,n>>>16&255,n>>>8&255,n&255);
      }
      const jpeg=Buffer.from(bytes.slice(0,bytes.length-pad));
      const lean=await sharp(jpeg).jpeg({quality:74,mozjpeg:true}).toBuffer(),best=lean.length<jpeg.length?lean:jpeg;
      part=Buffer.concat([Buffer.from(head[1]+'/DCTDecode'+head[2]+best.length+head[4],'latin1'),best,Buffer.from('\nendstream\nendobj\n')]);
    }
    item.now=size;size+=part.length;out.push(part);
  }
  for(const x of places)rows[x.id]=String(x.now).padStart(10,'0')+rows[x.id].slice(10);
  const tail=text.slice(start);
  out.push(Buffer.from('xref\n0 '+count+'\n'+rows.map(r=>r+' \n').join('')+tail.slice(tail.indexOf('trailer')).replace(/startxref\s+\d+/,'startxref\n'+size),'latin1'));
  put(to,Buffer.concat(out));
}

const jobs={
  motion:src=>cast.flatMap(id=>['idle','guess','smile'].flatMap(pose=>['wide','lite'].map(size=>{
    const file=`characters/motion/${id}/${pose}-${size}`;
    return ()=>fs.existsSync(path.join(src,file+'.webp'))&&clip(path.join(src,file+'.webp'),file+'.avif',pose==='idle'?(size==='wide'?38:36):34);
  }))),
  // 每位角色三张底图，每行四格。表情和道具的特效由 src/moods.js 在玩家本机画上去。
  moods:src=>cast.flatMap(id=>Object.entries(moods.cells).map(([pose,count])=>async()=>{
    if(!fs.existsSync(path.join(src,`characters/motion/${id}/${pose}-wide.webp`)))return;
    const {data,info}=await sharp(path.join(src,`characters/motion/${id}/${pose}-wide.webp`),{animated:true}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
    const [w,h]=moods.size,row=info.width*4,cells=[];
    for(let i=0;i<count;i++){
      const at=(Math.floor(i/count*info.pages)*info.pageHeight+(pose==='idle'?29:0))*row;
      cells.push({input:await sharp(data.subarray(at,at+400*row),{raw:{width:info.width,height:400,channels:4}}).resize(w,h).png().toBuffer(),
        left:i%4*w,top:(i>>2)*h});
    }
    const sheet=await sharp({create:{width:4*w,height:Math.ceil(count/4)*h,channels:4,background:'#00000000'}}).composite(cells).png().toBuffer();
    put(`characters/reactions/${id}/${pose}.avif`,await sharp(sheet).avif({quality:45,effort:6,chromaSubsampling:'4:2:0'}).toBuffer());
  })),
  art:src=>names(path.join(src,'characters'),'.png').map(n=>async()=>{
    const original=sharp(path.join(src,'characters',n));
    if(n==='whale-logo.png')put('characters/art/whale-logo.webp',await original.webp({lossless:true,effort:6}).toBuffer());
    else put('characters/art/'+n.replace('.png','.avif'),await original.avif({quality:53,effort:6,chromaSubsampling:'4:2:0'}).toBuffer());
  }),
  stills:src=>cast.flatMap(id=>['stand','guess-still','smile-still'].map(pose=>async()=>{
    const key='characters/motion/'+id+'/'+pose;
    if(!fs.existsSync(path.join(src,key+'.webp')))return;
    put(key+'.avif',await sharp(path.join(src,key+'.webp')).avif({quality:53,effort:6,chromaSubsampling:'4:2:0'}).toBuffer());
  })),
  plates:src=>names(path.join(src,'src/plates'),'.jpg').map(n=>async()=>{
    put('src/plates/'+n.replace('.jpg','.avif'),await sharp(path.join(src,'src/plates',n)).avif({quality:46,effort:5,chromaSubsampling:'4:2:0'}).toBuffer());
  }),
  audio:src=>names(path.join(src,'src/audio'),'.mp3').map(n=>()=>
    ffmpeg(['-i',path.join(src,'src/audio',n),'-map','0:a','-c:a','aac','-b:a','80k','-movflags','+faststart',path.join(root,'src/audio',n.replace('.mp3','.m4a'))])),
  film:src=>[()=>ffmpeg(['-i',path.join(src,'media/shengdan.mp4'),'-c:v','libx264','-preset','slower','-crf','34','-pix_fmt','yuv420p','-threads','8',
    '-c:a','aac','-b:a','96k','-movflags','+faststart',path.join(root,'media/shengdan.mp4')])],
  pdf:src=>[()=>manual(path.join(src,'docs/Fenghua-Heyun.pdf'),'docs/Fenghua-Heyun.pdf')]
};

if(require.main===module)(async()=>{
  const [src,...only]=process.argv.slice(2);
  if(!src||path.resolve(src)===root)throw Error('请给出原始素材目录，不能直接用项目目录');
  const list=(only.length?only:Object.keys(jobs)).flatMap(k=>jobs[k](path.resolve(src)));
  let next=0;
  await Promise.all(Array.from({length:Math.min(4,os.cpus().length>>2||1)},async()=>{while(next<list.length)await list[next++]()}));
  console.log('完成 '+list.length+' 个文件');
})().catch(error=>{console.error(error);process.exitCode=1});
