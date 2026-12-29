'use strict';
const MODES=Object.create(null), styles=[];
function addCSS(css){styles.push(css)}
const rnd=n=>Math.floor(Math.random()*n),pick=arr=>arr[rnd(arr.length)];
function shuffle(a){for(let i=a.length-1;i>0;i--){const k=rnd(i+1); [a[i],a[k]]=[a[k],a[i]]}return a}
const deck=()=>shuffle(Array.from({length:54},(_,i)=>i));
const suit=c=>c>=52?'王':'♥♦♠♣'[Math.floor(c/13)],red=c=>c<26||c===52,val=c=>c>=52?0:c%13+1;
const rank=c=>c>=52?(c===52?'大王':'小王'):['A',2,3,4,5,6,7,8,9,10,'J','Q','K'][c%13]+'',face=c=>c>=52?rank(c):suit(c)+rank(c);
function judge(cs,flip=true){return evaluate(cs.map(c=>({side:+!red(c),pt:val(c),joker:c>=52})),{flip})}
function evaluate(list,{flip=true,low=false,floor=false,mono=false,buff=[0,0]}={}){
 const sum=[0,0],n=[0,0];let j=0;
 for(const {side,pt,joker} of list){if(joker)j++;if(side===0||side===1){n[side]++;sum[side]+=pt}}
 const [r,b]=sum.map((a,i)=>n[i]?(floor?Math.floor:Math.ceil)(a/n[i])+buff[i]:0);
 let w=!n[0]?(!n[1]?-1:1):!n[1]?0:r===b?-1:(low?r<b:r>b)?0:1;
 const rev=w!==-1&&!!(flip&&j%2),swap=w!==-1&&mono&&(!n[0]||!n[1]);if(rev)w=1-w;if(swap)w=1-w;
 return {r,b,nr:n[0],nb:n[1],sr:sum[0],sb:sum[1],j,w,rev,swap,floor,buff};
}
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
// 词汇表：界面上的术语可直接悬停（桌面）或点按（触屏）查看白话解释。
const TERMS={
 hp:['信念（血量）','你在对局里的“生命值”。针锋相对与终极追问开局各 20 点；被「语言伤害」扣到 0 就会输掉这一局（或这一幕）。'],
 score:['议点（得分）','每轮比大小赢来的分数。轮数用完或牌堆耗尽时，议点多的一方获胜；针锋相对先比信念，再比议点。'],
 red:['红组 / 执红','红桃♥、方块♦和大王计入红组；黑桃♠、梅花♣和小王计入黑组。执红只决定哪一组算你的阵营，并不限制你出什么颜色的牌。'],
 judge:['均点（向上取整）','一色牌的点数相加再除以张数，结果向上取整。A=1，J/Q/K 为 11/12/13，王算 0 点。例：红组 8 和 9 → 8.5 → 9。'],
 joker:['王与翻转','大王算红、小王算黑，都按 0 点。摊牌时全场王若是奇数张，就把红黑胜负翻过来；平局不会翻。'],
 power:['知识','针锋相对、终极追问里的策略资源。1 点可以试味一杯，2 点可以在扣牌时换掉 1 张手牌；每次比牌双方各 +1，最多 6 点。'],
 shield:['临时盾','只保护下一轮的每次伤害：盾值 3 表示下一轮每次至多受 3 点伤害，用过就失效。'],
 chips:['筹码','竞猜类玩法里的积分，不是真实货币。输光或达到上限会结束对局。'],
 invest:['投资','放弃这一次的议点，换取一次投资次数：累计 2 次均点 +1，4 次胜出 +1 分，6 次可从弃牌补牌，8 次满足条件直接胜出。'],
 policy:['执行方针','可选的全局变招，例如「底牌交易」「换位思考」。可以关闭、固定一项，或每轮随机生效。'],
 trial:['潮汐试炼','针锋相对的三幕连战：每幕抽取一种潮汐修正，守住这一幕后从尚未拥有的恩赐里挑一项带入下一幕，信念会保留。'],
 goal:['回归目标','启用「回归」扩展后，议点先达到目标的席位立刻获胜；目标可在开局设置里调整。'],
 bet:['牌注','启用后，扣牌后可再暗置 0–2 张手牌加注。胜者按双方牌注总张数多得议点；平局不加分，牌注都弃掉。'],
 seats:['总席数','本局参与的总席位。部分玩法的席位上限受牌规与模式限制；手机端默认 2 席即可开桌。'],
 humans:['本机真人','在同一台设备上轮流操作的真人玩家数，其余席位由电脑控制。多人同屏会用遮罩交接，请注意不要让其他人看到手牌。'],
 difficulty:['电脑难度','只改变电脑的决策方式，不给电脑额外数值或隐藏信息。休闲更随机；标准按可见信息估算；深思扩大采样并在劣势时换牌。'],
 rounds:['轮数上限','对局最多进行的轮数，达到后按当前议点（针锋相对/终极追问先比较信念）结算。扩展规则可另设提前终局。']
};
const GLOSSARY=['hp','score','red','judge','joker','power','shield','invest','bet','policy','trial','goal','seats','humans','difficulty','rounds'];
function term(text,key,cls=''){const t=TERMS[key];if(!t)return text;return `<span class="term${cls?' '+cls:''}" data-tip="${esc(t[1])}" tabindex="0" role="button" aria-label="${esc(text)}：${esc(t[1])}">${text}<i aria-hidden="true">?</i></span>`}
const cast=[
 ['deepseek','DeepSeek','鲸鱼娘','最后一盏灯还亮着。要不要再坐一轮？'],
 ['chatgpt','ChatGPT','白翼','我把答案写在了牌背上。你猜到了吗？'],
 ['claude','Claude','向日葵','我会记下今晚每一次漂亮的反转。'],
 ['gemini','Gemini','双星','两种颜色，两条路。这次你选哪一边？'],
 ['qianwen','Qwen','千问','先别亮牌，听我问完这一句。'],
 ['zhipu','Zhipu','智谱','等这一轮结束，再告诉你我的想法。'],
 ['grok','Grok','夜航','你敢把没尝过的那一杯递给我吗？'],
 ['kimi','Kimi','棱镜','等风把我这缕头发吹起来，你再说开始。……风扇呢？'],
 ['minimax','MiniMax','绯音','请坐。茶可以续杯，刚刚输给我的那一分可不能收回哦。']
];
// 牌风影响同一难度内的取舍，不改变手牌、牌值或胜负规则。
const playStyles = [
  {name:'精算', desc:'推算胜率，偏爱用一张牌赢下这一手。', pair:-.055, joker:-.06, spread:.025, doubt:.36, lie:.16},
  {name:'应变', desc:'领先时留牌，落后时会主动追分。', pair:0, joker:0, spread:.075, doubt:.28, lie:.22},
  {name:'稳守', desc:'喜欢保住强牌，尽量避免冒险。', pair:-.18, joker:-.12, spread:.03, doubt:.16, lie:.08},
  {name:'双奏', desc:'偏爱双牌组合，擅长拉开红黑均点。', pair:.21, joker:0, spread:.1, doubt:.3, lie:.3},
  {name:'反制', desc:'爱打出对方颜色的小牌，压低均点。', pair:.02, joker:-.06, spread:.06, doubt:.5, lie:.18},
  {name:'蓄势', desc:'前半局留王牌，后半局加快进攻。', pair:-.05, joker:0, spread:.05, doubt:.21, lie:.12},
  {name:'奇袭', desc:'偏爱王牌翻盘，互问时常常虚张声势。', pair:.035, joker:.34, spread:.36, doubt:.46, lie:.55},
  {name:'压轴', desc:'爱把两张大牌留给追分的那一刻，通名时爱放烟雾。', pair:.08, joker:.09, spread:.17, doubt:.39, lie:.43},
  {name:'礼让', desc:'尽量用一张牌小胜，优先送出对方颜色的小牌。', pair:-.16, joker:-.1, spread:.04, doubt:.23, lie:.09}
];
const adviser=s=>Number.isInteger(s.cfg.cast)&&cast[s.cfg.cast]?s.cfg.cast:0;
// 七位常驻角色保留旧存档的轮值顺序。两位访客只在明确受邀时出现。
const foundingCast=cast.slice(0,7);
const portraitIndex=(s,i)=>{
  const n=i-s.cfg.humans,k=adviser(s),listed=s.cfg.adapt&&s.cfg.lineup?.[n];
  if(Number.isInteger(listed)&&cast[listed])return listed;
  if(k>=foundingCast.length&&n<=0)return k;
  return ((k<foundingCast.length?k+n:n-1)+foundingCast.length*2)%foundingCast.length;
};
function seatSuffix(s,i){
  let copy=0;
  for(let j=s.cfg.humans;j<i;j++)if(portraitIndex(s,j)===portraitIndex(s,i))copy++;
  return copy?' '+(['','Ⅱ','Ⅲ','Ⅳ','Ⅴ','Ⅵ','Ⅶ','Ⅷ','Ⅸ','Ⅹ','Ⅺ','Ⅻ'][copy]||String(copy+1)):'';
}
function who(s,i){if(i<s.cfg.humans)return s.cfg.humans===1?'你':`${i+1} 号席`;return cast[portraitIndex(s,i)][1]+seatSuffix(s,i)}
function avatar(k){const [id,label]=cast[k];return `<span class="facepic f-${id}" aria-hidden="true"><img data-art="${id}" alt="${label}" draggable="false"></span>`}
function seatPic(s,i){return i<s.cfg.humans?`<span class="chairno" aria-hidden="true">${String(i+1).padStart(2,'0')}</span>`:avatar(portraitIndex(s,i))}
function btn(label,a,v='',cls='',disabled=false){return `<button type="button" class="btn ${cls}" data-a="${esc(a)}" data-v="${esc(v)}" ${disabled?'disabled':''}>${label}</button>`}
function pc(c,a='',v='',selected=false,small=false){
 const t=a?'button':'span',back=c==null,jok=c>=52;
 return `<${t} class="pc ${back?'back':red(c)?'ruby':'ink'}${selected?' select':''}${small?' mini':''}${jok?' joker':''}" ${a?`type="button" data-a="${esc(a)}" data-v="${esc(v)}" aria-pressed="${!!selected}"`:''} aria-label="${back?'暗牌':face(c)}"${!back&&(jok||val(c)>10||val(c)===1)?` data-court="${c}"`:''}>${back?'<i>✦</i>':`<b>${rank(c)}</b><i>${jok?'✦':suit(c)}</i><em>${jok?'0':val(c)}</em>`}</${t}>`;
}
function cards(arr){return `<div class="hand">${arr.map(c=>pc(c,'','',false,true)).join('')}</div>`}
function judged(j){const line=(n,t,v,k)=>n?`<small>${j.floor?'⌊':'⌈'}${t}÷${n}${j.floor?'⌋':'⌉'}${j.buff?.[k]?`+${j.buff[k]}`:''} = </small><strong>${v}</strong>`:'无牌';return `<div class="row verdict"><span class="red">♥ ${line(j.nr,j.sr,j.r,0)}</span><b>${j.rev?'王牌翻转 · ':''}${j.swap?'物极必反 · ':''}${['红胜','黑胜'][j.w]||'平局'}</b><span class="black">♠ ${line(j.nb,j.sb,j.b,1)}</span></div>`}
function note(s,text){s.log.push(`第 ${s.r} 轮　${text}`);if(s.log.length>300)s.log.shift()}
// 统一写入获胜席位，兼容双人游戏已有的 winner 字段。
function firstSeatWon(s){
  if(Array.isArray(s.winningSeats))return s.winningSeats.includes(0);
  if(s.id==='mirror')return false;
  if(s.winner!=null)return s.winner===0;
  if(s.id==='solo')return s.chips[0]>s.pool;
  if(s.id==='team')return s.score[0]+s.score[2]>s.score[1]+s.score[3];
  const totals=s.chips||s.score;
  return !!totals && totals[0]===Math.max(...totals) && totals.some(t=>t<totals[0]);
}
function finish(s,headline,detail=''){s.over={headline,detail};s.turn=-1;note(s,`${headline} ${detail}`)}
// 可替换的牌规、方针、变奏和扩展共用一个名额。玩法固有规则与限时等普通设置照常保留。
const adaptDefaults={
 base:'plain',policy:'',variation:'0',shift:'',declare:'',return:'',ask:'',show:'',link:'',
 again:'',invert:'',color:'',browse:'',gift:'',bet:'',invest:'',trial:''
};
function validAdapt(cfg){
 if(cfg.adapt!==true)return cfg.adapt==null&&cfg.lineup==null;
 const list=cfg.lineup;
 return Array.isArray(list)&&list.length===cfg.n-cfg.humans&&
   list.every(k=>Number.isInteger(k)&&!!cast[k])&&(!list.length||list[0]===cfg.cast)&&
   Object.entries(adaptDefaults).filter(([key,off])=>cfg.opt?.[key]!=null&&String(cfg.opt[key])!==off).length<=1;
}
function make(id,cfg={}){const m=MODES[id],s={id,cfg:{n:m.seats,humans:1,rounds:m.rounds,level:1,opt:{},...cfg},r:1,turn:0,phase:'',log:[]};if(!validAdapt(s.cfg))throw Error('随机应变的阵容或特殊规则无效');m.init(s);return s}
function pump(s){let steps=0;while(!s.over&&s.turn>=s.cfg.humans){if(++steps>200)throw Error('自动对局未交接');MODES[s.id].bot(s)}}
