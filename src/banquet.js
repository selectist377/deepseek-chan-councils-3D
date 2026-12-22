(()=>{
'use strict';
const seats=[0,1],phaseNames={exchange:'朝向对席 · 互抽一张',blind:'洗乱之后 · 盲扣两张',adjust:'查看余牌 · 秘密调整',result:'荒宴揭牌',done:'本局终了'};
const help=`<h3>荒宴记 · 双人盲议</h3><p>共用一副 54 张扑克牌。两席从牌堆顶轮流暗摸，直到各有 4 张；此时不能查看自己的牌。每轮先把整手牌面朝向对席，各自看对方手牌并抽取其中一张。双方选好后同时交换所选牌，再分别洗乱手牌。</p><h3>盲扣与余牌</h3><p>洗乱后，只能看见牌背。各自秘密扣置恰好 2 张，然后才查看自己的余牌。每席选择一次：保持；用 1 张明余牌与 1 张暗扣牌互换；或收回 1 张暗扣牌。暗扣牌不能翻看，换回或收回的牌本轮也不再查看。双方都完成调整后，才一起公开最终的 1–2 张扣牌。</p><h3>纯净议事裁定</h3><p>第一轮 1 号席执红，往后每轮交换红黑阵营。两席的扣牌合在一起，红桃、方块与大王归红；黑桃、梅花与小王归黑。A=1，J=11，Q=12，K=13，两王=0。分别将全场各色点数总和除以该色张数，并向上取整。均点较高的颜色获胜；只有一种颜色时该色先获胜。若公开牌中的王为奇数张，再翻转胜负；均点平局不翻转。获胜阵营的席位得 1 议点，平局双方各得 1 议点。</p><h3>轮末与终局</h3><p>本轮公开的扣牌进入弃牌堆；其余手牌保留，并按席位依次从牌堆补至 4 张。下轮开始又将全手牌朝向对席，不能继续查看自己的牌。牌堆在轮末补牌后耗尽、达到指定轮数，或任一席开始新一轮时不足 2 张，立即按总议点结算；同分为平局。默认 8 轮，人数固定为 2。</p><h3>原稿未明处的最小约定</h3><p>互抽按交换前的手牌同时执行，避免先后顺序改变可抽牌；洗牌会消除原牌位。更换按一换一回手处理，拿走按收回手牌处理，都不弃掉取回牌。调整结果及扣牌数量在双方完成前保密。补牌与普通纯净议事一致按席位补齐，初始发牌则依原稿轮流进行。没有牌色按单色规则处理，王牌翻转、轮换阵营与平局得分沿用纯净议事。轮数达到上限的这一轮仍完成轮末补牌；不重洗弃牌。</p>`;
function resetChoice(s){s.sel=[];s.handSel=-1;s.slotSel=-1}
function go(s,phase,turn){s.phase=phase;s.turn=turn;resetChoice(s)}
function report(s,text){s.lines.push(text);note(s,text)}
function refill(s){for(const i of seats)while(s.h[i].length<4&&s.pile.length)s.h[i].push(s.pile.pop())}
function end(s,why='提前结算'){
 if(s.over)return;
 const delta=s.score[0]-s.score[1];s.winner=delta>0?0:delta<0?1:-1;
 go(s,'done',-1);
 finish(s,s.winner<0?'荒宴散席 · 平分秋色':who(s,s.winner)+'赢得荒宴',`${why}　议点 ${s.score.join(' ∶ ')}`);
}
function begin(s){
 if(s.h.some(h=>h.length<2))return end(s,'有席位手牌不足两张');
 if(!s.pile.length)return end(s,'牌堆耗尽');
 s.red=(s.r-1)%2;s.cover=[[],[]];s.taken=[-1,-1];s.sizes=s.h.map(h=>h.length);s.revealed=false;s.j=null;s.w=-1;s.lines=[];
 go(s,'exchange',0);
}
function init(s){
 s.cfg.n=2;s.r=1;s.h=[[],[]];s.cover=[[],[]];s.pile=deck();s.bin=[];s.score=[0,0];s.lines=[];s.revealed=false;s.red=0;
 for(let n=0;n<4;n++)for(const i of seats)if(s.pile.length)s.h[i].push(s.pile.pop());
 begin(s);
}
function index(v,n){return /^(0|[1-9]\d*)$/.test(String(v))&&Number(v)<n?Number(v):-1}
function reveal(s){
 s.revealed=true;s.j=judge(s.cover.flat());s.w=s.j.w<0?-1:s.j.w===0?s.red:1-s.red;
 if(s.w<0){s.score[0]++;s.score[1]++}else s.score[s.w]++;
 report(s,`揭示扣牌　${s.cover.map(cs=>cs.map(face).join(' ')).join(' ／ ')}　红 ${s.j.r} · 黑 ${s.j.b}${s.j.rev?' · 王牌翻转':''}　${s.w<0?'平局，双方各得 1 议点':who(s,s.w)+'得 1 议点'}`);
 go(s,'result',-1);
}
function next(s){
 for(const i of seats)s.bin.push(...s.cover[i].splice(0));
 s.revealed=false;refill(s);
 if(s.r>=s.cfg.rounds)return end(s,'达到指定轮数');
 if(!s.pile.length)return end(s,'牌堆耗尽');
 if(s.h.some(h=>h.length<2))return end(s,'有席位手牌不足两张');
 s.r++;begin(s);
}
function act(s,a,v=''){
 if(s.over)return;
 const i=s.turn,p=s.phase;
 if(p==='result'){if(a==='next')next(s);return}
 if(i!==0&&i!==1)return;
 const o=1-i;
 if(p==='exchange'){
  if(a!=='take')return;
  const k=index(v,s.h[o].length);if(k<0)return;
  s.taken[i]=k;
  if(i===0){go(s,'exchange',1);return}
  const a0=s.h[0][s.taken[1]],a1=s.h[1][s.taken[0]];
  s.h[0][s.taken[1]]=a1;s.h[1][s.taken[0]]=a0;
  s.h.forEach(shuffle);s.taken=[-1,-1];go(s,'blind',0);return;
 }
 if(p==='blind'){
  if(a==='select'){
   const k=index(v,s.h[i].length);if(k<0)return;
   const at=s.sel.indexOf(k);
   if(at>=0)s.sel.splice(at,1);else if(s.sel.length<2)s.sel.push(k);
   return;
  }
  if(a==='clear'){s.sel=[];return}
  if(a!=='ok'||s.sel.length!==2)return;
  const chosen=new Set(s.sel);s.cover[i]=s.h[i].filter((_,k)=>chosen.has(k));s.h[i]=s.h[i].filter((_,k)=>!chosen.has(k));
  go(s,i===0?'blind':'adjust',i===0?1:0);return;
 }
 if(p==='adjust'){
  if(a==='hand'){const k=index(v,s.h[i].length);if(k>=0)s.handSel=s.handSel===k?-1:k;return}
  if(a==='slot'){const k=index(v,s.cover[i].length);if(k>=0)s.slotSel=s.slotSel===k?-1:k;return}
  if(a==='clear'){resetChoice(s);return}
  if(a==='replace'){
   if(s.handSel<0||s.handSel>=s.h[i].length||s.slotSel<0||s.slotSel>=s.cover[i].length)return;
   const old=s.cover[i][s.slotSel];s.cover[i][s.slotSel]=s.h[i][s.handSel];s.h[i][s.handSel]=old;
  }else if(a==='withdraw'){
   if(s.slotSel<0||s.slotSel>=s.cover[i].length||s.cover[i].length<2)return;
   s.h[i].push(s.cover[i].splice(s.slotSel,1)[0]);
  }else if(a!=='keep')return;
  if(i===0)go(s,'adjust',1);else reveal(s);
 }
}
// The same projection feeds the UI and the computer. No hidden card IDs, selections,
// opponent adjustment results, pile order or unexposed hand values enter a decision.
function visible(s){
 const i=s.turn,active=i===0||i===1,p=s.phase;
 const out={phase:p,turn:i,red:s.red,level:Math.max(0,Math.min(2,Number(s.cfg.level)||0)),round:s.r,score:s.score.slice(),pileCount:s.pile.length,public:s.revealed?s.cover.map(cs=>cs.slice()):null};
 if(!active)return out;
 out.ownCount=s.sizes[i];out.otherCount=s.sizes[1-i];
 if(p==='exchange')out.opponent=s.h[1-i].slice();
 if(p==='blind'){out.handCount=s.h[i].length;out.selected=s.sel.slice()}
 if(p==='adjust'){out.hand=s.h[i].slice();out.coverCount=s.cover[i].length;out.handSel=s.handSel;out.slotSel=s.slotSel}
 return out;
}
function strength(c,ownRed){return (red(c)===ownRed?val(c):13-val(c))+(c>=52?1:0)}
function bot(s){
 if(s.over)return;
 const ob=visible(s),i=ob.turn;
 if(i!==0&&i!==1)return;
 const ownRed=i===ob.red,doit=(a,v='')=>act(s,a,String(v));
 if(ob.phase==='exchange'){
  let k=rnd(ob.opponent.length);
  if(ob.level)for(let n=0;n<ob.opponent.length;n++)if(strength(ob.opponent[n],ownRed)>strength(ob.opponent[k],ownRed))k=n;
  return doit('take',k);
 }
 if(ob.phase==='blind'){
  if(ob.selected.length===2)return doit('ok');
  const choices=Array.from({length:ob.handCount},(_,k)=>k).filter(k=>!ob.selected.includes(k));
  return doit('select',pick(choices));
 }
 if(ob.phase==='adjust'){
  // Returned cards remain unseen. A known useful card can replace one random
  // face-down slot; blind withdrawals and untouched covers are random choices.
  if(ob.handSel>=0&&ob.slotSel>=0)return doit('replace');
  if(ob.slotSel>=0)return doit('withdraw');
  let h=-1;
  if(ob.level&&ob.hand.length){h=0;for(let n=1;n<ob.hand.length;n++)if(strength(ob.hand[n],ownRed)>strength(ob.hand[h],ownRed))h=n;if(strength(ob.hand[h],ownRed)<(ob.level===2?7:9))h=-1}
  if(ob.handSel>=0)return doit('slot',rnd(ob.coverCount));
  if(h>=0)return doit('hand',h);
  const choice=rnd(3);
  if(choice===0&&ob.hand.length)return doit('hand',rnd(ob.hand.length));
  if(choice===1)return doit('slot',rnd(ob.coverCount));
  return doit('keep');
 }
}
function plate(s,i){const r=i===s.red;return `<div class="score${s.turn===i?' on':''}"><div class="row">${seatPic(s,i)}<b>${esc(who(s,i))}</b><b class="${r?'red':'black'}">${r?'♥ 红':'♠ 黑'}</b><strong class="gold">${s.score[i]} 议点</strong></div></div>`}
function backs(n,a='',selected=[]){return `<div class="hand">${Array.from({length:n},(_,k)=>`<div>${pc(null,a,k,selected.includes(k))}<small class="hint">${k+1} 号牌背</small></div>`).join('')}</div>`}
function publicBoard(s){return s.revealed&&s.j?`<div class="banquet-reveal row">${seats.map(i=>`<div><p>${esc(who(s,i))} · ${s.cover[i].length} 张</p>${cards(s.cover[i])}</div>`).join('<span class="muted">✦</span>')}</div>${judged(s.j)}`:''}
function view(s){
 const ob=visible(s),p=s.phase,i=s.turn;let ui='';
 if(p==='exchange')ui=`<p class="hint">${esc(who(s,i))}，你的手牌朝向对席；只可查看对席整手牌。各选一张后同时交换，再洗乱。</p><h3>对席朝向你的手牌 · 选 1 张抽取</h3><div class="hand">${ob.opponent.map((c,k)=>pc(c,'take',k)).join('')}</div><p class="hint">自己的 ${ob.ownCount} 张 · 暂不可查看</p>${backs(ob.ownCount)}`;
 else if(p==='blind')ui=`<p class="hint">两手已各自洗乱。${esc(who(s,i))}，请只凭牌背位置扣置 2 张；现在不能查看任何牌面。</p>${backs(ob.handCount,'select',ob.selected)}<div class="row">${btn('清选','clear')}${btn('确认盲扣 · '+ob.selected.length+'/2','ok','','primary',ob.selected.length!==2)}</div>`;
 else if(p==='adjust')ui=`<p class="hint">${esc(who(s,i))}，现在只可查看自己的余牌。对席的选择保持保密。可以保持、用一张余牌更换一张暗扣牌，或收回一张暗扣牌。</p><h3>你的余牌</h3><div class="hand">${ob.hand.map((c,k)=>pc(c,'hand',k,ob.handSel===k)).join('')}</div><h3>你的暗扣牌 · 不可查看</h3>${backs(ob.coverCount,'slot',ob.slotSel<0?[]:[ob.slotSel])}<p class="hint">换回或收回的暗牌本轮不再查看，仍保留在手中。</p><div class="row">${btn('保持两张','keep','','primary')}${btn('更换一张','replace','','',ob.handSel<0||ob.slotSel<0)}${btn('收回一张','withdraw','','',ob.slotSel<0)}${btn('清选','clear','','small')}</div><p class="hint">对席的扣牌和余牌均不可查看。</p>`;
 else ui=publicBoard(s)+(s.over?`<p class="hint">${esc(s.over.detail)}</p>`:btn('结算补牌并继续 →','next','','primary'));
 return `<div class="banquet-stage stack" data-phase="${esc(p)}"><div class="scores pair">${seats.map(k=>plate(s,k)).join('')}</div><div class="panel stack"><p class="hint">双人 · 54 张 · 纯净均点　/　牌堆剩余 ${ob.pileCount} 张</p><h2>${phaseNames[p]||'荒宴记'}</h2>${ui}${s.lines.length?`<p class="hint">${s.lines.map(esc).join('<br>')}</p>`:''}</div></div>`;
}
addCSS('.banquet-stage .hand>div{display:grid;justify-items:center;gap:5px}.banquet-stage h3{font-size:15px;margin:6px 0}.banquet-stage .hand{gap:8px}.banquet-stage .pair{grid-template-columns:1fr 1fr}.banquet-stage .score .row{gap:7px}.banquet-stage .banquet-reveal{align-items:flex-start}@media(max-width:430px){.banquet-stage .score .row{font-size:12px}.banquet-stage .hand{gap:5px}.banquet-stage .hand>div>small{font-size:10px}}');
MODES.banquet={title:'荒宴记',tagline:'看得见对席的牌，猜不透自己扣下的荒宴',seats:2,min:2,max:2,rounds:8,help,options:'<p class="hint">固定双人，使用完整 54 张牌。每轮互抽、洗手、盲扣后才可看余牌调整；轮末补至 4 张。</p>',init,act,bot,view,end:s=>end(s)};
})();
