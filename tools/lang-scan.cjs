'use strict';
// 列出源码里所有会显示的中文，变量写成 {0}、{1}。用语法树提取，不靠正则猜引号。
// node --expose-internals tools/lang-scan.cjs          与 lang/en.json 比对，列出漏译（加 --unused 看多余条目）
// node --expose-internals tools/lang-scan.cjs --json f  把全部条目写到文件
const fs=require('node:fs'),path=require('node:path'),root=path.join(__dirname,'..');
let acorn;try{acorn=require('acorn')}catch{acorn=require('internal/deps/acorn/acorn/dist/acorn')}
const CJK=/[\u3400-\u9fff]/;
const entity={nbsp:'\u00a0',amp:'&',lt:'<',gt:'>',quot:'"',times:'×',middot:'·',hellip:'…',mdash:'—'};
const decode=t=>t.replace(/&(#\d+|\w+);/g,(m,k)=>k[0]==='#'?String.fromCodePoint(+k.slice(1)):entity[k]??m);
const tidy=t=>decode(t).replace(/[ \t\r\n]+/g,' ').trim();
// 把占位重新按出现次序编号，去掉首尾孤立的占位与标点。
const renumber=t=>{let n=0;return t.replace(/\u0001/g,()=>'{'+n+++'}')};
function pieces(raw){
  const out=[];
  if(/<[a-z/!][^>]*>?/i.test(raw)){
    for(const m of raw.matchAll(/\s(?:aria-label|title|placeholder|alt|label|data-tip|data-label)=(?:"([^"]*)"|'([^']*)')/g))out.push(m[1]??m[2]);
    out.push(...raw.replace(/<[a-z/!][^>]*>?/gi,'\u0002').split('\u0002'));
  }else out.push(raw);
  return out.map(tidy).filter(t=>CJK.test(t));
}
function scan(code,label,found){
  const tree=acorn.parse(code,{ecmaVersion:'latest',sourceType:'script',allowReturnOutsideFunction:true,allowAwaitOutsideFunction:true});
  const flat=n=>n.type==='Literal'&&typeof n.value==='string'?n.value:n.type==='TemplateLiteral'?n.quasis.map((q,i)=>q.value.cooked+(i<n.expressions.length?flat(n.expressions[i]):'')).join(''):
    n.type==='BinaryExpression'&&n.operator==='+'?flat(n.left)+flat(n.right):'\u0001';
  const add=t=>{for(const p of pieces(t)){const k=renumber(p);if(!found.has(k))found.set(k,label)}};
  const inner=n=>{ // 拼接链里的非字符串部分继续往下找
    if(n.type==='Literal')return;
    if(n.type==='TemplateLiteral')return n.expressions.forEach(inner);
    if(n.type==='BinaryExpression'&&n.operator==='+'){inner(n.left);inner(n.right);return}
    walk(n);
  };
  function walk(n){
    if(!n||typeof n.type!=='string')return;
    if(n.type==='Literal'){if(typeof n.value==='string'&&CJK.test(n.value))add(n.value);return}
    if(n.type==='TemplateLiteral'||n.type==='BinaryExpression'&&n.operator==='+'){add(flat(n));return inner(n)}
    if(n.type==='Property'&&!n.computed){walk(n.value);return}
    for(const k in n){const v=n[k];if(Array.isArray(v))v.forEach(x=>x&&walk(x));else if(v&&typeof v==='object'&&k!=='regex')walk(v)}
  }
  walk(tree);return found;
}
const build=fs.readFileSync(path.join(root,'build.js'),'utf8');
const list=name=>eval(new RegExp('const '+name+'=(\\[[^\\]]*\\])').exec(build)[1]);
// 角色提示词发给模型，不显示；原始笔记保留原文。
function catalogue(){
  const found=new Map();
  for(const n of list('SCRIPTS'))if(!['lang','manual-rules'].includes(n))scan(fs.readFileSync(path.join(root,'src',n+'.js'),'utf8'),n,found);
  for(const f of [...list('ONLINE'),'rooms/modes.js','rooms/worker.js'])scan(fs.readFileSync(path.join(root,f),'utf8').replace(/^export default/m,'const worker=').replace(/^export /gm,'').replace(/^import .*$/gm,''),path.basename(f,'.js'),found);
  for(const f of ['modes','specials','tour'])for(const {heading,shots} of require('../qa/manual-plan-'+f+'.cjs')){
    if(heading)found.set(tidy(heading),'plates');
    for(const s of shots)for(const t of [s.title,s.caption,...s.ann.map(a=>a.label)])if(CJK.test(t)&&!found.has(tidy(t)))found.set(tidy(t),'plates');
  }
  return found;
}
// 与 lang/en.json 比对。变量换成数字后仍留有汉字的算漏译；值为 null 的条目是有意保留的原文。
const same=t=>renumber(tidy(t).replace(/\{[^{}]{1,3}\}(?:\s*\{[^{}]{1,3}\})*/g,'\u0001'));
function compare(found=catalogue()){
  const groups=JSON.parse(fs.readFileSync(path.join(root,'lang/en.json'),'utf8')),flat=Object.assign({},...Object.values(groups));
  const {translate}=require('../src/lang.js').translator(flat);
  const kept=new Set(Object.keys(flat).filter(k=>flat[k]===null).map(same)),known=new Set([...found.keys()].map(same));
  const missing=[],unused=[];
  for(const [zh,from] of found){
    if(kept.has(same(zh)))continue;
    // 相邻的变量可能都有值，也可能有几个是空的，三种情形有一种全译出来就算有译文。
    const tries=[same(zh).replace(/\{\d+\}/g,'7'),zh.replace(/\{\d+\}/g,'7'),tidy(zh.replace(/\{\d+\}/g,''))].map(t=>translate(t));
    if(tries.every(t=>CJK.test(t)))missing.push({from,zh,out:tries[0]});
  }
  for(const [name,group] of Object.entries(groups))if(name!=='runtime')for(const zh of Object.keys(group))if(!known.has(same(zh)))unused.push(zh);
  return {missing,unused,total:found.size};
}
module.exports={catalogue,compare,scan,CJK};
if(require.main===module){
  const found=catalogue(),at=process.argv.indexOf('--json');
  if(at>0){fs.writeFileSync(process.argv[at+1],JSON.stringify([...found].map(([zh,from])=>({from,zh})),null,1));console.log(found.size+' 条');}
  else{
    const {missing,unused,total}=compare(found);
    for(const m of missing)console.log(`漏译 ${m.from} | ${m.zh.slice(0,160)} => ${m.out.slice(0,160)}`);
    if(process.argv.includes('--unused'))for(const zh of unused)console.log('源码里没有 | '+zh.slice(0,160));
    console.log(`源码 ${total} 条中文，漏译 ${missing.length} 条，词典里另有 ${unused.length} 条不在源码中`);
    if(missing.length)process.exitCode=1;
  }
}
