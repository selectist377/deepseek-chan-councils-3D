'use strict';
// 整个游戏只用一张等比画布。CSS 布局按逻辑像素排版，三维渲染和触摸按屏幕像素定位。
window.InnDisplay=(()=>{
  const key='councils.screen.1',root=document.documentElement,body=document.body;
  const scroll=document.getElementById('game-scroll');
  const ratios={'auto':0,'16:9':16/9,'4:3':4/3,'1:1':1,'3:4':3/4,'9:16':9/16};
  let zoom=100,ratio='auto',custom=false,box,breakpoints;
  const valid=r=>typeof r==='string'&&Object.hasOwn(ratios,r);
  const steps=n=>Math.max(75,Math.min(150,Math.round(n/5)*5));
  try{
    const state=JSON.parse(localStorage.getItem(key));
    if(Number.isFinite(state?.zoom))zoom=steps(state.zoom);
    if(valid(state?.ratio))ratio=state.ratio;
  }catch{}
  // 外框缩小时手机布局、横屏菜单也要跟着切换。保留鼠标、触摸、减少动画等原生媒体条件。
  function adapt(width,height){
    if(!breakpoints){
      if(!custom)return;
      const sheet=document.head.querySelector('style')?.sheet;
      breakpoints=Array.from(sheet?.cssRules||[]).filter(r=>r.media&&/(width|height|orientation):/.test(r.media.mediaText))
        .map(rule=>[rule.media,rule.media.mediaText]);
    }
    for(const [media,original] of breakpoints){
      const next=custom?original.replace(/\((min|max)-(width|height):\s*([\d.]+)px\)/gi,(expr,op,side,n)=>{
        const x=side==='width'?width:height;
        return (op==='min'?x>=+n:x<=+n)?'(min-width: 0px)':'(max-width: 0px)';
      }).replace(/\(orientation:\s*(landscape|portrait)\)/gi,(expr,orientation)=>
        ((width>height)===(orientation==='landscape'))?'(min-width: 0px)':'(max-width: 0px)'):original;
      if(media.mediaText!==next)media.mediaText=next;
    }
  }
  function fit(){
    const w=window.innerWidth,h=window.innerHeight;
    if(!w||!h)return;
    const old=custom,y=old?scroll?.scrollTop||0:window.scrollY;
    custom=ratio!=='auto'||zoom!==100;
    const aspect=ratios[ratio]||w/h;
    const width=Math.min(w,h*aspect),height=Math.min(h,w/aspect);
    // 极窄的固定画幅留出最少的排版空间，防止放大后够不到恢复按钮。
    const scale=custom?Math.min(zoom/100,width/320,height/285):1;
    const left=(w-width)/2,top=(h-height)/2;
    const cols=width/scale,rows=height/scale;
    box={width,height,left,top,scale,cols,rows};
    root.classList.toggle('game-framed',custom);
    if(custom){
      Object.assign(body.style,{width:cols+'px',height:rows+'px',left:left+'px',top:top+'px',transform:'scale('+scale+')'});
      for(const k of ['vw','dvw','vh','dvh'])body.style.setProperty('--game-'+k,(k.endsWith('w')?cols:rows)/100+'px');
    }else if(old){
      for(const k of ['width','height','left','top','transform','--game-vw','--game-dvw','--game-vh','--game-dvh'])body.style.removeProperty(k);
    }
    adapt(cols,rows);
    if(old!==custom&&y)scrollTo(0,y);
    updateControls();
  }
  function scrollTo(x,y){
    if(custom&&scroll){scroll.scrollLeft=x;scroll.scrollTop=y}
    else window.scrollTo(x,y);
  }
  const label=()=> (ratio==='auto'?'自适应':ratio)+' · '+zoom+'%';
  function updateControls(){
    const menu=document.getElementById('frame-options');
    if(!menu||!box)return;
    const pct=Math.round(100*box.scale);
    menu.querySelector('output').textContent=zoom+'%';
    const hint=menu.querySelector('.frame-size');
    hint.textContent=Math.round(box.width)+' × '+Math.round(box.height)+' 像素'+(pct<zoom?' · 小屏已适配到 '+pct+'%':'');
    for(const el of menu.querySelectorAll('[data-a="@frameRatio"]'))el.setAttribute('aria-pressed',String(el.dataset.v===ratio));
    for(const el of menu.querySelectorAll('[data-a="@zoomStep"]'))el.disabled=+el.dataset.v>0?zoom>=150||pct<zoom:zoom<=75;
    const slider=menu.querySelector('input');
    slider.value=zoom;
    slider.setAttribute('aria-valuetext',zoom+'%');
    menu.querySelector('.frame-preview i').style.aspectRatio=String(box.width/box.height);
    menu.querySelector('.frame-preview i').style.width=Math.min(100,box.width/box.height*62.5)+'%';
  }
  function change(action,value){
    if(action==='@frameRatio'&&valid(value))ratio=value;
    else if(action==='@zoomStep'&&[5,-5].includes(+value))zoom=steps(zoom+Number(value));
    else if(action==='zoom'&&Number.isFinite(+value))zoom=steps(+value);
    else if(action==='@frameReset'){zoom=100;ratio='auto'}
    else return;
    try{localStorage.setItem(key,JSON.stringify({zoom,ratio}))}catch{}
    window.dispatchEvent(new Event('resize'));
  }
  function menu(){
    show('screenOptions','缩放与画面比例',`<div id="frame-options">
      <div class="frame-line"><div><b>网页缩放</b><output aria-live="polite"></output></div><span class="frame-preview" aria-hidden="true"><i></i></span></div>
      <div class="frame-slider">${btn('−','@zoomStep','-5')}<input type="range" min="75" max="150" step="5" value="${zoom}" aria-label="网页缩放">${btn('＋','@zoomStep','5')}</div>
      <b>画面比例</b><div class="frame-grid">${Object.keys(ratios).map(k=>btn(k==='auto'?'自适应':k,'@frameRatio',k)).join('')}</div>
      <div class="frame-size" aria-live="polite"></div>
      <p>缩放会调整游戏的文字和按钮。固定比例时画面居中，边缘留空，人物和牌面保持原比例。设置自动记在本机。</p>
      <div class="frame-end">${btn('恢复默认','@frameReset')}${btn('完成','@close','','primary')}</div>
      </div>`,'frame-modal');
    const slider=document.querySelector('#frame-options input');
    slider.addEventListener('input',()=>change('zoom',slider.value));
    updateControls();
  }
  window.addEventListener('resize',fit);
  fit();
  return {change,menu,label,scrollTo,get box(){return box},get custom(){return custom}};
})();
