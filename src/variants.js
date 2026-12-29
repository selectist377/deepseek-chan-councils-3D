'use strict';
// 两人桌、追讨和联机裁判共用同一套通名面板。声明基于原牌面，比较时忽略顺序。
const TableVariants = (() => {
  const rules = {
    shift:['移驾','每席整局限 8 次。补牌前可送对方 1 张余牌。下轮该牌不计入均点。每轮开始，若对方的整手牌都来自你，你得 1 议点。'],
    declare:['通名','扣牌后可公开声明花色与点数，真话、假话或沉默均可。声明完毕后可重新扣牌。声明属实且未改扣的胜者额外得 1 议点。']
  };
  const eq = (a,b) => a.length===b.length && a.slice().sort().join()===b.slice().sort().join();
  const words = a => a.length?a.map(face).join(' '):'未声明';
  const tokens = a => a.map(c=>typeof c==='number'?c:c.c).filter(Number.isInteger);
  const draft = () => ({suit:0,list:[]});
  function claim(cards, state, a, v, doubleDeck=false) {
    if (a==='honest' && cards.length) return cards.slice();
    if (a==='silent') return [];
    if (a==='publish' && state.list.length) return state.list.slice();
    if (a==='undoCall' && state.list.length) { state.list.pop(); return true }
    if (!/^([0-9]|[1-4][0-9]|5[0-3])$/.test(v)) return false;
    const k=Number(v);
    if (a==='suit' && k<4) {state.suit=k;return true}
    if (a==='nameCard' && state.list.length<2 && (doubleDeck||!state.list.includes(k))) {
      state.list.push(k);return true;
    }
    return false;
  }
  function report(cards,state,doubleDeck=false) {
    const button=c=>btn(face(c),'nameCard',c,'small',state.list.length===2||(!doubleDeck&&state.list.includes(c)));
    const suits=Array.from('♥♦♠♣',(x,k)=>btn(x,'suit',k,'small '+(k===state.suit?'on':'')));
    const ranks=Array.from({length:13},(_,i)=>button(i+13*state.suit));
    return `<div class="stack claim-box"><p>自己的扣牌　${words(cards)}　·　可如实声明，也可以虚报。</p>
      <div class="row">${btn('如实声明','honest','','primary',!cards.length)}${btn('不声明','silent')}</div>
      <div class="row">${suits.join('')}${button(52)}${button(53)}</div><div class="row">${ranks.join('')}</div>
      <div class="row"><b>拟报　${words(state.list)}</b>${btn('撤回一张','undoCall','','small',!state.list.length)}
      ${btn('公开声明','publish','','primary',!state.list.length)}</div></div>`;
  }
  function announce(cards,style,level) {
    if (!cards.length || rnd(8)===0) return [];
    if (Math.random()> (level?style.lie:.38)) return cards.slice();
    const copy=cards.slice();
    do copy[0]=rnd(54);while(cards.includes(copy[0]));
    return copy;
  }
  function honest(call,cards) {
    return !!call && !call.changed && !!call.list.length && eq(call.list,cards);
  }
  // 只排除议事均点的分子与分母。牌面仍在场，王牌翻转、配对、花色等独立结算。
  function excluded(value) {
    return {...value,side:-1,shifted:true,name:face(value.c)+' · 移驾免计'};
  }
  function validCall(x) {
    return x===null || !!x && typeof x.changed==='boolean' && Array.isArray(x.list) &&
      x.list.length<=2 && x.list.every(c=>Number.isInteger(c)&&c>=0&&c<54);
  }
  function valid(s) {
    const {courier,cfg,phase}=s, many=s.id==='pursuit', n=cfg.n;
    const range=(k,max)=>Number.isInteger(k)&&k>=0&&k<max;
    const row=(a,test)=>Array.isArray(a)&&a.length===n&&a.every(test);
    const validDraft=d=>!!d&&range(d.suit,4)&&validCall({list:d.list,changed:false});
    if (!!cfg.opt.shift!==!!courier || !!cfg.opt.declare!==!!s.calls) return false;
    if (courier) {
      const tag=t=>t===null||!!t&&range(t.from,n)&&range(t.until,s.r+2)&&t.until>=2;
      if(!row(courier.left,v=>range(v,9)))return false;
      if(many) {
        if(!row(courier.tags,(a,i)=>Array.isArray(a)&&a.length===s.h[i].length&&a.every(tag))||
           !row(courier.played,a=>Array.isArray(a)&&a.length<=2&&a.every(tag)))return false;
      } else if(!courier.tags||Array.isArray(courier.tags)||typeof courier.tags!=='object'||
          !Object.entries(courier.tags).every(([k,t])=>String(+k)===k&&range(+k,54)&&t&&tag(t)))return false;
    }
    if(phase==='shift') {
      if(!courier)return false;
      if(!many&&(!row(s.sendCards,(c,i)=>c===null||s.h[i].includes(c))||
          !Array.isArray(s.sendOrder)||s.sendOrder.length>1||
          !s.sendOrder.every(i=>range(i,n)&&i!==s.turn&&courier.left[i]>0)))return false;
    }
    for(const a of [s.calls,s.firstCalls,s.secondCalls])if(a!=null&&!row(a,validCall))return false;
    if(phase==='announce'||phase==='recommit') {
      if(!s.calls)return false;
      if(many) {
        if(!row(s.callDraft,validDraft)||!row(s.reserved,(a,i)=>Array.isArray(a)&&a.length<=2&&
          new Set(a).size===a.length&&a.every(k=>range(k,s.h[i].length))&&
          (!a.length||phase!=='recommit'||!!s.calls[i])))return false;
      } else if (!validDraft(s.callDraft)||phase==='recommit'&&s.calls.some(c=>!c))return false;
    }
    return true;
  }
  return {rules,eq,words,tokens,draft,claim,report,announce,honest,excluded,valid};
})();
