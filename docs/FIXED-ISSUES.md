> 本文是旧版开发记录。B2 的验收结果和已知限制请看 [B2 验收报告](../TEST-REPORT.md)。

# 本次升级已修复与已改进问题清单

## 2026-12-20 续升级（当前）

- 加高人物、调整 Claude 远离吧台，按尺寸保持立绘落地；移动提速并提高三档照明。
- 补齐背墙、添加两侧房间/窗框/书架/天花与厅室门、地图。
- 增加主动交互的随机探索事件、去重与存档储备；知识守上限，定心用于首轮盾，筹码用于匹配模式。
- 椅子实际坐姿低机位、面向牌桌、坐姿禁止位移、站起恢复原位置和朝向。
- 增加对局上方存档、角色聚焦式对话舞台、触屏/窄屏/横屏与亮色操作按钮。
- 修复 file:// 禁存储的四槽读空/导出空槽、隐藏无效字段阻止开局、教学定时弹层干扰开局。
- 重写两首指定曲谱，润色全部七席原创剧情，保留原作标注文本。
- 修复原稿乱码文件名，恢复与署名哈希一致的中文路径。
- 当前测试：完整 `npm run test:all`，新增 `qa/adaptive-ui.test.cjs`、`qa/music-narrative.test.cjs`、`qa/world-controls.test.cjs`。当前原生构建在 Android ARM64 成功，不再沿用下方旧版的 Windows 环境阻塞结论。

当前记录以 [测试报告](../TEST-REPORT.md) 和 [边界清单](OPEN-ISSUES.md) 为准。**以下为上一轮 2.0 升级的历史记录。**

版本：对议牌 2.0.0（v2 升级）  
验证见 [TEST-REPORT.md](../TEST-REPORT.md) 与 [USER-JOURNEY-REPORT.md](USER-JOURNEY-REPORT.md)。

## 一、新手路径与信息架构

| 问题 | 原因 | 修改 | 修改后效果与验证 |
| --- | --- | --- | --- |
| 首页入口分散，新玩家不知道先做什么 | 旧首页把玩法、存档、规则书平铺 | `src/expedition.js` 重写 `home()`：主按钮区区分「开始游戏（经典对议）」「选择玩法」「继续游戏（仅在有未完成牌局时出现）」「读取存档」「玩法手册」「游戏设置」；新增 `.menu-dock` 固定入口（读取存档、玩法手册、游戏设置、航海手记）；11 个 `.mode-tile` 仍全部保留 | `qa/journey.test.cjs` 第 1 组；`qa/expedition.test.cjs` 第 1、46 组 |
| 新玩家不知道当前用哪份存档、设置入口在哪 | 状态没有集中展示 | `.home-status` 显示当前槽位、是否可继续、主题、自动保存状态；首页与主菜单都提供 `@settings` | `qa/journey.test.cjs` 第 1 组 |
| 继续游戏入口在无进度时仍出现或指向空档 | `@resume` 无条件渲染 | 仅在 `saved` 有效且未结束时出现；否则保留 `@world` 主按钮 | 第 1、3 组断言新档无 `@resume`、结算后出现 |

## 二、设置分层与显示偏好

| 问题 | 原因 | 修改 | 修改后效果与验证 |
| --- | --- | --- | --- |
| 设置项没有独立入口，显示偏好不可持久化 | 旧设置混在帮助/音频面板 | 新增 `settingsPanel()`（`@settings`）：主题三档（晨汐默认 / 暖灯 / 深夜）、字号（标准/大字）、动效（标准/减弱）、术语提示开关、术语速查表、玩法手册、音频、操作说明；`ui` 键独立保存 `{theme,text,tips,motion}` | `qa/journey.test.cjs` 第 5 组：切主题/字号/动效即时写 `body[data-theme]`、`body.text-lg`、`body.no-motion` 并写入 `whale.councils.v1.ui`；重载后保持 |
| 术语 Tooltip 关闭后重开无效 | `bindTips()` 在 `tips=false` 时提前 return，之后不再绑定监听 | 重写 `bindTips()`：监听始终绑定，处理器内读取 `uiState.tips`；`closeTip()` 每次渲染先清理 | `qa/journey.test.cjs` 第 4 组：关→开无需刷新即生效 |
| 默认主题偏暗，暖灯主题缺失 | 旧首页固定暗色遮罩 | `src/world.js` 新增 `LIGHTING = {bright, warm, night}`；`src/style.css` 新增 `body[data-theme]` 主题层；`applyUi()` 同步 `DeepseaWorld.setLighting()`；`world.css` 保留夜色主题联动 | 第 5 组断言 `LIGHTING.bright.hemi > warm > night`、`key`/`lamp` 同理，`setLighting('bright')===true`；真实 GPU 观感未验证 |

