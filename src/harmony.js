'use strict';
// 本机、临时房和云房共用裁定。密选只写入对应席位，直至整桌提交才处理。
MODES.harmony=(()=>{
  const sizes=[4,6,8,10,12];
  const sides=['红方','黑方'],jobs=['执行官','参议员'];
  const plans=[
    ['底牌交易','每人随机交一张给顺时针下家，同时收牌。'],
    ['临界宣告','全桌抽定高牌或低牌，每人只向下家展示对应的牌。'],
    ['换位思考','从 A 至 K 抽两种点数，交换计分值。王不变。'],
    ['局部微操','奇数加一、偶数减一，或反过来。允许 0 和 14，王不变。'],
    ['互通有无','公开各席手牌中的红牌张数，不公开牌面。'],
    ['物极必反','只亮出一种颜色且分出胜负时，胜色反转。平局不变。'],
    ['定向调节','抽一种花色，依顺时针替换手中这种花色的牌一次，牌堆空则保留。'],
    ['低位妥协','合议点改为向下取整，仍然大者胜。'],
    ['风云突变','只重洗全员手牌，再各发两张。身份、议点和技能不变。']
  ];
  const variations=[
    ['原谱','不叠加额外加分。'],
    ['同音共鸣','同色亮牌中有两张原始点数相同的非王牌，该色合议点加 1。每色每轮至多一次。'],
    ['独奏返场','某色只亮出一张非王牌时，该色合议点加 1。红黑分别判断。']
  ];
  const phaseName={counsel:'密议',ballot:'表决',commit:'暗扣',result:'合奏揭晓',done:'终局'};
  const row=(s,fn)=>Array.from({length:s.cfg.n},(_,i)=>fn(i));
  const seats=s=>row(s,i=>i);
  const votePass=(role,no,n)=>role===0?no*2>n:no*2<=n;
  const gate=(role,n)=>role===0?'反对至少 '+(n/2+1)+' 票才通过':'反对不超过 '+n/2+' 票即通过';
  const proposal=v=>typeof v==='string'&&/^p[0-8]$/.test(v);
  const given=(s,i)=>s.picks[i]!==null;
  const canPlan=(s,i)=>s.r<s.cfg.rounds&&s.powerAt[i]>0&&s.powerAt[i]<=s.r;
  const canAct=(s,i)=>!s.over&&s.turn>=0&&Number.isInteger(i)&&i>=0&&i<s.cfg.n&&!given(s,i);
  const interval=s=>Number(s.cfg.opt.revealEvery??3);
  const variation=s=>Number(s.cfg.opt.variation||0);
  const whoAt=(s,i)=>s.cfg.humans===1&&i===0?'1 号席':who(s,i);
  const names=(s,ids)=>ids.map(i=>whoAt(s,i)).join('、');
  const phaseClock=s=>{
    const n=Math.max(0,Math.ceil((s.until-Date.now())/1000));
    return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
  };
  function phase(s,key){
    s.phase=key;
    s.drafts=row(s,()=>key==='counsel'?'stay':'');
    s.picks=row(s,()=>null);
    s.ticket=s.ticket.map(t=>t+1);
    s.turn=key==='result'||key==='done'?-1:0;
    const fraction=({counsel:.7,ballot:.1,commit:.2})[key]||0;
    const limit=s.cfg.opt.minutes==='off'?0:Number(s.cfg.opt.minutes||10);
    s.until=fraction&&limit?Date.now()+Math.round(fraction*limit*60000):0;
  }
  function init(s){
    if(!sizes.includes(s.cfg.n))throw Error('风华合韵只接受 4、6、8、10、12 席');
    const balanced=()=>shuffle(row(s,i=>i%2));
    s.side=balanced();s.job=balanced();
    s.powerAt=row(s,()=>1);s.change=row(s,()=>null);
    s.score=row(s,()=>0);s.ticket=row(s,()=>0);
    s.pile=shuffle([...deck(),...deck()]);s.bin=[];
    s.h=row(s,()=>s.pile.splice(-2));
    s.emptyCount=0;s.snapshot=null;s.letters=[];s.nextPlan=-1;
    s.previous=[];s.winReason='';s.leaders=[];s.winningSeats=[];
    s.motion=null;s.tally=null;
    begin(s);
  }
  function begin(s){
    s.piece=s.nextPlan;s.nextPlan=-1;s.motion=null;s.tally=null;
    s.effect='';s.privateNote=row(s,()=>'');s.mapping=[];s.redCounts=[];
    s.outcome=null;s.resultReason='';
    applyPlan(s);
    phase(s,'counsel');
    greet(s,s.r===1?70:42);
    if(s.piece>=0)note(s,'本轮方针「'+plans[s.piece][0]+'」'+s.effect);
  }
  function applyPlan(s){
    const n=s.cfg.n;
    switch(s.piece){
      case 0:{
        const send=s.h.map(hand=>hand.splice(rnd(2),1)[0]);
        send.forEach((c,i)=>{
          const to=(i+1)%n;
          s.h[to].push(c);
          s.privateNote[to]='上家传来 '+face(c)+'，你传出 '+face(send[to])+'。';
        });
        s.effect='各席已同时向下家传一张。';break;
      }
      case 1:{
        const high=!!rnd(2);
        s.effect='上家向你展示了'+(high?'最高':'最低')+'点的一张牌。';
        s.h.forEach((hand,i)=>{
          const value=(high?Math.max:Math.min)(...hand.map(val));
          s.privateNote[(i+1)%n]=whoAt(s,i)+' 展示了 '+face(pick(hand.filter(c=>val(c)===value)))+'。';
        });break;
      }
      case 2:{
        const [a,b]=s.mapping=shuffle(Array.from({length:13},(_,k)=>k+1)).slice(0,2);
        s.effect=a+' 点与 '+b+' 点互换，其余不变。';break;
      }
      case 3:{
        const v=rnd(2)?1:-1;s.mapping=[v];
        s.effect=v===1?'奇数加一，偶数减一，王不变。':'奇数减一，偶数加一，王不变。';break;
      }
      case 4:
        s.redCounts=s.h.map(hand=>hand.filter(red).length);
        s.effect='已公布各席起手的红牌张数。';break;
      case 6:{
        const target=pick(['♥','♦','♠','♣']),first=rnd(n);
        for(let k=0;k<n;k++){
          const i=(first+k)%n,changes=[];
          s.h[i]=s.h[i].map(c=>{
            if(suit(c)!==target||!s.pile.length)return c;
            const fresh=s.pile.pop();s.bin.push(c);
            changes.push(face(c)+' 换为 '+face(fresh));return fresh;
          });
          s.privateNote[i]=changes.join('、');
        }
        s.effect='从 '+(first+1)+' 号席起，顺时针换掉 '+target+'。新牌不再换。';break;
      }
      case 8:{
        const pool=shuffle(s.h.flat());s.h=row(s,()=>pool.splice(-2));
        s.effect='全桌手牌已合洗重发，身份不变。';break;
      }
      default:if(s.piece>=0)s.effect=plans[s.piece][1];
    }
  }
  function value(s,c){
    const v=val(c);
    if(!v)return 0;
    if(s.piece===2&&s.mapping.includes(v))return s.mapping[1-s.mapping.indexOf(v)];
    return s.piece===3?v+(v%2?1:-1)*s.mapping[0]:v;
  }
  function judgeColor(s,shown){
    const points=shown.map(c=>value(s,c));
    const lo=points.length?Math.min(...points):0,hi=points.length?Math.max(...points):0;
    const natural=shown.filter(c=>c<52).map(val);
    const bonus=Number(variation(s)===1&&new Set(natural).size<natural.length||
      variation(s)===2&&shown.length===1&&natural.length===1);
    const total=(s.piece===7?Math.floor:Math.ceil)((lo+hi)/2)+bonus;
    return {lo,hi,bonus,total,count:points.length};
  }
  function judge(s,rowCards){
    const shown=rowCards.filter(c=>c!=null);
    const groups=[true,false].map(color=>judgeColor(s,shown.filter(c=>red(c)===color)));
    const [a,b]=groups.map(g=>g.total);
    let winner=a===b?-1:a>b?0:1;
    const flip=s.piece===5&&winner>=0&&groups.some(g=>!g.count);
    if(flip)winner=1-winner;
    return {shown:rowCards,groups,winner,flip};
  }

  function decide(s){
    const proposals=[];
    s.picks.forEach((v,i)=>{
      if(v==='defect'||v==='switch'){
        if(v==='defect')s.side[i]=1-s.side[i];else s.job[i]=1-s.job[i];
        s.change[i]={kind:v,round:s.r};
        // 单次身份变动共用次数。能力即使原先没用过也必须等到下一轮。
        s.powerAt[i]=s.r+1;
      }else if(proposal(v))proposals.push(i);
    });
    if(!proposals.length){phase(s,'commit');return}
    const owner=pick(proposals),plan=Number(s.picks[owner][1]);
    s.powerAt[owner]=0;
    s.motion={plan,role:s.job[owner],count:proposals.length};
    s.privateNote[owner]+=' 你的提案入选，已用掉本职能力。';
    for(const other of proposals)if(other!==owner)s.privateNote[other]+=' 本次未抽中你，保留提案机会。';
    if(proposals.length===1){
      s.nextPlan=plan;
      note(s,'一份提案免投，「'+plans[plan][0]+'」下轮生效。');
      phase(s,'commit');
    }else{phase(s,'ballot');greet(s,38)}
  }
  function countVotes(s){
    const yes=s.picks.filter(x=>x==='yes').length;
    const no=s.picks.filter(x=>x==='no').length;
    const passed=votePass(s.motion.role,no,s.cfg.n);
    s.tally={yes,no,abstain:s.cfg.n-yes-no,passed};
    if(passed)s.nextPlan=s.motion.plan;
    note(s,plans[s.motion.plan][0]+' · 赞成 '+yes+'，反对 '+no+'，弃权 '+s.tally.abstain+'，'+(passed?'下轮生效':'未通过')+'。');
    phase(s,'commit');
  }
  function classify(s){
    const peak=Math.max(...s.score);
    const leaders=seats(s).filter(i=>s.score[i]===peak);
    // 并列第一时直接返回，跳过后续阵营、职业判定。
    if(leaders.length>1)return {leaders,winners:leaders.slice(),
      headline:leaders.length===s.cfg.n?'全桌共同获胜':'并列第一 · 共同获胜',
      reason:names(s,leaders)+' 以 '+peak+' 议点并列第一，仅并列者获胜。'};
    const best=leaders[0];
    const sameSide=i=>s.side[i]===s.side[best],sameRole=i=>s.job[i]===s.job[best];
    const count=seats(s).filter(i=>sameSide(i)&&sameRole(i)).length,half=s.cfg.n/2;
    const winners=seats(s).filter(i=>i===best||count<=half&&sameSide(i)||count>=half&&!sameSide(i)&&sameRole(i));
    const share=count<half?'本阵营全员共享':count===half?'本阵营全员与对方同职业者共享':'第一名与对方同职业者共享';
    return {leaders,winners,headline:whoAt(s,best)+' 独占第一',
      reason:'最高 '+peak+' 议点。同阵营同职业共 '+count+' 人（含本人），'+share+'。'};
  }
  function end(s,reason='提前结算'){
    if(s.over)return;
    const {leaders,winners,headline,reason:explain}=classify(s);
    s.leaders=leaders;s.winningSeats=winners;s.winReason=explain;s.resultReason=reason;
    s.nextPlan=-1;s.snapshot={round:s.r,totals:s.score.slice()};
    phase(s,'done');
    finish(s,headline,reason+'。'+explain);
  }
  function settle(s){
    const shown=s.picks.map((v,i)=>v==='pass'?null:s.h[i].splice(Number(v),1)[0]);
    s.bin.push(...shown.filter(c=>c!=null));
    // 累计次数不因中间有人扣牌而归零。王是实际出牌，不能当作空轮。
    if(shown.every(c=>c==null))s.emptyCount++;
    const out=s.outcome=judge(s,shown);
    const gain=out.winner;
    if(gain>=0)for(const i of seats(s))if(s.side[i]===gain)s.score[i]++;
    const [a,b]=out.groups;
    const msg=gain<0?'平局':sides[gain]+'胜';
    s.previous.push({round:s.r,shown:shown.slice(),winner:gain});
    if(s.previous.length>4)s.previous.shift();
    note(s,shown.map((c,i)=>(i+1)+'席 '+(c==null?'不扣':face(c))).join(' · ')+'　红 '+a.total+' 比黑 '+b.total+'，'+msg+'。全员不扣累计 '+s.emptyCount+' 次。');
    if(interval(s)&&s.r%interval(s)===0)s.snapshot={round:s.r,totals:s.score.slice()};
    if(s.emptyCount>=4)return end(s,'全员不扣累计第 4 次');
    if(s.r>=s.cfg.rounds)return end(s,'达到 '+s.cfg.rounds+' 轮上限');
    const start=rnd(s.cfg.n);
    for(let j=0;j<s.cfg.n;j++){
      const i=(start+j)%s.cfg.n;
      while(s.h[i].length<2){
        if(!s.pile.length)return end(s,'牌堆已空，'+whoAt(s,i)+' 无法补齐两张');
        s.h[i].push(s.pile.pop());
      }
    }
    phase(s,'result');
  }
  function allowed(s,i,v){
    if(!canAct(s,i))return false;
    if(s.phase==='counsel')return v==='stay'||(v==='defect'||v==='switch')&&!s.change[i]||proposal(v)&&canPlan(s,i);
    if(s.phase==='ballot')return ['yes','no','abstain'].includes(v);
    return s.phase==='commit'&&(v==='pass'||(v==='0'||v==='1')&&s.h[i][+v]!=null);
  }
  function lock(s,i,v){
    if(!allowed(s,i,v))return false;
    s.picks[i]=v;s.ticket[i]++;
    s.turn=s.picks.indexOf(null);
    if(s.turn<0){
      if(s.phase==='counsel')decide(s);
      else if(s.phase==='ballot')countVotes(s);
      else settle(s);
    }
    return true;
  }

  function actAs(s,i,a,v=''){
    if(s.over)return false;
    if(s.phase==='result'&&a==='next'){s.r++;begin(s);return true}
    if(!canAct(s,i)||typeof v!=='string')return false;
    if(s.phase==='ballot')return a==='vote'&&lock(s,i,v);
    if(s.phase==='counsel'){
      if(a==='seal')return lock(s,i,s.drafts[i]);
      if(a!=='plan'||!allowed(s,i,v))return false;
      s.drafts[i]=v;s.ticket[i]++;return true;
    }
    if(s.phase!=='commit')return false;
    if(a==='pass')return lock(s,i,'pass');
    if(a==='ok')return lock(s,i,s.drafts[i]);
    if(a!=='card'||!['0','1'].includes(v))return false;
    s.drafts[i]=s.drafts[i]===v?'':v;s.ticket[i]++;return true;
  }
  // 输入只包含本人信息和全员已知信息，没有其他人的密选、身份、手牌或未公开分数。
  function botInput(s,i){
    const cfg=s.cfg,letter=(s.letters||[]).filter(m=>m.to===i&&m.round===s.r).at(-1);
    // 对方自称同阵营时更愿意听劝。自称是否属实，角色并不知道。
    const claims=letter?s.letters.filter(m=>m.to===i&&m.from===letter.from).map(m=>HarmonyTalk.claim(m.text).side).filter(x=>x!==null):[];
    return {side:s.side[i],role:s.job[i],level:cfg.level,style:portraitIndex(s,i),
      round:s.r,limit:cfg.rounds,motion:s.motion,phase:s.phase,empty:s.emptyCount,
      movable:!s.change[i],available:canPlan(s,i),piece:s.piece,
      hand:s.h[i].map(c=>({side:+!red(c),points:value(s,c)})),history:s.previous.map(x=>x.winner),
      advice:letter?.text||'',friendly:claims.length?claims.at(-1)===s.side[i]:null};
  }
  function chooseBot(b){
    const {side,level,style,hand}=b;
    const own=hand.filter(c=>c.side===side);
    const favors=own.length?Math.max(...own.map(c=>c.points)):0;
    if(b.phase==='counsel'){
      const losing=b.history.slice(-2).filter(k=>k===1-side).length>=2;
      if(b.movable&&b.round>1&&losing&&favors<5&&rnd(4)<2)return 'defect';
      if(b.movable&&!b.available&&b.round+1<b.limit&&rnd(5)===0)return 'switch';
      const wish=HarmonyTalk.plansIn(b.advice)[0];
      if(b.available&&wish!==undefined&&rnd(100)<(b.friendly?62:b.friendly===false?15:34))return 'p'+wish;
      if(b.available&&(rnd(100)<(b.round+1===b.limit?42:17)||/提案/.test(b.advice)))return 'p'+(level&&favors<5?pick([0,6,8]):rnd(plans.length));
      return 'stay';
    }
    if(b.phase==='ballot'){
      if(!level)return pick(['yes','no']);
      const request=/反对/.test(b.advice)?'no':/赞成/.test(b.advice)?'yes':'';
      if(request&&rnd(100)<(b.friendly?50:b.friendly===false?10:25))return request;
      const want=[0,6,8].includes(b.motion.plan)?favors<8:(b.motion.plan+style+b.round)%3!==0;
      return (b.motion.role===0)===want?'no':'yes';
    }
    if(!level&&rnd(4)!==0)return pick(['0','1','pass']);
    const ratings=hand.map(c=>{
      let score=c.side===side?c.points-5:5-c.points;
      if(b.piece===5)score*=-.6;
      if(level===2&&c.side!==side&&c.points<=3&&b.history.includes(c.side))score+=1;
      if(level===2&&c.side===side&&c.points>=11)score+=1;
      return score+(level===1?rnd(4):rnd(2))+(style===4&&side!==c.side?1:0);
    });
    if(Math.max(...ratings)<=0&&b.empty<3&&b.round<b.limit)return 'pass';
    return ratings[0]===ratings[1]?String(rnd(2)):ratings[0]>ratings[1]?'0':'1';
  }
  function bot(s){if(s.turn>=0)lock(s,s.turn,chooseBot(botInput(s,s.turn)))}
  function tick(s){
    if(!s.until||s.over)return false;
    if(Date.now()<s.until){
      if(!s.cfg.online&&typeof document!=='undefined'){
        const el=document.getElementById('clock');if(el)el.textContent=phaseClock(s);
      }
      return false;
    }
    const old=s.phase;
    // 超时仅补齐当前阶段未提交的席位。已经密封的选择不能被冲掉。
    for(const i of seats(s)){
      if(old!==s.phase||s.over)break;
      if(!given(s,i))lock(s,i,i>=s.cfg.humans?chooseBot(botInput(s,i)):({counsel:'stay',ballot:'abstain',commit:'pass'})[old]);
    }
    return true;
  }

  function deliver(s,from,to,body,code=''){
    const mail=s.letters;
    mail.push({seq:(mail.at(-1)?.seq||0)+1,role:from<s.cfg.humans?'player':'ai',
      seat:from<s.cfg.humans?from:portraitIndex(s,from),from,to,text:body,stamp:code,round:s.r});
    if(mail.length>72)mail.shift();
  }
  const between=(s,a,b)=>s.letters.filter(m=>m.from===a&&m.to===b&&m.text);
  // 角色偶尔主动给真人递信。只写发信人自己的打算，不转述别席的秘密。
  function greet(s,odds){
    if(s.cfg.humans>=s.cfg.n)return;
    for(let to=0;to<s.cfg.humans;to++){
      if(rnd(100)>=odds)continue;
      const from=s.cfg.humans+rnd(s.cfg.n-s.cfg.humans);
      deliver(s,from,to,HarmonyTalk.opening(botInput(s,from),between(s,from,to)));
    }
  }
  // 回信默认用本地对白。接入 API 时由外层取得 custom 后再投递，仍受同样的长度限制。
  function reply(s,to,from,text,stamp='',custom=null){
    if(s.over||to<s.cfg.humans||to>=s.cfg.n||from<0||from>=s.cfg.humans)return false;
    if(custom){
      if(custom.say)deliver(s,to,from,String(custom.say).slice(0,160));
      if(TableVoices.sticker(custom.stamp))deliver(s,to,from,'',custom.stamp);
      if(custom.say||custom.stamp)return true;
    }
    const b=botInput(s,to);
    if(stamp)deliver(s,to,from,'',cast[b.style][0]+':'+s.r%3);
    else deliver(s,to,from,HarmonyTalk.answer(b,text,between(s,to,from)));
    return true;
  }
  function whisper(s,from,to,text,stamp='',later=false){
    if(s.over||!Number.isInteger(from)||from<0||from>=s.cfg.humans||
      !Number.isInteger(to)||to<0||to>=s.cfg.n||from===to||typeof text!=='string'||text.length>160||
      !!text===!!stamp||stamp&&!TableVoices.sticker(stamp))return false;
    deliver(s,from,to,text,stamp);
    if(to>=s.cfg.humans&&!later)reply(s,to,from,text,stamp);
    return true;
  }
  function personal(s,i,active){
    const changed=s.change[i],when=s.powerAt[i];
    const ability=when===0?'本职能力已用':when>s.r?'第 '+when+' 轮可提案':s.r===s.cfg.rounds?'末轮不提案':'可提案一次';
    const message=changed?(changed.kind==='defect'?'已倒戈':'已易职'):'可变更一次';
    const cards=s.h[i].map((c,k)=>`<div class="hy-card">${pc(c,active&&s.phase==='commit'?'card':'',k,s.phase==='commit'&&s.drafts[i]===String(k))}
      ${value(s,c)!==val(c)?'<small>本轮计 '+value(s,c)+' 点</small>':''}</div>`).join('');
    return `<div class="hy-person hy-side-${s.side[i]}">
      <div class="hy-id"><small>${i+1} 号席 · 仅自己可见</small><b>${sides[s.side[i]]} <i>·</i> ${jobs[s.job[i]]}</b>
      <strong>${s.score[i]} 议点</strong><small>${ability}<br>${message}</small></div>
      <div class="hand hy-hand">${cards}</div></div>
      ${s.privateNote[i]?'<p class="hy-info">'+esc(s.privateNote[i])+'</p>':''}`;
  }
  function proposalLine(s){
    const p=s.motion;
    if(!p)return '';
    const [title,explain]=plans[p.plan];
    const totals=s.tally;
    const status=s.phase==='ballot'?gate(p.role,s.cfg.n):p.count===1?'单份提案，免投通过':
      totals?'赞成 '+totals.yes+' · 反对 '+totals.no+' · 弃权 '+totals.abstain+'　'+(totals.passed?'通过':'未通过'):'';
    return `<div class="hy-proposal"><small>${p.count===1?'一份提案':p.count+' 份提案中抽到'+jobs[p.role]} · ${status}</small>
      <b>${s.phase==='ballot'?'待表决':s.nextPlan>=0?'下轮生效':s.over?'本局结束':'未生效'}　${title}</b>
      <span>${explain}</span></div>`;
  }
  function choices(s,i){
    const choice=s.drafts[i];
    const select=(v,title,disabled=false)=>btn(title,'plan',v,choice===v?'hy-picked':'',disabled);
    if(s.phase==='counsel'){
      const isPlan=proposal(choice),allow=canPlan(s,i);
      const label=isPlan?'提案 · '+plans[+choice[1]][0]:({stay:'不发动',defect:'倒戈',switch:'易职'})[choice];
      const explain=choice==='defect'?'转为'+sides[1-s.side[i]]+'，保留议点。'+(s.r===s.cfg.rounds?'本轮结束即结算。':'下轮恢复本职能力。'):
        choice==='switch'?'改任'+jobs[1-s.job[i]]+'，阵营不变。'+(s.r===s.cfg.rounds?'本轮结束即结算。':'下轮获得新能力。'):
        isPlan?plans[+choice[1]][1]:'想保留身份和技能，可直接确认不发动。';
      return `<section class="hy-actions"><div class="hy-switch">
        ${select('stay','不发动')}${select('defect','倒戈',!!s.change[i])}${select('switch','易职',!!s.change[i])}</div>
        ${allow?`<details class="hy-plans"${isPlan?' open':''}><summary>${isPlan?'已选 · '+label:'提一条方针'} <small>下轮生效</small></summary>
        <div>${plans.map(([name,info],k)=>select('p'+k,'<b>'+name+'</b><small>'+info+'</small>')).join('')}</div></details>`:
          '<small>'+(s.r===s.cfg.rounds?'最后一轮没有下一轮，提案已关闭。':s.powerAt[i]?'身份刚变动，下轮方可提案。':'已用过本职能力。')+'</small>'}
        <p>${explain}</p>${btn('确认 · '+label,'seal','','primary')}</section>`;
    }
    if(s.phase==='ballot')return `<div class="hy-actions"><p>每人一票，票数合计公开，每席的投票保密。以全桌 ${s.cfg.n} 席为分母。</p>
      <div class="hy-switch">${btn('赞成','vote','yes')}${btn('反对','vote','no')}${btn('弃权','vote','abstain')}</div></div>`;
    const c=s.h[i][choice];
    return `<div class="hy-actions"><p>${c==null?'点一张手牌暗扣，或不扣保留两张。':
      '这张牌计入'+sides[+!red(c)]+'，本轮按 '+value(s,c)+' 点算。'}</p>
      <div class="hy-switch">${btn('不扣牌','pass')}${btn(c==null?'先选一张':'暗扣 '+face(c),'ok','','primary',c==null)}</div></div>`;
  }
  function reveal(s){
    const out=s.outcome;
    if(!out)return '';
    const winner=out.winner<0?'本轮平局':sides[out.winner]+'胜';
    const panels=out.groups.map((g,i)=>{
      const detail=g.count===0?'无牌':g.count===1?'单张 '+g.hi:'('+g.hi+' + '+g.lo+') ÷ 2 '+(s.piece===7?'向下':'向上')+'取整';
      return `<div class="hy-points hy-side-${i}"><b>${sides[i]} <strong>${g.total}</strong></b><small>${detail}${g.bonus?' · 加 1':''}</small></div>`;
    }).join('');
    const marks=out.shown.map((c,i)=>`<div class="hy-open"><small>${i+1} 席</small>
      ${c==null?'<span>未扣</span>':pc(c,'','',false,true)}${c!=null&&val(c)!==value(s,c)?'<small>计 '+value(s,c)+' 点</small>':''}</div>`).join('');
    return `<div class="hy-reveal"><h3>${out.flip?'物极必反 · ':''}${winner}　<small>${out.winner<0?'无人加分':'胜方每人加 1 议点'}</small></h3>
      <div class="hy-duo">${panels}</div><div class="hy-show">${marks}</div></div>`;
  }
  function dashboard(s,i){
    return `<div class="hy-status"><div class="hy-progress"><span>全员不扣　<b>${s.emptyCount} / 4</b></span><span>余牌 ${s.pile.length}</span></div>
      <div class="hy-beats" aria-label="全员不扣累计 ${s.emptyCount} 次">${[1,2,3,4].map(k=>'<i class="'+(k<=s.emptyCount?'sounded':'')+'"></i>').join('')}</div>
      <small>${s.emptyCount===3&&!s.over?'再有一轮全员不扣，立即结算。':'累计第 4 次终局，中途不清零。'}</small></div>`;
  }
  function scoreBoard(s,me){
    const title=s.over?'最终身份与议点':s.snapshot?'第 '+s.snapshot.round+' 轮公开议点':'议点暂未公开';
    const body=seats(s).map(i=>{
      const publicScore=s.snapshot?s.snapshot.totals[i]+' 分':'—';
      const extra=s.over?sides[s.side[i]]+' · '+jobs[s.job[i]]:s.redCounts.length?'起手红牌 '+s.redCounts[i]+' 张':'';
      const mark=s.over?s.winningSeats.includes(i)?s.leaders.includes(i)?'第一 · 胜':'共享胜利':'未胜':s.turn<0?'':given(s,i)?'已交':i>=s.cfg.humans?'电脑席':'密选中';
      return `<div class="hy-seat${i===me?' hy-self':''}${s.over&&s.winningSeats.includes(i)?' hy-won':''}">
        ${seatPic(s,i)}<div><b>${i>=s.cfg.humans?'<span class="hy-seat-no">'+(i+1)+' · </span>':''}${esc(whoAt(s,i))}</b><small>${extra||mark}</small></div><div><strong>${publicScore}</strong>${extra?'<small>'+mark+'</small>':''}</div></div>`;
    }).join('');
    return `<section class="hy-board"><div class="hy-heading"><b>${title}</b>${s.over?'':'<small>'+(interval(s)?'每 '+interval(s)+' 轮公布':'仅终局公布')+'</small>'}</div><div class="hy-roster">${body}</div></section>`;
  }
  function viewFor(s,i,room=false){
    const live=s.turn>=0&&!s.over,own=i>=0&&i<s.cfg.n&&live,active=own&&!given(s,i);
    const variationIndex=variation(s);
    const count=s.picks.slice(0,s.cfg.humans).filter(x=>x!=null).length;
    const sub=s.phase==='counsel'?'与大家聊天或私信，选一项秘密行动。':s.phase==='commit'?'只按亮出的牌色分组，王是 0 点，不翻转。':'看清门槛后选择一票。';
    const event=s.piece>=0?'<div class="hy-effect"><b>本轮 · '+plans[s.piece][0]+'</b> '+esc(s.effect)+'</div>':'';
    const v=variationIndex?'<div class="hy-effect"><b>变奏 · '+variations[variationIndex][0]+'</b> '+variations[variationIndex][1]+'</div>':'';
    return `<section class="panel stack hy-table" data-phase="${s.phase}">
      <div class="hy-heading"><h3>${phaseName[s.phase]}${s.until?'　<span id="clock">'+(room?'':phaseClock(s))+'</span>':''}</h3>
      <small>${live?count+' / '+s.cfg.humans+' 位真人已交':'第 '+s.r+' 轮'}</small></div>
      ${own?personal(s,i,active):''}
      ${live?event+v+proposalLine(s):reveal(s)}
      ${active?'<p class="hy-note">'+sub+'</p>'+choices(s,i):live?'<p class="hy-note">'+(own?'已密封 · 等待其他人提交。':'观战中 · 全席确认后公布结果。')+'</p>':''}
      ${!live&&!s.over&&!room?btn('下一轮','next','','primary'):''}
      ${dashboard(s,i)}${live?'':event+v+proposalLine(s)}
      ${scoreBoard(s,i)}
      <details class="hy-tips"><summary>本桌规则速查</summary>${help}</details>
    </section>`;
  }

  const help=`<p>4、6、8、10、12 席。两副牌共 108 张，每人两张。起初红黑各半，两种职业也各半，分别洗牌发放。</p>
    <h3>密议与表决</h3>
    <p>每轮在不发动、提案、倒戈、易职中选一项。倒戈换阵营，易职换职业，两者合计整局一次。议点跟着人走，变更后的能力下轮才能使用。</p>
    <p>每人可提案一次。只有一份就直接通过，多份则等概率抽一份，全员秘密投票。执行官要反对超过半数，参议员要反对不超过半数。只消耗被抽中者的能力。方针只在下一轮生效，最后一轮不提案。</p>
    <h3>扣一张，或不扣</h3>
    <p>按牌面颜色分组。A 算 1，J、Q、K 为 11、12、13。大王红、小王黑，均为 0，不翻王。合议点取同色最高和最低点的平均值，向上取整。单张取本身，无牌为 0。胜色阵营每人得 1 议点，平局无人加分。</p>
    <p>从随机一席起顺时针补至两张，不洗回弃牌。达到轮限、有人补不齐、累计四轮全员不扣，任一条件满足即结算。轮次不必连续。</p>
    <h3>谁能赢</h3>
    <p>最高议点并列，仅并列者获胜，跳过阵营及职业判定。独占第一时，统计与第一名同阵营同职业的人（含本人）。不超过全桌半数，同阵营共享。不少于半数，异阵营同职业者共享。正好半数，两份名单合并。第一名始终获胜。</p>
    <p>限时局将时间按 7、1、2 分给密议、表决和暗扣。全员确认便推进。超时按不发动、弃权或不扣处理。私信从聊天窗口选择收件席位。</p>`;
  const options=`<label>议事限时<select name="minutes">
    <option value="10">每轮 10 分钟</option><option value="15">每轮 15 分钟</option>
    <option value="20">每轮 20 分钟</option><option value="off">不限时</option></select></label>
    <label>每隔几轮公布议点<input name="revealEvery" type="number" min="0" max="99" required value="3"><small>填 0 只在终局公布</small></label>
    <label>额外变奏<select name="variation">${variations.map(([name],i)=>'<option value="'+i+'">'+name+'</option>').join('')}</select>
    <small id="hy-variation">${variations[0][1]}</small></label>`;
  function valid(s){
    const n=s.cfg.n,arr=(a,p)=>Array.isArray(a)&&a.length===n&&a.every(p);
    const within=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
    const card=v=>within(v,0,53),flag=v=>v===0||v===1;
    if(!sizes.includes(n)||!within(s.emptyCount,0,4)||!Object.hasOwn(phaseName,s.phase)||
      !within(interval(s),0,99)||!within(variation(s),0,2)||!['off','10','15','20'].includes(s.cfg.opt.minutes??'10')||
      !arr(s.side,flag)||!arr(s.job,flag)||!arr(s.change,x=>!x||['defect','switch'].includes(x.kind)&&within(x.round,1,s.r))||
      !arr(s.powerAt,v=>within(v,0,s.r+1))||!arr(s.ticket,Number.isSafeInteger)||!arr(s.score,v=>within(v,0,s.r))||
      !arr(s.h,h=>Array.isArray(h)&&h.length<=2&&(s.over||h.length===2)&&h.every(card))||
      !arr(s.drafts,v=>typeof v==='string'&&/^(stay|defect|switch|p[0-8]|[01])?$/.test(v))||
      !arr(s.picks,v=>v===null||typeof v==='string'&&/^(stay|defect|switch|p[0-8]|yes|no|abstain|pass|[01])$/.test(v))||
      !arr(s.privateNote,v=>typeof v==='string')||!within(s.piece,-1,8)||!within(s.nextPlan,-1,8)||
      !s.over&&s.phase!=='result'&&(s.turn!==s.picks.indexOf(null)||s.turn<0)||
      !!s.over!==(s.phase==='done')||(s.turn<0)!==['result','done'].includes(s.phase))return false;
    const all=[...s.pile,...s.h.flat(),...s.bin],counts=Array(54).fill(0);
    if(all.length!==108||all.some(c=>!card(c)||++counts[c]>2))return false;
    if(s.outcome&&(!arr(s.outcome.shown,c=>c===null||card(c))||JSON.stringify(judge(s,s.outcome.shown))!==JSON.stringify(s.outcome)))return false;
    if(s.snapshot&&(!within(s.snapshot.round,1,s.r)||!arr(s.snapshot.totals,v=>within(v,0,s.r))))return false;
    if(s.motion&&(!flag(s.motion.role)||!within(s.motion.plan,0,8)||!within(s.motion.count,1,n)))return false;
    if(s.tally&&![s.tally.yes,s.tally.no,s.tally.abstain].every(v=>within(v,0,n)))return false;
    if(!Array.isArray(s.redCounts)||s.redCounts.length&&!arr(s.redCounts,v=>within(v,0,2))||
       !Array.isArray(s.mapping)||!s.mapping.every(v=>within(v,-1,13)))return false;
    if(!Array.isArray(s.letters)||s.letters.length>72||s.letters.some(v=>!within(v.from,0,n-1)||!within(v.to,0,n-1)||typeof v.text!=='string'))return false;
    if(s.over&&JSON.stringify(s.winningSeats)!==JSON.stringify(classify(s).winners)){
      // 旧版已经结算的全桌同胜记录仍可回看，未结算的存档采用新规则。
      if(s.over.headline!=='全桌共同获胜'||classify(s).leaders.length<2||
         !s.winReason?.endsWith(' 席全部获胜。')||JSON.stringify(s.winningSeats)!==JSON.stringify(seats(s)))return false;
    }
    return true;
  }
  return {title:'风华合韵',tagline:'各怀身份，同奏一曲。密议改写下一轮，并列第一者共同获胜。',min:4,max:12,seats:6,sizes,rounds:6,
    init,act:(s,a,v)=>actAs(s,s.turn,a,String(v??'')),bot,tick,end,valid,view:s=>viewFor(s,s.turn),viewFor,
    actAs,canAct,options,help,plans,variations,whisper,reply,
    _test:{classify,judge,applyPlan,value,botInput,votePass,allowed}};
})();
