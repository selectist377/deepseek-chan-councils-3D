# 对议牌 · 署名与依赖

三维围桌版沿用本项目七位角色的透明立绘和动作。`src/moods.js` 用同一组原始帧和新绘的图形现场合成 136 段表情动画。玩家「user」鲸帽小水手、弧形牌桌、座椅、扑克牌几何体、道具、酒杯与棋盘由项目代码绘制或建模。AI 音乐《圣诞轻响》禁止商用。原作者允许自由借鉴和直接使用玩法，这项许可仅适用于玩法。

鲸灯酒馆 B2 立绘版基于 [selectist377/councils-deepseek](https://github.com/selectist377/councils-deepseek/tree/67484d2470d51821dd99eccf419c74aed70ba400) 的本地 B、B+ 版继续修改。沿用项目原有七张角色立绘、鲸鱼标识与原作署名。保留代码生成的酒馆和四台小游戏机。本次重拍图示手册，润色分支对白与结局，重新制作六首配乐。离线 HTML 不请求外部素材。以下原生平台说明仅作为上游记录保留，B2 只交付网页版本。

本次已从上面的 67484d2 提交逐字节核对八张 PNG。旧工具曾记录另一份 DeepSeek 图片的摘要，本次已将验证基准更新到该提交。以下保留上游 2.0 的来源说明。

「漫游集」的漫画人物取自上述动图的单帧，由 `tools/make-comics.cjs` 导出到 `characters/comics/`。分镜、台词、背景和道具为本项目新作。台词借用常见网络说法，与相应公司及产品无关。

## 原项目与人物

原项目为 selectist377 维护的《对议牌 · 蓝色大肥鱼版本 / Councils (deepseek-chan edition)》：[项目页面](https://selectist377.github.io/deepseek-chan-councils/)、[源码仓库](https://github.com/selectist377/deepseek-chan-councils)。素材引用提交为 `50cf843f30c95ef9917994962fcbdada0b214ba0`。原说明保留在 [原项目说明](input/original-README.md)，基础规则保留在 [基础规则](input/base-rules.txt)。

[人物目录](characters/) 中 DeepSeek、ChatGPT、Claude、Gemini、Qwen、Zhipu、Grok 七席 PNG 与鲸鱼标志原样保留，没有替换绘画、重绘或重新压缩。游戏里的「原画」使用 `characters/art/` 中由这些 PNG 压出的同尺寸 WebP，以减小体积。

另存于 `characters/motion/` 的缩略图、压缩贴图和动画是本版衍生素材。以原画为参考，在本地用 Qwen-Image 2.1 制作猜牌和笑眼差分，用 MiniMax-H3 FL2VA 生成过渡和全身待机，导出为透明 WebP 和 AVIF。未使用其他游戏的角色或动画文件。

本版剧情中的 21 条原作台词逐句保留，标记为 `〔原作《对议牌》4.5〕`；其他问候、人物对话、物品和结局为本版新增的衍生内容，不作为原作设定声称。人物、标志、名称、原作文本及规则仍属于各自原权利人。本包不额外授予原素材的商业授权。

## 作者声明与音乐说明

本作玩法由作者原创，允许他人自由借鉴、直接使用。该声明只针对玩法。音乐、立绘、文案、程序与第三方依赖不在该声明范围内。

作者提供的《圣诞轻响》《星冕》《月下追击》《谐谑曲》《追忆》《逻辑的重量》六首均为 **AI 生成音乐，禁止商用**。游戏为减小体积改用 80 kbps 的 M4A 版本，作者提供的 MP3 保存在提交 `e7c618a` 的 `src/audio/`。曲名按作者确认的写法统一显示，使用限制写在文件标签里。网页按需载入，离线版由内嵌音频播放。

[宣传片](media/shengdan.mp4) 全曲使用《圣诞轻响》，包括原立绘、酒馆取景、实机示例牌局和动画。开场、结语及邀请函据作者提供的文案制作。宣传片中出现的玩法授权不包含配乐。

## 用户提供的规则

「倾心夜」的两副扑克牌、情感海、互问、暗扣和特殊算分依据此次提供的玩法规则。新增界面、题库、蔷薇夜阁装饰及自动化测试均随代码发布。玩法中的可选约定列于 [规则映射](RULES-MAP.md)。

《未完成规则.zip》原 ZIP 为 22,041 字节，SHA256 为 `b2232f09c494f619d9fcb8f7460cb2ce259d6433598fb7ed20f64b6be580b71b`。25 份文本、20 个去重主题完整整理在 [原稿合集](input/notes.md)，保留文件名与重复版本，并内置游戏手册。

另行提供的《特殊模式——荒宴记.txt》为 1,105 字节，SHA256 为 `b0887b53a35bd67d7723daeeb1b82fb30b434523bd18951d9461fc027a789270`，原字节保留在 [荒宴记原稿](input/荒宴记原稿.txt)。实现包含朝外盲手、同时换牌、混洗盲扣、秘密调整与原稿胜负规则；执行时序与边界约定见 [规则映射](RULES-MAP.md)。规则文本的权利不因电子化而转移。

## 本版代码、场景与音乐

本版独立编写对局状态机、电脑决策、终极追问三幕、同机交接、八槽存档、剧情收藏、教程、UI 与原生启动器。十五间厅室由 [世界代码](src/world.js) 构建地面、墙体、吧台、家具、瓶杯、烛光、窗外鲸影与粒子；七席原图作为透明平面。背景无外部贴图，牌面由 HTML/CSS 生成。[SVG 背景](src/harbor.svg) 为代码生成的兼容背景。

红青双牌与金色交点的应用图标由 [图标生成程序](tools/draw-icon.py) 以几何代码原创生成，SVG、PNG、ICO 与 Android 矢量输出均随源码提供。它只用于本版应用入口和窗口，原鲸鱼标志与人物 PNG 保持原字节。

六首乐曲的编配与合成见 [本地制谱程序](tools/score.py)，游戏通过 [音乐引擎](src/music.js) 播放内置 Ogg 音频。曲名与兼容播放的音符数据保存在 [故事与曲目](src/narrative.js)。[导出程序](tools/render-music.py) 可把六首曲子转为 WAV。以上制谱和 WAV 导出说明只适用于原有六首酒馆原声。

用户提出以《酒鬼女神的酒诡》与《骗子酒馆》作为酒馆氛围、未知饮品和面对面纸片牌局的体验参考。本版没有使用这两款作品的专有美术、角色、录音、文案或代码。

## 第三方依赖

| 依赖 | 用途 | 版本与许可证 |
| --- | --- | --- |
| [MQTT.js](https://github.com/mqttjs/MQTT.js) | 临时房与旧邀请按需加载，连接 [EMQX](https://www.emqx.com/zh/mqtt/public-mqtt5-broker) 和 [Eclipse Mosquitto](https://test.mosquitto.org/) 公共测试中转。云房独立运行 | 5.18.0，MIT，[随附许可证](vendor/mqtt-LICENSE.md) |
| Three.js | 随成品内置的 WebGL 三维引擎 | 0.160.1，MIT；[随附许可证](vendor/three-LICENSE.txt) |
| Electron | Windows x64 便携版运行时 | 45.8.1，MIT 及 Chromium 等依赖；原始 LICENSE 与 LICENSES.chromium.html 保留在 Windows 包内 |
| Android SDK / WebView | APK 构建 API 与设备提供的运行组件 | 依固定工具链构建；系统 WebView 由设备提供 |
| jsdom | DOM 自动化测试 | 24.1.3，MIT；测试依赖不内嵌游戏 |
| Node.js / Python | 构建、测试与音乐导出 | 主体游戏使用浏览器运行；构建工具链详见 [原生说明](native/README.md) |

原生工具链清单固定下载地址与 SHA256。源码包不带下载缓存、开发签名私钥、node_modules 或第三方软件包缓存。Windows 运行时按官方发行物随便携包交付其许可证。
