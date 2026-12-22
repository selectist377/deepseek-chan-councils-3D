(()=>{
const ids=s=>s.chips.map((_,i)=>i),solo=s=>s.id==='solo',names=(s,l)=>l.map(i=>who(s,i)).join('、')||'无人';
function top(s){if(!s.pile.length)s.pile=shuffle(s.bin.splice(0));return s.pile.shift()}
function end(s,why='轮数已满'){const wins=ids(s).filter(i=>s.chips[i]===Math.max(...s.chips));s.winningSeats=solo(s)?(s.chips[0]>s.pool?[0]:[]):(wins.length===s.cfg.n?[]:wins);finish(s,solo(s)?(s.chips[0]>s.pool?'挑战成功':'奖池守住了筹码'):wins.length===s.cfg.n?'全席平手':names(s,wins)+'胜出',why+'　'+(solo(s)?`你 ${s.chips[0]} ／ 奖池 ${s.pool}`:ids(s).map(i=>who(s,i)+' '+s.chips[i]).join('　')))}
function stop(s){
 if(Math.min(...s.chips)<=0||solo(s)&&s.pool<=0)end(s,'筹码用尽');
 else if(s.id==='guess'&&Math.max(...s.chips)>=200)end(s,'筹码达到 200');
 else if(s.r>=s.cfg.rounds)end(s);
 else if(s.chips.some(n=>n<2))end(s,'有席位不足 2 枚，无法开始下一轮');
 return !!s.over;
}
function canPay(s,i){
 if(s.chips[i]>=2)return true;
 s.until=0;end(s,who(s,i)+'不足 2 枚，无法继续');return false;
}
function score(s){return `<div class="scores">${ids(s).map(i=>`<div class="score ${i===s.turn?'on':''}"><div class="row">${seatPic(s,i)}${s.dealer===i?'庄 · ':''}${who(s,i)} <b class="gold">${s.chips[i]}</b></div>${s.moves?.[i]?`<br><small>${esc(s.moves[i])} −${esc(s.cost[i])}</small>`:''}</div>`).join('')}</div><div class="hint">奖池 ${s.pool}　·　牌堆 ${s.pile.length}　·　筹码仅作局内积分</div>`}
function init(s){s.chips=Array(s.cfg.n).fill(s.id==='salon'?20:40);s.pile=deck();s.bin=[];s.pool=solo(s)?80:0;if(s.id==='salon'){s.dealer=rnd(s.cfg.n);s.h=s.chips.map(()=>top(s));salon(s)}else{s.held=[];s.known={};forecast(s)}}
const policies=['底牌交易','临界宣告','换位思考','物极必反','局部微操','定向调节','互通有无','低位妥协','风云突变'];
const policyHelp=[
 '每席仅有一张暗牌，一起交给下家。',
 '本席仅向下家展示开轮暗牌。单张既是最高也是最低，之后应变摸到的牌仍保密。',
 '随机互换两个不同的非零点数，公共牌和手牌都算。',
 '全场亮牌同色时，胜负再翻转一次。与鬼牌同时触发则抵消。',
 '随机选定奇数加一、偶数减一，或反过来。王仍计 0。',
 '随机指定王、花牌或数字牌，所有对应手牌同时弃置，从庄家起补齐。',
 '从庄家起公开每席开轮时的点数和、奇偶数、红黑数、花王数或高于／低于随机点数的张数。单张没有两牌极差。',
 '两色均点都向下取整。群席只比差值，没有红黑阵营高低之争。',
 '随机混洗均分暗牌，或本轮临时加入调色、反述之一。没有固定阵营可交换，其他扩展不参与抽取。'
];
const policyOptions=`<label>执行方针<select name="policy"><option value="">关闭</option><option value="random">每轮随机</option>${policies.map((name,k)=>`<option value="${k}">固定 · ${name}</option>`).join('')}</select></label>`;
const chairOrder=s=>ids(s).map(k=>(s.dealer+k)%s.cfg.n);
function announceHands(s){
 const t=1+rnd(13),what=pick([
  ['点数和',c=>val(c)],['奇／偶',c=>val(c)%2?'1／0':'0／1'],
  ['红／黑',c=>red(c)?'1／0':'0／1'],['花／王',c=>c>=52?'0／1':val(c)>10?'1／0':'0／0'],
  [`大于 ${t} 点`,c=>+(val(c)>t)],[`小于 ${t} 点`,c=>+(val(c)<t)]
 ]);
 return `开轮暗牌 · ${what[0]}　`+chairOrder(s).map(i=>`${who(s,i)} ${what[1](s.h[i])}`).join('，');
}
function salon(s){
 s.turn=s.dealer;s.phase='play';s.moves=[];s.cost=[];s.stake=2;s.results=[];s.pool=0;s.shown=false;s.rows=[];
 s.common=[top(s),top(s)];s.speech='红黑均点越接近，你就越有机会。';
 s.policy=drawPolicy(s);if(s.policy)note(s,policies[s.policy.k]+' · '+s.policy.text);
}
function drawPolicy(s){
 const choice=s.cfg.opt.policy;
 if(choice!=='random'&&!/^[0-8]$/.test(choice))return null;
 const k=choice==='random'?rnd(9):+choice,p={k,text:policyHelp[k]};
 switch(k){
  case 0: s.h.unshift(s.h.pop());break;
  case 1: p.preview=s.h.slice();break;
  case 2:{
   const a=1+rnd(13),b=(a+rnd(12))%13+1;
   p.swap=[a,b];p.text=`本轮 ${a} 点与 ${b} 点互换。`;break;
  }
  case 4:
   p.even=pick([1,-1]);p.text=(p.even>0?'偶数加一，奇数减一':'偶数减一，奇数加一')+'。王牌照算 0。';break;
  case 5:{
   const type=rnd(3),seats=chairOrder(s).filter(i=>{
    const n=val(s.h[i]);return type===(n===0?0:n>10?1:2);
   });
   s.bin.push(...seats.map(i=>s.h[i]));
   for(const i of seats)s.h[i]=top(s);
   p.text=`已把所有人的${['王牌','花牌（J、Q、K）','数字牌（A 至 10）'][type]}弃掉并补齐。`;break;
  }
  case 6:p.text=announceHands(s);break;
  case 8:
   p.temp=pick(['shuffle','color','invert']);
   if(p.temp==='shuffle'){shuffle(s.h);p.text='所有暗牌混洗，重新分给各席。'}
   if(p.temp==='color')p.text=`调色 · ${s.r%2?'偶数点（含 0 点王）':'奇数点'}的牌变为相反颜色。`;
   if(p.temp==='invert'){p.parity=rnd(2);p.text=`反述 · 本轮${p.parity?'奇':'偶'}数点改为负数。`}
 }
 return p;
}
function compare(s,c){
 const p=s.policy||{},list=[...s.common,c].map(card=>{
  const n=val(card);let pt=n,side=+!red(card);
  if(p.swap?.includes(n))pt=p.swap[0]+p.swap[1]-n;
  if(p.even&&n)pt+=n%2?-p.even:p.even;
  if(p.temp==='color'&&n%2!==s.r%2)side=1-side;
  if(p.temp==='invert'&&n%2===p.parity)pt=-n;
  return {side,pt};
 });
 const {r,b}=evaluate(list,{flip:false,floor:p.k===7});
 return {r,b,g:Math.abs(r-b)};
}
function salonAct(s,a,v){
 if(s.over)return;
 const i=s.turn,n=s.cfg.n;
 if(i<0){
  if(a!=='next'||stop(s))return;
  s.bin.push(...s.common);
  const draw=s.shown?chairOrder(s).filter(j=>s.moves[j]!=='停论'):[];
  s.bin.push(...draw.map(j=>s.h[j]));
  for(const j of draw)s.h[j]=top(s);
  s.dealer=(s.dealer+1)%n;s.r++;return salon(s);
 }
 if(!canPay(s,i))return;
 if(a==='stake'){
  if(Number.isInteger(+v))s.stake=Math.max(2,Math.min(s.chips[i],s.stake+ +v));
  return;
 }
 if(a!=='move'||!['追证','停论','反诘','应变'].includes(v)||s.moves[i])return;
 const cost=v==='追证'?s.stake:2;
 if(!Number.isSafeInteger(cost)||cost<2||cost>s.chips[i]){s.stake=2;return}
 s.cost[i]=cost;s.chips[i]-=cost;s.pool+=cost;s.moves[i]=v;
 if(v==='应变'){s.bin.push(s.h[i]);s.h[i]=top(s)}s.stake=2;
 const active=ids(s).filter(k=>s.moves[k]!=='停论');
 if(active.length>1&&s.moves.filter(Boolean).length<n){s.turn=(i+1)%n;return}
 s.turn=-1;s.phase='result';s.shown=active.length>1;
 const rows=s.rows=s.h.map(c=>compare(s,c)),gaps=active.map(k=>rows[k].g),lo=Math.min(...gaps),hi=Math.max(...gaps);
 const shown=s.shown?[...s.common,...active.map(k=>s.h[k])]:[];
 const joker=shown.some(c=>c>=52),mono=s.policy?.k===3&&s.shown&&shown.every(c=>red(c)===red(shown[0]));
 const flip=joker!==mono,wins=active.filter(k=>(rows[k].g===lo)!==flip);
 const why=!s.shown?'无需亮牌':joker&&mono?'鬼牌和物极必反抵消':joker?'鬼牌翻转':mono?'物极必反':'均点差最小';
 s.results.push(why+' · '+(wins.length?names(s,wins)+'获胜':'全席同差，翻转后无人分池'));
 const share=wins.length?Math.floor(s.pool/wins.length):0;
 for(const k of active){if(wins.includes(k)){const extra=s.moves[k]==='追证'?s.cost[k]:0;s.chips[k]+=share+extra;s.results.push(`${who(s,k)}分得 ${share}${extra?'，追证另得 '+extra:''}`)}else if(s.moves[k]==='反诘'&&rows[k].g===hi){s.chips[k]+=4;s.results.push(`${who(s,k)}反诘得 4`)}}
 s.pool=0;note(s,s.results.join('　'));sound('flip')}
function salonView(s){
 const i=s.turn,live=i>=0,prior=(i+s.cfg.n-1)%s.cfg.n,policy=s.policy;
 let body='';
 if(!live){
  if(s.shown)body=ids(s).filter(k=>s.moves[k]!=='停论').map(k=>`<div class="row">${who(s,k)} ${pc(s.h[k],'','',false,true)} ♥ ${esc(s.rows[k].r)}　♠ ${esc(s.rows[k].b)}　相差 ${esc(s.rows[k].g)}</div>`).join('');
  body+=`<p>${s.results.map(esc).join('<br>')}</p>`+(s.over?'':btn('本轮结束','next','','primary'));
 }else if(s.chips[i]<2){
  body='<p>本席不足 2 枚，无法继续。</p>'+btn('结算积分','settle','','primary');
 }else{
  const {r,b,g}=compare(s,s.h[i]);
  if(policy?.preview)body=`<p class="hint">仅你可见 · ${who(s,prior)}开轮时持有 ${face(policy.preview[prior])}</p>`;
  body+=`<div class="row">${pc(s.h[i])}<div>你的暗牌 · ${face(s.h[i])}<br><span class="red">♥ ${r}</span>　<span class="black">♠ ${b}</span>　相差 ${g}</div></div>
   <div class="row">${['停论','应变','反诘'].map((x,k)=>btn(x+' · '+['保留退出','弃掉重抽','最大差补偿'][k],'move',x)).join('')}</div>
   <div class="row">${btn('−','stake',-1,'',s.stake<=2)}${btn('追证 · '+s.stake,'move','追证','primary',s.stake<2||s.stake>s.chips[i])}${btn('＋','stake',1,'',s.stake>=s.chips[i])}</div>
   <small>每项投入 2 枚起。均点差最小者胜，亮出鬼牌时胜负翻转。</small>`;
 }
 return `<div class="stack panel">${score(s)}<h3>公共牌</h3>${cards(s.common)}${policy?`<p class="hint"><b class="gold">执行方针 · ${policies[policy.k]}</b>　${esc(policy.text)}</p>`:''}${body}</div>`;
}
function salonBot(s){
 const i=s.turn,level=s.cfg.level;
 if(s.chips[i]<2)return salonAct(s,'settle','');
 const g=compare(s,s.h[i]).g;
 const prev=(i+s.cfg.n-1)%s.cfg.n;
 const seen=level===2&&s.policy?.preview&&!['停论','应变'].includes(s.moves[prev])?s.policy.preview[prev]:null;
 const known=[...s.common,s.h[i]];if(seen!=null)known.push(seen);
 const flipped=known.some(c=>c>=52),strong=flipped?g>=5:g<=2;
 const move=level&&strong?'追证':level===2?(g>=6?'反诘':'应变'):pick(['停论','应变','反诘','追证']);
 if(level===2&&move==='追证'&&s.chips[i]>=7)s.stake=3;
 salonAct(s,'move',move);
}
MODES.salon={
 title:'群席联议',tagline:'一张暗牌配两张公共牌，比谁更平衡',min:3,max:6,seats:4,rounds:10,
 init,act:salonAct,view:salonView,bot:salonBot,options:policyOptions,
 help:`<p>每席 20 枚，随机首庄，每轮顺时针换庄。每人 1 张暗牌，每轮 2 张公共牌。从庄家起顺时针各行动一次，每笔投入都进入奖池。</p>
 <h3>四种选择</h3><p>停论花 2 枚，保留暗牌并退出本轮。应变花 2 枚换牌。反诘花 2 枚，若落败且差值在亮牌者中最大则获 4 枚。追证至少投入 2 枚，胜时额外获得等于本次投入的积分。</p>
 <h3>亮牌与分池</h3><p>只剩一人立即独得奖池，不亮牌。否则分别用自己的牌和两张公共牌，按颜色求均点，向上取整，缺色记 0。差值最小者胜。亮出的牌有鬼牌即整体反转一次。胜者均分，向下取整，余数移除。全员同差且翻转时无人分池。</p>
 <p>每轮换掉亮过的暗牌和公共牌，弃牌可回洗。结算后有人不足 2 枚无法继续，或达到限轮，筹码最多者共同胜出。</p>
 <h3>执行方针</h3><p>默认关闭。可选每轮随机抽取或固定一项练习。开轮时执行，全席遵守，效果只持续本轮。</p>
 ${policies.map((x,k)=>`<p><b>${x}</b>　${policyHelp[k]}</p>`).join('')}`
};
// ===== 公开交流：关联当前牌局的完整文字讨论系统 =====
// 玩家与 AI 都可以发言、说谎或沉默；AI 每次回应的句数在 0–2 之间随机。
const CHAT_POLICIES=['cross','target','mix'];
function chatOthers(s,me){return ids(s).filter(i=>i!==me)}
function chatPush(s,entry){if(!Array.isArray(s.talkLog))s.talkLog=[];s.talkLog.push(entry);if(s.talkLog.length>48)s.talkLog.splice(0,s.talkLog.length-48)}
function chatInit(s){
 s.talkLog=[];s.talkPolicy=pick(CHAT_POLICIES);s.talkTarget=1+rnd(Math.max(1,s.cfg.n-1));s.talkTurns=0;s.talkRound=s.r;
 // 开局时 AI 可能先说 0–2 句，也可能集体沉默。
 const opening=rnd(3);for(let k=0;k<opening;k++)chatAi(s,false);
}
function chatTruth(s,seat){
  // 公开交流时不读取待翻牌，连说谎也以自己的估计为依据。
  const info=seat===s.turn&&s.buy?s.info:[];
  const unseen=Array.from({length:54},(_,i)=>i).filter(c=>!s.bin.includes(c)&&!info.includes(c));
  const trials=[1,8,24][s.cfg.level]||1;
  const votes=[0,0],points=[0,0];
  for(let n=0;n<trials;n++){
    const j=judge(info.concat(shuffle(unseen.slice()).slice(0,s.n-info.length)),false);
    if(j.w>=0){votes[j.w]++;points[j.w]+=j.w?j.b:j.r}
  }
  const side=votes[0]===votes[1]?rnd(2):+(votes[1]>votes[0]);
  return {side,num:votes[side]?Math.round(points[side]/votes[side]):7};
}
function chatAi(s,force){
 const seats=chatOthers(s,0);if(!seats.length)return false;
 const speaker=pick(seats);
 // 沉默概率：普通 AI 约 28%，困难 AI 约 18%；连续沉默后会稍微更愿意开口。
 const quietChance=(s.talkQuiet||0)>=2?0.08:s.cfg.level===2?0.18:0.28;
 if(!force&&rnd(1000)<quietChance*1000){
  s.talkQuiet=(s.talkQuiet||0)+1;const line={who:who(s,speaker),seat:speaker,text:'……（沉默）',silent:true,kind:'silence',round:s.r};
  chatPush(s,line);return true;
 }
 s.talkQuiet=0;
 const guess=chatTruth(s,speaker),lie=s.cfg.level===0?rnd(100)<55:rnd(100)<42;
 const shown={side:lie?1-guess.side:guess.side,num:Math.max(1,Math.min(13,lie?Math.max(1,Math.min(13,guess.num+(rnd(2)?2:-2))):guess.num))};
 const otherSeat=pick(seats.filter(i=>i!==speaker))??speaker;
 const targetSeat=seats.includes(s.talkTarget)?s.talkTarget:otherSeat;
 const policy=s.talkPolicy;
 const submitted=s.bids.map((b,i)=>b&&i!==speaker?i:-1).filter(i=>i>=0);
 const sayLine=who(s,speaker),otherName=who(s,otherSeat),targetName=who(s,targetSeat),color=shown.side?'黑':'红';
 const lead=(s.talkTurns||0)===0?'这一轮':'都聊到这儿了，';
 let text='';
 if(policy==='target'){
  text=pick([
   `${lead}我盯紧${targetName}：他要是报${color} ${shown.num}，我反而想往反方向想。`,
   `我的预测先摆在这儿——${color}组，均点 ${shown.num}。${targetName}，你敢不敢也把数字说死？`,
   `${targetName}刚才一直没怎么开口。我先亮个态度：这轮翻 ${s.n} 张，${color}组均点 ${shown.num}，你随意。`
  ]);
 }else if(policy==='cross'){
  text=pick([
   `${otherName}，我先问你：这轮要翻 ${s.n} 张，你心里报的是${color}还是另一色？`,
   `我想反问${otherName}——如果这轮${color}组均点是 ${shown.num}，你手里的预测还站得住吗？`,
   `${otherName}，别只点头。你说说看，第 ${s.r} 轮翻 ${s.n} 张，${color}组凭什么能赢？`
  ]);
 }else{
  text=pick([
   `我押${color}组，均点 ${shown.num}。谁有不同意见？`,
   `${lead}翻 ${s.n} 张，我倾向${color}组，均点在 ${shown.num} 附近。`,
   `按我的判断，这轮${color}组会占优，均点 ${shown.num}。${otherName}，你呢？`,
   `别被上几轮带偏了。第 ${s.r} 轮我仍然看好${color}组，数字大概 ${shown.num}。`
  ]);
 }
 if(submitted.length)text+=`　${who(s,pick(submitted))}已经交卷了，我可不会跟着他走。`;
 // 若发言内容与真实判断相反，记录 lie 供后续检视；公开聊天不暴露。
 const line={who:sayLine,seat:speaker,text,side:shown.side,num:shown.num,silent:false,lie:!!lie,policy,round:s.r};
 chatPush(s,line);s.speech=text;return true;
}
function chatPlayer(s,text,silent){
 const line={who:who(s,0),seat:0,text:silent?'……（保持沉默）':text,silent:!!silent,kind:silent?'silence':'say',round:s.r};
 chatPush(s,line);s.talkTurns=(s.talkTurns||0)+1;
 if(!silent)note(s,`公开交流 · 你：${text}`);
 const count=rnd(3); // 0–2 句
 for(let k=0;k<count;k++)chatAi(s,false);
 return line;
}
function chatView(s){
 const log=s.talkLog||[],mine=s.talkTurns||0;
 const lines=log.length?log.map(e=>`<div class="chat-line ${e.seat===0?'me':'ai'} ${e.silent?'silent':''}"><b>${esc(e.who)}</b><p>${esc(e.text)}</p></div>`).join(''):'<p class="chat-empty">还没有人开口。你可以先说，也可以保持沉默。</p>';
 const quick=['我看好红组。','这轮均点不会太高。','你为什么这么肯定？','我保留自己的判断。'];
 return `<h2>公开交流时间</h2><p class="hint">第 ${s.r} 轮 · 本轮翻 ${s.n} 张 · 聊天记录会随牌局一起保存。AI 会随机发言或沉默，而且可能会说谎；你也可以说谎或保持沉默。</p>
  <div class="chat-log" role="log" aria-live="polite" aria-label="公开交流聊天记录">${lines}</div>
  <form id="chat-form" class="chat-form" autocomplete="off"><input id="chat-input" name="chat" maxlength="160" placeholder="写下你的发言，或故意说谎……" aria-label="公开发言"><button class="btn primary" type="submit">发送</button></form>
  <div class="chat-quick" role="group" aria-label="快捷发言">${quick.map(t=>`<button class="btn small" type="button" data-a="chat" data-v="${esc(t)}">${esc(t)}</button>`).join('')}</div>
  <div class="row">${btn('保持沉默','chatstay','','quiet')}${btn('听听他们怎么说','chatmore','','quiet')}${btn('交流完毕 · 返回本席','back','','primary')}</div>
  <small class="hint">已发言 ${mine} 次 · 每次发言或沉默后，AI 会随机说 0–2 句。</small>`;
}
function reset(s){s.sel=[];s.info=[];s.buy=false;s.side=-1;s.num=7;s.editing=false}
function forecast(s){s.n=2+(s.r-1)%3;
 if(s.n===2&&(s.pile.length<9||solo(s)&&s.cfg.opt.reshuffle!=='short'&&s.pile.length>=9)&&s.bin.length){s.pile=shuffle(s.pile.concat(s.bin.splice(0)));s.known={}}
 if(s.pile.length<s.n){s.pile=shuffle(s.pile.concat(s.bin.splice(0)));s.known={};if(s.pile.length<s.n)return end(s,'牌堆无牌可洗')}
 s.turn=0;s.phase='guess';s.talked=false;s.bids=[];s.outcome=[];s.reveal=[];s.j=null;s.until=s.cfg.opt.timer==='off'?0:Date.now()+(solo(s)?180000:480000);reset(s);s.speech='猜猜这次哪种颜色会赢，均点又是多少？'}
function range(s){return solo(s)?[s.n-1]:[[1],[1,2],[2,3]][s.n-2]}
function payout(s){s.turn=-1;s.phase='result';s.until=0;s.reveal=s.pile.splice(0,s.n);const j=s.j=judge(s.reveal,false),pt=j.w?j.b:j.r,diff=s.bids.map(b=>b&&b.side===j.w?Math.abs(pt-b.num):Infinity),min=Math.min(...diff);
 let wins=ids(s).filter(i=>Number.isFinite(min)&&diff[i]===min);
 if(solo(s)){if(min<=2){const prize=Math.min(8,s.pool);s.chips[0]+=prize;s.pool-=prize;s.outcome.push('命中 · 获得 '+prize+' 枚')}else s.outcome.push('未命中 · 奖池保留')}
 else{if(wins.length&&s.pool%wins.length!==0){s.outcome.push('胜者无法整分，转给其他席位');wins=ids(s).filter(i=>!wins.includes(i))}
 if(wins.length&&s.pool%wins.length===0){const m=s.pool/wins.length;for(const i of wins)s.chips[i]+=m;s.pool=0;s.outcome.push(`${names(s,wins)}${wins.length===1?'独得':'各分得'} ${m} 枚`)}else s.outcome.push('本轮留池')}
 note(s,`${s.reveal.map(face).join(' ')} · 红 ${j.r} 黑 ${j.b}，${s.outcome.join('，')}`);sound('flip')}
function bid(s,pass){
 const i=s.turn;if(!canPay(s,i))return;
 s.chips[i]-=2;s.pool+=2;s.bids.push(pass?null:{side:s.side,num:s.num});reset(s);
 if(++s.turn>=s.cfg.n)return payout(s);
}
function place(s,v){
 const n=+v;
 if(!s.editing||!s.info.length)return;
 if(v!=='held'&&v!=='bin'&&(!Number.isInteger(n)||n< -4||n>3||(n>=0?n:-n-1)>s.pile.length))return;
 const c=s.info.shift();
 if(v==='held')s.held.push(c);
 else if(v==='bin')s.bin.push(c);
 else s.pile.splice(n>=0?n:s.pile.length+n+1,0,c);
 if(!s.info.length){
  s.editing=false;
  if(s.pile.length<s.n&&s.bin.length)s.pile.push(...shuffle(s.bin.splice(0)));
  if(s.pile.length<s.n){s.until=0;end(s,'牌堆无法支持翻牌')}
 }
}
function guessAct(s,a,v){
 if(s.over||s.until&&Date.now()>=s.until&&tick(s))return;
 const i=s.turn;
 if(i===-1){
  if(a==='next'&&!stop(s)){s.bin.push(...s.reveal);s.reveal=[];s.r++;forecast(s)}
  return;
 }
 if(s.phase==='talk'){
  if(a==='back'||a==='chatend'){s.phase='guess';return}
  if(a==='chat'){const text=String(v||'').trim().slice(0,160);if(text)chatPlayer(s,text,false);return}
  if(a==='chatstay'){chatPlayer(s,'',true);return}
  if(a==='chatmore'){const count=rnd(3);for(let k=0;k<count;k++)chatAi(s,false);if(!count)chatPush(s,{who:'旁白',seat:-1,text:'（没有人接话。）',silent:true,kind:'silence',round:s.r});return}
  return;
 }
 if(!canPay(s,i))return;
 if(s.editing){if(a==='place')place(s,v);return}
 if(a==='talk'&&!solo(s)&&!s.talked){s.talked=true;note(s,'本轮已开启一次公开交流');chatInit(s);s.phase='talk';return}
 if(a==='mark'&&!s.buy&&Number.isInteger(+v)&&+v>=0&&+v<s.n){
  if(s.sel.includes(+v))s.sel.splice(s.sel.indexOf(+v),1);
  else if(s.sel.length<Math.max(...range(s)))s.sel.push(+v);
  else say('已达可查看数量，点已选牌可取消');
 }
 if(a==='buy'&&!s.buy&&range(s).includes(s.sel.length)&&s.chips[i]>=s.sel.length*2+2){
  s.buy=true;s.chips[i]-=s.sel.length*2;s.sel.sort((a,b)=>a-b);s.info=s.sel.map(k=>s.pile[k]);
  note(s,`${who(s,i)}购买 ${s.sel.length} 张信息`);
  if(solo(s)){for(const k of s.sel.slice().reverse())s.pile.splice(k,1);s.editing=true}
  sound('glass');
 }
 if(a==='side'&&[0,1].includes(+v))s.side=+v;
 if(a==='num'&&Number.isInteger(+v)&&+v>=0&&+v<=13)s.num=+v;
 if((a==='bid'&&s.side>=0)||a==='pass')bid(s,a==='pass');
}
function seconds(s){return Math.max(0,Math.ceil((s.until-Date.now())/1000))}
function clock(s){const t=seconds(s);return Math.floor(t/60)+' 分 '+String(t%60).padStart(2,'0')+' 秒'}
function tick(s){
 if(!s.until||s.over)return false;
 if(seconds(s)){
  const el=typeof document==='undefined'?null:document.querySelector('#clock');
  if(el)el.textContent=clock(s);return false;
 }
 if(s.editing){s.info.reverse();while(s.editing&&!s.over)place(s,'0')}
 while(s.turn>=0&&!s.over)bid(s,true);
 return true;
}
function guessView(s){const i=s.turn,r=range(s),d=s.sel.length*2,only=solo(s);let body='';
 if(s.phase==='result'){body=cards(s.reveal)+judged(s.j)+s.bids.map((b,k)=>`<div>${who(s,k)}　${b?(b.side?'黑':'红')+' '+esc(b.num):'放弃'}</div>`).join('')+'<b class="gold">'+s.outcome.map(esc).join(' · ')+'</b>'+(s.over?'':btn('继续','next','','primary'))}
 else if(s.phase==='talk')body=chatView(s);
 else if(s.editing){body=`<h3>调整 ${face(s.info[0])} 的位置</h3>${cards(s.info)}<div class="row">${Array.from({length:4},(_,k)=>btn('顶 '+(k+1),'place',k,'small')+btn('底 '+(k+1),'place',-k-1,'small')).join('')}</div><div class="row">${btn('收回手中','place','held')}${btn('放进弃牌','place','bin')}</div><p class="hint">从左至右逐张放置。顶 1 即下一张，底 1 即最底。</p>`}
  else if(!s.over){
   const hand=Array.from({length:s.n},(_,k)=>pc(s.buy&&s.sel.includes(k)&&!only?s.info[s.sel.indexOf(k)]:null,s.buy?'':'mark',k,!s.buy&&s.sel.includes(k),true)).join('');
   const buy=s.buy?'<small>已购买信息，本轮不可再买。</small>':`<div class="hint">点选 ${r.join(' 或 ')} 张牌背，每张花 2 枚，限买一次。须留 2 枚交卷。</div>`;
   const choices=s.buy?'':btn('购买信息'+(d?' · '+d:''),'buy','','small',!r.includes(s.sel.length)||s.chips[i]<d+2);
   const discuss=only?'':btn(s.talked?'已交流':'公开交流','talk','','small',s.talked);
   body=`<div class="hand">${hand}</div>${buy}${choices||discuss?`<div class="row">${choices}${discuss}</div>`:''}
    <div class="row">${btn('♥ 红胜','side',0,s.side===0?'on':'red')}${btn('♠ 黑胜','side',1,s.side===1?'on':'black')}</div>
    <div class="row">${Array.from({length:14},(_,k)=>btn(k,'num',k,'small'+(k===s.num?' on':''))).join('')}</div>
    <div class="row">${btn('放弃','pass')}${btn('提交预测 · 2 枚','bid','','primary',s.side===-1||s.chips[i]<2)}</div>
    <small>每轮均支付 2 枚。${only?'猜中色且均点误差 ≤ 2，取 8 枚。':'猜中色且均点最接近者分池。'}</small>`;
  }
 return `<div class="panel stack">${score(s)}<h3>本次翻 ${s.n} 张　${s.until?`<span class="gold" id="clock">${clock(s)}</span>`:''}</h3>${body}${only&&s.held.length?`<details><summary>已收回 ${s.held.length} 张</summary>${cards(s.held)}</details>`:''}</div>`}
function ai(s){if(s.editing)return place(s,'0');if(!s.buy&&s.cfg.level&&s.chips[s.turn]>8&&rnd(3)===1){s.sel=Array.from({length:range(s)[0]},(_,i)=>i);return guessAct(s,'buy','')}const j=judge(s.info,false);s.side=j.w<0?rnd(2):j.w;s.num=s.cfg.level?Math.round((7+(s.info.length?(s.side?j.b:j.r):5+rnd(5)))/2):rnd(14);bid(s,false)}
for(const id of ['solo','guess']){const one=id==='solo';MODES[id]={title:one?'孤芳自赏':'旁敲侧击',tagline:one?'买信息、调位置，独自挑战八十枚奖池':'猜胜色和均点，交换线索争夺奖池',min:one?1:2,max:one?1:9,seats:one?1:3,rounds:12,init,view:guessView,act:guessAct,bot:ai,tick,options:`<label>每轮计时<select name="timer"><option value="on">${one?'3':'8'} 分钟</option><option value="off">关闭</option></select></label>${one?'<label>每三轮洗牌<select name="reshuffle"><option value="draft">按原稿回洗</option><option value="short">仅不足时回洗</option></select></label>':''}`,help:`<p>每席 40 枚。每轮依次翻 2、3、4 张，三轮循环。先猜获胜颜色和均点，每席交 2 枚进奖池。分别算红黑向上取整的均点。王有色且计 0，竞猜不触发翻王，无胜色留池。每轮可买一次信息，每张 2 枚，费用移除。</p>${one?'<h3>单人</h3><p>奖池初始 80。猜对颜色且均点误差不超过 2，取 8 枚，池中不足则取余款。三轮分别买 1、2、3 张，可逐张插回顶部或底部 4 个位置、收回手中或弃置。手中牌不再参与洗牌。原稿写作足够下一轮循环就回洗，默认每轮循环回洗，也提供仅不足时回洗。筹码耗尽、无牌可洗或限轮时，严格超过奖池才胜出。</p>':'<h3>多人</h3><p>三轮分别可买 1、1–2、2–3 张。每轮共享一次现场交流。猜中色且误差最小者平分奖池。无法整分则给其他席位，仍不能整分就留池。无人猜对也留池。每个循环开始前不足 9 张则回洗。有人 ≤ 0 或 ≥ 200、无牌可洗或限轮结束，筹码最多者胜。</p>'}<p>计时为本轮所有人共用，交接、帮助和离开页面继续计时，未交卷视为放弃，仍付 2 枚。可在开局前关闭。</p>`}}
})();
