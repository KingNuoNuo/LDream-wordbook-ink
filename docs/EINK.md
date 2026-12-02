# 墨水屏阅读模式（E-INK）

> 「小梦的词书」的第二种形态：把界面按**墨水屏阅读器**的方式重排一遍。
> 打开后是纯黑白、零动画、一屏一页，靠翻页而不是滚动来背单词，正文换成衬线大字。
> 适合文石 / 掌阅 / Kindle（安卓）/ 海信墨水屏手机这类设备，也适合普通电脑接一台墨水屏显示器。

![今日（墨水屏）](screenshots/eink/home.png)

| 出题 | 答案 |
|---|---|
| ![出题](screenshots/eink/review-word.png) | ![答案](screenshots/eink/review-answer.png) |

| 反色（夜读） | 1024×768 十寸 |
|---|---|
| ![反色](screenshots/eink/review-inverse.png) | ![1024×768](screenshots/eink/review-1024x768.png) |

| 六寸手机（出题） | 六寸手机（答案，一屏到底） |
|---|---|
| ![6 寸出题](screenshots/eink/review-6in-word.png) | ![6 寸答案](screenshots/eink/review-6in.png) |

| 统计 | 词库（12 条一页） |
|---|---|
| ![统计](screenshots/eink/stats.png) | ![词库](screenshots/eink/library.png) |

| 六寸手机 · 今日 |
|---|
| ![手机今日](screenshots/eink/home-phone.png) |

### 真机：360×640 墨水屏手机（Android 8.1 / 32 位 / 1G 内存）

下面这些是**真机截的**（720×1280 物理像素，dpr 2 → 视口 360×640，系统 WebView 是 Chrome 59）：

| 今日 | 出题 |
|---|---|
| ![真机今日](screenshots/eink/device-home-360.png) | ![真机出题](screenshots/eink/device-review-question-360.png) |

| 答案（一屏到底，不用滚） | 词库（分段控件不用反白块） |
|---|---|
| ![真机答案](screenshots/eink/device-review-answer-360.png) | ![真机词库](screenshots/eink/device-library-360.png) |

| 筛选下拉（一个墨框 + 分割线） | 设置（开关 / 分段控件 / 试听按钮） |
|---|---|
| ![真机筛选](screenshots/eink/device-library-filter-360.png) | ![真机设置按钮](screenshots/eink/device-settings-buttons-360.png) |

| 设置 | 单词详情抽屉 |
|---|---|
| ![真机设置](screenshots/eink/device-settings-360.png) | ![真机抽屉](screenshots/eink/device-word-drawer-360.png) |

---

## 1. 为什么不是「换个黑白配色」就够了

电子纸（E-Paper）和 LCD 的物理特性完全不同，原版界面里有几件事在电子纸上会变成毛病：

| 原版的做法 | 在电子纸上会怎样 | 墨水屏模式的做法 |
|---|---|---|
| 淡入、位移、缩放、字母逐个升起（0.8–1s） | 每一帧都要整屏刷一次，看起来是连续的闪屏，还会留下残影 | 全部关掉：`animation` / `transition` 一律 `none`，状态变化就是一次静态重排 |
| 圆角卡片 + 大阴影 + 渐变底 | 灰度抖动出脏边，阴影变成一团灰雾 | 3dp 小圆角 + 1px 实线分栏 + 2px 实线分章，没有阴影和渐变 |
| 朱红 / 蓝色强调色 | 彩色电子纸也做不到，黑白屏上就是一片灰 | 纯黑纯白；选中态用「实心黑块反白」，不是浅色底 |
| 大面积深色板块（首页右侧、复习页右侧斜切块） | 大黑块刷新慢、残影明显 | 改成白底 + 粗线，深色只留给反色（夜读）模式 |
| 右侧栏放例句，正文挤在 56% 宽里 | 小屏上正文只有几个字一行 | 单栏上下排：正文 → 例句 → 评分，版心限制 34em |
| 滚动的长页面 | 滚动条随手指抖动，每动一下整屏刷新 | 一屏一页：单词页 / 答案页各占一屏，超出部分才滚动 |
| 鼠标悬停的位移和变色 | 电子纸没有悬停，这些效果永远不出现 | 只保留「点下去就改变」的状态 |

## 2. 怎么打开

三种方式，效果一样，都记在设置里（`user.db` 的 `eink`）：

