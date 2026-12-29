# 鲸灯酒馆 B2 本地接口

## 沉浸操作与收集状态

- `InnCompass.enter()` 请求全屏，浏览器拒绝时保留窗口内操作。`InnCompass.open()` 只在当前页面可操作时打开轮盘。`InnCompass.leave()` 结束沉浸，仅退出本功能取得的全屏。`InnCompass.active` 表示沉浸操作是否启用。
- 轮盘在执行前重新检查当前页面和按钮状态。它复用本地或联机桌的操作入口，不读取其他席位的牌。遮牌、交接或弹出确认框会关闭轮盘。
- `CourtArt.enabled(card)` 会考虑当前牌属于 A 还是花牌。`CourtArt.aces` 和 `CourtArt.on` 是各自的开关。`inn-card-art` 通知 3D 牌面同步刷新。牌值、裁定和房间协议保持原样。
- `progress.assisted` 和各航程的 `assisted` 数组记录作弊码来源。旧档缺少这些字段时按空集处理。补齐图鉴不会修改胜率、等级或经验。柜藏领取沿用每份航程的 `seenEvents`，分厅室与柜子种类去重。

沿用上游全局对象，以下调用用于本地调试。可在进入酒馆后使用。

## 月宫和自选阵容

- `make('apparition', {n:2, humans:1, rounds:12, level:1, cast:7, opt:{}})` 创建镜中异象牌局。`select` 选牌，`role` 指定角色牌，`pose` 传 `flat` 或 `tilt`。两席锁定后展示结果，`next` 进入下一轮。
- `adapt` 是组桌入口。传给 `make` 的仍是选定玩法 ID。例如 `make('harmony',{n:6,humans:1,cast:7,adapt:true,lineup:[7,7,8,7,8],opt:{}})`。`lineup` 只列电脑席，长度等于总席数减真人数。第一位电脑等于 `cast`。7 为 Kimi，8 为 MiniMax，界面由 `canChoose` 限制可用角色。
- `opt.shift` 与 `opt.declare` 取字符串 `'1'` 启用。`validAdapt` 检查组桌选项，普通玩法仍允许多项扩展。席位身份使用座号，不能用重复的角色名做键。
- 新版裁定逻辑同时用于临时房与 `npm run build:service` 的构建产物。部署房间服务独立于网页发布。`npm run test:room:local` 使用本机 SQLite 与双浏览器测试。
- `progress.visitors` 只保存已结识的来客 ID。读取旧档时默认空列表，导入航程备份时合并已解锁的来客。

## 新增模块

- `InnClock` 换算挂钟的时刻、角度与画面主题，`DeepseaWorld.setClock(分钟, 昼夜)` 更新大厅里的指针。
- `InnPiano.mount(root, voice)` 接管琴键，`voice(频率)` 负责发声。`InnComics.books` 是漫游集脚本。
- `DeepseaMusic` 增加 `seek(秒)`、`pause()`、`addLocal(files)`、`removeLocal(id)` 和 `library`。
- `HarmonyTalk.answer(输入, 文字, 往来)` 生成合韵私信回复，输入只含该席自己和公开的信息。
- `InnBrain` 是可选的 API 接入。`play(s, finish)` 在轮到电脑席时接管推进，返回假表示仍用同步的 `bot`。出牌先在牌局副本上逐键核对，每一键都须出现在该席当时的 `view` 里。新玩法只要遵守 `view` 不泄露别席手牌的约定，就能直接使用。
- `RoundTable.speak(席位, 文字)`、`mood(席位, 表情)`、`toss(席位, 目标, 道具)` 让角色在 3D 牌桌上表演，没有 3D 牌桌时返回 `false`。

## 围桌画面

- 入口 `?view=3d#open-salon` 或开局面板内的「3D 对战」。`RoundTable.state` 为当前画布的诊断快照，包含厅室、席位数、取景、可见手牌数量、动图缓存、特写帧图大小和渲染统计。没有 3D 桌面时返回 `null`。
- `RoundScene.layout(seats, viewer)` 排列席位，`viewer=-1` 表示观战。`RoundTable` 从已允许显示的界面读取牌面、选中状态、杯子和棋格，代理点击原按钮。暗牌和牌背使用同一张不含点数的纹理。动画不调用规则的随机数接口。
- 玩家与观战链接可附加 `.rt-<厅室 ID>`。ID 只取 `DeepseaWorld.SCENES` 已有的键。移除布景后仍须完整通过原有邀请校验，观众链接不附带玩家密钥。设备上的 `prefer3d` 只影响本机恢复。房间协议与裁判无须升级。
- `RoundSocial.message` 把三类动作转换为可读的预设短句，`decode` 核验发送者席位、对象和完整短句。只处理玩家的新消息，观战者发同样文字不会触发动效。其他客户端可按普通聊天展示。

