'use strict';
const RoomView=(()=>{
  const id=name=>document.getElementById(name);
  const single=mode=>MODES[mode].solo||MODES[mode].max===1;
  const players=(mode,n,humans)=>single(mode)?'':
    `<label class="hn-human"><span>联机真人</span><select id="hn-humans" aria-label="联机真人">${numbers(2,n,humans,' 人')}</select></label>`;
  // 云房服务单独部署。服务端还不认识的玩法先只开临时房，部署后把它从这里去掉。
  const cloudPending=new Set(['pursuit']);
  function methods(mode){
    const wait=cloudPending.has(mode);
    return `<div class="hn-methods">
      ${btn('开临时房','!temporary','','primary hn-create hn-temp')}
      ${btn('开云房','!create','','hn-cloud',wait)}
    </div><small class="hn-method-hint">临时房走加密中转，由房主发牌，请房主保持网页在前台。只邀请信任的朋友。${wait?'云房要等服务端更新后才能开这一桌。':''}</small>`;
  }
  function entry(mode,last){
    const m=MODES[mode],alone=single(mode);
    return `<section class="hn-entry hn-multi" aria-label="好友房间">
      <div><span class="hn-icon" aria-hidden="true"><i>♥</i><i>♠</i></span><div><b>${alone?'观战房间':'好友联机'}</b>
      <small id="hn-seat-info">${alone?'你来玩，朋友旁观、聊天':'按链接顺序入座，房主是 1 号席'}</small></div></div>
      ${methods(mode)}
      ${players(mode,m.seats,2)}
      <small>${alone?'保留单人规则。':m.min!==m.max?'可在下方调整总席数。':'使用下方牌局设置。'}观战需房主同意。入座的玩家、获准观战的朋友都能聊天。</small>
      ${last?btn((last.peer?'返回临时房 · ':'返回上次的房间 · ')+HeartChannel.definition(last.mode||'heart').title,'!resume','','hn-resume'):''}
     </section>`;
  }
  function refresh(){
    const el=id('hn-humans');
    if(!el||!id('config'))return;
    const f=id('config'),n=+(f.elements.n?.value||MODES[chosen].seats);
    const trial=!!f.elements.trial?.checked;
    const people=trial?1:Math.max(2,Math.min(n,+el.value));
    if(el.options.length!==n-1)el.innerHTML=numbers(2,n,Math.max(2,people),' 人');
    el.closest('label').hidden=trial;
    id('hn-seat-info').textContent=trial?'潮汐试炼 · 本人挑战，好友旁观':`${people} 人入座${n>people?'，电脑补 '+(n-people)+' 席':''} · 房主是 1 号席`;
  }
  async function create(mode,config,temporary=false){
    const {n,level,cast,rounds,opt}=config,humans=single(mode)||opt.trial?1:+id('hn-humans').value;
    let book;
    if(mode==='mirror'){
      const {topic,left,right}=opt;
      book={topic:topic||'我愿意试一次新的选择吗？',left:left||'愿意',right:right||'再想一想',pages:{}};
      delete opt.topic;delete opt.left;delete opt.right;
    }
    const s=await HeartChannel.create({mode,n,humans,level,cast,rounds,opt},temporary);
    if(book)s.book=book;
    return s;
  }
  // 使用受限元素呈现共享规则生成的牌桌。移动、分享、存档等外层指令不向服务端模板开放。
  const tags=new Set('section div small h2 h3 h4 strong p b i em span img br details summary button svg path circle textarea label'.split(' '));
  const attributes=new Set('class aria-label aria-pressed aria-hidden alt draggable disabled data-v data-tip data-phase role tabindex rows placeholder maxlength readonly'.split(' '));
  function fragment(html,allow){
    const t=document.createElement('template');
    t.innerHTML=html;
    for(const el of t.content.querySelectorAll('*')){
      const tag=el.localName;
      if(!tags.has(tag)){el.remove();continue}
      for(const {name,value} of Array.from(el.attributes)){
        if(attributes.has(name))continue;
        if(tag==='button'&&name==='data-a'&&/^[a-zA-Z]+$/.test(value))continue;
        if(tag==='button'&&name==='type'&&value==='button')continue;
        if(tag==='details'&&name==='open')continue;
        if(tag==='img'&&name==='data-art'&&cast.some(c=>c[0]===value))continue;
        if(name==='data-court'&&/^[0-5]?\d$/.test(value))continue;
        if(name==='id'&&((tag==='textarea'&&value==='reflection')||(tag==='span'&&value==='clock')))continue;
        if(tag==='i'&&name==='id'&&/^dart-[xy]$/.test(value))continue;
        if(tag==='i'&&name==='hidden')continue;
        if(name==='style'&&/^(--drop:(#[a-f\d]{6}|transparent)|left:[\d.]+%;top:[\d.]+%)$/i.test(value))continue;
        if(name==='style'&&/^width:\s*[\d.]+%;?$/.test(value))continue;
        if(['svg','path','circle'].includes(tag)&&/^(width|height|viewBox|fill|d|stroke|stroke-width|cx|cy|r)$/.test(name)&&/^[\da-z.\- #,]+$/i.test(value)&&!value.toLowerCase().includes('url'))continue;
        el.removeAttribute(name);
      }
      if(tag==='button'&&(!allow||!el.dataset.a))el.disabled=true;
    }
    return t.content;
  }
  function notebook(s,v){
    if(!s.book||s.seat!==0)return;
    const b=s.book,root=id('hn-cards');
    root.querySelector('h2').textContent=b.topic;
    root.querySelectorAll('.score > b').forEach((el,i)=>{
      el.textContent=(i?b.right:b.left)+' · '+el.textContent.split(' · ').at(-1);
    });
    const k=v.match+'.'+v.round,entry=root.querySelector('#reflection');
    if(entry){
      entry.value=b.pages[k]||'';
      entry.addEventListener('input',()=>{b.pages[k]=entry.value;HeartChannel.save(s)});
    }
    const output=root.querySelector('textarea[readonly]');
    if(output)output.value=[b.topic,'红 · '+b.left+' ／ 黑 · '+b.right,...v.notes.map((r,i)=>
      `第 ${i+1} 轮　${r.replace('愿意',()=>b.left).replace('再想一想',()=>b.right)}\n${b.pages[v.match+'.'+(i+1)]||'（未记录）'}`)].join('\n\n');
  }
  function clock(){
    const el=document.querySelector('#hn-cards #clock');
    if(!el)return;
    const n=Math.max(0,Math.ceil((Number(el.dataset.until)-Date.now())/1000));
    el.textContent=Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
  }
  let clockTimer,frame=0,aimTime=0;
  function stop(){clearInterval(clockTimer);clockTimer=null;cancelAnimationFrame(frame);frame=aimTime=0}
  function aim({x,n},watch){
    const lineX=id('dart-x'),lineY=id('dart-y'),start=performance.now();
    if(!lineX||!lineY)return;
    if(x!==null){lineX.style.left=50+x*50+'%';lineY.hidden=watch}
    if(watch){lineX.hidden=x===null;return}
    const line=x===null?lineX:lineY;
    function animate(){
      if(!line.isConnected)return;
      if(!document.hidden&&!TableChat.visible&&!id('hn-confirm')?.open&&!line.closest('[aria-busy=true]')){
        aimTime=Math.round(performance.now()-start);
        line.style[x===null?'left':'top']=50+dartCursor(aimTime,n)*50+'%';
      }
      frame=requestAnimationFrame(animate);
    }
    animate();
  }
  // 只在同一席的连续快照之间更新差异。来自房间的 HTML 先通过 fragment 白名单，
  // 确保在复用按钮时也能撤掉上个回合的动作、选中标记、牌值和临时锁。
  function updateTree(parent,fresh) {
    window.DeepseaLang?.apply(fresh);
    let old=parent.firstChild;
    for(const next of Array.from(fresh.childNodes)){
      if(!old){parent.append(next);continue}
      const after=old.nextSibling;
      const swap=old.nodeType!==next.nodeType||old.nodeName!==next.nodeName||
        old.nodeType===1&&(old.id!==next.id||old.classList[0]!==next.classList[0]||
        old.matches('input,textarea,select,svg')||old.dataset.art!==next.dataset.art);
      if(swap){old.replaceWith(next)}
      else if(old.nodeType===3){
        if(old.data!==next.data)old.data=next.data;
      }else if(old.nodeType===1&&!old.isEqualNode(next)){
        // 相同头像和已加载的花牌插画不会被心跳、确认数和按钮状态打断。
        const art=old.matches('img[data-art][src]');
        const face=old.matches('.pc.illustrated[data-court]')&&old.dataset.court===next.dataset.court&&
          old.getAttribute('aria-label')===next.getAttribute('aria-label')&&old.classList.contains('mini')===next.classList.contains('mini');
        if(face)next.classList.add('illustrated');
        for(const {name} of Array.from(old.attributes)){
          if(name==='open'&&old.matches('details.hy-plans,details.hy-tips,details.pu-log'))continue;
          if(!next.hasAttribute(name)&&!(art&&['src','loading','decoding'].includes(name)))old.removeAttribute(name);
        }
        for(const {name,value} of Array.from(next.attributes))if(old.getAttribute(name)!==value)old.setAttribute(name,value);
        if(!art&&!face)updateTree(old,next);
      }
      old=after;
    }
    while(old){const after=old.nextSibling;old.remove();old=after}
  }
  function updateBox(box,markup,reuse,content=null){
    const t=document.createElement('template');
    t.innerHTML=markup;
    if(content)t.content.querySelector('#hn-cards').append(content);
    if(reuse)updateTree(box,t.content);
    else box.replaceChildren(t.content);
  }
  function draw(s,v,before){
    stop();
    const box=id('hn-body'),watch=HeartChannel.spectator(s);
    const title=id('hn-round');
    title.textContent=`${watch?'观战':s.seat+1+' 号席'} · 第 ${v.round}${v.rounds?' / '+v.rounds:''} 轮`;
    if(Object.hasOwn(INN_GAMES,v.mode))title.textContent=watch?'观战席':'单人挑战';
    const oldPool=box.querySelector('.smallpool')?.scrollTop||0;
    const ready=['result','finish'].includes(v.phase);
    const confirm=ready&&!watch?`<div class="hn-confirm-row">
      ${v.previous?btn('看旋移前','!previous','','small'):''}
      ${btn(v.confirmed?'已确认，等其他席位':v.over?'同规则再来':'确认并继续',v.over?'!rematch':'!nextRound','','primary',v.confirmed)}
      <small>${v.ready} / ${v.humans} 席已确认</small></div>`:'';
    const headline=watch?'观战席':v.phase==='play'?(v.mode==='harmony'||v.mode==='pursuit'&&v.html.includes('data-phase="commit"')?'同时密选':'轮到你了'):v.over?'本局结束':ready?'全席公开':'等待其他席位';
    const board=fragment(v.html,!watch&&(v.phase==='play'||v.mode==='mirror'));
    const markup=`<section class="hn-board stack"><div class="hn-round-label"><b>${headline}</b>
      <small>${v.humans} 位玩家${v.n>v.humans?' · '+(v.n-v.humans)+' 位电脑':''}　/　第 ${v.match} 局</small></div>
      ${v.over?`<div class="panel hn-result"><h2>${esc(v.over.headline)}</h2><p>${esc(v.over.detail)}</p></div>`:''}
      <div id="hn-cards" class="play stack"></div>${confirm}</section>`;
    const reuse=before&&before.match===v.match&&before.mode===v.mode&&!!id('hn-cards');
    updateBox(box,markup,reuse,board);
    if(v.over&&!watch&&v.mode===s.mode)window.DeepseaApp?.creditMode?.(v.mode);
    if(v.mode==='tea'&&!watch)TeaControls.bind(box);
    if(v.aim)aim(v.aim,watch);
    if(Object.hasOwn(INN_GAMES,v.mode)&&v.over&&!watch&&s.credited!==v.match){
      if(DeepseaApp.creditMini(v.mode,v.points)){
        s.credited=v.match;HeartChannel.save(s);
      }
    }
    if(v.mode==='mirror')notebook(s,v);
    if(v.until&&id('clock')){id('clock').dataset.until=v.until;clock();clockTimer=setInterval(clock,1000)}
    mountImages(box);
    const top=!before||before.round!==v.round||before.match!==v.match;
    if(top)(window.InnDisplay||window).scrollTo(0,0);
    else if(oldPool&&box.querySelector('.smallpool'))box.querySelector('.smallpool').scrollTop=oldPool;
  }
  function flip(v){
    const button=document.querySelector('#hn-body [data-a="!previous"]');
    if(!button||!v?.previous)return;
    const old=button.dataset.old==='1';
    id('hn-cards').replaceChildren(fragment(old?v.html:v.previous,false));
    button.dataset.old=old?'0':'1';button.textContent=old?'看旋移前':'返回棋面';mountImages(id('hn-cards'));
  }
  return {methods,entry,refresh,create,draw,flip,stop,updateBox,get elapsed(){return aimTime}};
})();
