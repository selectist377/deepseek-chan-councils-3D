'use strict';
// 生成 docs/Yongheng-Zhuitao.pdf。先运行 node build.js，再运行本脚本，需要 playwright 与本机 Chrome。
// 画面从离线成品的示例牌局现场截取，高阶规则与方针的条文直接取自 src/pursuit.js。
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const root=path.join(__dirname,'..');
const {MODES,make}=require('../testkit.js'),M=MODES.pursuit;
const plan=require('../qa/manual-plan-pursuit.cjs').shots;
const SITE='https://selectist377.github.io/deepseek-chan-councils-3D/',PLAY=SITE+'?view=3d#open-pursuit',GUIDE=SITE+'#guide-pursuit';
// 指向 PLAY 的二维码，37 × 37 格，纠错等级 M。
const QR='M0 0h7v1h-7zM11 0h1v1h-1zM13 0h1v1h-1zM15 0h1v1h-1zM18 0h2v1h-2zM21 0h1v1h-1zM23 0h1v1h-1zM27 0h1v1h-1zM30 0h7v1h-7zM0 1h1v1h-1zM6 1h1v1h-1zM9 1h1v1h-1zM12 1h1v1h-1zM14 1h5v1h-5zM20 1h6v1h-6zM27 1h1v1h-1zM30 1h1v1h-1zM36 1h1v1h-1zM0 2h1v1h-1zM2 2h3v1h-3zM6 2h1v1h-1zM9 2h2v1h-2zM13 2h1v1h-1zM16 2h2v1h-2zM20 2h1v1h-1zM22 2h1v1h-1zM26 2h2v1h-2zM30 2h1v1h-1zM32 2h3v1h-3zM36 2h1v1h-1zM0 3h1v1h-1zM2 3h3v1h-3zM6 3h1v1h-1zM9 3h2v1h-2zM12 3h2v1h-2zM15 3h1v1h-1zM18 3h2v1h-2zM22 3h1v1h-1zM26 3h1v1h-1zM28 3h1v1h-1zM30 3h1v1h-1zM32 3h3v1h-3zM36 3h1v1h-1zM0 4h1v1h-1zM2 4h3v1h-3zM6 4h1v1h-1zM11 4h1v1h-1zM13 4h5v1h-5zM22 4h2v1h-2zM25 4h1v1h-1zM27 4h2v1h-2zM30 4h1v1h-1zM32 4h3v1h-3zM36 4h1v1h-1zM0 5h1v1h-1zM6 5h1v1h-1zM8 5h2v1h-2zM12 5h4v1h-4zM19 5h1v1h-1zM21 5h1v1h-1zM27 5h2v1h-2zM30 5h1v1h-1zM36 5h1v1h-1zM0 6h7v1h-7zM8 6h1v1h-1zM10 6h1v1h-1zM12 6h1v1h-1zM14 6h1v1h-1zM16 6h1v1h-1zM18 6h1v1h-1zM20 6h1v1h-1zM22 6h1v1h-1zM24 6h1v1h-1zM26 6h1v1h-1zM28 6h1v1h-1zM30 6h7v1h-7zM9 7h1v1h-1zM11 7h1v1h-1zM13 7h1v1h-1zM16 7h3v1h-3zM20 7h5v1h-5zM27 7h2v1h-2zM0 8h1v1h-1zM3 8h1v1h-1zM5 8h2v1h-2zM8 8h1v1h-1zM12 8h4v1h-4zM20 8h2v1h-2zM23 8h5v1h-5zM29 8h1v1h-1zM31 8h1v1h-1zM0 9h4v1h-4zM5 9h1v1h-1zM8 9h1v1h-1zM10 9h1v1h-1zM12 9h2v1h-2zM15 9h1v1h-1zM17 9h2v1h-2zM20 9h2v1h-2zM24 9h2v1h-2zM29 9h2v1h-2zM34 9h1v1h-1zM36 9h1v1h-1zM0 10h1v1h-1zM2 10h1v1h-1zM6 10h2v1h-2zM10 10h1v1h-1zM12 10h1v1h-1zM14 10h1v1h-1zM16 10h1v1h-1zM18 10h2v1h-2zM22 10h1v1h-1zM25 10h1v1h-1zM28 10h1v1h-1zM30 10h1v1h-1zM32 10h2v1h-2zM35 10h2v1h-2zM0 11h1v1h-1zM2 11h1v1h-1zM4 11h2v1h-2zM8 11h1v1h-1zM10 11h2v1h-2zM15 11h1v1h-1zM20 11h4v1h-4zM25 11h2v1h-2zM28 11h4v1h-4zM4 12h1v1h-1zM6 12h4v1h-4zM11 12h1v1h-1zM13 12h1v1h-1zM16 12h2v1h-2zM20 12h2v1h-2zM25 12h7v1h-7zM35 12h2v1h-2zM1 13h4v1h-4zM8 13h2v1h-2zM12 13h2v1h-2zM17 13h6v1h-6zM24 13h3v1h-3zM29 13h3v1h-3zM34 13h3v1h-3zM2 14h3v1h-3zM6 14h2v1h-2zM17 14h1v1h-1zM23 14h1v1h-1zM28 14h1v1h-1zM31 14h2v1h-2zM34 14h3v1h-3zM4 15h1v1h-1zM9 15h2v1h-2zM13 15h1v1h-1zM17 15h1v1h-1zM19 15h5v1h-5zM25 15h5v1h-5zM32 15h1v1h-1zM35 15h2v1h-2zM0 16h1v1h-1zM3 16h1v1h-1zM6 16h2v1h-2zM9 16h2v1h-2zM13 16h2v1h-2zM18 16h2v1h-2zM21 16h4v1h-4zM29 16h3v1h-3zM33 16h3v1h-3zM0 17h3v1h-3zM5 17h1v1h-1zM8 17h3v1h-3zM12 17h1v1h-1zM14 17h3v1h-3zM21 17h1v1h-1zM23 17h1v1h-1zM25 17h2v1h-2zM29 17h2v1h-2zM32 17h2v1h-2zM35 17h2v1h-2zM0 18h2v1h-2zM6 18h2v1h-2zM12 18h1v1h-1zM15 18h4v1h-4zM20 18h3v1h-3zM24 18h3v1h-3zM28 18h4v1h-4zM33 18h1v1h-1zM35 18h2v1h-2zM1 19h1v1h-1zM3 19h2v1h-2zM7 19h1v1h-1zM9 19h1v1h-1zM12 19h3v1h-3zM17 19h3v1h-3zM21 19h4v1h-4zM26 19h2v1h-2zM34 19h2v1h-2zM2 20h1v1h-1zM6 20h4v1h-4zM12 20h1v1h-1zM15 20h2v1h-2zM21 20h5v1h-5zM30 20h1v1h-1zM32 20h1v1h-1zM35 20h1v1h-1zM0 21h1v1h-1zM3 21h1v1h-1zM5 21h1v1h-1zM7 21h2v1h-2zM10 21h1v1h-1zM14 21h1v1h-1zM16 21h1v1h-1zM20 21h1v1h-1zM24 21h3v1h-3zM28 21h4v1h-4zM33 21h1v1h-1zM35 21h2v1h-2zM0 22h2v1h-2zM4 22h6v1h-6zM11 22h1v1h-1zM13 22h1v1h-1zM16 22h2v1h-2zM19 22h1v1h-1zM21 22h2v1h-2zM25 22h1v1h-1zM28 22h1v1h-1zM30 22h1v1h-1zM35 22h2v1h-2zM1 23h2v1h-2zM8 23h1v1h-1zM10 23h3v1h-3zM14 23h4v1h-4zM21 23h1v1h-1zM23 23h3v1h-3zM29 23h2v1h-2zM35 23h1v1h-1zM2 24h7v1h-7zM10 24h1v1h-1zM12 24h1v1h-1zM14 24h2v1h-2zM19 24h1v1h-1zM21 24h2v1h-2zM24 24h2v1h-2zM28 24h1v1h-1zM30 24h1v1h-1zM33 24h1v1h-1zM36 24h1v1h-1zM1 25h1v1h-1zM4 25h2v1h-2zM9 25h1v1h-1zM11 25h2v1h-2zM15 25h3v1h-3zM19 25h2v1h-2zM22 25h1v1h-1zM24 25h1v1h-1zM26 25h2v1h-2zM29 25h3v1h-3zM35 25h2v1h-2zM0 26h1v1h-1zM3 26h1v1h-1zM5 26h2v1h-2zM9 26h1v1h-1zM13 26h1v1h-1zM17 26h1v1h-1zM20 26h2v1h-2zM23 26h1v1h-1zM25 26h2v1h-2zM32 26h2v1h-2zM36 26h1v1h-1zM1 27h1v1h-1zM3 27h3v1h-3zM10 27h1v1h-1zM14 27h2v1h-2zM17 27h5v1h-5zM25 27h2v1h-2zM29 27h1v1h-1zM32 27h1v1h-1zM35 27h2v1h-2zM0 28h3v1h-3zM4 28h3v1h-3zM9 28h3v1h-3zM13 28h1v1h-1zM17 28h1v1h-1zM19 28h4v1h-4zM24 28h1v1h-1zM26 28h1v1h-1zM28 28h8v1h-8zM8 29h2v1h-2zM12 29h1v1h-1zM14 29h1v1h-1zM20 29h1v1h-1zM23 29h3v1h-3zM27 29h2v1h-2zM32 29h2v1h-2zM36 29h1v1h-1zM0 30h7v1h-7zM9 30h4v1h-4zM18 30h1v1h-1zM24 30h2v1h-2zM27 30h2v1h-2zM30 30h1v1h-1zM32 30h2v1h-2zM35 30h2v1h-2zM0 31h1v1h-1zM6 31h1v1h-1zM8 31h2v1h-2zM12 31h2v1h-2zM16 31h6v1h-6zM24 31h1v1h-1zM26 31h1v1h-1zM28 31h1v1h-1zM32 31h4v1h-4zM0 32h1v1h-1zM2 32h3v1h-3zM6 32h1v1h-1zM10 32h2v1h-2zM13 32h1v1h-1zM15 32h7v1h-7zM25 32h1v1h-1zM28 32h6v1h-6zM35 32h1v1h-1zM0 33h1v1h-1zM2 33h3v1h-3zM6 33h1v1h-1zM8 33h2v1h-2zM12 33h1v1h-1zM15 33h4v1h-4zM20 33h1v1h-1zM22 33h1v1h-1zM25 33h2v1h-2zM31 33h2v1h-2zM35 33h1v1h-1zM0 34h1v1h-1zM2 34h3v1h-3zM6 34h1v1h-1zM14 34h2v1h-2zM19 34h2v1h-2zM27 34h1v1h-1zM31 34h3v1h-3zM35 34h2v1h-2zM0 35h1v1h-1zM6 35h1v1h-1zM11 35h2v1h-2zM14 35h1v1h-1zM16 35h1v1h-1zM18 35h5v1h-5zM24 35h2v1h-2zM28 35h4v1h-4zM0 36h7v1h-7zM8 36h1v1h-1zM10 36h2v1h-2zM13 36h1v1h-1zM15 36h3v1h-3zM20 36h2v1h-2zM23 36h4v1h-4zM28 36h3v1h-3zM35 36h2v1h-2z';
const esc=t=>String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;');