## 三、规则设置分层（`src/duel.js` + `src/expedition.js`）

| 问题 | 原因 | 修改 | 修改后效果与验证 |
| --- | --- | --- | --- |
| 开局设置 8 基础 + 11 扩展 + 9 方针 + 条件字段一次铺开，过于拥挤 | 旧 `opts()` 单层表单 | 拆为 `.rule-pair`（基础/方针下拉 + `#base-desc`/`#policy-desc` 即时说明）、折叠 `details.advanced`、`.preset-row`（纯净入门 / 经典对议 / 热闹夜谈）、11 个 `.rule-card`、`.cond-grid` 条件字段 | `qa/journey.test.cjs` 第 2 组：`[name=base]` 8 项、`[name=policy]` 11 项、`.rule-card` 11 个、`#base-desc`/`#policy-desc` 随选择更新 |
| 未勾选的扩展仍显示无关数值项 | 全部字段始终显示 | 用 `data-cond="return"` / `data-cond="invert"` 与 `syncRules()` 控制显隐；`#extra-summary` 汇总已启用扩展 | 第 2 组：取消 `return` 后目标与 `invert` 隐藏，重新勾选恢复；三预设切换检查勾选、`target` 值与汇总 |
| 难度说明不随选择更新；选择「休闲(0)」时误显示「标准」 | 旧代码用 `+value || 1`，把数字 0 当作 falsy；下拉 `change` 未触发说明刷新 | `#level-desc` 按 0/1/2 文案取值并做范围校验；`diffDesc()` 监听变化；`humans===n` 时隐藏难度 | 第 2 组：三段说明互不相同且含对应关键词；`humans=2` 时 `#level` 隐藏 |
| 潮汐试炼开关出现在不支持的玩法 | 选项对所有模式生成 | `opts()` 仅当 `id==='duel'` 输出 `.trial-toggle`（`name=trial`） | 第 2 组断言 `classic` 无 `[name=trial]`；第 9 组断言 `duel` 勾选后 `cfg.opt.trial==='1'` |

## 四、渐进教学、术语与反馈

