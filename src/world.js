/* 对议牌 — locally bundled Three.js; geometry, textures and lighting are generated here. */
(()=>{
'use strict';
const T=window.THREE;
const SCENES={
 hall:{name:'酒馆大厅',sub:'潮声留在门外，问题留在杯中。',wood:0x4b2926,cloth:0x234e4e,glow:0xffbe73,sea:0x123c59,layout:'tavern',track:0},
 night:{name:'深海审议厅',sub:'终极追问 · 最后一盏灯',wood:0x242f49,cloth:0x214953,glow:0x7fe3e6,sea:0x092a46,layout:'council',track:1},
 classic:{name:'初见牌桌',sub:'经典对议 · 先听懂，再落牌',wood:0x56312a,cloth:0x244f4a,glow:0xffbc77,sea:0x193951,layout:'tavern',track:0},
 duel:{name:'赤潮决斗室',sub:'针锋相对 · 红与黑的距离',wood:0x3d202c,cloth:0x56273d,glow:0xff9580,sea:0x2a1838,layout:'duel',track:2},
 orbit:{name:'环星棋阁',sub:'旋驻言棋 · 每一步都改变星轨',wood:0x233348,cloth:0x294354,glow:0xc4b5ff,sea:0x171b42,layout:'chess',track:3},
 team:{name:'双桥议廊',sub:'纵横控辩 · 与另一席并肩',wood:0x25413e,cloth:0x254a40,glow:0xc7dfa0,sea:0x123b3d,layout:'bridge',track:4},
 referee:{name:'潮汐裁判庭',sub:'誉谤谋争 · 高台也要听见回声',wood:0x38333c,cloth:0x3c3854,glow:0xf2d5a5,sea:0x23334b,layout:'court',track:5},
 salon:{name:'群声圆厅',sub:'群席联议 · 六只杯子，一个问题',wood:0x4a302f,cloth:0x345250,glow:0xffcf8c,sea:0x183d49,layout:'salon',track:4},
 guess:{name:'观潮测候台',sub:'旁敲侧击 · 信息也有价格',wood:0x27384b,cloth:0x293a5a,glow:0xa9d8f7,sea:0x143d61,layout:'observatory',track:3},
 solo:{name:'沉书档案室',sub:'孤芳自赏 · 独自校准一场潮汐',wood:0x3f302c,cloth:0x32423b,glow:0xe8c99b,sea:0x162e3a,layout:'archive',track:5},
 mirror:{name:'无声镜室',sub:'自我重演 · 对面也是你',wood:0x303846,cloth:0x3b455c,glow:0xcec8ee,sea:0x213b59,layout:'mirror',track:5},
 heart:{name:'蔷薇夜阁',sub:'倾心夜 · 今天想问你一句话',wood:0x512938,cloth:0x773952,glow:0xffb7a6,sea:0x422847,layout:'heart',track:0},
 banquet:{name:'荒宴长厅',sub:'荒宴记 · 看得见彼此，看不清自己',wood:0x332727,cloth:0x4a3038,glow:0xf2b179,sea:0x302939,layout:'feast',track:3},
 harmony:{name:'合韵乐馆',sub:'风华合韵 · 同奏一席，谁执尾声',wood:0x462439,cloth:0x284752,glow:0xffcc83,sea:0x262643,layout:'concert',track:5},
 pursuit:{name:'追潮王庭',sub:'永恒追讨 · 八道脚步，一张王座',wood:0x3a1f31,cloth:0x4a2440,glow:0xffa56e,sea:0x2d1d3c,layout:'throne',track:2},
 apparition:{name:'暗面月宫',sub:'镜中异象 · 星光照见另一手牌',wood:0x2d2852,cloth:0x172e58,glow:0xffdf8d,sea:0x1d204e,layout:'lunar',track:3}
};
let renderer,scene,camera,group,active='hall',view='walk',raf=0,last=0,elapsed=0,blocked=false,supported=false,dead=false;
let config={},batch=new Map(),collisions=[],actors=[],hotspots=[],particles,sea,look={yaw:0,pitch:0},position={x:0,z:8},keys=new Set(),move={x:0,y:0},drag=null,near=null,seated=null,seatReturn=null,sceneEvent=null,eventConsumed=false;
let resources=new Set();const images=new Map();let mapButton,mapPanel,mapCanvas,mapOpen=false,mapLastDraw=0;
// 鲸灯酒馆：静态零件按材质合批，独立保留需要转动的模型和角色。
const LIGHTING={
 bright:{bg:0x89bce2,fog:0x7fbfd2,hemi:1.85,key:2.05,lamp:44,fill:38,exposure:1.12},
 warm:{bg:0x654865,fog:0xb77658,hemi:1.42,key:1.32,lamp:66,fill:32,exposure:1.05},
 night:{bg:0x102641,fog:0x294b79,hemi:1.02,key:.77,lamp:37,fill:22,exposure:1}
};
let theme='bright',animators=[],windowMaps=[];
let catUntil=-10,fireOn=true,navSpots=[],focus=null,activeZone='',markerRoot=null;
const reduced=()=>document.body?.classList?.contains('no-motion')||reduceMedia?.matches;
const tau=Math.PI*2,half=Math.PI/2,ids=['deepseek','chatgpt','claude','gemini','qianwen','zhipu','grok','kimi','minimax'];
const brass=0xe4a652,gilt=0xffd385,walnut=0x502935,cherry=0x8b4540,honey=0xb96642,ivory=0xffebc7,
 seafoam=0x53d3bf,pine=0x126378,indigo=0x213452,ink=0x19223b,coral=0xd75658,leaf=0x319578;
let wood,rug,palette,dielectric,lit,brushed,shadowMat,glareMat,seed;
let frame=new T.Matrix4(),dest,baseGeom;
function keep(v){resources.add(v);return v}
function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
function worldPos(x,y,z){return new T.Vector3(x,y,z).applyMatrix4(frame)}
function nest(x,y,z,yaw,draw,rx=0,rz=0){
 const save=frame;
 frame=save.clone().multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,yaw,rz,'YXZ')).setPosition(x,y,z));
 draw();frame=save;
}
function model(parent,x,y,z,draw){
 const old=[dest,batch,frame];
 const node=new T.Group();
 node.position.copy(worldPos(x,y,z));node.quaternion.setFromRotationMatrix(frame);
 parent.add(node);dest=node;batch=new Map();frame=new T.Matrix4();
 draw(node);finishBatch();[dest,batch,frame]=old;return node;
}
// 共用零件的顶点数据。先按区域和材质记变换，最后一次分配连续数组。
function batchPart(shape,color,x,y,z,w,h,d,a=0,b=0,c=0,material=dielectric){
 const mx=new T.Matrix4().makeRotationFromEuler(new T.Euler(a,b,c,'YXZ'));
 mx.scale(new T.Vector3(w,h,d));mx.setPosition(x,y,z);mx.premultiply(frame);
 const xx=mx.elements[12],zz=mx.elements[14];
 let part=0;
 if(dest===group&&material!==shadowMat){
  // 两个侧厅以及牌桌前后方可分别被相机裁去。
  const wing=xx< -8.98?0:xx>8.98?2:1;
  part=wing*3+(zz< -2.5?0:zz>4.8?2:1);
 }
 if(!batch.has(material))batch.set(material,new Map());
 const byZone=batch.get(material);
 if(!byZone.has(part))byZone.set(part,[]);
 byZone.get(part).push({shape,mx,color});
}
// 低负载档保留每一件摆设，只简化曲面索引。顶点、颜色和碰撞体与原画质共用。
const lighter=new WeakMap();
function compactIndex(g){
 if(lighter.has(g))return lighter.get(g);
 const small=[],p=g.parameters||{},src=g.index?.array;
 const reducedSegments=(n,min)=>Array.from({length:Math.max(min,Math.ceil(n*.54))+1},(_,i)=>Math.round(i*n/Math.max(min,Math.ceil(n*.54))));
 if(g.type==='SphereGeometry'||g.type==='TorusGeometry'){
  const ball=g.type==='SphereGeometry',cols=ball?Math.floor(p.widthSegments):p.tubularSegments;
  const rows=ball?Math.floor(p.heightSegments):p.radialSegments;
  const xs=reducedSegments(cols,5),ys=reducedSegments(rows,4);
  for(let i=1;i<xs.length;i++)for(let j=1;j<ys.length;j++){
   const a=ys[j-1]*(cols+1)+xs[i-1], b=ys[j-1]*(cols+1)+xs[i],c=ys[j]*(cols+1)+xs[i-1],d=ys[j]*(cols+1)+xs[i];
   if(ball){if(j>1)small.push(b,a,d);if(j<ys.length-1)small.push(a,c,d)}
   else small.push(c,a,d,a,b,d);
  }
 }else if(g.type==='CylinderGeometry'&&p.heightSegments===1&&p.radialSegments>=7){
  const n=p.radialSegments,xs=reducedSegments(n,5);
  for(let i=1;i<xs.length;i++){
   const a=xs[i-1],b=xs[i];
   small.push(a,a+n+1,b,a+n+1,b+n+1,b);
   for(const part of g.groups){
    if(!part.materialIndex)continue;
    const at=part.start+3*a,bt=part.start+3*(b-1);
    if(part.materialIndex===1)small.push(src[at],src[bt+1],src[at+2]);
    else small.push(src[bt],src[at+1],src[at+2]);
   }
  }
 }
 const out=small.length&&small.length<src.length?small:null;
 lighter.set(g,out);return out;
}
function tuneMesh(g,lean){
 const lod=g.userData?.lod;
 if(!lod||lod.lean===lean)return;
 const current=lean?lod.low:lod.full;
 g.index.array.set(current);g.index.needsUpdate=true;
 g.setDrawRange(0,current.length);lod.lean=lean;
}
function tuneScene(lean){
 if(!scene)return;
 scene.traverse(m=>{if(m.geometry)tuneMesh(m.geometry,lean)});
}

function finishBatch(){
 const position=new T.Vector3(),normal=new T.Vector3(),normalMatrix=new T.Matrix3(),paint=new T.Color();
 for(const [material,parts] of batch){
  const parent=parts.size===1?dest:new T.Group();
  if(parent!==dest)dest.add(parent);
  for(const items of parts.values()){
   let vertices=0,total=0;
   for(const {shape:g} of items){vertices+=g.attributes.position.count;total+=g.index?.count||g.attributes.position.count}
   const combined=keep(new T.BufferGeometry());
   const indices=vertices>65535?new Uint32Array(total):new Uint16Array(total);
   const v=new Float32Array(vertices*3),n=new Float32Array(vertices*3),rgb=new Float32Array(vertices*3);
   const uv=material.map?new Float32Array(vertices*2):null;
   let offset=0,index=0,low=0;
   const lean=new indices.constructor(total);
   for(const {shape:g,mx,color} of items){
    const attrs=g.attributes,count=attrs.position.count;
    const length=g.index?.count||count,src=g.index?.array;
    for(let k=0;k<length;k++)indices[index++]=offset+(src?src[k]:k);
    const simple=compactIndex(g);
    if(simple){for(let j=0;j<simple.length;j++)lean[low++]=offset+simple[j]}
    else{lean.set(indices.subarray(index-length,index),low);low+=length}
    normalMatrix.getNormalMatrix(mx);paint.set(color);
    if(uv)uv.set(attrs.uv.array,offset*2);
    for(let j=0;j<count;j++){
     const base=3*(offset+j);
     position.fromBufferAttribute(attrs.position,j).applyMatrix4(mx).toArray(v,base);
     normal.fromBufferAttribute(attrs.normal,j).applyNormalMatrix(normalMatrix).toArray(n,base);
     const shade=attrs.lustre?attrs.lustre.getX(j):material===lit?1:.95+.05*attrs.position.getY(j);
     rgb[base]=paint.r*shade;rgb[base+1]=paint.g*shade;rgb[base+2]=paint.b*shade;
    }
    offset+=count;
   }
   combined.setIndex(new T.BufferAttribute(indices,1));
   combined.setAttribute('position',new T.BufferAttribute(v,3));
   combined.setAttribute('normal',new T.BufferAttribute(n,3));
   combined.setAttribute('color',new T.BufferAttribute(rgb,3));
   if(uv)combined.setAttribute('uv',new T.BufferAttribute(uv,2));
   if(low<total*.92){
    combined.userData.lod={low:lean.slice(0,low),full:indices.slice(),lean:false};
    tuneMesh(combined,lowPower||renderScale<.82);
   }
   combined.computeBoundingSphere();parent.add(new T.Mesh(combined,material));
  }
 }
 batch.clear();
}

// 灯色与明暗在顶点阶段计算。纸片人单独使用原画颜色，避开重复的灯光计算。
const tints={day:{value:1},ember:{value:1}};
function painted(shine){
 const m=keep(new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}));
 m.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,tints,{polish:{value:shine}});
  shader.vertexShader='uniform float day, ember, polish;\n'+shader.vertexShader.replace('#include <color_vertex>',`
   #include <color_vertex>
   vec3 wp=(modelMatrix*vec4(position,1.)).xyz;
   vec3 wn=normalize(mat3(modelMatrix)*normal);
   float top=clamp(wn.y*.52+.54,.0,1.);
   float facing=max(.0,dot(wn,normalize(vec3(-.57,.74,.51))));
   vec3 hue=mix(vec3(.16,.16,.4),vec3(.29,.34,.46),day);
   hue+=vec3(.43,.38,.36)*top+vec3(.36,.27,.19)*facing;
   vec3 lamp=vec3(wp.x-(abs(wp.x)>9.?sign(wp.x)*12.85:0.),wp.y-3.65,wp.z-1.15);
   float pool=1./(1.+.15*dot(lamp,lamp));
   vec3 side=vec3(abs(wp.x)-5.7,wp.y-2.32,wp.z+3.82);
   float glow=1./(1.+.19*dot(side,side));
   hue+=vec3(1.72,1.,.43)*pool*mix(1.0,.92,day);
   hue+=vec3(1.9,.76,.28)*glow*(wp.x>0.?(.27+.73*ember):.68);
   hue+=vec3(.02,.19,.57)*max(.0,-wp.z*.096);
   hue*=.68+.32*smoothstep(.0,.81,wp.y+top*.39);
   hue*=1.-.35*smoothstep(4.4,6.9,wp.y);
   float rim=1.-abs(dot(normalize(cameraPosition-wp),wn));
   vColor.xyz=vColor.xyz*hue+polish*(pow(rim,3.)+.11*top)*vec3(.38,.28,.15);
   vColor.xyz*=mix(.72,1.,smoothstep(-.2,1.2,wp.y));
  `);
 };
 m.customProgramCacheKey=()=> 'inn-vertex-shade';
 return m;
}

function geom(id,create){if(!baseGeom.has(id))baseGeom.set(id,keep(create()));return baseGeom.get(id)}
function box(x,y,z,w,h,d,color,yaw=0,mat=dielectric,rx=0,rz=0){
 batchPart(geom('box',()=>new T.BoxGeometry()),color,x,y,z,w,h,d,rx,yaw,rz,mat);
}
function soft(x,y,z,w,h,d,color,r=.08,yaw=0,mat=dielectric,rx=0,rz=0){
 if(r<.041||Math.max(w,h,d)<.48)return box(x,y,z,w,h,d,color,yaw,mat,rx,rz);
 // 圆角按实际边长构造，较长的桌边也保持等宽的圆角。
 r=Math.min(w*.45,h*.45,d*.45,r);
 const key=[w,h,d,r].map(v=>v.toFixed(3)).join('/');
 const geo=geom('soft'+key,()=>{
  const g=new T.BoxGeometry(1,1,1,3,3,3),p=g.attributes.position,n=g.attributes.normal;
  const edge=(v,l)=>Math.sign(v)*(l/2-(Math.abs(v)>.4?0:r));
  const off=v=>Math.abs(v)>.4?Math.sign(v):0;
  for(let i=0;i<p.count;i++){
   const px=p.getX(i),py=p.getY(i),pz=p.getZ(i);
   const normal=new T.Vector3(off(px),off(py),off(pz)).normalize();
   n.setXYZ(i,normal.x,normal.y,normal.z);
   const axis=(a,l,j)=>edge(a,l)+r*(j-off(a));
   p.setXYZ(i,axis(px,w,normal.x),axis(py,h,normal.y),axis(pz,d,normal.z));
  }
  return g;
 });
 batchPart(geo,color,x,y,z,1,1,1,rx,yaw,rz,mat);
}
function orb(x,y,z,w,h,d,color,rz=0,rx=0,ry=0,mat=dielectric,fine=12){
 if(fine<=12&&Math.max(w,h,d)<.17)fine=8;
 batchPart(geom('orb'+fine,()=>new T.SphereGeometry(1,fine,Math.max(6,fine/2+2))),color,x,y,z,w,h,d,rx,ry,rz,mat);
}
function drum(x,y,z,r,h,color,rt=r,n=16,mat=dielectric,rx=0,rz=0){
 const k=rt/r;if(r<.16)n=Math.min(n,9);
 batchPart(geom('dr'+n+'/'+k.toFixed(4),()=>new T.CylinderGeometry(k,1,1,n)),color,x,y,z,r,h,r,rx,0,rz,mat);
}
function hoop(x,y,z,r,t,color,rx=half,mat=brushed,n=28,ry=0){
 if(r<.5)n=Math.min(n,16);
 const k=t/r;batchPart(geom('hoop'+n+'/'+k.toFixed(4),()=>new T.TorusGeometry(1,k,4,n)),color,x,y,z,r,r,r,rx,ry,0,mat);
}
function rod(a,b,r,color,mat=dielectric,n=8,rt=r){
 const v=new T.Vector3(...a),u=new T.Vector3(...b),len=v.distanceTo(u);
 const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),u.clone().sub(v).normalize());
 const rot=new T.Euler().setFromQuaternion(q,'YXZ');v.lerp(u,.5);
 const k=rt/r;if(r<.16)n=Math.min(n,9);
 batchPart(geom('dr'+n+'/'+k.toFixed(4),()=>new T.CylinderGeometry(k,1,1,n)),color,v.x,v.y,v.z,r,len,r,rot.x,rot.y,rot.z,mat);
}
function arc(x,y,z,r,start,end,t,color,n=18,mat=brushed){
 let p;for(let i=0;i<=n;i++){const a=start+(end-start)*i/n,q=[x+Math.cos(a)*r,y+Math.sin(a)*r,z];if(p)rod(p,q,t,color,mat,6);p=q}
}
function gem(x,y,z,r,color=gilt,mat=brushed){
 batchPart(geom('gem',()=>new T.OctahedronGeometry()),color,x,y,z,r*.78,r,r*.64,0,0,0,mat);
}
function surface(w,h,paint){
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 const ctx=canvas.getContext('2d');if(ctx)paint(ctx,w,h);
 const texture=keep(new T.CanvasTexture(canvas));texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=renderer?Math.min(4,renderer.capabilities.getMaxAnisotropy()):1;
 return texture;
}
function plane(x,y,z,w,h,mat,a=0,b=0,c=0){
 const mesh=new T.Mesh(geom('plane',()=>new T.PlaneGeometry()),mat);
 mesh.position.copy(worldPos(x,y,z));mesh.rotation.set(a,b,c,'YXZ');
 mesh.quaternion.premultiply(new T.Quaternion().setFromRotationMatrix(frame));mesh.scale.set(w,h,1);
 dest.add(mesh);return mesh;
}
function fadeMap(){
 return surface(96,96,c=>{
  const g=c.createRadialGradient(48,48,0,48,48,48);
  if(!g?.addColorStop)return;
  g.addColorStop(0,'#fff');g.addColorStop(.42,'rgba(255,255,255,.5)');g.addColorStop(.83,'rgba(255,255,255,.07)');g.addColorStop(1,'rgba(255,255,255,0)');
  c.fillStyle=g;c.fillRect(0,0,96,96);
 });
}
function shadow(x,z,w,d,y=.013){
 batchPart(geom('plane',()=>new T.PlaneGeometry()),0xffffff,x,y,z,w,d,1,-half,0,0,shadowMat);
}
function glow(x,y,z,size=1){
 const sprite=new T.Sprite(glareMat);sprite.scale.setScalar(size);sprite.position.copy(worldPos(x,y,z));dest.add(sprite);return sprite;
}
// 招牌画在贴图上，切换语言后重画一遍。
let signs=[];
function relabel(){
 for(const {map,paint} of signs){const c=map.image,g=c.getContext('2d');if(g){paint(g,c.width,c.height);map.needsUpdate=true}}
 invalidate();
}
function sign(text,x,y,z,w=2.5,yaw=0){
 const paint=(g,W,H)=>{
  g.fillStyle='#123341';g.fillRect(0,0,W,H);g.strokeStyle='#eeba70';g.lineWidth=5;g.strokeRect(5,5,W-10,H-10);
  g.fillStyle='#ffd999';g.textAlign='center';g.textBaseline='middle';g.font='bold 53px "Noto Sans SC","Microsoft YaHei UI",sans-serif';g.fillText(text,W/2,H/2+2,W-48);
 };
 const map=surface(512,112,paint);
 signs.push({map,paint});
 plane(x,y,z,w,w*112/512,keep(new T.MeshBasicMaterial({map,side:T.DoubleSide})),0,yaw);
}
function furnishMaterials(def){
 const fade=fadeMap();
 dielectric=painted(0);brushed=painted(.29);
 lit=keep(new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}));
 shadowMat=keep(new T.MeshBasicMaterial({map:fade,color:0x150c22,transparent:true,opacity:.68,depthWrite:false}));
 glareMat=keep(new T.SpriteMaterial({map:fade,color:0xffb64a,blending:T.AdditiveBlending,opacity:.34,depthWrite:false,transparent:true}));
 palette=[gilt,coral,seafoam,0x9691dd,0xe78236,0x69aecb];
 wood=def.wood;rug=def.cloth;
}

