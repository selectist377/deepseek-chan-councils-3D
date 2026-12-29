// 好友房界面。桌面只持有本席可见的 JSON，断线时保留未提交的选牌和输入。
(()=>{
'use strict';
if(!window.DEEPSEA_MEDIA)return;
const net=HeartChannel,mode=MODES.heart;
const roomTitle=()=>net.definition(room?.mode||preview?.mode||'heart').title;
for(const key of Object.keys(MODES))if(key!=='heart')MODES[key].onlineEntry=()=>RoomView.entry(key,net.load());
const id=name=>document.getElementById(name);
const waiting={
  connecting:'正在连接',reconnecting:'正在重连',offline:'网络已断开',waiting:'等待好友',paused:'房主暂离',
  finding:'正在寻找房主',early:'等房主上线',connected:'已入座',lost:'等对方重连',watching:'观战中',pending:'待审批'
};
const errors={
  disconnect:'房间服务暂未确认退出，已保留你的席位。网络恢复后可重试。',
  denied:'房主没有通过这次观战申请。',removed:'房主已结束你的观战。',disabled:'房主已关闭观战。',
  unauthorized:'席位已过期或邀请无效，请用完整链接重新进入。',watchFull:'观战或申请席位已满，请稍后再试。',
  gone:'这条申请已撤回或过期。',illegal:'牌局已更新，请按当前阶段重新选择。',label:'请输入有效的观战昵称。',
  invalid:'邀请链接不完整，请让房主重新复制整条链接。',
  full:'玩家席已经坐满，你还可以向房主申请观战。',
  closed:'对方已离开，这个房间已关闭。',
  notReady:'房主还没连上，或这张牌桌已经关闭。请让房主回到游戏，确认显示「等待好友」后再重试。',
  expired:'房间已过期，请重新开房。',
  busy:'本浏览器已在另一个标签页打开这张牌桌，请回到原标签页。',
  missing:'这个浏览器没有保存该席位。请用原来的浏览器打开，或请朋友重新邀请。',
  unsupported:'当前浏览器不支持加密连接，请在系统浏览器里打开完整的网址。',
  network:'没有连上房间服务。请检查网络后重试，也可以继续玩本机模式。'
};
let room=null,link=null,model=null,preview=null,epoch=0,submitting=false;
let selection=[],picked=[],prompt=0,letters=[],answers=[],netState='',statusTimer;
let stamp='',confirming=false,lastPaint=0,returnFocus=null;
let seats=[];
// 亮屏仅在本次临时房内由房主主动开启，切到后台时释放，回到同一张牌桌后按需恢复。
const screenLight=(()=>{
  let wanted=false,lock=null,generation=0;
  const control=()=>id('hn-light');
  function render(){
    const b=control();
    if(!b)return;
    b.textContent=lock?'已亮屏':wanted?'开启中':'保持亮屏';
    b.setAttribute('aria-pressed',String(!!lock));
  }
  function release(){
    generation++;
    const old=lock;lock=null;
    if(old)old.release().catch(()=>{});
    render();
  }
  function stop(){wanted=false;release()}
  async function update(){
    if(!wanted||document.hidden||!control()){release();return}
    if(lock)return;
    const n=++generation;
    render();
    try{
      const handle=await navigator.wakeLock.request('screen');
      if(n!==generation||!wanted||document.hidden||!control()){await handle.release();return}
      lock=handle;
      handle.addEventListener('release',()=>{
        if(handle!==lock)return;
        lock=null;
        if(!document.hidden)wanted=false;
        render();
      },{once:true});
    }catch{
      if(n!==generation)return;
      wanted=false;info('设备未允许保持亮屏，请避免锁屏。');
    }
    render();
  }
  document.addEventListener('visibilitychange',()=>{if(wanted)update()});
  window.addEventListener('pagehide',stop);
  return {stop,toggle(){
    if(!room?.peer||room.seat!==0||!control())return;
    wanted=!wanted;update();
  }};
})();
const isOpen=()=>root.classList.contains('heart-online');
const button=(label,action,cls='',disabled=false)=>btn(label,'!'+action,'',cls,disabled);
const words=c=>[c.rounds?c.rounds+' 轮':'打到无牌',c.sea==='open'?'明海':'暗海',c.returned==='keep'?'还牌留海':'还牌可取'].join('　·　');
const linkTo=hash=>{try{history.replaceState(null,'',location.pathname+location.search+hash)}catch{}};
const headIcon='<span class="hn-icon" aria-hidden="true"><i>♥</i><i>♠</i></span>';
const cardsIcon='<div class="hn-seal" aria-hidden="true"><span>♥</span><span>♠</span></div>';
const privacy='观战要经过房主同意。只有两位玩家能看到问答。';
mode.onlineEntry=()=>{
  const saved=net.load();
  return `<section class="hn-entry" aria-label="双人联机">
    <div>${headIcon}<div><b>好友联机</b><small>每人一部手机，发链接入座</small></div></div>
    ${RoomView.methods()}
    ${saved?button((saved.peer?'返回临时房 · ':'返回上次的房间 · ')+net.definition(saved.mode||'heart').title,'resume','hn-resume'):''}
    <small>沿用下方轮数和海牌设置。${privacy}</small>
  </section>`;
};
function openPage(){
  screenLight.stop();RoomView.stop();TableChat.reset();
  seats=[];
  const extra=room?.mode||preview?.mode;
  const temporary=!!(room?.peer||preview?.peer);
  id('opening-curtain')?.click();closePanel();
  if(game||screen==='world')goHome();
  root.className='heart-active heart-online'+(extra?' hn-shared':'');
  window.DeepseaPortraits?.sync();
  root.innerHTML=`<div class="hn-shell">
    <div class="hn-nav">
      <div>${headIcon}<div><b>${roomTitle()}</b><small id="hn-round">${extra?'好友房间':'双人联机'}</small></div></div>
      <span id="hn-status" role="status"></span>${window.InnCompass?.toolButton()||''}${button('离开','exit','small hn-exit')}
    </div>
    ${temporary?`<div class="hn-temporary"><b>临时房</b>
      <div><span>${room?.seat===0?'你是房主，请保持本页在前台。':'房主在场才能继续。只和信任的朋友玩。'}</span><small id="hn-routes" hidden></small></div>
      ${room?.seat===0&&navigator.wakeLock?.request?'<button id="hn-light" type="button" data-a="!light" aria-pressed="false" class="btn small">保持亮屏</button>':''}
    </div>`:''}
    <div id="hn-seats" aria-label="真人席在线状态" role="list" hidden></div>
    <div id="hn-note" role="status" hidden></div>
    <div id="hn-audience" hidden></div>
    <aside id="hn-pastime" hidden></aside>
    <div class="hn-lane"><div id="hn-stage" hidden></div><div id="hn-body"></div></div>
    <div id="hn-info" aria-live="polite"></div>
    <details class="hn-tips"><summary>规则与重连说明</summary>
      ${temporary?'<p>临时房有 A、B 两条公共中转线路。房主同时接入可用线路，朋友会自动选线。双方至少要有一条相同的可用线路。如果没有，请其中一方换用 Wi-Fi 或手机流量，再开原链接。无需重新开房。</p>':''}
      <p>真人席旁的绿点表示在线，黄点表示切到后台或暂时没有回应，灰点表示离线。断网约 40 秒后会显示离线，原席位仍保留。看到「待同步」时，请先检查自己的连接。</p>
      ${extra?net.definition(extra).help:`<p>各自看牌，写下想问对方的事。两人都准备好后，红方先去情感海换牌，黑方随后。双方各扣一至两张，一起亮牌。</p>${mode.help}
      <p>大王是红色，小王是黑色，均为 0 点。每轮换色，积分留在原席位。</p>`}
      <p>${temporary?'房主浏览器负责发牌并保存完整牌桌，访客只接收本席画面。公共测试中转传递加密消息，可能中断，请勿发送隐私信息。房主离线会暂停联机，回到原浏览器后可续玩。观战需房主同意。':room&&!(room.version>=2)?'旧版房间请让房主保持在线。':'房间服务保留临时牌局，浏览器保存本席恢复凭据。观战需要房主同意，观众看不到暗牌和私密问答。房间聊天对已入座玩家和获准观战的朋友公开。'} 房间从创建起最多开放两小时。断网后可刷新原页面，或从玩法设置页返回房间。主动解散会结束对局。</p>
    </details>
    <dialog id="hn-confirm" aria-labelledby="hn-confirm-title">
      <h3 id="hn-confirm-title">要离开牌桌吗？</h3>
      <p>结束房间会让所有人离开。${room?.peer&&room.seat===0?'你是房主，暂时离开期间朋友无法继续。回来后，请用原浏览器返回临时房。':room?.version>=2?'暂时离开会保留你的席位，房间到期前用原浏览器返回即可。':'切换到聊天软件时，保留这个网页就好。'}</p>
      <div class="heart-buttons">${button('继续玩','cancel')}${room?.version>=2?button('暂时离开','pause'):''}${button('结束房间','leave','danger')}</div>
    </dialog>
  </div>`;
  id('hn-confirm').addEventListener('cancel',()=>{confirming=false});
  (window.InnDisplay||window).scrollTo(0,0);
}
function paint(html,top=true){
  if(!isOpen())return;
  const box=id('hn-body');
  const live=model&&!room?.mode&&model.phase!=='waiting'&&box.dataset.match===String(model.match)||box.querySelector('.hn-lobby')&&html.includes('hn-lobby');
  RoomView.updateBox(box,html,!!live);
  mountImages(box);
  if(top&&(!live||box.dataset.round!==String(model.round)))(window.InnDisplay||window).scrollTo(0,0);
  box.dataset.match=String(model?.match??'');
  box.dataset.round=String(model?.round??'');
}
function panel(title,description,actions=''){
  return `<section class="heart-game hn-panel">${cardsIcon}<h2>${title}</h2><p>${description}</p>
    <div class="heart-buttons">${actions}</div></section>`;
}
function info(text=''){
  if(id('hn-info'))id('hn-info').textContent=text;
}
const watchHint='房主同意后可看轮次、比分和双方已亮出的牌。手牌、换牌选择和问答不会展示。';
function showApplication(){
  if(!preview?.version)return;
  paint(`<section class="heart-game hn-panel hn-watch-request">
    ${cardsIcon}<h2>申请观战</h2><p>${preview.mode?roomTitle()+' · 只看公开桌面，通过审批后也能聊天。':watchHint}</p>
    <label class="hn-request-name">观战昵称 <small>选填，仅房主可见</small>
      <input type="text" id="hn-name" autocomplete="off" maxlength="12" placeholder="留空将自动编号">
    </label><div class="heart-buttons">${button('发送申请','apply','primary')}${button(preview.watchOnly?'返回大厅':'返回',preview.watchOnly?'home':'back','quiet')}</div>
  </section>`);
  info('无需注册，观战不会占用玩家席位。');
}
function choice(){
  if(!preview)return;
  if(preview.watchOnly)return showApplication();
  const actions=button('加入房间','join','primary')+(preview.version>=2?button('申请观战','watch'):'');
  if(preview.mode){paint(panel('朋友邀你玩'+roomTitle(),'按加入顺序入座。也可以申请观战，房主同意后就能一起看牌和聊天。',actions));return}
  paint(panel('朋友邀你玩倾心夜','各看自己的四张手牌。你先执黑，下一轮交换红黑。'+
    (preview.version===2?'也可以申请坐在一旁看牌。':''),actions));
  info(preview.version===2?privacy:'此邀请来自旧版房间，请让房主保持页面在线。');
}
async function apply(){
  const label=id('hn-name')?.value?.trim().normalize('NFC')||'';
  if(label&&!/^[\p{L}\p{N} ·_.-]{1,12}$/u.test(label)){
    info('请用 1 至 12 个汉字、字母、数字、空格或常用分隔符。');return;
  }
  const token=++epoch;
  try{
    const session=await net.watch(preview,label);
    if(epoch===token)launch(session);
  }catch{if(epoch===token)fail('invalid')}
}
function audience(data){
  const box=id('hn-audience');if(!box||!room)return;
  const count=Number(data.count)||0;
  if(room.seat!==0){
    box.hidden=!count||data.role==='waiting';
    box.innerHTML=`<div class="hn-spectators">${count} 人观战 · 仅公开桌面和房间聊天</div>`;
    return;
  }
  const queue=data.people.filter(p=>p.status==='waiting');
  const present=data.people.filter(p=>p.status==='watching');
  const wasOpen=box.querySelector('details')?.open;
  const item=(p,waiting)=>`<li class="hn-observer"><span>${esc(p.label)}<small> #${Number(p.key)}</small></span>
    ${waiting?btn('同意','!allow',p.key,'small hn-allow')+btn('拒绝','!deny',p.key,'small'):
      btn('移出','!remove',p.key,'small')}</li>`;
  box.hidden=false;
  box.innerHTML=`<details class="hn-watch-admin" ${wasOpen?'open':''}>
    <summary><b>${data.open?'邀请观战':'观战已关闭'}</b><span>${count} 人观战</span></summary>
    <div class="hn-watch-options">
      ${data.open?`<p>只想看牌的朋友用这个链接。每个人都需要你同意，最多 8 位。</p>
        <input readonly id="hn-watch-url" aria-label="观战链接" value="${esc(net.watchInvite(room))}">
        <div class="heart-buttons">${button('复制观战链接','watchCopy','small hn-allow')}${navigator.share?button('分享观战','watchShare','small'):''}</div>
        <small id="hn-watch-notice" role="status"></small>`:''}
      ${present.length?`<b>正在观战</b><ul>${present.map(p=>item(p,false)).join('')}</ul>`:''}
      ${button(data.open?'关闭观战':'重新开放申请',data.open?'stopWatching':'enableWatching','small quiet')}
    </div>
  </details>${queue.length?`<section class="hn-queue" aria-live="polite"><b>${queue.length} 人申请观战</b><ul>${queue.map(p=>item(p,true)).join('')}</ul></section>`:''}`;
  id('hn-watch-url')?.addEventListener('click',e=>e.target.select());
}
function pastime(waiting){
  Pastime.sync(id('hn-pastime'),waiting);
}
function watchTable(v){
  pastime(!v||!v.over&&v.phase!=='done');
  const tag=id('hn-round');
  const exit=root.querySelector('.hn-exit');
  if(exit)exit.textContent=v?'退出观战':'撤回';
  if(!v){
    tag.textContent='观战申请';
    paint(panel('申请已送达','等房主同意后，会自动进入观战席。',button('撤回申请','exit')));
    info('等待期间看不到牌局，也不会占用玩家席位。');return;
  }
  if(v.mode)return receiveShared(v);
  tag.textContent='观战席';
  info('退出观战不会打断玩家对局。');
  if(v.phase==='waiting'){
    paint(panel('已获准观战','玩家还没到齐，开局后会自动显示比分。'));return;
  }
  const revealed=['result','done'].includes(v.phase);
  const name=i=>i===0?'房主':'好友';
  const side=i=>i===v.red?'红方':'黑方';
  const score=`<div class="heart-score">${[0,1].map(i=>`<div class="heart-side ${i===v.red?'carmine':'midnight'}">
    <b>${i===v.red?'♥':'♠'} ${side(i)}</b><span>${name(i)}</span><strong>${v.score[i]}</strong></div>`).join('')}</div>`;
  const phase={look:'双方正在看牌',meet:'双方正在问答',exchange:'正在情感海换牌',commit:'双方正在暗扣',result:'双方亮牌',done:'本局结束'}[v.phase];
  let result='';
  if(revealed){
    const j=mode.settle(v.cover.flat());
    const outcome=j.w===-1?'本轮同点，双方各得一分':name(j.w===0?v.red:1-v.red)+'本轮得一分';
    const reason=j.mono?'全部为'+(j.nr?'红':'黑')+'牌，另一方得分':'红方 '+j.r+'　·　黑方 '+j.b+(j.j?'　·　王牌 '+j.j+' 张':'');
    result=`<div class="heart-reveal-pair">${v.cover.map((h,i)=>`<div><b>${name(i)} · ${side(i)}</b>${cards(h)}</div>`).join('')}</div>
      <p class="heart-reason">${reason}</p><b>${outcome}</b>
      ${v.phase==='done'?`<div class="hn-final"><h2>${v.winner===-1?'今夜平分秋色':name(v.winner)+'赢下倾心夜'}</h2></div>`:''}`;
  }
  paint(`<section class="heart-game hn-watching" data-stage="${v.phase}">
    <div class="heart-board">${score}<b>第 ${v.match} 局　·　第 ${v.round}${v.rounds?' / '+v.rounds:''} 轮</b></div>
    <div class="heart-box ${revealed?'heart-reveal':'hn-waiting'}">${revealed?'':cardsIcon}<h3>${phase}</h3>
      ${revealed?result:'<p>等两边都扣好，才会同时亮牌。</p>'}</div></section>`);
  window.RoundTable?.network(room,v);
}
function decide(action,value){
  if(room?.seat!==0||!link?.manage)return;
  if(action==='stopWatching'&&!confirm('关闭观战会移出当前观众并拒绝待处理的申请。确定关闭吗？'))return;
  const task=['stopWatching','enableWatching'].includes(action)?{op:'access',open:action==='enableWatching'}:
    {op:'review',key:Number(value),action};
  if(!link.manage(task)){info('正在同步，请稍后再试。');return}
  for(const b of id('hn-audience').querySelectorAll('button'))b.disabled=true;
}
function warning(code){
  if(code==='illegal'){submitting=false;stamp='';lockButtons()}
  info(errors[code]||'请稍后重试。');
}
// 同一席的连续快照可能只变了其他人的确认数。牌、阵容、回合或权限变化仍走完整渲染。
function sameSnapshot(a,b,ignore=null){
  if(!a||!b)return false;
  const keys=Object.keys(b);
  if(keys.length!==Object.keys(a).length)return false;
  return keys.every(k=>Object.hasOwn(a,k)&&(a[k]===b[k]||ignore?.has(k)||
    (typeof b[k]==='object'&&JSON.stringify(a[k])===JSON.stringify(b[k]))));
}
const ackFields=new Set(['ready','step']);
function receiveShared(v){
  const before=model;model=v;submitting=false;
  const watch=net.spectator(room);
  pastime(v.phase==='waiting'||v.phase==='observe'||v.confirmed&&!v.over||watch&&!v.over);
  if(before&&v.phase!=='waiting'&&id('hn-cards')&&!v.aim&&v.mode!=='mirror'){
    if(sameSnapshot(before,v)){lockButtons();return}
    if((v.phase==='result'||v.phase==='finish')&&sameSnapshot(before,v,ackFields)){
      const text=id('hn-body').querySelector('.hn-confirm-row small');
      if(text||watch){
        if(text)text.textContent=`${v.ready} / ${v.humans} 席已确认`;
        lockButtons();return;
      }
    }
  }
  if(v.phase==='waiting'){
    id('hn-round').textContent=`${v.joined} / ${v.humans} 人已入座`;
    if(watch){paint(panel('已获准观战','玩家还没到齐，可以先在房间聊天。'));return}
    if(room.seat>0){
      paint(panel('你在 '+(room.seat+1)+' 号席',`等其他人入座，当前 ${v.joined} / ${v.humans} 人。<br>手机请保留此页面，也可以先聊两句。`));
      info();return;
    }
    waitingRoom(v);info('好友按入座顺序获得席号。观众请使用上方单独的观战链接。');
    return;
  }
  if(location.hash.startsWith('#play='))linkTo('#table='+room.id);
  RoomView.draw(room,v,before);lockButtons();window.RoundTable?.network(room,v);
  info(watch?'你正在观战。只有公开信息和房间聊天可见。':room.mode==='mirror'?'题目、立场和反思手记仅保留在本机，结束房间前可导出。':!link?.persistent?'刷新后可能无法恢复，请保留此页面。':'');
}
function submitShared(a,v){
  if(!model||!room||!link||net.spectator(room)||submitting)return;
  if(a==='talk')return TableChat.open();
  if(a==='!previous'){
    RoomView.flip(model);window.RoundTable?.network(room,model);return;
  }
  if(a==='download'){
    const book=id('hn-body').querySelector('textarea[readonly]');
    if(book)downloadText('对议牌-反思手记.txt',book.value);
    return;
  }
  if(a==='!nextRound')a='next';else if(a==='!rematch')a='again';
  if(model.aim&&RoomView.elapsed<125)return;
  if(netState!=='connected'||!link.submit({a,v,match:model.match,step:model.step,elapsed:model.aim?RoomView.elapsed:undefined})){
    info('正在同步，请稍后再试。');return;
  }
  submitting=true;lockButtons();
}
function waitingRoom(view,preparing=false){
  pastime(true);
  const url=net.invite(room);
  const previous=id('hn-url')?.value===url?window.DeepseaLang?.raw(id('hn-copy-info'))??id('hn-copy-info')?.textContent:'';
  const heading=preparing?'邀请链接已生成':view?'等 '+(view.humans-view.joined)+' 位朋友入座':'为朋友留了一席';
  const detail=preparing?'正在连接房间。可以先发链接，朋友会等你上线。':view?`你在 1 号席。真人坐满 ${view.humans} 席就开局。`:'你先执红，朋友先执黑。对方入座就开局。';
  // 等好友时，手机浏览器自带的分享按钮也能传递可加入的邀请。
  linkTo(new URL(url).hash);
  paint(`<section class="heart-game hn-panel hn-lobby" data-ready="${!preparing}">
    ${cardsIcon}
    <h2>${heading}</h2>
    <p>${detail}</p>
    <b class="hn-chips">${view?roomTitle()+' · '+view.humans+' 人'+(view.n>view.humans?' + '+(view.n-view.humans)+' 位电脑':''):words(room.cfg)}</b>
    <div class="hn-invite">
      <label for="hn-url">专属邀请链接</label>
      <input id="hn-url" readonly value="${esc(url)}" aria-label="专属邀请链接">
      <div class="heart-buttons">${button('复制邀请链接','copy','primary')}${navigator.share?button('分享给朋友','share'):''}</div>
      <div id="hn-copy-info" role="status">${esc(previous||'')}</div>
      ${preparing?button('取消开房','exit','quiet small'):view?.joined>=2?button('先开局 · 电脑补剩余席位','fill','small'):''}
    </div>
    <small>只给好友发送这条链接。房间最多保留 2 小时，<br>分享后记得切回此页面。</small>
  </section>`);
  id('hn-url').onclick=e=>e.target.select();
}
const seatStatus={online:'在线',away:'暂离',offline:'离线',empty:'待入座',unknown:'待同步'};
function presence(list){
  const box=id('hn-seats');
  if(!box||!room)return;
  if(Array.isArray(list))seats=list.slice(0,12).map(v=>Object.hasOwn(seatStatus,v)?v:'unknown');
  else if(list===null)seats=[];
  const pending=['offline','reconnecting','connecting','paused'].includes(netState);
  const status=seats.map((state,i)=>{
    if(!pending||state==='empty')return state;
    if(netState==='paused'&&i===0)return 'offline';
    if(i===room.seat&&netState==='offline')return 'offline';
    return 'unknown';
  });
  const key=status.join('.');
  if(box.dataset.states===key)return;
  box.dataset.states=key;
  box.hidden=!status.length;
  box.innerHTML=status.map((state,i)=>{
    const label=(i===0?'房主':status.length===2?'2 号席':(i+1)+' 号席')+(i===room.seat?' · 我':'');
    return `<span role="listitem" class="hn-presence" data-status="${state}"><i aria-hidden="true"></i>${label}<small>${seatStatus[state]}</small></span>`;
  }).join('');
}
function temporaryTip(){
  const up=id('hn-routes')?.dataset.up;
  if(!up)return '临时线路尚未连上，正在自动重试。可换用手机流量或 Wi-Fi 后重连。';
  if(room?.seat===0)return '正在恢复临时房，请保持网页在前台。';
  return '未收到房主回应，正在自动重试。请房主切回牌桌。双方需要至少一条相同的可用线路，可换用流量或 Wi-Fi 重连。';
}
function stateMessage(value){
  if(!isOpen()||!id('hn-status')||netState===value)return;
  clearTimeout(statusTimer);
  netState=value;
  presence();
  const badge=id('hn-status'),note=id('hn-note');
  badge.textContent=waiting[value]||'';badge.dataset.state=value;
  note.hidden=true;
  function warn(message){
    if(!isOpen()||netState!==value)return;
    note.hidden=false;
    const switchable=room?.seat===0&&room.version>=2&&!room.peer&&!room.started;
    note.innerHTML=`<span>${message}</span><div>${button('重连','retry','small')}${switchable?button('改开临时房','switchRoom','small hn-allow'):''}</div>`;
  }
  if(value==='offline')warn('网络已断开，联网后会继续。');
  if(value==='paused')warn('房主暂时离开了，回来后会自动续桌。你也可以先暂离，再用原浏览器返回。');
  if(value==='early')warn('房间还没就绪，正在自动等候。请让房主保持游戏打开。');
  if(value==='lost')warn('对方可能切到了后台，回到网页后会继续。');
  const tip=room?.peer?temporaryTip():
    '暂时连不上房间服务，正在自动重试。'+(room?.seat===0?'':'如持续失败，请让房主另开临时房并发新链接。');
  if(value==='reconnecting')warn(tip);
  if(['connecting','finding'].includes(value)){
    statusTimer=setTimeout(()=>warn(value==='finding'?'暂时找不到房主，请让房主切回网页。旧房间可能已结束。':room?.peer?temporaryTip():tip),6000);
  }
  lockButtons();
}
function lockButtons(){
  if(!id('hn-body'))return;
  if(!model||model.phase==='waiting')return;
  const disabled=submitting||netState!=='connected';
  if(room?.mode&&id('hn-cards'))id('hn-cards').setAttribute('aria-busy',submitting?'true':'false');
  for(const b of id('hn-body').querySelectorAll('[data-a]')){
    if(!room?.mode&&![ 'ask','passQuestion','passSwap','pledge','next','swap','!answer','!again'].includes(b.dataset.a))continue;
    if(b.dataset.base==null)b.dataset.base=b.disabled?'1':'0';
    b.disabled=disabled||b.dataset.base==='1';
  }
  window.RoundTable?.syncLocks();
}
function fail(code){
  screenLight.stop();id('hn-light')?.remove();
  window.RoundTable?.leave();TableChat.reset();RoomView.stop();
  if(!isOpen())openPage();
  presence(null);
  const exit=root.querySelector('.hn-exit');if(exit)exit.textContent='离开';
  id('hn-round').textContent=room?.mode?'好友房间':'双人联机';
  epoch++;clearTimeout(statusTimer);link?.stop();link=null;
  id('hn-status').textContent='';id('hn-note').hidden=true;
  info();netState='';model=null;preview=null;pastime(false);
  id('hn-audience').replaceChildren();id('hn-audience').hidden=true;
  if(code==='full'&&room?.version>=2){
    preview={salon3d:room.salon3d,id:room.id,peer:room.peer,mode:room.mode,version:room.version,watchOnly:true};room=null;
    linkTo(new URL(net.watchInvite(preview)).hash);
    paint(panel('玩家席已满',errors.full,button('申请观战','watch','primary')+button('回到大厅','home','quiet')));
    return;
  }
  const retry=['network','notReady'].includes(code)&&room?button('重试','restart','primary'):'';
  paint(panel(roomTitle(),errors[code]||errors.network,retry+button('回到大厅','home',retry?'':'primary')));
  if(!retry)room=null;
}
function finish(){
  screenLight.stop();
  window.RoundTable?.leave();RoomView.stop();TableChat.reset();
  epoch++;clearTimeout(statusTimer);link?.stop();link=null;
  linkTo('');room=null;preview=null;model=null;netState='';confirming=false;submitting=false;
  selection=[];picked=[];answers=[];letters=[];stamp='';
  goHome();
}
function launch(s){
  const token=++epoch;
  link?.stop();room=s;preview=null;model=null;stamp='';netState='';submitting=false;
  openPage();window.RoundTable?.connect(s);linkTo('#table='+room.id);
  // 房号与入座邀请均在本机生成，不需等待服务端返回。观战与单人局不暴露玩家链接。
  if(s.seat===0&&!s.started&&(s.version===2||s.version===3&&s.cfg.humans>1)){
    waitingRoom(s.mode?s.cfg:null,true);
  }else{
    paint(panel(s.started?'正在恢复牌桌':s.seat===0?'正在准备牌桌':net.spectator(s)?'正在连接观战席':'正在加入房间','正在确认房间和席位。',button('取消','exit','quiet')));
  }
  link=net.connect(s,{
    status:value=>{if(token===epoch)stateMessage(value)},
    presence:list=>{if(token===epoch)presence(list||null)},
    routes:lines=>{
      if(token!==epoch||!id('hn-routes'))return;
      const tag=id('hn-routes');
      const up=['A','B'].filter((_,i)=>lines[i]==='up').join('、');
      tag.hidden=false;tag.dataset.up=up;
      tag.textContent=up?'线路 '+up+' 可用':lines.includes('trying')?'选择线路中':'线路暂不可用';
      const text=id('hn-note')?.querySelector('span');
      if(text&&!id('hn-note').hidden&&['connecting','reconnecting'].includes(netState))text.textContent=temporaryTip();
    },
    data:v=>{if(token===epoch)s.mode?receiveShared(v):receive(v,token)},
    chat:(list,viewer,mail,view)=>{if(token===epoch){TableChat.room(s,list,viewer,(text,code,to)=>link?.chat(text,code,to),mail,view);window.RoundTable?.messages(s,list)}},
    sent:error=>{if(token===epoch)TableChat.sent(error)},
    watch:v=>{if(token===epoch)watchTable(v)},
    audience:v=>{if(token===epoch)audience(v)},
    warning:code=>{if(token===epoch)warning(code)},
    error:code=>{if(token===epoch)fail(code)}
  });
}
async function start(create,temporary=false){
  if(!net.available())return fail('unsupported');
  const token=++epoch;
  try{
    if(create){
      const form=id('config');
      if(!form?.reportValidity())return;
      if(chosen!=='heart'){
        const session=await RoomView.create(chosen,gameConfig(),temporary);
        if(token===epoch)launch(session);
        return;
      }
      const {rounds,opt:{sea,returned}}=gameConfig();
      openPage();
      const session=await net.create({rounds,sea,returned},temporary);
      if(token===epoch)launch(session);
    }else{
      const session=await net.join(preview);
      if(token===epoch)launch(session);
    }
  }catch{if(token===epoch)fail('invalid')}
}
function handleHash(){
  const page=/^#(guide|hall)-(harmony|pursuit)$/.exec(location.hash);
  if(page){
    id('opening-curtain')?.click();linkTo('');
    if(page[1]==='guide')DeepseaApp.route('@help','mode:'+page[2]);
    else DeepseaApp.enterWorld(page[2],true);
    return;
  }
  const target=/^#open-([a-z]+)$/.exec(location.hash)?.[1];
  if(location.hash==='#court'||target&&Object.hasOwn(MODES,target)){
    id('opening-curtain')?.click();
    linkTo('');
    if(target)DeepseaApp.route('@setup',target);
    else DeepseaApp.route('@court',12);
    return;
  }
  if(!/^#(?:heart|play|table|watch)=/.test(location.hash))return;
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
  if(previous){
    if(previous.version!==preview.version||previous.mode!==preview.mode||previous.host!==preview.host||previous.peer!==preview.peer)return fail('invalid');
    return launch(previous);
  }
  openPage();choice();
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
      if(!net.spectator(room))window.DeepseaApp?.creditMode?.('heart');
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
  window.RoundTable?.network(room,v);
}
function receive(v,token){
  if(!v){
    if(!id('hn-body').querySelector('.hn-lobby[data-ready="true"]'))waitingRoom();
    if(!link?.persistent)info('浏览器未允许保存，刷新将无法回到房间。');
    return;
  }
  if(location.hash.startsWith('#heart='))linkTo('#table='+room.id);
  const previous=model;
  pastime(!v.active&&v.phase!=='done');
  const changed=!previous||previous.stage!==v.stage||previous.active!==v.active;
  if(stamp&&stamp!==v.stage+'#'+v.step){submitting=false;stamp=''}
  if(changed){selection=[];picked=[];prompt=v.prompt||0;letters=[];answers=[]}
  model=v;
  // 对方仅完成了自己的选择时，不重建输入框，避免手机输入法丢字。
  if(!changed&&previous.step===v.step&&v.phase==='look'){
    info(v.otherReady?'对方已看完牌':'');lockButtons();return;
  }
  // 跳过重发的回包，保留已选手牌、焦点和正在读取的问答。
  if(!changed&&sameSnapshot(previous,v)&&id('hn-body').querySelector('.heart-game')){
    lockButtons();return;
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
async function share(native,watch=false){
  const url=watch?net.watchInvite(room):net.invite(room);
  if(native&&navigator.share){
    try{await navigator.share({title:roomTitle()+(room.peer?' · 临时房邀请':' · 好友邀请'),text:watch?'来看看这局'+roomTitle()+'吧。':'来和我玩一局'+roomTitle()+'吧。',url});return}
    catch(e){if(e.name==='AbortError')return}
  }
  const notice=id(watch?'hn-watch-notice':'hn-copy-info');
  try{await navigator.clipboard.writeText(url);notice.textContent='已复制，发给朋友就可以了。'}
  catch{
    const field=id(watch?'hn-watch-url':'hn-url');if(!field)return;
    field.focus();field.select();field.setSelectionRange(0,field.value.length);
    try{if(document.execCommand('copy')){notice.textContent='已复制，发给朋友就可以了。';return}}catch{}
    notice.textContent='链接已选中，请长按复制。';
  }
}
function askExit(){
  if(!room||!link)return finish();
  if(room.version>=2&&!room.started){
    net.forget(room.id);
    link.leave().catch(()=>{});
    return finish();
  }
  if(net.spectator(room)){
    if(room.peer&&['offline','reconnecting','paused'].includes(netState))return finish();
    return leave();
  }
  const dialog=id('hn-confirm');
  if(!dialog?.showModal){if(confirm('确认结束这个房间？'))leave();return}
  confirming=true;returnFocus=document.activeElement;dialog.showModal();
}
async function pause(){
  const token=epoch;
  confirming=false;id('hn-confirm')?.close?.();
  await link?.pause?.();
  if(token===epoch)finish();
}
async function leave(){
  confirming=false;id('hn-confirm')?.close?.();
  const token=epoch;
  if(await link?.leave()===false||token!==epoch)return;
  finish();
}
async function switchRoom(){
  if(!room||room.peer||room.seat!==0||room.started||room.version<2)return;
  if(!confirm('临时房会生成新链接。请重新发给朋友，并保持本页在前台。'))return;
  const previous=room,token=epoch;
  try{
    const s=await net.create(previous.cfg,true);
    if(epoch!==token||previous.started)return;
    if(previous.book)s.book=previous.book;
    link?.stop();net.forget(previous.id);launch(s);
  }catch{if(token===epoch)info('无法创建临时房，请使用支持加密的系统浏览器。')}
}
function handle(action,value){
  switch(action){
    case '!create':return start(true);
    case '!temporary':return start(true,true);
    case '!light':return screenLight.toggle();
    case '!switchRoom':return switchRoom();
    case '!fill':
      if(room?.seat===0&&model?.phase==='waiting'&&confirm('让电脑补齐空位并立即开局？开局后朋友仍可以申请观战。')){
        if(!link?.manage({op:'fill'}))info('正在同步，请稍后重试。');
      }
      return;
    case '!resume':{const s=net.load();return s?launch(s):fail('missing')}
    case '!join':return start(false);
    case '!watch':return showApplication();
    case '!back':return choice();
    case '!apply':return apply();
    case '!watchCopy':return share(false,true);
    case '!watchShare':return share(true,true);
    case '!allow':case '!deny':case '!remove':case '!stopWatching':case '!enableWatching':return decide(action.slice(1),value);
    case '!copy':return share(false);
    case '!share':return share(true);
    case '!exit':return askExit();
    case '!leave':return leave();
    case '!pause':return pause();
    case '!retry':
      if(link){stateMessage('connecting');link.retry()}
      return;
    case '!restart':return launch(room);
    case '!cancel':confirming=false;id('hn-confirm')?.close?.();returnFocus?.focus?.();return;
    case '!home':return finish();
    case 'prompt':prompt=(prompt+1)%mode.questions.length;draw();return;
    case 'select':case 'pickSea':return choose(action,Number(value));
    case '!again':case '!answer':return act(action.slice(1));
    case 'ask':case 'passQuestion':case 'next':case 'swap':case 'passSwap':case 'pledge':return act(action);
  }
}
async function openArcadeRoom(mode,temporary){
  if(!Object.hasOwn(INN_GAMES,mode))return;
  if(!net.available())return fail('unsupported');
  const token=++epoch;
  const session=await net.create({mode,n:1,humans:1,rounds:0,level:1,cast:host,opt:{}},temporary);
  if(token===epoch)launch(session);
}
document.addEventListener('click',e=>{
  const b=e.target.closest?.('button[data-a]');
  if(b&&!b.disabled&&overlay.contains(b)&&['!miniOffer','!miniCloud','!miniTemp'].includes(b.dataset.a)){
    e.preventDefault();e.stopImmediatePropagation();
    if(b.dataset.a==='!miniOffer'){
      b.outerHTML=btn('临时观战房','!miniTemp',b.dataset.v,'small mini-offer')+btn('云端观战房','!miniCloud',b.dataset.v,'small');
      return;
    }
    const temporary=b.dataset.a==='!miniTemp';
    if(confirm('为「'+net.definition(b.dataset.v).title+'」新开一局，邀请好友旁观和聊天？本轮尚未完成的进度会结束。'+(temporary?'临时房由你主持，请保持网页在前台。':'')))openArcadeRoom(b.dataset.v,temporary).catch(()=>fail('network'));
    return;
  }
  if(!b||b.disabled||!root.contains(b)||(!isOpen()&&!b.dataset.a.startsWith('!')))return;
  e.preventDefault();e.stopImmediatePropagation();if(room?.mode&&b.closest('#hn-body')&&(!b.dataset.a.startsWith('!')||['!rematch','!nextRound','!previous'].includes(b.dataset.a)))return submitShared(b.dataset.a,b.dataset.v);
  handle(b.dataset.a,b.dataset.v);
},true);
document.addEventListener('keydown',e=>{
  if(!isOpen())return;
  if(TableChat.visible)return;
  if(e.code==='Space'&&model?.aim&&room?.seat===0&&!confirming&&!e.target.closest('button,input,textarea')){
    e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)submitShared('arcade','aim');return;
  }
  if(e.key==='Escape'){
    e.stopImmediatePropagation();
    if(!confirming){e.preventDefault();askExit()}
  }else if(e.key==='Enter'&&!e.isComposing&&e.target.id==='hn-answer'){
    e.preventDefault();act('answer');
  }
},true);
window.addEventListener('hashchange',()=>{
  if(isOpen()&&room&&link){
    linkTo('#table='+room.id);
    return;
  }
  handleHash();
});
window.addEventListener('pagehide',()=>{if(link){link.away?.();link.stop();link=null;epoch++}});
window.addEventListener('pageshow',event=>{
  if(event.persisted&&room&&!link&&isOpen())handleHash();
});
handleHash();
})();
