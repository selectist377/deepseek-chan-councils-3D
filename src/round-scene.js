'use strict';
// 场景消费本席已经展示出来的牌面与席次，不持有整副牌，也不调用裁判逻辑。
window.RoundScene = (() => {
  const half=Math.PI/2,tau=2*Math.PI;
  const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
  const lerp=(a,b,k)=>a+(b-a)*k;
  const smooth=t=>t*t*(3-2*t);
  function layout(seats,viewer){
    const local=seats.find(s=>s.seat===viewer), other=seats.filter(s=>s!==local);
    if(local)other.sort((a,b)=>((a.seat-viewer+seats.length)%seats.length)-((b.seat-viewer+seats.length)%seats.length));
    const n=other.length;
    const rx=n===1?2.26:n===2?2.55:n===3?2.89:n===4?3.17:n===5?3.54:n<=9?3.85:(n-1)*.545-.30;
    const rz=n<=2?1.84:n<=4?2:n<=9?2.23:2.44;
    const tall=n===1?2.62:n===2?2.43:n===3?2.28:n===4?2.16:n===5?2.05:n===6?1.84:n===7?1.66:1.52;
    const spread=n<=2?.56:n===3?.772:n===4?.86:n===5?.936:n===6?.981:1;
    const list=other.map((s,i)=>{
      const u=n===1?0:(2*i/(n-1)-1)*spread;
      const edge=Math.abs(u),z=-(rz+.4)*Math.sqrt(Math.max(0,1-u*u));
      return {...s,x:u*(rx+.39),z:z+(n>=7&&edge>.95?.52:0),self:false,
        size:tall*(1-edge**3*.107),anchor:Math.atan2(-u*rx,-z)};
    });
    if(local)list.push({...local,x:-rx*.625,z:rz*.854+.367,self:true,size:1.09,anchor:Math.PI-.43});
    return {list,rx,rz,n,tall};
  }

  function create(frame,session,select,onFail){
    const T=window.THREE;
    if(!T)throw Error('当前浏览器无法使用 3D');
    const mobile=matchMedia('(pointer:coarse), (max-width:900px)').matches;
    const lite=mobile||(navigator.deviceMemory||8)<=4||(navigator.hardwareConcurrency||8)<=4;
    const reduced=matchMedia('(prefers-reduced-motion:reduce)');
    const calm=()=>reduced.matches||document.body.classList.contains('no-motion');
    const still=()=>calm()||window.DeepseaPortraits?.state.mode==='still';
    let stopped=still();
    const canvas=frame.querySelector('canvas'), labels=frame.querySelector('.rt-labels');
    const renderer=new T.WebGLRenderer({canvas,alpha:false,powerPreference:'low-power',
      antialias:!lite||devicePixelRatio<1.4,preserveDrawingBuffer:false,stencil:false});
    renderer.outputColorSpace=T.SRGBColorSpace;
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(34,1,.08,52);
    const {list,rx,rz,n,tall}=layout(session.seats,session.me);
    const def=DeepseaWorld.SCENES[session.room];
    scene.background=new T.Color(def.sea);
    scene.add(new T.HemisphereLight(0xfff7df,0xc49caa,2.03));
    const sun=new T.DirectionalLight(0xffecd6,1.82);sun.position.set(-4,7,4);scene.add(sun);
    const rim=new T.DirectionalLight(0xa5e8ff,.96);rim.position.set(4,2,-3);scene.add(rim);
    let running=true,visible=true,asleep=false,raf=0,lastTime=0,painted=0,dirty=true,elapsed=0;
    let W=0,H=0,quality=1,slow=0,measure=0,pixelRatio=1,adjust=false,settle=0,mode='table',focus=-1,chosen=-1;
    const kit=RoundArt.create(T,scene,session.room,lite);
    const invalidate=()=>{dirty=true};
    const pool=InnReactions.pool(lite,invalidate), atlas=InnCards.atlas(T,invalidate,lite);
    const seats=new Map(), effects=[], props=new Map(), hand=[], middle=[];
    const ray=new T.Raycaster(), pointer=new T.Vector2(), temp=new T.Vector3();
    const headUI=document.createElement('div');
    headUI.className='rt-bubbles';labels.append(headUI);
    kit.buildRoom(rx,rz,list.length);
    const pieces=window.RoundPieces?.create(T,kit,scene,session.mode);
    frame.dataset.heads=String(n);
    scene.add(camera);
    kit.chairs(list.filter(s=>!s.self),Math.min(1,tall*.56));
    const playerChair=kit.chairs(list.filter(s=>s.self),Math.min(1,tall*.56));
    const sleeves=RoundArt.sleeves(kit,camera);
    const glowing=kit.texture('focus',128,128,c=>{
      const g=c.createRadialGradient(64,64,0,64,64,64);
      g.addColorStop(0,'#fff4baf2');g.addColorStop(.48,'#ffe8a390');g.addColorStop(1,'#fbc27400');
      c.fillStyle=g;c.fillRect(0,0,128,128);
    },true);
    glowing.blending=T.AdditiveBlending;
    const arrow=kit.texture('chosen',256,256,c=>{
      c.strokeStyle='#82ffe6';c.lineWidth=7;
      c.shadowColor='#37faf8';c.shadowBlur=12;c.beginPath();c.ellipse(128,128,110,110,0,0,tau);c.stroke();
    },true);
    function card(parent,value,width,thickness=.014) {
      const m=new T.Mesh(atlas.shape(value),atlas.material);
      m.scale.set(width,width*1.416,thickness);
      m.rotation.order='YXZ';m.rotation.x=-half;parent.add(m);
      return m;
    }
    const deckGroup=kit.node(scene,-rx*.58,0,-.18);
    kit.shade(deckGroup,0,.013,0,.84,1.05);
    for(let i=0;i<4;i++){
      const stack=card(deckGroup,-1,.351,i===3?.013:.057);
      stack.position.y=i===3?.198:.043+i*.059;
      stack.rotation.y=-.088+i*.021;
    }

    // 立绘底边坐入软垫，角色抬手时也不露出半身切口。
    const seatDepth=.538;
    function positionPaper(s){
      const h=s.size+seatDepth-.129;
      s.paper.position.y=h*.5-seatDepth;
      s.paper.scale.set((s.size+.193)*1.2,h,1);
    }
    function makeSeat(data){
      const {x,z,size,seat,self,actor,anchor}=data;
      const root=kit.node(scene,x,0,z);
      const actorRoot=kit.node(root);
      const halo=kit.plane(root,glowing,0,size*.67,-.158,size*1.37,size*1.37);
      halo.visible=false;
      const mark=kit.plane(root,arrow,0,-.21,0,1.43,.84,-half);mark.visible=false;
      const label=document.createElement('button');
      label.type='button';label.dataset.rt='seat';label.dataset.seat=seat;label.className='rt-tag';
      label.textContent=data.name;label.title=data.name;
      label.setAttribute('aria-label',data.name+' · 选择互动对象');
      labels.append(label);
      const bubble=document.createElement('span');bubble.className='rt-bubble';bubble.hidden=true;headUI.append(bubble);
      const s={...data,root,actorRoot,halo,mark,label,bubble,pose:'idle',start:0,expiry:0,
        until:0,lift:0,hit:0,throwing:0,playing:0,frame:null,queued:null,texture:null,mode:null};
      if(actor!=='user'){
        const surface=RoundArt.paintCanvas(lite?192:264,lite?160:220,()=>{});
        s.brush=surface.getContext('2d');
        const tex=kit.keep(new T.CanvasTexture(surface));
        tex.colorSpace=T.SRGBColorSpace;tex.generateMipmaps=false;
        tex.minFilter=T.LinearFilter;tex.magFilter=T.LinearFilter;
        const mat=kit.keep(new T.MeshBasicMaterial({map:tex,transparent:true,alphaTest:.17,depthWrite:true}));
        s.paper=kit.plane(actorRoot,mat,0,0,0,1,1);
        positionPaper(s);
        s.texture=tex;
        const cover=new Image();
        cover.src=DeepseaPortraits.staticArt(actor,'table');
        s.cover=cover;
        cover.decode().then(()=>{if(running&&!s.frame)updatePortrait(s,cover)}).catch(()=>{});
      }else{
        s.figure=RoundArt.sailor(kit,actorRoot,seat,self);
        const scale=self?.854:Math.min(1.46,size/1.37);
        actorRoot.scale.setScalar(scale);actorRoot.rotation.y=anchor;
        if(!self)actorRoot.position.y=.051;
      }
      const slot=new T.Group();
      slot.position.set(x*.67,.012,Math.min(-.15,z*.69));slot.rotation.y=anchor;
      // 只按公开规则表现手牌。竞猜没有对手手牌，密封内容不靠数量或牌纹暗示。
      const count=({salon:1,team:2,guess:0,solo:0,mirror:0})[session.mode]??4;
      for(let j=0;j<count;j++){
        const k=j-(count-1)*.5;
        const back=card(slot,-1,.253);
        back.position.set(.088*k,.216+.011*k,-.034*k);
        back.rotation.set(-.35,-k*.06,k*.169,'YXZ');
      }
      s.backs=slot;slot.visible=!self;
      seats.set(seat,s);
      return s;
    }
    function updatePortrait(s,el){
      if(!el||s.frame===el)return;
      // 静态立绘也用于动作尚未就绪的第一帧。
      const {width,height}=s.brush.canvas;
      s.brush.clearRect(0,0,width,height);s.brush.drawImage(el,0,0,width,height);
      s.frame=el;s.texture.needsUpdate=true;dirty=true;
    }
    list.forEach(makeSeat);
    // 这些背面只有固定公共数量。统一实例化，换人或亮牌时才重排。
    const backs=kit.keep(new T.InstancedMesh(atlas.shape(-1),atlas.material,4*list.length));
    backs.frustumCulled=false;scene.add(backs);
    let revealBacks=null;
    function refreshBacks(reveal){
      revealBacks=reveal;
      let index=0;
      if(!reveal)for(const s of seats.values()){
        if(s.self||s.guest)continue;
        s.backs.updateMatrixWorld(true);
        for(const child of s.backs.children)backs.setMatrixAt(index++,child.matrixWorld);
      }
      backs.count=index;backs.visible=index>0;backs.instanceMatrix.needsUpdate=true;
    }
    refreshBacks(false);
    function reseat(info){
      const next=layout(info.seats,info.me);
      for(const data of next.list){
        const {x,z,self,anchor,size,name}=data,s=seats.get(data.seat);
        Object.assign(s,data);
        s.root.position.set(x,0,z);
        s.halo.position.set(0,size*.67,-.158);s.halo.scale.set(size*1.37,size*1.37,1);
        if(s.paper)positionPaper(s);
        else{
          s.actorRoot.scale.setScalar(self?.854:Math.min(1.46,size/1.37));s.figure.setSeat(self);
        }
        s.backs.position.set(x*.67,.012,Math.min(-.15,z*.69));s.backs.rotation.y=anchor;
        s.label.textContent=name;s.label.title=name;
        s.label.setAttribute('aria-label',name+' · 选择互动对象');
      }
      refreshBacks(revealBacks);
      frameCamera('table',-1,true);dirty=true;
    }

    function pose(s,name,ms=1600) {
      if(!s)return;
      s.pose=name;s.start=elapsed;s.expiry=elapsed+ms;
      if(s.figure){
        if(name!=='idle'&&!still()){
          const el=document.createElement('canvas');el.width=212;el.height=177;
          if(!s.sticker){s.sticker=document.createElement('span');s.sticker.className='rt-sticker';headUI.append(s.sticker)}
          s.sticker.replaceChildren(el);s.sticker.hidden=false;InnReactions.live(el,'user',name);
        }
      }
      dirty=true;
    }
    let sharp=null;
    function magnify(s,frame){
      const close=mode==='focus'&&focus===s.seat;
      const hd=close&&frame&&DeepseaPortraits.state.preference!=='lite'?pool.closeup(s.actor,s.pose):null;
      if(close&&!hd&&(stopped||DeepseaPortraits.state.preference==='lite'))pool.clearDetail();
      if(hd&&Math.floor(frame.index/4)*340<hd.height){
        if(!sharp){
          const el=RoundArt.paintCanvas(408,340,()=>{});
          const map=kit.keep(new T.CanvasTexture(el));
          map.colorSpace=T.SRGBColorSpace;map.generateMipmaps=false;
          map.minFilter=T.LinearFilter;map.magFilter=T.LinearFilter;
          sharp={ctx:el.getContext('2d'),map,source:null};
        }
        if(sharp.source!==frame){
          sharp.ctx.clearRect(0,0,408,340);
          sharp.ctx.drawImage(hd,frame.index%4*408,Math.floor(frame.index/4)*340,408,340,0,0,408,340);
          sharp.source=frame;sharp.map.needsUpdate=true;dirty=true;
        }
        s.paper.material.map=sharp.map;
      }else{
        // 同一段动画的每帧只上传一次。多席同角色共享显存，随帧缓存一起回收。
        if(frame&&!frame.map){
          const tex=frame.map=new T.CanvasTexture(frame.el);
          tex.colorSpace=T.SRGBColorSpace;tex.generateMipmaps=false;
          tex.minFilter=T.LinearFilter;tex.magFilter=T.LinearFilter;
        }
        const map=frame?.map||s.texture;
        if(s.paper.material.map!==map){s.paper.material.map=map;dirty=true}
      }
    }
    function portraitTick(s){
      const key=stopped?'still':s.pose;
      if(s.mode!==key){
        pool.release(s.anim);s.anim=null;
        s.mode=key;
        if(key==='still'){
          if(s.cover.complete&&s.cover.naturalWidth)updatePortrait(s,s.cover);
        }else{
          s.anim=pool.get(s.actor,key);s.since=0;
        }
      }
      if(!s.anim){magnify(s,null);return}
      if(!s.since&&s.anim.frames.length){
        s.since=elapsed||1;
        if(key!=='idle')s.expiry=Math.max(s.expiry,elapsed+990);
      }
      // 每个人从不同的表演帧起步，但在同一时刻换帧。七人待机只需一次整桌重绘。
      const tick=key==='idle'?elapsed+750*s.seat:Math.max(0,elapsed-s.since);
      const frame=pool.frame(s.anim,tick);
      magnify(s,frame);
    }
    function say(s,text,time=2050){
      if(!s||!text)return;
      s.bubble.textContent=text;s.bubble.hidden=false;s.until=elapsed+time;
      window.DeepseaLang?.apply(s.bubble);s.tall=s.bubble.offsetHeight;s.half=Math.max(68,s.bubble.offsetWidth/2+4);
      s.bubble.classList.remove('rt-pop');if(!calm())s.bubble.classList.add('rt-pop');
      dirty=true;
    }

    function fill(arr,values,isHand){
      const count=values.length;
      while(arr.length<count){
        const mesh=card(scene,-1,.37);
        const shadow=kit.shade(scene,0,.013,0,.69,.85);
        arr.push({mesh,shadow,index:arr.length});
      }
      for(const entry of arr){
        const {mesh,shadow,index:i}=entry,v=values[i];
        entry.occupied=!!v;
        mesh.visible=shadow.visible=!!v&&(!isHand||mode!=='board');
        entry.source=v?.button||null;
        if(!v){mesh.geometry=atlas.shape(-1);continue}
        mesh.geometry=atlas.shape(v.value);
        const offset=i-(count-1)/2, span=rx*(isHand?1.03:.88);
        const w=Math.min(isHand?.483:.43,span/Math.max(1,count)*.88);
        const x=offset*w*1.121+(isHand?rx*.139:0),a=isHand?-offset*.047:0;
        const z=isHand?rz*(session.mode==='orbit'?.556:.512)+Math.abs(x)*.038:-rz*.263;
        mesh.scale.set(w,w*1.416,.014);
        mesh.rotation.set(isHand?-.982:-half,a,0,'YXZ');
        mesh.position.set(x,(isHand?w*.397+.022:.021)+(v.selected?.143:0),z-(v.selected?.09:0));
        shadow.position.set(x,.014,z);shadow.scale.set(w*1.44,w*1.79,1);
      }
    }
    function showCards(view){
      pieces?.update(view);
      fill(hand,view.hand,true);fill(middle,view.middle,false);
      for(const seat of seats.values()){
        seat.active=view.turn===seat.seat;
        seat.label.classList.toggle('on',seat.active);
        seat.halo.visible=seat.active;
      }
      if(revealBacks!==!!view.reveal)refreshBacks(!!view.reveal);
      dirty=true;
    }
    function setTarget(index){
      chosen=index;
      for(const s of seats.values()){
        const on=s.seat===index;
        s.label.setAttribute('aria-pressed',String(on));
        s.mark.visible=on;
      }
      dirty=true;
    }
    // 所有视角都从同一张桌子投影，取景由最边缘的席位与最高的人物决定。
    function viewFor(which,target){
      if(which==='board'){
        const aspect=Math.max(.5,W/H);
        return {y:5.12,z:1.09,aimX:0,aimY:0,aimZ:-.234,fov:Math.atan(.21/Math.min(1,aspect))*360/Math.PI};
      }
      const near=which==='eye', focusSeat=which==='focus'&&seats.get(target);
      const cameraZ=near?rz+2.08:(n<=2?6.84:8.32);
      const cameraY=near?2.04:(n<=2?4.22:4.95);
      const farTop=Math.atan2(cameraY-tall-.25,cameraZ+rz+.35);
      const closeBottom=Math.atan2(cameraY+.055,cameraZ-(near?rz*.69:rz+.34));
      const angle=(farTop+closeBottom)/2;
      const divisor=Math.max(.52,W/H);
      const xMax=Math.max(rx*1.086,...list.map(({x,size})=>Math.abs(x)+size*.444));
      let span=Math.max(Math.tan((closeBottom-farTop)*.521),xMax/(Math.hypot(cameraY-1,cameraZ)*divisor));
      for(const seat of seats.values()){
        const depth=(cameraZ-seat.z)*Math.cos(angle)+(cameraY-seat.size*.65)*Math.sin(angle);
        span=Math.max(span,(Math.abs(seat.x)+seat.size*.405)/(depth*divisor));
      }
      let aimX=0,aimY=cameraY-cameraZ*Math.tan(angle),aimZ=0;
      if(focusSeat){
        aimX=focusSeat.x;aimY=focusSeat.size*.51;aimZ=focusSeat.z;
        span=focusSeat.size*(.7/Math.min(1,divisor))/Math.hypot(cameraY-aimY,cameraZ-aimZ,aimX);
      }
      return {y:cameraY,z:cameraZ,aimX,aimY,aimZ,fov:Math.atan(span)*360/Math.PI};
    }
    let current=null,travel=null,projectLabels=true;
    function frameCamera(next,seat=-1,instant=false){
      const dest=viewFor(next,seat);
      if(instant||!current||calm()){current=dest;travel=null}
      else travel={from:{...current},to:dest,origin:elapsed};
      if(next!=='focus'||focus!==seat)pool.clearDetail();
      mode=next;focus=seat;
      projectLabels=true;
      for(const h of hand)h.mesh.visible=h.shadow.visible=!!h.occupied&&mode!=='board';
      frame.dataset.camera=mode;
      dirty=true;
    }
    function cameraTick(){
      if(travel){
        const a=clamp((elapsed-travel.origin)/380,0,1);
        for(const key of Object.keys(current))current[key]=lerp(travel.from[key],travel.to[key],smooth(a));
        if(a===1)travel=null;
        dirty=true;
      }
      const {y,z,aimX,aimY,aimZ,fov}=current;
      camera.position.set(0,y,z);camera.lookAt(aimX,aimY,aimZ);
      camera.fov=fov;camera.aspect=W/H;camera.updateProjectionMatrix();camera.updateMatrixWorld();
      if(projectLabels){
        updateLabels();
        projectLabels=!!travel;
      }
    }
    // 仅在取景变化时排版，按透视后的实际席距收窄名牌。换一帧立绘无需再修改所有按钮。
    function updateLabels(){
      const shown=[];
      for(const s of seats.values()){
        const hidden=mode==='board'||mode==='focus'||(s.self&&mode==='eye');
        if(s.label.hidden!==hidden)s.label.hidden=hidden;
        if(hidden)continue;
        const tag=temp.set(s.x,s.self?-.13:n>=6?-.283:n>=4?-.131:-.01,s.z).project(camera);
        s.tagX=(1+tag.x)*W*.5;s.tagY=clamp((1-tag.y)*H*.5,18,H-15);
        s.above=false;
        shown.push(s);
      }
      // 主视角的后排按透视缩得更紧。按画面中的左右次序错开，避免换手后相邻名牌重叠。
      // 向上让位，把桌面留给玩家的手牌。只读取已有投影，不触发 DOM 测量。
      const row=shown.filter(s=>!s.self).sort((a,b)=>a.tagX-b.tagX);
      let gap=Infinity;
      for(let i=1;i<row.length;i++)gap=Math.min(gap,row[i].tagX-row[i-1].tagX);
      const crowded=gap<(W<470?34:46),numbers=gap<19||n>=9&&W/n<38;
      if(crowded)for(let i=1;i<row.length;i+=2){
        const s=row[i],head=temp.set(s.x,s.size*1.06,s.z).project(camera);
        s.tagY=clamp((1-head.y)*H*.5-14,16,H-15);
        s.above=true;
      }
      for(const s of shown){
        let width=clamp(W/(n+.1)-4,33,106);
        for(const b of shown){
          if(b===s||Math.abs(s.tagY-b.tagY)>29)continue;
          width=Math.min(width,Math.abs(s.tagX-b.tagX)-5);
        }
        width=Math.max(24,Math.floor(width));
        const short=s.short||(s.self?'你':(s.seat+1)+'席');
        const indexed=!s.self&&(numbers||width<(W<470?28:35));
        s.label.classList.toggle('rt-index',indexed);
        s.label.classList.toggle('rt-compact',width<63);
        const content=indexed?String(s.seat+1):width<50?short.slice(0,2):
          width<76||width<93&&s.name.length>=7||width<100&&s.name.length>=9?short:s.name;
        if(s.label.textContent!==content)s.label.textContent=content;
        s.label.style.maxWidth=width+'px';
        s.label.style.left=Math.round(clamp(s.tagX,width*.5+2,W-width*.5-2))+'px';
        s.label.style.top=Math.round(s.tagY)+'px';
      }
    }
    function status(s){
      const eye=s.self&&mode==='eye',seeSelf=mode==='focus'&&focus===s.seat;
      s.root.visible=!eye;
      if(s.expiry&&elapsed>=s.expiry){
        s.pose='idle';s.expiry=0;
        if(s.sticker){s.sticker.hidden=true;s.sticker.replaceChildren()}
        dirty=true;
      }
      if(s.until&&elapsed>=s.until){s.bubble.hidden=true;s.until=0}
      if(s.paper)portraitTick(s);
      const throwT=clamp(1-(s.throwing-elapsed)/670,0,1);
      const playT=clamp(1-(s.playing-elapsed)/680,0,1);
      const hitT=clamp(1-(s.hit-elapsed)/580,0,1);
      const impact=hitT<1,throwing=throwT<1,playing=playT<1;
      const wave=impact?Math.sin(hitT*Math.PI*4)*(1-hitT):0;
      const toss=throwing?Math.sin(throwT*Math.PI):0;
      const play=playing?Math.sin(playT*Math.PI):0;
      if(s.self){
        playerChair.visible=!eye&&!seeSelf;
        sleeves(eye,Math.tan(camera.fov*Math.PI/360),camera.aspect,toss,play);
      }
      if(impact||throwing||playing||s.moving||travel)dirty=true;
      s.moving=impact||throwing||playing;
      s.actorRoot.position.y=(s.figure&&!s.self?.051:0)+Math.abs(wave)*.13+toss*.12+play*.132;
      s.actorRoot.rotation.z=wave*.13-toss*.086+play*.055;
      if(s.figure){
        s.actorRoot.rotation.y=s.self?(seeSelf?.255:s.anchor):(s.anchor*.53);
        s.figure.head.rotation.x=seeSelf?-.419:-.111;
        s.figure.head.rotation.z=toss*.125+play*.12+wave*.162;
        s.figure.arms[0].rotation.x=-play*1.2;
        s.figure.arms[1].rotation.x=-toss*1.93-play*.7;
      }else{
        s.actorRoot.rotation.y=Math.atan2(camera.position.x-s.x,camera.position.z-s.z);
        s.halo.rotation.y=s.actorRoot.rotation.y;
      }
      if(s.until||(s.sticker&&!s.sticker.hidden)){
        const hit=temp.set(s.x,s.size,s.z).project(camera);
        const x=eye?W*.5:(hit.x+1)*W*.5,y=eye?H*.87:(1-hit.y)*H*.5;
        if(s.until){
          s.bubble.style.left=Math.round(clamp(x,s.half||68,W-(s.half||68)))+'px';
          s.bubble.style.top=Math.round(clamp(s.above?s.tagY-16:y-4,Math.max(37,(s.tall||0)+6),H-6))+'px';
        }
        if(s.sticker&&!s.sticker.hidden){
          s.sticker.style.left=Math.round(clamp(x+(s.self?53:34),32,W-34))+'px';
          s.sticker.style.top=Math.round(clamp(y+(s.self?38:-12),31,H-34))+'px';
        }
      }
    }
    // 道具使用固定飞行时间的抛体轨迹。飞行和落点都与裁判时钟隔离。
    function flight(from,to,kind,land) {
      const a=seats.get(from),b=seats.get(to);
      if(!a||!b)return;
      if(!still()&&b.paper)pool.get(b.actor,kind,true);
      function finish(){
        pose(b,kind,1610);
        if(!calm())b.hit=elapsed+580;
        land?.();
      }
      if(calm()){finish();return}
      if(!props.has(kind))props.set(kind,[]);
      const slots=props.get(kind);
      let mesh=slots.find(m=>!m.visible);
      if(!mesh){
        if(slots.length>=3){finish();return}
        mesh=RoundArt.prop(kit,scene,kind);slots.push(mesh);
      }
      a.throwing=elapsed+670;mesh.visible=true;
      const dx=b.x-a.x,dz=b.z-a.z,dist=Math.hypot(dx,dz);
      const origin=new T.Vector3(a.x*.891,a.size*.58,a.z*.872);
      const end=new T.Vector3(b.x,b.size*.681,b.z);
      const power=clamp(.38+dist*.119,.55,1.025);
      const duration=clamp(510+dist*71,640,960),since=elapsed;
      effects.push(()=>{
        const t=clamp((elapsed-since)/duration,0,1);
        mesh.position.lerpVectors(origin,end,t);mesh.position.y+=4*power*t*(1-t);
        mesh.rotation.set(t*tau*.86,t*4.13,-t*5.2);
        mesh.scale.setScalar(1.13+.31*Math.sin(t*Math.PI));
        if(t<1)return true;
        mesh.visible=false;finish();return false;
      });
    }
    const plays=Array.from({length:6},()=>{const m=card(scene,-1,.393);m.visible=false;return m});
    function play(seat,delay=0) {
      const s=seats.get(seat);
      if(!s||calm())return;
      const m=plays.find(el=>!el.visible&&!el.userData.busy);if(!m)return;
      m.userData.busy=true;
      const since=elapsed+delay;
      let started=false;
      effects.push(()=>{
        if(elapsed<since)return true;
        if(!started){
          m.visible=true;started=true;s.playing=elapsed+680;
          if(s.pose==='idle')pose(s,'play',1140);
        }
        const t=clamp((elapsed-since)/540,0,1);
        const ease=1-(1-t)**2;
        m.position.set(s.x*(.73-.626*ease),.081+.32*(1-t)+Math.sin(t*Math.PI)*.35+seat*.018,
          s.z*(.71-.596*ease));
        m.rotation.set(-half+.77*(1-t),s.anchor+ease*1.2,.31*(1-t),'YXZ');
        if(t<1)return true;
        m.visible=false;m.userData.busy=false;return false;
      });
    }
    function showSeat(index){
      const s=seats.get(index);
      if(!s)return;
      frameCamera('focus',index);
    }
    function pick(e){
      const rect=canvas.getBoundingClientRect();
      const x=(e.clientX-rect.left)/rect.width,y=(e.clientY-rect.top)/rect.height;
      pointer.set(x*2-1,1-2*y);
      ray.setFromCamera(pointer,camera);
      if(mode==='board'){if(!pieces?.click(ray))select(null);return}
      const cards=[...hand,...middle];
      const hits=ray.intersectObjects(cards.filter(h=>h.mesh.visible&&h.source&&!h.source.disabled).map(h=>h.mesh),false);
      if(hits.length){
        const btn=cards.find(h=>h.mesh===hits[0].object)?.source;
        if(btn?.isConnected&&!btn.disabled)btn.click();
        return;
      }
      if(pieces?.click(ray))return;
      let best=null,dist=Infinity;
      for(const s of seats.values()){
        if(!s.root.visible)continue;
        const center=temp.set(s.x,s.size*.556,s.z).project(camera);
        const dx=(x*2-1-center.x)*W,dy=(1-y*2-center.y)*H;
        const centerY=center.y;
        const r=Math.abs(temp.set(s.x,s.size,s.z).project(camera).y-centerY)*H;
        const d=Math.hypot(dx,dy);
        if(d<Math.max(46,r*1.06)&&d<dist){best=s;dist=d}
      }
      if(best)select(best.seat);
      else if(mode==='focus'||mode==='board')select(null);
    }
    function resize(force=false){
      const width=frame.clientWidth,height=frame.clientHeight;
      if(!running||!width||!height||(!force&&W===width&&H===height))return;
      W=width;H=height;
      const cap=lite?620000:1750000;
      pixelRatio=Math.min(devicePixelRatio||1,lite?2:2.25,Math.sqrt(cap/(W*H)))*quality;
      if(renderer.setDrawingBufferSize)renderer.setDrawingBufferSize(W,H,pixelRatio);
      else{renderer.setPixelRatio(pixelRatio);renderer.setSize(W,H,false)}
      dirty=true;
      frameCamera(mode,focus,true);
    }
    function tick(now){
      raf=0;
      if(!running||document.hidden||!visible||asleep)return;
      if(settle&&now>=settle&&!travel&&!effects.length){
        settle=0;quality=1;adjust=true;
      }
      const interval=effects.length||travel||dirty?1000/(lite?30:60):1000/(lite?20:30);
      if(now-lastTime>=interval-1){
        const delta=lastTime?Math.min(125,now-lastTime):16;
        lastTime=now;elapsed+=delta;
        stopped=still();
        // 调整缓冲区会清屏，在绘制前一次性完成，避免出现空白帧。
        if(!W||adjust){resize(adjust);adjust=false}
        if(W&&H){
          if(travel||dirty)cameraTick();
          for(let i=effects.length-1;i>=0;i--){
            if(!effects[i]())effects.splice(i,1);
            dirty=true;
          }
          for(const s of seats.values())status(s);
          if(settle&&(effects.length||travel))settle=now+850;
          if(dirty){
            renderer.render(scene,camera);dirty=false;
            if(painted&&now-painted<180&&(effects.length||travel)){
              measure++;if(now-painted>68)slow++;
              if(measure>=28){
                if(slow>15&&quality>.8){quality=.8;adjust=true;settle=now+1200}
                slow=measure=0;
              }
            }
            painted=now;
          }
        }
      }
      raf=requestAnimationFrame(tick);
    }
    function resume(){
      dirty=true;lastTime=0;
      if(running&&!raf&&visible&&!asleep&&!document.hidden)raf=requestAnimationFrame(tick);
    }
    const sizeObserver=new ResizeObserver(()=>resize());
    sizeObserver.observe(frame);
    const viewObserver=new IntersectionObserver(([e])=>{visible=e.isIntersecting;if(visible)resume()});
    viewObserver.observe(frame);
    function lost(e){e.preventDefault();if(running)onFail()}
    canvas.addEventListener('webglcontextlost',lost);
    canvas.addEventListener('click',pick);
    document.addEventListener('visibilitychange',resume);
    resize();resume();
    return {
      showCards,setTarget,play,flight,showSeat,reseat,
      conceal(){
        asleep=true;effects.length=0;
        pool.clearDetail();
        pieces?.update({});
        for(const s of seats.values()){
          s.until=s.expiry=s.hit=s.playing=s.throwing=0;s.pose='idle';
          s.bubble.hidden=true;s.bubble.replaceChildren();
          if(s.sticker){s.sticker.hidden=true;s.sticker.replaceChildren()}
        }
        for(const m of plays){m.visible=m.userData.busy=false}
        for(const meshes of props.values())for(const m of meshes)m.visible=false;
        fill(hand,[],true);fill(middle,[],false);
        renderer.clear();
      },
      talk:(seat,text,time)=>say(seats.get(seat),text,time),
      react:(seat,name,ms)=>pose(seats.get(seat),name,ms),
      request:(seat,name)=>{const s=seats.get(seat);if(!still()&&s?.paper)pool.get(s.actor,name,true)},
      camera:which=>frameCamera(which),get cameraMode(){return mode},
      pause(value){asleep=value;if(!value)resume()},
      stats(){return {seats:list.length,active:running&&visible&&!asleep,quality,width:canvas.width,height:canvas.height,
        draws:renderer.info.render.calls,triangles:renderer.info.render.triangles,pool:pool.stats(),effects:effects.length,
        chosen,mode,painted,visibleCards:hand.filter(h=>h.mesh.visible).length,faces:[...seats.values()].map(s=>({seat:s.seat,pose:s.pose,animated:!!s.anim?.frames.length}))}},
      dispose(){
        running=false;cancelAnimationFrame(raf);effects.length=0;
        document.removeEventListener('visibilitychange',resume);sizeObserver.disconnect();viewObserver.disconnect();
        canvas.removeEventListener('webglcontextlost',lost);canvas.removeEventListener('click',pick);
        pool.dispose();atlas.dispose();kit.dispose();renderer.dispose();renderer.forceContextLoss?.();
        scene.clear();labels.replaceChildren();
      }
    };
  }
  return {create,layout};
})();
