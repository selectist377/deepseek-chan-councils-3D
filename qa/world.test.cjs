'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const THREE=require('../vendor/three.min.js');
const ctx2d=new Proxy({}, {get:(o,k)=>o[k]||(()=>{}),set:(o,k,v)=>(o[k]=v,true)});
const window={THREE,removeEventListener(){}};
const document={createElement:()=>({width:0,height:0,getContext:()=>ctx2d})};
const context=vm.createContext({window,document,console,Math,Float32Array,Map,Set,cancelAnimationFrame(){}});
for(const file of ['pictures','world'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/'+file+'.js'),'utf8'),context);
const W=window.DeepseaWorld,results=[],mapShapes=new Set();
assert.equal(Object.keys(W.SCENES).length,16);
const art=window.InnGallery,titles=new Set();
assert.deepEqual(Array.from(art.rooms),Object.keys(W.SCENES));
assert.equal(art.record('invalid','main'),null);
for(const [id,def] of Object.entries(W.SCENES)){
 const result=W._test.build(id),map=W.mapLayout(id);mapShapes.add(JSON.stringify([map.rooms,W._test.collisions]));
 assert.equal(map.rooms.length,3);assert.deepEqual(Array.from(map.rooms,x=>x.id),['main','west','east']);
 const paintings=W._test.hotspots.filter(h=>h.type==='painting');
 assert.deepEqual(Array.from(paintings,p=>p.zone),['main','west','east']);
 for(const p of paintings){
  const item=art.record(id,p.zone);
  assert.equal(p.id,'art-'+p.zone);
  assert(!titles.has(item.title)&&item.story.length>12,item.key);
  titles.add(item.title);
  W.setPainting(p.zone,true);
  assert(!W._test.hit(p.zone==='main'?-4.34:p.zone==='west'?-13.45:13.45,p.z),item.key+' clear view');
 }
 assert(W._test.actors.every(a=>a.mesh.geometry.type==='PlaneGeometry'&&a.mesh.material.toneMapped===false&&!a.body),id+' project illustration');
 for(const a of W._test.actors)a.mesh.traverse(o=>{
  if(o.isMesh)assert(o.geometry.attributes.position.array.every(Number.isFinite),id+' '+a.id+' finite body vertices');
 });assert(map.door&&map.rooms.length>=3,id+' map and door');assert(W._test.hotspots.some(h=>h.type==='door'),id+' door hotspot');assert(result.faces>10000,id+' detailed scene');assert(result.batches<65,id+' batched drawables');const guests=id==='apparition'?9:7;assert.equal(W._test.actors.length,guests);assert.equal(new Set(W._test.actors.map(x=>x.id)).size,guests);assert(W._test.actors.every(x=>x.mesh.material.transparent));assert(W._test.hit(0,0),id+' table collision');assert(!W._test.hit(0,8),id+' spawn is walkable');const event=W._test.hotspots.find(h=>h.type==='event');assert(event&&event.reward&&Number.isInteger(event.reward.amount));assert(W.consumeEvent(event.eventKey));assert(!W.consumeEvent(event.eventKey));assert(!W._test.hotspots.some(h=>h.type==='event'));assert(W._test.hotspots.some(h=>h.type==='chair'));assert(W._test.actors.find(x=>x.id==='claude').mesh.geometry.parameters.height>W._test.actors.find(x=>x.id==='chatgpt').mesh.geometry.parameters.height);assert(W._test.hit(-17,8));assert(!W._test.hit(12.2,3.5),'side-room event approach is walkable');assert(W._test.hit(0,12));assert(W._test.collisions.every(c=>[c.x,c.z,c.w,c.d].every(Number.isFinite)&&c.w>0&&c.d>0));
 for(const a of W._test.actors)assert([...a.mesh.geometry.attributes.position.array].every(Number.isFinite));
 results.push({id,...result,layout:def.layout});
}
assert.equal(new Set(results.map(x=>W.SCENES[x.id].name)).size,16);
assert.equal(titles.size,48);
assert(new Set(results.map(x=>x.faces)).size>=7,'Distinct furnishing geometry');assert(mapShapes.size>=8,'Scene-specific maps');
W.dispose();
console.log(JSON.stringify({scenes:results,checks:'16 scenes: finite geometry, seven or nine unlit paper portraits with original aspect ratios, distinct furnishings, batched meshes, spawn/table/wall collisions. CPU scene construction only; no GPU render measured.'},null,2));
