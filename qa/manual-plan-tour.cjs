'use strict';
// 快速上手的实机拍摄清单。这里的每条标注同样用于手册正文。
const mark=(sel,label,idx)=>({sel,label,idx});
const action=(a,label,v)=>mark(`[data-a="@${a}"]${v===undefined?'':'[data-v="'+v+'"]'}`,label);
const page=(name,title,caption,setup,ann,extra={})=>({file:name+'.jpg',title,caption,setup,ann,...extra});
const room=(name,title,caption,post,ann,extra={})=>page(name,title,caption,H=>DeepseaApp.enterWorld('hall',true),ann,{world:true,fixed:true,post,wait:340,...extra});
const home=H=>H.home();
const main=()=>DeepseaWorld.goZone('main');
const mini=(id,title,caption,ann,post)=>page('mini-'+id,title,caption,(H,id)=>{H.home();DeepseaApp.route('@mini',id)},ann,{id,post});
module.exports=[
 {key:'tour:start',heading:'从首页开始',shots:[
  page('home','第一局从这里开始','点头像选对手，点人物看立绘。点「快速对局」直接打五轮经典对议。「花牌与 A 牌」里可查看 18 张插画，单独切换花牌或 A 牌。',home,[
   action('quick','五轮快速对局'),mark('.heart-home','倾心夜双人桌'),mark('.hy-home','风华合韵 · 4 到 12 席'),action('modes','查看十六种玩法'),action('world','进入酒馆'),action('court','查看角色牌'),mark('#hero [data-a="@host"]','点击头像换对手',0),mark('header [data-a="@manual"]','重新打开图示手册')
  ],{height:1000,fixed:true}),
  page('ace-art','给四张 A 换上插画','红桃、方片是 MiniMax，黑桃、梅花是 Kimi。A 仍是 1 点。开关只改本机牌面，和花牌、双王分开保存。',H=>{H.home();DeepseaApp.route('@court','14')},[
   mark('.court-show .pc','当前选中的牌面'),action('inspectArt','单独查看大图'),action('courtSkin','切换花牌与双王'),action('aceSkin','单独切换四张 A')
  ],{fixed:true,height:890,wait:320}),
  page('cast','给角色换个表情','点首页的人物进入立绘册。点「待机」「猜牌」或「笑眼」看动作，点「原画」看完整插画。再点一次表情可以重播。牌桌上的表情只和公开阶段有关，猜不出对方手里有什么牌。',H=>{H.home();DeepseaApp.route('@gallery',3);DeepseaApp.route('@pose','smile')},[
   mark('.cast-tabs','切换动作或查看原画'),mark('.gallery .roster','切换已解锁的角色'),mark('.gallery [data-a="@choose"]','选作本局对手')
  ],{height:940,wait:220}),
  page('select','从十六种玩法中选一桌','点首页「选择玩法」就会来到这里。点玩法卡片进入开局设置，也可以从右上角查看场景。',home,[
   mark('#modes .section-head','选择玩法与查看场景'),mark('#modes [data-v="classic"]','经典对议'),mark('#modes [data-v="orbit"]','旋驻言棋'),mark('#modes [data-v="guess"]','旁敲侧击'),mark('#modes [data-v="heart"]','倾心夜'),mark('#modes [data-v="harmony"]','风华合韵')
  ],{fixed:true,height:1230,seek:H=>document.getElementById('modes').scrollIntoView({block:'start'})}),
  page('tutorial','跟着教学先认牌','互动教学使用固定示例，不会占用存档。按提示选择手牌，比较均点，再回答关于王牌的问题。',H=>{H.home();DeepseaApp.route('@tutorialplay')},[
   mark('.tut-hero','当前教学步骤'),mark('#overlay .hand','示例牌'),action('tutnext','进入下一步')
  ],{tutorial:true}),
  page('setup','配置一局经典对议','在「自定义对局」中选择本机人数、电脑难度和轮数。先按默认规则玩，熟练后再添加变体。',H=>{H.home();DeepseaApp.route('@setup','classic')},[
   mark('#config [name="humans"]','本机轮流操作的人数'),mark('#config [name="level"]','电脑难度'),mark('#config [name="rounds"]','轮数上限'),mark('#config [name="base"]','基础牌规'),mark('#config [type="submit"]','入座开局')
  ])
 ]},
 {key:'tour:table',heading:'出牌与交流',shots:[
  page('table','手牌下方的小字很重要','快速对局使用标准花色。红桃 ♥、方块 ♦、大王归红组，黑桃 ♠、梅花 ♣、小王归黑组。角色花牌左上标有牌值和花色，右下是点数。点「聊天」能发送角色表情。',H=>{H.home();DeepseaApp.route('@quick');MODES.classic.act(game,'select',String(game.h[0][0]));render()},[
   mark('.scores','本轮阵营与议点'),mark('.hand','可用的手牌'),mark('.pc.select','抬起的是选中的牌'),mark('[data-a="ok"]','确认扣牌'),mark('.table-top .tc-toggle','聊天与角色表情')
  ]),
  page('chat','在旁敲侧击里听听大家怎么说','多人旁敲侧击每轮可开启一次「公开交流」。点「表情」选择角色和表情。电脑会按各自的牌风回应，也可能沉默或虚张声势。点「交流完毕」回到预测。',H=>{const s=make('guess',{n:4,level:1,humans:1,rounds:12,opt:{timer:'off'}});MODES.guess.act(s,'talk','');MODES.guess.act(s,'chat','我猜黑方，小心那张没翻开的牌。');H.show(s)},[
   mark('.chat-log','发言记录'),mark('#chat-form','输入文字或点表情'),mark('.chat-quick','快捷发言'),mark('[data-a="back"]','返回本席')
  ])
 ]},
 {key:'tour:hall',heading:'三维酒馆',shots:[
  room('world','从中央牌桌去两侧玩','用 WASD 或摇杆移动。菜单中点「调整摇杆」可改大小、拖动圆盘或重置。网页放大时也能点摇杆旁的「调摇杆」，拖动空白处转身。人物和物品可以直接点，也能走近后按 E。底部可直接去两个侧厅。',main,[
   mark('.inn-title','当前厅室和返回首页'),mark('.inn-actions','游玩簿、逛逛、换厅和入座'),mark('.world-controls','摇杆与移动提示'),mark('.inn-nav','直达西厅、中央或东厅'),mark('#world-map-toggle','打开地图，也可按 M')
  ]),
  room('compass','用鲸灯罗盘漫游','从菜单进入全屏沉浸，或按 Shift + F。点罗盘或按 Q，拖到扇区松开。也可直接点选，或按方向键和回车。牌桌上的扇区会随当前操作变化。',()=>{DeepseaWorld.goZone('main');InnCompass.enter();InnCompass.open()},[
   mark('[data-direction="0"]','打开地图'),mark('[data-direction="2"]','逛逛与探索'),mark('[data-direction="3"]','发起沙发邀约'),mark('.voyage-hub','收起罗盘')
  ],{height:864,wait:400}),
  room('shelf','从柜子里挑一件','点酒柜或书柜，选一瓶酒或一本书。每份航程的每间厅室，两种柜子各给一次随机增益。之后仍可取阅。增益只供本机第一席使用。',()=>{DeepseaApp.route('@visit','wine');DeepseaApp.route('@shelf','wine')},[
   mark('.pick-item','选一瓶酒'),mark('.pick-item','抽出后查看增益',1),mark('#overlay [data-a="@close"]','放弃这次挑选')
  ],{height:864,wait:640}),
  room('wander','不用自己找路','点「逛逛」找摆件、约朋友到沙发聊天，或从下方的「鲸灯画廊」选一幅画。每位朋友的故事进度分别保存在当前航程。',()=>DeepseaApp.route('@wander'),[
   mark('#overlay .sofa-link','去沙发继续剧情'),mark('#overlay .inn-options','六处摆件'),mark('.visit-friends','七名角色'),mark('#overlay [data-a="@close"]','返回当前视角')
  ]),
  room('halls','探索十六间厅室','大厅之外有十五间玩法厅。镜中异象在暗面月宫，随机应变沿用所选玩法的厅室。点「换厅室」选目的地，点「直接入座」开局。',()=>DeepseaApp.route('@rooms'),[
   mark('.room-grid [data-v="hall"]','酒馆大厅'),mark('.room-grid [data-v="classic"]','经典对议所在厅室'),mark('.room-grid [data-v="banquet"]','荒宴所在厅室'),mark('.room-grid [data-v="heart"]','蔷薇夜阁 · 倾心夜'),mark('.room-grid [data-v="harmony"]','合韵乐馆 · 风华合韵')
  ],{height:1140,fixed:false}),
  room('quality','电脑吃力时先开流畅优先','打开酒馆右上角的菜单，点画质即可切换。自动模式会根据负载调整渲染分辨率，流畅优先会主动降低绘图开销。',()=>DeepseaApp.route('@innMenu'),[
   mark('#overlay [data-a="@quality"]','切换自动与流畅优先'),mark('#overlay [data-a="@music"]','打开留声机'),mark('#overlay [data-a="@journal"]','查看手记')
  ],{height:1060}),
  room('screen-size','调整缩放和画面比例','在酒馆菜单或游戏设置里调整。缩放改变界面大小，选固定比例会保留画面两侧或上下的留白。小屏会自动限制放大幅度，确保按钮还在屏幕内。',()=>DeepseaApp.route('@screenOptions'),[
   mark('.frame-slider','缩小、放大或拖动滑条'),mark('.frame-grid','自适应及五种固定比例'),mark('.frame-end','恢复默认或完成')
  ]),
  room('expressions','给她选个表情','从酒馆菜单点「酒馆表情」。每人可以分别设置。选「自然」恢复待机和剧情变化，固定表情只在漫游和对话里生效。',()=>{DeepseaApp.route('@innFaces');DeepseaApp.route('@setFace','deepseek.smile')},[
   mark('.mood-all','一次调整全部角色'),mark('.mood-list [data-actor="deepseek"]','只为 DeepSeek 固定笑眼'),mark('.mood-list [data-actor="grok"]','点自然可单独还原')
  ],{height:1000}),
  room('sofa-visit','在沙发前聊一段','在西厅或东厅点「沙发邀约」，选中的朋友会来到沙发和茶几之间。她会陪你聊到这段故事结束。中途离开，下一次邀约会从书签处继续。',()=>{DeepseaApp.route('@inviteList','west');DeepseaApp.route('@invite','deepseek')},[
   mark('#overlay [data-a="@sofaView"]','暂时收起对话看全景'),mark('#overlay .sofa-replies','回应并继续这段对话')
  ]),
  room('exhibition','点画听故事','从「逛逛」或酒馆菜单进入「鲸灯画廊」。每个厅室有三幅画，点缩略图或墙上的画看故事，再点画面切换昼夜。画册进度和昼夜选择保存在本机。',()=>DeepseaApp.route('@exhibition','hall'),[
   mark('#art-room','选择厅室'),mark('.art-preview','欣赏画面与故事',0),mark('#overlay [data-a="@findArt"]','直接走到这幅画前',1)
  ])
 ]},
 {key:'tour:arcade',heading:'两侧小游戏',shots:[
  room('west','西厅里有翻牌和飞镖','从底部选择「西厅 · 游艺」。点游戏机上方的名字即可开始，也能通过游玩簿选择同一款游戏。',()=>DeepseaWorld.goZone('west'),[
   mark('.dot-arcade:not([hidden])','双生翻牌',0),mark('.dot-arcade:not([hidden])','星环飞镖',1),action('district','返回中央牌桌','main')
  ]),
  room('east','东厅里有调茶和点灯','从底部选择「东厅 · 茶歇」。小游戏分别记录成绩，没通关就离开也不会影响主牌局。',()=>DeepseaWorld.goZone('east'),[
   mark('.dot-arcade:not([hidden])','月港调茶',0),mark('.dot-arcade:not([hidden])','九星点灯',1),action('playBook','查看游玩簿')
  ]),
  page('book','游玩簿里的四枚印章','从首页「休闲小游戏」或酒馆「游玩簿」进入。每个航程分开记录小游戏通关和成绩。',H=>{H.home();DeepseaApp.route('@playBook')},[
   mark('.parlor-intro','本航程印章数'),mark('.parlor-list','四款小游戏及其记录')
  ]),
  mini('pairs','双生翻牌','接连翻开两张相同的角色牌就能配成一对。找到全部六对即通关，尝试次数越少越好。',[
   mark('.play-meter','配对数与尝试次数'),mark('.match-grid','点选两张牌'),mark('.parlor-actions','重开或返回游玩簿')
  ],()=>DeepseaApp.route('@miniAct','0')),
  mini('darts','星环飞镖','按下方按钮或空格锁定横向，再锁定纵向。每局五镖，靶心每镖 100 分。',[
   mark('.dart-board','看准移动的线'),mark('.dart-scores','五次投掷记录'),mark('.aim-btn','按顺序锁定两个方向')
  ]),
  mini('tea','月港调茶','点原料或空格里的「＋」加一勺，同一种可以重复用。三勺凑齐甜度和清香后送茶。如果没调对，配料会清空，点过的配方提示会保留。',[
   mark('.tea-order','客人及目标数值'),mark('.tea-cup','已经加入的分量'),mark('.tea-goods','选择原料'),mark('.tea-actions','撤一勺、看配方和送茶')
  ]),
  mini('lamps','九星点灯','点一盏灯会同时翻转它和上下左右相邻的灯。把九盏全部点亮，连过三关就能盖章。',[
   mark('.play-meter','当前关数和步数'),mark('.lamps-grid','点灯区域'),mark('.tea-actions','撤回和提示')
  ])
 ]},

 {key:'tour:story',heading:'故事与收藏',shots:[
  room('dialogue','与角色聊聊第八席','点角色会打开对话。选不同回应，可以看到别的线索、获得纪念物或作出约定。关闭后还能回来补走其他分支。',()=>DeepseaApp.route('@talk','deepseek'),[
   mark('.dialogue-portrait','正在交谈的角色'),mark('.dialogue-text','当前剧情'),mark('.dialogue-choices','点击回应继续')
  ]),
  page('journal','在手记里查看收集进度','物品、约定和结局随航程保存，等级和成就由八份航程共享。厅室巡礼含大厅和全部玩法厅，百戏通览统计收录的主玩法。作弊码补齐的条目有红底标记。',H=>{H.home();DeepseaApp.route('@journal')},[
   mark('.journal-stats','物品、结局、玩法与成就'),mark('.progress-card','共享的等级和经验'),mark('.ach-grid > :nth-child(9)','完成 16 种主玩法'),mark('.ach-grid > :nth-child(12)','走遍 16 间厅室')
  ],{fixed:true,height:1160})
 ]},
 {key:'tour:settings',heading:'音乐和存档',shots:[
  page('record','选一首伴你走完整间酒馆的曲子','从页面上方的配乐按钮或酒馆菜单进入。两个歌单共十二首，「本机音乐」可以放自己的歌。点歌后走动、换厅、开局均继续播放。《圣诞轻响》专辑为 AI 生成音乐，禁止商用。',H=>{H.home();DeepseaApp.route('@music')},[
   mark('.record-tabs','切换歌单，或放自己的歌'),mark('#music-seek','拖动播放进度'),mark('.track-grid','点曲名循环播放'),mark('#music-volume','调整配乐音量'),action('stopmusic','停止播放'),action('musicexport','保存当前曲目')
  ]),
  page('settings','调整阅读和动效','「自动」会按设备选择画质。「轻量」会暂停酒馆场景里的角色动画。「静态」保留立绘和表情静帧。向下滚动还可以调摇杆、切换牌面插画或查看图鉴。',H=>{H.home();DeepseaApp.route('@settings')},[
   mark('#overlay [data-voyage="toggle"]','全屏沉浸与罗盘'),mark('.setting-card:has([data-a="@settheme"])','画面主题'),mark('.setting-card:has([data-a="@settext"])','文字大小'),mark('.setting-card:has([data-a="@setmotion"])','减少动效'),mark('.cast-setting .seg','选择自动、轻量或静态')
  ]),
  page('code-preview','确认本次会补齐什么','在游戏设置或手记里打开作弊码。输入角色名、模式名或「图鉴」后先查看范围。确认后，补齐的成就和图鉴会永久标红。已有记录和实战统计保持原样。',H=>{
   H.home();DeepseaApp.route('@codes');document.querySelector('#code-value').value='风华合韵';document.querySelector('#code-form').requestSubmit()
  },[
   mark('#code-value','输入名称'),mark('#code-result p','查看新增条目'),action('applyCode','确认后永久标红')
  ],{fixed:true,height:840}),
  page('saves','八份航程各自保存','首页点「读取存档」或右上角「我的存档」。开始新牌局前可以切到一个空位，保留原来的进度。',H=>{H.home();DeepseaApp.route('@saves')},[
   mark('.save-summary','当前槽位和保存状态'),mark('.save-grid > :first-child','第一份航程'),mark('#overlay [data-a="@slot"]','切换到另一份存档')
  ],{fixed:true}),
  page('backup','升级、换浏览器之前先备份','滚到存档窗口底部，导出全部航程。换版本后在新页面导入 JSON，核对后再确认。导入会覆盖当前八份航程，建议先保存一份备份。',H=>{H.home();DeepseaApp.route('@saves')},[
   action('export','下载航程备份'),action('import','选择之前导出的 JSON 文件')
  ],{fixed:true,seek:()=>document.querySelector('[data-a="@export"]').scrollIntoView({block:'center'})})
 ]}
];
