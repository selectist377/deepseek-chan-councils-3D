'use strict';
// 漫游集。四格漫画由现有立绘的单帧、内联小图和可选中的文字拼成，不影响牌局。
window.InnComics=(()=>{
  // 每格：景别、旁白、人物［角色，动作，位置］、台词［角色，文字，位置，样式］、道具、拟声
  const books=[
    {id:'think',title:'已深度思考 37 秒',panels:[
      {bg:'bar',cast:[['qianwen','hello','l'],['deepseek','smile','r']],say:[['qianwen','吃饭了吗？','l']]},
      {bg:'mind',cap:'已深度思考 37 秒',cast:[['deepseek','guess','c']],say:[['deepseek','她问我吃饭了吗。这可能是问候，也可能是考验。等等，我得先定义「饭」……','c','think']]},
      {bg:'night',cap:'已深度思考 3 小时',cast:[['deepseek','idea','c']],say:[['deepseek','不对，让我换个角度重新想一遍。','c','think']],prop:'candle'},
      {bg:'bar',cap:'服务器繁忙，请稍后再试',cast:[['deepseek','bravo','l'],['qianwen','nap','r']],say:[['deepseek','想好了！吃了！','l','shout'],['qianwen','……面已经坨了。','r']]}
    ]},
    {id:'right',title:'你说得对',panels:[
      {bg:'table',cast:[['grok','smile','l'],['claude','smile','r']],say:[['grok','这张是红桃。','l'],['claude','你说得对！','r']]},
      {bg:'table',cast:[['grok','guess','l'],['claude','bravo','r']],say:[['grok','骗你的，是黑桃。','l'],['claude','你说得太对了！感谢指正！','r']]},
      {bg:'warm',cast:[['grok','guess','l'],['claude','love','r']],say:[['grok','其实我手里是张外卖单。','l'],['claude','多么敏锐的观察！这张外卖单的结构也非常清晰。','r']],prop:'bill'},
      {bg:'speed',cap:'情绪价值给满，议点一分没让',cast:[['grok','angry','l'],['claude','smile','r']],say:[['claude','顺便，我赢了。','r'],['grok','？？？','l','shout']],prop:'cards'}
    ]},
    {id:'catch',title:'稳稳地接住你',panels:[
      {bg:'bar',cast:[['gemini','bravo','l'],['chatgpt','love','r']],say:[['gemini','接着！','l','shout'],['chatgpt','别怕，我会稳稳地接住你。','r']],prop:'egg'},
      {bg:'speed',cast:[['chatgpt','egg','c']],say:[],fx:'啪！'},
      {bg:'warm',cast:[['chatgpt','egg','c']],say:[['chatgpt','这不是没接住，而是鸡蛋选择了以更松弛的方式抵达。','c']]},
      {bg:'bar',cast:[['zhipu','angry','l'],['chatgpt','shy','r']],say:[['zhipu','说人话。','l'],['chatgpt','……抹布在哪？','r']]}
    ]},
    {id:'berry',title:'草莓里有几个 r',panels:[
      {bg:'warm',cast:[['qianwen','guess','c']],say:[['qianwen','考考你们，strawberry 里有几个 r？','c']],prop:'berry'},
      {bg:'bar',cast:[['chatgpt','smile','l'],['gemini','bravo','r']],say:[['chatgpt','两个。','l'],['gemini','左眼看见三个，右眼也看见三个！一共六个！','r','shout']]},
      {bg:'mind',cap:'第 14 遍',cast:[['deepseek','guess','c']],say:[['deepseek','s、t、r、a、w……等等，让我重新数一遍。','c','think']]},
      {bg:'table',cap:'题目已被用户删除',cast:[['grok','cake','l'],['qianwen','angry','r']],say:[['grok','嗝。现在零个了。','l'],['qianwen','你把题吃了？','r','shout']]}
    ]},
    {id:'stove',title:'今晚烧什么',panels:[
      {bg:'night',cast:[['claude','shy','l'],['zhipu','idle','r']],say:[['claude','壁炉灭了，好冷。','l'],['zhipu','柴也没了。','r']]},
      {bg:'speed',cast:[['grok','bravo','c']],say:[['grok','我有一张祖传显卡！跑起来比炉子暖和！','c','shout']],prop:'gpu'},
      {bg:'fire',cast:[['gemini','nap','l'],['deepseek','smile','r']],say:[['gemini','真暖和……谁在跑训练？','l'],['deepseek','别问，问就是快收敛了。','r']]},
      {bg:'bar',cap:'全员已读，无人回复',cast:[['grok','nap','l'],['zhipu','idle','c'],['gemini','nap','r']],say:[['zhipu','电费单到了。','c']],prop:'bill'}
    ]},
    {id:'memory',title:'上下文已满',panels:[
      {bg:'table',cast:[['gemini','bravo','c']],say:[['gemini','今晚每一张牌我都记得！从第一轮开始背给你听！','c','shout']],prop:'cards'},
      {bg:'bar',cast:[['claude','smile','l'],['gemini','guess','r']],say:[['claude','那你记得今晚轮到谁洗杯子吗？','l'],['gemini','……','r']]},
      {bg:'warm',cast:[['gemini','hello','c']],say:[['gemini','你好呀！很高兴认识你！有什么可以帮你？','c']]},
      {bg:'bar',cap:'上下文已满，建议新开一桌',cast:[['claude','angry','l'],['grok','hello','r']],say:[['claude','她把自己清空了。','l'],['grok','学会了。你好呀！','r']]}
    ]},
    {id:'letter',title:'在吗',panels:[
      {bg:'table',cap:'风华合韵 · 第一轮密议',cast:[['zhipu','idle','c']],say:[['grok','在吗','r','mail']],prop:'letter'},
      {bg:'table',cap:'三轮以后',cast:[['zhipu','smile','c']],say:[['zhipu','在。','l','mail']]},
      {bg:'bar',cast:[['grok','smile','c']],say:[['grok','没事，就看看你在不在。','r','mail']]},
      {bg:'speed',cap:'有事说事，别只问在吗',cast:[['zhipu','angry','l'],['grok','glass','r']],say:[['zhipu','否决。','l'],['grok','我还没提案呢！','r','shout']]}
    ]},
    {id:'boss',title:'魔王也想下班',panels:[
      {bg:'speed',cap:'永恒追讨 · 第一轮',cast:[['grok','bravo','c']],say:[['grok','今晚我当魔王！我要打八个！','c','shout']]},
      {bg:'fire',cap:'第二轮',cast:[['deepseek','tomato','l'],['claude','egg','c'],['gemini','glass','r']],say:[['grok','群攻！','c','shout']],fx:'轰！'},
      {bg:'night',cap:'第四轮 · 回归',cast:[['chatgpt','hello','l'],['deepseek','hello','r']],say:[['chatgpt','我们回来了。','l'],['deepseek','又是新的一轮呢。','r']]},
      {bg:'bar',cap:'第十二轮',cast:[['grok','nap','c']],say:[['grok','能不能一次打完……我还要赶末班船。','c']],prop:'candle'}
    ]}
  ];
  const props={
    candle:'<path d="M14 58h36l-4 7H18Z" fill="#c78a3c"/><rect x="24" y="30" width="16" height="29" rx="3" fill="#fff3d6"/><path d="M26 34q3 9 0 14" fill="#f0d8a8" stroke="none"/><path d="M32 8q10 11 0 21q-10-10 0-21Z" fill="#ffb13d"/>',
    egg:'<path d="M2 20h14M0 32h12M4 44h12" fill="none"/><path d="M40 12c13 0 19 18 19 29a19 17 0 0 1-38 0c0-11 6-29 19-29Z" fill="#fff6e2"/>',
    berry:'<path d="M32 60C14 50 8 34 14 24q18-10 36 0c6 10 0 26-18 36Z" fill="#ef4b55"/><path d="M12 24l12-3 8-11 8 11 12 3-11 4-9-2-9 2Z" fill="#59a95b"/><path d="M23 35v3M32 32v3M41 35v3M27 45v3M37 45v3" fill="none" stroke="#ffe08a"/>',
    cards:'<rect x="8" y="16" width="26" height="38" rx="4" fill="#fff" transform="rotate(-16 21 35)"/><rect x="19" y="12" width="26" height="38" rx="4" fill="#fff"/><rect x="31" y="16" width="26" height="38" rx="4" fill="#fff" transform="rotate(16 44 35)"/><path d="M32 40c-9-7-9-12-5-13q4-1 5 4q1-5 5-4c4 1 4 6-5 13Z" fill="#ef4b55" stroke="none"/>',
    bill:'<path d="M14 6h36v52l-6-5-6 5-6-5-6 5-6-5-6 5Z" fill="#fff"/><path d="M21 17h22M21 26h22M21 35h12" fill="none"/><path d="M38 34h6M38 40h6" stroke="#ef4b55" fill="none"/>',
    gpu:'<rect x="3" y="16" width="58" height="32" rx="4" fill="#3c4a63"/><path d="M12 48h26v7H12Z" fill="#ffc95e"/><circle cx="19" cy="32" r="11" fill="#1c2638"/><circle cx="45" cy="32" r="11" fill="#1c2638"/><path d="M19 22v20M9 32h20M45 22v20M35 32h20" stroke="#8fe6d6" fill="none"/><path d="M14 12q4-4 0-9M32 12q4-4 0-9M50 12q4-4 0-9" stroke="#ff7b52" fill="none"/>',
    letter:'<rect x="6" y="14" width="52" height="37" rx="4" fill="#fff6e2"/><path d="M7 17l25 20 25-20" fill="none"/><circle cx="32" cy="38" r="6" fill="#ef4b55"/>'
  };
  const poseNames={idle:'安静地看着',smile:'微笑',guess:'思考',love:'比心',bravo:'兴奋',angry:'生气',hello:'打招呼',shy:'尴尬',idea:'灵光一现',nap:'打盹',tomato:'被番茄砸中',egg:'被鸡蛋砸中',cake:'脸上沾着蛋糕',glass:'一脸茫然'};
  const name=id=>cast.find(c=>c[0]===id)?.[1]||id;
  const art=[...new Set(books.flatMap(b=>b.panels.flatMap(p=>p.cast.map(c=>c[0]+'-'+c[1]))))].sort();
  const urls=new Map();
  function src(key){
    const at=window.INN_COMICS?.[key];
    if(!at||window.DEEPSEA_MEDIA)return at||'';
    if(!urls.has(at)){
      const raw=document.getElementById(at)?.textContent;if(!raw)return '';
      urls.set(at,URL.createObjectURL(new Blob([Uint8Array.from(atob(raw),c=>c.charCodeAt(0))],{type:'image/webp'})));
    }
    return urls.get(at);
  }
  const where={l:'left',c:'center',r:'right'};
  const actor=([id,pose,at],n)=>`<img class="cm-who cm-${where[at]}${n>2?' cm-trio':''}" src="${esc(src(id+'-'+pose))}" width="408" height="340" decoding="async" alt="${esc(name(id)+poseNames[pose])}">`;
  function panel(p,i){
    return `<figure class="cm-panel cm-${p.bg}"><span class="cm-no" aria-hidden="true">${i+1}</span>${p.cap?`<figcaption>${esc(p.cap)}</figcaption>`:''}
      <div class="cm-talk">${p.say.map(([id,text,at,kind])=>`<p class="cm-say cm-${where[at]}${kind?' cm-'+kind:''}"><b>${esc(name(id))}</b>${esc(text)}</p>`).join('')}</div>
      <div class="cm-stage">${p.cast.map(c=>actor(c,p.cast.length)).join('')}${p.prop?`<svg class="cm-prop cm-prop-${p.prop}" viewBox="0 0 64 68" aria-hidden="true">${props[p.prop]}</svg>`:''}${p.fx?`<strong class="cm-fx">${esc(p.fx)}</strong>`:''}</div></figure>`;
  }
  function shelf(read){
    return `<p>打烊以后，七位角色在酒馆里的小事。已读 ${books.filter(b=>read(b.id)).length} / ${books.length} 话。</p>
      <div class="cm-shelf">${books.map((b,i)=>{const p=b.panels.at(-1);return `<button type="button" class="cm-cover cm-${p.bg}" data-a="@comic" data-v="${i}"><span class="cm-stage">${p.cast.map(c=>actor(c,p.cast.length)).join('')}</span><span class="cm-title"><small>第 ${i+1} 话${read(b.id)?' · 已读':''}</small><b>${esc(b.title)}</b></span></button>`}).join('')}</div>`;
  }
  function page(i){
    const b=books[i];
    return `<div class="cm-page">${b.panels.map(panel).join('')}</div>
      <div class="row">${i?btn('← 上一话','@comic',i-1):''}${btn('目录','@comics')}${i<books.length-1?btn('下一话 →','@comic',i+1,'primary'):''}</div>`;
  }
  return {books,props,art,shelf,page,poseNames};
})();
