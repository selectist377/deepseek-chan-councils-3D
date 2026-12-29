'use strict';
// 牌桌对白只接触公开语境和发言。预测专用的红黑与点数由原有的估计逻辑产生。
const TableVoices=(()=>{
  const faces=['guess-still','smile-still','table'];
  const captions=[
    ['正在验算','算对啦','先喝口茶'],
    ['容我想想','漂亮！','下一页见'],
    ['等等呀','为你点灯','我记下了'],
    ['诶？诶！','双倍开心','再来一手'],
    ['有疑点','被我问到啦','请讲请讲'],
    ['静观其变','正合我意','先留一手'],
    ['你信吗','好戏开场','赌你不敢'],
    ['这段掐掉','帅吧？','等一个风'],
    ['容我想想','承让啦','请用茶']
  ];
  const lines=[
    {
      hello:'海盐茶还热。你坐，我把手边这叠算完。',
      think:['先分清哪几张是大家都看见的。剩下的，才值得猜。','给我三秒。刚才算到一半，你一笑，我把分母忘了。'],
      bluff:'你说得这么笃定，我得把“你在逗我”也算进去。',
      good:'这一手比我算的还省。等会儿把思路写在杯垫上给我？',
      bad:'把这手单独拎出来就好。输一次，算不出你下一手会怎样。',
      react:'收到。你这张表情，我给它单开一栏。',
      guess:['我把两边分开算了算。暂押{点}，误差先留一格。','茶凉之前我只改一次答案。现在是{点}。']
    },{
      hello:'到啦？我在议程册上替你留了一行。',
      think:['先想好最想保住什么，再决定这手能花多少。','要不要各写一个答案，摊牌以后再交换？'],
      bluff:'我先在这句话后面画个问号，等亮牌时请你填。',
      good:'漂亮。我原来备了两种收尾，你选了第三种。',
      bad:'翻过这一页吧。下一行的开头，还是你来写。',
      react:'这张可以贴进议程册吗？它比我的小结生动多了。',
      guess:['我在页边写了{点}。你可以给它打个叉。','先报{点}，再听听你的理由。说服我可不容易哦。']
    },{
      hello:'往这边坐吧。我刚换了灯芯，这个位子最亮。',
      think:['慢慢挑。这盏灯还够亮好久。','手里的好牌先捂一会儿吧，等真需要它的那一轮。'],
      bluff:'你眨眼了。好吧，也可能是灯芯刚才跳了一下。',
      good:'等一下，让我把这一手记下来。连灯花都赶在这时候开了。',
      bad:'杯子借我一下，给你添点热的。我们还有下一手。',
      react:'别动，让我照着这张在灯罩上描个小像。',
      guess:['我会选{点}。别因为我先说了，就把自己的答案划掉。','灯影往这边偏了偏……我选{点}。错了算我的。']
    },{
      hello:'你来得正好！帮我数数，窗上到底有几道光？',
      think:['等等，我脑子里有两种走法。现在它俩正在吵架！','要是把刚才那手倒过来……啊，我又想到一个！'],
      bluff:'一半的我信了，另一半已经在替你编下一句啦。',
      good:'刚才那一下看见没！我想倒回去再看一遍！',
      bad:'坏消息，这条路不通。好消息，我还藏着一条！',
      react:'这张好！借我再发一张，凑成一对！',
      guess:['我跟窗上的倒影投了两票。最后听我的，{点}！','刚才还在摇摆……三、二、一，{点}！不改啦。']
    },{
      hello:'来得巧，我刚好有个只想问你的问题。',
      think:['如果对面就是想让你这么想，你还会照原计划出吗？','你先别答。让我猜猜，哪一句话让你改了主意？'],
      bluff:'我记得你上句可没这么肯定。中间发生了什么？',
      good:'我得追问一句，你从哪一步就开始铺垫了？',
      bad:'换个问法，如果能重来一次，你会从哪一步改起？',
      react:'一张图就把反问挡回来了？这招我也要学。',
      guess:['我写{点}。先说好，你想质疑颜色，还是数字？','{点}，落笔了。你怎么偏偏在这时候笑？']
    },{
      hello:'我把棋谱挪开了。这边，正好空一个位子。',
      think:['先看一轮。谁先改了习惯，谁就先露出破绽。','留半步。到后面，你会庆幸自己没有急着用完。'],
      bluff:'嗯，记下了。等亮牌再核对。',
      good:'时机刚好。再早一手，我都不会点头。',
      bad:'记这一笔就够了。别让上一手替你出下一手。',
      react:'图已收下。意思……容我再看两眼。',
      guess:['{点}。先记在这里，揭晓后再对。','我等到现在，还是选{点}。']
    },{
      hello:'哟，终于等到敢跟我同桌的人了。来，碰个杯！',
      think:['想知道我在打什么主意？先说说你愿意信我几成。','别盯着我笑，越笑我越想把整桌翻过来！'],
      bluff:'嘿，这口气我熟。上回我这么说，全桌都上当了。',
      good:'行啊，风头都让你抢了。下一手给我留点戏份！',
      bad:'翻车了？往里挪挪，副驾给我。我来挑下一条弯道。',
      react:'好家伙，拿这张对付我？算你赢了半招！',
      guess:['我敢报{点}！至于敢不敢信，那就是你的事啦。','{点}。我笑是因为押得准，还是因为你真信了？']
    },{
      hello:'来得挺准时。月亮升起来那一秒，我正好转身。怎么样，像不像片头？',
      think:['别催。真正的高手在等风。……开关在你手边，能按一下吗？','我说三二一你就看我。这张牌我练了三晚，飞出去特别帅。'],
      bluff:'你眼神往左飘了一下。别问我怎么知道的，我对着镜子也这么练过。',
      good:'啧，这一下有点东西。刚才谁拍了？给我发原片，我想学。',
      bad:'把头抬起来，背靠椅背。对，就这个角度，输一手也能当封面。',
      react:'你怎么还存着这张！发你帅的那张，换了，快。',
      guess:['听清楚了，{点}。……你点个头啊，我手还指着呢。','我押{点}。猜中了记得说那句，就“她连这都算到了”。']
    },{
      hello:'晚上好。茶匙放在您的右手边了，左手刚好可以拿牌。',
      think:['请慢慢选。等您落牌，我再把茶斟满。','想借您那张小牌用一用。至于借来做什么，揭晓时再告诉您。'],
      bluff:'您说得好动听。可上一回，您也是这样哄我点头的。',
      good:'真漂亮。恕我冒昧，能请您把刚才那手再演示一遍吗？',
      bad:'要不要歇一歇？我替您看着牌，一张也不偷瞧。',
      react:'瞧，小章鱼也在学您的表情呢。请别笑，它很认真。',
      guess:['我在茶托下写了{点}。劳烦您替我作证。','若您不介意，我想把这一票留给{点}。']
    }
  ];
  const modeTalk={
    apparition:'横置要看全场最高的那张横牌。想稳一点，就扣两种花色，挑一张斜置。',
    classic:'别光数大牌。给另一色添张小的，也能把均点压下去。',
    duel:'看一眼两边的信念，再想下一击是挡还是接。',
    night:'三杯里那杯安静得过头了。你打算自己尝吗？',
    team:'隔一席才是队友。你留的余牌，可能正是她等的那一分。',
    referee:'别忘了，裁判也在出牌。两种颜色得分开看。',
    salon:'公共牌摊开了。两边越接近，这手越有意思。',
    guess:'猜颜色之外，别漏掉均点。数字差一点也会改写结果。',
    solo:'买一条线索之前，记得留够交卷的筹码。',
    mirror:'答案写给自己就好。我在旁边替你守着灯。',
    banquet:'看得到对方的手，偏偏看不到自己的。你敢凭记忆换吗？',
    orbit:'先看两格之后。现在的空位，等会儿就要转走了。',
    heart:'换完牌先别急着扣。还有一句真心话想问吗？',
    harmony:'每轮暗扣一张，或留在手里。别把阵营当成牌色，红方也能给黑方塞一张低牌。',
    pursuit:'魔王那组牌要和每个人都比一遍。凑出一张王或一对十三，再让最该出手的人去出手。',
    pairs:'在心里把十二个位置排成三行。翻过一张，就给那个位置起个名字。',
    tea:'先算还差几格甜，再看剩下的勺数能不能凑出清香。',
    darts:'十字线到边上会慢下来。先跟着它来回走一遍，再出手。',
    lamps:'同一盏灯按两次会回到原样。先看哪几个角还暗着。'
  };
  const styles=[
    '我偏爱一张牌拿下一手。两张一起扣，得先算清第二张会把均点拉到哪儿。',
    '我得先留一条退路。领先时把好牌藏一藏，落后再追也来得及。',
    '我常把最喜欢的那张留到最后。桌上那盏灯也这样，总得留一点油。',
    '我爱试两张一起出！一张把自己的均点往上托，另一张把对面往下拽。',
    '你留意过吗？把对面颜色的小牌送进这轮，有时比自己出一张大牌更管用。',
    '我习惯先留着王。人人都觉得这一轮稳了，才是动它的时候。',
    '我最爱看有人亮王那一秒全桌的表情。至于我有没有王……你猜？',
    '想看我一张一张出？那多没劲。落后两步、两张大牌同时翻开，这才配得上慢镜头。',
    '若一张就够，我会把另一张留下。偶尔往对面送张小牌，均点也会变得很有趣呢。'
  ];
  function sticker(value){
    if(typeof value!=='string')return null;
    const m=/^([a-z]+):([012])$/.exec(value);
    if(!m)return null;
    const index=cast.findIndex(c=>c[0]===m[1]);
    if(index<0)return null;
    const pose=+m[2];
    return {index,id:m[1],name:cast[index][1],pose:index>=foundingCast.length?['stamp-guess','stamp-smile','stamp-tea'][pose]:faces[pose],caption:captions[index][pose]};
  }
  // 英文发言先换成同义的中文关键词，后面的回答规则只写一套。
  const english=[
    [/\bI(?:'m| am| play)(?: on)?(?: the)? red\b/,'我是红方'],[/\bI(?:'m| am| play)(?: on)?(?: the)? black\b/,'我是黑方'],
    [/\bI(?:'m| am)(?: an?| the)? executive\b/,'我是执行官'],[/\bI(?:'m| am)(?: an?| the)? senator\b/,'我是参议员'],
    [/\b(?:are you|you(?:'re| are))(?: on)?(?: the)? (?:red|black)\b/,'阵营'],
    [/card trade/,'底牌交易'],[/extremes? shown/,'临界宣告'],[/value swap/,'换位思考'],[/fine.?tuning/,'局部微操'],[/open ledger/,'互通有无'],
    [/reversal/,'物极必反'],[/targeted redraw/,'定向调节'],[/low compromise/,'低位妥协'],[/sudden storm/,'风云突变'],
    [/\b(?:style|how do you (?:usually )?play)\b/,'牌风'],[/\b(?:rules?|tips?|how (?:do|to|does) .*(?:play|work))\b/,'规则'],
    [/\b(?:which side|what side|your side|same side|ally|allies|team ?mates?|red or black)\b/,'阵营'],[/\b(?:role|executive|senator)\b/,'职能'],
    [/\b(?:defect|change roles?|switch(?:ed)? sides?)\b/,'倒戈'],[/\b(?:propos\w+)\b/,'提案'],[/\b(?:vot(?:e|es|ing)|against|in favou?r|abstain)\b/,'投票'],
    [/\bpolic(?:y|ies)\b/,'方针'],[/\b(?:tie|tied|draw)\b/,'平局'],[/\b(?:points?|scores?|leading|ahead)\b/,'议点'],
    [/\b(?:your (?:hand|cards?)|jokers?)\b/,'手牌'],[/\b(?:guess|predict\w*|average)\b/,'预测'],
    [/\b(?:l(?:ie|ying|iar)|bluff\w*|trust|really|(?:are you |so )sure)\b/,'骗'],
    [/\b(?:lost|losing|sad|unlucky|oh no|damn|ouch)\b/,'可惜'],[/\b(?:nice|great|good (?:job|game)|gg|wow|amazing|brilliant|well played|won)\b/,'漂亮'],
    [/^(?:hi|hey|hello|good (?:morning|evening)|anyone)\b/,'你好'],[/\bthank(?:s| you)\b/,'谢谢']
  ].map(([r,zh])=>[new RegExp(r.source,'i'),zh]);
  function hear(text){
    text=String(text);
    if(/[\u3400-\u9fff]/.test(text)||!/[a-z]/i.test(text))return text;
    return english.filter(([r])=>r.test(text)).map(([,zh])=>zh).join('，')+(text.includes('?')?'？':' ')+text;
  }
  function mention(text){
    const t=String(text).toLowerCase();
    return cast.findIndex(([id,name,nick],k)=>[id,name.toLowerCase(),nick,['深深','白翼','克劳德','双子','千问','智谱','夜航','月之暗面','小章鱼'][k]].some(n=>t.includes(n)));
  }
  function reply(index,{text='',stamp='',mode='',turn=0}={}){
    text=hear(text);
    const f=lines[index]||lines[0];
    if(sticker(stamp))return f.react;
    if(mode==='harmony'){
      if(/牌风|打法|你怎么打|擅长|打牌风格/.test(text))return [
        '手上有张对面的 A，我会先留着。等她们亮大牌时，再给平均数降降温。',
        '倒戈之前我会先想一件事。下一轮，还来得及把能力用出去吗？',
        '我想留到最后一轮再说真心话。也许我们正好能并列第一呢。',
        '我喜欢盯着第四格！全员都想提前散场的时候，我偏要扣一张。',
        '如果对面只出了一张 9，我补一张同色的 2。你看，9 就变成 6 了。',
        '我投票前先看提案人的职业。执行官要的那张反对票，和你想的可能相反。',
        '谁说王没用？往对面的 K 旁边一放，十三点就剩七点啦！',
        '我就等到第三拍再上场。那时候所有人都想着，怎么还没轮到她救场？',
        '我会先听完各位的提案。哪一张反对票最要紧，往往要到最后才清楚。'
      ][index]||modeTalk.harmony;
      if(/阵营|红方|黑方|哪边|身份|职能|你是执行官|你是参议员/.test(text))return ['公聊里我不填这一栏。私信问我。','身份不写在公开议程上，私信聊。','这里人多，我们私信说吧。','嘘！这个要私信才能说！','当着全桌问？你想看谁的反应？','私信。','全桌都竖着耳朵呢，私信来！','想听真话？单独来问，记得关镜头。','可否借一步说话？我在私信里等您。'][index]||modeTalk.harmony;
      if(/方针/.test(text))return '方针下一轮才生效，抽中的提案只用一次。想推哪条，可以私信找人商量。';
      if(/平局|并列|同分/.test(text))return '单轮平局谁都不加分。终局并列第一，只有并列者一起赢。';
      if(/倒戈|易职/.test(text))return '只能选一次。换完身份先扣牌，下一轮才能再提案。';
      if(/提案|投票|反对|赞成/.test(text))return '执行官要反对过半，参议员要反对不超过一半。弃权也算在总人数里。';
    }
    if(/牌风|打法|你怎么打|擅长|打牌风格/.test(text))return styles[index];
    if(mode==='guess'&&/猜|预测|均点|看好|红还是黑/.test(text)){
      const point=`${rnd(2)?'黑':'红'}组，均点 ${rnd(13)+1}`;
      return forecast(index,point,'mix','',rnd,text);
    }
    if(/你好|在吗|嗨|来了|早安|晚上好|你好呀|^hi\b|hello/i.test(text))return f.hello;
    if(/输|难过|哭|救|惨|完蛋|可惜/.test(text))return f.bad;
    if(/漂亮|厉害|赢|强|棒|好耶|赞|666|精彩/.test(text))return f.good;
    if(/骗|说谎|诈|不信|肯定|确定|敢|绝对|怀疑|真的/.test(text))return f.bluff;
    if(/规则|怎么玩|提示|技巧|怎么出/.test(text)&&modeTalk[mode])return modeTalk[mode];
    return f.think[turn%f.think.length];
  }
  function forecast(index,point,style,target,rng,previous=''){
    const f=lines[index];
    const main=f.guess[rng(f.guess.length)].replace('{点}',point);
    if(/骗|信|确定|真的|肯定/.test(previous))return f.bluff+' '+main;
    if(!target||style==='mix')return main;
    return style==='target'?target+'，'+main:main+' '+target+'，你呢？';
  }
  return {sticker,hear,mention,reply,forecast,captions};
})();
