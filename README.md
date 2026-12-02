# 小梦的词书 · ink

[![构建安卓版](https://github.com/KingNuoNuo/LDream-wordbook-ink/actions/workflows/build-android.yml/badge.svg)](https://github.com/KingNuoNuo/LDream-wordbook-ink/actions/workflows/build-android.yml)

**LDream-wordbook-ink**：只面向**安卓墨水屏设备**的背单词应用。纯黑白、零动画、一屏一页、1px 细线、衬线大字，
按电子纸的刷新特性重新排过版；数据全部存在手机本地，不需要账号，也不需要联网。

> 以下均为真机实拍（720×1280 @320dpi 墨水屏，v1.2.0），不是模拟器截图。

![今日](docs/screenshots/eink/device-current-home.png)

| 出题 | 答案 |
|---|---|
| ![出题](docs/screenshots/eink/device-current-review-question.png) | ![答案](docs/screenshots/eink/device-current-review-answer.png) |

| 词库 | 统计 |
|---|---|
| ![词库](docs/screenshots/eink/device-current-library.png) | ![统计](docs/screenshots/eink/device-current-stats.png) |

![设置](docs/screenshots/eink/device-current-settings.png)

## 功能

- **回忆式复习**：显示单词 → 心里回忆 → 显示答案 → 点「忘记 / 模糊 / 认识 / 太简单」，用 **FSRS-6 遗忘曲线**安排下一次复习。
- **内置词书**：四级、六级、考研、托福、雅思、GRE、高考、中考；日语 JLPT N5–N1（中文释义，可切换英文释义）。
- **自己的词**：随手添加生词（自动查词典补释义），或导入 txt / csv / tsv / xlsx 词表。自己加的词优先学。
- **开箱即用的发音**：自带英语 / 日语语音包，完全离线；也可切到在线真人发音或系统 TTS。
- **例句和助记**：绝大多数词带例句与中文译文（人工优先，机翻会标出），可以自己加例句、写助记。
- **词根 / 近反义词 / 专业领域释义**：设置里按需打开，默认关闭。
- **拼写模式**：看释义拼单词，结果计入复习。
- **快速过词、闲时看词**：批量自检未学的词；黑底轮播在墨水屏上自动翻成白纸黑字。
- **进度文件 / 进度密钥 / 局域网同步**：换设备继承进度，或同一个 Wi-Fi 下多设备自动合并（数据不经过服务器）。
- **统计**：连续天数、每日学习量、到期预测、保持率、遗忘曲线、全年日历。
- **墨水屏适配**：状态栏默认隐藏（从屏幕底部上划临时唤出）、阅读时保持亮屏、长按留白整屏重绘；
  老 WebView（Android 8 / Chrome 59）自动切换到降级版 JS 包，界面照常可用。

## 下载

到 [Releases](https://github.com/KingNuoNuo/LDream-wordbook-ink/releases) 下载对应 ABI 的 APK：

| 文件 | 适用设备 |
|---|---|
| `LDream-wordbook-ink-vX.Y.Z-armv7-en-only-signed.apk` | 32 位老墨水屏手机（`armeabi-v7a`，Android 7+） |
| `LDream-wordbook-ink-vX.Y.Z-arm64-en-only-signed.apk` | 主流 64 位设备（`arm64-v8a`） |

`-en-only` 表示只带英语词书与语音包（体积小 21MB）。需要日语时可在本地用不带 `-Pslim` 的构建自行打包，
详见 [android/README.md](android/README.md)。安装后首次启动会把词典从 APK 复制到手机内部存储，稍等片刻即可。

## 自动构建

`.github/workflows/build-android.yml` 在 push 到 `main` 或打 `v*` tag 时由 GitHub Actions 构建：
R8 压缩、`-Pslim` 仅英语、armv7 + arm64 两个包，打 tag 时自动发布 Release（附 SHA256SUMS）。
签名密钥通过仓库 Secrets 注入；未配置时也能出 unsigned 包。

## 项目结构

```
android/                 安卓外壳（Java + Chaquopy Python 3.11 + WebView）
  app/src/main/java/      MainActivity：WebView、系统栏、朗读、文件导入导出
  app/src/main/python/    android_main.py：启动本机 HTTP 服务
  app/src/main/assets/    构建时从 shici/web 与 shici/data 复制来的界面与词典
  app/build.gradle        ABI 分包、-Pslim / -Pnoaudio、R8、签名
shici/                    Python 后端（电脑版与安卓版共用同一套逻辑）
  core.py                 词库 / 复习调度 / 导入导出 / 设置 API
  dictionary.py           内置词典与例句（只读 SQLite）
  voice.py                内置语音包 / 在线发音缓存
  server.py               只监听 127.0.0.1 的静态文件与 /api 服务
  web/                    界面（HTML / CSS / ES module + Chrome 59 降级包）
    css/eink.css          墨水屏唯一外观
    js/legacy.js          esbuild 打给老 WebView 的降级包
  data/                   4 个只读 SQLite（dict_*.db / audio_*.db）
docs/EINK.md              墨水屏版式说明与截图
tests/                    pytest 单元测试
tools/build-legacy.mjs    重建 legacy.js
```

## 本地构建

```bash
cd android
export CHAQUOPY_BUILD_PYTHON=/path/to/python3.11   # 或让它自动找
./gradlew assembleArmv7Debug -Pslim                # 32 位调试包
./gradlew assembleArm64Debug -Pslim                # 64 位调试包
./gradlew assembleArm64Release -Pslim              # R8 正式包（需签名配置）
```

改过 `shici/` 里的 Python 或 `shici/web/` 里的 JS 后，前端要重建降级包：

```bash
node tools/build-legacy.mjs
```

后端单测：

```bash
python -m pytest -q
```

## 已知限制

- 英语例句里约 6 万句原只有英文，用 opus-mt-en-zh 补了中文译文，界面标着「机翻」；程序会把没译准生词的句子排到后面。
- 日语中文释义约 1100 条是程序按英文释义自动匹配的，会标出「程序自动匹配」。
- 内置语音是合成音（英语 Piper、日语 Open JTalk），个别词读得不标准，可切「在线真人」。
- 进度密钥装着全部进度，学得多时会很长，且不是密码——拿到就能导入。
- 局域网同步要求设备之间能直接连通；公共 Wi-Fi 常开客户端隔离，这时用手机热点。
- 系统 WebView 极老时（Chrome 59）走 `legacy.js`，不支持的部分交互会按降级版处理。

## 致谢和许可证

词典、例句、语音包与字体来自 ECDICT、Tatoeba、WordNet、JLPT 词表、JMdict、维基词典、EJDict-hand、
opus-mt-en-zh、Piper（LJ Speech）、Open JTalk / HTS voice "Mei"、Noto Serif、Inter、JetBrains Mono。
完整清单见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。代码为 MIT 许可证，见 [LICENSE](LICENSE)。
