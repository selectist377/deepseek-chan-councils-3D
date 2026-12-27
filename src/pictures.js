/* 鲸灯画廊。每间厅的三联画按需绘制，只在换厅或切换明暗时刷新贴图。 */
'use strict';
window.InnGallery=(()=>{
  const rooms=['hall','night','classic','duel','orbit','team','referee','salon','guess','solo','mirror','heart','banquet','harmony','pursuit','apparition'];
  const wings=['main','west','east'];
  const titles={
    hall:['鲸落星港','屋檐上的夜航员','风沿杯口转弯','第一次点灯的晚上，鲸鱼游进了酒馆。它把海留在窗外，只带走了屋里的一点光。'],
    night:['沉入第七盏灯','越过半轮月','藏在海底的信','没人肯先开口。灯塔替大家数了七次潮声，最远那艘船终于回了一下灯。'],
    classic:['白帆初至','猫等渡船','蓝瓷第一盏','那封邀请函没有写时间，只说等帆尖擦到月亮。原来早来和迟到的都赶上了。'],
    duel:['绯红海峡','两岸之间','红茶与晚潮','两座岬角隔海争了很久。等潮水退去，才发现它们共用一条石脊。'],
    orbit:['轨道花园','小猫的行星仪','星环浮在茶面','有颗星星故意慢了一格。它想看清楚，身后那道光究竟是不是自己的影子。'],
    team:['双桥之约','钟楼的搭档','分你半壶春天','造桥的人各自从岸边出发。在正中碰头时，他们把最后一块木板做成了长凳。'],
    referee:['潮汐钟楼','第三声铃','不偏不倚','钟停了十分钟。裁判把这十分钟判给了最先注意到海鸥的人。'],
    salon:['风起时放灯','会飞的观众席','杯中的庆典','一盏灯是一句话。大家把灯放得很慢，好给最后那盏留一块安静的夜空。'],
    guess:['望潮台','隔窗猜明天','三片茶叶','观测簿上说今夜无雨。猫却早早收好垫子，在你身旁腾出一个位置。'],
    solo:['纸页上的群岛','馆长下班以后','书架最后一格','你在旧书里找到一张船票。背面那行字写着，一个人也值得为自己留个靠窗的座。'],
    mirror:['候鸟与倒影','另一边的爪印','对坐的空杯','鸟儿问水里的自己该往哪边飞。水面晃了一下，两双翅膀同时指向了故乡。'],
    heart:['蔷薇的回信','屋脊上的邮差','第二颗方糖','她在信封里放了两片花瓣。一片替她说想见你，另一片留给你写回信。'],
    banquet:['灯火不散场','散席后的独奏','留到最后的花','宴会散了，长桌上还留着一小盏灯。替你留座的人把它拨得亮了一点。'],
    harmony:['星河落在琴弦上','猫的休止符','一盏春声','河面上飘来一张谱子，正好缺最后一个音。你将牌扣在桌上，隔岸的琴师听见了，朝你鞠了一躬。'],
    pursuit:['八盏灯上山','猫坐了王座','留给输家的茶','山顶的人说，账要一代一代讨。八盏灯排着队往上走，走到一半，最前面那盏停下来，等最后一盏跟上。'],
    apparition:['月背的天文钟','星屑沾在胡须上','银匙里的满月','天文钟走过零点，月亮在镜中转了个身。住在暗面的两位旅人，终于看见了海。']
  };
  const colors=[
    ['#132943','#208193','#ffc080','#f47c61'],['#10213e','#195174','#9ad9ce','#ff9c59'],
    ['#17466a','#38a5ad','#ffdf93','#f28c53'],['#40223f','#93435b','#fd895a','#f15250'],
    ['#171f48','#555296','#f19d95','#b481d5'],['#102e41','#306968','#e9d987','#ec9959'],
    ['#24244e','#556b8b','#ffc585','#c66870'],['#123a55','#438a91','#fdd294','#ed7761'],
    ['#132846','#3977a6','#abd8e1','#f39e4d'],['#44213e','#905557','#f6ca77','#b96f46'],
    ['#161f47','#516797','#e7baca','#5cc1cd'],['#4d2042','#964965','#ffb493','#d83b61'],
    ['#23213d','#774462','#ffc06f','#db5750'],['#231b42','#753960','#ffc692','#f07577'],
    ['#2a1738','#8a3350','#ffbf7d','#f0654f'],['#161642','#395baf','#ffdd97','#b89af3']
  ];
  // 三幅画共用一个主题。从牌桌走到侧厅，会读到同一晚的另外两段见闻。
  const sideNotes=[
    ['守桥的人问猫，最后一班船开走了，你在等谁？猫把尾巴挪开一点，露出一小方还温着的屋瓦。','两只水鸟把落日晚霞折成翅膀。它们一低头，杯口就泛起一圈金光。'],
    ['钟楼偷走了半轮月，藏在分针背后。猫每等一分钟，墙上的影子就长出一点耳朵。','信封在水底躺了七年。你刚说出她的名字，封口的玫瑰就开了。'],
    ['热气球的篮子里只放着一只空碗。每到一个港口，就有人往里面添一条鱼。','摩天轮转过一圈，杯里那片茶叶也转过一圈。第一次来的客人说，想再坐一次。'],
    ['望远镜借给了对岸。今晚谁先眨眼，只有坐在中间的猫才知道。','鲸鱼翻身的时候，两岸的茶都荡出一点。大家只好挨得近些，合用一块餐巾。'],
    ['猫用爪子拨开书页，掉出一小串星星。它把最亮的一颗推给了你。','海上的灯塔一明一暗。你舀起杯中那束光，发现它恰好是今晚缺的那颗星。'],
    ['两只水鸟轮流衔着一根细枝。猫守了一夜，想看看它们会把家安在哪一岸。','帆船带来一包新茶。船长说，冲第一遍给自己，第二遍要分给那个肯等你的人。'],
    ['信里是一张空白的裁决书。猫想了很久，在两边各按下一枚同样大小的爪印。','两座山把晚霞分得很匀，只有壶嘴偏向你这边。她轻声说，这杯算我请。'],
    ['猫有一张整晚的票。每转到最高处，它就看一眼牌桌，看看刚才那句话是谁说的。','几个人把杯子碰在一起。远处那颗星也摇了摇，像是终于轮到它发言。'],
    ['那道白浪会变成鲸鱼吗？猫把爪子压在答案上，等你猜完才放开。','三片茶叶浮在杯里，两片向左，一片向右。你们沿桥走到尽头，果然看见了分岔的路。'],
    ['守塔的猫交还了钥匙，却没关最后一盏灯。它把你借走的那本书留了个空位。','钟声响过，书架后传来杯碟轻碰的声音。原来还有人和你读到了同一页。'],
    ['小船驶过时，猫隔着水朝船尾挥爪。倒影也朝它挥了一下，慢了半拍。','气球一只接一只升空。她给对面的空杯里也添了茶，说等落地就有人来。'],
    ['猫叼着回信翻过两座山。到你窗前时，它把信藏到身后，先讨了一声晚安。','她用望远镜找你说的那颗星。等她回过头，第二颗方糖已经在你的杯子里化开了。'],
    ['乐队收起了琴，猫却还在跟着星环打拍子。那首曲子只剩你听得见。','收桌的人把最后一朵花夹进书里。明天翻到这一页，还会闻到今晚的茶香。'],
    ['指挥刚抬手，猫就按住了她的袖口。全场静了四拍，连雨也在等下一句。','花瓣落在杯沿，轻轻响了一下。她把小银匙递给你，让你为这首春天的曲子伴奏。'],
    ['王座空了一夜，猫跳上去打了个盹。第二天讨债的人到了，没人敢叫醒它，只好先坐下喝茶。','她把最烫的那杯留给刚输掉的人。喝完再算账，她说，两百点的债，不差这一盏茶的工夫。'],
    ['猫朝着星盘扑了一下。三颗星星没躲开，乖乖在它的胡须上排成一行。','茶杯里是弯月，银匙里却有圆月。她笑着说，慢一点喝，两种月色都来得及看。']
  ];
  const record=(id,wing)=>{
    const i=rooms.indexOf(id),zone=wings.indexOf(wing);
    if(i<0||zone<0)return null;
    return {id,wing,i,zone,key:id+'.'+wing,title:titles[id][zone],story:zone?sideNotes[i][zone-1]:titles[id][3]};
  };
  function rng(seed){
    let n=seed|0;
    return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);
  }
  const tau=Math.PI*2;
  function pen(c){
    const ink=(fill,stroke,width=2,p)=>{
      if(fill){c.fillStyle=fill;p?c.fill(p):c.fill()}
      if(stroke){c.strokeStyle=stroke;c.lineWidth=width;p?c.stroke(p):c.stroke()}
    };
    const path=(d,fill,stroke,width)=>ink(fill,stroke,width,new Path2D(d));
    const oval=(x,y,w,h,fill,stroke,width=2,a=0)=>{
      c.beginPath();c.ellipse(x,y,w,h,a,0,tau);ink(fill,stroke,width);
    };
    const dot=(x,y,r,fill,stroke,width)=>oval(x,y,r,r,fill,stroke,width);
    const rect=(x,y,w,h,fill)=>{c.fillStyle=fill;c.fillRect(x,y,w,h)};
    const line=(x,y,u,v,col,width=2)=>{c.beginPath();c.moveTo(x,y);c.lineTo(u,v);ink(null,col,width)};
    const group=(x,y,s,fn,angle=0)=>{c.save();c.translate(x,y);c.rotate(angle);c.scale(s,s);fn();c.restore()};
    const star=(x,y,r,color,angle=0)=>group(x,y,r,()=>path('M0 -1 Q.055 -.13 .22 -.1 L.78 0 Q.09 .035 .06 .38 L0 1 Q-.08 .13 -.24 .09 L-.78 0 Q-.12 -.05 -.08 -.3Z',color),angle);
    const grad=(x,y,u,v,...colors)=>{
      const g=c.createLinearGradient(x,y,u,v);
      colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
      return g;
    };
    return {ink,path,oval,dot,rect,line,group,star,grad};
  }
  function paint(c,w,h,picture,lit){
    if(!picture||typeof Path2D==='undefined')return;
    const {i,zone}=picture,style=(i+zone*5)%13,seed=rng(40001+i*43+zone*101);
    const {path,oval,dot,rect,line,group,star,grad}=pen(c);
    const [ink,mist,sand,accent]=colors[i];
    const black='#0b2034',deep='#102c40',gold=lit?'#ffdf94':'#f4d099',ivory=lit?'#fff4c3':'#fff0cf';
    const teal=lit?'#68d4ce':'#8ce3cf',water=lit?'#165068':mist;
    c.save();c.scale(w/960,h/600);c.lineJoin='round';c.lineCap='round';
    rect(0,0,960,600,grad(0,0,0,435,...(lit?[black,ink,'#21728b','#ffb371']:[ink,mist,sand])));
    const sunX=[685,295,676,530,668,323,670,669,315,668,492,653,305][style],sunY=202+((i*37)%87);
    const halo=c.createRadialGradient(sunX,sunY,1,sunX,sunY,260);
    halo.addColorStop(0,lit?'#fff8e9bd':'#ffebaece');halo.addColorStop(1,'#ffcb7800');rect(0,0,960,600,halo);
    // 天幕、星辉和同心铜线。
    for(let j=0;j<145;j++){
      const x=26+seed()*909,y=20+seed()*312,r=seed();
      if(r>.917)star(x,y,4+seed()*7,ivory);
      else dot(x,y,1+r,lit?'#fff4cbad':'#ffedbe65');
    }
    for(const r of [126,132,165,232])dot(sunX,sunY,r,null,'#fff3b54a',1.5);
    dot(sunX,sunY,lit?85:100,ivory);
    if(lit){
      dot(sunX-28,sunY-21,77,ink);
      star(sunX+3,sunY-5,32,gold);
    }
    for(let j=0;j<22;j++){
      const y=100+seed()*249,x=seed()*1100-120;
      group(x,y,.39+seed()*.92,()=>{
        path('M-121 2 Q-80 0 -55 -7 Q-35 -23 -19 -12 Q15 -49 44 -15 Q78 -18 96 -5 L175 1 Q72 8 -121 2',lit?'#b8dcd625':'#fff0c941');
        line(-91,10,92,10,'#ffefc780',1.3);
      });
    }
    for(let j=0;j<3;j++){
      c.beginPath();c.moveTo(0,502);
      let peak=270+j*45;
      for(let x=-10;x<=1030;x+=44){
        const y=peak+(1-Math.abs(x-480)/490)*90+seed()*46;
        c.lineTo(x,y);c.lineTo(x+15,y+14);
      }
      c.lineTo(980,504);c.closePath();c.fillStyle=[mist+'74',ink+'a9',deep][j];c.fill();
    }
    const level=405;
    rect(0,level,960,200,grad(0,level,0,610,water,ink,black));
    for(let j=0;j<365;j++){
      const x=seed()*960,y=level+seed()*198;
      const b=Math.abs(x-sunX)<(y-level)*.48+24;
      line(x,y,x+4+seed()*(b?38:72),y,b?'#ffde96be':'#b5eede39',b?2+seed()*3:1+seed());
    }
    function gull(x,y,s){
      group(x,y,s,()=>path('M-36 -12 Q-17 -14 0 1 Q15 -14 35 -11 Q16 -9 0 8 Q-14 -9 -36 -12',ivory));
    }
    function bloom(x,y,s,shade=accent){
      group(x,y,s,()=>{
        for(let j=0;j<8;j++)oval(27*Math.cos(j*tau/8),27*Math.sin(j*tau/8),28,14,shade,ivory,1.1,j*tau/8);
        dot(0,0,19,ink,gold,3);star(0,0,14,ivory);
      });
    }
    function beam(x,y,angle){
      group(x,y,1,()=>path('M0 -6 L670 -100 L670 96 L0 6Z',grad(0,0,660,0,'#ffedacb0','#ffdf9300')),angle);
    }
    function cabin(x,y,s,col){
      group(x,y,s,()=>{
        rect(-39,-73,78,73,col);
        path('M-53 -68 L-7 -109 L50 -68Z',deep,gold,2.6);
        rect(-24,-54,14,30,gold);rect(7,-54,14,30,lit?ivory:mist);rect(-4,-18,15,18,black);
      });
    }
    // 三厅交错挂画。每幅主景都有各自的剪影、透视和装饰线。
    function whale(){
      group(424,286,1.08,()=>{
        path('M-284 22 Q-245 -119 -48 -84 Q83 -64 162 7 Q200 31 222 -30 Q247 -108 343 -125 Q313 -47 250 -26 Q315 -31 354 30 Q283 51 230 2 Q188 111 40 78 Q-65 167 -224 100 Q-278 84 -284 22Z',grad(0,-90,0,126,mist,deep,black),gold,4);
        path('M-283 30 Q-143 99 -31 46 Q-43 113 -146 117 Q-254 117 -283 30Z',teal,gold,2.8);
        for(let j=0;j<10;j++)path('M'+(-266+23*j)+' '+(49+16*Math.sin(j*.48))+' Q'+(-235+21*j)+' 95 '+(-206+j*15)+' 106',null,deep,2);
        path('M-32 8 Q28 60 104 136 Q13 143 -55 62',ink,gold,3);
        dot(-145,7,11,gold);dot(-143,6,7,deep);dot(-146,3,2.5,ivory);
        for(let j=0;j<13;j++)star(-89+j*17,-14+24*Math.sin(j*.63),j%4===0?10:4,gold);
        for(let j=0;j<7;j++)dot(-187+j*21,-110-Math.sin(.54*j)*32,j%3*3+4,null,teal,2.6);
      },-.15);
      for(let i=0;i<3;i++)gull(123+i*65,164-i*35,.64+i*.11);
    }
    function tower(clock){
      const x=clock?423:637;
      path('M0 498 Q234 466 312 416 L538 361 L881 429 L960 455 L960 506 Q564 449 260 517Z',black);
      for(let k=0;k<6;k++)cabin(235+k*90,435-(k%3)*9,.6+seed()*.5,k%2?ink:accent);
      group(x,405,1,()=>{
        if(!clock)beam(0,-259,lit?-.25:-.13+Math.PI);
        path('M-72 12 L-37 -240 L37 -240 L72 12Z',ivory,gold,4);
        for(let j=0;j<3;j++){
          const y=-212+75*j,b=40+10*j;
          path(`M-${b} ${y} l${b*2+3} 20 l4 29 l-${b*2+12} -20 Z`,clock?ink:accent);
        }
        path('M0 -240 L37 -240 L72 12 H0Z','#14274563');
        rect(-65,-241,130,12,deep);rect(-58,-250,116,8,gold);
        rect(-40,-307,80,57,black);rect(-32,-298,64,43,gold);
        for(let j=-1;j<2;j++)line(j*19,-299,j*19,-254,ink,4);
        path('M-62 -307 L0 -358 L62 -307Z',accent,gold,4);star(0,-366,15,ivory);
        path('M-15 0 V-43 A15 15 0 0 1 15 -43 V0Z',deep,gold,3);
        if(clock){
          dot(0,-168,73,black,gold,5);dot(0,-168,63,ink,gold,1);
          for(let k=0;k<12;k++)dot(51*Math.cos(k*tau/12),-168+51*Math.sin(k*tau/12),3.7,gold);
          line(0,-168,lit?30:-35,-191,ivory,5);line(0,-168,7,-125,ivory,4);dot(0,-168,7,gold);
        }
      });
      gull(238,173,1.1);gull(170,203,.8);
    }
    function sail(x,y,s,flip){
      group(x,y,s,()=>{
        if(flip)c.scale(-1,1);
        path('M-198 -32 Q-26 0 201 -44 L138 16 H-149Z',black,gold,4);
        line(-16,-13,-16,-321,gold,7);line(97,-21,97,-235,gold,6);
        path('M-27 -305 Q-105 -232 -190 -54 Q-81 -78 -27 -41 Q-78 -144 -27 -305Z',grad(-165,-169,-35,-135,sand,ivory),gold,3);
        path('M-6 -299 Q4 -123 6 -38 Q47 -74 90 -55Z',accent,gold,2);
        path('M106 -215 Q187 -147 203 -72 Q152 -83 108 -63Z',ivory,gold,3);
        path('M-21 -320 Q38 -348 74 -310 L45 -313 L66 -296 Q14 -319 -21 -297Z',accent);
        for(let j=-3;j<4;j++)dot(j*38,-10,5,ivory);
        star(-95,-132,33,ink);
        oval(0,22,201,5,'#ffefc580');
      });
    }
    function planet(){
      const x=418,y=247;
      group(x,y,1,()=>{
        for(let j=0;j<3;j++)oval(0,0,301+j*55,95+j*16,null,j?gold+'85':gold,2.6);
        dot(0,0,152,grad(-10,-150,12,153,gold,accent,mist,ink),ivory,3);
        c.save();c.beginPath();c.arc(0,0,152,0,tau);c.clip();
        for(let j=-4;j<=6;j++)path(`M-170 ${j*22-11} Q-46 ${j*22+25} 182 ${j*22-19}`,null,j%2?gold+'80':ink+'55',j%3?4:9);
        c.restore();
        for(const r of [265,280,294])path(`M-${r} 0 A${r} 94 0 0 0 ${r} 0`,null,r===280?gold:ivory,r===280?12:2.5);
        dot(-238,106,29,teal,gold,3);dot(310,-75,22,accent,gold,3);star(317,-77,12,ivory);
      },-.33);
    }
    function bridge(){
      const stone=grad(0,223,0,475,accent,ink,black);
      for(let k=0;k<2;k++){
        group(479,258+k*65,k?.96:1.12,()=>{
          path('M-506 -14 H506 V135 H464 C405 -12 104 -16 47 135 H-47 C-104 -16 -405 -12 -464 135 H-506Z',stone,gold,4);
          line(-506,-23,506,-23,gold,4);
          for(let j=-12;j<=12;j++)line(j*41,-23,j*41,-51,deep,6);
          line(-506,-48,506,-48,accent,6);
          for(const dx of [-390,0,390]){
            rect(dx-35,-97,70,80,black);
            path(`M${dx-63} -96 l63 -58 63 58Z`,ink,gold,3);rect(dx-14,-82,28,53,gold);
          }
        });
      }
      sail(655,480,.305,false);
    }
    function balloon(x,y,s){
      group(x,y,s,()=>{
        path('M-37 116 Q-153 0 -127 -90 C-93 -212 93 -212 127 -90 Q153 0 37 116Z',accent,ivory,4);
        path('M-26 116 Q-157 -140 0 -184 Q-62 -80 -8 116Z M26 116 Q157 -140 0 -184 Q62 -80 8 116Z',ivory,gold,2);
        path('M-123 -76 Q0 0 123 -76 Q122 -48 107 -20 Q0 46 -107 -20Z',deep,gold,4);
        for(let n=-2;n<=2;n++)star(n*43,-15-5.7*n*n,14,gold);
        line(-37,116,-21,158,gold,4);line(37,116,21,158,gold,4);rect(-23,155,46,31,ink);rect(-26,155,52,7,ivory);
      });
    }
    function scope(){
      group(550,340,.95,()=>{
        path('M-65 179 L23 -67 L104 177 M23 -67 L-2 200',null,black,20);
        path('M-65 179 L23 -67 L104 177 M23 -67 L-2 200',null,gold,5);
        group(23,-71,1,()=>{
          rect(-215,-14,430,28,ink);rect(-163,-31,349,62,accent);rect(-259,-50,232,100,deep);
          for(const x of [-261,-214,-42,-19,132,177]){const h=x<-35?56:36;rect(x,-h,12,h*2,gold)}
          oval(-260,0,16,53,teal,ivory,3);
          star(-118,0,32,gold);
        },.58);
        dot(23,-45,32,ink,gold,5);dot(23,-45,14,gold);
      });
      path('M0 542 Q343 432 960 515 V610 H0Z',deep);
      for(let j=0;j<6;j++)gull(108+j*46,336-Math.sin(j)*21,.57);
    }
    function book(){
      group(476,391,1,()=>{
        path('M0 61 Q-109 -17 -306 18 L-294 -125 Q-97 -182 0 -42 Q104 -178 273 -138 L318 28 Q111 -21 0 61Z',accent,gold,6);
        for(let k=0;k<2;k++){
          c.save();if(k)c.scale(-1,1);
          for(let j=0;j<5;j++)group(0,-j*8,1,()=>{
            path('M0 28 Q-97 -64 -269 -9 L-251 -124 Q-92 -160 0 -35Z',ivory,ink,2);
          });
          for(let j=0;j<5;j++)path(`M-203 ${-138+j*14} q88 -2 162 44`,null,mist,3);
          c.restore();
        }
      });
      for(let j=0;j<8;j++){
        const x=236+j*62,y=136+Math.sin(j*1.6)*51;
        group(x,y,.32+j*.045,()=>{
          path('M-39 -38 Q0 -21 46 -37 L30 30 Q0 54 -44 22Z',j%2?gold:ivory,accent,3);
          for(let n=-1;n<2;n++)line(-22,n*12,26,n*12,mist,3);
        },j*.42-.7);
      }
    }
    function swan(x,y,s,flip){
      group(x,y,s,()=>{
        if(flip)c.scale(-1,1);
        path('M-103 20 Q-8 4 9 -70 C64 -196 -92 -147 -6 -225 Q42 -254 81 -209 Q64 -159 14 -186 C113 -75 77 62 -94 71 Q-207 74 -257 -74 Q-188 -94 -103 20Z',flip?teal:ivory,gold,4);
        path('M70 -219 L118 -190 L66 -197Z',accent,black,2);dot(43,-214,5,black);
        path('M-3 -58 Q-139 -210 -275 -167 Q-179 -128 -136 -20 Q-57 58 2 -20Z',flip?mist:sand,gold,4);
        for(let j=0;j<5;j++)path(`M-${91+j*19} -${45+j*24} Q-41 -35 -16 -40`,null,ivory,3);
      });
    }
    function rose(x,y,s){
      group(x,y,s,()=>{
        path('M-169 -92 L0 58 L169 -92 L184 130 H-184Z',ivory,gold,4);
        path('M-164 -95 L0 -214 L165 -95 L0 54Z',ink,gold,3);
        for(let j=0;j<8;j++){
          const a=j*tau/8;
          oval(92*Math.cos(a),-84+48*Math.sin(a),88,33,teal,ivory,2,a);
        }
        for(let j=0;j<18;j++){
          const a=j*2.41,r=114-j*6;
          oval(.68*r*Math.cos(a),-92+.68*r*Math.sin(a),r*.75,r*.49,j%2?accent:'#cd455d','#ffcaa0',3,a+.9);
        }
        path('M-185 128 L0 -18 L185 128Z',sand,accent,3);
        dot(0,24,37,accent,gold,3);star(0,24,24,ivory);
      },-.12);
    }
    function carnival(){
      group(423,288,1.04,()=>{
        path('M-99 146 L0 -12 L109 146',null,black,25);
        for(const r of [164,151,100,44])dot(0,0,r,null,gold,4);
        for(let j=0;j<16;j++){
          const x=Math.cos(j*tau/16)*164,y=Math.sin(j*tau/16)*164;
          line(0,0,x,y,ivory,3);dot(x,y,21,j%2?accent:teal,gold,3);dot(x,y,9,black);
          star(x*1.2,y*1.2,9,ivory);
        }
        dot(0,0,38,black,gold,5);star(0,0,31,gold);
      });
      for(let j=0;j<12;j++)cabin(68+j*82,461,.66+seed()*.2,j%2?accent:mist);
    }
    function nightMusic(){
      // 中厅金琴、西厅休止、东厅奏鸣。保留各自的前景故事。
      if(!zone){
        group(405,324,1,()=>{
          path('M-182 -173 C-82 -78 -78 -239 37 -188 Q92 -157 142 -182 L160 -150 C75 -86 -36 -140 -99 -94 L-110 114 L-156 117Z',
            grad(-125,-152,95,-85,accent,ink),gold,8);
          path('M-124 103 Q8 24 135 -168 L179 -176 Q108 49 -44 127 L-125 131Z',ink,gold,7);
          for(let j=0;j<12;j++){
            const x=-86+j*17,y=-108-(j>6?20:j*6);
            line(x,y,x,91-Math.pow(j,1.33)*7,j%3===0?ivory:gold,2.7);
            dot(x,y,4,ivory);
          }
          for(const [x,y] of [[-174,-174],[153,-170],[-126,101]]){dot(x,y,22,ink,gold,5);star(x,y,16,ivory)}
          path('M-181 140 L-157 113 -48 109 -19 141Z',ink,sand,5);
        });
      }else if(zone===1){tower(true);gull(340,173,1.25)}
      else{sail(383,419,.97,true);swan(550,405,.47,true)}
      for(let i=0;i<5;i++)path('M34 '+(270+i*11)+' Q285 '+(103+i*11)+' 514 '+(282+i*11)+' T926 '+(178+i*11),null,gold+'94',2);
      for(const [x,y] of [[141,247],[214,211],[556,328],[643,333],[752,287],[837,256]])group(x,y,1,()=>{
        oval(0,0,17,12,gold,black,1,-.36);
        line(14,-3,14,-65,ivory,4);path('M14 -65 Q22 -60 37 -49 L39 -35 Q21 -42 14 -44Z',gold);
      });
    }
    function cape(){
      for(let j=0;j<2;j++){
        c.save();if(j)c.transform(-1,0,0,1,960,0);
        const cliff=j?'M0 92 L125 109 195 228 291 255 321 360 439 445 0 461Z':'M0 157 L94 143 141 194 295 203 374 403 0 467Z';
        path(cliff,grad(0,165,104,412,accent,ink,black),sand,5);
        c.clip(new Path2D(cliff));
        for(let k=0;k<13;k++)line(k*30,144,100+k*30,459,'#ffb48e59',seed()*27);
        c.restore();
      }
      sail(497,455,.52,false);gull(325,162,1);gull(386,120,.8);
    }
    if(zone){c.save();c.translate(zone===1?151:42,zone===1?34:57);c.scale(.83,.83)}
    function ascent(){
      // 王座在山顶，八盏灯沿之字路往上走。
      path('M96 470 L298 262 358 296 480 104 604 300 668 254 880 470Z',grad(0,120,0,470,accent,ink,black),gold,4);
      path('M480 104 L428 190 468 178 486 214 520 176 540 198Z',sand);
      group(480,96,1,()=>{path('M-34 0 L-42 -46 L-18 -24 L0 -62 L18 -24 L42 -46 L34 0Z',gold,black,2);dot(0,-70,5,ivory)});
      const way=[[262,452],[352,424],[446,398],[540,372],[470,336],[404,300],[456,258],[500,214]];
      c.beginPath();way.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.strokeStyle='#ffe0a066';c.lineWidth=7;c.stroke();
      way.forEach(([x,y],i)=>{const s=1-i*.075;line(x,y,x,y-34*s,gold,3);dot(x,y-38*s,17*s,'#ffd98a44');dot(x,y-38*s,8*s,ivory)});
    }
    function moonDial(){
      group(483,285,1,()=>{
        for(const r of [163,181,206]){c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.strokeStyle=gold;c.lineWidth=3;c.stroke()}
        for(let i=0;i<60;i++){
          c.rotate(Math.PI/30);line(0,-181,0,i%5?-174:-165,gold,i%5?2:4);
          if(!(i%5))dot(0,-193,5,ivory);
        }
        dot(0,0,151,ivory);dot(30,-17,130,ink);
        path('M-10 0 L0 -42 L10 0 L39 10 L10 20 L0 56 L-10 20 L-39 10Z',gold);
        for(let i=0;i<4;i++)dot(69+i*11,-14-i*22,3,ivory);
      });
    }
    if(picture.id==='apparition')moonDial();else if(picture.id==='harmony')nightMusic();else if(picture.id==='pursuit')ascent();else [whale,()=>tower(false),()=>{sail(414,430,1.05,false);sail(723,464,.49,true);gull(622,108,.87)},cape,planet,bridge,
      ()=>tower(true),()=>{balloon(404,252,.91);balloon(672,342,.47);balloon(198,312,.31)},scope,book,
      ()=>{swan(385,373,.81,false);swan(575,373,.81,true)},()=>rose(436,294,1.09),carnival][style]();
    if(zone)c.restore();
    // 西厅以猫和栏杆为前景；东厅有茶器和应季花枝。
    if(zone===1){
      rect(0,490,960,110,black);rect(0,490,960,7,gold);rect(0,505,960,12,accent);
      for(let j=1;j<=12;j++){rect(j*75,516,18,86,ink);dot(j*75+9,541,5,gold)}
      group(160,493,.94,()=>{
        path('M-43 3 C-160 3 -110 -121 -199 -83 C-206 -47 -178 -70 -161 -27 Q-128 53 -25 27Z',black,gold,2);
        path('M-68 1 Q-92 -85 -46 -143 L-67 -164 L-64 -257 L-21 -225 Q18 -235 46 -221 L94 -242 L70 -163 L46 -148 Q99 -69 91 0Z',black,gold,3.5);
        path('M-52 -144 Q11 -107 64 -145 L68 -123 Q32 -83 -55 -122Z',accent,gold,2);
        dot(49,-109,13,gold);star(46,-108,7,ink);
        line(64,-177,103,-183,gold,2);line(64,-167,111,-165,gold,2);
        for(let j=0;j<4;j++)star(74+j*31,-251-seed()*37,6+seed()*7,ivory);
      },-.045*i+.22);
    }else if(zone===2){
      path('M0 558 Q442 425 960 479 V600 H0Z',deep);
      group(738,484,1,()=>{
        for(let j=0;j<5;j++){
          const a=seed()*1.8+.14;
          group(65,0,1,()=>{
            path('M0 0 Q-8 -155 44 -231',null,teal,5);
            oval(-10,-129,68,16,water,teal,2,.93);oval(38,-141,51,14,mist,teal,2,-.92);
            bloom(45,-232,.46+.45*seed(),j%2?accent:gold);
          },a-1);
        }
        oval(-25,23,166,25,ink,gold,4);oval(-25,12,151,21,ivory);
        oval(70,-58,40,36,null,ink,17);oval(70,-58,40,36,null,gold,7);
        path('M-141 -103 L57 -103 Q52 56 -40 20 Q-130 55 -141 -103Z',ink,gold,4);
        oval(-42,-103,99,19,ivory,gold,5);oval(-42,-102,84,12,accent);
        for(let j=-1;j<=1;j++)star(-43+j*44,-46,14-4*Math.abs(j),gold);
        for(let j=0;j<3;j++)path(`M${-24-j*21} -132 q-32 -30 0 -72 t-11 -63`,null,'#fff7d5a4',4);
      });
    }else{
      path('M0 472 L42 482 148 542 274 547 459 605 H-2Z M960 469 L850 511 721 549 574 606 H960Z',black);
      for(let k=0;k<2;k++){
        c.save();if(k)c.transform(-1,0,0,1,960,0);
        for(let j=0;j<17;j++){
          const x=10+seed()*265,r=35+seed()*53;
          oval(x,495+x*.36-seed()*53,11+seed()*9,r,ink,water,2,-.15+seed());
          if(j%4===0)star(x,420+x*.36,r*.19,gold);
        }
        c.restore();
      }
    }
    for(let j=0;j<1400;j++){
      const x=seed()*960,y=seed()*600;
      rect(x,y,1+seed()*2,1,seed()>.5?'#ffeed926':'#0a153229');
    }
    for(const inset of [14,22]){
      c.strokeStyle=inset===14?gold:gold+'90';c.lineWidth=inset===14?3:1;
      c.strokeRect(inset,inset,960-inset*2,600-inset*2);
    }
    for(const [x,y] of [[30,30],[930,30],[30,570],[930,570]]){
      dot(x,y,19,deep,gold,2);star(x,y,16,gold);
    }
    for(const x of [370,480,590])star(x,553,x===480?21:10,ivory);
    line(388,553,459,553,gold,1);line(500,553,576,553,gold,1);
    c.restore();
  }
  function fabric(c,w,h,i){
    if(typeof Path2D==='undefined')return;
    const {path,oval,dot,rect,line,group,star,grad}=pen(c);
    const [dark,base,,edge]=colors[i];
    c.save();c.scale(w/256,h/512);
    rect(0,0,256,512,grad(0,0,0,512,'#101d34',dark,base,dark));
    rect(0,0,256,512,'#0a1c34a6');
    const stitch='#9ce7e832',wire='#ffdc992b';
    for(let u=-1;u<=5;u++)for(let j=-1;j<=4;j++){
      const x=j*128+(u%2)*64,y=58+u*96;
      group(x,y,.99,()=>{
        path('M-63 0 Q-13 -27 0 -91 Q13 -27 63 0 Q13 27 0 91 Q-13 27 -63 0Z',null,stitch,1.2);
        for(const s of [-1,1]){
          c.save();c.scale(s,1);
          path('M0 38 Q42 19 23 -16 Q4 -28 9 -4 Q11 3 16 -1 Q20 -6 14 -10',null,wire,1.8);
          path('M0 -20 C-3 -46 20 -42 12 -26 Q7 -20 0 -20Z',edge+'33',wire,1.2);
          c.restore();
        }
        if(i===13){oval(-3,7,6,4,edge+'b4');line(2,7,2,-11,'#e9c9869e',2);line(2,-11,8,-7,'#e9c9869e',2)}else star(0,3,i%2===0?15:11,'#ffdd9c55');
        dot(0,51,2.5,'#ffbd6d55');
      });
    }
    for(const y of [0,512])group(0,y,1,()=>{
      if(y)c.scale(1,-1);
      rect(0,0,256,24,'#0c193b8e');
      for(const a of [5,19,24])line(0,a,256,a,'#e2b9779c',1.7);
      for(let j=0;j<8;j++)star(16+j*32,12,5,'#f2cc88a1');
    });
    c.restore();
  }
  function vault(c,w,h,i){
    if(typeof Path2D==='undefined')return;
    const {path,oval,dot,rect,line,group,star,grad}=pen(c);
    const [dark,base]=colors[i],gold='#ca9560',trim='#96704f';
    c.save();c.scale(w/420,h/420);
    rect(0,0,420,420,grad(0,0,420,420,'#201b35',dark,'#261c32'));
    const glow=c.createRadialGradient(210,210,8,210,210,229);
    glow.addColorStop(0,base+'bc');glow.addColorStop(1,'#14152900');rect(0,0,420,420,glow);
    for(let k=0;k<3;k++){
      c.lineWidth=k===0?7:2;c.strokeStyle=k===1?gold:trim;
      c.strokeRect(7+9*k,7+9*k,406-18*k,406-18*k);
    }
    group(210,210,1,()=>{
      for(let n=0;n<4;n++){
        c.rotate(tau/4);
        path('M-185 -45 Q-148 -76 -144 -145 Q-76 -148 -45 -185 L-185 -185Z',dark,gold,2);
        path('M-175 -93 Q-162 -161 -94 -175 M-147 -110 L-115 -115 -110 -147',null,trim,3);
        star(-151,-151,17,gold,.8);
        for(const dx of [-61,0,61])star(dx,-162,dx?8:19,gold);
      }
      for(const radius of [139,131,91,58,31])dot(0,0,radius,null,radius===91?trim:gold,radius===131?3:1.4);
      for(let n=0;n<16;n++){
        c.rotate(tau/16);
        const l=n%2?84:121;
        path('M0 0 L-18 -43 L0 -'+l+' L18 -43Z',n%2?dark:base,gold,1.5);
        path('M0 0 L0 -'+l+' L18 -43Z','#291c395c');
        dot(0,-100,3,gold);
      }
      dot(0,0,33,dark,gold,3);
      star(0,0,26,'#f2cc8d');
    });
    c.restore();
  }
  return {rooms,wings,record,paint,fabric,vault};
})();
