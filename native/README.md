# 对议牌 2.0.0 原生离线发行工程

游戏源文件是项目根目录生成的 `dist/game.html`。Android APK 把它放进 `assets/game.html`；Windows 便携版把它放进 Electron 的 `resources/app.asar`。两者使用稳定的 `https://appassets.androidplatform.net/assets/game.html` 地址，由应用内部直接返回 HTML 字节，不访问服务器。游戏中的 Three.js、图片和声音数据必须全部内嵌。

## 已实现的运行能力

- Android：原生 Java Activity + 系统 WebView，JavaScript、DOM storage、WebGL 硬件加速、多点触摸、WebAudio、沉浸全屏、旋转适配。返回键/Esc 弹出退出确认，切后台暂停 WebView 和计时器。包名 `org.councils.deepsea`，版本 `2.0.0` / `20000`，显示名“对议牌”，最低 Android 8.0/API 26，target API 35。
- Windows：官方 Electron **v45.8.1 win32 x64** 完整运行时，真实 AMD64 PE 启动器，`app.asar` 内含启动代码和 HTML；完整解压后双击“对议牌.exe”即可运行。面向 Windows 10/11 x64，无需安装 Node.js/npm。F11 切换全屏、Esc 离开全屏、Alt+F4 退出，支持鼠标与触屏。
- 两个平台保留浏览器原生触摸和输入能力，禁外部导航和新窗口。Android 不申请 INTERNET 或存储权限，禁用 `file://` 与任意 `content://` 导航；JSON 导入由 `ACTION_OPEN_DOCUMENT` 系统文件选择器处理。Windows 关闭渲染进程 Node 集成、打开 sandbox 与 context isolation。应用内 HTTPS 拦截服务 HTML；data/blob 资源本地可用，外部网络请求被阻止。
- Android 仅向完成加载的离线游戏主页面提供 `window.DeepseaFiles.saveExport(name,base64)`。参数是 UTF-8 文本的标准 base64，只允许“对议牌-航程备份.json”（最大 8 MiB，校验备份类型/版本/四栏结构）和“对议牌-反思手记.txt”（最大 4 MiB）。保存前重新检查当前主页面完整地址，使用 `ACTION_CREATE_DOCUMENT` 由玩家选择保存位置，不提供任意路径、读取文件或联网接口。页面 CSP 禁止 iframe；所有非游戏地址都被导航和资源拦截拒绝。

## 构建

从项目根目录执行，首次构建需联网下载公开工具；以后命中 SHA-256 校验的缓存可直接重建：

```sh
python tools/package-native.py --target all --html dist/game.html
```

也可以分别执行：

```sh
python tools/package-native.py --target android --html dist/game.html
python tools/package-native.py --target windows --html dist/game.html
python tools/package-native.py --target source
```

Android 引导链已在本项目当前的 **Android 13 / Termux ARM64 / Python 3.12+** 环境实际运行成功。它不调用 Gradle，也不安装全局包：下载固定版本的 Termux OpenJDK 21、aapt、D8、apksigner、API 35 platform JAR 到 `.cache`，解包后直接执行。先 javac 生成 Java class，再 D8 生成 DEX，再 aapt 编译二进制 manifest/资源，最后 apksigner 签名与验证。Windows 打包只需要 Python 3.12+，在任何可访问官方 Electron 发行地址的构建主机上都可以执行。

辅助入口 `build-android.sh` 与 `build-windows.cmd` 仅调用同一 Python 打包器。源码中的版本、URL、大小和 SHA-256 全部固定在 `toolchain-lock.json`，下载支持断点续传。构建工具只存在 `native/.cache`，不改 DSH 配置、不安装系统包。源码 ZIP 复用主构建器 `build.py` 的 `source_files()` 白名单和固定归档时间，内含逐文件 `SHA256SUMS.txt`；它排除缓存、node_modules、生成 HTML/音乐、旧版内容与发行二进制。两个原生包在同次构建中使用按 SHA-256 固定的同一份 HTML 快照。

