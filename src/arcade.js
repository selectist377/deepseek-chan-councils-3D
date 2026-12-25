'use strict';
// 休闲区始终与正式牌局分开。各航程独立保存印章、通关数和纪录。
const INN_GAMES={
 pairs:{title:'双生翻牌',zone:'西厅',icon:'♢',tone:'rose',tag:'记忆',goal:'翻开两张相同的角色牌。找出全部六对，尝试次数越少越好。',unit:'次'},
 darts:{title:'星环飞镖',zone:'西厅',icon:'◎',tone:'blue',tag:'手感',goal:'先锁住横向位置，再锁住纵向位置。越靠近靶心分越高，共投五镖。',unit:'分'},
 tea:{title:'月港调茶',zone:'东厅',icon:'♨',tone:'jade',tag:'推理',goal:'每杯只用三勺，可以重复用料。让甜度和清香同时达到客人的要求。',unit:'分'},
 lamps:{title:'九星点灯',zone:'东厅',icon:'✦',tone:'violet',tag:'解谜',goal:'每按一盏灯，它和上、下、左、右相邻的灯都会翻转。点亮九盏灯，共三关。',unit:'步'}
};
// B 版及更早的航程没有小游戏字段。导入时只校验已出现的字段。
function validInnProfile(p){
 const a=p.arcade;
 if(a!==undefined){
  if(!a||typeof a!=='object'||Array.isArray(a))return false;
  for(const [id,r] of Object.entries(a)){
   if(!Object.hasOwn(INN_GAMES,id)||!r||!Number.isSafeInteger(r.count)||r.count<1||!Number.isSafeInteger(r.best)||r.best<0)return false;
   if(id==='pairs'&&r.best<6||id==='darts'&&r.best>500||id==='tea'&&r.best>300||id==='lamps'&&r.best<12)return false;
  }
 }
 return (p.usePaper===undefined||typeof p.usePaper==='boolean')&&(p.flame===undefined||typeof p.flame==='boolean')&&
  (p.letters===undefined||Number.isInteger(p.letters)&&p.letters>=0&&p.letters<=7);
}
const lampMask=n=>[0,1,2,3,4,5,6,7,8].reduce((mask,i)=>Math.abs(i%3-n%3)+Math.abs((i/3|0)-(n/3|0))<=1?mask|1<<i:mask,0);
function lampSolution(board){
 let best=null;
 for(let mask=0;mask<512;mask++){
  let copy=board,seq=[];
  for(let i=0;i<9;i++)if(mask&1<<i){copy^=lampMask(i);seq.push(i)}
  if(copy===511&&(!best||seq.length<best.length))best=seq;
 }
 return best;
}
const dartCursor=(ms,n)=>Math.sin(ms*.001*(1.98+n*.165)-Math.PI/2)*.996;
function createInnArcade({open,profile,save,room=null,teaUI=null}){
 let run=null,timer=null,raf=null;
 const data=()=>{
  const p=profile();
  if(!p.arcade||typeof p.arcade!=='object'||Array.isArray(p.arcade))p.arcade={};
  return p.arcade;
 };
 const record=id=>{
  const v=data()[id];
  return v&&Number.isSafeInteger(v.best)&&v.best>=0&&Number.isSafeInteger(v.count)&&v.count>0?v:null;
 };
 const stampCount=()=>Object.keys(INN_GAMES).filter(record).length;
 const medallion=id=>{
  const info=INN_GAMES[id],s=record(id);
  return `<button class="parlor-tile ${info.tone}" type="button" data-a="@mini" data-v="${id}">
   <span class="parlor-icon" aria-hidden="true">${info.icon}</span>
   <span><small>${info.zone}　·　${info.tag}</small><b>${info.title}</b>
   <em>${s?'最佳 '+s.best+' '+info.unit+'　·　完成 '+s.count+' 局':'未收集印章'}</em></span>
   <i aria-hidden="true">${s?'✓':'→'}</i></button>`;
 };
 function stop(){
  if(raf!==null)cancelAnimationFrame(raf);
  if(timer!==null)clearTimeout(timer);
  timer=raf=null;run=null;
 }
 function guide(){
  stop();const stamps=stampCount();
  open('parlor','鲸灯游玩簿',`<div class="parlor-intro"><b>${stamps===4?'已集齐四枚印章':'点选一项，随时开玩'}</b><span>本航程　${stamps} / 4</span></div>
    <div class="parlor-list">${Object.keys(INN_GAMES).map(medallion).join('')}</div>
    <p class="parlor-note">通关即可盖章。小游戏独立记录，随时退出都不影响原牌局。</p>`,'inn-modal');
 }
 function title(id){
  const info=INN_GAMES[id];
  return info.zone+'　·　'+info.title;
 }
 const meter=(a,b)=>`<div class="play-meter"><b>${a}</b><span>${b}</span></div>`;
 const action=(name,v,cls='',off=false)=>btn(name,'@miniAct',v,cls,off);
 const aux=(body='')=>room?'':`<div class="parlor-actions">${body}${btn('重开','@mini',run.id,'small quiet')}${btn('游玩簿','@playBook','','small quiet')}${window.DEEPSEA_MEDIA?btn('开观战房','!miniOffer',run.id,'small mini-offer'):''}</div>`;
 function frame(body){
  const info=INN_GAMES[run.id],html=`<div class="parlor ${info.tone}" data-mini="${run.id}"><p class="parlor-rule">${info.goal}</p>${body}</div>`;
  if(room){room.html=html.replaceAll('data-a="@miniAct"','data-a="arcade"');return}
  if(panel==='mini'&&overlay.querySelector('.parlor')?.dataset.mini===run.id){
   const area=overlay.querySelector('.modal-body'),offset=area.scrollTop;
   if(run.id==='tea'&&teaUI?.update(area,html))return;
   area.innerHTML=html;mountImages(area);area.scrollTop=offset;
  }else open('mini',title(run.id),html,'inn-modal mini-'+run.id);
  if(run.id==='tea')teaUI?.bind(overlay.querySelector('.modal-body'));
 }
 function credit(id,score){
  const st=record(id),low=id==='pairs'||id==='lamps';
  const better=!st||(low?score<st.best:score>st.best);
  data()[id]={count:(st?.count||0)+1,best:better?score:st.best};save();sound('win');
  return {st,better};
 }
 function complete(score,detail){
  if(!run||run.done)return;
  run.done=true;
  if(room){run.result={score,detail};return}
  const id=run.id,info=INN_GAMES[id],{st,better}=credit(id,score);
  stop();
  open('stamp',title(id),`<div class="stamp-done ${info.tone}" data-stamp="${id}">
   <div class="stamp-icon">${info.icon}</div>
   <p>${!st?'收集新印章':better?'打破本航程纪录':'完成挑战'}　·　${stampCount()} / 4</p>
   <h3>${score} ${info.unit}</h3><p>${detail}</p>
   <small>本航程最佳　${record(id).best} ${info.unit}　·　累计完成 ${record(id).count} 局</small>
   <div class="parlor-actions">${btn('再玩一局','@mini',id,'primary')}${btn('回游玩簿','@playBook')}</div></div>`,'inn-modal');
 }
 function start(id){
  if(!Object.hasOwn(INN_GAMES,id))return;
  stop();run={id,done:false};
  if(id==='pairs'){
   const ids=shuffle([0,1,2,3,4,5,6]).slice(0,6);
   Object.assign(run,{deck:shuffle(ids.concat(ids)),flips:[],solved:new Set(),tries:0,waiting:false});pairsView();
  }else if(id==='darts'){
   Object.assign(run,{hits:[],x:null,score:0,epoch:room?0:performance.now(),px:0,py:0});
   dartsView();if(!room)aim();
  }else if(id==='tea'){
   Object.assign(run,{served:0,recipe:[],score:0,wrong:0,note:'',orders:shuffle(orders.slice()).slice(0,3)});teaView();
  }else{
   Object.assign(run,{level:0,steps:0,help:0});lightLevel();
  }
 }
 function pairsView(){
  const {deck,flips,solved,tries}=run;
  const cells=deck.map((k,i)=>{
   const found=solved.has(i),shown=found||flips.includes(i);
   return `<button class="match-tile ${found?'found':shown?'flipped':''}" type="button" data-a="@miniAct" data-v="${i}"
    aria-label="第 ${i+1} 张${shown?' '+cast[k][1]:' 未翻开'}" ${shown||run.waiting?'disabled':''}>
    ${shown?`<img data-art="${cast[k][0]}" alt=""><span>${cast[k][1]}</span>`:`<i>✧</i><span>${String(i+1).padStart(2,'0')}</span>`}</button>`;
  }).join('');
  frame(meter('找到 '+solved.size/2+' / 6 对','尝试 '+tries+' 次')+`<div class="match-grid">${cells}</div>`+aux()+(room&&run.waiting?action('记住了，翻回去','reset','primary'):''));
 }
 function revealPair(n){
  const s=run;if(!Number.isInteger(n)||n<0||n>=12||s.solved.has(n)||s.flips.includes(n)||s.waiting)return;
  s.flips.push(n);
  if(s.flips.length===2){
   const [a,b]=s.flips;s.tries++;
   if(s.deck[a]===s.deck[b]){
    s.solved.add(a);s.solved.add(b);s.flips=[];sound('flip');
    if(s.solved.size===12)return complete(s.tries,'六对角色全部相认。');
   }else{
    s.waiting=true;if(room)return pairsView();timer=setTimeout(()=>{
     if(run!==s||panel!=='mini')return;
     s.flips=[];s.waiting=false;pairsView();
    },780);
   }
  }
  pairsView();
 }
 function dartsView(){
  const s=run;
  const pins=s.hits.map((p,i)=>`<i class="dart-pin" style="left:${50+p.x*50}%;top:${50+p.y*50}%">${i+1}</i>`).join('');
  frame(meter('第 '+(s.hits.length+1)+' / 5 镖','累计 '+s.score+' 分')+
   `<div class="dart-board" aria-label="飞镖靶盘"><div class="dart-face">${pins}<i id="dart-x"></i><i id="dart-y" hidden></i></div></div>
   <div class="dart-scores">${Array.from({length:5},(_,i)=>`<span>${s.hits[i]?.points??'—'}</span>`).join('')}</div>
   <div class="aim-row">${action(s.x===null?'锁定横向　↔':'锁定纵向并投出　↕','aim','primary aim-btn')}</div>
   <p class="parlor-note">点击按钮或按空格，靶心 100 分，脱靶 0 分。</p>`+aux());
 }
 function aim(){
  if(!run||run.id!=='darts'||panel!=='mini')return;
  const s=run,dt=(performance.now()-s.epoch)*.001;
  const cursor=dartCursor(dt*1000,s.hits.length);
  if(s.x===null){
   s.px=cursor;document.getElementById('dart-x').style.left=(50+cursor*50)+'%';
  }else{
   s.py=cursor;document.getElementById('dart-y').style.top=(50+cursor*50)+'%';
  }
  raf=requestAnimationFrame(aim);
 }
 function throwDart(){
  const s=run,now=room?room.elapsed:performance.now();
  if(room){
   const value=dartCursor(now,s.hits.length);
   if(s.x===null)s.px=value;else s.py=value;
  }
  if(!room&&now-s.epoch<125)return;
  if(s.x===null){
   s.x=s.px;s.py=-1;s.epoch=now;
   if(room)return dartsView();
   overlay.querySelector('.aim-btn').textContent='锁定纵向并投出　↕';
   document.getElementById('dart-y').hidden=false;return;
  }
  const r=Math.hypot(s.x,s.py),points=r<=.105?100:r<=1?Math.max(5,Math.round((1-r)*20)*5):0;
  s.score+=points;s.hits.push({x:s.x,y:s.py,points});sound('flip');
  s.x=null;s.epoch=now;s.px=-1;
  if(s.hits.length===5)return complete(s.score,'每镖得分　'+s.hits.map(v=>v.points).join(' · '));
  dartsView();
 }
 if(!room)document.addEventListener('keydown',e=>{
  if(run?.id==='darts'&&panel==='mini'&&e.code==='Space'&&!e.repeat){
   e.preventDefault();throwDart();
  }
 });

 // 每个订单均由恰好三勺原料计算，随机抽单不会出现无解目标。
 const goods=[['蜂蜜',3,0,'#f5b64e'],['薄荷',0,3,'#53d8b0'],['桃汁',2,2,'#ff9188'],['乌龙',0,1,'#9974b1']];
 const orders=[
  ['落日蜜桃',0,[0,2,2]],['白翼晨露',1,[1,1,2]],['橙花晚钟',2,[0,0,3]],['双月冰茶',3,[2,2,3]],
  ['春江薄雾',4,[1,3,3]],['深巷夜雨',5,[1,2,3]],['金色海岸',6,[0,0,1]],['潮汐清露',0,[0,1,3]]
 ];
 const flavor=recipe=>recipe.reduce(([s,a],i)=>[s+goods[i][1],a+goods[i][2]],[0,0]);
 function teaView(){
  const s=run,[name,guest,recipe]=s.orders[s.served],target=flavor(recipe),now=flavor(s.recipe);
  const cup=Array.from({length:3},(_,i)=>{
   const g=goods[s.recipe[i]];
   return `<span style="--drop:${g?.[3]||'transparent'}">${g?.[0]||'＋'}</span>`;
  }).join('');
  const meters=['甜度','清香'].map((title,i)=>`<span class="${now[i]===target[i]?'exact':now[i]>target[i]?'over':''}">${title} <b>${now[i]}</b> / ${target[i]}</span>`).join('');
  const jars=goods.map(([n,a,b,color],i)=>action(`<i style="--drop:${color}"></i><b>${n}</b><small>甜 ${a} · 香 ${b}</small>`,'add'+i,'jar',s.recipe.length===3)).join('');
  frame(meter('第 '+(s.served+1)+' / 3 杯','累计 '+s.score+' 分')+
   `<div class="tea-order"><img data-art="${cast[guest][0]}" alt=""><div><small>${cast[guest][1]} 想喝</small><h3>${name}</h3><div class="tea-values">${meters}</div></div></div>
    <div class="tea-cup">${cup}</div><div class="tea-goods">${jars}</div>
    <p class="tea-state" role="status">${s.note||'每杯满分 100，送错一次或看配方扣 10 分。'}</p>
    <div class="tea-actions">${action('撤一勺','undo','',!s.recipe.length)}${action('看配方','hint','',s.hinted)}${action('送上茶','serve','primary',s.recipe.length!==3)}</div>`+aux());
 }
 function mix(v){
  const s=run,recipe=s.orders[s.served][2];
  if(v==='hint'&&!s.hinted){s.hinted=true;s.wrong++}
  else if(v==='undo')s.recipe.pop();
  else if(/^add[0-3]$/.test(v)&&s.recipe.length<3)s.recipe.push(+v[3]);
  else if(v==='serve'&&s.recipe.length===3){
   if(flavor(s.recipe).join()!==flavor(recipe).join()){
    s.wrong++;s.recipe=[];s.note='已清杯，请重新加三勺。'+(s.hinted?'用料　'+recipe.map(i=>goods[i][0]).join(' ＋ '):'');return teaView();
   }
   s.score+=Math.max(0,100-10*s.wrong);s.served++;sound('flip');
   if(s.served===3)return complete(s.score,'三位客人都喝到了想要的茶。满分 300。');
   s.recipe=[];s.wrong=0;s.hinted=false;
  }else return;
  s.note=s.hinted?'用料　'+recipe.map(i=>goods[i][0]).join(' ＋ '):'';
  teaView();
 }
 function lightLevel(){
  const s=run;
  // 从终局逆推，三关分别需要三、四、五次操作。每关随机选择位置。
  const picks=shuffle([0,1,2,3,4,5,6,7,8]).slice(0,s.level+3);
  s.board=picks.reduce((mask,n)=>mask^lampMask(n),511);
  s.hint=-1;s.past=[];lampsView();
 }
 function lampsView(){
  const s=run,litCount=s.board.toString(2).split('1').length-1;
  const tiles=Array.from({length:9},(_,i)=>{
   const on=!!(s.board&(1<<i)),b=s.hint===i;
   return `<button type="button" data-a="@miniAct" data-v="${i}" aria-label="第 ${i+1} 盏灯" aria-pressed="${on}" class="lantern ${b?'suggested':''}"><i>${on?'✦':'✧'}</i><small>${i+1}</small></button>`;
  }).join('');
  frame(meter('第 '+(s.level+1)+' / 3 关','共 '+s.steps+' 步')+
   `<div class="lamps-grid">${tiles}</div>
   <div class="parlor-note" role="status">${s.hint<0?'已点亮 '+litCount+' / 9　·　金色为亮灯':'试试按第 '+(s.hint+1)+' 盏灯。'}</div>
   <div class="tea-actions">${action('撤一步','undo','',!s.past.length)}${action('提示一步','hint','primary',s.hint>=0)}</div>`+aux());
 }
 function switchLamp(v){
  const s=run;
  if(v==='hint'&&s.hint<0){s.hint=lampSolution(s.board)[0];s.help++}
  else if(v==='undo'&&s.past.length){s.board=s.past.pop();s.steps--;s.hint=-1}
  else if(/^[0-8]$/.test(v)){
   s.past.push(s.board);s.steps++;s.board^=lampMask(+v);s.hint=-1;
   if(s.board===511){
    s.level++;if(s.level===3)return complete(s.steps,'三片星图全部点亮，使用提示 '+s.help+' 次。');
    sound('flip');return lightLevel();
   }
  }else return;
  lampsView();
 }
 function act(v){
  if(!run||!room&&panel!=='mini'||run.done)return;
  if(room&&run.id==='pairs'&&run.waiting&&v==='reset'){
   run.waiting=false;run.flips=[];return pairsView();
  }
  if(run.id==='pairs'&&/^(?:[0-9]|1[01])$/.test(v))return revealPair(+v);
  if(run.id==='darts'&&v==='aim')return throwDart();
  if(run.id==='tea')return mix(v);
  if(run.id==='lamps')return switchLamp(v);
 }
 // 观战房与本机共享出题和计分。翻牌只投影明置牌，飞镖只同步锁定与落镖。
 if(room){
  const load=value=>{run={...value};if(run.id==='pairs')run.solved=new Set(run.solved)};
  const value=()=>run.id==='pairs'?{...run,solved:Array.from(run.solved)}:run;
  const views={pairs:pairsView,tea:teaView,darts:dartsView,lamps:lampsView};
  return {
   begin(id){start(id);return value()},
   move(s,v,elapsed){load(s);room.elapsed=elapsed;act(v);return value()},
   view(s){load(s);views[s.id]();return room.html}
  };
 }
 return {start,stop,guide,act,stampCount,credit};
}