| 问题 | 原因 | 修改 | 修改后效果与验证 |
| --- | --- | --- | --- |
| 分步教程只在开局时出现，首次遇到具体机制时没有情境说明 | 只有 `mode:*`/`base:*`/`extra:*`/`policy:*` 教程 | 新增 8 条上下文提示 `CTX_HINTS`：`commit`（红黑均点）、`battle`（伤害/恢复/盾）、`bet`（牌注）、`token`（群席/竞猜）、`blind`（盲扣）、`mirror`（自我重演）、`trial`（试炼恩赐）、`gift`（纪念品）。首次遇到对应阶段在操作区上方显示 `.ctx-hint`，点「知道了」写入 `tutorials['hint:'+key]`；帮助面板提供 `@hintreset` 重置 | `qa/journey.test.cjs` 第 3 组：首次开局显示 `commit` 提示→关闭→帮助里重置→提示重现；第 9 组：试炼阶段显示「守住一幕」提示 |
| 术语（信念、议点、红黑、临时盾、牌注等）没有即时解释 | 只有帮助文本 | `core.js` 提供 `TERMS`、`GLOSSARY`（16 项）与 `term()`；设置页、规则设置标题/描述、牌桌关键标签渲染 `.term`（`data-tip`、`tabindex=0`、`role=button`）；`bindTips()` 支持 hover/focus 显示、点击/触屏固定 `tip-open`、再点/点外/滚动关闭、Enter/Space 切换；帮助内提供「术语速查」 | 第 4 组：悬停显示并移出隐藏、点击固定后 `pointerout` 不关闭、点外关闭、键盘聚焦与 Enter 切换、设置关闭后不弹、重开无需刷新恢复 |
| 操作后缺少变化的即时感知 | 只有整页重绘 | `expedition.js` 包装所有 `MODES[id].act` **与 `bot`**，比较行动前后 `score/hp/chips/power/nextShield/over`，在 `.play` 生成 `.fx-layer` 浮字（议点/信念/筹码/知识/下轮伤害上限/本局结束）；CSS 新增 `fxFloat*`、`.score.hit`、`.shakeScore` 与 `prefers-reduced-motion`、`body.no-motion` 降级 | `qa/journey.test.cjs` 第 3 组（`+1 议点`、`本局结束`）、第 8 组（受击 `-N 信念` 且血条存在）；`qa/expedition.test.cjs` 第 44 组全模式终局 |

本轮顺手修复的两个反馈缺陷：

1. 浮字最初只包裹 `act`，电脑在 `step()` 中结算的议点/知识变化不会产生浮字；现已同时包裹 `bot` 并合并同一批变化。
2. 合并多步浮字时按正序截断会挤掉最新的受击提示；现按最近 6 条保留（`slice(-6)`），受击提示优先保留。

## 五、玩法深度

| 问题 | 修改 | 验证 |
| --- | --- | --- |
| 需要在不破坏核心规则的前提下增加可重复游玩的变体 | 在「针锋相对」新增可选的 **潮汐试炼 · 三幕连战**（`src/duel.js` `trialActive/trialMods/trialBoons/nextTrial`，`opts('duel')` 勾选 `trial`）：每幕随机 1 种潮汐修正（静水/涨潮/暗礁/回礼），每幕最多 4 轮；守住一幕（胜出，或打平且信念 > 0）后从尚未拥有的 5 种恩赐（潮汐护符/鲸油笔记/回音号角/静潮渔网/海盐护盏）里挑 1 项带入下一幕；信念跨幕保留（上限 20），对席与牌库每幕重置；任一幕落败或信念归零即「试炼止步 · 第 N 幕」；第三幕守住即「潮汐试炼 · 三幕通关」；提前结算仍走「试炼提前结算」 | `qa/journey.test.cjs` 第 9 组：开通后 `trial.stage===1`、5 个恩赐按钮、选「回音号角」后进入第 2 幕且信念保留、对席回 20；止步与三幕通关标题均验证；`qa/balance.test.cjs` 统计 360×3 局试炼 |
| 潮汐试炼说明分散 | `TERMS.trial`、`opts('duel')` 说明、新手提示 `trial`、`guidebook.js` 的 `duel.rules` 与 `duel.example`、`docs/GUIDEBOOK.md` 同步为「尚未拥有的五项恩赐里挑一项」 | `qa/expedition.test.cjs` 第 49 组规则书章节检查；`docs/GUIDEBOOK.md` 由 `dist/game.html` 的 `DeepseaGuide` 重新生成 |

## 六、AI 三级难度

| 问题 | 修改 | 验证 |
| --- | --- | --- |
| 三档电脑差异不清晰或依赖数值加成 | `duel.js` `bot(s)` 统一三档：休闲(lv0) 随机选牌/高概率随机行动、标准(lv1) 10 个未知牌样本估算胜率、深思(lv2) 44 个样本 + 更少随机扰动 + 劣势时花 2 知识换牌 + 更积极使用特殊底牌；「终极追问」第 2 幕起、潮汐试炼第 2 幕起电脑自动提升 1 档（上限 lv2）；不修改任何数值加成 | `qa/balance.test.cjs`（见下表）；静态检查 + 20 组隐藏手牌对照（同一随机序列、更换对席手牌后决策状态完全一致） |

