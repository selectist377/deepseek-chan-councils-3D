'use strict';
const fs=require('fs'),path=require('path');
const code=['core','voices','variants','duel','orbit','seats','tokens','banquet','heart','whispers','harmony','pursuit','apparition'].map(n=>path.join(__dirname,`src/${n}.js`)).filter(x=>fs.existsSync(x)).map(x=>fs.readFileSync(x,'utf8')).join('\n');
const api=module.exports=Function('sound','say',code+'\nreturn {MODES,make,deck,red,suit,rank,face,val,rnd,pick,judge,evaluate,pump,shuffle,esc,pc,btn,cards,note,finish,who,judged,firstSeatWon,cast,portraitIndex,validAdapt,TableVariants,TableVoices,HarmonyTalk};')(()=>{},()=>{});
if(require.main===module){
 const {MODES,make,judge,deck}=api,assert=require('node:assert/strict');
 assert.equal(new Set(deck()).size,54);assert.equal(judge([9,34,52]).w,0);assert.equal(judge([9,35]).w,-1);assert.equal(judge([9,4,34]).r,8);assert.equal(judge([52]).w,1);
 const ids=process.argv.length>2?process.argv.slice(2):Object.keys(MODES);
 for(const id of ids){const m=MODES[id];let steps=0,top=0;for(let k=0;k<12;k++){
  const s=make(id,{n:m.sizes?m.sizes[k%m.sizes.length]:m.min+k%(m.max-m.min+1),level:k%3});let n=0;
  try{while(!s.over&&n++<3000){if(n<40||n%4===0)assert.equal(typeof m.view(s),'string');if(s.turn===-1)m.act(s,'next','');else{assert(s.turn>=0&&s.turn<s.cfg.n);m.bot(s)}}
   assert(s.over&&s.over.headline);assert.equal(typeof m.view(s),'string');assert.equal(s.turn,-1);JSON.stringify(s);
  }catch(e){console.warn(id,s.r,s.phase,'turn',s.turn,s.log.slice(-3));throw e}
  steps+=n;top=Math.max(top,n);
 }console.log(`${id} · 12 局，${steps} 步，最长 ${top} 步`)}
 console.log('基础裁定与对局测试通过');
}
