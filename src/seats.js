(()=>{
const indices=s=>s.score.map((_,i)=>i),isTeam=s=>s.id==='team';
const participants=s=>isTeam(s)?indices(s):s.fighters;
// s.red 始终保存自然轮换的顺序，临时换色不改变下轮的红方。
function role(s,i){
 const r=s.evt?.exchange?1-s.red:s.red;
 return isTeam(s)?((i%2)^r):i===s.ref?2:+(s.fighters[r]!==i);
}
const name=(s,i)=>(isTeam(s)?['♥ 红方','♠ 黑方']:['♥ 红 · 攻','♠ 黑 · 守','✦ 裁判'])[role(s,i)];
const policies=[
 ['底牌交易','从共用牌堆的各席手里随机取等量手牌，顺时针传给下一席。四人桌每人传 1–2 张，攻守桌每人传 1–4 张。'],
 ['临界宣告','每席将一张最高或最低点的手牌私下展示给顺时针下一席。并列时随机选一张。'],
 ['换位思考','随机抽取两个不同的非零点数，本轮互换。'],
 ['物极必反','议事牌只有一种颜色时，再翻转一次胜负。没人扣牌仍算平局。'],
 ['局部微操','偶数牌加 1、奇数牌减 1，或反向调整。王牌仍为 0。'],
 ['定向调节','随机指定王牌、花牌（J、Q、K）或数字牌（A 至 10）。每席从自己的牌堆等量换掉这类牌一次。牌堆不足时，无法替换的牌留手。'],
 ['互通有无','依座次公布手牌总点、奇偶数、红黑数、花牌与王牌数、大于或小于指定点数的张数，或最高与最低点的差值。'],
 ['低位妥协','均点改向下取整，或改为较小均点获胜。只有一种颜色时仍由该色占优。'],
 ['风云突变','本轮交换红黑身份、混洗共用牌堆各席的手牌再均分，或临时抽取一项扩展。限调色（牌点和轮次奇偶不同则变色）与反述（随机取奇数牌或偶数牌，点数变成相反数）。']
];
const policyOptions=`<label>执行方针<select name="policy"><option value="">关闭</option><option value="random">每轮随机</option>${policies.map(([p],i)=>`<option value="${i}">固定 · ${p}</option>`).join('')}</select></label>`;
const policyHelp=`<h3>执行方针</h3><p>默认关闭。可每轮随机抽一项，或固定一项练习。每轮补齐手牌后执行一次，点数和颜色的变化仅用于这轮议事。</p>${policies.map(([p,t])=>`<p><b class="gold">${p}</b>　${t}</p>`).join('')}`;
function statistic(h,kind,limit){
 const v=h.map(val),odd=v.filter(x=>x%2).length,r=h.filter(red).length;
 return [v.reduce((a,b)=>a+b,0),`${odd}/${v.length-odd}`,`${r}/${v.length-r}`,`${v.filter(n=>n>10).length}/${v.filter(n=>!n).length}`,v.filter(n=>n>limit).length,v.filter(n=>n<limit).length,Math.max(...v)-Math.min(...v)][kind];
}
function effective(s,c){
 const e=s.evt||{},v=val(c),joker=c>=52;
 let side=+!red(c),pt=v;
 if(e.color&&v%2!==s.r%2)side=1-side;
 if(!joker){
  if(e.change?.includes(v))pt=e.change[1-e.change.indexOf(v)];
  if(e.delta)pt+=(v%2?-1:1)*e.delta;
  if(e.invert===v%2)pt=-v;
 }
 return {side,pt,joker};
}
const tally=(s,cs)=>evaluate(cs.map(c=>effective(s,c)),s.evt||{});
const handSize=s=>isTeam(s)?2:4;
const needs=s=>s.h.map(h=>handSize(s)-h.length);
function refill(s){
 for(const i of isTeam(s)?indices(s):[...s.fighters,s.ref]){
  const pile=i===s.ref&&!isTeam(s)?s.other:s.pile;
  while(s.h[i].length<handSize(s)&&pile.length)s.h[i].push(pile.pop());
 }
}
function cannotRefill(s){
 const gap=needs(s);
 return participants(s).reduce((sum,i)=>sum+gap[i],0)>s.pile.length||!isTeam(s)&&gap[s.ref]>s.other.length;
}
const atLimit=s=>s.cfg.rounds>0&&s.r>=s.cfg.rounds;
function policy(s){
 const option=s.cfg.opt.policy,e=s.evt={};
 if(option==null||option==='')return;
 const id=option==='random'?rnd(policies.length):Number(option);
 if(!Number.isInteger(id)||!policies[id])return;
 e.id=id;
 const group=participants(s),all=indices(s),shared=isTeam(s)?'四席':'攻守';
 let text='';
 switch(id){
 case 0:{
  const n=1+rnd(Math.min(4,...group.map(i=>s.h[i].length)));
  const bundles=group.map(i=>shuffle(s.h[i]).splice(0,n));
  group.forEach((i,j)=>s.h[i].push(...bundles[(j+group.length-1)%group.length]));
  text=`${shared}顺时针互传 ${n} 张手牌`;
  break;
 }
 case 1:{
  const high=rnd(2);
  // 每人仅能看上家的极值牌。公共日志不记录牌面。
  e.show=s.h.map(h=>{
   const target=(high?Math.max:Math.min)(...h.map(val));
   return pick(h.filter(c=>val(c)===target));
  });
  text=`仅向下家展示一张最${high?'高':'低'}牌`;
  break;
 }
 case 2:
  e.change=shuffle(Array.from({length:13},(_,i)=>i+1)).slice(0,2);
  text=`点数 ${e.change.join(' ⇄ ')}`;
  break;
 case 3:
  e.mono=true;text='议事牌同色，再翻转一次胜负';
  break;
 case 4:
  e.delta=pick([1,-1]);text=(e.delta===1?'偶数 +1，奇数 −1':'偶数 −1，奇数 +1')+'，王为 0';
  break;
 case 5:{
  const category=rnd(3);
  for(const i of [...group,...(isTeam(s)?[]:[s.ref])]){
   const pile=role(s,i)===2?s.other:s.pile;
   s.h[i]=s.h[i].map(c=>{
    if(!pile.length||(c>=52?0:val(c)>10?1:2)!==category)return c;
    discard(s,i,[c]);return pile.pop();
   });
  }
  text=`换掉${['王牌','花牌（J、Q、K）','数字牌（A 至 10）'][category]}，牌堆不足时保留未换牌`;
  break;
 }
 case 6:{
  const kind=rnd(7),limit=1+rnd(13);
  text=['总点数','奇 / 偶张数','红 / 黑张数','花牌 / 王牌数',`大于 ${limit} 点的张数`,`小于 ${limit} 点的张数`,'最大极差'][kind];
  e.stats=all.map(i=>`${who(s,i)} ${statistic(s.h[i],kind,limit)}`);
  break;
 }
 case 7:
  if(rnd(2)){e.low=true;text='两色齐时，均点较小方胜'}
  else{e.floor=true;text='均点改为向下取整'}
  break;
 case 8:{
  const variant=rnd(3);
  if(variant===0){e.exchange=true;text='仅本轮互换红黑身份'}
  else if(variant===1){
   const cs=shuffle(group.flatMap(i=>s.h[i]));
   for(const i of group)s.h[i]=cs.splice(0,s.h[i].length);
   text=`${shared}手牌已混洗均分`;
  }else if(rnd(2)){e.color=true;text='临时调色 · 与轮次奇偶不同的议事牌变色'}
  else{e.invert=rnd(2);text=`临时反述 · ${e.invert?'奇':'偶'}数议事牌取相反数`}
  break;
 }
 }
 e.text=text;
 note(s,`${policies[id][0]}　${text}${e.stats?'　'+e.stats.join(' ／ '):''}`);
}
function start(s){
 s.turn=0;s.phase='choose';s.sel=[];s.play=s.h.map(()=>[]);s.details=[];s.extra=false;s.j=null;
 s.speech=isTeam(s)?'先看一眼同伴的座次。':'裁判的牌，来自另一副牌。';policy(s);
}
function discard(s,i,cs){
 const pile=i===s.ref&&!isTeam(s)?(s.otherBin||=[]):(s.bin||=[]);
 pile.push(...cs);
}
function init(s){
 s.score=Array(s.cfg.n).fill(0);s.h=s.score.map(()=>[]);s.pile=deck();s.bin=[];
 s.ref=isTeam(s)?-1:s.cfg.opt.seat==='judge'?0:2;
 s.fighters=indices(s).filter(i=>i!==s.ref);s.red=isTeam(s)?rnd(2):0;
 s.other=isTeam(s)?[]:deck();s.otherBin=[];refill(s);start(s);
}
function valid(s){
 const h=s.h[s.turn],n=s.sel.length;
 if(!h||s.sel.some(c=>!h.includes(c))||new Set(s.sel).size!==n)return false;
 if(isTeam(s))return n<=1;
 if(!n||n>2)return false;
 if(s.turn!==s.ref)return true;
 return [true,false].every(r=>!h.some(c=>red(c)===r)||s.sel.some(c=>red(c)===r))&&n===new Set(s.sel.map(red)).size;
}
function settle(s){
 s.phase='reveal';s.turn=-1;s.sel=[];
 const team=isTeam(s),ix=indices(s),j=s.j=tally(s,participants(s).flatMap(i=>s.play[i]));
 for(const i of ix)discard(s,i,s.play[i]);
 for(const i of ix)if(role(s,i)!==2&&(j.w<0||j.w===role(s,i)))s.score[i]+=team?.5:1;
 s.details.push(j.w<0?'平局，双方各得 1 分':`${j.w?'黑':'红'}方得 1 分`);
 if(team){s.extra=s.play.every(h=>h.length===1)||s.play.every(h=>!h.length);if(s.extra){const [a,b]=[0,1].map(k=>Math.max(0,...s.h.filter((_,i)=>i%2===k).flat().map(val)));if(a!==b)for(const i of ix)if(i%2===+(b>a))s.score[i]+=.5;s.details.push(`反思 · 一三席最大 ${a}，二四席最大 ${b}，${a===b?'同点无加分':(a>b?'一三席':'二四席')+'再得 1 分'}`)}}
 else for(const i of s.fighters){const k=role(s,i),sum=s.play[i].filter(c=>+!red(c)===k).reduce((t,c)=>t+val(c),0),c=s.play[s.ref].find(c=>+!red(c)===k),v=c==null?0:val(c),same=s.play[i].some(x=>val(x)===v),ok=sum<=v||same;if(ok)s.score[s.ref]+=.5;s.details.push(`${k?'黑':'红'}方己色和 ${sum}，裁定 ${v}，${same?'同点命中':ok?'未超裁定':'超出裁定'} · 裁判 ${ok?'+0.5':'+0'}`)}
 note(s,s.play.map((h,i)=>who(s,i)+' '+(h.map(face).join(' ')||'过')).join(' ／ ')+'　'+s.details.join('，'));sound('flip')}
function end(s){const scores=isTeam(s)?[s.score[0]+s.score[2],s.score[1]+s.score[3]]:s.score,labels=isTeam(s)?['一三席','二四席']:indices(s).map(i=>who(s,i));const wins=labels.filter((x,i)=>scores[i]===Math.max(...scores));s.winningSeats=wins.length===labels.length?[]:indices(s).filter(i=>wins.includes(labels[isTeam(s)?i%2:i]));finish(s,wins.length===labels.length?'平分秋色':wins.join('、')+'获胜',scores.map((x,i)=>labels[i]+' '+x).join('　'))}
function act(s,a,v){
 if(s.over)return;
 const i=s.turn,team=isTeam(s);
 if(s.phase==='reveal'){
  if(a!=='next')return;
  if(atLimit(s))return end(s);
  const short=cannotRefill(s);
  if(!team||!short)refill(s);
  if(short)return end(s);
  s.r++;s.red=1-s.red;return start(s);
 }
 if(i<0||!s.h[i])return;
 if(a==='card'){const c=+v;if(!s.h[i].includes(c))return;if(s.sel.includes(c))s.sel=s.sel.filter(x=>x!==c);else if(team)s.sel=[c];else if(i===s.ref)s.sel=s.sel.filter(x=>red(x)!==red(c)).concat(c);else if(s.sel.length<2)s.sel.push(c);else return say('最多扣两张');sound('pick')}
 if(a==='ok'){if(!valid(s))return say('请按提示选择');s.play[i]=s.sel;s.h[i]=s.h[i].filter(c=>!s.sel.includes(c));s.sel=[];if(++s.turn===s.cfg.n)settle(s)}}
function bot(s){
 const i=s.turn,k=role(s,i),h=shuffle(s.h[i].slice()),level=s.cfg.level;
 if(k===2){
  if(level)h.sort((a,b)=>val(b)-val(a));
  s.sel=[true,false].map(r=>h.find(c=>red(c)===r)).filter(c=>c!=null);
 }else if(!level){s.sel=h.slice(0,isTeam(s)?+!!rnd(4):1+rnd(2))}
 else{
  const team=isTeam(s),group=participants(s).filter(j=>j!==i);
  const choices=team?[[],...h.map(c=>[c])]:h.flatMap((c,a)=>[[c],...h.slice(a+1).map(b=>[c,b])]);
  // 只从本席已知的信息构造假想对局，所有候选使用同一批样本。
  const prev=(i+s.cfg.n-1)%s.cfg.n;
  const shown=group.includes(prev)?s.evt?.show?.[prev]:null;
  const pool=Array.from({length:54},(_,c)=>c).filter(c=>!h.includes(c)&&c!==shown);
  const samples=Array.from({length:level===2?36:10},()=>{
   const other=[],available=shuffle(pool.slice());
   for(const j of group){
    const size=team?+!!rnd(4):1+rnd(2);
    for(let n=0;n<size;n++)other.push(j===prev&&shown!=null&&!n&&rnd(2)?shown:available.pop());
   }
   return other;
  });
  const score=cs=>samples.reduce((v,other)=>{
   const j=tally(s,cs.concat(other));
   const bonus=team&&other.length===3&&cs.length?(val(h.find(c=>c!==cs[0]))-7)/20:0;
   return v+(j.w===k?1:j.w===-1?0:-1)+bonus;
  },0)/samples.length+Math.random()*(level===2?.05:.24);
  const weights=choices.map(score);
  s.sel=choices[weights.indexOf(Math.max(...weights))];
 }
 act(s,'ok','');
}
function policyView(s){
 const e=s.evt,i=s.turn;
 if(e?.id==null)return '';
 let detail=e.stats?`<div class="row">${e.stats.map(t=>`<span>${esc(t)}</span>`).join('')}</div>`:'';
 if(i>=0&&e.show){
  const prev=(i+s.cfg.n-1)%s.cfg.n;
  detail=`<div class="black">仅你可见 · ${who(s,prev)} 展示了 ${face(e.show[prev])}</div>`;
 }
 return `<div class="hint"><b class="gold">${policies[e.id][0]}</b>　${esc(e.text)}${detail}</div>`;
}
function changes(s,i,cs){
 if(role(s,i)===2)return '';
 const effects=cs.map(c=>{
  const {side,pt}=effective(s,c);
  return side===+!red(c)&&pt===val(c)?'':`${face(c)} → ${side?'黑':'红'} ${pt}`;
 }).filter(Boolean);
 return effects.length?`<small>${effects.join('　')}</small>`:'';
}
function view(s){
 const i=s.turn,team=isTeam(s),reveal=s.phase==='reveal';
 const t=team?'每人可暗置 1 张或不出牌':i===s.ref?'裁判 · 红黑各一张，缺色只出一张':'攻守 · 扣 1–2 张，双方合并比均点';
 const board=indices(s).map(k=>{
  const show=reveal?(s.play[k].length?cards(s.play[k])+changes(s,k,s.play[k]):'<div>未出牌</div>')+(s.extra?'余牌'+cards(s.h[k]):''):'';
  return `<div class="score ${i===k?'on':''}"><div class="row">${seatPic(s,k)}<b>${who(s,k)}</b></div><div class="${['red','black','gold'][role(s,k)]}">${name(s,k)}</div>${s.score[k]} 分${show}</div>`;
 }).join('');
 const totals=team?`一三席 ${s.score[0]+s.score[2]} 分　/　二四席 ${s.score[1]+s.score[3]} 分　·　牌堆 ${s.pile.length}`:`攻守牌堆 ${s.pile.length}　裁判牌堆 ${s.other.length}`;
 let body='';
 if(reveal){
  body=judged(s.j)+s.details.map(x=>`<div>${esc(x)}</div>`).join('');
  if(!s.over)body+=btn(atLimit(s)?'轮数已到 · 结算':cannotRefill(s)?'补牌不足 · 结算':'补牌并换色','next','','primary');
 }else if(i>=0&&!s.over){
  body=`<h2>${t}</h2><div class="hand">${s.h[i].map(c=>pc(c,'card',c,s.sel.includes(c))).join('')}</div>${changes(s,i,s.h[i])}${btn(s.sel.length?'扣置 '+s.sel.length+' 张':team?'这轮不扣':'选择手牌','ok','','primary',!valid(s))}`;
 }
 return `<div class="stack panel"><div class="scores">${board}</div><div class="hint">${totals}</div>${policyView(s)}${body}</div>`;
}
const model={init,act,view,bot,end};
MODES.team={...model,title:'纵横控辩',tagline:'一三对二四，全员同进退时亮余牌',min:4,max:4,seats:4,rounds:32,options:policyOptions,
 help:`<p>随机分红黑。一三席与二四席各一队，每人 2 张牌。依次暗置 0 或 1 张，一起摊开。红黑各算均点，向上取整，单色优先，奇数王翻转，平局双方得分。每队每次得 1 分，均分记录在两名成员名下。</p><h3>反思与轮替</h3><p>全员出牌或全员不出牌时亮出余牌，比两队各自最大牌面点数，较高队额外得 1 分，同点无加分。顺时针补至 2 张，下轮换色。无法补足时全桌停止补牌，比较两队总分。可设置轮数上限防止持续不扣牌。</p>${policyHelp}<p>交换身份只改变红黑阵营，队友始终不变。余牌反思仍使用原始牌点。</p>`};
MODES.referee={...model,title:'誉谤谋争',tagline:'两副牌分攻守与裁判，逐色争半分',min:3,max:3,seats:3,rounds:14,
 options:'<label>首席身份<select name="seat"><option value="attack">红方先攻</option><option value="judge">裁判</option></select></label>'+policyOptions,
 help:`<p>两名攻守共用一副牌，裁判独用另一副。各摸 4 张。攻守暗置 1–2 张，按基础均点与翻王规则计分。下一轮攻守互换，裁判固定。</p><h3>裁定牌</h3><p>裁判有两色就各扣一张，只有一色时扣一张，缺色按 0。裁判牌不参与议事均点和翻王。分别看当轮攻守各自扣牌中己色的点数总和，若不高于对应裁定值，或其扣置的任意牌与该值同点，裁判得 0.5 分。每轮最多 1 分。先补攻守，后补裁判。补牌不足或到限轮，三方比较总分。</p>${policyHelp}<p>裁判也参与宣告、调节和公开统计。传牌、混洗和交换身份仅限攻守。裁判始终用原始牌色与牌面点数独立裁定。</p>`};
function deal(s){s.h=[s.pile.splice(0,4),s.pile.splice(0,4)];s.turn=0;s.phase='blind';s.chosen=[[],[]];s.k=0;s.j=null;s.speech='直觉先说了什么？'}
const journal=s=>[s.topic,`红 · ${s.stands[0]} ／ 黑 · ${s.stands[1]}`,...s.entries.map((x,i)=>`第 ${i+1} 轮　${x.result}\n${x.text||'（未记录）'}`)].join('\n\n');
function endMirror(s){finish(s,'把问题还给自己',`记录了 ${s.entries.length} 轮。没有最终胜负，选择权在你。`)}
function mirrorAct(s,a,v){if(a==='download'&&typeof document!=='undefined'){downloadText('对议牌-反思手记.txt',journal(s));return}if(s.over)return;
 if(s.phase==='blind'&&a==='draw'){const n=+v||rnd(2)+1;s.chosen[s.k]=shuffle(s.h[s.k].slice()).slice(0,n);if(!s.k){s.k=1;return}const j=s.j=judge(s.chosen.flat(),s.cfg.opt.flip!=='off');[0,1].forEach(k=>{if(k===j.w||j.w<0)s.score[k]++});s.phase='write';s.result=`红 ${j.r} · 黑 ${j.b}　${j.w<0?'相持':s.stands[j.w]}${j.rev?'（王翻转）':''}`;note(s,s.result);s.draft='';sound('flip');return}
 if(s.phase==='write'&&(a==='next'||a==='stop')){s.entries.push({result:s.result,text:typeof document==='undefined'?'':document.querySelector('#reflection')?.value??s.draft});if(a==='stop'||s.pile.length<8||s.r>=s.cfg.rounds)return endMirror(s);s.r++;deal(s)}}
function mirrorView(s){return `<div class="stack panel"><h2>${esc(s.topic)}</h2><div class="scores pair">${s.stands.map((t,k)=>`<div class="score ${s.phase==='blind'&&s.k===k?'on':''}"><b class="${k?'black':'red'}">${esc(t)} · ${s.score[k]}</b>${cards(s.j?s.chosen[k]:Array(s.chosen[k].length||4).fill(null))}</div>`).join('')}</div>${s.over?`<label>反思手记 · 可选中文字复制<textarea rows="9" readonly>${esc(journal(s))}</textarea></label>${btn('导出手记','download','','primary')}`:s.phase==='blind'?`<p>为${s.k?'黑':'红'}方盲扣，牌位随机。本轮结束后两手全部弃置。</p><div class="row">${btn('1 张','draw',1)}${btn('随机张数','draw',0,'primary')}${btn('2 张','draw',2)}</div>`:`${judged(s.j)}<p>看到这个结果时，你更认同哪一边？</p><textarea id="reflection" rows="4" maxlength="1500" placeholder="写一点想法，也可留空">${esc(s.draft)}</textarea><div class="row">${btn('记录并结束','stop')}${btn(s.pile.length<8||s.r>=s.cfg.rounds?'收好手记':'记录并重抽','next','','primary')}</div>`}<small>仅供思考和表达，不作心理评估或治疗。</small></div>`}
MODES.mirror={title:'自我重演',tagline:'设定两种立场，盲扣并留下反思手记',min:1,max:1,seats:1,rounds:6,options:`<label class="wide">本局问题<input name="topic" maxlength="80" placeholder="我愿意试一次新的选择吗？"></label><label>红方立场<input name="left" maxlength="24" placeholder="愿意"></label><label>黑方立场<input name="right" maxlength="24" placeholder="再想一想"></label><label>王牌翻转<select name="flip"><option value="on">开启</option><option value="off">关闭</option></select></label>`,init(s){s.topic=s.cfg.opt.topic||'我愿意试一次新的选择吗？';s.stands=[s.cfg.opt.left||'愿意',s.cfg.opt.right||'再想一想'];s.score=[0,0];s.entries=[];s.pile=deck();deal(s)},act:mirrorAct,view:mirrorView,bot:s=>mirrorAct(s,s.phase==='write'?'next':'draw','0'),help:'<p>设定问题和两种立场。每边 4 张暗牌，分别盲扣 1–2 张。按基础均点计分，可关闭王的翻转。每轮结束后两手全部弃置，红方先重抽，54 张最多 6 轮。随时可以在记录时结束。</p><p>结果供反思，不宣布最终胜负。若本机允许存储，手记会与当前存档一起保存在浏览器中。请在另开一局前导出或复制，使用共用设备时可从大厅清除存档。</p>'};
})();
