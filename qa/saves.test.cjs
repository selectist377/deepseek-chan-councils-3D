'use strict';
// Exercise the actual import validator against JSON round trips of every mode.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const api=require('../testkit.js');
const expedition=fs.readFileSync(path.join(__dirname,'../src/expedition.js'),'utf8');
const source=expedition.slice(expedition.indexOf('function validGame(s)'),expedition.indexOf('const freshProfile='));
const valid=Function(...Object.keys(api),source+'\nreturn validGame;')(...Object.values(api));
const clone=s=>JSON.parse(JSON.stringify(s));
let seed=20261218;const oldRandom=Math.random;
Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
let total=0,games=0;
const snapshots={};
try{
 for(const [id,m] of Object.entries(api.MODES)){
  let count=0;
  for(let k=0;k<12;k++){
   const opt=['night','classic','duel'].includes(id)?{base:['plain','court','pass','snatch','die','coin','binary','tide'][k%8],policy:k%3?'random':'',...Object.fromEntries(['return','ask','show','link','again','invert','color','browse','gift','bet','invest'].filter((_,i)=>(k+i)%3===0).map(key=>[key,'1']))}:{};
   if(['night','classic','duel','pursuit'].includes(id)&&k%2)Object.assign(opt,{shift:'1',declare:'1'});
   let s=api.make(id,{n:m.sizes?m.sizes[k%m.sizes.length]:m.min+k%(m.max-m.min+1),humans:Math.min(2,m.min),level:k%3,opt});
   let steps=0;
   for(;;){
    s=clone(s);
    assert(valid(s),`${id} rejected legitimate r=${s.r} phase=${s.phase} turn=${s.turn}: ${JSON.stringify(s).slice(0,1400)}`);
    snapshots[id]=s;total++;count++;
    if(s.over)break;
    assert(++steps<3000,`stuck ${id}`);
    if(s.turn<0)m.act(s,'next','');else m.bot(s);
   }
   games++;
  }
  console.log(`save validation: ${id} 12 games / ${count} snapshots`);
 }
 for(const s of Object.values(snapshots)){
  assert(!valid({...clone(s),cfg:{}}));
  assert(!valid({...clone(s),turn:.5}));
  assert(!valid({...clone(s),cfg:{...s.cfg,n:99}}));
  assert(!valid({...clone(s),r:'<img src=x onerror=alert(1)>'}));
  assert(!valid({...clone(s),h:[[54]]}));
  assert(!valid({...clone(s),h:[[-1]]}));
  assert(!valid({...clone(s),h:[['2']]}));
 }
 const payload='<img src=x onerror=alert(1)>';
 for(const id of ['classic','duel','night']){
  const s=api.make(id);s.evt.text=payload;
  assert(!api.MODES[id].view(s).includes(payload),'event text escaped');
  s.phase='answer';s.q='v'+payload;
  assert(!api.MODES[id].view(s).includes(payload),'question escaped');
  s.phase='invest';s.gains=[{why:payload,pts:1}];
  assert(!api.MODES[id].view(s).includes(payload),'gain reason escaped');
  s.phase='result';s.w=-1;s.reveals=[{play:[[{name:payload,pt:1,side:0}],[{name:payload,pt:0,side:1}]],j:api.judge([1,26]),bets:[[],[]]}];
  assert(!api.MODES[id].view(s).includes(payload),'effective card name escaped');
 }
 const salon=api.make('salon');salon.turn=-1;salon.shown=true;salon.results=[payload];salon.rows=salon.h.map(()=>({r:payload,b:payload,g:payload}));salon.moves=salon.h.map(()=>payload);
 assert(!api.MODES.salon.view(salon).includes(payload),'salon results escaped');
 for(const id of ['guess','solo']){
  const s=api.make(id);s.phase='result';s.j=api.judge([1,26]);s.reveal=[1,26];s.bids=Array.from({length:s.cfg.n},()=>({side:0,num:payload}));s.outcome=[payload];
  assert(!api.MODES[id].view(s).includes(payload),'prediction results escaped');
 }
 console.log(`PASS ${games} games / ${total} valid JSON snapshots, malformed-save and HTML-text regressions.`);
}finally{Math.random=oldRandom}