实测统计（玩家 0 为固定参考「深思 lv2」，玩家 1 为被测等级；每格 360 局）：

| 模式 | AI lv0 | AI lv1 | AI lv2 |
| --- | --- | --- | --- |
| 经典对议 · 参考玩家胜率（平局率） | 98.6%（1.1%） | 64.4%（11.1%） | 46.1%（10.8%） |
| 经典对议 · 平均轮数 | 15.39 | 15.40 | 15.26 |
| 针锋相对 · 参考玩家胜率 | 98.3% | 64.2% | 47.5% |
| 针锋相对 · 平均轮数 | 3.93 | 5.24 | 6.01 |
| 潮汐试炼 · 参考玩家三幕通关率 | 25.8% | 11.7% | 10.6% |
| 潮汐试炼 · 平均到达幕数 | 2.38 | 1.81 | 1.77 |
| 终极追问 · 参考玩家通关率 | 51.7% | 23.3% | 17.5% |
| 终极追问 · 平均到达幕数 | 2.73 | 2.04 | 1.81 |

说明：潮汐试炼与终极追问从第 2 幕起电脑已升到深思，标准与深思的差异仅体现在首幕，因此两者通关率接近属预期；断言采用带容差的统计范围，而非逐局确定性结果。

## 七、存档与位置

| 问题 | 修改 | 验证 |
| --- | --- | --- |
| 存档管理只显示槽位，不显示进度/时间，不能直接从某槽继续 | 重写 `manage()` 四槽卡片：`.slot-head/.slot-tag/.slot-progress/.slot-meta/.slot-actions`，显示当前槽、空/进行中/已结束、玩法与进度、最近保存时间；新增 `@slotplay`（直接读取任意槽并继续）、`@slotnew`（切槽回首页新建）、`@slotname`（改名）、`@slotclear→@slotdelete`（清空确认） | `qa/journey.test.cjs` 第 6 组：两槽有进度时 4 张卡、当前槽/空闲摘要、进度与最近保存时间、`@slotplay 1` 直接进入正确玩法的牌桌、`@slotnew`/`@slot` 切换；`qa/expedition.test.cjs` 第 46 组保留改名转义、无效槽拒绝与清空 |
| 离桌/刷新/重载后玩家回到出生点 | `profile.spots` 按场景记录 `{x,z,yaw}`；`enterWorld()` 恢复目标场景坐标或沿用当前场景坐标；`@leave` 回到牌桌所在场景；`@room` 才显式重置；`World.enter(...,{position})` 把保存坐标交给 3D 场景（无 WebGL 兼容模式同样维护） | 第 7 组：离桌回原厅、`emit` 移动后跨场景往返各自恢复、`@room hall` 回起点 |
| 保存位置可能丢失或写入过频 | `onMove` 采用 1.5 秒节流写 `deepsea.v2`；`pagehide` 与 `visibilitychange(hidden)` 调用 `storeGame()` 立即落盘 | 第 7 组：移动后 1.5 秒内只更新内存（持久化仍为旧坐标），派发 `pagehide` 后重载读到新坐标；等待 1.6 秒后再移动自动落盘 |
| 旧版存档兼容 | 继续使用 `whale.councils.v1.` 前缀、`deepsea.v2`、`slot.0..3`、旧 `save` 一次性迁移；加载时为缺少 `spots` 的档案补 `{}`；导入损坏校验规则不变 | `qa/expedition.test.cjs` 第 46、47、52 组；`qa/saves.test.cjs` 132 局 / 8,654 份快照 |

## 八、三维穿模、照明与剧情文案

