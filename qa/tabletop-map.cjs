'use strict';
// 检查航图端点、航线长度和算例。图中每条边长度均为一格。
const columns='ABCDE';
const ports=['A3','B1','D5','E3'];
const reefs=new Set(['B4','C3','D2']);
const edge=(a,b)=>[a,b].sort().join('-');
const points=[...columns].flatMap(c=>[1,2,3,4,5].map(n=>c+n)).filter(k=>!reefs.has(k));
const edges=points.flatMap(a=>points.filter(b=>b>a&&Math.abs(a.charCodeAt(0)-b.charCodeAt(0))+Math.abs(a[1]-b[1])===1).map(b=>edge(a,b)));
const red=id=>id[0]!==id[3];
const route=s=>s.trim().split(/\s+/g).flatMap(p=>p.split('-').slice(1).map((b,i)=>edge(p.split('-')[i],b)));
const links=k=>edges.filter(e=>e.includes(k)).map(id=>id.replace(k,'').replace('-',''));
// 对每个端点子集和落点做动态规划，合并两组子树后沿一格边松弛。
const shortest=(want=ports)=>{
 const dp=Array.from({length:1<<want.length},()=>points.map(()=>999));
 const adj=points.map(a=>links(a).map(b=>points.indexOf(b)));
 want.forEach((k,i)=>dp[1<<i][points.indexOf(k)]=0);
 for(let mask=1;mask<dp.length;mask++){
  const v=dp[mask];
  for(let part=(mask-1)&mask;part;part=(part-1)&mask)for(let j=0;j<v.length;j++)v[j]=Math.min(v[j],dp[part][j]+dp[mask^part][j]);
  for(let n=0;n<points.length;n++)for(let j=0;j<v.length;j++)v[j]=Math.min(v[j],1+Math.min(...adj[j].map(k=>v[k])));
 }
 return Math.min(...dp.at(-1));
};
const connected=(group,list)=>{
 const reached=new Set([group[0]]);
 let old=0;
 while(old!==reached.size){
  old=reached.size;
  for(const e of list){
   const [a,b]=e.split('-');
   if(reached.has(a))reached.add(b);if(reached.has(b))reached.add(a);
  }
 }
 return group.every(k=>reached.has(k));
};
const lanes=route('A3-A2-A1-B1-C1-D1-E1-E2-E3-E4-E5-D5');
if(require.main===module){
 console.log({ports,reef:[...reefs],edges:edges.length,minimum:shortest(),lanes,valid:lanes.every(e=>edges.includes(e)),win:connected(ports,lanes)});
}
module.exports={edge,edges,red,points,ports,reefs,shortest,connected,lanes,route};
