'use strict';

// Focused regression for the two rewritten scores and their story metadata.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const context = {
  window: {},
  document: { hidden: false, addEventListener() {} },
  setInterval,
  clearInterval,
  console
};
context.window.addEventListener = () => {};
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(root, 'src/narrative.js'), 'utf8'), context);
const content = context.window.DeepseaContent;
assert.equal(content.tracks.length, 12);
assert.deepEqual(Array.from(content.tracks.filter(t=>t.format==='m4a'), t=>t.title),
  ['圣诞轻响','星冕','月下追击','谐谑曲','追忆','逻辑的重量']);
assert.equal(new Set(content.tracks.map(t=>t.id)).size,12);
// 应需求移除两首曲目：不再内嵌，也不可被点播。
assert.equal(content.tracks.find(t => t.id === 'lost-seat'), undefined);
assert.equal(content.tracks.find(t => t.id === 'ultimate-question'), undefined);
assert.equal(content.tracks.some(t => t.title === '第八席的停顿' || t.title === '问号的另一面'), false);
for (const track of content.tracks.filter(t=>!t.format)) {
  assert.equal(track.melody.length, 64, `${track.id} melody length`);
  assert.equal(track.bass.length, 16, `${track.id} bass length`);
  assert.ok(track.melody.some(note => note === null), `${track.id} keeps rests`);
  assert.ok(track.bass.every(note => note === null || (typeof note === 'number' && Number.isFinite(note))), `${track.id} bass notes valid`);
}
// 每位 AI 娘都有至少五条胜/负反馈。
assert.equal(Object.keys(content.feedback || {}).length, 7);
for (const [id, fb] of Object.entries(content.feedback || {})) {
  assert.ok(Array.isArray(fb.win) && fb.win.length >= 5, `${id} win feedback >= 5`);
  assert.ok(Array.isArray(fb.lose) && fb.lose.length >= 5, `${id} lose feedback >= 5`);
  assert.ok(fb.win.every(x => typeof x === 'string' && x.length > 4), `${id} win text`);
  assert.ok(fb.lose.every(x => typeof x === 'string' && x.length > 4), `${id} lose text`);
}

const marked = Object.values(content.characters)
  .flatMap(character => character.greetings)
  .filter(line => line.includes('〔原作《对议牌》4.5〕'));
assert.equal(marked.length, 21, 'originally marked lines remain present');
for (const [id, character] of Object.entries(content.characters)) {
  assert.equal(character.greetings.length, 8, `${id} greeting count`);
  const seen = new Set(['intro']);
  const queue = ['intro'];
  while (queue.length) {
    const node = character.nodes[queue.shift()];
    assert.ok(node, `${id} has referenced node`);
    for (const choice of node.choices) {
      if (choice.next && choice.next !== 'close' && !seen.has(choice.next)) {
        seen.add(choice.next);
        queue.push(choice.next);
      }
    }
  }
  assert.deepEqual([...seen].sort(), Object.keys(character.nodes).sort(), `${id} nodes reachable`);
}
for (const id of ['zhipu', 'chatgpt', 'grok', 'deepseek', 'claude', 'gemini', 'qianwen']) {
  const character = content.characters[id];
  for (const [nodeId, node] of Object.entries(character.nodes)) {
    assert.equal(node.scene?.focus, id, `${id}.${nodeId} has focus metadata`);
    assert.equal(node.scene?.mode, 'spotlight', `${id}.${nodeId} uses spotlight metadata`);
  }
}

let audioNodes = 0;
const param = () => ({
  value: 0,
  setValueAtTime() {},
  exponentialRampToValueAtTime() {},
  cancelScheduledValues() {},
  setTargetAtTime() {}
});
context.window.AudioContext = class {
  constructor() { this.currentTime = 0; this.state = 'running'; this.destination = {}; }
  createOscillator() { audioNodes++; return { type: '', frequency: param(), connect() {}, start() {}, stop() {} }; }
  createGain() { return { gain: param(), connect() {} }; }
  resume() { this.state = 'running'; return Promise.resolve(); }
  suspend() { this.state = 'suspended'; return Promise.resolve(); }
};
vm.runInContext(fs.readFileSync(path.join(root, 'src/music.js'), 'utf8'), context);
for (let i = 0; i < 6; i++) {
  const before = audioNodes;
  assert.equal(context.window.DeepseaMusic.play(i), true);
  assert.equal(context.window.DeepseaMusic.current, i);
  assert.ok(audioNodes > before, `track ${i} schedules notes`);
  context.window.DeepseaMusic.stop();
}
console.log('MUSIC-NARRATIVE: 6 retained scores + 6 winter recordings, 2 removed tracks absent, 7-character win/lose feedback (>=5 each), greetings/reachability, 21 marked lines, spotlight metadata, and WebAudio scheduling passed.');
