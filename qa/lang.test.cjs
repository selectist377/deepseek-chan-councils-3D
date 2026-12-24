'use strict';
// 英文词典与翻译函数。node qa/lang.test.cjs
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const root=path.join(__dirname,'..'),{translator,CJK}=require('../src/lang.js');
const groups=JSON.parse(fs.readFileSync(path.join(root,'lang/en.json'),'utf8')),flat=Object.assign({},...Object.values(groups));
const hole=/\{[^{}]{1,3}\}/g,shown=Object.entries(flat).filter(([,en])=>en!==null),fresh=()=>translator(flat);

// 源码里会显示的中文都要有译文。
console.log(execFileSync(process.execPath,['--expose-internals',path.join(root,'tools/lang-scan.cjs')],{encoding:'utf8'}).trim());

// 译文里不能留汉字，也不能写出原文没有的占位。
for(const [zh,en] of shown){
  assert(typeof en==='string'&&en.trim(),'空译文 '+zh);
  assert(!CJK.test(en.replace(hole,'')),'译文夹着汉字 '+zh);
  const holes=new Set(zh.match(hole)||[]);
  for(const h of en.match(hole)||[])assert(holes.has(h),'多出占位 '+h+' '+zh);
}
{
  const {translate}=fresh(),fill=['3','7','12','Gemini','2'];
  for(const [zh] of shown){let k=0;const out=translate(zh.replace(hole,()=>fill[k++%5]));assert(!CJK.test(out),zh+' => '+out)}
}

// 拼接出来的句子、单复数、人称和空格。
const {translate,missing}=fresh();
for(const [zh,en] of [
  ['3 号席 · 行动','Seat 3 · acting'],['挑战者方执红','Challengers play Red'],['确认落子','Confirm placement'],
  ['Qwen · 千问','Qwen'],['Claude · 向日葵','Claude · Sunflower'],['第 1 / 5 轮','Round 1 / 5']
])assert.equal(translate(zh),en);
assert.equal(translate('Gemini'),'Gemini');assert.equal(missing.size,0);
assert.equal(translate('我叫小明，今天吃了火锅',true),'我叫小明，今天吃了火锅','玩家写的话原样保留');
assert.equal(translate('  返回大厅 '),'  Home ','首尾空白不变');

// 固定随机数，每种玩法各打几局，规则界面和记录里都不能剩汉字。
let seed=20261224;Math.random=()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const {MODES,make,rnd,pick,HarmonyTalk}=require('../testkit.js'),play=fresh(),texts=new Set();
const entity={nbsp:'\u00a0',amp:'&',lt:'<',gt:'>',quot:'"',times:'×',middot:'·',hellip:'…',mdash:'—'};
const take=raw=>{
  const t=String(raw??'').replace(/&(#\d+|\w+);/g,(m,k)=>k[0]==='#'?String.fromCodePoint(+k.slice(1)):entity[k]??m);
  if(!CJK.test(t)||texts.has(t))return;texts.add(t);play.translate(t);
};
const page=html=>{
  for(const m of html.matchAll(/\s(?:aria-label|title|placeholder|alt|label|data-tip)="([^"]*)"/g))take(m[1]);
  html.replace(/<[a-z/!][^>]*>/gi,'\u0002').split('\u0002').forEach(take);
};
for(const [id,m] of Object.entries(MODES)){
  page(m.help||'');page(m.options||'');[m.title,m.tagline,m.desc].forEach(take);
  for(let k=0;k<6;k++){
    const opt={};
    for(const [,name,body] of (m.options||'').matchAll(/<select name="(\w+)"[^>]*>([^]*?)<\/select>/g))opt[name]=pick([...body.matchAll(/value="([^"]*)"/g)].map(x=>x[1]));
    for(const [,name] of (m.options||'').matchAll(/type="checkbox"[^>]*name="(\w+)"/g))if(!rnd(3))opt[name]='1';
    if(!('target' in opt)&&/name="target"/.test(m.options||''))opt.target='12';
    const n=m.sizes?pick(m.sizes):m.min+rnd(m.max-m.min+1),s=make(id,{n,humans:1,level:k%3,cast:k%7,opt});
    for(let i=0;!s.over&&i<400;i++){page(m.view(s));if(s.turn===-1)m.act(s,'next','');else m.bot(s);s.log.forEach(take)}
    page(m.view(s));if(s.over)[s.over.headline,s.over.detail,s.over.text].forEach(take);
  }
}
HarmonyTalk.topics.flat().forEach(take);
assert.deepEqual([...play.missing].slice(0,8),[],'自动对局里有没译出的文字');
console.log(`词典 ${shown.length} 条，自动对局看过 ${texts.size} 段文字，没有漏译`);

// 英文聊天能听懂，中文照旧。
const code=['core','voices'].map(n=>fs.readFileSync(path.join(root,'src',n+'.js'),'utf8')).join('\n');
const Voices=Function('sound','say',code+'\nreturn TableVoices;')(()=>{},()=>{});
assert.match(Voices.hear("I'm red"),/我是红方/);assert.match(Voices.hear('what about policies?'),/方针.*？/);
assert.equal(Voices.hear('你好'),'你好');assert.equal(Voices.hear('123'),'123');
for(const text of ["what's your play style?",'are you lying?','hello','thanks'])for(let i=0;i<7;i++){
  const line=translate(Voices.reply(i,{text,mode:'harmony',turn:i}));assert(line&&!CJK.test(line),text+' => '+line);
}
console.log('英文词典、拼句、自动对局与聊天测试通过');
