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
// 空位还得能从大厅走到。以 1/15 个单位采样，沿四个方向搜索可通行的地面。
function reachableFloor(){
 const scale=15,cols=32*scale+1,rows=20*scale+1,grid=new Uint8Array(cols*rows);
 const index=(x,z)=>Math.round((x+16)*scale)+Math.round((z+9)*scale)*cols;
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
  grid[j*cols+i]=W._test.hit(i/scale-16,j/scale-9)?0:1;
 }
 const queue=[index(0,8)];grid[queue[0]]=2;
 for(let head=0;head<queue.length;head++){
  const n=queue[head];
  for(const step of [-cols,cols,-1,1]){
   if((step===-1&&n%cols===0)||(step===1&&(n+1)%cols===0))continue;
   if(grid[n+step]===1){grid[n+step]=2;queue.push(n+step)}
  }
 }
 return (x,z)=>grid[index(x,z)]===2;
}
const counts={halls:0,props:0,actors:0,machines:0,plants:0};
for(const id of Object.keys(W.SCENES)){
 counts.halls++;
 W.enter(id,{view:'walk',position:id==='apparition'?{x:4.8,z:0,yaw:.1}:{x:0,z:4.8,yaw:.1}});frame();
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
  counts.machines+=machines.length;
  for(const m of machines){const p=W._test.project(m);assert(p);assert.equal(W._test.objectAt(p.x,p.y),m)}
 }
 for(const prop of ['cat','music','bar','fire','glass','wine','books',...(id==='harmony'?['piano']:[]),'light',...W._test.actors.map(a=>a.id)]){
  if(W._test.actors.some(a=>a.id===prop))counts.actors++;else counts.props++;
  assert(W.visit(prop),id+' cannot visit '+prop);frame();
  assert.equal(nearby?.id,prop,id+' E at '+prop);
  const p=W._test.project(nearby);assert(p);assert.equal(W._test.objectAt(p.x,p.y),nearby);
 }
 assert(W.goZone('main'));assert(!W.visit('unknown'));assert(!W.goZone('unknown'));
 // 从旧存档落进新盆心时就近站稳，再迎着花盆走，检查圆形边界。
 const plants=W._test.collisions.filter(c=>c.plant);
 const reachable=reachableFloor();
 assert.equal(plants.length,20,id+' floor pots');
 for(const c of plants){
  const zone=c.x< -8.93?'west':c.x>8.93?'east':'main';
  const distance=()=>Math.hypot(W.position.x-c.x,W.position.z-c.z);
  assert(W._test.hit(c.x,c.z));
  for(let i=0;i<36;i++){
   counts.plants++;
   const a=i*Math.PI/18;
   W.enter(id,{view:'walk',position:{x:c.x+.2*Math.cos(a),z:c.z+.2*Math.sin(a),yaw:.81}});
   const {x,z,yaw}=W.position;
   assert.equal(W.zone,zone);assert.equal(yaw,.81);
   assert(!W._test.hit(x,z)&&distance()<1.2&&reachable(x,z),id+' local recovery '+[c.x,c.z,i,x,z]);
  }
  const yaw=Math.atan2(W.position.x-c.x,W.position.z-c.z);
  W.enter(id,{view:'walk',position:{...W.position,yaw}});
  W.move(0,-1);frame(64);frame(64);W.move(0,0);
  assert(distance()>=c.w/2+.23-1e-6,id+' cannot walk through plant');
 }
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
W.dispose();dom.window.close();
assert.equal(counts.halls,16);
console.log('WORLD CONTROLS · 角色站姿、朝向、互动距离、参观路线、机台投影和盆栽碰撞恢复通过。采用模拟渲染器。',counts);
