'use strict';
// 从角色特写里取「漫游集」用到的单帧。只有改动漫画的人物或动作时才需要重做，需要 sharp。
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const sharp=require('sharp'),root=path.join(__dirname,'..');
const window={};
vm.runInNewContext(fs.readFileSync(path.join(root,'src/comics.js'),'utf8'),{window,cast:[],esc:String,document:{},btn:()=>''});
const out=path.join(root,'characters/comics'),W=408,H=340,FRAME=6;
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  let total=0;
  for(const key of window.InnComics.art){
    const [id,pose]=key.split('-'),sheet=path.join(root,'characters/reactions',id,pose+'.webp');
    const data=await sharp(sheet).extract({left:FRAME%4*W,top:Math.floor(FRAME/4)*H,width:W,height:H}).webp({quality:82,alphaQuality:90,effort:6}).toBuffer();
    fs.writeFileSync(path.join(out,key+'.webp'),data);total+=data.length;
  }
  console.log(window.InnComics.art.length+' 张漫画人物，共 '+Math.round(total/1024)+' KB');
})();
