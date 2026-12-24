#!/usr/bin/env node
/* Node port of build.py: single-file offline build for the Windows/Linux toolchain. */
'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto'),zlib=require('zlib');
const ROOT=__dirname,TITLE='对议牌';
const HTML=path.join(ROOT,TITLE+'.html');
const ARCHIVE=path.join(ROOT,TITLE+'-源码.zip');
const SCRIPTS=['lang','core','voices','duel','orbit','seats','tokens','banquet','heart','whispers','harmony','pursuit','narrative','guidebook','manual-rules','clock','piano','music','comics','display','pictures','table-cards','world','portraits','shell','arcade','tea-ui','controls','court','social','round-gifs','round-art','round-pieces','round-scene','round-social','round-table','expedition','brain'];
const COMIC_FILES=fs.readdirSync(path.join(ROOT,'characters/comics')).filter(n=>n.endsWith('.webp')).sort().map(n=>({key:n.slice(0,-5),file:'characters/comics/'+n}));
const ONLINE=['rooms/table.js','src/heart-channel.js','src/temporary.js','src/heart-service.js','src/room-view.js','src/heart-online.js'];
const ART=['deepseek','chatgpt','claude','gemini','qianwen','zhipu','grok','whale-logo'];
const POSES=['thumb','poster','stand','table','guess-still','smile-still','idle-lite','guess-lite','smile-lite','idle-wide','guess-wide','smile-wide'];
const CAST_FILES=ART.slice(0,-1).flatMap(id=>POSES.map(pose=>({id,pose,file:'characters/motion/'+id+'/'+pose+'.webp'})));
const reactions=require('./tools/make-reactions.cjs');
const GIF_FILES=reactions.actors.flatMap(id=>reactions.names.map(pose=>({id,pose,file:'characters/reactions/'+id+'/'+pose+'.gif'})));
const CLOSE_FILES=GIF_FILES.filter(x=>x.id!=='user').map(x=>({...x,file:x.file.replace(/\.gif$/,'.webp')}));
const FILM='media/shengdan.mp4',POSTER='media/cover.jpg';
const STAMP=new Date(Date.UTC(2026,11,23,0,0,0));
const read=n=>fs.readFileSync(path.join(ROOT,n));
// 英文词典。网页首次切到英文时才下载，离线版直接内嵌。
const PACK='lang/en.js';
const dictionary=()=>JSON.stringify(Object.fromEntries(Object.values(JSON.parse(read('lang/en.json'))).flatMap(o=>Object.entries(o).filter(([,en])=>en!==null)))).replace(/</g,'\\u003c');
const readText=n=>read(n).toString('utf8');
const digest=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');

