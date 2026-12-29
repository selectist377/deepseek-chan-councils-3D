'use strict';
// 风华合韵的私信对白。只读角色自己的身份、手牌和全桌公开信息，回答可能是真话、回避或虚张声势。
const HarmonyTalk=(()=>{
  const side=['红方','黑方'],role=['执行官','参议员'];
  const plan=[
    {name:'底牌交易',also:/底牌交易|传牌|交给下家/,view:'每人随机交一张给下家。想送走废牌，先看清你下家是哪边。',now:'刚传过一圈牌。你给出去的那张，下家心里有数。'},
    {name:'临界宣告',also:/临界宣告|亮给下家|极值牌/,view:'上家会给你看一张最高或最低的牌。你的也会被下家看到。',now:'每人都看过上家一张牌。你的下家也看过你的，别忘了。'},
    {name:'换位思考',also:/换位思考|点数互换|换点数/,view:'两种点数互换，K 也可能忽然变成小牌。',now:'先看清换的是哪两个点数，再决定扣哪张。'},
    {name:'局部微操',also:/局部微操|加一|减一|奇偶/,view:'奇偶各挪一点。两边均点咬得很紧时，它最管用。',now:'奇偶都挪过一点。算均点之前，先把牌面改一遍。'},
    {name:'互通有无',also:/互通有无|公开红牌|红牌张数/,view:'各席的红牌张数会公开。想藏颜色的人最怕它。',now:'红牌张数已经摆在桌上。手里两张红的那席，拿不出黑牌。'},
    {name:'物极必反',also:/物极必反|胜负反转|反转/,view:'只亮一种颜色又分出胜负，结果就反过来。',now:'留意有没有人补另一色。没人补，胜色就反了。'},
    {name:'定向调节',also:/定向调节|换花色|换掉花色/,view:'抽一种花色，全桌换掉。手气差的时候赌它不亏。',now:'抽中的花色已经换过一遍，之前猜的手牌要重算。'},
    {name:'低位妥协',also:/低位妥协|向下取整|往下取/,view:'均点改成向下取整。靠半点取胜的一边会吃亏。',now:'这轮半点都往下抹。单张大牌比凑平均更稳。'},
    {name:'风云突变',also:/风云突变|重洗|重新发牌/,view:'全桌手牌重洗，身份和议点不动。手烂的人最爱它。',now:'手牌全部重发过，之前打听来的牌都作废了。'}
  ];
  const gate=r=>r===0?'要反对过半才通过':'反对不超过一半就通过';
  // 投票方向按提案人的职能反过来。执行官的提案，想让它过反而要投反对。
  const voteFor=(r,pass)=>(r===0)===pass?'反对':'赞成';
  const candour=[.75,.7,.92,.6,.8,.75,.45,.58,.88];
  const voice=[
    {
      side:'我是{S}。这一项不用估，是已知量。',dodge:'阵营这栏我先空着。看完这轮比分再给你填。',
      ally:'同色，记下了。我出大牌时你别再添小的，均点会掉。',rival:'那我们差一个颜色。不过同职能也可能一起赢，先别划线。',
      role:'我是{R}。换句话说，我的提案{G}。',plan:'算下来，「{P}」对我最划算。',
      pass:'我想让它过，所以投{V}。',block:'我不想让它过，所以投{V}。',
      strong:'这手里有张够分量的。至于多大，留到亮牌。',weak:'这手偏薄。我更在意下一轮能不能换牌。',
      open:['开局先对个数。我是{R}，你那边是哪种职能？','我刚算完一轮。你站红方还是黑方？说一个，我好校准。'],
      idle:['我听着呢。先看两边的极值，再决定要不要压低对面。','你可以问我阵营、职能，或者直接说想推哪条方针。','这条我记进杯垫背面了。下一轮要提方针的话，先说一声。']
    },{
      side:'我是{S}。这句只写给你，别抄到公聊里。',dodge:'这个先不交换。换一条吧，你想推哪条方针？',
      ally:'那就是一边的。你要提方针就先报名字，我好配合投票。',rival:'各在一边也能谈。方针只看提案人和票数，不看颜色。',
      role:'我是{R}，议程册上写着呢。我的提案{G}。',plan:'要我排议程的话，下一条放「{P}」。',
      pass:'这条我支持，票面上写的是{V}。',block:'这条我想拦下来，所以写{V}。',
      strong:'这一页写得挺满，有一张能压场。',weak:'这页有点空。先别指望我抬均点。',
      open:['我想先把下轮的议程排好。你更想推哪条方针？','交换一条情报吧。我是{R}，你呢？'],
      idle:['不如先留个后手？我把你的建议记下了。','我们可以先约好投票方向，再聊身份。','写给你一行空白。想好阵营和方针，再填给我。']
    },{
      side:'我是{S}。说出来反而轻松些，你呢？',dodge:'我想先不说。我没有防着你，只是还没想好怎么开口。',
      ally:'太好了，是自己人。缺人投票的时候，记得叫我。',rival:'原来你在对面呀。没关系，咱俩并列第一就能一起赢。',
      role:'我是{R}。我的提案{G}，要帮忙的时候别投反了。',plan:'如果只能推一条，我会选「{P}」。',
      pass:'我希望它通过，所以会投{V}。',block:'我想让它停在这里，所以会投{V}。',
      strong:'我手里有一张很亮的牌，舍不得太早用。',weak:'这两张都不太亮。你要是能出大牌，我就先留着。',
      open:['我是{S}。你要是也在这边，回我一声好吗？','灯还亮着，想问问你。下一轮你希望换什么方针？'],
      idle:['纸条收好啦。等亮牌时，你就知道我的回答。','身份、投票、方针，都可以慢慢问。我不会告诉别人。','我把这句放在灯罩后面了，只有我们看得到。']
    },{
      side:'我是{S}！等等，我是不是说得太快了？',dodge:'红和黑都挺好看的嘛……好吧，我在躲问题。',
      ally:'同队！那我们谁出大牌、谁留牌？我都行！',rival:'对面的！那这张小牌，我该不该塞给你呢？',
      role:'我是{R}！我的提案{G}，绕吧？我第一次也算反了。',plan:'我想看「{P}」！场面一定很热闹。',
      pass:'我要它过！所以投{V}！',block:'我不要它过！所以投{V}！',
      strong:'悄悄说，这手我有张大的！',weak:'这手……嗯，适合许愿下一轮重来。',
      open:['嘿！要不要交换身份？我先说，我是{S}！','我脑子里有九条方针在抢话筒，你帮我挑一条！'],
      idle:['双声部也得合拍呀。先告诉我，你想帮哪一边？','再给点线索！阵营、职能、方针，随便哪个都行！','我刚想到一句特别好的回复，然后它跑了。你再问一次？']
    },{
      side:'我是{S}。那你问这个，是想结盟还是想验证？',dodge:'你先说说，为什么觉得我会如实回答？',
      ally:'同一边。不过，这句话你有没有也发给别人？',rival:'对手还主动报身份。你希望我因此改掉哪一步？',
      role:'我是{R}。你知道我的提案{G}吗？很多人第一票就投反了。',plan:'如果非选不可，「{P}」。你能猜到理由吗？',
      pass:'我想让它过，所以投{V}。你呢？',block:'我想拦它，所以投{V}。你会跟吗？',
      strong:'我有一张能改写均点的牌。你想知道是哪种颜色？',weak:'我这手没什么可炫耀的。你会因此多信我一点吗？',
      open:['只问一件事。你打算整局都待在现在的阵营吗？','如果下一轮的方针由你定，你会挑哪一条？'],
      idle:['我会留意最小的那张。你负责看最高的，怎么样？','你绕开了一个问题。你到底是哪种职能？','先别急着结论。你说的这条，对哪边更有利？']
    },{
      side:'我是{S}。记下就好，不必回我。',dodge:'看我这轮扣什么牌，比听我说准。',
      ally:'同阵营。各留一张对面的 A，关键轮再用。',rival:'知道了。你们那边的大牌，我会多看一眼。',
      role:'我是{R}。提案{G}，票数要按全桌算。',plan:'「{P}」。时机合适我就落子。',
      pass:'我会投{V}，让它过。',block:'我会投{V}，把它挡下来。',
      strong:'手里有一枚重子。先不落。',weak:'这手宜守。',
      open:['我的提案还没用。你若有想要的方针，说一个。','我是{R}。下一步怎么走，想先听你的。'],
      idle:['一张牌就按它自己算。再多一张，局面可能完全不同。','先说阵营，再说方针。顺序反了容易看错。','嗯。你继续说。']
    },{
      side:'我是{S}！信不信由你，反正我敢说。',dodge:'猜对有奖。奖品是我下一轮不坑你。',
      ally:'自己人！那我就不往你的颜色里塞小牌了，大概。',rival:'好啊，对手亲自报上名来。这局有意思了！',
      role:'我是{R}！提案{G}。规则就爱跟人唱反调，我喜欢。',plan:'「{P}」！就冲它最能搅局。',
      pass:'我投{V}，让它过！坐稳了！',block:'我投{V}，把它踹出去！',
      strong:'手气正旺，等着看我掀桌！',weak:'牌烂，嘴硬。懂了吗？',
      open:['做笔买卖。你告诉我阵营，我告诉你我想推哪条方针。','我是{S}。敢不敢回我一句真话？'],
      idle:['喂，这份小道消息值不值得我冒险？一起看下一拍吧！','光聊天多没劲。说说你想推哪条方针，我考虑捣个乱。','你这口气像是藏着王。藏了没？']
    },{
      side:'我是{S}。等一下，这句别外传，我出场还没到点。',dodge:'看我这么帅，还猜不到我站哪边？',
      ally:'那你负责铺垫，我来压轴。掌声一人一半。',rival:'对手是你啊。难怪我一进门就响起了配乐。',
      role:'我是{R}。提案{G}，这句可别记反。',plan:'「{P}」。把追光灯打在它上面。',
      pass:'我投{V}。过了以后，请务必给我一个特写。',block:'我投{V}，这场戏到这里就够了。',
      strong:'别眨眼，我今天真带了张能救场的。',weak:'手气一般。好在光线不错。',
      open:['咳，配合我演一场？我数到三，你再告诉我阵营。','我是{S}。回头那一刻就决定告诉你了。'],
      idle:['刚想说句狠话，你这一问，我忘词了。','猜我会把哪条方针留到压轴？','你听出我压低嗓音了吗？这就是重点。']
    },{
      side:'我在{S}。还请您替我保密。',dodge:'先留一点悬念吧。您愿意先说吗？',
      ally:'那就有劳您照应了。我会替您留意小牌。',rival:'看来要请您赐教了。牌桌之外，茶仍旧算我的。',
      role:'我是{R}，提案{G}。您看，这一票该怎么投？',plan:'私心想选「{P}」，不知您意下如何？',
      pass:'我投{V}，盼这份提案能通过。',block:'请见谅，我投{V}，这份提案先搁一搁吧。',
      strong:'若您信得过我，这一轮请交给我。',weak:'恐怕得借您一点力气。我的牌有些轻。',
      open:['能否请您在开局前陪我聊几句？','我在{S}。这句只说给您听。'],
      idle:['茶还温着，我愿意再听您讲一会儿。','若由您提案，您想选哪一条呢？','不妨先问问另外几位，再作决定。']
    }
  ];
  const fill=(text,x)=>text.replace(/\{([SRGPV])\}/g,(_,k)=>x[k]);
  const plansIn=words=>(text=>plan.flatMap((p,i)=>p.also.test(text)?[i]:[]))(TableVoices.hear(words));
  // 只有“我是……”才算自报身份。提问和转述别人都不算。
  function claim(text){
    text=TableVoices.hear(text);
    const s=/(?:我|咱)(?:其实|就|也)?(?:是|站|在|属于|帮)?(红|黑)(?:方|色阵营|阵营|队)/.exec(text),r=/我(?:其实|就|也)?(?:是|当|做)?(?:(?:红|黑)方(?:的)?)?(执行官|参议员)/.exec(text);
    return {side:s?+(s[1]==='黑'):null,role:r?+(r[1]==='参议员'):null};
  }
  const strength=b=>Math.max(0,...b.hand.filter(c=>c.side===b.side).map(c=>c.points));
  const likes=(b,k)=>[0,6,8].includes(k)?strength(b)<8:(k+b.style+b.round)%3!==0;
  const chance=p=>rnd(100)<p*100;
  function favourite(b){
    const pool=strength(b)<6?[6,8,0]:[7,5,3,2,4,1];
    return pool[(b.style+b.round)%pool.length];
  }
  // 同一轮对同一个人只给一种说法，不会前一句红方后一句黑方。
  function stance(b,past,key){
    for(const m of past.slice().reverse()){
      const said=m.round===b.round?claim(m.text)[key]:null;
      if(said!==null&&said!==undefined)return said;
    }
    return chance(candour[b.style]||.7)?b[key]:1-b[key];
  }
  const say=(b,key,x={})=>fill(voice[b.style][key],x);
  function aboutRole(b,past){
    const r=stance(b,past,'role');
    return say(b,'role',{R:role[r],G:gate(r)});
  }
  function aboutVote(b){
    if(!b.motion||b.phase!=='ballot')return b.round===b.limit?'末轮没有提案，这轮只管扣牌。':'等有两份以上提案才需要投票。先记住，执行官的提案'+gate(0)+'。';
    const m=b.motion,pass=likes(b,m.plan);
    return '「'+plan[m.plan].name+'」由'+role[m.role]+'提出，'+gate(m.role)+'。'+say(b,pass?'pass':'block',{V:voteFor(m.role,pass)});
  }
  function aboutPlan(b,k,push){
    const p=plan[k];
    if(b.piece===k&&!push)return p.now;
    const can=b.available?'提案机会我还留着，会认真考虑。':b.round===b.limit?'可惜末轮不能再提案了。':'我这轮提不了，得靠别人。';
    return p.view+(push?can:likes(b,k)?'我倒是愿意看它通过。':'我不太想让它过。');
  }
  function answer(b,text,past=[]){
    text=TableVoices.hear(text);
    const told=claim(text),named=plansIn(text),n=past.length,out=[];
    const asked=/[？?吗呢]|哪|什么|怎么|谁/.test(text);
    if(/牌风|打法|你怎么打|怎么出|怎么玩|规则/.test(text))return TableVoices.reply(b.style,{text,mode:'harmony'});
    if(named.length)return aboutPlan(b,named[0],/提|推|选|想要|帮|用|来一/.test(text));
    if(/反对|赞成|投票|表决|弃权|这票/.test(text))return aboutVote(b);
    if(/倒戈|易职|换阵营|换职|跳反|叛变/.test(text))return b.movable?'我那次变更还没用。倒戈和易职只能选一样，换完要到下一轮才能提案。':'我已经变过一次了，换的是哪样，你自己猜。';
    if(told.side!==null){
      const mine=stance(b,past,'side');
      out.push(say(b,told.side===mine?'ally':'rival'));
    }else if(/阵营|红方|黑方|哪边|哪一边|哪队|结盟|同盟|队友|自己人|身份/.test(text)){
      out.push(chance(.24)&&!past.some(m=>m.round===b.round&&claim(m.text).side!==null)?say(b,'dodge'):say(b,'side',{S:side[stance(b,past,'side')]}));
    }
    if(told.role!==null)out.push(told.role===0?'你是执行官的话，想让提案过，要劝大家投反对。':'你是参议员的话，反对别超过一半，提案就能过。');
    else if(/职能|职业|执行官|参议员|身份|技能|能力/.test(text))out.push(aboutRole(b,past));
    if(out.length)return out.join('').slice(0,160);
    if(/本轮|这轮|现在|当前|生效/.test(text)&&/方针|效果/.test(text))return b.piece>=0?plan[b.piece].now:'这一轮没有方针生效，按原谱扣牌就好。';
    if(/方针|提案|提议|政策|议题/.test(text))return (b.round===b.limit?'末轮不提案了。要是还能提，':b.available?'':'我眼下提不了。换成你的话，')+say(b,'plan',{P:plan[favourite(b)].name})+plan[favourite(b)].view;
    if(/议点|分数|几分|领先|第一/.test(text))return '分数要等公布。先记着，并列第一时只有并列的席位赢。';
    if(/手牌|什么牌|大牌|小牌|出什么|扣什么|有王|有没有王/.test(text)){
      const heavy=strength(b)>=9;
      return say(b,(chance(candour[b.style])?heavy:!heavy)?'strong':'weak');
    }
    if(/骗|说谎|撒谎|真的|相信|信你|可信|假话/.test(text))return TableVoices.reply(b.style,{text:'骗'});
    if(/^(你好|嗨|在吗|哈喽|hi|hello)/i.test(text)||/谢谢|多谢/.test(text))return voice[b.style].open[n%2].includes('{')?voice[b.style].idle[1]:voice[b.style].open[n%2];
    return voice[b.style].idle[(n+(asked?1:0))%3];
  }
  // 角色主动来信。每段最多一封，内容仍只取自己的信息。
  function opening(b,past=[]){
    if(b.phase==='ballot')return aboutVote(b);
    if(b.piece>=0&&chance(.45))return plan[b.piece].now;
    if(b.round>1&&b.available&&b.round<b.limit){
      const k=favourite(b),r=b.role;
      return '下一轮我想推「'+plan[k].name+'」。要是进了表决，想让它过就投'+voteFor(r,true)+'。';
    }
    const r=stance(b,past,'role');
    return fill(voice[b.style].open[rnd(2)],{S:side[stance(b,past,'side')],R:role[r],G:gate(r)});
  }
  const topics=[['你是哪边的？','问阵营'],['你是什么职能？','问职能'],['你想推哪条方针？','问方针'],['本轮方针怎么打？','本轮方针'],
    ['这票你打算怎么投？','问投票'],['我是红方，你呢？','自称红方'],['我是黑方，你呢？','自称黑方'],['我是执行官。','自称执行官'],['我是参议员。','自称参议员']];
  return {answer,opening,claim,plansIn,topics,plans:plan.map(p=>p.name)};
})();
