// 倾心夜，两副实体牌分开洗。相同牌面可同时出现在一只手中，所有操作都按位置执行。
(()=>{
'use strict';
const seats=[0,1], faceNames=['红','黑'];
const questions=[
  '你最近一次笑到停不下来，是为了什么？',
  '假如明天整天都空着，你想和我去哪儿？',
  '有哪件我做过的小事，你到现在还记得？',
  '最近有什么小小的好消息，想让我也知道？',
  '如果要给今晚选一首歌，你会挑哪首？',
  '你小时候以为长大后会过怎样的一天？',
  '有什么事是你很想试试、还没找到伴的？',
  '你觉得我们俩在哪件事上特别有默契？',
  '如果要给一年后的我们留句话，你会写什么？',
  '上次觉得被人好好照顾，是什么时候？',
  '你有一处舍不得告诉别人的好风景吗？',
  '下次见面，你想带来哪一样好吃的？'
];
// 私人问句只存在当前页面，绝不进入自动存档、备份或牌局日志。
const custom=new WeakMap();
const blind=s=>s.cfg.opt.sea==='hidden';
const keeps=s=>s.cfg.opt.returned!=='free';
const name=(s,i)=>s.viewer==null?who(s,i):s.viewer===i?'你':'对方';
const color=(s,i)=>i===s.red?'红':'黑';
const asIndex=(v,limit)=>/^(0|[1-9]\d*)$/.test(String(v))&&Number(v)<limit?Number(v):-1;
const maxPick=(s,i)=>Math.min(2,s.h[i].length);
const legalSwap=s=>Math.min(maxPick(s,s.turn),s.sealed.filter(x=>!x).length);
function go(s,phase,turn){
  s.phase=phase;s.turn=turn;s.sel=[];s.picks=[];
  s.speech=({
    look:'挑一句你真想问的，或者，就从安静地看牌开始。',
    meet:'今晚不赶时间，先聊完这句话。',
    exchange:blind(s)?'看不清海底也没关系。选好后，我会把牌重新洗匀。':'交换之前，想好哪张牌是下轮也舍不得放手的。',
    commit:'红黑都能出。等两个人都扣好，我们再一起翻开。',
    result:'这一手翻开了。下轮，我们换个颜色再来。'
  })[phase]||'';

}
function begin(s){
  s.red=(s.r-1)%2;s.j=null;s.cover=[[],[]];s.lock=[[],[]];
  s.prompts=[(s.r*2-2)%questions.length,(s.r*2-1)%questions.length];
  custom.delete(s);go(s,'look',s.red);
}
function init(s){
  s.cfg.n=2;s.r=1;s.red=0;s.score=[0,0];s.h=[[],[]];s.bin=[];
  s.sea=Array.from({length:54},(_,i)=>i);
  s.sealed=Array(54).fill(false);
  if(blind(s))shuffle(s.sea);
  s.pile=deck();
  for(let j=0;j<4;j++)for(const i of seats)s.h[i].push(s.pile.pop());
  begin(s);
}
// 先按两人合出的牌分色求均点，再按王的总数交换两色点数。单色特殊判定优先。
function settle(cardsInPlay){
  const base=judge(cardsInPlay,false);
  const mono=!base.nr||!base.nb;
  const swap=base.j%2===1;
  const [r,b]=swap?[base.b,base.r]:[base.r,base.b];
  const w=mono?(base.nr?1:0):(r===b?-1:r>b?0:1);
  return {nr:base.nr,nb:base.nb,sr:base.sr,sb:base.sb,rawR:base.r,rawB:base.b,r,b,j:base.j,swap,mono,w};
}
function finishMatch(s,why){
  if(s.over)return;
  const [a,b]=s.score;
  s.winner=a===b?-1:a>b?0:1;
  go(s,'done',-1);custom.delete(s);
  finish(s,s.winner===-1?'今夜平分秋色':name(s,s.winner)+'赢下倾心夜',why+'　·　总分 '+a+' ∶ '+b);
}
function reveal(s){
  for(const i of seats){
    const chosen=s.lock[i];
    s.cover[i]=chosen.map(k=>s.h[i][k]);
    s.h[i]=s.h[i].filter((_,k)=>!chosen.includes(k));
  }
  s.lock=[[],[]];
  s.j=settle(s.cover.flat());
  const j=s.j,win=j.w<0?-1:j.w===0?s.red:1-s.red;
  for(const i of seats)if(win<0||i===win)s.score[i]++;
  const brief=j.mono?'全为'+(j.nr?'红':'黑')+'牌，异色得分':`红 ${j.r} · 黑 ${j.b}${j.j?'（王 × '+j.j+'，已交换）':''}`;
  note(s,`${name(s,s.red)}执红。${s.cover.map(h=>h.map(face).join(' ')).join(' ／ ')}。${brief}。${win<0?'同点，各得一分':name(s,win)+'得一分'}。`);
  // 本轮红方先补，双方轮流补一张。牌堆摸空时，只要双方仍有手牌就继续。
  const order=[s.red,1-s.red];
  while(s.pile.length&&s.h.some(h=>h.length<4)){
    for(const i of order)if(s.h[i].length<4&&s.pile.length)s.h[i].push(s.pile.pop());
  }
  if(s.h.some(h=>h.length===0))return finishMatch(s,'有一席已无牌可出');
  if(s.cfg.rounds&&s.r>=s.cfg.rounds)return finishMatch(s,'已打完约定的轮数');
  go(s,'result',-1);
}
function mixSea(s){
  const order=shuffle(s.sea.map((_,i)=>i));
  s.sea=order.map(i=>s.sea[i]);s.sealed=order.map(i=>s.sealed[i]);
}
function exchange(s,slots,targets){
  const i=s.turn;
  if(slots.length!==targets.length||slots.length>2)return;
  for(let n=0;n<slots.length;n++){
    const from=slots[n],to=targets[n];
    [s.h[i][from],s.sea[to]]=[s.sea[to],s.h[i][from]];
    s.sealed[to]=keeps(s);
  }
  if(blind(s))mixSea(s);
  if(i===s.red)go(s,'exchange',1-s.red);
  else go(s,'commit',s.red);
}
function toggle(list,index,limit){
  if(index<0)return;
  const k=list.indexOf(index);
  if(k>=0)list.splice(k,1);
  else if(list.length<limit)list.push(index);
  else say('本次最多选 '+limit+' 张，点已选的牌可取消。');
}
function act(s,a,v=''){
  if(s.over)return;
  const i=s.turn;
  if(s.phase==='result'){
    if(a!=='next')return;
    s.bin.push(...s.cover.flat());s.r++;begin(s);return;
  }
  if(s.phase==='meet'){
    if(a!=='next')return;
    custom.delete(s);go(s,'exchange',s.red);return;
  }
  if(i!==0&&i!==1)return;
  if(s.phase==='look'){
    if(a==='prompt'){
      s.prompts[i]=(s.prompts[i]+1)%questions.length;
      if(s.prompts[i]===s.prompts[1-i])s.prompts[i]=(s.prompts[i]+1)%questions.length;
      return;
    }
    if(!['ask','passQuestion'].includes(a))return;
    if(a==='passQuestion')s.prompts[i]=-1;
    else if(!s.cfg.online&&i<s.cfg.humans&&typeof document!=='undefined'){
      const text=document.getElementById('heart-question')?.value?.trim().slice(0,90);
      if(text){
        const q=custom.get(s)||['',''];q[i]=text;custom.set(s,q);
        s.prompts[i]=-2;
      }
    }
    if(i===s.red)go(s,'look',1-s.red);
    else go(s,'meet',-1);
    return;
  }
  if(s.phase==='exchange'){
    const lim=legalSwap(s);
    if(a==='select')return toggle(s.sel,asIndex(v,s.h[i].length),lim);
    if(a==='pickSea'){
      const k=asIndex(v,54);
      if(k>=0&&!s.sealed[k])toggle(s.picks,k,lim);
      return;
    }
    if(a==='passSwap')return exchange(s,[],[]);
    if(a==='swap'&&s.sel.length&&s.sel.length===s.picks.length&&s.sel.length<=lim){
      exchange(s,s.sel,s.picks);
    }
    return;
  }
  if(s.phase==='commit'){
    if(a==='select')return toggle(s.sel,asIndex(v,s.h[i].length),maxPick(s,i));
    if(a!=='pledge'||!s.sel.length||s.sel.length>maxPick(s,i))return;
    s.lock[i]=s.sel.slice();
    if(i===s.red)go(s,'commit',1-s.red);
    else reveal(s);
  }
}

// 每次只把本席手牌和明牌海传给决策。暗海选槽不查看牌面，扣牌按固定样本估计。
function possible(hand){
  const choices=[];
  for(let i=0;i<hand.length;i++){
    choices.push([i]);
    for(let k=i+1;k<hand.length;k++)choices.push([i,k]);
  }
  return choices;
}
const sample=[[0],[25],[26],[51],[5],[35],[7,38],[15,29],[52],[53],[21,35],[18,4],[34,48],[25,51],[52,53],[10,53]];
function chooseCommit(hand,isRed,level){
  const all=possible(hand);
  if(!level)return pick(all);
  const group=level===1?sample.slice(0,8):sample;
  const rating=idxs=>{
    const own=idxs.map(i=>hand[i]);
    let value=0;
    for(const opp of group){
      const winner=settle(own.concat(opp)).w;
      value+=winner===-1 ? .46 : (winner===0)===isRed ? 1 : 0;
    }
    return value-idxs.length*.08;
  };
  return all.map(idx=>({idx,value:rating(idx)})).sort((a,b)=>b.value-a.value)[0].idx;
}
function decideExchange(hand,open,available,isRed,level){
  const n=Math.min(2,hand.length,available.length);
  if(!n)return [[],[]];
  if(!level||!open){
    const count=rnd(n+1);
    return [shuffle(hand.map((_,k)=>k)).slice(0,count),shuffle(available).slice(0,count)];
  }
  const weight=c=>c>=52?(level===2?10:4):red(c)===isRed?val(c):14-val(c);
  const give=hand.map((_,i)=>i).sort((a,b)=>weight(hand[a])-weight(hand[b]));
  const take=available.sort((a,b)=>weight(open[b])-weight(open[a]));
  let count=0;
  while(count<n&&weight(open[take[count]])>weight(hand[give[count]])+(level===1?2:0))count++;
  return [give.slice(0,count),take.slice(0,count)];
}
function bot(s){
  const i=s.turn;
  if(s.over||i<0)return;
  if(s.phase==='look')return act(s,'ask');
  if(s.phase==='exchange'){
    const available=s.sealed.map((closed,k)=>closed?-1:k).filter(k=>k>=0);
    const [give,take]=decideExchange(s.h[i],blind(s)?null:s.sea,available,i===s.red,s.cfg.level);
    return exchange(s,give,take);
  }
  if(s.phase==='commit'){
    s.sel=chooseCommit(s.h[i],i===s.red,s.cfg.level);act(s,'pledge');
  }
}
function valid(s){
  const pair=a=>Array.isArray(a)&&a.length===2;
  const idx=(a,n,hi=2)=>Array.isArray(a)&&a.length<=hi&&new Set(a).size===a.length&&a.every(k=>Number.isInteger(k)&&k>=0&&k<n);
  if(s.cfg.n!==2||s.red!==(s.r-1)%2||s.r>27||s.cfg.rounds&&s.r>s.cfg.rounds)return false;
  if(![undefined,'open','hidden'].includes(s.cfg.opt.sea)||![undefined,'keep','free'].includes(s.cfg.opt.returned))return false;
  if(!pair(s.h)||!pair(s.cover)||!pair(s.lock)||!pair(s.prompts)||!pair(s.score))return false;
  if(!s.score.every(k=>Number.isInteger(k)&&k>=0&&k<=s.r))return false;
  if(!s.h.every(h=>Array.isArray(h)&&h.length<=4)||!s.cover.every(h=>Array.isArray(h)&&h.length<=2))return false;
  if(!Array.isArray(s.sea)||s.sea.length!==54||!Array.isArray(s.sealed)||s.sealed.length!==54||!s.sealed.every(x=>typeof x==='boolean'))return false;
  if(!s.prompts.every(x=>Number.isInteger(x)&&x>=-2&&x<questions.length))return false;
  const count=Array(54).fill(0);
  for(const c of [...s.sea,...s.h.flat(),...s.pile,...s.bin,...s.cover.flat()]){
    if(!Number.isInteger(c)||c<0||c>=54||++count[c]>2)return false;
  }
  if(count.some(n=>n!==2)||s.h.flat().length+s.bin.length+s.pile.length+s.cover.flat().length!==54)return false;
  if(!['look','meet','exchange','commit','result','done'].includes(s.phase))return false;
  const visible=['result','done'].includes(s.phase);
  if(!!s.over!==(s.phase==='done')||(!s.over&&s.h.some(h=>!h.length)))return false;
  if(!s.over&&s.pile.length&&s.h.some(h=>h.length!==4))return false;
  if((s.phase==='meet'||visible)!==(s.turn===-1))return false;
  const needsLock=s.phase==='commit'&&s.turn!==s.red;
  if(!s.lock.every((a,i)=>idx(a,s.h[i].length)&&!!a.length===(needsLock&&i===s.red)))return false;
  if(!idx(s.sel,s.turn<0?0:s.h[s.turn].length)||!idx(s.picks,54)||s.picks.some(k=>s.sealed[k]))return false;
  if(s.phase!=='exchange'&&s.picks.length||!['exchange','commit'].includes(s.phase)&&s.sel.length)return false;
  if(s.phase==='exchange'&&Math.max(s.sel.length,s.picks.length)>legalSwap(s))return false;
  const used=s.sealed.filter(Boolean).length;
  if(used>(s.r-1)*4+(['look','meet'].includes(s.phase)?0:s.phase==='exchange'?(s.turn===s.red?0:2):4))return false;
  if(!keeps(s)&&used)return false;
  if(s.phase==='look'&&s.prompts[s.turn]<0)return false;
  const played=s.r-(visible?0:1);
  if(s.score[0]+s.score[1]<played||s.score.some(n=>n>played))return false;
  if(s.bin.length<(s.r-1)*2||s.bin.length>(s.r-1)*4)return false;
  if(visible){
    if(!s.cover.every(h=>h.length>0)||!s.j)return false;
    const expected=settle(s.cover.flat());
    if(!Object.keys(expected).every(k=>expected[k]===s.j[k]))return false;
  }else if(s.j!==null||s.cover.some(h=>h.length))return false;
  const ended=s.h.some(h=>!h.length)||Boolean(visible&&s.cfg.rounds&&s.r>=s.cfg.rounds);
  if(ended!==!!s.over)return false;
  if(s.over&&s.winner!==(s.score[0]===s.score[1]?-1:s.score[0]>s.score[1]?0:1))return false;
  return true;
}
function head(s){
  const phase=['look','meet','exchange','commit','result','done'].indexOf(s.phase);
  return `<div class="heart-board">
    <div class="heart-score">${seats.map(i=>`<div class="heart-side ${i===s.red?'carmine':'midnight'}"><b>${i===s.red?'♥':'♠'} ${color(s,i)}方</b><span>${name(s,i)}</span><strong>${s.score[i]}</strong></div>`).join('')}</div>
    <div class="heart-bar"><span>${blind(s)?'暗海':'明海'}　·　牌堆 ${s.pile.length}</span><span class="heart-path">${['看牌','问答','换牌','暗扣','亮牌'].map((t,k)=>`<i ${Math.min(phase,4)===k?'aria-current="step"':''}>${t}</i>`).join('')}</span></div>
  </div>`;
}
function hand(s,use=true){
  const i=s.turn;
  return `<div class="heart-hand hand" aria-label="本席手牌">${s.h[i].map((c,k)=>pc(c,use?'select':'',k,s.sel.includes(k))).join('')}</div>`;
}
function look(s){
  const i=s.turn;
  return `<div class="heart-box heart-look">
    <h3>${name(s,i)} · 执${color(s,i)}，请看你的手牌</h3>
    ${hand(s,false)}
    <div class="heart-letter">
      <div class="heart-line"><b>想问对方什么？</b>${btn('换个问题','prompt','','quiet small')}</div>
      <p class="heart-prompt">${questions[s.prompts[i]]}</p>
      <input type="text" autocomplete="off" id="heart-question" maxlength="90" placeholder="自拟问题，留空用上句" aria-label="自拟问题">
      <small>${s.viewer==null?'自拟问题只在这一轮展示，不写入日志或存档。':'自拟问题只在本轮展示，可在下一步回复对方。'}${s.cfg.humans===1?'单人局由角色出题，你可以在心里作答。':''}</small>
    </div>
    <div class="heart-buttons">${btn('跳过提问','passQuestion','','quiet')}${btn('收起手牌，留个问题','ask','','primary')}</div>
  </div>`;
}
function meet(s){
  const question=i=>s.prompts[i]===-2?(custom.get(s)?.[i]||'上次写的问题已清除，可以当面再问一次。'):s.prompts[i]===-1?'这次，我想听你说。':questions[s.prompts[i]];
  return `<div class="heart-box heart-meet">
    <div class="heart-seal" aria-hidden="true">♡</div><h3>手牌已收起，一起看这页吧</h3>
    ${[s.red,1-s.red].map(i=>`<div class="heart-letter"><b>${name(s,i)} · ${color(s,i)}方</b><p>${esc(question(i))}</p></div>`).join('')}
    ${blind(s)?'':`<details class="sea-preview"><summary>一起看看本轮的情感海 · 54 张</summary>${spread(s.sea,s.sealed)}</details>`}
    <p>${s.cfg.humans===2?'可以当面聊一聊，也可以跳过。接下来黑方请移开视线。':'想好答案，就开始这轮换牌。'}</p>
    <div class="heart-buttons">${btn('去情感海 · 红方先换','next','','primary')}</div></div>`;
}
// 公共牌海的只读视图。暗海从不把真实牌面放进可见区或无障碍标签。
function spread(sea,sealed=[]){
  return `<div class="sea-preview-grid">${sea.map((c,k)=>`<span class="${red(c)?'rose':'blue'}${sealed[k]?' kept':''}">${face(c)}</span>`).join('')}</div>`;
}
function swapping(s){
  const i=s.turn,lim=legalSwap(s),valid=s.sel.length&&s.sel.length===s.picks.length;
  const sea=s.sea.map((c,k)=>{
    const used=s.sealed[k],chosen=s.picks.includes(k),hidden=blind(s);
    const label=hidden?'第 '+(k+1)+' 张暗牌':face(c);
    const display=hidden?'✦':c>=52?rank(c):`<em>${suit(c)}</em>${rank(c)}`;
    return `<button type="button" class="sea-card ${hidden?'veiled':red(c)?'rose':'blue'}${chosen?' picked':''}" data-a="pickSea" data-v="${k}" aria-label="${label}${used?'，已留海':''}" aria-pressed="${chosen}" ${used?'disabled':''}>${display}</button>`;
  }).join('');
  return `<div class="heart-box heart-exchange">
    <div class="heart-line"><h3>${name(s,i)} · 执${color(s,i)}换牌</h3><span>手牌 ${s.sel.length}　海牌 ${s.picks.length}</span></div>
    <p class="heart-tip">${lim?'在手牌和海里各选同样多的牌，最多 '+lim+' 张。也可不换。':'海中已无可换的牌，点「不换」继续。'}</p>
    ${hand(s)}
    <div class="heart-line heart-water"><b>情感海 · ${blind(s)?'暗抽并洗牌':'明牌挑选'}</b><small>可选 ${s.sealed.filter(c=>!c).length} / 54</small></div>
    <div class="heart-sea ${blind(s)?'fog':''}" role="group" aria-label="情感海，54 张">${sea}</div>
    <small>${keeps(s)?'带斜纹的牌留在海里，整局不能取回。':'放回海里的牌可以再次被选走。'}${blind(s)?'每席换完都会重洗。':''}</small>
    <div class="heart-buttons">${btn('不换','passSwap','','quiet')}${btn(valid?'确认换 '+s.sel.length+' 张':'确认换牌','swap','','primary',!valid)}</div>
  </div>`;
}
function pledge(s){
  const i=s.turn;
  return `<div class="heart-box heart-pledge">
    <h3>${name(s,i)} · 执${color(s,i)}暗扣</h3><p class="heart-tip">选 ${s.h[i].length===1?'最后一张':'一张或两张'}。两边全部扣好后一起亮牌。</p>
    ${hand(s)}<div class="heart-letter"><b>留意同色牌</b><p>如果大家合在一起只出了一种颜色，另一方就能得分。混色时，奇数张王会交换红黑均点。</p></div>
    <div class="heart-buttons">${btn(s.sel.length?'暗扣 '+s.sel.length+' 张':'选牌后暗扣','pledge','','primary',!s.sel.length)}</div>
  </div>`;
}
function result(s){
  const j=s.j;
  const winner=j.w<0?'同点 · 双方各得 1 分':name(s,j.w===0?s.red:1-s.red)+'（'+faceNames[j.w]+'方）得 1 分';
  const reason=j.mono?`全部是${j.nr?'红':'黑'}牌，按单色规则，另一方得分。`:j.j?`王共 ${j.j} 张，交换 ${j.j} 次后，红 ${j.r} · 黑 ${j.b}。`:'没有王牌，直接比较均点。';
  const calc=(n,t,value)=>n?`⌈${t} ÷ ${n}⌉ = ${value}`:'无牌';
  return `<div class="heart-box heart-reveal">
    <h3>${winner}</h3>
    <div class="heart-reveal-pair">${seats.map(i=>`<div><b>${name(s,i)} · 执${color(s,i)}</b>${cards(s.cover[i])}</div>`).join('')}</div>
    <div class="heart-calc"><div><b>♥ 红</b> ${calc(j.nr,j.sr,j.rawR)}</div><div><b>♠ 黑</b> ${calc(j.nb,j.sb,j.rawB)}</div></div>
    <p class="heart-reason">${reason}</p>
    ${s.over?'':`<small>${s.pile.length?'已从本轮红方开始轮流补牌。':'牌堆已空，双方用余牌继续。'}下轮 ${name(s,1-s.red)} 执红。</small><div class="heart-buttons">${btn('交换红黑 · 下一轮','next','','primary')}</div>`}
  </div>`;
}
function view(s){
  const body={look,meet,exchange:swapping,commit:pledge,result,done:result}[s.phase];
  return `<section class="heart-game">${head(s)}${body(s)}</section>`;
}
MODES.heart={
  title:'倾心夜',tagline:'问一句心事，去情感海换一张牌。',min:2,max:2,seats:2,rounds:0,humans:2,
  preparation:`<details class="sea-preview" id="heart-spread" open><summary>摊开第一副牌 · 情感海 54 张</summary>
    ${spread(Array.from({length:54},(_,i)=>i))}<small>第二副牌洗好后，红黑双方轮流各摸四张。</small></details>`,
  options:`<label><span>轮数上限</span><input name="rounds" type="number" required min="0" max="99" value="0"><small>0 表示打到一方无牌可出</small></label>
    <label><span>情感海</span><select name="sea"><option value="open">明海 · 看牌挑选</option><option value="hidden">暗海 · 抽取后重洗</option></select></label>
    <label><span>放回海里的牌</span><select name="returned"><option value="keep">留到终局，不再取走</option><option value="free">留在海中，允许再选</option></select></label>`,
  help:'<p>两副牌各 54 张，一副摊开为情感海，另一副洗作牌堆。换牌与扣牌都由红方先手。仅一种颜色时另一色得分，混色比较向上取整的均点，每有一张王交换一次点数。同点各得一分。</p>',
  init,act,bot,view,valid,settle,questions:Object.freeze(questions),head,spread
};
})();
