'use strict';
// 牌值和花色仍由 pc() 输出。仅在拿到明牌的页面装饰 A、J、Q、K 与两张王。
const CourtArt=(()=>{
  const key='councils.faces.1';
  const aceKey='councils.aces.1';
  let on=true,aces=true;
  try{on=localStorage.getItem(key)!=='plain';aces=localStorage.getItem(aceKey)!=='plain'}catch{}
  const enabled=c=>val(c)===1?aces:on;
  const cards=[
    [10,3,'smile-still','双星使者'], [11,2,'smile-still','日轮守灯人'],[12,0,'table','鲸潮之主'],
    [23,4,'table','折扇信使'],[24,1,'smile-still','白翼执笔人'],[25,5,'smile-still','金纹领主'],
    [36,2,'guess-still','夜巡灯使'],[37,5,'table','缄默裁议官'],[38,3,'guess-still','双曜之主'],
    [49,0,'guess-still','深海领航员'],[50,4,'guess-still','墨影记录官'],[51,1,'guess-still','白羽之主'],
    [52,6,'smile-still','夜航 · 日冕'],[53,6,'guess-still','夜航 · 月蚀'],
    [0,8,'ace-red','玫瑰之约'],[13,8,'ace-light','晴窗折光'],
    [26,7,'ace-night','黑桃执杖人'],[39,7,'ace-moon','月下独奏']
  ];
  const colors=[
    ['#6a1838','#bc3e58','#f49977','#9b143e'],['#7a2636','#c45a47','#f1ae5a','#aa1e38'],
    ['#102749','#203d6e','#5aa5c2','#11233f'],['#0c363e','#105960','#56b8a4','#0a2c38'],
    ['#590f30','#a7244c','#ffb75a','#a61e38'],['#141c3e','#372971','#879ce7','#17223e']
  ];
  // 以矢量轮廓作角标，手机系统不会将花色替换成彩色 emoji。
  const pips=[
    'M0 23C-6 15 -28 3 -26 -11A14 14 0 0 1 0 -16A14 14 0 0 1 26 -11C28 3 6 15 0 23Z',
    'M0 -29Q9 -13 23 0Q9 13 0 29Q-9 13 -23 0Q-9 -13 0 -29Z',
    'M0 -28C-6 -19 -26 -6 -26 6A14 14 0 0 0 -3 15L-10 26H10L3 15A14 14 0 0 0 26 6C26 -6 6 -19 0 -28Z',
    'M-9 -4A14 14 0 1 1 9 -4A14 14 0 1 1 3 16L10 27H-10L-3 16A14 14 0 1 1 -9 -4Z',
    'M0 -28L7 -9L26 -8L11 5L16 25L0 14L-16 25L-11 5L-26 -8L-7 -9Z'
  ];
  const stars='M240 64l3 10 9 3-9 3-3 10-3-10-9-3 9-3ZM33 185l2 8 7 2-7 2-2 9-2-9-7-2 7-2ZM251 244l3 8 7 3-7 3-3 9-3-9-7-3 7-3ZM101 44l3 6 6 2-6 2-3 6-3-6-6-2 6-2Z';
  const sign=[
    'M-26 -5L-10 -8L0 -16L10 -8L26 -5L9 0L0 9L-9 0Z',
    'M0 -21L14 -5L0 13L-14 -5ZM-32 -7L-20 -11L-15 -2ZM32 -7L20 -11L15 -2Z',
    'M-24 -16L-10 -6L0 -21L10 -6L24 -16L18 3H-18ZM-18 6H18V10H-18Z',
    'M0 -24L5 -12L16 -18L13 -6L26 -4L13 1L16 12L5 6L0 17L-5 6L-16 12L-13 1L-26 -4L-13 -6L-16 -18L-5 -12Z',
    'M9 -21A19 19 0 1 0 20 7A18 18 0 0 1 9 -21ZM13 -10L16 -4L22 -3L16 -1L13 5L11 -1L5 -3L11 -4Z'
  ];
  const rays=Array.from({length:48},(_,i)=>{
    const r=i*Math.PI/24,x=Math.cos(r),y=Math.sin(r);
    return `M${Math.round(150+58*x)} ${Math.round(169+58*y)}L${Math.round(150+(i%2?105:123)*x)} ${Math.round(169+(i%2?105:123)*y)}`;
  }).join('');
  function draw(item,small=false){
    const [c,k,pose]=item,[id,label]=cast[k],joker=c>=52,index=joker?4+c-52:Math.floor(c/13);
    const [dark,mid,tint,ink]=colors[index],paper='#fff4da',gold='#f8d38e';
    const src=window.DeepseaPortraits?.staticArt(id,pose)||art(id);
    const size=small?1.22:1;
    const x=[-18,-27,-25,-13,-26,-22,-46][k],y=k===6?33:43;
    const pip=pips[joker?4:index];
    const ace=val(c)===1,sigil=ace?pip:sign[joker?c-49:val(c)-11];
    const rankSize=small?87:72;
    const bg=`<path d="M7 202V95Q64 64 140 20Q216 64 273 95V272Q192 309 140 343Q88 309 7 272Z" fill="${mid}" stroke="${gold}" stroke-width="2"/>
     <circle cx="150" cy="169" r="113" fill="${tint}" opacity=".5"/>
     <circle cx="150" cy="169" r="96" stroke="${gold}" stroke-width="2" fill="none"/>
     ${small?'':`<path d="${rays}" stroke="${paper}" stroke-width="1.5" opacity=".56"/>
     <path d="M25 205Q37 45 140 35Q243 45 255 205M34 205Q53 65 140 46Q227 65 246 205" fill="none" stroke="${gold}" stroke-width="1.7"/>`}`;
    return `<svg class="court-plate" viewBox="0 0 280 400" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <rect x="1" y="1" width="278" height="398" rx="17" fill="${paper}"/>
      <svg x="8" y="8" width="264" height="384" viewBox="0 0 280 400" preserveAspectRatio="none" overflow="hidden">
        <rect width="280" height="400" rx="12" fill="${dark}"/>
        ${bg}
        <path d="${sigil}" transform="translate(142 32)" fill="${gold}" stroke="${dark}" stroke-width="1.5"/>
        ${ace?`<svg x="6" y="15" width="268" height="316" overflow="hidden"><image width="268" height="316" href="${esc(src)}" preserveAspectRatio="xMidYMin slice"/></svg>`:
          `<image x="${x}" y="${y}" width="358" height="299" href="${esc(src)}" preserveAspectRatio="xMidYMid meet"/>`}
        <path d="${stars}" fill="${paper}"/>
        <path d="M0 280 Q70 323 140 322 Q211 323 280 280V400H0Z" fill="${dark}" stroke="${gold}" stroke-width="3"/>
        <path d="M5 270Q80 313 140 310Q200 313 275 270M25 13H220L266 58V314M14 90V343L58 387H237" stroke="${gold}" stroke-width="2" fill="none"/>
        <path d="M219 9H270V60ZM10 339V390H61Z" fill="${gold}"/>
        <path d="${pip}" fill="${mid}" transform="translate(253 26) scale(.4)"/>
        <path d="${pip}" fill="${mid}" transform="translate(27 373) scale(.4)"/>
        <path d="M48 370H179M70 376H157" fill="none" stroke="${gold}" stroke-width="1.6"/>
        <text x="113" y="362" fill="${paper}" font-family="Georgia,serif" font-weight="bold" text-anchor="middle" font-size="${label.length>=7?24:27}" letter-spacing="1">${label.toUpperCase()}</text>
      </svg>
      <path d="M2 14Q2 2 14 2H${small?97:81}V${joker?156:123}L${small?49:41} ${joker?181:147}L2 ${joker?156:123}Z" fill="${paper}" stroke="${gold}" stroke-width="2"/>
      <g fill="${ink}" text-anchor="middle" font-weight="bold">
       ${joker?`<text x="${small?48:42}" y="52" font-size="${small?55:48}">${c===52?'大':'小'}</text><text x="${small?48:42}" y="103" font-size="${small?55:48}">王</text>`:
         `<text x="${small?49:41}" y="${small?72:62}" font-family="Georgia,serif" font-size="${rankSize}">${rank(c)}</text>`}
       <path d="${pip}" transform="translate(${small?49:41} ${joker?135:small?104:100}) scale(${size})"/>
       <path d="M${small?171:201} 400V354L${small?225:240} 319L279 354V400Z" fill="${paper}"/>
       <text x="${small?225:241}" y="388" font-size="${small?61:49}" font-family="Georgia,serif">${val(c)}</text>
      </g>
     </svg>`;
  }
  function mount(root){
    for(const el of root.querySelectorAll('.pc[data-court]')){
      if(el.querySelector('.court-plate'))continue;
      if(!enabled(Number(el.dataset.court))&&!el.closest('.court-shelf'))continue;
      const item=cards.find(c=>c[0]===Number(el.dataset.court));if(!item)continue;
      el.insertAdjacentHTML('beforeend',draw(item,el.classList.contains('mini')));
      const picture=el.querySelector('image');
      picture.addEventListener('error',()=>{el.querySelector('.court-plate')?.remove();el.classList.remove('illustrated')},{once:true});
      el.classList.add('illustrated');
    }
  }
  function toggle(value,ace=false){
    const active=value!=='plain';
    if(ace)aces=active;else on=active;
    try{localStorage.setItem(ace?aceKey:key,active?'court':'plain')}catch{}
    window.dispatchEvent(new Event('inn-card-art'));
    for(const el of document.querySelectorAll('.pc.illustrated')){
      el.querySelector('.court-plate')?.remove();el.classList.remove('illustrated');
    }
    mount(document);
  }
  function album(index){
    if(!Number.isInteger(index)||index<0||index>=cards.length)index=0;
    const [c,k,,name]=cards[index];
    show('court','花牌与 A 牌',`<div class="court-shelf">
      <div class="court-show">${btn('‹','@court',(index+cards.length-1)%cards.length,'court-turn')}${pc(c)}${btn('›','@court',(index+1)%cards.length,'court-turn')}</div>
      <div class="court-label"><strong>${name}</strong><span>${cast[k][1]} · ${face(c)} · ${val(c)} 点</span></div>
      <div class="court-rail">${cards.map(([v,i],n)=>`<button type="button" data-a="@court" data-v="${n}" aria-pressed="${index===n}" aria-label="${face(v)} ${cast[i][1]}">${pc(v,'','',false,true)}</button>`).join('')}</div>
      <div class="row">${btn('高清查看','@inspectArt',c,'small')}${btn(on?'卸下花牌插画':'装配花牌插画','@courtSkin',index,'small')}${btn(aces?'卸下 A 牌插画':'装配 A 牌插画','@aceSkin',index,'small')}</div>
     </div>`,'court-modal');
  }
  return {mount,toggle,album,pips,enabled,get aces(){return aces},design:c=>cards.find(row=>row[0]===c),get on(){return on}};
})();
