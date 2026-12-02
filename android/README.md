# 小梦的词书 · ink（安卓墨水屏版）

界面是 `shici/web`，背单词、词典、发音都是 `shici/*.py`。安卓这边只是一个外壳：
用 [Chaquopy](https://chaquo.com/chaquopy/) 在手机上运行 Python（3.11），再用 WebView 打开界面。
版本号从 `shici/__init__.py` 读取。本仓库只包含安卓版，不再包含 Windows 桌面程序。

## 构建

需要 JDK 17、Android SDK（compileSdk 35、build-tools 35）和一个本机的 **Python 3.11**（Chaquopy 打包时用它安装 pip 依赖）。

> 为什么是 3.11 而不是最新的：Chaquopy 的 Python 3.12 / 3.13 **只提供 64 位运行时**，
> 32 位的老墨水屏手机（`armeabi-v7a`）装不上。3.11 是既有 32 位又有 64 位的最后一档。

```bash
cd android
# 命令行构建要自己指出 SDK 在哪；Android Studio 会替你做这一步
echo "sdk.dir=/path/to/android-sdk" > local.properties
# Chaquopy 的构建用 Python；3.11 不在 PATH 上时指给它
export CHAQUOPY_BUILD_PYTHON=/usr/bin/python3.11
```

按 ABI 分成两条产品线，各出一个包（Python 运行时只带自己那一份）：

```bash
./gradlew assembleArmv7Debug    # 32 位：app/build/outputs/apk/armv7/debug/app-armv7-debug.apk
./gradlew assembleArm64Debug    # 64 位：app/build/outputs/apk/arm64/debug/app-arm64-debug.apk     102.7 MB
./gradlew assembleArmv7Release  # 32 位正式版（R8 压过，需要签名，见下）
```

内置词典 / 语音包占 APK 绝大部分体积，按需要可以裁剪（arm64 实测）：

```bash
./gradlew assembleArm64Debug -Pslim      # 只带英语：81.4 MB（省日语词典 + 日语语音包 21 MB）
./gradlew assembleArm64Debug -Pnoaudio   # 不带任何内置语音包：42.9 MB
```

`-Pslim` 里日语词书与内置日语发音在基础包中消失；缺库时 `dictionary.py` / `voice.py` 静默跳过，不崩。
`-Pnoaudio` 里朗读走 `builtin → online → system` 降级链：首次发音联网取一次并缓存（和「在线真人」一样），
纯离线时靠系统 TTS。低内存 / 老墨水屏设备建议用后两档：首启复制量和常驻 SQLite 连接数都跟着降。

`assets/databases/sizes.txt` 由构建任务生成，记录每个 db 的解压后大小；Java 侧 `MainActivity.prepareRes()`
据此判断目标文件是否完整，避免每次启动重复复制，也不需要 Chaquopy 的 `extractPackages` 整包解压。

Gradle 不用另装，仓库里带了 wrapper（8.14.3，AGP 8.13.2 要求 8.13 以上）。
也可以直接用 Android Studio 打开 `android` 文件夹。

## GitHub Actions 自动构建

`.github/workflows/build-android.yml` 会在 **push 到 main** 或 **打 `v*` tag** 时自动构建：
R8 压缩的正式版（`-Pslim` 仅英语），一次出 **armv7（32 位）+ arm64（64 位）** 两个包。
推 tag 时还会自动创建 GitHub Release 并附上 APK 与 `SHA256SUMS.txt`；也可以在 Actions 页面手动
`Run workflow`（勾选 release 即同时发布）。

产物命名：`LDream-wordbook-ink-v<版本>-<abi>-en-only-<签名状态>.apk`。
要让 CI 产出可直接安装的签名包，在仓库 Settings → Secrets 里配置 4 个变量（不配也能构建，只是 unsigned）：

| Secret | 值 |
| --- | --- |
| `RELEASE_KEYSTORE_BASE64` | `ldream-release.jks` 的 base64（`base64 -w0 ldream-release.jks`） |
| `RELEASE_KEYSTORE_PASSWORD` | keystore 密码 |
| `RELEASE_KEY_ALIAS` | 密钥别名 |
| `RELEASE_KEY_PASSWORD` | 密钥密码 |

CI 用的是 runner 预装的 Android SDK（`sdkmanager` 补 `platforms;android-35` / `build-tools;35.0.0`），
不走 `android-actions/setup-android`——它会去装已废弃的 `tools` 包，在 Node 24 的 runner 上必失败。

第一次构建要联网：AGP、Chaquopy 以及 `fsrs`、`openpyxl` 都是那时下载的，之后就都走本地缓存。

**打包前先删掉旧 APK。** 反复增量打包时 AGP 偶尔会把新的 `app.imy` 追加到旧 APK 尾部，包体凭空多出 70~80MB：

```bash
rm -f app/build/outputs/apk/*/*/*.apk
```

装到设备上（USB 调试打开后）：

```bash
adb install -r app/build/outputs/apk/armv7/debug/app-armv7-debug.apk   # 32 位墨水屏手机
adb install -r app/build/outputs/apk/arm64/debug/app-arm64-debug.apk   # 64 位手机
```

`network_security_config.xml` 只对 `127.0.0.1` / `localhost` 放行明文 http——界面是手机本地那个服务起的，别的域名照样走系统默认策略。

调试版打开了 WebView 远程调试（`WebView.setWebContentsDebuggingEnabled`，只在 `debuggable` 时开）：
连上电脑后 `adb forward tcp:9222 localabstract:webview_devtools_remote_<pid>`，Chrome 打开 `chrome://inspect` 就能看这个页面、量元素、改样式。

## 签名

发布 APK 时，每个版本都要用**同一个**签名密钥。换了密钥，手机上就没法覆盖安装，只能卸载重装，学习记录也会跟着丢。
`android/` 下需要放两个文件：

- `ldream-release.jks`：签名密钥
- `keystore.properties`：

  ```
  storeFile=ldream-release.jks
  storePassword=…
  keyAlias=ldream
  keyPassword=…
  ```

这两个文件已经写进 `.gitignore`，**不要传到 GitHub**。

## 墨水屏（电子纸）设备

墨水屏版式是**唯一外观**，写死在 `index.html` 的 `data-eink="on"`，没有开关（详见 [../docs/EINK.md](../docs/EINK.md)）。
外壳这边配合做了这些事，全部是「电子纸怎么省刷新、怎么少闪」这一点出发：

| 行为 | 做法 |
|---|---|
| 整屏沉浸 | 藏起状态栏和导航栏（`WindowInsetsControllerCompat.hide`），页面铺满整屏；系统栏只能临时唤出 |
| 系统栏临时唤出 | 从**屏幕最下面往上划**（最下 18% 区域）→ 系统栏浮出来 6 秒后自己收回；它浮在内容上，不重排页面（重排会让电子纸整屏闪一次） |
| 纯黑白窗口 | 窗口底、WebView 底都刷成纯白（反色时纯黑），启动时的等待页也直接用纯黑白，避免第一帧闪彩色 |
| 保持亮屏 | 打开模式时加 `FLAG_KEEP_SCREEN_ON`，连续翻页不会中途黑屏；退出模式立刻去掉 |
| 整屏重绘 | **长按页面留白处**（不是按钮、不是例句）→ 让 WebView 整块重画一次，多数设备会因此压掉一层残影。真正的「全刷 GC16」要厂商 EPD 接口，普通应用调不到 |
| 按下反馈 | 不用系统涟漪和点击高亮，改成「内收 2px 墨框」 |
| 翻页 | 左右滑、点屏幕左右各 18% 边缘、页脚 ← → 按钮、实体翻页键都行；翻页按钮的触控区 ≥44px |
| 省电 | 局域网同步状态轮询 5s → 20s，设置页的设备列表轮询 2s → 8s；词库列表改成 12 条一页（翻页代替滚动） |

模式状态记在外壳自己的 `SharedPreferences`（`eink` / `eink_dark`）里，所以下次冷启动时**第一帧就是全屏纯黑白**，不会先闪一下带状态栏的彩色界面。
改完外壳只有这一处需要重新打包：`./gradlew assembleArmv7Release`（见上面的构建步骤）。

### 老设备（Android 8 + Chrome 59 WebView）

实测机型 SC801a：Android 8.1、32 位、878MB 内存、720×1280 墨水屏、系统 WebView 是 **Chrome 59**。
那一代内核不认 `<script type="module">`，也不认 `?.`、`inset`、`clamp()`、flex `gap`、`env()`，
所以网页那侧多了一份**降级包**（`js/legacy.js` + `js/legacy-polyfill.js`，用 `nomodule` 挂上）。
细节和踩过的坑见 [../docs/EINK.md](../docs/EINK.md) 第 8、9 节。

改了 `shici/web/js` 里的代码之后，记得重新生成降级包（只在这台电脑上跑，用户机器不需要 Node）：

```bash
node tools/build-legacy.mjs
```

## 说明

- 按 ABI 出两个包：`armv7`（32 位，老墨水屏手机）和 `arm64`（现在的主流手机）。最低支持 Android 7.0。
- 学习记录在应用自己的数据目录里，卸载时会被删除。换手机请用「设置 → 数据 → 进度文件 / 进度密钥」。
- 导出的进度文件、CSV、备份保存在手机的「下载/小梦的词书」文件夹。
- 屏幕宽度 720px 以下使用手机布局（`shici/web/css/phone.css`）；已锁定竖屏（`screenOrientation="portrait"`）。
