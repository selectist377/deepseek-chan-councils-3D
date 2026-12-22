'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync(path.join(__dirname,'../src/harbor3d.js'),'utf8');
function environment({width=1440,height=900,reduced=false,canvasSupport=true,failContext=false}={}){
 const events={},documentEvents={},mediaEvents={},frames=new Map(),classes=new Set(),commands=[],gradients=[];
 let serial=0,points=[],draws=0;
 const attr=s=>String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
 const finite=values=>values.forEach(v=>assert(Number.isFinite(v),'non-finite drawing coordinate'));
 const context={fillStyle:'#000',strokeStyle:'#000',lineWidth:1,
  setTransform(...v){finite(v)},beginPath(){points=[]},moveTo(x,y){finite([x,y]);points.push([x,y])},lineTo(x,y){finite([x,y]);points.push([x,y])},closePath(){},
  fill(){assert(points.length>=3);draws++;commands.push(`<polygon points="${points.map(p=>p.join(',')).join(' ')}" fill="${attr(this.fillStyle)}"/>`)},
  stroke(){commands.push(`<polygon points="${points.map(p=>p.join(',')).join(' ')}" fill="none" stroke="${attr(this.strokeStyle)}" stroke-width="${this.lineWidth}"/>`)},
  fillRect(x,y,w,h){finite([x,y,w,h]);if(x===0&&y===0&&w===win.innerWidth&&h===win.innerHeight)commands.length=0;commands.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${attr(this.fillStyle)}"/>`)},
  createLinearGradient(x1,y1,x2,y2){finite([x1,y1,x2,y2]);return gradient('linearGradient',`x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"`)},
  createRadialGradient(x1,y1,r1,cx,cy,r){finite([x1,y1,r1,cx,cy,r]);return gradient('radialGradient',`cx="${cx}" cy="${cy}" r="${r}"`)}
 };
 function gradient(tag,attrs){const id='g'+gradients.length,stops=[];const g={toString(){return 'url(#'+id+')'},addColorStop(offset,c){stops.push(`<stop offset="${offset}" stop-color="${attr(c)}"/>`)}};gradients.push(()=>`<${tag} id="${id}" gradientUnits="userSpaceOnUse" ${attrs}>${stops.join('')}</${tag}>`);return g}
 const canvas={id:'',isConnected:false,style:{},dataset:{},setAttribute(){},getContext(){return failContext?null:context}};
 const document={hidden:false,body:{classList:{add:c=>classes.add(c),remove:c=>classes.delete(c)},prepend(c){c.isConnected=true}},getElementById:id=>canvas.isConnected&&id==='harbor3d'?canvas:null,createElement:()=>canvas,addEventListener:(k,f)=>documentEvents[k]=f};
 const media={matches:reduced,addEventListener:(k,f)=>mediaEvents[k]=f};
 const win={innerWidth:width,innerHeight:height,devicePixelRatio:3,matchMedia:()=>media,requestAnimationFrame:f=>{const id=++serial;frames.set(id,f);return id},cancelAnimationFrame:id=>frames.delete(id),addEventListener:(k,f)=>events[k]=f};
 if(canvasSupport)win.CanvasRenderingContext2D=function(){};
 vm.runInNewContext(source,{window:win,document},{timeout:5000});
 return {win,document,canvas,classes,frames,events,documentEvents,media,mediaEvents,get draws(){return draws},
  next(ms){const [id,f]=frames.entries().next().value||[];assert(f,'no animation frame');frames.delete(id);f(ms)},
  svg(){return `<svg xmlns="http://www.w3.org/2000/svg" width="${win.innerWidth}" height="${win.innerHeight}" viewBox="0 0 ${win.innerWidth} ${win.innerHeight}"><defs>${gradients.map(g=>g()).join('')}</defs>${commands.join('')}</svg>`}
 };
}
const desktop=environment();assert(desktop.win.WhaleHarbor3D.running);assert(desktop.win.WhaleHarbor3D.faceCount>1000);assert(desktop.draws>1000);assert(desktop.classes.has('harbor-3d-ready'));assert.equal(desktop.canvas.width,2160);assert.equal(desktop.canvas.height,1350);assert.equal(desktop.frames.size,1);desktop.win.WhaleHarbor3D.start();assert.equal(desktop.frames.size,1);
const before=desktop.svg();desktop.next(1000);assert.notEqual(desktop.svg(),before);assert.equal(desktop.frames.size,1);
desktop.document.hidden=true;desktop.documentEvents.visibilitychange();assert(!desktop.win.WhaleHarbor3D.running);assert.equal(desktop.frames.size,0);desktop.document.hidden=false;desktop.documentEvents.visibilitychange();assert.equal(desktop.frames.size,1);
desktop.win.innerWidth=390;desktop.win.innerHeight=844;desktop.events.resize();assert.equal(desktop.canvas.width,585);assert.equal(desktop.canvas.height,1266);
desktop.events.pagehide();assert.equal(desktop.frames.size,0);desktop.events.pageshow();assert.equal(desktop.frames.size,1);
desktop.media.matches=true;desktop.mediaEvents.change();assert.equal(desktop.frames.size,0);desktop.media.matches=false;desktop.mediaEvents.change();assert.equal(desktop.frames.size,1);desktop.win.WhaleHarbor3D.stop();assert.equal(desktop.frames.size,0);
const still=environment({width:390,height:844,reduced:true});assert(still.draws>1000);assert.equal(still.frames.size,0);assert(still.win.WhaleHarbor3D.running);
for(const options of [{canvasSupport:false},{failContext:true}]){const e=environment(options);assert(!e.win.WhaleHarbor3D.running);assert(!e.classes.has('harbor-3d-ready'));assert.equal(e.frames.size,0);assert(!e.canvas.isConnected)}
console.log(`3D: ${desktop.win.WhaleHarbor3D.faceCount} faces; desktop/mobile, finite coordinates, resize, animation lifecycle, reduced motion and Canvas fallback passed.`);
if(process.argv.includes('--preview')){
 const {Resvg}=require('@resvg/resvg-js');const e=environment({reduced:true});
 const output=path.join(__dirname,'harbor3d-preview.png');fs.writeFileSync(output,new Resvg(e.svg()).render().asPng());console.log('Software scene preview:',output);
}