const chapters=['入座与身份','一轮怎么走','点数与倍率','挑战者的行动','魔王的出手','花色与议点','王牌与反述','高阶特殊规则','执行方针','胜负与联机','单页速查'];
const pad=n=>String(n).padStart(2,'0'),total=chapters.length+1;
const qr=size=>`<a class="qr" href="${PLAY}" style="width:${size}pt;height:${size}pt"><svg viewBox="-2 -2 41 41"><path d="${QR}"/></svg></a>`;
const items=list=>`<ol class="items">${list.map(([t,d],i)=>`<li><i>${i+1}</i><div><b>${t}</b><p>${d}</p></div></li>`).join('')}</ol>`;
const table=(head,rows,cls='')=>`<table class="${cls}"><thead><tr>${head.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(x=>`<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
const sum=(a,b,c,red)=>`<div class="sum ${red?'red':''}"><b>${a}</b><span>${b}</span><strong>${c}</strong></div>`;
const num=n=>`<i class="num">${n}</i>`;
const tip=t=>`<p class="tip">${t}</p>`;

function pages(img){
  const shot=(name,h)=>`<img class="shot" src="${img[name]}"${h?` style="max-height:${h}pt"`:''}>`;
  // 例子都交给游戏里的裁定函数去算，手册上的数字不会和游戏对不上。
  const code=t=>t==='小王'?53:'♥♦♠♣'.indexOf(t[0])*13+({A:1,J:11,Q:12,K:13}[t.slice(1)]||+t.slice(1))-1;
  const s=make('pursuit',{n:2,humans:0,rounds:30,level:1,cast:0,opt:{}});
  const count=(a,b)=>{const c=M.clash(s,0,a.split(' ').map(code),b.split(' ').map(code));return [a,b,c.x,c.hit,c.aid,c.shape.join('、')||'无']};
  const samples=[['♥9','♠4'],['♥Q','♠8'],['♥K','♠2'],['♥Q','♠4 ♦A']].map(p=>count(...p));
  const body=[
    ['开局 / 选择席位','选人数，定谁坐王座','首页点「永恒追讨」。第一次玩，五席、不加高阶规则就够了。',
      shot('setup',222)+`<h3>魔王的信念 = 总人数 × 20</h3>
      ${table(['总人数',...[2,3,4,5,6,7,8,9]],[['魔王',...[2,3,4,5,6,7,8,9].map(n=>n*20)],['每位挑战者',...Array(8).fill(40)]],'hp')}
      ${items([['总人数包含魔王自己','五人局是一位魔王对四位挑战者。空位由电脑补齐。'],['谁来当魔王都行','默认是最后一席，通常是电脑。也可以自己当，或者随机抽。'],['高阶规则先不用开','默认全部关闭。熟悉以后再展开勾选，可以任意叠加。']])}
      ${tip('用一台手机轮流玩：把「本机真人」调到两人以上，交接时会先遮住画面。')}`],
    ['流程 / 一轮四步','一组牌，和每个人都比一遍','两副牌共 108 张，每人四张。A 为 1，J、Q、K 为 11、12、13，王为 0。',
      shot('commit',262)+items([['先看本轮谁执红','第一轮挑战者执红、魔王执黑，之后每轮互换。'],['选一到两张牌','点过的牌会抬起，再点一次取消。'],['确认暗扣','全员交齐才翻牌。开启「通名」可在声明后改扣。'],['魔王只扣一组牌','这组牌依次对上每位挑战者，先结算花色，再比议事点数。赢的一方行动。']])+tip('全部比完后，活着的人补到四张。每四轮把弃牌洗回牌堆。')],
    ['计分 / 点数与倍率','先比点数，再乘倍率','红色牌算红，黑色牌算黑，谁出的都一样。大王算红，小王算黑。',
      shot('hit',214)+`<h3>${num(1)}两边的牌合在一起，各算平均</h3>`+sum('红牌','( 12 + 1 ) ÷ 2 = 6.5','取整为 7',1)+sum('黑牌','4 ÷ 1 = 4','4')+
      `<h3>${num(2)}倍率看这一组里最大的那张牌</h3>${table(['最大的牌','伤害','回复与加盾'],[['A 至 10','翻倍','翻倍'],['J、Q、K','每成立一种牌型加一倍','不变']])}
      ${table(['牌型','条件'],[['殊对','双方的牌里，最大与最小相差不小于 10'],['环律','双方的牌里，有两张相加正好等于 13']])}
      ${tip('只出现一种颜色时该色获胜。两边点数相同，这一组没有人行动。')}`],
    ['行动 / 挑战者','赢了一组，选一项行动','胜方颜色的议事点数就是行动值 x，再按上一页的倍率放大。',
      items([['攻击魔王','造成等于伤害数值的伤害。'],['为一名挑战者回复','可以选自己，也可以救队友。不超过 40 点上限。'],['加临时盾','按点数抵消伤害，用到下一轮结束，也可以加给队友。']])+
      `<h3>四组对照，都由挑战者执红</h3>${table(['你扣','魔王扣','x','攻击','回复或盾','牌型'],samples)}
      <h3>什么时候先救人</h3>
      <p class="p">队友只剩十几点信念时，魔王一次单体攻击就能把人带走。少一位挑战者，每轮就少一次行动，这时先给盾更划算。</p>
      <p class="p">最大的牌是数字牌时，回复和盾也会翻倍。想多打几点，就用花牌去凑牌型。</p>
      ${tip('被打离席的人，还没翻开的牌不再对决。')}`],
    ['行动 / 魔王','魔王每轮只出手一次','赢下几组都一样，机会只有一次。用在哪一组，由魔王自己定。',
      shot('boss',196)+table(['选择','效果'],[[num(1)+'群攻','每位挑战者各受一半，向上取整'],[num(2)+'单体','一位挑战者受足数伤害'],[num(3)+'回血','给自己回复，不超过信念上限'],[num(4)+'先不出手','留给后面的对决。最后一组必须行动']])+
      `<h3>用掉以后，后面只比牌</h3>`+shot('spent',112)+tip('花色照常给议点。用议点打出的 10 点伤害不算出手。')],
    ['花色 / 议点','花色给议点，两点兑现一次','四条效果各自判断，可以同时成立。看的是原牌面。',
      table(['花色','得 1 议点的条件'],[['<b class="r">♥ 红桃</b>','双方各恰有一张红桃，点数大的一方'],['<b class="r">♦ 方片</b>','只有你出了方片，且它是场上最大的红牌'],['<b>♠ 黑桃</b>','双方各恰有一张黑桃，点数小的一方'],['<b>♣ 梅花</b>','只有你出了梅花，且它是场上最小的黑牌']])+
      shot('spark',214)+items([['换 10 点伤害','挑战者只能打魔王，魔王可以选人。'],['换 5 点回复','挑战者可以给队友，魔王只能给自己。'],['先留着','攒到要紧的时候再用。每攒够 2 点都会再问一次。']])],
    ['特例 / 王与负数','出王改判，负数取绝对值','两种情况都只影响当前这一组。',
      `<h3>只有一方出王，那一方直接获胜</h3>`+shot('crown',150)+`<p class="p">红 2 比黑 7，本来魔王赢。你出了小王，改判给你，行动值取两边较高的 7。双方都出王就互相抵消，照常比点数。</p>
      <h3>开了反述，议事点数可能是负数</h3>`+shot('invert',150)+sum('比大小','−5 大于 −9','红方胜',1)+sum('行动值','−5 取绝对值为 5，再翻倍','10 点')+
      tip('反述是可选规则。开局时可以定奇数轮还是偶数轮、奇数牌还是偶数牌。')],
    ['可选 / 高阶规则','十二条高阶规则','开局时展开「高阶特殊规则」勾选。「回归」不用选，始终开启。',
      `<dl class="dense">${Object.values(M.extra).map(([t,d],i)=>`<div><i>${pad(i+1)}</i><dt>${esc(t)}</dt><dd>${esc(d)}</dd></div>`).join('')}</dl>`],
    ['可选 / 执行方针','九条方针，每轮一变','可以每轮随机，也可以固定一条反复练。',
      `<dl class="dense roomy">${M.policies.map(([t,d],i)=>`<div><i>${pad(i+1)}</i><dt>${esc(t)}</dt><dd>${esc(d)}</dd></div>`).join('')}</dl>
      ${tip('方针改的是点数、颜色或手牌。花色效果和牌型始终看原牌面，不受影响。')}`],
    ['终局 / 朋友同桌','信念归零，当场分胜负','一方获胜，全队都算赢，提前离席的人也算。',
      shot('done',196)+table(['情况','结果'],[['魔王信念归零','挑战者获胜'],['挑战者全部离席','魔王获胜'],['到了轮数上限','比两方剩余信念的比例，高的一方获胜']])+
      `<h3>和朋友一起玩</h3>${items([['开临时房，复制邀请链接','在玩法设置里选好人数，点「开临时房」。空位由电脑补齐。'],['旁观的人看不到暗牌','观战需要房主同意，只能看公开画面和公聊。'],['逛一逛追潮王庭','从「3D 酒馆」换厅室就能进去，直接在王座前开局。']])}`],
    ['带到牌桌 / 速查','一页记住永恒追讨',`2 至 9 席　·　108 张牌　·　每人四张`,
      `<dl class="quick">${[['信念','挑战者 40，魔王是总人数 × 20。'],['暗扣','每人一到两张。魔王的一组牌要和每位挑战者各比一次。'],['点数','红黑各算平均，向上取整，大者胜。A 为 1，J、Q、K 为 11、12、13，王为 0。'],['倍率','最大为数字牌，全部翻倍。最大为花牌，每种牌型给伤害加一倍。'],['挑战者','赢一组行动一次：攻击、回复或加盾。'],['魔王','一轮只出手一次：群攻减半、单体足数或回血，也可以先不出手。'],['议点','2 点换 10 伤害或 5 回复。'],['特例','单方出王直接赢。反述的负数比大小照旧，行动值取绝对值。']].map(([t,d],i)=>`<div><i>${pad(i+1)}</i><dt>${t}</dt><dd>${d}</dd></div>`).join('')}</dl>
      <div class="cta">${qr(78)}<div><b>扫码或点这里开局</b><p>打开永恒追讨，选好席数即可入座。</p><small>作者允许借鉴和直接使用玩法。AI 音乐禁止商用。</small></div></div>`]
  ];
  if(body.length!==chapters.length)throw Error('页数与目录不一致');
  const cover=`<section class="page cover" id="p1"><header><b>✦　对议牌　/　鲸灯酒馆</b><em>图文手册　01 / ${total}</em></header>
    <h1>永恒追讨</h1><p class="lead">挑战者与魔王对峙已久，欠下的，今晚一起讨回来。</p>
    <img class="art" src="${img.cover}"><p class="small">点标题跳到相应章节</p>
    <div class="toc"><ol>${chapters.map((t,i)=>`<li><a href="#p${i+2}"><i>${pad(i+2)}</i>${t}</a></li>`).join('')}</ol><div class="go">${qr(96)}<small>扫码或点击</small><a href="${PLAY}">去追潮王庭开局</a></div></div>
    <footer><span>实机图解　/　牌已就位，等你们来讨。</span></footer></section>`;
  return cover+body.map(([where,title,lead,html],i)=>`<section class="page" id="p${i+2}"><header><b><u>✦</u>　对议牌　/　永恒追讨</b><em>${where}</em></header>
    <h2>${title}</h2><p class="lead">${lead}</p><main>${html}</main>
    <footer><a href="#p1">返回目录</a><a href="${GUIDE}">打开游戏图解</a><b>${pad(i+2)} / ${total}</b></footer></section>`).join('');
}
const css=`@page{size:500pt 752pt;margin:0}*{box-sizing:border-box;margin:0;padding:0}
body{font:12.8pt/1.55 'Noto Sans SC','Microsoft YaHei',sans-serif;color:#14263a;-webkit-print-color-adjust:exact}
.page{position:relative;width:500pt;height:752pt;padding:24pt 30pt 54pt;background:#fbf8f0;overflow:hidden;break-after:page;display:flex;flex-direction:column}
.page:last-child{break-after:auto}a{color:inherit;text-decoration:none}
header{display:flex;justify-content:space-between;align-items:center;padding-bottom:11pt;border-bottom:.6pt solid #d9d6cc;font-size:11pt;font-weight:600;color:#0d6b5c;white-space:nowrap}
header em{font-style:normal;color:#44576a}header u{text-decoration:none;color:#b0691c}
h1,h2{font-family:'Noto Serif SC','SimSun',serif;font-weight:800;letter-spacing:.01em}
h2{font-size:28pt;line-height:1.3;margin-top:11pt}.lead{color:#4b6072;font-size:12.8pt;margin-top:2pt}
main{flex:1;min-height:0;margin-top:10pt;display:flex;flex-direction:column;gap:8pt}
.shot{display:block;max-width:100%;margin:0 auto;border-radius:7pt;object-fit:contain}
h3{font-size:14.4pt;line-height:1.35;margin-top:2pt}.num{display:inline-block;width:16pt;height:16pt;margin-right:6pt;border-radius:50%;background:#14263a;color:#f5c66b;font:700 9.6pt/16pt 'Noto Sans SC';text-align:center;vertical-align:1.5pt}
.items{list-style:none;display:grid;gap:7pt}.items li{display:flex;gap:9pt}.items i{flex:none;width:20pt;height:20pt;margin-top:1pt;border-radius:50%;background:#14263a;color:#f5c66b;font:700 11pt/20pt 'Noto Sans SC';text-align:center}
.items b{display:block;color:#0d6b5c;font-size:14pt;line-height:1.45}.items p{line-height:1.45}
table{width:100%;border-collapse:collapse;font-size:12.3pt;line-height:1.4}th{background:#14263a;color:#fff;font-weight:600;text-align:left;padding:4.5pt 9pt}td{padding:4.5pt 9pt;border-bottom:.6pt solid #d9d6cc}td:first-child{font-weight:650;color:#0d6b5c}
th:first-child{border-radius:4pt 0 0 4pt}th:last-child{border-radius:0 4pt 4pt 0}.hp :is(th,td):not(:first-child){text-align:center;padding-inline:2pt}td b.r{color:#b3203f}td b{color:#14263a}
.sum{display:grid;grid-template-columns:64pt 1fr auto;padding:3pt 2pt;border-bottom:.6pt solid #d9d6cc;font-size:12.8pt}.sum strong{color:#14263a}.sum.red :is(b,strong){color:#b3203f}.sum+.sum{margin-top:-8pt}
.tip{border-left:2pt solid #b0691c;padding:2pt 0 2pt 9pt;color:#44576a;font-size:12pt}
dl>div{display:grid;grid-template-columns:22pt 88pt 1fr;align-items:baseline;border-bottom:.6pt solid #d9d6cc;padding:4.6pt 0;line-height:1.45}
dl i{font-style:normal;font-size:10pt;font-weight:600;color:#b0691c}dt{font-weight:700;color:#0d6b5c;font-size:13pt}dd{font-size:11.7pt}.roomy>div{padding:9pt 0}.roomy dd{font-size:12.8pt}
.dense:not(.roomy)>div{grid-template-columns:21pt 64pt 1fr;padding:3.4pt 0;line-height:1.38}.dense:not(.roomy) dd{font-size:11.4pt}
.quick>div{grid-template-columns:22pt 58pt 1fr;padding:6.6pt 0}.quick dd{font-size:12.8pt}
.cta{margin-top:auto;display:flex;gap:14pt;align-items:center;padding:11pt 14pt;border-radius:8pt;background:#14263a;color:#dfe7ee}.cta b{font:800 17pt 'Noto Serif SC';color:#f5c66b}.cta small{display:block;color:#9fb2c2;font-size:10pt}
.qr{flex:none;display:block;background:#fff;border-radius:5pt;padding:2pt}.qr path{fill:#14263a}.qr svg{display:block;width:100%;height:100%;shape-rendering:crispEdges}
footer{position:absolute;left:30pt;right:30pt;bottom:17pt;padding-top:9pt;border-top:.6pt solid #d9d6cc;display:flex;justify-content:space-between;font-size:11pt;font-weight:600;color:#44576a}footer a:first-child{color:#0d6b5c}footer b{color:#b0691c}
.cover{background:#1c1428;color:#f3ebdd}.cover header{border:0;color:#f3b27a}.cover header em{color:#f5c66b}.cover h1{font-size:46pt;line-height:1.25;margin-top:4pt}.cover .lead{color:#d9c9cf}
.art{display:block;width:500pt;height:286pt;object-fit:cover;margin:16pt -30pt 0;border-block:1pt solid #e8b266}.small{font-size:11pt;color:#c8b6c0;margin-top:14pt}
.toc{display:flex;justify-content:space-between;margin-top:8pt}.toc ol{list-style:none;columns:2;column-gap:20pt;width:322pt}.toc li{break-inside:avoid;font-weight:600;font-size:13.4pt;line-height:2.15;white-space:nowrap}.toc i{font-style:normal;color:#f3b27a;margin-right:9pt;font-size:11pt}
.go{display:grid;justify-items:center;gap:3pt;font-size:11.4pt;font-weight:600;color:#f5c66b}.go small{color:#c8b6c0;font-weight:400}.cover footer{border-color:#4d3f5e;color:#c8b6c0}`;