| 问题 | 修改 | 验证与限制 |
| --- | --- | --- |
| 3D 桌面场景偏暗，缺主题照明 | `world.js` 新增 `LIGHTING` 三主题、四灯与背景/雾/曝光联动、`setLighting(name)` 与 `theme` 只读属性；`init` 按 `uiState` 应用主题 | `qa/journey.test.cjs` 第 5 组验证灯光参数关系与切换；`qa/world.test.cjs` 全 12 场景几何通过。**未在真实 GPU 上目视/帧率验证** |
| 角色与座椅/桌子穿模 | 座椅加入 `collisions`（`{chair:true}`）；`hit()` 增加角色圆形阻挡；入座时按桌型避让角色位置（长桌/圆桌/其他 z 偏移）；越界/撞物回退出生点 | `qa/world.test.cjs` 通过碰撞与几何检查；肉眼穿模检查未做 |
| 剧情文案较干、物品/结局描述单薄 | `src/narrative.js` 润色 45 处非原作文本（7 位角色部分问候、节点正文与选项、13 件物品描述、8 个结局正文）；**21 条带 `〔原作《对议牌》4.5〕` 标记的台词逐字未动**，图结构与键名不变 | 临时校验确认角色/物品/结局/曲目数量不变；`qa/expedition.test.cjs` 第 48 组全部人物节点可达、13 物品、8 结局条件判定 |

## 九、移动端与可访问性

| 问题 | 修改 | 验证与限制 |
| --- | --- | --- |
| 触控目标过小、窄屏布局挤压 | `style.css` 新增 `@media(pointer:coarse)`（`.btn`、`.slot-actions .btn`、`.seg .btn`、`.menu-dock .dock-btn` 等 `min-height:44px`；`.term` 触控 `touch-action:manipulation`；扑克牌/术语点按固定）；新增 1000px、760px、440px 断点；`world.css` 新增 760px/440px 世界工具条、牌桌与对话布局压缩；支持 `prefers-reduced-motion` 与 `body.no-motion` | `qa/journey.test.cjs` 第 10 组静态检查 CSS 规则已内联；`qa/expedition.test.cjs` 视口存在。**未在真机/触屏浏览器验证手感、横竖屏与安全区** |

## 十、构建与交付工具

| 问题 | 修改 | 效果 |
| --- | --- | --- |
| `tools/package-native.py` 写 `native-build-report.json` 与发行 `SHA256SUMS.txt`、读取旧报告时未指定编码，在 Windows 中文环境写成 GBK | 明确 `encoding='utf-8'` 读写；将现有构建报告转存为 UTF-8，内容与哈希未变；`windows_launch_test` 改为如实的 `not performed by packaging script` | 报告可由 UTF-8 环境（含源码包校验、跨平台工具）正确读取中文 EXE 名 `councils-2.0.0-windows-x64/对议牌.exe`；Windows 便携包仍为同一哈希产物 |
| 文档与成品不同步（潮汐试炼「三选一」旧文案、旧测试命令、接口缺新路由与存档字段） | 重新生成 `docs/GUIDEBOOK.md`（40 节）；更新 `README.md`、`RULES-MAP.md`、`API.md`、`TEST-REPORT.md`，新增 `docs/USER-JOURNEY-REPORT.md`、`FIXED-ISSUES.md`、`OPEN-ISSUES.md`；`package.json` 增加 `test:journey`、`test:balance`、`test:all` | 源码包与文档一致；未改动任何游戏运行时逻辑（`dist/game.html` 哈希保持 `3d1ecb69…aad`） |

## 十一、规则书与文档

- `src/guidebook.js`：`duel.rules` / `duel.example` 纳入潮汐试炼说明；`world.rules` / `world.example` 纳入位置保持与主题说明；12 模式与 28 项特殊规则的键、结构不变。
- `docs/GUIDEBOOK.md` 由 `dist/game.html` 中 `DeepseaGuide` 数据重新生成（12 模式 + 8 基础 + 11 扩展 + 9 方针，共 40 节）。
- `qa/journey.test.cjs`（10 组）、`qa/balance.test.cjs`（360 局/档 × 4 模式 × 3 档 + 隐藏手牌对照）为本次新增回归；`package.json` 增加对应脚本。