```js
DeepseaWorld.goZone('west') // 可用 main、west、east
DeepseaWorld.visit('cat') // 也接受当前厅室内的角色 ID 或 music、bar、fire、glass、light
DeepseaWorld.interact() // 触发当前 E 提示
DeepseaApp.route('@setup', 'heart') // 倾心夜开局页
DeepseaApp.route('@help', 'mode:heart') // 规则和四张图解
DeepseaApp.route('@manual') // 打开图示手册
DeepseaApp.route('@manual', 'rules') // 规则图解目录
DeepseaWorld.setQuality(true) // 临时切换流畅优先，菜单切换可写入存档
DeepseaMusic.play(0) // 曲目 0 至 5，首次播放需要用户手势
DeepseaApp.route('@playBook') // 显示游玩簿
DeepseaApp.route('@mini', 'tea') // 可用 pairs、darts、tea、lamps
DeepseaApp.state.profile.arcade // 各小游戏的 count 和 best，旧档可缺省
```

`profile.flame` 记录壁炉状态，`profile.economy` 记录是否优先流畅，保留旧档 `profile.usePaper` 字段的兼容读取，始终显示立绘，`profile.letters` 记录已读到的信。小游戏中的临时状态只在面板内保留。模式场景、角色和小游戏由本地 JS 实现，暂无服务器接口。

---

# 对议牌 · 游戏模块接口

各源文件依次拼进一个 HTML 同一经典 script，严格模式。每文件包 `(()=>{ ... })();`，不要 import，无外链，无依赖。用 `MODES.id = { ... }` 注册。游戏内中文、贴合用户规则，补充细则写入 help。

```js
MODES.id = {
  title:'中文名', tagline:'一句有吸引力的 14–25 字玩法', min:2,max:2, seats:2, // 玩家总数范围与默认值，含电脑
  rounds:12, // 默认轮数 (开局面板提供轮数 1–99 和人数选择，rounds:0 表示不按轮数，无输入控件)
  help:'<h3>...</h3><p>...</p>', // 分段具体说明玩法与补充约定
  options:'<label>...<input name="topic" maxlength="60"></label>', // 可选 HTML，FormData 放 s.cfg.opt.xxx，均字符串
  init(s){s.r=1; s.turn=0; s.phase='pick'; ...},
  view(s){return `...`}, // 每次动作后由外壳渲染
  act(s,a,v){...}, // a、v 字符串，由 btn 传入，按需访问 document.getElementById('...').value 读取输入
  bot(s){...}, // 每次入口自动循环调用，执行 s.turn 的一步，须使状态推进，可复用 act
  tick(s){...} // 可选，返回 true 外壳会自动刷新，每秒调用，用于倒计时，平时自行改 textContent 防止输入丢失
};
```

