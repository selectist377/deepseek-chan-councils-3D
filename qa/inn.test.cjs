
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {JSDOM,VirtualConsole}=require('jsdom');
const errors=[];
const dom=new JSDOM(fs.readFileSync(path.join(__dirname,'../dist/game.html'),'utf8'),{
 url:'https://example.invalid/whale',pretendToBeVisual:true,runScripts:'dangerously',
 virtualConsole:new VirtualConsole().on('jsdomError',e=>errors.push(e)),
 beforeParse(w){
  w.HTMLElement.prototype.scrollIntoView=()=>{};w.scrollTo=()=>{};
  w.URL.createObjectURL=()=> 'blob:local';w.URL.revokeObjectURL=()=>{};
 }
});
const w=dom.window,d=w.document,app=w.DeepseaApp,e=s=>w.eval(s);
const click=(a,v)=>{const b=d.querySelector(`#overlay [data-a="@${a}"]${v===undefined?'':'[data-v="'+v+'"]'}`);assert(b&&!b.disabled,a+' '+v);b.click()};
const act=v=>click('miniAct',v);
const read=k=>JSON.parse(w.localStorage.getItem('whale.councils.v1.'+k));
const upload=payload=>app.importSaves({size:2048,text:async()=>JSON.stringify(payload)});
(async()=>{
 try{
  assert(app);app.route('@world');assert(d.querySelector('.fallback-world'));app.route('@playBook');
  const backup={type:'deepsea-councils-save',version:2,meta:read('deepsea.v2'),slots:Array(8).fill(null)};
  for(const p of backup.meta.profiles)delete p.arcade;
  await upload(backup);assert.equal(e('panel'),'import-confirm');click('importconfirm');
  assert.equal(w.__pendingSaveImport,undefined);assert.equal(app.state.profile.arcade,undefined);
  const before=read('deepsea.v2').progress.stats;
  app.route('@playBook');click('mini','pairs');act(0);act(1);click('playBook');click('mini','darts');click('playBook');click('mini','tea');
  await new Promise(ok=>setTimeout(ok,850));
  assert(d.querySelector('.tea-order'));assert.deepEqual(Object.keys(app.state.profile.arcade),[]);
  for(let n=0;n<3;n++){
   // 用屏幕给出的风味独立推导三勺配料，验证每种订单都有解。
   const [s,a]=Array.from(d.querySelectorAll('.tea-values span'),v=>+v.textContent.split('/')[1]);
   const g=[[3,0],[0,3],[2,2],[0,1]];let r;
   for(let i=0;i<4;i++)for(let j=i;j<4;j++)for(let k=j;k<4;k++){
    if(g[i][0]+g[j][0]+g[k][0]===s&&g[i][1]+g[j][1]+g[k][1]===a)r=[i,j,k];
   }
   assert(r);for(const k of r)act('add'+k);act('serve');
  }
  assert.equal(app.state.profile.arcade.tea.best,300);
  click('mini','tea');for(let n=0;n<3;n++){
   act('hint');const names=['蜂蜜','薄荷','桃汁','乌龙'];
   for(const item of d.querySelector('.tea-state').textContent.match(/蜂蜜|薄荷|桃汁|乌龙/g))act('add'+names.indexOf(item));
   act('serve');
  }
  assert.equal(app.state.profile.arcade.tea.best,300);assert.equal(app.state.profile.arcade.tea.count,2);
  const solve=e('lampSolution'),mask=e('lampMask');
  for(let b=0;b<512;b++){
   const moves=solve(b);assert(moves);assert.equal(moves.reduce((u,i)=>u^mask(i),b),511);
  }
  click('playBook');click('mini','lamps');
  for(let n=0;n<12;n++){act('hint');d.querySelector('.lantern.suggested').click()}
  assert.equal(app.state.profile.arcade.lamps.best,12);
  click('close');
  const current=read('deepsea.v2');assert.deepEqual(before,current.progress.stats);
  await upload({...backup,meta:current});click('importconfirm');assert.equal(app.state.profile.arcade.tea.count,2);
  for(const r of [{tea:{count:1,best:301}},{unknown:{}},[],null,{pairs:{count:-1,best:1}},{lamps:{count:2,best:'12'}}]){
   current.profiles[0].arcade=r;await upload({...backup,meta:current});assert.equal(w.__pendingSaveImport,undefined);
   assert.equal(app.state.profile.arcade.tea.best,300);
  }
  assert.deepEqual(errors,[]);
  console.log('PASS 512 种点灯局面、调茶满分和纪录保留、提前退出、统计隔离、旧版导入与坏档拒绝。');
 }finally{w.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
