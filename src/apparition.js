'use strict';
// 镜中异象独立于单人「自我重演」。未公开的拟角保留在本席草稿和裁判状态里。
MODES.apparition = (() => {
  const sides = [0, 1];
  const suitKey = c => c < 52 ? suit(c) : rank(c);
  const sideName = (s, i) => i === s.red ? '♥ 红方' : '♠ 黑方';
  const rules = `<h3>暗面月宫 · 两人一副牌</h3>
    <p>轮流摸牌，各拿四张。随机分配红黑，红方先扣。每人暗扣一至两张，从中指定一张角色牌，秘密选横置或斜置。两人锁定后同时摊牌。</p>
    <h3>常规轮</h3><p>按全场红、黑两色分别取均点，向上取整。A 为 1，J、Q、K 为 11、12、13，大王红、小王黑，均算 0。只有一色时该色先胜，奇数张王翻转胜负，平局不翻。胜方得 1 议点，平局各得 1。</p>
    <h3>拟角 · 决定下一轮</h3><p>横置看自己的议事点数，须不超过全场最大横置点数的一半。斜置看自己的扣牌，须有另一张与角色牌花色不同的牌。两张王各视为独立花色。任一席不达标，下一轮即为异象轮。</p>
    <h3>异象轮</h3><p>改按各自扣牌求均点，仍向上取整，王照常翻转。例如红方扣 ♥3 和 ♣8，红方算 6。每轮重新检验拟角，可连续触发，双方都达标则下轮恢复常规。</p>
    <p>先互换阵营，再由新红方开始补到四张。达到轮限、牌堆耗尽或有一席不足两张时结束，累计议点高者获胜。</p>`;
  function begin(s) {
    s.phase = 'commit';
    s.turn = s.red;
    s.masks = [null, null];
    s.sel = [];
    s.roleCard = null;
    s.lines = [];
    s.j = null;
  }
  function init(s) {
    s.pile = deck();
    s.h = [[], []];
    s.score = [0, 0];
    s.bin = [];
    s.anomaly = false;
    for (let k = 0; k < 4; k++) for (const i of sides) s.h[i].push(s.pile.pop());
    s.red = rnd(2);
    begin(s);
  }
  function tally(s, rows) {
    if (!s.anomaly) return judge(rows.flat());
    return evaluate(rows.flatMap((row,i) => row.map(c => ({
      side: +(i !== s.red), pt: val(c), joker: c >= 52
    }))));
  }
  function reveal(s) {
    const rows = s.masks.map(m => m.cards);
    const j = s.j = tally(s, rows);
    const win = j.w === -1 ? -1 : j.w === 0 ? s.red : 1 - s.red;
    const max = Math.max(0, ...s.masks.filter(m => m.pose === 'flat').map(m => val(m.role)));
    const checks = s.masks.map((m,i) => {
      const point = i === s.red ? j.r : j.b;
      const flat = m.pose === 'flat';
      const pass = flat ? point * 2 <= max : m.cards.some(c => suitKey(c) !== suitKey(m.role));
      const why = flat ? `横置 · ${point} ${pass?'≤':'>'} ${max}/2` : `斜置 · ${pass?'有异花':'缺异花'}`;
      if (win < 0 || win === i) s.score[i]++;
      s.lines.push(`${who(s,i)}　${m.cards.map(face).join(' ')}　${face(m.role)} ${why} ${pass?'✓':'×'}`);
      return pass;
    });
    s.nextAnomaly = checks.includes(false);
    s.result = win < 0 ? '平局 · 各得 1 议点' : who(s,win)+' 胜 · +1 议点';
    s.bin.push(...rows.flat());
    s.turn = -1;
    s.phase = 'result';
    note(s, `${s.anomaly?'异象轮':'常规轮'} · ${s.lines.join(' ／ ')} · 红 ${j.r} 黑 ${j.b}${j.rev?' · 翻王':''} · ${s.result}`);
    sound('flip');
  }
  function end(s, reason = '提前结算') {
    s.winner = s.score[0] === s.score[1] ? -1 : +(s.score[1] > s.score[0]);
    s.phase = 'done';
    s.sel = [];
    s.roleCard = null;
    finish(s, s.winner === -1 ? '双影同辉 · 平局' : who(s,s.winner)+' 获胜',
      `${reason} · 议点 ${s.score[0]} ∶ ${s.score[1]}`);
  }
  function next(s) {
    if (s.r >= s.cfg.rounds) return end(s, '轮数已满');
    const first = 1 - s.red;
    for (const i of [first,s.red]) while (s.h[i].length < 4 && s.pile.length) s.h[i].push(s.pile.pop());
    if (s.h.some(h => h.length < 2) || !s.pile.length) return end(s,'牌堆耗尽');
    s.red = first;
    s.anomaly = s.nextAnomaly;
    s.r++;
    begin(s);
  }
  function act(s,a,v) {
    if (s.over) return;
    if (s.phase === 'result') return a === 'next' ? next(s) : undefined;
    const i = s.turn, c = Number(v);
    if (s.phase !== 'commit' || !sides.includes(i)) return;
    if (a === 'select' && String(c) === String(v) && s.h[i].includes(c)) {
      if (s.sel.includes(c)) s.sel.splice(s.sel.indexOf(c),1);
      else if (s.sel.length < 2) s.sel.push(c);
      if (!s.sel.includes(s.roleCard)) s.roleCard = s.sel[0] ?? null;
    } else if (a === 'role' && String(c) === String(v) && s.sel.includes(c)) {
      s.roleCard = c;
    } else if (a === 'pose' && ['flat','tilt'].includes(v) && s.sel.includes(s.roleCard)) {
      s.masks[i] = { cards:s.sel.slice(), role:s.roleCard, pose:v };
      s.h[i] = s.h[i].filter(c => !s.sel.includes(c));
      s.sel = [];
      s.roleCard = null;
      if (i === s.red) s.turn = 1-i;
      else reveal(s);
    }
  }
  // 从未公开牌中抽样，不访问另一席手牌、扣牌、阵营选择或牌堆顺序。
  function bot(s) {
    if (s.over) return;
    if (s.turn < 0) return act(s,'next','');
    const i = s.turn, h = s.h[i], lv = s.cfg.level, style = playStyles[portraitIndex(s,i)];
    const known = new Set([...s.bin,...h]);
    const unseen = Array.from({length:54},(_,k)=>k).filter(k=>!known.has(k));
    const samples = Array.from({length:[1,12,36][lv]},()=>{
      const a = rnd(unseen.length), b = (a+1+rnd(unseen.length-1))%unseen.length;
      return rnd(2) ? [unseen[a],unseen[b]] : [unseen[a]];
    });
    const choices = h.flatMap((c,k)=>[[c],...h.slice(k+1).map(d=>[c,d])]);
    const gain = row => {
      if (!lv) return Math.random();
      const win = samples.reduce((n,other)=>{
        const {w} = tally(s,i===0?[row,other]:[other,row]);
        return n + (w < 0 ? .45 : w === +(i !== s.red) ? 1 : 0);
      },0)/samples.length;
      return win + (row.length-1)*style.pair + (row.some(c=>c>=52)?style.joker:0) + Math.random()*.09;
    };
    s.sel = choices.map(row=>({row,gain:gain(row)})).sort((a,b)=>b.gain-a.gain)[0].row;
    const mixed = new Set(s.sel.map(suitKey)).size > 1;
    const tilt = mixed || (lv && h.some(c=>val(c)>=11) && !s.anomaly);
    s.roleCard = tilt ? pick(s.sel) : s.sel.slice().sort((a,b)=>val(b)-val(a))[0];
    act(s,'pose',tilt?'tilt':'flat');
  }
  function view(s) {
    const scores = sides.map(i=>`<div class="score ${s.turn===i?'on':''}"><div class="row">${seatPic(s,i)}<b>${who(s,i)}</b> ${sideName(s,i)}</div>${s.score[i]} 议点</div>`).join('');
    let body = '';
    if (s.j) {
      body = `<div class="flipin">${s.masks.map((m,i)=>`<div class="row"><span>${esc(s.lines[i])}</span>${cards(m.cards)}</div>`).join('')}${judged(s.j)}</div>
        <h2>${esc(s.result)}</h2>${s.over?'':`<p class="hint">${s.r>=s.cfg.rounds || s.pile.length<=s.masks.flatMap(m=>m.cards).length?'本轮后结算':s.nextAnomaly?'下轮异象 · 各算自己的牌':'下轮常规 · 按全场红黑计点'}</p>${btn('结算并继续　→','next','','primary')}`}`;
    } else if (!s.over) {
      const i = s.turn;
      body = `<h2>${who(s,i)} · ${sideName(s,i)}秘密扣牌</h2>
        <p class="hint">选 1–2 张，指定其中一张拟角。点横置或斜置即锁定。</p>
        <div class="hand">${s.h[i].map(c=>pc(c,'select',c,s.sel.includes(c))).join('')}</div>
        <div class="row">角色牌 ${s.sel.map(c=>btn((s.roleCard===c?'✓ ':'')+face(c),'role',c,s.roleCard===c?'on':'')).join('')||'· 尚未选牌'}</div>
        <div class="row">${btn('横置 · 锁定','pose','flat','primary',!s.sel.length)}${btn('斜置 · 锁定','pose','tilt','primary',!s.sel.length)}</div>
        <p class="hint">横置要求己方均点 ≤ 全场最大横置点数的一半。斜置要求自己另扣一张不同花色的牌。任一方未满足，下轮进入异象。</p>`;
    }
    return `<div class="stack"><div class="scores pair">${scores}</div><div class="panel stack felt lunar-board">
      <div class="gold">${s.anomaly?'☾ 异象轮 · 各看自己扣的牌':'◯ 常规轮 · 全场分色'}　/　余牌 ${s.pile.length}</div>${body}</div></div>`;
  }
  function valid(s) {
    if (typeof s.anomaly!=='boolean' || !sides.includes(s.red) || !['commit','result','done'].includes(s.phase) ||
        ![s.h,s.score,s.masks].every(a=>Array.isArray(a)&&a.length===2) ||
        !s.h.every(h=>Array.isArray(h)&&h.length>=2&&h.length<=4) ||
        !s.score.every(n=>Number.isInteger(n)&&n>=0&&n<=s.r) ||
        !Array.isArray(s.sel) || !Array.isArray(s.lines) ||
        s.j && (s.masks.some(m=>!m)||s.lines.length!==2||typeof s.nextAnomaly!=='boolean'||
          !s.lines.every(t=>typeof t==='string')||typeof s.result!=='string') ||
        !s.masks.every(m=>m===null || (['flat','tilt'].includes(m.pose) && Array.isArray(m.cards) && [1,2].includes(m.cards.length) && m.cards.includes(m.role)))) return false;
    const all = [...s.pile,...s.bin,...s.h.flat(),...(!s.j?s.masks.flatMap(m=>m?.cards||[]):[])];
    if (all.length!==54 || new Set(all).size!==54 || !all.every(c=>Number.isInteger(c)&&c>=0&&c<54)) return false;
    if (s.phase === 'commit') return !s.j && sides.includes(s.turn) && !s.masks[s.turn] &&
      !!s.masks[s.red]===(s.turn!==s.red) && s.sel.length<=2 && new Set(s.sel).size===s.sel.length &&
      s.sel.every(c=>s.h[s.turn].includes(c)) && (s.sel.length?s.sel.includes(s.roleCard):s.roleCard===null);
    return s.turn===-1 && (s.phase==='done' ? !!s.over : !!s.j && s.masks.every(Boolean));
  }
  return {title:'镜中异象',tagline:'暗面月宫 · 秘密拟角。让下一轮的镜子换一种算法。',min:2,max:2,seats:2,rounds:12,
    help:rules,init,act,view,bot,valid,end:s=>end(s)};
})();