```bash
python -m shici --eink         # 每次都用墨水屏模式启动，并且窗口全屏（F11 退出全屏）
```

- 界面里：**设置 → 外观 → 墨水屏阅读**，拨开即可，立刻生效，不用重启。
- 只是想看一眼：在地址后面加 `?eink=1`（`?eink=0` 临时关掉），不写进设置。

打开后：

- 顶部导航变成书的页眉，当前章节是实心黑块；
- 底部多一条**页脚**：`第 01 章 · 复习　第 3 / 12 词　　还剩 9 个　[←][→]`；
- 键盘 `←` `→`、`PageUp` / `PageDown`、页脚的 ← → 按钮都能翻页；
- 复习页里 `→` = **显示答案 → 认识 → 下一张卡**（一直按就能背下去），`←` = 撤销上一个；
- 其他页面里 `←` `→` 是**翻章节**（00 今日 … 04 设置），像翻书一样；
- 右上角太阳 / 月亮按钮 = 反色（白字黑底），不是彩色暗色主题；
- 右上角 `E-INK` 小标记用来确认现在是哪个模式。

## 3. 代码结构（改了哪些文件）

```
shici/
  web/css/eink.css      新增：整套墨水屏皮肤（约 600 行，注释按「物理特性 → 做法」写）
  web/js/eink.js        新增：模式开关、翻页（键盘 / 触摸 / 边缘热区）、页脚页码、安卓桥
  web/index.html        引入 eink.css，并在 <head> 里先挂 data-eink，避免第一帧闪彩色主题
  web/js/app.js         applySettings() 里接 applyEink()，墨水屏下强制 motion=reduced；轮询降频
  web/js/pages/review.js   一屏一页：例句只放一条；←/→ 接成翻页（registerTurn）
  web/js/pages/settings.js 外观里加「墨水屏阅读」开关；设备列表轮询降频
  web/js/pages/stats.js    图表第二个系列改用灰阶（黑白的显示器上两根柱子要能分开）
  web/js/pages/library.js  词库列表 12 条一页（翻页代替滚动）
  web/js/api.js         口令也接受 ?token= / ?t=（自动化截图、把页面直接贴进浏览器时用）
  core.py               DEFAULTS 增加 "eink": False
  __main__.py           --eink 启动参数
  desktop.py            墨水屏下全屏显示、窗口底色纯黑白、最小尺寸放宽、F11 退出全屏
android/
  app/src/main/java/com/ldream/wordbook/MainActivity.java
                        沉浸全屏、系统栏临时唤出、纯黑白窗口、保持亮屏、整屏重绘、
                        setEink / showSystemBars / refreshScreen 三个 JS 接口
```

设计上刻意做成**一层覆盖**：`css/eink.css` 的所有规则都挂在 `:root[data-eink="on"]` 下，
不打开模式时和原版完全一致（`data-eink="off"`）。后端的调度、词典、发音、同步一行没动。

### 网页 ↔ 安卓外壳的接口

```js
window.ShiciAndroid.setEink(on, dark);   // 开/关墨水屏模式：沉浸全屏 + 纯黑白 + 保持亮屏
window.ShiciAndroid.showSystemBars();    // 临时唤出系统栏（底部上滑触发）
window.ShiciAndroid.refreshScreen();     // 整屏重绘一次（长按留白触发）
```

### 网页内部的三个接口

```js
import { applyEink, enterChapter, registerTurn, turn, setFoot, isEink } from "./eink.js";

applyEink(settings);       // 按设置开关模式（app.js 每次保存设置都会调）
enterChapter("review");    // 换页之后：页脚换章、内容回顶部
const off = registerTurn((dir) => { /* dir=1 向后翻 */ return true; });  // 页面接管翻页
setFoot({ page: "第 3 / 12 词", note: "还剩 9 个" });                     // 页脚右侧那两段
turn(-1);                  // 手动翻页
```

## 4. 墨水屏上的几个调优建议

- **刷新模式**：设备上有 A2 / GC16 / Regal 之类的选项时，选**文本优先（A2 / Regal）**；本模式没有动画，选纯文本刷新最干净。
- **字号**：`.term` 已经收敛到 `clamp(44px, 6.4vw, 92px)` —— 电子纸上超大字边缘会发毛，字小一点反而更清楚。
- **字体**：内置的思源宋体在电子纸上已经够用；想更接近纸书可以自己导入字体（设置 → 字体）。
- **整屏刷新残留**：设备一般长按或双击屏幕触发全刷，本模式下没有渐变，残影比原版少得多。
- **关掉例句发音的联网获取**：电子纸设备常常是纯阅读设备，设置 → 发音 → 联网补充 关掉即可完全离线。

