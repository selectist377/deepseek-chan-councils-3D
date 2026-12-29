'use strict';
// 表情动画的播放端。底图按角色取一次，动作和特效在本机现画。相同角色共用帧缓存，换回合不必重新取图。
window.InnReactions = (() => {
  const {clips,step,cell,drawing}=InnMoods, [CW,CH]=InnMoods.size;
  const manifest=window.INN_REACTIONS||{}, urls=new Map(), bases=new Map();
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  // 某个表情用到的底图地址。user 是矢量图，没有底图。
  function src(id, name) {
    const key=manifest[id]?.[clips[name]?.[0]];
    if(!key || window.DEEPSEA_MEDIA)return key || '';
    if(urls.has(key))return urls.get(key);
    const data=document.getElementById(key)?.textContent;
    if(!data)return '';
    const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(data):Uint8Array.from(atob(data),c=>c.charCodeAt(0));
    const url=URL.createObjectURL(new Blob([bytes],{type:'image/avif'}));
    urls.set(key,url);
    return url;
  }
  const known=(id,name)=>Object.hasOwn(clips,name)&&(id==='user'||!!src(id,name));
  function canvas(w,h) {
    const el=document.createElement('canvas');
    el.width=w;el.height=h;
    return el;
  }
  async function picture(url) {
    const image=new Image();
    image.decoding='async';
    await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(Error('表情图没有载入'));image.src=url});
    await image.decode?.().catch(()=>{});
    return image;
  }
  // 底图展开后一张约 10 MB，只留最近三张。连接偶尔会半途断开，多取两次再放弃。
  function base(url) {
    if(!url)return Promise.resolve(null);
    let job=bases.get(url);
    if(!job){
      job=(async()=>{
        for(let i=0;;i++)try{return await picture(url)}
        catch(error){if(i>1)throw error;await wait(500*(i+1))}
      })();
      job.catch(()=>{if(bases.get(url)===job)bases.delete(url)});
    }
    bases.delete(url);bases.set(url,job);
    while(bases.size>3)bases.delete(bases.keys().next().value);
    return job;
  }
  // 整段特效一次画好，之后按格取用。
  async function effects(id,name,w,h) {
    const svg=drawing(id,name,w,h);
    if(!svg)return null;
    const layer=canvas(4*w,Math.ceil(clips[name][1]/4)*h);
    layer.getContext('2d').drawImage(await picture('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)),0,0,layer.width,layer.height);
    return layer;
  }
  // 画第 i 帧。招手、打盹、跳舞这些动作连立绘一起动，下沿多垫 14 像素，斜身时不会露出半身图的切口。
  function paint(ctx,name,i,w,h,body,fx,x=0,y=0) {
    ctx.save();
    ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();ctx.translate(x,y);
    if(body){
      const at=cell(name,i),pose=step(name,i);
      ctx.save();ctx.scale(w/240,h/200);
      if(pose){
        ctx.translate((pose.x||0)+120,(pose.y||0)+229);ctx.rotate((pose.deg||0)*Math.PI/180);ctx.translate(-120,-15);
        ctx.scale(1.07,1.07*(pose.sy||1));ctx.translate(-7.85,-200);
      }
      // 压缩后相邻格子会互相渗一点边，取图时让开上沿和两侧，人物位置不变。
      const sx=1.5,sy=2.5;
      ctx.drawImage(body,at%4*CW+sx,(at>>2)*CH+sy,CW-2*sx,CH-sy,sx/CW*240,sy/CH*200,240-2*sx/CW*240,200-sy/CH*200);
      ctx.restore();
    }
    if(fx)ctx.drawImage(fx,i%4*w,(i>>2)*h,w,h,0,0,w,h);
    ctx.restore();
  }
  async function sheet(id,name,w,h) {
    const [body,fx]=await Promise.all([base(src(id,name)),effects(id,name,w,h)]);
    const count=clips[name][1],out=canvas(4*w,Math.ceil(count/4)*h),ctx=out.getContext('2d');
    for(let i=0;i<count;i++)paint(ctx,name,i,w,h,body,fx,i%4*w,(i>>2)*h);
    return out;
  }

  // 菜单里的小图和头顶的贴图共用一个计时器。画布离开页面就停，要求减少动态时只画一帧。
  const lives=new Map();
  let timer=0;
  const calm=()=>document.body.classList.contains('no-motion')||window.DeepseaPortraits?.state.preference==='still'||
    !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  function tick() {
    timer=0;
    const now=performance.now(),quiet=calm();
    for(const [el,item] of lives){
      if(!el.isConnected){lives.delete(el);continue}
      const [,count,delay]=clips[item.name],i=quiet?Math.floor(count*.55):Math.floor((now-item.since)/delay)%count;
      if(i===item.shown)continue;
      item.shown=i;
      const {width:w,height:h}=el,ctx=el.getContext('2d');
      ctx.clearRect(0,0,w,h);ctx.drawImage(item.sheet,i%4*w,(i>>2)*h,w,h,0,0,w,h);
    }
    if(lives.size)timer=setTimeout(tick,document.hidden?600:40);
  }
  async function live(el,id,name) {
    if(!known(id,name))return;
    try{
      const art=await sheet(id,name,el.width,el.height);
      if(!el.isConnected)return;
      lives.set(el,{name,sheet:art,since:performance.now(),shown:-1});
      if(!timer)tick();
    }catch{}
  }
  // 逐个准备，打开菜单时不会一次占满主线程。
  async function animate(root) {
    for(const el of root.querySelectorAll('canvas[data-mood]')){
      if(el.isConnected)await live(el,...el.dataset.mood.split('/'));
    }
  }

  function pool(lite, invalidate) {
    const cache=new Map(), queue=[], limit=lite?22*1024*1024:48*1024*1024;
    let bytes=0,busy=0,closed=false,detail=null;
    // 只在特写中准备一份清晰帧图。换人、退回全桌或切换静态档时释放大图。
    function clearDetail(){
      if(detail?.image)detail.image.width=detail.image.height=1;
      detail=null;
    }
    function closeup(id,name){
      if(!known(id,name)||navigator.connection?.saveData||['slow-2g','2g','3g'].includes(navigator.connection?.effectiveType)){
        clearDetail();return null;
      }
      const key=id+'/'+name;
      if(detail?.key!==key){
        clearDetail();
        const item=detail={key,image:null};
        sheet(id,name,CW,CH).then(image=>{
          if(detail===item&&!closed){item.image=image;invalidate()}
        }).catch(()=>{});
      }
      return detail.image;
    }
    function discard(item){
      for(const frame of item.frames){
        frame.map?.dispose();
        frame.el.width=frame.el.height=1;
      }
      item.frames.length=0;
    }
    function prune() {
      for(const [key,item] of cache){
        if(bytes<=limit)break;
        if(!item.ready||item.refs>0)continue;
        bytes-=item.bytes;cache.delete(key);
        discard(item);
      }
    }
    async function start(){
      if(closed||busy>=2||!queue.length)return;
      const item=queue.shift();
      if(!item.refs && !item.warm){cache.delete(item.key);return start()}
      busy++;
      const done=()=>closed || (!item.refs&&!item.warm && queue.length>1);
      try {
        const {id,name}=item,[pose,count,delay]=clips[name];
        const full=name==='idle'?264:name===pose?240:192,w=lite?Math.min(192,full):full,h=Math.round(w*CH/CW);
        const [body,fx]=await Promise.all([base(src(id,name)),effects(id,name,w,h)]);
        // 把合成让给输入和网络回包，避免多个角色同时入场时占满主线程。
        let slice=performance.now();
        for(let i=0;i<count&&!done();i++){
          const el=canvas(w,h);
          paint(el.getContext('2d'),name,i,w,h,body,fx);
          item.duration+=delay;
          item.bytes+=w*h*4;bytes+=w*h*4;
          item.frames.push({el,end:item.duration,index:i});
          if(!i)invalidate();
          if(i===0||performance.now()-slice>=(lite?2:4)||i%6===5){
            if(window.scheduler?.yield)await window.scheduler.yield();
            else await wait(0);
            slice=performance.now();
          }
        }
      }catch{
        // 保留上一次成功绘制的原画，加载失败不影响出牌。
      }finally{
        busy--;item.ready=true;
        if(!closed&&!item.refs&&(!item.frames.length||done())){
          cache.delete(item.key);bytes-=item.bytes;discard(item);
        }
        prune();start();
      }
    }
    function get(id,name,warm=false){
      if(closed||!known(id,name))return null;
      const key=id+'/'+name;
      let item=cache.get(key);
      if(item){
        cache.delete(key);cache.set(key,item);
        if(!warm)item.refs++;
        return item;
      }
      item={key,id,name,refs:warm?0:1,frames:[],bytes:0,duration:0,ready:false,warm};
      cache.set(key,item);
      if(name==='idle'||warm)queue.push(item);else queue.unshift(item);
      start();
      return item;
    }
    function release(item){if(item){item.refs--;prune()}}
    function frame(item,time){
      if(!item?.frames.length)return null;
      const local=item.ready?time%item.duration:Math.min(time,item.duration-1);
      return item.frames.find(f=>f.end>local);
    }
    return {get,release,frame,closeup,clearDetail,stats:()=>({bytes,active:busy,items:cache.size,queued:queue.length,
        closeupBytes:detail?.image?detail.image.width*detail.image.height*4:0}),
      dispose(){
        closed=true;clearDetail();queue.length=0;bases.clear();
        for(const item of cache.values())discard(item);
        cache.clear();bytes=0;
        if(!window.DEEPSEA_MEDIA){
          for(const uri of urls.values())URL.revokeObjectURL(uri);
          urls.clear();
        }
      }};
  }
  return {pool,src,effects,paint,live,animate};
})();
