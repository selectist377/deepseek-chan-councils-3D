'use strict';
// Real scene/camera/control logic with only the GPU renderer replaced.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {JSDOM}=require('jsdom'),THREE=require('../vendor/three.min.js');
const dom=new JSDOM('<body><canvas id="world3d"></canvas></body>',{pretendToBeVisual:true});
const w=dom.window,d=w.document,ctx=new Proxy({},{get:(o,k)=>o[k]||(()=>{}),set:(o,k,v)=>(o[k]=v,true)});
w.HTMLCanvasElement.prototype.getContext=()=>ctx;w.HTMLCanvasElement.prototype.setPointerCapture=()=>{};
let tick,renderedCamera,now=0;const frame=(delta=16)=>tick(now+=delta);
class Renderer{constructor(){this.capabilities={getMaxAnisotropy:()=>1}}setPixelRatio(){}setSize(){}render(s,c){renderedCamera=c}dispose(){}}
w.THREE={...THREE,WebGLRenderer:Renderer};w.WebGLRenderingContext=function(){};
const sandbox=vm.createContext({window:w,document:d,console,Math,Float32Array,Map,Set,Date,requestAnimationFrame:f=>(tick=f,1),cancelAnimationFrame(){}});
vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'../src/world.js'),'utf8'),sandbox);
let nearby;const W=w.DeepseaWorld;assert(W.init({onNear:h=>nearby=h}));frame();assert.equal(renderedCamera.position.y,1.7);
for(const id of Object.keys(W.SCENES)){
 W.enter(id,{view:'walk',position:{x:0,z:4.8,yaw:.1}});frame();
 for(const a of W._test.actors)assert(Math.abs(a.mesh.position.y-a.mesh.geometry.parameters.height/2-.05)<1e-9,'standing figure keeps feet above floor');
 const claude=W._test.actors.find(a=>a.id==='claude');assert.equal(claude.mesh.position.x,-3.6);assert.equal(claude.mesh.position.z,-8.2);
 assert(!W._test.collisions.some(c=>!c.chair&&Math.abs(c.x-claude.mesh.position.x)<c.w/2&&Math.abs(c.z-claude.mesh.position.z)<c.d/2),'Claude center clears furniture');
 assert(!W.sit('missing'));assert(!W.sit('2'),'far chair rejected');
 const before={...W.position};assert(W.sit('0'),'near chair can be seated');frame();assert.equal(W.seated,'0');assert.equal(renderedCamera.position.y,1.38);assert.equal(W.position.z,W._test.hotspots.find(h=>h.type==='chair'&&h.id==='0').z);
 const forward=new THREE.Vector3(0,0,-1).applyEuler(renderedCamera.rotation),toTable=new THREE.Vector3(-W.position.x,0,-W.position.z).normalize();assert(forward.dot(toTable)>.99,'seated camera faces table');
 const sitting={...W.position};W.move(1,1);frame();assert.deepEqual({...W.position},sitting,'seated movement is blocked');
 assert(W.stand());assert.deepEqual({...W.position},before);frame();assert.equal(renderedCamera.position.y,1.7);assert.equal(W.seated,null);assert(!W.stand());
 // 检查每间厅的 原画角色、两翼跳转、机台投影和所有可参观的摆件。
 assert(W._test.actors.every(a=>a.mesh.visible&&a.mesh.material.transparent&&!a.body));
 assert.equal(new Set(W._test.hotspots.filter(h=>h.type==='arcade').map(h=>h.id)).size,4);
 for(const side of ['west','east']){
  assert(W.goZone(side));frame();assert.equal(W.zone,side);assert(!W._test.hit(W.position.x,W.position.z));
  const machines=W._test.hotspots.filter(h=>h.type==='arcade'&&h.zone===side);assert.equal(machines.length,2);
  for(const m of machines){const p=W._test.project(m);assert(p);assert.equal(W._test.objectAt(p.x,p.y),m)}
 }
 for(const prop of ['cat','music','bar','fire','glass','light',...W._test.actors.map(a=>a.id)]){
  assert(W.visit(prop),id+' cannot visit '+prop);frame();
  assert.equal(nearby?.id,prop,id+' E at '+prop);
  const p=W._test.project(nearby);assert(p);assert.equal(W._test.objectAt(p.x,p.y),nearby);
 }
 assert(W.goZone('main'));assert(!W.visit('unknown'));assert(!W.goZone('unknown'));
 W.enter(id,{view:'table'});assert(!W.sit('0'));W.enter(id,{view:'walk',position:{x:0,z:8,yaw:0}});W.move(0,-1);frame(1000);assert(W.position.z<8&&W.position.z>7.7,'walk movement advances at bounded delta');W.move(0,0);
}
// 固定 125 Hz 输入采样，低画质会丢帧，两档走一秒的位置应基本相同。
const walkAt=eco=>{
 W.enter('hall',{view:'walk',position:{x:0,z:8,yaw:0}});W.setQuality(eco);
 W.move(0,0);frame(8);W.move(0,-1);
 for(let i=0;i<125;i++)frame(8);
 W.move(0,0);frame(40);return 8-W.position.z;
};
const full=walkAt(false),compact=walkAt(true);
console.log('WALK',full,compact);
assert(Math.abs(full-compact)<.0001&&full>3.25);
W.dispose();dom.window.close();console.log('WORLD CONTROLS: 12 scenes, Claude placement/feet, real sit/stand height, facing, distance guards, 72 prop visits, 84 character visits, 48 machine projections and movement passed. Renderer mocked; no GPU claim.');
