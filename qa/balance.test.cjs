'use strict';
// AI 三级难度与潮汐试炼/终极追问的实际对局统计（纯 VM 引擎，不依赖 DOM）。
// 玩家 0 = 固定参考电脑（深思 lv2）；玩家 1 = 被测试电脑（lv0/1/2）。
// 只通过公开行动接口推进。固定每档样本种子，便于复现统计差异，另可指定 BALANCE_SEED 交叉检验。
const assert = require('node:assert/strict');
const api = require('../testkit.js');
const { MODES, make } = api;
const N = +(process.env.BALANCE_N || 1200);
const baseSeed = Number(process.env.BALANCE_SEED ?? 20261226) >>> 0;
const realRandom = Math.random;
console.log('难度抽样种子', baseSeed);

const CASES = {
 classic: lv => ({ n: 2, humans: 1, level: lv, rounds: 16, opt: {} }),
 duel: lv => ({ n: 2, humans: 1, level: lv, rounds: 12, opt: { return: '1', target: 30 } }),
 trial: lv => ({ n: 2, humans: 1, level: lv, rounds: 12, opt: { return: '1', target: 30, trial: '1' } }),
 night: lv => ({ n: 2, humans: 1, level: lv, rounds: 8, opt: {} })
};

function play(id, cfg, refLv = 2, maxSteps = 12000) {
  const m = MODES[id], s = make(id, cfg);
  let steps = 0;
  while (!s.over && steps++ < maxSteps) {
    if (s.turn < 0) { m.act(s, 'next', ''); continue; }
    const saved = s.cfg.level;
    s.cfg.level = s.turn === 0 ? refLv : cfg.level;
    m.bot(s);
    s.cfg.level = saved;
  }
  assert(s.over && s.over.headline, `对局未结束 ${id} lv${cfg.level} r${s.r} ${s.phase}`);
  return { s, steps };
}

function run(id, key, lv, count) {
  const st = { id, key, lv, n: count, win: 0, draw: 0, loss: 0, rounds: 0, steps: 0, clear: 0, stageSum: 0, stopAt: {}, headline: {} };
  for (let k = 0; k < count; k++) {
    // 同一局号各档使用相同的初始牌堆，上一局的决策步数不影响下一次抽样。
    Math.random = seeded(baseSeed + k);
    const cfg = CASES[key](lv);
    const gid = key === 'trial' ? 'duel' : id;
    const { s, steps } = play(gid, cfg);
    st.rounds += s.r; st.steps += steps;
    const h = s.over.headline; st.headline[h] = (st.headline[h] || 0) + 1;
    if (key === 'trial') {
      if (h.includes('三幕通关')) { st.clear++; st.win++; }
      else {
        const m = /第 (\d) 幕/.exec(h); const at = m ? +m[1] : 1; st.stopAt[at] = (st.stopAt[at] || 0) + 1;
        if (s.winner === -1) st.draw++; else st.loss++;
      }
      st.stageSum += h.includes('三幕通关') ? 3 : +(/(\d) 幕/.exec(h)?.[1] || 1);
    } else if (key === 'night') {
      if (h.includes('通关')) { st.clear++; st.win++; } else { st.loss++; st.stopAt[s.night] = (st.stopAt[s.night] || 0) + 1; }
      st.stageSum += h.includes('通关') ? 3 : s.night;
    } else {
      const w = s.winner;
      if (w === 0) st.win++; else if (w === 1) st.loss++; else st.draw++;
    }
  }
  st.winRate = st.win / count; st.drawRate = st.draw / count; st.lossRate = st.loss / count;
  st.clearRate = st.clear / count; st.avgRounds = st.rounds / count; st.avgSteps = st.steps / count; st.avgStage = st.stageSum / count;
  return st;
}

const pct = x => (x * 100).toFixed(1) + '%';
const results = {};
for (const [id, key] of [['classic', 'classic'], ['duel', 'duel'], ['duel', 'trial'], ['night', 'night']]) {
  results[key] = [0, 1, 2].map(lv => run(id, key, lv, N));
  for (const r of results[key]) console.log(`${key.padEnd(7)} AI lv${r.lv} · 参考胜率 ${pct(r.winRate)} 平 ${pct(r.drawRate)} 负 ${pct(r.lossRate)} 通关 ${pct(r.clearRate)} · 平均轮 ${r.avgRounds.toFixed(2)} 步 ${r.avgSteps.toFixed(1)} 幕 ${r.avgStage.toFixed(2)} · 分布 ${JSON.stringify(r.key === 'classic' || r.key === 'duel' ? r.headline : r.stopAt)}`);
}

