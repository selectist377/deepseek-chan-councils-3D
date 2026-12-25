// 语言选项。牌局、存档和联机数据始终是中文，只在显示时换成词典里的译文，
// 所以旧存档可以直接用，中文和英文玩家也能坐同一桌。选中文时这里什么都不做。
(()=>{
  const KEY='councils.lang.1',CJK=/[\u3400-\u9fff]/;
  const HOLE=/\{[^{}]{1,3}\}/;
  const FULL=/[，。、；：！？（）「」『』《》〔〕【】／]/g;
  const marks={'，':', ','。':'. ','、':', ','；':'; ','：':': ','！':'! ','？':'? ','（':' (','）':') ','「':' “','」':'” ','『':' ‘','』':'’ ','《':' “','》':'” ','〔':' [','〕':'] ','【':' [','】':'] ','／':' / '};
  const singular=/(^|[^\d.,\/–:×-]|\s)1 ((?:hand|computer|red|black|shared|new|hidden|number|face|council|temporary|discarded) )?(points|rounds|cards|jokers|hints|seats|people|players|hits|turns|letters|halls|chips|votes|tokens|times|steps|chapters|messages|spectators|guests|friends|stars|lamps|keepsakes|items|scoops|chances|notes|wins|games|minutes|seconds|acts|floors|shields|proposals|others|darts|pairs|tiles|moves|stamps|songs|panels|pages|slots)\b/g;
  const tidy=t=>t.replace(/[ \t\r\n]+/g,' ').trim();
  const count=t=>{let n=0;for(const c of t)if(CJK.test(c))n++;return n};

  // 把一份「中文→译文」词典变成翻译函数。带 {0} 的条目按最长的固定文字建索引。
  function translator(dictionary){
    const exact=new Map(),index=new Map(),memo=new Map(),missing=new Map();
    for(const [zh,en] of Object.entries(dictionary)){
      if(en==null)continue;
      if(!HOLE.test(zh)){exact.set(zh,en);continue}
      const literal=zh.split(HOLE),longest=literal.reduce((a,b)=>count(b)>count(a)?b:a,'');
      const at=[...longest].findIndex(c=>CJK.test(c)),pair=[...longest].slice(at,at+2).join('');
      const order=[...zh.matchAll(/\{([^{}]{1,3})\}/g)].map(m=>m[1]);
      const rule={en,order,size:count(zh),weight:literal.join('').length,source:literal,test:null};
      const anchor=[...pair].length===2&&CJK.test([...pair][1])?pair:[...pair][0];
      (index.get(anchor)||index.set(anchor,[]).get(anchor)).push(rule);
    }
    const pattern=r=>r.test||=new RegExp('^'+r.source.map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('([^]*?)')+'$');
    // 拼出来的英文再顺一遍：空格、单复数、You 后面的动词和句中的大小写。
    const verbs={has:'have',is:'are',was:'were',does:'do',goes:'go',passes:'pass',watches:'watch'};
    const polish=t=>t.replace(/ {2,}/g,' ').replace(/([a-z]{2}[.!?])(?=[A-Z][a-z])/g,'$1 ').replace(/ +([.,;!?)\]”’](?![\d.])|:(?! -?\d))/g,'$1').replace(/([(\[“‘]) +/g,'$1').replace(/([.!?])[.,](?=\s|$)/g,'$1').replace(/^([A-Z]\w+) · \1$/,'$1').replace(/([a-z])\+ ?(\d)/g,'$1 + $2').replace(/\b(Challengers) (play|win|get|take|lose|score|gain)s\b/g,'$1 $2')
      .replace(/\bYou's\b/g,'Your').replace(/\bYou (has|is|was|does|goes|passes|watches|(?:win|get|take|play|lose|hold|keep|act|use|gain|draw|pay|deal|choose|start|need|give|leave|answer|ask|defect|bid|fold|raise|call|score|recover|reveal|spend|pick|sit|judge|guess|swap|add)s)\b/g,(m,v)=>'You '+(verbs[v]||v.slice(0,-1)))
      .replace(/((?:^|[·:.\u3000] ?)(?:You|Seat \d+|[A-Z][A-Za-z]+(?: [Ⅱ-Ⅹ])?)(?:, (?:[Yy]ou|Seat \d+|[A-Z][A-Za-z]+(?: [Ⅱ-Ⅹ])?))+) (win|get|score|take|gain)s\b/g,'$1 $2')
      .replace(/([a-z,] )You(r?)\b/g,'$1you$2').replace(/([a-z\d] )(Red|Black)(?= [a-z])/g,(m,a,b)=>a+b.toLowerCase())
      .replace(singular,(m,a,b='',c)=>a+'1 '+b+(c==='people'?'person':c.replace(/s$/,'')));
    const plain=t=>({text:t.replace(FULL,c=>marks[c]),left:0});
    // 每次返回译文和剩下的汉字数。剩得最少的译法胜出。
    function known(t){
      if(exact.has(t))return {text:exact.get(t),left:0};
      const found=new Set(),chars=[...t];
      for(let i=0;i<chars.length;i++)for(const k of [chars[i],chars[i]+(chars[i+1]||'')])for(const r of index.get(k)||[])found.add(r);
      let best=null;
      for(const r of [...found].sort((a,b)=>b.size-a.size||b.weight-a.weight)){
        const m=pattern(r).exec(t);if(!m)continue;
        let left=0;const filled={};
        for(let i=0;i<r.order.length;i++){
          const s=m[i+1].trim();
          // 句子不会断在分隔号上，空着的位置也尽量换别的句式。
          if(/^[·，、：；／|\/]|[·，、：；／|\/]$/.test(s)){left=1/0;break}
          if(!s)left+=.5;
          // 一个空位吞下好几段，多半是配错了句式，让分段的译法优先。
          if(/[\u3000。；／]|，| [·/] /.test(s))left+=.3;
          if(!CJK.test(s)){filled[r.order[i]]=s&&s.replace(FULL,c=>marks[c]).trim();continue}
          const p=look(s);left+=p.left;filled[r.order[i]]=p.text;
        }
        if(left===1/0)continue;
        // 固定文字太短的句式只有在其余部分都认得时才算数。
        if(left>=1&&(r.size<3||left>r.size*2))continue;
        if(!best||left<best.left)best={text:r.en.replace(/\{([^{}]{1,3})\}/g,(_,k)=>filled[k]??''),left};
        if(!left)break;
      }
      return best;
    }
    const cuts=[/(\n+)/,/(\u3000+)/,/( [·•|\/] |[·／|])/,/([。！？；…]+[」』”）]*)/,/([，：])/,/([、（）「」《》])/,/( )/];
    function joined(t,level){
      // 「词条：整段说明」先按第一个冒号拆，说明部分往往是词典里的一整条。
      const colon=t.indexOf('：');
      if(!level&&colon>0&&colon<24){
        const head=look(t.slice(0,colon).trim()),rest=known(t.slice(colon+1).trim());
        if(rest&&!head.left&&!rest.left)return {text:head.text+': '+rest.text,left:0};
      }
      let least={text:t,left:count(t)};
      for(let n=level;n<cuts.length;n++){
        const bits=t.split(cuts[n]);if(bits.length<3)continue;
        const parts=[];for(let i=0;i<bits.length;i+=2)if(bits[i]||bits[i+1])parts.push([bits[i],bits[i+1]||'']);
        if(parts.length<2&&!parts[0]?.[1])continue;
        // 相邻几段可能本来就是词典里的一整条，从左到右找剩字最少的分法。
        const best=[{text:'',left:0}],span=parts.length>30?3:7;
        for(let i=1;i<=parts.length;i++){
          let pick=null;
          for(let j=Math.max(0,i-span);j<i;j++){
            const one=i-j===1,end=parts[i-1][1],body=parts.slice(j,i).map(p=>p.join('')).join('').slice(0,-end.length||undefined);
            let hit=null;
            if(!CJK.test(body)){if(!one)continue;hit=plain(body+end)}
            else{
              const whole=n>=3&&n<=5&&end?known((body+end).trim()):null,part=body.trim();
              if(whole)hit={text:whole.text+' ',left:whole.left};
              if(!hit||hit.left){
                const inner=known(part),deep=one&&(!inner||inner.left)?joined(part,n+1):null;
                for(const r of [inner,deep])if(r&&(!hit||r.left<hit.left))hit={text:r.text+plain(end).text,left:r.left};
              }
            }
            if(hit&&(!pick||best[j].left+hit.left<pick.left))pick={text:best[j].text+hit.text,left:best[j].left+hit.left};
          }
          best.push(pick);
        }
        const all=best.at(-1);
        if(all&&all.left<least.left)least=all;
        if(!least.left)break;
      }
      return least;
    }
    function look(t){
      if(memo.has(t))return memo.get(t);
      memo.set(t,{text:t,left:count(t)});
      let r=known(t);
      if(!r||r.left){const s=joined(t,0);if(!r||s.left<r.left)r=s}
      memo.set(t,r);return r;
    }
    // whole：玩家写的话只在整句都认得时才译，否则原样留着。
    function translate(raw,whole=false){
      if(typeof raw!=='string'||!CJK.test(raw))return raw;
      if(memo.size>6000)memo.clear();
      const core=tidy(raw),r=look(core);
      if(r.left>=1){if(whole)return raw;missing.set(core,r.text)}
      return /^\s*/.exec(raw)[0]+polish(r.text).trim()+/\s*$/.exec(raw)[0];
    }
    return {translate,missing};
  }
  if(typeof module==='object'&&module.exports){module.exports={translator,CJK,tidy};return}

  const root=document.documentElement,seen=new WeakMap(),labels=new WeakMap();
  const names=['aria-label','title','placeholder','alt','label','data-tip'];
  const picked='['+names.join('],[')+']';
  const inline=/^(B|I|EM|STRONG|SMALL|SPAN|A|SUB|SUP|MARK|KBD|CODE|TIME)$/;
  let lang='zh',engine=null,watcher=null,loading=null,title='';
  try{if(localStorage.getItem(KEY)==='en')lang='en'}catch{}
  const active=()=>lang==='en'&&!!engine;
  const t=(s,whole)=>active()?engine.translate(s,whole):s;
  const own=el=>el?.closest('[data-own],[translate=no],script,style,textarea');
  const edge=/[A-Za-z0-9)”’.,;:!?%]$/,start=/^[A-Za-z0-9(“‘]/;
  function text(node){
    const v=node.data,old=seen.get(node);
    if(old&&old.out===v||!CJK.test(v))return;
    const parent=node.parentElement;if(!parent)return;
    const named=parent.closest('[data-en]');
    if(named){
      const words=named.dataset.en.split('|'),walk=document.createTreeWalker(named,4),list=[];
      while(walk.nextNode())if(walk.currentNode.data.trim())list.push(walk.currentNode);
      list.forEach((n,i)=>{const src=seen.get(n)?.src??n.data,out=words[i]??'';seen.set(n,{src,out});if(n.data!==out)n.data=out});
      return;
    }
    const guard=own(parent);if(guard&&!guard.hasAttribute('data-own'))return;
    let out=t(v,!!guard);if(out===v)return;
    // 中文的行内标签之间不留空格，英文需要补上。
    const before=node.previousSibling,after=node.nextSibling;
    if(before?.nodeType===1&&inline.test(before.nodeName)&&start.test(out)&&(edge.test(before.textContent)||CJK.test(before.textContent.slice(-1))))out=' '+out;
    if(after?.nodeType===1&&inline.test(after.nodeName)&&/[A-Za-z0-9,;:.!?)”’]$/.test(out)&&(start.test(after.textContent)||CJK.test(after.textContent[0]||'')))out+=' ';
    seen.set(node,{src:v,out});node.data=out;
  }
  function attributes(el){
    for(const name of names){
      const v=el.getAttribute(name);if(!v||!CJK.test(v))continue;
      const all=labels.get(el)||{},old=all[name];if(old&&old.out===v)continue;
      const out=t(v,!!own(el));if(out===v)continue;
      all[name]={src:v,out};labels.set(el,all);el.setAttribute(name,out);
    }
  }
  // 立即译完一棵子树。刚写进去就要读回或比对的地方会先调用它。
  function apply(node){
    if(!active()||!node)return node;
    if(node.nodeType===3){text(node);return node}
    if(node.nodeType!==1&&node.nodeType!==9&&node.nodeType!==11)return node;
    if(node.nodeType===1&&node.matches(picked))attributes(node);
    for(const el of node.querySelectorAll(picked))attributes(el);
    const walk=document.createTreeWalker(node,4),list=[];
    while(walk.nextNode())if(CJK.test(walk.currentNode.data))list.push(walk.currentNode);
    list.forEach(text);
    return node;
  }
  // 规则代码需要认原文时用这两个，与当前显示的语言无关。
  function raw(node){
    if(!node)return '';
    if(node.nodeType===3){const r=seen.get(node);return r&&r.out===node.data?r.src:node.data}
    let s='';for(const n of node.childNodes)if(n.nodeType===3||n.nodeType===1)s+=raw(n);
    return s;
  }
  function label(el,name='aria-label'){const v=el.getAttribute(name),r=labels.get(el)?.[name];return r&&r.out===v?r.src:v}

  const brush=globalThis.CanvasRenderingContext2D?.prototype;
  for(const name of ['fillText','strokeText','measureText']){
    const draw=brush?.[name];
    if(draw)brush[name]=function(s,...rest){return draw.call(this,typeof s==='string'?t(s):s,...rest)};
  }
  for(const name of ['confirm','alert']){
    const ask=window[name];
    if(typeof ask==='function')window[name]=s=>ask.call(window,t(s));
  }

  function begin(){
    title||=document.title;
    root.lang='en';document.title='Councils';
    apply(document.body);
    if(watcher||typeof MutationObserver!=='function')return;
    watcher=new MutationObserver(list=>{
      for(const m of list){
        if(m.type==='characterData')text(m.target);
        else if(m.type==='attributes')attributes(m.target);
        else for(const n of m.addedNodes)apply(n);
      }
    });
    watcher.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:names});
  }
  function restore(){
    watcher?.disconnect();watcher=null;
    root.lang='zh-CN';if(title)document.title=title;
    const walk=document.createTreeWalker(document.body,5);
    while(walk.nextNode()){
      const n=walk.currentNode;
      if(n.nodeType===3){const r=seen.get(n);if(r&&r.out===n.data)n.data=r.src;continue}
      const all=labels.get(n);
      if(all)for(const [name,r] of Object.entries(all))if(n.getAttribute(name)===r.out)n.setAttribute(name,r.src);
    }
  }
  // 网页按需下载词典，离线版读取内嵌的那一份。
  function fetchPack(){
    if(engine)return Promise.resolve(true);
    return loading||=new Promise(done=>{
      const take=data=>{if(data)engine=translator(data);loading=null;done(!!data)};
      const inside=document.getElementById('lang-en');
      if(inside)return take(JSON.parse(inside.textContent));
      if(!window.DEEPSEA_LANG)return take(null);
      const s=document.createElement('script');
      s.src=window.DEEPSEA_LANG;s.onload=()=>take(window.DEEPSEA_EN);s.onerror=()=>{s.remove();take(null)};
      document.head.append(s);
    });
  }
  async function set(next){
    next=next==='en'?'en':'zh';
    if(next==='en'&&!await fetchPack())return false;
    const changed=lang!==next;lang=next;
    try{localStorage.setItem(KEY,lang)}catch{}
    if(lang==='en')begin();else if(changed)restore();
    if(changed)window.dispatchEvent(new Event('councils-lang'));
    return true;
  }
  window.DeepseaLang={get lang(){return lang},get ready(){return active()},get missing(){return engine?engine.missing:new Map()},t,set,apply,raw,label};
  // 上次选了英文：词典到了再露出页面，免得先闪一屏中文。最多等四秒。
  if(lang==='en'){
    root.lang='en';root.classList.add('lang-wait');
    const show=()=>root.classList.remove('lang-wait');
    setTimeout(show,4000);
    fetchPack().then(ok=>{if(ok)begin();else{lang='zh';root.lang='zh-CN'}show();if(ok)window.dispatchEvent(new Event('councils-lang'))});
  }
})();
