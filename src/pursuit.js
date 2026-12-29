'use strict';
// 永恒追讨：最多八位挑战者围攻一位魔王。本机、临时房和云房共用裁定，密选只写入对应席位。
// 原稿留白处的读法集中写在 help 的「实现约定」，改规则时请两边一起改。
MODES.pursuit=(()=>{
  // 魔王的信念按总人数算，魔王自己也算一个。
  const HERO=40,PER=20,HAND=4;
  const camps=['挑战者方','魔王方'],tones=['红','黑'];
  const phaseName={announce:'通名',recommit:'决定是否改扣',shift:'移驾',show:'明察',ask:'互问',answer:'回答',challenge:'信或质疑',commit:'暗扣',bet:'牌注',spark:'议点',deed:'行动',encore:'连辩',link:'共链',linkdrop:'共链弃牌',recover:'弃牌补手',browse:'共览选牌',result:'本轮结算',done:'终局'};
  // 高阶特殊规则沿用针锋相对的名目，双人条款改写成多人可执行的版本。回归始终开启。
  const extra={
    ...TableVariants.rules,
    shift:['移驾','每席整局限 8 次。补牌前，挑战者可送魔王 1 张余牌，魔王可送一名存活挑战者 1 张。下轮该牌不计入均点，开轮时对方整手来自你则得 1 议点。'],
    ask:['互问','每轮魔王与轮值挑战者互问一次，只答是或否，可以说谎。质疑会公开两人的手牌，猜对的提问者或被误解的回答者得 1 议点，本轮停止互问。'],
    show:['明察','每轮扣牌前，各席公开至少一张入手后没明察过的牌。一次公开全部手牌得 1 议点。'],
    link:['共链','每方每局 3 次。对决结束后执红方可翻开牌堆顶牌，存活各席可弃 1 张同花色或同点的手牌，随后补牌。'],
    again:['连辩','每方每局 3 次。对决结束后执红方可用余牌再打一组，由魔王对一位挑战者，另扣 1–2 张。'],
    invert:['反述','按选定的轮次奇偶和牌面奇偶，把对应点数改为负数。议事点数为负时，行动值按绝对值算。'],
    color:['调色','牌面与轮次奇偶不同时，红黑互换。'],
    browse:['共览','打平的两席从明置牌堆里秘密挑选补牌。选中同一张则各得 1 议点，那张牌弃掉，缺的牌改为暗摸。'],
    gift:['巧礼','对决后，己色议事点数 ≥ 当前轮数，或 ≤ 自己的余牌数，额外得 1 议点。每席每轮至多一次。'],
    bet:['牌注','扣牌后再暗置 0–2 张余牌。对决胜者得到双方牌注总张数的议点。魔王的牌注只随本轮第一组。'],
    invest:['增益投资','兑现议点时可改为投资，2 议点记 2 次。累计 2 次己色点数 +1，4 次每胜一组 +1 议点，6 次后可两度从弃牌挑 1–2 张补手，8 次起若全场投资之和不超过轮数，所在阵营直接获胜。']
  };
  const policies=[
    ['底牌交易','存活各席随机取等量手牌，一起传给顺时针下一席。'],
    ['临界宣告','每席公开一张最高或最低点的手牌。'],
    ['换位思考','随机抽两个不同的非零点数，本轮互换。'],
    ['物极必反','一组对决里只有一种颜色时，再翻转一次胜负。'],
    ['局部微操','偶数牌加 1、奇数牌减 1，或反过来。王仍为 0。'],
    ['定向调节','指定王牌、花牌或数字牌，各席把这类手牌等量换掉一次。'],
    ['互通有无','公开各席手牌的一项统计。'],
    ['低位妥协','均点改为向下取整，或较小均点获胜。'],
    ['风云突变','本轮交换红黑、存活各席手牌混洗重分，或临时生效调色与反述中的一项。']
  ];
  const seats=s=>Array.from({length:s.cfg.n},(_,i)=>i);
  const row=(s,fn)=>seats(s).map(fn);
  const alive=(s,i)=>s.hp[i]>0;
  const living=s=>seats(s).filter(i=>alive(s,i));
  const heroes=s=>living(s).filter(i=>i!==s.boss);
  const camp=(s,i)=>+(i===s.boss);
  const tone=(s,i)=>camp(s,i)^s.rouge;
  const rule=(s,k)=>!!s.cfg.opt[k]||s.temp===k;
  // 魔王每轮只出手一次，群攻减半，单体按一倍算。旧存档里选过原稿数值的那一局照旧打完。
  const once=s=>s.cfg.opt.balance!=='base';
  const wide=(s,hit)=>once(s)?Math.ceil(hit/2):hit,focus=(s,hit)=>once(s)?hit:hit*2;
  const magic=s=>s.cfg.opt.faces!=='off';
  const name=(s,i)=>(s.cfg.humans===1&&i===0?'你':who(s,i));
  const title=(s,i)=>(i===s.boss?'魔王 · ':'')+name(s,i);
  const faces=list=>list.map(face).join(' ')||'空手';
  const total=s=>s.max.reduce((a,b)=>a+b,0);

  function init(s){
    const n=s.cfg.n,seat=s.cfg.opt.boss;
    s.boss=seat==='me'?0:seat==='random'?rnd(n):n-1;
    // 旧存档的「再来一局」会带着已取消的数值选项。
    delete s.cfg.opt.balance;
    s.max=row(s,i=>i===s.boss?n*PER:HERO);
    s.hp=s.max.slice();
    s.shield=row(s,()=>0);s.score=row(s,()=>0);s.pts=row(s,()=>0);
    s.inv=row(s,()=>0);s.rescue=row(s,()=>2);
    s.links=[3,3];s.encores=[3,3];
    s.h=row(s,()=>[]);s.open=row(s,()=>[]);s.seen=row(s,()=>[]);
    s.ticket=row(s,()=>0);s.picks=row(s,()=>[]);s.drafts=row(s,()=>[]);s.aim=row(s,()=>-1);
    s.pile=shuffle([...deck(),...deck()]);s.bin=[];
    s.play=row(s,()=>[]);s.bets=row(s,()=>[]);
    s.duels=[];s.order=[];s.at=0;s.queue=[];s.after='';s.acted=0;s.temp='';s.evt={};s.qa=null;s.shown=-1;
    s.gifted=[];s.ties=[];s.told=[];s.rouge=0;s.rival=-1;s.guard={r:0};s.winningSeats=[];
    if(rule(s,'shift'))s.courier={left:row(s,()=>8),tags:row(s,()=>[]),played:row(s,()=>[])};
    if(rule(s,'declare'))s.calls=row(s,()=>null);
    s.speech='诸多信念，等你们一张一张来讨。';
    refill(s);begin(s);
  }
  // 一次收集若干席位的密选。turn 永远指向尚未提交的第一席，其他席可在联机时同时作答。
  function gather(s,phase,list){
    s.phase=phase;
    s.picks=row(s,i=>list.includes(i)?null:[]);
    s.drafts=row(s,()=>[]);
    s.ticket=s.ticket.map(t=>t+1);
    s.turn=s.picks.indexOf(null);
    if(s.turn<0)settle(s);
  }
  function rest(s,phase){s.phase=phase;s.picks=row(s,()=>[]);s.turn=-1;s.ticket=s.ticket.map(t=>t+1)}
  function tell(s,text){s.told.push(text);if(s.told.length>40)s.told.shift();note(s,text)}
  function gain(s,i,n,why){
    if(n<=0||!alive(s,i))return;
    s.pts[i]+=n;s.score[i]+=n;
    tell(s,name(s,i)+' · '+why+' +'+n+' 议点');
  }
  const take=(list,x)=>list.splice(list.indexOf(x),1)[0];

  function begin(s){
    s.rouge=(s.r-1)%2;s.duels=[];s.gifted=[];s.ties=[];s.told=[];s.evt={};s.temp='';s.qa=null;s.shown=-1;s.after='';s.rival=-1;
    s.play=row(s,()=>[]);s.bets=row(s,()=>[]);s.open=row(s,()=>[]);
    // 临时盾保护到下一轮结束。上上轮留下的盾在开轮时失效。
    if(s.guard.r<s.r-1)s.shield=row(s,()=>0);
    const list=heroes(s),k=(s.r-1)%list.length;
    s.order=list.slice(k).concat(list.slice(0,k));
    s.at=0;
    if(s.courier)for(const i of living(s)){
      const tags=s.courier.tags[i],from=tags[0]?.from;
      if(Number.isInteger(from)&&camp(s,i)!==camp(s,from)&&tags.length===s.h[i].length&&
         tags.every(mark=>mark?.from===from))gain(s,from,1,'移驾 · 对方全手来自你');
    }
    if(richWin(s))return;
    policy(s);
    const fresh=living(s).filter(i=>s.h[i].some(c=>!s.seen[i].includes(c)));
    if(rule(s,'show')&&fresh.length)return gather(s,'show',fresh);
    asking(s);
  }
  function richWin(s){
    const rich=living(s).filter(i=>s.inv[i]>=8);
    if(!rule(s,'invest')||!rich.length||s.inv.reduce((a,b)=>a+b,0)>s.r)return false;
    end(s,'投资胜出',camp(s,rich[0]));return true;
  }
  function policy(s){
    const opt=s.cfg.opt.policy;
    if(opt==null||opt==='')return;
    const id=opt==='random'?rnd(policies.length):Number(opt);
    if(!Number.isInteger(id)||!policies[id])return;
    const e=s.evt={id},all=living(s);let text='';
    switch(id){
      case 0:{
        const n=1+rnd(Math.max(1,Math.min(HAND,...all.map(i=>s.h[i].length))));
        const hands=all.map(i=>shuffle(markedHand(s,i)));
        const packs=hands.map(h=>h.splice(0,n));
        all.forEach((i,j)=>dealMarked(s,i,hands[j].concat(packs[(j+all.length-1)%all.length])));
        s.seen=row(s,()=>[]);
        text='各席顺时针传 '+n+' 张';break;
      }
      case 1:{
        const high=rnd(2);
        for(const i of all)if(s.h[i].length)s.open[i]=[s.h[i].slice().sort((a,b)=>(high?1:-1)*(val(b)-val(a)))[0]];
        text='各席公开一张最'+(high?'高':'低')+'点的牌';break;
      }
      case 2:e.change=shuffle(Array.from({length:13},(_,i)=>i+1)).slice(0,2);text='点数 '+e.change.join(' ⇄ ');break;
      case 3:e.mono=true;text='单色对决再翻转一次胜负';break;
      case 4:e.delta=pick([1,-1]);text=e.delta>0?'偶数 +1，奇数 −1':'偶数 −1，奇数 +1';break;
      case 5:{
        const kind=rnd(3);
        for(const i of all)s.h[i]=s.h[i].map((c,k)=>{
          if(!s.pile.length||(c>51?0:val(c)>10?1:2)!==kind)return c;
          if(s.courier)s.courier.tags[i][k]=null;
          s.bin.push(c);return s.pile.pop();
        });
        text='换掉'+['王牌','花牌','数字牌'][kind];break;
      }
      case 6:{
        const kind=rnd(4);
        text=['手牌总点数','红 / 黑张数','花牌张数','最高点'][kind]+'　'+all.map(i=>{
          const h=s.h[i],v=h.map(val),reds=h.filter(red).length;
          return name(s,i)+' '+[v.reduce((a,b)=>a+b,0),reds+'/'+(h.length-reds),v.filter(x=>x>10).length,Math.max(0,...v)][kind];
        }).join('，');break;
      }
      case 7:if(rnd(2)){e.low=true;text='较小的议事点数获胜'}else{e.floor=true;text='议事点数向下取整'}break;
      default:{
        const kind=rnd(s.cfg.adapt?2:3);
        if(kind===0){s.rouge=1-s.rouge;text='本轮红黑互换'}
        else if(kind===1){
          const mix=shuffle(all.flatMap(i=>markedHand(s,i)));
          for(const i of all)dealMarked(s,i,mix.splice(0,s.h[i].length));
          s.seen=row(s,()=>[]);text='手牌混洗重分';
        }else{s.temp=pick(['color','invert']);text='临时生效 · '+extra[s.temp][0]}
      }
    }
    e.text=text;tell(s,'执行方针「'+policies[id][0]+'」'+text);
  }
  function asking(s){
    if(rule(s,'ask')&&s.order.length)s.queue=[[s.boss,s.order[0]],[s.order[0],s.boss]];
    else s.queue=[];
    nextAsk(s);
  }
  function nextAsk(s){
    const pair=s.queue.shift();
    if(!pair)return covering(s);
    s.qa={from:pair[0],to:pair[1],q:'',yes:null};
    gather(s,'ask',[pair[0]]);
  }
  const questions=['f','j','r1','r2','r3','b1','b2','b3','v1','v3','v5','v7','v9','v10'];
  const askText=q=>q==='f'?'你有花牌吗':q==='j'?'你有王牌吗':q[0]==='v'?'你有 '+q.slice(1)+' 点的牌吗':'你恰好有 '+q[1]+' 张'+(q[0]==='r'?'红':'黑')+'牌吗';
  const truth=(q,h)=>q==='f'?h.some(c=>val(c)>10):q==='j'?h.some(c=>c>51):q[0]==='v'?h.some(c=>val(c)===+q.slice(1)):h.filter(c=>red(c)===(q[0]==='r')).length===+q[1];
  function covering(s){gather(s,'commit',living(s).filter(i=>s.h[i].length))}

  // 计分只认生效后的颜色和点数。花色与牌型效果看原牌面。
  function effective(s,c){
    const e=s.evt,v=val(c),joker=c>51;
    let side=+!red(c),pt=v;
    if(rule(s,'color')&&v%2!==s.r%2)side=1-side;
    if(!joker){
      if(e.change?.includes(v))pt=e.change[1-e.change.indexOf(v)];
      if(e.delta)pt+=(v%2?-1:1)*e.delta;
      if(rule(s,'invert')&&s.r%2===+(s.cfg.opt.roundParity??1)&&v%2===+(s.cfg.opt.cardParity??1))pt=-pt;
    }
    return {side,pt,joker};
  }
  // 花色效果返回 [挑战者得点, 魔王得点] 及说明。每条效果各自判断，能同时触发。
  function suits(a,b){
    const all=[a,b],out=[0,0],why=[];
    const of=k=>all.map(list=>list.filter(c=>c<52&&Math.floor(c/13)===k));
    for(const [k,sign,label] of [[0,1,'红桃对红桃，大者'],[2,-1,'黑桃对黑桃，小者']]){
      const [x,y]=of(k);
      if(x.length!==1||y.length!==1||val(x[0])===val(y[0]))continue;
      const w=(val(x[0])-val(y[0]))*sign>0?0:1;
      out[w]++;why.push([w,label]);
    }
    const field=a.concat(b).filter(c=>c<52);
    for(const [k,warm,label] of [[1,true,'独有方片，且为最大红牌'],[3,false,'独有梅花，且为最小黑牌']]){
      const own=of(k),w=own[0].length?0:1;
      if(!!own[0].length===!!own[1].length)continue;
      const same=field.filter(c=>red(c)===warm).map(val),mine=own[w].map(val);
      if(warm?Math.max(...mine)===Math.max(...same):Math.min(...mine)===Math.min(...same)){out[w]++;why.push([w,label])}
    }
    return {out,why};
  }
  function patterns(list){
    const v=list.map(val),out=[];
    if(v.length>1&&Math.max(...v)-Math.min(...v)>=10)out.push('殊对');
    if(v.some((x,i)=>v.some((y,j)=>j>i&&x+y===13)))out.push('环律');
    return out;
  }
  // 纯函数。AI 试算与正式摊牌共用，所以电脑没有另一套规则。
  function clash(s,hero,a,b,omitted=[]){
    const list=a.concat(b),e=s.evt,on=magic(s);
    const buff=[0,0];
    for(const i of [hero,s.boss])if(s.inv[i]>=2)buff[tone(s,i)]=1;
    const j=evaluate(list.filter((_,k)=>!omitted[k]).map(c=>effective(s,c)),{flip:false,low:e.low,floor:e.floor,mono:e.mono,buff});
    let win=j.w<0?-1:j.w^s.rouge,crown=false;
    const jokers=[a,b].map(x=>x.some(c=>c>51));
    if(on&&jokers[0]!==jokers[1]){win=jokers[0]?0:1;crown=true}
    // 反述会让议事点数变负。比大小用原数，行动值一律取绝对值。
    const points=[j.r,j.b].map(Math.abs),own=win<0?0:points[win^s.rouge];
    // 王牌强制取胜或单色翻转时，己色可能没有点数，改用场上较高的一方。
    const x=win<0?0:crown||!own?Math.max(...points):own;
    const shape=on?patterns(list):[],top=Math.max(0,...list.map(val));
    const face=on&&top>10?1+shape.length:1,digit=on&&top>0&&top<11?2:1;
    return {j,win,crown,x,top,shape,hit:x*face*digit,aid:x*digit,suit:on?suits(a,b):{out:[0,0],why:[]}};
  }

  function resolve(s,hero,again=false){
    const a=s.play[hero],b=s.play[s.boss];
    const omitted=s.courier?[...s.courier.played[hero],...s.courier.played[s.boss]].map(t=>t?.until===s.r):[];
    const c=clash(s,hero,a,b,omitted);
    const pair=[hero,s.boss];
    const duel={hero,cards:[a.slice(),b.slice()],j:c.j,win:c.win,crown:c.crown,x:c.x,hit:c.hit,aid:c.aid,shape:c.shape,top:c.top,suits:c.suit.why.map(([w,t])=>[w,t]),again,deed:''};
    s.duels.push(duel);
    note(s,(again?'连辩　':'')+name(s,hero)+' '+faces(a)+' 对 魔王 '+faces(b)+'　红 '+c.j.r+' · 黑 '+c.j.b+'　'+(c.win<0?'平局':camps[c.win]+'胜')+(c.crown?'（王牌强制）':''));
    if(omitted.includes(true))tell(s,'移驾免计 · '+faces(a.concat(b).filter((_,k)=>omitted[k])));
    if(c.win>=0){
      const i=pair[c.win];
      if(TableVariants.honest(s.calls?.[i],s.play[i]))gain(s,i,1,'通名属实且未改扣');
    }
    c.suit.out.forEach((n,w)=>{if(n)gain(s,pair[w],n,'花色')});
    if(!again&&c.win>=0){
      const first=s.duels.length===1,stake=s.bets[hero].length+(first?s.bets[s.boss].length:0);
      gain(s,pair[c.win],stake,'牌注');
    }
    if(c.win>=0&&s.inv[pair[c.win]]>=4)gain(s,pair[c.win],1,'投资胜分');
    if(c.win<0)s.ties=[...new Set([...s.ties,...pair])];
    if(rule(s,'gift'))for(const i of pair){
      const v=tone(s,i)?c.j.b:c.j.r;
      if(!s.gifted.includes(i)&&(v>=s.r||v<=s.h[i].length)){s.gifted.push(i);gain(s,i,1,'巧礼')}
    }
    sound('flip');
    s.after=again?'encored':'duel';
    s.queue=pair.filter(i=>s.pts[i]>1);
    sparks(s);
  }
  function sparks(s){
    while(s.queue.length){
      const i=s.queue.shift();
      if(alive(s,i)&&s.pts[i]>1){s.aim[i]=aimDefault(s,i,'spark');return gather(s,'spark',[i])}
    }
    deed(s);
  }
  function deed(s){
    if(checkOver(s))return;
    const d=s.duels.at(-1),i=d.win<0?-1:d.win?s.boss:d.hero;
    if(i<0||!alive(s,i)||d.hit<=0)return onward(s);
    if(i===s.boss&&once(s)&&s.acted===s.r){d.deed='本轮已经行动过，这一组不再出手';return onward(s)}
    s.aim[i]=aimDefault(s,i,'deed');
    gather(s,'deed',[i]);
  }
  function aimDefault(s,i,phase){
    if(i===s.boss)return heroes(s).sort((a,b)=>s.hp[a]+s.shield[a]-s.hp[b]-s.shield[b])[0]??-1;
    return phase==='deed'||phase==='spark'?i:-1;
  }
  function onward(s){
    if(s.after==='encored')return linking(s);
    s.at++;duelling(s);
  }
  function duelling(s){
    while(s.at<s.order.length){
      const i=s.order[s.at];
      if(alive(s,i)&&(s.play[i].length||s.play[s.boss].length))return resolve(s,i);
      s.at++;
    }
    encore(s);
  }
  const speaker=s=>s.rouge?s.boss:s.order.find(i=>alive(s,i)&&s.h[i].length)??-1;
  function encore(s){
    const i=speaker(s);
    if(rule(s,'again')&&s.encores[s.rouge]>0&&i>=0&&s.h[s.boss].length&&heroes(s).some(k=>s.h[k].length)){
      s.aim[i]=i===s.boss?heroes(s).filter(k=>s.h[k].length).sort((a,b)=>s.hp[a]-s.hp[b])[0]:i;
      return gather(s,'encore',[i]);
    }
    linking(s);
  }
  function linking(s){
    const i=speaker(s);
    if(rule(s,'link')&&s.links[s.rouge]>0&&s.pile.length&&i>=0)return gather(s,'link',[i]);
    tidy(s);
  }
  const match=(a,b)=>val(a)===val(b)||a<52&&b<52&&suit(a)===suit(b);
  function strike(s,i,amount){
    const soak=Math.min(s.shield[i],amount);
    s.shield[i]-=soak;
    const real=Math.min(s.hp[i],amount-soak);
    s.hp[i]-=real;
    if(s.hp[i]<=0){
      // 阵亡后不再摸牌。手牌和尚未亮出的扣牌都进入弃牌堆，不公开牌面。
      s.shield[i]=0;s.pts[i]=0;
      s.bin.push(...s.h[i].splice(0));
      if(s.courier)s.courier.tags[i]=[];
      tell(s,title(s,i)+' 信念归零，离席');
    }
    return real;
  }
  const loss=n=>n?'−'+n:'被盾挡下',hurt=n=>n?'造成 '+n+' 点伤害':'被盾全部挡下';
  function mend(s,i,amount){
    const real=Math.min(s.max[i]-s.hp[i],amount);
    s.hp[i]+=real;return real;
  }
  function checkOver(s){
    if(s.over)return true;
    if(!alive(s,s.boss)){end(s,'魔王信念归零',0);return true}
    if(!heroes(s).length){end(s,'挑战者全部离席',1);return true}
    return false;
  }
  // 魔王一轮只出手一次，可以先忍住，等更高的一组。
  const canHold=(s,i)=>i===s.boss&&once(s)&&s.after==='duel'&&s.order.slice(s.at+1).some(k=>alive(s,k));
  function carry(s,i,act,to){
    const d=s.duels.at(-1);let text='';
    if(act==='hold'){d.deed='按住不动，等下一组';return}
    if(i===s.boss)s.acted=s.r;
    if(act==='hit')text='攻击魔王，'+hurt(strike(s,s.boss,d.hit));
    else if(act==='sweep')text='群攻，'+heroes(s).map(k=>name(s,k)+' '+loss(strike(s,k,wide(s,d.hit)))).join('，');
    else if(act==='strike')text='单体攻击 '+name(s,to)+'，'+hurt(strike(s,to,focus(s,d.hit)));
    else if(act==='mend')text='为'+(to===i?'自己':' '+name(s,to)+' ')+'回复 '+mend(s,to,d.aid)+' 点';
    else{
      s.shield[to]+=d.aid;s.guard={r:s.r};
      text='给'+(to===i?'自己':' '+name(s,to)+' ')+'加 '+d.aid+' 点临时盾';
    }
    d.deed=text;tell(s,title(s,i)+' '+text);
  }
  function tidy(s){
    if(checkOver(s))return;
    for(const i of seats(s))s.bin.push(...s.play[i].splice(0),...s.bets[i].splice(0));
    if(s.courier&&s.r<s.cfg.rounds){
      const senders=living(s).filter(i=>s.h[i].length&&s.courier.left[i]>0);
      if(senders.length){
        s.aim[s.boss]=heroes(s)[0];
        return gather(s,'shift',senders);
      }
    }
    beforeDraw(s);
  }
  function beforeDraw(s){
    if(s.r%4===0&&s.bin.length)recycle(s,'回归 · 弃牌已洗回牌堆');
    const thirst=living(s).filter(i=>rule(s,'invest')&&s.inv[i]>=6&&s.rescue[i]>0&&s.h[i].length<HAND);
    if(thirst.length&&s.bin.length)return gather(s,'recover',thirst);
    browsing(s);
  }
  function recycle(s,text){s.pile=shuffle(s.pile.concat(s.bin.splice(0)));tell(s,text)}
  function browsing(s){
    const list=s.ties.filter(i=>alive(s,i)&&s.h[i].length<HAND);
    if(rule(s,'browse')&&list.length&&s.pile.length)return gather(s,'browse',list);
    closing(s);
  }
  function refill(s){
    const list=living(s),k=s.r%list.length;
    for(let lap=0;lap<HAND;lap++)for(let j=0;j<list.length;j++){
      const h=s.h[list[(j+k)%list.length]];
      if(h.length<HAND&&s.pile.length){
        h.push(s.pile.pop());
        if(s.courier)s.courier.tags[list[(j+k)%list.length]].push(null);
      }
    }
  }
  function closing(s){
    refill(s);
    // 牌注、连辩和共链会多耗牌。有人空手且牌堆见底时提前洗回，不让任何一席干等。
    if(living(s).some(i=>!s.h[i].length)&&s.bin.length){recycle(s,'牌堆见底 · 提前回归');refill(s)}
    if(s.cfg.rounds&&s.r>=s.cfg.rounds)return end(s,'达到 '+s.cfg.rounds+' 轮上限');
    s.seen=s.seen.map((list,i)=>list.filter(c=>s.h[i].includes(c)));
    rest(s,'result');
  }
  function end(s,reason='提前结算',winner=null){
    if(s.over)return;
    const ratio=[heroes(s).reduce((a,i)=>a+s.hp[i],0)/(total(s)-s.max[s.boss]),s.hp[s.boss]/s.max[s.boss]];
    const w=winner??(Math.abs(ratio[0]-ratio[1])<1e-9?-1:ratio[0]>ratio[1]?0:1);
    s.winningSeats=w<0?[]:seats(s).filter(i=>camp(s,i)===w);
    const left=heroes(s).length;
    const detail=reason+'。魔王余 '+s.hp[s.boss]+' / '+s.max[s.boss]+'，挑战者存活 '+left+' / '+(s.cfg.n-1)+'。'+(winner==null?'按剩余信念的比例裁定。':'');
    rest(s,'done');
    finish(s,w<0?'追讨未分胜负':w?'魔王守住王座':'挑战者讨回一切',detail);
    sound(w>=0&&s.winningSeats.includes(0)?'win':'lose');
  }

  // 两副牌有相同的牌面，记录移驾必须跟随手牌位置，不能按花色点数作键。
  const markedHand=(s,i)=>s.h[i].map((card,k)=>[card,s.courier?.tags[i][k]??null]);
  function dealMarked(s,i,pairs){
    s.h[i]=pairs.map(p=>p[0]);
    if(s.courier)s.courier.tags[i]=pairs.map(p=>p[1]);
  }
  function removeAt(s,i,ks){
    const out=ks.map(k=>s.h[i][k]);
    dealMarked(s,i,markedHand(s,i).filter((_,k)=>!ks.includes(k)));
    return out;
  }
  function confirmPlay(s,got){
    for(const i of seats(s)){
      if(!got[i].length)continue;
      s.bin.push(...s.play[i]);
      if(s.courier)s.courier.played[i]=got[i].map(k=>s.courier.tags[i][k]);
      s.play[i]=removeAt(s,i,got[i]);
    }
    if(s.after==='encoring')return resolve(s,s.rival,true);
    const rich=living(s).filter(i=>s.h[i].length);
    if(rule(s,'bet')&&rich.length)return gather(s,'bet',rich);
    return duelling(s);
  }

  // 全部交齐后推进。每一支都从 picks 取值，取完即清，联机重放不会重复结算。
  function settle(s){
    const got=s.picks,who1=s.queue;
    switch(s.phase){
      case 'show':
        for(const i of living(s)){
          const list=got[i];if(!list.length)continue;
          const up=list.map(k=>s.h[i][k]);
          s.open[i]=[...new Set(s.open[i].concat(up))];s.seen[i]=[...new Set(s.seen[i].concat(up))];
          tell(s,name(s,i)+' 明察 '+faces(up));
          if(up.length===s.h[i].length)gain(s,i,1,'全部明察');
        }
        return asking(s);
      case 'ask':{
        const v=got[s.qa.from][0];
        if(v==null||v==='skip')return nextAsk(s);
        s.qa.q=v;return gather(s,'answer',[s.qa.to]);
      }
      case 'answer':
        s.qa.yes=got[s.qa.to][0]==='yes';
        tell(s,name(s,s.qa.from)+' 问「'+askText(s.qa.q)+'？」'+name(s,s.qa.to)+' 答「'+(s.qa.yes?'是':'否')+'」');
        return gather(s,'challenge',[s.qa.from]);
      case 'challenge':{
        const {from,to,q,yes}=s.qa;
        if(got[from][0]!=='doubt')return nextAsk(s);
        const honest=yes===truth(q,s.h[to]);
        for(const i of [from,to])s.open[i]=[...new Set(s.h[i])];
        tell(s,'质疑'+(honest?'失败':'成功')+'，公开两人的手牌');
        gain(s,honest?to:from,1,'互问');
        s.queue=[];return covering(s);
      }
      case 'commit':{
        if(!rule(s,'declare'))return confirmPlay(s,got);
        s.reserved=got;
        s.callDraft=row(s,()=>TableVariants.draft());
        s.calls=row(s,()=>null);
        return gather(s,'announce',living(s).filter(i=>got[i].length));
      }
      case 'announce':{
        const speakers=living(s).filter(i=>s.reserved[i].length);
        for(const i of speakers)s.calls[i]={list:got[i],changed:false};
        tell(s,'通名 · '+speakers.map(i=>name(s,i)+' '+TableVariants.words(got[i])).join('　'));
        return gather(s,'recommit',speakers);
      }
      case 'recommit':{
        const final=row(s,i=>{
          if(!got[i].length)return s.reserved[i];
          s.calls[i].changed=!TableVariants.eq(got[i],s.reserved[i]);
          return got[i];
        });
        s.reserved=[];s.callDraft=[];
        return confirmPlay(s,final);
      }
      case 'shift':{
        const mail=[];
        for(const i of living(s))if(got[i].length){
          const to=i===s.boss?s.aim[i]:s.boss;
          mail.push([i,to,removeAt(s,i,got[i])[0]]);
        }
        for(const [from,to,card] of mail){
          s.h[to].push(card);
          s.courier.tags[to].push({from,until:s.r+1});
          s.seen[to]=s.seen[to].filter(c=>c!==card);
          tell(s,name(s,from)+' 移驾给 '+name(s,to)+' 一张，余 '+(--s.courier.left[from])+' 次');
        }
        return beforeDraw(s);
      }
      case 'bet':
        for(const i of seats(s))if(got[i].length){
          s.bets[i]=removeAt(s,i,got[i]);
        }
        return duelling(s);
      case 'spark':{
        const i=got.findIndex(v=>v.length),[act,to]=got[i]||[];
        if(act==='bolt'){s.pts[i]-=2;tell(s,title(s,i)+' 用 2 议点对'+title(s,to)+'，'+hurt(strike(s,to,10)))}
        else if(act==='calm'){s.pts[i]-=2;tell(s,title(s,i)+' 用 2 议点为'+(to===i?'自己':name(s,to))+'回复 '+mend(s,to,5)+' 点信念')}
        else if(act==='invest'){s.pts[i]-=2;s.inv[i]+=2;tell(s,title(s,i)+' 投资 2 次，累计 '+s.inv[i])}
        if(checkOver(s))return;
        if(act!=='save'&&alive(s,i)&&s.pts[i]>1)who1.unshift(i);
        return sparks(s);
      }
      case 'deed':{
        const i=got.findIndex(v=>v.length);
        carry(s,i,...got[i]);
        return checkOver(s)||onward(s);
      }
      case 'encore':{
        const i=got.findIndex(v=>v.length),[act,to]=got[i];
        if(act!=='again')return linking(s);
        s.encores[s.rouge]--;s.after='encoring';s.rival=to;
        tell(s,camps[camp(s,i)]+'发起连辩，'+name(s,to)+' 对魔王再打一组');
        return gather(s,'commit',[to,s.boss]);
      }
      case 'link':{
        const i=got.findIndex(v=>v.length);
        if(got[i][0]!=='link')return tidy(s);
        s.links[s.rouge]--;s.shown=s.pile.pop();
        tell(s,'共链翻开 '+face(s.shown));
        return gather(s,'linkdrop',living(s).filter(k=>s.h[k].some(c=>match(c,s.shown))));
      }
      case 'linkdrop':
        for(const i of seats(s))if(got[i].length){
          const c=removeAt(s,i,got[i])[0];
          s.bin.push(c);tell(s,name(s,i)+' 共链弃 '+face(c));
        }
        s.bin.push(s.shown);s.shown=-1;return tidy(s);
      case 'recover':case 'browse':{
        const pool=s.phase==='browse'?s.pile:s.bin,wish=new Map();
        for(const i of seats(s))for(const k of got[i])wish.set(k,(wish.get(k)||[]).concat(i));
        const gone=[...wish.keys()].sort((a,b)=>b-a);
        for(const k of gone){
          const list=wish.get(k),c=pool.splice(k,1)[0];
          if(s.phase==='browse'&&list.length>1){
            s.bin.push(c);tell(s,'共览同选 '+face(c));for(const i of list)gain(s,i,1,'共览');
          }else{
            s.h[list[0]].push(c);
            if(s.courier)s.courier.tags[list[0]].push(null);
          }
        }
        if(s.phase==='recover'){
          seats(s).forEach(i=>{if(got[i].length)s.rescue[i]--});
          return browsing(s);
        }
        shuffle(s.pile);return closing(s);
      }
    }
  }

  const canAct=(s,i)=>!s.over&&s.turn>=0&&Number.isInteger(i)&&i>=0&&i<s.cfg.n&&s.picks[i]===null;
  // 挑选类阶段的张数范围。
  function range(s,i){
    const room=HAND-s.h[i].length;
    return ({shift:[0,1],recommit:[0,2],commit:[1,2],bet:[0,2],show:[1,s.h[i].length],linkdrop:[0,1],recover:[0,Math.min(2,room,s.bin.length)],
      browse:[Math.min(room,s.pile.length),Math.min(room,s.pile.length)]})[s.phase]||null;
  }
  const source=(s,i)=>s.phase==='browse'?s.pile:s.phase==='recover'?s.bin:s.h[i];
  function targets(s,i){
    if(s.phase==='encore')return i===s.boss?heroes(s).filter(k=>s.h[k].length):[i];
    return heroes(s);
  }
  // 返回合法的提交内容，不合法时返回 null。
  function reading(s,i,a,v){
    const aim=s.aim[i],good=k=>targets(s,i).includes(k);
    const boss=i===s.boss;
    if(a==='ok'){
      const lim=range(s,i),pickd=s.drafts[i];
      if(!lim||pickd.length<lim[0]||pickd.length>lim[1])return null;
      if(s.phase==='show'&&!pickd.some(k=>!s.seen[i].includes(s.h[i][k])))return null;
      return pickd.slice();
    }
    if(s.phase==='deed'&&a==='deed'){
      if(boss)return v==='hold'?canHold(s,i)?['hold',-1]:null:v==='sweep'?['sweep',-1]:v==='mend'?['mend',i]:v==='strike'&&good(aim)?['strike',aim]:null;
      return v==='hit'?['hit',s.boss]:['mend','guard'].includes(v)&&good(aim)?[v,aim]:null;
    }
    if(s.phase==='spark'&&a==='spark'){
      if(v==='save')return ['save',-1];
      if(v==='invest')return rule(s,'invest')?['invest',-1]:null;
      if(v==='bolt')return boss?good(aim)?['bolt',aim]:null:['bolt',s.boss];
      if(v==='calm')return boss?['calm',i]:good(aim)?['calm',aim]:null;
      return null;
    }
    if(s.phase==='ask'&&a==='ask')return v==='skip'||questions.includes(v)?[v]:null;
    if(s.phase==='answer'&&a==='answer')return ['yes','no'].includes(v)?[v]:null;
    if(s.phase==='challenge'&&a==='trust')return ['trust','doubt'].includes(v)?[v]:null;
    if(s.phase==='encore'&&a==='encore')return v==='skip'?['skip',-1]:v==='again'&&good(aim)?['again',aim]:null;
    if(s.phase==='link'&&a==='link')return ['link','skip'].includes(v)?[v]:null;
    return null;
  }
  function lock(s,i,entry){
    if(!canAct(s,i)||!entry)return false;
    // 空选择也算已提交，用空数组和 null 区分。
    s.picks[i]=entry;s.ticket[i]++;
    s.turn=s.picks.indexOf(null);
    if(s.turn<0)settle(s);
    return true;
  }
  function actAs(s,i,a,v=''){
    if(s.over)return false;
    if(s.phase==='result'&&a==='next'){s.r++;begin(s);return true}
    if(!canAct(s,i)||typeof v!=='string')return false;
    if(s.phase==='announce'){
      const real=s.reserved[i].map(k=>s.h[i][k]);
      const entry=TableVariants.claim(real,s.callDraft[i],a,v,true);
      if(Array.isArray(entry))return lock(s,i,entry);
      if(entry){s.ticket[i]++;return true}
      return false;
    }
    if(a==='card'||a==='clear'){
      const lim=range(s,i);if(!lim)return false;
      if(a==='clear'){s.drafts[i]=[];s.ticket[i]++;return true}
      const k=/^\d{1,3}$/.test(v)?+v:-1,list=s.drafts[i];
      if(source(s,i)[k]==null)return false;
      if(s.phase==='linkdrop'&&!match(s.h[i][k],s.shown))return false;
      if(list.includes(k))list.splice(list.indexOf(k),1);
      else if(list.length<lim[1])list.push(k);
      else if(lim[1]===1)s.drafts[i]=[k];
      else{say('最多选 '+lim[1]+' 张，点已选的牌可以取消');return false}
      s.ticket[i]++;sound('pick');return true;
    }
    if(a==='aim'){
      if(!/^\d$/.test(v)||!targets(s,i).includes(+v)||!['deed','spark','encore','shift'].includes(s.phase)||s.phase==='shift'&&i!==s.boss)return false;
      s.aim[i]=+v;s.ticket[i]++;return true;
    }
    return lock(s,i,reading(s,i,a,v));
  }
  const spectating=s=>!living(s).some(i=>i<s.cfg.humans);
  function act(s,a,v){
    if(s.over)return;
    if(a==='skim'){
      if(s.cfg.online||!spectating(s))return;
      for(let k=0;!s.over&&k<20000;k++)s.turn<0?actAs(s,-1,'next',''):bot(s);
      return;
    }
    const i=s.turn;
    if(!actAs(s,i,a,String(v??''))&&a==='ok'&&i>=0)say('请按提示选好牌');
  }

  // 电脑只看本席手牌、公开的牌和双方信念。对手扣牌一律从未见过的牌里抽样。
  function botInput(s,i){
    const mine=s.h[i].slice();
    const hidden=[];
    for(let c=0;c<54;c++){
      let left=2-mine.filter(x=>x===c).length;
      for(const d of s.duels)left-=d.cards.flat().filter(x=>x===c).length;
      for(let k=0;k<left;k++)hidden.push(c);
    }
    return {mine,hidden,open:s.open.map(x=>x.slice())};
  }
  function bot(s){
    const i=s.turn;
    if(i<0)return;
    const level=s.cfg.level,boss=i===s.boss,h=s.h[i];
    const go=entry=>lock(s,i,entry);
    switch(s.phase){
      case 'announce':return go(TableVariants.announce(s.reserved[i].map(k=>h[k]),playStyles[portraitIndex(s,i)],level));
      case 'recommit':return go(rnd(4)?[]:chooseCards(s,i,level));
      case 'shift':{
        if(boss)s.aim[i]=pick(heroes(s));
        const order=h.map((_,k)=>k).sort((a,b)=>val(h[a])-val(h[b]));
        return go(level&&val(h[order[0]])>9||!rnd(4)?[]:order.slice(0,1));
      }
      case 'commit':return go(chooseCards(s,i,level));
      case 'bet':{
        if(!level)return go(shuffle(h.map((_,k)=>k)).slice(0,rnd(2)));
        const low=h.map((c,k)=>[val(c),k]).filter(([v])=>v>3&&v<8).map(x=>x[1]);
        return go(rnd(3)?[]:low.slice(0,1));
      }
      case 'show':{
        const fresh=h.map((c,k)=>k).filter(k=>!s.seen[i].includes(h[k]));
        const low=fresh.sort((a,b)=>val(h[a])-val(h[b]));
        return go(level&&h.length<3||!level&&!rnd(4)?h.map((_,k)=>k):low.slice(0,1));
      }
      case 'ask':return go([rnd(3)?pick(questions):'skip']);
      case 'answer':{const real=truth(s.qa.q,h),lie=Math.random()<playStyles[portraitIndex(s,i)].lie;return go([real!==lie?'yes':'no'])}
      case 'challenge':return go([Math.random()<playStyles[portraitIndex(s,i)].doubt*.6?'doubt':'trust']);
      case 'deed':case 'spark':return go(chooseDeed(s,i,level));
      case 'encore':{
        const best=Math.max(0,...h.map(val));
        const foe=boss?targets(s,i).sort((a,b)=>s.hp[a]-s.hp[b])[0]:i;
        return go(level&&best<9||rnd(3)===0?['skip',-1]:['again',foe]);
      }
      case 'link':return go([h.some(c=>val(c)>4&&val(c)<8)&&rnd(2)?'link':'skip']);
      case 'linkdrop':{
        const k=h.findIndex(c=>match(c,s.shown)&&val(c)>2&&val(c)<9);
        return go(k<0?[]:[k]);
      }
      case 'recover':case 'browse':{
        const lim=range(s,i),pool=source(s,i);
        const rate=c=>c>51?14:Math.abs(val(c)-6.5);
        const order=pool.map((c,k)=>[rate(c)+Math.random(),k]).sort((a,b)=>b[0]-a[0]);
        return go(order.slice(0,lim[1]).map(x=>x[1]));
      }
    }
  }
  function chooseCards(s,i,level){
    const {mine,hidden}=botInput(s,i),boss=i===s.boss;
    const single=mine.map((_,k)=>[k]),pairs=mine.flatMap((_,a)=>mine.slice(a+1).map((_,b)=>[a,a+1+b]));
    const options=single.concat(pairs);
    if(!level)return pick(options);
    const rounds=level===2?26:9;
    const foes=boss?heroes(s):[s.boss];
    // 魔王一组牌要对每位挑战者，抽样时轮流换对手。
    const samples=Array.from({length:rounds},(_,k)=>{
      const n=1+rnd(2),cards=[];
      while(cards.length<n)cards.push(hidden[rnd(hidden.length)]??0);
      return [boss?foes[k%foes.length]:i,cards];
    });
    const me=boss?1:0;
    const rate=cs=>{
      const own=cs.map(k=>mine[k]);
      let sum=0;
      for(const [hero,other] of samples){
        const c=clash(s,hero,boss?other:own,boss?own:other);
        if(c.win===me)sum+=9+c.hit;else if(c.win>=0)sum-=9+c.hit;
        sum+=5*(c.suit.out[me]-c.suit.out[1-me]);
      }
      // 王牌留给要紧的关头，多出的手牌也略有价值。
      const jokers=own.filter(c=>c>51).length;
      return sum/rounds-jokers*(s.hp[i]>s.max[i]*.4&&!boss?3:0)-cs.length*.4+Math.random()*(level===2?.6:4);
    };
    const marks=options.map(rate);
    return options[marks.indexOf(Math.max(...marks))];
  }
  function chooseDeed(s,i,level){
    const boss=i===s.boss,spark=s.phase==='spark',d=s.duels.at(-1);
    const hit=spark?10:d.hit,aid=spark?5:d.aid;
    const hurt=heroes(s).slice().sort((a,b)=>s.hp[a]-s.hp[b]);
    const tough=k=>s.hp[k]+s.shield[k];
    if(boss){
      const worth=(k,n)=>Math.min(n,tough(k))+(n>=tough(k)?22:0);
      const single=hurt.map(k=>[k,worth(k,spark?hit:focus(s,hit))]).sort((a,b)=>b[1]-a[1])[0];
      const all=hurt.reduce((a,k)=>a+worth(k,wide(s,hit)),0),lost=s.max[i]-s.hp[i];
      const care=Math.min(aid,lost)*(s.hp[i]<s.max[i]*.25?1.7:s.hp[i]<s.max[i]*.5?.8:.4);
      if(!level&&rnd(3)===0)return spark?['calm',i]:pick([['sweep',-1],['mend',i],['strike',single[0]]]);
      if(!spark&&canHold(s,i)&&d.hit<13&&single[1]<20)return ['hold',-1];
      if(spark)return care>single[1]?['calm',i]:['bolt',single[0]];
      return care>Math.max(all,single[1])?['mend',i]:all>=single[1]?['sweep',-1]:['strike',single[0]];
    }
    const weak=hurt[0],finish1=hit>=tough(s.boss);
    if(spark){
      if(finish1||s.hp[weak]>8||!level)return ['bolt',s.boss];
      return ['calm',weak];
    }
    if(finish1)return ['hit',s.boss];
    if(!level)return pick([['hit',s.boss],['hit',s.boss],['mend',i],['guard',i]]);
    const danger=s.hp[weak]<=14&&s.shield[weak]<10;
    if(danger&&aid>=8&&rnd(3))return s.max[weak]-s.hp[weak]>=aid&&rnd(2)?['mend',weak]:['guard',weak];
    return ['hit',s.boss];
  }

  const bar=(now,max)=>`<i class="pu-bar"><i style="width:${Math.max(0,Math.min(100,now/max*100)).toFixed(1)}%"></i></i>`;
  function person(s,i,me){
    const down=!alive(s,i),shieldText=s.shield[i]?`<small class="pu-guard">盾 ${s.shield[i]}</small>`:'';
    const live=s.turn>=0&&!s.over;
    const state=down?'已离席':s.over?s.winningSeats.includes(i)?'胜':'':live&&s.picks[i]===null?(s.turn===i||i<s.cfg.humans?'行动中':'思考中'):live&&['commit','bet','show'].includes(s.phase)?'已交':'';
    return `<div class="pu-seat${i===s.boss?' pu-boss':''}${down?' pu-down':''}${i===me?' pu-self':''}${live&&s.picks[i]===null?' pu-on':''}">
      ${seatPic(s,i)}<div class="pu-info"><b>${esc(title(s,i))}</b>${bar(s.hp[i],s.max[i])}
      <small><strong>${s.hp[i]}</strong> / ${s.max[i]}　${shieldText}<span>议点 ${s.pts[i]}</span>${s.inv[i]?'<span>投资 '+s.inv[i]+'</span>':''}</small></div>
      ${state?`<em>${state}</em>`:''}</div>`;
  }
  function battle(s,d,brief=false){
    const camp0=d.win<0?'平局':d.win?'魔王胜':name(s,d.hero)+'胜';
    const kind=k=>k^s.rouge?'black':'red';
    const extraText=[d.crown?'王牌强制获胜':'',...d.suits.map(([w,t])=>(w?'魔王':name(s,d.hero))+' '+t+' +1 议点'),...(d.win>=0?d.shape:[]).map(x=>'牌型 '+x),
      d.win>=0&&d.hit?'行动值 '+(d.hit===d.aid?d.hit:'伤害 '+d.hit+' · 回复 '+d.aid):''].filter(Boolean);
    return `<div class="pu-duel pu-win${d.win}${brief?' pu-brief':''}">
      <div class="pu-side"><small class="${kind(0)}">${esc(name(s,d.hero))}</small>${cards(d.cards[0])}</div>
      <div class="pu-mid"><small>${d.again?'连辩 · ':''}<span class="red">红 ${d.j.r}</span> 比 <span class="black">黑 ${d.j.b}</span></small><b>${esc(camp0)}</b></div>
      <div class="pu-side"><small class="${kind(1)}">魔王</small>${cards(d.cards[1])}</div>
      ${extraText.length?`<p>${esc(extraText.join('　'))}</p>`:''}${d.deed?`<p class="pu-deed">${esc((d.win?'魔王 ':name(s,d.hero)+' ')+d.deed)}</p>`:''}</div>`;
  }
  function chooser(s,i){
    const lim=range(s,i),list=s.drafts[i],pool=source(s,i),far=pool!==s.h[i];
    const usable=k=>s.phase!=='linkdrop'||match(pool[k],s.shown);
    const item=(c,k)=>{
      const tile=usable(k)?pc(c,'card',String(k),list.includes(k)):pc(c);
      return !far&&s.courier?.tags[i][k]?.until===s.r?'<div>'+tile+'<small>移驾免计</small></div>':tile;
    };
    const order=pool.map((c,k)=>[c,k]);if(far)order.sort((a,b)=>a[0]-b[0]);
    const body=order.map(([c,k])=>item(c,k)).join('');
    const n=list.length,ready=n>=lim[0]&&n<=lim[1]&&(s.phase!=='show'||list.some(k=>!s.seen[i].includes(s.h[i][k])));
    const word=({shift:n?'送出所选':'本轮不送',recommit:n?'重新扣牌':'维持原扣',commit:n?'暗扣 '+n+' 张':'选 1–2 张暗扣',bet:n?'押上 '+n+' 张':'不押注',show:n?'公开 '+n+' 张':'选一张没公开过的牌',
      linkdrop:n?'弃掉这张':'不弃牌',recover:n?'取回 '+n+' 张':'不取牌',browse:'选好 '+n+' / '+lim[1]})[s.phase];
    return `${far?'<div class="smallpool"><div class="hand">'+body+'</div></div>'+cards(s.h[i]):'<div class="hand pu-hand">'+body+'</div>'}
      <div class="pu-ops">${n?btn('重选','clear'):''}${btn(word,'ok','','primary',!ready)}</div>`;
  }
  function aims(s,i){
    const list=targets(s,i);
    if(list.length<2)return '';
    return `<div class="pu-aims" role="group" aria-label="选择目标">${list.map(k=>`<button type="button" class="btn${s.aim[i]===k?' pu-picked':''}" data-a="aim" data-v="${k}" aria-pressed="${s.aim[i]===k}">${esc(k===i?'自己':name(s,k))} <small>${s.hp[k]}${s.shield[k]?' +'+s.shield[k]:''}</small></button>`).join('')}</div>`;
  }
  function actions(s,i){
    const boss=i===s.boss,d=s.duels.at(-1),aim=s.aim[i],to=aim===i?'自己':aim>=0?name(s,aim):'';
    if(s.phase==='announce')return TableVariants.report(s.reserved[i].map(k=>s.h[i][k]),s.callDraft[i],true);
    if(s.phase==='recommit')return '<p>原扣牌　'+faces(s.reserved[i].map(k=>s.h[i][k]))+'</p>'+chooser(s,i);
    if(s.phase==='shift')return '<p>剩余 '+s.courier.left[i]+' 次 · 送给'+(boss?esc(name(s,aim)):'魔王')+'</p>'+(boss?aims(s,i):'')+chooser(s,i);
    if(range(s,i))return chooser(s,i);
    switch(s.phase){
      case 'deed':return aims(s,i)+`<div class="pu-ops">${boss?
        btn('全体群攻 '+wide(s,d.hit),'deed','sweep','primary')+btn('单体 '+esc(to)+' '+focus(s,d.hit),'deed','strike','primary')+btn('自己回血 '+d.aid,'deed','mend')+(canHold(s,i)?btn('先不出手','deed','hold','quiet'):''):
        btn('攻击魔王 '+d.hit,'deed','hit','primary')+btn(esc(to)+'回复 '+d.aid,'deed','mend')+btn(esc(to)+'加盾 '+d.aid,'deed','guard')}</div>`;
      case 'spark':return aims(s,i)+`<div class="pu-ops">${btn(boss?esc(to)+' 受 10 伤害':'魔王受 10 伤害','spark','bolt','primary')}${btn((boss?'自己':esc(to))+'回复 5','spark','calm')}${rule(s,'invest')?btn('投资 2 次','spark','invest'):''}${btn('先留着','spark','save')}</div>`;
      case 'ask':return `<div class="pu-quiz">${questions.map(q=>btn(askText(q),'ask',q)).join('')}${btn('这次不问','ask','skip','quiet')}</div>`;
      case 'answer':return `<p>${esc(name(s,s.qa.from))} 问：${askText(s.qa.q)}？可以说谎。</p>${cards(s.h[i])}<div class="pu-ops">${btn('是','answer','yes','primary')}${btn('否','answer','no','primary')}</div>`;
      case 'challenge':return `<p>${esc(name(s,s.qa.to))} 答「${s.qa.yes?'是':'否'}」。</p><div class="pu-ops">${btn('相信','trust','trust','primary')}${btn('质疑','trust','doubt')}</div>`;
      case 'encore':return `${cards(s.h[i])}${aims(s,i)}<div class="pu-ops">${btn('发起连辩　余 '+s.encores[s.rouge],'encore','again','primary')}${btn('不用','encore','skip')}</div>`;
      case 'link':return `${cards(s.h[i])}<div class="pu-ops">${btn('翻开顶牌　余 '+s.links[s.rouge],'link','link','primary')}${btn('不用','link','skip')}</div>`;
    }
    return '';
  }
  const prompt={shift:'可送对方一张余牌，下轮该牌不计均点。',recommit:'声明完毕。可维持原扣或重新选牌。',commit:'选 1–2 张暗扣。魔王的牌要和每位挑战者各比一次。',bet:'可再押 0–2 张余牌，赢下对决就按双方押注张数得议点。',show:'公开至少一张没明察过的牌，全部公开得 1 议点。',
    deed:'你赢下了这一组，选一项行动。',spark:'攒够 2 议点，可以兑现一次。',ask:'向对方问一个只能答是或否的问题。',encore:'执红方可用余牌再打一组。',link:'翻开牌堆顶牌，同花色或同点的手牌可以换掉。',linkdrop:'同花色或同点的牌可弃 1 张，随后补牌。',recover:'从弃牌中挑 0–2 张补手。',browse:'从明置的牌堆里挑补牌，别和对方选同一张。'};
  function viewFor(s,i,room=false){
    const live=s.turn>=0&&!s.over,own=i>=0&&i<s.cfg.n,active=own&&canAct(s,i);
    const last=s.duels.at(-1),spot=live&&['deed','spark'].includes(s.phase)&&last;
    const opened=row(s,k=>k).filter(k=>s.open[k].length&&alive(s,k));
    const table=[s.boss,...seats(s).filter(k=>k!==s.boss)].map(k=>person(s,k,own?i:-1)).join('');
    const past=(spot?s.duels.slice(0,-1):s.duels).slice().reverse();
    const waitingOn=live?seats(s).filter(k=>s.picks[k]===null).map(k=>name(s,k)).join('、'):'';
    const lastShown=s.shown>=0?`<div class="pu-top"><small>共链翻开</small>${cards([s.shown])}</div>`:'';
    const tools=s.over||room?'':live?'':`<div class="pu-ops">${btn('下一轮 · 补牌换色','next','','primary')}${spectating(s)&&!s.cfg.online?btn('快进到终局','skim'):''}</div>`;
    return `<section class="panel stack pu-table" data-phase="${s.phase}">
      <div class="pu-head"><h3>${phaseName[s.phase]}</h3><small>本轮 <span class="red">${camps[s.rouge]}执红</span> · <span class="black">${camps[1-s.rouge]}执黑</span></small><small>牌堆 ${s.pile.length} · 第 ${Math.ceil(s.r/4)*4} 轮末回归</small></div>
      ${s.evt.text?`<p class="pu-policy"><b>${policies[s.evt.id][0]}</b>　${esc(s.evt.text)}</p>`:''}
      ${spot?battle(s,last):''}${lastShown}
      ${s.phase==='recommit'?'<p>'+s.calls.map((m,k)=>m?esc(name(s,k))+' '+TableVariants.words(m.list):'').filter(Boolean).join('　')+'</p>':''}
      ${active?`<div class="pu-act"><p>${prompt[s.phase]||''}</p>${actions(s,i)}</div>`:
        own&&live&&alive(s,i)&&s.h[i].length?`<div class="pu-act"><p>你的手牌 · 等待 ${esc(waitingOn)}</p>${cards(s.h[i])}</div>`:
        live?`<p class="pu-wait">${own&&!alive(s,i)?'你已离席，可以继续观战。':''}等待 ${esc(waitingOn)}</p>`:''}
      ${tools}
      <div class="pu-roster">${table}</div>
      ${opened.length?`<div class="pu-open"><b>已公开的手牌</b>${opened.map(k=>`<div><small>${esc(name(s,k))}</small>${cards(s.open[k])}</div>`).join('')}</div>`:''}
      ${past.length?`<div class="pu-list"><b>${s.turn<0?'本轮对决':'已揭晓的对决'}</b>${past.map(d=>battle(s,d,true)).join('')}</div>`:''}
      ${s.told.length?`<details class="pu-log"><summary>本轮经过</summary>${s.told.map(t=>`<p>${esc(t)}</p>`).join('')}</details>`:''}
    </section>`;
  }

  const ruleText=Object.values(extra).map(([t,d])=>`<p><b class="gold">${t}</b>　${d}</p>`).join('');
  const help=`<p>2–9 人，两副牌共 108 张。一人当魔王，其余都是挑战者。挑战者每人 ${HERO} 点信念，魔王是总人数 × ${PER} 点，魔王自己也算一人，比如五人局是 ${5*PER} 点。信念归零就离席，不再摸牌。一方全部离席，另一方立刻获胜。</p>
    <h3>每轮怎么走</h3>
    <p>每人 4 张手牌。全员暗扣 1–2 张，魔王的这组牌依次和每位挑战者翻牌对决。先结算花色效果，再比议事点数，点数高的一方执行一项行动。全部对决结束后补到 4 张，两方互换红黑。第一轮挑战者执红。</p>
    <p>议事点数把双方的牌合在一起算：红色牌点数总和 ÷ 红色牌张数，黑色同理，都向上取整。A 为 1，J、Q、K 为 11、12、13，王为 0。大王算红，小王算黑。只出现一种颜色时该色获胜。同点则这一组没有行动。</p>
    <h3>行动值 x</h3>
    <p>x 等于胜方的议事点数乘以加成倍率，倍率看这一组场上点数最大的牌。最大牌为 A 至 10，伤害和回复都翻倍。最大牌为 J、Q、K，每满足一组牌型，伤害增加一倍。</p>
    <p><b class="gold">挑战者</b>　攻击魔王 x 点、为一名挑战者回复 x 点，或加 x 点临时盾。<br><b class="gold">魔王</b>　每轮只出手一次。群攻全体各 x 的一半、单体攻击 x 点，或给自己回血 x 点。赢下一组后可以先不出手，留给后面的对决。</p>
    <p><b class="gold">殊对</b>　双方出示的牌里，最大与最小点数相差不小于 10。<br><b class="gold">环律</b>　双方出示的牌里，有两张点数相加正好等于 13。</p>
    <h3>花色效果</h3>
    <p><b class="red">♥ 红桃</b>　双方各恰有一张红桃，点数大的一方得 1 议点。<br><b class="red">♦ 方片</b>　只有你出了方片，且它是场上最大的红牌，得 1 议点。<br><b class="black">♠ 黑桃</b>　双方各恰有一张黑桃，点数小的一方得 1 议点。<br><b class="black">♣ 梅花</b>　只有你出了梅花，且它是场上最小的黑牌，得 1 议点。</p>
    <p>每攒够 2 议点，可以对一名角色造成 10 点伤害，或回复 5 点信念。大王、小王会让出牌的一方直接赢下这一组，双方都出王则互相抵消。</p>
    <h3>回归与高阶特殊规则</h3>
    <p><b class="gold">回归</b>　始终开启。每 4 轮把弃牌洗回牌堆。以下规则可在开局时任意叠加。</p>${ruleText}
    <h3>执行方针</h3>${policies.map(([t,d])=>`<p><b class="gold">${t}</b>　${d}</p>`).join('')}
    <h3>实现约定</h3>
    <p>王牌的「直接获胜」指赢下当前这一组，行动值取双方较高的议事点数。反述让议事点数变成负数时，比大小仍按负数，行动值 x 取绝对值，例如 −9 对 −5，−5 获胜，x 从 5 算起。倍率只由最大的一张牌决定，不逐张累乘。花色和牌型都看原牌面，不受方针和反述影响。红桃、黑桃按「各恰有一张」判断，同时亮出的其他花色不影响。</p>
    <p><b class="gold">魔王出手</b>　每轮只有一次，群攻的一半向上取整。连辩赢下的那组也占用这一次。用议点打出的 10 点伤害不算出手。</p>
    <p>临时盾按点数抵消伤害，用到下一轮结束。回复不超过信念上限。被群攻打离席的挑战者，本轮尚未翻开的牌不再对决。设了轮数上限时，到限按两方剩余信念的比例裁定。</p>`;
  const options=`<label>谁来当魔王<select name="boss"><option value="ai">最后一席（通常是电脑）</option><option value="me">我来当魔王</option><option value="random">随机</option></select></label>
    <label>牌面特殊效果<select name="faces"><option value="on">开启 · 花色、点数、牌型</option><option value="off">关闭 · 只比议事点数</option></select></label>
    <label>执行方针<select name="policy"><option value="">关闭</option><option value="random">每轮随机</option>${policies.map(([t],i)=>`<option value="${i}">固定 · ${t}</option>`).join('')}</select></label>
    <details class="rules-pick wide advanced"><summary><span>高阶特殊规则 · 可任意叠加</span><small id="extra-summary">当前未启用</small></summary>
      <p class="hint">「回归」始终开启：每 4 轮把弃牌洗回牌堆。</p>
      <div class="choices">${Object.entries(extra).map(([k,[t,d]])=>`<label class="rule-card" title="${esc(d)}"><input type="checkbox" name="${k}" value="1"><span><b>${t}</b><small>${esc(d)}</small></span></label>`).join('')}</div>
      <div class="cond-grid">
        <label data-cond="invert"><span>反述生效轮次</span><select name="roundParity"><option value="1">奇数轮</option><option value="0">偶数轮</option></select></label>
        <label data-cond="invert"><span>反述生效牌面</span><select name="cardParity"><option value="1">奇数牌</option><option value="0">偶数牌</option></select></label>
      </div></details>`;

  function valid(s){
    if(!TableVariants.valid(s))return false;
    const n=s.cfg.n,within=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
    const arr=(a,p)=>Array.isArray(a)&&a.length===n&&a.every(p);
    const cardsOk=list=>Array.isArray(list)&&list.every(c=>within(c,0,53));
    if(!within(s.boss,0,n-1)||!Object.hasOwn(phaseName,s.phase)||!within(s.rouge,0,1)||!within(s.shown,-1,53)||
      !arr(s.max,v=>within(v,1,400))||!arr(s.hp,v=>within(v,0,400))||s.hp.some((v,i)=>v>s.max[i])||
      !['shield','score','pts','inv','rescue','ticket'].every(k=>arr(s[k],v=>within(v,0,1e6)))||
      !arr(s.aim,v=>within(v,-1,n-1))||!arr(s.h,h=>cardsOk(h)&&h.length<=(s.courier?108:2*HAND))||
      !['open','seen','play','bets'].every(k=>arr(s[k],cardsOk))||!cardsOk(s.pile)||!cardsOk(s.bin)||
      !arr(s.drafts,d=>Array.isArray(d)&&d.every(k=>within(k,0,107)))||!arr(s.picks,(p,i)=>p===null||Array.isArray(p)&&p.length<=(s.phase==='show'?s.h[i].length:HAND))||
      ![s.links,s.encores].every(a=>Array.isArray(a)&&a.length===2&&a.every(v=>within(v,0,3)))||
      !Array.isArray(s.order)||!s.order.every(i=>within(i,0,n-1))||!Array.isArray(s.queue)||!Array.isArray(s.told)||!s.told.every(t=>typeof t==='string')||
      !Array.isArray(s.duels)||!s.duels.every(d=>within(d?.hero,0,n-1)&&Array.isArray(d.cards)&&d.cards.length===2&&d.cards.every(cardsOk)&&Array.isArray(d.suits)&&Array.isArray(d.shape)&&typeof d.deed==='string'&&d.j))return false;
    if(!s.over&&(s.phase==='done'||s.phase==='result'?s.turn!==-1:s.turn<0||s.turn!==s.picks.indexOf(null)))return false;
    if(s.evt?.text&&!policies[s.evt.id])return false;
    // 两副牌每张恰好两份。少牌、多牌的存档会让回归洗出错误的牌堆。
    const count=Array(54).fill(0);
    for(const c of [s.pile,s.bin,...s.h,...s.play,...s.bets,s.shown>=0?[s.shown]:[]].flat())count[c]++;
    return count.every(v=>v===2);
  }
  return {title:'永恒追讨',tagline:'挑战者与魔王对峙已久，欠下的，今晚一起讨回来。',min:2,max:9,seats:5,rounds:30,
    init,act,actAs,canAct,bot,end,valid,view:s=>viewFor(s,s.turn>=0?s.turn:s.cfg.humans===1?0:-1),viewFor,options,help,
    extra,policies,clash,suits,patterns,botInput};
})();
