(()=>{
'use strict';
// A8 is 0. Trace each square ring clockwise, beginning at its NW corner.
const cells=Array.from({length:64},(_,i)=>i),cols='ABCDEFGH',xy=(x,y)=>8*y+x;
const X=i=>i%8,Y=i=>Math.floor(i/8),square=i=>cols[X(i)]+(8-Y(i));
const axes=[cells.filter(i=>X(i)===Y(i)),cells.filter(i=>X(i)+Y(i)===7)];
const axis=i=>X(i)===Y(i)?0:X(i)+Y(i)===7?1:-1;
const ring=[],spin=[],back=[],step=[];
for(let a=0;a<4;a++){
  const z=7-a,track=[];
  for(let k=a;k<z;k++)track.push(xy(k,a));
  for(let k=a;k<z;k++)track.push(xy(z,k));
  for(let k=z;k>a;k--)track.push(xy(k,z));
  for(let k=z;k>a;k--)track.push(xy(a,k));
  track.forEach((i,n)=>{
    ring[i]=4-a;step[i]=track[(n+1)%track.length];
    spin[i]=track[(n+2)%track.length];back[spin[i]]=i;
  });
}
const rotated=b=>back.map(i=>b[i]),sides=['红','黑'],ways=['马','相','车'];
const chair=(s,side)=>side===0?s.red:1-s.red;
const sideOf=(s,seat)=>seat===s.red?0:1;
const horse=[[1,2],[2,1],[2,-1],[1,-2],[-1,-2],[-2,-1],[-2,1],[-1,2]];
const diagonal=[[1,1],[1,-1],[-1,-1],[-1,1]],straight=[[1,0],[0,-1],[-1,0],[0,1]];
const paths=cells.map(i=>{
  const moves=[];
  [horse,diagonal,straight].forEach((dirs,kind)=>{
    for(const [dx,dy] of dirs)for(let n=1;n<=(kind?2:1);n++){
      const x=X(i)+dx*n,y=Y(i)+dy*n;
      if(x<0||x>7||y<0||y>7)break;
      moves.push({from:i,to:xy(x,y),kind,via:n===2?xy(x-dx,y-dy):-1});
    }
  });
  return moves;
});
function mirrors(i){
  const x=X(i),y=Y(i);
  return [xy(7-x,y),xy(x,7-y),xy(y,x),xy(7-y,7-x)];
}
function drops(board,last){
  const free=cells.filter(i=>ring[i]!==1&&!board[i]);
  const block=last==null?[]:mirrors(last);
  const legal=free.filter(i=>!block.includes(i));
  const waived=free.length>0&&!legal.length;
  return {legal:waived?free:legal,block:waived?[]:block,waived};
}
// The original seat owns a piece even when the axes exchange hands.
function moves(board,seat,last){
  const list=[];
  for(const i of cells){
    const p=board[i];if(!p||p.by!==seat||p.used)continue;
    for(const m of paths[i])if(m.kind!==last&&!board[m.to]&&!board[m.via])list.push(m);
  }
  return list;
}
const legalMoves=s=>moves(s.board,s.turn,s.last[s.turn]);
const legalDrops=s=>drops(s.board,s.recent[0]?.to);
function placed(board,seat,m){
  const out=board.slice();
  if(m.from==null)out[m.to]={c:m.c,by:seat,used:false};
  else{out[m.to]={...out[m.from],used:true};out[m.from]=null}
  return out;
}
function line(r,b,count){
  const total=r+b,balance=count>0&&r===b,pressure=total>=36;
  return {r,b,count,total,win:balance||pressure,reason:balance?(pressure?'共振＋压制':'共振平衡'):(pressure?'绝对压制':'')};
}
function scores(board){
  return axes.map(ids=>{
    let r=0,b=0,count=0;
    for(const i of ids)if(board[i]){
      count++;const c=board[i].c;
      if(red(c))r+=val(c);else b+=val(c);
    }
    return line(r,b,count);
  });
}
function refill(s){
  for(const i of [s.red,1-s.red])while(s.h[i].length<4&&s.pile.length)s.h[i].push(s.pile.pop());
}
function resetChoice(s){
  s.from=-1;s.to=-1;s.kind=-1;s.chosen=-1;s.preview=false;
}
function settle(s){
  const rebuild=s.phase==='shift';
  if(!rebuild){refill(s);s.board=rotated(s.board)}
  s.phase=rebuild?'anchored':'drift';s.turn=-1;resetChoice(s);
  const a=scores(s.board),summary=a.map((l,i)=>`${sides[i]}线 ${l.total} 点（红 ${l.r}、黑 ${l.b}）`).join('，');
  s.speech=rebuild?'锚定的牌依旧随潮旋移。':'潮水落定。下一轮，红黑换位。';
  note(s,`${rebuild?'重构结束':'四宫顺时针旋移两格'} · ${summary}`);
  const winners=[0,1].filter(i=>a[i].win);
  if(winners.length){
    const i=winners[0],both=winners.length===2;
    const reason=winners.map(k=>`${sides[k]}线${a[k].reason}`).join('，');
    s.winningSeats=winners.map(k=>chair(s,k));
    finish(s,both?'双线齐鸣 · 双方获胜':`${who(s,chair(s,i))}获胜 · ${sides[i]}线${a[i].reason}`,`${both?reason+'。':''}${summary}。`);
  }else if(!s.pile.length){
    const i=a[0].total>a[1].total?0:1;
    s.winningSeats=a[0].total===a[1].total?[]:[chair(s,i)];
    finish(s,a[0].total===a[1].total?'牌堆耗尽 · 和局':`${who(s,chair(s,i))}获胜 · ${sides[i]}线领先`,`牌堆耗尽。${summary}。`);
  }
}
function giveTurn(s,i){
  resetChoice(s);s.turn=i;
  if(s.phase==='shift'){
    s.speech='每张牌只能重构一次，别忘了中间四格。';
    if(legalMoves(s).length)return;
    note(s,`${who(s,i)}无可用重构走法，跳过。`);
    if(i===s.red)giveTurn(s,1-i);else settle(s);
  }else{
    s.chosen=s.h[i][0]??-1;
    s.speech=i===s.red?'看空心圈，那里会转上驻线。':'落子前，别忘了镜像禁手。';
  }
}
function startRound(s){
  s.red=(s.r-1)%2;s.phase='place';s.recent=[];
  refill(s);giveTurn(s,s.red);
}
function init(s){
  s.r=1;s.board=Array(64).fill(null);s.h=[[],[]];s.pile=deck();s.last=[-1,-1];startRound(s);
}
function next(s){
  if(s.phase==='drift'&&s.r%3===0){
    s.phase='shift';s.recent=[];
    note(s,'进入重构，沿用本轮红黑次序。');giveTurn(s,s.red);
  }else if(s.phase==='drift'||s.phase==='anchored'){
    s.r++;startRound(s);
  }
}
// UI and AI use the same action. Previews never consume a card.
function commit(s,m){
  const i=s.turn,k=sideOf(s,i),place=s.phase==='place';
  const c=place?m.c:s.board[m.from].c;
  const label=`${who(s,i)}（${sides[k]}）${face(c)}`;
  if(place){
    if(legalDrops(s).waived)note(s,'仅余镜像空格，本手豁免镜像禁令。');
    s.h[i].splice(s.h[i].indexOf(c),1);
    note(s,`${label} 落在 ${square(m.to)}，将旋至 ${square(spin[m.to])}。`);
  }else{
    s.last[i]=m.kind;
    note(s,`${label} 以「${ways[m.kind]}」从 ${square(m.from)} 移至 ${square(m.to)}，已锚定。`);
  }
  s.recent.push({...m,by:i,c});s.board=placed(s.board,i,m);
  if(k===0)giveTurn(s,1-i);else settle(s);
}
function selected(s){
  if(s.to<0)return null;
  if(s.phase==='place'&&s.h[s.turn].includes(s.chosen)&&legalDrops(s).legal.includes(s.to))return {c:s.chosen,to:s.to};
  if(s.phase==='shift')return legalMoves(s).find(m=>m.from===s.from&&m.to===s.to&&(s.kind===-1||s.kind===m.kind))||null;
  return null;
}
function act(s,a,v){
  if(s.over)return;
  if(a==='next'&&s.turn===-1)return next(s);
  if(a==='preview'&&(s.phase==='place'||s.phase==='drift')){s.preview=!s.preview;return}
  if(s.turn<0)return;
  const n=/^(0|[1-9]\d?)$/.test(v)?Number(v):-1;
  if(a==='confirm'){
    const m=selected(s);if(!m)return say('请先选好落点');
    commit(s,m);sound('flip');return;
  }
  if(a==='clear'){s.to=-1;s.from=-1;s.kind=-1;return}
  if(s.phase==='place'){
    if(a==='card'&&s.h[s.turn].includes(n)){s.chosen=n;sound('pick');return}
    if(a!=='cell'||n<0||n>=64)return;
    if(!legalDrops(s).legal.includes(n))return say(s.board[n]?'该格已有牌':ring[n]===1?'中心四格仅可通过重构进入':'这是上一手的镜像位置');
  }else if(s.phase==='shift'){
    const list=legalMoves(s);
    if(a==='kind'){
      if(v==='all'||(s.kind===n&&n>=0)){s.kind=-1;s.to=-1;return}
      if(!list.some(m=>m.kind===n&&(s.from===-1||m.from===s.from)))return say('此走法暂不可用');
      s.kind=n;s.to=-1;return;
    }
    if(a!=='cell'||n<0||n>=64)return;
    if(s.board[n]){
      if(s.board[n].by!==s.turn)return say('只能重构自己放置的牌');
      if(s.board[n].used)return say('已锚定的牌不能再次重构');
      const from=list.filter(m=>m.from===n);
      if(!from.length)return say('这张牌没有合法走法');
      s.from=s.from===n?-1:n;s.to=-1;
      if(!from.some(m=>m.kind===s.kind))s.kind=-1;
      sound('pick');return;
    }
    if(!list.some(m=>m.from===s.from&&m.to===n&&(s.kind===-1||s.kind===m.kind)))return say(s.from<0?'先选一张亮框中的己牌':'请点带有走法提示的空格');
  }else return;
  s.to=s.to===n?-1:n;sound('pick');
}
// Higher levels value the position *after* the tide. Only public pieces and
// the bot's own hand are known. A shift response is fully observable.
function utility(a,k,final){
  const me=a[k],them=a[1-k],delta=me.total-them.total;
  if(me.win||them.win)return me.win?(them.win?350:1000):-1000;
  if(final)return Math.sign(delta)*800+delta;
  return delta+0.06*(me.total**2-them.total**2);
}
function addCard(l,c){
  const v=val(c);return line(l.r+(red(c)?v:0),l.b+(red(c)?0:v),l.count+1);
}
function bot(s){
  if(s.over)return;
  if(s.turn===-1)return next(s);
  const k=sideOf(s,s.turn),level=s.cfg.level,place=s.phase==='place',final=place&&s.pile.length<=2;
  const options=place?legalDrops(s).legal.flatMap(to=>s.h[s.turn].map(c=>({c,to}))):legalMoves(s);
  if(!options.length)return giveTurn(s,s.turn);
  if(!level)return commit(s,pick(options));
  const seen=new Set([...s.h[s.turn],...s.board.filter(Boolean).map(p=>p.c)]);
  const unseen=cells.slice(0,54).filter(c=>!seen.has(c));
  let best=-Infinity,choice;
  for(const m of options){
    const b=placed(s.board,s.turn,m),result=place?rotated(b):b,a=scores(result);
    let value=utility(a,k,final);
    if(level===2){
      if(k===0&&place){
        // Approximate a four-card reply using possible, unseen card values.
        const spots=drops(b,m.to).legal.map(i=>axis(spin[i]));
        const mine=spots.includes(0),theirs=spots.includes(1);
        let risk=0;
        for(const c of unseen){
          const own=mine?utility([addCard(a[0],c),a[1]],0,final):value;
          const opp=theirs?utility([a[0],addCard(a[1],c)],0,final):value;
          risk+=value-Math.min(value,own,opp);
        }
        value-=Math.min(value+1000,2.5*risk/Math.max(1,unseen.length));
      }else if(k===0){
        const enemy=1-s.turn,replies=moves(b,enemy,s.last[enemy]);
        let worst=Infinity;
        for(const response of replies){
          worst=Math.min(worst,utility(scores(placed(b,enemy,response)),k,false));
          if(worst===-1000)break;
        }
        if(replies.length)value=worst*.93+value*.07;
      }
      if(!final){
        const later=utility(scores(rotated(result)),1-k,false);
        value+=Math.max(-70,Math.min(70,later))*.28;
      }
    }
    value+=Math.random()*(level===2?1:9);
    if(value>best){best=value;choice=m}
  }
  commit(s,choice);
}
function view(s){
 const play=s.phase==='place',shift=s.phase==='shift',drift=s.phase==='drift',sel=selected(s),all=shift?legalMoves(s):[],free=legalDrops(s),marks=all.filter(m=>m.from===s.from&&(s.kind===-1||s.kind===m.kind));
 let b=s.board;if(s.preview&&play)b=rotated(sel?placed(b,s.turn,sel):b);if(s.preview&&drift)b=spin.map(j=>s.board[j]);const a=scores(b);
 const stats=a.map((l,k)=>`<div class="score ${s.turn===chair(s,k)?'on':''}"><div class="row">${seatPic(s,chair(s,k))}<b class="${k?'black':'red'}">${sides[k]}线 · ${who(s,chair(s,k))}</b></div>♥ ${l.r}　♠ ${l.b}　<b>${l.total}/36</b></div>`).join('');
 const grid=cells.map(i=>{const piece=b[i],k=axis(i),move=marks.find(m=>m.to===i),blocked=play&&!s.preview&&free.block.includes(i),selected=(s.preview&&play?spin[s.to]:s.to)===i||i===s.from;
 const label=piece?`<b class="${red(piece.c)?'red':'black'}">${face(piece.c)}</b>${piece.used?'˙':''}`:move?ways[move.kind]:ring[i]===1?'◇':blocked?'×':play&&!s.preview&&axis(spin[i])>=0?`<span class="${axis(spin[i])?'black':'red'}">○</span>`:'·';
 return `<button type="button" class="oc ring${ring[i]} ax${k} ${selected?'mark':''} ${move||all.some(m=>m.from===i)?'ready':''}" data-a="cell" data-v="${i}" ${s.turn<0||s.preview?'disabled':''} aria-label="${square(i)} ${piece?face(piece.c):'空位'}"><small>${square(i)}</small>${label}</button>`}).join('');
 const tip=play?s.preview?'旋移后的预览，返回后可确认落子':sel?`${face(sel.c)} · ${square(sel.to)} → ${square(spin[sel.to])}`:'选手牌，再点空格。○ 将转上对应驻线，× 为镜像禁手。':shift?sel?`${square(sel.from)} → ${square(sel.to)} · ${ways[sel.kind]}`:'点亮框中的己牌，再点标有走法的空位。':drift?s.preview?'旋转之前':'四宫已顺时针旋移两格':'重构完成';
 return `<div class="stack panel"><div class="scores pair">${stats}</div><div class="orbitBox"><div class="ogrid">${grid}</div><div class="stack"><h3>${s.turn<0?'本轮驻线':who(s,s.turn)+' · '+sides[sideOf(s,s.turn)]+'方'+(shift?'重构':'落子')}</h3><div class="hint">${tip}</div>${play?`<div class="hand">${s.h[s.turn].map(c=>pc(c,'card',c,c===s.chosen,true)).join('')}</div>`:''}${shift?`<div class="row">${ways.map((w,i)=>btn(w,'kind',i,i===s.kind?'on':'',!all.some(m=>m.kind===i))).join('')}</div>`:''}<div class="row">${(play||drift)&&!s.over?btn(s.preview?'返回棋面':play?'预览旋移':'看旋移前','preview'):''}${s.turn>=0?btn('确认'+(play?'落子':'重构'),'confirm','','primary',!sel):s.over?'':btn(drift&&s.r%3===0?'开始重构':'下一轮','next','','primary')}</div><div class="hint">牌堆 ${s.pile.length} · ${s.recent.map(m=>`${who(s,m.by)} ${face(m.c)} ${square(m.to)}`).join(' / ')}</div></div></div></div>`;
}
addCSS(`.orbitBox{display:grid;grid-template-columns:1.4fr 1fr;align-items:center;gap:14px}.ogrid{display:grid;grid-template-columns:repeat(8,1fr);gap:2px;min-width:0}.oc{border:1px solid #fff2;color:#aba9cf;padding:0;aspect-ratio:1;min-width:0;display:grid;align-content:center;justify-content:center;font-size:clamp(11px,3.3vw,16px);line-height:1.1;border-radius:5px;position:relative}.oc:disabled{opacity:1}.oc small{font-size:9px;color:#d8e1fa88}.oc.ring4{background:#162c49}.oc.ring3{background:#243a5b}.oc.ring2{background:#273059}.oc.ring1{background:#473764}.oc.ax0{background:#713954}.oc.ax1{background:#145361}.oc.ready{border-color:#7ff8df;color:#e0ffdb}.oc.mark{outline:2px solid #ffd16c;z-index:1;background:#8a633a}@media(max-width:720px){.orbitBox{grid-template-columns:1fr;gap:10px}.ogrid{width:min(100%,440px);margin:auto}.oc{display:flex;flex-direction:column;align-items:center}}`);
MODES.orbit={title:'旋驻言棋',tagline:'沿四重旋宫落子，预判两格后的驻线',min:2,max:2,seats:2,rounds:0,init,view,act,bot,help:`<h3>先落子，再旋移</h3><p>红方先下。双方选一张手牌放在空格，中心四格只能通过重构进入。第二手不能放在第一手沿横、竖或任一对角轴的镜像位，若无其它位置则豁免。双方补至 4 张。四重方环各顺时针移动 2 格，结算后下一轮换色。</p><h3>驻线取胜</h3><p>红守 A8 至 H1，黑守 A1 至 H8。不论谁放的牌，只看线上牌。非空驻线红黑点数相等即共振，合计至少 36 点即压制。两线同时满足则共同获胜。王按 0，单王也可共振。牌堆耗尽比较驻线总点。</p><h3>每三轮重构</h3><p>按该轮顺序各移动一张自己放过且未重构的牌。马跳日，相斜走 1–2 格，车横竖走 1–2 格。车相不能越子，不能连用上次的走法。无合法行动时跳过。双方完成后再验驻线，不发牌、不旋移、不另计轮次。</p>`};
})();