// 1. 经典／针锋相对：难度越高，参考玩家胜率严格下降且差距明显。
for (const key of ['classic', 'duel']) {
  const [a, b, c] = results[key].map(r => r.winRate);
  assert(a - b >= 0.10, `${key} lv0→lv1 区分度不足: ${pct(a)} → ${pct(b)}`);
  assert(b - c >= 0.04, `${key} lv1→lv2 区分度不足: ${pct(b)} → ${pct(c)}`);
}
// 2. 深思（lv2）对深思（参考）应大致均衡，不应因隐藏信息或数值加成一边倒。
for (const key of ['classic', 'duel']) {
  const r = results[key][2];
  assert(r.winRate > 0.35 && r.winRate < 0.65, `${key} lv2 镜像胜率异常: ${pct(r.winRate)}`);
}
// 3. 终极追问：休闲明显更易通关；第 2 幕起电脑自动升到深思，因此标准与深思的差距较小。
{
  const [r0, r1, r2] = results.night;
  assert(r0.clearRate - r1.clearRate >= 0.10, `night 通关率 lv0→lv1 差距不足: ${pct(r0.clearRate)} → ${pct(r1.clearRate)}`);
  assert(r0.clearRate - r2.clearRate >= 0.20, `night 通关率 lv0→lv2 差距不足: ${pct(r0.clearRate)} → ${pct(r2.clearRate)}`);
  assert(r1.clearRate >= r2.clearRate - 0.01, `night lv1 通关率不应明显低于 lv2: ${pct(r1.clearRate)} vs ${pct(r2.clearRate)}`);
  assert(r0.avgStage - r1.avgStage >= 0.25 && r1.avgStage - r2.avgStage >= 0.08, `night 平均幕数未随难度下降: ${r0.avgStage.toFixed(2)} / ${r1.avgStage.toFixed(2)} / ${r2.avgStage.toFixed(2)}`);
}
// 4. 潮汐试炼：第 2 幕起电脑自动升级，lv1 与 lv2 在后两幕难度相同；休闲应明显更易通关，平均幕数应递减。
{
  const [r0, r1, r2] = results.trial;
  assert(r0.clearRate - r1.clearRate >= 0.08 && r0.clearRate - r2.clearRate >= 0.08, `trial 通关率 lv0 应明显更高: ${pct(r0.clearRate)} / ${pct(r1.clearRate)} / ${pct(r2.clearRate)}`);
  assert(r1.clearRate >= r2.clearRate - 0.05, `trial lv1 通关率不应明显低于 lv2: ${pct(r1.clearRate)} vs ${pct(r2.clearRate)}`);
  assert(r0.avgStage - r1.avgStage >= 0.25 && r1.avgStage >= r2.avgStage - 0.04, `trial 平均幕数异常: ${r0.avgStage.toFixed(2)} / ${r1.avgStage.toFixed(2)} / ${r2.avgStage.toFixed(2)}`);
  assert(r0.clearRate > 0.08, `trial 参考玩家（深思）通关率过低: ${pct(r0.clearRate)}`);
}
// 5. 对局长度合理（不会无限拖延或一两步结束）。
for (const key of ['classic', 'duel', 'trial', 'night']) {
  for (const r of results[key]) { assert(r.avgRounds >= 1 && r.avgRounds <= 16, `${key} 平均轮数 ${r.avgRounds}`); assert(r.avgSteps < 8000, `${key} 步数 ${r.avgSteps}`); }
}

// 4. 静态与行为检查：深思 bot 的决策不读取对席隐藏手牌。
const src = MODES.duel.bot.toString();
assert(!/s\.h\[(?:o|1-i|1\s*-|\(1-i\))/.test(src), 'bot 源码出现对对席手牌的访问');
assert(!/s\.h\[[^\]]+\][^\n]*对席/.test(src));
assert(!/cfg\.(level|rounds|opt)\s*=/.test(src), 'bot 不应改写规则或难度加成');
assert(!/s\.hp\[[^\]]+\]\s*[-+]?=/.test(src), 'bot 不应直接改写信念（只能通过 act）');

function seeded(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
Math.random = realRandom;
let checked = 0;
try {
  for (let seed = 1; seed <= 40 && checked < 20; seed++) {
    Math.random = seeded(seed);
    const m = MODES.duel, cfg = CASES.duel(2), s = make('duel', cfg);
    // 推到电脑（玩家 1）的 commit 决策点
    let steps = 0;
    while (!s.over && steps++ < 400) {
      if (s.turn < 0) { m.act(s, 'next', ''); continue; }
      if (s.turn === 1 && s.phase === 'commit') break;
      const saved = s.cfg.level; s.cfg.level = s.turn === 0 ? 2 : 2; m.bot(s); s.cfg.level = saved;
    }
    if (s.over || s.phase !== 'commit' || s.turn !== 1) continue;
    const own = s.h[1], bin = s.bin;
    const pool = Array.from({ length: 54 }, (_, k) => k).filter(c => !own.includes(c) && !bin.includes(c));
    const size = s.h[0].length; if (!size || pool.length < size) continue;
    const mask = st => { const c = JSON.parse(JSON.stringify({ ...st, h: [null, st.h[1]] })); return JSON.stringify(c); };
    const A = JSON.parse(JSON.stringify(s));
    const B = JSON.parse(JSON.stringify(s));
    // B 的对席手牌换成完全不同的牌（张数不变），其余信息保持不变；两局使用同一随机序列。
    B.h[0] = pool.slice(0, size);
    if (JSON.stringify(A.h[0]) === JSON.stringify(B.h[0])) B.h[0] = pool.slice(size, size * 2);
    const rngA = seeded(seed * 977 + 13), rngB = seeded(seed * 977 + 13);
    Math.random = rngA; m.bot(A);
    Math.random = rngB; m.bot(B);
    assert.equal(mask(A), mask(B), '更换对席手牌后电脑决策发生变化（seed ' + seed + '）');
    checked++;
  }
} finally { Math.random = realRandom; }
assert(checked >= 10, '有效隐藏信息对照样本不足: ' + checked);
console.log(`BALANCE: ${N} 局/档 × 4 模式 × 3 档通过；隐藏手牌对照 ${checked} 组决策完全一致；难度分层与对局长度均在预期范围。`);
