'use strict';
// 只从本席规则面板读取公开色彩、可选位置和动作，不推测牌底或隐藏的杯中效果。
window.RoundPieces = (() => {
  const half=Math.PI/2;
  // 杯名和格子按中文原文辨认，画到贴图上时再换成当前语言。
  const raw=el=>window.DeepseaLang?.raw(el)??el?.textContent;
  const colors={回甘:0x4fd8b7,暗流:0xde436a,灵光:0xf8a341};
  function drinks(T,kit,scene){
    const root=kit.node(scene), models=[],liquids=[];
    const cupMaterial=kit.keep(new T.MeshBasicMaterial({color:0xbadafc,transparent:true,opacity:.24,depthWrite:false}));
    const glass=kit.keep(new T.SphereGeometry(.265,22,13,0,2*Math.PI,Math.PI*.386,Math.PI*.615));
    for(let i=0;i<3;i++){
      const x=.738*(i-1),z=-.182,group=kit.node(root,x,0,z);
      kit.shade(group,0,.011,0,.63,.633);
      const base=kit.batch(group);
      base.drum(0xc7eff6,0,.043,0,.179,.047,.179);
      base.drum(0xffbc68,0,.057,0,.169,.027,.169);
      base.drum(0xfbeacd,0,.151,0,.032,.212,.032);
      base.ball(0xfbd784,0,.19,0,.067,.071,.067);
      base.flush();
      const bowl=new T.Mesh(glass,cupMaterial);
      bowl.position.y=.502;group.add(bowl);
      const ring=new T.Mesh(kit.keep(new T.TorusGeometry(.245,.018,6,28)),kit.keep(new T.MeshBasicMaterial({color:0xfff5bc})));
      ring.rotation.x=half;ring.position.y=.596;group.add(ring);
      const material=kit.keep(new T.MeshLambertMaterial({color:0x9172f7}));
      const wine=new T.Mesh(kit.keep(new T.SphereGeometry(.237,20,10,0,2*Math.PI,half,half)),material);
      wine.position.y=.506;group.add(wine);
      const surface=new T.Mesh(kit.keep(new T.CircleGeometry(.237,24)),material);
      surface.rotation.x=-half;surface.position.y=.506;group.add(surface);
      const top=kit.texture('drink'+i,96,96,(c,w,h)=>{
        c.fillStyle='#171839';c.beginPath();c.arc(w/2,h/2,43,0,2*Math.PI);c.fill();
        c.fillStyle='#ffdfa5';c.textAlign='center';c.textBaseline='middle';c.font='bold 64px Georgia,serif';c.fillText(i+1,48,51);
      },true);
      kit.plane(group,top,0,.509,0,.4,.4,-half);
      models.push(group);liquids.push(material);
    }
    let buttons=[];
    root.visible=false;
    function update(view){
      buttons=view.cups||[];root.visible=buttons.length===3;
      for(let i=0;i<3;i++){
        const button=buttons[i];
        if(!button)continue;
        const label=raw(button).trim();
        liquids[i].color.setHex(Object.hasOwn(colors,label)?colors[label]:0x9172f7);
        models[i].scale.setScalar(button.classList.contains('on')?1.185:1);
      }
    }
    function click(ray){
      if(!root.visible)return false;
      const hit=ray.intersectObjects(models,true)[0];
      if(!hit)return false;
      let parent=hit.object;
      while(parent&&parent.parent!==root)parent=parent.parent;
      const button=buttons[models.indexOf(parent)];
      if(button?.isConnected&&!button.disabled)button.click();
      return true;
    }
    return {update,click};
  }
  function orbit(T,kit,scene){
    const root=kit.node(scene,0,.024,-.301), size=1.741;
    const wood=kit.batch(root);
    wood.box(0x774332,0,.041,0,size+.142,.103,size+.142);
    wood.box(0xefbc77,0,.087,0,size+.105,.025,size+.105);
    wood.box(0x0a233a,0,.102,0,size+.072,.016,size+.072);
    wood.flush();
    const board=kit.texture('orbit',640,640,()=>{});
    const surface=kit.plane(root,board,0,.112,0,size,size,-half);
    const c=board.map.image.getContext('2d');
    const gem=kit.keep(new T.CylinderGeometry(.101,.097,.045,12));
    const pieces=kit.keep(new T.InstancedMesh(gem,kit.keep(new T.MeshLambertMaterial({color:0xffffff})),64));
    root.add(pieces);
    const tile=kit.texture('orbit-faces',640,640,()=>{},true);
    const faces=kit.plane(root,tile,0,.161,0,size,size,-half);
    faces.renderOrder=1;
    const fg=tile.map.image.getContext('2d');
    let cells=[],before='';
    root.visible=false;
    function update(view) {
      cells=view.cells||[];root.visible=cells.length===64;
      if(!root.visible)return;
      const id=(window.DeepseaLang?.lang||'')+cells.map(n=>n.className+'|'+raw(n)).join('/');
      if(id===before)return;
      before=id;
      let count=0;
      c.fillStyle='#0c2035';c.fillRect(0,0,640,640);
      fg.clearRect(0,0,640,640);
      cells.forEach((cell,i)=>{
        const row=i>>3,col=i%8,x=col*80,y=row*80,cls=cell.classList;
        const name=raw(cell.querySelector('small'))||'';
        const label=raw(cell).slice(name.length), piece=cell.querySelector('b');
        c.fillStyle=cls.contains('ax0')?'#8d394d':cls.contains('ax1')?'#20647c':
          cls.contains('ring1')?'#573e76':cls.contains('ring2')?'#2c4163':cls.contains('ring3')?'#1e3755':'#1a2c44';
        c.fillRect(x+1,y+1,78,78);
        if(cls.contains('ready')||cls.contains('mark')){
          c.lineWidth=6;c.strokeStyle=cls.contains('mark')?'#ffcf77':'#6bfada';c.strokeRect(x+4,y+4,72,72);
        }
        c.textAlign='center';c.textBaseline='middle';
        c.fillStyle='#f7e6c9c2';c.font='bold 17px Arial';c.fillText(name,x+40,y+16);
        if(piece){
          const m=new T.Matrix4().makeTranslation((col-3.5)*size/8,.136,(row-3.5)*size/8);
          pieces.setMatrixAt(count,m);
          pieces.setColorAt(count,new T.Color(piece.classList.contains('red')?0xf7b4aa:0xaacdee));count++;
          fg.fillStyle=piece.classList.contains('red')?'#721635':'#111e3f';fg.font='bold 29px Arial,sans-serif';
          fg.textAlign='center';fg.textBaseline='middle';fg.fillText(label,x+40,y+41,68);
        }else{
          c.fillStyle=cell.querySelector('.red')?'#ff9990':cell.querySelector('.black')?'#aae7ff':'#ecf5ff';
          c.font='bold 32px Arial,sans-serif';c.fillText(label,x+40,y+49,66);
        }
      });
      pieces.count=count;pieces.visible=count>0;
      pieces.instanceMatrix.needsUpdate=true;
      if(count){pieces.instanceColor.needsUpdate=true;pieces.computeBoundingSphere()}
      board.map.needsUpdate=true;tile.map.needsUpdate=true;
    }
    function click(ray){
      if(!root.visible)return false;
      const hit=ray.intersectObject(surface,false)[0];
      if(!hit)return false;
      const ix=Math.min(7,Math.floor(hit.uv.x*8)),iy=Math.min(7,Math.floor((1-hit.uv.y)*8));
      const button=cells[iy*8+ix];
      if(button?.isConnected&&!button.disabled)button.click();
      return true;
    }
    return {update,click};
  }
  function create(T,kit,scene,mode){
    return mode==='orbit'?orbit(T,kit,scene):mode==='night'||mode==='duel'?drinks(T,kit,scene):null;
  }
  return {create};
})();
