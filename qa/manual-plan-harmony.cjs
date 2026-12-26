'use strict';
const note=(sel,label)=>({sel,label});
const action=(a,label)=>note('.hy-table [data-a="'+a+'"]',label);
const frame=(i,id,title,caption,ann,options={})=>({
  id,file:'rule-mode-harmony-'+i+'.jpg',title,caption,ann,
  setup:(H,id)=>H.harmony(id),width:1280,height:850,...options
});
module.exports={key:'mode:harmony',shots:[
  frame(1,'setup','选择人数、节奏与变奏',
    '首页点「风华合韵」。初次推荐六席、六轮、原谱，留一个真人席就能和电脑玩。网页版还可单独设置联机真人数，创建临时房或云房，分享入座链接。',
    [note('#config .rt-switch','经典 2D 或 3D 对战'),note('[name="n"]','4 到 12 席，仅选偶数'),note('[name="minutes"]','每轮 10、15、20 分钟或不限时'),note('[name="revealEvery"]','填 0 只在终局公开议点'),note('[name="variation"]','原谱以外有两种变奏'),note('#config [type="submit"]','用本机设置开局')],
    {setup:H=>{H.home();DeepseaApp.route('@setup','harmony');document.querySelector('[data-rt="flat"]').click()}}),
  frame(2,'table','在合韵乐馆认座',
    '两副牌共 108 张，每人两张手牌。红黑两方各占一半，执行官和参议员也各占一半。两种身份分开抽。点对席可互动，发表情和扔道具都不改变牌局。',
    [note('.rt-head','切换视角或回到 2D'),note('.rt-tools','点人或下拉选对象，再选互动'),note('.hy-id','只在自己这边显示的身份和议点'),note('.hy-hand','两张私有手牌'),note('.tc-toggle','打开牌桌聊天')],
    {width:1440,height:940,fixed:true,wait:1250}),
  frame(3,'chat','先选收件人，再开口',
    '公聊对在座玩家和已获准的观众可见。开局后从下拉菜单选择私信对象，商量提案或阵营。点回「全桌公聊」才回到公共频道。房主设备会处理临时房数据，请勿发敏感信息。',
    [note('#tc-to','先看这里是全桌还是指定席'),note('#tc-feed .tc-row:last-child','电脑用本席信息和预设台词回应'),note('#tc-input','每个收件人有独立草稿')],
    {width:1060,height:760,fixed:true}),
  frame(4,'plans','密议时只能确认一项',
    '想影响下轮就展开方针列表。倒戈换阵营，易职换职业，二者整局合计一次，已得议点保留。身份变更后，等下一轮才能使用新获得或恢复的能力。',
    [note('.hy-switch','不发动、倒戈或易职'),note('.hy-plans .hy-picked','本例选了换位思考'),action('seal','按这里才会锁定选择')],
    {height:1140}),
  frame(5,'ballot','看清哪种职业提出方针',
    '单份提案直接通过。多份提案抽一份，只有入选者消耗能力。执行官要反对过半，参议员要反对不超过半数。六人投出三票反对，前者失败，后者通过。',
    [note('.hy-proposal small','六人局执行官至少要四票反对'),note('.hy-proposal b','通过也只在下一轮生效'),note('.hy-switch','只公布各选项总票数，弃权不降低门槛')]),
  frame(6,'commit','红方也可以出黑桃',
    '图中你是红方，但这张黑桃 K 只计入黑方。决定暗扣后不能撤回。也可不扣，保留两张手牌。所有席位交齐后才一起亮牌。',
    [note('.hy-id','看自己属于哪方'),note('.hy-hand .select','选中的黑桃 K 为黑方的 13 点'),action('pass','不扣就留牌'),action('ok','确认暗扣一张')]),
  frame(7,'shown','只取同色最高和最低',
    '红牌是 9 和 2，取平均得到 5.5，向上取整为 6。黑牌是 K 和 4，得到 8.5，向上取整为 9。黑方两席各加 1 议点，即使她们出的都是红牌。',
    [note('.hy-side-0.hy-points','红方 6 点'),note('.hy-side-1.hy-points','黑方 9 点'),note('.hy-show','每席本轮实际扣下的牌'),action('next','确认后进入下一轮')]),
  frame(8,'empty','还差一次就结算',
    '只有全员不扣才点亮一格，出王也算扣牌。图中第 2、3、4 轮均无人扣牌。以后有人出牌，这三格仍保留。全局累计第 4 次全员不扣就立即结算。',
    [note('.hy-show','四人全都未扣'),note('.hy-status','亮了三格，下次全员不扣即终局')]),
  frame(9,'tie','最高分并列，只有并列者赢',
    '空轮累计到四次，虽然还没到第六轮，也要立即结算。第 2、4 席同为 1 议点，并列第一。第 1、3 席是 0 议点，未获胜，不再按阵营和职业共享。只有低分并列时不触发这条规则。',
    [note('.endcap','结算原因和赢家'),note('.hy-beats','第四次全员不扣'),note('.hy-roster','只标出并列第一的两席')]),
  frame(10,'unique','独占第一，谁能共享',
    '第 2 席独占第一。数与第一名同阵营同职业的人，含本人。少于半数，本阵营共享。多于半数，第一名和异阵营同职业者共享。图中恰好两人占一半，两份名单合并，第 1、2、3 席获胜。',
    [note('.endcap','核对人数和共享条件'),note('.hy-roster','逐席对照最终阵营、职业与获胜标记')]),
  frame(11,'organ','牌局之外，弹一段海风琴',
    '从「3D 酒馆」换到合韵乐馆，点「逛逛」再选「海风琴」。点琴键或按 E 打开演奏面板，可以自己弹，也可以听示范。抬头看海湾，回到牌桌可直接入座。',
    [note('.inn-title','合韵乐馆'),note('#interact-hint','触摸这里或按 E 弹奏'),note('.inn-actions','逛逛、直接入座与菜单')],
    {setup:H=>{DeepseaApp.enterWorld('harmony',true);return 'harmony'},world:true,fixed:true,
      post:()=>DeepseaWorld.visit('piano'),wait:600})
]};
