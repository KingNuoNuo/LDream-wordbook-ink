// 闲时看词：手机闲着（充电、放在桌上）的时候，黑底暗字一个一个地轮流显示学过的词，顺便过过眼。
// 省电：纯黑底（OLED 屏黑色像素不发光）、字是暗灰色、换词之间画面完全静止；安卓上屏幕常亮但把亮度压到很低。
// 防烧屏：每个词出现的位置都稍微挪一下。点一下屏幕出现控制条，几秒后自己藏起来。
import { api, speak } from "../api.js";
import { h, fill } from "../ui.js";
import { app, restoreBars } from "../app.js";

const PREF_KEY = "shici.ambient";
const SPEEDS = [6, 10, 20];

function loadPrefs() {
  try { return { speed: 10, example: true, voice: false, ...JSON.parse(localStorage.getItem(PREF_KEY) || "{}") }; }
  catch { return { speed: 10, example: true, voice: false }; }
}
function savePrefs(p) { try { localStorage.setItem(PREF_KEY, JSON.stringify(p)); } catch { /* 不能存就算了 */ } }

export async function mount(root) {
  const pref = loadPrefs();
  const html = document.documentElement;
  html.classList.add("ambient-on");

  const clock = h("div", { class: "amb-clock" });
  const card = h("div", { class: "amb-card" });
  const count = h("span", { class: "amb-count" });
  const btn = (text, on, cls = "") => h("button", { class: "amb-btn " + cls, text, onclick: (e) => { e.stopPropagation(); on(); poke(); } });
  const speedBtn = btn("", () => { pref.speed = SPEEDS[(SPEEDS.indexOf(pref.speed) + 1) % SPEEDS.length]; savePrefs(pref); syncBtns(); restart(); });
  const exBtn = btn("", () => { pref.example = !pref.example; savePrefs(pref); syncBtns(); render(words[i], false); });
  const voiceBtn = btn("", () => { pref.voice = !pref.voice; savePrefs(pref); syncBtns(); if (pref.voice) say(); });
  const pauseBtn = btn("", () => { paused = !paused; syncBtns(); restart(); });
  const bar = h("div", { class: "amb-bar" },
    btn("退出", () => { location.hash = "#/home"; }, "exit"),
    h("div", { class: "amb-ctl" },
      btn("‹", () => step(-1), "arrow"), pauseBtn, btn("›", () => step(1), "arrow")),
    h("div", { class: "amb-ctl" }, speedBtn, exBtn, voiceBtn));
  const hint = h("div", { class: "amb-hint", text: "点一下屏幕可以暂停、换词或退出" });
  const el = h("div", { class: "ambient" }, clock, card, h("div", { class: "amb-foot" }, count), bar, hint);
  root.append(el);

  let words = [], i = 0, timer = 0, paused = false, barT = 0, lock = null, gone = false;
  const syncBtns = () => {
    speedBtn.textContent = `${pref.speed} 秒`;
    exBtn.textContent = pref.example ? "例句 开" : "例句 关";
    voiceBtn.textContent = pref.voice ? "朗读 开" : "朗读 关";
    pauseBtn.textContent = paused ? "继续" : "暂停";
    el.classList.toggle("paused", paused);
  };
  syncBtns();

  // 时钟：只到分钟，一分钟改一次
  let clockT = 0;
  const tick = () => {
    const d = new Date();
    clock.textContent = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    clockT = setTimeout(tick, 60000 - (Date.now() % 60000) + 50);
  };
  tick();

  // 屏幕常亮 + 调暗
  const keepAwake = async () => {
    if (window.ShiciAndroid?.ambient) { try { window.ShiciAndroid.ambient(true, 0.06); window.ShiciAndroid.setBars("#000000", "#000000", true); } catch { /* 旧版外壳 */ } return; }
    try { if (navigator.wakeLock && !document.hidden) lock = await navigator.wakeLock.request("screen"); } catch { lock = null; }
  };
  keepAwake();

  function render(w, move = true) {
    if (!w) return;
    const ex = pref.example && w.example;
    const reading = w.lang === "ja" && w.reading && w.reading !== w.term ? w.reading : "";
    const defs = (w.definition || "").split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 2);
    fill(card,
      h("div", { class: "amb-term", lang: w.lang, text: w.term }),
      reading ? h("div", { class: "amb-reading", lang: "ja", text: reading }) : null,
      defs.length ? h("div", { class: "amb-def" }, ...defs.map((t) => h("p", { text: t }))) : null,
      ex ? h("div", { class: "amb-ex" }, h("p", { class: "src", lang: w.lang, text: ex.en }), h("p", { text: ex.zh })) : null);
    if (move) {
      // 位置在中间附近随机挪一点：同一处的像素不会一直亮着
      const dx = (Math.random() * 2 - 1) * 9, dy = (Math.random() * 2 - 1) * 12;
      card.style.setProperty("--dx", dx.toFixed(1) + "vw");
      card.style.setProperty("--dy", dy.toFixed(1) + "vh");
    }
    count.textContent = `${i + 1} / ${words.length}`;
  }
  const say = () => { const w = words[i]; if (w && pref.voice && !document.hidden) speak(w.term, w.lang).catch(() => {}); };

  async function show(next) {
    if (gone || !words.length) return;
    card.classList.add("out");
    await new Promise((r) => setTimeout(r, 1100));
    if (gone) return;
    i = (next + words.length) % words.length;
    if (i === 0 && next >= words.length) await reload();
    render(words[i]);
    card.classList.remove("out");
    say();
  }
  function restart() {
    clearTimeout(timer);
    if (paused || gone || document.hidden) return;
    timer = setTimeout(async () => { await show(i + 1); restart(); }, pref.speed * 1000);
  }
  async function step(d) { clearTimeout(timer); await show(i + d); restart(); }

  async function reload() {
    try { const r = await api("ambient", { n: 150 }); if (r.words.length) words = r.words; return r; } catch { return null; }
  }

  // 点屏幕：显示控制条，4 秒后自己藏起来；控制条显示时鼠标指针也显示
  const poke = () => {
    el.classList.add("show-bar");
    clearTimeout(barT);
    barT = setTimeout(() => el.classList.remove("show-bar"), 4000);
  };
  el.addEventListener("click", (e) => { if (!e.target.closest(".amb-bar")) { if (el.classList.contains("show-bar")) { el.classList.remove("show-bar"); clearTimeout(barT); } else poke(); } });
  el.addEventListener("mousemove", () => { el.classList.add("cursor"); clearTimeout(el._ct); el._ct = setTimeout(() => el.classList.remove("cursor"), 2500); });

  const onVis = () => {
    if (document.hidden) { clearTimeout(timer); return; }
    keepAwake();
    restart();
  };
  document.addEventListener("visibilitychange", onVis);

  app.keyHandler = (e) => {
    const k = e.key;
    if (k === "Escape") { location.hash = "#/home"; return true; }
    if (k === "ArrowRight" || k === "ArrowDown") { step(1); return true; }
    if (k === "ArrowLeft" || k === "ArrowUp") { step(-1); return true; }
    if (k === " ") { paused = !paused; syncBtns(); restart(); poke(); return true; }
    return false;
  };

  const r = await reload();
  if (!words.length) {
    fill(card, h("div", { class: "amb-def" }, h("p", { text: "词库里还没有词。" }), h("p", { text: "先去词库加一本词书，再回来看。" })));
  } else {
    if (r && !r.learned) hint.textContent = "还没有学过的词，先给你看看要学的新词 · 点一下屏幕可以暂停、换词或退出";
    render(words[0]);
    say();
    restart();
  }
  setTimeout(() => hint.classList.add("gone"), 5000);

  return () => {
    gone = true;
    clearTimeout(timer); clearTimeout(barT); clearTimeout(clockT);
    document.removeEventListener("visibilitychange", onVis);
    html.classList.remove("ambient-on");
    if (window.ShiciAndroid?.ambient) { try { window.ShiciAndroid.ambient(false, -1); } catch { /* 旧版外壳 */ } restoreBars(); }
    try { lock?.release(); } catch { /* 已经释放了 */ }
  };
}
