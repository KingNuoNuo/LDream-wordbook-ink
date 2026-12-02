// 启动、路由、顶部导航。
import { api, setVoiceRate } from "./api.js";
import { applyFonts } from "./fonts.js";
import { $, $$, h, fail, ms, layerOpen, toast, openLayer, gpuRenderer, closeTopLayer, fitTerms } from "./ui.js";
import { applyEink, enterChapter } from "./eink.js";
import * as sfx from "./sfx.js";

const routes = {
  home: () => import("./pages/home.js"),
  review: () => import("./pages/review.js"),
  library: () => import("./pages/library.js"),
  stats: () => import("./pages/stats.js"),
  settings: () => import("./pages/settings.js"),
  ambient: () => import("./pages/ambient.js"),
  check: () => import("./pages/check.js"),
};

export const app = { settings: {}, info: {}, keyHandler: null, backHook: null };  // backHook：页面自己处理返回键（比如退出多选）

// 只有一套外观：墨水屏版式（纯黑白、零动画、一屏一页）。
// 没有明暗、配色、动画档位，`<html data-eink="on" data-motion="reduced">` 直接写在 index.html 里，
// 所以这里不再改 data-theme / data-palette / data-motion，也就没有换肤和换肤动画。
export function applySettings(s) {
  app.settings = s;
  setVoiceRate(s.voice_rate);
  applyFonts(s, app.info.user_fonts || []);
  sfx.configure(s);
  applyEink(s);
  app.lookReady = true;
}

// 墨水屏只有白纸一种外观：ambient.js 退出息屏时会调 restoreBars 恢复系统栏，
// 这里固定回白底即可，不再计算明暗 / 主题色（v1.2.0 的 isDarkMode 已随换肤一起移除）。
export const restoreBars = () => {
  if (window.ShiciAndroid) try { window.ShiciAndroid.setBars("#FFFFFF", "#FFFFFF", false); } catch { /* 旧版外壳没有这个方法 */ }
};
// 长单词自动缩小到一行：页面里新出现的单词、窗口大小变化时都量一次
let fitT = 0;
const refit = () => { clearTimeout(fitT); fitT = setTimeout(() => requestAnimationFrame(() => fitTerms()), 30); };
new MutationObserver((ms) => { if (ms.some((m) => [...m.addedNodes].some((n) => n.nodeType === 1 && (n.matches(".term") || n.querySelector?.(".term"))))) refit(); })
  .observe(document.body, { childList: true, subtree: true });
