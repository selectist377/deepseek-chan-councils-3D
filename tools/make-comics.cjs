'use strict';
// 用表情底图和现画特效合成「漫游集」用到的单帧。只有改动漫画的人物或动作时才需要重做，需要 sharp。
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const sharp=require('sharp'),root=path.join(__dirname,'..'),moods=require('./moods.cjs');
const window={};
vm.runInNewContext(fs.readFileSync(path.join(root,'src/comics.js'),'utf8'),{window,cast:[],esc:String,document:{},btn:()=>''});
const out=path.join(root,'characters/comics'),W=408,H=340,FRAME=6;
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  let total=0;
  for(const key of window.InnComics.art){
    const [id,pose]=key.split('-'),cell=moods.cell(pose,FRAME),move=moods.step(pose,FRAME);
    const sheet=path.join(root,'characters/reactions',id,moods.clips[pose][0]+'.avif');
    const body=(await sharp(sheet).extract({left:cell%4*W,top:(cell>>2)*H,width:W,height:H}).png().toBuffer()).toString('base64');
    const image=`<image width="240" height="200" xlink:href="data:image/png;base64,${body}"/>`;
    const {deg=0,x=0,y=0,sy=1}=move||{};
    const figure=move?`<g transform="translate(${x} ${y+14}) rotate(${deg} 120 215) translate(0 200) scale(1.07 ${1.07*sy}) translate(-7.85 -200)">${image}</g>`:image;
    const layers=moods.drawing(id,pose,W,H);
    const base=await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 240 200" width="${W}" height="${H}">${figure}</svg>`),{unlimited:true}).png().toBuffer();
    const fx=layers?[{input:await sharp(Buffer.from(layers)).extract({left:FRAME%4*W,top:(FRAME>>2)*H,width:W,height:H}).png().toBuffer()}]:[];
    const data=await sharp(base).composite(fx).avif({quality:49,effort:6,chromaSubsampling:'4:2:0'}).toBuffer();
    fs.writeFileSync(path.join(out,key+'.avif'),data);total+=data.length;
  }
  console.log(window.InnComics.art.length+' 张漫画人物，共 '+Math.round(total/1024)+' KB');
})();
