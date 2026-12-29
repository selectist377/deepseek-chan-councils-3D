'use strict';
// 每张示例都由页面上的规则引擎实际走到指定阶段。
const mark=(sel,label,idx=0)=>({sel,label,idx});
function example(file,id,title,caption,ann,options={}){
  return {file:'rule-'+file+'.jpg',id,title,caption,ann,setup:(H,id)=>H.moon(id),height:930,...options};
}
module.exports=[
  {key:'mode:apparition',shots:[
    example('mode-apparition-1','room','第一次来暗面月宫',
      '点击 Kimi 或 MiniMax，选一句话回应。结识后她就能在任一玩法入座。两位来客各自解锁，分别收录的漫画也会一起打开。',
      [mark('.inn-title','暗面月宫'),mark('.inn-actions','直接入座或换厅室'),mark('#world-map-toggle','展开地图')],
      {world:true,fixed:true,wait:760,setup:()=>DeepseaApp.enterWorld('apparition',true)}),
    example('mode-apparition-2','role','从扣牌里指定一张拟角',
      '先选一至两张，再点其中一张作为角色牌。这里选了 ♥3 和 ♣8，指定 ♣8。若选斜置，另一张 ♥3 的花色不同，符合条件。',
      [mark('.lunar-board .hand','秘密选择'),mark('[data-a="role"].on','当前角色牌'),mark('[data-v="flat"]','横置并锁定'),mark('[data-v="tilt"]','斜置并锁定')]),
    example('mode-apparition-3','flat','右边的横置条件没有满足',
      '此轮只有 ♠10 横置，门槛是 5。红方议事点数为 3，黑方为 9，黑方得分。黑方横置不合格，交换阵营后双方转入异象轮。',
      [mark('.flipin>.row','左席斜置达标'),mark('.flipin>.row','右席横置未达标',1),mark('.verdict','本轮仍按颜色计算'),mark('.lunar-board .hint','下一轮的算法')]),
    example('mode-apparition-4','anomaly','异象轮改算各自的牌',
      '本轮红方自己扣了 ♠A 和 ♦6，均点为 4。黑方自己扣了 ♣6 和 ♥8，均点为 7。双方斜置都包含异花，下轮恢复常规。',
      [mark('.lunar-board>.gold','先认清异象轮'),mark('.verdict','红 4、黑 7'),mark('.lunar-board .hint','下一轮恢复分色')])
  ]},
  {key:'mode:adapt',shots:[
    example('mode-adapt-1','seats','先挑规则，再排电脑席',
      '可以自己挑一种玩法，也可以随机抽取。总席数沿用这套玩法允许的范围。先选喜欢的角色填满电脑席，再逐个替换，就能排出多个相同角色。',
      [mark('#adapt-mode','选择玩法'),mark('[data-v="roll"]','抽一套规则'),mark('.adapt-counts','安排总人数与真人数'),mark('.adapt-bar','一键填满或打乱'),mark('.adapt-list','每席都能重复选择')],
      {height:1210}),
    example('mode-adapt-2','copies','同一位角色可以多次入座',
      '这桌有三位 Claude。名字后面的序号用来区分席位。每席各拿自己的牌，单独选择、得分和结算。',
      [mark('.scores','同名席位带序号'),mark('.table-top','实际采用的玩法'),mark('.play .hand','本席手牌')])
  ]},
  {key:'extra:shift',shots:[
    example('extra-shift-1','send','在补牌之前送一张余牌',
      '选择送出 ♥K，也可以不选直接略过。两席选好才同时送达，只有真的送出才消耗次数。每席整局共八次。',
      [mark('.felt h2','剩余次数'),mark('.hand .pc.select','将要送出的余牌'),mark('[data-a="ok"]','确认选择')]),
    example('extra-shift-2','omit','下一轮的移驾牌怎么用',
      '对面送来的 ♠A 带有免计标记。这轮扣下它时，分子和张数都不计入。若留到再下一轮，正常计点。开轮时对面整手都来自你，你另得一分。',
      [mark('.table-top','已经换轮'),mark('.hand .pc.select','本轮免计的牌'),mark('[data-a="ok"]','按通常流程扣牌')])
  ]},
  {key:'extra:declare',shots:[
    example('extra-declare-1','announce','通名可以说真话，也可以虚报',
      '双方扣完再声明。这里原本是 ♥K，可以直接如实声明，也可以先选花色、点数再公开虚报，或者保持沉默。',
      [mark('.claim-box>p','自己原来的扣牌'),mark('[data-a="honest"]','直接报出原牌'),mark('[data-a="suit"]','选花色',2),mark('[data-a="publish"]','按草稿声明')]),
    example('extra-declare-2','recommit','看完声明再决定是否换牌',
      '双方声明都已公开。保留原扣，只有声明属实且获胜才另得一分。若要改扣，从手牌和原扣牌里重新选完，再点重新扣牌。',
      [mark('.felt .row','公开的声明'),mark('.hand','可用于改扣的牌'),mark('[data-a="keep"]','保持原扣'),mark('[data-a="replay"]','使用新选的牌')])
  ]}
];
