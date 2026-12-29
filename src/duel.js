(()=>{
'use strict';
const base={plain:['纯净议事','按原始花色与点数判定。'],court:['除尊','花牌 J、Q、K 全部变为同色的 0 点王牌。'],pass:['空覆','每席限 3 次，整轮不出牌。双方同时空覆各得 1 分且不补牌。'],snatch:['同夺','双方的牌同花色或同有效点数，弃掉全部余牌。若补不齐四张，交换总分并终局。'],die:['引骰','每席 3 次。第一掷奇红偶黑，第二掷奇为心或桃、偶为方或梅，第三掷乘二得点。占一张牌位。'],coin:['转币','每席 3 次。硬币占一张牌位，计入王牌数，不计入均点。'],binary:['求同','有效点数取原点数除以 2 的余数，仅剩 0 和 1。'],tide:['积变','最多 16 轮。每逢偶数轮切换全场牌色，点数改为（原点数＋轮数）除以 13 的余数，王仍为 0。']};
const extra={...TableVariants.rules,return:['回归','每 4 轮洗回弃牌，达到目标议点或轮数即结算。'],ask:['互问','每人可问一次，回答只限是或否，可以说谎。质疑即公开两手牌，猜对的提问者或被误解的回答者得 1 分，停止互问。'],show:['明察','开局和补牌后各公开至少一张本次入手后未曾明察的牌。公开全部得 1 分。'],link:['共链','红席每局可用 3 次。摊牌后公开牌堆顶牌，红席先行，各可弃 1 张同花色或同点牌，公开牌一并弃置。'],again:['连辩','双方扣牌后红席可追加一次对议，每人每局限 3 次。用剩余牌另扣 1–2 张，两次独立计分。'],invert:['反述','按选定的轮次奇偶和牌面奇偶，将对应点数改为负数。'],color:['调色','牌面与轮次奇偶不同时，红黑互换。'],browse:['共览','均点相同后明置牌堆，两人分别秘密挑选补牌。选中同牌则各得 1 分，弃掉该牌重选。补完重新洗牌。'],gift:['巧礼','每次比牌后，若你的均点 ≥ 当前轮数，或 ≤ 剩余手牌数，额外得 1 分。'],bet:['牌注','扣牌后再暗置 0–2 张余牌。胜者额外得到双方牌注总张数的分数，平局无额外分，牌注均弃置。'],invest:['增益投资','每次得分可放弃本次收益并投资一次。累计 2 次己色均点 +1，4 次胜分 +1，6 次后可两度从弃牌中选 1–2 张补手，8 次起若双方投资之和不超过轮数，直接胜出。']};
const policies=['底牌交易','临界宣告','换位思考','物极必反','局部微操','定向调节','互通有无','低位妥协','风云突变'];
const pdetail=['随机互换等量的 1–4 张牌。','双方公开一张最高或最低牌。','随机选两个不同的非零点数，交换其有效点数。','全场牌仅有一种颜色时再翻转一次胜负。','按奇偶分别加一或减一，王仍计 0。','弃置所有鬼牌、花牌或数字牌并等量补牌。','双方公开点数和、奇偶数、红黑数、花王数、大小数或最大极差。','向下取整，或改为较小均点胜。','交换阵营、混洗均分手牌，或临时加入一项扩展。'];
const section=o=>Object.values(o).map(([t,d])=>`<p><b class="gold">${t}</b>　${d}</p>`).join('');
const opts=(id)=>{
 const baseOpts=Object.entries(base).map(([k,[t,d]])=>`<option value="${k}" data-desc="${esc(d)}">${t}</option>`).join('');
 const policyOpts=`<option value="" data-desc="关闭执行方针，只按基础牌规与已勾选的扩展进行。">关闭</option><option value="random" data-desc="每轮随机启用九项执行方针中的一项。">每轮随机</option>`+policies.map((p,i)=>`<option value="${i}" data-desc="${esc(pdetail[i])}">固定 · ${p}</option>`).join('');
 const checks=Object.entries(extra).map(([k,[t,d]])=>`<label class="rule-card" title="${esc(d)}"><input type="checkbox" name="${k}" value="1" ${id!=='classic'&&k==='return'?'checked':''}><span><b>${t}</b><small>${esc(d)}</small></span></label>`).join('');
 return `<div class="rule-pair">
  <label class="rule-field"><span class="rule-label">基础牌规</span><select name="base">${baseOpts}</select><small class="rule-desc" id="base-desc"></small></label>
  <label class="rule-field"><span class="rule-label">执行方针</span><select name="policy">${policyOpts}</select><small class="rule-desc" id="policy-desc"></small></label>
 </div>
 <details class="rules-pick wide advanced"><summary><span>高级规则 · 扩展组合</span><small id="extra-summary">当前未启用</small></summary>
  <div class="preset-row">${btn('纯净入门','@preset','pure','small')}${btn('经典对议','@preset','classic','small')}${btn('热闹夜谈','@preset','rich','small')}</div>
  <div class="choices">${checks}</div>
  <div class="cond-grid">
   <label data-cond="return"><span>回归目标议点</span><input type="number" name="target" min="1" max="200" value="${id==='classic'?12:30}"></label>
   <label data-cond="invert"><span>反述生效轮次</span><select name="roundParity"><option value="1">奇数轮</option><option value="0">偶数轮</option></select></label>
   <label data-cond="invert"><span>反述生效牌面</span><select name="cardParity"><option value="1">奇数牌</option><option value="0">偶数牌</option></select></label>
  </div>
  ${id==='duel'?`<label class="trial-toggle"><input type="checkbox" name="trial" value="1"><span><b>潮汐试炼 · 三幕连战</b><small>每幕随机一种潮汐修正；守住一幕可从尚未拥有的恩赐里挑一项带入下一幕。信念跨幕保留，输了就止步。</small></span></label>`:''}
  <p class="hint">勾选即生效；相关数值只有在对应规则勾选后才出现。每一项的完整说明可在玩法手册中查看。</p>
 </details>`;
};
const intro=`<h3>开桌</h3><p>共用 54 张牌，各摸 4 张。你在第一轮执红，往后每轮互换阵营。各自暗置 1–2 张牌，一起翻开。红桃与方块为红，黑桃与梅花为黑。你可打出任意颜色，试试用对手颜色的小牌拉低对手均点。</p><h3>分色裁定</h3><p>把两家打出的牌合起来，分别求红黑平均点数并向上取整，较高方得 1 议点。同点各得 1。A 是 1，J、Q、K 是 11、12、13。大王红、小王黑，都按 0 点计。单色直接胜，奇数张王牌翻转胜负，平局不翻。例：红 8、红 9 对黑 8，红均点为 9，红胜。</p><p>双方补至 4 张。牌堆空且双方都补不足、到限轮或从菜单结束讨论时，议点较高者胜。可以关闭规则练习，也能叠加多项。</p>`;
const combat=`<h3>针锋相对</h3><p>各有 20 点信念。每次议事胜者可按己色均点施加语言伤害、恢复信念或维持临时盾。临时盾把下一轮每次所受伤害限制在盾值以内，限一轮，盾值越小越有利。平局无人行动。信念归零落败，若到达轮限则先比较信念，再比较议点。</p><p>补充约定：翻转后看胜者实际颜色，无牌或负均点按 0 处理。累积的知识储备可用于换牌。每次比牌后双方各加 1，最多 6。达到回归目标、投资胜出或同夺强制终局优先适用相关规则。</p>`;
const night=`<h3>终极追问 · 三幕考验</h3><p>每幕的首席轮流从三杯潮饮中选一杯，再决定自己留用或送给对席。杯中各有一份回甘、暗流和灵光，位置随机。花 1 点知识可试一杯。暗流会损失 4 点信念，回甘恢复 3 点，灵光增加 2 点知识。若猜中灵光，下一手可以换牌。</p><p>随后按针锋相对决斗。守住三幕即可完成终极追问，每过一幕可挑选一件纪念品，保留到终局。每幕重发牌，重置信念与次数，对席逐幕加强。平局也可通过本幕。</p>`;
const help=`<h3>项目牌规 · 七选一或纯净</h3>${section(base)}<h3>笔记扩展 · 可组合</h3>${section(extra)}<h3>执行方针</h3>${policies.map((x,i)=>`<p><b>${x}</b>　${pdetail[i]}</p>`).join('')}<h3>同时启用时</h3><p>先执行方针，再明察和互问。阵营独立轮换，牌色按积变、调色依次翻转。点数按基础、方针、反述顺序处理，取整后加投资增益。每次摊牌先结算议点与投资，再行动。牌注不参与均点。连辩后同夺优先于共链，投资取牌优先于共览。两王无花色，只能彼此同点。规则直接授予的议点也能投资。</p>`;
const trialHelp=`<h3>潮汐试炼 · 三幕连战</h3><p>在针锋相对的规则上连续守三幕。每幕随机一种潮汐修正：<b>静水</b>无额外效果；<b>涨潮</b>每轮开始双方各得 1 知识；<b>暗礁</b>所有语言伤害 +2；<b>回礼</b>每次比牌的胜者额外得 1 知识。</p><p>每幕最多 4 轮。守住一幕（胜出或打平且信念大于 0）后，从尚未拥有的五项恩赐里挑一项带入下一幕：潮汐护符（恢复 6 信念）、鲸油笔记（+2 知识）、回音号角（伤害 +2）、静潮渔网（赢一手回 1 信念）、海盐护盏（每幕一次 3 点临时盾）。信念跨幕保留，对席每幕回满；第三幕守住即通关，输掉任意一幕则止步。</p>`;
const rule=(s,k)=>!!s.cfg.opt[k]||s.temp===k;
const side=(s,i)=>i===s.red?0:1, seats=[0,1],faces=cs=>cs.map(face).join(' ')||'无牌';
const take=(xs,c)=>xs.splice(xs.indexOf(c),1)[0];
function discard(s,i,c){s.bin.push(take(s.h[i],c))}
function draw(s,i,c=s.pile.pop()){if(c===undefined)return;s.h[i].push(c);if(s.courier)delete s.courier.tags[c];s.seen[i]=s.seen[i].filter(v=>v!==c)}
function fill(s){for(const i of seats)while(s.h[i].length<4&&s.pile.length)draw(s,i)}
function report(s,t){s.lines.push(t);note(s,t)}
function go(s,phase,i){s.phase=phase;s.turn=i;s.sel=[];s.sp=''}
function investmentWin(s){
 if(!s.inv.some(x=>x>=8)||s.inv[0]+s.inv[1]>s.r)return false;
 const winner=s.inv[0]>=8?(s.inv[1]>=8?-1:0):1;
 end(s,'投资胜出',true,winner);return true;
}
function begin(s){
 s.firstPlay=null;s.secondPlay=null;s.bothPass=false;
 if(s.calls){s.calls=[null,null];s.firstCalls=null;s.secondCalls=null}
 if(investmentWin(s))return;
 s.red=(s.r-1)%2;s.shield=s.nextShield;s.nextShield=[null,null];s.lines=[];s.reveals=[];s.open=[[],[]];s.temp='';s.proposal=[[],[]];s.play=[[],[]];s.bets=[[],[]];s.didLink=false;s.bonus=false;s.snatch=false;s.browse=false;s.cycle=false;s.evt={};s.swapUsed=[false,false];s.nextSteps=[];s.speech=pick(['有时，一张小牌就能让整片海倾斜。','听，窗外的鲸在替你数牌。','今夜的浪，偏向谁呢？','牌留在手里，也会有下一次机会。']);
 if (s.courier) {
   const {tags}=s.courier;
   for(const key of Object.keys(tags))if(!s.h.some(h=>h.includes(+key)))delete tags[key];
   for (const i of seats) {
     const hand=s.h[1-i];
     if(hand.length && hand.every(c=>tags[c]?.from===i)) earn(s,i,1,'移驾 · 对席全手来自你');
   }
 }
 if(s.gains.length)return award(s,'opening');
 opening(s);
}
function opening(s){
 const policy=s.cfg.opt.policy;if(policy!=null&&policy!=='')event(s,policy==='random'?rnd(9):+policy);
 if(trialActive(s)&&s.trial.mod===1)s.power=s.power.map(v=>Math.min(6,v+1));
 if(s.id==='night'){s.cups=shuffle([0,1,2]);s.peek=-1;s.glass=-1;s.known=-1;go(s,'cups',s.red)}else prepare(s);
}
const trialMods=[['静水','没有额外修正，专注牌技。'],['涨潮','每轮开始，双方各获得 1 点知识（上限 6）。'],['暗礁','所有语言伤害 +2。'],['回礼','每次比牌的胜者额外获得 1 点知识（上限 6）。']];
const trialBoons={tide:['潮汐护符','进入下一幕时恢复 6 点信念。'],lamp:['鲸油笔记','进入下一幕时额外获得 2 点知识。'],shell:['回音号角','你造成的语言伤害 +2。'],net:['静潮渔网','每次赢下一手后恢复 1 点信念。'],glass:['海盐护盏','每一幕开始时获得一次 3 点临时盾。']};
const trialActive=s=>s.id==='duel'&&!!s.cfg.opt.trial&&!!s.trial;
function init(s){
 s.night=s.night||1;s.perks=s.perks||[];s.base=s.cfg.opt.base||'plain';
 const trial=s.id==='duel'&&!!s.cfg.opt.trial;
 const keepHp=trial&&s.trial&&Number.isFinite(s.hp?.[0])?s.hp[0]:20;
 s.r=1;s.h=[[],[]];s.pile=deck();s.bin=[];s.seen=[[],[]];
 // 三幕连战只重发牌，移驾次数属于整局。
 if(s.cfg.opt.shift)s.courier={left:s.courier?.left||[8,8],tags:{}};
 if(s.cfg.opt.declare)s.calls=[null,null];
 s.hp=[Math.max(1,Math.min(20,keepHp)),20];
 s.power=[s.perks.includes('light')?4:1,1];s.nextShield=[null,null];s.score=[0,0];s.inv=[0,0];s.rescue=[2,2];s.uses=[3,3];s.links=[3,3];s.again=[3,3];s.battle=s.id!=='classic';s.gains=[];s.crown=false;
 if(trial){
  if(!s.trial)s.trial={stage:1,boons:[],mod:-1,rounds:4,lastMod:-1};
  const t=s.trial;t.rounds=4;
  if(!Number.isInteger(t.mod)||t.mod<0||t.mod>=trialMods.length){let m=rnd(trialMods.length);if(t.stage>1&&m===t.lastMod)m=(m+1+rnd(trialMods.length-1))%trialMods.length;t.mod=m;t.lastMod=m}
  if(t.stage>1){
   if(t.boons.includes('tide'))s.hp[0]=Math.min(20,s.hp[0]+6);
   if(t.boons.includes('lamp'))s.power[0]=Math.min(6,s.power[0]+2);
   if(t.boons.includes('glass'))s.nextShield[0]=3;
  }
 }
 fill(s);begin(s)
}
function event(s,n){const e=s.evt;e.id=n;let t='';
 if(n===0){const k=1+rnd(Math.min(...s.h.map(h=>h.length)));const [a,b]=s.h.map(h=>shuffle(h).splice(0,k));s.h[0].push(...b);s.h[1].push(...a);s.seen=[[],[]];t=`交换 ${k} 张手牌`}
 if(n===1){const big=rnd(2);t=big?'公开最高牌':'公开最低牌';for(const i of seats){const c=[...s.h[i]].sort((a,b)=>(big?1:-1)*(val(b)-val(a)))[0];s.open[i]=[c];t+=` · ${who(s,i)} ${face(c)}`}}
 if(n===2){e.change=shuffle(Array.from({length:13},(_,i)=>i+1)).slice(0,2);t=e.change.join(' ⇄ ')}
 if(n===3){e.mono=true;t=pdetail[n]}
 if(n===4){e.delta=pick([1,-1]);t=e.delta===1?'偶数 +1，奇数 −1':'偶数 −1，奇数 +1'}
 if(n===5){const cat=rnd(3);t=`更换所有${['王牌','花牌','数字牌'][cat]}`;for(const i of seats)for(const c of [...s.h[i]])if(s.pile.length&&(c>51?0:val(c)>10?1:2)===cat){discard(s,i,c);draw(s,i)}}
 if(n===6){const cat=rnd(7),v=1+rnd(13);t=['总点数','奇 / 偶数','红 / 黑牌','花牌 / 王牌',`大于 ${v} 点`,`小于 ${v} 点`,'最大极差'][cat];for(const i of seats){const h=s.h[i],vs=h.map(val),odd=vs.filter(v=>v%2).length,reds=h.filter(red).length;t+=` · ${who(s,i)} ${[vs.reduce((a,b)=>a+b,0),`${odd}/${h.length-odd}`,`${reds}/${h.length-reds}`,`${vs.filter(v=>v>=11).length}/${vs.filter(v=>!v).length}`,vs.filter(x=>x>v).length,vs.filter(x=>x<v).length,Math.max(...vs)-Math.min(...vs)][cat]}`}}
 if(n===7){if(rnd(2)){e.low=true;t='较小的均点胜'}else{e.floor=true;t='均点向下取整'}}
 if(n===8){const k=rnd(s.cfg.adapt?2:3);if(k===0){s.red=1-s.red;t='本轮交换阵营'}else if(k===1){const h=shuffle(s.h.flat());s.h=[h.splice(0,s.h[0].length),h];s.seen=[[],[]];t='混合重发'}else{s.temp=pick(Object.keys(extra).filter(k=>!rule(s,k)&&!['return','invest','shift','declare'].includes(k)))||'color';t='临时生效 · '+extra[s.temp][0]}}
 e.text=policies[n]+'　'+t;report(s,e.text);
}
function effective(s,c){let side=+!red(c),pt=val(c),joker=c>=52||(s.base==='court'&&pt>=11);const e=s.evt;
 if(s.base==='tide'&&Math.floor(s.r/2)%2)side=1-side;
 if(rule(s,'color')&&val(c)%2!==s.r%2)side=1-side;
 if(joker)pt=0;else{if(s.base==='binary')pt%=2;if(s.base==='tide')pt=(pt+s.r)%13;
 if(e.change?.includes(pt))pt=e.change[1-e.change.indexOf(pt)];if(e.delta)pt+=(val(c)%2?-1:1)*e.delta;
 if(rule(s,'invert')&&s.r%2===+(s.cfg.opt.roundParity??1)&&val(c)%2===+(s.cfg.opt.cardParity??1))pt=-pt}
 const x={side,pt,joker,c};
 return s.courier?.tags[c]?.until===s.r ? TableVariants.excluded(x) : x;
}
function tally(s,list){return evaluate(list,{...s.evt,buff:[s.red,1-s.red].map(i=>+(s.inv[i]>=2))})}
const sameSuit=(a,b)=>a<52&&b<52&&suit(a)===suit(b);
function match(a,b){return val(a)===val(b)||sameSuit(a,b)}
function prepare(s){s.queue=[];if(rule(s,'show'))s.queue.push(['show',0],['show',1]);if(rule(s,'ask'))s.queue.push(['ask',0],['ask',1]);s.queue.push(['commit',0]);advance(s)}
function advance(s){if(!s.queue.length)return settled(s);const [p,i]=s.queue.shift();go(s,p,i)}
function earn(s,i,pts,why){if(pts<=0)return;if(rule(s,'invest'))s.gains.push({i,pts,why});else{s.score[i]+=pts;report(s,`${who(s,i)} · ${why} +${pts}`)}}
function award(s,after){s.after=after;if(s.gains.length)go(s,'invest',s.gains[0].i);else follow(s)}
function follow(s){switch(s.after){case 'opening':return opening(s);case 'advance':return advance(s);case 'battle':return battle(s);case 'browse':return browsing(s)}}
function askText(q){return q==='f'?'你有花牌吗？':q==='j'?'你有王牌吗？':q[0]==='v'?`你有 ${q.slice(1)} 点的牌吗？`:`你有恰好 ${q[1]} 张${q[0]==='r'?'红':'黑'}牌吗？`}
const questions=['f','j',...Array.from({length:8},(_,i)=>(i>3?'b':'r')+(i%4+1)),...Array.from({length:10},(_,i)=>'v'+(i+1))];
function truth(q,h){return q==='f'?h.some(c=>val(c)>10):q==='j'?h.some(c=>c>=52):q[0]==='v'?h.some(c=>val(c)===+q.slice(1)):h.filter(c=>red(c)===(q[0]==='r')).length===+q[1]}
const cover=['回甘 · 恢复 3','暗流 · 信念 −4','灵光 · 知识 +2'];
function cups(s,i,to){const c=s.cups[s.glass];const k=to===0&&s.perks.includes('foam')?2:4;
 if(c===0)s.hp[to]=Math.min(20,s.hp[to]+3);if(c===1)s.hp[to]=Math.max(0,s.hp[to]-k);if(c===2)s.power[to]=Math.min(6,s.power[to]+2);
 report(s,`${who(s,i)}将第 ${s.glass+1} 杯给了${who(s,to)}，${c===1?'暗流 · 信念 −'+k:cover[c]}。`);sound('glass');go(s,'toast',-1);
}
function commit(s,i){
 const act=s.sp,cs=s.sel.slice();if(!act&&!cs.length&&s.h[i].length)return say('先选 1–2 张手牌');
 // 复盘只为单人经典桌保留本人的起手，不保留电脑手牌。
 if(i===0&&s.id==='classic'&&s.cfg.humans===1&&s.base==='plain'&&!s.bonus&&!s.cfg.opt.again&&!s.cfg.opt.invest)s.reviewHand=s.h[0].slice();
 const list=cs.map(c=>{take(s.h[i],c);return effective(s,c)});
 if(act){s.uses[i]--;if(act==='die'){const [a,b,d]=[1+rnd(6),1+rnd(6),1+rnd(6)],k=(a%2?0:2)+(b%2?0:1);list.push({side:k>>1,pt:d*2,name:`骰 ${a}·${b}·${d} → ${'♥♦♠♣'[k]}${d*2}`})}if(act==='coin')list.push({side:-1,pt:0,joker:true,name:'转币 · 无色王'})}
 s.play[i]=list;
 if(!i)return go(s,'commit',1);
 if(rule(s,'declare') && s.play.some(row=>TableVariants.tokens(row).length)) {
   s.calls=[null,null];s.callDraft=TableVariants.draft();
   return go(s,'announce',0);
 }
 afterNames(s);
}
function real(s,i){return TableVariants.tokens(s.play[i])}
function reselect(s,i){return [...s.h[i],...real(s,i)]}
function afterNames(s){
 // 两次扣牌的声明和是否改扣分别保存，互不挪用。
 if(s.bonus){
   if(s.calls){s.secondCalls=s.calls;s.calls=s.firstCalls;s.firstCalls=null}
   s.secondPlay=s.play;s.play=s.firstPlay;s.firstPlay=null;s.bonus=false
 }
 else if(!s.play.some(p=>p.length)){s.bothPass=true;return reveal(s)}
 else if(rule(s,'again')&&s.again[s.red]&&s.h.every(h=>h.length))return go(s,'again',s.red);
 return stakes(s);
}
function lockCall(s,i,list){
 s.calls[i]={list,changed:false};
 s.callDraft=TableVariants.draft();
 if(i===0)return go(s,'announce',1);
 for(const k of seats)report(s,who(s,k)+' · 通名 '+TableVariants.words(s.calls[k].list));
 go(s,'recommit',0);
}
function lockAgain(s,i,change){
 if(change){
   const old=real(s,i),pool=reselect(s,i);
   if(!s.sel.length||s.sel.length>Math.min(2,2-s.play[i].length+old.length)||
      !s.sel.every(c=>pool.includes(c)) || !old.length)return;
   if(!TableVariants.eq(old,s.sel)){
     s.calls[i].changed=true;
     s.h[i]=pool.filter(c=>!s.sel.includes(c));
     s.play[i]=[...s.sel.map(c=>effective(s,c)),...s.play[i].filter(x=>x.c==null)];
   }
 }
 if(i===0)return go(s,'recommit',1);
 afterNames(s);
}
function stakes(s){
 if(rule(s,'bet')&&s.h.some(h=>h.length))return go(s,'bet',s.h[0].length?0:1);
 return reveal(s);
}
function reveal(s){
 const a=s.play.flat(),j=tally(s,a);s.j=j;s.w=j.w<0?-1:j.w===0?s.red:1-s.red;
 const named=s.calls?.map((call,i)=>call?who(s,i)+' '+TableVariants.words(call.list)+' · '+
   (call.changed?'已改扣':!call.list.length?'未声明':TableVariants.honest(call,real(s,i))?'属实':'虚报'):'').filter(Boolean).join('　');
 if(named)report(s,'通名核对 · '+named);
 s.reveals.push({j,play:s.play,bets:s.bets,w:s.w,named:named||''});s.browse=s.browse||(rule(s,'browse')&&j.r===j.b);
 const label=p=>p.map(x=>x.name||face(x.c)).join(' ')||'空覆';report(s,`${s.bonus?'连辩':'摊牌'}　${label(s.play[0])} ／ ${label(s.play[1])}　红 ${j.r} · 黑 ${j.b}${j.rev?' · 翻王':''}　${s.w<0?'平局':who(s,s.w)+'胜'}`);
 if(s.base==='snatch'&&s.play[0].some(x=>s.play[1].some(y=>x.c!=null&&y.c!=null&&(x.pt===y.pt||sameSuit(x.c,y.c)))))s.snatch=true;
 for(const i of seats){
  if(s.w===i){earn(s,i,1+ +(s.inv[i]>=4),'胜出');earn(s,i,s.bets.flat().length,'牌注');
    if(TableVariants.honest(s.calls?.[i],real(s,i)))earn(s,i,1,'通名属实且未改扣')}
  else if(s.w<0)earn(s,i,1,'平局');
  if(rule(s,'gift')){const v=i===s.red?j.r:j.b;if(v>=s.r||v<=s.h[i].length)earn(s,i,1,'巧礼')}
  if(s.battle)s.power[i]=Math.min(6,1+s.power[i]);
 }
 if(trialActive(s)&&s.trial.mod===3&&s.w>=0)s.power[s.w]=Math.min(6,s.power[s.w]+1);
 s.bin.push(...a.filter(x=>x.c!=null).map(x=>x.c),...s.bets.flat());s.speech=s.w===1?'这一手，刚好赶上了涨潮。':s.w<0?'两边一样重。再来？':'这次被你看穿了。';sound('flip');award(s,'battle');
}
function battle(s){
 if(s.w>=0&&s.battle){
  let d=s.j.w===0?s.j.r:s.j.b;
  if(trialActive(s)){if(s.trial.mod===2)d+=2;if(s.w===0&&s.trial.boons.includes('shell'))d+=2}
  s.damage=Math.max(0,d);
  if(trialActive(s)&&s.w===0&&s.trial.boons.includes('net'))s.hp[0]=Math.min(20,s.hp[0]+1);
  go(s,'battle',s.w);
 }else afterFight(s);
}
function afterFight(s){
 if(s.battle&&Math.min(...s.hp)<=0)return end(s,'信念归零');
 if(s.secondPlay){if(s.secondCalls){s.calls=s.secondCalls;s.secondCalls=null}s.bonus=true;s.play=s.secondPlay;s.secondPlay=null;s.bets=[[],[]];return reveal(s)}
 go(s,'result',-1);
}
function resolve(s){
 if(s.snatch){for(const i of seats)s.bin.push(...s.h[i].splice(0));report(s,'同夺 · 双方弃置全部手牌')}
 if(!s.bothPass&&rule(s,'link')&&s.links[s.red]&&s.pile.length&&s.h.some(h=>h.length))return go(s,'link',s.red);
 refill(s);
}
function refill(s){
 if(s.courier && !s.bothPass && s.r<(trialActive(s)?s.trial.rounds:s.cfg.rounds) &&
   !(rule(s,'return')&&Math.max(...s.score)>=+(s.cfg.opt.target||12))){
   s.sendOrder=seats.filter(i=>s.courier.left[i]>0 && s.h[i].length);
   s.sendCards=[null,null];
   if(s.sendOrder.length)return go(s,'shift',s.sendOrder.shift());
 }
 refillAfterShift(s);
}
function send(s,i){
 s.sendCards[i]=s.sel[0]??null;
 if(s.sendOrder.length)return go(s,'shift',s.sendOrder.shift());
 // 先收齐选择再移交，两席不能将刚收到的牌立即回送。
 for(const k of seats){
   const c=s.sendCards[k];
   if(c==null)continue;
   take(s.h[k],c);
   s.h[1-k].push(c);
   s.seen[1-k]=s.seen[1-k].filter(x=>x!==c);
   s.courier.tags[c]={from:k,until:s.r+1};
   report(s,who(s,k)+' · 移驾 1 张，余 '+(--s.courier.left[k])+' 次');
 }
 s.sendCards=[null,null];
 refillAfterShift(s);
}
function refillAfterShift(s){
 if(rule(s,'return')&&s.r%4===0){s.pile=shuffle(s.pile.concat(s.bin.splice(0)));report(s,'回归 · 弃牌已洗回')}
 if(s.bothPass)return settled(s);
 s.recover=seats.filter(i=>s.inv[i]>=6&&s.rescue[i]>0&&s.h[i].length<4);recover(s);
}
function recover(s){if(s.recover.length&&s.bin.length)return go(s,'recover',s.recover.shift());if(s.browse)return browsing(s);fill(s);settled(s)}
function browsing(s){const need=seats.filter(i=>s.h[i].length<4);s.proposal=[[],[]];if(!s.pile.length||!need.length){shuffle(s.pile);return settled(s)}s.want=need;go(s,'browse',s.want.shift())}
function choosePile(s,i){s.proposal[i]=s.sel.slice();if(s.want.length)return go(s,'browse',s.want.shift());
 for(const k of seats)for(const c of s.proposal[k]){if(!s.pile.includes(c))continue;take(s.pile,c);if(s.proposal[1-k].includes(c)){s.bin.push(c);report(s,`共览 · 同选 ${face(c)}，重选`);seats.forEach(j=>earn(s,j,1,'共览'))}else draw(s,k,c)}award(s,'browse');
}
function settled(s){
 if(s.snatch&&s.h.some(h=>h.length<4)){s.score.reverse();return end(s,'同夺未补足，互换议点',true)}
 if(rule(s,'return')&&Math.max(...s.score)>=+(s.cfg.opt.target||12))return end(s,'达到回归目标',true);
 const maxR=trialActive(s)?Math.max(1,s.trial.rounds||4):s.cfg.rounds;
 if(s.r>=maxR||s.base==='tide'&&s.r>=16)return end(s,trialActive(s)?'本幕轮数已满':'轮数已满');
 if(!s.pile.length&&(s.h.every(h=>h.length<4)||s.h.some(h=>!h.length)))return end(s,'牌堆耗尽');
 s.r++;begin(s);
}
const gifts={foam:['海盐瓶','暗流只扣 2 点信念'],light:['鲸油灯','每幕以 4 点知识开场'],shell:['回音贝','每次语言伤害 +2']};
function end(s,why,points=false,force=null){
 const d=s.battle&&!points?s.hp[0]-s.hp[1]:0,delta=d||s.score[0]-s.score[1],w=force??(delta>0?0:delta<0?1:-1);s.winner=w;
 const detail=`${why}　${s.battle?'信念 '+s.hp.join(' ∶ ')+'　':''}议点 ${s.score.join(' ∶ ')}`;
 if(trialActive(s)){
  if(s.early){go(s,'done',-1);finish(s,'试炼提前结算',detail);return}
  if(w===1||s.hp[0]<=0){go(s,'done',-1);finish(s,'试炼止步 · 第 '+s.trial.stage+' 幕',detail+'　带回恩赐 '+s.trial.boons.length+' 件');sound('lose');return}
  if(s.trial.stage>=3){go(s,'done',-1);finish(s,'潮汐试炼 · 三幕通关',detail+'　恩赐：'+(s.trial.boons.map(k=>trialBoons[k][0]).join('、')||'无'));sound('win');return}
  go(s,'trial',0);return;
 }
 if(s.id==='night'&&w!==1&&s.night<3&&!s.early){report(s,detail);go(s,'gift',0);return}
 const title=s.id==='night'&&!s.early?(w===1?'潮声渐远 · 第 '+s.night+' 幕止步':'鲸歌响起 · 终极追问通关'):w===-1?'平分秋色':who(s,w)+'胜出';
 go(s,'done',-1);finish(s,title,detail);sound(w===1?'lose':'win');
}
function nextTrial(s,boon){
 if(!trialActive(s)||!trialBoons[boon])return;
 if(!s.trial.boons.includes(boon))s.trial.boons.push(boon);
 s.trial.stage++;s.trial.mod=-1;
 init(s);note(s,`进入第 ${s.trial.stage} 幕 · ${trialMods[s.trial.mod][0]}`);
}
function limit(s,i){return {shift:1,recommit:s.play[i]?.some(x=>x.c==null)?1:2,commit:s.sp==='pass'?0:s.sp?1:2,record:1,bet:2,linkdrop:1,recover:Math.min(2,4-s.h[i].length),browse:Math.min(4-s.h[i].length,s.pile.length),show:s.h[i]?.length||0,trial:0}[s.phase]||0}
function select(s,i,c){const list=s.phase==='browse'?s.pile:s.phase==='recover'?s.bin:s.phase==='recommit'?reselect(s,i):s.h[i];if(!list.includes(c))return;
 if(s.phase==='linkdrop'&&!match(c,s.top))return say('需同花色或同点数');
 if(s.sel.includes(c))take(s.sel,c);else if(s.sel.length<limit(s,i))s.sel.push(c);else if(limit(s,i)===1)s.sel=[c];else return say('本次选择已满，可点选中的牌取消');sound('pick');
}
function act(s,a,v){const i=s.turn,p=s.phase,o=1-i,k=+v;if(s.over)return;
 if(a==='select'){if(i>=0&&limit(s,i)>0&&/^([0-9]|[1-4][0-9]|5[0-3])$/.test(v))select(s,i,k);return}if(a==='clear'){s.sel=[];s.sp='';return}
 if(p==='shift'&&a==='ok')return send(s,i);
 if(p==='announce'){
   const answer=TableVariants.claim(real(s,i),s.callDraft,a,v);
   if(Array.isArray(answer))lockCall(s,i,answer);
   return;
 }
 if(p==='recommit'&&(a==='keep'||a==='replay'))return lockAgain(s,i,a==='replay');
 if(p==='cups'){
  if(a==='cup'){s.glass=k;s.speech='选中了，留给自己，还是递给我？'}
  if(a==='peek'&&s.power[i]&&s.peek<0&&s.glass>=0){s.power[i]--;s.peek=s.glass;s.known=s.cups[s.glass];sound('glass')}
  if(a==='drink'&&s.glass>=0)cups(s,i,k);return;
 }
 if(p==='toast'&&a==='next'){if(s.hp.includes(0))return end(s,'暗流触底');return prepare(s)}
 if(p==='show'&&a==='ok'){
  const fresh=s.h[i].filter(c=>!s.seen[i].includes(c));if(!s.sel.length||fresh.length&&!s.sel.some(c=>fresh.includes(c)))return say('至少选择一张未明察过的牌');
  s.seen[i]=[...new Set(s.seen[i].concat(s.sel))];s.open[i]=[...new Set(s.open[i].concat(s.sel))];report(s,`${who(s,i)}明察 · ${faces(s.sel)}`);if(s.sel.length===s.h[i].length)earn(s,i,1,'全部明察');return award(s,'advance');
 }
 if(p==='ask'){if(a==='skip')return advance(s);if(a==='ask'){s.q=v;go(s,'answer',o)}return}
 if(p==='answer'&&a==='answer'){s.ans=!!k;report(s,`${who(s,o)}问「${askText(s.q)}」${who(s,i)}答「${k?'是':'否'}」`);go(s,'challenge',o);return}
 if(p==='challenge'&&a==='trust'){if(!k){const honest=s.ans===truth(s.q,s.h[o]);s.open=s.h.map(h=>h.slice());s.queue=[['commit',0]];report(s,`质疑${honest?'失败':'成功'} · ${faces(s.h[0])} ／ ${faces(s.h[1])}`);earn(s,honest?o:i,1,'互问')}return award(s,'advance')}
 if(p==='commit'){
  if(a==='special'&&s.uses[i]){s.sp=s.sp?'':s.base;s.sel=s.sel.slice(0,limit(s,i));return}
  if(a==='swap'&&s.battle&&s.sel.length===1&&!s.swapUsed[i]&&s.power[i]>=2&&s.pile.length){s.power[i]-=2;s.swapUsed[i]=true;discard(s,i,s.sel[0]);draw(s,i);s.sel=[];report(s,`${who(s,i)}用 2 点知识换牌`);return}
  if(a==='ok')return commit(s,i);
 }
 if(p==='again'&&a==='again'){
  if(k){s.again[i]--;s.firstPlay=s.play;if(s.calls){s.firstCalls=s.calls;s.calls=[null,null]}s.play=[[],[]];s.bonus=true;go(s,'commit',0);return}
  return stakes(s);
 }
 if(p==='bet'&&a==='ok'){s.bets[i]=s.sel.map(c=>take(s.h[i],c));if(!i&&s.h[1].length)return go(s,'bet',1);return reveal(s)}
 if(p==='invest'&&a==='invest'){
  const g=s.gains.shift();if(k){s.inv[i]++;report(s,`${who(s,i)}投资第 ${s.inv[i]} 次，放弃 ${g.pts} 分`);if(investmentWin(s))return}else{s.score[i]+=g.pts;report(s,`${who(s,i)} · ${esc(g.why)} +${g.pts}`)}return award(s,s.after);
 }
 if(p==='battle'&&a==='fight'){
  const d=s.damage;if(v==='hit'){const dmg=Math.min(s.hp[o],d+ +(i===0&&s.perks.includes('shell'))*2,s.shield[o]??99);s.hp[o]-=dmg;report(s,`${who(s,i)}造成 ${dmg} 点语言伤害`)}
  if(v==='heal'){const old=s.hp[i];s.hp[i]=Math.min(20,old+d);report(s,`${who(s,i)}恢复 ${s.hp[i]-old} 点信念`)}
  if(v==='guard'){s.nextShield[i]=d;report(s,`${who(s,i)}的下轮伤害上限为 ${d}`)}return afterFight(s);
 }
 if(p==='result'&&a==='next')return resolve(s);
 if(p==='link'&&a==='link'){if(!k)return refill(s);s.links[i]--;s.top=s.pile.pop();report(s,`共链 · ${face(s.top)}`);go(s,'linkdrop',i);return}
 if(p==='linkdrop'&&a==='ok'){if(s.sel.length){discard(s,i,s.sel[0]);report(s,`${who(s,i)}共链弃 ${face(s.sel[0])}`)}if(i===s.red)return go(s,'linkdrop',o);s.bin.push(s.top);return refill(s)}
 if(p==='recover'&&a==='ok'){if(s.sel.length){for(const c of s.sel)draw(s,i,take(s.bin,c));s.rescue[i]--;report(s,`${who(s,i)}从弃牌获得 ${faces(s.sel)}`)}return recover(s)}
 if(p==='browse'&&a==='ok'){if(s.sel.length!==limit(s,i))return say(`请选 ${limit(s,i)} 张`);return choosePile(s,i)}
 if(p==='gift'&&a==='gift'){s.perks.push(v);s.night++;note(s,`带上${gifts[v][0]}前往第 ${s.night} 幕`);init(s)}
 if(p==='trial'&&a==='boon')return nextTrial(s,v);
}
function bot(s){
 const i=s.turn,o=1-i,p=s.phase,h=s.h[i];
 // 难度不是数值加成：休闲更多随机与失手，标准有限采样，深思扩大采样并在劣势时换牌。
 const lv=Math.max(0,Math.min(2,(s.cfg.level||0)+(s.id==='night'?Math.min(1,s.night-1):0)+(trialActive(s)?Math.min(1,s.trial.stage-1):0)));
 const doit=(a,v='')=>act(s,a,String(v)),ok=()=>doit('ok');
 const sideI=side(s,i);
 const key=i<s.cfg.humans?adviser(s):portraitIndex(s,i),style=playStyles[key];
 const behind=s.battle?s.hp[i]<s.hp[o]:s.score[i]<s.score[o];
 const late=s.r*2>s.cfg.rounds;
 const worth=c=>{const x=effective(s,c);return x.side===sideI?x.pt:13-x.pt};
 switch(p){
  case 'shift':{
   const ordered=h.slice().sort((a,b)=>worth(a)-worth(b));
   s.sel=ordered.length && (lv?worth(ordered[0])<9:rnd(2))?[ordered[0]]:[];
   return ok();
  }
  case 'announce':return lockCall(s,i,TableVariants.announce(real(s,i),style,lv));
  case 'recommit':{
   const other=s.calls[o].list;
   const keep=real(s,i);
   if(!keep.length||TableVariants.honest(s.calls[i],keep)&&Math.random()>style.doubt||!other.length)return doit('keep');
   const alternatives=reselect(s,i).slice().sort((a,b)=>worth(b)-worth(a));
   const cand=alternatives.slice(0,Math.min(limit(s,i),keep.length));
   if(!cand.length||TableVariants.eq(cand,keep))return doit('keep');
   s.sel=cand;return doit('replay');
  }
  case 'cups':{
   if(s.glass<0)return doit('cup',rnd(3));
   if(s.peek<0&&s.power[i]&&lv>0&&(lv===2||rnd(2)))return doit('peek');
   if(s.known===1)return doit('drink',lv===0?rnd(2):o);
   if(s.known===0||s.known===2)return doit('drink',lv===0?rnd(2):i);
   return doit('drink',lv===0?rnd(2):rnd(2));
  }
  case 'show':{
   if(lv===0){const fresh=h.filter(c=>!s.seen[i].includes(c));const c=pick(fresh.length?fresh:h);s.sel=c==null?[]:[c];return ok()}
   s.sel=h.slice();return ok();
  }
  case 'ask':if(lv===0&&rnd(4)===0)return doit('skip');return doit('ask',pick(questions));
  case 'answer':{const t=truth(s.q,h);const lieP=lv===0?.45:style.lie;return doit('answer',+(t!==(rnd(100)<lieP*100)))}
  case 'challenge':return doit('trust',+(lv===0?rnd(2):Math.random()>=style.doubt));
  case 'commit':{
   const options=h.flatMap((x,j)=>[[x],...h.slice(j+1).map(y=>[x,y])]);if(!options.length)return ok();
   if(lv===0){
    const cs=pick(options);
    if(!s.bonus&&s.uses[i]&&['coin','die','pass'].includes(s.base)&&rnd(5)===0){s.sp=s.base;s.sel=s.base==='pass'?[]:cs.slice(0,1);return ok()}
    s.sel=cs;return ok();
   }
   // 只对手中已知牌、已弃牌和随机未知牌采样；不读取对席手牌。
   const unknown=Array.from({length:54},(_,k)=>k).filter(c=>!h.includes(c)&&!s.bin.includes(c));
   const samples=Array.from({length:lv===2?44:10},()=>shuffle(unknown.slice()).slice(0,4).sort((a,b)=>worth(b)-worth(a)).slice(0,rnd(2)+1).map(c=>effective(s,c)));
   let choice=options[0],best=-1e9;
   for(const cs of options){
    let q=0;
    for(const sample of samples){const j=tally(s,[...cs.map(c=>effective(s,c)),...sample]);q+=j.w<0?.25:j.w===sideI?1+(s.battle?Math.max(j.r,j.b)/30:0):-1}
    // 只使用自己手里的候选牌、已知轮次及公开分数。
    const cards=cs.map(c=>effective(s,c));
    const pair=cards.length===2, joker=cards.some(c=>c.joker);
    let bias=(pair?style.pair:0)+(joker?style.joker:0);
    if(key===1)bias+=pair?(behind?.16:-.09):0;
    if(key===2&&!late&&cards.some(c=>c.side===sideI&&c.pt>=11))bias-=.08;
    if(key===3&&pair&&cards[0].side!==cards[1].side)bias+=.1;
    if(key===4&&cards.some(c=>!c.joker&&c.side!==sideI&&c.pt<=5))bias+=.25;
    if(key===5)bias+=(joker?(late?.26:-.28):0)+(late&&pair?.2:0);
    if(key===7&&pair)bias+=behind||late?.28:cards.some(c=>c.pt>=10)?-.25:0;
    if(key===8&&!pair&&cards.some(c=>!c.joker&&c.side!==sideI&&c.pt<=4))bias+=.22;
    q=q/samples.length+(bias+Math.random()*style.spread)*(lv===2?.55:1);
    if(q>best){choice=cs;best=q}
   }
   // 深思：胜算太低且有知识余裕，先换掉最没用的牌再评估。
   if(lv===2&&best<.05&&s.battle&&s.power[i]>=2&&!s.swapUsed[i]&&s.pile.length&&h.length){
    const worst=h.slice().sort((a,b)=>worth(a)-worth(b))[0];s.sel=[worst];return doit('swap');
   }
   s.sel=choice;
   if(!s.bonus&&s.uses[i]&&['coin','die','pass'].includes(s.base)&&(lv===2?best<.25&&rnd(2)===0:rnd(7)===0)){
    s.sp=s.base;s.sel=s.base==='pass'?[]:choice.slice(0,1);
   }
   return ok();
  }
  case 'again':return doit('again',+(lv===0?rnd(2):rnd(3)>0));
  case 'bet':{
   let n=0;
   if(lv===0)n=rnd(3);
   else{const q=h.reduce((sum,c)=>sum+worth(c),0);n=lv===2?(q>=18?2:q>=11?1:0):(q>=15?1+rnd(2):rnd(2));n=Math.max(0,Math.min(2,h.length,n))}
   s.sel=shuffle(h.slice()).slice(0,n);return ok();
  }
  case 'invest':{
   const g=s.gains[0];if(!g)return ok();
   const maxR=trialActive(s)?s.trial.rounds:s.cfg.rounds;
   if(lv===0)return doit('invest',+(s.inv[i]<4&&s.r<maxR&&g.pts<3&&rnd(3)===0));
   return doit('invest',+(s.inv[i]<8&&s.r<maxR&&g.pts<(lv===2?4:3)&&(lv===2||rnd(3)>0)));
  }
  case 'battle':{
   const dmg=Math.min(s.hp[o],s.damage+ +(i===0&&s.perks.includes('shell'))*2,s.shield[o]??99);
   if(lv===0){const r=rnd(10);return doit('fight',r<5?'hit':r<7?(s.hp[i]<20?'heal':'hit'):'guard')}
   if(dmg>=s.hp[o])return doit('fight','hit');
   if(lv===2){
    if(s.hp[i]<=s.damage+2)return doit('fight',(20-s.hp[i]>=s.damage&&s.damage>2)?'heal':'guard');
    if(20-s.hp[i]>=s.damage+5&&s.hp[i]<10)return doit('fight','heal');
    return doit('fight','hit');
   }
   return doit('fight',s.damage<3?'guard':s.hp[i]<6&&rnd(2)?'heal':'hit');
  }
  case 'link':return doit('link',+(lv===0?rnd(5)===0:rnd(4)>0));
  case 'linkdrop':{const cand=h.filter(c=>match(c,s.top)).sort((a,b)=>worth(a)-worth(b));s.sel=cand.slice(0,1);return ok()}
  case 'browse':case 'recover':s.sel=shuffle((p==='browse'?s.pile:s.bin).slice()).sort((a,b)=>val(b)-val(a)).slice(0,limit(s,i));return ok();
  case 'gift':{const left=Object.keys(gifts).filter(k=>!s.perks.includes(k));return doit('gift',lv===2&&left.includes('shell')?'shell':pick(left))}
  case 'trial':{const left=Object.keys(trialBoons).filter(k=>!s.trial.boons.includes(k));const pref=lv===2?['shell','tide','lamp']:lv===1?['tide','lamp','shell','net','glass']:[];return doit('boon',pref.find(k=>left.includes(k))||pick(left))}
  default:throw Error('无对席行动 '+p);
 }
}
const colorName=k=>k?'♠ 黑':'♥ 红';
function plate(s,i){const k=side(s,i),trial=trialActive(s)?` · 试炼 ${s.trial.stage}/3`:'';return `<div class="score${s.turn===i?' on':''}"><div class="row">${seatPic(s,i)}<b>${who(s,i)}</b><b class="${k?'black':'red'}">${colorName(k)}</b><span class="gold">${s.score[i]} ${term('议点','score')}</span></div>${s.battle?`<div class="hp" role="meter" aria-label="信念 ${s.hp[i]}/20"><i style="width:${s.hp[i]*5}%"></i></div><small>${term('信念','hp')} ${s.hp[i]}/20　${term('知识','power')} ${s.power[i]}${s.shield[i]!=null?'　'+term('临时盾','shield')+' '+s.shield[i]:''}${trial}</small>`:''}${rule(s,'invest')?` <small>投资 ${s.inv[i]} 次</small>`:''}</div>`}
function miniInfo(x){return `<small class="${x.side?'black':'red'}">${esc(x.name||`${face(x.c)} → ${x.side?'黑':'红'} ${x.pt}${x.joker?' 王':''}`)}</small>`}
// 使用引擎本身的点数、颜色和裁定逻辑，固定已经公开的对席出牌。
function review(s){
 if(!Array.isArray(s.reviewHand)||s.reviewHand.length>4||s.cfg.humans!==1||s.id!=='classic'||s.reveals.length!==1||s.base!=='plain')return '';
 const {play}=s.reveals[0],my=play[0].map(x=>x.c);
 if(!s.reviewHand.every(c=>Number.isInteger(c)&&c>=0&&c<54))return '';
 const hands=s.reviewHand.flatMap((x,i)=>[[x],...s.reviewHand.slice(i+1).map(y=>[x,y])]);
 const rows=hands.map(cs=>{
   const j=tally(s,[...cs.map(c=>effective(s,c)),...play[1]]);
   const current=cs.length===my.length&&cs.every(c=>my.includes(c));
   const outcome=j.w<0?1:j.w===s.red?2:0;
   return {cs,j,current,outcome};
 }).sort((a,b)=>Number(b.current)-Number(a.current)||b.outcome-a.outcome||a.cs.length-b.cs.length);
 const wins=rows.filter(row=>row.outcome===2).length;
 return `<details class="replay"><summary>换一手试试 <span>${hands.length} 种出法 · ${wins} 种能赢</span></summary>
 <p>固定对方刚亮出的牌，对比你这一手的选择。只推演本轮，不改分数。</p>
 <div class="replay-grid">${rows.map(({cs,j,current,outcome})=>`<div class="replay-row r${outcome}${current?' actual':''}"><b>${cs.map(face).join(' ')}${current?' · 原手':''}</b><span>红 ${j.r}　黑 ${j.b}${j.rev?' · 翻王':''}</span><strong>${['负','平','胜'][outcome]}</strong></div>`).join('')}</div></details>`;
}
function board(s){return s.reveals.map(({play,j,bets,named},idx)=>`<div class="flipin">${named?'<p class="hint">'+esc(named)+'</p>':''}<div class="row">${idx?'连辩':''}${play.map((l,i)=>`<div><small>${who(s,i)}</small>${cards(l.filter(x=>x.c!=null).map(x=>x.c))}<div>${l.map(miniInfo).join('　')||'空覆'}</div>${bets[i].length?`<small>牌注 ${faces(bets[i])}</small>`:''}</div>`).join('<span class="muted">✦</span>')}</div>${judged(j)}</div>`).join('')}
function chalice(n,on,kind){return btn(`<svg width="66" height="80" viewBox="0 0 88 110" aria-hidden="true"><path fill="#b5f2ff21" stroke="#c8fcff" stroke-width="2" d="M10 22 Q14 81 44 81 Q74 81 78 22 Z"/><path fill="${['#67e6cd','#fa6282','#f5b44a'][kind]||'#937dfc'}" d="M15 41 Q40 34 73 41 C67 92 21 92 15 41"/><ellipse cx="44" cy="41" rx="29" ry="6" fill="#ffe1fa" opacity=".65"/><path d="M20 30 Q25 56 30 60 M44 81V99 M27 101H61" stroke="#e2ffff" stroke-width="4" stroke-linecap="round" fill="none"/><ellipse cx="44" cy="22" rx="34" ry="6" fill="#252443" stroke="#fff"/><path d="M63 3L67 15L79 19L67 23L63 35L59 23L47 19L59 15Z" fill="#ffe5a7"/></svg><span>${kind<0?'第 '+(n+1)+' 杯':cover[kind].split(' ')[0]}</span>`,'cup',n,'cup'+(on?' on':''))}
function view(s){const p=s.phase,i=Math.max(0,s.turn),o=1-i,h=s.h[i],l=limit(s,i),ok=(name='确认',disable=false)=>btn(name,'ok','','primary',disable),yes=(n,a)=>btn(n,a,1,'primary')+btn('略过',a,0),hand=(xs,small=false)=>`<div class="hand">${xs.map(c=>`<div>${pc(c,'select',c,s.sel.includes(c),small)}${p==='show'?`<div class="hint">${s.seen[i].includes(c)?'已明察':'新牌'}</div>`:p==='commit'||p==='recommit'?`<div>${miniInfo(effective(s,c)).replace(face(c)+' → ','')}</div>`:''}</div>`).join('')}</div>`,showLog=s.lines.length?`<div class="hint">${s.lines.slice(p==='result'||s.over?-10:-2).map(esc).join('<br>')}</div>`:'';
 let t='',ui='',extraInfo='';
 switch(p){
 case 'shift':t='移驾 · 剩余 '+s.courier.left[i]+' 次';ui='<p class="hint">可送对席一张余牌，下轮不计入均点。双方选好后同时送达。</p>'+hand(h)+ok(s.sel.length?'送出所选':'这次不送');break;
 case 'announce':t='通名 · 要公开声明吗？';ui=TableVariants.report(real(s,i),s.callDraft);break;
 case 'recommit':{
   t='通名 · 维持或改扣';
   ui=`<div class="row">${seats.map(k=>esc(who(s,k))+' · '+TableVariants.words(s.calls[k].list)).join('　')}</div>
    <p class="hint">原扣牌　${TableVariants.words(real(s,i))}　·　如实声明且未改扣，获胜额外得 1 议点。</p>
    ${real(s,i).length?hand(reselect(s,i)):''}<div class="row">${btn('维持原扣','keep','','primary')}${btn('重新扣牌','replay','','',!s.sel.length||!real(s,i).length)}</div>`;
   break
 }
 case 'cups':case 'toast':{const faceup=p==='toast';t=faceup?'揭杯 · '+cover[s.cups[s.glass]]:'三杯潮饮，挑一杯';ui=`<div class="row">${s.cups.map((k,n)=>chalice(n,n===s.glass,faceup||n===s.peek?k:-1)).join('')}</div>`;ui+=faceup?btn(s.hp.includes(0)?'查看结果':'开始议事','next','','primary'):`<p class="hint">回甘 +3 信念　暗流 −4 信念　灵光 +2 知识<br>${s.peek>=0?'第 '+(s.peek+1)+' 杯是 '+cover[s.known]+'，还可以改选。':'每种各一杯。选定后可试味，再决定给谁。'}</p><div class="row">${btn('试味 · 1 知识','peek','','',s.peek>=0||s.glass<0||!s.power[i])}${btn('自己喝','drink',i,'primary',s.glass<0)}${btn('给对席','drink',o,'danger',s.glass<0)}</div>`;break}
 case 'show':t='明察 · 至少选一张新牌';ui=hand(h)+ok('公开所选',!s.sel.length);break;
 case 'ask':t='互问 · 选择一句提问';ui=cards(h)+`<div class="row">${questions.map(q=>btn(askText(q),'ask',q,'small')).join('')}</div>`+btn('跳过提问','skip');break;
 case 'answer':t=askText(s.q);ui=cards(h)+`<p>实际答案为「${truth(s.q,h)?'是':'否'}」，你可以说谎。</p>`+btn('是','answer',1,'primary')+btn('否','answer',0);break;
 case 'challenge':t=askText(s.q)+'　「'+(s.ans?'是':'否')+'」';ui='<p>质疑将公开双方手牌，判断正确得 1 分，否则对方得分。</p>'+btn('相信','trust',1)+btn('质疑','trust',0,'danger');break;
 case 'commit':{
 t=(s.bonus?'连辩 · ':'')+who(s,i)+'执'+(i===s.red?'红':'黑')+'，选择 1–2 张';
 const can=['pass','coin','die'].includes(s.base)&&!s.bonus,sp=can?btn(base[s.base][0]+' ×'+s.uses[i],'special','',s.sp?'on':'',!s.uses[i]):'';
 ui=`<p class="hint">两席出牌合在一起，按颜色比均点。${s.evt.low?'较小':'较大'}者胜，奇数王反转。</p>${hand(h)}${s.cfg.fast?`<div class="pick-guide">${s.sel.length?`已选 ${s.sel.map(face).join('　')}　·　${s.sel.some(c=>c>=52)?'注意王的张数，奇数张会翻转胜负。':'对方还会加入 1–2 张牌。'}`:s.red?'你执黑。试试用小红牌拉低红方均点。':'你执红。试试用小黑牌拉低黑方均点。'}</div>`:''}<div class="row">${sp}${s.battle?btn('换 1 张 · 2 知识','swap','','small',s.sel.length!==1||s.power[i]<2||s.swapUsed[i]||!s.pile.length):''}${btn('清选','clear','','small',!s.sel.length&&!s.sp)}${ok(s.sp==='pass'?'空覆':'扣牌 · '+(s.sel.length+ +!!s.sp)+' 张',!s.sel.length&&!s.sp&&!!h.length)}</div>`;break}
 case 'again':t=`还要再比一次吗？ · 余 ${s.again[i]} 次`;ui=cards(h)+yes('发动连辩','again');break;
 case 'bet':t='牌注 · 额外暗置 0–2 张';ui=hand(h)+ok(s.sel.length?'压上 '+s.sel.length+' 张':'不加注');break;
 case 'invest':{const g=s.gains[0];t=`${g.why} · 可得 ${g.pts} 分`;ui=`<p>已投资 ${s.inv[i]} 次　下次投入后累计 ${s.inv[i]+1} 次</p><p class="hint">${extra.invest[1]}</p>`+btn('收下议点','invest',0,'primary')+btn('放弃得分并投资','invest',1);break}
 case 'battle':t='你赢下这一手 · 选择行动';ui=board(s)+`<div class="row">${btn(`语言伤害 −${Math.min(s.damage+ +(i===0&&s.perks.includes('shell'))*2,s.shield[o]??99)}`,'fight','hit','primary')}${btn(`精神食粮 +${Math.min(20-s.hp[i],s.damage)}`,'fight','heal')}${btn(`下轮伤害上限 ${s.damage}`,'fight','guard')}</div>`;break;
 case 'result':case 'done':t=s.over?'本局终了':s.w<0?'本轮平局':who(s,s.w)+'拿下这一手';ui=board(s)+(s.over?'':btn('结算并继续　→','next','','primary'))+review(s);break;
 case 'link':t=`共链 · 还可发动 ${s.links[i]} 次`;ui=cards(h)+yes('翻开牌堆顶牌','link');break;
 case 'linkdrop':t='共链 · 公开牌 '+face(s.top);ui='<p>可以弃掉一张同点数或同花色的牌。</p>'+hand(h)+ok(s.sel.length?'弃掉所选':'保留手牌');break;
 case 'browse':case 'recover':t=p==='browse'?`共览 · 秘密选取 ${l} 张`:`投资 · 从弃牌选 0–${l} 张`;ui=`<div class="smallpool">${hand((p==='browse'?s.pile:s.bin).slice().sort((a,b)=>a-b),true)}</div><p>已选 ${faces(s.sel)}</p>`+ok('确认选牌',p==='browse'&&s.sel.length!==l);break;
 case 'gift':t=`第 ${s.night} 幕落幕 · 选一件纪念品`;ui=Object.entries(gifts).filter(([k])=>!s.perks.includes(k)).map(([k,[n,d]])=>btn(`<b class="gold">${n}</b><br><small>${d}</small>`,'gift',k)).join('');break;
 case 'trial':{t=`第 ${s.trial.stage} 幕守住 · 选一项恩赐进入下一幕`;const owned=s.trial.boons;ui=`<p class="hint">已带恩赐：${owned.length?owned.map(k=>esc(trialBoons[k][0])).join('、'):'无'}。信念保留到下一幕（最多 20），对席会恢复满值；下一幕的潮汐修正和手牌都会重新开始。</p><div class="trial-boons">${Object.entries(trialBoons).filter(([k])=>!owned.includes(k)).map(([k,[n,d]])=>btn(`<b>${n}</b><small>${d}</small>`,'boon',k,'boon-btn')).join('')}</div>`;break}
 }
 if(s.turn>=0&&s.open[o].length)extraInfo=`<small>对席已公开　${faces(s.open[o])}</small>`;
 const conditions=[base[s.base][0],...Object.entries(extra).filter(([k])=>rule(s,k)).map(([,v])=>v[0]),...s.perks.map(k=>gifts[k][0])].join(' · ');
 const trialHead=trialActive(s)?`潮汐试炼 ${s.trial.stage}/3 · ${trialMods[s.trial.mod][0]}（${trialMods[s.trial.mod][1]}）`:'';
 return `<div class="stack"><div class="scores pair">${seats.map(k=>plate(s,k)).join('')}</div><div class="panel stack felt"><div class="hint">${s.id==='night'?`第 ${s.night} 幕 · `:''}${trialHead?trialHead+'　/　':''}${conditions}　/　余牌 ${s.pile.length}</div>${s.evt.text?`<div class="gold event-line">${esc(s.evt.text)}</div>`:''}${extraInfo}<h2>${esc(t)}</h2>${ui}${showLog}</div></div>`;
}
addCSS(`.cup.btn{padding:6px 10px;display:grid;justify-items:center;gap:4px;font-size:14px}.cup.on{transform:translateY(-5px)}.hp{margin:7px auto 4px;background:#261f42;border-radius:10px;height:6px;max-width:230px;overflow:hidden}.hp i{display:block;height:100%;background:linear-gradient(90deg,#ff657c,#ffbe94);border-radius:10px}.score:nth-child(2) .hp i{background:linear-gradient(90deg,#548fff,#89f5e9)}.smallpool{max-height:40vh;overflow:auto;padding:12px 0}.pair{grid-template-columns:1fr 1fr!important}.rules-pick summary{padding:10px;cursor:pointer}.choices{display:grid;grid-template-columns:repeat(auto-fit,minmax(116px,1fr));gap:4px;margin:8px 0 14px}.choices label{display:flex!important;align-items:center;gap:6px;padding:6px;background:#121a36;border-radius:6px}.rules-pick input[type=number]{width:70px}.trial-boons{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-top:8px}.boon-btn{display:grid;gap:4px;padding:14px 10px;text-align:center}.boon-btn b{color:var(--gold)}.boon-btn small{font-size:11px;line-height:1.6;color:#c9d6e6}.trial-toggle{display:flex!important;align-items:flex-start;gap:10px;background:#17324a;border:1px dashed #86dcd066;border-radius:10px;padding:12px;margin:10px 0;cursor:pointer}.trial-toggle input{margin-top:3px}.trial-toggle span{display:grid;gap:3px}.trial-toggle small{color:#b9c9db;line-height:1.6}.event-line{background:#2c3f5e66;border-left:3px solid var(--gold);padding:6px 10px;border-radius:0 8px 8px 0}@media(max-width:520px){.boon-btn{padding:10px 6px}.trial-boons{gap:6px;grid-template-columns:1fr}.cup.btn{padding:2px 4px}.cup svg{width:55px}}`);
for(const [id,title,tagline,rounds] of [['night','终极追问','试饮未知的三杯潮饮，完成三幕信念考验',8],['classic','经典对议','以红黑均点攻守，搭配自己的牌规',16],['duel','针锋相对','将胜出的均点变成伤害、恢复或盾',12]])MODES[id]={title,tagline,min:2,max:2,seats:2,rounds,solo:id==='night',help:(id==='night'?night:'')+(id==='classic'?'':combat)+(id==='duel'?trialHelp:'')+intro+help,options:opts(id),init,act,view,bot,valid:TableVariants.valid,end:s=>{s.early=true;end(s,'提前结算')}};
addCSS('.cond-grid label[hidden],.rule-pair label[hidden],.choices label[hidden],.trial-toggle[hidden],.ctx-hint[hidden]{display:none!important}');
})();