- s 为单局可 JSON 序列化状态，初始 `{id,cfg:{n:总人数,humans:前N名为人类且至少1,rounds:数字,level:0|1|2,opt:{}},r:1,turn:0,phase:'',log:[]}`。外壳顶部自带模式名、当前轮、帮助、日志、菜单。模式负责自己所有分数、场面和动作 UI，可设 `s.speech='...'` 供对席人物气泡（不含关键信息，手机上可省略）。`s.turn=-1` 公开回合（例如结算），`0 ... n-1` 私密操作者。若 `s.turn>=s.cfg.humans`，外壳会同步调用 bot(s) 直至真人或 -1，每次最多 200 步。多真人时外壳自动做交接遮罩。真人选择后进入公共结算一定设 -1。不能用闭包保存对局状态。
- `cfg.level` 为 0 休闲 / 1 标准 / 2 深思。`MODES[...].bot(s)` 三档只改变决策方式，不修改 `cfg`、`hp` 或对方数值；不得读取隐藏手牌 `s.h[o]`。`duel`/`night` 的电脑按 `lv=clamp(cfg.level + (night?min(1,night-1):0) + (trial?min(1,trial.stage-1):0), 0, 2)` 逐幕提高策略档位。
- `finish(s,headline,detail='')` 设置结束状态 `s.over={headline,detail}`、turn=-1，两参数为纯文字。外壳显示结算和再来一局，同时保留最后的 view(s)，模块自己用 `s.over` 隐藏操作。 `note(s,text)` 将纯文字存公共日志（不要给未公开的消息）。`say(text)` 短暂提示。`sound('pick'|'flip'|'win'|'lose'|'glass')`。`who(s,i)` 返回无 HTML 的称呼（你、2 号席、AI名）。
- `deck()` 新建已洗牌的 54 张标准牌，数组元素为整数 0~53，0~12红桃，13~25方块，26~38黑桃，39~51梅花，52大王，53小王。`suit(c)` 返回 '♥' '♦' '♠' '♣' '王'（两王），`red(c)` 布尔，`val(c)` A=1 J=11 Q=12 K=13 王=0，`face(c)` 如 '♥Q' '大王'，`rank(c)` 如 'Q' '大王'。 `judge(cards,flip=true)` 返回 `{r,b,nr,nb,sr,sb,j,w,rev}` r,b 红黑向上取整均点（无色记 0），nr,nb 各色张数，sr,sb 各色总点，j 王牌数，w 0红胜1黑胜-1平（单一颜色优先，flip 时奇数王反转），rev 是否反转。`judged(j)` 返回标准结算条 HTML。`shuffle(arr)` 就地洗牌并返回数组，`rnd(n)` [0,n) 随机整数，`pick(arr)` 随机元素，`esc(str)` HTML 转义。
- `btn(label,action,value='',className='',disabled=false)` 返回 button HTML，label 为 HTML（自行转义用户输入），className 默认次按钮，`primary` 亮黄色，`on` 青色选中，`danger` 粉色，`small` 小。`pc(c,action='',value='',selected=false,small=false)` 返回扑克牌 HTML（c=null 牌背，无 action 为静态）。`cards(arr)` 静态牌列 HTML。通用 CSS 类 `panel` 玻璃卡片，`row` flex 可换行居中，`stack` 垂直间距，`hand` 手牌列，`muted` 次要，`hint` 提示文字，`red` 珊瑚红字，`black` 青字，`gold` 黄字，`scores` 自适应格、`score` 分数格，`score on` 当前。主区域宽度上限约 940px，中对齐，手机内宽最窄 296px，深蓝底暖白字。表单元素 input, select, textarea 全局适配暗色。自定义 CSS 写到自己文件 `addCSS('...')`，类名加模块前缀。用 `btn` 或 `data-a="..." data-v="..."` 触发，action 避免以 @ 开头（保留外壳）。
- 测试 `node testkit.js id1 id2 ...` 自动逐模式开多局、用 bot(s) 驱动所有席位直到公开阶段（此时调用 `act(s,'next','')`），请各模式支持公开回合 next，单人也实现 bot。多操作分支自测可另写 `qa/id.test.cjs`，`const {MODES,make,...}=require('../testkit.js'); const s=make(id,{rounds:4,opt:{}});`。引擎和存档测试不依赖图形环境。
- 潮汐试炼：`s.id==='duel' && !!s.cfg.opt.trial && !!s.trial` 时生效。`s.trial={stage:1|2|3, boons:[...], mod:0..3, rounds:4, lastMod}`；恩赐键为 `tide/lamp/shell/net/glass`，修正键 0–3 为静水/涨潮/暗礁/回礼。`phase==='trial'` 为幕间五选一恩赐（只列尚未拥有的），`boon` 动作后进入下一幕；第 3 幕守住即 `finish('潮汐试炼 · 三幕通关')`，中途落败由 `over` 的 `headline` 区分。浮字不写入 `game`，由外壳在 `act`/`bot` 前后比较分数、`hp`、`chips`、`power`、`nextShield`、`over` 生成。

## 2.0 探索与升级接口

`window.DeepseaWorld` 提供 `init({art,onScene,onMove,onNear,onInteract,onStatus})`、`enter(sceneId,{view:'walk'|'table',host,position:{x,z,yaw}})`、`move(x,y)`、`interact()`、`setBlocked(boolean)`、`setLighting('bright'|'warm'|'night')`、`dispose()`；只读 `position`、`supported`、`theme` 与 `SCENES`。`setLighting` 同步三套灯光、雾与背景，传非法主题返回 `false`。行走与加速分别是 4.6 / 6.8 单位每秒，`ShiftLeft`/`ShiftRight` 均可加速。WebGL 上下文丢失时暂停渲染并通过 `onStatus('lost')` 通知，恢复后发 `onStatus('ready')` 继续原牌局（不自动刷新页面）；WebGL 初始化失败则返回兼容模式，所有菜单和牌桌仍由 DOM 绘制；`_test` 仅供 CPU 场景构建、碰撞与几何检查。