// 窗外绘制海湾、远岛和潮汐。玻璃、窗框、垂帘和窗台都是单独的空间层。
function panorama(){
 const map=surface(1536,640,()=>{});
 const draw=mode=>{
  let n=217;const rand=()=>((n=Math.imul(1664525,n)+1013904223>>>0)/4294967296);
  const c=map.image.getContext('2d'),W=1536,H=640;
  if(!c)return;
  const colors=mode==='bright'?['#1a2961','#6862ae','#ffb889','#674c8f','#183565','#ffecad']:
   mode==='warm'?['#563887','#d97286','#ffd584','#ad5776','#303b77','#ffdb8a']:
   ['#0b184a','#265291','#5cbbd2','#25649e','#112751','#d2f8ff'];
  const grad=c.createLinearGradient(0,0,0,H);if(!grad?.addColorStop)return;
  [.02,.42,.673,.68,1].forEach((v,i)=>grad.addColorStop(v,colors[i]));
  c.fillStyle=grad;c.fillRect(0,0,W,H);
  const disk=(x,y,r,color)=>{c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=color;c.fill()};
  for(let i=0;i<240;i++){const x=rand()*W,y=rand()*400,r=rand();disk(x,y,r*2,'#fff9');if(i%21===0){c.fillStyle='#ffefc4';c.fillRect(x-6,y,12,2);c.fillRect(x,y-6,2,12)}}
  const f=c.createRadialGradient(768,179,8,768,179,280);
  f.addColorStop(0,'#ffecd9df');f.addColorStop(1,'#ffe4ce00');disk(768,179,280,f);
  disk(768,179,93,colors[5]);
  for(let j=0;j<18;j++){
   const x=rand()*W,y=rand()*290+75;
   for(let i=0;i<7;i++){c.fillStyle='rgba(240,246,255,.18)';c.beginPath();c.ellipse(x+i*23,y+rand()*8,60,5+rand()*21,0,0,tau);c.fill()}
  }
  for(let j=0;j<3;j++){
   c.fillStyle=['#32669b50','#23437480','#132f60a8'][j];c.beginPath();c.moveTo(0,440+j*11);
   for(let x=0;x<=W;x+=20)c.lineTo(x,439+j*7-(68+Math.sin(x*.016+j*8)*50+Math.cos(x*.056)*12+rand()*20)*Math.abs(x-768)/790);
   c.lineTo(W,441+j*11);c.fill();
  }
  c.fillStyle='#193650';c.fillRect(330,280,14,114);c.fillRect(322,271,30,15);c.fillStyle='#fff1b9';c.fillRect(325,272,24,10);
  for(let i=0;i<360;i++){
   c.fillStyle=i%3===0?'#ffecab9c':'#d6fff451';
   c.fillRect(i%3===0?630+rand()*260:rand()*W,441+(rand()**1.4)*199,3+rand()*70,1+rand()*4);
  }
  for(let j=0;j<9;j++){
   const x=rand()*1250+125,y=rand()*150+165,s=8+rand()*15;c.strokeStyle='#122e5fb3';c.lineWidth=2.5;
   c.beginPath();c.moveTo(x-s,y-s*.38);c.quadraticCurveTo(x-s*.4,y-s*.48,x,y);c.quadraticCurveTo(x+s*.3,y-s*.54,x+s,y-s*.34);c.stroke();
  }
  map.needsUpdate=true;
 };
 draw(theme);windowMaps.push(draw);
 return keep(new T.MeshBasicMaterial({map,toneMapped:false,side:T.DoubleSide}));
}
function bay(x,y,z,width,yaw,sky,central=false){
 nest(x,y,z,yaw,()=>{
  const w=width/2;
  plane(0,0,0,width,3.67,sky);
  for(const a of [-1,1]){
   box(w*a,0,.04,.21,3.93,.25,walnut);
   box((w-.13)*a,0,.12,.055,3.7,.075,brass);
   box(0,a*1.87,.1,width+.3,.18,.18,cherry);
   box(0,a*1.76,.145,width,.045,.09,gilt);
   for(let i=0;i<4;i++){
    const xx=a*(w-.08-i*.15);
    orb(xx,1.03,.19,.19,.99,.16,i%2?pine:0x1c4865,-a*(.11+i*.13));
    orb(xx,.1-1,.24,.185,1,.18,i%2?pine:0x1c4865,a*(.04+i*.064));
   }
   hoop(a*(w-.2),-.02,.2,.36,.047,brass);
   gem(a*(w-.51),-.26,.48,.14,gilt);
  }
  for(const p of [-.61,-.29,.29,.61]){
   box(w*p,0,.08,.095,3.6,.085,walnut);box(w*p,0,.13,.024,3.6,.012,brass);
  }
  box(0,-.9,.08,width,.086,.09,walnut);
  // 中央窗台要托住盆底，留出玻璃与帘布前的空间。
  soft(0,-1.94,central?.25:.13,width+.52,.18,central?.8:.49,honey,.04);
  if(central){
   arc(0,.05,.12,1.66,0,Math.PI,.073,walnut,24);
   arc(0,.05,.17,1.57,0,Math.PI,.028,gilt,20);
   for(let i=-7;i<=7;i++){
    const a=i*Math.PI/16;
    gem(1.66*Math.sin(a),.05+1.66*Math.cos(a),.245,.075,i%2?gilt:seafoam);
   }
  }
 });
}
const floorTop=.0021,plantRadius=.56,playerRadius=.23;
// y 为实际承托面。叶片从土里向外生长，最外圈半径控制在 plantRadius * s 以内。
function potted(x,y,z,s=1){
 drum(x,y+s*.28,z,s*.25,s*.56,0xbf5841,s*.36,12);drum(x,y+s*.52,z,s*.38,s*.12,brass,s*.38,12);
 drum(x,y+s*.59,z,s*.32,s*.04,walnut,s*.32,12);
 for(let i=0;i<6;i++){
  const a=i*tau/6+.21,alt=i%2;
  orb(x+Math.sin(a)*s*.30,y+s*(.82+alt*.035),z+Math.cos(a)*s*.30,
   .146*s,.335*s,.079*s,alt?0x2f7b68:0x409c78,0,.79-alt*.12,a,dielectric,8);
 }
 for(let i=0;i<3;i++){
  const a=i*tau/3+.73,b=a+tau/6;
  orb(x+Math.sin(a)*s*.22,y+s*.925,z+Math.cos(a)*s*.22,.128*s,.385*s,.067*s,0x88b34e,0,.44,a,dielectric,8);
  const xx=x+Math.sin(b)*s*.205,zz=z+Math.cos(b)*s*.205,yy=y+s*(1.28+.061*i);
  rod([x,y+s*.59,z],[xx,yy,zz],s*.021,leaf);
  orb(xx,yy,zz,.085*s,.11*s,.085*s,0xffb558,0,.23,b,dielectric,8);
 }
 if(y<.16){
  shadow(x,z,s*1.52,s*1.52,y+.01);
  // 沙发区在旋转过的局部坐标中，碰撞和小地图都使用转换后的盆心。
  const center=worldPos(x,y,z),width=2*s*plantRadius;
  collisions.push({x:center.x,z:center.z,w:width,d:width,plant:true});
 }
}
function books(x,y,z,count,size=.16){
 for(let i=0;i<count;i++){
  const h=(2.3+rnd()*1.8)*size,k=(i%4===3?.72:1)*size;
  const xx=x+i*size*1.1,hue=[pine,coral,0xbe7e47,0x648076,0x4c457a,0x9a3643,0x376584][Math.floor(rnd()*7)];
  box(xx,y+h/2,z,k,h,size*1.83,hue);
  box(xx,y+h*.76,z+size*.93,k*.72,.032,.011,brass);
  if(i%2===0)box(xx,y+h*.54,z+size*.93,k*.38,.058,.012,ivory);
  if(i%3===0)box(xx,y+h*.855,z+size*.93,k*.86,.014,.01,gilt);
  if(i%3===1)box(xx,y+h*.16,z+size*.93,k*.83,.026,.014,gilt);
 }
}
// 主厅后墙两座柜子各有三件可抽取物，书脊和瓶封的颜色顺序与操作面板一致。
const keepsakes=new Map();
let taking=null;
function resetPull(){
 if(!taking)return;
 const {node,x,y,z}=taking;
 node.position.set(x,y,z);node.rotation.set(0,0,0);
 taking=null;invalidate();
}
function pullShelf(type,i){
 resetPull();
 const node=keepsakes.get(type)?.[i];
 if(!node||reduced())return;
 const {x,y,z}=node.position;
 taking={node,x,y,z,start:performance.now()};
 invalidate();
}
function animatePull(t){
 if(!taking)return;
 const {node,x,y,z,start}=taking,u=(t-start)/1600;
 if(u>=1||reduced())return resetPull();
 const step=Math.min(1,Math.max(0,Math.min(u*3,(1-u)*3)));
 const k=step*step*(3-2*step);
 node.position.set(x,y+k*.15,z+.78*k);
 node.rotation.set(-.11*k,.38*k,.105*k);invalidate();
}
function displayRow(type,y){
 const row=[],rack=new T.Group();group.add(rack);
 keepsakes.set(type,row);
 const wine=type==='wine';
 for(let i=0;i<3;i++){
  const x=(i-1)*.83,c=[pine,0xa53a52,0x614589][i];
  box(x,y+.021,.29,.562,.05,.437,walnut);
  box(x,y+.04,.509,.565,.019,.021,gilt);
  for(let j=0;j<=i;j++)box(x+(j-i/2)*.047,y+.01,.524,.015,.031,.012,ivory);
  if(!wine){
   for(const edge of [-1,1]){
    const ox=x+edge*.173;
    box(ox,y+.294,.301,.11,.478,.296,0x513448);
    for(const h of [.09,.464])box(ox,y+h,.454,.103,.024,.012,honey);
   }
  }
  row.push(model(rack,x,y+.051,.324,()=>{
   if(wine){
    drum(0,.181,0,.139,.351,c,.129,16);
    drum(0,.409,0,.129,.11,c,.051,14);
    drum(0,.505,0,.051,.104,c,.05,14);
    drum(0,.577,0,.061,.09,gilt,.058,14);
    drum(0,.542,0,.062,.022,coral);
    drum(0,.194,0,.14,.194,ivory,.14,16);
    drum(0,.313,0,.137,.027,gilt);
    box(.006,.193,.14,.085,.086,.012,c,0,dielectric,0,Math.PI/4);
    orb(-.072,.344,.104,.013,.065,.012,0xffdda6);
   }else{
    box(0,.292,0,.19,.584,.343,c);
    box(0,.292,-.024,.151,.548,.33,ivory);
    for(const h of [.045,.084,.485,.55])box(0,h,.175,.19,.018,.014,gilt);
    box(0,.291,.176,.105,.105,.015,brass,0,dielectric,0,Math.PI/4);
    box(0,.291,.189,.059,.059,.013,c,0,dielectric,0,Math.PI/4);
    box(.064,.07,.187,.027,.157,.013,coral);
   }
  }));
 }
}
function shelf(x,z,w=3.5,yaw=0,bottles=false,display=false){
 nest(x,0,z,yaw,()=>{
  // 两翼沙发后的柜子也有父级旋转，不能直接把局部坐标用作障碍物。
  const center=worldPos(0,0,.18),alongX=Math.abs(frame.elements[0])>.5;
  collisions.push({x:center.x,z:center.z,w:alongX?w+.18:1,d:alongX?1:w+.18});
  box(0,1.93,0,w,3.86,.25,0x321e32);
  soft(0,.49,.16,w+.08,.97,.63,cherry,.05);
  for(const side of [-1,1]){
   soft(side*w*.23,.51,.49,w*.42,.72,.06,wood,.025);
   orb(side*.23,.53,.56,.065,.065,.07,gilt);
   box(side*w*.48,2,.17,.13,4,.62,honey);
  }
  for(let j=0;j<4;j++){
   const y=1+j*.74;box(0,y,.18,w,.09,.7,honey);
   box(0,y,.54,w,.028,.04,brass);
   if(display&&j===1)displayRow(bottles?'wine':'books',y+.05);
   else if(bottles)for(let i=0;i<Math.floor(w/.35);i++)bottle(-w*.5+.27+i*.34,y+.05,.32,i+j,.78+rnd()*.33);
   else books(-w*.5+.2,y+.05,.32,Math.floor((w-.28)/.19),.17);
  }
  for(const side of [-1,1]){
   box(side*w*.48,2.42,.491,.036,2.866,.028,brass);
   for(const y of [1.086,3.801])gem(side*w*.48,y,.52,.065,gilt);
  }
  soft(0,3.93,.17,w+.3,.21,.8,honey,.055);box(0,4.1,.12,w+.1,.12,.73,brass);
  shadow(0,.28,w*1.25,2);
 });
}
function bottle(x,y,z,i,s=1){
 const color=[0x238b81,0xab4154,0x4483b6,0xc77139,0x675584,0x447c47][i%6];
 drum(x,y+.22*s,z,.106*s,.4*s,color,.112*s,10,brushed);
 drum(x,y+.46*s,z,.11*s,.11*s,color,.045*s,10);
 drum(x,y+.565*s,z,.045*s,.14*s,color,.045*s,10);
 drum(x,y+.64*s,z,.052*s,.067*s,brass,.052*s,10);
 drum(x,y+.23*s,z,.114*s,.17*s,i%2?ivory:0xe5bf76,.114*s,10);
 gem(x,y+.23*s,z+.113*s,.039*s,color);
 drum(x,y+.069*s,z,.112*s,.018*s,brass,.113*s,9);
 box(x-.042*s,y+.386*s,z+.102*s,.018*s,.083*s,.01*s,ivory);
}
function pendant(x,y,z,scale=1){
 const r=scale*.29;
 drum(x,(y+5.57)/2,z,.025,5.57-y,brass,.025,7);
 hoop(x,y+.49*scale,z,.116*scale,.024,brass,0);
 drum(x,y+.3*scale,z,r*1.42,.22*scale,walnut,.135*scale,8);
 drum(x,y+.2*scale,z,r*1.43,.052*scale,gilt,r*1.43,8);
 drum(x,y-.085*scale,z,r,.54*scale,0xffd084,r*1.08,8,lit);
 for(let j=0;j<8;j++){
  const a=j*tau/8;box(x+Math.sin(a)*r,y-.085*scale,z+Math.cos(a)*r,.033,.59*scale,.033,walnut);
 }
 drum(x,y-.38*scale,z,r*1.13,.085*scale,brass,r*1.16,8);
 gem(x,y-.51*scale,z,.12*scale,gilt);glow(x,y-.15,z,2.65*scale);
}
function garland(x1,x2,y,z,n){
 const sag=i=>[x1+(x2-x1)*i/n,y-Math.sin(i*Math.PI/n)*.6,z];
 for(let i=0;i<n;i++){
  const a=sag(i),b=sag(i+1);rod(a,b,.018,walnut);
  const x=(a[0]+b[0])/2,t=(a[1]+b[1])/2;
  if(i%2===0){
   const g=geom('flag',()=>new T.ConeGeometry(.5,1,4,1,false,Math.PI/4));
   batchPart(g,[pine,coral,0x336598,0xca6839][i/2%4],x,t-.24,z,.82,.5,.06,Math.PI);
   gem(x,t-.12,z+.036,.067,gilt);
  }else{
   drum(x,t-.09,z,.009,.21,brass);orb(x,t-.24,z,.078,.114,.078,0xffdb90,0,0,0,lit,8);
  }
 }
}
// 墙纸和藻井复用两张纹理；换厅时重绘，漫游时只使用静态批次。
const gallery=window.InnGallery;
let wallpaper,ceiling,decorIndex=-1;
const frames=new Map();
const frameW=3.44,frameH=frameW*5/8;
function hangFrames(){
 // 靠近同一堵隔墙的画各朝自己的厅。定位、点选和换画共用这一组坐标。
 const mounts=[['main',-8.78,half],['west',-9.06,-half],['east',9.06,half]];
 const z=6.32,y=3.23;
 const panels=new T.Group();group.add(panels);
 for(const [wing,x,yaw] of mounts){
  const map=surface(640,400,()=>{});
  const picture=keep(new T.MeshBasicMaterial({map,toneMapped:false,fog:false}));
  nest(x,y,z,yaw,()=>{
   box(0,0,.081,frameW+.36,frameH+.36,.134,walnut);
   box(0,0,.154,frameW+.26,frameH+.26,.04,brass,0,brushed);
   box(0,0,.179,frameW+.19,frameH+.19,.03,ink);
   for(const j of [-1,1]){
    box(0,j*(frameH/2+.04),.197,frameW+.115,.032,.03,gilt,0,brushed);
    box(j*(frameW/2+.04),0,.197,.032,frameH+.115,.03,gilt,0,brushed);
    for(const k of [-1,1])gem(j*(frameW/2+.117),k*(frameH/2+.113),.219,.093,gilt);
    rod([j*.57,1.43,.07],[j*.57,1.51,.336],.033,brass);
   }
   box(0,1.53,.348,1.68,.101,.164,brass,0,brushed);
   box(0,1.468,.352,1.54,.027,.13,0xffe3a0,0,lit);
   const panel=plane(0,0,.199,frameW,frameH,picture);
   panels.add(panel);
  });
  frames.set(wing,map);
  hotspots.push({type:'painting',id:'art-'+wing,zone:wing,x:x+Math.sin(yaw)*.199,y,z,
   top:1.82,radius:frameW/2,label:'赏画'});
 }
}
function setPainting(wing,lit){
 const map=frames.get(wing),item=gallery?.record(active,wing);
 if(!map||!item)return;
 redraw(map,(c,w,h)=>gallery.paint(c,w,h,item,lit));
 invalidate();
}
function hangExhibit(id){
 if(!gallery)return;
 const index=gallery.rooms.indexOf(id);
 if(index<0||decorIndex===index)return;
 decorIndex=index;
 if(wallpaper)redraw(wallpaper.map,(c,w,h)=>gallery.fabric(c,w,h,index));
 if(ceiling)redraw(ceiling.map,(c,w,h)=>gallery.vault(c,w,h,index));
 for(const wing of gallery.wings)setPainting(wing,config.isLit?.(id+'.'+wing));
}
function textile(width,height){
 const map=surface(width,height,()=>{});
 map.wrapS=T.RepeatWrapping;
 return keep(new T.MeshBasicMaterial({map,toneMapped:false}));
}
function redraw(map,draw){
 const c=map.image,ctx=c.getContext('2d');
 if(ctx){draw(ctx,c.width,c.height);map.needsUpdate=true}
}
function wallLight(x,z,yaw,accent){
 nest(x,3.31,z,yaw,()=>{
  box(0,0,.045,.42,1.08,.068,walnut);
  for(const sign of [-1,1]){
   rod([sign*.27,-.53,.11],[sign*.27,.53,.11],.02,brass,brushed,5);
   for(const j of [-1,1])rod([sign*.27,j*.53,.11],[0,j*.92,.11],.02,gilt,brushed,5);
   gem(0,sign*.89,.12,.098,accent);
   drum(0,sign*.345,.21,.173,.09,brass,.167,8);
  }
  drum(0,0,.21,.124,.62,0xffdd9e,.124,8,lit);
  gem(0,0,.36,.118,accent);
 });
}
function ceilingPanels(){
 const axes=[-16.95,-12.83,-8.9,-7.07,-4.37,-1.67,1.67,4.37,7.07,8.9,12.83,16.95];
 const spans=[-9.45,-5.55,-1.75,2.2,6.37,10.5];
 for(const x of axes.slice(1,-1)){
  if(Math.abs(x)>=8.9)box(x,5.52,.76,.21,.24,22,honey);
  box(x,5.393,.76,.055,.021,22,brass);
 }
 const slab=geom('plane',()=>new T.PlaneGeometry());
 for(let i=1;i<axes.length;i++)for(let j=1;j<spans.length;j++){
  const w=axes[i]-axes[i-1],h=spans[j]-spans[j-1];
  batchPart(slab,0xffffff,axes[i]-w/2,5.64,spans[j]-h/2,w-.18,h-.33,1,half,0,0,ceiling);
 }
}
// 暗面月宫沿用酒馆的东西厅通道、互动点和防穿墙尺寸。穹顶、月相盘和柱廊只在进宫时构建。
let lunarPhase=0,lunarFace=null;
function palace(){
 const blue=0x1a2145,lapis=0x35396d,ice=0xb0f0ff,bronze=0xb16f46,pearl=0xeee0d5;
 if(gallery){decorIndex=-1;hangFrames()}
 const sky=surface(1536,768,(c,w,h)=>{
  const bg=c.createLinearGradient(0,0,0,h);if(!bg?.addColorStop)return;
  for(const [n,hex] of [[0,'#070b26'],[.32,'#141543'],[.6,'#373b85'],[.81,'#7479b2'],[1,'#ecacc4']])bg.addColorStop(n,hex);
  c.fillStyle=bg;c.fillRect(0,0,w,h);
  for(const [x,y,r,hex] of [[340,408,370,'#2486e970'],[1320,347,485,'#ff789132'],[768,376,372,'#ffc79090']]){
   const g=c.createRadialGradient(x,y,2,x,y,r);
   g.addColorStop(0,hex);g.addColorStop(1,hex.slice(0,7)+'00');c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
  }
  // 银河上疏下密。天幕与近处星灯分层，移动时可见视差。
  for(let i=0;i<3300;i++){
   const x=rnd()*w,y=i<1380?rnd()*h:620-x*.3+130*(rnd()+rnd()+rnd()-1.5),r=.36+Math.pow(rnd(),7)*1.65;
   c.globalAlpha=.18+rnd()*.78;c.fillStyle=i%4?'#dff6ff':'#ffdaa1';c.beginPath();c.arc(x,y,r,0,tau);c.fill();
   if(i%63===0){c.fillRect(x-.65,y-6,1.3,12);c.fillRect(x-4,y-.65,8,1.3)}
  }
  c.globalAlpha=1;
  for(let j=0;j<4;j++){
   c.fillStyle=['#62619c','#484e88','#30366a','#111937'][j];c.beginPath();c.moveTo(0,h);
   for(let x=0;x<=w+40;x+=12)c.lineTo(x,554+j*46+(Math.cos(x*.019+j*1.3)+Math.sin(x*.043+j*.4))*22+rnd()*18);
   c.lineTo(w,h);c.fill();
  }
 });
 const stars=keep(new T.MeshBasicMaterial({map:sky,toneMapped:false,fog:false,side:T.DoubleSide}));
 plane(0,4.55,-10.32,34.6,10.2,stars);
 plane(0,5.1,11.79,34.6,10.4,stars,0,Math.PI);
 const vault=surface(768,768,(c,w,h)=>{
  const g=c.createRadialGradient(384,384,0,384,384,504);if(!g?.addColorStop)return;
  g.addColorStop(0,'#364887');g.addColorStop(.4,'#151e4a');g.addColorStop(1,'#080d29');
  c.fillStyle=g;c.fillRect(0,0,w,h);
  for(let i=0;i<1560;i++){
   c.globalAlpha=.33+rnd()*.67;c.fillStyle=i%5?'#c3deff':'#ffdc97';
   c.beginPath();c.arc(rnd()*w,rnd()*h,.18+rnd()**4*1.31,0,tau);c.fill();
  }
 });
 plane(0,9.18,.6,34.6,22.8,keep(new T.MeshBasicMaterial({map:vault,side:T.DoubleSide,toneMapped:false})),half);
 // 钴蓝石地面与黄铜星轨。饰纹低于桌布和脚下的软阴影。
 box(0,-.17,.7,34.35,.31,22.5,blue);
 for(let i=-11;i<=10;i++)for(let j=-6;j<=7;j++){
  const x=(i+.5)*1.58,z=j*1.58;
  box(x,-.052,z,1.568,.102,1.568,[0x243259,0x212f55,0x2a365f,0x24365e][Math.floor(rnd()*4)]);
  if((i+j)%2===0)box(x-.79,.0005,z-.79,.115,.002,.115,0x9f8267,Math.PI*.25);
 }
 for(const r of [4.16,4.28,6.49,6.54,8.14])batchPart(geom('gold-'+r,()=>new T.RingGeometry(r-.012,r+.012,96)),r===4.28?gilt:bronze,0,.001,0,1,1,1,-half);
 for(let i=0;i<72;i++){
  const a=tau*i/72;
  nest(0,0,0,a,()=>{
   box(0,.0008,6.37,.024,.001,i%3?.15:.28,i%3?bronze:gilt);
   if(i%6===0){box(0,.0009,6.76,.19,.001,.19,gilt,Math.PI/4);box(0,.0015,6.76,.11,.0007,.11,blue,Math.PI/4)}
  });
 }
 function pillar(x,z,r=.28){
  drum(x,3.66,z,r,7.32,lapis,r*.83,12);
  for(const [y,ra,rb,h,c] of [[.13,1.75,1.75,.25,blue],[.32,1.53,1.33,.15,gilt],[.64,1.33,1.18,.48,lapis],[.93,1.35,1.05,.11,gilt],[1.1,1,1,.035,ice],[5.4,1,1,.065,brass],[6.12,1.2,1.2,.12,brass],[6.47,1,1.74,.58,lapis],[6.82,1.8,1.8,.14,gilt],[7.14,1.71,1.25,.52,blue]]){
   drum(x,y,z,r*ra,h,c,r*rb,12,c===ice?lit:c===lapis?dielectric:brushed);
  }
  for(let i=0;i<6;i++){const a=tau*i/6;rod([x+r*Math.sin(a),1,z+r*Math.cos(a)],[x+r*.86*Math.sin(a),6.12,z+r*.86*Math.cos(a)],.014,brass)}
 }
 function lantern(x,z,y,s){
  rod([x,8.75,z],[x,y+.56*s,z],.012,gilt);
  for(const d of [-1,1]){
   drum(x,y+d*.36*s,z,.23*s,.088*s,gilt,.23*s,8);
   gem(x,y+d*.49*s,z,.145*s,brass);
  }
  drum(x,y,z,.181*s,.66*s,0xffddac,.181*s,8,lit);
  for(const a of [-1,1])for(const b of [-1,1])rod([x+a*.128*s,y-.315*s,z+b*.128*s],[x+a*.128*s,y+.315*s,z+b*.128*s],.016,bronze);
  gem(x,y-.76*s,z,.1*s,ice,lit);glow(x,y,z,2.68*s);
 }
 function arch(x,z,yaw,width){
  nest(x,0,z,yaw,()=>{
   for(const d of [-1,1]){
    const r=width*.62,mid=-d*(r-width/2);
    arc(mid,4.11,0,r,d<0?Math.acos(-.12/.62):0,d<0?Math.PI:Math.acos(.12/.62),.117,lapis,16,dielectric);
    arc(mid,4.11,.094,r-.09,d<0?Math.acos(-.12/.62):0,d<0?Math.PI:Math.acos(.12/.62),.029,gilt,16);
   }
   gem(0,4.07+width*.607,.13,.25,ice,lit);
  });
 }
 for(const s of [-1,1]){
  plane(s*17.12,4.61,.7,22.6,10.2,stars,0,-s*half);
  for(const [z,d] of [[-6,8.2],[7.625,7.55]]){
   box(s*8.92,3.5,z,.28,7,d,blue);
   for(const y of [.26,1.37,5.53,6.65])box(s*8.92,y,z,.39,.096,d,brass);
   for(let i=0;i<8;i++)box(s*8.92,.82,z+(i-3.5)*.925,.36,.83,.038,lapis);
   collisions.push({x:s*8.9,z,w:.55,d});
  }
  for(const z of [-9.57,-5.69,-1.92,3.85,8.68,11.37])pillar(8.9*s,z);
  arch(s*8.91,.965,-s*half,5.77);
  sign(s<0?'西 厅  ·  游 艺':'东 厅  ·  茶 歇',s*8.47,5.07,.975,3,-s*half);
  for(const z of [-9.8,-5.64,-1.48,2.68,6.84,11.04])pillar(16.89*s,z);
  for(let i=0;i<5;i++)arch(s*16.89,-7.72+i*4.16,-s*half,4.16);
  for(const x of [4.38,12.86]){pillar(x*s,-9.92);pillar(x*s,11.42)}
  for(const x of [2.19,6.63,10.88,14.87])arch(x*s,11.42,Math.PI,x<8?4.39:4.01);
  for(const x of [6.63,10.88,14.87])arch(x*s,-9.92,0,x<8?4.39:4.01);
  for(const z of [-6.27,1.1,8.29])lantern(12.89*s,z,4.05,1.08);
  for(const z of [-5.98,1.1,7.12])lantern(5.64*s,z,4.59,.96);
  for(const z of [-9.61,11.35])for(const y of [.16,.91,7.28])box(s*8.59,y,z,17.1,.14,.22,y===.91?gilt:blue);
  for(const y of [.16,.91,7.28])box(s*16.8,y,.79,.21,.14,21.24,y===.91?gilt:blue);
  for(let i=0;i<16;i++)for(const z of [-9.61,11.35])drum(s*(i+.54)*1.05,.54,z,.048,.81,bronze,.049,6);
  box(s*1.23,1.8,11.16,.27,3.7,.32,brass);
  for(let i=0;i<4;i++)box(s*(i+.54)*.283,1.78,11.21,.268,3.54,.21,i%2?blue:lapis);
  lantern(1.93*s,10.92,3,1);
  gem(s*.25,1.43,10.98,.14,gilt);
 }
 sign('厅 室 导 览',0,4.04,11,2.58,Math.PI);
 // 跨越正厅的星拱与黄道环在头顶交汇，不挡住从门口看向月盘的视线。
 for(const z of [-9.26,-4.41,.8,6.04,10.96]){
  let prev;
  for(let i=0;i<=30;i++){
   const a=i*Math.PI/30,p=[8.98*Math.cos(a),5.65+Math.sin(a)*3.36,z];
   if(prev)rod(prev,p,.087,brass);
   prev=p;
  }
 }
 for(const r of [1.47,2.2,3.64,5.63,6.02])hoop(0,8.56,0,r,.044,gilt,half,brushed,64);
 for(let i=0;i<24;i++){
  const a=tau*i/24;
  const x=6.02*Math.cos(a),z=6.02*Math.sin(a),y=5.52+rnd()*1.89;
  rod([x,8.6,z],[x,y,z],.009,brass);gem(x,y,z,i%3?.086:.171,i%3?gilt:ice,lit);
 }
 lunarOrrery();
}
function lunarOrrery(){
 // 银月嵌在星盘内，月海纹理贴在凸面上。拨盘只改变光源入射角，不重建场景。
 const y=4.46,z=-9.58;
 const map=surface(1024,512,(c,w,h)=>{
  c.fillStyle='#fff1cf';c.fillRect(0,0,w,h);
  for(let i=0;i<2100;i++){
   const x=rnd()*w,y=rnd()*h,r=i<14?24+rnd()*46:i<150?4+rnd()*18:1+rnd()*4;
   c.fillStyle=i<14?'#807ba641':i%3?'#55487530':'#ffffffa0';
   c.beginPath();c.ellipse(x,y,r,r*.85,0,0,tau);c.fill();
   c.strokeStyle='#fff9e84d';c.lineWidth=Math.min(3,r*.18);c.stroke();
  }
 });
 const body=keep(new T.MeshBasicMaterial({map,toneMapped:false,fog:false}));
 const phase=lunarFace={value:[1.64,0,2.92,-1.67][lunarPhase]};
 body.onBeforeCompile=shader=>{
  shader.uniforms.lunarAngle=phase;
  shader.vertexShader='varying vec3 sphereN;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n sphereN=normal;');
  shader.fragmentShader='uniform float lunarAngle;varying vec3 sphereN;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
    #include <map_fragment>
    vec3 n=normalize(sphereN);
    float k=dot(n,vec3(-sin(lunarAngle)*.965,.185,cos(lunarAngle)));
    float rim=pow(1.-abs(n.z),3.);
    vec3 tint=mix(vec3(.038,.049,.20),vec3(1.30,1.13,.98),smoothstep(-.025,.08,k)*(.77+.23*max(0.,k)));
    diffuseColor.rgb=diffuseColor.rgb*tint+vec3(.88,.78,.57)*rim;
  `);
 };
 body.customProgramCacheKey=()=> 'lunar-disc';
 const sphere=new T.Mesh(geom('lunation',()=>new T.SphereGeometry(1,72,48)),body);
 sphere.position.set(0,y,z);sphere.scale.set(2.38,2.38,.52);group.add(sphere);
 const halo=surface(512,512,c=>{
  const g=c.createRadialGradient(256,256,1,256,256,256);if(!g?.addColorStop)return;
  g.addColorStop(0,'#fffad4');g.addColorStop(.48,'#ffe8ae');g.addColorStop(.54,'#ffb0596b');g.addColorStop(.68,'#da90ff36');g.addColorStop(1,'#5fc5ff00');
  c.fillStyle=g;c.fillRect(0,0,512,512);
 });
 plane(0,y,z-.2,9.68,9.68,keep(new T.MeshBasicMaterial({map:halo,transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false})));
 for(const r of [2.43,2.76,2.85,3.55,3.63])hoop(0,y,z+.11,r,r===3.55?.071:.027,gilt,0,r===2.43?lit:brushed,96);
 const dial=model(group,0,y,z+.22,()=>{
  for(let i=0;i<96;i++){
   const a=tau*i/96;
   nest(0,0,0,0,()=>{
    box(0,2.615,0,i%4?.018:.042,i%4?.083:.23,.026,i%4?brass:ivory,0,lit);
    if(i%4===0){gem(0,3.17,0,i%12?.115:.271,i%12?gilt:0xa3f3ff,lit);box(0,3.18,0,.024,.65,.028,brass)}
   },0,a);
  }
 });
 animators.push(t=>{dial.rotation.z=t*.026});
 for(const s of [-1,1]){
  const x=s*3.97;
  drum(x,2.12,z,.116,4.24,brass,.128);
  orb(x,y,z,.235,.235,.235,ivory,0,0,0,lit);glow(x,y,z,1.81);
  rod([x,y,z],[s*3.38,y,z],.085,gilt);gem(x,y+.57,z,.36,gilt);
  for(let i=0;i<4;i++){
   const px=s*(4.83+i*.91),py=4.47+(i%2?1:.19);
   rod([px,7.5,z],[px,py,z],.013,gilt);
   hoop(px,py,z,.294,.022,gilt,0);gem(px,py,z,.185,ivory,lit);
   gem(px,py-.54,z,.133,gilt);
  }
 }
 // 桌上方的浑仪用独立转轴，金星沿倾斜轨道运行。
 const pendulum=model(group,0,5.95,0,()=>{
  for(const [i,angle] of [.44,1.04,1.65,2.21].entries())hoop(0,0,0,.61+.12*i,.024,gilt,angle,brushed,40);
  orb(0,0,0,.32,.32,.32,0xffeda9,0,0,0,lit,24);
  gem(0,-1.21,0,.173,0xb6eeff,lit);
  orb(.97,0,0,.08,.08,.08,ivory,0,0,0,lit);
  glow(0,0,0,2.8);
 });
 rod([0,8.93,0],[0,6.62,0],.024,gilt);
 animators.push(t=>{pendulum.rotation.y=t*.22;pendulum.rotation.z=.28+.07*Math.sin(t*.31)});
}

function building(def){
 const sky=panorama();
 if(gallery){
  wallpaper=textile(256,512);ceiling=textile(420,420);decorIndex=-1;
  ceilingPanels();hangFrames();
 }
 // 错缝木地板，拼墙裙和顶梁。
 const planks=[0x93523f,0x844338,0x9b5943,0x9a503a,0x8b4d40,0x794139];
 for(let i=0;i<39;i++){
  const z=-10.12+.57*i;
  for(let j=0;j<11;j++){
   const x=-18.2+3.53*j+(i%3)*1.17;
   box(x,-.08,z,3.518,.15,.56,planks[Math.floor(rnd()*6)]);
   if(i%3===j%3){box(x+.14,.0005,z+.08,1.76,.003,.012,0x774035);box(x-.48,.0006,z-.1,1.4,.003,.012,0x713933)}
  }
 }
 box(0,-.19,0,36,.14,24,0x331e2c);
 box(0,5.84,.7,34.6,.36,22.3,0x503039);
 const wallColor=0x274051;
 function wall(x,z,len,yaw){
  nest(x,0,z,yaw,()=>{
   box(0,2.85,-.11,len,5.8,.22,wallColor);
   if(gallery){
    const cloth=geom('wall-'+len,()=>{
     const g=new T.PlaneGeometry(),uv=g.attributes.uv;
     const tiles=Math.round(len/1.82);
     for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*tiles);
     return g;
    });
    batchPart(cloth,0xffffff,0,3.29,.012,len,3.62,1,0,0,0,wallpaper);
   }
   box(0,.71,.035,len,1.42,.08,wood);
   for(let i=0;i<len-.15;i+=.58)box(-len/2+.13+i,.73,.095,.05,1.25,.05,cherry);
   for(const y of [.1,1.41,5.18])box(0,y,.125,len,.18,.23,honey);
   box(0,1.29,.155,len,.036,.068,brass);
  });
 }
 wall(0,-10,34,0);wall(0,11.6,34,Math.PI);
 for(const side of [-1,1]){
  wall(side*16.95,.8,21.7,-side*half);
  for(const [z,d] of [[-6,8.2],[7.625,7.55]]){
   wall(side*8.78,z,d,-side*half);wall(side*9.06,z,d,side*half);
   collisions.push({x:side*8.9,z,w:.55,d});
  }
  box(side*8.9,4.97,.975,.66,1.48,5.75,wood);
  for(const z of [-8.55,-1.9,3.85,10.3]){
   box(side*8.87,2.8,z,.6,5.6,.55,cherry);
   for(const y of [.33,4.18,4.72])box(side*8.87,y,z,.78,.18,.72,brass);
   for(const dx of [-1,1])rod([side*8.85,3.83,z],[side*8.85+dx*1.53,5.37,z],.155,honey,dielectric,6);
  }
  box(side*8.9,4.23,.97,.95,.18,5.87,honey);
  sign(side<0?'西 厅  ·  游 艺':'东 厅  ·  茶 歇',side*8.51,4.79,.975,3,-side*half);
  bay(side*12.83,3.28,-9.78,6.95,0,sky);
  for(const z of [-5.7,1,7.55])bay(side*16.72,3.38,z,4.5,-side*half,sky);
  const accent=side<0?coral:seafoam;
  for(const z of [-2.38,4.28])wallLight(side*16.95,z,-side*half,accent);
  for(const dx of [-2.66,2.66])wallLight(side*12.83+dx,11.6,Math.PI,accent);
  for(const z of [-5.1,2.1,8.9])pendant(side*4.18,z===2.1?4.12:3.74,z,.89);
  for(const z of [-5.7,1.76,7.39])pendant(side*12.84,4.03,z,.92);
  for(let i=0;i<3;i++)box(side*(1.67+i*2.7),5.52,.76,.2,.24,22,honey);
 }
 for(const z of [-9.45,-5.55,-1.75,2.2,6.37,10.5]){
  box(0,5.41,z,33.8,.38,.36,cherry);box(0,5.2,z,33.82,.055,.35,brass);
 }
 bay(0,3.34,-9.78,10.4,0,sky,true);
 for(const x of [-4.02,4.02])potted(x,1.49,-9.395,.53);

 garland(-8.45,-.05,5.19,-3.15,15);garland(.05,8.45,5.19,-3.15,15);
 for(const side of [-1,1]){
  for(let i=0;i<5;i++)box(side*(.16+i*.235),1.62,11.31,.228,3.24,.17,i%2?honey:cherry);
  for(const y of [.3,1.1,2.72])box(side*.62,y,11.16,1.18,.086,.16,brass);
  box(side*1.36,1.8,11.18,.26,3.6,.5,walnut);orb(side*.28,1.43,11,.095,.095,.095,gilt);
  pendant(side*1.78,3.02,10.86,.73);
 }
 soft(0,3.56,11.2,3.16,.34,.53,cherry);sign('厅 室 导 览',0,4.05,11,2.55,Math.PI);
}

function pad(x,z,w,d,color,y=.024){
 soft(x,y,z,w,.045,d,walnut,.02);
 box(x,y+.026,z,w-.08,.011,d-.08,brass);
 box(x,y+.037,z,w-.18,.012,d-.18,color);
 for(const side of [-1,1]){
  box(x+side*(w/2-.18),y+.048,z,.034,.008,d-.36,gilt);
  box(x,y+.048,z+side*(d/2-.18),w-.36,.008,.034,gilt);
  for(let i=-4;i<=4;i++){
   const unit=w*.104,dz=side*(d/2-.29);
   box(x+i*unit,y+.057,z+dz,.085,.008,.085,gilt,Math.PI/4);
   if(i<4)box(x+(i+.5)*unit,y+.055,z+dz,unit*.69,.008,.014,0xe39e58);
  }
  for(let i=-1;i<=1;i+=2){
   const cx=x+i*(w/2-.563),cz=z+side*(d/2-.563);
   for(let j=0;j<4;j++){
    const a=j*half+.785;
    box(cx+.113*Math.sin(a),y+.055,cz+.113*Math.cos(a),.053,.007,.186,0xe8b362,a);
   }
   box(cx,y+.059,cz,.077,.008,.077,ivory,.785);
  }
  for(let i=-8;i<=8;i++)box(x+i*w*.053,y+.018,z+side*(d/2+.032),.043,.017,.118,0xffca82);
 }
 return y+.043;
}
function chair(x,z,a){
 nest(x,0,z,a,()=>{
  shadow(0,0,1.85,1.6,.09);
  for(const dx of [-.35,.35])for(const dz of [-.3,.3]){
   drum(dx,.355,dz,.065,.55,cherry,.08,10);drum(dx,.146,dz,.078,.1,brass,.078,10);
  }
  soft(0,.62,0,.99,.16,.9,honey,.05);soft(0,.735,0,.92,.14,.86,rug,.06);
  for(const dx of [-.4,.4]){
   box(dx,.95,-.39,.11,.77,.12,honey);orb(dx,1.37,-.39,.09,.09,.09,brass);
  }
  soft(0,1.15,-.39,.8,.43,.16,cherry,.06);soft(0,1.16,-.39,.69,.31,.18,rug,.06);
  for(const dz of [-.49,-.29])gem(0,1.16,dz,.123,gilt);
 });
 collisions.push({x,z,w:.95,d:.95,chair:true});
}
function drink(x,y,z,color=ivory){
 drum(x,y+.028,z,.217,.043,ivory,.23,16);hoop(x,y+.051,z,.19,.015,brass);
 drum(x,y+.174,z,.116,.239,color,.164,16);drum(x,y+.297,z,.148,.009,0x653228,.148,16);
 hoop(x,y+.295,z,.16,.014,gilt);hoop(x+.165,y+.194,z,.072,.024,color,0);
}
let walkCards=null;
function cardTile(x,y,z,a,k){
 if(window.InnCards){
  walkCards??=window.InnCards.atlas(T,invalidate,true);
  batchPart(walkCards.shape(k),0xffffff,x,y,z,.27,.384,.012,-half,a,0,walkCards.material);
  return;
 }
 nest(x,y,z,a,()=>{
  box(0,0,0,.27,.017,.392,ivory);
  const back=k<0;
  if(back)box(0,.01,0,.244,.004,.363,indigo);
  box(0,.014,0,.116,.006,.116,back?brass:k%2?coral:ink,.785);
  for(const i of [-1,1])box(.08*i,.015,.135*i,.03,.006,.045,back?gilt:k%2?coral:ink);
 });
}
function compass(x,y,z,r){
 hoop(x,y,z,r,.016,brass);hoop(x,y,z,r*.88,.009,gilt);
 for(let i=0;i<16;i++){
  const a=i*Math.PI/8;
  nest(x,y,z,a,()=>{
   box(0,0,r*.93,.02,.009,i%2?.05:.12,gilt);
   if(i%2===0){
    const len=r*(i%4?.51:.74);
    rod([0,0,.09],[0,0,len],.056,brass,brushed,4,.003);
   }
  });
 }
 drum(x,y+.014,z,r*.187,.03,brass,r*.187,20);
}
// 乐馆圆桌内圈是五线谱。所有装饰在两排手牌以内，保持牌边平整。
function scoreInlay(){
 for(let row=-2;row<=2;row++)box(0,1.191,row*.139,1.92,.007,.013,brass);
 for(const x of [-.96,.96])box(x,1.191,0,.018,.007,.57,gilt);
 for(const [x,z] of [[-.71,.14],[-.31,0],[.11,.21],[.56,-.07]]){
   orb(x,1.201,z,.111,.012,.067,ivory);
   box(x+.088,1.204,z-.174,.018,.009,.345,gilt);
 }
 box(-.421,1.204,-.272,.432,.009,.048,gilt,.337);
 for(let k=0;k<12;k++){
   const a=k*tau/12;
   nest(0,1.19,0,a,()=>{
     box(0,.001,2.281,.065,.01,.123,ivory);
     for(const j of [-1,1])box(j*.088,.001,2.306,.049,.009,.074,brass);
   });
 }
}
function mainTable(def){
 const round=['salon','observatory','council','concert','throne','lunar'].includes(def.layout),long=def.layout==='feast';
 const w=long?2.93:4.72,d=long?6:3.55,level=1.19;
 if(def.layout==='lunar'){
  drum(0,.017,0,4.08,.028,0x1b1b43,4.08,80);
  for(const r of [3.64,4.02])hoop(0,.037,0,r,.018,gilt,half,brushed,72);
 }else pad(0,0,8.34,8.34,def.layout==='concert'?0x463057:def.layout==='duel'?0x512d42:0x823b42);
 shadow(0,0,w*1.68,d*1.77,.093);
 if(round){
  drum(0,.2,0,1.27,.26,walnut,1.02,32);drum(0,.71,0,.82,.98,cherry,.45,24);
  drum(0,1.015,0,2.67,.28,wood,2.71,56);drum(0,1.155,0,2.48,.06,rug,2.48,56);
  for(const yy of [.956,1.11,1.167])hoop(0,yy,0,yy>1.14?2.53:2.69,.027,gilt,half,brushed,56);
 }else{
  soft(0,.943,0,w-.12,.42,d-.12,wood,.112);
  soft(0,1.068,0,w+.1,.184,d+.1,honey,.075);
  soft(0,1.145,0,w-.17,.052,d-.17,brass,.021);
  soft(0,1.174,0,w-.26,.028,d-.26,rug,.01);
  for(const x of [-w/2+.3,w/2-.3]){
   for(const z of [-d/2+.3,d/2-.3]){
    drum(x,.51,z,.149,.94,cherry,.237,12);drum(x,.16,z,.19,.14,brass,.18,12);hoop(x,.59,z,.202,.031,brass);
    orb(x,1.191,z,.067,.017,.067,gilt);
   }
   box(x,1.191,0,.024,.007,d-.6,brass);
  }
  for(const z of [-d/2+.3,d/2-.3])box(0,1.191,z,w-.6,.007,.022,brass);
  for(const side of [-1,1])for(let i=-4;i<=4;i++)gem(i*.281,.929,(d*.5-.05)*side,.081,i?brass:seafoam);
 }
 collisions.push({x:0,z:0,w:round?5.46:w+.43,d:round?5.46:d+.43});
 if(def.layout==='chess'){
  for(let i=0;i<8;i++)for(let j=0;j<8;j++)box((i-3.5)*.336,1.21,(j-3.5)*.336,.33,.042,.33,(i+j)%2?indigo:ivory);
  for(let i=0;i<8;i++){
   const x=(i-3.5)*.336;
   for(const a of [-1,1]){const z=a*1.17,c=a===1?coral:pine;drum(x,1.31,z,.11,.16,c,.05,12);orb(x,1.45,z,.082,.092,.082,c)}
  }
 }else{
  if(def.layout==='heart'){
   // 成对的信封和金色心形镶边，中央不放普通罗盘。
   for(let k=0;k<44;k++){
    const t=k*tau/44;
    const x=.59*Math.sin(t)**3,z=-.036*(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t));
    orb(x,1.202,z,.036,.015,.036,k%4?gilt:ivory);
   }
   for(const a of [-1,1]){
    const x=a*1.18;
    box(x,1.204,0,.69,.02,.41,ivory);
    for(const b of [-1,1])box(x+b*.16,1.218,0,.36,.01,.018,brass,-b*.47);
    drum(x,1.23,.07,.075,.037,0xb13252,.075,16);
   }
  }else if(def.layout==='concert')scoreInlay();else compass(0,1.202,0,long?.56:.78);
  for(const a of [-1,1]){
   // 牌边同高。每张牌的旋转外接宽度小于 .31，最远角不触及桌沿。
   const z=a*(long?2.32:1.157);
   for(let i=0;i<4;i++)cardTile((i-1.5)*.324,level+.007,z+a*Math.abs(i-1.5)*.026,(i-1.5)*-.052*a,a<0?-1:[0,36,24,52][i]);
   for(let j=0;j<3;j++)for(let k=0;k<=j+1;k++){
    const x=(long?.91:.94+j*.225)*a,cz=long?z+a*(j-1)*.235:z;
    drum(x,level+.022+k*.045,cz,.098,.044,[coral,gilt,seafoam][j],.098,12);
    if(k===j+1)hoop(x,level+.044+k*.045,cz,.064,.009,ivory,half,dielectric,12);
   }
   if(!long)drink(1.72*a,level,-.78*a,a<0?pine:ivory);
  }
  if(long)for(const a of [-1,1])for(let k=-1;k<=1;k++){
   const x=a*.88,z=k*1.35-.275;drink(x,level,z);
   const dz=z+.55;
   drum(x,level+.021,dz,.21,.04,ivory,.25);orb(x,level+.141,dz,.16,.1,.15,0xe09b52);
  }
 }
 const n=def.layout==='lunar'?2:['concert','throne'].includes(def.layout)?8:round?6:4;
 if(long){
  for(const side of [1,-1]){
   chair(0,side*3.72,side===1?Math.PI:0);
   for(const z of [-1.45,1.45])chair(side*2.21,z,-half*side);
  }
 }else for(let i=0;i<n;i++){const a=i/n*tau+(def.layout==='lunar'?half:0);chair(Math.sin(a)*3.4,Math.cos(a)*(round?3.4:2.8),a+Math.PI)}
 if(def.layout==='council'||def.layout==='observatory')for(const sign of [-1,1]){
  const x=sign*1.45;
  drum(x,1.29,0,.22,.14,indigo,.18,22);
  hoop(x,1.63,0,.338,.032,brass,.45);hoop(x,1.63,0,.45,.016,gilt,-.4);
  orb(x,1.63,0,.2,.2,.2,0x7ddcff,0,0,0,lit);
 }
}
function whale(x,y,z,s,body){
 // 鲸灯的鳍、尾、腹部和两侧腮红使用独立的几何体。
 orb(x,y,z,.76*s,.428*s,.4*s,body,-.07,0,0,dielectric,18);
 orb(x-.116*s,y-.175*s,z,.593*s,.265*s,.374*s,ivory);
 orb(x+.71*s,y+.044*s,z,.49*s,.178*s,.193*s,body,.32);
 for(const side of [-1,1]){
  orb(x+1.12*s,y+.26*s,z+side*.155*s,.153*s,.305*s,.11*s,body,-.58,.76*side);
  orb(x+.06*s,y-.188*s,z+side*.369*s,.293*s,.097*s,.116*s,body,-.43);
  orb(x-.436*s,y+.008*s,z+side*.323*s,.062*s,.077*s,.037*s,ink);
  orb(x-.457*s,y+.029*s,z+side*.359*s,.017*s,.017*s,.015*s,ivory);
  orb(x-.34*s,y-.08*s,z+side*.353*s,.07*s,.032*s,.025*s,0xff9c85);
 }
 for(let i=-1;i<=1;i++)gem(x-.146*s+i*.13*s,y+(.72-Math.abs(i)*.117)*s,z,.066*s,gilt,lit);
}
function chandelier(){
 drum(0,5.21,0,.28,.45,brass,.31,12);
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4,x=Math.sin(a)*1.67,z=Math.cos(a)*1.67;
  rod([x,4.15,z],[0,5.34,0],.021,brass);
  drum(x,4.25,z,.12,.296,0xffdf92,.077,10,lit);
  gem(x,3.99,z,.112,seafoam);
 }
 hoop(0,4.16,0,1.67,.07,brass,half,brushed,52);hoop(0,4.08,0,1.6,.022,gilt,half,brushed,52);
 const whaleLight=model(group,0,3.62,0,()=>{
  whale(0,0,0,1.05,0x579ed0);
  hoop(0,0,0,.99,.022,gilt,.29,brushed,48);
 });
 animators.push(t=>{whaleLight.rotation.y=.18+Math.sin(t*.52)*.28;whaleLight.position.y=3.62+.057*Math.sin(t*1.45)});
 glow(0,3.7,-.15,3);
}
function counter(){
 const x=-6.29,z=-4.24;
 collisions.push({x,z,w:3.53,d:2.49});
 shadow(x,z,5.4,4.25);
 soft(x,.73,z,3.52,1.45,2.38,cherry,.1);
 soft(x,1.49,z,3.77,.19,2.61,honey,.07);
 for(const a of [-1,1]){
  box(x+a*1.737,.76,z,.043,.92,2.2,wood);
  for(const d of [-1,-.53,0,.53,1])box(x+a*1.781,.76,z+d,.026,1.12,.048,brass);
 }
 for(let i=-3;i<=3;i++){
  soft(x+i*.45,.77,z+1.207,.41,.91,.12,wood,.038);
  gem(x+i*.45,.76,z+1.27,.125,i?brass:seafoam);
 }
 for(const y of [.16,1.28])box(x,y,z+1.27,3.44,.06,.066,gilt);
 for(let i=0;i<5;i++)bottle(x-1.3+i*.31,1.585,z+.33,i,.75+rnd()*.39);
 for(let i=0;i<3;i++)drink(x+.36+i*.48,1.585,z+.79);
 for(const pz of [-6.39,-8.08])potted(-7.69,floorTop,pz,1.2);
 sign('鲸 灯 吧 台',x-1.28,4.22,z,2.29);
 for(const xx of [-8.4,-6.62])rod([xx,4.42,z],[xx,5.66,z],.02,brass);
}
function hearth(){
 const x=6.39,z=-5.57;
 nest(x,0,z,0,()=>{
  soft(0,2.56,0,3.54,5.16,1.64,0x663339,.16);
  for(let i=0;i<6;i++){
   for(const side of [-1,1])soft(side*1.48,.28+i*.38,.98,.67,.37,.51,i%2?0xb46b50:0x995541,.055);
   for(let j=0;j<5;j++)soft((j-2)*.69,2.595+i*.45,.843,.68,.44,.18,(j+i)%2?0x874344:0x914d45,.048);
  }
  soft(0,1.03,.96,2.39,2,.177,0x281c29,.07);
  soft(0,.12,1.22,3.95,.225,1.38,0x514150,.062);
  soft(0,2.14,1.111,2.7,.305,.35,0xb96e46,.08);
  soft(0,2.396,.94,4.05,.21,1.04,walnut);
  box(0,2.51,1.42,3.92,.047,.058,brass);
  for(const i of [-1,1]){
   rod([-1,.38,1.4+i*.12],[.99,.52+i*.16,1.36-i*.16],.154,cherry);
   potted(i*1.48,2.501,1.20,.48);
  }
  for(let i=-2;i<=2;i++)drum(i*.44,2.645,1.11,.108,.24,i%2?gilt:pine);
  const fire=model(group,0,.45,1.31,()=>{
   for(let i=-4;i<=4;i++){
    orb(i*.187,.346,0,.224,.484-.041*Math.abs(i),.165,0xff6426,i*.11,0,0,lit,8);
    orb(i*.166,.257,.137,.113,.26,.12,0xffda53,-i*.06,0,0,lit,8);
   }
   glow(0,.44,.25,3.9);
  });
  for(let i=-4;i<=4;i++)box(i*.22,.515,1.715,.045,.625,.064,ink);
  box(0,.69,1.713,2.03,.072,.06,ink);
  hoop(0,3.81,1.08,.782,.087,brass,0);
  drum(0,3.81,1.055,.721,.098,indigo,.721,36,dielectric,half);
  for(let i=0;i<12;i++)gem(.61*Math.sin(i*Math.PI/6),3.81+.61*Math.cos(i*Math.PI/6),1.144,.064,gilt);
  drum(0,3.81,1.206,.062,.05,gilt,.062,16,dielectric,half);
  // 两根指针各自成组，由挂钟面板或设备时间拨动。
  clockHands=[model(group,0,3.81,1.17,()=>rod([0,-.09,0],[0,.4,0],.037,ivory)),model(group,0,3.81,1.19,()=>rod([0,-.12,0],[0,.6,0],.024,gilt))];
  turnHands();
  shadow(0,1.16,6,3.5);
  animators.push(t=>{fire.visible=fireOn;fire.scale.y=1+.12*Math.sin(9*t)+.045*Math.cos(16*t);tints.ember.value=fireOn?1+.042*Math.sin(9*t):0});
 });
 collisions.push({x,z:z+.45,w:3.71,d:2.73});
}

function kitty(){
 const x=-5.06,z=4.29,ginger=0xf59c4b;
 nest(x,0,z,.32,()=>{
  shadow(0,0,2.89,2.63);
  drum(0,.28,0,.86,.48,cherry,.86,32);
  for(let i=0;i<24;i++){
   const a=tau*i/24;
   gem(Math.cos(a)*.859,.298,Math.sin(a)*.859,.054,i%3?gilt:seafoam);
  }
  hoop(0,.46,0,.84,.037,brass);orb(0,.55,0,.92,.245,.88,coral);
  orb(.09,.973,-.103,.604,.407,.457,ginger);
  for(let k=0;k<3;k++)orb(.12+.143*k,1.267,-.07,.058,.092,.234,0xab552d);
  for(const k of [-1,1])orb(-.18+k*.228,.856,.43,.167,.117,.211,ivory);
  const head=model(group,-.21,1.25,.297,()=>{
   orb(0,0,0,.464,.398,.361,ginger,0,0,0,dielectric,18);
   for(const s of [-1,1]){
    drum(.306*s,.323,0,.22,.422,ginger,.015,4,dielectric,0,-s*.36);
    drum(.306*s,.339,.083,.145,.224,0xf58b87,.01,4,dielectric,0,-s*.36);
    orb(.159*s,.027,.34,.044,.06,.034,ink);
    orb(.165*s,.05,.369,.012,.014,.017,ivory);
    orb(.066*s,-.079,.342,.097,.078,.046,ivory);
    orb(.249*s,-.062,.294,.061,.024,.028,0xf27a61);
    for(const y of [-.013,-.072])rod([.23*s,y,.329],[s*.48,y-.02,.32],.007,walnut);
   }
   orb(0,-.052,.395,.044,.027,.022,walnut);
   arc(-.041,-.086,.392,.041,Math.PI+.12,tau-.06,.006,walnut,7,dielectric);
   arc(.041,-.086,.392,.041,Math.PI+.06,tau-.12,.006,walnut,7,dielectric);
   hoop(0,-.267,-.015,.288,.031,pine);orb(0,-.31,.263,.06,.065,.052,brass);
   for(let i=-1;i<=1;i++)orb(i*.102,.284,.229,.028,.119,.031,0xb96233,.17*i);
  });
  const hearts=model(group,.268,1.86,.49,()=>{
   for(const [x,y,r] of [[0,0,.115],[.232,.166,.065]]){
    for(const side of [-1,1])orb(x+.46*r*side,y,0,r*.62,r*1.096,r*.35,0xff5a88,-side*.667,0,0,lit);
   }
   gem(-.18,.079,0,.05,0xffde90,lit);gem(.114,.234,0,.039,ivory,lit);
  });
  const tail=model(group,.49,.915,-.15,()=>{
   arc(.072,.343,.16,.357,-half,1.66,.104,ginger,12,dielectric);
   orb(.047,.69,.167,.126,.127,.127,ivory);
  });
  animators.push(t=>{
   const happy=catUntil>elapsed;
   hearts.visible=happy;hearts.position.y=1.879+.049*Math.sin(t*5);
   hearts.scale.setScalar(reduced()?1:Math.min(1,Math.max(0,(catUntil-elapsed)*3),Math.max(0,(elapsed-catUntil+2.6)*6)));
   head.position.y=1.25+.02*Math.cos(2*t)+(happy?Math.abs(Math.sin(5*t))*.117:0);
   head.rotation.y=.06*Math.cos(t)+(happy?.25:0);
   head.rotation.z=(happy?.21:.03)*Math.sin(3*t);tail.rotation.z=Math.sin((happy?8:2)*t)*.3;
  });
 });
 collisions.push({x,z,w:1.76,d:1.57});
}
// 喇叭由一条外扩的曲线旋转而成。内壁反向绕面，十二条凸棱在口沿收成花瓣。
function brassHorn(){
 const point=(t,a,inside=false)=>{
  const scallop=.5-.5*Math.cos(12*a);
  const radius=.082+.12*t+.46*t**3-.039*scallop*t**5-(inside?.011:0);
  return [radius*Math.cos(a),radius*Math.sin(a),.92*t-.052*scallop*t**6];
 };
 for(const inside of [true,false]){
  const bell=geom('horn-'+inside,()=>{
   const vertices=[],indices=[],shine=[],steps=72,levels=14;
   for(let j=0;j<=levels;j++)for(let i=0;i<steps;i++){
    const a0=tau*i/steps,t=j/levels;
    vertices.push(...point(t,a0,inside));
    const fold=.84+.23*Math.cos(12*a0+.9)+.084*Math.sin(a0*4);
    shine.push(fold*(inside?.12+1.16*t*t:.53+.63*t)+.29*Math.max(0,Math.cos(a0*2+.4))*t);
    if(!j)continue;
    const a=(j-1)*steps+i,b=(j-1)*steps+(i+1)%steps,c=a+steps,d=b+steps;
    indices.push(...(inside?[a,c,b,b,c,d]:[a,b,c,b,d,c]));
   }
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
   g.setAttribute('lustre',new T.Float32BufferAttribute(shine,1));
   g.setIndex(indices);g.computeVertexNormals();return g;
  });
  batchPart(bell,inside?0xda8634:0xbe682b,0,0,0,1,1,1,0,0,0,brushed);
 }
 for(let i=0;i<72;i++)rod(point(1,i*tau/72),point(1,(i+1)*tau/72),.022,gilt,brushed,6);
 for(let i=0;i<12;i++)for(let j=1;j<=8;j++){
  const a=i*tau/12;
  rod(point((j-1)/8,a,true),point(j/8,a,true),.009,gilt,brushed,5);
 }
 drum(0,0,.058,.086,.024,ink,.086,14,dielectric,half);
 for(const t of [.19,.29,.39])hoop(0,0,.92*t,point(t,0,true)[0],.009,0x8a3f24,0);
}
function gramophone(){
 const x=5.08,z=4.38;
 nest(x,0,z,-.4,()=>{
  shadow(0,0,3.18,2.37);soft(0,.65,0,1.67,1.25,1.19,wood);
  for(const y of [.175,1.178])soft(0,y,0,1.8,.119,1.33,honey,.04);
  soft(0,.663,.615,1.363,.786,.035,walnut,.014);
  for(let j=-5;j<=5;j++)box(j*.114,.663,.644,.032,.66,.03,brass);
  for(const y of [.309,1.011])box(0,y,.648,1.28,.026,.028,gilt);
  for(const a of [-1,1]){
   for(const b of [-1,1])orb(a*.689,.102,b*.485,.128,.096,.128,brass);
   box(a*.76,.658,.589,.053,.86,.035,brass);
   drum(a*.687,1.313,.432,.063,.131,brass,.056,12);
  }
  hoop(0,.663,.677,.222,.028,gilt,0);
  drum(0,.663,.682,.204,.038,pine,.204,22,dielectric,half);
  gem(0,.663,.724,.115,gilt);
  rod([.793,.803,.247],[1.054,.803,.247],.038,gilt);
  rod([1.054,.803,.247],[1.054,.564,.404],.033,brass);
  rod([1.031,.564,.404],[1.287,.564,.404],.064,walnut);
  for(const y of [1.264,1.371])hoop(0,y,0,.488,.021,gilt,half,brushed,48);
  drum(0,1.332,0,.472,.11,ink,.472,36);
  const vinyl=model(group,0,1.394,0,()=>{
   for(const r of [.19,.232,.271,.31,.35,.393,.437])hoop(0,0,0,r,.006,r===.437?brass:0x58697a,half,brushed,32);
   drum(0,.004,0,.152,.022,coral);drum(0,.041,0,.025,.075,brass);
   box(0,.016,.108,.097,.009,.034,ivory);
   for(let i=0;i<5;i++)box(.217+.048*i,.002,.071,.031,.005,.043,0x96b7bc,.23);
  });
  rod([-.582,1.333,-.322],[-.582,1.49,-.322],.061,brass);
  const arm=model(group,-.582,1.49,-.322,()=>{
   drum(0,0,0,.075,.089,gilt);
   rod([0,0,0],[.039,.093,.228],.031,gilt);
   rod([.039,.093,.228],[.268,.035,.49],.026,gilt);
   drum(.268,.019,.49,.077,.051,brass,.079,18);
   drum(.268,-.016,.49,.055,.035,ivory);
   rod([.268,-.022,.49],[.292,-.083,.49],.008,ink);
  });
  let spin=0,lastBeat=0;
  const notes=model(group,-.61,2.43,.64,()=>{
   for(const [x,y] of [[0,0],[.173,.087]]){
    orb(x,y,0,.073,.052,.035,0x95ffed,.33,0,0,lit);
    box(x+.058,y+.128,0,.031,.232,.03,0x95ffed,0,lit);
   }
   rod([.046,.227,0],[.238,.326,0],.029,0x95ffed,lit);
   gem(-.15,.231,0,.061,gilt,lit);
  });
  animators.push(t=>{
   const playing=!!window.DeepseaMusic?.playing&&!window.DeepseaMusic.paused;
   notes.visible=playing;
   if(playing)spin+=Math.min(.12,Math.max(0,t-lastBeat));
   lastBeat=t;
   vinyl.rotation.y=-spin*3.52;
   arm.rotation.y=playing?.07+.098*Math.sin(spin*.046):-.54;
   arm.rotation.x=playing?0:-.17;
   if(playing){notes.position.y=2.436+.091*Math.sin(t*4);notes.rotation.z=.126*Math.sin(t*3.1)}
  });
  rod([.58,1.24,-.34],[.58,1.895,-.34],.07,brass);
  rod([.58,1.855,-.34],[.189,2.135,-.33],.099,brass);
  nest(.19,2.123,-.328,0,brassHorn,-.245);
 });
 collisions.push({x,z,w:1.69,d:1.29});
}
function station(id,x,z){
 const west=x<0,accent=({pairs:0xc15161,darts:0x2c8a94,tea:0x229b80,lamps:0x6256a4})[id];
 const title=({pairs:'双 生 翻 牌',darts:'星 环 飞 镖',tea:'月 港 调 茶',lamps:'九 星 点 灯'})[id];
 nest(x,0,z,0,()=>{
  shadow(0,0,3.86,2.7,.095);
  for(const side of [-1,1]){
   box(side*1.1,1.64,-.557,.132,3.12,.18,honey);
   orb(side*1.1,3.33,-.552,.13,.179,.13,gilt);
  }
  soft(0,1.03,-.555,2.23,1.77,.136,wood);
  soft(0,2.09,-.54,2.20,2.12,.15,accent);
  soft(0,.65,0,2.43,1.14,1.38,cherry,.125);
  soft(0,.676,.7,2.15,.73,.12,brass,.052);
  soft(0,.675,.73,2.07,.638,.13,accent,.06);
  soft(0,1.215,0,2.58,.16,1.63,honey);
  soft(0,1.301,0,2.419,.043,1.5,brass,.017);
  slabLabel();function slabLabel(){sign(title,0,.697,.801,1.85)}
  if(west){
   soft(0,3.181,-.48,2.56,.206,.348,honey,.054);
   for(let j=-4;j<=4;j++)gem(j*.23,3.19,-.287,.067,j===0?seafoam:gilt,lit);
  }else{
   for(let j=-4;j<=4;j++){
    soft(j*.281,3.18,-.1,.277,.142,1.15,j%2?ivory:accent,.032,0,dielectric,.247);
    orb(j*.281,2.997,.45,.14,.173,.074,j%2?ivory:accent);
   }
  }
  if(id==='pairs'){
   for(let i=-1;i<=1;i++)for(let j=0;j<2;j++){
    const x=i*.57,y=1.82+j*.696;
    soft(x,y,-.36,.442,.624,.09,ivory,.026);
    soft(x,y,-.298,.364,.53,.048,j===1?indigo:warmSuit(i),.02);
    gem(x,y,-.236,.138,j===1?gilt:ivory);
   }
   for(let k=-3;k<=3;k++)cardTile(.318*k,1.33,.296,-.026*k,k===1?1:-1);
  }else if(id==='darts'){
   nest(0,2.199,-.34,0,()=>{
    for(const [i,r] of [.865,.79,.69,.548,.47,.27,.139,.072].entries())drum(0,0,.032*i,r,.051,[brass,indigo,ivory,coral,indigo,ivory,pine,coral][i],r,40,dielectric,half);
    for(let k=0;k<16;k++){
     const a=k*tau/16;rod([.33*Math.sin(a),.33*Math.cos(a),.168],[.78*Math.sin(a),.78*Math.cos(a),.168],.014,gilt);
    }
   });
   for(const dx of [-.34,0,.34]){
    rod([dx,1.35,.16],[dx+.22,1.44,.51],.028,indigo);gem(dx+.22,1.44,.515,.084,coral);
   }
  }else if(id==='tea'){
   for(let k=0;k<2;k++){
    const y=k*.686+1.482;box(0,y,-.234,2.12,.07,.376,wood);
    for(let i=-2;i<=2;i++)bottle(i*.376,y+.044,-.231,i+2+k,.782);
   }
   for(let i=-2;i<=2;i++)drink(i*.443,1.337,.42,i%2?pine:ivory);
   orb(0,1.744,.09,.319,.326,.313,ivory);hoop(.326,1.744,.08,.161,.034,brass,0);
   rod([-.206,1.7,.12],[-.481,1.926,.11],.118,ivory,dielectric,10,.047);drum(0,2.046,.09,.212,.071,brass,.172);orb(0,2.139,.082,.072,.073,.074,brass);
  }else{
   for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
    const a=i*.528,b=2.207+j*.525;
    soft(a,b,-.31,.467,.459,.126,indigo,.055);
    const on=i*j===0;orb(a,b,-.181,.157,.159,.105,on?0xffcf6e:0x768bad,0,0,0,on?lit:brushed);
    hoop(a,b,-.18,.168,.021,brass,0,brushed,14);
   }
   compass(0,1.349,.275,.427);
  }
 });
 collisions.push({x,z,w:2.58,d:1.63});
 hotspots.push({type:'arcade',id,x,z,y:2.13,top:3.52,radius:1.07,label:title.replace(/ /g,''),zone:west?'west':'east'});
}
function warmSuit(i){return i===0?coral:pine}
const loungeX=12.83,sofaZ=9.497,teaOffset=1.83;
// 沙发前沿与茶几后沿的正中。角色、影子和交互区域共用这个落点。
const guestZ=sofaZ-(.69+teaOffset-1.17/2)/2;
function wings(){
 for(const side of [-1,1]){
  const x=side*loungeX;
  const arcadeTop=pad(x,0,6.94,6.72,side<0?0x90394c:0x1d6b69);
  garland(x-3.65,x+3.65,4.97,-1.32,13);
  for(const s of [-1,1]){
   shelf(x+s*1.89,-5.72,3.33,0,side>0);
   potted(x+s*2.7,arcadeTop,2.24,.94);
   potted(x+s*2.7,arcadeTop,-2.13,1.2);
  }
  station(side<0?'pairs':'tea',x-1.715,0);station(side<0?'darts':'lamps',x+1.715,0);
  // 南窗下的皮沙发、矮几和阅读灯。
  nest(x,0,sofaZ,Math.PI,()=>{
   const loungeTop=pad(0,.92,6.97,4.75,side<0?pine:0x813945);
   soft(0,.456,0,4.34,.689,1.38,wood,.173);soft(0,1.079,-.47,4.23,1.37,.432,side<0?coral:pine,.147);
   for(let j=-1;j<=1;j++)soft(j*1.27,.817,.106,1.26,.36,1.06,side<0?0xa5424f:0x368890,.14);
   for(const i of [-1,1]){
    soft(i*2.08,.892,0,.447,.629,1.47,wood,.14);
    soft(i*1.55,1.308,.059,.67,.701,.261,ivory,.097,0,dielectric,-.23,i*.146);
    gem(i*1.55,1.33,.22,.127,brass);potted(i*2.89,loungeTop,-.34,1);
   }
   soft(0,.716,teaOffset,2.55,.174,1.17,honey);
   for(const a of [-1,1])for(const b of [-1,1])drum(a*1.06,.361,1.83+b*.412,.062,.603,brass);
   drink(-.5,.813,1.776);drink(.493,.813,1.848,pine);
   shelf(0,-1.398,3.4,0,true);
  });
  collisions.push({x,z:9.53,w:4.57,d:1.43},{x,z:7.66,w:2.63,d:1.24});
  hotspots.push({type:'sofa',id:side<0?'west':'east',x,z:sofaZ-.25,y:1.25,top:1.72,radius:1.86,label:'沙发邀约'});
 }
}
// 立式风琴、谱架、双侧铜管和悬挂的八音风铃，随厅室成批创建或卸载。
function concertHall(){
 const lacquer=0x242336,rose=0xac5459,pipe=0xf1b863;
 nest(0,0,-8.93,0,()=>{
  soft(0,.16,0,4.54,.25,1.04,wood,.08);
  soft(0,.84,-.16,4.33,1.23,.63,lacquer,.09);
  box(0,.71,.166,3.12,.85,.08,0x6a3d4c);
  for(let i=-6;i<=6;i++)box(i*.23,.713,.216,.016,.764,.016,brass);
  for(const dx of [-.19,0,.19])soft(dx,.319,.315,.112,.049,.247,gilt,.017);
  for(const y of [.293,1.08,1.52])box(0,y,-.019,4.42,.071,.91,brass);
  soft(0,1.139,.35,3.47,.12,.681,wood,.03);
  for(let k=0;k<28;k++){
    const x=(k-13.5)*.113;
    box(x,1.235,.412,.107,.072,.478,ivory);
    if(k<27&&![2,6].includes(k%7))box(x+.0565,1.305,.327,.065,.079,.294,ink);
  }
  for(const dir of [-1,1]){
    soft(dir*1.74,.798,.43,.17,1.08,.201,wood,.04);
    soft(dir*.264,1.764,.104,.51,.418,.037,ivory,.01,dir*.14,dielectric,-.185);
    for(let j=0;j<5;j++)box(dir*.26,1.684+j*.042,.181-j*.008,.376,.007,.007,0x733a35,dir*.115);
    for(let j=0;j<4;j++)orb(dir*(.12+j*.083),1.709+j%3*.048,.216,.022,.016,.013,ink);
    box(dir*1.949,1.96,-.206,.402,2.89,.45,rose);
    for(let j=0;j<6;j++){
      const x=dir*(1.266+j*.171),base=1.589,h=1.15+j*.285;
      drum(x,base+h/2,-.153,.078,h,pipe,.078,10,brushed);
      for(const offset of [.08,h-.108])drum(x,base+offset,-.153,.084,.047,brass,.084,10);
      box(x,base+.296,-.074,.089,.117,.012,ink);
      drum(x,base+h,-.153,.069,.012,ink,.069,10);
    }
    box(dir*2.277,2.32,-.238,.16,4.28,.42,wood);
    gem(dir*2.277,4.591,-.233,.145,gilt);
    rod([dir*1.13,2.86,-.18],[dir*2.269,4.38,-.18],.071,brass,brushed);
    for(let n=0;n<4;n++){
      const x=dir*(.33+n*.452),y=4.324-.236*n;
      rod([x,y,-.31],[x,5.29,-.31],.011,brass);
      drum(x,y,-.31,.129,.189,n%2?gilt:ivory,.052,12,lit);
      orb(x,y-.131,-.31,.045,.054,.045,brass);
    }
  }
 });
 collisions.push({x:0,z:-8.85,w:4.73,d:1.27});
 hotspots.push({id:'piano',type:'prop',zone:'main',x:0,z:-8.442,y:1.279,radius:1.62,top:1.914,label:'弹奏海风琴'});
}
// 三级台阶上的潮汐王座。八盏引路灯分列两侧，对应最多八位挑战者。
function throneHall(){
 const velvet=0x8f2c42,shade=0x2a1a30;
 nest(0,0,-8.93,0,()=>{
  for(let k=0;k<3;k++){
   soft(0,.1+k*.17,.12-k*.1,4.54-k*.82,.2,1.24-k*.16,k%2?wood:shade,.05);
   box(0,.2+k*.17,.735-k*.18,4.4-k*.82,.018,.026,gilt);
  }
  soft(0,.93,.02,1.36,.42,.78,wood,.07);
  soft(0,1.18,.05,1.13,.16,.7,velvet,.06,0,dielectric);
  soft(0,2.04,-.31,1.38,1.92,.19,wood,.08);
  soft(0,2.0,-.2,1.06,1.56,.1,velvet,.05,0,dielectric);
  for(let i=-1;i<=1;i++)for(let j=0;j<3;j++)gem(i*.33,1.52+j*.44,-.135,.05,gilt);
  for(const side of [-1,1]){
   soft(side*.75,1.33,.05,.19,.17,.84,brass,.045);
   drum(side*.75,1.03,.36,.075,.5,brass,.09,12);
   orb(side*.75,1.47,.44,.12,.12,.12,0xffb277,0,0,0,lit);
   rod([side*.69,2.88,-.3],[side*.98,3.36,-.3],.052,gilt,brushed);
   gem(side*.98,3.43,-.3,.12,coral,lit);
   drum(side*.69,2.02,-.3,.072,1.94,gilt,.072,12,brushed);
  }
  // 椅背顶上的冠与沙漏，正对着入口。
  for(let i=-2;i<=2;i++)rod([i*.21,3.0,-.3],[i*.27,3.29+(2-Math.abs(i))*.09,-.3],.036,gilt,brushed);
  soft(0,3.0,-.3,1.14,.1,.15,gilt,.03);
  gem(0,3.62,-.3,.13,0xffd98f,lit);
  for(const side of [-1,1])for(let k=0;k<4;k++){
   const x=side*(1.42+k*.27),z=.06+k*.17,h=1.24-k*.13;
   drum(x,.36+h/2,z,.028,h,brass,.05,10);
   drum(x,.39+h,z,.095,.05,gilt,.07,12);
   orb(x,.51+h,z,.056,.105,.056,0xffc777,0,0,0,lit);
  }
  for(const side of [-1,1]){
   box(side*2.02,2.9,-.4,.62,2.9,.05,velvet);
   for(const dy of [-1.4,1.42])box(side*2.02,2.9+dy,-.36,.7,.07,.08,gilt);
   for(let j=0;j<3;j++)gem(side*2.02,2.2+j*.66,-.34,.12,j===1?gilt:ivory);
  }
 });
 collisions.push({x:0,z:-8.85,w:4.73,d:1.27});
}
function accents(def){
 const id=def.layout;
 if(id==='concert')concertHall();
 if(id==='throne')throneHall();
 if(id==='court'||id==='archive'){shelf(5.59,10.99,3.08,Math.PI);if(id==='court')shelf(-5.55,10.99,3.55,Math.PI)}
 if(['chess','council','observatory'].includes(id)){
  const x=-6.49;
  drum(x,.689,7.89,.32,1.37,wood,.17,18);
  for(let i=0;i<(id==='chess'?3:id==='council'?4:5);i++)hoop(x,1.818,7.89,.63+i*.05,.019,gilt,.4*i);
  orb(x,1.82,7.89,.45,.45,.45,0x57a9a7);collisions.push({x,z:7.89,w:1.29,d:1.22});
 }
 if(id==='mirror')for(const side of [-1,1]){
  const x=side*5.4;soft(x,2.63,11.264,2.75,4.52,.176,brass);soft(x,2.63,11.15,2.55,4.29,.197,0x517d9c);
  for(let i=-2;i<=2;i++)gem(x,2.6+i*.66,10.989,.19,ivory);
 }
 if(['duel','bridge','salon','feast','heart'].includes(id)){
  nest(8.42,0,6.522,-half,()=>{
   box(0,2.98,0,2.57,3.74,.1,rug);
   for(let i=-1;i<=1;i++)gem(i*.64,3.08,.12,i?.34:.87,gilt);
   for(const yy of [1.23,4.77])box(0,yy,.08,2.66,.088,.074,brass);
  });
 }
}

const exploreEvents=[{id:'tide-glass',label:'拾取潮纹玻璃',title:'潮纹玻璃',text:'温热的蓝色玻璃映出远方潮汐。',reward:{kind:'insight',amount:1}},{id:'drift-token',label:'拾取漂流筹码',title:'漂流筹码',text:'木缝里藏着一枚尚未褪色的筹码。',reward:{kind:'tokens',amount:2}},{id:'quiet-current',label:'聆听静潮回响',title:'静潮回响',text:'短暂的静潮让你恢复了一点耐心。',reward:{kind:'resolve',amount:1}},{id:'morning-ledger',label:'翻到晨光账页',title:'晨光账页',text:'账本停在昨夜未写完的一行，旁边压着几枚备用筹码。',reward:{kind:'tokens',amount:3}},{id:'white-harbor',label:'拾起白港贝壳',title:'白港贝壳',text:'窗外白色天光落在贝壳上，你的思路忽然清晰。',reward:{kind:'insight',amount:2}},{id:'calm-teacup',label:'端起温茶',title:'温茶定心',text:'茶歇间留着一只温热的杯子，喝完后心跳慢了下来。',reward:{kind:'resolve',amount:2}}];
// 静态立绘保留原图比例。待机帧预留了发梢和翅膀的活动空间，切贴图时抵消透明留白。
const artAspect=[734/1315,1024/1536,941/1672,940/1672,941/1672,941/1672,941/1672,1024/1536,941/1672];
const liveInsets=[[502,899,72],[572,858,92],[510,906,66],[509,906,66],[510,906,66],[510,906,66],[510,906,66],[594,891,66],[510,906,66]];
let footprints;
function placeShadow(actor,x,z){
 const matrix=new T.Matrix4().makeRotationX(-half);
 matrix.scale(new T.Vector3(actor.mesh.geometry.parameters.width*1.12,.94,1));
 footprints.setMatrixAt(actor.index,matrix.setPosition(x,.105,z));
 footprints.instanceMatrix.needsUpdate=true;
}
function setExpressions(){
 for(const a of actors){
  const pose=config.pose?.(a.id)||'';
  if(a.pose===pose)continue;
  a.pose=pose;
  if(a.base)a.updateFace();
 }
}
function addActor(id,x,z,height){
 const index=ids.indexOf(id),width=height*artAspect[index];
 const geo=keep(new T.PlaneGeometry(width,height));
 const mat=keep(new T.MeshBasicMaterial({transparent:true,toneMapped:false,depthWrite:false,alphaTest:.025,fog:false}));
 const mesh=new T.Mesh(geo,mat);mesh.position.set(x,height/2+.05,z);group.add(mesh);
 const entry={id,index,mesh,greet:-5,standing:true,liveOffset:0,pose:config.pose?.(id)||''};
 placeShadow(entry,x,z);actors.push(entry);
 if(config.art){
  let version=0;
  entry.updateFace=async()=>{
   const job=++version,texture=images.get(id);
   let pixels=entry.base;
   if(entry.pose){
    try{pixels=await window.DeepseaPortraits.expression(id,entry.pose,entry.base)}
    catch{pixels=entry.base}
   }
   if(job!==version||images.get(id)!==texture||dead)return;
   texture.image=pixels;texture.needsUpdate=true;invalidate();
  };
  const loaded=texture=>{
   entry.base=texture.image;invalidate();
   if(entry.pose)entry.updateFace();
  };
  const map=new T.TextureLoader().load(config.art(id),loaded,undefined,()=>{
   if(!config.originalArt||images.get(id)!==map)return;
   const fallback=new T.TextureLoader().load(config.originalArt(id),loaded);
   fallback.colorSpace=T.SRGBColorSpace;
   if(mat.map===map)mat.map=fallback;
   images.set(id,fallback);map.dispose();
  });
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=renderer?Math.min(4,renderer.capabilities.getMaxAnisotropy()):1;
  images.set(id,map);mat.map=map;
 }
 let liveMap=null;
 entry.paint=canvas=>{
  if(canvas){
   if(!liveMap){
    const [w,h,y]=liveInsets[index];
    liveMap=new T.CanvasTexture(canvas);
    liveMap.colorSpace=T.SRGBColorSpace;
    liveMap.generateMipmaps=false;
    liveMap.minFilter=T.LinearFilter;
    mat.map=liveMap;
    mesh.scale.set(640/w,1024/h,1);
    entry.liveOffset=height*(y+h/2-512)/h;
   }
   liveMap.needsUpdate=true;
  }else if(liveMap){
   mat.map=images.get(id);
   liveMap.dispose();liveMap=null;
   mesh.scale.set(1,1,1);entry.liveOffset=0;
  }
  // 面板打开后不再跑动画回调，换图时当场校正高度，免得人物停在上一张图的位置。
  mesh.position.y=height*.5+.05+entry.liveOffset;
  invalidate();
 };
 animators.push(t=>{
  if(!entry.standing)return;
  const greet=elapsed<entry.greet?Math.sin(Math.PI*(entry.greet-elapsed)/1.88):0;
  mesh.position.y=height*.5+.05+entry.liveOffset;
  mesh.rotation.z=t&&!liveMap?Math.sin(t*1.07+index)*.003+greet*.018:0;
 });
}
function syncActorExtras(a){
 a.mesh.visible=a.standing;
 // 正交朝向镜头，避免屏幕边缘的大幅透视拉伸。
 a.mesh.rotation.order='YXZ';
 a.mesh.rotation.y=look.yaw;
}
let common=null,capturedEvent,roomParts=null,roomResources=new Set();
function layout(id){
 resetPull();
 const def=SCENES[id];active=id;
 if(roomParts){group.remove(roomParts);for(const r of roomResources)r.dispose?.();roomResources.clear()}
 roomParts=new T.Group();group.add(roomParts);
 const shared=resources,primitives=baseGeom;
 resources=roomResources;baseGeom=new Map();dest=roomParts;
 frame=new T.Matrix4();seed=5417;wood=def.wood;rug=def.cloth;
 collisions=common.collisions.slice();hotspots=common.hotspots.slice();
 mainTable(def);accents(def);finishBatch();hangExhibit(id);
 resources=shared;baseGeom=primitives;dest=group;
 // 每间厅拥有独立桌椅布局与探索位置。
 const eventSide=Math.random()<.5?-1:1;
 sceneEvent=exploreEvents[Math.floor(Math.random()*exploreEvents.length)];
 eventConsumed=false;capturedEvent.position.x=eventSide*12.2;capturedEvent.visible=true;
 hotspots.push({type:'event',eventKey:sceneEvent.id,...sceneEvent,x:eventSide*12.2,z:3.5});
 const seats=collisions.filter(c=>c.chair);
 seats.forEach((c,i)=>hotspots.push({type:'chair',id:String(i),x:c.x,z:c.z,y:.82,radius:.53,label:'坐下休息'}));
 hotspots.push({type:'table',id:id==='hall'?'classic':id,x:0,z:3.8,projectZ:0,y:1.25,radius:1.61,label:'入座 · '+def.name});
 navSpots=hotspots.filter(h=>['arcade','prop','character','event','table','sofa','painting'].includes(h.type));
 markerRoot=null;focus=null;near=null;
 config.onScene?.(active,def);drawMap();invalidate();
}

function build(id){
 active=SCENES[id]?id:'hall';const def=SCENES[active];
 group=new T.Group();scene.add(group);
 collisions=[];actors=[];hotspots=[];batch=new Map();animators=[];windowMaps=[];
 activeZone='';near=null;focus=null;dest=group;baseGeom=new Map();frame=new T.Matrix4();seed=882607;
 fireOn=config.fire?.()!==false;
 furnishMaterials(def);
 const moon=active==='apparition';
 if(moon)palace();else{building(def);chandelier()}
 for(const x of [-7,7])shelf(x,-9.63,3.04,0,x<0,true);
 counter();hearth();wings();kitty();gramophone();
 for(const s of [-1,1]){
  potted(7.46*s,floorTop,5.28,1.38);potted(7.6*s,floorTop,9.61,1.2);
  potted(2.69*s,floorTop,10.48,1.06);
 }
 soft(7,.735,8.51,1.45,1.49,.61,cherry);books(6.5,1.492,8.51,6);
 sign('航 海 手 记',7,1.04,8.161,1.49,Math.PI);collisions.push({x:7,z:8.51,w:1.45,d:.62});
 // 可迁移的影子合并为一次绘制，不用在漫游时每帧逐个更新。
 const residents=moon?ids:ids.slice(0,7);
 footprints=keep(new T.InstancedMesh(geom('plane',()=>new T.PlaneGeometry()),shadowMat,residents.length));
 footprints.frustumCulled=false;group.add(footprints);
 const places=[[-2.387,3.291],[3.26,-3.89],[-3.6,-8.2],[2.487,3.309],[-2.71,-3.966],[-6.65,.251],[6.45,.017]];
 if(moon){
  places[0]=[-5.73,8.85];places[3]=[5.43,8.86];
  places.push([-1.97,3.39],[2.03,3.39]);
 }
 residents.forEach((name,i)=>{
  const [x,z]=places[i];
  addActor(name,x,z,name==='claude'?3.34:3.08);
  hotspots.push({type:'character',id:name,x,z,label:'与 '+(window.DeepseaContent?.characters[name]?.name||({kimi:'Kimi',minimax:'MiniMax'})[name]||name)+' 对话',y:1.78,radius:.8});
 });
 const spot=(id,x,z,y,radius,label,top)=>hotspots.push({id,type:'prop',x,z,y,radius,label,top,zone:'main'});
 spot('cat',-5.06,4.29,1.11,.92,'摸摸橘猫',2.22);
 spot('music',5.08,4.38,1.84,1.14,'听留声机',3.24);
 spot('wine',-7,-9.19,2.12,1.29,'从酒柜取一瓶',3.78);
 spot('books',7,-9.19,2.12,1.29,'从书柜抽一本',3.78);
 spot('fire',6.39,-4.2,1.16,1.32,'拨动壁炉',2.91);
 spot('clock',6.39,-4.3,3.81,.8,'拨动挂钟',4.72);
 spot('bar',-6.29,-3.48,1.44,1.43,'调一杯茶',2.67);
 if(moon)spot('light',0,0,5.95,1.21,'转动月相仪',6.95);
 else spot('light',0,0,3.66,1.13,'切换鲸灯',4.5);
 if(moon)spot('glass',0,-9.47,3.06,1.7,'凝望明月',5.2);
 else if(['concert','throne'].includes(def.layout))spot('glass',0,-9.47,3.08,.98,'眺望海湾',3.62);
 else spot('glass',0,-9.47,2.66,1.67,'眺望海湾',3.18);
 // 探索物在地毯上方发光，拾取后连同提示一起隐藏。

 const eventMesh=capturedEvent=model(group,0,.49,3.5,()=>{
  gem(0,0,0,.23,0x79ffe9,lit);hoop(0,0,0,.28,.022,gilt,.57);glow(0,0,0,1.52);
 });
 animators.push(t=>{eventMesh.visible=!eventConsumed;eventMesh.position.y=.52+Math.sin(t*2)*.054;eventMesh.rotation.y=t*.94});
 hotspots.push({type:'archive',id:'journal',x:7,z:7.5,y:1.35,projectZ:8.5,radius:.77,label:'查看航海手记与物品'},
  {type:'door',id:'hall',x:0,z:10.8,y:1.74,radius:1.41,label:'选择另一间厅室'});
 finishBatch();
 common={collisions:collisions.slice(),hotspots:hotspots.slice()};
 layout(id);
 setLighting(theme,true);
 const values=new Float32Array(270*3);for(let i=0;i<values.length;i+=3){values[i]=rnd()*31-15.5;values[i+1]=.42+rnd()*4.6;values[i+2]=rnd()*19-9}
 const g=keep(new T.BufferGeometry());g.setAttribute('position',new T.BufferAttribute(values,3));
 const pm=keep(new T.PointsMaterial({color:0xffdc7c,size:.024,transparent:true,opacity:.62,depthWrite:false}));particles=new T.Points(g,pm);group.add(particles);
 for(const fn of animators)fn(0);
 let faces=0;group.traverse(o=>{if(o.isMesh)faces+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3});
 return {faces,batches:group.children.length};
}
function setLighting(name,force=false){
 if(!LIGHTING[name])return false;
 const changed=theme!==name;theme=name;
 if(!changed&&!force)return true;
 const p=LIGHTING[name],day=name==='bright',night=name==='night';
 for(const fn of windowMaps)fn(name);
 if(scene){scene.background=new T.Color(p.bg);scene.fog=new T.FogExp2(p.fog,day?.009:night?.022:.015)}
 tints.day.value=dayAmount??(day?1:night?0:.42);invalidate();
 return true;
}
let clockHands=[],clockMinute=600,dayAmount=null;
function turnHands(){
 const tau=Math.PI*2;
 clockHands[0]?.rotation.set(0,0,-(clockMinute%720)/720*tau);
 clockHands[1]?.rotation.set(0,0,-(clockMinute%60)/60*tau);
}
// 钟点决定指针，日光强度决定木料和墙面的明暗。主题仍由 setLighting 统一切换。
function setClock(minute,day){
 clockMinute=minute;dayAmount=day;tints.day.value=day;
 turnHands();invalidate();
}
function signal(id){
 invalidate();
 if(id==='light'&&active==='apparition'&&lunarFace){
  lunarPhase=(lunarPhase+1)%4;lunarFace.value=[1.64,0,2.92,-1.67][lunarPhase];
  return ['上弦','满月','月食','下弦'][lunarPhase];
 }
 if(id==='cat')catUntil=elapsed+2.6;
 if(id==='fire')fireOn=!fireOn;
 const npc=actors.find(a=>a.id===id);
 if(npc)npc.greet=elapsed+1.88;
 return fireOn;
}
function clear(){
 if(!scene)return;
 resetPull();keepsakes.clear();
 walkCards?.dispose();walkCards=null;
 frames.clear();wallpaper=ceiling=null;decorIndex=-1;
 for(const map of images.values())map.dispose();
 images.clear();clockHands=[];lunarFace=null;
 window.DeepseaPortraits?.stopWorld();
 scene.clear();group=roomParts=null;common=null;for(const r of roomResources)r.dispose?.();roomResources.clear();
 for(const r of resources)r.dispose?.();resources.clear();batch.clear();signs=[];
 windowMaps=[];animators=[];baseGeom?.clear();
}

const frameBox=()=>window.InnDisplay?.box||{width:window.innerWidth,height:window.innerHeight,cols:window.innerWidth,rows:window.innerHeight,top:0,left:0,scale:1};
const portraitScreen=()=>frameBox().width/frameBox().height<.77;
function enter(id='hall',opts={}){
 if(!supported)return false;
 dismissGuest();
 window.DeepseaPortraits?.stopWorld();
 const wanted=SCENES[id]?id:'hall';
 seated=null;seatReturn=null;view=opts.view||'walk';keys.clear();move={x:0,y:0};focus=null;
 if(group&&(wanted==='apparition')!==(active==='apparition'))clear();
 if(!group)build(wanted);
 else if(wanted!==active)layout(wanted);
 if(config.fire)fireOn=config.fire()!==false;
  footprints.visible=view==='walk';
 invalidate();
 if(view==='walk'){
  const p=opts.position;
  position={x:Number.isFinite(p?.x)?Math.max(-16,Math.min(16,p.x)):0,z:Number.isFinite(p?.z)?Math.max(-9,Math.min(11,p.z)):8};
  if(portraitScreen()&&position.x===0&&position.z===8)position.z=10.55;
  look={yaw:Number.isFinite(p?.yaw)?p.yaw:0,pitch:Number.isFinite(p?.pitch)?Math.max(-1,Math.min(.79,p.pitch)):active==='apparition'?.005:-.111};
  for(const a of actors){
   const h=hotspots.find(h=>h.type==='character'&&h.id===a.id);
   a.mesh.position.set(h.x,a.mesh.geometry.parameters.height/2+.05,h.z);a.standing=true;syncActorExtras(a);
  }
  if(hit(position.x,position.z))position=besidePlant(position)||{x:0,z:8};
 }else{
  position={x:0,z:5.3};look={yaw:0,pitch:-.1};
  for(const a of actors){a.standing=false;syncActorExtras(a)}
  toggleMap(false);
 }
 activeZone='';near=null;markerRoot=null;
 config.onStatus?.(supported?'ready':'fallback');updateCamera();return true;
}
function zone(){return position.x< -8.93?'west':position.x>8.93?'east':'main'}
let invited=null;
function moveGuest({actor,spot},x,z){
 spot.x=actor.mesh.position.x=x;spot.z=actor.mesh.position.z=z;
 placeShadow(actor,x,z);
 near=null;focus=null;markerRoot=null;config.onNear?.(null);invalidate();
}
function dismissGuest(){
 if(!invited)return;
 window.DeepseaPortraits?.stopWorld();
 const {x,z}=invited;
 moveGuest(invited,x,z);invited=null;
 if(hit(position.x,position.z)){
  position={x:0,z:portraitScreen()?10.55:8};updateCamera();sendPosition();
 }
}
function sofaCamera(actor,x){
 const halfFov=Math.tan(camera.fov*Math.PI/360);
 const distance=Math.max(2.12,2/halfFov);
 const face=actor.mesh.geometry.parameters.height*.86+.05;
 const pitch=Math.atan2(face-(config.eyeHeight||1.7),distance)-Math.atan(.47*halfFov);
 position={x,z:guestZ-distance};
 look={yaw:Math.PI,pitch};
}
function invite(id,lounge){
 const actor=actors.find(a=>a.id===id),spot=hotspots.find(h=>h.type==='character'&&h.id===id);
 if(!supported||!actor||!spot||!['walk','seated'].includes(view))return false;
 if(seated!==null)stand();
 const side=(lounge||zone())==='west'?-1:1;
 const x=side*loungeX;
 dismissGuest();
 window.DeepseaPortraits?.stopWorld();
 invited={actor,spot,x:spot.x,z:spot.z};
 moveGuest(invited,x,guestZ);
 sofaCamera(actor,x);
 keys.clear();move={x:0,y:0};drag=null;activeZone='';
 toggleMap(false);signal(id);updateCamera();sendPosition();
 return true;
}
function goZone(key){
 if(!supported||!['walk','seated'].includes(view)||!['west','east','main'].includes(key))return false;
 if(seated!==null)stand();
 const middle=key==='main',mobile=portraitScreen();
 position={x:middle?0:key==='west'?-12.83:12.83,z:middle?(mobile?10.55:8):(mobile?6.63:5.35)};
 look={yaw:0,pitch:middle?-.111:-.104};keys.clear();move={x:0,y:0};drag=null;near=null;focus=null;activeZone='';
 toggleMap(false);config.onNear?.(null);updateCamera();sendPosition();
 return true;
}
// 直达时选用碰撞盒以外的观察点，镜头看向物件中心。
function visit(key){
 if(invited?.actor.id===key)return invite(key);
 const h=hotspots.find(v=>['prop','character','painting'].includes(v.type)&&v.id===key);
 if(!h||!supported||!['walk','seated'].includes(view))return false;
 if(seated!==null)stand();
 const [x,z]=h.type==='painting'?[h.zone==='main'?-4.34:h.zone==='west'?-13.45:13.45,h.z]:({
  wine:[-6.89,-7.13],books:[6.89,-7.13],piano:[0,-6.46],cat:[-3.93,6.29],music:[3.24,6.23],fire:[5.01,-2.11],clock:[5.62,-1.35],bar:[-5.04,-1.42],glass:[.03,-7.16],light:[0,4.92],
  deepseek:active==='apparition'?[-4.41,6.85]:[-1.831,5.723],chatgpt:[4.39,-1.81],claude:[-3.211,-5.702],gemini:active==='apparition'?[4.41,6.85]:[1.876,5.724],
  kimi:[-1.51,5.83],minimax:[1.58,5.83],
  qianwen:[-4.085,-2.13],zhipu:[-5.8,2.384],grok:[5.591,2.297]
 })[key];
 if(hit(x,z))return false;
 position={x,z};const dx=x-h.x,dz=z-h.z;
 const targetY=h.type==='character'?(key==='claude'?2.135:2.027):key==='music'?1.64:h.y;
 look={yaw:Math.atan2(dx,dz),pitch:Math.atan2(targetY-(config.eyeHeight||1.7),Math.hypot(dx,dz))};
 if(h.type==='character')signal(key);
 keys.clear();move={x:0,y:0};drag=null;near=null;focus=null;activeZone='';
 toggleMap(false);config.onNear?.(null);updateCamera();sendPosition();
 return true;
}
function sendPosition(){invalidate();config.onMove?.({scene:active,x:position.x,z:position.z,yaw:look.yaw,pitch:look.pitch});drawMap()}
const inPlant=(c,x,z)=>(x-c.x)**2+(z-c.z)**2<(c.w/2+playerRadius)**2;
// 旧存档可能停在改动后的盆栽内。复位时给走向过道的下一步留出空间。
function besidePlant({x,z}){
 const pot=collisions.find(c=>c.plant&&inPlant(c,x,z));
 if(!pot)return null;
 const radius=pot.w/2+playerRadius+.12,start=Math.atan2(z-pot.z,x-pot.x);
 for(let i=0;i<24;i++){
  const a=start+(i%2?1:-1)*Math.ceil(i/2)*tau/24;
  const dx=Math.cos(a),dz=Math.sin(a),px=pot.x+dx*radius,pz=pot.z+dz*radius;
  if(hit(px,pz)||hit(px+dx*.36,pz+dz*.36))continue;
  if(hit(px+dx*.72,pz+dz*.72)||hit(px-dz*.15,pz+dx*.15)||hit(px+dz*.15,pz-dx*.15))continue;
  return {x:px,z:pz};
 }
 return null;
}
function hit(x,z){
 return x< -16||x>16||z< -9.1||z>11||collisions.some(c=>c.plant?inPlant(c,x,z):
  Math.abs(x-c.x)<c.w/2+playerRadius&&Math.abs(z-c.z)<c.d/2+playerRadius)||
 (view==='walk'&&actors.some(a=>Math.hypot(x-a.mesh.position.x,z-a.mesh.position.z)<.67));
}
let moved=false;
function walk(dt){
 if(view==='walk'&&!blocked){
  let dx=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0)+move.x;
  let dz=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0)-move.y;
  const len=Math.hypot(dx,dz);
  if(len>1){dx/=len;dz/=len}
  const speed=(keys.has('ShiftLeft')?5:3.4)*dt;
  const nx=position.x+(dx*Math.cos(look.yaw)-dz*Math.sin(look.yaw))*speed,nz=position.z+(-dx*Math.sin(look.yaw)-dz*Math.cos(look.yaw))*speed;
  if(!hit(nx,position.z))position.x=nx;if(!hit(position.x,nz))position.z=nz;
  if(len)moved=true;
 }
}
function updateCamera(){
 if(moved){moved=false;sendPosition()}
 camera.position.set(position.x,view==='table'?2.8:view==='seated'?config.seatHeight||1.38:config.eyeHeight||1.7,position.z);
 camera.rotation.order='YXZ';camera.rotation.set(view==='table'?-.15:look.pitch,look.yaw,0);camera.updateMatrixWorld();
 
 for(const a of actors){
  syncActorExtras(a);
 }
 if(view==='walk'&&!blocked){
  let best=null,dist=2.65;
  for(const h of hotspots){
   const d=Math.hypot(position.x-h.x,position.z-h.z);
   if(h.type==='painting'){
    // 在观画位置，E 键应选中画面，别让旁边的橘猫或沙发遮住画心。
    if(h.zone===zone()&&d<6){
     const p=project(h);
     if(p&&Math.abs(p.x-frameBox().cols/2)<.82*p.radius&&Math.abs(p.y-frameBox().rows/2)<.54*p.radius){
      best=h;break;
     }
    }
    continue;
   }
   if(d>2.65)continue;
   const toward=((position.x-h.x)*Math.sin(look.yaw)+(position.z-h.z)*Math.cos(look.yaw))/Math.max(.1,d);
   if(toward<-.32&&(d>1.02||h.type==='door'))continue;
   // 视线朝向人物时优先与对方交谈，避免被侧面的椅子截走操作。
   const score=d-.28*toward-(['prop','character'].includes(h.type)?1.19*Math.max(0,toward)**6:0);
   if(score<dist){best=h;dist=score}
  }
  // 琴键和海湾上下相邻，视线抬到琴谱以上时优先选择窗景。
  if(active==='harmony'&&look.pitch>.22&&Math.hypot(position.x,position.z+9.47)<3.8){
   const bay=hotspots.find(h=>h.id==='glass'),p=bay&&project(bay);
   if(p&&Math.hypot(p.x-frameBox().cols/2,p.y-frameBox().rows/2)<p.radius)best=bay;
  }
  // 抬头时按视线选取吊灯，防止附近的牌桌抢走交互。
  if(look.pitch>.10&&Math.hypot(position.x,position.z)<6.5){
   const lamp=hotspots.find(h=>h.type==='prop'&&h.id==='light'),p=lamp&&project(lamp);
   if(p&&Math.abs(p.x-frameBox().cols/2)<p.radius&&Math.abs(p.y-frameBox().rows/2)<p.radius)best=lamp;
  }
  // 挂钟在壁炉正上方，抬头看表盘时不再选中炉火。
  if(look.pitch>.2){
   const dial=hotspots.find(h=>h.id==='clock'),p=dial&&Math.hypot(position.x-dial.x,position.z-dial.z)<4.2&&project(dial);
   if(p&&Math.hypot(p.x-frameBox().cols/2,p.y-frameBox().rows/2)<p.radius)best=dial;
  }
  if(best!==near){near=best;config.onNear?.(near)}
 }else if(near){near=null;config.onNear?.(null)}
}
function project(h,high=false){
 const elevated=h.type==='character';
 const y=high?(elevated?(h.id==='claude'?3.59:3.35):h.top??(h.type==='character'?2.72:h.type==='table'?1.62:1.02)):elevated?1.9:h.y??.59;
 const center=new T.Vector3(h.x,y,h.projectZ??h.z);
 const dist=center.distanceTo(camera.position);center.project(camera);
 if(center.z>1||center.z< -1||Math.abs(center.x)>1.24||Math.abs(center.y)>1.24)return null;
 return {x:(center.x+1)*.5*frameBox().cols,y:(1-center.y)*.5*frameBox().rows,dist,radius:Math.max(23,(h.radius??.386)*frameBox().rows/(2*dist*Math.tan(camera.fov*Math.PI/360)))};
}
function atClient(x,y){
 const f=frameBox();
 return objectAt((x-f.left)/f.scale,(y-f.top)/f.scale);
}
function objectAt(x,y){
 if(blocked||view!=='walk')return null;
 let best=null,score=1.1,painting=null;
 for(const h of hotspots){
  if(h.type==='event'&&eventConsumed)continue;
  const spot=h.zone??(h.x< -9?'west':h.x>9?'east':'main');
  if(zone()!==spot)continue;
  if(h.type==='painting'){
   // 斜看时按实际画框平面拾取，避免用一个外接圆误触隔壁的沙发。
   const f=frameBox(),eye=camera.position;
   const ray=new T.Vector3(2*x/f.cols-1,1-2*y/f.rows,.5).unproject(camera).sub(eye);
   const k=(h.x-eye.x)/ray.x;
   if(k>0&&Math.abs(eye.y+k*ray.y-h.y)<=frameH/2+.15&&Math.abs(eye.z+k*ray.z-h.z)<=frameW/2+.15)painting=h;
   continue;
  }
  const p=project(h);if(!p||p.dist>20)continue;
  const dx=(x-p.x)/p.radius,dy=(y-p.y)/p.radius;
  const height=h.type==='character'?1.88:h.type==='table'||h.type==='sofa'?.48:h.type==='arcade'?1.26:1;
  const d=Math.hypot(dx,dy/height)+p.dist*.006;
  if(d<score){score=d;best=h}
 }
 return best||painting;
}
function useTarget(h){
 if(!h||view!=='walk'||blocked||!hotspots.includes(h))return false;
 if(h.type==='chair'&&Math.hypot(h.x-position.x,h.z-position.z)>2.65){
  const v=new T.Vector3(h.x,0,h.z).normalize();
  const points=[[h.x+v.x*1.08,h.z+v.z*1.08],[h.x-v.z*1.16,h.z+v.x*1.16],[h.x+v.z*1.16,h.z-v.x*1.16]];
  const p=points.find(p=>!hit(p[0],p[1]));if(!p)return false;
  position={x:p[0],z:p[1]};sendPosition();
 }
 if(h.type==='character')signal(h.id);
 config.onInteract?.(h);return true;
}
function drawMarkers(){
 const root=document.getElementById?.('inn-markers');if(!root)return;
 if(markerRoot!==root){
  markerRoot=root;activeZone='';root.replaceChildren();
  for(const h of navSpots){
   const el=document.createElement('button');el.type='button';el.className='inn-dot dot-'+h.type;el.hidden=true;
   el.dataset.spot=h.id;el.setAttribute('aria-label',h.label);
   el.addEventListener('click',()=>useTarget(h));root.appendChild(el);h.marker=el;
  }
 }
 const where=zone(),narrow=frameBox().cols<740;
 if(activeZone!==where){
  activeZone=where;
  for(const b of document.querySelectorAll('[data-a="@district"]'))b.setAttribute('aria-pressed',String(b.dataset.v===where));
  const caption=document.getElementById('inn-district');
  if(caption)caption.textContent=where==='west'?'西厅 · 游艺间':where==='east'?'东厅 · 茶歇室':SCENES[active].name;
 }
 const rects=[];
 let sofaInView=false;
 for(const h of navSpots){
  const el=h.marker;
  const p=project(h,true),station=h.type==='arcade',npc=h.type==='character';
  const primary=station||focus===h||h.type==='prop'&&!['glass','light','clock'].includes(h.id)||h.type==='event';
  const label=npc?(window.DeepseaContent?.characters[h.id]?.name||({kimi:'Kimi',minimax:'MiniMax'})[h.id]||h.id):h.type==='table'?'入座':h.label;
  const inZone=where===(h.zone??(h.x< -9?'west':h.x>9?'east':'main'));
  let show=!!p&&view==='walk'&&!blocked&&inZone&&p.dist<=(primary?12.5:npc?7.55:10.38)&&p.dist>1&&(!eventConsumed||h.type!=='event');
  if(show&&h.id==='light'&&focus!==h&&near!==h&&look.pitch<.15)show=false;
  if(show&&['glass','clock'].includes(h.id)&&focus!==h&&near!==h)show=false;
  if(show&&h.type==='table'&&focus!==h)show=false;
  if(show&&narrow&&h.type==='prop'&&focus!==h&&near!==h)show=false;
  if(show){
   const border=h.type==='sofa'?65:station?50:npc?43:47;
   const top=frameBox().rows<500?65:narrow?77:84;
   // 横屏时游戏机的上沿离菜单很近，标签下移到机器面板内。
   if(station&&p.y>=-10&&p.y<top)p.y=top+5;
   const bottom=h.type==='painting'&&frameBox().rows<500?77:113;
   if(p.x<10||p.x>frameBox().cols-10||p.y<top||p.y>frameBox().rows-bottom)show=false;
   p.x=Math.max(border,Math.min(frameBox().cols-border,p.x));
   if(rects.some(([x,y])=>Math.abs(x-p.x)<(station?91:82)&&Math.abs(y-p.y)<38))show=false;
   if(show)rects.push([p.x,p.y]);
  }
  if(el.hidden===show)el.hidden=!show;
  if(!show)continue;
  if(h.type==='sofa')sofaInView=true;
  const value=(station?'▶　':h.type==='event'?'✦ ':h.type==='painting'?(near===h&&!narrow?'E · ':'✧ '):h.type==='prop'?'◇ ':'')+label;
  if(el.caption!==value)el.textContent=el.caption=value;
  el.style.transform='translate3d('+Math.round(p.x)+'px,'+Math.round(p.y)+'px,0) translate(-50%,-50%)';
 }
 const call=document.getElementById?.('sofa-call');
 if(call)call.hidden=where==='main'||sofaInView||blocked||view!=='walk';
}
let dirty=true,lastCamera='',lastPaint=0,lastLimit=0,renderScale=1,lowPower=false;
let slowFrames=0,optimalFrames=0,asleep=false,wasBlocked=false,restoreDetail=0;
function invalidate(){dirty=true}
function setQuality(flag){
 lowPower=!!flag;renderScale=1;restoreDetail=slowFrames=optimalFrames=0;
 if(lowPower)window.DeepseaPortraits?.stopWorld();
 resize();invalidate();
}
function resize(){
 if(!renderer)return;
 tuneScene(lowPower||renderScale<.82);
 const {width:w,height:h}=frameBox();
 camera.fov=w/h<.77?Math.max(84,Math.min(99,Math.atan(.49*h/w)*360/Math.PI)):w/h<1.16?74:62;camera.aspect=w/h;camera.updateProjectionMatrix();
 if(invited)sofaCamera(invited.actor,invited.spot.x);
 const cap=Math.sqrt((lowPower?1200000:2380000)/(w*h));
 const ratio=Math.max(.42,Math.min(window.devicePixelRatio||1,lowPower?1.6:2,cap)*renderScale);
 if(renderer.setDrawingBufferSize)renderer.setDrawingBufferSize(w,h,ratio);
 else{renderer.setPixelRatio(ratio);renderer.setSize(w,h,false)}
 invalidate();lastCamera='';
}
let reduceMedia=window.matchMedia?.('(prefers-reduced-motion: reduce)');
function portraitFocus(still){
 const player=window.DeepseaPortraits;
 if(!player)return;
 if(!still||lowPower||mapOpen||view!=='walk'||renderScale<.82||Math.abs(look.pitch)>.7){
  player.stopWorld();return;
 }
 let front=null,best=0;
 const dirX=Math.sin(look.yaw),dirZ=Math.cos(look.yaw);
 for(const actor of actors){
  const dx=position.x-actor.mesh.position.x,dz=position.z-actor.mesh.position.z;
  const d2=dx*dx+dz*dz;
  if(!actor.standing||d2>14||d2<.16)continue;
  const toward=(dx*dirX+dz*dirZ)/Math.sqrt(d2);
  const score=toward-.014*d2;
  if(toward>.93&&score>best){front=actor;best=score}
 }
 player.world(front,front?.paint);
}
function animate(t){
 if(dead)return;
 raf=requestAnimationFrame(animate);
 // 被帧率上限跳过的时间仍计入位移，窗口失焦和菜单停留时丢弃积累时间。
 const dt=Math.min(.065,Math.max(0,(t-last)*.001)||.016);last=t;
 if(document.hidden||document.getElementById?.('stage')?.classList?.contains('world')===false){
  if(!asleep)window.DeepseaPortraits?.stopWorld();
  lastLimit=0;asleep=true;return;
 }
 if(asleep){asleep=false;invalidate()}
 if(taking)animatePull(t);
 // 移动阶段短时降采样，停步看画或对话时自动恢复清晰度。
 if(restoreDetail&&(blocked||t>=restoreDetail)&&!(keys.size||move.x||move.y||drag)){
  restoreDetail=0;renderScale=1;resize();
 }
 if(blocked&&!invited){
  if(!wasBlocked){window.DeepseaPortraits?.stopWorld();drawMarkers();wasBlocked=true}
  if(dirty){updateCamera();renderer.render(scene,camera);dirty=false}
  lastLimit=0;return;
 }
 if(wasBlocked){wasBlocked=false;invalidate()}
 const moving=!!(keys.size||move.x||move.y||drag);
 if(moving)walk(dt);
 else{lastLimit=0;if(moved)invalidate()}
 const noMotion=reduced();
 if(!moving&&!dirty&&t-lastPaint<(noMotion?440:lowPower?79:46))return;
 if(moving&&lowPower&&lastLimit&&t-lastLimit<28)return;
 if(moving&&lastLimit&&t-lastLimit<250&&renderer?.setDrawingBufferSize){
  const delta=t-lastLimit;
  if(delta>(lowPower?46:29)){slowFrames++;optimalFrames=0}
  else if(delta<19){optimalFrames++;slowFrames=Math.max(0,slowFrames-1)}
  if(slowFrames>=12&&renderScale>.7){renderScale=Math.max(.7,renderScale-.15);resize();slowFrames=0}
  if(optimalFrames>240&&!lowPower&&renderScale<1){renderScale=Math.min(1,renderScale+.08);resize();optimalFrames=0}
 }else if(!moving)slowFrames=0;
 if(moving&&renderScale<1)restoreDetail=t+420;
 lastLimit=moving?t:0;
 const span=Math.min(.1,(t-lastPaint)/1000||.016);
 elapsed+=span;lastPaint=t;
 updateCamera();const time=noMotion?0:elapsed;
 portraitFocus(!moving&&!noMotion);
 for(const fn of animators)fn(time);
 if(particles)particles.rotation.y=Math.sin(time*.06)*.042;
 const key=[position.x,position.z,look.yaw,look.pitch,view,focus?.id,near?.id].join('|');
 if(dirty||key!==lastCamera||markerRoot!==document.getElementById?.('inn-markers')){
  drawMarkers();lastCamera=key;
 }
 dirty=false;renderer.render(scene,camera);
}

function mapLayout(id=active){
 const def=SCENES[id]||SCENES.hall;
 const rooms=[
  {id:'main',x:0,z:.8,w:17.8,d:21.6,name:def.name,layout:def.layout},
  {id:'west',x:-12.925,z:.8,w:8.05,d:21.6,name:'西厅'},
  {id:'east',x:12.925,z:.8,w:8.05,d:21.6,name:'东厅'}
 ];
 return {id,name:def.name,layout:def.layout,rooms,door:{x:0,z:10.8}};
}
function drawMap(){
 if(!mapOpen||!mapCanvas)return;
 const now=Date.now();if(now-mapLastDraw<62)return;mapLastDraw=now;
 const c=mapCanvas.getContext('2d');if(!c)return;
 const w=mapCanvas.width,h=mapCanvas.height;
 c.fillStyle='#081823';c.fillRect(0,0,w,h);
 const data=mapLayout(),scale=8,px=x=>w/2+x*scale,py=z=>20+(z+10)*scale;
 function rect({x,z,w,d},color){
  c.fillStyle=color;c.fillRect(px(x-w/2),py(z-d/2),w*scale,d*scale);
 }
 for(const r of data.rooms){
  rect(r,zone()===r.id?'#23505c':'#162f43');
  c.strokeStyle='#8fbbc480';c.lineWidth=1;
  c.strokeRect(px(r.x-r.w/2),py(r.z-r.d/2),r.w*scale,r.d*scale);
  c.textAlign='center';c.fillStyle=zone()===r.id?'#ffdfa3':'#bde3eb';c.font='bold 11px "Noto Sans SC","Microsoft YaHei UI",sans-serif';c.fillText(r.name,px(r.x),14);
 }
 for(const side of [-1,1])rect({x:side*8.9,z:.975,w:.66,d:5.75},'#2d6365');
 // 地图直接读取现场家具碰撞盒，各厅牌桌轮廓和过道与实景一致。
 const dot=(x,z,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(px(x),py(z),r,0,tau);c.fill()};
 for(const box of collisions){
  if(box.plant)dot(box.x,box.z,box.w*scale/2,'#548d72');
  else rect(box,box.chair?'#9e7865':box.w<.7&&box.d>6?'#bb9579':'#102331');
 }
 rect({...data.door,w:1.8,d:.6},'#f3b775');
 const colors={prop:'#88bdff',character:'#ffb3ce',arcade:'#5ff8d3',event:'#ffcf6c'};
 for(const h of hotspots){
  if(!colors[h.type])continue;
  dot(h.x,h.z,h.type==='arcade'?4.6:h.type==='event'?4:3,colors[h.type]);
 }
 const x=position.x,z=position.z;
 dot(x,z,5.8,'#0d2939');dot(x,z,4,'#fff');
 c.strokeStyle='#fff';c.lineWidth=2;c.beginPath();c.moveTo(px(x),py(z));c.lineTo(px(x)-Math.sin(look.yaw)*12,py(z)-Math.cos(look.yaw)*12);c.stroke();
}

 function toggleMap(force){mapOpen=force===undefined?!mapOpen:!!force;if(mapPanel)mapPanel.hidden=!mapOpen;if(mapOpen)mapLastDraw=0;if(mapButton){mapButton.setAttribute('aria-expanded',String(mapOpen));mapButton.textContent=mapOpen?'关闭地图':'地图 · M'}drawMap();return mapOpen}
 function createMapUi(){if(!document.body||document.getElementById('world-map-toggle'))return;mapButton=document.createElement('button');mapButton.id='world-map-toggle';mapButton.type='button';mapButton.className='btn world-map-toggle';mapButton.textContent='地图 · M';mapButton.setAttribute('aria-expanded','false');mapButton.setAttribute('aria-controls','world-map-panel');mapPanel=document.createElement('section');mapPanel.id='world-map-panel';mapPanel.className='world-map-panel';mapPanel.hidden=true;const title=document.createElement('strong');title.textContent='厅室地图';mapCanvas=document.createElement('canvas');mapCanvas.width=320;mapCanvas.height=210;mapCanvas.setAttribute('aria-label','当前厅室与玩家位置地图');const legend=document.createElement('small');legend.textContent='白 · 你　青 · 游戏　粉 · 角色　蓝 · 摆件　金 · 发现';mapPanel.append(title,mapCanvas,legend);document.body.append(mapButton,mapPanel);mapButton.addEventListener('click',()=>toggleMap());mapPanel.addEventListener('click',e=>{if(e.target===mapPanel)toggleMap(false)})}
function sit(id){if(!supported||blocked||view!=='walk'||seated!==null)return false;const h=hotspots.find(x=>x.type==='chair'&&x.id===String(id));if(!h||Math.hypot(h.x-position.x,h.z-position.z)>2.65)return false;seatReturn={position:{...position},yaw:look.yaw,pitch:look.pitch};seated=h.id;position={x:h.x,z:h.z};look={yaw:Math.atan2(h.x,h.z),pitch:0};keys.clear();move={x:0,y:0};view='seated';near=null;config.onNear?.(null);updateCamera();drawMap();return true}
 function stand(){if(seated===null)return false;view='walk';seated=null;if(seatReturn){position=seatReturn.position;look.yaw=seatReturn.yaw;look.pitch=seatReturn.pitch;seatReturn=null}updateCamera();drawMap();return true}
 function consumeEvent(eventKey){if(eventConsumed||!sceneEvent||sceneEvent.id!==eventKey)return false;eventConsumed=true;hotspots=hotspots.filter(h=>!(h.type==='event'&&h.eventKey===eventKey));if(near?.type==='event'){near=null;config.onNear?.(null)}return true}
 function interact(){return useTarget(near)}
function init(opts={}){
 config=opts;if(!T||(!window.WebGLRenderingContext&&!window.WebGL2RenderingContext)){config.onStatus?.('fallback');return false}
 const canvas=document.getElementById('world3d');if(!canvas)return false;
 if(opts.defer){supported=true;return true}
 if(renderer)return supported;
 lowPower=!!opts.economy?.();renderScale=lowPower?.72:1;
 try{renderer=new T.WebGLRenderer({canvas,antialias:!lowPower&&(window.devicePixelRatio||1)<2,alpha:false,powerPreference:'high-performance'});renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.14;scene=new T.Scene();camera=new T.PerspectiveCamera(62,1,.08,70);supported=true;resize();build(opts.firstRoom||'hall');enter(opts.firstRoom||'hall');createMapUi();document.body.classList.add('webgl-ready');raf=requestAnimationFrame(animate)}
 catch(error){console.warn('酒馆渲染未启动',error);supported=false;canvas.hidden=true;config.onStatus?.('fallback');return false}
 window.addEventListener('resize',resize);window.addEventListener('blur',()=>{keys.clear();move={x:0,y:0};drag=null});
 document.addEventListener('keydown',e=>{if(document.querySelector('dialog.pad-editor[open]'))return;if(!blocked&&e.code==='KeyM'&&!e.target.closest?.('input,textarea,select')){e.preventDefault();toggleMap()}if(blocked||view!=='walk'||e.target.closest?.('input,textarea,select'))return;if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)){keys.add(e.code);e.preventDefault()}if(e.code==='KeyE'&&!e.repeat){e.preventDefault();interact()}});
 document.addEventListener('keyup',e=>keys.delete(e.code));
 let tapped=null;
 canvas.addEventListener('pointerdown',e=>{
  tapped=null;
  if(blocked||!['walk','seated'].includes(view)||e.button!==0)return;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,ox:e.clientX,oy:e.clientY,moved:false};canvas.setPointerCapture(e.pointerId);
 });
 canvas.addEventListener('pointermove',e=>{
  if(!drag){
   if(!blocked){focus=atClient(e.clientX,e.clientY);canvas.style.cursor=focus?'pointer':'grab'}
   return;
  }
  if(drag.id!==e.pointerId||blocked)return;
  if(!drag.moved&&Math.hypot(e.clientX-drag.ox,e.clientY-drag.oy)<5)return;
  drag.moved=true;focus=null;canvas.style.cursor='grabbing';
  look.yaw-=(e.clientX-drag.x)*.0046;look.pitch=Math.max(-1,Math.min(.8,look.pitch-(e.clientY-drag.y)*.0036));
  drag.x=e.clientX;drag.y=e.clientY;sendPosition();
 });
 const end=e=>{
  if(drag?.id!==e.pointerId)return;
  const tap=!drag.moved&&e.type==='pointerup';drag=null;canvas.style.cursor='grab';
  if(tap)tapped=atClient(e.clientX,e.clientY);
 };
 // 等浏览器的 click 落到原画布再打开面板。触屏在 pointerup 后还会派发一次点击，
 // 此时若已渲染新面板，手指下方的按钮会被意外按下。
 canvas.addEventListener('click',()=>{
  const target=tapped;tapped=null;
  if(target)useTarget(target);
 });
 canvas.addEventListener('pointerup',end);canvas.addEventListener('pointercancel',end);
 canvas.addEventListener('pointerleave',()=>{focus=null});
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();supported=false;config.onStatus?.('lost')});canvas.addEventListener('webglcontextrestored',()=>{location.reload()});config.onStatus?.('ready');return true;
}
window.DeepseaWorld={SCENES,get moonPhase(){return lunarPhase},relabel,setClock,get clock(){return clockMinute},setPainting,setExpressions,init,enter,interact,toggleMap,mapLayout,sit,stand,consumeEvent,get seated(){return seated},goZone,visit,pullShelf,invite,dismissGuest,get guest(){return invited?.actor.id||''},setQuality,get economy(){return lowPower},activate(id){if(renderer)return supported;return init({...config,firstRoom:id,defer:false})},signal,get zone(){return zone()},setLighting,get theme(){return theme},setBlocked(value){blocked=!!value;if(blocked){focus=null;toggleMap(false);keys.clear();move={x:0,y:0};drag=null}},move(x,y){move={x:Math.max(-1,Math.min(1,x)),y:Math.max(-1,Math.min(1,y))}},get position(){return {...position,yaw:look.yaw,scene:active}},get ready(){return !!renderer},get supported(){return supported},dispose(){dead=true;cancelAnimationFrame(raf);clear();for(const t of images.values())t.dispose();mapButton?.remove();mapPanel?.remove();mapButton=null;mapPanel=null;mapCanvas=null;renderer?.dispose();window.removeEventListener('resize',resize)},emit(p){config.onMove?.(p)},_test:{hit,project,objectAt,build(id){clear();scene=new T.Scene();return build(id)},LIGHTING,setLighting,get collisions(){return collisions},get actors(){return actors},get hotspots(){return hotspots},get sceneEvent(){return sceneEvent}}};
})();