## 5. 安卓外壳（`android/`）为墨水屏做的事

网页层面做完之后，安卓外壳还有一半工作：电子纸设备上的「闪」和「费电」有一大半来自系统 UI 和轮询。

| 项 | 做法 | 为什么 |
|---|---|---|
| 整屏沉浸 | `WindowInsetsControllerCompat.hide(systemBars())` + `BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE` | 状态栏那一行在白刷像素、也在耗电；阅读器不该有它 |
| 系统栏临时唤出 | 网页里从**最下 18% 往上划** → `ShiciAndroid.showSystemBars()`，6 秒后自动收回 | 全屏了得留一条回来的路；参考墨水屏阅读器的做法 |
| 系统栏不挤压内容 | 沉浸模式下 insets 监听只处理输入法，不再给 root 加 padding | 系统栏弹出/收回如果让整页重排，电子纸会整屏闪一次 |
| 纯黑白窗口 | 窗口底、WebView 底、启动等待页都用纯白 / 纯黑（跟反色走） | 启动瞬间闪一下彩色主题，是墨水屏上最刺眼的一下 |
| 保持亮屏 | `FLAG_KEEP_SCREEN_ON`（仅模式打开时） | 连续翻页不会中途黑屏；退出模式立刻去掉 |
| 整屏重绘 | 长按留白 → `ShiciAndroid.refreshScreen()`（WebView 整块 invalidate） | 厂商的 GC16 全刷接口一般应用拿不到，这是能做的那一份 |
| 状态持久化 | 记在 `SharedPreferences`（`eink` / `eink_dark`） | 下次冷启动第一帧就是全屏纯黑白 |
| 省电 | 局域网同步轮询 5s→20s、设置页设备列表 2s→8s | 墨水屏设备多是低功耗 SoC，轮询每一轮都可能触发一次刷屏 |

### 触控（没有键鼠时怎么翻页）

| 手势 | 行为 |
|---|---|
| 左右滑（>48px，纵向抖动 <28px） | 翻页 |
| 点屏幕左 / 右 18% 边缘 | 上一页 / 下一页（中间 64% 留给页面自己，复习页就是「显示答案」） |
| 点页脚 `←` `→` | 翻页（触控区 44×42px） |
| 实体翻页键 / `PageUp` `PageDown` | 翻页 |
| 从最下 18% 往上划 | 唤出系统栏（6 秒） |
| 长按留白处 | 整屏重绘一次 |
| 复习页 `→` | 显示答案 → 认识 → 下一张卡 |

边缘点击翻页会**吞掉那一下 click**（`swallowClick`）：否则复习页会同时「显示答案」又「翻到下一张」。

## 6. 硬约束对照（照着墨水屏阅读器的规范逐条对）

| 约束 | 本项目的做法 |
|---|---|
| 只用黑白 + 7 阶灰 | `--ink` / `--paper` + `--g1..--g5` 五档灰，界面里不再出现 `color-mix` 之类算出来的中间色 |
| 无渐变 | `background-image: none`，所有 `--bg` / `--sheet` 改纯色 |
| 圆角 ≤3dp | 全局 `border-radius: var(--eink-r)`（`--eink-r: 3px`）；只画单边线的行要显式压回 0，否则线头会翘成弧 |
| 动画时长 0 | 全局 `animation / transition: none`，同时把 `data-motion` 置 `reduced` 让 JS 动画也跳过 |
| 禁 ripple / 背景高亮 | `-webkit-tap-highlight-color: transparent`；按下改成「内收 2px 墨框」（`outline` 负 offset，不改变布局） |
| elevation / 阴影全 0 | 全局 `box-shadow: none`，靠 1px 细线 / 2px 粗线分层 |
| 弹层无半透明遮罩 | 遮罩改成不透明纸色（反色时纯黑），弹层像「翻到一张新纸」 |
| 触控区 ≥44px | `--eink-tap: 44px`：`.icon-btn`、`.btn.sm`、翻页键、列表行、分段控件按钮、开关都按它来 |
| 正文 / 操作文字 ≥16px | 正文 17px、按钮 16px、标签 12px、页码 12px（次要信息）；导航项 15～16px + 加粗 |
| 列表固定条数、禁止滚动加载 | 词库列表墨水屏下 12 条一页，「再显示 12 个」当翻页；复习页不分页（一屏一卡） |
| 无反色块（大面积） | 顶部章节 / 底部标签的选中态改成「2px 墨框 + 加粗」；只有**状态反馈**（评分按钮、开关、翻页按下）用反白 |
| 数据可视化用灰阶分档 | 统计页的堆叠柱 / 状态条 / 热力图用 `--g1..--g5` 四档灰 |

