/* Connect the 3D world, original paper characters, story, save slots and rules. */
'use strict';
const Deepsea=(()=>{
 const World=window.DeepseaWorld,Content=window.DeepseaContent||{characters:{},items:[],endings:[],tracks:[]},Guide=window.DeepseaGuide||{modes:{},specials:{}},Music=window.DeepseaMusic;
 const old={render,start,save,step,route,show,closePanel,home,help,manage,choose};
 function validGame(s){
  try{
   if(!s||!Object.hasOwn(MODES,s.id)||!s.cfg||!Array.isArray(s.log)||!s.log.every(x=>typeof x==='string'))return false;
   const m=MODES[s.id],c=s.cfg;
   if(!validAdapt(c)||m.sizes&&!m.sizes.includes(c.n))return false;
   if(!Number.isInteger(c.n)||c.n<m.min||c.n>m.max||!Number.isInteger(c.humans)||c.humans<0||c.humans>c.n||!Number.isInteger(c.rounds)||c.rounds<0||c.rounds>99||c.rounds===0&&m.rounds!==0||!Number.isInteger(c.level)||c.level<0||c.level>2||!c.opt||typeof c.opt!=='object'||!Number.isInteger(s.r)||s.r<1||!Number.isInteger(s.turn)||s.turn< -1||s.turn>=c.n||typeof s.phase!=='string')return false;
   const numeric=new Set(['score','chips','pool','hp','shield','damage','power','inv','cost','buff','r','b','sr','sb','nr','nb','n','night','w','winner','red','dealer','pt','pts','num','g','until','_tutorialRemainingMs']);
   const numericTree=v=>v===null||typeof v==='number'&&Number.isFinite(v)||Array.isArray(v)&&v.every(numericTree);
   const cardTree=v=>Array.isArray(v)&&v.every(x=>Array.isArray(x)?cardTree(x):Number.isInteger(x)&&x>=0&&x<54);
   for(const k of ['h','pile','bin','cover','common','held','reveal','seen','open','bets','other','otherBin'])if(s[k]!==undefined&&!cardTree(s[k]))return false;
   if(s.id==='mirror'&&!cardTree(s.chosen))return false;
   if(m.valid&&!m.valid(s))return false;
   function walk(o,depth=0){if(depth>32)return false;if(!o||typeof o!=='object')return true;return Object.entries(o).every(([k,v])=>!['__proto__','constructor','prototype'].includes(k)&&(!numeric.has(k)||numericTree(v))&&(k!=='c'||v==null||Number.isInteger(v)&&v>=0&&v<54)&&walk(v,depth+1))}
   if(!walk(s))return false;
   const template=make(s.id,c);
   for(const [k,v] of Object.entries(template)){if(v===null)continue;if(Array.isArray(v)){if(!Array.isArray(s[k]))return false}else if(typeof v==='number'){if(typeof s[k]!=='number'||!Number.isFinite(s[k]))return false}else if(typeof v!==typeof s[k])return false}
   return typeof m.view(s)==='string';
  }catch{return false}
 }
 // 休闲/标准/深思：只改决策，不改数值。
  function diffDesc(){
   const f=document.getElementById('config');if(!f)return;const lv=f.elements.level;if(!lv)return;const d=document.getElementById('level-desc');if(!d)return;
   d.textContent=[['休闲','电脑会随机出牌，偶尔错过最佳行动，适合熟悉规则。'],['标准','电脑会按可见信息估算胜率并评估伤害与恢复。'],['深思','电脑扩大采样、比较更多出牌组合，并在劣势时考虑换牌，但不会读取隐藏手牌。']][Number.isInteger(+lv.value)&&+lv.value>=0&&+lv.value<=2?+lv.value:1].join('：');
  }
  const freshProfile=n=>({name:'航程 '+(n+1),items:[],flags:[],endings:[],tutorials:{},relationships:{},seenEvents:[],boons:{insight:0,resolve:0,tokens:0},world:{scene:'hall',x:0,z:8,yaw:0},spots:{},visited:['hall'],updated:0});
  let meta=readKey('deepsea.v2');
  if(!meta||meta.version!==2||!Array.isArray(meta.profiles))meta={version:2,slot:0,profiles:Array.from({length:8},(_,i)=>freshProfile(i))};
  if(meta.profiles.length<8)while(meta.profiles.length<8)meta.profiles.push(freshProfile(meta.profiles.length));
  meta.slot=Number.isInteger(meta.slot)&&meta.slot>=0&&meta.slot<8?meta.slot:0;for(let i=0;i<8;i++)meta.profiles[i]={...freshProfile(i),...(meta.profiles[i]||{})};
  // 长期进度：跨八份航程共享的等级、成就与统计。
  if(!meta.progress||typeof meta.progress!=='object')meta.progress={};
  function progress(data){
   if(!data.progress||typeof data.progress!=='object'||Array.isArray(data.progress))data.progress={};
   const prog=data.progress;
   visitors.clear();restoreVisitors(prog.visitors);prog.visitors=[...visitors];
   for(const owner of [prog,...data.profiles]){
    const marks=Array.isArray(owner.assisted)?owner.assisted.filter(t=>typeof t==='string'&&t.length<160):[];
    owner.assisted=[...new Set(marks)];
   }
   prog.xp=Number.isInteger(prog.xp)&&prog.xp>=0?prog.xp:0;prog.level=Number.isInteger(prog.level)&&prog.level>=1?prog.level:1;prog.achievements=Array.isArray(prog.achievements)?prog.achievements.filter(x=>typeof x==='string'):[];prog.stats=prog.stats&&typeof prog.stats==='object'?prog.stats:{games:0,wins:0,chats:0,explores:0,talks:0};for(const k of ['games','wins','chats','explores','talks'])if(!Number.isInteger(prog.stats[k])||prog.stats[k]<0)prog.stats[k]=0;
   return prog;
  }
  let prog=progress(meta);
  // ===== 成就、收藏与长期等级 =====
  const allFlags=pre=>[...new Set(meta.profiles.flatMap(p=>p.flags).filter(f=>f.startsWith(pre)))];
  const allItems=()=>[...new Set(meta.profiles.flatMap(p=>p.items))];
  const roomIds=World?.SCENES?Object.keys(World.SCENES):['hall',...modeList];
  const visitCount=p=>roomIds.filter(id=>p.visited.includes(id)).length;
  const allVisited=()=>roomIds.filter(id=>meta.profiles.some(p=>p.visited.includes(id)));
  const playedCount=(p=null)=>{const flags=new Set(p?p.flags:allFlags('game:'));return allModes.filter(id=>flags.has('game:'+id)).length};
  const comicsRead=()=>InnComics.books.filter(b=>allFlags('comic:').includes('comic:'+b.id)).length;
  const ACHIEVEMENTS=[
   {id:'first-game',name:'初次入席',desc:'完整结束任意一场牌局',test:()=>prog.stats.games>=1||playedCount()>0},
   {id:'first-win',name:'潮头初胜',desc:'第一次在牌局中胜出',test:()=>prog.stats.wins>=1},
   {id:'explorer',name:'拾光旅人',desc:'领取 3 处厅室探索发现',progress:()=>[prog.stats.explores,3],test:()=>prog.stats.explores>=3},
   {id:'social',name:'七席之友',desc:'与全部七位议席都交谈过',progress:()=>[foundingCast.filter(c=>allFlags('talk:').includes('talk:'+c[0])).length,foundingCast.length],test:()=>foundingCast.every(c=>allFlags('talk:').includes('talk:'+c[0]))},
   {id:'collector',name:'收藏家',desc:'累计收藏 5 件纪念品',progress:()=>[allItems().length,5],test:()=>allItems().length>=5},
   {id:'ending',name:'故事未完',desc:'解锁任意一个航程结局',test:()=>meta.profiles.some(p=>p.endings.length>0)},
   {id:'chatter',name:'圆桌发言者',desc:'在公开交流中累计发言 10 次',progress:()=>[prog.stats.chats,10],test:()=>prog.stats.chats>=10},
   {id:'scholar',name:'博采众长',desc:'完成 5 种不同的主玩法',progress:()=>[playedCount(),5],test:()=>playedCount()>=5},
   {id:'allmodes',name:'百戏通览',desc:'完成全部 '+allModes.length+' 种主玩法',progress:()=>[playedCount(),allModes.length],test:()=>playedCount()===allModes.length},
   {id:'night-clear',name:'鲸歌响起',desc:'通关终极追问三幕',test:()=>allFlags('ultimate:').includes('ultimate:finished')},
   {id:'trial-clear',name:'潮汐试炼者',desc:'完成潮汐试炼三幕连战',test:()=>allFlags('trial:').includes('trial:clear')},
   {id:'world-tour',name:'厅室巡礼',desc:'走遍全部 '+roomIds.length+' 间厅室（含大厅）',progress:()=>[allVisited().length,roomIds.length],test:()=>allVisited().length===roomIds.length},
   {id:'full-collection',name:'群声不散',desc:'集齐全部 '+(Content.items?.length||13)+' 件纪念品',progress:()=>[allItems().length,Content.items?.length||13],test:()=>allItems().length>=(Content.items?.length||13)},
   {id:'level5',name:'长夜同行',desc:'长期等级达到 Lv.5',progress:()=>[prog.level,5],test:()=>prog.level>=5},
   {id:'pursuit-party',name:'潮水会回来',desc:'作为挑战者，在「永恒追讨」中击败魔王',test:()=>allFlags('pursuit:').includes('pursuit:party')},
   {id:'pursuit-boss',name:'王座未凉',desc:'坐上魔王席，赢下一局「永恒追讨」',test:()=>allFlags('pursuit:').includes('pursuit:boss')},
   {id:'letters',name:'见信如晤',desc:'在一局「风华合韵」里寄出 3 封私信并打完',test:()=>allFlags('fun:').includes('fun:letters')},
   {id:'clock',name:'偷来的时辰',desc:'亲手拨动壁炉上的挂钟',test:()=>allFlags('fun:').includes('fun:clock')},
   {id:'pianist',name:'弦外之音',desc:'在合韵乐馆的钢琴上弹响 24 个音',test:()=>allFlags('fun:').includes('fun:piano')},
   {id:'own-music',name:'自带唱片',desc:'往留声机里放进一首自己的歌',test:()=>allFlags('fun:').includes('fun:music')},
   {id:'thinking',name:'她真的在想',desc:'接入 API，与会思考的角色打完一局',test:()=>allFlags('fun:').includes('fun:brain')},
   {id:'comics',name:'追更的人',desc:'读完「漫游集」全部 '+InnComics.books.length+' 话',progress:()=>[comicsRead(),InnComics.books.length],test:()=>comicsRead()===InnComics.books.length}
  ];
  const LEVEL_TIPS=[
   '提示：桌面端悬停、触屏点按带虚线的术语，可以立刻看到白话解释。',
   '提示：每间厅室里都有一处随机探索发现，靠近后按 E 领取增益。',
   '提示：公开交流时 AI 会随机发言或沉默，而且它们会说谎——别全信。',
   '提示：对局顶部随时可以手动保存，也可以从「读取存档」切换八份航程。',
   '提示：输掉一轮后，AI 娘的反馈里往往藏着下一轮的思路。',
   '提示：在开局设置里展开「高级规则」，可以组合互问、牌注与执行方针。',
   '提示：座位的椅子可以坐下休息，再选择「站起」或「直接入座」开局。',
   '提示：完成日常对话、探索与牌局都会累积长期经验，升级只给提示，不改数值。'
  ];
  const levelNeed=lv=>80+(lv-1)*50;
  function grantXp(n,why){
   if(!Number.isFinite(n)||n<=0)return;prog.xp+=Math.round(n);let up=0,tip='';
   while(prog.xp>=levelNeed(prog.level)){prog.xp-=levelNeed(prog.level);prog.level++;up++;tip=LEVEL_TIPS[(prog.level-2)%LEVEL_TIPS.length];prog.lastTip=tip}
   if(up)say(`升级！长期等级 Lv.${prog.level}　${tip}`);else if(why)say(`+${Math.round(n)} 经验 · ${why}`);
   persist();
  }
  // 只给首次由作弊码补齐的条目上色。跨航程组合时先看自然进度能否单独满足。
  function tag(owner,key){
   if(!owner.assisted)owner.assisted=[];
   if(!owner.assisted.includes(key))owner.assisted.push(key);
  }
  const stamped=(owner,key)=>!!owner?.assisted?.includes(key);
  const assistedClass=(owner,key)=>stamped(owner,key)?' assisted':'';
  const stampText=(owner,key)=>stamped(owner,key)?'<em class="code-stamp">作弊码</em>':'';
  function natural(field){
   const result=new Set();
   for(const p of meta.profiles)for(const k of p[field])if(!stamped(p,field+':'+k))result.add(k);
   return result;
  }
  const modeConditions={
   duel:['trial:clear'],night:['ultimate:finished'],harmony:['fun:letters','fun:piano'],pursuit:['pursuit:party','pursuit:boss']
  };
  const flagConditions={
   'night-clear':'ultimate:finished','trial-clear':'trial:clear','pursuit-party':'pursuit:party',
   'pursuit-boss':'pursuit:boss',letters:'fun:letters',pianist:'fun:piano'
  };
  function assistedAchievement(id){
   if(id==='first-game'){
    const played=natural('flags');
    return !prog.stats.games&&!allModes.some(k=>played.has('game:'+k));
   }
   if(id==='collector'||id==='full-collection')return natural('items').size<(id==='collector'?5:Content.items.length);
   if(id==='ending')return !natural('endings').size;
   if(id==='world-tour')return natural('visited').size<roomIds.length;
   const flags=natural('flags');
   if(id==='social')return foundingCast.some(([k])=>!flags.has('talk:'+k));
   if(id==='scholar'||id==='allmodes')return allModes.filter(k=>flags.has('game:'+k)).length<(id==='scholar'?5:allModes.length);
   if(id==='comics')return InnComics.books.some(b=>!flags.has('comic:'+b.id));
   return !!flagConditions[id]&&!flags.has(flagConditions[id]);
  }
  function checkAch(){
   let changed=false;
   for(const a of ACHIEVEMENTS){
    if(prog.achievements.includes(a.id)||!a.test())continue;
    prog.achievements.push(a.id);changed=true;
    if(assistedAchievement(a.id))tag(prog,'ach:'+a.id);
    else{say('解锁成就 · '+a.name);grantXp(15)}
   }
   if(changed)persist();
   return changed;
  }
  for(const p of meta.profiles){if(!Array.isArray(p.seenEvents))p.seenEvents=[];p.seenEvents=p.seenEvents.filter(x=>typeof x==='string');p.boons=p.boons&&typeof p.boons==='object'?p.boons:{};for(const k of ['insight','resolve','tokens'])if(!Number.isInteger(p.boons[k])||p.boons[k]<0||p.boons[k]>99)p.boons[k]=0;for(const k of ['items','flags','endings','visited'])if(!Array.isArray(p[k]))p[k]=[];if(!p.tutorials||typeof p.tutorials!=='object')p.tutorials={};if(!p.relationships||typeof p.relationships!=='object')p.relationships={};if(!p.spots||typeof p.spots!=='object')p.spots={};if(!p.world||!World.SCENES[p.world.scene]||!['x','z','yaw'].every(k=>Number.isFinite(p.world[k])))p.world={scene:'hall',x:0,z:8,yaw:0}}
  // 界面偏好：主题/字号/术语提示/动效，与每位玩家的航程一起保存在本机。
  const uiRaw=readKey('ui')||{};
  const uiState={theme:['bright','warm','night'].includes(uiRaw.theme)?uiRaw.theme:'bright',text:uiRaw.text==='lg'?'lg':'md',tips:uiRaw.tips!==false,motionForce:uiRaw.motion==='off',
   portraits:['lite','still'].includes(uiRaw.portraits)?uiRaw.portraits:'auto'};
  const facePrefs=Object.fromEntries(cast.map(([id])=>[id,['guess','smile'].includes(uiRaw.faces?.[id])?uiRaw.faces[id]:'']));
  function persistUi(){
   const faces=Object.fromEntries(Object.entries(facePrefs).filter(([,pose])=>pose));
   store('ui',{theme:uiState.theme,text:uiState.text,tips:uiState.tips,motion:uiState.motionForce?'off':'on',portraits:uiState.portraits,...(clock.follow||clock.at!==InnClock.marks[uiState.theme]?{clock:{at:clock.at,follow:clock.follow}}:{}),...(Object.keys(faces).length?{faces}:{})});
  }
  function applyUi(){
   const b=document.body;if(!b)return;
   b.dataset.theme=uiState.theme;b.classList.toggle('text-lg',uiState.text==='lg');b.classList.toggle('no-motion',uiState.motionForce);
   window.DeepseaPortraits?.configure(uiState.portraits);
   World?.setClock?.(clock.at,InnClock.daylight(clock.at));World?.setLighting?.(uiState.theme);
  }
 if(validGame(saved)&&!readKey('slot.0')&&!readKey('v1.migrated')&&store('slot.0',saved))store('v1.migrated',true);if(readKey('v1.migrated'))store('save',null);
 saved=readKey('slot.'+meta.slot);if(!validGame(saved))saved=null;
 let locationId='hall',sceneKey='',talking=null,tour=null,tourQueue=[],pausedTimer=0,liveNear=null,worldStatus='loading',tut=null;
 const profile=()=>meta.profiles[meta.slot];
 const arcade=createInnArcade({open:(...args)=>show(...args),profile,save:persist,teaUI:TeaControls});
 function persist(){profile().updated=Date.now();store('deepsea.v2',meta)}
 function addSet(key,value){if(!value)return;for(const v of Array.isArray(value)?value:[value])if(!profile()[key].includes(v))profile()[key].push(v)}
 function unlock(){for(const e of Content.endings)if(!profile().endings.includes(e.id)&&(e.requires||[]).every(x=>profile().items.includes(x)||profile().flags.includes(x))){profile().endings.push(e.id);
  if(e.requires.some(k=>stamped(profile(),'flags:'+k)||stamped(profile(),'items:'+k)))tag(profile(),'endings:'+e.id);
  say('解锁结局 · '+e.title)}persist()}
 // 挂钟、钢琴、漫画这类一次性的小事，记在当前航程里。
 function mark(flag){if(profile().flags.includes(flag))return;addSet('flags',flag);checkAch();persist()}
 function award(){if(!game?.over||game._storyAwarded)return;game._storyAwarded=true;addSet('flags','game:'+game.id);if(game.cfg.adapt)addSet('flags','game:adapt');if(game.id==='night')addSet('flags','ultimate:finished');if(/三幕通关/.test(game.over?.headline||''))addSet('flags','trial:clear');
  const win=firstSeatWon(game);if(win&&game.id==='pursuit')addSet('flags',game.boss===0?'pursuit:boss':'pursuit:party');if(game.id==='harmony'&&(game.letters||[]).filter(m=>m.from<game.cfg.humans).length>=3)addSet('flags','fun:letters');if(game._brain)addSet('flags','fun:brain');prog.stats.games++;if(win)prog.stats.wins++;grantXp(win?55:35,win?'牌局胜利':'完成牌局');unlock();checkAch()}
 function storeGame(){if(game){award();saved=game;store('slot.'+meta.slot,game)}persist()}
 save=function(){storeGame();if(!persistent)for(const el of document.querySelectorAll('[data-save]'))el.textContent='仅本次运行暂存'};
 const placeName=id=>World?.SCENES[id]?.name||'对议牌';
 function roomCards(){return `<div class="room-grid">${['hall',...modeList].map((id,i)=>`<button class="room-card tone${i%4}" type="button" data-a="@room" data-v="${id}"><span>${id==='hall'?'⌂':symbols[modeList.indexOf(id)]||'✦'}</span><b>${placeName(id)}</b><small>${id==='hall'?'自由走动 · 人物对话':MODES[id].title}</small></button>`).join('')}</div>`}
 home=function(){
  const p=profile(),slotN=meta.slot+1,live=saved&&!saved.over,done=saved&&saved.over;
  const resume=live?btn(`继续游戏 <small>${esc(titleOf(saved))}</small>`,'@resume','','continue primary'):done?btn(`查看结算 <small>${esc(titleOf(saved))} · ${esc(saved.over.headline)}</small>`,'@slotplay',meta.slot,'continue primary'):'';
  return `<div class="landing deepsea-landing">
   <div class="intro">
    <div class="tide-label"><i></i> COUNCILS <span>✦</span> 鲸灯酒馆 · 七席</div>
    <h1 data-en="Councils|">对议<span>牌</span></h1>
    <div class="winter-invite"><span>牌已就位，等你发言。</span>${btn('<i>▶</i> 圣诞轻响 · 宣传片','@film','','winter-start')}</div>
    <div class="launchers">
     ${resume}
     ${btn('<span>快速对局 <small>经典 · 5 轮</small></span><i>→</i>','@quick','','start primary quick-play')}
     ${btn('<span class="heart-home-icon">♡</span> 倾心夜 <small>' + (window.DEEPSEA_MEDIA?'好友联机 · 本机':'双人 · 新玩法') + '</small>','@setup','heart','heart-home')}
     ${btn('<span aria-hidden="true">♛</span> 永恒追讨 <small>追潮王庭 · 新玩法</small>','@setup','pursuit','pu-home')}
     ${btn('<span aria-hidden="true">♫</span> 风华合韵 <small>合韵乐馆 · 4 至 12 席</small>','@setup','harmony','hy-home')}
     ${btn('<span aria-hidden="true">◐</span> 暗面月宫 <small>镜中异象</small>','@room','apparition','moon-home')}
     ${btn('<span aria-hidden="true">⚄</span> 随机应变 <small>自选阵容</small>','@setup','adapt','moon-home adapt-home')}
     ${btn('选择玩法 <small>'+(modeList.length+1)+'</small>','@modes','','mode-btn')}
     ${btn('3D 酒馆 <small>开始游戏</small>','@world','','world-btn')}
     <div class="links">${btn('互动教学','@tutorialplay','','quiet')}${btn('自定义对局','@setup','classic','quiet')}${btn('休闲小游戏','@playBook','','quiet inn-direct')}${btn('漫游指引','@tutorial','world','quiet')}${btn('花牌与 A 牌','@court',0,'quiet deck-link')}</div>
    </div>
    <div class="menu-dock">${btn('<i>▤</i>读取存档<small>切换航程</small>','@saves','','dock-btn')}${btn('<i>◇</i>玩法手册<small>规则速查</small>','@help','world','dock-btn')}${btn('<i>⚙</i>游戏设置<small>主题与声音</small>','@settings','','dock-btn')}${btn('<i>✧</i>航海手记<small>等级与收藏</small>','@journal','','dock-btn')}</div>
    <div class="home-status"><span class="eyebrow" title="${esc(p.name)}">存档 ${slotN}</span><span>Lv.${prog.level}　${prog.stats.wins} 胜 / ${prog.stats.games} 局</span><span>${persistent?'自动保存已开启':'仅本页暂存，请导出存档'}</span></div>
   </div>
   <div id="hero">${hero()}</div></div>
   <section id="modes"><div class="section-head"><h2>选择玩法</h2>${btn('查看场景','@rooms','','small')}</div><div class="mode-grid">${Adaptive.tile()}${modeList.map((id,i)=>{const m=MODES[id];return `<button type="button" data-a="@setup" data-v="${id}" class="mode-tile tone${i%4}"><span class="tile-head"><i>${symbols[i]||'✦'}</i>${themes[i]}<small>${seatCount(m)}</small></span><b>${m.title} <span>↗</span></b><span>${m.tagline}</span></button>`}).join('')}</div></section><footer><span>对议牌 · 鲸灯酒馆 · 立绘版 · ${window.DEEPSEA_MEDIA?'网页试玩':'离线试玩'}</span>${btn('航海手记','@journal','','quiet small')}${btn('图示手册','@manual','','quiet small')}${btn('制作与署名','@help','credit','quiet small')}</footer>${persistent?'':'<p class="warn">当前环境不支持本地保存；可用存档导出保留进度。</p>'}`;
 };

 const roomCast=()=>locationId==='apparition'?cast:foundingCast;
 const corners=[
  ['wine','酒柜','取一瓶珍藏'],['books','书柜','抽一本藏书'],
  ['cat','橘猫软垫','摸摸它'],['music','留声机','换一首歌'],['bar','鲸灯吧台','给客人调茶'],
  ['fire','砖砌壁炉','拨动炉火'],['clock','壁炉挂钟','拨转时辰'],['glass','海景长窗','读漂流信'],['light','鲸鱼吊灯','变换天色']
 ];
 function worldHUD(){
  const seat=World?.seated?btn('站起','@stand','','small primary'):'';
  const play=btn('直接入座','@setup',locationId==='hall'?'classic':locationId,'small sit-play');
  if(!World?.supported)return `${header()}<div class="fallback-world panel stack">
   <h2>${placeName(locationId)} · 兼容模式</h2><p>设备暂未启用 WebGL。这里可以直接玩小游戏、入座打牌或找角色聊天。</p>
   <div class="row">${seat}${play}${btn('游玩簿 · 4 款小游戏','@playBook','','primary')}${btn('酒馆菜单','@innMenu')}</div>
   <div class="row">${btn(locationId==='apparition'?'凝望明月':'眺望海湾','@letter')}${btn('沙发邀约','@inviteList')}${btn('酒柜','@shelf','wine')}${btn('书柜','@shelf','books')}</div>
   ${roomCards()}<div class="row">${roomCast().map(([id,name])=>btn(name,'@talk',id,'small')).join('')}</div></div>`;
  return `<div id="inn-markers" aria-label="场内互动"></div>
   <div class="inn-bar">
    <button class="inn-title" type="button" data-a="@home" aria-label="返回主菜单"><img data-art="whale-logo" alt=""><span><small>‹ 返回首页</small><b id="inn-district">${placeName(locationId)}</b></span></button>
    <div class="inn-actions">${seat}${btn('游玩簿','@playBook','','small')}${btn('逛逛','@wander','','small')}${btn('换厅室','@rooms','','small change-hall')}${play}${btn('<span>菜单</span><i>☰</i>','@innMenu','','small inn-menu')}</div>
   </div>
   <button id="sofa-call" type="button" data-a="@inviteList" hidden>沙发邀约</button><div id="interact-hint" class="interact-hint" ${liveNear&&!World?.seated?'':'hidden'}>${btn('E · '+esc(liveNear?.label||'交互'),'@interact','','primary')}</div>
   <div class="world-controls"><div id="joystick" aria-label="拖动摇杆移动" role="group"><i></i></div>
    <button type="button" class="pad-shortcut" data-a="@adjustPad" aria-label="调整摇杆">调摇杆</button>
    <p>WASD 移动　·　拖动转身<br>点选人物或物品，也可走近按 E</p></div>
   <div class="inn-bottom"><p>${World?.seated?'站起后可以继续走动':'轻点人物或摆件互动 · 拖动转身'}</p>
    <nav class="inn-nav" aria-label="快速移动">${btn('‹　西厅 · 游艺','@district','west')}${btn('中央牌桌','@district','main')}${btn('东厅 · 茶歇　›','@district','east')}</nav>
   </div>`;
 }
 function innMenu(){
  const p=profile();
  show('innMenu','鲸灯酒馆',`<div class="parlor-intro"><b>${esc(p.name)}</b><span>${visitCount(p)} / ${roomIds.length} 厅室　·　${arcade.stampCount()} / 4 印章</span></div>
   <div class="inn-options">
    ${btn('沙发邀约','@inviteList','','primary')}${btn('调整摇杆','@adjustPad')}${btn('切换厅室','@rooms')}${btn('小游戏 · 游玩簿','@playBook')}
    ${window.InnCompass?.toolButton()||''}${btn('缩放与画面比例','@screenOptions')}${btn('酒馆表情','@innFaces')}
    ${galleryButton()}${btn('欣赏立绘','@gallery','0')}
    ${World?.supported?btn('逛逛酒馆','@wander')+btn(p.economy?'画质 · 流畅优先':'画质 · 自动','@quality'):''}
    ${btn('音乐 · 留声机','@music')}${btn('航海手记','@journal')}
    ${btn('保存进度','@quicksave')}${btn('切换存档','@saves')}
    ${btn('走动教学','@tutorial','world')}${btn('游戏设置','@settings')}
    ${btn('玩法手册','@help','world')}${btn('返回首页','@home')}</div>`,'inn-modal');
 }
 function bookmark(id){
  const node=profile().storyBookmarks?.[id],nodes=Content.characters[id]?.nodes;
  return typeof node==='string'&&nodes&&Object.prototype.hasOwnProperty.call(nodes,node)?node:'intro';
 }
 let sofaSide='east';
 function inviteList(side){
  sofaSide=(side||World?.zone)==='west'?'west':'east';
  const wing=sofaSide==='west'?'西厅':'东厅';
  show('inviteList',wing+' · 沙发邀约',`<p class="parlor-rule">邀一位朋友坐坐。她会陪你聊完整段故事。中途离开，下次从书签处继续。</p>
   <div class="sofa-friends">${roomCast().map(([id,name,nick],i)=>btn(`${avatar(i)}<span><b>${esc(name)}</b><small>${bookmark(id)!=='intro'?'继续上次的话题':esc(nick)+' · 相知 '+(Number(profile().relationships[id])||0)}</small></span>`,'@invite',id)).join('')}</div>`,'inn-modal');
 }
 function inviteFriend(id){
  if(!roomCast().some(c=>c[0]===id)||screen!=='world')return;
  closePanel();
  if(World?.supported&&World.invite(id,sofaSide))persist();
  dialogue(id,bookmark(id));
 }
 function sofaStory(c,n){
  const id=talking.id,wing=sofaSide==='west'?'西厅':'东厅';
  const title=c.name.split(' · ')[0];
  show('sofaStory',title,`<div class="sofa-line">
   <div class="sofa-kicker">${wing} · 沙发小叙　相知 ${Number(profile().relationships[id])||0}</div>
   <p class="dialogue-text">${esc(n.text)}</p>
   </div><div class="sofa-replies" role="group" aria-label="回应 ${esc(title)}">
    ${n.choices.map((ch,i)=>btn(`<span aria-hidden="true">${i+1}</span>${esc(ch.label)}`,'@reply',i)).join('')}
   </div>
   <div class="sofa-foot"><small>关窗后点她继续，聊完自动送别。</small>${talking.node!=='intro'?btn('从头聊','@storyReset',id,'small quiet'):''}${btn('送别','@sofaBye',id,'small quiet')}</div>`,'sofa-story');
  const header=overlay.querySelector('.sofa-story .section-head');
  header.querySelector('button').insertAdjacentHTML('beforebegin',btn('看全景','@sofaView','','small'));
  header.querySelector('[data-a="@sofaView"]').setAttribute('aria-expanded','true');
 }
 // 只保存画作的编号和昼夜偏好。各存档共用本机画册，不改旧存档结构。
 const exhibition=window.InnGallery,wingNames=['主厅','西厅','东厅'];
 const artBook=new Map();
 for(const id of exhibition?.rooms||[])for(const wing of exhibition.wings){
  const item=exhibition.record(id,wing);
  artBook.set(item.key,item);
 }
 const savedArt=readKey('gallery');
 const artSet=list=>new Set(Array.isArray(list)?list.filter(k=>artBook.has(k)):[]);
 const seenArt=artSet(savedArt?.seen),nightArt=artSet(savedArt?.night);
 const saveArt=()=>store('gallery',{seen:[...seenArt],night:[...nightArt]});
 const galleryButton=()=>exhibition?btn(`鲸灯画廊 <small>${seenArt.size} / ${artBook.size}</small>`,'@exhibition','','art-entry'):'';
 function paintCanvas(canvas,item){
  const ctx=canvas.getContext('2d');
  if(ctx)exhibition.paint(ctx,canvas.width,canvas.height,item,nightArt.has(item.key));
 }
 function galleryPage(id){
  if(!exhibition)return;
  const {rooms,wings}=exhibition;
  if(!rooms.includes(id))id=rooms.includes(locationId)?locationId:'hall';
  const i=rooms.indexOf(id),items=wings.map(w=>exhibition.record(id,w));
  const walk=screen==='world'&&World?.supported&&World.ready;
  const progress=id=>wings.filter(w=>seenArt.has(id+'.'+w)).length;
  const choices=rooms.map((r,n)=>`<option value="${r}" ${r===id?'selected':''}>${String(n+1).padStart(2,'0')}　${placeName(r)}　${progress(r)}/3</option>`).join('');
  show('exhibition','鲸灯画廊',`<div class="art-heading"><span>${seenArt.size===artBook.size?'已集齐全套':'已欣赏'} · ${seenArt.size} / ${artBook.size}</span><small>点画看故事，切换昼夜</small></div>
   <div class="art-nav"><button type="button" class="btn" data-a="@exhibition" data-v="${rooms[(i+rooms.length-1)%rooms.length]}" aria-label="上一厅">‹</button>
    <select aria-label="选择厅室" id="art-room">${choices}</select>
    <button type="button" class="btn" data-a="@exhibition" data-v="${rooms[(i+1)%rooms.length]}" aria-label="下一厅">›</button></div>
   ${items.map(p=>`<div class="art-line">
    <button type="button" class="art-preview${assistedClass(prog,'art:'+p.key)}" data-a="@painting" data-v="${p.key}"><canvas width="288" height="180" aria-hidden="true"></canvas><span><small>${wingNames[p.zone]}　${seenArt.has(p.key)?'✓ 已赏':'待赏'}${stampText(prog,'art:'+p.key)}</small><b>${p.title}</b></span></button>
    ${walk?btn('到画前','@findArt',p.key,'small'):''}</div>`).join('')}
   <p class="art-caption">${walk?'选「到画前」可以走到画作所在的厅室。':''}画册进度保存在本机。</p>`,'inn-modal art-modal');
  overlay.querySelector('#art-room').onchange=e=>galleryPage(e.target.value);
  overlay.querySelectorAll('.art-preview canvas').forEach((c,n)=>paintCanvas(c,items[n]));
 }
 function displayArt(key){
  const p=artBook.get(key);if(!p)return;
  if(!seenArt.has(key)){seenArt.add(key);saveArt()}
  show('painting',p.title,`<div class="art-heading"><span>${placeName(p.id)} · ${wingNames[p.zone]}</span><small>藏画　${seenArt.size} / ${artBook.size}</small></div>
   <button type="button" class="art-print" data-a="@relight" data-v="${p.key}" aria-label="轻点画面切换昼夜"><canvas width="960" height="600" aria-hidden="true"></canvas></button>
   <p class="art-story">${esc(p.story)}</p>
   <div class="art-buttons">${btn('回画廊','@exhibition',p.id)}${btn('切换昼夜','@relight',p.key,'primary')}</div>`,'inn-modal art-modal art-detail');
  drawPrint(p);
 }
 function drawPrint(p){
  const canvas=overlay.querySelector('.art-print canvas');if(!canvas)return;
  paintCanvas(canvas,p);
  const label=nightArt.has(p.key)?'回到白昼':'点亮夜景';
  canvas.parentNode.setAttribute('aria-label',p.title+' · '+label);
  overlay.querySelector('.art-buttons .primary').textContent=label;
 }
 function relight(key){
  const p=artBook.get(key);if(!p||panel!=='painting'||overlay.querySelector('.art-print')?.dataset.v!==key)return;
  if(nightArt.has(key))nightArt.delete(key);else nightArt.add(key);
  saveArt();drawPrint(p);
  if(p.id===locationId)World?.setPainting?.(p.wing,nightArt.has(key));
 }
 function findArt(key){
  const p=artBook.get(key);
  if(!p||screen!=='world'||!World?.ready)return;
  if(p.id!==locationId)enterWorld(p.id);
  route('@visit','art-'+p.wing);
 }
 function wander(){
  show('wander','逛逛酒馆',`<p class="parlor-rule">选个地方或一位角色，走近后点击或按 E 互动。</p>${btn('沙发邀约 · 选一位朋友聊剧情','@inviteList','','primary sofa-link')}<div class="inn-options">
    ${(locationId==='harmony'?[['piano','海风琴','弹一段合韵'],...corners]:locationId==='apparition'?corners.map(c=>c[0]==='light'?['light','月相仪','转动星环']:c[0]==='glass'?['glass','凝望明月','读月下寄语']:c):corners).map(([id,title,detail])=>btn(`<b>${title}</b><small>${detail}　›</small>`,'@visit',id)).join('')}</div>
    <div class="visit-friends">${roomCast().map(([id,name])=>btn(`<span><img data-art="${id}" alt=""></span>${name}`,'@visit',id)).join('')}</div>
    ${galleryButton()}<p class="parlor-note">左右侧厅各有两台游戏机。轻点墙上的画可以赏画。</p>`,'inn-modal');
 }
 const moonLetters=[
  ['Kimi','拍照的时候别开闪光灯。月亮已经替我打好侧光了。……你往里站点，我说的是合照。'],
  ['MiniMax','我把茶温在窗边了。您要是赶来时月亮已经缺了一角，也请坐一会儿。那一小块，我做成了柠檬挞。'],
  ['DeepSeek','我在纸上算过，今晚这扇窗能装下整个月亮。你坐过来，我再把椅子往左挪一点。'],
  ['ChatGPT','给今晚取个名字吧。要是你愿意，扉页那一行就留给你写。'],
  ['Claude','不想说话的时候，把手心贴在玻璃上就好。我在另一面给你画了一只小小的鲸。'],
  ['Gemini','我偷偷许了两个愿望。一个给月亮，另一个给看月亮的你。'],
  ['千问','我把没解完的题夹进了书里。等月亮升到书脊，我们再想，今晚先歇歇。'],
  ['智谱','你看月面那些灰色的地方。退后两步，它们就连成了一条回家的路。'],
  ['Grok','我和月亮打了个赌，赌你读到这儿会笑。哎，别忍了，我只押了最后一块饼干。']
 ];
 function moonLetter(){
  const p=profile(),i=Number.isSafeInteger(p.moonLetters)&&p.moonLetters>=0?p.moonLetters%moonLetters.length:0;
  const [author,line]=moonLetters[i];
  p.moonLetters=i+1;persist();
  show('letter','凝望明月',`<article class="inn-letter moon-note"><small>暗面月宫　/　月下寄语 ${i+1} ∕ ${moonLetters.length}</small><p>${esc(line)}</p><b>—— ${esc(author)}</b></article>
   <div class="parlor-actions">${btn('收起信笺','@close')}${btn('再读一封','@letter','','primary')}</div>`,'inn-modal');
 }
 const shoreLetters=[
  '下次你来的时候，记得看看最靠窗的杯子。我给你留了一颗方糖。',
  '海风把我的记分纸吹走了。好在那天你笑起来的样子，我全都记得。',
  '我在吧台试出了新茶。两勺桃汁配一勺蜂蜜，尝起来很像日落。',
  '今晚抬头看，海上有两颗挨得很近的星。你挑一颗，剩下那颗归我。',
  '潮水再退一点，浅滩上就会露出一条小路。下次我们沿着它去看灯塔吧。',
  '留声机里那一小段杂音，是橘猫第一次跳上琴键时录下的。',
  '我本来准备了整整七个问题。看见你坐下来，只想问一句，再来一局吗？'
 ];
 let organ=null;
 function concertKeys(){
  show('harp','合韵乐馆 · 海风琴',InnPiano.panel(audio),'inn-modal piano-modal');
  let struck=0;
  organ=InnPiano.mount(overlay,freq=>{
   if(++struck===24)mark('fun:piano');
   if(!audio||!audioStart())return false;
   tone(freq,0,1.05,.08);tone(freq*2,.004,.5,.021,'triangle');tone(freq*3,.004,.22,.007);
   return true;
  });
 }
 const leaveOrgan=()=>{organ?.dispose();organ=null};
 // 挂钟、吊灯和设置共用一个钟点。选主题会把指针拨到对应时刻，拨指针也会换主题。
 const skyNames={bright:'晨汐',warm:'暖灯',night:'夜色'};
 const clock=InnClock.restore(uiRaw.clock,uiState.theme);
 uiState.theme=InnClock.themeAt(clock.at);
 let clockTimer=null;
 function followTime(){
  if(!clock.follow){clearInterval(clockTimer);clockTimer=null;return}
  clockTimer??=setInterval(()=>{if(!document.hidden)tickClock()},20000);
 }
 function tickClock(){if(clock.follow&&clock.at!==InnClock.real())turnClock(InnClock.real(),true)}
 function turnClock(minute,follow=false){
  const before=uiState.theme;
  clock.at=InnClock.wrap(minute);clock.follow=follow;uiState.theme=InnClock.themeAt(clock.at);
  applyUi();followTime();InnClock.update(overlay,clock);
  if(before!==uiState.theme&&!follow)sound('glass');
  if(!follow)mark('fun:clock');
  clearTimeout(turnClock.saving);turnClock.saving=setTimeout(persistUi,260);
 }
 function chooseSky(name){clock.follow=false;clock.at=InnClock.marks[name];uiState.theme=name;followTime();persistUi();applyUi()}
 function clockPanel(){
  show('clock','壁炉挂钟',InnClock.panel(clock),'inn-modal clock-modal');
  InnClock.bind(overlay,()=>clock.at,m=>turnClock(m));
 }
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)tickClock()});
 followTime();
 function touchProp(id){
  const p=profile();
  switch(id){
   case 'wine':case 'books':return openCabinet(id);
   case 'piano':return concertKeys();
   case 'bar':return arcade.start('tea');
   case 'music':return musicPanel();
   case 'clock':return clockPanel();
   case 'light':if(locationId==='apparition'){sound('glass');return say('月相仪 · '+World.signal('light'))}chooseSky(({bright:'warm',warm:'night',night:'bright'})[uiState.theme]);sound('glass');return say('鲸灯 · '+skyNames[uiState.theme]);
   case 'fire':p.flame=World.signal('fire');persist();return say(p.flame?'火苗又蹿了起来。':locationId==='apparition'?'炉火熄了，窗上的月影亮了起来。':'炉火熄了，能听见窗外的海浪。');
   case 'cat':World.signal('cat');sound('glass');return say(['橘猫蹭了蹭你的手心。','它歪过头，尾巴摇得更欢了。','咕噜，咕噜……它还想再被摸一摸。'][rnd(3)]);
   case 'glass':{
    if(locationId==='apparition')return moonLetter();
    const n=Number.isInteger(p.letters)&&p.letters>=0?p.letters%shoreLetters.length:0;p.letters=n+1;persist();
    return show('letter','海湾漂流信',`<article class="inn-letter"><small>第 ${n+1} 封　/　七席来信</small><p>${shoreLetters[n]}</p><b>—— ${cast[n][1]}</b></article>
     <div class="parlor-actions">${btn('收起信笺','@close')}${btn('再读一封','@letter','','primary')}</div>`,'inn-modal');
   }
  }
 }
 function syncScene(){
  if(screen!=='world'){sceneKey='';World?.setBlocked(true);return}
  if(sceneKey!==locationId){
   World?.enter(locationId,{view:'walk',position:profile().world});
   sceneKey=locationId;
  }
  World?.setBlocked(!!panel);
 }
 let closeTip=()=>{};
 render=function(top=false){
  closeTip();InnPad.release();if(!sceneKey||screen!=='world'||sceneKey!==locationId)World?.dismissGuest?.();document.body.classList.toggle('in-world',screen==='world');document.body.classList.toggle('at-table',!!game);applyUi();
  if(screen==='world'){if(World?.supported)World.activate?.(locationId);root.className='world';root.innerHTML=worldHUD();mountImages(root);bindJoystick()}else{old.render(top);if(game){if(!root.querySelector('.table-top [data-a="@leave"]'))root.querySelector('.table-top')?.insertAdjacentHTML('beforeend',btn('离桌走动','@leave','','small'));root.querySelector('.companion')?.classList.add('paper-companion');}}
  TableChat.attach();root.classList.toggle('heart-active',game?.id==='heart');
  if(screen==='setup')syncRules();else if(game&&screen==='play')decorateTable();
  window.RoundTable?.local(game,screen,covered);
  syncScene();
 };
 show=function(...args){
  if(panel==='sofaStory'&&args[0]!=='sofaStory')World?.dismissGuest?.();
  document.body.classList.toggle('sofa-conversation',args[0]==='sofaStory');
  InnPad.release();
  if(panel==='film')leaveFilm();leaveOrgan();
  if(['music','manual','help','settings','saves','inviteList','sofaStory','painting','exhibition'].includes(args[0]))toast.hidden=true;
  if(args[0]!=='mini')arcade.stop();World?.setBlocked(true);return old.show(...args)};
 closePanel=function(){
  if(panel==='sofaStory')document.body.classList.remove('sofa-conversation');
  if(panel==='film')leaveFilm();leaveOrgan();arcade.stop();if(tour)finishTour();tourQueue=[];old.closePanel();World?.setBlocked(screen!=='world');talking=null;tut=null};
 function enterWorld(id,reset=false){arcade.stop();liveNear=null;if(game)save();game=null;covered=false;old.closePanel();screen='world';const p=profile(),target=World?.SCENES[id]?id:(p.world.scene||'hall');locationId=target;p.spots=p.spots||{};
  if(reset){p.world={scene:target,x:0,z:8,yaw:0};p.spots[target]={x:0,z:8,yaw:0}}
  else if(p.world.scene!==target){const at=p.spots[target];p.world={scene:target,x:Number.isFinite(at?.x)?at.x:0,z:Number.isFinite(at?.z)?at.z:8,yaw:Number.isFinite(at?.yaw)?at.yaw:0}}
  else p.spots[target]={x:p.world.x,z:p.world.z,yaw:p.world.yaw||0};
  addSet('visited',target);checkAch();persist();sceneKey='';
  document.getElementById('opening-curtain')?.remove();
  if(World?.supported&&!World.ready){
   // 先让浏览器画出过场，再创建图形上下文。仅第一次进酒馆需要。
   root.className='entering';
   root.innerHTML=`<div role="status" class="lamp-start"><span>✦</span><b>${esc(placeName(target))}</b><small>正在点亮鲸灯…</small></div>`;
   const waiting=root.firstElementChild;
   requestAnimationFrame(()=>requestAnimationFrame(()=>{
    if(waiting.isConnected&&screen==='world')render(true);
   }));
  }else render(true);
 }
 // 两座柜子共用原有的航程储备。领取按厅室和柜子记账，重进房间不能重抽。
 const cabinet={
  wine:[
   ['风信子','瓶封上压着一只小鲸。贴近一点，能听见浪打礁石的声响。'],
   ['晚霞港','红色蜡封下藏着半张船票，日期恰好是你登船的那天。'],
   ['夜航星','瓶身的银粉沉下去，慢慢显出一条回家的航线。']
  ],
  books:[
   ['潮汐表','有人在退潮的时刻画了一排脚印，通向一座小岛。'],
   ['红帆来信','扉页夹着一封未寄出的信，末尾只写了「下次见」。'],
   ['观星笔记','你把书页举到光下，针孔连成一头跃出水面的鲸。']
  ]
 };
 const boonNames={insight:'灵感',resolve:'定心',tokens:'筹码'};
 const shelfArt=(type,i)=>`<i aria-hidden="true" class="keepsake ${type} pick-${i}"><b></b></i>`;
 function openCabinet(type){
  if(screen!=='world'||!Object.hasOwn(cabinet,type))return;
  const wine=type==='wine',p=profile(),taken=p.seenEvents.includes(locationId+':shelf-'+type);
  const title=wine?'酒柜 · 取一瓶':'书柜 · 抽一本';
  const buttons=cabinet[type].map(([name],i)=>btn(`${shelfArt(type,i)}<span>${name}</span>`,'@pullShelf',type+'-'+i,'pick-item')).join('');
  show('shelf',title,`<div class="shelf-content" data-type="${type}"><div class="shelf-items">${buttons}</div>
   <p>${taken?'本柜增益已领取，还能取下藏品细看。':'任选一件，随机获得灵感、定心或筹码。每段航程在每间厅室的酒柜和书柜各可领取一次。'}</p>
   <small>灵感 ${p.boons.insight}　·　定心 ${p.boons.resolve}　·　筹码 ${p.boons.tokens}</small></div>`,'shelf-modal');
 }
 function drawCabinet(value){
  if(screen!=='world'||panel!=='shelf')return;
  const match=/^(wine|books)-([0-2])$/.exec(value);
  if(!match||overlay.querySelector('.shelf-content')?.dataset.type!==match[1])return;
  const [,type,index]=match,i=Number(index),[title,story]=cabinet[type][i],p=profile();
  const key='shelf-'+type,taken=p.seenEvents.includes(locationId+':'+key);
  World?.pullShelf?.(type,i);sound('glass');
  const kinds=Object.keys(boonNames).filter(k=>p.boons[k]<99);
  if(taken||!kinds.length){
   const note=taken?'本柜的增益已领取。':'三种储备都已满。用掉一些再来，领取机会为你保留。';
   return show('inspect',title,`<div class="shelf-content"><p>${story}</p><small>${note}</small><div class="row">${btn('放回柜中','@shelf',type)}${btn('继续走动','@close','','primary')}</div></div>`,'shelf-modal');
  }
  const kind=pick(kinds),amount=Math.min(99-p.boons[kind],1+rnd(2));
  return awardExploreEvent({eventKey:key,title,text:story,reward:{kind,amount},cabinet:true});
 }
 function awardExploreEvent(h){
   if(screen!=='world'||!h||typeof h.eventKey!=='string')return false;
   const p=profile(),key=locationId+':'+h.eventKey,reward=h.reward;
   if(p.seenEvents.includes(key)){World?.consumeEvent?.(h.eventKey);say('这一处的发现已经记入本航程。');return false}
   if(!reward||!['insight','resolve','tokens'].includes(reward.kind)||!Number.isInteger(reward.amount)||reward.amount<1||reward.amount>9)return false;
   // Claim before showing UI: repeated E/pointer events can never duplicate a grant.
   p.seenEvents.push(key);p.boons[reward.kind]=Math.min(99,p.boons[reward.kind]+reward.amount);persist();World?.consumeEvent?.(h.eventKey);prog.stats.explores++;grantXp(10,'厅室发现');checkAch();
   const names=boonNames,uses={insight:'下次针锋相对或终极追问开局增加知识，最多补到 6 点，多余储备保留',resolve:'下次针锋相对或终极追问首轮获得临时盾：每消耗 1 点定心，伤害上限从 6 降低 1，最低 1；多余储备保留',tokens:'下次拥有筹码的牌局，为你增加初始筹码'};
   if(h.cabinet){
    show('explore',h.title,`<div class="shelf-content"><b class="mint">${names[reward.kind]} +${reward.amount}　·　现有 ${p.boons[reward.kind]}</b>
      <p>${esc(h.text)}</p><small>${uses[reward.kind]}。只作用于本机第一席。</small>
      ${btn('收下，继续走动','@close','','primary')}</div>`,'shelf-modal');
    return true;
   }
   show('explore',h.title||'旅途中的发现',`<div class="explore-event stack"><div class="eyebrow">航程发现 · 已记入存档</div><p>${esc(h.text||'你在厅室的一角，找到了一份留给后来者的小小心意。')}</p><h3>获得 ${names[reward.kind]} +${reward.amount}</h3><p>${uses[reward.kind]}。当前储备 ${p.boons[reward.kind]}；匹配玩法开局时自动使用，仅影响本机第一席。</p><p class="hint">同一航程、同一厅室的这项发现只能领取一次。${persistent?'已保存至本机。':'本环境仅本次运行暂存，请导出航程备份。'}</p>${btn('收下，继续走动','@close','','primary')}</div>`);return true;
  }
  function applyExploreBoons(s){
   const p=profile(),used=[];
    if(s.battle&&Array.isArray(s.power)){const n=Math.min(p.boons.insight,Math.max(0,6-s.power[0]));if(n){s.power[0]+=n;p.boons.insight-=n;used.push('知识 +'+n)}}
    if(s.battle&&Array.isArray(s.shield)){const n=Math.min(p.boons.resolve,5);if(n){s.shield[0]=Math.min(s.shield[0]??6,6-n);p.boons.resolve-=n;used.push('首轮伤害上限 '+s.shield[0])}}
    if(Array.isArray(s.chips)&&Number.isFinite(s.chips[0])){const n=p.boons.tokens;if(n){s.chips[0]+=n;p.boons.tokens=0;used.push('筹码 +'+n)}}
   if(used.length){s.log.push('航程发现生效：'+used.join('、')+'（本机第一席）。');save();render();say('探索增益已用于本局：'+used.join('、'))}
  }
  function interact(h){
   if(h?.type==='painting')return displayArt(locationId+'.'+h.zone);
   if(h?.type==='sofa')return inviteList(h.id);
   if(!h)return false;
   if(h.type==='arcade')return arcade.start(h.id);
   if(h.type==='prop')return touchProp(h.id);
   if(h.type==='event')return awardExploreEvent(h);if(h.type==='chair'){if(screen!=='world'||!World?.sit?.(h.id))return false;render();say('已坐下。可选择「站起」恢复走动，或「直接入座」开局。');return true}if(h.type==='character')dialogue(h.id,World?.guest===h.id?bookmark(h.id):'intro');else if(h.type==='table'){chosen=h.id;route('@setup',h.id)}else if(h.type==='archive')journal();else rooms()}
 function bindJoystick(){InnPad.bind(World)}
 function rooms(){show('rooms','对议牌 · 厅室导览',`<p class="muted">每间厅都有中央牌桌和两个休闲侧厅。点人物谈话，点牌桌开局。</p>${roomCards()}`,'rooms-modal')}
 // 月宫的支线不改七席的剧情道具、书签和结局。
 const visits={
  kimi:[
   ['先别过来。往左，两步。','看见月亮刚好停在我肩上了吗？我叫 Kimi。今晚这座宫殿里，只有一件事能让我回头。……你怎么还不喊我名字？',
    ['Kimi！现在回头。','嗯？……刚才那下帅吧。我在镜子前练了三个晚上。第四晚，终于有人站在镜子外面喊我了。'],
    ['镜子里有你架好的风扇。','嘘，小点声。开到二档，披风才不会糊脸。你拿着遥控，以后我出牌就靠你了。']],
   ['慢点走，牌刚飞过去。','正常人是把牌放桌上。我呢，让牌自己落到它该去的地方。接下来这张，会落在你面前。',
    ['那我伸手接住。','喂，别笑。上面写的是我的座位号。你要是缺人，点我就行。'],
    ['它进我的茶杯了。','……水上漂，见过吗？算了，你拿我的杯子。我去洗。']],
   ['这一面镜子，我已经擦干净了。','你终于来了。我要试一招，翻牌的瞬间起身，转过去只留背影。你来喊停。',
    ['停。你还没看牌呢。','我知道。赢了就这么走，输了……你偷偷把我拽回来。'],
    ['我也背过去。','两个人都背过去，谁知道输赢啊？……不过这个背靠背，保留。']]
  ],
  minimax:[
   ['晚上好，请当心台阶。','我是 MiniMax。您愿意替我拿一下茶匙吗？我想行个见面礼，可帽子上的这位一鞠躬就要滑下来。',
    ['我托着它，您慢些。','谢谢您。瞧，它把最喜欢的那颗糖放进您手心了。它很少这样快就肯交朋友，我也是。'],
    ['不必拘礼，一起坐吧。','那么，我就坐在您对面了。茶由我来斟，第一张牌请您先出。']],
   ['您来得正好，水刚烧开。','请问，您在茶里放几块糖？上一位客人说，赢一分加一块。到后来，茶匙都立住了。',
    ['就一块，谢谢。','好的，剩下的分数我就替您收下了。……开个玩笑，您还没出牌呢。'],
    ['猜猜我能赢几分。','那得请您多留一局了。第一局我想仔细看看您的牌风。']],
   ['您介意入镜吗？','我在拍月宫的夜景。镜头一转到窗边，就拍到了您刚才赢牌的笑容。',
    ['可以留给我看看吗？','当然。请稍等，我得先把自己在画外鼓掌的声音调轻一点。'],
    ['这次换我来拍您。','那就劳烦您了。小章鱼，别抢镜，今天我们两个都要入画。']]
  ]
 };
 function visitorDialogue(id){
  if(screen!=='world'||locationId!=='apparition'||!Object.hasOwn(visits,id))return;
  const count=Number(profile().relationships[id])||0;
  const [greeting,text,...replies]=visits[id][count%visits[id].length];
  const name=cast.find(c=>c[0]===id)[1];
  return {visitor:true,name:name+' · 天外来客',greetings:[greeting],nodes:{intro:{text,choices:replies.map(([label,line])=>({label,line}))}}};
 }
 function meetVisitor(id,c,ch){
  const k=cast.findIndex(x=>x[0]===id),name=cast[k][1],first=!canChoose(k);
  talking=null;
  visitors.add(id);prog.visitors=[...visitors];
  const rel=profile().relationships;
  rel[id]=Math.min(99,(Number(rel[id])||0)+1);
  prog.stats.talks++;grantXp(4,'与 '+name+' 交谈');persist();
  show('visitor',c.name,`<div class="dialogue-layout dialogue-stage"><div class="dialogue-portrait" data-pose="smile" data-cue="moon-${id}"><span class="dialogue-orbit"></span><img data-art="${id}" alt=""></div>
   <div class="dialogue-copy"><div class="eyebrow">${first?'✦ 已解锁 · 全部玩法均可选用':'暗面月宫 · 相知 '+rel[id]}</div><p class="dialogue-text">${esc(ch.line)}</p>
   <div class="row">${btn('选用 '+name+' · 镜中异象','@guestPlay',k,'primary')}${btn('再逛一会儿','@close','','quiet')}</div></div></div>`,'story-modal character-focus');
 }
 function dialogue(id,node='intro'){
  const c=visitorDialogue(id)||Content.characters[id];if(!c)return say('这位议席尚在整理手记。');
  if(World?.guest&&World.guest!==id)World.dismissGuest();
  const n=c.nodes[node]||c.nodes.intro;talking={id,node:c.nodes[node]?node:'intro'};
  if(World?.guest===id)return sofaStory(c,n);
  const greeting=c.greetings[(profile().relationships[id]||0)%c.greetings.length];
  const mood=facePrefs[id]||(talking.node==='intro'?'idle':['toast','care','promise','record','echo','return'].includes(talking.node)?'smile':'guess');
  show('dialogue',c.name,`<div class="dialogue-layout dialogue-stage"><div class="dialogue-portrait" data-pose="${mood}"${facePrefs[id]?` data-expression="${mood}"`:''} data-cue="story-${esc(talking.node)}" aria-hidden="true"><span class="dialogue-orbit"></span><img data-art="${id}" alt=""></div><div class="dialogue-copy"><div class="eyebrow">此刻，听 ${esc(c.name)} 说</div><small class="gold">${World?.guest===id?'沙发小叙':placeName(locationId)} · 相知 ${profile().relationships[id]||0}</small>${talking.node==='intro'?`<p class="dialogue-greeting">${esc(typeof greeting==='string'?greeting:greeting?.text||'')}</p>`:''}<p class="dialogue-text">${esc(n.text)}</p><div class="stack dialogue-choices" role="group" aria-label="回应 ${esc(c.name)}">${n.choices.map((ch,i)=>btn(`<span class="choice-index" aria-hidden="true">${String(i+1).padStart(2,'0')}</span>${esc(ch.label)}`,'@reply',i,i===0?'primary':'')).join('')}</div>${World?.guest===id&&talking.node!=='intro'?btn('从头聊','@storyReset',id,'small'):''}</div></div>`,'story-modal character-focus');
 }
 function reply(i){if(!talking)return;const {id,node}=talking,c=visitorDialogue(id)||Content.characters[id],ch=c?.nodes?.[node]?.choices?.[+i];if(!ch)return;
  if(c.visitor)return meetVisitor(id,c,ch);
  profile().storyBookmarks={...profile().storyBookmarks,[id]:ch.next&&ch.next!=='close'?ch.next:'intro'};
  profile().relationships[id]=Math.min(99,(profile().relationships[id]||0)+1);addSet('flags','talk:'+id);addSet('items',ch.grant);addSet('flags',ch.flag);if(ch.grant){const got=(Array.isArray(ch.grant)?ch.grant:[ch.grant]).map(k=>Content.items.find(x=>x.id===k)?.name||k);say('获得 · '+got.join('、'))}unlock();prog.stats.talks++;grantXp(4,'与 '+c.name+' 交谈');checkAch();
  // 收起面板保留沙发上的客人，读到末尾或明确送别才结束这次邀约。
  if(ch.next&&ch.next!=='close'&&c.nodes[ch.next])return dialogue(id,ch.next);
  const leaving=World?.guest===id;
  if(leaving)World.dismissGuest();
  talking=null;closePanel();
  if(leaving&&!ch.grant)say(c.name.split(' · ')[0]+' 已回到原位 · 这段小叙已结束');
 }
 // 作弊码只接受本机已知的名称。不会执行输入内容，也不改变联机房间的裁定和胜负统计。
 const modeTitle=id=>id==='adapt'?'随机应变':MODES[id]?.title||id;
 const normalizeName=s=>String(s||'').normalize('NFKC').toLowerCase().trim().replace(/[\s·《》「」]/gu,'');
 function codePlan(raw){
  const name=normalizeName(raw);if(!name)return;
  const matches=x=>!!x&&(name===normalizeName(x)||name===normalizeName(window.DeepseaLang?.t?.(x,true)));
  const everyone=matches('图鉴')||matches('collection')||matches('gallery');
  const who=cast.find(([id,n,alias])=>[id,n,alias,Content.characters[id]?.name,({deepseek:'深度求索',chatgpt:'GPT',gemini:'双子',qianwen:'通义千问',zhipu:'GLM',kimi:'月之暗面'})[id]].some(matches));
  const mode=allModes.find(id=>[id,modeTitle(id),World?.SCENES?.[id]?.name,id==='duel'?'潮汐试炼':''].some(matches));
  if(!everyone&&!who&&!mode)return;
  const p=profile(),fields={items:new Set(),flags:new Set(),visited:new Set()},guests=[],art=[];
  const add=(field,list)=>{
   for(const value of [list].flat())if(typeof value==='string'&&!p[field].includes(value))fields[field].add(value);
  };
  const character=id=>{
   if(!Content.characters[id]){
    if(!visitors.has(id))guests.push(id);
    return;
   }
   add('flags','talk:'+id);
   for(const node of Object.values(Content.characters[id]?.nodes||{}))for(const option of node.choices||[]){
    add('items',option.grant);add('flags',option.flag);
   }
  };
  const rule=id=>{
   add('flags','game:'+id);
   if(!everyone)add('flags',modeConditions[id]);
   if(roomIds.includes(id))add('visited',id);
  };
  if(everyone){
   cast.forEach(([id])=>character(id));allModes.forEach(rule);
   add('visited',roomIds);add('items',Content.items.map(t=>t.id));
  }else if(who)character(who[0]);else rule(mode);
  for(const k of artBook.keys())if(!seenArt.has(k)&&(everyone||mode&&k.startsWith(mode+'.')))art.push(k);
  for(const b of InnComics.books){
   if(!everyone&&(!who||!b.panels.some(row=>row.cast?.some(c=>c[0]===who[0]))))continue;
   if(b.requires?.some(id=>!visitors.has(id)&&!guests.includes(id)))continue;
   if(!allFlags('comic:').includes('comic:'+b.id))add('flags','comic:'+b.id);
  }
  const title=everyone?'图鉴':who?who[1]:modeTitle(mode);
  const count=Object.values(fields).reduce((sum,v)=>sum+v.size,0)+art.length+guests.length;
  return {title,fields,art,guests,count};
 }
 function codeBox(){
  show('codes','作弊码',`<form id="code-form" class="stack">
   <label for="code-value">角色名、模式名或「图鉴」</label>
   <div class="code-entry"><input id="code-value" maxlength="60" autocomplete="off" spellcheck="false" placeholder="例如 Kimi、风华合韵、图鉴"><button type="submit" class="btn primary">查看范围</button></div>
   <p class="hint">角色名补齐该角色的对话、相关纪念品和漫画。模式名补齐玩法条件、对应厅室及其藏画。「图鉴」补齐角色、玩法、藏画、漫画、纪念品与结局，不代打额外挑战。</p>
   <p class="code-warning">新补齐的图鉴、成就和条件永久标红。不会改变已有成就、等级经验或实战统计。物品和结局写入当前航程，成就、来客与画廊由八份航程共享。</p>
   <div id="code-result" role="status" aria-live="polite"></div></form>`,'code-modal');
  const f=overlay.querySelector('#code-form'),input=f.querySelector('input'),out=f.querySelector('#code-result');
  input.addEventListener('input',()=>out.replaceChildren());
  f.addEventListener('submit',e=>{
   e.preventDefault();
   const plan=codePlan(input.value);
   if(!plan){out.textContent='未找到对应条目，请检查输入的全名。';return}
   if(!plan.count){out.textContent='相关条目已经齐全，本次没有改动。';return}
   out.innerHTML=`<strong>${esc(plan.title)} · 航程 ${meta.slot+1}</strong>
    <p>新增条件 ${plan.fields.flags.size} 项，物品 ${plan.fields.items.size} 件，厅室 ${plan.fields.visited.size} 间，藏画 ${plan.art.length} 幅，来客 ${plan.guests.length} 位。同时结算满足条件的成就和结局。</p>
    ${btn('确认补齐并标红','@applyCode','','danger')}`;
   out.querySelector('button').focus({preventScroll:true});
  });
  input.focus({preventScroll:true});
 }
 function applyCode(){
  if(panel!=='codes'||!overlay.querySelector('[data-a="@applyCode"]'))return;
  const plan=codePlan(overlay.querySelector('#code-value').value);
  if(!plan?.count)return;
  const p=profile(),before=prog.achievements.length;
  for(const [field,values] of Object.entries(plan.fields))for(const v of values){
   p[field].push(v);tag(p,field+':'+v);
  }
  for(const id of plan.guests){visitors.add(id);tag(prog,'guest:'+id)}
  prog.visitors=[...visitors];
  for(const k of plan.art){seenArt.add(k);tag(prog,'art:'+k)}
  if(plan.art.length)saveArt();
  unlock();checkAch();persist();
  if(!game&&screen==='home')render();
  journal();say(`已补齐「${plan.title}」 · 新增 ${prog.achievements.length-before} 项成就`);
 }
 function codexPage(){
  const characterFlags=allFlags('talk:'),games=allFlags('game:'),real=natural('flags'),areas=natural('visited');
  const tagFor=(met,assisted)=>assisted?'<em class="code-stamp">作弊码</em>':met?'<small>已收录</small>':'<small>未收录</small>';
  const roster=cast.map(([id,name],k)=>{
   const guest=k>=foundingCast.length;
   const met=guest?visitors.has(id):characterFlags.includes('talk:'+id);
   const aid=guest?stamped(prog,'guest:'+id):met&&!real.has('talk:'+id);
   const icon=met?`<span class="facepic"><img data-art="${id}" alt=""></span>`:'<span class="unknown-face">?</span>';
   return `<button type="button" class="record ${aid?'assisted':''}" ${met?`data-a="@gallery" data-v="${k}"`:'disabled'}>${icon}<b>${guest&&!met?'天外来客':name}</b>${tagFor(met,aid)}</button>`;
  }).join('');
  const rules=allModes.map(id=>{
   const met=games.includes('game:'+id),aid=met&&!real.has('game:'+id);
   return `<div class="record ${aid?'assisted':''}"><b>${esc(modeTitle(id))}</b>${tagFor(met,aid)}</div>`;
  }).join('');
  const rooms=roomIds.map(id=>{
   const met=allVisited().includes(id),aid=met&&!areas.has(id);
   return `<div class="record ${aid?'assisted':''}"><b>${esc(placeName(id))}</b>${tagFor(met,aid)}</div>`;
  }).join('');
  return `<div class="row">${btn('输入作弊码','@codes','','small')}${btn('花牌与 A 牌','@court',0,'small')}${btn('漫游集','@comics','','small')}${galleryButton()}</div>
   <details class="codex-book"><summary>角色、玩法与厅室图鉴</summary><p class="hint">红底代表作弊码补齐的条件。自然完成的条目保留原色。</p>
    <h3>结识角色</h3><div class="record-grid">${roster}</div>
    <h3>完成玩法</h3><div class="record-grid">${rules}</div>
    <h3>到过的厅室</h3><div class="record-grid">${rooms}</div></details>`;
 }
 function achievementMarkup(a){
  const got=prog.achievements.includes(a.id),key='ach:'+a.id;
  const progress=a.progress?a.progress():null;
  const count=progress?' · '+Math.min(...progress)+' / '+progress[1]+(got&&!a.test()&&!stamped(prog,key)?'（旧版已获）':''):'';
  return `<div class="ach ${got?'unlocked':''}${assistedClass(prog,key)}" data-ach="${a.id}"><b>${got?'★':'☆'} ${esc(a.name)}${stampText(prog,key)}</b><small>${esc(a.desc)}${count}</small></div>`;
 }
 function journal(){const p=profile(),need=levelNeed(prog.level),pct=Math.min(100,Math.round(prog.xp/need*100));show('journal','航海手记 · '+p.name,`<div class="journal-stats"><span><b>${p.items.length}</b> / ${Content.items.length} 件物品</span><span><b>${p.endings.length}</b> / ${Content.endings.length} 个结局</span><span><b>${playedCount(p)}</b> / ${allModes.length} 种玩法</span><span><b>${prog.achievements.length}</b> / ${ACHIEVEMENTS.length} 项成就</span></div>
 <section class="progress-card" aria-label="长期进度"><div class="level-badge">Lv.${prog.level}</div><div class="progress-copy"><b>长期等级 · 长夜同行</b><span>经验 ${prog.xp} / ${need}　·　累计完成牌局 ${prog.stats.games}　胜出 ${prog.stats.wins}　交流发言 ${prog.stats.chats}　探索 ${prog.stats.explores}</span><div class="xp-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${need}" aria-valuenow="${prog.xp}"><i style="width:${pct}%"></i></div><small>${prog.lastTip?esc(prog.lastTip):'升级只会给出小提示，不会改变牌局数值。'}</small></div></section>
 ${codexPage()}<h3>成就墙</h3><p class="hint">成就合并统计八份航程。进度按本版厅室与玩法计算，已获得的星星会保留。</p><div class="ach-grid">${ACHIEVEMENTS.map(achievementMarkup).join('')}</div>
 <h3>随身物品</h3><div class="collection-grid">${Content.items.map(it=>`<div class="collection ${p.items.includes(it.id)?'unlocked':'locked'}${assistedClass(p,'items:'+it.id)}"><b>${stampText(p,'items:'+it.id)}${p.items.includes(it.id)?'✦ '+esc(it.name):'◇ 未知纪念品'}</b><p>${p.items.includes(it.id)?esc(it.description):'与酒馆里的议席交谈，或完成一场牌局。'}</p></div>`).join('')}</div><h3>可以走向的结局</h3><div class="stack">${Content.endings.map(e=>{const yes=p.endings.includes(e.id),met=(e.requires||[]).filter(x=>p.items.includes(x)||p.flags.includes(x)).length;return `<div class="collection ${yes?'unlocked':''}${assistedClass(p,'endings:'+e.id)}"><b>${stampText(p,'endings:'+e.id)}${esc(e.title)}</b><p>${yes?esc(e.text):'尚未解锁 · '+met+' / '+e.requires.length+' 条线索。'+e.requires.map(k=>Content.items.find(x=>x.id===k)?.name||(k.startsWith('game:')?'完成「'+(MODES[k.slice(5)]?.title||k.slice(5))+'」':k.startsWith('talk:')?'与 '+(Content.characters[k.slice(5)]?.name||k.slice(5))+' 交谈':'继续倾听各席的往事')).join('；')}</p>${yes?btn('回看这个结局','@ending',e.id,'small'):''}</div>`}).join('')}</div>`,'journal-modal')}
 function ending(id){const e=Content.endings.find(x=>x.id===id);if(!e||!profile().endings.includes(id))return;show('ending',e.title,`<div class="ending-page"><div class="eyebrow">已记录的航程结局</div><h2>${esc(e.title)}</h2><p>${esc(e.text)}</p><p class="hint">这一页已夹进航海手记。你仍可以留在酒馆，寻找其他回答。</p>${btn('回到手记','@journal','','primary')}${btn('继续走动','@world','','quiet')}</div>`)}
 manage=function(){storeGame();const cur=meta.slot;show('saves','读取存档 · 八份独立航程',`<p>每份航程分别保存牌局进度、场景位置、对话、物品、结局、教学进度与规则配置；退出牌桌再回来，会站在原来走过的位置。</p><div class="save-summary"><span>当前槽位：存档 ${cur+1}</span><span>${persistent?'本机自动保存可用':'仅本页暂存，请导出备份'}</span><span>${meta.profiles.filter((p,i)=>validGame(readKey('slot.'+i))).length} / 8 槽位有牌局</span></div><div class="save-grid">${meta.profiles.map((p,i)=>{const g=readKey('slot.'+i),ok=validGame(g),on=i===meta.slot;return `<div class="collection ${on?'unlocked current':''}"><div class="slot-head"><span class="slot-tag${on?'':' other'}">${on?'当前 · ':''}存档 ${i+1}</span><span>${ok?(g.over?'已结算':'进行中'):'空闲'}</span></div><h3>${esc(p.name)}</h3><p class="slot-progress">${ok?esc(titleOf(g))+(g.over?' · '+esc(g.over.headline):''):'尚未入座，可新建一局。'}<br><span class="slot-meta">物品 ${p.items.length} · 结局 ${p.endings.length} · 最近保存：${p.updated?new Date(p.updated).toLocaleString():'尚无记录'}</span></p><div class="slot-actions">${ok?btn(g.over?'读取结算':'继续此存档','@slotplay',i,'primary'):btn('新建对局','@slotnew',i,'primary')}${on?'':btn('切换为当前','@slot',i)}${btn('重命名','@slotname',i)}${btn('清空','@slotclear',i,'quiet')}</div></div>`}).join('')}</div><div class="row">${btn('导出全部航程','@export','','small')}${btn('导入航程备份','@import','','small')}<input hidden type="file" accept="application/json,.json" id="save-import"></div><p class="hint">存档包含未公开的牌与手记，请勿把设备交给不信任的人。导出文件可备份和换设备；关闭页面或切到后台前会自动保存。</p>`,'saves-modal')};
 function switchSlot(i){if(!Number.isInteger(i)||i<0||i>7)return;if(game)save();meta.slot=i;saved=readKey('slot.'+i);if(!validGame(saved))saved=null;game=null;covered=false;persist();old.closePanel();screen='home';sceneKey='';render(true);say('切换至 '+profile().name)}
 function playSlot(i){if(!Number.isInteger(i)||i<0||i>7)return;if(game)save();meta.slot=i;saved=readKey('slot.'+i);if(!validGame(saved)){saved=null;persist();manage();return say('这份存档尚未入座')}old.closePanel();game=saved;locationId=game.id;covered=false;screen='play';sceneKey='';persist();step(-2,true)}
 function newInSlot(i){if(!Number.isInteger(i)||i<0||i>7)return;if(game)save();meta.slot=i;saved=readKey('slot.'+i);if(!validGame(saved))saved=null;game=null;covered=false;persist();old.closePanel();screen='home';locationId='hall';render(true);say('已切换到存档 '+(i+1)+'，请选择玩法开局')}
 function exportSaves(){save();const payload={type:'deepsea-councils-save',version:2,meta,gallery:{seen:[...seenArt],night:[...nightArt]},slots:meta.profiles.map((_,i)=>readKey('slot.'+i))};downloadText('对议牌-航程备份.json',JSON.stringify(payload,null,2),'application/json')}
 async function importSaves(file){if(!file)return;delete window.__pendingSaveImport;try{if(file.size>8*1024*1024)throw Error('文件超过 8 MB');const data=JSON.parse(await file.text());if(data.type!=='deepsea-councils-save'||data.version!==2||!Array.isArray(data.meta?.profiles)||data.meta.profiles.length!==8||!Array.isArray(data.slots)||data.slots.length!==8)throw Error('不是本游戏的航程备份');if(!Number.isInteger(data.meta.slot)||data.meta.slot<0||data.meta.slot>7)throw Error('航程编号无效');for(const g of data.slots)if(g!==null&&!validGame(g))throw Error('牌局数据不完整');for(const p of data.meta.profiles){if(typeof p.name!=='string'||p.name.length>80||!['items','flags','endings','visited'].every(k=>Array.isArray(p[k])&&p[k].every(v=>typeof v==='string'))||!p.world||!World.SCENES[p.world.scene]||!['x','z','yaw'].every(k=>typeof p.world[k]==='number'&&Number.isFinite(p.world[k]))||!p.tutorials||typeof p.tutorials!=='object'||!Object.values(p.tutorials).every(v=>typeof v==='boolean')||!p.relationships||typeof p.relationships!=='object'||!Object.values(p.relationships).every(v=>Number.isInteger(v)&&v>=0&&v<=99))throw Error('航程数据不完整')}for(const p of data.meta.profiles){if(!validInnProfile(p))throw Error('酒馆游玩记录无效');if(p.seenEvents!==undefined&&(!Array.isArray(p.seenEvents)||!p.seenEvents.every(x=>typeof x==='string'&&x.length<=160)))throw Error('探索记录无效');if(p.boons!==undefined&&(!p.boons||typeof p.boons!=='object'||Array.isArray(p.boons)||!Object.entries(p.boons).every(([k,n])=>['insight','resolve','tokens'].includes(k)&&Number.isInteger(n)&&n>=0&&n<=99)))throw Error('探索奖励无效');p.seenEvents=p.seenEvents||[];p.boons={insight:0,resolve:0,tokens:0,...p.boons}}window.__pendingSaveImport=data;show('import-confirm','导入会替换八份航程',`<p>已检查备份格式。可先导出当前航程作为备份。</p><div class="row">${btn('先导出当前航程','@export')}${btn('导入这份备份','@importconfirm','','primary')}</div>`)}catch(e){say('导入失败：'+e.message)}}
 function chapterData(key){if(key.startsWith('mode:'))return Guide.modes[key.slice(5)];return Guide.specials[key]}
 function stopTutorialClock(){if(game?._tutorialRemainingMs){pausedTimer=game._tutorialRemainingMs}else if(game?.until&&!pausedTimer){pausedTimer=Math.max(1000,game.until-Date.now());game._tutorialRemainingMs=pausedTimer;game.until=0;save()}}
 function restoreTutorialClock(){const remaining=pausedTimer||game?._tutorialRemainingMs;if(game&&remaining){game.until=Date.now()+remaining;delete game._tutorialRemainingMs;pausedTimer=0;save()}}
 function queueTutorials(keys,force=false){for(const key of keys)if(chapterData(key)&&(force||!profile().tutorials[key])&&!tourQueue.includes(key)&&tour?.key!==key)tourQueue.push(key);if(!tour&&tourQueue.length)beginTour(tourQueue.shift())}
 function beginTour(key){tour={key,index:0};stopTutorialClock();tourView()}
 function tourView(){const d=chapterData(tour.key),s=d.steps[tour.index];show('tutorial',d.title+' · 上手指引',`<div class="tutorial-page"><div class="tutorial-progress"><i style="width:${(tour.index+1)/d.steps.length*100}%"></i></div><small>第 ${tour.index+1} / ${d.steps.length} 步</small><h2>${esc(s.title)}</h2><p>${esc(s.text)}</p><div class="row">${tour.index?btn('上一步','@tourback','','quiet'):''}${btn(tour.index===d.steps.length-1?'明白了，开始':'下一步','@tournext','','primary')}${btn('跳过本项','@tourskip','','quiet small')}</div><small class="muted">初次使用会自动打开；规则书里可以随时重看。</small></div>`,'tutorial-modal')}
 function finishTour(){if(!tour)return;profile().tutorials[tour.key]=true;tour=null;persist();restoreTutorialClock()}
 function nextTour(skip=false){if(!tour)return;const d=chapterData(tour.key);if(!skip&&tour.index<d.steps.length-1){tour.index++;tourView()}else{finishTour();old.closePanel();if(tourQueue.length)beginTour(tourQueue.shift());else{World?.setBlocked(screen!=='world');render()}}}
 // ===== 交互式教学模式：在弹层里真正选牌、扣牌、看裁定，并完成一次小测 =====
 const TUT_HAND=[8,26,35],TUT_FOE=[45],TUT_LABELS={8:'♥9',26:'♠A',35:'♠10',45:'♠7'};
 function tutView(){
  if(!tut)return;const st=tut.step;let body='';
  if(st===0){body=`<div class="tut-hero"><div class="eyebrow">互动教学 · 第 1 / 5 步</div><h2>先认识你手里的牌</h2><p>对议牌每轮从手牌里暗置 <b>1–2 张</b>。红桃♥、方块♦和大王算红组；黑桃♠、梅花♣和小王算黑组。A=1，J/Q/K=11/12/13，王=0。</p><div class="hand">${TUT_HAND.map(c=>pc(c,'','',false)).join('')}</div><p class="hint">示例手牌：♥9、♠A、♠10。注意：你出什么颜色都可以，不是只能出自己阵营的颜色。</p><div class="row">${btn('下一步：选牌','@tutnext','','primary')}</div></div>`}
  else if(st===1){body=`<div class="tut-hero"><div class="eyebrow">互动教学 · 第 2 / 5 步</div><h2>亲手选 1–2 张牌</h2><p>试着选中 <b>♥9</b> 和 <b>♠A</b>，再点「扣牌」。点已选中的牌可以取消。</p><div class="hand">${TUT_HAND.map(c=>pc(c,'@tutpick',c,tut.sel.includes(c))).join('')}</div><p>已选：${tut.sel.length?tut.sel.map(c=>TUT_LABELS[c]).join('、'):'还没有选牌'}</p><div class="row">${btn('清空重选','@tutclear','','small',!tut.sel.length)}${btn('扣牌 · 亮牌','@tutplay','','primary',tut.sel.length!==2)}</div></div>`}
  else if(st===2){const j=judge([...tut.sel,...TUT_FOE]);body=`<div class="tut-hero"><div class="eyebrow">互动教学 · 第 3 / 5 步</div><h2>一起亮牌，按颜色算均点</h2><div class="row tut-table"><div><small>你出</small>${cards(tut.sel)}</div><span class="muted">＋</span><div><small>对席出</small>${cards(TUT_FOE)}</div></div>${judged(j)}<p>红组只有 ♥9，均点 <b>9</b>；黑组是 ♠A(1) 与 ♠7(7)，(1+7)÷2 = <b>4</b>。所以<b>红方胜</b>。你出的 ♠A 虽然计入黑组，却拉低了对面的黑均点——这就是“用对面的颜色打低对手”。</p><div class="row">${btn('下一步：小测','@tutnext','','primary')}</div></div>`}
  else if(st===3){body=`<div class="tut-hero"><div class="eyebrow">互动教学 · 第 4 / 5 步</div><h2>小测：王与翻转</h2><p>如果这一轮双方亮出的牌里，<b>王（大王或小王）一共有奇数张</b>，裁定会怎样变化？</p><div class="row">${btn('红黑胜负翻转','@tutquiz','flip','primary')}${btn('王最多的颜色直接获胜','@tutquiz','most')}${btn('本局作废，重新发牌','@tutquiz','reset')}</div><p class="hint">提示：王都按 0 点计算，大王算红、小王算黑。平局时不会翻转。</p></div>`}
  else{body=`<div class="tut-hero"><div class="eyebrow">互动教学 · 第 5 / 5 步 · 完成</div><h2>你已经会打一轮了</h2><p>记住这条顺序：<b>选牌 → 扣牌 → 亮牌 → 分色求均点 → 判胜负</b>。在针锋相对与终极追问里，赢家还能把均点变成语言伤害、恢复信念或下轮护盾。</p><div class="tut-badge">✦ 互动教学完成 · +20 经验</div><div class="row">${btn('去实战一局','@setup','classic','primary')}${btn('返回大厅','@close','','quiet')}</div></div>`}
  show('tutorial-play','互动教学',`<div class="tut-page"><div class="tutorial-progress"><i style="width:${(st+1)/5*100}%"></i></div>${body}</div>`,'tutorial-modal tutorial-play-modal');
 }
 function tutPick(c){if(!tut||tut.step!==1)return;const i=tut.sel.indexOf(c);if(i>=0)tut.sel.splice(i,1);else if(tut.sel.length<2)tut.sel.push(c);else say('最多选 2 张，先取消一张吧');tutView()}
 function tutNext(){if(!tut)return;if(tut.step===1&&tut.sel.length!==2)return say('请先选 2 张牌');if(tut.step>=4)return;tut.step++;if(tut.step===4&&!profile().tutorials['interactive']){profile().tutorials['interactive']=true;persist();grantXp(20,'完成互动教学');checkAch()}tutView()}
 function tutQuiz(v){if(!tut)return;if(v==='flip'){say('答对了！奇数张王会把红黑胜负翻转。');tut.step=4;tutView()}else say('再想想：王只有 0 点，不会让某种颜色直接获胜，也不会作废。')}
 function interactiveTutorial(){tut={step:0,sel:[]};tutView()}
 // 每次只读一个主题。原图按需解码，编号和操作说明与拍摄清单共用数据。
 function plateGroup(shots){
  if(!shots?.length)return '';
  return `<div class="plate-group">${shots.map((s,i)=>{
   const name=s.file.slice(0,-4),src=window.DEEPSEA_SHOTS?.[name];
   return `<figure class="plate" data-plate="${name}"><figcaption><div class="plate-title"><small>${String(i+1).padStart(2,'0')}</small><b>${esc(s.title)}</b></div>
    <p>${esc(s.caption)}</p></figcaption>${src?`<button type="button" class="plate-picture" data-a="@zoom" data-v="${name}" aria-label="放大查看${esc(s.title)}"><img loading="${i?'lazy':'eager'}" decoding="async" src="${src}" alt="${esc(s.title)}"></button>`:''}
    <ol class="plate-key">${s.notes.map((n,j)=>`<li><i>${j+1}</i>${esc(n)}</li>`).join('')}</ol></figure>`;
  }).join('')}</div>`;
 }
 function manual(page=''){
  const sections=window.DEEPSEA_TOUR||[],index=sections.findIndex(s=>s.key===page),rules=page==='rules',active=sections[Math.max(0,index)];
  if(!active)return help('world');
  const nav=sections.concat({key:'rules',heading:'规则图解'}).map(s=>btn(s.heading,'@manual',s.key,'small '+(s.key===(rules?'rules':active.key)?'on':''))).join('');
  const indexBlock=()=>{
   const kinds=[['mode','酒馆与 '+allModes.length+' 种玩法'],['base','基础牌规'],['extra','笔记扩展'],['policy','执行方针']];
   const all=[...Object.entries(Guide.modes).map(([k,v])=>['mode:'+k,v.title]),...Object.entries(Guide.specials).map(([k,v])=>[k,v.title])];
   return kinds.map(([prefix,title])=>`<h3>${title}</h3><div class="rule-index-grid">${all.filter(([k])=>k.startsWith(prefix+':')).map(([key,label])=>btn(esc(label),'@help',key,'small')).join('')}</div>`).join('');
  };
  const next=sections[(index<0?0:index)+1];
  show('manual','图示手册',`<div class="album">
   <nav class="album-tabs" aria-label="图示手册目录">${nav}</nav>
   <div class="album-caption">${rules?'每章附有实机图解。示例牌局相互独立，可用章节菜单随时换页。':'点图放大，按编号找操作。图中为桌面布局，小屏上的菜单会收起。'}</div>
   ${!rules&&active.key==='tour:table'?`<div class="hint"><b>好友开房 · 网页版</b>
    <p>进玩法设置选好人数与规则，点「开临时房」或「开云房」。用「复制邀请链接」发给朋友，朋友打开后点「加入房间」。两位真人入座后可请电脑补位。单人挑战和小游戏只开放观战，小游戏从「开观战房」另起一局。</p>
    <p>临时房由房主的浏览器发牌和保存牌局。只和信任的朋友玩，房主分享后请切回牌桌并保持前台。双方至少需要一条相同的可用线路。云房连不上时可以改开临时房，记得重发新链接。</p>
    <p>房主展开「邀请观战」复制观战链接，收到申请后点「同意」。点「聊天」发文字或角色表情。公聊对在座玩家和获准观战的朋友可见。「风华合韵」开局后还可以单独选择一席私信。临时房由房主设备处理消息，请勿发送敏感内容。</p>
    <p>想中途离开，选「暂时离开」。两小时内在原浏览器打开玩法设置，点「返回临时房」或返回上次房间。结束房间会让全员离开。</p></div>`:''}
   ${rules?indexBlock():plateGroup(active.shots)}
   <div class="row album-next">${index>0?btn('‹ '+sections[index-1].heading,'@manual',sections[index-1].key,'small quiet'):''}
   ${rules?btn('返回第一页','@manual','','small'):btn('下一节　'+(next?.heading||'规则图解')+' ›','@manual',next?.key||'rules','small primary')}</div>
  </div>`,'manual atlas');
 }
 function inspectPlate(name){
  const figure=Array.from(overlay.querySelectorAll('.plate')).find(f=>f.dataset.plate===name);
  if(!figure)return;
  inspectImage(figure.querySelector('img'),figure.querySelector('button'));
 }
 function inspectArt(value){
  const trigger=overlay.querySelector('[data-a="@inspectArt"]');
  if(!trigger||trigger.dataset.v!==String(value))return;
  const design=panel==='court'?CourtArt.design(Number(value)):null;
  const k=design?design[1]:Number(value);
  if(!design&&(panel!=='gallery'||!canChoose(k)))return;
  const [id,label]=cast[k],alt=design?label+' · '+design[3]:label;
  // 只解码当前选中的插画。静态、低帧率和省流量模式也能点开原尺寸资源。
  const src=design&&val(design[0])===1?DeepseaPortraits.staticArt(id,design[2]):art(id);
  inspectImage({src,alt},trigger,true);
 }
 function inspectImage(src,trigger,artwork=false){
  if(!src||overlay.querySelector('.print-view'))return;
  const dialog=document.createElement('dialog');
  dialog.className='print-view'+(artwork?' original-view':'');
  dialog.setAttribute('aria-label',artwork?'高清查看':'放大查看截图');
  dialog.innerHTML=`<div class="print-bar"><b>${esc(src.alt)}</b><button type="button" class="btn small" data-size>原图</button><button type="button" class="btn small" data-exit>返回 ×</button></div><div class="print-scroll"><img alt="${esc(src.alt)}" src="${esc(src.src)}" decoding="async"></div>`;
  overlay.append(dialog);
  const size=dialog.querySelector('[data-size]'),box=dialog.querySelector('.print-scroll');
  const dismiss=()=>{if(dialog.open&&dialog.close)dialog.close();dialog.remove();trigger?.focus({preventScroll:true})};
  dialog.querySelector('[data-exit]').onclick=dismiss;
  const zoom=()=>{
   const big=box.classList.toggle('actual');
   size.textContent=big?'适应屏幕':'原图';box.scrollTo?.(0,0);
  };
  size.onclick=box.querySelector('img').onclick=zoom;
  if(artwork)box.querySelector('img').onerror=()=>{dismiss();say('图片尚未载入，请稍后再试。')};
  dialog.addEventListener('click',e=>{if(e.target===dialog||e.target===box)dismiss()});
  dialog.addEventListener('cancel',e=>{e.preventDefault();dismiss()});
  dialog.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();dismiss()}});
  if(dialog.showModal)dialog.showModal();else dialog.setAttribute('open','');
  size.focus({preventScroll:true});
 }
 function ruleFigures(key){
  const shots=Guide.shots?.[key]||[];
  const book={'mode:harmony':['风华合韵','Fenghua-Heyun'],'mode:pursuit':['永恒追讨','Yongheng-Zhuitao']}[key];
  const booklet=book&&window.DEEPSEA_MEDIA?'<a class="btn small" href="docs/'+book[1]+'.pdf" target="_blank" rel="noopener">竖版手册 PDF</a>':'';
  return shots.length?`<div class="plate-top"><span>${book?book[0]+' · '+shots.length+' 张实机图解，点图放大。':'示例牌局相互独立，点图可放大。'}</span>${booklet}${btn('图解目录','@manual','rules','small')}</div>${plateGroup(shots)}`:'';
 }

 function currentTutorialKeys(){if(!game||game.cfg.fast)return [];const opt=game.cfg.opt||{},keys=game.cfg.adapt?['mode:adapt','mode:'+game.id]:['mode:'+game.id];if(['night','classic','duel','pursuit'].includes(game.id)){if(game.id!=='pursuit')keys.push('base:'+(opt.base||'plain'));for(const k of ['shift','declare','return','ask','show','link','again','invert','color','browse','gift','bet','invest'])if(opt[k])keys.push('extra:'+k)}if(/^[0-8]$/.test(opt.policy))keys.push('policy:'+opt.policy);const pk=game.policy?.k??game.policy?.id;if(Number.isInteger(pk))keys.push('policy:'+pk);return keys}
  function chapterList(){return [...Object.entries(Guide.modes).map(([k,v])=>[k,v.title]),...Object.entries(Guide.specials).map(([k,v])=>[k,'规则 · '+v.title]),['glossary','术语速查'],['notes','原始规则原稿'],['changes','补充约定'],['credit','素材署名']]}
 function glossaryBody(){return `<div class="glossary-grid">${GLOSSARY.map(k=>`<div class="glossary-item"><b>${esc(TERMS[k][0])}</b><p>${esc(TERMS[k][1])}</p></div>`).join('')}</div><p class="hint">桌面端可悬停带下划线的术语，触屏可点按查看。也可在「游戏设置」里开关术语提示。</p>`}
 help=function(id='world'){
  if(['notes','changes','credit'].includes(id)){old.help(id);return}
  if(id==='glossary'){show('help','酒馆规则书',`<label class="lookup">章节<select id="chapter">${options(chapterList(),'glossary')}</select></label><article><h2>术语速查</h2><p>界面中带虚线下划线的词都可以点按或悬停查看解释。这里集中列出当前玩法会用到的词。</p>${glossaryBody()}<p>${btn('重新看渐进提示','@hintreset','','small')}</p></article>`,'manual');return}
   const key=Guide.specials[id]?id:id.startsWith('mode:')&&Guide.modes[id.slice(5)]?id:'mode:'+(Guide.modes[id]?id:'world'),d=chapterData(key),chapterId=key.startsWith('mode:')?key.slice(5):key;if(!d)return old.help(id);
   show('help','酒馆规则书',`<label class="lookup">章节<select id="chapter">${options(chapterList(),chapterId)}</select></label><article><h2>${esc(d.title)}</h2><p>${esc(d.intro)}</p>${['mode:harmony','mode:pursuit'].includes(key)?'<div class="row">'+btn('跳到详细规则','@hyJump','rules','small')+btn('看胜负示例','@hyJump','finish','small')+'</div>':''}${ruleFigures(key)}${btn('重新看分步教学','@tutorial',key,'small primary')}<h3>按顺序玩</h3><ol>${d.steps.map(s=>`<li><b>${esc(s.title)}</b><p>${esc(s.text)}</p></li>`).join('')}</ol><h3 id="hy-rule-text">详细规则与边界</h3>${d.rules.map(t=>`<p>${esc(t)}</p>`).join('')}${d.example?'<h3>完整例子</h3><p>'+esc(d.example)+'</p>':''}<p>${btn('术语速查','@glossary','','small')}${btn('重置渐进提示','@hintreset','','small quiet')}</p></article>`,'manual')
 };
 // 与开局设置联动：只显示当前规则真正需要的数值，并实时更新说明。
 function syncRules(){
  const f=document.getElementById('config');if(!f||!f.elements)return;
  Adaptive.bind(f);
  const el=n=>f.elements[n];
  const spread=document.getElementById('heart-spread');
  if(el('sea')&&el('sea').value==='open'&&!spread){
    f.querySelector('#players').insertAdjacentHTML('beforebegin',MODES.heart.preparation);
  }
  if(spread){
    const hidden=el('sea').value==='hidden';
    // 暗海设置下移除明牌预览，切回时再恢复。
    if(hidden)spread.remove();
  }
  if(el('base')){const d=document.getElementById('base-desc');if(d){const o=el('base').selectedOptions?.[0];d.textContent=o?.dataset?.desc||''}}
   if(el('variation')&&document.getElementById('hy-variation'))document.getElementById('hy-variation').textContent=MODES.harmony.variations[Number(el('variation').value)][1];
  if(typeof RoomView!=='undefined')RoomView.refresh();
  Adaptive.refresh();
  if(el('policy')){const d=document.getElementById('policy-desc');if(d){const o=el('policy').selectedOptions?.[0];d.textContent=o?.dataset?.desc||''}}
  if(el('return')){const on=!!el('return').checked;for(const x of f.querySelectorAll('[data-cond="return"]')){x.hidden=!on;for(const control of x.querySelectorAll('input,select,textarea'))control.disabled=!on}}
  if(el('invert')){const on=!!el('invert').checked;for(const x of f.querySelectorAll('[data-cond="invert"]')){x.hidden=!on;for(const control of x.querySelectorAll('input,select,textarea'))control.disabled=!on}}
  const sum=document.getElementById('extra-summary');if(sum){const on=[...f.querySelectorAll('.choices input[type=checkbox]:checked')].map(x=>window.DeepseaLang?.raw(x.closest('label')?.querySelector('b'))||x.closest('label')?.querySelector('b')?.textContent||x.name);const tr=el('trial')?.checked?'潮汐试炼':'';const all=[...on,...(tr?[tr]:[])];sum.textContent=all.length?'已启用 '+all.length+' 项：'+all.join('、'):'当前未启用'}
  diffDesc();
 }
 function applyPreset(kind){
  const f=document.getElementById('config');if(!f)return;const set=(n,v)=>{const x=f.elements[n];if(!x)return;if(x.type==='checkbox')x.checked=!!v;else x.value=String(v)};
  if(kind==='pure'){set('base','plain');set('policy','');for(const x of f.querySelectorAll('.choices input[type=checkbox]'))x.checked=false;set('trial',false);say('已套用「纯净入门」：只按基础牌规与王翻转练习')}
  else if(kind==='classic'){set('base','plain');set('policy','');for(const x of f.querySelectorAll('.choices input[type=checkbox]'))x.checked=x.name==='return';set('target',12);set('trial',false);say('已套用「经典对议」：纯净牌规 + 回归目标 12')}
  else if(kind==='rich'){set('base','plain');set('policy','random');for(const x of f.querySelectorAll('.choices input[type=checkbox]'))x.checked=['return','ask','bet','invest'].includes(x.name);set('target',20);say('已套用「热闹夜谈」：每轮随机方针 + 回归/互问/牌注/投资')}
  syncRules();
 }
 const faces=[['','自然'],['guess','猜牌'],['smile','笑眼']];
 function innFaces(){
  const choices=id=>faces.map(([pose,label])=>btn(label,'@setFace',id+'.'+pose)).join('');
  show('innFaces','酒馆表情',`<p class="mood-help">自然表情跟随待机和剧情。选「猜牌」或「笑眼」会固定她在漫游、沙发小叙和对话时的表情，不影响对局。</p>
   <div class="mood-row mood-all"><b>全部角色</b><div>${choices('all')}</div></div>
   <div class="mood-list">${cast.map(([id,name],i)=>!canChoose(i)?'':`<div class="mood-row" data-actor="${id}"><img alt=""><div><b>${esc(name)}</b><div role="group" aria-label="${esc(name)} 的表情">${choices(id)}</div></div></div>`).join('')}</div>`,'mood-modal');
  paintFaces();
 }
 function paintFaces(){
  for(const row of overlay.querySelectorAll('.mood-row')){
   const id=row.dataset.actor,chosen=facePrefs[id];
   const img=row.querySelector('img');
   if(img&&img.dataset.preview!==chosen){
    img.dataset.preview=chosen;
    img.onerror=()=>{img.onerror=null;img.src=DeepseaPortraits.staticArt(id,'thumb')};
    img.src=DeepseaPortraits.staticArt(id,chosen?chosen+'-still':'table');
   }
   for(const button of row.querySelectorAll('button')){
    const value=button.dataset.v.split('.')[1];
    const on=id?chosen===value:Object.values(facePrefs).every(x=>x===value);
    button.setAttribute('aria-pressed',String(on));
   }
  }
 }
 function setFace(value){
  const [id,pose]=value.split('.');
  if(!faces.some(([key])=>key===pose))return;
  for(const [who] of cast)if(id==='all'||id===who)facePrefs[who]=pose;
  persistUi();World?.setExpressions?.();paintFaces();
 }
 const langButton=(id,name)=>`<button type="button" class="btn ${(window.DeepseaLang?.lang||'zh')===id?'on':''}" data-a="@setlang" data-v="${id}" lang="${id}" translate="no">${name}</button>`;
 async function chooseLang(id){
  const L=window.DeepseaLang;if(!L)return;
  if(id==='en'&&!L.ready)say('正在载入英文…');
  const ok=await L.set(id);
  if(!ok)return say('英文没能载入，请检查网络后再试。');
  if(screen==='home')render();
  if(document.querySelector('.settings-modal'))settingsPanel();
  say(id==='en'?'已切换为英文':'已切换为中文');
 }
 window.addEventListener?.('councils-lang',()=>World?.relabel?.());
 function settingsPanel(){
  const themes=[['bright','晨汐 · 明亮'],['warm','暖灯 · 黄昏'],['night','夜色 · 深海']];
  show('settings','游戏设置',`<div class="settings-grid">
   <div class="setting-card"><h3>语言 / Language</h3><p>界面、规则、剧情和台词可切换为英文，随时能换回来，存档通用。</p><div class="seg">${langButton('zh','中文')}${langButton('en','English')}</div></div>
   <div class="setting-card"><h3>沉浸操作</h3><p>点全屏按钮或按 Shift + F。点罗盘或按 Q 打开，向扇区拖动后松开，也可用方向键和回车。按 Esc 逐层返回。</p>${window.InnCompass?.toolButton()||''}</div>
   <div class="setting-card"><h3>缩放与画面比例</h3><p>${InnDisplay.label()} · 首页、酒馆和牌桌通用</p>${btn('调整画面','@screenOptions')}</div>
   <div class="setting-card"><h3>酒馆表情</h3><p>为已结识的角色单独选表情，或一起恢复自然待机。</p>${btn('设置人物表情','@innFaces')}</div>
   <div class="setting-card"><h3>画面主题</h3><p>默认使用更明亮的「晨汐」照明；也可切回暖灯或夜色，不影响牌局规则。</p><div class="seg">${themes.map(([k,n])=>btn(n,'@settheme',k,uiState.theme===k?'on':'')).join('')}${btn('拨挂钟 '+InnClock.text(clock.at),'@clock')}</div></div>
   <div class="setting-card"><h3>文字大小</h3><p>放大界面与规则文字，适合小屏或长辈阅读。</p><div class="seg">${btn('标准','@settext','md',uiState.text==='md'?'on':'')}${btn('大号','@settext','lg',uiState.text==='lg'?'on':'')}</div></div>
   <div class="setting-card"><h3>术语提示</h3><p>带虚线的词（信念、议点、均点等）桌面悬停或触屏点按即可看白话解释。</p><div class="seg">${btn('开启','@settip','on',uiState.tips!==false?'on':'')}${btn('关闭','@settip','off',uiState.tips===false?'on':'')}${btn('术语速查表','@glossary','')}</div></div>
   <div class="setting-card"><h3>动效</h3><p>减少动效会停用角色动画、浮字与界面过渡。</p><div class="seg">${btn('保留动效','@setmotion','on',!uiState.motionForce?'on':'')}${btn('减少动效','@setmotion','off',uiState.motionForce?'on':'')}</div></div>
   <div class="setting-card cast-setting"><h3>角色动画</h3><p>自动模式会为手机选小图。轻量模式还会暂停漫游中的待机动画。系统减少动态效果或省流量时优先显示静态图。</p><div class="seg">${[['auto','自动'],['lite','轻量'],['still','静态']].map(([v,t])=>btn(t,'@portraitMode',v,uiState.portraits===v?'on':'')).join('')}</div></div>
   <div class="setting-card"><h3>成就与图鉴</h3><p>查看收藏，或用作弊码补齐未解锁的内容。补齐的条目会标红。</p><div class="row">${btn('航海手记','@journal')}${btn('作弊码','@codes')}</div></div>
   <div class="setting-card"><h3>牌面样式</h3><p>J、Q、K 和两张王可显示角色插画，牌值与规则不变。</p><div class="seg">${btn('七席花牌','@faceStyle','court',CourtArt.on?'on':'')}${btn('素面','@faceStyle','plain',!CourtArt.on?'on':'')}${btn('图鉴','@court',0)}</div><p>红桃与方块 A 由 MiniMax 出镜，黑桃与梅花 A 由 Kimi 出镜。A 仍是 1 点数字牌。</p><div class="seg">${btn('天外来客 A 牌','@aceStyle','court',CourtArt.aces?'on':'')}${btn('素面','@aceStyle','plain',!CourtArt.aces?'on':'')}${btn('查看 A 牌','@court',14)}</div></div>
   <div class="setting-card"><h3>漫游摇杆</h3><p>拖动调整位置，放大网页时也会跟随屏幕。</p>${btn('调整摇杆','@adjustPad')}</div>
   <div class="setting-card"><h3>声音</h3><p>音效与留声机配乐可在此或顶部栏随时开关。</p><div class="seg">${audioButtons()}</div></div>
   <div class="setting-card"><h3>漫游集</h3><p>酒馆与暗面月宫的四格漫画，已读 ${comicsRead()} / ${InnComics.books.length} 话。</p>${btn('翻开漫游集','@comics')}</div>
   <div class="setting-card"><h3>API 角色</h3><p>接入你自己的模型服务，让角色真的聊天、发表情、扔道具和出牌。当前：${esc(InnBrain.summary())}</p>${btn('接入 API','@brain')}</div>
   <div class="setting-card"><h3>数据与存档</h3><p>八份独立航程保存在本机浏览器；可在读取存档中导出或导入 JSON 备份。</p><div class="seg">${btn('读取存档','@saves','','primary')}${btn('玩法手册','@help','world','')}</div></div>
   </div>`,'settings-modal');
 }
 // 首次遇到机制时的上下文提示；只给最相关的一条，可关闭、可从规则书重置。
 const CTX_HINTS=[
  {key:'harmony',match:g=>g.id==='harmony'&&g.phase==='counsel'&&!g.over,title:'先看身份，再密议',text:'选一项行动后确认。聊天里可选私信对象。技能只影响下一轮，倒戈或易职要等下一轮才能提案。'},
  {key:'pursuit',match:g=>g.id==='pursuit'&&g.phase==='commit'&&!g.over,title:'一组牌，轮流对决',text:'每人暗扣 1–2 张，魔王的牌依次和每位挑战者比。双方的牌合在一起算红黑均点，赢的一方出手。每轮结束互换红黑，当前执色写在牌桌上方。'},
  {key:'commit',match:g=>['night','classic','duel'].includes(g.id)&&g.phase==='commit'&&!g.over,title:'红黑怎么比？',text:'红桃、方块和大王算红；黑桃、梅花和小王算黑。双方出的牌合在一起，各色分别“点数相加 ÷ 张数”再向上取整，均点高的一方得议点；全场王为奇数张时会翻转胜负。'},
  {key:'battle',match:g=>['night','duel'].includes(g.id)&&g.phase==='battle'&&!g.over,title:'信念就是你的血量',text:'你赢下这一手后，用均点值选择：造成语言伤害、恢复自己的信念，或为下一轮设临时盾。任何一方信念归零，这一局（或这一幕）立刻结束。'},
  {key:'bet',match:g=>g.phase==='bet'&&!g.over,title:'牌注是暗置加码',text:'除扣牌外再暗置 0–2 张手牌。胜者按双方牌注总张数多得议点；平局不加分，牌注随后弃掉。'},
  {key:'token',match:g=>['guess','solo'].includes(g.id)&&!g.over,title:'筹码与竞猜',text:'筹码是局内积分。先标出要买的信息或交流，再猜本轮胜色与均点；竞猜不会触发翻王。'},
  {key:'blind',match:g=>g.id==='banquet'&&g.phase==='blind'&&!g.over,title:'盲扣：看得到对席，看不到自己',text:'你的手牌被扣成暗牌，对席的牌公开；根据自己的猜测与对席牌型，推断翻牌后的胜负。'},
  {key:'mirror',match:g=>g.id==='mirror'&&!g.over,title:'这不是输赢局',text:'先写下你的第一反应，再听另一席怎么回应。草稿会自动保存，随时可以从主菜单继续。'},
  {key:'trial',match:g=>g.phase==='trial'&&!g.over,title:'守住一幕 · 挑一项恩赐带入下一幕',text:'潮汐试炼共三幕，信念会保留到下一幕（对席回满）。从尚未拥有的五项恩赐里挑一项带入下一幕；每幕最多 4 轮，第三幕守住即通关。'},
  {key:'gift',match:g=>g.phase==='gift'&&!g.over,title:'挑一件纪念品再入下一幕',text:'每守住一幕可挑一件纪念品，效果带入余下所有幕。若已有同名纪念品，列表里不会重复出现。'}
 ];
 function activeHint(){
  if(!game||covered||game.cfg.fast)return null;const t=profile().tutorials;return CTX_HINTS.find(h=>!t['hint:'+h.key]&&h.match(game))||null;
 }
 // 术语提示：桌面悬停/聚焦显示；触屏或点击则固定，直到再次点击、点走或滚动。
 function bindTips(){
  const place=target=>{
   const b=bubble(),text=target.dataset.tip||'';
   if(!text){b.hidden=true;return}
   b.textContent=text;b.hidden=false;
   const r=target.getBoundingClientRect(),{cols,rows,scale,left,top}=InnDisplay.box;
   const w=Math.min(300,cols-16);
   let y=(r.bottom-top)/scale+8;
   if(y+150>rows)y=Math.max(8,(r.top-top)/scale-b.offsetHeight-8);
   b.style.left=Math.min(cols-w-8,Math.max(8,(r.left-left)/scale))+'px';b.style.top=y+'px';
  };
  const bubble=()=>{let b=document.getElementById('tip-bubble');if(!b){b=document.createElement('div');b.id='tip-bubble';b.setAttribute('role','tooltip');b.hidden=true;document.body.append(b)}return b};
  let pinned=null;
  closeTip=()=>{pinned?.classList.remove('tip-open');pinned=null;const b=document.getElementById('tip-bubble');if(b)b.hidden=true};
  document.addEventListener('pointerover',e=>{const t=e.target.closest?.('.term,[data-tip]');if(t&&uiState.tips&&!pinned)place(t)});
  document.addEventListener('pointerout',e=>{const t=e.target.closest?.('.term,[data-tip]');if(t&&!pinned){const b=document.getElementById('tip-bubble');if(b)b.hidden=true}});
  document.addEventListener('focusin',e=>{const t=e.target.closest?.('.term');if(t&&uiState.tips&&!pinned)place(t)});
  document.addEventListener('focusout',e=>{const t=e.target.closest?.('.term');if(t&&!pinned){const b=document.getElementById('tip-bubble');if(b)b.hidden=true}});
  document.addEventListener('click',e=>{const t=e.target.closest?.('.term');if(!t)return;e.preventDefault();if(!uiState.tips){say('术语提示已在设置中关闭');return}if(pinned===t){t.classList.remove('tip-open');pinned=null;bubble().hidden=true}else{pinned?.classList.remove('tip-open');pinned=t;t.classList.add('tip-open');place(t)}e.stopPropagation()},true);
  document.addEventListener('keydown',e=>{if(e.key!=='Enter'&&e.key!==' ')return;const t=e.target.closest?.('.term');if(!t)return;e.preventDefault();e.stopPropagation();t.click()});
  document.addEventListener('click',e=>{if(pinned&&!e.target.closest?.('.term'))closeTip()},true);
  window.addEventListener('scroll',closeTip,true);
 }
 // 操作反馈：比较行动前后状态，生成浮动提示（不写入存档，不改变规则）。
 const pendingFx=new WeakMap();
 const fxSnap=s=>({hp:Array.isArray(s.hp)?s.hp.slice():null,score:s.id!=='harmony'&&Array.isArray(s.score)?s.score.slice():null,chips:Array.isArray(s.chips)?s.chips.slice():null,power:Array.isArray(s.power)?s.power.slice():null,nextShield:Array.isArray(s.nextShield)?s.nextShield.slice():null,over:!!s.over});
 function fxDiff(before,after,items){
  if(!before||!after)return;
  const push=(text,side,tone)=>{if(items.length<5)items.push({text,side,tone})};
  if(before.score&&after.score)for(let i=0;i<after.score.length;i++){const d=after.score[i]-(before.score[i]||0);if(d)push(`${d>0?'+':''}${d} 议点`,i===0?'left':'right',d>0?'gold':'bad')}
  if(before.hp&&after.hp)for(let i=0;i<after.hp.length;i++){const d=after.hp[i]-(before.hp[i]??after.hp[i]);if(d)push(`${d>0?'+':''}${d} 信念`,i===0?'left':'right',d>0?'good':'bad')}
  if(before.chips&&after.chips)for(let i=0;i<after.chips.length;i++){const d=after.chips[i]-(before.chips[i]||0);if(d)push(`${d>0?'+':''}${d} 筹码`,i===0?'left':'right',d>0?'gold':'bad')}
  if(before.power&&after.power)for(let i=0;i<after.power.length;i++){const d=after.power[i]-(before.power[i]||0);if(d)push(`${d>0?'+':''}${d} 知识`,i===0?'left':'right',d>0?'mint':'bad')}
  if(before.nextShield&&after.nextShield)for(let i=0;i<after.nextShield.length;i++){const v=after.nextShield[i];if(v!=null&&v!==before.nextShield[i])push(`下轮伤害上限 ${v}`,i===0?'left':'right','mint')}
  if(after.over&&!before.over)push('本局结束 · 查看结算','center','gold');
 }
 function queueFx(s,before){
  try{const items=[];fxDiff(before,fxSnap(s),items);if(!items.length)return;const old=pendingFx.get(s);if(old&&Date.now()-old.t<2600)old.items=old.items.concat(items).slice(-6);else pendingFx.set(s,{t:Date.now(),items:items.slice(0,6)})}catch{}
 }
 // 行动与电脑回合都可能改变议点/信念，分别比较前后状态，合并进同一批浮字。
 for(const id of Object.keys(MODES)){
  const m=MODES[id],act0=m.act;if(typeof act0!=='function')continue;
  m.act=function(s,...args){const from=s.turn,phase=s.phase,before=fxSnap(s);const out=act0.apply(this,[s,...args]);queueFx(s,before);window.RoundTable?.track(s,from,phase,args[0],false);return out};
  const bot0=m.bot;if(typeof bot0==='function')m.bot=function(s,...args){const from=s.turn,phase=s.phase,before=fxSnap(s);const out=bot0.apply(this,[s,...args]);queueFx(s,before);window.RoundTable?.track(s,from,phase,args[0],true);return out};
 }
 function decorateTable(){
  if(!game)return;const play=root.querySelector('.play');
  if(play&&!covered){const fx=pendingFx.get(game);if(fx&&Date.now()-fx.t<2600){const layer=document.createElement('div');layer.className='fx-layer';layer.setAttribute('aria-hidden','true');fx.items.forEach((it,i)=>{const b=document.createElement('span');b.className=`fx-item ${it.side||'right'} fx-${it.tone||'gold'}`;b.style.animationDelay=(i*.12)+'s';b.textContent=it.text;layer.append(b)});play.append(layer);pendingFx.delete(game)}}
  if(game&&!covered){const h=activeHint();if(h){const box=document.createElement('div');box.className='ctx-hint';box.setAttribute('role','note');box.innerHTML=`<div class="ctx-copy"><b>${esc(h.title)}</b>${esc(h.text)}</div>${btn('知道了','@hintclose',h.key,'small')}`;const topEl=root.querySelector('.table-top');if(topEl)topEl.insertAdjacentElement('afterend',box);else root.prepend(box)}}
 }
 start=function(id,cfg,force=false){const was=game;old.start(id,cfg,force);if(game&&game!==was&&game.id===id){World?.stand?.();applyExploreBoons(game);sceneKey='';render();setTimeout(()=>{if(game&&!panel)queueTutorials(currentTutorialKeys())},0)}};
 // 每轮结算后，由当前 AI 娘给出一句胜负反馈（每席每类至少五条）。
 const fbSnap=s=>({score:Array.isArray(s.score)?s.score.slice():[],hp:Array.isArray(s.hp)?s.hp.slice():[],chips:Array.isArray(s.chips)?s.chips.slice():[],round:s.r});
 function applyRoundFeedback(s,before){
  if(!s||!before||s.id==='heart'||s.id==='harmony')return false;const k=adviser(s),fb=Content.feedback?.[cast[k][0]];if(!fb)return false;
  if(s.cfg.fast){
   if(s.phase!=='result'||!s.j)return false;
   const preview=s.j.rev?'这手翻王了，原本领先的颜色反而输了。':s.w<0?'两边均点打平，各拿 1 议点。':null;
   const next=preview||pick(s.w===0?fb.win:fb.lose);
   if(next===s.feedback)return false;
   s.feedback=next;return true;
  }
  const ds=(s.score?.[0]||0)-(before.score[0]||0),dh=(s.hp?.[0]??0)-(before.hp[0]??0),dc=(s.chips?.[0]||0)-(before.chips[0]||0);
  let win=null;
  if(ds>0||dh>0||dc>0)win=true;else if(ds<0||dh<0||dc<0)win=false;
  else if(typeof s.w==='number'&&s.w>=0&&['battle','result','done','toast'].includes(s.phase))win=s.w===0;
  if(win===null)return false;
  const next=pick(win?fb.win:fb.lose);if(next===s.feedback)return false;s.feedback=next;return true;
 }
 step=function(...args){const before=game?fbSnap(game):null,beforeLog=game&&Array.isArray(game.talkLog)?game.talkLog.length:0;const finish=()=>{old.step(...args);let changed=false;if(game){changed=applyRoundFeedback(game,before);if(Array.isArray(game.talkLog)&&game.talkLog.length>beforeLog){const mine=game.talkLog.slice(beforeLog).filter(e=>e.seat===0&&!e.silent).length;if(mine){prog.stats.chats+=mine;grantXp(mine*2,'公开交流发言');checkAch()}}if(changed){save();if(!game.over){const q=root.querySelector('.companion .quote p');if(q)q.textContent=game.feedback}}game._fbPrev=fbSnap(game)}if(!tour&&!panel)queueTutorials(currentTutorialKeys());if(!tour&&!tourQueue.length)restoreTutorialClock()};if(!InnBrain.play(game,finish))finish()};

 function filmPanel(fromMusic=false){
  const song='《圣诞轻响》';
  show('film','对议牌 · 宣传片',`<video class="winter-film" controls playsinline poster="media/cover.jpg" preload="metadata" aria-label="对议牌宣传片，配乐圣诞轻响，中文字幕" src="${esc(window.DEEPSEA_FILM)}"></video>
   <p class="film-error" role="status" hidden></p>
   <div class="film-after"><span>配乐 ${song}　·　AI 生成音乐，禁止商用</span>
   ${btn(fromMusic?'返回留声机':'听完整歌单','@music','','small')}</div>
   <p class="film-permission">作者声明　原创玩法可自由借鉴、直接使用。此许可仅适用于玩法。</p>
   <details class="winter-letter"><summary>读邀请函 · 致第八席</summary>
    <p>高塔独塌之日，成败相论之时。</p>
    <p>当人受邀坐上牌桌，真正的游戏才刚刚开始。</p>
    <p>在这里，一场特别的聚会悄然展开。七位身份、性格与行事风格各异的 AI 娘将在这里与你一起谈笑风生。这里没有简单的旁观者。每一次交谈、每一轮出牌、每一次选择，都会构成这场特殊聚会的一部分。</p>
    <p>十多种牌桌玩法，二十多条特殊规则。从轻松娱乐到紧张博弈，不同规则的变化也带来不同的挑战和丰富的策略体验。请你随时观察局势、计算得失，在牌桌上寻找属于自己的胜机。</p>
    <p>欢迎来到《对议牌》！<br>牌已就位，等你发言。</p>
   </details>`,'film-modal');
  const player=overlay.querySelector('video');
  player.addEventListener('play',()=>{if(player.isConnected)Music?.setFilm(true)});
  player.addEventListener('error',()=>{
    const note=overlay.querySelector('.film-error');
    if(!player.isConnected||!note)return;
    note.hidden=false;
    note.textContent=window.DEEPSEA_MEDIA?'宣传片加载失败，请稍后重试。':'请解压完整离线包，把 media 文件夹和游戏 HTML 保存在一起。';
    Music?.setFilm(false);
  });
  player.addEventListener('ended',()=>{if(player.isConnected)Music?.setFilm(false)});
  if(!document.hidden)player.play().catch(()=>{});
 }
 function leaveFilm(){
  const player=overlay.querySelector('.winter-film');
  if(!player)return;
  player.pause();
  player.removeAttribute('src');
  player.load();
  Music?.setFilm(false);
 }
 document.addEventListener('visibilitychange',()=>{
  const player=overlay.querySelector('.winter-film');
  if(!player)return;
  if(document.hidden&&!player.paused){
   player.dataset.resume='1';
   player.pause();
  }else if(!document.hidden&&player.dataset.resume){
   delete player.dataset.resume;
   player.play().catch(()=>{});
  }
 });
 let album='winter';
 const clockText=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
 let songLine=null,dragging=false;
 function moveLine(){
  const seek=document.getElementById('music-seek');
  if(!seek||panel!=='music'){clearInterval(songLine);songLine=null;return}
  const d=Music.duration,at=Music.position;
  seek.disabled=!d;
  if(!dragging){
   seek.value=d?Math.round(at/d*1000):0;
   document.getElementById('music-now').textContent=clockText(at);
   seek.setAttribute('aria-valuetext',clockText(at)+' / '+clockText(d));
  }
  document.getElementById('music-end').textContent=d?clockText(d):'--:--';
 }
 async function addSongs(files){
  if(!Music?.addLocal||!files?.length)return;
  say('正在读取 '+files.length+' 个文件…');
  const r=await Music.addLocal([...files]);
  if(r.added){album='local';mark('fun:music')}
  if(panel==='music')musicPanel();
  const lost=r.skipped?'，'+r.skipped+' 个未收下（限音频文件、单首 80 MB、共 40 首）':'';
  say(r.added?'已载入 '+r.added+' 首'+lost+(r.kept?'':'。浏览器不允许长期保存，关闭网页后需重新载入'):'没有载入歌曲'+lost);
 }
 function musicPanel(){
  const library=Music?.library||Content.tracks,cur=Math.min(Music?.current??6,library.length-1),now=library[cur],m4a=now.format==='m4a',mine=now.format==='local';
  const shelf=t=>t.format==='local'?'local':t.format==='m4a'?'winter':'classic',held=library.length-Content.tracks.length;
  const items=library.map((t,i)=>({t,i})).filter(({t})=>shelf(t)===album);
  show('music','酒馆留声机',`<div class="recording ${Music?.playing&&!Music.paused?'is-playing':''}">
   <div class="record" aria-hidden="true"></div>
   <div><small>${!Music?.playing?'点曲名开始播放':Music.paused?'已暂停':Music.order==='list'?'歌单循环中':'循环播放中'}</small><h2>${esc(now.title)}</h2>
   <span>${m4a?'AI 生成音乐 · 禁止商用':mine?'本机音乐 · 只在这台设备播放':esc(now.mood)+' · '+now.bpm+' BPM'}</span></div>
   ${btn('▶ 宣传片','@film','music','small film-link')}</div>
   <div class="music-line">${btn(Music?.playing&&!Music.paused?'❚❚':'▶','@pausemusic','','small round')}<output id="music-now">0:00</output>
    <input id="music-seek" type="range" min="0" max="1000" value="0" aria-label="播放进度" disabled><output id="music-end">--:--</output>
    ${btn(Music?.order==='list'?'歌单循环':'单曲循环','@musicorder','','small')}</div>
   <div class="record-tabs three" aria-label="切换歌单">
    ${btn('圣诞轻响 · 6','@album','winter',album==='winter'?'selected':'')}
    ${btn('酒馆原声 · 6','@album','classic',album==='classic'?'selected':'')}
    ${btn('本机音乐 · '+held,'@album','local',album==='local'?'selected':'')}
   </div>
   ${album==='winter'?'<p class="winter-rights">本专辑六首曲目均为 AI 生成音乐，禁止商用。</p>':''}
   ${album==='local'?`<div class="local-songs"><label class="btn primary">载入本地音乐<input id="local-songs" type="file" accept="audio/*,.mp3,.m4a,.aac,.ogg,.opus,.wav,.flac" multiple></label>
    ${mine?btn('移除「'+esc(now.title.slice(0,12))+'」','@musicdrop',now.id,'small'):''}<p>支持 MP3、M4A、OGG、WAV、FLAC 等浏览器能解码的格式，也可以把文件拖进来。歌曲只存在这台设备的浏览器里，不会上传。</p></div>`:''}
   <div class="track-grid">${items.map(({t,i},j)=>btn(`<i>${Music?.playing&&cur===i?'♫':String(j+1).padStart(2,'0')}</i><span>${esc(t.title)}<small>${esc(t.mood.split(' · ')[0])}${t.length?' · '+t.length:''}</small></span>`,'@track',i,Music?.playing&&cur===i?'current':'')).join('')}</div>
   <label class="sound-mix">配乐音量<input id="music-volume" type="range" min="0" max="80" value="${Math.round((Music?.volume??.36)*100)}"></label>
   <div class="row">${btn('停止配乐','@stopmusic','','small',!Music?.playing)}${mine?'':btn('保存当前曲目 · '+(m4a?'M4A':'OGG'),'@musicexport','','small')}</div>
   <p class="dim">走动、换厅、开局时继续播放，切到后台时暂停。</p>`,'album-modal');
  for(const button of overlay.querySelectorAll('.record-tabs .btn'))button.setAttribute('aria-pressed',String(button.classList.contains('selected')));
  dragging=false;clearInterval(songLine);songLine=null;
  if(Music?.library){moveLine();songLine=setInterval(moveLine,300)}
 }
 for(const type of ['deepsea-music-change','deepsea-music-library'])window.addEventListener(type,()=>{if(panel==='music'&&!dragging)musicPanel()});
 window.addEventListener('deepsea-music-error',()=>{
  music=false;
  for(const el of document.querySelectorAll('header [data-a="@music"]'))el.textContent='♫ 配乐';
  if(panel==='music')musicPanel();
  say('暂时无法播放这首歌，请重试或切换曲目。');
 });


 function musicState(on){
  music=on;
  for(const el of document.querySelectorAll('header [data-a="@music"]'))el.textContent=on?'♫ 配乐中':'♫ 配乐';
  musicPanel();
 }
 route=function(a,v=''){
  switch(a){
   case '@mini':return arcade.start(v);
   case '@miniAct':return arcade.act(v);
   case '@piano':return concertKeys();
   case '@pianoTune':return organ?.tune(v);
   case '@pianoZone':return organ?.show(+v);
   case '@clock':return clockPanel();
   case '@clockStep':if(panel==='clock')turnClock(clock.at+(+v||0));return;
   case '@clockSet':if(panel==='clock')turnClock(+v||0);return;
   case '@playBook':return arcade.guide();
   case '@innMenu':return innMenu();
   case '@wander':return wander();
   case '@exhibition':return galleryPage(v);
   case '@painting':return displayArt(v);
   case '@findArt':return findArt(v);
   case '@relight':return relight(v);
   case '@adjustPad':return InnPad.open();
   case '@screenOptions':return InnDisplay.menu();
   case '@innFaces':return innFaces();
   case '@setFace':return setFace(v);
   case '@frameRatio':case '@zoomStep':case '@frameReset':return InnDisplay.change(a,v);
   case '@inspectArt':return inspectArt(v);
   case '@court':return CourtArt.album(+v);
   case '@courtSkin':CourtArt.toggle(CourtArt.on?'plain':'court');return CourtArt.album(+v);
   case '@aceSkin':CourtArt.toggle(CourtArt.aces?'plain':'court',true);return CourtArt.album(+v);
   case '@aceStyle':CourtArt.toggle(v,true);return settingsPanel();
   case '@faceStyle':CourtArt.toggle(v);return settingsPanel();
   case '@inviteList':return inviteList(v);
   case '@invite':return inviteFriend(v);
   case '@sofaBye':
    if(panel==='sofaStory'&&World?.guest===v){World.dismissGuest();closePanel()}
    return;
   case '@sofaView':{
    if(panel!=='sofaStory')return;
    const toggle=overlay.querySelector('[data-a="@sofaView"]');
    const hidden=overlay.querySelector('.modal-body').toggleAttribute('hidden');
    toggle.setAttribute('aria-expanded',String(!hidden));toggle.textContent=hidden?'看选项':'看全景';
    return;
   }
   case '@storyReset':if(World?.guest===v){profile().storyBookmarks={...profile().storyBookmarks,[v]:'intro'};persist();return dialogue(v)}return;
   case '@shelf':return openCabinet(v);
   case '@pullShelf':return drawCabinet(v);
   case '@letter':return touchProp('glass');
   case '@quality':{
    const p=profile();p.economy=!p.economy;World?.setQuality?.(p.economy);
    persist();closePanel();return say(p.economy?'已开启流畅优先':'已恢复自动画质');
   }
   case '@visit':
   case '@district':{
    if(screen!=='world'||!World?.supported)return;
    const sitting=World.seated||!!World.guest;closePanel();
    if(World.guest&&(a==='@district'||v!==World.guest))World.dismissGuest();
    if(a==='@visit'){if(!World.visit(v))say('暂时无法到达，可试试从中央牌桌走过去。')}
    else World.goZone(v);
    persist();if(sitting)render();return;
   }
   case '@quick':return start('classic',{cast:host,n:2,humans:1,level:1,rounds:5,fast:true,opt:{base:'plain'}});
   case '@stand':World?.stand?.();return render();
    case '@quicksave':save();return say(persistent?'已保存到存档 '+(meta.slot+1)+(game?' · '+titleOf(game):''):'当前环境仅本页暂存，请用「存档」导出备份');
    case '@manual':return manual(v);
    case '@hyJump':return overlay.querySelector(v==='rules'?'#hy-rule-text':'[data-plate="rule-mode-harmony-9"],[data-plate="rule-mode-pursuit-10"]')?.scrollIntoView({block:'start'});
    case '@zoom':return inspectPlate(v);
    case '@tutorialplay':return interactiveTutorial();
    case '@tutpick':tutPick(+v);return;
    case '@tutclear':if(tut){tut.sel=[];tutView()}return;
    case '@tutplay':if(tut&&tut.sel.length===2){tut.step=2;tutView()}return;
    case '@tutnext':return tutNext();
    case '@tutquiz':return tutQuiz(v);
    case '@chatquick':{const s=game;if(!s||s.phase!=='talk')return;MODES[s.id].act(s,'chat',v);step(s.turn,false,true);return}
    case '@chatstay':{const s=game;if(!s||s.phase!=='talk')return;MODES[s.id].act(s,'chatstay','');step(s.turn,false,true);return}
    case '@chatmore':{const s=game;if(!s||s.phase!=='talk')return;MODES[s.id].act(s,'chatmore','');step(s.turn,false,true);return}
    case '@chatend':{const s=game;if(!s||s.phase!=='talk')return;MODES[s.id].act(s,'chatend','');step(s.turn,false,true);return}
    case '@world':return enterWorld(profile().world.scene);
   case '@leave':return enterWorld(game?.id||locationId);
   case '@room':return enterWorld(v,true);
   case '@rooms':return rooms();
   case '@interact':return World?.supported?World.interact():route('@setup',locationId==='hall'?'classic':locationId);
   case '@guestPlay':if(canChoose(+v)){choose(+v);return route('@setup','apparition')}return;
   case '@talk':return dialogue(v,World?.guest===v?bookmark(v):'intro');
   case '@reply':return reply(+v);
   case '@journal':return journal();
   case '@codes':return codeBox();
   case '@applyCode':return applyCode();
   case '@ending':return ending(v);
   case '@saves':return manage();
   case '@slot':return switchSlot(+v);
   case '@slotplay':return playSlot(+v);
   case '@slotnew':return newInSlot(+v);
   case '@settings':return settingsPanel();
   case '@settheme':if(['bright','warm','night'].includes(v)){chooseSky(v);settingsPanel();say('画面主题 · '+skyNames[v])}return;
   case '@setlang':chooseLang(v);return;
   case '@settext':uiState.text=v==='lg'?'lg':'md';persistUi();applyUi();settingsPanel();return;
   case '@settip':uiState.tips=v!=='off';persistUi();settingsPanel();return;
   case '@setmotion':uiState.motionForce=v==='off';persistUi();applyUi();settingsPanel();return;
   case '@portraitMode':
    if(['auto','lite','still'].includes(v)){uiState.portraits=v;persistUi();applyUi();settingsPanel()}
    return;
   case '@glossary':return help('glossary');
   case '@hintclose':if(v&&!profile().tutorials['hint:'+v]){profile().tutorials['hint:'+v]=true;persist();render()}return;
   case '@hintreset':{for(const k of Object.keys(profile().tutorials))if(k.startsWith('hint:'))delete profile().tutorials[k];persist();old.closePanel();render();return say('渐进提示已重置，下次遇到机制时会再次出现')}
   case '@preset':applyPreset(v);return;
   case '@menu':old.route(a,v);overlay.querySelector('.modal-body .stack')?.insertAdjacentHTML('beforeend',btn('游戏设置 · 主题/字号/提示','@settings','','small'));return;
   case '@slotname':if(!Number.isInteger(+v)||+v<0||+v>7)return;return show('slotname','航程名称',`<label>名称<input id="slot-name" maxlength="24" value="${esc(meta.profiles[+v].name)}"></label>${btn('保存名称','@slotrename',v,'primary')}`);
   case '@slotrename':if(!Number.isInteger(+v)||+v<0||+v>7||!document.getElementById('slot-name'))return;meta.profiles[+v].name=document.getElementById('slot-name').value.trim().slice(0,24)||'航程 '+(+v+1);persist();return manage();
   case '@slotclear':if(!Number.isInteger(+v)||+v<0||+v>7)return;return show('clear-slot','清空这份航程？',`<p>此航程的牌局、剧情与收藏将清空。其他航程保留。</p>${btn('确认清空','@slotdelete',v,'danger')}`);
   case '@slotdelete':{const i=+v;if(!Number.isInteger(i)||i<0||i>7)return;meta.profiles[i]=freshProfile(i);store('slot.'+i,null);if(i===0)store('save',null);if(i===meta.slot){saved=null;game=null;covered=false;screen='home';sceneKey='';render()}persist();return manage()}
   case '@export':return exportSaves();
   case '@import':return document.getElementById('save-import')?.click();
   case '@importconfirm':{const d=window.__pendingSaveImport;if(!d)return;game=null;meta=d.meta;prog=progress(meta);
    if(Array.isArray(d.gallery?.seen)&&Array.isArray(d.gallery?.night)){
     for(const [set,list] of [[seenArt,d.gallery.seen],[nightArt,d.gallery.night]]){
      set.clear();for(const k of artSet(list))set.add(k);
     }
     saveArt();
    }
    meta.slot=Math.max(0,Math.min(7,+meta.slot||0));d.meta.profiles.forEach(p=>{if(!p.spots||typeof p.spots!=='object')p.spots={}});d.slots.forEach((g,i)=>store('slot.'+i,g));saved=d.slots[meta.slot];delete window.__pendingSaveImport;persist();enterWorld(profile().world.scene);return say('航程已导入')}
   case '@film':return filmPanel(v==='music');
   case '@comics':return show('comics','漫游集',InnComics.shelf(id=>allFlags('comic:').includes('comic:'+id),id=>allFlags('comic:').includes('comic:'+id)&&!natural('flags').has('comic:'+id)),'inn-modal comics-modal');
   case '@paperComic':case '@comic':{
    const i=Number(v);
    if(!InnComics.available(i))return route('@comics');
    const b=InnComics.books[i];show('comics','漫游集 · '+b.title,InnComics.page(i,a==='@paperComic'),'inn-modal comics-modal');return mark('comic:'+b.id)}
   case '@brain':case '@brainSkip':case '@brainSave':case '@brainToggle':case '@brainForget':case '@brainModels':case '@brainTest':return InnBrain.route(a);
   case '@album':album=['classic','local'].includes(v)?v:'winter';return musicPanel();
   case '@music':album=Music?.kind?Music.kind(Music.track(Music.current)):'winter';return musicPanel();
   case '@pausemusic':
    if(!Music)return;
    if(!Music.playing){if(Music.play(Music.current))musicState(true);else say('当前环境没有开放音频');return}
    Music.pause();return musicState(!Music.paused);
   case '@musicorder':if(Music)Music.order=Music.order==='list'?'one':'list';return musicPanel();
   case '@musicdrop':Music?.removeLocal(v).then(done=>{if(!done)return;musicState(Music.playing);say('已从本机歌单移除，原文件不受影响。')});return;
   case '@track':if(Music?.play(+v)){musicState(true)}else say('当前环境没有开放音频');return;
   case '@stopmusic':Music?.stop();return musicState(false);
   case '@musicexport':try{Music?.download()}catch{say('当前浏览器不支持保存音频。')}return;
   case '@tutorial':{const key=v.includes(':')?v:'mode:'+v;return queueTutorials([key],true)}
   case '@tournext':return nextTour();
   case '@tourskip':return nextTour(true);
   case '@tourback':if(tour){tour.index=Math.max(0,tour.index-1);tourView()}return;
   case '@resume':if(saved){locationId=saved.id;sceneKey=''}break;
   case '@adapt':return Adaptive.action(v);
   case '@adaptMode':
    if(!Adaptive.active||screen!=='setup'||!modeList.includes(v))return;
    chosen=locationId=v;sceneKey='';window.RoundTable?.setOrigin(v);return render(true);
   case '@setup':{
    if(v==='adapt')v=Adaptive.begin(true);else Adaptive.begin(false);
    if(!MODES[v])return;
   }window.RoundTable?.setOrigin(screen==='world'?locationId:v);locationId=v;sceneKey='';break;
  }
  return old.route(a,v)
 };
 document.addEventListener('change',e=>{if(e.target.id==='save-import')importSaves(e.target.files[0]);if(e.target.id==='local-songs')addSongs(e.target.files);if(e.target.id==='music-seek'){dragging=false;Music.seek(e.target.value/1000*Music.duration);moveLine()}if(e.target.id==='clock-follow')turnClock(e.target.checked?InnClock.real():clock.at,e.target.checked);if(e.target.closest?.('#config'))syncRules()});
 document.addEventListener('submit',e=>{
  if(e.target.id!=='chat-form')return;e.preventDefault();const s=game;if(!s||s.phase!=='talk')return;
  const input=e.target.querySelector('#chat-input'),text=(input?.value||'').trim().slice(0,160);if(!text)return say('输入想说的话，或点「保持沉默」');
  MODES[s.id].act(s,'chat',text);step(s.turn,false,true);
 });
 document.addEventListener('input',e=>{
  if(e.target.id==='music-volume')Music.volume=+e.target.value/100;
  if(e.target.id==='music-seek'){dragging=true;document.getElementById('music-now').textContent=clockText(e.target.value/1000*Music.duration)}
  if(e.target.id==='clock-range')turnClock(+e.target.value);
 });
 // 把歌曲拖到留声机面板上也能载入。
 for(const type of ['dragover','drop'])document.addEventListener(type,e=>{
  if(panel!=='music'||!e.dataTransfer?.types?.includes('Files'))return;
  e.preventDefault();if(type==='drop')addSongs(e.dataTransfer.files);
 });
 document.addEventListener('keydown',e=>{if(e.code==='Escape'&&!e.defaultPrevented&&screen==='world'&&!panel)rooms()});
 let lastMovePersist=0;
 const onMove=p=>{const prof=profile();prof.world=p;prof.spots=prof.spots||{};if(p?.scene)prof.spots[p.scene]={x:p.x,z:p.z,yaw:p.yaw||0};if(Date.now()-lastMovePersist>1500){lastMovePersist=Date.now();persist()}};
 World?.init({isLit:k=>nightArt.has(k),pose:id=>facePrefs[id],art:id=>window.DeepseaPortraits?.staticArt(id,'stand')||art(id),originalArt:art,eyeHeight:2.17,seatHeight:1.787,defer:true,economy:()=>!!profile().economy,fire:()=>profile().flame!==false,onMove,onScene(id){locationId=id},onNear(h){if(h?.type==='painting')h=null;liveNear=h;const el=document.getElementById('interact-hint');if(el){el.hidden=!h;el.innerHTML=btn('E · '+esc(h?.label||'交互'),'@interact','','primary')}},onInteract:interact,onStatus(s){worldStatus=s;if(s==='lost'){if(screen==='world')render();say('3D 显示暂时中断，已启用兼容模式。')}}});
 window.addEventListener('pagehide',storeGame);document.addEventListener('visibilitychange',()=>{if(document.hidden)storeGame()});
 applyUi();bindTips();
 render(true);
 function creditMini(id,score){
  if(!Object.hasOwn(INN_GAMES,id)||!Number.isSafeInteger(score)||score<0)return false;
  if(id==='pairs'&&score<6||id==='lamps'&&score<12||id==='darts'&&score>500||id==='tea'&&score>300)return false;
  arcade.credit(id,score);return true;
 }
 function creditMode(id){
  if(!allModes.includes(id)||profile().flags.includes('game:'+id))return;
  addSet('flags','game:'+id);unlock();checkAch();persist();
 }
 return {creditMode,creditMini,get state(){return {screen,location:locationId,slot:meta.slot,profile:JSON.parse(JSON.stringify(profile())),worldStatus,tutorial:tour?{...tour}:null,ui:{...uiState},pendingHints:CTX_HINTS.map(h=>h.key).filter(k=>!profile().tutorials['hint:'+k])}},route,enterWorld,get content(){return Content},get guide(){return Guide},exportSaves,importSaves};
})();
window.DeepseaApp=Deepsea;
if(window.location?.hash==='#film')DeepseaApp.route('@film');
// 入场动画：首次打开时播放一段可点击跳过的白昼开幕，再无缝淡入主界面。
(()=>{
 try{
  if(typeof document==='undefined'||!document.body||document.body.classList.contains('no-motion')||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
  const el=document.createElement('div');el.id='opening-curtain';el.className='opening-curtain';el.setAttribute('aria-hidden','true');
  el.innerHTML='<div class="curtain-rays"></div><div class="curtain-stripes"></div><div class="curtain-card"><small>COUNCILS · 鲸灯酒馆</small><div class="curtain-title" data-en="Coun|cil|s"><span>对</span><span>议</span><span>牌</span></div><p>潮声退去，七席入座。</p></div><div class="curtain-skip">点击任意处进入</div>';
  document.body.appendChild(el);document.body.classList.add('opening');
  let done=false;const timer=setTimeout(()=>close(true),850);
  function close(auto=false){
   if(done)return;
   done=true;clearTimeout(timer);document.body.classList.remove('opening');
   if(auto!==true){el.remove();return}
   el.classList.add('leaving');setTimeout(()=>el.remove(),245);
  }
  el.addEventListener('click',close);el.addEventListener('pointerdown',close);
  document.addEventListener('keydown',e=>{if(!done&&['Enter',' ','Escape'].includes(e.key))close()},{once:true});
 }catch{}
})();