function buildHtml(web=false){
 const notes=readText('input/notes.md');
 const parts=notes.split(/^## (.+)\r?\n/m);
 const drafts=[];
 for(let i=1;i<parts.length;i+=2)drafts.push([parts[i].trim(),(parts[i+1]||'').trim()]);
 if(drafts.length!==25)throw new Error('Expected 25 drafts, got '+drafts.length);
 let css=['style.css','world.css','heart.css','winter.css','portraits.css'].map(n=>readText('src/'+n)).join('\n');
 if(web)css+='\n'+readText('src/heart-online.css');
 css+='\n'+readText('src/social.css')+'\n'+readText('src/saloon.css');
 css+='\n'+readText('src/round-table.css')+'\n'+readText('src/harmony.css')+'\n'+readText('src/pursuit.css')+'\n'+readText('src/lounge.css');
 // 仅转换样式表的视口长度。未指定画幅时仍用浏览器自己的动态视口单位。
 css=css.replace(/(-?(?:\d*\.)?\d+)(d?v[wh])\b/g,'calc($1 * var(--game-$2,1$2))');
 const scene=read('src/harbor.svg').toString('base64');
 css=css.replace(/__HARBOR__/g,'data:image/svg+xml;base64,'+scene);
 const icon=read('native/icons/councils.png').toString('base64');
 const favicon='<link rel="icon" type="image/png" href="data:image/png;base64,'+icon+'">';
 const payloads=web?'':ART.map(name=>'<script type="application/octet-stream" id="art-'+name+'">'+read('characters/'+name+'.png').toString('base64')+'</script>').join('\n');
 const payload=(id,source)=>'<script type="'+(source.endsWith('.ogg')?'audio/ogg':source.endsWith('.mp3')?'audio/mpeg':'image/jpeg')+'" id="'+id+'">'+read(source).toString('base64')+'</script>';
 const tracks=fs.readdirSync(path.join(ROOT,'src/audio')).filter(n=>/\.(ogg|mp3)$/.test(n)).sort();
 // 网页仅列出带版本的资源路径。离线包保留原画，动作只内嵌轻量档。
 const poses={},animated=[];
 for(const {id,pose,file} of CAST_FILES){
  if(!web&&pose.endsWith('-wide'))continue;
  const key='cast-'+id+'-'+pose;
  if(!web)animated.push('<script type="image/webp" id="'+key+'">'+read(file).toString('base64')+'</script>');
  (poses[id]??={})[pose]=web?file+'?v='+digest(path.join(ROOT,file)).slice(0,10):key;
 }
 const gifs={},closeups={};
 for(const {id,pose,file} of GIF_FILES){
   const key='react-'+id+'-'+pose;
   if(!web)animated.push('<script type="image/gif" id="'+key+'">'+read(file).toString('base64')+'</script>');
   (gifs[id]??={})[pose]=web?file+'?v='+digest(path.join(ROOT,file)).slice(0,10):key;
 }
 for(const {id,pose,file} of CLOSE_FILES){
   const key='detail-'+id+'-'+pose;
   if(!web)animated.push('<script type="image/webp" id="'+key+'">'+read(file).toString('base64')+'</script>');
   (closeups[id]??={})[pose]=web?file+'?v='+digest(path.join(ROOT,file)).slice(0,10):key;
 }
 const comics={};
 for(const {key,file} of COMIC_FILES){
   if(!web)animated.push('<script type="image/webp" id="comic-'+key+'">'+read(file).toString('base64')+'</script>');
   comics[key]=web?file+'?v='+digest(path.join(ROOT,file)).slice(0,10):'comic-'+key;
 }
 const lib={};
 require('node:vm').runInNewContext(readText('src/narrative.js'),{window:lib});
 const expectedMusic=lib.DeepseaContent.tracks.map(t=>t.id+'.'+(t.format||'ogg')).sort();
 if(tracks.length!==12||tracks.join('|')!==expectedMusic.join('|'))throw new Error('曲目清单与 src/audio 不一致');
 const audio=web?'':tracks.map(f=>payload('music-'+f.slice(0,-4),'src/audio/'+f)).join('\n');
 const shotNames=fs.readdirSync(path.join(ROOT,'src/plates')).filter(n=>n.endsWith('.jpg')).sort().map(n=>n.slice(0,-4));
 const plates=web?'':shotNames.map(n=>payload('shot-'+n,'src/plates/'+n+'.jpg')).join('\n');
  const rulePlans=[...require('./qa/manual-plan-modes.cjs'),...require('./qa/manual-plan-specials.cjs')];
 const guidePlans=require('./qa/manual-plan-tour.cjs');
 const planEntry=({file,title,caption,ann})=>({file,title,caption,notes:ann.map(x=>x.label)});
 const ruleShots=Object.fromEntries(rulePlans.map(({key,shots})=>[key,shots.map(planEntry)]));
 const tours=guidePlans.map(({key,heading,shots})=>({key,heading,shots:shots.map(planEntry)}));
 const expected=[...rulePlans,...guidePlans].flatMap(p=>p.shots.map(s=>s.file.slice(0,-4))).sort();
 if(new Set(expected).size!==expected.length||expected.join('|')!==shotNames.join('|'))throw new Error('手册拍摄清单与 src/plates 文件不一致');
 const emit=obj=>JSON.stringify(obj).replace(/</g,'\\u003c');
 const media=web?{
   art:Object.fromEntries(ART.map(n=>[n,'characters/'+n+'.png'])),
   music:Object.fromEntries(tracks.map(f=>[f.slice(0,-4),'src/audio/'+f])),
   shots:Object.fromEntries(shotNames.map(n=>[n,'src/plates/'+n+'.jpg?v='+digest(path.join(ROOT,'src/plates/'+n+'.jpg')).slice(0,10)]))
 }:null;
 if(web)fs.writeFileSync(path.join(ROOT,PACK),'window.DEEPSEA_EN='+dictionary()+';\n','utf8');
 else animated.push('<script type="application/json" id="lang-en">'+dictionary()+'</script>');
 const data=`const DRAFTS=${emit(drafts)};
 window.DEEPSEA_FILM=${emit(FILM)};
 window.DEEPSEA_MEDIA=${emit(media)};
 window.DEEPSEA_LANG=${emit(web?PACK+'?v='+digest(path.join(ROOT,PACK)).slice(0,10):null)};
 window.DEEPSEA_PORTRAITS=${emit(poses)};
 window.INN_REACTIONS=${emit(gifs)};
 window.INN_CLOSEUPS=${emit(closeups)};
 window.INN_COMICS=${emit(comics)};
 window.DEEPSEA_TOUR=${emit(tours)};
 window.DEEPSEA_MANUAL_RULES=${emit(ruleShots)};
 window.DEEPSEA_SHOTS=Object.create(null);
 for(const name of ${emit(shotNames)}){
  let url;
  Object.defineProperty(window.DEEPSEA_SHOTS,name,{enumerable:true,get(){
   if(window.DEEPSEA_MEDIA)return window.DEEPSEA_MEDIA.shots[name];
   if(url)return url;
   const raw=document.getElementById('shot-'+name).textContent;
   if(typeof URL.createObjectURL!=='function')return 'data:image/jpeg;base64,'+raw;
   const text=atob(raw),data=new Uint8Array(text.length);
   for(let i=0;i<text.length;i++)data[i]=text.charCodeAt(i);
   url=URL.createObjectURL(new Blob([data],{type:'image/jpeg'}));
   return url;
  }});
 }
 `;
 const third=web?'':readText('vendor/three.min.js');
 const engine=web?'<script src="vendor/three.min.js"></script>':animated.join('\n')+'\n<script>\n'+third+'\n</script>';
 // 临时房只在房主开房时初始化独立规则，复用云房裁定，避免手机再次下载脚本。
 const judge=web?'\nfunction createTemporaryJudge(){\n'+require('./tools/build-rooms.cjs').authoritySource()+'\nreturn dispatchRoom;\n}\n':'';
 const js="'use strict';\n"+data+SCRIPTS.map(n=>readText('src/'+n+'.js')).join('\n') +judge+(web?'\n'+ONLINE.map(readText).join('\n'):'');
 if((js+third).toLowerCase().includes('</script'))throw new Error('Unsafe embedded script close tag');
 const html='<!doctype html>\n<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#10232d"><meta name="description" content="对议牌 · 鲸灯酒馆 B2。七位动态立绘角色，十二种牌局，四款小游戏，十三间可探索的厅室。可在好友房观战聊天，或在酒馆邀请角色聊剧情。"><title>对议牌</title>'+favicon+'<style>'+css+'</style></head><body><canvas id="world3d" aria-label="鲸灯酒馆三维场景"></canvas><div id="game-scroll"><main id="stage"></main></div><div id="overlay" hidden></div><div id="toast" role="status" aria-live="polite" hidden></div><noscript>请在支持 JavaScript 的浏览器中打开本文件。</noscript>'+payloads+audio+plates+'\n'+engine+'\n<script>\n'+js+'\n</script></body></html>\n';
 if(web){
  const index=path.join(ROOT,'index.html');
  fs.writeFileSync(index,html,'utf8');
  return index;
 }
 fs.writeFileSync(HTML,html,{encoding:'utf8'});
 fs.mkdirSync(path.join(ROOT,'dist'),{recursive:true});
 fs.writeFileSync(path.join(ROOT,'dist/game.html'),html,{encoding:'utf8'});
 return HTML;
}

function sourceFiles(){
 const fixed=['build.py','build.js','README.md','RULES-MAP.md','ATTRIBUTION.md','TEST-REPORT.md','API.md','testkit.js','package.json','input/notes.md','input/base-rules.txt','input/original-README.md','lang/en.json'];
  fixed.push(...SCRIPTS.map(n=>'src/'+n+'.js'));
  fixed.push('qa/manual-page-helpers.js','rooms/modes.js','rooms/worker.js','rooms/authority.js','rooms/schema.sql',...ONLINE,'src/heart-online.css','vendor/mqtt-5.18.0.min.js','vendor/mqtt-LICENSE.md');
 fixed.push('src/social.css','src/saloon.css','src/heart.css','src/winter.css',FILM,POSTER,'src/style.css','src/world.css','src/harbor.svg','vendor/three.min.js','vendor/three-LICENSE.txt');
 fixed.push(...ART.map(n=>'characters/'+n+'.png'));
 fixed.push('src/portraits.css',...CAST_FILES.map(p=>p.file));
 fixed.push('src/round-table.css','src/harmony.css','src/pursuit.css','src/lounge.css',...GIF_FILES.map(p=>p.file),...CLOSE_FILES.map(p=>p.file),...COMIC_FILES.map(p=>p.file));
 fixed.push('native/icons/councils.svg','native/icons/councils.png','native/icons/councils.ico');
 fixed.push('docs/Fenghua-Heyun.pdf','docs/Yongheng-Zhuitao.pdf');
 const missing=fixed.filter(n=>!fs.existsSync(path.join(ROOT,n)));
 if(missing.length)throw new Error('Missing required source files: '+missing.join(', '));
 const paths=new Set(fixed);
 const dirs=[['src/audio',new Set(['.ogg','.mp3'])],['qa',new Set(['.cjs'])],['tools',new Set(['.py','.cjs','.json'])],['docs',new Set(['.md','.png','.jpg','.jpeg','.webp'])],['src/plates',new Set(['.jpg','.png','.jpeg','.webp'])],['input',new Set(['.txt'])],['native/android',new Set(['.xml','.java'])],['native/windows',new Set(['.json','.cjs'])],['native/icons',new Set(['.svg','.png','.ico'])],['native',new Set(['.md','.py','.json','.sh','.cmd','.gitignore'])]];
 for(const [dir,exts] of dirs){
  const base=path.join(ROOT,dir);if(!fs.existsSync(base))continue;
  const walk=d=>{for(const ent of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,ent.name);if(ent.isDirectory()){if(!['.cache','node_modules','build','__pycache__'].includes(ent.name))walk(p)}else if(exts.has(path.extname(ent.name).toLowerCase())||ent.name==='.gitignore')paths.add(path.relative(ROOT,p).replace(/\\/g,'/'))}};
  walk(base);
 }
 return [...paths].sort();
}

