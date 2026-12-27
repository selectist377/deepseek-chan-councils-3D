'use strict';
// 部署独立房间时将网页的同一套规则编译为单文件 Worker，无须在服务端执行动态代码。
const fs=require('node:fs'),path=require('node:path');
const base=path.resolve(__dirname,'..');
function authoritySource(){
  const read=n=>fs.readFileSync(path.join(base,n),'utf8');
  const local='const rnd=n=>Math.floor(Math.random()*n)';
  const secure='const rnd=n=>Math.floor(crypto.getRandomValues(new Uint32Array(1))[0]*n/4294967296)';
  const core=read('src/core.js');
  if(!core.includes(local))throw Error('需要核对洗牌函数');
  const modes=['voices','variants','duel','orbit','seats','tokens','banquet','heart','whispers','harmony','pursuit','apparition','arcade'];
  return [core.replace(local,secure),'function sound(){} function say(){}',
    ...modes.map(id=>read('src/'+id+'.js')),read('rooms/table.js'),read('rooms/modes.js'),read('rooms/authority.js')].join('\n');
}
function serviceSource(){
  return authoritySource()+'\n'+fs.readFileSync(path.join(base,'rooms/worker.js'),'utf8');
}
if(require.main===module){
  const dest=path.join(base,'dist/rooms');
  fs.mkdirSync(dest,{recursive:true});
  fs.writeFileSync(path.join(dest,'worker.mjs'),serviceSource());
  fs.copyFileSync(path.join(base,'rooms/schema.sql'),path.join(dest,'schema.sql'));
  console.log('已生成 dist/rooms/worker.mjs 和 schema.sql');
}
module.exports={serviceSource,authoritySource};
