'use strict';
// 不启动浏览器。使用随包的 Three.js 和游戏自己的布局，检查牌面、座位与漫游桌面。
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const THREE = require('../vendor/three.min.js');
const base = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(base, 'src', name + '.js'), 'utf8');
const window = {};
const ctx = new Proxy({}, {
  get(target, key) {
    if (key === 'createLinearGradient') return () => ({addColorStop() {}});
    return target[key] || (() => {});
  }
});
const document = {createElement: () => ({getContext: () => ctx})};
const side = {
  window, document, CourtArt: {pips: [], enabled: () => false}, Path2D: class {},
  val: c => c < 52 ? c % 13 + 1 : 0, face: String, rank: String, red: c => c < 26 || c === 53
};
for (const name of ['round-scene', 'round-social', 'table-cards']) {
  vm.runInNewContext(read(name), side, {filename: name});
}
const {RoundScene, RoundSocial, InnCards} = window;
const actors = ['deepseek','chatgpt','claude','gemini','qianwen','zhipu','grok','kimi','minimax','user'];
const moods = ['idle', 'play', ...Object.keys(RoundSocial.moods), ...Object.keys(RoundSocial.items)];
assert.equal(moods.length, 17);
const kit = require('../tools/moods.cjs');
assert.deepEqual([...kit.actors].sort(), [...actors].sort());
assert.deepEqual([...kit.names].sort(), [...moods].sort());
for (const actor of actors) {
  // 底图每行四格，每格 408 × 340。尺寸写在 AVIF 的 ispe 记录里。
  if (actor !== 'user') for (const [pose, count] of Object.entries(kit.cells)) {
    const buf = fs.readFileSync(path.join(base, 'characters', 'reactions', actor, pose + '.avif'));
    assert.equal(buf.subarray(4,12).toString(), 'ftypavif');
    const at = buf.indexOf('ispe');
    assert.equal(buf.readUInt32BE(at + 8), 408 * 4);
    assert.equal(buf.readUInt32BE(at + 12), Math.ceil(count / 4) * 340, '底图格数不匹配 ' + actor + '/' + pose);
    assert(buf.includes('urn:mpeg:mpegB:cicp:systems:auxiliary:alpha'), '底图没有透明背景 ' + actor + '/' + pose);
  }
  const seen = new Map();
  for (const pose of moods) {
    const [body, count, delay] = kit.clips[pose];
    assert(count >= 10 && delay >= 100);
    const frames = Array.from({length: count}, (_, i) => {
      const cell = kit.cell(pose, i);
      assert(cell >= 0 && cell < kit.cells[body], '取格越界 ' + pose + ' ' + i);
      return [actor === 'user' ? '' : body + cell, JSON.stringify(kit.step(pose, i) || 0)].join();
    });
    const art = kit.drawing(actor, pose, 192, 160);
    assert(!/NaN|undefined|Infinity/.test(art), '特效坐标异常 ' + actor + '/' + pose);
    if (art) assert.equal(art.split('viewBox="0 0 240 200"').length - 1, count);
    else assert(actor !== 'user' && ['idle', 'smile'].includes(pose), '缺少特效 ' + actor + '/' + pose);
    const cels = art.split('viewBox="0 0 240 200"').slice(1).map((x, i) => frames[i] + x);
    assert(new Set(art ? cels : frames).size >= 8, '动图缺帧 ' + actor + '/' + pose);
    const all = frames.join('|') + art;
    for (const [other, data] of seen) assert(data !== all, actor + ' 重复使用 ' + other);
    seen.set(pose, all);
  }
}
const total = 9;
for (const [kind, list] of [['word', RoundSocial.words.map((_,i) => i)],
  ['item', Object.keys(RoundSocial.items)], ['mood', Object.keys(RoundSocial.moods)]]) {
  for (const arg of list) {
    const text = RoundSocial.message(8, kind, arg);
    const msg = {role:'player', seat:0, text};
    assert.deepEqual({...RoundSocial.decode(msg,total)}, {from:0, target:8, kind, arg});
    for (const patch of [{role:'spectator'}, {seat:8}, {seat:-1}, {seat:9}, {text:text+'!'}]) {
      assert(!RoundSocial.decode({...msg,...patch}, total));
    }
    assert(!RoundSocial.decode(msg, 8));
  }
}
const toTwelve={role:'player',seat:10,text:RoundSocial.message(11,'word',0)};
assert.equal(RoundSocial.decode(toTwelve,12).target,11);
assert(!RoundSocial.decode(toTwelve,11));
for (let n = 2; n <= 12; n++) {
  const seats = Array.from({length:n}, (_,seat) => ({seat}));
  for (let viewer = -1; viewer < n; viewer++) {
    const {list,rx,rz} = RoundScene.layout(seats, viewer);
    assert.equal(new Set(list.map(s => s.seat)).size, n);
    assert.equal(list.filter(s => s.self).length, viewer < 0 ? 0 : 1);
    for (const a of list) {
      assert((a.x/rx)**2 + (a.z/rz)**2 > 1.11, '座位须在牌桌外');
      assert(Number.isFinite(a.anchor) && a.size > 0);
      for (const b of list) {
        if (a === b) continue;
        assert(Math.hypot(a.x - b.x,a.z - b.z) > 1.035, '两席太近 ' + n);
      }
    }
  }
}
for (const compact of [true,false]) {
  const pool = InnCards.atlas(THREE, null, compact), back = pool.shape(-1), faces = new Set();
  for (let i = 0; i < 54; i++) {
    const card = pool.shape(i);
    assert.equal(card, pool.shape(i));
    assert.notEqual(card, back);
    assert.equal(InnCards.fromLabel(String(i)), i);
    const {position,normal,uv} = card.attributes;
    assert(position.array.every(Number.isFinite) && normal.array.every(Number.isFinite));
    assert(uv.array.every(v => v > 0 && v < 1));
    faces.add(uv.getX(0) + '|' + uv.getY(0));
    for (let j = 0; j < position.count; j++) {
      if (position.getZ(j) >= 0) continue;
      assert.equal(uv.getX(j),back.attributes.uv.getX(j),'背面不能露出牌面');
      assert.equal(uv.getY(j),back.attributes.uv.getY(j));
    }
    card.computeBoundingBox();
    assert.equal(card.boundingBox.max.z - card.boundingBox.min.z,1);
  }
  assert.equal(faces.size,54);
  for (const c of [null, -1, 54, '0', undefined]) assert.equal(pool.shape(c),back);
  assert.equal(InnCards.fromLabel('暗牌'),-1);
  pool.dispose();
}