## 7. 窄屏（360×640）怎么排

720×1280、dpr 2 的墨水屏手机，视口只有 360×640 点。原版在这里是「顶栏 52 + 页面顶条 65 + 页脚 46 + 标签栏 62」，光框架就吃掉 225px，正文只剩 417px——所以之前怎么看都挤。

改法是**把框架压到 84px，正文 512px**：

| 位置 | 之前 | 现在 | 省下的给谁 |
|---|---|---|---|
| 顶栏 `.nav` | 52px | **40px**（猫标 + 今日进度 + 主题，`brand` 在手机上本来就是隐藏的） |
| 页面顶条 `.rv-top` | 65px（进度条 + 模式 + 三个计数 + 撤销 + 退出，换行排了两行） | **44px**（进度条并进顶栏，剩下计数 + 撤销 + 退出排成一行） |
| 页脚 `.eink-foot` | 46px，叠在标签栏上面 | **44px，独占底部** |
| 底部标签栏 `.tabs` | 62px，阅读时也占着 | **阅读页收起**（`body[data-chapter="review"]`），其他页才显示 |

省下来的高度全部给正文，同时把字号档调小一档（`term` 34px、正文 16px、释义 16px/1.5、按钮 16px），一屏就能装下「单词 → 释义 → 例句 → 助记 → 三颗评分按钮」。真机实测：`.rv-stage` 内容 512px、可视 512px，`needScroll = 0`。

首页同理：把底部那排「已学 / 已掌握 / 保持率 / 今日用时」收进统计页，首页做到一屏（`scrollHeight - clientHeight = 0`）。

## 8. 老内核：Chrome 59 的 WebView

那台墨水屏手机（Android 8.1、SC801a）的系统 WebView 是 **Chrome 59**（2017 年），它：

- **不认 `<script type="module">`**——整个 `js/` 一行都不会执行，界面白屏；
- 不认 `?.` `??` `catch {}` 这些语法，认不出就直接语法报错；
- 不认 `inset` 简写、`clamp()`、flex `gap`、`env()`、`min()/max()`。

对应的三个办法：

1. **降级包**：`index.html` 里同时挂 `type="module"` 和 `nomodule` 两份。新浏览器跳过 `nomodule`，Chrome 59 跳过 `module`，正好各取一份。
   `js/legacy.js` 由 `node tools/build-legacy.mjs` 用 esbuild 打成 IIFE（`target: chrome59`），把 14 个 ES module 和里面的 `import()` 全部内联。**改过 `web/js` 里的代码要重跑一次这个脚本**，生成物随仓库提交，用户机器上不需要 Node。
2. **垫片**：`js/legacy-polyfill.js` 补 `Object.fromEntries`、`Array.prototype.flat`、`Promise.prototype.finally`、`Element.replaceChildren`、`ResizeObserver`、`NodeList.forEach` 这些「语法降级降不出来」的运行时方法。
3. **CSS 长写法**：`eink.css` 里所有 `inset:` 已展开成 `top/right/bottom/left`，flex `gap` 换成子元素 `margin`，`env()` 全部删掉（系统栏由安卓外壳用 Java 侧 insets 处理），窄屏字号一律写 px。**`env()` 这个坑最隐蔽**：`bottom: calc(... env(...))` 在 Chrome 59 里不是「整条丢弃」，而是「计算值阶段失效 → 退回 auto」，结果父容器高度塌成 0、整页空白。

## 9. 32 位包（armeabi-v7a）

同一台机器是 32 位（`ro.product.cpu.abilist = armeabi-v7a,armeabi`），内存 878MB。原来 `abiFilters` 只有 `arm64-v8a`，装都装不上。

两个关键点：

