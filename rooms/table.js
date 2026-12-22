// 两个席位共用一套裁定。只在负责发牌的一端持有完整牌局，客户端拿到独立的可见字段。
'use strict';
function createHeartTable(makeGame,mode){
  const pair=()=>[null,null];
  const index=(value,max)=>Number.isInteger(value)&&value>=0&&value<max;
  const slots=(list,length)=>Array.isArray(list)&&list.length>=1&&list.length<=2&&
    list.every(k=>index(k,length))&&new Set(list).size===list.length;
  const envelope=value=>typeof value==='string'&&value.length<=640&&/^[a-zA-Z0-9_-]*$/.test(value);
  const validConfig=c=>!!c&&index(c.rounds,100)&&['open','hidden'].includes(c.sea)&&['keep','free'].includes(c.returned);
  function start(cfg,match=1){
    if(!validConfig(cfg))throw Error('开局设置无效');
    const {rounds,sea,returned}=cfg;
    const s=makeGame('heart',{humans:2,rounds,opt:{sea,returned},online:true});
    return {s,match,pending:pair(),letters:pair(),answers:pair(),steps:[0,0]};
  }
  function config(s){
    return {rounds:s.cfg.rounds,sea:s.cfg.opt.sea,returned:s.cfg.opt.returned};
  }
  function stage(t){
    return [t.match,t.s.r,t.s.phase].join('.');
  }
  function project(t,i){
    if(!index(i,2))throw Error('席位无效');
    const s=t.s, phase=s.phase;
    const reveal=phase==='result'||phase==='done';
    const active=phase==='exchange'?s.turn===i:!t.pending[i];
    const v={seat:i,stage:stage(t),step:t.steps[i],match:t.match,round:s.r,phase,red:s.red,
      cfg:config(s),score:s.score.slice(),left:s.pile.length,active,
      otherReady:!!t.pending[1-i]};
    // 无须发放的字段完全省略，包括暗海内容、对方扣的张数、剩余牌堆顺序和日志。
    if(active&&['look','exchange','commit'].includes(phase))v.hand=s.h[i].slice();
    if(phase==='look'&&active)v.prompt=s.prompts[i];
    if(phase==='meet'){
      v.prompts=s.prompts.slice();v.letters=t.letters.slice();v.answers=t.answers.slice();
    }
    if(phase==='meet'||(phase==='exchange'&&active)){
      if(s.cfg.opt.sea==='open')v.sea=s.sea.slice();
      if(s.cfg.opt.sea==='open'||phase==='exchange')v.sealed=s.sealed.slice();
    }
    if(reveal){
      v.cover=s.cover.map(h=>h.slice());
      if(phase==='done')v.winner=s.winner;
    }
    return v;
  }
  // 双方可以同时看牌、扣牌。两份选择都到达后，按红黑顺序送入原游戏引擎。
  function move(t,i,m){
    if(!index(i,2)||!m||m.stage!==stage(t)||m.step!==t.steps[i]||t.pending[i])return false;
    const s=t.s,phase=s.phase,red=s.red;
    const order=[red,1-red];
    const both=()=>t.pending.every(Boolean);
    const act=(a,v)=>mode.act(s,a,v);
    switch(phase){
      case 'look':{
        if(m.kind!=='passQuestion'&&m.kind!=='ask')return false;
        const skip=m.kind==='passQuestion';
        if(!skip&&(!index(m.prompt,mode.questions.length)||!envelope(m.letter)))return false;
        t.letters[i]=skip?null:m.letter||null;
        t.pending[i]={prompt:skip?-1:m.prompt};
        if(both()){
          for(const seat of order){
            const p=t.pending[seat].prompt;
            if(p>=0)s.prompts[seat]=p;
            act(p<0?'passQuestion':'ask');
          }
        }
        break;
      }
      case 'meet':
        if(m.kind==='answer'){
          if(!m.letter||!envelope(m.letter)||t.answers[i])return false;
          t.answers[i]=m.letter;
          break;
        }
        if(m.kind!=='next')return false;
        t.pending[i]=true;
        if(both()){
          t.answers=pair();t.letters=pair();act('next');
        }
        break;
      case 'exchange':{
        if(s.turn!==i)return false;
        if(m.kind==='passSwap')act('passSwap');
        else{
          if(m.kind!=='swap'||!slots(m.give,s.h[i].length)||!slots(m.take,54)||
            m.give.length!==m.take.length||m.take.some(k=>s.sealed[k]))return false;
          for(const k of m.give)act('select',k);
          for(const k of m.take)act('pickSea',k);
          act('swap');
        }
        break;
      }
      case 'commit':
        if(m.kind!=='pledge'||!slots(m.give,s.h[i].length))return false;
        t.pending[i]=m.give.slice();
        if(both()){
          for(const seat of order){
            for(const k of t.pending[seat])act('select',k);
            act('pledge');
          }
        }
        break;
      case 'result':
        if(m.kind!=='next')return false;
        t.pending[i]=true;
        if(both())act('next');
        break;
      case 'done':
        if(m.kind!=='again')return false;
        t.pending[i]=true;
        if(both())Object.assign(t,start(config(s),t.match+1));
        break;
      default:return false;
    }
    if(phase!==t.s.phase)t.pending=pair();
    t.steps[i]++;
    if(!mode.valid(t.s))throw Error('牌局未通过一致性检查');
    return true;
  }
  // 链接可能来自陌生网页。接收后先校验每个会进入卡牌、计分或文案的字段。
  function validView(v,i){
    if(!v||!index(i,2)||v.seat!==i||!validConfig(v.cfg))return false;
    const two=(a,test)=>Array.isArray(a)&&a.length===2&&a.every(test);
    const cards=a=>Array.isArray(a)&&a.every(c=>index(c,54));
    const message=x=>x===null||envelope(x);
    const p=v.phase;
    if(!['look','meet','exchange','commit','result','done'].includes(p))return false;
    if(!index(v.round,28)||v.round<1||v.red!==(v.round-1)%2)return false;
    if(!index(v.match,1000000)||v.match<1||v.stage!==[v.match,v.round,p].join('.'))return false;
    if(!index(v.step,1000)||!index(v.left,47)||!two(v.score,x=>index(x,v.round+1)))return false;
    if(typeof v.active!=='boolean'||typeof v.otherReady!=='boolean')return false;
    const own=v.active&&['look','exchange','commit'].includes(p);
    if(own?(!cards(v.hand)||v.hand.length<1||v.hand.length>4):v.hand!==undefined)return false;
    if(own&&p==='look'&&!index(v.prompt,mode.questions.length))return false;
    if(p==='meet'&&(!two(v.letters,message)||!two(v.answers,message)||
      !two(v.prompts,x=>x===-1||index(x,mode.questions.length))))return false;
    const open=(p==='meet'||own&&p==='exchange')&&v.cfg.sea==='open';
    if(open?(!cards(v.sea)||v.sea.length!==54):v.sea!==undefined)return false;
    if((open||own&&p==='exchange')&&(!Array.isArray(v.sealed)||v.sealed.length!==54||!v.sealed.every(x=>typeof x==='boolean')))return false;
    if(p==='result'||p==='done'){
      if(!two(v.cover,h=>cards(h)&&h.length>=1&&h.length<=2))return false;
    }else if(v.cover!==undefined)return false;
    return p!=='done'||v.winner===-1||index(v.winner,2);
  }
  // 旁观使用完全独立的白名单，不拿玩家状态删字段，避免以后新增手牌字段漏发。
  function publicView(t){
    if(!t)return {phase:'waiting'};
    const s=t.s;
    const v={phase:s.phase,match:t.match,round:s.r,rounds:s.cfg.rounds,red:s.red,score:s.score.slice()};
    if(s.phase==='result'||s.phase==='done')v.cover=s.cover.map(h=>h.slice());
    if(s.phase==='done')v.winner=s.winner;
    return v;
  }
  function validPublic(v){
    if(!v||typeof v!=='object')return false;
    if(v.phase==='waiting')return Object.keys(v).length===1;
    if(!['look','meet','exchange','commit','result','done'].includes(v.phase))return false;
    const allowed=['phase','match','round','rounds','red','score'];
    if(!index(v.match,1000000)||v.match<1||!index(v.round,28)||v.round<1||!index(v.rounds,100)||v.red!==(v.round-1)%2)return false;
    if(!Array.isArray(v.score)||v.score.length!==2||!v.score.every(n=>index(n,v.round+1)))return false;
    if(v.phase==='result'||v.phase==='done'){
      allowed.push('cover');
      if(!Array.isArray(v.cover)||v.cover.length!==2||!v.cover.every(h=>Array.isArray(h)&&h.length>=1&&h.length<=2&&h.every(k=>index(k,54))))return false;
    }
    if(v.phase==='done'){
      allowed.push('winner');
      if(v.winner!==-1&&!index(v.winner,2))return false;
    }
    return Object.keys(v).every(k=>allowed.includes(k));
  }
  return {start,project,move,validConfig,validView,publicView,validPublic};
}