addEventListener("resize", refit);
// 手机上弹出输入法时窗口会变矮：给 <html> 加上 kb-open，手机版样式据此收起底部标签栏、把拼写页挤紧，按钮不被输入法挡住
let tallest = 0, tallW = 0;
const kbCheck = () => {
  const w = innerWidth, hgt = innerHeight;
  if (w !== tallW) { tallW = w; tallest = hgt; }   // 转屏：重新记
  tallest = Math.max(tallest, hgt);
  const typing = /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || "");
  const open = typing && hgt < tallest * 0.78;
  document.documentElement.classList.toggle("kb-open", open);
  // 输入法弹出后，正在填的输入框要露出来（比如添加单词时候选词很多，把下面的输入框挤到了输入法后面）
  if (open) requestAnimationFrame(() => document.activeElement?.scrollIntoView?.({ block: "nearest", behavior: "smooth" }));
};
addEventListener("resize", kbCheck);
document.addEventListener("focusin", () => setTimeout(kbCheck, 60));
document.addEventListener("focusout", () => setTimeout(kbCheck, 60));
document.fonts?.ready.then(refit);
// 安卓返回键：先关最上面的弹窗/抽屉，再回到“今日”；已经在“今日”时返回 false，由外壳把程序退到后台
window.__shiciBack = () => {
  if (closeTopLayer()) return true;
  if (app.backHook) { app.backHook(); return true; }
  if (!/^#\/home\b/.test(location.hash) && location.hash) { location.hash = "#/home"; return true; }
  return false;
};

export async function refreshNav(counts) {
  try {
    const c = counts || (await api("home")).counts;
    const all = c.done + c.total;
    $("#navProgText").textContent = `${c.done} / ${all}`;
    $("#navProgBar").style.transform = `scaleX(${all ? c.done / all : 0})`;
  } catch { /* 导航进度拿不到不影响使用 */ }
}

function moveInk(name) {
  const on = $(`#tabs a[data-tab="${name}"]`);
  $$("#tabs a").forEach((a) => a.classList.toggle("on", a === on));
  const ink = $("#tabInk");
  if (!on) return (ink.style.width = "0");
  ink.style.width = on.offsetWidth - 36 + "px";
  ink.style.transform = `translateX(${on.offsetLeft + 18}px)`;
}

// 换页：旧页淡出 240ms 后再放新页。
// 连续快速点导航时要保证同一时间只有一页在屏幕上：
//   - 还在淡出的旧页：新页等它淡完再进来（以前新页会直接叠上去，两页重影，看起来像闪屏）；
//   - 还没加载完的上一页：直接撤掉，不让它和新页叠在一起。
let current = null, seq = 0, pending = null, leaveDone = Promise.resolve();
async function route() {
  const [, name = "home", query = ""] = location.hash.match(/^#\/(\w+)\??(.*)$/) || [];
  if (!routes[name]) return (location.hash = "#/home");
  const my = ++seq;
  moveInk(name);
  const view = $("#view");
  if (pending) { pending.remove(); pending = null; }
  const old = current;
  current = null;
  app.keyHandler = null; app.backHook = null;
  if (old) {
    old.cleanup?.();
    old.el.classList.add("leaving");
    leaveDone = new Promise((r) => setTimeout(() => { old.el.remove(); r(); }, ms(240)));
  }
  await leaveDone;
  if (my !== seq) return;
  const el = h("section", { class: "page" });
  pending = el;
  view.append(el);
  // 墨水屏：先把页脚换成这一章（页码由页面自己 mount 时填），内容回到顶部
  enterChapter(name);
  try {
    const mod = await routes[name]();
    const cleanup = await mod.mount(el, Object.fromEntries(new URLSearchParams(query)));
    if (my !== seq) { cleanup?.(); el.remove(); return; }
    pending = null;
    current = { el, cleanup };
  } catch (e) {
    if (my !== seq) { el.remove(); return; }
    console.error(e);
    pending = null;
    el.append(h("div", { class: "page-pad" }, h("p", { class: "label", text: "ERROR" }), h("p", { class: "h3", style: { "margin-top": "12px" }, text: e.message })));
    current = { el };
  }
}

// 链接和图片不能被拖出窗口（拖出去会变成一个网址小方块，没有意义）
document.addEventListener("dragstart", (e) => { if (e.target.closest?.("a, img, svg")) e.preventDefault(); });
// 文件或链接拖到导入框以外的地方松手时，窗口会直接打开那个文件、整个程序界面被换掉：拦下来
for (const t of ["dragover", "drop"]) document.addEventListener(t, (e) => { if (!e.target.closest?.(".drop")) e.preventDefault(); });

document.addEventListener("keydown", (e) => {
  if (layerOpen() || e.isComposing) return;   // 日文/中文输入法正在选字时按回车只是确认输入，不当作“确认答案”
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
  if (app.keyHandler?.(e, typing)) e.preventDefault();
});

document.addEventListener("shici-toast", (e) => toast(e.detail, 9000));

// 刚换了画面渲染方式或显卡：请用户确认画面正常。看不见这个窗口（画面坏了）就没法点，15 秒后自动换回并重启
function confirmRender() {
  let left = 15, kept = false, timer = 0;
  const count = h("b", { text: String(left) });
  const revert = async () => {
    clearInterval(timer);
    try { await api("settings_set", { render: "auto", gpu: "auto" }); await api("restart"); } catch (e) { fail(e); }
  };
  openLayer("modal", (close) => [
    h("div", { class: "modal-head" }, h("div", {}, h("span", { class: "label", text: "DISPLAY · 画面" }),
      h("h3", { class: "h2", style: { "margin-top": "10px" }, text: "画面设置已更改" }))),
    h("div", { class: "modal-body" }, h("p", { class: "note" }, "画面显示正常吗？", count, " 秒后没有确认，会自动换回原来的方式并重启。")),
    h("div", { class: "modal-foot" },
      h("button", { class: "btn ghost sm", onclick: () => { kept = true; close(); revert(); } }, "换回去"),
      h("button", { class: "btn sm", autofocus: true, onclick: () => { kept = true; clearInterval(timer); api("render_confirm").catch(() => {}); close(); toast("已保留新的渲染方式"); } }, "正常，保留")),
  ], { width: "460px", onClose: () => { if (!kept) { kept = true; clearInterval(timer); api("render_confirm").catch(() => {}); } } });
  timer = setInterval(() => { left -= 1; count.textContent = String(left); if (left <= 0) revert(); }, 1000);
}

// 同步后悄悄刷新当前页：新页面先在看不见的地方画好、不播入场动画，再一下子换掉旧的，不闪、不重播动画
async function quietRefresh() {
  const [, name = "home", query = ""] = location.hash.match(/^#\/(\w+)\??(.*)$/) || [];
  if (!current || pending || !routes[name]) return;
  const my = seq, root = document.documentElement, old = current;
  const scroller = old.el.querySelector(".scroll"), top = scroller ? scroller.scrollTop : 0;
  root.classList.add("quiet");
  const el = h("section", { class: "page", style: { visibility: "hidden" } });
  $("#view").append(el);
  try {
    const mod = await routes[name]();
    const cleanup = await mod.mount(el, Object.fromEntries(new URLSearchParams(query)));
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    if (my !== seq || current !== old) { cleanup?.(); el.remove(); return; }
    old.cleanup?.(); old.el.remove();
    el.style.visibility = "";
    const sc = el.querySelector(".scroll");
    if (sc) sc.scrollTop = top;
    current = { el, cleanup };
  } catch { el.remove(); }
  finally { setTimeout(() => root.classList.remove("quiet"), 60); }
}

// 局域网同步：从别的设备合并进来新进度时，首页 / 统计页悄悄刷新数字；提示只在第一次同步时出现
let syncSeen = Math.floor(Date.now() / 1000) - 1, syncToasted = 0;
async function watchSync() {
  if (app.settings.lan_sync && !document.hidden) {
    try {
      const s = await api("sync_status");
      if (s.merged_at > syncSeen && s.merged_changes) {
        const name = (location.hash.match(/^#\/(\w+)/) || [])[1] || "home";
        if ((name === "home" || name === "stats") && !layerOpen()) quietRefresh();
        refreshNav();
        if (name !== "review" && Date.now() - syncToasted > 30 * 60 * 1000) {
          syncToasted = Date.now();
          toast(`已和「${s.merged_from}」同步了学习进度`);
        }
      }
      syncSeen = Math.max(syncSeen, s.merged_at || 0);
    } catch { /* 下次再看 */ }
  }
  // 墨水屏设备大多是低功耗芯片：查得太勤每一轮都要唤醒 CPU、还会顺带刷一次屏，间隔放大到 20 秒
  setTimeout(watchSync, document.documentElement.dataset.eink === "on" ? 20000 : 5000);
}

async function boot() {
  const now = new Date();
  $("#navDate").textContent = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, "0")}.${String(now.getDate()).padStart(2, "0")} ${["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"][now.getDay()]}`;
  try {
    app.info = await api("bootstrap");
    window.__shiciDesktop = !!app.info.desktop;
    if (app.info.android) document.documentElement.dataset.shell = "android";
    applySettings(app.info.settings);
  } catch (e) { fail(e); }
  addEventListener("hashchange", route);
  addEventListener("resize", () => moveInk((location.hash.match(/^#\/(\w+)/) || [])[1] || "home"));
  if (!/^#\/\w+/.test(location.hash)) history.replaceState(null, "", "#/home");
  document.fonts?.ready.then(() => moveInk((location.hash.match(/^#\/(\w+)/) || [])[1] || "home"));
  route();
  // 各页 mount 时自己会 refreshNav（home.js:10 / review.js:72 等），
  // 这里不再额外发一次 home —— 一次 home 会把 400 天 logs 全量读进 Python 堆
  if (app.info.can_restart) {
    // 界面真正画出来了：告诉桌面程序这次的画面设置没问题（没报告就说明闪退或白屏，下次启动会自动换回）
    requestAnimationFrame(() => requestAnimationFrame(() => api("display_ok", { renderer: gpuRenderer().replace(/^未知$/, "") }).catch(() => {})));
  }
  if (app.info.display_reverted) toast("上次的画面设置（渲染方式 / 显卡）没能正常打开程序，已自动换回「自动」。", 7000);
  if (app.info.render_trial) confirmRender();
  // 内置的四套字体提前载入：不提前载入的话，每次打开程序后第一次遇到日语词时字体才开始读，
  // 文字会先用系统字体画一下再换过来，看起来像闪了一下
  setTimeout(() => {
    for (const f of ['700 1em "Shici Serif"', '700 1em "Shici Serif JP"', '500 1em "Shici Sans"', '500 1em "Shici Mono"']) document.fonts.load(f, "词あa").catch(() => {});
  }, 1200);
  // 自动检查更新：启动几秒后在后台问一次，有新版本才提示
  if (app.settings?.update_check) setTimeout(() => import("./update.js").then((m) => m.checkUpdate(false)), 4000);
  setTimeout(watchSync, 4000);
}
boot();
