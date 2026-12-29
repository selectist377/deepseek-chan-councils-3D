'use strict';
// The standalone build embeds each full-size portrait only once, even when it
// appears simultaneously on the table, in the header and in the gallery.
const pictures = new Map();
function art(id){
  if(window.DEEPSEA_MEDIA)return window.DEEPSEA_MEDIA.art[id];
  if(pictures.has(id))return pictures.get(id);
  const node=document.getElementById('art-'+id),text=node.textContent.trim();
  let src;
  if(typeof URL.createObjectURL==='function'){
    const bytes=atob(text), buffer=new Uint8Array(bytes.length);
    for(let i=0;i<bytes.length;i++)buffer[i]=bytes.charCodeAt(i);
    src=URL.createObjectURL(new Blob([buffer],{type:node.type}));
  }else src='data:'+node.type+';base64,'+text;
  pictures.set(id,src);return src;
}
function mountImages(where){
  CourtArt.mount(where);
  for(const img of where.querySelectorAll('img[data-art]:not([src])')){
    if(window.DeepseaPortraits)DeepseaPortraits.mount(img);
    else img.src=art(img.dataset.art);
  }
  window.DeepseaPortraits?.sync();
}
function downloadText(name,text,type='text/plain;charset=utf-8'){
  const blob=new Blob([text],{type});
  if(window.DeepseaFiles?.saveExport){const reader=new FileReader();reader.onload=()=>window.DeepseaFiles.saveExport(name,String(reader.result).split(',')[1]);reader.onerror=()=>say('文件导出失败，请重试');reader.readAsDataURL(blob);return}
  const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),10000);
}
// 离线矢量海景，使用独立随机序列，不消耗发牌随机数。
function nightSky(){
  let seed=772;
  const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const series=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('');
  const stars=series(240,i=>{
    const x=rng()*1600,y=rng()*615,r=.5+rng()*1.55;
    return i%13?`<circle cx="${x|0}" cy="${y|0}" r="${r.toFixed(1)}" opacity="${(.2+rng()*.7).toFixed(1)}"/>`:`<path transform="translate(${x|0} ${y|0})" d="M0 -8 1 -1 6 0 1 1 0 8 -1 1 -6 0 -1 -1Z"/>`;
  });
  const waves=series(480,i=>{
    const y=rng()**2,x=i%2?rng()*1600:1120+(rng()-.5)*720*(.35+y);
    return `<path d="M${x|0} ${625+y*290|0}h${(rng()*54+7)*(.55+y)|0}" stroke-width="${1+y*2|0}" opacity="${(.04+rng()*.3).toFixed(2)}"/>`;
  });
  const shore=series(3,i=>{
    let d='M0 920';
    for(let x=0;x<=1620;x+=18){
      const y=628+i*19-(Math.abs(x-1110)/970)**.7*(82+32*Math.sin(.023*x+i)+24*Math.cos(.014*x-i)+rng()*20);
      d+='L'+x+' '+(y|0);
    }
    return `<path d="${d}V920Z" fill="${['#375988','#1b406c','#0c2c52'][i]}"/>`;
  });
  document.body.insertAdjacentHTML('afterbegin',`<svg id="night-sea" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
   <defs>
    <linearGradient id="sky-b" x2="0" y2="1"><stop stop-color="#071331"/><stop offset=".39" stop-color="#103569"/><stop offset=".62" stop-color="#287eaa"/><stop offset=".7" stop-color="#9ae3dc"/><stop offset=".704" stop-color="#326199"/><stop offset="1" stop-color="#061531"/></linearGradient>
    <radialGradient id="glow-b"><stop stop-color="#70f8ef" stop-opacity=".58"/><stop offset="1" stop-color="#5ba9ee" stop-opacity="0"/></radialGradient>
    <linearGradient id="shade-b"><stop stop-color="#041022" stop-opacity=".94"/><stop offset=".35" stop-color="#071a37" stop-opacity=".8"/><stop offset=".7" stop-color="#072348" stop-opacity="0"/><stop offset="1" stop-color="#061831" stop-opacity=".4"/></linearGradient>
   </defs>
   <path fill="url(#sky-b)" d="M0 0h1600v900H0z"/>
   <ellipse cx="1100" cy="385" rx="570" ry="625" fill="url(#glow-b)"/>
   <g fill="#fcf4d5">${stars}</g>
   <g fill="none" stroke="#a5e6ff" opacity=".5"><path d="M740 10 506 141m979 26-162 89m-661-9L233 489"/><path d="M0 200Q920 845 1650 11" opacity=".3"/></g>
   ${shore}<path fill="#0c3158" d="M0 646Q680 607 1600 646V900H0Z" opacity=".6"/>
   <g stroke="#81d2e8" fill="none">${waves}</g>
   <path d="M0 0h1600v900H0z" fill="url(#shade-b)"/>
  </svg>`);
}
nightSky();
const root=document.getElementById('stage'),overlay=document.getElementById('overlay'),toast=document.getElementById('toast');
const sheet=document.createElement('style');sheet.textContent=styles.join('\n');document.head.append(sheet);
const KEY=window.DEEPSEA_MEDIA?'whale.councils.3d.v1.':'whale.councils.v1.',sessionStore=new Map();
let persistent=true;
// 无法持久化时，本次会话仍可读取八份存档。
const readKey=k=>{try{if(!persistent)return sessionStore.has(k)?JSON.parse(sessionStore.get(k)):null;const raw=localStorage.getItem(KEY+k);sessionStore.set(k,raw);return JSON.parse(raw)}catch{persistent=false;try{return JSON.parse(sessionStore.get(k)||'null')}catch{return null}}};
function store(k,v){const raw=v==null?null:JSON.stringify(v);sessionStore.set(k,raw);try{if(!persistent)return false;if(raw===null)localStorage.removeItem(KEY+k);else localStorage.setItem(KEY+k,raw);return true}catch{persistent=false;return false}}
store('probe',true);store('probe',null);
const modeList=['night','classic','duel','orbit','team','referee','salon','guess','solo','mirror','banquet','heart','harmony','pursuit','apparition'];
const allModes=[...modeList,'adapt'];
const themes=['终极追问','基础牌桌','信念对决','策略棋盘','四人组队','攻守裁判','多人筹码','多人竞猜','单人竞猜','反思手记','盲手荒宴','双人夜话','密议合奏','合力讨伐','镜面拟角'];
const symbols=['☾','♥','♠','◇','♣','⚖','♦','◎','☆','✎','◈','♡','♫','♛','◐'];
const prefs=readKey('prefs')||{};
const visitors=new Set();
function restoreVisitors(data){
  for(const [id] of cast.slice(foundingCast.length))if(Array.isArray(data)&&data.includes(id))visitors.add(id);
}
restoreVisitors(readKey('deepsea.v2')?.progress?.visitors);
const canChoose=i=>Number.isInteger(i)&&!!cast[i]&&(i<foundingCast.length||visitors.has(cast[i][0]));
let host=canChoose(+prefs.host)?+prefs.host:0, audio=prefs.audio!==false,music=false;
let saved=readKey('save'), game=null, screen='home', chosen='night', covered=false, panel='', pending=null, lastFocus=null;
if(!saved||!MODES[saved.id]||!saved.cfg||!Array.isArray(saved.log))saved=null;
const remember=()=>store('prefs',{host,audio});
let hide,ctx;
function say(text){toast.textContent=text;toast.hidden=false;clearTimeout(hide);hide=setTimeout(()=>{toast.hidden=true},3200)}
function audioStart(){
  try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return false;
    if(!ctx)ctx=new AC();if(ctx.state==='suspended')ctx.resume().catch(()=>{});return true;
  }catch{return false}
}
function tone(hz,t=0,d=.25,vol=.045,wave='sine'){
  if(!ctx)return;const o=ctx.createOscillator(),g=ctx.createGain(),at=ctx.currentTime+t;
  o.type=wave;o.frequency.value=hz;g.gain.setValueAtTime(.00001,at);g.gain.exponentialRampToValueAtTime(vol,at+.015);
  g.gain.exponentialRampToValueAtTime(.00001,at+d);o.connect(g);g.connect(ctx.destination);o.start(at);o.stop(at+d+.02);
}
function sound(type='pick'){
  if(!audio||!audioStart())return;
  const seq={pick:[523,784],flip:[392,587,880],glass:[988,1480,1976],win:[392,494,587,784,988],lose:[392,330,247,196]}[type]||[440];
  seq.forEach((f,i)=>tone(f,i*(type==='pick'?.028:.087),type==='pick'?.12:type==='glass'?.8:.5,.05,type==='flip'?'triangle':'sine'));
}
function save(){if(!game)return;saved=game;if(!store('save',game))for(const el of document.querySelectorAll('[data-save]'))el.textContent='仅本页暂存'}
function audioButtons(){return `${btn(audio?'♪ 音效':'音效关','@audio','','small quiet')}${btn(music?'♫ 配乐中':'♫ 配乐','@music','','small quiet')}`}
function header(){return `<header><button type="button" class="brand" data-a="@home"><img data-art="whale-logo" alt=""><span data-en="Councils|Whale Lantern Inn">对议牌 <small>COUNCILS</small></span></button><nav>${screen==='home'&&window.DeepseaLang?`<button type="button" class="btn small quiet lang-switch" data-a="@setlang" data-v="${DeepseaLang.lang==='en'?'zh':'en'}" translate="no" title="语言 / Language">${DeepseaLang.lang==='en'?'中文':'EN'}</button>`:''}${window.InnCompass?.toolButton()||''}${audioButtons()}${screen==='home'?btn('图示手册','@manual','','small'):btn('玩法手册','@help',game?.id||(screen==='setup'?chosen:'guide'),'small')}${game?btn('牌局菜单','@menu','','small'):btn(screen==='home'?'我的存档':'返回大厅',screen==='home'?'@saves':'@home','','small')}</nav></header>`}
function artPanel(k,cls=''){
  const [id,label]=cast[k];
  // 只读公开阶段，不根据对方手牌、换牌或即将作出的选择触发表情。
  let pose='idle',cue=screen;
  if(game){
    const reveal=game.over||['result','reveal','done','battle','toast','gift','settle','roundEnd'].includes(game.phase);
    pose=game.cfg.humans>1?'table':reveal?'smile':'guess';
    cue='round-'+Number(game.r||0)+'-'+pose;
  }
  const hint=!game&&screen==='home'?'<span class="cast-hint" aria-hidden="true">✦　互动立绘</span>':'';
  return `<button type="button" data-a="@gallery" data-v="${k}" data-pose="${pose}" data-cue="${cue}" class="figure ${cls} art-${id}" aria-label="查看 ${label} 完整立绘与表情"><img data-art="${id}" alt="${label}" draggable="false">${hint}</button>`;
}
function roster(k,a='@host'){
  return `<div class="roster" role="group" aria-label="切换议席">${cast.map((c,i)=>!canChoose(i)?'':`<button type="button" data-a="${a}" data-v="${i}" aria-label="${c[1]}" title="${c[1]}" aria-pressed="${i===k}">${avatar(i)}</button>`).join('')}</div>`;
}
function bio(k){const [,name,tag,line]=cast[k];return `<div class="quote"><b>${name} <small>／ ${tag}</small></b><p>${line}</p></div>${roster(k)}`}
function hero(){
  const style=playStyles[host];
  const [id,name,tag]=cast[host];
  if(screen!=='home')return `${artPanel(host)}<div class="hero-bio">${bio(host)}${['classic','night','duel'].includes(chosen)?`<p class="seat-style">${style.name} · ${style.desc}</p>`:''}</div>`;
  return `<div class="astrolabe" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
  ${artPanel(host)}
  <div class="hero-bio">
   <div class="tide-bio" aria-live="polite"><small>第 0${host+1} 席　/　${tag}</small>
    <div><b>${name}</b><span>${style.name}</span></div><p>${style.desc}</p></div>
   ${roster(host)}
  </div>`;
}
function seatCount(m){return m.sizes?m.min+'–'+m.max+' 席 · 偶数':m.solo?'单人闯关':m.max===1?'单人':(m.min===m.max?m.min:m.min+'–'+m.max)+' 席'}
function titleOf(s){return (s.cfg.adapt?'随机应变 · ':'')+MODES[s.id].title+(s.id==='night'?' · 第 '+s.night+' 幕':'')+' · 第 '+s.r+' 轮'}
function home(){
  return `<div class="landing"><div class="intro"><div class="eyebrow"><i></i> COUNCILS</div><h1>对议<span>牌</span></h1><p class="verse">从三杯潮饮里挑一杯。<br>留给自己，还是递给对面的人？</p><div class="launchers">${saved&&!saved.over?btn(`继续上局 <small>${titleOf(saved)}</small>`,'@resume','','continue'):''}${btn('启程终极追问 <span>→</span>','@rush','night','primary start')}${btn('选择玩法 <span>'+modeList.length+'</span>','@modes','','start')}${btn('经典对议','@setup','classic','quiet')}${btn('第一次玩','@help','guide','quiet')}</div></div><div id="hero">${hero()}</div></div>
    <section id="modes"><div class="section-head"><h2>今夜开哪一桌？</h2><small>可与电脑对局 · 多人同屏轮流操作</small></div><div class="mode-grid">${modeList.map((id,i)=>{const m=MODES[id];return `<button type="button" data-a="@setup" data-v="${id}" class="mode-tile tone${i%4}"><span class="tile-head"><i>${symbols[i]}</i>${themes[i]}<small>${seatCount(m)}</small></span><b>${m.title} <span>↗</span></b><span>${m.tagline}</span></button>`}).join('')}</div></section>
    <footer><span>对议牌　·　离线版 2.0</span>${btn('规则原稿 · 25 份','@help','notes','quiet small')}${btn('制作与署名','@help','credit','quiet small')}</footer>${persistent?'':'<p class="warn">浏览器未开放本地存储。关闭页面后进度会丢失。</p>'}`;
}
function options(a,v){return a.map(([k,label])=>`<option value="${k}" ${k===v?'selected':''}>${label}</option>`).join('')}
function numbers(lo,hi,v,unit){return options(Array.from({length:hi-lo+1},(_,i)=>[lo+i,lo+i+unit]),v)}
function setup(id){
  const m=MODES[id],max=m.solo?1:m.seats;
  return `<section class="prepare"><aside id="setup-host">${hero()}</aside><form id="config" class="panel stack"><div class="section-head"><div><small class="gold">${themes[modeList.indexOf(id)]}　／　${seatCount(m)}</small><h2>${Adaptive.active?'随机应变 · ':''}${m.title}</h2></div><div class="row">${btn('设置','@settings','','small')}${btn('看规则','@help',id,'small')}</div></div><p class="muted">${m.tagline}</p>${Adaptive.picker()}${id==='apparition'?btn('◐　探访暗面月宫 · 寻找天外来客','@room','apparition','visit-moon'):''}${window.RoundTable?.setup(id)||''}${m.onlineEntry?.()||''}<div class="fields">
    ${m.min<m.max?`<label><span class="field-tip">${term('总席数','seats')}</span><select name="n">${m.sizes?options(m.sizes.map(n=>[n,n+' 席']),m.seats):numbers(m.min,m.max,m.seats,' 席')}</select></label>`:''}
    ${max>1?`<label><span class="field-tip">${term('本机真人','humans')}</span><select name="humans">${numbers(1,max,m.humans||1,' 人')}</select></label>`:''}
    ${m.max>1?`<label id="level"><span class="field-tip">${term('电脑难度','difficulty')}</span><select name="level">${options([[0,'休闲'],[1,'标准'],[2,'深思']],1)}</select><small class="diff-tip" id="level-desc"></small></label>`:''}
    ${m.rounds?`<label><span class="field-tip">${term(id==='night'?'每幕轮数':'轮数上限','rounds')}</span><input type="number" required name="rounds" min="1" max="${id==='mirror'?6:99}" value="${m.rounds}"></label>`:''}${m.options||''}</div>
    ${m.preparation||''}<p class="hint" id="players"></p><div class="row">${btn('换个玩法','@modes')}<button type="submit" class="btn primary">${m.onlineEntry?'本机开局':'入座开局　→'}</button></div></form></section>`;
}
function seatsInfo(refresh=false){
  const f=document.querySelector('#config');if(!f)return;
  const n=+(f.elements.n?.value||MODES[chosen].seats),h=f.elements.humans;
  if(refresh&&h)h.innerHTML=numbers(1,n,Math.min(+h.value,n),' 人');
  const people=+(h?.value||1),level=document.querySelector('#level');if(level)level.hidden=n===people;
  if(chosen==='heart'){
    document.getElementById('players').textContent=people===2?'两位朋友共用一台设备，换人时先遮住手牌。自拟问题只在当轮展示。':'与 '+cast[host][1]+' 对局。本地角色从题库发问，由你口头回答。';
    return;
  }
  document.getElementById('players').textContent=(people>1?`前 ${people} 席轮流传递设备，换人时隐藏手牌。`:'')+(n>people?`电脑 ${n-people} 席，${cast[host][1]} 先入座。`:`${cast[host][1]} 将在旁观局。`)+(chosen==='mirror'?' 手记随本局保存在此浏览器，可从大厅删除。':'');
}
function gameConfig(){
  const f=document.querySelector('#config'),data=Object.fromEntries(new FormData(f));
  const m=MODES[chosen],{n=m.seats,humans=1,level=1,rounds=m.rounds,...opt}=data;
  return Adaptive.apply({n:+n,humans:+humans,level:+level,rounds:opt.base==='tide'?Math.min(16,+rounds):+rounds,opt,cast:host});
}
function drawTable(){
  const s=game,m=MODES[s.id],k=adviser(s),talk=s.phase==='talk';
  const task=s.id==='heart'?({look:'看牌与提问',exchange:'情感海换牌',commit:'秘密扣牌'}[s.phase]||''):'';
  const handoff=`<div class="curtain panel stack"><span class="seal">${s.turn+1}</span><h2>请交给 ${who(s,s.turn)}</h2>${task?`<b class="heart-next">${s.turn===s.red?'红':'黑'}方 · ${task}</b>`:''}<p>本席的手牌和选择已隐藏。<br>请其他人移开视线后再继续。</p>${s.until?'<p>共享计时中 <b id="clock"></b></p>':''}${btn('我是 '+who(s,s.turn)+'，查看牌桌','@ready','','primary')}${btn('返回大厅','@home','','quiet')}</div>`;
  const end=s.over?`<div class="panel stack endcap"><div class="eyebrow">✦　终局　✦</div><h2>${esc(s.over.headline)}</h2><p>${esc(s.over.detail)}</p><div class="row">${btn('同规则再来','@again','','primary')}${btn('换玩法','@modes')}${btn('回大厅','@home')}</div></div>`:'';
  return `<section class="table-top"><b>${s.cfg.fast?'快速对局':(s.cfg.adapt?'随机应变 · ':'')+m.title}${s.id==='night'?'　'+['','第一幕','第二幕','第三幕'][s.night]:''}</b><strong>第 ${s.r}${s.cfg.rounds?' / '+s.cfg.rounds:''} 轮</strong><span>${s.over?'已结算':s.turn<0||talk?'全席公开':who(s,s.turn)+' · 行动'}</span>${btn('保存','@quicksave','','small top-save')}${btn('存档','@saves','','small')}${btn('记录','@log','','small')}${s.cfg.humans>1&&!s.over&&!covered&&s.turn>=0&&!talk?btn('遮牌','@cover','','small'):''}</section>
  ${covered?handoff:`<section class="arena ${s.id==='orbit'?'chess':''}">${window.RoundTable?.enabled?'':`<aside class="companion">${artPanel(k)}<div class="quote"><b>${cast[k][1]}${['classic','duel','night'].includes(s.id)&&s.cfg.humans===1?`<small class="style-tag">${playStyles[k].name}</small>`:''}</b><p>${esc(s.over?'今晚的每一手，都记在这本记录里。':(s.cfg.fast&&s.phase==='commit'?(s.r===1?cast[k][3]:s.speech):s.feedback||s.speech||cast[k][3]))}</p></div></aside>`}<div class="play stack">${end}${m.view(s)}<small data-save>${persistent?'进度已保存在本机':'仅本页暂存'}　·　${s.cfg.humans} 位真人${s.cfg.n>s.cfg.humans?' + '+(s.cfg.n-s.cfg.humans)+' 个电脑席位':''}</small></div></section>`}`;
}
function render(top=false){
  const pool=root.querySelector('.smallpool')?.scrollTop||0;
  root.className=screen;
  TableUI.paint(header()+(game?drawTable():screen==='setup'?setup(chosen):home()),game);mountImages(root);
  if(game&&covered){
    const lounge=document.createElement('aside');lounge.className='pt-local';
    root.querySelector('.curtain')?.append(lounge);Pastime.sync(lounge,true);
  }
  if(screen==='setup')seatsInfo();
  if(top)(window.InnDisplay||window).scrollTo(0,0);else if(pool&&root.querySelector('.smallpool'))root.querySelector('.smallpool').scrollTop=pool;
}
function closePanel(){if(!panel)return;overlay.hidden=true;overlay.replaceChildren();root.inert=false;document.body.classList.remove('open');panel='';if(lastFocus?.isConnected)lastFocus.focus({preventScroll:true});lastFocus=null;window.DeepseaPortraits?.sync()}
function show(id,title,body,cls=''){
  if(!panel)lastFocus=document.activeElement;panel=id;overlay.hidden=false;root.inert=true;document.body.classList.add('open');
  overlay.innerHTML=`<section role="dialog" aria-modal="true" aria-labelledby="panel-title" class="modal ${cls}"><div class="section-head"><h2 id="panel-title">${esc(title)}</h2>${btn('关闭 ×','@close','','small')}</div><div class="modal-body">${body}</div></section>`;
  mountImages(overlay);overlay.querySelector('.section-head button').focus({preventScroll:true});
}
function help(id){
  const pages=[['guide','快速上手'],...modeList.map(x=>[x,MODES[x].title]),['changes','补充约定'],['notes','原稿 25 份'],['credit','制作与署名']];
  const guide=`<h3>先打一次经典对议</h3><p>你先执红。选 1–2 张手牌，再点「扣牌」。双方一起亮牌，红牌放一组，黑牌放一组，分别求平均并向上取整。红色均点更高，执红的人就得分。下一轮交换阵营。</p><div class="lesson">${cards([8,26,35])}<p>你出 ♥9 和 ♠A，对面出 ♠10。红方 9 点，黑方 (1 + 10) ÷ 2 向上取整为 6。你赢了。出对面的低牌，也是一种进攻。</p></div><p>经典模式只有一种颜色时该色胜，奇数张王翻转胜负，平局各得 1 分。「倾心夜」另有单色例外。单局详情可在各模式页查阅。</p><h3>终极追问怎么玩</h3><p>点「启程终极追问」直接入座。选一杯，花知识试味后可改选。把暗流交给对席，回甘和灵光留给自己。赢牌后选择扣减对方信念、补充自己的信念或限制下轮伤害。守住终极追问即可通关。</p><h3>同机多人</h3><p>在开局页调高真人数。按座次传递设备，看到自己的席号再揭开遮罩。共用一份本地存档，计时不会因离席暂停。遮罩用于避免旁观，存档未加密。</p>${game?'':btn('设置经典对议','@setup','classic','primary')}`;
  const changes=`<h3>草稿未定处的实现约定</h3><p>所有模式使用独立洗牌。指定轮数为上限，达成特殊终局可提前结束。经典、针锋相对和终极追问均可叠加扩展，连辩第二手独立裁定，牌注只随第一手。临时盾对下轮每次伤害生效。投资的恢复次数只在取牌后扣减。</p><p>共链可在本轮摊牌后发动。执行方针可每轮随机，也可固定一项练习。多人按牌组和人数选用可执行的方针。明察若已无新牌，允许重示。终极追问的潮饮与纪念品是独立闯关规则。</p><p>四人组队每次队伍得分均分到两席。裁判的牌仅用于独立裁定。旋驻言棋的车、相不能越子。竞猜王不翻转，无人命中留池。单人回洗有原稿与仅不足时两种选项。筹码不足下轮最低投入时提前结算。群席全员同差且翻王时无人分池。</p><p>更多细节请切换到各模式手册，可在「原稿」逐份对照。</p>`;
  const credit=`<h3>对议牌 · 作者声明</h3><p><b>玩法</b>　本作玩法由作者原创，欢迎自由借鉴，也允许直接使用。此许可仅限玩法，不包含音乐、立绘、文案或其他素材。</p><p><b>音乐</b>　《圣诞轻响》《星冕》《月下追击》《谐谑曲》《追忆》《逻辑的重量》均为 AI 生成音乐，禁止商用。</p><h3>制作与素材</h3><p>原项目与七席原始立绘来自 <a href="https://selectist377.github.io/deepseek-chan-councils/" target="_blank" rel="noopener noreferrer">selectist377 的《对议牌》</a>。七席为 DeepSeek、ChatGPT、Claude、Gemini、Qwen、Zhipu、Grok。人物形象及鲸鱼标志的权利归原作者所有。</p><p>牌规依据项目基础规则及《未完成规则》25 份原稿。此版收录十六种玩法、终极追问三幕、十六间 Three.js 三维厅室、剧情物品、教程界面与六首酒馆原声，另收录《圣诞轻响》专辑六曲。${window.DEEPSEA_MEDIA?'站点按需载入立绘、手册和配乐，存档只保存在本机浏览器。':'所有图片及规则内置，仅打开上方项目链接时需要网络。'}</p>`;
  const notes=id==='notes'?`<p>保留重复版本，方便按原文件名查阅。</p>`+DRAFTS.map(([path,t],i)=>`<details translate="no"><summary>${i+1}. ${esc(path)}</summary><p class="draft">${esc(t)}</p></details>`).join(''):'';
  show('help','玩法手册',`<label class="lookup">章节<select id="chapter">${options(pages,id)}</select></label><article>${MODES[id]?.help||({changes,credit,notes})[id]||guide}</article>`,'manual');
}
function gallery(k){
  const [id,label,tag]=cast[k];
  const controls=[['idle','待机'],['guess','猜牌'],['smile','笑眼'],['original','原画']];
  const previous=overlay.querySelector('.gallery')?.dataset.pose;
  const clips=[['hello','招呼'],['love','心动'],['shy','害羞'],['angry','生气'],['bravo','喝彩'],['idea','灵光'],['nap','打盹'],['dance','摇摆'],['play','出牌'],['cake','蛋糕'],['duck','小黄鸭'],['tomato','番茄'],['egg','鸡蛋'],['glass','泼水']];
  const pose=[...controls,...clips].some(x=>x[0]===previous)?previous:'idle';
  const [tabs,strip]=[controls,clips].map(list=>list.map(([key,title])=>`<button type="button" data-a="@pose" data-v="${key}" aria-pressed="${key===pose}">${title}</button>`).join(''));
  show('gallery',`${label} · ${tag}`,`<div class="gallery" data-pose="${pose}" data-cue="preview">
    <img data-art="${id}" alt="${label} 完整立绘" draggable="false">
    ${btn('高清查看','@inspectArt',k,'small photo-zoom')}
    <p class="cast-state" role="status" hidden></p>
    <div class="cast-tabs" role="group" aria-label="选择立绘动作">${tabs}</div>
    <div class="cast-clips" role="group" aria-label="选择表情动图">${strip}</div>
    ${roster(k,'@gallery')}${game?'':btn('选用 '+label,'@choose',k,'primary')}
  </div>`,'artbook');
}
function choose(k){if(!canChoose(k))return;host=k;Adaptive.setHost(k);if(screen==='setup'&&typeof RoomView!=='undefined')RoomView.refreshCloud();window.RoundTable?.syncHost();remember();const el=document.getElementById(screen==='setup'?'setup-host':'hero');if(el){el.innerHTML=hero();mountImages(el);seatsInfo()}}
function start(id,cfg,force=false){
  if(saved&&!force&&(!saved.over||saved.id==='mirror')){pending={id,cfg};show('replace','替换当前存档？',`<div class="stack"><p>${titleOf(saved)}。开新局会覆盖这份存档。${saved.id==='mirror'?'请先保存需要的手记。':''}</p><div class="row">${btn('返回','@close')}${btn('覆盖并开始','@replace','','danger')}</div></div>`);return}
  closePanel();pending=null;game=make(id,cfg);screen='play';sound('glass');step(-2,true);
}
function step(former,top=false,wasTalk=false){
  const s=game;MODES[s.id].tick?.(s);pump(s);
  covered=!s.over&&s.cfg.humans>1&&s.turn>=0&&s.phase!=='talk'&&(former!==s.turn||wasTalk);
  save();render(top||covered||!!s.over);if(s.until)MODES[s.id].tick(s);
}
function expire(){if(!game||!MODES[game.id].tick?.(game))return false;closePanel();step(-2,true);say(game.id==='harmony'?'本阶段已到时，未提交席位按默认选择处理。':'时间到，未提交的席位按放弃处理');return true}
function goHome(modes=false){if(game)save();closePanel();game=null;covered=false;screen='home';render(true);if(modes)document.getElementById('modes').scrollIntoView({block:'start'})}
function manage(){show('saves','我的存档',`<div class="stack"><p>${saved?titleOf(saved)+(saved.over?' · 已结束':' · 进行中'):'还没有本机存档'}</p>${saved?`<div class="row">${btn(saved.over?'查看结算':'继续上局','@resume','','primary')}${btn('删除存档','@erase','','danger')}</div>`:''}<p class="hint">${persistent?'此浏览器保留最近一局，其他浏览器或移动文件后可能无法读取。':'当前环境禁止本地存储，关闭网页后存档丢失。'}存档含未公开的牌和反思手记，请勿将设备交给不信任的人。</p></div>`)}
function route(a,v){
  switch(a){
    case '@audio':audio=!audio;remember();if(audio){if(!audioStart())say('浏览器没有开放音频');sound('glass')}for(const el of document.querySelectorAll('[data-a="@audio"]'))el.textContent=audio?'♪ 音效':'音效关';break;
    case '@music':return window.DeepseaMusic?.play();
    case '@modes':return goHome(true);case '@home':return goHome();case '@saves':return manage();
    case '@erase':return show('erase','删除本局和手记？',`<p>删除后无法继续这局。</p><div class="row">${btn('保留','@close')}${btn('确认删除','@delete','','danger')}</div>`);
    case '@delete':saved=null;store('save',null);goHome();return say(persistent?'本局已删除':'已清除本页记录，浏览器存储不可用');
    case '@host':return choose(+v);case '@choose':closePanel();return choose(+v);
    case '@gallery':if(canChoose(+v))return gallery(+v);return;case '@pose':return window.DeepseaPortraits?.preview(v);case '@posePlay':return window.DeepseaPortraits?.replay();
    case '@help':return help(v);case '@close':return closePanel();
    case '@setup':closePanel();if(game)save();game=null;chosen=v;screen='setup';return render(true);
    case '@rush':return start(v,{cast:host,level:0,opt:{base:'plain',return:'1',target:'30'}});
    case '@replace':return start(pending.id,pending.cfg,true);
    case '@again':return start(game.id,game.cfg);
    case '@resume':if(saved){closePanel();game=saved;screen='play';step(-2,true)}break;
    case '@ready':covered=false;return render(true);case '@cover':covered=true;return render(true);
    case '@log':return show('log','牌局记录',`<article class="chronicle">${game.log.slice().reverse().map(t=>`<p>${esc(t)}</p>`).join('')||'等待第一次公开结算。'}</article>`);
    case '@menu':return show('menu','牌局菜单',`<div class="stack"><h3>${titleOf(game)}</h3>${btn('回到牌桌','@close','','primary')}${btn('查看规则','@help',game.id)}${btn('返回大厅并保留本局','@home')}${!game.over&&MODES[game.id].end?btn('提前结算','@end','','danger'):''}<small>${persistent?'已自动保存至本机':'仅在当前网页暂存'}${game.until?'，倒计时继续。':''}</small></div>`);
    case '@end':return show('end','确认提前结算？',`<div class="row">${btn('再想想','@close')}${btn('按当前分数结算','@settle','','danger')}</div>`);
    case '@settle':closePanel();MODES[game.id].end(game);return step(-1,true);
  }
}
document.addEventListener('invalid',e=>{if(e.target.form?.id!=='config')return;for(let p=e.target.parentElement;p&&p.id!=='config';p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;say('请检查开局设置：'+(e.target.closest('label')?.textContent.trim()||e.target.name))},true);
document.addEventListener('submit',e=>{if(e.target.id!=='config')return;e.preventDefault();if(panel||root.inert)return;start(chosen,gameConfig())});
document.addEventListener('input',e=>{if(game&&e.target.id==='reflection'){game.draft=e.target.value;save()}});
document.addEventListener('change',e=>{
  if(e.target.id==='chapter')return help(e.target.value);
  if(e.target.name==='n'||e.target.name==='humans')seatsInfo(e.target.name==='n');
  if(e.target.name==='base'){const r=e.target.form.elements.rounds;r.max=e.target.value==='tide'?16:99;r.value=Math.min(+r.max,+r.value||16)}
});
document.addEventListener('click',e=>{
  if(e.target===overlay){closePanel();return}const b=e.target.closest('[data-a]');if(!b||b.disabled||panel&&!overlay.contains(b))return;
  if(expire())return;const {a,v=''}=b.dataset;
  if(a.startsWith('@')){if(!['@audio','@music','@pianoNote','@pianoTune'].includes(a))sound();return route(a,v)}
  if(!game||covered||game.over&&a!=='download')return;
  const i=game.turn,phase=game.phase,r=game.r;
  if(!['select','card','draw','download'].includes(a))sound();MODES[game.id].act(game,a,v);
  if(a!=='download')step(i,r!==game.r||phase!==game.phase&&(game.id==='heart'||['result','gift','talk'].includes(game.phase)),phase==='talk');
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){if(panel){e.preventDefault();closePanel()}else if(game)route('@menu','');else if(screen==='setup')goHome(true)}
  if(e.key==='Tab'&&panel){const els=overlay.querySelectorAll('button:not(:disabled),input:not(:disabled):not([type=hidden]),select,summary,a[href],textarea'),first=els[0],last=els[els.length-1];if(e.shiftKey&&document.activeElement===first){last.focus();e.preventDefault()}else if(!e.shiftKey&&document.activeElement===last){first.focus();e.preventDefault()}}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&game){save();if(game.cfg.humans>1&&game.turn>=0&&game.phase!=='talk'){covered=true;render()}}else expire()});
window.addEventListener('pageshow',expire);window.addEventListener('pagehide',save);setInterval(expire,1000); // 首屏由 expedition 初始化完成后绘制一次。