(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--enable-unsafe-swiftshader']});
  try{
    const open=async(width,height)=>{
      const p=await browser.newPage({viewport:{width,height},offline:true,deviceScaleFactor:2,reducedMotion:'reduce'});
      p.setDefaultTimeout(12000);
      await p.addInitScript(()=>{let n=25;Math.random=()=>((n=Math.imul(1664525,n)+1013904223>>>0)/4294967296)});
      await p.goto(pathToFileURL(path.join(root,'dist/game.html')).href);await p.waitForSelector('.launchers');
      await p.evaluate(fs.readFileSync(path.join(root,'qa/manual-page-helpers.js'),'utf8'));
      return p;
    };
    const img={},keep=async(p,name,clip)=>{img[name]='data:image/jpeg;base64,'+(await p.screenshot({type:'jpeg',quality:84,clip})).toString('base64')};
    // 每张图只截相关的区域，编号沿用游戏内图解的说法。
    const crops={setup:['#config .rt-switch','.rules-pick summary',[1,2,4]],commit:['.pu-head','.pu-roster',[0,1,2,3]],hit:['.pu-head','.pu-act',[0,1]],boss:['.pu-duel','.pu-act',[1,2,3,4]],
      spent:['.pu-list .pu-duel:nth-child(2)','.pu-list .pu-duel:nth-child(2)',[]],spark:['.pu-duel','.pu-act',[1,2,3]],crown:['.pu-duel','.pu-duel',[]],invert:['.pu-duel','.pu-duel',[]],done:['.endcap','.pu-roster',[]]};
    const p=await open(760,1500);
    for(const [id,[from,to,marks]] of Object.entries(crops)){
      const s=plan.find(x=>x.id===id);
      await p.evaluate(()=>{H.neutral();if(panel)closePanel();covered=false});
      await p.evaluate('('+s.setup+')(H,'+JSON.stringify(id)+')');
      await p.evaluate(()=>document.fonts.ready.then(()=>H.waitImg()));await p.evaluate(()=>H.neutral());
      const clip=await p.evaluate(([from,to,ann])=>{
        window.scrollTo(0,0);const {issues}=H.annotate(ann);if(issues.length)throw Error(issues.join('；'));
        const a=document.querySelector(from).getBoundingClientRect(),b=document.querySelector(to).getBoundingClientRect(),g=ann.length?16:8;
        const w=ann.length?30:g,l=Math.min(a.left,b.left)-w,r=Math.max(a.right,b.right)+w;
        return {x:Math.max(0,l),y:Math.max(0,a.top-g),width:Math.min(innerWidth,r)-Math.max(0,l),height:b.bottom-a.top+g*2};
      },[from,to,marks.map(i=>s.ann[i])]);
      await keep(p,id,clip);
    }
    await p.close();
    const q=await open(1440,940);
    await q.evaluate(()=>H.pursuit('table',8));await q.evaluate(()=>document.fonts.ready.then(()=>H.waitImg()));await q.waitForTimeout(2200);
    const box=await q.locator('.rt-head ~ * canvas, canvas[aria-label^="围桌"]').first().boundingBox();
    await keep(q,'cover',box);await q.close();

    const doc=await browser.newPage();
    await doc.setContent('<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>对议牌 | 永恒追讨 · 图文手册</title><style>'+css+'</style></head><body>'+pages(img)+'</body></html>');
    await doc.evaluate(()=>document.fonts.ready.then(()=>Promise.all([...document.images].map(i=>i.decode()))));
    await doc.emulateMedia({media:'print'});
    const over=await doc.evaluate(()=>[...document.querySelectorAll('.page')].flatMap(p=>{
      const foot=p.querySelector('footer').getBoundingClientRect().top,kids=[...(p.querySelector('main')||p.querySelector('.toc')).children];
      const low=Math.max(...kids.map(k=>k.getBoundingClientRect().bottom)),wide=kids.some(k=>k.scrollWidth>k.clientWidth+1);
      return low>foot-4||wide?[p.id+' 超出 '+Math.round(low-foot)]:[];
    }));
    if(over.length)throw Error('排版溢出：'+over.join('，'));
    const out=path.join(root,'docs/Yongheng-Zhuitao.pdf');
    fs.writeFileSync(out,await doc.pdf({width:500/72+'in',height:752/72+'in',printBackground:true,preferCSSPageSize:true,outline:false,tagged:true}));
    console.log('已生成 '+path.relative(root,out)+' · '+total+' 页 · '+(fs.statSync(out).size/1048576).toFixed(1)+' MB');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