- **Chaquopy 的 Python 版本要退到 3.11**。Chaquopy 17 的 Python 3.12/3.13 只提供 64 位运行时，`armeabi-v7a` 只剩 3.10/3.11 有。代码这边不用改（所有模块都有 `from __future__ import annotations`，3.10+ 就能跑）。
- **按 ABI 拆产品线**（Chaquopy 不接受 `splits.abi`，只能用 flavor）：

  ```gradle
  flavorDimensions "abi"
  productFlavors {
      armv7 { dimension "abi"; ndk { abiFilters "armeabi-v7a" } }
      arm64 { dimension "abi"; ndk { abiFilters "arm64-v8a" } }
  }
  ```

  | 包 | 体积 | 给谁 |
  |---|---|---|
  | `app-armv7-debug.apk` | 95.7 MB | 32 位墨水屏手机 |
  | `app-armv7-release-unsigned.apk` | 93.2 MB | 同上，R8 压过 |
  | `app-arm64-debug.apk` | 100.9 MB | 现在的 64 位手机 |

  80 MB 是词典和发音库（`assets/chaquopy/app.imy`），压不动；能省的是「另一套 Python 运行时」那十几兆——所以宁可拆两个包。

  > 注意：反复增量打包时，AGP 有时会把新的 `app.imy` 追加到旧 APK 尾部，包体凭空多出 70~80MB（zip 里条目数没变）。打包前先删掉目标 APK 就不会出现。

## 10. 已知取舍

- **答案页仍然可能滚动**：一个词有 6 条释义 + 长例句 + 词根时，一屏放不下。本模式的做法是「例句只取一条、释义最多 6 行、优先一屏放下」，放不下时允许滚动（页脚不会跟着滚，仍在屏幕最下方）。
- **不做 CSS 分栏（column）**：答案区里有输入框（助记）、按钮、可点击的发音图标，多栏切分会把这些交互元素拆到两页之外，风险大于收益。
- **安卓包已经在真机上跑过**：目标机是 SC801a（Android 8.1、32 位、878MB 内存、720×1280 墨水屏），装 `app-armv7-debug.apk` 后跑通：开模式 → 进复习 → 点边缘翻页 → 评分 → 撤销，全程无崩溃；一屏一卡（`needScroll = 0`）、顶栏 40px、页脚 44px、标签栏在阅读页收起。桌面 / 64 位那条线同样编得过，但没在那么多机型上逐一验。
- **单词详情抽屉右下角还有一小块黑**：`.btn.danger` 那块面板底色来自深色 token，虽然已经把 `.drawer` / `.drawer-foot` 刷白，右上角（删除按钮右侧）仍会残留一条。不影响阅读流程，属于待修的小瑕疵。
- **设置页很长，需要滚**：设置项太多（40 项），一屏放不下。阅读流程里不涉及，暂不做分页。
- **整屏重绘不是真正的全刷**：设备厂商的 EPD 全刷接口（GC16）普通应用调不到，`refreshScreen()` 只能让 WebView 整块重画。
- **窄屏上评分按钮不再显示间隔（「10 分钟后 / 5 天后」）**：一排三颗按钮放不下这行小字，评分后的间隔仍然在日历和统计里能看到；「太简单了」那行提示也收起来了，长按「认识」= 直接安排到 8 天后的功能还在。

## 11. 按钮统一重绘

上一轮把版式压进了 360×640，但按钮是「凑」出来的：图标按钮里的图标贴在左上角、评分按钮的字被顶到左边、主按钮和次按钮长得一样。这一节把全站按钮重画成一套。

### 11.1 三个根因

都在真机上量出来的，不是猜的：

| 现象 | 根因 | 证据（设备 10.0.0.103，Chrome 59） |
|---|---|---|
| 图标按钮里的图标贴左上角 | `place-items: center` 这条简写**整个不被支持**，`display:grid` 的默认对齐把 18px 的 svg 放在格子左上 | `CSS.supports('place-items','center') === false`；`.icon-btn` 内 svg 左边距 0、右边距 21px |
| 图标和文字粘在一起 | flex 的 `gap` 不被支持（`CSS.supports('gap','1px') === false`），`gap: 8px` 等于没写 | 首页两个 CTA 之间只剩 2px 边框缝 |
| 评分按钮的文字偏右 7px | `silver` 调色板给 `.rate .top` 加了 `padding-left: 14px`（`app.css:581`、`phone.css:163`），窄屏 `kbd` / `.iv` 隐藏后只剩左内距 | `.top` 内容盒左内距 14、右 0 |

