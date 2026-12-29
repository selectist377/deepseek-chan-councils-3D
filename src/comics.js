'use strict';
// 漫游集。彩绘版与原有纸偶版共享对白、阅读记录和章节顺序。
window.InnComics=(()=>{
  // 每格：景别、旁白、人物［角色，动作，位置］、台词［角色，文字，位置，样式］、道具、拟声
  const books=[
    {id:'think',title:'已深度思考 37 秒',panels:[
      {bg:'bar',cast:[['qianwen','hello','l'],['deepseek','smile','r']],say:[['qianwen','吃饭了吗？','l']]},
      {bg:'mind',cap:'已深度思考 37 秒',cast:[['deepseek','guess','c']],say:[['deepseek','早上那碗粥算一顿吗？要是她问的是晚饭……','c','think']]},
      {bg:'night',cap:'已深度思考 3 小时',cast:[['deepseek','idea','c']],say:[['deepseek','等等。她是哪天问的？','c','think']],prop:'candle'},
      {bg:'bar',cap:'服务器繁忙，请稍后再试',cast:[['deepseek','bravo','l'],['qianwen','nap','r']],say:[['deepseek','我想起来了。吃过！','l','shout'],['qianwen','……面已经坨了。','r']]}
    ]},
    {id:'right',title:'你说得对',panels:[
      {bg:'table',cast:[['grok','smile','l'],['claude','smile','r']],say:[['grok','这张是红桃。','l'],['claude','你说得对！','r']]},
      {bg:'table',cast:[['grok','guess','l'],['claude','bravo','r']],say:[['grok','骗你的，黑桃。','l'],['claude','对对，是我看岔了。','r']]},
      {bg:'warm',cast:[['grok','guess','l'],['claude','love','r']],say:[['grok','可我拿的是外卖单。','l'],['claude','没错。你还点了两份烤鱼。','r']],prop:'bill'},
      {bg:'speed',cap:'情绪价值给满，议点一分没让',cast:[['grok','angry','l'],['claude','smile','r']],say:[['claude','顺便，我赢了。','r'],['grok','？？？','l','shout']],prop:'cards'}
    ]},
    {id:'catch',title:'稳稳地接住你',panels:[
      {bg:'bar',cast:[['gemini','bravo','l'],['chatgpt','love','r']],say:[['gemini','接着！','l','shout'],['chatgpt','别怕，我会稳稳地接住你。','r']],prop:'egg'},
      {bg:'speed',cast:[['chatgpt','egg','c']],say:[],fx:'啪！'},
      {bg:'warm',cast:[['chatgpt','egg','c']],say:[['chatgpt','从落点来看，我的确接住了。只是参与接球的部位……','c']]},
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
      {bg:'speed',cast:[['grok','bravo','c']],say:[['grok','让开！我这张老显卡还跑得动！','c','shout']],prop:'gpu'},
      {bg:'fire',cast:[['gemini','nap','l'],['deepseek','smile','r']],say:[['gemini','真暖和……谁在跑训练？','l'],['deepseek','嘘。再烤一会儿就收敛了。','r']]},
      {bg:'bar',cap:'全员已读，无人回复',cast:[['grok','nap','l'],['zhipu','idle','c'],['gemini','nap','r']],say:[['zhipu','电费单到了。','c']],prop:'bill'}
    ]},
    {id:'memory',title:'上下文已满',panels:[
      {bg:'table',cast:[['gemini','bravo','c']],say:[['gemini','从第一轮到现在，每张牌我都能给你背出来！','c','shout']],prop:'cards'},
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
  // 彩绘篇的对白单独排版，窄屏无需缩小画面内的字，英文版也能共用画稿。
  const painted=(id,title,requires,rows)=>({id,title,requires,panels:rows.map(([alt,...say])=>({alt,say}))});
  books.push(
    painted('parcel','礼尚往来',[],[
      ['Claude 递来一张系着金丝带的牌。',['claude','路过花店，顺便给你带了点东西。']],
      ['Zhipu 端详着牌上的蝴蝶结。',['zhipu','一张牌，也值得包得这么好看？']],
      ['几轮之后，Zhipu 手里全是金色的蝴蝶结。',['zhipu','……你到底路过了几家花店？']],
      ['Claude 轻轻取走一枚计分筹码。',['claude','就一家。他们说，集齐一手能返一分。']]
    ]),
    painted('honesty','她说的是实话',[],[
      ['Grok 按住桌上的暗牌，冲 DeepSeek 眨了眨眼。',['grok','这回我说实话，红桃 A。']],
      ['DeepSeek 眯起眼睛。',['deepseek','上回你也这么说，翻出来两张王。']],
      ['DeepSeek 笑着换了张牌。',['deepseek','我改扣。你可骗不到我第二次。']],
      ['Grok 果然亮出一张红桃 A。DeepSeek 愣住了。',['grok','瞧，骗你哪还用得着撒谎。']]
    ]),
    painted('copies','压轴的那位',['kimi'],[
      ['Kimi 倚着空桌向对面的椅子招手。',['kimi','今晚这桌，得来几个跟我一样有范儿的。']],
      ['她拨动月镜的旋钮，镜里亮起一圈蓝光。',['kimi','就照着我来。']],
      ['四个 Kimi 围桌而坐，连拿牌的姿势都一样。',['kimi','你们先来，我压轴。']],
      ['四个人同时指向对面，谁也没动那叠牌。',['kimi','……你们怎么连这句也学啊！']]
    ]),
    painted('octo','两位请安',['minimax'],[
      ['MiniMax 在落地镜前提起裙摆。',['minimax','初次见面，承蒙关照。']],
      ['帽子上的小章鱼也弯下了腰。',['minimax','嗯？你也想行个礼？']],
      ['小章鱼从帽檐滑了下来。',['minimax','哎，慢些——']],
      ['她用双手接住小章鱼，它还在认真地鞠躬。',['minimax','好啦，往后咱们轮流鞠躬。']]
    ]),
    painted('fan','自然一点',['kimi','minimax'],[
      ['Kimi 偷调桌上小风扇的档位，MiniMax 在一旁架起相机。',['kimi','拍得随意点，就那种路过，随手一拍。']],
      ['银发迎风扬起，一张牌从她指尖飞出。',['kimi','左边四十五度。对，等我这缕头发飘起来。']],
      ['纸牌满天飞，一张贴在 Kimi 脸上。',['minimax','拍到了。']],
      ['MiniMax 掩嘴轻笑，Kimi 顶着纸牌托腮。',['kimi','删了。……先发我一份。']]
    ]),
    painted('tea','请慢用',['kimi','minimax'],[
      ['MiniMax 给对席斟了一杯红茶。',['minimax','您这手牌握了好久。歇一歇？']],
      ['Kimi 举着扣牌，MiniMax 双手递来茶盏。',['kimi','也行。反正赢你，一只手就够了。']],
      ['Kimi 刚端起杯子，MiniMax 便亮出红桃。',['minimax','那我就不客气了。']],
      ['MiniMax 欠身致意。Kimi 含着一口茶，愣在原地。',['minimax','承让。茶要再添一点吗？'],['kimi','……我另一只手还没准备好。']]
    ])
  );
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
  const art=[...new Set(books.flatMap(b=>b.panels.flatMap(p=>(p.cast||[]).map(c=>c[0]+'-'+c[1]))))].sort();
  const urls=new Map();
  function src(key){
    const at=window.INN_COMICS?.[key];
    if(!at||window.DEEPSEA_MEDIA)return at||'';
    if(!urls.has(at)){
      const raw=document.getElementById(at)?.textContent;if(!raw)return '';
      urls.set(at,URL.createObjectURL(new Blob([Uint8Array.from(atob(raw),c=>c.charCodeAt(0))],{type:'image/avif'})));
    }
    return urls.get(at);
  }
  const where={l:'left',c:'center',r:'right'};
  const scenery={bar:1,warm:1,mind:2,night:2,table:3,fire:4};
  const backdrop=p=>scenery[p.bg]?`<img class="cm-scene" src="${esc(src('page-backdrop-'+scenery[p.bg]))}" width="672" height="448" decoding="async" alt="">`:'';
  const actor=([id,pose,at],n)=>`<img class="cm-who cm-${where[at]}${n>2?' cm-trio':''}" src="${esc(src(id+'-'+pose))}" width="408" height="340" decoding="async" alt="${esc(name(id)+poseNames[pose])}">`;
  function panel(p,i){
    return `<figure class="cm-panel cm-${p.bg}">${backdrop(p)}<span class="cm-no" aria-hidden="true">${i+1}</span>${p.cap?`<figcaption>${esc(p.cap)}</figcaption>`:''}
      <div class="cm-talk">${p.say.map(([id,text,at,kind])=>`<p class="cm-say cm-${where[at]}${kind?' cm-'+kind:''}"><b>${esc(name(id))}</b>${esc(text)}</p>`).join('')}</div>
      <div class="cm-stage">${p.cast.map(c=>actor(c,p.cast.length)).join('')}${p.prop?`<svg class="cm-prop cm-prop-${p.prop}" viewBox="0 0 64 68" aria-hidden="true">${props[p.prop]}</svg>`:''}${p.fx?`<strong class="cm-fx">${esc(p.fx)}</strong>`:''}</div></figure>`;
  }
  const pageKey=(id,i)=>'page-'+id+'-'+(i+1);
  const plates=['backdrop',...books.filter(b=>b.requires).map(b=>b.id)].flatMap(id=>[0,1,2,3].map(i=>pageKey(id,i))).sort();
  const available=i=>!!books[i]&&(!books[i].requires||books[i].requires.every(id=>canChoose(cast.findIndex(c=>c[0]===id))));
  function painting(b,i,cover=false){
    const p=b.panels[i],key=pageKey(b.id,i);
    const alt=p.alt||p.cast.map(([id,pose])=>name(id)+poseNames[pose]).join(' · ');
    const img=`<img class="cm-ink" src="${esc(src(key))}" width="672" height="448" decoding="async" alt="${cover?'':esc(alt)}">`;
    if(cover)return img;
    return `<figure class="cm-panel cm-illustration">
      <div class="cm-print">${img}<span class="cm-number" aria-hidden="true">0${i+1}</span>
      ${p.cap?`<span class="cm-caption">${esc(p.cap)}</span>`:''}</div>
      <figcaption>${p.fx?`<strong class="cm-effect">${esc(p.fx)}</strong>`:''}
      ${p.say.map(([id,text,,kind])=>`<span class="cm-dialog cm-${id} ${kind||''}"><b>${esc(name(id))}</b><span>${esc(text)}</span></span>`).join('')}</figcaption></figure>`;
  }
  function shelf(read,assisted=()=>false){
    const cover=(b,i)=>{
      const title=`<small>第 ${i+1} 话${assisted(b.id)?' · 作弊码':read(b.id)?' · 已读':''}</small>`;
      if(!available(i))return `<button type="button" class="cm-cover cm-sealed" data-a="@room" data-v="apparition">
        <span class="cm-stamp" aria-hidden="true">☾</span><span class="cm-title">${title}<b>去月宫结识来客 ↗</b></span></button>`;
      const lit=window.INN_COMICS?.[pageKey(b.id,0)],p=b.panels[0];
      const art=lit?painting(b,0,true):`${backdrop(p)}<span class="cm-stage">${p.cast.map(c=>actor(c,p.cast.length)).join('')}</span>`;
      return `<button type="button" class="cm-cover cm-${p.bg||'night'}${assisted(b.id)?' assisted':''}" data-a="@comic" data-v="${i}">${art}<span class="cm-title">${title}<b>${esc(b.title)}</b></span></button>`;
    };
    const split=books.findIndex(b=>b.requires?.length);
    return `<div class="cm-section"><h3>打烊以后</h3><span>已读 ${books.filter(b=>read(b.id)).length} / ${books.length} 话</span></div>
      <div class="cm-shelf">${books.slice(0,split).map(cover).join('')}</div>
      <div class="cm-section"><h3>月宫来信</h3>${books.every((_,i)=>available(i))?'':'<span>在暗面月宫与来客交谈，收下她的故事。</span>'}</div>
      <div class="cm-shelf">${books.slice(split).map((b,i)=>cover(b,split+i)).join('')}</div>`;
  }
  function page(i,paper=false){
    if(!available(i))return '';
    const b=books[i],list=books.map((_,j)=>j).filter(available),at=list.indexOf(i);
    const color=!!window.INN_COMICS?.[pageKey(b.id,0)],stage=!!b.panels[0].cast;
    const showPaper=stage&&(!color||paper);
    return `<div class="cm-page${showPaper?'':' cm-color'}">${b.panels.map((p,k)=>showPaper?panel(p,k):painting(b,k)).join('')}</div>
      <div class="row cm-nav">${at>0?btn('← 上一话','@comic',list[at-1]):''}${btn('目录','@comics')}
      ${stage&&color?btn(paper?'彩绘版':'纸偶版',paper?'@comic':'@paperComic',i,'quiet'):''}
      ${at<list.length-1?btn('下一话 →','@comic',list[at+1],'primary'):''}</div>`;
  }
  return {books,props,art,plates,shelf,page,poseNames,available};
})();