仅检查构建链时，可用显式开发探针：

```sh
python tools/package-native.py --target all --development-stub
```

探针页面会测试 WebGL、localStorage 与触摸后 WebAudio，只生成 `.cache` 下带 `DEVELOPMENT` 标记的包。正式打包不会自动回退到探针：最终 HTML 缺失或小于 1 MB 时会报错。请先完成 HTML，再执行正式命令。

## 输出文件

`dist/releases/` 下包含：

- `councils-2.0.0-android.apk`：可安装的自签名 Android APK。
- `councils-2.0.0-windows-x64-portable.zip`：带完整 Electron 运行时的 Windows 便携版，内部启动器名“对议牌.exe”。请完整解压；不要只提取 exe。
- `councils-2.0.0-source.zip`：游戏和原生工程源码，排除工具缓存。
- `native-build-report.json`：输入 HTML 哈希、APK 身份/签名验证、Windows PE 头检查、产物大小/哈希及运行测试边界。
- `SHA256SUMS.txt`：发行产物校验值。

Windows 未压缩的暂存运行目录保留于 `native/.cache/windows-release/`，不混入源码。打包先核验官方 Electron PE 的 SHA256，再以 `tools/pe_icon.py` 替换 RT_ICON / RT_GROUP_ICON；其余资源、程序代码段和文件尾附加数据保持原字节。修改图标后启动器为未商业签名应用，不再声称最终 EXE 整体与官方原文件相同。Electron 与 Chromium 许可证保留在便携包内。

`python tools/draw-icon.py` 用标准库几何光栅化生成原创红青双牌图标，输出 `native/icons/councils.svg`、512px PNG、16/32/48/64/128/256px ICO 与 Android 矢量资源；不依赖图像库或字体。Windows EXE 的图标资源及窗口图标均使用该 ICO，Android launcher 使用同源矢量。七席人物 PNG 和原鲸鱼标志没有改动。

## Android 签名与复现

缺省在 `.cache/deepsea-development.p12` 生成本项目本地开发证书。重复构建会复用它，APK 已通过 v2/v3 签名验证。它不是商店签名，也没有把私钥打进源码/发行 ZIP。需要持续发布相同包名的可覆盖更新时，应备份这个 keystore，或通过以下环境变量指定自己的固定签名密钥：

```sh
DEEPSEA_KEYSTORE=/absolute/path/release.p12
DEEPSEA_KEYSTORE_PASSWORD=your_password
DEEPSEA_KEY_ALIAS=deepsea
```

这些变量只被本地签名子进程读取，密码不作为命令行明文参数输出。

## 验证边界

脚本实际执行 APK 的 apksigner verify 与 aapt badging，确认 DEX 魔数、包名/版本、HTML SHA-256；构建 Windows 包时检查 MZ/PE/AMD64 头、逐文件 ASAR 读回、ZIP CRC 和内嵌 HTML 字节。开发时另用官方 `@electron/asar` 独立读取生成的归档。

构建主机是 Android ARM64，无法在此执行 Windows x64 PE；Windows 原生启动没有在本机构建环节实测。APK 的编译/签名/归档验证不等于已在手机上安装试玩，安装及 3D 性能测试应另行记录。游戏还依赖设备当前 Android System WebView 的 WebGL 能力；系统 WebView 更新由设备系统负责。

## 依赖来源

- Electron 官方运行时及校验表：https://github.com/electron/electron/releases/tag/v45.8.1
- Termux 原生工具包：https://packages.termux.dev/apt/termux-main/
- Android API 35 platform JAR 镜像：https://github.com/Sable/android-platforms/tree/master/android-35

下载 URL 和完整校验值参见 `toolchain-lock.json`。工具与 SDK 缓存不随游戏发布，Electron/Chromium 运行时许可证随 Windows 便携版保留。
