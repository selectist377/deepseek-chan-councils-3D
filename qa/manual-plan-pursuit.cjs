'use strict';
const note=(sel,label)=>({sel,label});
const action=(a,v,label)=>note('.pu-act [data-a="'+a+'"]'+(v?'[data-v="'+v+'"]':''),label);
const frame=(i,id,title,caption,ann,options={})=>({
  id,file:'rule-mode-pursuit-'+i+'.jpg',title,caption,ann,
  setup:(H,id)=>H.pursuit(id),width:1280,height:850,...options
});
module.exports={key:'mode:pursuit',shots:[
  frame(1,'setup','选人数，定谁坐王座',
    '首页点「永恒追讨」。2 到 9 席，一人当魔王，其余都是挑战者。挑战者每人 40 点信念，魔王是总人数 × 20 点，魔王自己也算一人。三人局 60，五人局 100，九人局 180。',
    [note('#config .rt-switch','经典 2D 或 3D 对战'),note('[name="n"]','总席数，含魔王'),note('[name="boss"]','电脑当、自己当或随机'),note('[name="faces"]','关掉后只比议事点数'),note('.rules-pick summary','高阶规则可任意叠加'),note('#config [type="submit"]','用本机设置开局')],
    {setup:H=>{H.home();DeepseaApp.route('@setup','pursuit');document.querySelector('[data-rt="flat"]').click()}}),
  frame(2,'table','在追潮王庭入座',
    '两副牌共 108 张，每人四张。名单最上面红底的一栏是魔王，六人局有 120 点信念。点对席可以互动，发表情和扔道具都不影响牌局。',
    [note('.rt-head','切换视角或回到 2D'),note('.rt-tools','点人或下拉选对象，再选互动'),note('.pu-head','本轮谁执红、牌堆余量和回归轮次'),note('.pu-hand','自己的四张手牌'),note('.pu-boss','魔王的信念')],
    {width:1440,height:940,fixed:true,wait:1250}),
  frame(3,'commit','全员同时暗扣一到两张',
    '第一轮挑战者执红，魔王执黑，之后每轮互换。魔王也只扣一组牌，这组牌要和每位挑战者各比一次。大家都交齐才开始翻牌。',
    [note('.pu-head small','本轮执色，决定哪种颜色算你这边'),note('.pu-hand .select','选中的牌会抬起，再点一次取消'),action('ok','','确认暗扣，之后不能改'),note('.pu-boss','四人局的魔王是 80 点信念')]),
  frame(4,'hit','先比点数，再乘倍率',
    '你扣 ♥Q，魔王扣 ♠4 和 ♦A。红色 (12＋1)÷2 取整为 7，黑色是 4，红方胜。最大的牌是 Q，12 与 1 相差 11，又凑成 13，殊对和环律都成立，伤害变成三倍，共 21 点。回复和加盾不吃牌型，仍是 7 点。',
    [note('.pu-duel .pu-mid','两边的牌合在一起，各算红黑均点'),note('.pu-duel p','成立的牌型和行动值'),action('deed','hit','攻击魔王'),action('deed','mend','为一名挑战者回复'),action('deed','guard','加临时盾，用到下一轮结束'),note('.pu-aims','回复和加盾先选对象')]),
  frame(5,'boss','魔王每轮只出手一次',
    '这一局你是魔王，赢下了第一组。群攻让每人受行动值的一半，单体打足行动值，也可以给自己回血。后面还有对决时能先忍住，等更高的一组再出手。',
    [note('.pu-aims','单体攻击先选人'),action('deed','sweep','群攻，每人受一半'),action('deed','strike','单体，打足行动值'),action('deed','mend','给自己回血'),action('deed','hold','先不出手，机会留到后面')]),
  frame(6,'spent','出过手，后面只比牌',
    '魔王在第一组用掉了出手机会。后两组照常翻牌、照常结算花色议点，但赢了也不再行动。全部比完后补到四张，互换红黑，进入下一轮。',
    [note('.pu-list .pu-duel:last-child .pu-deed','第一组已经群攻'),note('.pu-list .pu-duel:nth-child(2) .pu-deed','赢下这一组，不再出手'),note('.pu-table [data-a="next"]','补牌换色，进入下一轮'),note('.pu-roster','群攻后各人剩余的信念')]),
  frame(7,'spark','花色给议点，两点兑现一次',
    '你扣 ♦10 和 ♥9，魔王扣 ♥4 和 ♠3。双方各一张红桃，你的更大，得 1 点。只有你出了方片，又是最大的红牌，再得 1 点。攒够 2 点就能兑现，兑现之后才轮到行动。',
    [note('.pu-duel p','两条花色效果各给 1 议点'),action('spark','bolt','2 议点换 10 点伤害'),action('spark','calm','2 议点换 5 点回复'),action('spark','save','先留着，以后再用'),note('.pu-aims','给谁回复')]),
  frame(8,'crown','出王，直接赢下这一组',
    '你扣 ♥2 和小王，魔王扣 ♠K。红 2 比黑 7，本来是魔王赢。只有你出了王，这一组改判给你，行动值取两边较高的 7。王算 0 点，和 K 相差 13、相加也是 13，两种牌型都成立，伤害变成三倍。双方都出王就互相抵消，照常比点数。',
    [note('.pu-duel .pu-mid','点数不变，胜负由王决定'),note('.pu-duel p','注明王牌强制获胜'),action('deed','hit','7 点的三倍，共 21 点')]),
  frame(9,'invert','负数也能赢，行动值取绝对值',
    '这局开了「反述」，奇数轮的奇数牌点数变负。你的 ♥5 是 −5，魔王的 ♠9 是 −9，−5 更大，红方胜。计算行动值时取绝对值，从 5 算起，最大的牌是 9，再翻倍成 10。',
    [note('.pu-duel .pu-mid','比大小仍按负数'),note('.pu-duel p','行动值按绝对值算'),action('deed','hit','−5 打出 10 点伤害')]),
  frame(10,'done','信念归零，当场分胜负',
    '你最后一击打空了魔王的信念，挑战者一方立刻获胜，离席的队友也算赢。挑战者全部离席则魔王获胜。到了轮数上限还没分出胜负，就比两方剩余信念的比例。',
    [note('.endcap','结算原因和赢家'),note('.pu-boss','魔王信念归零'),note('.pu-roster .pu-seat:nth-child(4)','提前离席的队友也跟着获胜')])
]};
