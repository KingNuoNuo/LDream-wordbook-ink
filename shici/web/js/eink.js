// 墨水屏阅读模式（E-INK）：开关、翻页、页脚页码。
//
// 这里只做「界面行为」这一层，视觉全部交给 css/eink.css（<html data-eink="on"> 才生效）。
// 三件事：
//   1. applyEink(settings)  挂好页脚、确认 data-eink="on"；模式恒开，没有开关；
//   2. turn(dir)            翻页：复习页里翻的是词卡，其他页面翻的是章节（00 今日 … 04 设置）；
//   3. registerTurn(fn)     页面自己接管翻页（复习页用它把「向后翻」接成显示答案 / 认识）。
//
// 墨水屏没有滚动阅读的习惯，也没有鼠标悬停：所有交互都是「点一下 / 按一下，整屏换一页」。

import { h } from "./ui.js";

// 章节顺序：和顶部导航一一对应。翻页键在非复习页里就是翻章
export const CHAPTERS = [
  { name: "home", no: "00", title: "今日" },
  { name: "review", no: "01", title: "复习" },
  { name: "library", no: "02", title: "词库" },
  { name: "stats", no: "03", title: "统计" },
  { name: "settings", no: "04", title: "设置" },
];

// 只有一套外观：墨水屏版式永远开着。网址上的 ?eink=0 也不再能关掉它。
export const isEink = () => true;

export const forcedEink = () => true;

let turnHandler = null;                                  // 当前页面的翻页处理函数（返回 true = 已处理）
let foot = { chapter: null, page: "", note: "" };
let els = null;

export function registerTurn(fn) {
  turnHandler = fn;
  return () => { if (turnHandler === fn) turnHandler = null; };
}

// 更新页脚。chapter 传路由名（home / review / …），page 是本章内的页码（比如 "3 / 12"）
export function setFoot(part) {
  Object.assign(foot, part || {});
  paint();
}