### 11.2 修法

| 控件 | 之前 | 现在 |
|---|---|---|
| 所有按钮 | `display` 各不相同，对齐靠 `place-items` / 行高碰运气 | 统一 `display:inline-flex; align-items:center; justify-content:center; line-height:1; text-align:center` |
| 图标按钮 `.icon-btn` | 36 / 44 px 圆角胶囊，图标靠 `place-items` | 正方形（40×36 或 44×44），1px 墨框，svg 18px 居中，`flex:none` |
| 主按钮 `.btn` | 白底 2px 框，和次按钮只差线宽 | **实心墨块 + 反白字**（一屏只有一个：开始复习 / 确认 / 保存） |
| 次按钮 `.btn.ghost` | 1px 框 | 不变，但明确降级成「白底细框」 |
| 危险按钮 `.btn.danger` | 实心黑（和主按钮撞脸） | **2px 虚线框 + 加粗**（电子纸没有红色，只能靠线型说话） |
| 分段控件 `.seg` | 整条铺黑底、按钮圆角胶囊 | 白底 + 1px 外框，格子之间 1px 分隔线，选中格实心墨块 |
| 筛选胶囊 `.chip` / `.peek-chip` / `.tag` | 圆角药丸 | 3dp 圆角、40dp 高、白底细框 |
| 评分按钮 `.rate` | 文字被 `.top` 的左内距顶偏 | `.top` 清掉内距并居中，kbd 用 `margin-left` |
| 底部标签 `.tabs a` | 编号和标题之间靠 `gap`（无效，贴在一起） | 编号 `margin-bottom: 3px`，两行都水平居中 |
| 翻页键 `.ef-turn` | 44×44 方块 | 不变，箭头居中，3dp 圆角 |
| 开关 `.toggle` | 48×28，滑块 `translateX(26px)` 会压到右边框上 | 48×28 / 3dp，滑块 16px、`translateX(20px)`，左右各留 4dp |
| 下拉筛选 `.fmenu` | 六行各自套框，和外框叠成满屏双线 | 一个墨框 + 行间 1px 分割线；`border-radius: 0 !important` 把全局 3dp 压掉（否则只画底边的行会翘成弧线） |
| 抽屉底部操作 | 三个按钮按内容宽度排，右边那个被屏幕裁掉 | 等分宽度、44dp 全高、间距用 margin |
| 弹层 `.modal` | 内容比视口高时底部按钮被顶出屏幕 | `.modal { max-height:100%; overflow:hidden }` + `.modal-body { flex:1 1 auto; overflow-y:auto }` |

顺带修掉的两个坑：

1. **触屏上 `:hover` 会粘住**。手指点完按钮，`:hover` 一直在，主按钮就会一直反色。现在中性按钮不做悬停反色，反馈只留「按下时内收 2px 墨框」（`outline` 负 offset，不改变布局，电子纸只重绘那一圈）。
2. **系统焦点框是橙色的**。Chrome 59 没有 `:focus-visible`，浮层容器（`tabindex=-1`）一聚焦就被画一圈 `#E59700` 的系统强调色——黑白界面上非常扎眼。现在浮层容器不要焦点框，其余控件把 `outline-color` 改成墨色。

### 11.3 怎么验证「居中」

不靠眼睛看，两步都做了：

1. **DOM 量**（真机 Chrome 59，脚本遍历 5 个章节 + 抽屉 + 弹层）：算每个控件「可见墨迹包围盒」到内容盒四边（上/下/左/右）的距离，差值 >1.5px 就报出来。修完 5 个页面 + 抽屉 + 弹层，**所有按钮的 `|dx|`、`|dy|` 都 ≤1.5px**（词库列表行是左对齐的正文，不属于按钮，不计入）。
2. **像素量**（截图里抠出按钮内部，算文字墨迹的包围盒）：评分按钮「忘记」左右留白 74 / 73 px，上下 26 / 27 px；「＋ 添加单词」白字在黑底上左右 75 / 74 px。差 1px ≈ 0.5dp，是中文字体的字面框（不是行盒）本身带的，不再调。

复测脚本留在 `.tmp/`（`btnprobe.js` + `btnscan.py`、`modalscan.py`），换机型或改版式后可以直接跑一遍。
