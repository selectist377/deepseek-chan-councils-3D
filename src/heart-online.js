// 倾心夜双机界面。桌面只持有本席可见的 JSON，断线时保留未提交的选牌和输入。
(()=>{
'use strict';
if(!window.DEEPSEA_MEDIA)return;
const net=HeartChannel,mode=MODES.heart;
const id=name=>document.getElementById(name);
const waiting={
  connecting:'正在连接',reconnecting:'正在重连',offline:'网络已断开',waiting:'等待好友',
  finding:'正在寻找房主',connected:'双方已连接',lost:'等对方重连'
};
const errors={
  invalid:'邀请链接不完整，请让房主重新复制整条链接。',
  full:'两位玩家已经入座，无法加入这个房间。',
  closed:'对方已离开，这个房间已关闭。',
  expired:'房间已过期，请重新开房。',
  busy:'本浏览器已在另一个标签页打开这张牌桌，请回到原标签页。',
  missing:'这个浏览器没有保存该席位。请用原来的浏览器打开，或请朋友重新邀请。',
  unsupported:'当前浏览器不支持加密连接，请在系统浏览器里打开完整的网址。',
  network:'没有连上房间服务。请检查网络后重试，也可以继续玩本机模式。'
};
let room=null,link=null,model=null,preview=null,epoch=0,submitting=false;
let selection=[],picked=[],prompt=0,letters=[],answers=[],netState='',statusTimer;
let stamp='',confirming=false,lastPaint=0,returnFocus=null;
const isOpen=()=>root.classList.contains('heart-online');
const button=(label,action,cls='',disabled=false)=>btn(label,'!'+action,'',cls,disabled);
const words=c=>[c.rounds?c.rounds+' 轮':'打到无牌',c.sea==='open'?'明海':'暗海',c.returned==='keep'?'还牌留海':'还牌可取'].join('　·　');
const linkTo=hash=>{try{history.replaceState(null,'',location.pathname+location.search+hash)}catch{}};
const headIcon='<span class="hn-icon" aria-hidden="true"><i>♥</i><i>♠</i></span>';
const cardsIcon='<div class="hn-seal" aria-hidden="true"><span>♥</span><span>♠</span></div>';
const privacy='房主的手机负责发牌，请保持页面在线。消息加密后经公共测试节点转发，只和信任的朋友玩。';
mode.onlineEntry=()=>{
  const saved=net.load();
  return `<section class="hn-entry" aria-label="双人联机">
    <div>${headIcon}<div><b>好友联机</b><small>每人一部手机，发链接入座</small></div></div>
    ${button('创建房间','create','primary hn-create')}
    ${saved?button('返回上次的房间','resume','hn-resume'):''}
    <small>沿用下方轮数和海牌设置。${privacy}</small>
  </section>`;
};
function openPage(){
  id('opening-curtain')?.click();closePanel();
  if(game)goHome();
  root.className='heart-active heart-online';
  root.innerHTML=`<div class="hn-shell">
    <div class="hn-nav">
      <div>${headIcon}<div><b>倾心夜</b><small id="hn-round">双人联机</small></div></div>
      <span id="hn-status" role="status"></span>${button('离开','exit','small hn-exit')}
    </div>
    <div id="hn-note" role="status" hidden></div>
    <div id="hn-body"></div>
    <div id="hn-info" aria-live="polite"></div>
    <details class="hn-tips"><summary>牌局规则与重连说明</summary><p>各自看牌，写下想问对方的事。两人都准备好后，红方先去情感海换牌，黑方随后。双方各扣一至两张，一起亮牌。</p>${mode.help}
      <p>大王是红色，小王是黑色，均为 0 点。每轮换色，积分留在原席位。</p>
      <p>${privacy} 席位与临时牌局在本浏览器保留，房间从创建起最多开放两小时。断网后可刷新原页面，或从「倾心夜」返回房间。主动解散会结束对局。</p>
    </details>
    <dialog id="hn-confirm" aria-labelledby="hn-confirm-title">
      <h3 id="hn-confirm-title">要结束这间房吗？</h3>
      <p>离开后无法续玩。暂时切到聊天软件发链接时，保留这个网页就好。</p>
      <div class="heart-buttons">${button('继续玩','cancel')}${button('结束房间','leave','danger')}</div>
    </dialog>
  </div>`;
  id('hn-confirm').addEventListener('cancel',()=>{confirming=false});
  window.scrollTo(0,0);
}
function paint(html,top=true){
  if(!isOpen())return;
  id('hn-body').innerHTML=html;
  if(top)window.scrollTo(0,0);
}
function panel(title,description,actions=''){
  return `<section class="heart-game hn-panel">${cardsIcon}<h2>${title}</h2><p>${description}</p>
    <div class="heart-buttons">${actions}</div></section>`;
}
function info(text=''){
  if(id('hn-info'))id('hn-info').textContent=text;
}
function waitingRoom(){
  const url=net.invite(room);
  // 等好友时，手机浏览器自带的分享按钮也能传递可加入的邀请。
  linkTo(new URL(url).hash);
  paint(`<section class="heart-game hn-panel hn-lobby">
    ${cardsIcon}
    <h2>为朋友留了一席</h2>
    <p>你先执红，朋友先执黑。<br>把下面的链接发给一个人，对方入座就开局。</p>
    <b class="hn-chips">${words(room.cfg)}</b>
    <div class="hn-invite">
      <label for="hn-url">专属邀请链接</label>
      <input id="hn-url" readonly value="${esc(url)}" aria-label="专属邀请链接">
      <div class="heart-buttons">${button('复制邀请链接','copy','primary')}${navigator.share?button('分享给朋友','share'):''}</div>
      <div id="hn-copy-info" role="status"></div>
    </div>
    <small>只给好友发送这条链接。房间最多保留 2 小时，<br>分享后记得切回此页面。</small>
  </section>`);
  id('hn-url').addEventListener('click',e=>e.target.select());
}
function stateMessage(value){
  if(!isOpen()||!id('hn-status')||netState===value)return;
  clearTimeout(statusTimer);
  netState=value;
  const badge=id('hn-status'),note=id('hn-note');
  badge.textContent=waiting[value]||'';badge.dataset.state=value;
  note.hidden=true;
  function warn(message){
    if(!isOpen()||netState!==value)return;
    note.hidden=false;
    note.innerHTML=`<span>${message}</span>${button('重连','retry','small')}`;
  }
  if(value==='offline')warn('网络已断开，联网后会继续。');
  if(value==='lost')warn('对方可能切到了后台，回到网页后会继续。');
  if(['connecting','reconnecting','finding'].includes(value)){
    statusTimer=setTimeout(()=>warn(value==='finding'?'暂时找不到房主，请让房主切回网页。旧房间可能已结束。':'连接有些慢，请检查网络或重试。'),11500);
  }
  lockButtons();
}
function lockButtons(){
  if(!id('hn-body'))return;
  const disabled=submitting||netState!=='connected';
  for(const b of id('hn-body').querySelectorAll('[data-a]')){
    if(!['ask','passQuestion','passSwap','pledge','next','swap','!answer','!again'].includes(b.dataset.a))continue;
    if(b.dataset.base==null)b.dataset.base=b.disabled?'1':'0';
    b.disabled=disabled||b.dataset.base==='1';
  }
}
function fail(code){
  if(!isOpen())openPage();
  epoch++;clearTimeout(statusTimer);link?.stop();link=null;
  id('hn-status').textContent='';id('hn-note').hidden=true;
  info();netState='';model=null;preview=null;
  const retry=code==='network'&&room?button('重试','restart','primary'):'';
  paint(panel('倾心夜',errors[code]||errors.network,retry+button('回到大厅','home',retry?'':'primary')));
  if(!retry)room=null;
}
function finish(){
  epoch++;clearTimeout(statusTimer);link?.stop();link=null;
  linkTo('');room=null;preview=null;model=null;netState='';confirming=false;submitting=false;
  selection=[];picked=[];answers=[];letters=[];stamp='';
  goHome();
}
function launch(s){
  const token=++epoch;
  link?.stop();room=s;preview=null;model=null;stamp='';netState='';submitting=false;
  openPage();linkTo('#table='+room.id);
  paint(panel(s.seat===0?'正在准备牌桌':'正在加入房间',s.seat===0?'连上后就可以复制邀请链接。':'请让房主保持网页在线。',button('取消','exit','quiet')));
  link=net.connect(s,{
    status:value=>{if(token===epoch)stateMessage(value)},
    data:v=>{if(token===epoch)receive(v,token)},
    error:code=>{if(token===epoch)fail(code)}
  });
}
async function start(create){
  if(!net.available())return fail('unsupported');
  const token=++epoch;
  try{
    if(create){
      const form=id('config');
      if(!form?.reportValidity())return;
      const {rounds,opt:{sea,returned}}=gameConfig();
      openPage();
      const session=await net.create({rounds,sea,returned});
      if(token===epoch)launch(session);
    }else{
      const session=await net.join(preview);
      if(token===epoch)launch(session);
    }
  }catch{if(token===epoch)fail('invalid')}
}
function handleHash(){
  if(location.hash==='#open-heart'){
    id('opening-curtain')?.click();
    linkTo('');
    DeepseaApp.route('@setup','heart');
    return;
  }
  if(!/^#(?:heart|table)=/.test(location.hash))return;
  const raw=location.hash;
  if(!net.available())return fail('unsupported');
  if(raw.startsWith('#table=')){
    const s=net.load(raw.slice(7));
    if(!s)return fail('missing');
    return launch(s);
  }
  preview=net.invitation(raw);
  if(!preview)return fail('invalid');
  const previous=net.load(preview.id);
  if(previous)return previous.host===preview.host?launch(previous):fail('invalid');
  openPage();
  paint(panel('朋友邀你玩倾心夜','两人各用一部手机，只看自己的手牌。<br>确认入座后，你先执黑，下一轮交换红黑。',
    button('加入房间','join','primary')+button('回到大厅','home','quiet')));
  info(privacy);
}
function draft(){
  const v=model,i=v.seat,h=[[],[]];h[i]=v.hand||[];
  return {viewer:i,cfg:{humans:2,opt:v.cfg},phase:v.phase,turn:i,r:v.round,red:v.red,h,score:v.score,
    pile:{length:v.left},prompts:[prompt,prompt],sel:selection,picks:picked,sea:v.sea||Array(54).fill(null),
    sealed:v.sealed,cover:v.cover,j:v.cover?mode.settle(v.cover.flat()):null,over:v.phase==='done'};
}
function meeting(s){
  const v=model,i=v.seat;
  const texts=[i,1-i].map(n=>{
    const question=letters[n]||(v.prompts[n]<0?'这次，我想听你说。':mode.questions[v.prompts[n]]);
    const answer=answers[1-n];
    return `<div class="heart-letter"><b>${n===i?'你':'对方'}的提问</b><p>${esc(question)}</p>
      ${answer?`<div class="hn-answer"><b>${n===i?'对方':'你'}的回复</b><p>${esc(answer)}</p></div>`:''}</div>`;
  }).join('');
  const edit=v.active&&!v.answers[i]?`<div class="hn-reply">
    <input id="hn-answer" type="text" maxlength="90" autocomplete="off" placeholder="写一句回复，也可以跳过" aria-label="回复对方">
    ${button('发送','answer')}</div>`:'';
  const sea=v.sea?`<details class="sea-preview"><summary>看看本轮的情感海 · 54 张</summary>${mode.spread(s.sea,s.sealed)}</details>`:'';
  return `<section class="heart-game">${mode.head(s)}
    <div class="heart-box heart-meet"><h3>这轮想听你说</h3>${texts}${edit}${sea}
    <small>问答只在本轮展示。两人准备好后，红方先换牌。</small>
    ${v.active?`<div class="heart-buttons">${btn('聊好了，准备换牌','next','','primary')}</div>`:'<b class="hn-wait">等对方聊完</b>'}</div></section>`;
}
function draw(top=false){
  const v=model,s=draft();
  const note=id('heart-question')||id('hn-answer');
  const focused=note&&document.activeElement===note,draftText=note?.value,caret=note?.selectionStart;
  const details=root.querySelector('.sea-preview')?.open;
  id('hn-round').textContent='第 '+v.round+(v.cfg.rounds?' / '+v.cfg.rounds:'')+' 轮 · 你执'+(v.seat===v.red?'红':'黑');
  if(v.phase==='meet')paint(meeting(s),top);
  else if(!v.active&&['look','exchange','commit'].includes(v.phase)){
    const hint={look:'问题已收好，等对方看完牌',exchange:v.seat===v.red?'换牌完成，等黑方挑牌':'红方先换牌，接下来就到你了',commit:'手牌已暗扣，等对方一起亮牌'}[v.phase];
    paint(`<section class="heart-game">${mode.head(s)}<div class="heart-box hn-waiting">
        ${cardsIcon}<h3>${hint}</h3><p>对方完成后会自动继续。</p></div></section>`,top);
  }else{
    paint(mode.view(s),top);
    if(v.phase==='look'){
      const b=root.querySelector('[data-a="ask"]');if(b)b.textContent='确认提问';
    }
    if(v.phase==='done'){
      const win=v.winner===-1?'今夜平分秋色':v.winner===v.seat?'你赢下了倾心夜':'对方赢下了倾心夜';
      root.querySelector('.heart-reveal').insertAdjacentHTML('beforeend',
        `<div class="hn-final"><h2>${win}</h2><p>总分　你 ${v.score[v.seat]}　·　对方 ${v.score[1-v.seat]}</p></div>
          <div class="heart-buttons">${v.active?button(v.otherReady?'接受再来一局':'再来一局','again','primary'):'<b class="hn-wait">已邀请，等对方确认</b>'}${button('结束房间','exit')}</div>`);
    }
    if(v.phase==='result'&&!v.active)root.querySelector('.heart-buttons').innerHTML='<b class="hn-wait">等对方确认下一轮</b>';
  }
  const input=id('heart-question')||id('hn-answer');
  if(!top&&input&&note&&input.id===note.id){
    input.value=draftText;
    if(focused){input.focus({preventScroll:true});input.setSelectionRange(caret,caret)}
  }
  if(!top&&details&&root.querySelector('.sea-preview'))root.querySelector('.sea-preview').open=true;
  info(!link?.persistent?'浏览器未允许保存，刷新可能无法回到牌桌。':
    v.otherReady&&v.active?({look:'对方已看完牌',commit:'对方已暗扣，等你一起亮牌',meet:'对方已准备好换牌',result:'对方已准备好进入下一轮',done:'对方想再来一局'}[v.phase]||''):'');
  lockButtons();
}
function receive(v,token){
  if(!v){
    if(!id('hn-url'))waitingRoom();
    if(!link?.persistent)info('浏览器未允许保存，刷新将无法回到房间。');
    return;
  }
  if(location.hash.startsWith('#heart='))linkTo('#table='+room.id);
  const previous=model;
  const changed=!previous||previous.stage!==v.stage||previous.active!==v.active;
  if(stamp&&stamp!==v.stage+'#'+v.step){submitting=false;stamp=''}
  if(changed){selection=[];picked=[];prompt=v.prompt||0;letters=[];answers=[]}
  model=v;
  // 对方仅完成了自己的选择时，不重建输入框，避免手机输入法丢字。
  if(!changed&&previous.step===v.step&&v.phase==='look'){
    info(v.otherReady?'对方已看完牌':'');lockButtons();return;
  }
  const paintToken=++lastPaint;
  if(v.phase==='meet'){
    const read=(content,n,type)=>content?link.read(content,`${v.stage}.${n}.${type}`).catch(()=>'这条消息暂时无法显示'):'';
    Promise.all([0,1].flatMap(n=>[read(v.letters[n],n,'ask'),read(v.answers[n],n,'answer')])).then(values=>{
      if(token!==epoch||paintToken!==lastPaint)return;
      [letters[0],answers[0],letters[1],answers[1]]=values;
      draw(changed);
    });
  }else draw(changed);
}
function choose(a,k){
  const v=model;
  if(!v?.active||submitting||!['commit','exchange'].includes(v.phase))return;
  const sea=a==='pickSea';
  if(sea&&(v.phase!=='exchange'||v.sealed[k]))return;
  const list=sea?picked:selection;
  const limit=Math.min(2,v.hand.length,v.phase==='exchange'?v.sealed.filter(b=>!b).length:2);
  if(list.includes(k))list.splice(list.indexOf(k),1);
  else if(list.length>=limit){info('本次最多可选 '+limit+' 张，点已选的牌可取消。');return}
  else list.push(k);
  draw();
}
async function act(kind){
  const v=model;
  if(!v?.active||!link||submitting||netState!=='connected')return;
  const data={stage:v.stage,step:v.step,kind},token=epoch;
  const text=(kind==='ask'?id('heart-question')?.value:kind==='answer'?id('hn-answer')?.value:'')?.trim().slice(0,90);
  if(kind==='answer'&&!text){id('hn-answer')?.focus();info('写下一句回复，或直接准备换牌。');return}
  if(kind==='ask')data.prompt=prompt;
  if(['swap','pledge'].includes(kind))data.give=selection.slice();
  if(kind==='swap')data.take=picked.slice();
  stamp=v.stage+'#'+v.step;submitting=true;lockButtons();
  try{
    if(kind==='ask'||kind==='answer'){
      data.letter=text?await link.write(text,(kind==='ask'?v.match+'.'+v.round+'.meet':v.stage)+'.'+v.seat+'.'+kind):'';
    }
    if(epoch!==token)return;
    if(!await link.submit(data))throw Error();
  }catch{
    if(epoch!==token)return;
    submitting=false;stamp='';lockButtons();info('操作未送达，请等连接恢复后重试。');
  }
}
async function share(native){
  const url=net.invite(room);
  if(native&&navigator.share){
    try{await navigator.share({title:'倾心夜 · 好友邀请',text:'来和我玩一局倾心夜吧。',url});return}
    catch(e){if(e.name==='AbortError')return}
  }
  const notice=id('hn-copy-info');
  try{await navigator.clipboard.writeText(url);notice.textContent='已复制，发给朋友就可以了。'}
  catch{
    const field=id('hn-url');if(!field)return;
    field.focus();field.select();field.setSelectionRange(0,field.value.length);
    try{if(document.execCommand('copy')){notice.textContent='已复制，发给朋友就可以了。';return}}catch{}
    notice.textContent='链接已选中，请长按复制。';
  }
}
function askExit(){
  if(!room||!link)return finish();
  const dialog=id('hn-confirm');
  if(!dialog?.showModal){if(confirm('确认结束这个房间？'))leave();return}
  confirming=true;returnFocus=document.activeElement;dialog.showModal();
}
async function leave(){
  confirming=false;id('hn-confirm')?.close();epoch++;
  try{await link?.leave()}finally{finish()}
}
function handle(action,value){
  switch(action){
    case '!create':return start(true);
    case '!resume':{const s=net.load();return s?launch(s):fail('missing')}
    case '!join':return start(false);
    case '!copy':return share(false);
    case '!share':return share(true);
    case '!exit':return askExit();
    case '!leave':return leave();
    case '!retry':return link?.retry();
    case '!restart':return launch(room);
    case '!cancel':confirming=false;id('hn-confirm')?.close();returnFocus?.focus?.();return;
    case '!home':return finish();
    case 'prompt':prompt=(prompt+1)%mode.questions.length;draw();return;
    case 'select':case 'pickSea':return choose(action,Number(value));
    case '!again':case '!answer':return act(action.slice(1));
    case 'ask':case 'passQuestion':case 'next':case 'swap':case 'passSwap':case 'pledge':return act(action);
  }
}
document.addEventListener('click',e=>{
  const b=e.target.closest?.('button[data-a]');
  if(!b||b.disabled||!root.contains(b)||(!isOpen()&&!b.dataset.a.startsWith('!')))return;
  e.preventDefault();e.stopImmediatePropagation();handle(b.dataset.a,b.dataset.v);
},true);
document.addEventListener('keydown',e=>{
  if(!isOpen())return;
  if(e.key==='Escape'){
    e.stopImmediatePropagation();
    if(!confirming){e.preventDefault();askExit()}
  }else if(e.key==='Enter'&&!e.isComposing&&e.target.id==='hn-answer'){
    e.preventDefault();act('answer');
  }
},true);
window.addEventListener('hashchange',()=>{
  if(isOpen()){
    if(room)linkTo('#table='+room.id);
    return;
  }
  handleHash();
});
window.addEventListener('pagehide',()=>{if(link){link.stop();link=null;epoch++}});
window.addEventListener('pageshow',event=>{
  if(event.persisted&&room&&!link&&isOpen())handleHash();
});
handleHash();
})();