function currentChapter() {
  const name = (location.hash.match(/^#\/(\w+)/) || [])[1] || "home";
  return CHAPTERS.find((c) => c.name === name) || CHAPTERS[0];
}
const chapterIndex = () => CHAPTERS.findIndex((c) => c.name === currentChapter().name);

function build() {
  if (els) return els;
  const back = h("button", { class: "ef-turn", type: "button", title: "上一页（←）", "aria-label": "上一页", text: "←",
    onclick: () => turn(-1) });
  const next = h("button", { class: "ef-turn", type: "button", title: "下一页（→）", "aria-label": "下一页", text: "→",
    onclick: () => turn(1) });
  const chapter = h("span", { class: "ef-chapter" });
  const page = h("span", { class: "ef-page" });
  const note = h("span", { class: "ef-note" });
  const bar = h("footer", { class: "eink-foot", role: "navigation", "aria-label": "翻页" },
    back, chapter, page, h("span", { class: "ef-spacer" }), note, next);
  document.body.append(bar);
  els = { bar, back, next, chapter, page, note };
  return els;
}

function paint() {
  if (!els) return;
  const c = (foot.chapter && CHAPTERS.find((x) => x.name === foot.chapter)) || currentChapter();
  els.chapter.textContent = `第 ${c.no} 章 · ${c.title}`;
  els.page.textContent = foot.page || "";
  els.note.textContent = foot.note || "";
  const i = chapterIndex();
  // 复习页里的翻页由页面自己决定（还没显示答案时向后翻 = 显示答案），所以不禁用
  const custom = !!turnHandler && c.name === "review";
  els.back.disabled = !custom && i <= 0;
  els.next.disabled = !custom && i >= CHAPTERS.length - 1;
}

// 整屏换页之后把滚动位置归零：电子纸上停在旧位置会留着上一页的影子
export function resetScroll() {
  for (const el of document.querySelectorAll("#view .scroll, #view .rv-stage, #view .home")) el.scrollTop = 0;
}

// dir: 1 往后翻 / -1 往前翻
export function turn(dir) {
  if (!isEink()) return false;
  if (turnHandler) {
    try { if (turnHandler(dir)) return true; } catch { /* 页面没处理好就走默认：翻章节 */ }
  }
  const i = chapterIndex(), j = Math.max(0, Math.min(CHAPTERS.length - 1, i + dir));
  if (j === i) return false;
  location.hash = "#/" + CHAPTERS[j].name;
  return true;
}

// ---------------------------------------------------------------- 触摸
// 墨水屏设备（海信墨水屏手机、文石 / 掌阅阅读器）没有键盘，也没有鼠标：翻页只能靠「点边缘 / 划一下」。
// 分区按墨水屏阅读器的习惯来：左右各 18% 是上一页 / 下一页，中间留给页面自己（复习页就是"显示答案"）。
const EDGE = 0.18;      // 左右热区宽度（占屏宽的比例）
const SWIPE_X = 48;     // 横向划过 48px 算一次翻页
const SWIPE_Y = 28;     // 纵向抖动超过这个数就不当翻页（是在滚内容）
const LONG_PRESS = 1200;

const android = () => (window.ShiciAndroid && typeof window.ShiciAndroid.setEink === "function" ? window.ShiciAndroid : null);
const androidCall = (name, ...args) => {
  const b = android();
  if (!b || typeof b[name] !== "function") return false;
  try { b[name](...args); return true; } catch { return false; }
};

// 这些东西自己处理点击，边缘热区要让开
const OWN_TOUCH = "a, button, input, textarea, select, label, .rate, .toggle, .seg, .switch, .chip, .peekable, .peek, .drawer, .modal, .sheet, .scrim, .toast";

function bindTouch() {
  const view = document.getElementById("view");
  if (!view) return;
  let x0 = 0, y0 = 0, t0 = 0, longTimer = 0, moved = false, tracking = false;
  // 边缘点击 / 滑动翻页之后，页面自己不要再收到这一下 click（否则复习页会同时"显示答案"又"翻页"）
  let swallowClick = false;

  view.addEventListener("click", (e) => {
    if (!swallowClick) return;
    swallowClick = false;
    e.stopPropagation();
    e.preventDefault();
  }, true);

  const cancelLong = () => { clearTimeout(longTimer); longTimer = 0; };

  view.addEventListener("pointerdown", (e) => {
    if (!isEink() || e.pointerType === "mouse") return;
    x0 = e.clientX; y0 = e.clientY; t0 = Date.now();
    moved = false;
    tracking = !e.target.closest(OWN_TOUCH);
    cancelLong();
    // 长按留白：整屏重绘一次（部分墨水屏设备上能压掉残影）
    if (tracking && e.target.closest("#view")) {
      longTimer = setTimeout(() => {
        if (moved) return;
        if (!androidCall("refreshScreen")) return;
        setFoot({ note: "已重绘整屏" });
        setTimeout(() => setFoot({ note: "" }), 1600);
      }, LONG_PRESS);
    }
  }, { passive: true });

  view.addEventListener("pointermove", (e) => {
    if (Math.abs(e.clientX - x0) > 8 || Math.abs(e.clientY - y0) > 8) moved = true;
    if (moved) cancelLong();
  }, { passive: true });

  view.addEventListener("pointerup", (e) => {
    if (!isEink() || e.pointerType === "mouse") return;
    cancelLong();
    if (!tracking) return;
    const dx = e.clientX - x0, dy = e.clientY - y0;
    const dt = Date.now() - t0;
    // 1) 底部 18% 往上划：唤出系统栏（全屏时状态栏是藏起来的，得留一条回来的路）
    if (y0 > innerHeight * 0.82 && dy < -56 && Math.abs(dx) < 80) {
      swallowClick = true;
      if (androidCall("showSystemBars")) {
        setFoot({ note: "系统栏（几秒后自动隐藏）" });
        setTimeout(() => setFoot({ note: "" }), 2600);
        return;
      }
    }
    // 2) 横着划：翻页
    if (Math.abs(dx) > SWIPE_X && Math.abs(dy) < SWIPE_Y && dt < 700) {
      swallowClick = true;
      turn(dx < 0 ? 1 : -1);
      return;
    }
    // 3) 点左右边缘：翻页（中间留给页面自己，比如复习页的"显示答案"）
    if (!moved && dt < 500) {
      const w = innerWidth;
      if (e.clientX < w * EDGE) { swallowClick = true; turn(-1); }
      else if (e.clientX > w * (1 - EDGE)) { swallowClick = true; turn(1); }
    }
  }, { passive: true });

  view.addEventListener("pointercancel", cancelLong, { passive: true });
}

// 墨水屏设备多半没有键盘，带实体翻页键的会发方向键 / PageUp PageDown，两种都接
addEventListener("keydown", (e) => {
  if (!isEink()) return;
  if (!["ArrowLeft", "ArrowRight", "PageUp", "PageDown"].includes(e.key)) return;
  const t = e.target;
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable) return;
  e.preventDefault();
  e.stopPropagation();
  turn(e.key === "ArrowLeft" || e.key === "PageUp" ? -1 : 1);
}, true);

addEventListener("hashchange", () => {
  if (!isEink()) return;
  const c = currentChapter();
  // 挂到 body 上，CSS 才能按章节做取舍（复习页要收掉底部标签栏，把高度让给正文）
  document.body.dataset.chapter = c.name;
  setFoot({ chapter: c.name, page: "", note: "" });
});

// 切换到某一页之后调用：页脚换成这一章，内容回到顶部
export function enterChapter(name) {
  if (!isEink()) return;
  const n = name || currentChapter().name;
  document.body.dataset.chapter = n;
  setFoot({ chapter: n, page: "", note: "" });
  resetScroll();
}

export function applyEink(settings) {
  const root = document.documentElement;
  build();
  // 只有这一套外观，永远是墨水屏版式：没有开关、没有反色
  root.dataset.eink = "on";
  document.body.dataset.einkFoot = "on";
  els.bar.style.display = "flex";
  // 安卓外壳：沉浸全屏（藏起状态栏 / 导航栏）、窗口底色纯白、阅读时保持亮屏
  androidCall("setEink", true, false);
  enterChapter();
  paint();
  return true;
}

// 页面显示出来之后再绑触摸：eink.js 在 boot 之前加载，#view 可能还不存在
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bindTouch);
else setTimeout(bindTouch, 0);
