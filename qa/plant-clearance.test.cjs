'use strict';
// 只在测试虚拟机中记录合批前的网格，正常游戏不用保留几千个零件的边界。
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict'),THREE=require('../vendor/three.min.js');
const ctx=new Proxy({},{get:(o,k)=>o[k]||(()=>{}),set:(o,k,v)=>(o[k]=v,true)});
const document={createElement:()=>({getContext:()=>ctx})},window={THREE,removeEventListener(){}};
const plants=[],solids=[],v=new THREE.Vector3();
const tolerance=1e-5;

function record(shape,matrix,plant){
 const part=new THREE.Box3(),vertices=shape.attributes.position;
 for(let i=0;i<vertices.count;i++){
  v.fromBufferAttribute(vertices,i).applyMatrix4(matrix);
  part.expandByPoint(v);
  if(plant)plant.radius=Math.max(plant.radius,Math.hypot(v.x-plant.center.x,v.z-plant.center.z));
 }
 if(plant){
  plant.parts.push(part);
  plant.bounds.union(part);
 }else solids.push(part);
}

// 在场景闭包内安装探针。与绘制共用变换矩阵，包括沙发、壁炉等嵌套坐标。
function installProbes(){
 const drawPot=potted,drawPart=batchPart,drawPlane=plane;
 let current=null;
 potted=function(x,y,z,...rest){
  current={center:worldPos(x,y,z),radius:0,bounds:new T.Box3(),parts:[]};
  plants.push(current);
  drawPot(x,y,z,...rest);
  current=null;
 };
 batchPart=function(...args){
  drawPart(...args);
  if(dest!==group&&dest!==roomParts)return;
  for(const [mat,zones] of batch){
   if(mat===shadowMat)continue;
   for(const parts of zones.values()){
    const part=parts.at(-1);
    if(!part||part.measured)continue;
    part.measured=true;
    record(part.shape,part.mx,current);
   }
  }
 };
 plane=function(...args){
  const mesh=drawPlane(...args);
  mesh.updateWorldMatrix(true,false);
  record(mesh.geometry,mesh.matrixWorld,null);
  return mesh;
 };
}

const source=['pictures','world'].map(file=>fs.readFileSync(path.join(__dirname,'../src/'+file+'.js'),'utf8')).join('\n');
const marker='window.DeepseaWorld=';
assert(source.includes(marker));
vm.runInNewContext(source.replace(marker,'('+installProbes+')();'+marker),
 {window,document,console,Math,Float32Array,Map,Set,plants,record,cancelAnimationFrame(){}});
const world=window.DeepseaWorld;
let count=0;
for(const id of Object.keys(world.SCENES)){
 plants.length=solids.length=0;
 world._test.build(id);
 assert.equal(plants.length,id==='apparition'?22:24,id);
 assert(solids.length>1000,id+' room geometry');
 const circles=world._test.collisions.filter(c=>c.plant);
 assert.equal(circles.length,20);
 for(const plant of plants){
  const {center,bounds,radius,parts}=plant;
  const label=id+' '+center.toArray().join(',');
  assert(parts.length>=12&&radius>0,label+' complete foliage');
  assert(Math.abs(bounds.min.y-center.y)<tolerance,label+' base height');
  const area=bounds.clone().expandByScalar(.01);
  const close=solids.filter(box=>box.intersectsBox(area));
  assert(close.some(box=>Math.abs(box.max.y-center.y)<.008&&
   box.min.x<=center.x&&center.x<=box.max.x&&box.min.z<=center.z&&center.z<=box.max.z),label+' supported');
  // 允许底面接触承托面。逐零件检查，避免把叶片之间的空隙当成实体。
  for(const part of parts){
   const inside=part.clone().expandByScalar(-tolerance);
   assert(!close.some(box=>inside.intersectsBox(box)),label+' clips a solid');
  }
  assert(!plants.some(other=>other!==plant&&bounds.intersectsBox(other.bounds)),label+' interlocking pots');
  for(const {mesh} of world._test.actors){
   const distance=Math.hypot(center.x-mesh.position.x,center.z-mesh.position.z);
   assert(distance>radius+mesh.geometry.parameters.width/2,label+' portrait rotation');
  }
  const collider=circles.find(c=>Math.hypot(center.x-c.x,center.z-c.z)<tolerance);
  if(center.y<.16)assert(collider&&radius<=collider.w/2+tolerance,label+' foliage outside walk boundary');
  else assert(!collider,label+' elevated pot blocks floor');
  count++;
 }
}
world.dispose();
console.log('PLANTS:',count,'placements passed support, clearance, portrait and collision checks.');
