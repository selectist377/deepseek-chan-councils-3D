'use strict';
// 合韵乐馆的海风琴。三个八度加一个高音 Do，支持多指、滑奏和电脑键盘。
const InnPiano=(()=>{
  const LOW=48,HIGH=84; // C3–C6
  const steps=['Do','Do♯','Re','Re♯','Mi','Fa','Fa♯','Sol','Sol♯','La','La♯','Si'];
  const dark=n=>[1,3,6,8,10].includes(n%12);
  const label=n=>steps[n%12],octave=n=>Math.floor((n-LOW)/12);
  const pitch=n=>440*2**((n-69)/12);
  const whites=Array.from({length:HIGH-LOW+1},(_,i)=>LOW+i).filter(n=>!dark(n));
  const zones=['低音','中音','高音'];
  // 键位跟着当前音区移动：A 起是白键，W 起是黑键，Z / X 换音区。
  const typing={KeyA:0,KeyW:1,KeyS:2,KeyE:3,KeyD:4,KeyF:5,KeyT:6,KeyG:7,KeyY:8,KeyH:9,KeyU:10,KeyJ:11,KeyK:12,KeyO:13,KeyL:14,KeyP:15};
  // [音高, 拍数]。小星星与欢乐颂的旋律均属公有领域，鲸灯小调为本作自写。
  const row=(text,beat=1)=>text.split(' ').map(t=>{const [n,b]=t.split(':');return [+n,(+b||1)*beat]});
  const tunes=[
    {id:'whale',name:'鲸灯小调',hint:'1　3　5　6　①　5　2　3　1',speed:322,notes:row('60 64 67 69 72 67 62 64 60:2')},
    {id:'star',name:'小星星',hint:'1 1 5 5 6 6 5　4 4 3 3 2 2 1',speed:360,notes:row('60 60 67 67 69 69 67:2 65 65 64 64 62 62 60:2 67 67 65 65 64 64 62:2 67 67 65 65 64 64 62:2 60 60 67 67 69 69 67:2 65 65 64 64 62 62 60:3')},
    {id:'joy',name:'欢乐颂',hint:'3 3 4 5 5 4 3 2　1 1 2 3 3 2 2',speed:330,notes:row('64 64 65 67 67 65 64 62 60 60 62 64 64:1.5 62:.5 62:2 64 64 65 67 67 65 64 62 60 60 62 64 62:1.5 60:.5 60:2')}
  ];
  function board(){
    return `<div class="piano" role="group" aria-label="三个八度的琴键">${whites.map(n=>{
      const sharp=n+1<=HIGH&&dark(n+1)?`<button type="button" class="pk black" data-note="${n+1}" aria-label="${zones[octave(n+1)]} ${label(n+1)}"></button>`:'';
      const zone=zones[Math.min(2,octave(n))]+(n===HIGH?'上方 ':' ');
      return `<span class="pk-slot"><button type="button" class="pk white${n%12===0?' tonic':''}" data-note="${n}" aria-label="${zone+label(n)}"><small>${label(n)}</small><kbd></kbd></button>${sharp}</span>`;
    }).join('')}</div>`;
  }
  function panel(audio){
    return `<article class="hy-instrument">
      <div class="piano-head"><div><small id="piano-tune">${tunes[0].name}</small><h3 id="piano-hint">${tunes[0].hint}</h3></div>
      <div class="seg piano-zones" role="group" aria-label="音区">${zones.map((z,i)=>btn(z,'@pianoZone',i,i===1?'on':'')).join('')}</div></div>
      ${board()}
      <p id="hy-sound" role="status">${audio?'今晚由你领奏。':'音效已关闭，轻点琴键仍会亮起。'}</p>
      <div class="row piano-tunes">${tunes.map((t,i)=>btn('听「'+t.name+'」','@pianoTune',t.id,i?'':'primary')).join('')}</div>
      <p class="piano-tip">按住滑过琴键可以滑奏。电脑键盘用 A 到 L 弹白键，W E T Y U O P 弹黑键，Z 和 X 换音区。</p>
      <div class="row">${btn('去打风华合韵','@setup','harmony')}</div></article>`;
  }
  // voice(频率) 由外层提供，并返回本次是否真的出声。
  function mount(root,voice){
    const deck=root.querySelector('.piano'),status=root.querySelector('#hy-sound');
    if(!deck)return null;
    const keys=new Map([...deck.querySelectorAll('.pk')].map(k=>[+k.dataset.note,k]));
    const held=new Map(),timers=new Set(),lit=new Map();
    let zone=1,live=true;
    const later=(fn,ms)=>{const t=setTimeout(()=>{timers.delete(t);if(live)fn()},ms);timers.add(t)};
    function light(n,on){
      const count=Math.max(0,(lit.get(n)||0)+(on?1:-1));lit.set(n,count);
      keys.get(n)?.classList.toggle('hy-hit',count>0);
    }
    function strike(n,tag=''){
      if(!keys.has(n))return;
      const heard=voice(pitch(n));
      status.textContent=(heard?tag:'音效已关 · ')+zones[Math.min(2,octave(n))]+' '+label(n);
    }
    function tap(n,ms=230,tag=''){strike(n,tag);light(n,true);later(()=>light(n,false),ms)}
    function halt(){for(const t of timers)clearTimeout(t);timers.clear();for(const n of lit.keys()){lit.set(n,0);keys.get(n)?.classList.remove('hy-hit')}}
    function tune(id){
      const t=tunes.find(x=>x.id===id)||tunes[0];halt();
      root.querySelector('#piano-tune').textContent=t.name;root.querySelector('#piano-hint').textContent=t.hint;
      show(1);let wait=0;
      t.notes.forEach(([n,b],i)=>{const ms=b*t.speed;const go=()=>tap(n,Math.max(120,ms-70),t.name+' 第 '+(i+1)+' 音 · ');if(wait)later(go,wait);else go();wait+=ms});
    }
    function show(i){
      zone=Math.max(0,Math.min(2,i));
      const first=keys.get(LOW+zone*12);
      if(first&&deck.scrollWidth>deck.clientWidth+4)deck.scrollLeft=first.parentElement.offsetLeft-deck.firstElementChild.offsetLeft;
      for(const b of root.querySelectorAll('[data-a="@pianoZone"]')){b.classList.toggle('on',+b.dataset.v===zone);b.setAttribute('aria-pressed',String(+b.dataset.v===zone))}
      for(const kbd of deck.querySelectorAll('kbd'))kbd.textContent='';
      for(const [code,step] of Object.entries(typing)){
        const cap=keys.get(LOW+zone*12+step)?.querySelector('kbd');if(cap)cap.textContent=code.slice(3);
      }
    }
    const under=e=>{const k=document.elementFromPoint(e.clientX,e.clientY)?.closest?.('.pk');return k&&deck.contains(k)?+k.dataset.note:null};
    function move(e){
      if(!held.has(e.pointerId))return;
      const n=under(e),old=held.get(e.pointerId);
      if(n===old)return;
      if(old!=null)light(old,false);
      if(n!=null){strike(n);light(n,true)}
      held.set(e.pointerId,n);
    }
    deck.addEventListener('pointerdown',e=>{
      const k=e.target.closest('.pk');if(!k||e.button)return;
      e.preventDefault();k.releasePointerCapture?.(e.pointerId);
      held.set(e.pointerId,+k.dataset.note);strike(+k.dataset.note);light(+k.dataset.note,true);
    });
    const up=e=>{if(!held.has(e.pointerId))return;const n=held.get(e.pointerId);held.delete(e.pointerId);if(n!=null)light(n,false)};
    deck.addEventListener('pointermove',move);
    // 键盘和读屏软件触发的 click 没有对应的 pointerdown，单独发声。
    deck.addEventListener('click',e=>{const k=e.target.closest('.pk');if(k&&e.detail===0)tap(+k.dataset.note)});
    const down=e=>{
      if(!deck.isConnected)return api.dispose();
      if(e.ctrlKey||e.metaKey||e.altKey||e.target.closest?.('input,textarea,select'))return;
      if(e.code==='KeyZ'||e.code==='KeyX'){e.preventDefault();return show(zone+(e.code==='KeyX'?1:-1))}
      if(!Object.hasOwn(typing,e.code))return;
      e.preventDefault();e.stopPropagation();
      if(e.repeat||held.has(e.code))return;
      const n=LOW+zone*12+typing[e.code];if(!keys.has(n))return;
      held.set(e.code,n);strike(n);light(n,true);
    };
    const lift=e=>{if(held.has(e.code)){light(held.get(e.code),false);held.delete(e.code)}};
    document.addEventListener('pointerup',up);document.addEventListener('pointercancel',up);
    document.addEventListener('keydown',down,true);document.addEventListener('keyup',lift);
    const api={tune,show,tap,dispose(){
      live=false;halt();held.clear();
      document.removeEventListener('pointerup',up);document.removeEventListener('pointercancel',up);
      document.removeEventListener('keydown',down,true);document.removeEventListener('keyup',lift);
    }};
    show(1);
    return api;
  }
  return {LOW,HIGH,whites,tunes,typing,pitch,panel,mount};
})();
