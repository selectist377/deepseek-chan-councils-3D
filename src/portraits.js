/* 七席共用一个播放器。菜单、剧情和牌桌走原生透明 WebP，漫游仅更新镜头前的一张贴图。 */
'use strict';
window.DeepseaPortraits=(()=>{
  const manifest=window.DEEPSEA_PORTRAITS||{};
  const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const mobile=window.matchMedia?.('(pointer: coarse), (max-width: 900px)');
  const network=navigator.connection;
  let reduceMotion=!!reduced?.matches,compact=!!mobile?.matches;
  const stills=new Map(), cache=new Map(), played=new WeakMap();
  let preference='auto', active=null, observed=null, visible=false, pending=false, bytesCached=0;
  // 立绘册里点过「播放动图」就按玩家的意思来，关掉立绘册后恢复原来的设置。
  let allowed=false;
  const calm=()=>preference==='still'||document.body.classList.contains('no-motion')||reduceMotion;
  const thrifty=()=>!!network?.saveData||['2g','slow-2g'].includes(network?.effectiveType);
  const blocked=()=>calm()||thrifty();
  const light=()=>preference==='lite'||!window.DEEPSEA_MEDIA||compact||
    (navigator.deviceMemory||8)<=4||(navigator.hardwareConcurrency||8)<=4||
    network?.effectiveType==='3g';
  const hasURLs=()=>typeof URL.createObjectURL==='function';
  const source=(id,mode)=>manifest[id]?.[mode];

  function embedded(key){
    const text=document.getElementById(key).textContent;
    if(typeof Uint8Array.fromBase64==='function')return new Blob([Uint8Array.fromBase64(text)],{type:'image/webp'});
    const binary=atob(text),data=new Uint8Array(binary.length);
    for(let i=0;i<binary.length;i++)data[i]=binary.charCodeAt(i);
    return new Blob([data],{type:'image/webp'});
  }

  function staticArt(id,mode){
    const key=source(id,mode);
    if(!key||mode==='original')return art(id);
    if(window.DEEPSEA_MEDIA)return key;
    if(!hasURLs())return art(id);
    if(!stills.has(key))stills.set(key,URL.createObjectURL(embedded(key)));
    return stills.get(key);
  }

  // 七张表情共用 768 × 640 的上半身取景。只把脸部写入同一张全身纹理，
  // 避免多一层半身图，也避免给七个人各开一个动画解码器。
  const faceCenters={
    deepseek:[370,218,94],chatgpt:[390,183,81],claude:[383,172,82],
    gemini:[379,220,88],qianwen:[386,196,84],zhipu:[383,207,83],grok:[430,256,98]
  };
  async function expression(id,pose,base){
    if(!base||!faceCenters[id]||!['guess','smile'].includes(pose))return base;
    const frame=new Image();
    frame.src=staticArt(id,pose+'-still');
    await frame.decode();
    const canvas=document.createElement('canvas');
    canvas.width=base.naturalWidth;canvas.height=base.naturalHeight;
    const scale=canvas.width/734;
    const ctx=canvas.getContext('2d');
    const [x,y,size]=faceCenters[id];
    ctx.setTransform(scale,0,0,scale,-17*scale,-32*scale);
    ctx.drawImage(frame,0,0,768,640);
    const mask=ctx.createRadialGradient(x,y,size*.70,x,y,size);
    mask.addColorStop(0,'#fff');mask.addColorStop(1,'rgba(255,255,255,0)');
    ctx.globalCompositeOperation='destination-in';
    ctx.fillStyle=mask;ctx.fillRect(0,0,768,640);
    ctx.resetTransform();
    ctx.globalCompositeOperation='destination-over';
    ctx.drawImage(base,0,0);
    return canvas;
  }

  // 头像缩略图贴边裁切，待机图和半身图各有留白。直接拿头像垫底，正式图一到人物就会缩小下坠。
  // 先把头像画进同样大小的画框，两张图里的人物落在同一处。
  const roughs=new Map(),loaded=new Set(),tickets=new WeakMap();
  const insets={deepseek:[502,899,72],chatgpt:[572,858,92]};
  async function rough(id,mode){
    const full=mode==='poster',key=id+(full?'/poster':'/table');
    if(roughs.has(key))return roughs.get(key);
    const thumb=new Image();
    thumb.src=staticArt(id,'thumb');
    await thumb.decode();
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
    canvas.width=240;canvas.height=full?384:200;
    if(full){
      const [w,h,y]=insets[id]||[510,906,66];
      ctx.scale(240/640,384/1024);ctx.drawImage(thumb,(640-w)/2,y,w,h);
    }else{
      ctx.scale(240/768,200/640);ctx.drawImage(thumb,17,32,734,734*thumb.naturalHeight/thumb.naturalWidth);
    }
    const url=canvas.toDataURL('image/png');
    roughs.set(key,url);
    return url;
  }

  function setImage(img,mode){
    const id=img.dataset.art,target=staticArt(id,mode),ticket={};
    tickets.set(img,ticket);
    img.decoding='async';
    img.onerror=()=>{
      if(img.getAttribute('src')!==target)return;
      img.onerror=null;
      if(target!==art(id))img.src=art(id);
    };
    // 透明立绘只能使用一个图源，不能在背后再铺缩略图。换人或换动作时，正式图没到就用同取景的草图顶上，
    // 旧请求凭票据作废，不会盖掉后选的动作。
    if(window.DEEPSEA_MEDIA&&!loaded.has(target)&&
        (mode==='poster'||img.parentElement?.matches('.gallery,.dialogue-portrait'))){
      const full=new Image();
      full.src=target;
      if(full.complete&&full.naturalWidth)loaded.add(target);
      else{
        const current=()=>tickets.get(img)===ticket;
        full.onload=()=>{loaded.add(target);if(current())img.src=target};
        full.onerror=()=>{if(current())img.src=art(id)};
        if(mode==='original'){if(!img.hasAttribute('src'))img.src=staticArt(id,'thumb')}
        else rough(id,mode).then(url=>{if(current()&&!loaded.has(target))img.src=url}).catch(()=>{});
        return;
      }
    }
    img.src=target;
  }

  function mount(img){
    const id=img.dataset.art;
    if(!manifest[id]){img.src=art(id);return}
    if(img.closest('.facepic,.visit-friends'))return setImage(img,'thumb');
    const holder=img.parentElement;
    if(holder.matches('.dialogue-portrait[data-expression]'))return setImage(img,holder.dataset.expression+'-still');
    if(holder.matches('.figure,.gallery,.dialogue-portrait')){
      return setImage(img,holder.dataset.pose==='original'?'original':
        holder.dataset.pose==='idle'?'poster':'table');
    }
    setImage(img,'stand');
  }

  // 连接常会半途断开。立绘册里的动图最多取四次，十二秒没有新数据就换一条连接。
  async function pull(url,signal,{tries=1,progress,retry}={}){
    let last;
    for(let i=0;i<tries&&!signal.aborted;i++){
      if(i){
        retry?.();
        await new Promise(resolve=>setTimeout(resolve,350*2**i));
        if(signal.aborted)break;
      }
      const once=new AbortController(),quit=()=>once.abort();
      let idle=setTimeout(quit,12000);
      signal.addEventListener('abort',quit,{once:true});
      try{
        const response=await fetch(url,{signal:once.signal,priority:tries>1?'high':'low'});
        if(!response.ok)throw Error('动态立绘加载失败');
        if(!progress||!response.body?.getReader)return await response.blob();
        const total=Number(response.headers.get('content-length'))||0,reader=response.body.getReader(),parts=[];
        for(let got=0;;){
          const {done,value}=await reader.read();
          if(done)return new Blob(parts,{type:'image/webp'});
          clearTimeout(idle);idle=setTimeout(quit,12000);
          parts.push(value);got+=value.length;
          progress(total?Math.min(99,Math.floor(got/total*100)):0);
        }
      }catch(error){last=error}
      finally{clearTimeout(idle);signal.removeEventListener('abort',quit)}
    }
    throw last||Error('已换席');
  }

  // 只保留压缩后的少量最近动作，换席或退出时立刻释放解码器及 GPU 贴图。
  async function getClip(key,signal,options){
    if(cache.has(key)){
      const blob=cache.get(key);
      cache.delete(key);cache.set(key,blob);
      return blob;
    }
    let blob;
    if(window.DEEPSEA_MEDIA){
      blob=await pull(key,signal,options);
      if(!blob.type.startsWith('image/webp'))blob=blob.slice(0,blob.size,'image/webp');
    }else blob=embedded(key);
    if(signal.aborted)throw Error('已换席');
    const cap=(light()?4:12)*1024*1024;
    while(cache.size&&bytesCached+blob.size>cap){
      const oldest=cache.keys().next().value;
      bytesCached-=cache.get(oldest).size;cache.delete(oldest);
    }
    if(blob.size<=cap){cache.set(key,blob);bytesCached+=blob.size}
    return blob;
  }

  // 立绘册画框底部的一行说明。没有动起来时，写清原因并给出下一步。
  function hint(host,text='',button=''){
    const line=host?.matches('.gallery')&&host.querySelector('.cast-state');
    if(!line||line.dataset.text===text)return;
    line.dataset.text=text;line.hidden=!text;
    line.innerHTML=text?`<span>${text}</span>${button?`<button type="button" data-a="@posePlay">${button}</button>`:''}`:'';
  }
  const reason=()=>preference==='still'?'角色动画设成了静态':calm()?'「减少动态效果」已开启':network?.saveData?'省流量模式已开启':'网络较慢';

  // 取图时的进度与重试。只在立绘册里显示，牌桌上的动作失败就安静地留在静态图。
  function fetching(s){
    if(!s.host.matches('.gallery'))return undefined;
    const since=performance.now();
    return {tries:4,
      progress:part=>{if(active===s&&performance.now()-since>240)hint(s.host,'动图载入中'+(part?' '+part+'%':'…'))},
      retry:()=>{if(active===s){galleryStill(s.host);hint(s.host,'连接断了，正在重新载入…')}}};
  }
  function failed(s){
    const host=s.host;
    galleryStill(host);stop();
    hint(host,'动图没有载入成功','再试一次');
  }

  function stop(){
    const s=active;
    if(!s)return;
    active=null;
    clearTimeout(s.timer);
    hint(s.host);
    s.request.abort();
    if(s.img){
      s.img.remove();
      if(s.strip)s.img.width=s.img.height=1;
      else s.img.removeAttribute('src');
      s.host?.removeAttribute('data-playing');
    }
    s.sheet?.removeAttribute('src');
    if(s.url)URL.revokeObjectURL(s.url);
    if(s.decoder&&!s.decoder.closed)s.decoder.close();
    if(s.world)s.paint(null);
  }

  function bind(s,host){
    if(s.host!==host){
      s.host?.removeAttribute('data-playing');
      s.host=host;
    }
    if(s.ready){
      if(s.img.parentElement!==host)host.append(s.img);
      host.dataset.playing=s.action;
    }
  }

  function galleryStill(host){
    if(!host?.matches('.gallery'))return;
    const action=host.dataset.pose,img=host.querySelector('img[data-art]');
    if(img&&['guess','smile'].includes(action)&&img.dataset.still!==action){
      img.dataset.still=action;
      setImage(img,action+'-still');
    }
  }

  // 表情片段只编了一遍，牌桌上播完就收。立绘册是专门来看动图的，改成一直循环。
  async function endless(blob){
    const head=new Uint8Array(await blob.slice(0,44).arrayBuffer());
    if(String.fromCharCode(...head.slice(30,34))!=='ANIM')return blob;
    head[42]=head[43]=0;
    return new Blob([head,blob.slice(44)],{type:'image/webp'});
  }

  // 其余动作取自牌桌特写的帧图，每行四帧。静态档只画最有代表性的一帧。
  const strips={hello:[12,120],love:[12,130],shy:[12,130],angry:[12,130],bravo:[12,130],idea:[12,130],
    nap:[12,210],dance:[12,100],play:[10,110],tomato:[10,140],egg:[10,140],cake:[10,140],glass:[10,140],duck:[10,140]};
  async function showStrip(s){
    try{
      const blob=window.DEEPSEA_MEDIA?await getClip(s.key,s.request.signal,fetching(s)):null;
      if(active!==s)return;
      const sheet=s.sheet=new Image();
      sheet.decoding='async';
      await new Promise((resolve,reject)=>{
        sheet.onload=resolve;sheet.onerror=reject;
        sheet.src=blob?s.url=URL.createObjectURL(blob):s.key;
      });
      await sheet.decode().catch(()=>{});
      if(active!==s||!s.host.isConnected)return;
      const [count,delay]=strips[s.action],canvas=s.img=document.createElement('canvas');
      canvas.className='cast-live';canvas.width=408;canvas.height=340;canvas.setAttribute('aria-hidden','true');
      const ctx=canvas.getContext('2d');
      const draw=i=>{
        ctx.clearRect(0,0,408,340);
        ctx.drawImage(sheet,i%4*408,Math.floor(i/4)*340,408,340,0,0,408,340);
      };
      let frame=s.still?Math.floor(count*.55):0,next=performance.now();
      draw(frame);
      s.ready=true;bind(s,s.host);
      hint(s.host,s.still?reason()+'，先显示静态画面':'',s.still?'播放动图':'');
      if(s.still)return;
      (function step(){
        if(active!==s)return;
        if(document.hidden||!s.host.isConnected)return stop();
        const now=performance.now();
        if(now>=next){
          frame=(frame+1)%count;next=Math.max(next+delay,now+delay*.5);draw(frame);
        }
        s.timer=setTimeout(step,Math.max(16,next-now));
      })();
    }catch(_){if(active===s)failed(s)}
  }

  async function showClip(s){
    if(s.strip)return showStrip(s);
    try{
      const gallery=s.host.matches('.gallery');
      let blob=await getClip(s.key,s.request.signal,fetching(s));
      if(gallery&&s.action!=='idle')blob=await endless(blob);
      if(active!==s)return;
      const img=s.img=new Image();
      img.alt='';img.draggable=false;img.className='cast-live';
      img.decoding='async';img.setAttribute('aria-hidden','true');
      img.src=s.url=URL.createObjectURL(blob);
      await img.decode();
      if(active!==s)return;
      if(!s.host.isConnected||document.hidden||blocked()&&!(gallery&&allowed))return stop();
      s.ready=true;
      bind(s,s.host);
      hint(s.host);
      if(s.table)played.set(s.table,s.cue);
      if(s.action!=='idle'&&!gallery){
        // 两段表情均自行回到原始姿势。到时释放播放资源，不驱动任何游戏事件。
        s.timer=setTimeout(()=>{if(active===s)stop()},s.action==='guess'?2660:2750);
      }
    }catch(_){
      if(active===s){
        // 弱网时保留静态图；同一公开回合不因继续点牌而重复请求坏文件。
        if(s.table)played.set(s.table,s.cue);
        failed(s);
      }
    }
  }

  function watch(host){
    if(host===observed)return;
    observer?.disconnect();
    observed=host;
    visible=false;
    if(host)observer?.observe(host);
  }
  function inView(el){
    const r=el.getBoundingClientRect();
    return r.width>0&&r.height>0&&r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth;
  }

  function refresh(){
    pending=false;
    if(!window.document)return;
    const stage=document.getElementById('stage'),popup=document.getElementById('overlay');
    const modal=popup&&!popup.hidden;
    const holder=modal?popup.querySelector('.gallery,.dialogue-portrait'):
      stage?.querySelector('.figure[data-pose]');
    if(!holder?.matches('.gallery'))allowed=false;
    if(!holder||document.hidden||!hasURLs()){
      watch(null);
      if(active?.world&&(!modal||popup.querySelector('.sofa-story'))&&!document.hidden&&!blocked()&&stage?.classList.contains('world'))return;
      return stop();
    }
    const img=holder.querySelector('img[data-art]'),id=img?.dataset.art;
    const action=holder.dataset.pose;
    const strip=holder.matches('.gallery')&&Object.hasOwn(strips,action);
    const clip=['idle','guess','smile'].includes(action),halt=blocked()&&!allowed;
    holder.toggleAttribute('data-allowed',allowed);
    if(!id||holder.dataset.expression||!strip&&(!clip||halt)){
      watch(null);stop();
      if(id)galleryStill(holder);
      hint(holder,clip?reason()+'，先显示静态画面':'','播放动图');
      return;
    }
    // 这些动作整张帧图一次取完，只有玩家要求减少动态时才停在一帧。
    const still=strip&&calm()&&!allowed;
    const table=holder.closest('.companion')?game:null;
    const cue=holder.dataset.cue||'';
    const variant=light()?'lite':'wide',key=strip?window.InnReactions?.src(id,action,true):source(id,action+'-'+variant);
    if(!key)return stop();
    watch(holder);
    // 扣选手牌会重建界面。相同公开回合沿用当前图片，既不重发请求，也不重新起播。
    if(active&&!active.world&&active.key===key&&active.cue===cue&&active.table===table&&!!active.still===still){
      bind(active,holder);
      return;
    }
    stop();
    if(table&&played.get(table)===cue)return;
    // 在浏览器排版后接收可见性，避免每次点选手牌都同步计算整页尺寸。
    if(observer?!visible:!inView(holder))return;
    const s=active={host:holder,key,action,cue,table,strip,still,request:new AbortController()};
    s.timer=setTimeout(()=>{if(active===s)showClip(s)},holder.matches('.gallery')?20:light()?210:110);
  }
  function sync(){
    if(hasURLs()&&!pending){pending=true;queueMicrotask(refresh)}
  }

  const observer=typeof IntersectionObserver==='function'
    ?new IntersectionObserver(entries=>{
      for(const entry of entries){
        if(entry.target!==observed)continue;
        visible=entry.isIntersecting&&entry.intersectionRatio>0;
        if(!visible&&active?.host===observed)stop();
        if(visible)sync();
      }
    },{threshold:[0,.001]}):null;
  function configure(value){
    if(preference===value)return;
    preference=value;
    if(preference==='still'){cache.clear();bytesCached=0}
    sync();
  }

  function preview(action){
    const holder=document.querySelector('#overlay .gallery');
    if(!holder||!['idle','guess','smile','original'].includes(action)&&!Object.hasOwn(strips,action))return;
    stop();
    holder.dataset.pose=action;
    holder.querySelectorAll('.cast-tabs button,.cast-clips button').forEach(el=>{
      el.setAttribute('aria-pressed',String(el.dataset.v===action));
      if(el.dataset.v===action)el.scrollIntoView?.({block:'nearest',inline:'nearest'});
    });
    const poster=holder.querySelector('img[data-art]');
    delete poster.dataset.still;
    mount(poster);
    sync();
  }
  // 立绘册里的「播放动图」和「再试一次」。
  function replay(){
    const holder=document.querySelector('#overlay .gallery');
    if(!holder)return;
    allowed=blocked();stop();hint(holder);sync();
  }
  // Three.js 的普通图片贴图不会随 WebP 换帧。等玩家停下再解码，始终只留一个待显示帧。
  const unavailable=new WeakSet();
  function stopWorld(){
    if(active?.world)stop();
  }
  async function runWorld(s){
    try{
      const blob=await getClip(s.key,s.request.signal);
      if(active!==s)return;
      const data=await blob.arrayBuffer();
      if(active!==s)return;
      const decoder=s.decoder=new ImageDecoder({data,type:'image/webp',preferAnimation:true});
      await decoder.tracks.ready;
      if(active!==s)return;
      const count=decoder.tracks.selectedTrack.frameCount;
      if(count<2)throw Error('未找到动画帧');
      const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
      let frame=0,late=0;
      async function next(){
        if(active!==s)return;
        try{
          const started=performance.now();
          const {image}=await decoder.decode({frameIndex:frame});
          try{
            if(active!==s)return;
            if(document.hidden||blocked())return stop();
            if(!s.ready){
              canvas.width=image.displayWidth;canvas.height=image.displayHeight;
            }
            ctx.clearRect(0,0,canvas.width,canvas.height);
            ctx.drawImage(image,0,0);
            s.paint(canvas);
            s.ready=true;
          }finally{image.close()}
          frame=(frame+1)%count;
          const cost=performance.now()-started;
          late=cost>80?late+1:0;
          if(late>=3)throw Error('设备解码负担过高');
          if(active===s)s.timer=setTimeout(next,Math.max(16,100-cost));
        }catch(_){if(active===s){unavailable.add(s.world);stop()}}
      }
      await next();
    }catch(_){if(active===s){unavailable.add(s.world);stop()}}
  }
  function world(actor,paint){
    if(!actor||actor.pose||typeof ImageDecoder!=='function'||blocked()||document.hidden||
       preference==='lite'||unavailable.has(actor))return stopWorld();
    if(active&&(!active.world||active.world===actor))return;
    stopWorld();
    const key=source(actor.id,'idle-lite');
    if(!key)return;
    const s=active={world:actor,paint,key,request:new AbortController()};
    s.timer=setTimeout(()=>{if(active===s)runWorld(s)},550);
  }
  // 只在偏好变更时接收新值。避免每次检查播放器状态都向浏览器请求样式计算。
  function listen(query,update){
    const change=event=>{update(event.matches);sync()};
    if(query?.addEventListener)query.addEventListener('change',change);
    else query?.addListener?.(change);
  }
  listen(reduced,value=>{reduceMotion=value});
  listen(mobile,value=>{compact=value});
  network?.addEventListener?.('change',sync);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();else sync()});
  window.addEventListener('pagehide',()=>{stop();cache.clear();bytesCached=0});
  window.addEventListener('pageshow',sync);
  return {mount,sync,strips,configure,preview,replay,staticArt,expression,world,stopWorld,
    get state(){return {mode:blocked()?'still':light()?'lite':'wide',preference,
      action:active?.world?'world':active?.action||'',ready:!!active?.ready,
      actor:active?.world?.id||active?.host?.querySelector('img[data-art]')?.dataset.art||'',
      cachedBytes:bytesCached}}
  };
})();