/* Minimal ZIP writer (deflate) to keep the build dependency-free. */
const CRC_TABLE=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
function crc32(buf){let c=0xffffffff;for(const b of buf)c=CRC_TABLE[(c^b)&0xff]^(c>>>8);return (c^0xffffffff)>>>0}
function dosTime(d){const t=((d.getUTCHours()<<11)|(d.getUTCMinutes()<<5)|(d.getUTCSeconds()>>1))&0xffff;const dt=(((d.getUTCFullYear()-1980)<<9)|((d.getUTCMonth()+1)<<5)|d.getUTCDate())&0xffff;return {t,dt}}
function zipWrite(target,entries){
 const local=[],central=[];let offset=0;
 for(const {name,data,mode=0o100644} of entries){
  const nb=Buffer.from(name,'utf8'),raw=Buffer.from(data),comp=zlib.deflateRawSync(raw,{level:9}),crc=crc32(raw),{t,dt}=dosTime(STAMP);
  const lh=Buffer.alloc(30);lh.writeUInt32LE(0x04034b50,0);lh.writeUInt16LE(20,4);lh.writeUInt16LE(0x0800,6);lh.writeUInt16LE(8,8);lh.writeUInt16LE(t,10);lh.writeUInt16LE(dt,12);lh.writeUInt32LE(crc,14);lh.writeUInt32LE(comp.length,18);lh.writeUInt32LE(raw.length,22);lh.writeUInt16LE(nb.length,26);lh.writeUInt16LE(0,28);
  local.push(lh,nb,comp);
  const ch=Buffer.alloc(46);ch.writeUInt32LE(0x02014b50,0);ch.writeUInt16LE(20,4);ch.writeUInt16LE(20,6);ch.writeUInt16LE(0x0800,8);ch.writeUInt16LE(8,10);ch.writeUInt16LE(t,12);ch.writeUInt16LE(dt,14);ch.writeUInt32LE(crc,16);ch.writeUInt32LE(comp.length,20);ch.writeUInt32LE(raw.length,24);ch.writeUInt16LE(nb.length,28);ch.writeUInt16LE(0,30);ch.writeUInt16LE(0,32);ch.writeUInt16LE(0,34);ch.writeUInt16LE(0,36);ch.writeUInt32LE((mode<<16)>>>0,38);ch.writeUInt32LE(offset,42);
  central.push(ch,nb);
  offset+=lh.length+nb.length+comp.length;
 }
 const cd=Buffer.concat(central),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(0,4);end.writeUInt16LE(0,6);end.writeUInt16LE(entries.length,8);end.writeUInt16LE(entries.length,10);end.writeUInt32LE(cd.length,12);end.writeUInt32LE(offset,16);end.writeUInt16LE(0,20);
 fs.writeFileSync(target,Buffer.concat([...local,cd,end]));
}
function buildSource(){
 const paths=sourceFiles();
 const checksums=paths.map(n=>digest(path.join(ROOT,n))+'  '+n).join('\n')+'\n';
 const entries=paths.map(n=>({name:'whale-night/'+n,data:read(n)}));
 entries.push({name:'whale-night/SHA256SUMS.txt',data:Buffer.from(checksums)});
 zipWrite(ARCHIVE,entries);return ARCHIVE;
}
function buildPlayable(){
 const target=path.join(ROOT,'dist/releases/Councils-v2-Offline.zip');fs.mkdirSync(path.dirname(target),{recursive:true});
 const film=read(FILM),poster=read(POSTER);
 fs.mkdirSync(path.join(ROOT,'dist/media'),{recursive:true});
 fs.writeFileSync(path.join(ROOT,'dist',FILM),film);
 fs.writeFileSync(path.join(ROOT,'dist',POSTER),poster);
 const entries=[{name:POSTER,data:poster},{name:FILM,data:film},{name:'对议牌.html',data:fs.readFileSync(HTML)},{name:'开始阅读.txt',data:Buffer.from('对议牌 · 鲸灯酒馆 B2 永恒追讨版（离线）\n解压后用现代 Chrome、Edge 或 Firefox 打开「对议牌.html」。所有图片、规则、WebGL 引擎与十二首配乐均已内置，无需联网。保留旁边的 media 文件夹即可离线观看宣传片。\n首页选「永恒追讨」，一人当魔王，其余人来讨伐。魔王的信念是总人数 × 20，每轮只出手一次。选「风华合韵」，新手推荐六席、六轮、原谱。想与七位 AI 娘同桌，选八席和 3D 对战，在合韵乐馆一人开局。点「图示手册」查看实机图解，也可打开同目录的两本 PDF 图文手册。\n选好玩法，在开局设置点「3D 对战」，选厅室和首位 AI 娘。开局后点对席，使用「表情」「道具」「喊话」，每次间隔 1.8 秒。「主视角」看自己的双手，「看我」看贴有 user 的角色。点击「切回 2D」保留当前牌局。\n点人物查看待机、猜牌、笑眼和原画。游戏设置里可把角色动画调为轻量或静态。\n点头像选择对手，再点「快速对局」打五轮。点「3D 酒馆」自由探索。点击「逛逛」走近摆件，西厅翻牌投镖，东厅调茶点灯。WASD移动、拖动空白处看四周、E交互。触屏用摇杆移动，拖动空白处看四周。在「调摇杆」里改位置和尺寸。「逛逛」里可以邀请一位角色来沙发旁继续剧情。\n首页点「七席花牌」翻看 J、Q、K 和 Grok 双王。桌内可以跟角色聊天、发表情。房间、入座和观战请使用网页版 https://selectist377.github.io/deepseek-chan-councils-3D/ 。\n如浏览器不支持WebGL，可用牌桌兼容模式游玩全部规则与剧情。\n点「配乐」切换圣诞轻响与酒馆原声。圣诞轻响专辑的六首歌均为 AI 生成音乐，禁止商用。作者原创玩法允许自由借鉴、直接使用，此说明仅适用于玩法。八份独立航程可在「读取存档」切换与导入导出；主界面还有「互动教学」与带真实截图编号标注的「图示手册」。\n')}];
 entries.push({name:'永恒追讨-图文手册.pdf',data:read('docs/Yongheng-Zhuitao.pdf')},{name:'风华合韵-图文手册.pdf',data:read('docs/Fenghua-Heyun.pdf')});
 for(const doc of ['docs/GUIDEBOOK.md','README.md','ATTRIBUTION.md']){const p=path.join(ROOT,doc);if(fs.existsSync(p))entries.push({name:path.basename(doc),data:read(doc)})}
 zipWrite(target,entries);return target;
}
if(require.main===module){
 for(const p of [buildHtml(),buildHtml(true),buildSource(),buildPlayable()])console.log(`${path.basename(p)}: ${fs.statSync(p).size.toLocaleString()} bytes · SHA256 ${digest(p)}`);
}
module.exports={buildHtml,buildPages:()=>buildHtml(true),buildSource,buildPlayable,sourceFiles};
