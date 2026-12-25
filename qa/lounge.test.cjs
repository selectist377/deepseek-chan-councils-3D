'use strict';
// 挂钟、海风琴的纯逻辑检查。界面与声音在 lounge-browser.cjs 里用真实浏览器验证。
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const load=(name,global)=>vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/'+name+'.js'),'utf8')+';'+global,{btn:(t,a,v)=>`<button data-a="${a}" data-v="${v}">${t}</button>`,document:{},Date,Math,Object,Number,String,Array});
const clock=load('clock','InnClock'),piano=load('piano','InnPiano');
let n=0;const ok=(name,fn)=>{fn();n++;console.log('PASS',name)};
ok('三个主题各有代表时刻，整天只在三种天色间切换',()=>{
 for(const [k,m] of Object.entries(clock.marks))assert.equal(clock.themeAt(m),k);
 for(let m=0;m<1440;m++){assert(['bright','warm','night'].includes(clock.themeAt(m)));const d=clock.daylight(m);assert(d>=0&&d<=1)}
 assert.equal(clock.daylight(clock.marks.bright),1);assert.equal(clock.daylight(clock.marks.warm),.42);assert.equal(clock.daylight(clock.marks.night),0);
});
ok('日光逐分钟平滑过渡，跨过零点不跳变',()=>{for(let m=0;m<1440;m++)assert(Math.abs(clock.daylight(m)-clock.daylight(m+1))<.01,'minute '+m)});
ok('时刻可跨日换算，表针与读数一致',()=>{
 assert.equal(clock.wrap(-30),1410);assert.equal(clock.wrap(1470),30);assert.equal(clock.text(-30),'23:30');
 const a=clock.angles(15*60+30);assert(Math.abs(a.hour/Math.PI*180-105)<1e-9&&Math.abs(a.minute/Math.PI*180-180)<1e-9);
});
ok('旧存档只有主题时画面不变，坏数据回到主题对应时刻',()=>{
 for(const theme of ['bright','warm','night'])for(const raw of [undefined,null,{},{at:'x'},{at:-5},{at:9999},{at:NaN}])assert.equal(clock.themeAt(clock.restore(raw,theme).at),theme);
 assert.equal(clock.restore({at:1100},'warm').at,1100);assert.equal(clock.restore({at:1100},'bright').at,600);
 assert.equal(clock.restore({follow:true},'bright').follow,true);
});
ok('琴键覆盖三个八度加高音 Do，共 37 键',()=>{
 assert.equal(piano.HIGH-piano.LOW+1,37);assert.equal(piano.whites.length,22);
 const html=piano.panel(true);assert.equal((html.match(/data-note=/g)||[]).length,37);assert.equal(new Set(html.match(/data-note="\d+"/g)).size,37);
 assert(Math.abs(piano.pitch(69)-440)<1e-9);assert(Math.abs(piano.pitch(60)-261.63)<.01);
});
ok('示范曲都落在琴键范围内，键盘映射不冲突',()=>{
 for(const t of piano.tunes){assert(t.notes.length>5);for(const [k,b] of t.notes)assert(k>=piano.LOW&&k<=piano.HIGH&&b>0)}
 const v=Object.values(piano.typing);assert.equal(new Set(v).size,v.length);assert(!piano.typing.KeyZ&&!piano.typing.KeyX);
});
console.log(n+' lounge checks');
