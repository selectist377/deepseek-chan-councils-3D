'use strict';
// 漫游集的脚本、图片与转义。
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),window={DEEPSEA_MEDIA:{},INN_COMICS:{}};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const names=['deepseek','chatgpt','claude','gemini','qianwen','zhipu','grok'];
const files=fs.readdirSync(path.join(root,'characters/comics')).sort();
for(const f of files)window.INN_COMICS[f.slice(0,-5)]='characters/comics/'+f;
vm.runInNewContext(fs.readFileSync(path.join(root,'src/comics.js'),'utf8'),{window,esc,cast:names.map(n=>[n,n.toUpperCase()]),document:{},btn:(t,a,v='')=>`<button data-a="${a}" data-v="${v}">${t}</button>`});
const C=window.InnComics;
assert(C.books.length>=8);assert.equal(new Set(C.books.map(b=>b.id)).size,C.books.length);
assert.deepEqual(files,[...C.art].map(k=>k+'.webp'),'漫画图片与脚本用到的人物一致');
for(const f of files){
  const b=fs.readFileSync(path.join(root,'characters/comics',f));
  assert.equal(b.toString('latin1',8,12),'WEBP',f);assert.equal(b.readUIntLE(24,3)+1,408,f);assert.equal(b.readUIntLE(27,3)+1,340,f);assert(b[20]&16,f+' 需要透明底');assert(b.length<90000,f);
}
const seen=new Set();
for(const book of C.books){
  assert.equal(book.panels.length,4,book.id);
  for(const p of book.panels){
    assert(['bar','table','warm','night','fire','mind','speed'].includes(p.bg));
    assert(p.cast.length>=1&&p.cast.length<=3);assert(!p.prop||C.props[p.prop],p.prop);
    assert.equal(new Set(p.cast.map(c=>c[2])).size,p.cast.length,'同一位置不能站两个人');
    for(const [id,pose,at] of p.cast){assert(names.includes(id)&&C.poseNames[pose]&&'lcr'.includes(at));seen.add(id)}
    for(const [id,text,at,kind] of p.say){assert(names.includes(id)&&'lcr'.includes(at));assert(text.length>0&&text.length<=48,text);assert(!kind||['think','shout','mail'].includes(kind))}
  }
}
assert.equal(seen.size,7,'七位角色都要出场');
const html=C.books.map((_,i)=>C.page(i)).join('')+C.shelf(id=>id==='think');
assert(!html.includes('src=""')&&!html.includes('undefined'));assert.equal((html.match(/<figure/g)||[]).length,C.books.length*4);
assert.match(html,/已读 1 \/ 8 话/);assert(!C.page(0).includes('上一话')&&!C.page(C.books.length-1).includes('下一话'));
console.log('漫游集检查通过 · '+C.books.length+' 话、'+files.length+' 张人物图');
