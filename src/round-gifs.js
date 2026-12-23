'use strict';
// 只读本包里的 GIF。每个席位保留自己的画布，换回合不会销毁动画或重新取图。
window.InnReactions = (() => {
  const manifest=window.INN_REACTIONS||{}, urls=new Map();
  function src(id, pose, detail=false) {
    const key=(detail?window.INN_CLOSEUPS:manifest)?.[id]?.[pose];
    if(!key || window.DEEPSEA_MEDIA)return key || '';
    if(urls.has(key))return urls.get(key);
    const data=document.getElementById(key)?.textContent;
    if(!data)return '';
    const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(data):Uint8Array.from(atob(data),c=>c.charCodeAt(0));
    const url=URL.createObjectURL(new Blob([bytes],{type:detail?'image/webp':'image/gif'}));
    urls.set(key,url);
    return url;
  }
  function canvas(w,h) {
    const el=document.createElement('canvas');
    el.width=w;el.height=h;
    return el;
  }
  async function decodeNative(bytes, put, done) {
    const decoder=new ImageDecoder({type:'image/gif',data:bytes});
    try{
      await decoder.tracks.ready;
      const frames=decoder.tracks.selectedTrack.frameCount;
      for(let i=0;i<frames&&!done();i++){
        const {image}=await decoder.decode({frameIndex:i});
        try{put(image,image.displayWidth,image.displayHeight,image.duration/1000)}
        finally{image.close()}
      }
    }finally{decoder.close()}
  }

  // 旧版移动浏览器不提供 ImageDecoder。按 GIF 的帧边界交给浏览器解码，
  // 再按透明区与处置方式合成；直接 drawImage(动图) 在这些浏览器上只会画出首帧。
  async function decodePortable(bytes,put,done){
    const data=new Uint8Array(bytes);
    const word=i=>data[i]|(data[i+1]<<8);
    const palette=flag=>(flag&128)?3*(2<<(flag&7)):0;
    const w=word(6),h=word(8), start=13+palette(data[10]);
    if(data[0]!==71||data[1]!==73||data[2]!==70||!w||!h||w>512||h>512)throw Error('表情尺寸异常');
    const header=data.slice(0,start), composite=canvas(w,h),ctx=composite.getContext('2d');
    let p=start, control=null,count=0;
    function skip(){
      while(p<data.length && data[p])p+=data[p]+1;
      if(p>=data.length)throw Error('表情数据不完整');
      p++;
    }
    while(p<data.length&&!done()&&count<60){
      const at=p, tag=data[p++];
      if(tag===0x3b)break;
      if(tag===0x21){
        const label=data[p++];
        skip();if(label===0xf9)control=data.slice(at,p);
        continue;
      }
      if(tag!==0x2c)throw Error('表情索引异常');
      const x=word(p),y=word(p+2),fw=word(p+4),fh=word(p+6);
      p+=10+palette(data[p+8]);
      skip();
      const method=control?(control[3]>>2)&7:0;
      const delay=control?(control[4]+control[5]*256)*10:100;
      const prev=method===3?ctx.getImageData(x,y,fw,fh):null;
      const blob=new Blob([header,control||'',data.slice(at,p),new Uint8Array([0x3b])],{type:'image/gif'});
      const im=new Image(),uri=URL.createObjectURL(blob);
      try{
        im.src=uri;await im.decode();
        if(done())return;
        ctx.drawImage(im,0,0);put(composite,w,h,delay);
      }finally{URL.revokeObjectURL(uri)}
      if(method===2)ctx.clearRect(x,y,fw,fh);
      if(prev)ctx.putImageData(prev,x,y);
      control=null;count++;
    }
  }

  function pool(lite, invalidate) {
    const cache=new Map(), queue=[], limit=lite?22*1024*1024:48*1024*1024;
    const controller=new AbortController();
    let bytes=0,busy=0,closed=false,detail=null;
    // 只在特写中加载一份清晰帧图。换人、退回全桌或切换静态档时释放大图。
    function clearDetail(){
      if(!detail)return;
      detail.image.removeAttribute('src');
      if(!window.DEEPSEA_MEDIA&&urls.has(detail.key)){
        URL.revokeObjectURL(urls.get(detail.key));urls.delete(detail.key);
      }
      detail=null;
    }
    function closeup(id,name){
      const key=window.INN_CLOSEUPS?.[id]?.[name];
      if(!key||navigator.connection?.saveData||['slow-2g','2g','3g'].includes(navigator.connection?.effectiveType)){
        clearDetail();return null;
      }
      if(detail?.key!==key){
        clearDetail();
        const image=new Image();
        const item=detail={key,image,ready:false};
        image.decoding='async';image.src=src(id,name,true);
        image.decode().then(()=>{
          if(detail===item&&!closed&&image.naturalWidth===1632){
            item.ready=true;invalidate();
          }
        }).catch(()=>{});
      }
      return detail.ready?detail.image:null;
    }
    function prune() {
      for(const [key,item] of cache){
        if(bytes<=limit)break;
        if(!item.ready||item.refs>0)continue;
        bytes-=item.bytes;cache.delete(key);
        for(const frame of item.frames){frame.el.width=1;frame.el.height=1}
        item.frames.length=0;
      }
    }
    async function start(){
      if(closed||busy>=2||!queue.length)return;
      const item=queue.shift();
      if(!item.refs && !item.warm){cache.delete(item.key);return start()}
      busy++;
      const done=()=>closed || (!item.refs&&!item.warm && queue.length>1);
      const put=(frame,width,height,delay)=>{
        if(closed)return;
        const w=lite?Math.min(192,width):width,h=Math.round(w*height/width);
        const el=canvas(w,h);
        el.getContext('2d').drawImage(frame,0,0,w,h);
        item.duration+=Math.max(50,delay||120);
        item.bytes+=w*h*4;bytes+=w*h*4;
        item.frames.push({el,end:item.duration,index:item.frames.length});
        if(item.frames.length===1)invalidate();
      };
      try {
        // 连接偶尔会半途断开，多取两次再放弃。
        let buffer;
        for(let i=0;!buffer;i++)try{
          const response=await fetch(item.key,{signal:controller.signal,cache:'force-cache'});
          if(!response.ok)throw Error('动图不可用');
          buffer=await response.arrayBuffer();
        }catch(error){
          if(i>1||closed)throw error;
          await new Promise(resolve=>setTimeout(resolve,500*(i+1)));
        }
        if(!done()){
          if(typeof ImageDecoder==='function'){
            try{await decodeNative(buffer,put,done)}
            catch(error){if(!item.frames.length&&!done())await decodePortable(buffer,put,done)}
          }else await decodePortable(buffer,put,done);
        }
      }catch{
        // 保留上一次成功绘制的原画，加载失败不影响出牌。
      }finally{
        busy--;item.ready=true;
        if(!item.refs && (!item.frames.length||done())){cache.delete(item.key);bytes-=item.bytes}
        prune();start();
      }
    }
    function get(id,name,warm=false){
      const key=src(id,name);
      if(!key||closed)return null;
      let item=cache.get(key);
      if(item){
        cache.delete(key);cache.set(key,item);
        if(!warm)item.refs++;
        return item;
      }
      item={key,refs:warm?0:1,frames:[],bytes:0,duration:0,ready:false,warm};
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
        closeupBytes:detail?.ready?detail.image.naturalWidth*detail.image.naturalHeight*4:0}),
      dispose(){
        closed=true;clearDetail();controller.abort();queue.length=0;
        for(const item of cache.values())for(const frame of item.frames){frame.el.width=1;frame.el.height=1}
        cache.clear();bytes=0;
        if(!window.DEEPSEA_MEDIA){
          for(const uri of urls.values())URL.revokeObjectURL(uri);
          urls.clear();
        }
      }};
  }
  return {pool,src};
})();