// 记录真实摆放调用，先算牌绕 Y 旋转后的外接矩形，再比较与筹码、杯盘、天球和罗盘的净距。
const world = read('world');
const rooms = vm.runInNewContext('('+world.split('const SCENES=')[1].split('};')[0]+'})');
const source = world.slice(world.indexOf('function scoreInlay('), world.indexOf('function whale('));
const blank = () => {};
function boxes(x,y,z,a,card) {
  const sin = Math.abs(Math.sin(a)), cos = Math.abs(Math.cos(a));
  return {x,z,bottom:y-.006,w:.135*cos+.192*sin,d:.192*cos+.135*sin,card};
}
function separated(a,b) {
  return Math.abs(a.x-b.x) > a.w+b.w || Math.abs(a.z-b.z) > a.d+b.d;
}
assert.equal(Object.keys(rooms).length,16);
for (const [id,room] of Object.entries(rooms)) {
  const cards=[], solids=[], chairs=[];
  const add = (x,z,r) => solids.push({x,z,r});
  const scope = {
    room, tau:2*Math.PI, half:Math.PI/2, collisions:[],
    cardTile: (...args) => cards.push(boxes(...args)),
    compass: (x,y,z,r) => add(x,z,r+.03),
    drink: (x,y,z) => add(x,z,.262),
    chair: (x,z) => chairs.push({x,z}),
    drum(x,y,z,r) {
      if (r === .098 && y < 1.23) add(x,z,r);
      if (r === .21) add(x,z,.25);
      if (r === .22) add(x,z,.47);
    },
    nest:(x,y,z,a,fn)=>fn(),pad:blank,shadow:blank,orb:blank,box:blank,gem:blank,soft:blank,hoop:blank
  };
  for (const name of 'walnut cherry wood rug gilt brushed honey brass seafoam indigo ivory coral pine dielectric lit'.split(' ')) scope[name]=0;
  vm.runInNewContext(source+'\nmainTable(room)',scope,{filename:id});
  assert.equal(cards.length,room.layout==='chess'?0:8);
  const long=room.layout==='feast';
  for (const a of cards) {
    assert(a.bottom>1.188 && a.bottom<1.199);
    assert(Math.abs(a.x)+a.w < (long?1.165:2.06));
    assert(Math.abs(a.z)+a.d < (long?2.7:1.46));
    for (const b of cards) if (a!==b) assert(separated(a,b),id+' 牌互相穿插');
    for (const b of solids) {
      const gap = Math.hypot(Math.max(0,Math.abs(a.x-b.x)-a.w),Math.max(0,Math.abs(a.z-b.z)-a.d))-b.r;
      assert(gap>.003,id+' 道具压住牌面');
    }
  }
  for (const a of solids) for (const b of solids) if (a!==b) {
    assert(Math.hypot(a.x-b.x,a.z-b.z)>a.r+b.r,id+' 道具相交');
  }
  const top=scope.collisions[0];
  if(['harmony','pursuit'].includes(id))assert.equal(chairs.length,8);
  if(id==='apparition')assert.equal(chairs.length,2);
  for(const {x,z} of chairs) {
    if(top.w===5.46) assert(Math.hypot(x,z)>2.71+.45);
    else assert(Math.abs(x)>top.w/2+.4||Math.abs(z)>top.d/2+.4);
  }
}
const pairs=[];
vm.runInNewContext(world.split('\n').find(l=>l.includes('cardTile(.318*k')),{
  cardTile:(...args)=>pairs.push(boxes(...args))
});
assert.equal(pairs.length,7);
for (const a of pairs) {
  assert(a.bottom>1.3225&&Math.abs(a.x)+a.w<1.209&&Math.abs(a.z)+a.d<.75);
  for(const b of pairs)if(a!==b)assert(separated(a,b));
}
console.log('围桌检查通过 · 16 厅与翻牌台，2–12 席，54 个牌面与统一牌背，170 段独立动作及互动范围');