`window.DeepseaContent` 含 `characters`、`items`、`endings`、`tracks`。人物节点为 `{text,choices:[{label,next,grant?,flag?}]}`，next 为节点名或 close；物品与标记累积去重。结局的 requires 数组按 AND 判定，满足条件即加入航程。所有故事数据为纯文字，渲染前转义。来源说明统一保存在素材署名页。

`window.DeepseaGuide` 含 `modes`（world 与十一玩法）、`specials`（base:* / extra:* / policy:*），章节含 title、intro、steps、rules、example。`window.DeepseaMusic` 使用内置 Ogg 和 Web Audio 循环播放，解码受限时回退到简化合成。重复点选同一首不会重播。

`window.DeepseaApp` 提供 `route(action,value)`、`enterWorld(sceneId,reset)`、`exportSaves()`、`importSaves(file)` 与只读 `state/content/guide`。`state` 返回副本：`{screen, location, slot, profile, worldStatus, tutorial, ui, pendingHints}`。

- `screen`：当前外壳屏幕（`home/play/world` 等）；`location`：当前玩法/厅室键；`slot`：当前存档 0–3。
- `profile`：当前航程档案，包含 `name/items/flags/endings/tutorials/relationships/world/spots/visited/updated`。`world` 为当前场景坐标 `{scene,x,z,yaw}`；`spots` 为按场景键记录的最近坐标，缺少时自动补 `{}`。教学进度中 `hint:<key>` 记录已关闭的情境提示。
- `ui`：`{theme:'bright'|'warm'|'night', text:'md'|'lg', tips:boolean, motionForce:boolean}`，由 `body[data-theme]`、`.text-lg`、`.no-motion` 与 `DeepseaWorld.setLighting` 同步。
- `pendingHints`：8 个尚未关闭的情境提示键（`commit/battle/bet/token/blind/mirror/trial/gift`）。

外壳路由（`route(action,value)`，按钮 `data-a`）：

| 路由 | 作用 |
| --- | --- |
| `@home`/`@modes`/`@resume`/`@world`/`@leave`/`@room`/`@rooms` | 返回首页、模式选择、继续存档、进入世界、离桌回场景、走厅室门重置起点、厅室列表 |
| `@setup`/`@preset` | 打开玩法设置、套用规则预设（`pure` 纯净入门 / `classic` 经典对议 / `rich` 热闹夜谈）；提交 `#config` 表单即开始牌局 |
| `@settings`/`@settheme`/`@settext`/`@settip`/`@setmotion`/`@glossary` | 设置面板与主题、字号、术语提示、动效、术语速查 |
| `@hintclose`/`@hintreset`/`@tutorial`/`@tournext`/`@tourskip` | 关闭当前情境提示（写入 `tutorials['hint:'+key]`）、在帮助中重置提示、重看模式教程与分步前进/跳过 |
| `@saves`/`@slot`/`@slotplay`/`@slotnew`/`@slotname`/`@slotrename`/`@slotclear`/`@slotdelete` | 存档管理：切换当前槽、直接读取并继续某槽、切到该槽回首页新建、改名、清空确认 |
| `@export`/`@import`/`@importconfirm` | 导出全部航程 JSON、选择/确认导入备份 |
| `@journal`/`@ending`/`@talk`/`@reply`/`@interact` | 航海手记、结局、人物对话与场景交互 |
| `@gallery` / `@pose` | 打开议席立绘册，切换 `idle`、`guess`、`smile`、`original` |
| `@portraitMode` | 角色动画偏好 `auto`、`lite`、`still`，存放在本机 UI 设置中 |
| `@music`/`@track`/`@stopmusic` | 酒馆留声机与曲目 |

本地键前缀仍为 `whale.councils.v1.`：`deepsea.v2` 存 2.0 元信息与四份航程档案（含 `spots`），牌局在 `slot.0`…`slot.3`，`ui` 单独保存显示偏好（不随航程导入导出）。旧 `save` 键只迁移一次。位置移动写入 `profile.world`/`profile.spots`，经 1.5 秒节流落盘；`pagehide` 与 `visibilitychange(hidden)` 立即持久化。JSON 备份 `type=deepsea-councils-save`、`version=2`，包含四份档案与当前槽位；导入检查完整牌局、数值、牌号与渲染兼容性后，等待覆盖确认。

`downloadText(name,text,mime)` 在普通浏览器使用 Blob 下载，在 Android 启动器中以 UTF-8 base64 调用 `window.DeepseaFiles.saveExport`，系统文件面板负责选择保存路径。原生接口只接收备份 JSON 与反思手记两个固定文件名。

