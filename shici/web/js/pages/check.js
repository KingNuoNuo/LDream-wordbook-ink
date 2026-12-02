// 快速过词：把还没学的词一个个快速过一遍（像百词斩的词书自检）。
// 认识 → 当作已经掌握，过几周再复习确认一次；不认识 → 排到新词最前面先学。看完意思还可以改判。
import { api, speak } from "../api.js";
import { h, fill, icons, letters, defBlock, toast, fail, wait, ms } from "../ui.js";
import { app, refreshNav } from "../app.js";
import * as sfx from "../sfx.js";

const BATCH = 50;

export async function mount(root) {
  const req = app.quickReq || { source: null, title: "全部单词" };
  const S = { words: [], i: 0, total: 0, known: 0, unknown: 0, picked: null, busy: false, stage: null, skip: [] };
  const bar = h("i");
  const prog = h("b", { class: "num", text: "0 / 0" });
  const host = h("div", { class: "rv-host" });
  root.append(h("div", { class: "review quick" },
    h("div", { class: "rv-top rise" },
      h("div", { class: "rv-bar" }, bar),
      h("span", { class: "label", html: `<b>02</b> / CHECK<span class="sep">·</span>快速过词` }),
      h("div", { class: "rv-counts" }, h("span", {}, h("span", { class: "label", text: req.title }), prog),
        h("a", { class: "icon-btn", href: "#/library", title: "退出 (Esc)", "aria-label": "退出", html: icons.close }))),
    host));

  const setTop = () => {
    prog.textContent = `${Math.min(S.i + 1, S.words.length)} / ${S.words.length}`;
    bar.style.transform = `scaleX(${S.words.length ? S.i / S.words.length : 0})`;
  };

  async function swap(stage) {
    const old = S.stage;
    if (old) { old.classList.add("out"); setTimeout(() => old.remove(), ms(300)); await wait(180); }
    host.append(stage);
    S.stage = stage;
  }

  function card(w) {
    const reading = w.reading ? (w.lang === "ja" ? w.reading : `/${w.reading}/`) : "";
    const ans = h("div", { class: "qk-ans" }, h("div", { class: "rule red" }), defBlock(w.definition, 5, { class: "scroll" }));
    const verdict = h("div", { class: "qk-verdict" });
    const btns = h("div", { class: "qk-btns" },
      h("button", { class: "qk-b no", onclick: () => pick(false) }, h("b", { text: "不认识" }), h("kbd", { text: "←" })),
      h("button", { class: "qk-b yes", onclick: () => pick(true) }, h("b", { text: "认识" }), h("kbd", { text: "→" })));
    const next = h("div", { class: "qk-next" },
      h("button", { class: "btn ghost sm", onclick: () => flip() }, "改判"),
      h("button", { class: "btn sm", onclick: () => go() }, "下一个", h("kbd", { text: "SPACE" })));
    const stage = h("div", { class: "rv-stage qk" },
      h("div", { class: "qk-card" },
        h("span", { class: "label", text: w.lang === "ja" ? "JAPANESE · 日语" : "ENGLISH · 英语" }),
        h("h1", { class: "term" + (w.term.length > (w.lang === "ja" ? 6 : 13) ? " long" : ""), lang: w.lang }, letters(w.term)),
        h("div", { class: "reading" }, reading,
          h("button", { class: "icon-btn", "aria-label": "朗读", html: icons.speaker, onclick: () => speak(w.term, w.lang) })),
        verdict, ans),
      btns, next);
    stage._ans = ans; stage._verdict = verdict;
    return stage;
  }

  async function pick(known) {
    if (S.busy || S.picked !== null) return;
    const w = S.words[S.i];
    S.busy = true;
    try {
      await api("quick_mark", { id: w.id, known });
      S.picked = known;
      known ? S.known++ : S.unknown++;
      S.skip.push(w.id);  // 这次已经过过的词，“再过一组”时不再出现
      S.stage.classList.add("shown", known ? "is-yes" : "is-no");
      S.stage._verdict.textContent = known ? "认识：几周后再复习确认一次" : "不认识：排到新词最前面，先学它";
      sfx.play(known ? "good" : "again");
    } catch (e) { fail(e); }
    S.busy = false;
  }

  // 看了意思发现判错了：认识 ↔ 不认识
  async function flip() {
    if (S.busy || S.picked === null) return;
    const w = S.words[S.i];
    S.busy = true;
    try {
      if (S.picked) { await api("undo"); await api("quick_mark", { id: w.id, known: false }); S.known--; S.unknown++; }
      else { await api("quick_mark", { id: w.id, known: true }); S.unknown--; S.known++; }
      S.picked = !S.picked;
      S.stage.classList.toggle("is-yes", S.picked);
      S.stage.classList.toggle("is-no", !S.picked);
      S.stage._verdict.textContent = S.picked ? "认识：几周后再复习确认一次" : "不认识：排到新词最前面，先学它";
    } catch (e) { fail(e); }
    S.busy = false;
  }

  async function go() {
    if (S.busy || S.picked === null) return;
    S.i++; S.picked = null;
    setTop();
    if (S.i >= S.words.length) return done();
    await swap(card(S.words[S.i]));
  }

  function done() {
    refreshNav();
    const more = S.total - S.words.length;  // 这一组之外还没过的词
    swap(h("div", { class: "rv-stage" }, h("div", { class: "done" }, h("div", { class: "done-text" },
      h("span", { class: "label rise", html: "<b>02</b> / CHECK<span class=\"sep\">·</span>完成" }),
      h("h1", { class: "display rise", style: { "--i": 1 } }, S.words.length ? ["这一组", h("br"), "过完了。"] : ["没有", h("br"), "要过的词。"]),
      h("p", { class: "home-sub rise", style: { "--i": 2 }, text: S.words.length
        ? `认识 ${S.known} 个，几周后会再考一次确认；不认识 ${S.unknown} 个，已经排到新词最前面。`
        : "这里的词都学过了，或者还没有加词书。" }),
      h("div", { class: "done-gap", style: { height: "28px" } })),
      h("div", { class: "home-cta rise", style: { "--i": 4 } },
        S.words.length && more > 0 ? h("button", { class: "btn", onclick: () => start() }, "再过一组", h("span", { class: "arr", text: "→" })) : null,
        S.unknown ? h("a", { class: "btn" + (more > 0 ? " ghost" : ""), href: "#/review" }, "去学不认识的词") : null,
        h("a", { class: "btn ghost", href: "#/library" }, "回到词库")))));
  }

  async function start() {
    try {
      const r = await api("quick_list", { source: req.source, n: BATCH, skip: S.skip.slice(-5000) });
      Object.assign(S, { words: r.words, total: r.total, i: 0, known: 0, unknown: 0, picked: null });
      setTop();
      if (!r.words.length) return done();
      await swap(card(r.words[0]));
      if (!sessionStorage.getItem("qk-tip")) {
        try { sessionStorage.setItem("qk-tip", "1"); } catch { /* 无所谓 */ }
        toast("认识的直接标掉（几周后再确认一次），不认识的排到前面先学。看完意思可以改判", 5000);
      }
    } catch (e) { fail(e); }
  }

  app.keyHandler = (e, typing) => {
    if (typing) return false;
    const k = e.key;
    if (k === "Escape") { location.hash = "#/library"; return true; }
    if (S.picked === null) {
      if (k === "ArrowRight" || k === "l" || k === "2") { pick(true); return true; }
      if (k === "ArrowLeft" || k === "h" || k === "1") { pick(false); return true; }
      if (k === "r") { const w = S.words[S.i]; if (w) speak(w.term, w.lang); return true; }
    } else {
      if (k === " " || k === "Enter" || k === "ArrowRight") { go(); return true; }
      if (k === "Backspace" || k === "ArrowLeft") { flip(); return true; }
    }
    return false;
  };
  await start();
}
