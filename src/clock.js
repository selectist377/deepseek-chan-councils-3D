'use strict';
// 壁炉上方的挂钟。时刻只影响天色与画面主题，不参与任何牌局计时。
const InnClock=(()=>{
  const DAY=1440,tau=Math.PI*2;
  const marks={bright:600,warm:1080,night:1320};
  const names={bright:'晨汐',warm:'暖灯',night:'夜色'};
  const wrap=m=>((Math.round(m)%DAY)+DAY)%DAY;
  // 清晨和傍晚用暖灯，白天用晨汐，入夜用夜色。
  const themeAt=m=>{m=wrap(m);return m>=420&&m<990?'bright':m>=300&&m<420||m>=990&&m<1170?'warm':'night'};
  // 三档主题之间按分钟过渡，返回 0（深夜）到 1（白天）。暖灯整点对应 .42。
  const stops=[[0,0],[270,0],[360,.42],[450,1],[960,1],[1050,.42],[1110,.42],[1200,0],[DAY,0]];
  function daylight(m){
    m=wrap(m);
    const i=stops.findIndex(([at])=>at>m),[a,x]=stops[i-1],[b,y]=stops[i];
    return x+(y-x)*(m-a)/(b-a);
  }
  const text=m=>String(Math.floor(wrap(m)/60)).padStart(2,'0')+':'+String(wrap(m)%60).padStart(2,'0');
  function phrase(m){
    const h=wrap(m)/60;
    return h<5?'夜深了，灯油还够':h<7?'天边刚亮，海鸥先醒':h<11?'上午的潮水很清':h<14?'日头正好，适合开窗':h<16.5?'午后，杯子里全是光':
      h<19.5?'晚霞落进酒馆了':h<22?'夜色刚好，牌桌正热':'潮声低下去，话却多起来';
  }
  const real=()=>{const d=new Date();return d.getHours()*60+d.getMinutes()};
  // 保存的主题比时刻更早存在。旧存档按主题给一个对应的钟点，不改变原来的画面。
  function restore(raw,theme){
    const c=raw&&typeof raw==='object'?raw:{},at=Number.isInteger(c.at)&&c.at>=0&&c.at<DAY?c.at:-1;
    const follow=c.follow===true;
    return {follow,at:follow?real():at>=0&&themeAt(at)===theme?at:marks[theme]};
  }
  const angles=m=>({hour:wrap(m)%720/720*tau,minute:wrap(m)%60/60*tau});
  function face(m){
    const {hour,minute}=angles(m),deg=a=>(a/tau*360).toFixed(2);
    const ticks=Array.from({length:60},(_,i)=>`<path d="M0 -97 V${i%5?-93:-87}" transform="rotate(${i*6})" class="${i%5?'':'big'}"/>`).join('');
    const digits=Array.from({length:12},(_,i)=>{
      const a=(i+1)/12*tau;
      return `<text x="${(Math.sin(a)*73).toFixed(1)}" y="${(-Math.cos(a)*73+6).toFixed(1)}">${i+1}</text>`;
    }).join('');
    return `<svg class="clock-face" viewBox="-116 -116 232 232" role="img" aria-label="表盘">
      <circle r="113" class="rim"/><circle r="103" class="plate"/><g class="ticks">${ticks}</g><g class="digits">${digits}</g>
      <g class="hand hour" transform="rotate(${deg(hour)})"><path d="M-5 12 L-3.4 -46 L0 -56 L3.4 -46 L5 12Z"/></g>
      <g class="hand minute" transform="rotate(${deg(minute)})"><path d="M-3.4 16 L-2 -78 L0 -88 L2 -78 L3.4 16Z"/></g>
      <circle r="6.5" class="pin"/></svg>`;
  }
  function panel(c){
    const theme=themeAt(c.at);
    return `<div class="inn-clock" data-sky="${theme}">
      ${face(c.at)}
      <div class="clock-side"><p class="clock-now"><b id="clock-time">${text(c.at)}</b><span id="clock-theme">${names[theme]}</span></p>
      <p id="clock-phrase" role="status">${phrase(c.at)}</p>
      <label class="clock-slide">时刻<input id="clock-range" type="range" min="0" max="1435" step="5" value="${c.at}" aria-valuetext="${text(c.at)}"></label>
      <div class="seg">${btn('− 1 小时','@clockStep','-60')}${btn('+ 1 小时','@clockStep','60')}</div>
      <div class="seg">${Object.entries(marks).map(([k,m])=>btn(names[k]+' '+text(m),'@clockSet',m,theme===k?'on':'')).join('')}</div>
      <label class="clock-follow"><input id="clock-follow" type="checkbox" ${c.follow?'checked':''}> 跟着这台设备的时间走</label>
      <small>按住指针转圈即可拨动。时针一圈十二小时，分针一圈一小时。只换天色，不影响牌局计时。</small></div></div>`;
  }
  // 只改数字与指针，不重建面板，拖动中的指针捕获才不会丢。
  function update(root,c){
    const box=root.querySelector('.inn-clock');if(!box)return;
    const theme=themeAt(c.at),{hour,minute}=angles(c.at);
    box.dataset.sky=theme;
    box.querySelector('.hour').setAttribute('transform',`rotate(${hour/tau*360})`);
    box.querySelector('.minute').setAttribute('transform',`rotate(${minute/tau*360})`);
    box.querySelector('#clock-time').textContent=text(c.at);
    box.querySelector('#clock-theme').textContent=names[theme];
    box.querySelector('#clock-phrase').textContent=phrase(c.at);
    const range=box.querySelector('#clock-range');
    if(document.activeElement!==range||+range.value!==c.at)range.value=c.at;
    range.setAttribute('aria-valuetext',text(c.at));
    box.querySelector('#clock-follow').checked=c.follow;
    for(const b of box.querySelectorAll('[data-a="@clockSet"]'))b.classList.toggle('on',themeAt(+b.dataset.v)===theme);
  }
  function bind(root,read,write){
    const dial=root.querySelector('.clock-face');if(!dial)return;
    let grab=null;
    const at=e=>{
      const r=dial.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
      return Math.atan2(x,-y);
    };
    const apart=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
    dial.addEventListener('pointerdown',e=>{
      if(e.button)return;
      const a=at(e),{hour,minute}=angles(read());
      grab={id:e.pointerId,last:a,exact:read(),turn:apart(a,hour)<apart(a,minute)?720:60};
      dial.setPointerCapture?.(e.pointerId);dial.classList.add('turning');e.preventDefault();
    });
    dial.addEventListener('pointermove',e=>{
      if(!grab||grab.id!==e.pointerId)return;
      const a=at(e),step=Math.atan2(Math.sin(a-grab.last),Math.cos(a-grab.last));
      grab.last=a;grab.exact+=step/tau*grab.turn;
      write(wrap(grab.turn===720?Math.round(grab.exact/5)*5:grab.exact));
    });
    const drop=e=>{if(grab?.id===e.pointerId){grab=null;dial.classList.remove('turning')}};
    dial.addEventListener('pointerup',drop);dial.addEventListener('pointercancel',drop);
  }
  return {marks,names,wrap,themeAt,daylight,text,phrase,real,restore,angles,panel,update,bind};
})();
