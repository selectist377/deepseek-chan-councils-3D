'use strict';
// 酒馆对战的模型与材质。固定零件按形状合并，角色的头、手和道具保留独立关节。
window.RoundArt = (() => {
  const tau=Math.PI*2,half=Math.PI/2;
  const hex=n=>'#'+n.toString(16).padStart(6,'0');
  function paintCanvas(w,h,fn){
    const el=document.createElement('canvas');el.width=w;el.height=h;
    fn(el.getContext('2d'),w,h);return el;
  }
  function linear(c,y,h,...stops){
    const g=c.createLinearGradient(0,y,0,h);
    stops.forEach((color,i)=>g.addColorStop(i/(stops.length-1),color));
    return g;
  }
  function glow(c,x,y,r,color){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
    c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
  }
  function star(c,x,y,r,color){
    c.fillStyle=color;c.beginPath();c.moveTo(x+r,y);
    for(let i=0;i<4;i++){
      const a=i*half+Math.PI/4,b=(i+1)*half;
      c.quadraticCurveTo(x+Math.cos(a)*r*.16,y+Math.sin(a)*r*.16,x+Math.cos(b)*r,y+Math.sin(b)*r);
    }
    c.closePath();c.fill();
  }
  // 月宫的对战区沿用漫游时转到的月相。绘制只在建场时执行，不占用对局随机序列。
  function moonWall(c,w,h){
    c.save();c.scale(w/2048,h/832);
    const night=linear(c,0,820,'#080e29','#192459','#42457e','#101a40');
    c.fillStyle=night;c.fillRect(0,0,2048,832);
    const circle=(x,y,r,fill)=>{
      c.fillStyle=fill;c.beginPath();c.arc(x,y,r,0,tau);c.fill();
    };
    const orbit=(x,y,r,color,line=2,scale=1)=>{
      c.save();c.translate(x,y);c.scale(1,scale);
      c.beginPath();c.arc(0,0,r,0,tau);c.strokeStyle=color;c.lineWidth=line;c.stroke();c.restore();
    };
    // 平行星轨和金色月相盘
    for(let i=0;i<360;i++){
      const x=(i*517.77)%2048,y=(i*i*7.73+i*93)%790;
      star(c,x,y,i%11?1+i%4:10,i%3?'#d7e9fcba':'#ffedbdee');
    }
    for(const dy of [0,12,130]){
      orbit(1024,-80+dy,1140,'#e4c5808c',2,.62);
    }
    c.save();c.translate(1024,508);
    glow(c,0,0,424,'#ffdd977c');
    for(const r of [164,181,204,212,258])orbit(0,0,r,'#fddda1',r===204?5:1.8);
    for(let k=0;k<60;k++){
      c.rotate(tau/60);
      c.fillStyle='#ffe3a6';
      if(k%5)c.fillRect(-1,186,2,8);
      else{c.fillRect(-2,173,4,23);star(c,0,212,15,'#fff2bc')}
    }
    const phase=window.DeepseaWorld?.moonPhase||0;
    circle(0,0,149,linear(c,-149,149,'#fff7da','#ffe0a9','#e49b6b'));
    for(const [x,y,r] of [[-64,-51,24],[71,57,36],[10,110,14],[-82,-9,10],[-10,-100,20],[89,-54,10],[-53,82,32]]){
      circle(x,y,r,'#be81513b');circle(x+2,y+3,r*.85,'#fff0b932');
    }
    if(phase!==1){
      c.beginPath();c.arc(0,0,149,0,tau);c.save();c.clip();
      const side=phase===3?-1:1;
      circle(phase===2?0:side*144,0,phase===2?144:163,linear(c,-149,149,'#111735','#25234c','#15244b'));
      star(c,side*66,-35,14,'#ffdda8');star(c,side*95,24,5,'#ffefdf');c.restore();
    }
    c.restore();
    for(const s of [-1,1]){
      c.save();c.translate(1024,0);c.scale(s,1);
      for(const [x,y] of [[84,198],[276,425],[362,568],[475,346],[542,479],[755,388],[852,585]]){
        c.fillStyle='#ffe6b576';c.fillRect(x,0,1.8,y);orbit(x,y,20,'#ffde94',1.4);
        star(c,x,y,25,'#fce9ba');glow(c,x,y,58,'#c1d5ff63');
        star(c,x,y+44,6,'#a6efff');
      }
      for(let i=0;i<4;i++){
        c.beginPath();c.moveTo(0,730+i*22);
        c.bezierCurveTo(325,810-i*24,520,481+i*64,1024,595+i*22);c.lineTo(1024,832);c.lineTo(0,832);
        c.fillStyle=['#464885','#393971','#222b58','#131936'][i];c.fill();
        c.strokeStyle='#ffdca758';c.lineWidth=2;c.stroke();
      }
      c.restore();
    }
    c.restore();
  }
  function moonFloor(c,w){
    c.save();c.translate(w/2,w/2);c.fillStyle='#111936';c.fillRect(-w/2,-w/2,w,w);
    glow(c,0,0,288,'#6467ac8a');
    for(let k=0;k<24;k++){
      c.rotate(tau/24);c.fillStyle='#0d14389e';c.fillRect(-.5,70,1,324);
      star(c,0,142,3,'#ecd298');
    }
    for(const r of [96,101,128,156,163,234]){
      c.strokeStyle='#dabc81a6';c.lineWidth=r===163?1.6:.82;
      c.beginPath();c.arc(0,0,r,0,tau);c.stroke();
    }
    c.restore();
  }
  function wall(c,w,h,id,def) {
    if(id==='apparition')return moonWall(c,w,h);
    // 三扇窗使用所在房间的东、西、主厅风景，与探索时的画廊共用构图。
    const gallery=InnGallery, room=gallery.record(id,'main'), gold='#dfa560', wood=hex(def.wood);
    c.save();c.scale(w/2048,h/832);
    const paper=paintCanvas(208,416,(p,x,y)=>gallery.fabric(p,x,y,room.i));
    c.fillStyle=c.createPattern(paper,'repeat');c.fillRect(0,0,2048,832);
    const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
    const windowArch=(width,height,offset)=>{
      const r=width/2;
      c.beginPath();c.moveTo(-r,height);c.lineTo(-r,r+offset);
      c.bezierCurveTo(-r,r*.51+offset,-r*.45,offset,0,offset);
      c.bezierCurveTo(r*.45,offset,r,r*.51+offset,r,r+offset);
      c.lineTo(r,height);c.closePath();
    };
    for(const [x,wing] of [[468,'west'],[1024,'main'],[1580,'east']]){
      c.save();c.translate(x,158);
      const center=wing==='main',a=center?602:348,b=559;
      const landscape=paintCanvas(800,500,(p,w,h)=>gallery.paint(p,w,h,gallery.record(id,wing),true));
      for(const [n,color] of [[27,'#14182b'],[21,wood],[15,gold],[11,'#422532'],[4,'#ffdf91'],[0,'#160f27']]){
        windowArch(a+2*n,b+n,-n);
        c.fillStyle=color;c.fill();
      }
      c.save();windowArch(a,b,0);c.clip();
      c.drawImage(landscape,-447,-2,894,564);
      rect(-a/2,0,a,b,linear(c,0,b,'#1112252b','#12264212','#0e223c8c'));
      for(const s of [-1,1]){
        const xx=a*s*.324;
        rect(xx-6,0,12,b,'#261d2d');rect(xx-4,0,3,b,'#d99c60');
      }
      for(const y of [207,433]){
        rect(-a/2,y,a,10,'#392431');rect(-a/2,y,a,2,gold);
      }
      c.lineWidth=2;c.strokeStyle='#ffdf90bb';windowArch(a-27,b-17,14);c.stroke();
      c.restore();
      for(const s of [-1,1]){
        c.save();c.scale(s,1);
        for(let k=0;k<5;k++){
          const x=a*.5-7-k*32;
          const strip=new Path2D(`M${x+30} -18 Q${x+85} 368 ${a*.46} 293 Q${a*.58} 428 ${a*.44-k*7} 574 L${a*.57} 574 Q${a*.56} 408 ${a*.51} 292 L${a*.51} 99 Z`);
          c.fillStyle=[wood,'#41223b','#6c2d40','#963f4b','#6a2638'][k];c.fill(strip);
          c.lineWidth=2;c.strokeStyle='#ffbf6955';c.stroke(strip);
        }
        rect(a*.45,289,46,9,'#e9a453');
        star(c,a*.49,313,15,'#ffdb86');
        c.restore();
      }
      rect(-a/2-38,b,a+76,7,gold);rect(-a/2-38,b+7,a+76,19,wood);
      c.restore();
    }
    rect(0,744,2048,88,wood);rect(0,744,2048,5,gold);
    for(let x=0;x<2049;x+=86){
      rect(x,749,9,83,'#1f142a88');rect(x+9,749,2,83,'#fecf7133');
    }
    for(const x of [254,688,1360,1794]){
      rect(x-18,0,36,832,'#372430');rect(x-16,0,10,832,wood);
      for(const s of [-15,12])rect(x+s,0,2,832,gold);
      for(let i=1;i<8;i++)star(c,x,90*i,9,'#fac875a8');
      glow(c,x,378,198,'#ffae4f63');
    }
    const vignette=c.createRadialGradient(1024,460,210,1024,460,1072);
    vignette.addColorStop(0,'#10203a00');vignette.addColorStop(1,'#0f0c23e0');
    rect(0,0,2048,832,vignette);
    c.restore();
  }
  function cloth(c,w,h,id,def) {
    c.save();c.translate(w/2,h/2);c.scale(w/1000,h/1000);
    const edge=hex(def.glow),palette=hex(def.cloth);
    c.fillStyle=palette;c.fillRect(-500,-500,1000,1000);
    glow(c,0,-140,660,'#6ea99240');
    const grad=c.createRadialGradient(0,0,290,0,0,505);
    grad.addColorStop(0,'#03102600');grad.addColorStop(.74,'#020f213f');grad.addColorStop(1,'#030e24b8');
    c.fillStyle=grad;c.fillRect(-500,-500,1000,1000);
    const ring=(r,width,color)=>{
      c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.arc(0,0,r,0,tau);c.stroke();
    };
    ring(488,3,'#ffde99');ring(472,1.5,'#eed899cc');ring(438,2.5,'#ffce7b94');
    ring(411,1,'#ffefb358');ring(250,1,'#fff9cb21');
    for(let i=0;i<72;i++){
      c.rotate(tau/72);
      star(c,0,454,i%3?4:12,i%3?'#fff3b7ac':'#ffd895e2');
      if(i%3===0){
        c.strokeStyle='#ffde957a';c.lineWidth=1.3;
        c.beginPath();c.arc(0,0,454,.04,.22);c.stroke();
      }
    }
    c.save();c.globalAlpha=.34;ring(185,2,edge);ring(168,4,edge);
    for(let i=0;i<16;i++){
      c.rotate(tau/16);star(c,0,178,5,edge);
      c.fillStyle=edge;c.beginPath();c.moveTo(0,156);c.lineTo(9,124);c.lineTo(0,214);c.lineTo(-9,124);c.closePath();c.fill();
    }
    if(id==='harmony'){
      c.fillStyle='#ffdf91';
      for(const [x,y] of [[-66,47],[37,20]]){
        c.beginPath();c.ellipse(x,y,36,25,-.45,0,tau);c.fill();
        c.fillRect(x+24,y-114,10,114);
      }
      c.fill(new Path2D('M-42 -70 L71 -99 L71 -69 L-42 -40Z'));
    }else if(id==='apparition'){
      c.fillStyle='#ffe69f';
      c.beginPath();c.arc(-7,0,113,0,tau);c.fill();
      c.fillStyle=palette;c.beginPath();c.arc(25,-19,98,0,tau);c.fill();
      star(c,31,0,59,'#ffe8b0');
    }else if(id==='pursuit'){
      c.fillStyle='#ffd38a';
      c.fill(new Path2D('M-104 58 L-126 -58 L-62 -8 L0 -98 L62 -8 L126 -58 L104 58 Z M-104 72 H104 V94 H-104 Z'));
      for(const [x,y] of [[-126,-70],[0,-112],[126,-70]]){c.beginPath();c.arc(x,y,11,0,tau);c.fill()}
    }else{
      const mark=({heart:0,duel:1,night:2,salon:3})[id]??4;
      c.scale(2.7,2.7);c.fillStyle='#ffebad';c.fill(new Path2D(CourtArt.pips[mark]));
    }
    c.restore();
    c.restore();
    // 固定织纹种子，不取牌局的随机数。
    let seed=610;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
    for(let n=0;n<23000;n++){
      c.fillStyle=n%2?'#06132913':'#fefce70e';
      c.fillRect(rand()*w,rand()*h,2,1);
    }
  }
  function create(T, scene, id, lite) {
    const def=DeepseaWorld.SCENES[id], objects=new Set(), shapes=new Map(), textures=new Map();
    const keep=item=>{objects.add(item);return item};
    const geom=(key,fn)=>{
      if(!shapes.has(key))shapes.set(key,keep(fn()));
      return shapes.get(key);
    };
    const matte=keep(new T.MeshLambertMaterial({color:0xffffff}));
    const plain=keep(new T.MeshBasicMaterial({color:0xffffff}));
    function texture(key,w,h,painter,alpha=false){
      if(textures.has(key))return textures.get(key);
      const el=paintCanvas(w,h,painter);
      const map=keep(new T.CanvasTexture(el));map.colorSpace=T.SRGBColorSpace;
      map.anisotropy=2;
      const mat=keep(new T.MeshBasicMaterial({map,transparent:alpha,depthWrite:!alpha,side:T.FrontSide}));
      textures.set(key,mat);return mat;
    }
    function node(parent,x=0,y=0,z=0) {
      const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;
    }
    function plane(parent,mat,x,y,z,w,h,rx=0,ry=0) {
      const m=new T.Mesh(geom('plane',()=>new T.PlaneGeometry()),mat);
      m.position.set(x,y,z);m.scale.set(w,h,1);m.rotation.set(rx,ry,0,'YXZ');parent.add(m);return m;
    }
    // 椭球、圆柱、方木使用同一批几何体；灯火使用不受光照影响的材质。
    function batch(parent) {
      const pieces=new Map();
      function part(type,color,x,y,z,w,h,d,rx=0,ry=0,rz=0,bright=false) {
        const key=type+Number(bright);
        if(!pieces.has(key))pieces.set(key,{type,bright,rows:[]});
        const trans=new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz,'YXZ'));
        trans.scale(new T.Vector3(w,h,d));trans.setPosition(x,y,z);
        pieces.get(key).rows.push([trans,new T.Color(color)]);
      }
      function flush(){
        for(const {type,bright,rows} of pieces.values()){
          const shape=geom(type,()=>type==='box'?new T.BoxGeometry():
            type==='ball'?new T.SphereGeometry(1,lite?14:20,lite?10:15):
            new T.CylinderGeometry(type==='cone'?.12:1,1,1,type==='rim'?72:16));
          const out=keep(new T.InstancedMesh(shape,bright?plain:matte,rows.length));
          rows.forEach(([m,color],i)=>{out.setMatrixAt(i,m);out.setColorAt(i,color)});
          parent.add(out);
        }
        pieces.clear();
      }
      return {box:part.bind(null,'box'),ball:part.bind(null,'ball'),rim:part.bind(null,'rim'),
        drum:part.bind(null,'drum'),cone:part.bind(null,'cone'),flush};
    }
    const wood=def.wood, brass=0xe7a454, gold=0xffd384;
    const shadow=texture('shadow',96,96,(c)=>glow(c,48,48,48,'#0c081dbe'),true);
    const shade=(parent,x,y,z,w,d)=>plane(parent,shadow,x,y,z,w,d,-half);
    function buildRoom(rx,rz,count){
      const fixed=node(scene),{box,rim,ball,drum,cone,flush}=batch(fixed);
      const backdrop=texture('wall',lite?1280:2048,lite?520:832,(c,w,h)=>wall(c,w,h,id,def));
      plane(fixed,backdrop,0,2.56,-5.92,20,8.126);
      for(const side of [-1,1])plane(fixed,backdrop,side*12.478,2.56,-.06,12.74,8.126,0,-side*1.17);
      const lunar=id==='apparition';
      const floor=texture('floor',512,512,(c,w,h)=>{
        if(lunar)return moonFloor(c,w);
        c.fillStyle='#281929';c.fillRect(0,0,w,h);
        for(let i=0;i<21;i++)for(let j=-1;j<6;j++){
          c.fillStyle=['#442437','#522c39','#60323b','#59303d'][(i+j*3+7)%4];c.fillRect(j*105+(i*49)%97,i*25,103,24);
        }
        glow(c,256,235,250,'#d993455d');
        glow(c,256,256,112,'#120817f8');
      });
      plane(fixed,floor,0,-1.345,1,24,18,-half);
      box(lunar?0x1c1a3a:0x321922,0,-1.04,-5.7,21,.52,.46);
      box(wood,0,-.71,-5.66,21,.17,.58);
      box(brass,0,-.615,-5.67,21,.035,.57);
      for(const side of [-1,1]){
        const xx=side*3.28;
        box(wood,xx,2.16,-5.69,.25,7.01,.35);
        for(const dx of [-.1,.1])box(brass,xx+dx,2.16,-5.5,.023,7.01,.025);
        for(let j=0;j<4;j++)box(brass,xx,3.5-j*1.11,-5.45,.107,.107,.037,0,0,.785);
        if(id==='harmony'){
          // 金色管风琴取代酒瓶架。中间留出视线看清对席和琴弦窗画。
          const sx=side*6.72;
          box(wood,sx,1.99,-5.79,3.16,5.3,.188);
          for(let j=0;j<11;j++){
            const x=sx+(j-5)*.262*side,h=2.57+j*.207;
            drum(0xe5ad6f,x,.261+h*.5,-5.543,.114,h,.114);
            for(const offset of [.152,h-.11])drum(gold,x,.261+offset,-5.543,.125,.072,.125);
            box(0x4e3040,x,1.084,-5.423,.116,.201,.015);
          }
          for(const y of [.242,-.276])box(brass,sx,y,-5.32,3.2,.091,.236);
          for(let k=0;k<21;k++){
            const x=sx+(k-10)*.139;
            box(0xffedd0,x,.025,-5.226,.128,.334,.123);
            if(![2,6].includes(k%7))box(0x151628,x+.067,.081,-5.121,.084,.215,.102);
          }
        }else if(lunar){
          // 两侧的星盘和镜柱用实例化网格，移动镜头能看到前后层次。
          const sx=side*6.72;
          for(let k=0;k<3;k++){
            const x=sx+(k-1)*1.18,y=.82+(k%2)*1.26;
            drum(wood,x,y/2-.16,-5.34,.26,y+.51,.26);
            for(const dy of [-.18,.06])drum(brass,x,y+dy,-5.34,.3,.075,.3);
            ball(0xc4dfff,x,y+.45,-5.34,.24,.24,.24,0,0,0,true);
            for(let j=0;j<8;j++){
              const a=j*tau/8;
              box(gold,x+.427*Math.cos(a),y+.45+.427*Math.sin(a),-5.34,.36,.03,.03,0,0,a+half);
            }
          }
        }else for(let shelf=0;shelf<4;shelf++){
          const y=.02+shelf*1.13;
          const sx=side*6.84;
          box(wood,sx,y,-5.58,2.84,.14,.58);box(brass,sx,y+.025,-5.273,2.87,.026,.033);
          for(let j=0;j<8;j++){
            const x=sx+(j-3.5)*.346,col=[0x852f40,0x214f63,0x43705a,0x514974][(j+shelf*3)%4];
            const tall=.51+.14*((j+shelf)%3);
            if(['archive','court','chess'].includes(def.layout)){
              box(col,x,y+.078+tall*.5,-5.485,.307,tall,.342);
              for(const d of [.16,tall-.04])box(gold,x,y+d,-5.30,.26,.035,.018);
            }else{
              drum(col,x,y+.34,-5.484,.117,.495,.117);drum(col,x,y+.632,-5.484,.051,.23,.051);
              drum(gold,x,y+.755,-5.484,.064,.05,.064);
              drum(0xffddaf,x,y+.32,-5.484,.121,.177,.121);
            }
          }
        }
        for(const [x,y,z,s] of [[xx,2.58,-4.67,1],[side*4.76,1.98,-4.3,.72]]){
          drum(brass,x,y+1.91,z,.015,3.1,.015);
          cone(lunar?0x282245:0x702e31,x,y+.36*s,z,.31*s,.245*s,.31*s);
          for(const offset of [-.312,.245])drum(brass,x,y+offset*s,z,.31*s,.055*s,.31*s);
          ball(lunar?0xa3dfff:0xffca6b,x,y,z,.276*s,.36*s,.276*s,0,0,0,true);
          ball(0xfff7cb,x,y,z+.135*s,.16*s,.256*s,.16*s,0,0,0,true);
          for(const d of [-1,1])box(0x6e3027,x+d*.227*s,y,z+.13*s,.025,.57*s,.03);
          ball(gold,x,y-.414*s,z,.067*s,.104*s,.067*s);
          const mat=texture('lamp',128,128,c=>glow(c,64,64,64,lunar?'#8ecbff96':'#ffb43d96'),true);
          mat.blending=T.AdditiveBlending;
          plane(fixed,mat,x,y,z+.36,2.32*s,2.32*s);
        }
      }
      shade(fixed,0,-1.33,.01,rx*3,rz*3.3);
      rim(0x271322,0,-.85,0,rx*.62,.88,rz*.62);
      for(const [y,scale,h,color] of [
        [-.535,.968,.27,wood],[-.417,.988,.054,brass],[-.285,1,.22,0x4a2130],
        [-.193,1.014,.056,0x9a5032],[-.148,1.02,.036,0xf0ba68],[-.081,1.02,.105,wood],
        [-.028,1.01,.023,0xe8aa5d],[-.022,.997,.039,0x85472d],[-.014,.95,.034,0xffcd77],
        [-.01,.934,.029,0x0f2f34]
      ])rim(color,0,y,0,rx*scale,h,rz*scale);
      const fabric=texture('felt',lite?768:1024,lite?576:768,(c,w,h)=>cloth(c,w,h,id,def));
      const felt=new T.Mesh(geom('disc',()=>new T.CircleGeometry(1,72)),fabric);
      felt.rotation.x=-half;felt.scale.set(rx*.924,rz*.924,1);felt.position.y=.008;fixed.add(felt);
      for(let i=0;i<48;i++){
        const a=tau*i/48,x=Math.sin(a)*rx,z=Math.cos(a)*rz;
        ball(i%4?brass:gold,x*.975,.007,z*.975,.031,.013,.031);
        if(i%2===0)box(gold,x*1.001,-.289,z*1.001,.075,.075,.027,0,Math.atan2(x/rx**2,z/rz**2),Math.PI/4);
      }
      // 左右的装饰筹码放在牌堆以外的窄带，避开摸牌、亮牌与手牌区域。
      for(const side of [-1,1]){
        for(let j=0;j<3;j++){
          const x=side*(rx*.68+.115*(j-1)),z=.17+.157*(j%2);
          for(let i=0;i<=j+1;i++){
            const y=.035+i*.045;
            drum([0xc8434a,0xffc26d,0x1c9e9a][j],x,y,z,.083,.044,.083);
            drum(0xffe2bc,x,y+.013,z,.084,.007,.084);
          }
          shade(fixed,x,.012,z,.32,.32);
        }
      }
      flush();
    }
    function chairs(list,scale){
      const seats=node(scene),{ball,box,drum,flush}=batch(seats);
      for(const {x,z,self} of list){
        // 侧席稍向主视角转椅，靠背留在始终朝向镜头的立绘后面。
        const a=Math.atan2(-x,(self?0:3.84)-z),w=(self?1.18:1.22)*scale;
        const ox=(u,v)=>x+Math.cos(a)*u+Math.sin(a)*v;
        const oz=(u,v)=>z-Math.sin(a)*u+Math.cos(a)*v;
        const chair=self?0x7f3545:0x713341;
        shade(seats,x,-1.332,z,w*1.8,1.36);
        box(wood,x,-.61,z,w,.135,.77,0,a);
        ball(chair,x,-.516,z,w*.53,.116,.41,0,a);
        for(const side of [-1,1]){
          for(const dz of [-.31,.31])drum(wood,ox(w*.42*side,dz),-.98,oz(w*.42*side,dz),.054,.73,.054);
          const px=ox(w*.45*side,-.35),pz=oz(w*.45*side,-.35);
          drum(wood,px,-.175,pz,.055,.92,.055);
          ball(gold,px,.334,pz,.074,.089,.074);
        }
        box(wood,ox(0,-.358),-.01,oz(0,-.358),w,.65,.13,0,a);
        box(chair,ox(0,-.352),-.01,oz(0,-.352),w*.89,.54,.154,0,a);
        box(brass,ox(0,-.357),.287,oz(0,-.357),w*.9,.036,.151,0,a);
      }
      flush();return seats;
    }
    return {buildRoom,chairs,texture,batch,node,plane,shade,keep,
      dispose(){for(const item of objects)item.dispose();objects.clear();textures.clear();shapes.clear()}};
  }
  // 鲸帽小水手。前后两面各贴一张名贴，越肩视角也能辨认自己的座位。
  function sailor(kit, parent, index, self) {
    const {node,batch,texture,plane}=kit;
    const body=node(parent), head=node(body,0,.676,0),arms=[];
    const hood=[0x116c9b,0xa23942,0x21776f,0x644497,0xaf592c,0x29718b,0x8b496e,0x447256,0x5f6097][index%9];
    const accent=self?0x38c5d2:0xfac96e, skin=0xffd2a5,ink=0x101f36;
    const suit=batch(body);
    suit.ball(hood,0,-.12,0,.365,.44,.292);
    suit.ball(0xfff6d8,0,-.092,.171,.29,.336,.144);
    suit.drum(0xfff7db,0,.151,0,.355,.098,.309);
    suit.drum(0xcc4245,0,.166,0,.366,.042,.32);
    suit.box(0xe3423d,0,.084,.326,.182,.182,.054,0,0,.785);
    for(const s of [-1,1]){
      suit.ball(0x112744,s*.19,-.424,.163,.167,.116,.287,-.24);
      const arm=node(body,s*.298,.014,0),armParts=batch(arm);
      armParts.ball(hood,s*.097,.002,.107,.135,.147,.258,0,.382*s);
      armParts.drum(0xfff6d8,s*.184,.018,.282,.14,.058,.14,half,.33*s);
      armParts.ball(skin,s*.208,.041,.377,.115,.122,.126);
      armParts.ball(skin,s*.131,.09,.408,.058,.062,.068);
      armParts.flush();arms.push(arm);
    }
    suit.flush();
    const b=batch(head);
    b.ball(hood,0,0,-.036,.589,.533,.523);
    b.ball(0xffe7bd,0,-.072,.269,.476,.381,.261);
    b.ball(skin,0,-.072,.285,.453,.357,.253);
    for(const s of [-1,1]){
      b.ball(hood,s*.556,-.14,-.058,.111,.204,.141,.25,0,.49*s);
      b.ball(accent,s*.115,.519,-.03,.177,.077,.066,0,0,s*.564);
      b.ball(ink,s*.187,-.071,.514,.04,.069,.035,-.1,s*.3);
      b.ball(0xffffff,s*.179,-.05,.545,.015,.016,.01,0,0,0,true);
      b.ball(0xf18478,s*.287,-.151,.473,.069,.033,.021,0,s*.45);
      b.ball(ink,s*.312,.109,.421,.103,.168,.067,.1,.36*s,.61*s);
      b.ball(ink,s*.126,.184,.463,.109,.144,.072,.19,.28*s,-.7*s);
      b.ball(accent,s*.326,.234,-.38,.092,.041,.026,.78,.5*s);
    }
    b.ball(ink,0,-.185,.526,.052,.024,.017);
    b.ball(0xf3756c,0,-.199,.529,.032,.017,.016);
    b.flush();
    const sticker=local=>texture(local?'player':`guest-${index}`,240,96,(c,w,h)=>{
      c.beginPath();c.roundRect(3,3,w-6,h-6,16);
      c.fillStyle='#ffdf83';c.fill();c.strokeStyle='#542534';c.lineWidth=6;c.stroke();
      c.fillStyle='#13253d';c.textAlign='center';c.textBaseline='middle';
      c.font='900 81px Arial,sans-serif';c.fillText(local?'user':`P${index+1}`,120,40);
      c.fillStyle='#fff6c4';c.fillRect(18,10,51,5);
    },true);
    const tag=sticker(self);
    const labelFront=plane(head,tag,0,.352,.519,.556,.218,-.58);
    labelFront.rotation.z=-.108;
    const labelBack=plane(head,tag,0,.156,-.556,.714,.293,-.37,Math.PI);
    labelBack.rotation.z=.099;
    return {body,head,arms,setSeat(local){labelFront.material=labelBack.material=sticker(local)}};
  }
  // 第一人称镜头下，手腕和袖口随镜头移动，挥手与出牌沿用自己的动作时序。
  function sleeves(kit,camera){
    const root=kit.node(camera,0,0,-.64);
    const arms=[-1,1].map(side=>{
      const arm=kit.node(root),b=kit.batch(arm);
      b.ball(0x135783,0,-.157,-.007,.178,.322,.154);
      b.drum(0x298aa2,0,.014,-.007,.185,.118,.153);
      b.drum(0xfff1ce,0,.078,-.007,.183,.063,.153);
      b.drum(0xe99b53,0,.036,-.007,.185,.022,.152);
      b.ball(0xffce9d,0,.19,-.052,.156,.171,.136);
      b.ball(0xffce9d,-side*.125,.226,.013,.074,.102,.074,0,0,side*.54);
      b.flush();return arm;
    });
    root.visible=false;
    return (visible,span,aspect,toss,play)=>{
      root.visible=visible;if(!visible)return;
      root.scale.setScalar(span*.64);
      for(const [i,arm] of arms.entries()){
        const side=i?1:-1,reach=i?toss:play;
        arm.position.set(side*aspect*(.71-.14*reach),-1.135+.216*reach,-.043*reach);
        arm.rotation.set(-.44-.53*reach,0,side*(.52+.13*reach));
      }
    };
  }
  function prop(kit,parent,kind) {
    const root=kit.node(parent), {ball,box,drum,cone,flush}=kit.batch(root);
    if(kind==='tomato'){
      ball(0xed3227,0,0,0,.197,.161,.186);
      for(let i=0;i<5;i++){
        const angle=i*tau/5;
        ball(0x62a63b,.072*Math.sin(angle),.155,.072*Math.cos(angle),.038,.023,.102,.148,angle);
      }
      drum(0x2a762d,0,.187,0,.015,.101,.015,0,0,-.3);
      ball(0xffb39a,.093,.085,.135,.04,.02,.024,.5,.52);
    }else if(kind==='egg'){
      ball(0xfff4d9,0,-.045,0,.149,.181,.15);
      ball(0xfff8e6,0,.023,0,.14,.187,.14);
    }else if(kind==='cake'){
      for(const [y,color] of [[-.116,0xf4ae5b],[-.065,0xfff7df],[-.018,0xff7180],[.033,0xf4ae5b],[.079,0xfff7df]])drum(color,0,y,0,.218,.052,.218);
      for(let i=0;i<7;i++)ball(0xfffaec,.151*Math.sin(i*tau/7),.112,.151*Math.cos(i*tau/7),.06,.042,.057);
      ball(0xef3149,0,.154,0,.07,.075,.07);
      ball(0x509945,.025,.226,0,.059,.016,.035,0,0,.3);
    }else if(kind==='glass'){
      drum(0xad6438,0,0,0,.14,.331,.14);
      for(let i=0;i<9;i++)box(0xeb983a,.137*Math.sin(i*tau/9),.012,.137*Math.cos(i*tau/9),.069,.294,.024,0,i*tau/9);
      for(const y of [-.162,.133])drum(0xffdb88,0,y,0,.16,.035,.16);
      box(0xffcc71,.221,0,0,.044,.2,.054);
      for(const y of [-.09,.09])box(0xffcc71,.182,y,0,.101,.037,.046);
      for(let i=0;i<6;i++)ball(0xfffbe4,.095*Math.sin(i*tau/6),.173,.094*Math.cos(i*tau/6),.082,.064,.078);
      ball(0xfffbe4,0,.191,0,.116,.073,.101);
    }else{
      ball(0xffc02e,0,-.073,0,.204,.15,.175);
      ball(0xffd13a,.069,.103,0,.147,.146,.145);
      ball(0xff7c27,.207,.068,0,.096,.042,.098);
      for(const s of [-1,1]){
        ball(0x162338,.149,.119,s*.112,.023,.026,.018);
        ball(0xffdf5e,-.035,-.049,.145*s,.123,.062,.056,0,0,-.194);
      }
      cone(0xffce45,-.183,-.032,0,.069,.171,.075,0,0,.724);
    }
    flush();root.visible=false;
    return root;
  }
  return {create,paintCanvas,sailor,sleeves,prop};
})();