## 好友房与本地偏好

`#open-classic` 等 `#open-模式编号` 链接打开指定设置页，`#court` 展示 Grok 双王牌。本地偏好 `councils.pad.1` 保存归一化摇杆位置和直径，`councils.faces.1` 保存牌面样式。剧情阅读位置跟随航程档案的 `storyBookmarks`。

云房倾心夜保留第 2 版邀请。其余模式使用第 3 版，玩家邀请包含模式、房号和随机入座密钥，观战链接只含模式和房号。地址栏的 `#table=` 依赖本机席位凭据。分享时请用房间内的按钮。两种房间都在 `rooms/authority.js` 校验身份，`rooms/modes.js` 负责规则、回合和各席投影。`src/room-view.js` 只接受允许的标签和对局操作。

临时房使用 `?room=4` 加版本 4 的邀请片段。`#heart=4` 和 `#play=4` 包含房主公钥、随机房号和入座密钥。`#watch=4` 只带玩法、随机房号和房主公钥。浏览器用 `#table=` 恢复本席，不将房主私钥或席位凭据写进分享地址。云房凭据与临时房凭据不互换。

网页构建器从 `tools/build-rooms.cjs` 取出云房同源的规则和鉴权逻辑，只有临时房主启动本地裁定。房主原浏览器在房间记录中保存完整快照，最长两小时，结束后清理。访客不持有整桌数据。临时房的公平性依赖房主设备。

临时房按需加载本地 MQTT.js。房主监听两条 WSS 公共测试线路，访客优先尝试一条，超时再选另一条。主题只带房间摘要和来宾公钥。浏览器使用 Web Crypto 的 P-256 ECDH 与 AES-GCM，按来宾独立加密，用随机挑战和序号识别重连及重复请求。所有发布均禁用保留消息，退出或主动暂离时等候中转回执。房主本机随牌桌保存近期来宾的回信地址，便于刷新后立刻发出离场通知。恢复后重新验证请求，不复用旧连接的身份验证状态。公共中转可观察连接和流量，不能保证可用性。

`src/social.js` 为本机和好友房提供聊天面板，`src/voices.js` 定义九位角色的接话和表情。聊天只同步文字或表情编号。私密问答、手记和牌面不作为接话输入。`npm run test:service` 检查入座、观战、重连、并发、房间边界和各模式结算。

## 风华合韵

`#open-harmony` 打开设置，加上 `?view=3d` 可直接选中 3D。`#hall-harmony` 和 `#guide-harmony` 分别直达合韵乐馆与图示手册。

- `make('harmony', { n: 6, humans: 1, rounds: 6, opt: { minutes: '10', revealEvery: '3', variation: '0' } })`。总席数限 4、6、8、10、12。联机至少两位真人。限时可设 10、15、20 或 off，公布间隔 0 到 99，变奏索引 0 到 2，选项值为字符串。
- `counsel → ballot（多人提案时） → commit → result / done`。本机沿用遮罩交接，房间支持全席同时提交。服务端按席位和阶段核对动作序号，迟到的重复提交不会覆盖新选择。多席玩家全部确认后才翻篇。
- `MODES.harmony.viewFor(s, seat, true)` 产生席位画面。观众传 -1。只在终局公开全部身份。消息的 `to` 是从零开始的席位编号，缺省为公聊。响应中的 `mail` 只含与该席有关的消息，整局最多保留全桌最近 72 条私信。观众无此字段。
- 本局最终胜席保存在 `winningSeats`。全员不扣次数是 `emptyCount`。旧的 `world-tour` 与 `allmodes` 键保持不变，按实际厅室列表与玩法列表取交集，不统计重复或已移除的项。

## 倾心夜

`MODES.heart` 的 `rounds` 为 0 时以手牌耗尽为结束条件。双人界面默认 `humans=2`。`opt.sea` 取 `open` 或 `hidden`，后者在每席选牌结束时混洗。`opt.returned` 的 `keep` 表示换入海里的牌保留到终局，`free` 表示可以再次选取。

`look → meet → exchange → commit → result/done` 分别对应私下看牌、共同问答、红黑换牌、双方暗扣和公开结算。问答和每轮亮牌以 `next` 离开。两张同牌面通过各自位置区分，海牌、手牌与扣牌选择都按数组下标传递。`MODES.heart.settle(cards)` 返回交换前后的均点、是否只有一种颜色及得分方。`w` 为 0 红、1 黑、−1 同点。
