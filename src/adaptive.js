'use strict';
// 随机应变只替换开局配置。实际对局、回合结算和断线重连继续使用被选中的玩法。
const Adaptive=(()=>{
 let active=false,roster=[],drawn=false;
 const specialKeys=Object.keys(adaptDefaults);
 const field=(form,key)=>form.elements.namedItem(key);
 const indices=()=>cast.map((_,i)=>i).filter(canChoose);
 const pool=(n,humans)=>Array.from({length:n-humans},(_,i)=>canChoose(roster[i])?roster[i]:host);
 function begin(enabled){
  active=enabled;roster=[];drawn=false;
  return 'harmony';
 }
 function switchMode(id){
  if(!active||!modeList.includes(id))return;
  route('@adaptMode',id);
 }
 function tile(){
  return `<button type="button" data-a="@setup" data-v="adapt" class="mode-tile tone3 tile-adapt">
   <span class="tile-head"><i>⚄</i>自由组桌<small>随所选玩法</small></span><b>随机应变 <span>↗</span></b>
   <span>同一位 AI 娘可以坐满全桌。自选牌规，或掷骰抽一套。</span></button>`;
 }
 function picker(){
  if(!active)return '';
  return `<section class="adapt-pick" aria-label="随机应变">
    <div class="adapt-top"><label>采用玩法<select id="adapt-mode">${options(modeList.map(id=>[id,MODES[id].title]),chosen)}</select></label>
    ${btn(drawn?'再抽一套':'随机抽取','@adapt','roll','draw-mode')}</div>
    <p class="hint">${drawn?'本次抽到「'+MODES[chosen].title+'」。':''}人数与胜负沿用所选玩法。可选特殊规则至多一项，改选会替换上一项。</p>
    <div class="adapt-counts"></div><div id="adapt-seats"></div></section>`;
 }
 function refresh(force=false){
  const box=document.getElementById('adapt-seats'),f=box?.closest('form');
  if(!active||!f)return;
  const n=+(field(f,'n')?.value||MODES[chosen].seats);
  const people=+(field(f,'humans')?.value||1),net=document.getElementById('hn-humans');
  const other=net&&!field(f,'trial')?.checked?+net.value:people;
  const lineup=pool(n,Math.min(people,other)),choices=indices();
  const key=[n,people,other,host,...lineup].join('/');
  if(!force&&key===box.dataset.key)return;
  box.dataset.key=key;
  const count=n-people,online=n-other;
  if(!lineup.length){
   box.innerHTML=`<p class="adapt-solo">${n===1?'独自挑战，'+cast[host][1]+' 在旁听席陪你。':'当前全部席位均为真人。减少真人数即可安排电脑席。'}</p>`;
   return;
  }
  const buttons=btn('全选 '+cast[host][1],'@adapt','fill','small')+btn('随机排座','@adapt','shuffle','small quiet');
  const opts=choices.map(i=>[i,cast[i][1]]);
  box.innerHTML=`<div class="adapt-bar"><b>电脑席 · ${count}</b>${buttons}</div>
   <div class="adapt-list">${lineup.map((k,i)=>`<label>${avatar(k)}<span>${i<count?(people+i+1)+' 号席':'联机 · '+(other+i+1)+' 席'}</span><select data-cast-slot="${i}" aria-label="电脑席 ${i+1}">${options(opts,k)}</select></label>`).join('')}</div>
   <small>同一位可以坐多个席位。${net&&online!==count?'联机使用前 '+online+' 个电脑席。':''}</small>`;
  mountImages(box);
 }
 function clear(el){
  if(el.type==='checkbox')el.checked=false;
  else el.value=adaptDefaults[el.name];
 }
 function limit(f,changed){
  const used=specialKeys.map(k=>field(f,k)).filter(x=>x&&(x.type==='checkbox'?x.checked:x.value!==adaptDefaults[x.name]));
  if(used.length>1){
   const keep=used.includes(changed)?changed:used[0];
   for(const el of used)if(el!==keep)clear(el);
   say('随机应变只保留刚选的这一项。');
  }
  const base=field(f,'base'),rounds=field(f,'rounds');
  if(base&&rounds){rounds.max=base.value==='tide'?16:99;if(+rounds.value>+rounds.max)rounds.value=rounds.max}
 }
 function bind(f){
  if(!active||!f.querySelector('#adapt-mode'))return;
  if(!f.dataset.adapt){
   f.dataset.adapt='true';
   if(field(f,'humans'))field(f,'humans').value='1';
   const counts=f.querySelector('.adapt-counts');
   for(const name of ['n','humans']){
    const label=field(f,name)?.closest('label');
    if(label)counts.append(label);
   }
   f.querySelector('[data-a="@preset"][data-v="rich"]')?.remove();
   const summary=f.querySelector('.advanced summary span');
   if(summary)summary.textContent='高级规则 · 至多一项';
   f.addEventListener('change',({target})=>{
    if(target.id==='adapt-mode'){drawn=false;return switchMode(target.value)}
    if(target.hasAttribute('data-cast-slot')){
     const i=+target.dataset.castSlot,k=+target.value;
     if(!canChoose(k))return;
     roster[i]=k;
     if(!i)choose(k);
    }
    limit(f,target);
   });
   seatsInfo();
  }
  limit(f);
 }
 function action(v){
  if(!active||screen!=='setup')return;
  if(v==='roll'){
   drawn=true;
   return switchMode(pick(modeList));
  }
  if(!['fill','shuffle'].includes(v))return;
  const list=indices();
  roster=Array.from({length:12},()=>v==='fill'?host:pick(list));
  choose(roster[0]);refresh(true);
 }
 function apply(cfg){
  if(!active||!document.getElementById('adapt-seats'))return cfg;
  const lineup=pool(cfg.n,cfg.humans);
  return {...cfg,adapt:true,lineup,cast:lineup[0]??host};
 }
 function setHost(k){
  if(active&&screen==='setup'){roster[0]=k;refresh()}
 }
 return {begin,tile,picker,bind,refresh,action,apply,setHost,get active(){return active}};
})();
