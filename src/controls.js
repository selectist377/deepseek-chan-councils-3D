'use strict';
// 位置采用可移动范围的比例，尺寸按未缩放的屏幕像素保存。缩放时只移动控制层。
const InnPad=(()=>{
  const key='councils.pad.1';
  const clamp=(n,a,b)=>Math.min(Math.max(a,n),Math.max(a,b));
  const defaults=()=>({size:124,x:0,y:1});
  let current=defaults(),edit=null,livePad=null,frame=0,release=()=>{},activeWorld=null;
  try{
    const value=JSON.parse(localStorage.getItem(key));
    if(value&&[value.size,value.x,value.y].every(Number.isFinite)){
      current={size:clamp(value.size,88,204),x:clamp(value.x,0,1),y:clamp(value.y,0,1)};
    }
  }catch{}
  const viewport=window.visualViewport;
  function area(p){
    const scale=viewport?.scale||1;
    const box=window.InnDisplay?.box||{left:0,top:0,width:innerWidth,height:innerHeight,scale:1};
    const x=viewport?.offsetLeft||0,y=viewport?.offsetTop||0;
    const originX=Math.max(box.left,x),originY=Math.max(box.top,y);
    const width=Math.round((Math.min(box.left+box.width,x+(viewport?.width||innerWidth))-originX)*scale);
    const height=Math.round((Math.min(box.top+box.height,y+(viewport?.height||innerHeight))-originY)*scale);
    const small=width<760&&height>width;
    const left=width>700?23:14;
    const top=height<500?65:Math.min(182,Math.max(161,height*.27));
    const bottom=small?Math.min(116,height*.2):height<505?14:32;
    const sideSpace=width<540?Math.max(64,width*.20):110;
    const size=Math.round(Math.max(60,Math.min(p.size,height-top-bottom,width-left*2-sideSpace)));
    const dx=Math.max(0,width-size-2*left),dy=Math.max(0,height-top-bottom-size);
    return {box,originX,originY,scale,width,height,dx,dy,left,top,size,px:Math.round(left+dx*p.x),py:Math.round(top+dy*p.y)};
  }
  function adjust(){
    frame=0;
    if(edit){
      const a=area(edit.value);
      const {originX,originY}=a;
      const {dialog,grip}=edit;
      Object.assign(dialog.style,{width:a.width+'px',height:a.height+'px',left:originX+'px',top:originY+'px',transform:'scale('+(1/a.scale)+')'});
      Object.assign(grip.style,{width:a.size+'px',height:a.size+'px',left:a.px+'px',top:a.py+'px'});
      const read=dialog.querySelector('output');
      read.textContent=a.size+' px';
      dialog.querySelector('input').value=edit.value.size;
      const box=dialog.querySelector('.pad-box');
      box.classList.toggle('swap',a.py+a.size/2<a.height/2&&a.height<500);
      if(a.height<500&&a.width>510){
        const right=a.px+a.size/2>a.width/2;
        const w=Math.min(370,Math.max(246,(right?a.px:a.width-a.px-a.size)-20));
        box.style.left=(right?w/2+10:a.width-w/2-10)+'px';box.style.width=w+'px';
      }else{box.style.left='';box.style.width=''}
    }
    if(!livePad?.isConnected)return;
    const a=area(current),zone=livePad.parentElement;
    const {box}=a;
    Object.assign(zone.style,{left:((a.originX-box.left+a.px/a.scale)/box.scale)+'px',top:((a.originY-box.top+a.py/a.scale)/box.scale)+'px',
      transform:'scale('+(1/(a.scale*box.scale))+')',width:a.size+'px',height:a.size+'px'});
    const right=a.px+a.size/2>a.width/2;
    document.body.classList.toggle('pad-right',right);
    document.body.classList.toggle('pad-zoomed',a.scale>1.05);
    const hint=document.getElementById('interact-hint');
    if(hint){
      const collides=a.width<780&&a.px<a.width/2+89&&a.px+a.size>a.width/2-89;
      hint.style.bottom=collides?Math.round((a.height-a.py+8)/box.scale)+'px':'';
    }
  }
  function queue(){if(!frame&&(edit||livePad?.isConnected))frame=requestAnimationFrame(adjust)}
  function bind(world){
    release();
    const pad=livePad=document.getElementById('joystick');
    activeWorld=world;
    if(!pad)return;
    let pointer=null;
    const handle=e=>{
      const box=pad.getBoundingClientRect();
      const x=(e.clientX-box.left-box.width*.5)/(box.width*.33);
      const y=(e.clientY-box.top-box.height*.5)/(box.height*.33);
      const length=Math.hypot(x,y),den=Math.max(1,length);
      world?.move(length<.075?0:x/den,length<.075?0:y/den);
      pad.firstElementChild.style.transform=`translate(${x/den*72}%,${y/den*72}%)`;
    };
    release=()=>{
      if(pointer!==null)world?.move(0,0);
      pointer=null;pad.firstElementChild.style.transform='';pad.classList.remove('active');
    };
    pad.addEventListener('pointerdown',e=>{
      if(pointer!==null||e.button!==0)return;
      pointer=e.pointerId;pad.setPointerCapture?.(pointer);
      pad.classList.add('active');handle(e);e.preventDefault();e.stopPropagation();
    });
    pad.addEventListener('pointermove',e=>{if(e.pointerId===pointer)handle(e)});
    for(const event of ['pointerup','pointercancel','lostpointercapture']){
      pad.addEventListener(event,e=>{if(pointer===e.pointerId)release()});
    }
    adjust();
  }
  function open(){
    if(edit)return;
    release();
    const block=livePad?.isConnected&&document.body.classList.contains('in-world')&&!document.body.classList.contains('open');
    if(block)activeWorld?.setBlocked(true);
    const dialog=document.createElement('dialog');
    dialog.className='pad-editor';dialog.setAttribute('aria-label','摇杆位置与大小');
    dialog.innerHTML=`<div class="pad-box">
      <div class="pad-line"><b>调整摇杆</b><span>拖动圆盘换位置</span><output></output></div>
      <input type="range" aria-label="摇杆直径" min="88" max="204" step="2">
      <div class="pad-line pad-actions"><button data-pad="left">靠左</button><button data-pad="right">靠右</button><button data-pad="reset">重置</button><button data-pad="cancel">取消</button><button data-pad="ok">完成</button></div>
      </div><button type="button" class="pad-grip" aria-label="拖动或用方向键调整位置"><i></i></button>`;
    document.body.append(dialog);document.body.classList.add('adjusting-pad');
    const grip=dialog.querySelector('.pad-grip');
    edit={dialog,grip,value:{...current}};
    let drag=null;
    function close(save=false){
      if(save){
        current=edit.value;
        try{localStorage.setItem(key,JSON.stringify(current))}catch{say('仅本次有效，当前浏览器未开放存储')}
      }
      edit=null;document.body.classList.remove('adjusting-pad');dialog.close?.();dialog.remove();adjust();
      if(block)activeWorld?.setBlocked(false);
    }
    dialog.querySelector('input').addEventListener('input',e=>{edit.value.size=+e.target.value;adjust()});
    dialog.addEventListener('click',e=>{
      const cmd=e.target.closest('[data-pad]')?.dataset.pad;
      if(cmd==='ok'||cmd==='cancel')return close(cmd==='ok');
      if(cmd==='reset')edit.value=defaults();
      if(cmd==='left'||cmd==='right'){edit.value.x=cmd==='left'?0:1;edit.value.y=1}
      adjust();
    });
    dialog.addEventListener('keydown',e=>{
      e.stopPropagation();
      if(e.key==='Escape'){e.preventDefault();close();return}
      if(e.target!==grip||!e.key.startsWith('Arrow'))return;
      e.preventDefault();const v=edit.value;
      v.x=clamp(v.x+.04*((e.key==='ArrowRight')-(e.key==='ArrowLeft')),0,1);
      v.y=clamp(v.y+.05*((e.key==='ArrowDown')-(e.key==='ArrowUp')),0,1);adjust();
    });
    dialog.addEventListener('cancel',e=>{e.preventDefault();close()});
    grip.addEventListener('pointerdown',e=>{
      const b=grip.getBoundingClientRect();
      drag={id:e.pointerId,x:e.clientX-b.left,y:e.clientY-b.top};
      grip.setPointerCapture(e.pointerId);e.preventDefault();
    });
    grip.addEventListener('pointermove',e=>{
      if(!edit||e.pointerId!==drag?.id)return;
      const a=area(edit.value),b=dialog.getBoundingClientRect();
      edit.value.x=clamp(((e.clientX-b.left-drag.x)*a.scale-a.left)/Math.max(1,a.dx),0,1);
      edit.value.y=clamp(((e.clientY-b.top-drag.y)*a.scale-a.top)/Math.max(1,a.dy),0,1);
      adjust();
    });
    grip.addEventListener('lostpointercapture',()=>{drag=null});
    if(dialog.showModal)dialog.showModal();else dialog.open=true;
    adjust();
  }
  window.addEventListener('blur',()=>release());
  document.addEventListener('visibilitychange',()=>{if(document.hidden)release();else queue()});
  window.addEventListener('resize',queue);
  for(const e of ['resize','scroll'])viewport?.addEventListener(e,queue,{passive:true});
  return {bind,open,release:()=>release(),get editing(){return !!edit}};
})();
