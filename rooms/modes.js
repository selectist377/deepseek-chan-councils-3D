'use strict';
// 四个小游戏仅在房间服务中注册为单人桌，不改变本机牌局和存档的模式清单。
for(const [id,info] of Object.entries(INN_GAMES)){
  const arcade=()=>createInnArcade({room:{}});
  MODES[id]={
    min:1,max:1,seats:1,rounds:0,solo:true,
    init(s){s.mini=arcade().begin(id);s.phase='arcade'},
    act(s,a,v,elapsed){
      if(a!=='arcade'||s.over)return;
      const next=s.mini=arcade().move(s.mini,v,elapsed);
      if(next.result){
        s.phase='done';finish(s,info.title+' · '+next.result.score+' '+info.unit,next.result.detail);
      }
    },
    view(s){return s.over?'':arcade().view(s.mini)}
  };
}
// 房主仅选规则。发牌、电脑出牌、计时和验步均在服务端进行。
const roomModes=(()=>{
  const selectable={
    base:['plain','court','pass','snatch','die','coin','binary','tide'],
    policy:['','random','0','1','2','3','4','5','6','7','8'],
    seat:['attack','judge'],timer:['on','off'],reshuffle:['draft','short'],flip:['on','off'],
    roundParity:['0','1'],cardParity:['0','1'],
    minutes:['10','15','20','off'],variation:['0','1','2'],
    boss:['ai','me','random'],faces:['on','off']
  };
  const flags=['shift','declare','return','ask','show','link','again','invert','color','browse','gift','bet','invest','trial'];
  const within=(x,a,b)=>Number.isInteger(x)&&x>=a&&x<=b;
  function config(c){
    if(!c||typeof c.mode!=='string'||!MODES[c.mode]||c.mode==='heart')return null;
    const m=MODES[c.mode],{mode,n,humans,level,cast:actor,rounds}=c,opt={};
    if(!within(n,m.min,m.max)||!within(level,0,2)||!within(actor,0,cast.length-1))return null;
    if(m.sizes&&!m.sizes.includes(n))return null;
    if(!within(rounds,m.rounds?1:0,!m.rounds?0:mode==='mirror'?6:99))return null;
    for(const [key,v] of Object.entries(c.opt||{})){
      // 题目、立场、手记只保存在玩家设备上。
      if(!m.options?.includes('name="'+key+'"'))return null;
      if(typeof v!=='string'||v.length>12)return null;
      if(mode==='harmony'&&key==='revealEvery'){
        if(!/^(0|[1-9]\d?)$/.test(v))return null;
        opt[key]=v;continue;
      }
      if(flags.includes(key)?v!=='1':key==='target'?!within(+v,1,200):!Object.hasOwn(selectable,key)||!selectable[key].includes(v))return null;
      opt[key]=v;
    }
    const solo=m.solo||m.max===1||opt.trial;
    if(!within(humans,solo?1:2,solo?1:n))return null;
    if(!validAdapt(c))return null;
    const arrangement=c.adapt?{adapt:true,lineup:c.lineup.slice()}:{};
    return {mode,n,humans,rounds:opt.base==='tide'?Math.min(rounds,16):rounds,level,cast:actor,opt,...arrangement};
  }
  function start(cfg,match=1){
    const {mode,...options}=cfg;
    const s=make(mode,{...options,opt:{...options.opt},online:true});
    pump(s);
    return {match,s,step:1,ready:[]};
  }
  function tick(table){
    const s=table?.s;
    if(s&&MODES[s.id].tick?.(s)){
      pump(s);table.step++;table.ready=[];
    }
  }
  const labels={announce:'通名',recommit:'决定是否改扣',exchange:'交换',blind:'盲扣',adjust:'调整',guess:'预测',play:'议事',choose:'选牌',place:'落子',shift:'重构',commit:'扣牌',ask:'提问',answer:'回答',challenge:'质疑',battle:'选择行动',cups:'选杯',write:'记录想法',show:'明察'};
  // 等待者收到独立的公开桌面，只有入座者才可能附上本人的明手。
  function waiting(s,seat){
    const own=seat>=0&&['classic','duel','team','referee','salon','orbit','apparition'].includes(s.id)&&s.h?.[seat]!=null;
    const hand=own?(Array.isArray(s.h[seat])?s.h[seat]:[s.h[seat]]):[];
    const roundInfo=`<p class="hint">${seat<0&&s.cfg.humans===1?'房主':esc(who(s,s.turn))} 正在${s.phase==='shift'&&s.courier?'移驾':labels[s.phase]||'行动'} · ${seat<0?'只显示公开信息':'轮到你时会自动切换'}</p>`;
    const board=Array.from({length:s.cfg.n},(_,i)=>{
      const chips=s.chips?.[i],score=s.score?.[i],hp=s.battle?s.hp?.[i]:null;
      const color=Number.isInteger(s.red)&&s.cfg.n===2?(s.red===i?' ♥ 红方':' ♠ 黑方'):'';
      return `<div class="score ${s.turn===i?'on':''}"><div class="row">${seatPic(s,i)}<b>${esc(who(s,i))}${color}</b></div>${chips!=null?chips+' 枚':score!=null?score+' 分':''}${hp!=null?' · 信念 '+hp:''}</div>`;
    }).join('');
    let visible=`<div class="scores">${board}</div>`;
    if(s.id==='orbit'){
      visible=MODES.orbit.view({...s,turn:-1,phase:'anchored',chosen:-1,to:-1,from:-1,kind:-1,preview:false,over:true})
        .replace('重构完成','当前棋面');
    }else if(s.id==='salon'){
      visible+='<h3>公共牌</h3>'+cards(s.common);
    }else if(s.id==='mirror'){
      visible=`<h3>红方 ${s.score[0]}　·　黑方 ${s.score[1]}</h3>${s.j?s.chosen.map(cs=>cards(cs)).join('')+judged(s.j):'<p>两边正在盲扣</p>'}<small>问题、立场和手记仅自己可见</small>`;
    }else if(s.id==='solo'||s.id==='guess'){
      visible+=`<p>本轮翻 ${s.n} 张 · 等待揭晓</p>`;
    }else if(s.reveals?.length&&s.phase==='battle'){
      visible+=s.reveals.map(r=>r.play.map(row=>cards(row.filter(c=>c.c!=null).map(c=>c.c))).join('')+judged(r.j)).join('');
    }else if(s.id==='banquet'){
      visible+='<p>两席正在交换或盲扣，本轮揭示后可见。</p>';
    }
    if(s.phase==='recommit'&&s.calls)visible+='<p>通名 · '+s.calls.map((x,k)=>esc(who(s,k))+' '+TableVariants.words(x.list)).join('　')+'</p>';
    return `<div class="panel stack">${s.turn>=0?roundInfo:''}${visible}${hand.length?'<h3>你的手牌</h3>'+cards(hand):''}</div>`;
  }
  // 能替指定席位落子的玩法支持同时密选，视图和权限都由玩法自己按席位裁剪。
  const joint=s=>typeof MODES[s.id].actAs==='function';
  function visibleHTML(s,seat){
    if(joint(s))return MODES[s.id].viewFor(s,seat,true);
    if(s.mini){
      const html=MODES[s.id].view(s);
      return seat===0?html:html.replace(/ data-a="arcade" data-v="[^"]*"/g,' disabled')
        .replace(/<div class="(?:tea-actions|aim-row)">[\s\S]*?<\/div>/g,'');
    }
    if(!s.over&&s.turn>=0&&s.turn===seat)return MODES[s.id].view(s);
    const common=['result','done','reveal','toast','drift','anchored'];
    if(s.turn>=0||!common.includes(s.phase)){
      if(s.id==='mirror'&&seat===0)return MODES.mirror.view(s);
      return waiting(s,seat);
    }
    // 复盘候选手牌、收回的牌、私密选牌记录不能经由结果面板发给观众。
    const safe={...s,reviewHand:null,held:seat===0?s.held:[],preview:false,lines:seat<0&&s.id!=='apparition'?[]:s.lines};
    let html=MODES[s.id].view(safe);
    // 公共阶段只允许在下方确认。旋移前预览由玩家自己切换。
    return html.replace(/<button\b[^>]*data-a="(?:next|preview)"[^>]*>[\s\S]*?<\/button>/g,'')
      .replace(/ data-a="cup" data-v="[^"]*"/g,' disabled');
  }
  // 同时密选时，每席有独立的动作序号。别人的密选、聊天不会作废本席刚选中的牌。
  const ticket=(table,seat)=>!joint(table.s)?table.step:
    table.s.turn<0?table.step*16:table.s.ticket[seat]*16+seat+1;
  function project(room,seat){
    const {cfg,table}=room;
    const view={mode:cfg.mode,n:cfg.n,humans:cfg.humans,cast:cfg.cast,joined:room.players.length,rounds:cfg.rounds};
    if(cfg.adapt){view.adapt=true;view.lineup=cfg.lineup.slice()}
    if(!table)return {...view,phase:'waiting'};
    const {s,ready,match}=table,active=seat>=0&&(joint(s)?MODES[s.id].canAct(s,seat):s.turn===seat);
    const confirm=s.turn<0;
    const info={...view,match,round:s.r,phase:s.over?'finish':confirm?'result':active?'play':'observe',
      turn:s.turn,ready:ready.length,confirmed:ready.includes(seat),until:s.until||0,
      html:visibleHTML(s,seat)};
    if(s.id==='darts'&&!s.over)info.aim={x:s.mini.x,n:s.mini.hits.length};
    if(s.mini&&s.over)info.points=s.mini.result.score;
    if(active||confirm&&seat>=0)info.step=ticket(table,seat);
    if(s.over)info.over={headline:s.over.headline,detail:s.over.detail};
    if(s.id==='mirror'&&seat===0){
      info.notes=s.entries.map(item=>item.result);
      if(s.phase==='write'&&!s.over)info.current=s.result;
    }
    if(s.phase==='drift'&&!s.over&&seat>=0){
      info.previous=MODES.orbit.view({...s,preview:true,over:true});
    }
    return info;
  }
  function enabled(s,a,v){
    if(!/^[a-zA-Z]+$/.test(a)||a==='talk'||a==='download'||v.length>60)return false;
    // 动作必须来自本席当前页面上的可用按钮。禁止绕过预览、跨回合或替他人出牌。
    for(const [tag] of MODES[s.id].view(s).matchAll(/<button\b[^>]*>/g)){
      if(/\sdisabled(?:\s|>|=)/.test(tag))continue;
      if(tag.includes(' data-a="'+a+'"')&&tag.includes(' data-v="'+esc(v)+'"'))return true;
    }
    return false;
  }
  function move(room,seat,m){
    const table=room.table,{s,match,step,ready}=table;
    if(!m||!Number.isInteger(m.step)||!Number.isInteger(m.match))return 'illegal';
    if(m.match!==match)return '';
    if(joint(s)&&s.turn>=0&&m.step%16&&m.step%16!==seat+1)return 'illegal';
    if(m.step!==ticket(table,seat))return '';
    if(s.turn<0){
      if(m.a!==(s.over?'again':'next'))return 'illegal';
      if(!ready.includes(seat))ready.push(seat);
      if(ready.length<room.cfg.humans)return '';
      if(s.over){room.table=start(room.cfg,match+1);return ''}
      MODES[s.id].act(s,'next','');
    }else if(joint(s)){
      if(!MODES[s.id].actAs(s,seat,m.a,m.v))return 'illegal';
    }else{
      if(s.turn!==seat||typeof m.a!=='string'||typeof m.v!=='string'||!enabled(s,m.a,m.v))return 'illegal';
      const before=JSON.stringify(s);
      if(s.id==='darts'&&!within(m.elapsed,125,7200000))return 'illegal';
      MODES[s.id].act(s,m.a,m.v,m.elapsed);
      if(s.id==='lamps'&&s.mini.past.length>512)s.mini.past.shift();
      if(before===JSON.stringify(s))return 'illegal';
    }
    pump(s);table.step++;table.ready=[];
    return '';
  }
  return {config,start,project,move,tick};
})();
