'use strict';
// 社交动作走已鉴别席位的房间聊天。内容是普通玩家也能读懂的短句，没有牌值、积分或操作指令。
window.RoundSocial = (() => {
  const items={tomato:'番茄',egg:'鸡蛋',cake:'蛋糕',glass:'酒杯',duck:'小黄鸭'};
  const moods={smile:'笑眼',guess:'猜牌',love:'比心',bravo:'喝彩',angry:'气鼓鼓',hello:'打招呼',shy:'害羞',idea:'灵光',nap:'打盹',dance:'转圈'};
  const words=['嘿嘿哈哈！','干得漂亮！','我先想想…','这手有点东西！','该你啦！','再来一局？'];
  const replies=[
    ['鲸鱼收到信号啦！','别闹，浪花都溅上来了。','听，潮水要转向了。'],
    ['这句话我要记下来。','我有三个回敬方案。','第一条，别急着下结论。'],
    ['给你画一朵小太阳。','这页手记多了个印子！','我想再听听你的理由。'],
    ['嘿嘿，双倍奉还！','哎呀！另一半也看见了！','你说是左边，还是右边？'],
    ['收到，给你添盏茶。','好呀，礼尚往来。','我有一个小问题。'],
    ['把掌声也记一笔。','样本收到了，挺新鲜。','让我再核一遍。'],
    ['行啊，今晚你请客！','偷袭？看我这手！','猜猜我还藏着什么？'],
    ['刚才那下，拍到没？','发型！我定了半小时！','看好了，我只示范一次。'],
    ['多谢您捧场。','哎呀，茶差点洒了。','请容我再想一刻。']
  ];
  const hits={tomato:'番茄开花了！',egg:'谁点的煎蛋？',cake:'奶油沾到鼻尖了！',glass:'干杯！',duck:'嘎！'};
  const cooldown=1800;
  function message(target,kind,arg){
    const head='〔酒馆〕向 '+(target+1)+' 号席';
    if(kind==='item'&&Object.hasOwn(items,arg))return head+'扔了'+items[arg];
    if(kind==='mood'&&Object.hasOwn(moods,arg))return head+'发了「'+moods[arg]+'」';
    if(kind==='word'&&Number.isInteger(arg)&&words[arg])return head+'说「'+words[arg]+'」';
    return '';
  }
  function decode(entry,total){
    if(entry?.role!=='player'||!Number.isInteger(entry.seat)||entry.seat<0||entry.seat>=total||typeof entry.text!=='string')return;
    const m=/^〔酒馆〕向 ([1-9]|1[0-2]) 号席/.exec(entry.text);
    if(!m)return;
    const target=Number(m[1])-1;
    if(target<0||target>=total||target===entry.seat)return;
    for(const [category,choices] of [['item',Object.keys(items)],['mood',Object.keys(moods)],['word',words.map((_,i)=>i)]]){
      for(const arg of choices)if(message(target,category,arg)===entry.text)return {from:entry.seat,target,kind:category,arg};
    }
  }
  function create(scene,session,{quiet,feedback}){
    const ai=session.seats.filter(s=>s.actor!=='user');
    const seats=new Map(session.seats.map(s=>[s.seat,s]));
    const timers=new Set(), since=new Map();
    let live=true,round=0,turn=0,variant=0,interval=0;
    // 使用完整公开席次，不读取任何一方的手牌，也不消耗牌局随机数。
    const line=(s,k)=>replies[s.index]?.[k]||replies[0][k];
    function later(ms,fn){
      if(timers.size>10)return;
      const t=setTimeout(()=>{timers.delete(t);if(live&&!document.hidden)fn()},ms);
      timers.add(t);
    }
    function perform(from,target,kind,arg,automatic=false,seq=0,silent=false){
      const a=seats.get(from),b=seats.get(target);
      if(!live||!a||!b||a===b||automatic&&quiet())return false;
      if(!automatic&&(a.actor!=='user'||from>=session.humans))return false;
      if(automatic&&a.actor==='user')return false;
      const now=performance.now();
      if(now-(since.get(from)??-Infinity)<(automatic?2750:1150))return false;
      since.set(from,now);
      const answer=b.actor!=='user'&&!silent;
      if(kind==='item'){
        const name=items[arg];
        if(!name)return false;
        feedback(a.name+' → '+b.name+' · '+name);
        scene.flight(from,target,arg,()=>{
          if(!live)return;
          scene.talk(target,answer&&!quiet()?line(b,1):hits[arg],1790);
          if(!automatic&&answer&&!quiet()){
            const reply=Object.keys(items)[(b.index+seq+2)%5];
            later(2040,()=>perform(target,from,'item',reply,true));
          }
        });
      }else{
        const label=kind==='word'?words[arg]:moods[arg];
        if(!label)return false;
        const mood=kind==='word'?['smile','bravo','guess','bravo','guess','love'][arg]:arg;
        scene.react(from,mood,2010);
        if(kind==='word')scene.talk(from,label);
        feedback(a.name+' → '+b.name+' · '+label);
        if(answer&&!automatic&&!quiet())later(950,()=>{
          if(quiet())return;
          scene.talk(target,line(b,kind==='word'&&arg===2?2:0));
          scene.react(target,({angry:'guess',love:'love',hello:'hello',shy:'shy',dance:'bravo',nap:'idea'})[mood]||'smile',1730);
        });
      }
      return true;
    }
    function banter(){
      if(!live||document.hidden||quiet()||session.ended||!ai.length||!scene.stats().active)return;
      const i=(round+turn+variant++)%ai.length;
      const actor=ai[i],target=ai.length>1&&variant%3!==0?ai[(i+1)%ai.length]:session.seats.find(s=>s.actor==='user');
      if(!target||target===actor)return;
      if(variant%3===1)perform(actor.seat,target.seat,'item',Object.keys(items)[(round+variant+actor.index)%5],true);
      else if(variant%3===2)perform(actor.seat,target.seat,'mood',Object.keys(moods)[(variant+actor.index)%Object.keys(moods).length],true);
      else{
        scene.talk(actor.seat,line(actor,2));scene.react(actor.seat,'guess');
        if(target.actor!=='user')later(1370,()=>{if(!quiet())scene.talk(target.seat,line(target,0))});
      }
    }
    if(ai.length){
      later(6800,banter);interval=setInterval(banter,16300);
    }
    function update(v,previous,actions){
      round=Math.max(1,v.round||1);turn=Math.max(0,v.turn||0);
      session.ended=v.ended;
      if(!previous)return;
      // 只表现已发生的动作。同一轮的多次选中、撤销、确认人数、聊天和心跳都不播出牌动画。
      const seen=new Set();
      for(const seat of actions||[]){
        if(seen.size===6||seen.has(seat)||!seats.has(seat))continue;
        scene.play(seat,seen.size*137);seen.add(seat);
      }
      if(v.reveal&&!previous.reveal&&ai.length&&!quiet()){
        const speaker=ai[(round-1)%ai.length];
        later(770,()=>{if(!quiet()){scene.react(speaker.seat,'bravo');scene.talk(speaker.seat,'这手漂亮！')}});
      }
    }
    return {perform,update,dispose(){
      live=false;clearInterval(interval);for(const t of timers)clearTimeout(t);timers.clear();
    }};
  }
  return {items,moods,words,message,decode,create,cooldown};
})();
