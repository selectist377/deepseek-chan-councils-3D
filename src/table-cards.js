'use strict';
// 漫游和对战共享同一套牌。正反面、纸边和圆角都在同一个几何体里，整副牌只用一张图集。
window.InnCards = (() => {
  const columns = 8, rows = 7, pad = 4;
  const jokers = [52, 53], back = 54;
  const positions = [
    [], [[0,0]], [[0,-2],[0,2]], [[0,-2],[0,0],[0,2]],
    [[-1,-2],[1,-2],[-1,2],[1,2]]
  ];
  positions[5]=[...positions[4],[0,0]];
  positions[6]=[...positions[4],[-1,0],[1,0]];
  positions[7]=[...positions[6],[0,-1]];
  positions[8]=[...positions[7],[0,1]];
  positions[9]=[...positions[4],[-1,-.68],[1,-.68],[-1,.68],[1,.68],[0,0]];
  positions[10]=[...positions[9].slice(0,-1),[0,-1.33],[0,1.33]];
  const labels = Array.from({length:54},(_,i)=>face(i));
  function atlas(T, invalidate, compact=false) {
    const w=compact?120:168, h=compact?168:236;
    const canvas=document.createElement('canvas'), ctx=canvas.getContext('2d');
    canvas.width=columns*(w+2*pad);canvas.height=rows*(h+2*pad);
    const map=new T.CanvasTexture(canvas);
    map.colorSpace=T.SRGBColorSpace;
    map.anisotropy=2;
    const material=new T.MeshBasicMaterial({map});
    const shapes=new Map(), portraits=new Map();
    let closed=false;
    function cell(k,fn) {
      const x=k%columns*(w+2*pad),y=Math.floor(k/columns)*(h+2*pad);
      ctx.save();ctx.translate(x+pad,y+pad);ctx.scale(w/180,h/252);
      ctx.beginPath();ctx.rect(-5,-5,190,262);ctx.clip();
      ctx.fillStyle='#ffe8b6';ctx.fillRect(-7,-7,194,266);
      const paper=ctx.createLinearGradient(0,0,150,252);
      paper.addColorStop(0,'#fffdf4');paper.addColorStop(.6,'#fff6e3');paper.addColorStop(1,'#ffedcc');
      ctx.fillStyle=paper;ctx.fillRect(0,0,180,252);
      ctx.translate(90,126);fn();ctx.restore();map.needsUpdate=true;
    }
    function pip(kind,x,y,r,col,angle=0){
      ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(r/27,r/27);
      ctx.fillStyle=col;ctx.fill(new Path2D(CourtArt.pips[kind]));ctx.restore();
    }
    function paintBack(){
      ctx.fillStyle='#163950';ctx.fillRect(-83,-119,166,238);
      ctx.strokeStyle='#d6ad68';ctx.lineWidth=2;ctx.strokeRect(-78,-114,156,228);
      ctx.save();ctx.beginPath();ctx.rect(-74,-110,148,220);ctx.clip();
      ctx.strokeStyle='#316377';ctx.lineWidth=1.8;
      for(let i=-20;i<=20;i++)for(const flip of [-1,1]){
        ctx.beginPath();ctx.moveTo(i*22-101*flip,-110);ctx.lineTo(i*22+101*flip,110);ctx.stroke();
      }
      ctx.restore();
      ctx.strokeStyle='#ffdd91';ctx.fillStyle='#123047';
      for(const r of [61,53]){
        ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill();ctx.stroke();
      }
      for(let i=0;i<2;i++){
        ctx.beginPath();ctx.moveTo(0,-19);ctx.bezierCurveTo(-23,-57,-52,-20,-42,-17);
        ctx.bezierCurveTo(-19,-21,-8,6,0,2);ctx.bezierCurveTo(8,6,19,-21,42,-17);
        ctx.bezierCurveTo(52,-20,23,-57,0,-19);ctx.fillStyle=i?'#ffd98c':'#74ddda';ctx.fill();
        for(const x of [-59,59])pip(4,x,93,11,'#ffd98c');
        ctx.rotate(Math.PI);
      }
    }
    function print(c, img) {
      const joker=jokers.includes(c), kind=joker?4:Math.floor(c/13);
      const ink=red(c)?'#b32140':'#102941', v=val(c),gold='#e1af69';
      ctx.textAlign='center';ctx.textBaseline='middle';
      if(v>=11||joker||(v===1&&img)){
        ctx.save();
        ctx.beginPath();ctx.ellipse(0,0,58,88,0,0,Math.PI*2);
        ctx.fillStyle=ink;ctx.fill();ctx.strokeStyle=gold;ctx.lineWidth=5;ctx.stroke();ctx.clip();
        if(img){
          const width=205;
          if(v===1)ctx.drawImage(img,-70,-88,140,176);
          else ctx.drawImage(img,-width/2,-83,width,171);
        }else{
          pip(kind,0,0,48,'#ffdf99');
          ctx.fillStyle='#fff4c9';ctx.font='bold 27px Georgia';ctx.fillText(joker?'JOKER':rank(c),0,58);
        }
        ctx.restore();
      }else for(const [x,y] of positions[v]){
        pip(kind,x*31,y*39,v===1?51:v>8?13.5:17,ink,y>0?Math.PI:0);
      }
      for(let side=0;side<2;side++){
        ctx.fillStyle=ink;ctx.font='bold 40px Georgia,serif';
        if(joker){
          ctx.font='bold 22px sans-serif';
          Array.from('JOKER').forEach((a,i)=>ctx.fillText(a,-70,-105+i*20));
          pip(kind,-70,1,14,ink);
        }else{
          ctx.fillText(rank(c),-68,-98,40);pip(kind,-68,-62,15,ink);
        }
        ctx.rotate(Math.PI);
      }
      const design=!img&&CourtArt.enabled(c)&&CourtArt.design(c);
      if(design && window.DeepseaPortraits){
        const key=cast[design[1]][0]+'-'+design[2];
        if(!portraits.has(key)){
          const picture=new Image();
          picture.src=DeepseaPortraits.staticArt(cast[design[1]][0],design[2]);
          portraits.set(key,picture.decode().then(()=>picture,()=>null));
        }
        portraits.get(key).then(picture=>{
          if(!closed&&picture&&CourtArt.enabled(c)){cell(c,()=>print(c,picture));invalidate?.()}
        });
      }
    }
    // 宽、高、厚均为 1，局部 +Z 是正面。背面永远指向花纹格，暗牌从任何方向看都不含牌值。
    function shape(value) {
      const k=Number.isInteger(value)&&value>=0&&value<54?value:back;
      if(shapes.has(k))return shapes.get(k);
      if(k!==back)cell(k,()=>print(k));
      const pos=[],uv=[],index=[],edge=[];
      function vertex(x,y,z,slot,margin=false){
        pos.push(x,y,z);
        const sx=margin?.027:x+.5,sy=margin?.027:.5-y;
        uv.push(((slot%columns)*(w+2*pad)+pad+sx*w)/canvas.width,
          1-(Math.floor(slot/columns)*(h+2*pad)+pad+sy*h)/canvas.height);
        return pos.length/3-1;
      }
      for(let i=0;i<4;i++)for(let j=0;j<=4;j++){
        const angle=Math.PI/2*(i+j/4);
        edge.push([(i===0||i===3?.441:-.441)+.059*Math.cos(angle),(i<2?.458:-.458)+.042*Math.sin(angle)]);
      }
      for(const side of [1,-1]){
        const slot=side>0?k:back,center=vertex(0,0,.5*side,slot);
        for(const [x,y] of edge)vertex(x,y,.5*side,slot);
        for(let i=0;i<edge.length;i++){
          const a=center+1+i,b=center+1+(i+1)%edge.length;
          index.push(center,side>0?a:b,side>0?b:a);
        }
      }
      for(let i=0;i<edge.length;i++){
        const a=edge[i],b=edge[(i+1)%edge.length],start=pos.length/3;
        for(const p of [a,b])for(const z of [-.5,.5])vertex(p[0],p[1],z,back,true);
        index.push(start,start+2,start+3,start,start+3,start+1);
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      g.setIndex(index);g.computeVertexNormals();shapes.set(k,g);
      return g;
    }
    // 更换插画时保留几何体和牌背，防止正在看的牌桌仍使用旧图集。
    function repaint(){
      for(const k of shapes.keys())if(k!==back&&CourtArt.design(k))cell(k,()=>print(k));
      invalidate?.();
    }
    window.addEventListener?.('inn-card-art',repaint);
    cell(back,paintBack);
    return {shape,material,dispose(){
      window.removeEventListener?.('inn-card-art',repaint);
      closed=true;for(const g of shapes.values())g.dispose();
      material.dispose();map.dispose();portraits.clear();shapes.clear();
    }};
  }
  return {atlas, fromLabel:label=>labels.indexOf(label)};
})();
