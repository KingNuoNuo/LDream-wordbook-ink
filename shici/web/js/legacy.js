(() => {
  var __defProp = Object.defineProperty;
  var __defProps = Object.defineProperties;
  var __getOwnPropDescs = Object.getOwnPropertyDescriptors;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getOwnPropSymbols = Object.getOwnPropertySymbols;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __propIsEnum = Object.prototype.propertyIsEnumerable;
  var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
  var __spreadValues = (a, b) => {
    for (var prop in b || (b = {}))
      if (__hasOwnProp.call(b, prop))
        __defNormalProp(a, prop, b[prop]);
    if (__getOwnPropSymbols)
      for (var prop of __getOwnPropSymbols(b)) {
        if (__propIsEnum.call(b, prop))
          __defNormalProp(a, prop, b[prop]);
      }
    return a;
  };
  var __spreadProps = (a, b) => __defProps(a, __getOwnPropDescs(b));
  var __esm = (fn, res, err) => function __init() {
    if (err) throw err[0];
    try {
      return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
    } catch (e) {
      throw err = [e], e;
    }
  };
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };

  // shici/web/js/api.js
  var api_exports = {};
  __export(api_exports, {
    api: () => api,
    setVoiceRate: () => setVoiceRate,
    speak: () => speak
  });
  async function api(name, params) {
    const res = await fetch("/api/" + name, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Shici-Token": token },
      body: JSON.stringify(params || {})
    });
    const json = await res.json().catch(() => ({ ok: false, error: "连接不上程序后台" }));
    if (!json.ok) throw new Error(json.error || "出错了");
    return json.data;
  }
  function setVoiceRate(r) {
    var _a2, _b;
    rate = Number(r) || 1;
    try {
      (_b = (_a2 = window.ShiciAndroid) == null ? void 0 : _a2.setSpeechRate) == null ? void 0 : _b.call(_a2, rate);
    } catch (e) {
    }
  }
  function webSpeech(text, lang) {
    if (window.ShiciAndroid) return window.ShiciAndroid.speak(text, lang);
    if (!("speechSynthesis" in window)) return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang === "ja" ? "ja-JP" : "en-US";
    u.rate = 0.92 * rate;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  }
  function audioCtx() {
    if (!actx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      actx = new C({ latencyHint: "playback" });
      voiceOut = actx.createGain();
      voiceOut.connect(actx.destination);
    }
    if (actx.state === "suspended") actx.resume().catch(() => {
    });
    return actx;
  }
  function stopVoice() {
    if (playingEl) {
      playingEl.pause();
      playingEl = null;
    }
    if (!playing) return;
    const { src, gain } = playing, t = actx.currentTime;
    gain.gain.cancelScheduledValues(t);
    gain.gain.setValueAtTime(gain.gain.value, t);
    gain.gain.linearRampToValueAtTime(0, t + 0.015);
    try {
      src.stop(t + 0.02);
    } catch (e) {
    }
    playing = null;
  }
  async function playStretched(b64) {
    stopVoice();
    const el = new Audio("data:audio/mpeg;base64," + b64);
    el.preservesPitch = true;
    el.playbackRate = rate;
    playingEl = el;
    await el.play();
    await new Promise((res) => {
      el.onended = el.onpause = el.onerror = res;
    });
    if (playingEl === el) playingEl = null;
  }
  async function playClip(key, b64) {
    if (Math.abs(rate - 1) > 0.01) return playStretched(b64);
    const c = audioCtx();
    if (!c) throw new Error("no web audio");
    let buf = decoded.get(key);
    if (!buf) {
      const bytes = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
      buf = await c.decodeAudioData(bytes.buffer);
      decoded.set(key, buf);
      if (decoded.size > 12) decoded.delete(decoded.keys().next().value);
    }
    stopVoice();
    const src = c.createBufferSource(), gain = c.createGain(), t = c.currentTime + 0.01;
    src.buffer = buf;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(1, t + 4e-3);
    src.connect(gain).connect(voiceOut);
    src.start(t);
    const me = { src, gain };
    playing = me;
    await new Promise((res) => {
      src.onended = () => {
        if (playing === me) playing = null;
        res();
      };
    });
  }
  async function speak(text, lang = "en", kind = "word") {
    if (!text) return false;
    try {
      const web = webAudioOk && !!(window.AudioContext || window.webkitAudioContext);
      const r = await api("speak", { text, lang, kind, web });
      const name = (r.missing || lang) === "ja" ? "日语" : "英语";
      if (r.missing && r.kind === "sentence") {
        if (!warned["s" + r.missing]) {
          warned["s" + r.missing] = true;
          document.dispatchEvent(new CustomEvent("shici-toast", { detail: "例句发音要联网取一次（之后会存在本机），现在没取到，系统里也没有".concat(name, "语音。联网后再点一次就好。") }));
        }
      } else if (r.missing && !warned[r.missing]) {
        warned[r.missing] = true;
        document.dispatchEvent(new CustomEvent("shici-toast", { detail: "「".concat(text, "」不在内置语音包里，联网也没取到发音，系统里又没有").concat(name, "语音，所以读不出来。联网后再试一次就会缓存下来。") }));
      }
      if (r.handled) {
        if (r.source === "system") stopVoice();
        return false;
      }
      if (r.audio) {
        if (web) {
          try {
            await playClip("".concat(kind, "|").concat(lang, "|").concat(text, "|").concat(r.source), r.audio);
            return true;
          } catch (e) {
            webAudioOk = false;
            if (app_desktop()) {
              await api("speak", { text, lang, kind, web: false });
              return false;
            }
          }
        }
        if (audio) audio.pause();
        const el = audio = new Audio("data:audio/mpeg;base64," + r.audio);
        el.playbackRate = rate;
        try {
          await el.play();
          await new Promise((res) => {
            el.onended = el.onpause = res;
          });
          return true;
        } catch (e) {
          webSpeech(text, lang);
          return false;
        }
      }
      webSpeech(text, lang);
      return false;
    } catch (e) {
      webSpeech(text, lang);
      return false;
    }
  }
  var token, qToken, m, audio, warned, rate, app_desktop, actx, voiceOut, playing, webAudioOk, decoded, playingEl;
  var init_api = __esm({
    "shici/web/js/api.js"() {
      token = sessionStorage.getItem("shici-token") || "";
      qToken = new URLSearchParams(location.search).get("token") || new URLSearchParams(location.search).get("t") || "";
      m = location.hash.match(/^#t=([\w-]+)/);
      if (m || qToken) {
        token = m ? m[1] : qToken;
        sessionStorage.setItem("shici-token", token);
        if (m) history.replaceState(null, "", location.pathname + location.search + "#/home");
      }
      audio = null;
      warned = {};
      rate = 1;
      app_desktop = () => !!window.__shiciDesktop;
      actx = null;
      voiceOut = null;
      playing = null;
      webAudioOk = true;
      decoded = /* @__PURE__ */ new Map();
      playingEl = null;
    }
  });

  // shici/web/js/fonts.js
  function family(value, userFonts, slot) {
    const [kind, ...rest] = (value || "").split(":");
    const val = rest.join(":");
    const fb = slot === "title" ? SERIF_FALLBACK : SANS_FALLBACK;
    if (kind === "builtin") return val === "serif" ? SERIF_FALLBACK : SANS_FALLBACK;
    if (kind === "system" && val) return "".concat(quote(val), ", ").concat(fb);
    if (kind === "user" && userFonts.some((f) => f.id === val)) return '"ShiciUser-'.concat(val, '", ').concat(fb);
    return null;
  }
  function applyFonts(settings, userFonts = []) {
    let el = document.getElementById("shici-fonts");
    if (!el) {
      el = document.createElement("style");
      el.id = "shici-fonts";
      document.head.append(el);
    }
    const faces = userFonts.map((f) => '@font-face { font-family: "ShiciUser-'.concat(f.id, '"; src: url("/userfonts/').concat(f.file, '") format("').concat(f.format, '"); font-display: swap; }'));
    const title = family(settings.font_title, userFonts, "title"), body = family(settings.font_body, userFonts, "body");
    const vars = [];
    if (title) vars.push("--serif: ".concat(title, " !important;"), "--serif-ja: ".concat(title, " !important;"));
    if (body) vars.push("--sans: ".concat(body, " !important;"));
    el.textContent = faces.join("\n") + (vars.length ? "\nhtml[data-palette] { ".concat(vars.join(" "), " }") : "");
  }
  var SERIF_FALLBACK, SANS_FALLBACK, quote;
  var init_fonts = __esm({
    "shici/web/js/fonts.js"() {
      SERIF_FALLBACK = '"Shici Serif", "Noto Serif SC", "Source Han Serif SC", "Songti SC", "SimSun", serif';
      SANS_FALLBACK = '"Shici Sans", "Inter", "Microsoft YaHei UI", "Microsoft YaHei", "PingFang SC", "Hiragino Sans", "Yu Gothic UI", "Noto Sans CJK SC", sans-serif';
      quote = (name) => '"'.concat(String(name).replace(/["\\\n]/g, ""), '"');
    }
  });

  // shici/web/js/sfx.js
  var sfx_exports = {};
  __export(sfx_exports, {
    SETS: () => SETS,
    buzz: () => buzz,
    configure: () => configure,
    play: () => play,
    schedule: () => schedule
  });
  function configure(s) {
    var _a2, _b;
    state.on = !!s.sfx;
    state.haptic = !!s.haptic && !!((_a2 = window.ShiciAndroid) == null ? void 0 : _a2.vibrate);
    state.set = SETS[s.sfx_set] ? s.sfx_set : "wood";
    state.vol = Math.max(0, Math.min(1, ((_b = s.sfx_volume) != null ? _b : 60) / 100));
    if (master) master.gain.value = state.vol;
  }
  function noise(c) {
    if (noiseBuf && noiseBuf.sampleRate === c.sampleRate) return noiseBuf;
    const buf = c.createBuffer(1, Math.floor(c.sampleRate * 0.25), c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return noiseBuf = buf;
  }
  function strike(c, out, def, t, mul, vel, len) {
    const tone = (f, to, dur, gain, type) => {
      const o = c.createOscillator(), g = c.createGain();
      o.type = type || "sine";
      o.frequency.setValueAtTime(f * mul, t);
      if (to !== f) o.frequency.exponentialRampToValueAtTime(to * mul, t + dur * len * 0.7);
      g.gain.setValueAtTime(1e-4, t);
      g.gain.exponentialRampToValueAtTime(gain * vel, t + 4e-3);
      g.gain.exponentialRampToValueAtTime(1e-4, t + dur * len);
      o.connect(g).connect(out);
      o.start(t);
      o.stop(t + dur * len + 0.02);
    };
    const b = def.body;
    tone(b.f, b.to, b.dur, b.gain, b.type);
    for (const hm of def.harm) tone(b.f * hm.mul, b.to * hm.mul, hm.dur, hm.gain, "sine");
    if (def.noise.gain > 0) {
      const n = def.noise, src = c.createBufferSource(), flt = c.createBiquadFilter(), g = c.createGain();
      src.buffer = noise(c);
      flt.type = n.type;
      flt.frequency.value = n.f * Math.sqrt(mul);
      flt.Q.value = n.q;
      g.gain.setValueAtTime(n.gain * vel, t);
      g.gain.exponentialRampToValueAtTime(1e-4, t + n.dur * len);
      src.connect(flt).connect(g).connect(out);
      src.start(t);
      src.stop(t + n.dur * len + 0.02);
    }
  }
  function schedule(c, out, event, set, t0) {
    const def = SETS[set] || SETS.wood;
    for (const [dt, mul, vel, len] of EVENTS[event] || EVENTS.tap) strike(c, out, def, t0 + dt, mul, vel, len);
  }
  function buzz(event) {
    try {
      window.ShiciAndroid.vibrate(event);
    } catch (e) {
    }
  }
  function play(event, { set, force } = {}) {
    if (state.haptic && !force) buzz(event);
    if (!state.on && !force) return;
    try {
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        master = ctx.createGain();
        master.gain.value = state.vol;
        master.connect(ctx.destination);
      }
      if (ctx.state === "suspended") ctx.resume();
      const now = ctx.currentTime;
      if (force) {
        if (preview) {
          preview.gain.cancelScheduledValues(now);
          preview.gain.setValueAtTime(preview.gain.value, now);
          preview.gain.linearRampToValueAtTime(0, now + 0.04);
        }
        preview = ctx.createGain();
        preview.connect(master);
        schedule(ctx, preview, event, set || state.set, now + 0.045);
        return;
      }
      schedule(ctx, master, event, set || state.set, now + 5e-3);
    } catch (e) {
    }
  }
  var ctx, master, noiseBuf, state, SETS, EVENTS, preview;
  var init_sfx = __esm({
    "shici/web/js/sfx.js"() {
      ctx = null;
      master = null;
      noiseBuf = null;
      state = { on: false, set: "wood", vol: 0.6 };
      SETS = {
        wood: { name: "木质", body: { f: 196, to: 150, dur: 0.11, gain: 0.55, type: "sine" }, harm: [{ mul: 2.76, gain: 0.12, dur: 0.05 }], noise: { gain: 0.22, f: 1400, q: 1.2, dur: 0.018, type: "bandpass" } },
        felt: { name: "毛毡", body: { f: 98, to: 72, dur: 0.17, gain: 0.72, type: "sine" }, harm: [{ mul: 2, gain: 0.08, dur: 0.07 }], noise: { gain: 0.1, f: 320, q: 0.7, dur: 0.04, type: "lowpass" } },
        stone: { name: "石子", body: { f: 300, to: 268, dur: 0.07, gain: 0.5, type: "triangle" }, harm: [{ mul: 1.52, gain: 0.26, dur: 0.05 }], noise: { gain: 0.42, f: 2600, q: 2, dur: 0.012, type: "bandpass" } },
        keys: { name: "键盘", body: { f: 128, to: 104, dur: 0.07, gain: 0.5, type: "sine" }, harm: [], noise: { gain: 0.38, f: 900, q: 0.8, dur: 0.03, type: "lowpass" } },
        glass: { name: "玻璃", body: { f: 880, to: 880, dur: 0.32, gain: 0.22, type: "sine" }, harm: [{ mul: 1.5, gain: 0.1, dur: 0.26 }, { mul: 2.01, gain: 0.05, dur: 0.18 }], noise: { gain: 0.05, f: 5e3, q: 3, dur: 8e-3, type: "bandpass" } }
      };
      EVENTS = {
        tap: [[0, 1, 0.5, 0.8]],
        toggle: [[0, 1.06, 0.5, 0.7]],
        flip: [[0, 1.12, 0.75, 1]],
        again: [[0, 0.84, 0.9, 1.1], [0.09, 0.7, 0.75, 1.3]],
        hard: [[0, 0.94, 0.85, 1]],
        good: [[0, 1.19, 0.9, 1]],
        easy: [[0, 1.19, 0.8, 1], [0.07, 1.5, 0.8, 1.1]],
        ok: [[0, 1.19, 0.8, 1], [0.08, 1.5, 0.85, 1.2]],
        error: [[0, 0.8, 0.9, 1.1], [0.1, 0.8, 0.7, 1.1]],
        done: [[0, 1, 0.8, 1.2], [0.13, 1.26, 0.8, 1.2], [0.26, 1.5, 0.9, 1.9]]
      };
      preview = null;
      document.addEventListener("pointerdown", (e) => {
        var _a2, _b;
        if (!state.on && !state.haptic) return;
        const el = (_b = (_a2 = e.target).closest) == null ? void 0 : _b.call(_a2, "button, a, .book, .book-pick, [role=switch], .drop");
        if (!el || el.disabled || el.closest("[data-sfx=none]")) return;
        play(el.matches("[role=switch]") ? "toggle" : "tap");
      }, true);
    }
  });

  // shici/web/js/ui.js
  function h(tag, attrs, ...kids) {
    const el = tag === "svg" || (attrs == null ? void 0 : attrs.svg) ? document.createElementNS("http://www.w3.org/2000/svg", tag) : document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false || k === "svg") continue;
      if (k === "class") el.setAttribute("class", v);
      else if (k === "text") el.textContent = v;
      else if (k === "html") el.innerHTML = v;
      else if (k === "style" && typeof v === "object") for (const [p, val] of Object.entries(v)) el.style.setProperty(p, val);
      else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? "" : v);
    }
    for (const kid of kids.flat(Infinity)) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(kid));
    return el;
  }
  function fill(el, ...kids) {
    el.replaceChildren(...kids.flat(Infinity).filter((k) => k != null && k !== false));
    return el;
  }
  function toast(msg, life = 2600) {
    const el = h("div", { class: "toast", text: msg });
    $("#toasts").append(el);
    setTimeout(() => exit(el, [{ opacity: 0, transform: "translate3d(0, 8px, 0)" }], 320).then(() => el.remove()), life);
  }
  function exit(el, to, dur, easing = "cubic-bezier(.4, 0, .9, .6)") {
    const d = ms(dur);
    const cs = getComputedStyle(el);
    const from = { opacity: cs.opacity, transform: cs.transform === "none" ? "none" : cs.transform };
    el.style.animation = "none";
    if (!d || !el.animate) return Promise.resolve();
    const anim = el.animate([from, ...to], { duration: d, easing, fill: "forwards" });
    return anim.finished.catch(() => {
    });
  }
  function startWhenPainted(...els2) {
    els2.forEach((el) => el.style.animationPlayState = "paused");
    requestAnimationFrame(() => requestAnimationFrame(() => els2.forEach((el) => el.style.animationPlayState = "running")));
  }
  function closeTopLayer() {
    if (!layers.length) return false;
    layers[layers.length - 1]();
    return true;
  }
  function openLayer(kind, build2, opts = {}) {
    const layer = $("#layer");
    const scrim = h("div", { class: "scrim" });
    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      layers.splice(layers.indexOf(close), 1);
      scrim.style.pointerEvents = box.style.pointerEvents = "none";
      const slide = kind === "drawer" || kind === "sheet";
      const out = kind === "drawer" ? exit(box, [{ transform: "translate3d(100%, 0, 0)" }], 380, "cubic-bezier(.55, 0, .75, .25)") : kind === "sheet" ? exit(box, [{ transform: "translate3d(0, 100%, 0)" }], 340, "cubic-bezier(.55, 0, .75, .25)") : exit(box, [{ opacity: 0, transform: "translate(-50%, calc(-50% + 14px)) scale(.985)" }], 240);
      exit(scrim, [{ opacity: 0 }], slide ? 360 : 240, "ease-out");
      out.then(() => {
        var _a2;
        scrim.remove();
        box.remove();
        (_a2 = opts.onClose) == null ? void 0 : _a2.call(opts);
      });
    };
    const box = h("div", { class: kind, role: "dialog", "aria-modal": "true", tabindex: -1, style: opts.width ? { "--w": opts.width } : null }, build2(close));
    const depth = layers.length;
    scrim.style.zIndex = String(100 + depth * 10);
    box.style.zIndex = String(101 + depth * 10);
    scrim.addEventListener("click", close);
    layers.push(close);
    layer.append(scrim, box);
    startWhenPainted(scrim, box);
    setTimeout(() => {
      var _a2;
      const el = box.querySelector("[autofocus]") || box;
      if (el.tagName === "BUTTON") {
        el.dataset.quietFocus = "";
        const loud = (e) => {
          if (e.key !== "Enter" && e.key !== " ") {
            delete el.dataset.quietFocus;
            removeEventListener("keydown", loud, true);
          }
        };
        addEventListener("keydown", loud, true);
      }
      (_a2 = el.focus) == null ? void 0 : _a2.call(el, { preventScroll: true });
    }, 60);
    return { close, box };
  }
  function ask(title, text, { ok = "确定", danger = false } = {}) {
    return new Promise((resolve) => {
      let answer = false;
      openLayer("modal", (close) => [
        h("div", { class: "modal-head" }, h("h3", { class: "h3", style: { "font-size": "22px" }, text: title })),
        h("div", { class: "modal-body" }, h("p", { class: "mute", text })),
        h(
          "div",
          { class: "modal-foot" },
          h("button", { class: "btn ghost sm", onclick: close }, "取消"),
          h("button", { class: "btn sm" + (danger ? " danger" : ""), autofocus: true, onclick: () => {
            answer = true;
            close();
          } }, ok)
        )
      ], { width: "440px", onClose: () => resolve(answer) });
    });
  }
  function countUp(el, to, { dur = 1100, fmt = (v) => Math.round(v).toLocaleString("en-US") } = {}) {
    if (reduced() || !isFinite(to)) {
      el.textContent = fmt(to);
      return;
    }
    const t0 = performance.now();
    const step = (t) => {
      const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 4);
      el.textContent = fmt(to * e);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  function bindTips(root) {
    if (!tipEl) {
      tipEl = h("div", { class: "tip" });
      document.body.append(tipEl);
    }
    root.addEventListener("mousemove", (e) => {
      var _a2, _b;
      const t = (_b = (_a2 = e.target).closest) == null ? void 0 : _b.call(_a2, "[data-tip]");
      if (!t) return tipEl.classList.remove("show");
      tipEl.innerHTML = t.dataset.tip;
      tipEl.style.left = Math.max(70, Math.min(innerWidth - 70, e.clientX)) + "px";
      tipEl.style.top = e.clientY + "px";
      tipEl.classList.add("show");
    });
    root.addEventListener("mouseleave", () => tipEl.classList.remove("show"));
  }
  function letters(text) {
    let n = 0;
    const out = [];
    text.split(" ").forEach((w, k) => {
      if (k) out.push(" ");
      if (w) out.push(h("span", { class: "w" }, [...w].map((c) => h("span", { class: "ch" }, h("i", { style: { "--n": n++ }, text: c })))));
    });
    return out;
  }
  function fitTerm(el) {
    if (!el || !el.isConnected) return;
    el.style.fontSize = "";
    const box = el.clientWidth;
    if (!box) return;
    let widest = 0;
    const groups = el.querySelectorAll(".w");
    if (groups.length) groups.forEach((g) => {
      widest = Math.max(widest, g.scrollWidth);
    });
    else if (!/\s/.test(el.textContent.trim())) {
      const r = document.createRange();
      r.selectNodeContents(el);
      widest = r.getBoundingClientRect().width;
    }
    if (widest > box + 1) {
      const fs = parseFloat(getComputedStyle(el).fontSize);
      el.style.fontSize = Math.floor(fs * box / widest * 0.98) + "px";
    }
  }
  function fitTerms(root = document) {
    root.querySelectorAll(".term").forEach(fitTerm);
  }
  function defLines(definition, max = 6) {
    const lines = (definition || "").split("\n").map((s) => s.trim()).filter(Boolean).slice(0, max);
    if (!lines.length) return [h("p", { class: "mute", text: "还没有释义，可以在词库里补上。" })];
    return lines.map((ln, i) => {
      const m2 = ln.match(/^((?:[a-z]{1,5}\.)(?:\s*[/&]\s*[a-z]{1,5}\.)*|\[[^\]]{1,6}\])\s*(.+)$/i);
      return h("div", { class: "def rise", style: { "--i": i } }, h("span", { class: "pos", text: m2 ? m2[1].replace(/\s/g, "") : "" }), h("span", { text: m2 ? m2[2] : ln }));
    });
  }
  function defBlock(definition, max = 6, attrs = {}) {
    const lines = defLines(definition, max);
    const plain = !lines.some((el) => {
      var _a2, _b;
      return (_b = (_a2 = el.querySelector) == null ? void 0 : _a2.call(el, ".pos")) == null ? void 0 : _b.textContent;
    });
    return h("div", __spreadProps(__spreadValues({}, attrs), { class: "defs ".concat(attrs.class || "").concat(plain ? " plain" : "") }), lines);
  }
  function exampleEl(ex, term, lang = "en") {
    const p = h("p", { lang: lang === "ja" ? "ja" : null });
    const hit = (start, len) => {
      p.append(ex.en.slice(0, start), h("mark", { text: ex.en.slice(start, start + len) }), ex.en.slice(start + len));
    };
    if (lang === "ja") {
      let stem = term.replace(/[()（）～〜]/g, ""), at = ex.en.indexOf(stem);
      while (at < 0 && stem.length > 1) {
        stem = stem.slice(0, -1);
        at = ex.en.indexOf(stem);
      }
      if (at >= 0 && (stem.length > 1 || /[\u3400-\u9fff]/.test(stem))) hit(at, stem.length);
      else p.append(ex.en);
    } else {
      const stem = term.length > 4 ? term.slice(0, -2) : term;
      const re = new RegExp("\\b(" + stem.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "[a-z]*)", "gi");
      let last = 0, m2;
      while (m2 = re.exec(ex.en)) {
        p.append(ex.en.slice(last, m2.index), h("mark", { text: m2[1] }));
        last = m2.index + m2[1].length;
      }
      p.append(ex.en.slice(last));
    }
    const say = h("button", { class: "ex-say", type: "button", title: "朗读例句", "aria-label": "朗读例句", html: icons.speaker });
    say.addEventListener("click", async (e) => {
      e.stopPropagation();
      say.classList.add("playing");
      const { speak: speak2 } = await Promise.resolve().then(() => (init_api(), api_exports));
      const waited = await speak2(ex.en, lang, "sentence");
      setTimeout(() => say.classList.remove("playing"), waited ? 0 : ms(1400));
    });
    p.append(" ", say);
    bindPeek(p, ex.en, lang);
    const box = h("div", { class: "ex" });
    let tag = null;
    if (ex.mt) {
      tag = h(ex.sid != null ? "button" : "span", {
        class: "mt-tag",
        type: "button",
        text: "机翻",
        title: ex.sid != null ? "这句译文是机器翻译的，仅供参考。翻得不好的话，点一下可以隐藏这条例句" : "这句译文是机器翻译的，仅供参考"
      });
      if (ex.sid != null) tag.addEventListener("click", (e) => {
        e.stopPropagation();
        const ask2 = h(
          "span",
          { class: "mt-ask" },
          "隐藏这条例句？",
          h("button", { type: "button", class: "yes", text: "隐藏", onclick: async (ev) => {
            ev.stopPropagation();
            try {
              const { api: api2 } = await Promise.resolve().then(() => (init_api(), api_exports));
              await api2("example_hide", { lang, sid: ex.sid });
              box.style.height = box.offsetHeight + "px";
              box.classList.add("ex-gone");
              requestAnimationFrame(() => {
                box.style.height = "0px";
              });
              setTimeout(() => box.remove(), ms(420));
              toast("这条例句不会再出现了，可以在设置 → 词典里恢复");
            } catch (err) {
              fail(err);
            }
          } }),
          h("button", { type: "button", text: "算了", onclick: (ev) => {
            ev.stopPropagation();
            ask2.replaceWith(tag);
          } })
        );
        tag.replaceWith(ask2);
      });
    }
    const tr = ex.zh ? h("p", { lang: /[\u3040-\u30ff]/.test(ex.zh) ? "ja" : null }, ex.zh, tag) : null;
    box.append(p);
    if (tr) box.append(tr);
    return box;
  }
  function textIndexAt(p, x, y) {
    var _a2;
    const r = (_a2 = document.caretRangeFromPoint) == null ? void 0 : _a2.call(document, x, y);
    if (!r || r.startContainer.nodeType !== 3 || !p.contains(r.startContainer) || r.startContainer.parentElement.closest(".ex-say")) return -1;
    let idx = 0, n;
    const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
    while (n = walker.nextNode()) {
      if (n === r.startContainer) return idx + r.startOffset;
      idx += n.data.length;
    }
    return -1;
  }
  function rangeOf(p, a, b) {
    const r = document.createRange();
    let idx = 0, n, set = 0;
    const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
    while ((n = walker.nextNode()) && set < 2) {
      const len = n.data.length;
      if (!set && a < idx + len) {
        r.setStart(n, a - idx);
        set = 1;
      }
      if (set === 1 && b <= idx + len) {
        r.setEnd(n, b - idx);
        set = 2;
      }
      idx += len;
    }
    return set === 2 ? r : null;
  }
  function bindPeek(p, text, lang) {
    let timer = 0, sx = 0, sy = 0, fired = false;
    const cancel = () => clearTimeout(timer);
    p.classList.add("peekable");
    p.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || e.target.closest(".ex-say")) return;
      sx = e.clientX;
      sy = e.clientY;
      fired = false;
      cancel();
      timer = setTimeout(() => {
        fired = true;
        showPeek(p, text, lang, sx, sy);
      }, 430);
    });
    p.addEventListener("pointermove", (e) => {
      if (Math.hypot(e.clientX - sx, e.clientY - sy) > 9) cancel();
    });
    for (const ev of ["pointerup", "pointercancel", "pointerleave"]) p.addEventListener(ev, cancel);
    p.addEventListener("click", (e) => {
      if (fired) {
        e.stopPropagation();
        e.preventDefault();
        fired = false;
      }
    }, true);
    p.addEventListener("contextmenu", (e) => e.preventDefault());
    p.addEventListener("dblclick", (e) => {
      var _a2;
      if (e.target.closest(".ex-say")) return;
      (_a2 = getSelection()) == null ? void 0 : _a2.removeAllRanges();
      showPeek(p, text, lang, e.clientX, e.clientY);
    });
  }
  async function showPeek(p, text, lang, x, y) {
    var _a2;
    let at = textIndexAt(p, x, y);
    if (at < 0) return;
    if (at >= text.length || /[\s.,!?;:"'。、！？「」（）]/.test(text[at] || "")) at = Math.max(0, at - 1);
    const { api: api2 } = await Promise.resolve().then(() => (init_api(), api_exports));
    let r;
    try {
      r = await api2("peek", { lang, text, index: at });
    } catch (e) {
      return;
    }
    if (!r.entries.length) {
      toast("词典里没有找到这个词");
      return;
    }
    peekClose == null ? void 0 : peekClose();
    const { play: play2 } = await Promise.resolve().then(() => (init_sfx(), sfx_exports));
    play2("tap");
    const marks = [];
    const range = ((_a2 = r.span) == null ? void 0 : _a2.length) ? rangeOf(p, r.span[0], r.span[1]) : null;
    const rects = range ? [...range.getClientRects()] : [{ left: x - 10, top: y - 12, width: 20, height: 24, right: x + 10, bottom: y + 12 }];
    for (const rc of rects) {
      marks.push(document.body.appendChild(h("div", { class: "peek-mark", style: {
        left: rc.left - 3 + "px",
        top: rc.top - 1 + "px",
        width: rc.width + 6 + "px",
        height: rc.height + 2 + "px"
      } })));
    }
    const box = h("div", { class: "peek", role: "dialog" });
    let cur = 0;
    const paint2 = () => {
      const e = r.entries[cur];
      const say = h("button", { class: "peek-say", type: "button", "aria-label": "发音", html: icons.speaker, onclick: async () => {
        const { speak: speak2 } = await Promise.resolve().then(() => (init_api(), api_exports));
        speak2(e.word, lang);
      } });
      const add = h("button", {
        class: "btn sm" + (e.exists ? " ghost" : ""),
        type: "button",
        disabled: e.exists ? "" : null,
        text: e.exists ? "已在词库" : "加入词库",
        onclick: async () => {
          try {
            await api2("add_word", { term: e.word, lang });
            e.exists = true;
            paint2();
            toast("已把「".concat(e.word, "」加入词库"));
            document.dispatchEvent(new CustomEvent("shici-words"));
          } catch (err) {
            toast(err.message || String(err));
          }
        }
      });
      fill(
        box,
        r.entries.length > 1 ? h("div", { class: "peek-chips" }, r.entries.map((x2, i) => h("button", { type: "button", class: "peek-chip" + (i === cur ? " on" : ""), text: x2.word, onclick: () => {
          cur = i;
          paint2();
        } }))) : null,
        h(
          "div",
          { class: "peek-head" },
          h("b", { class: "peek-word", lang: lang === "ja" ? "ja" : null, text: e.word }),
          e.phonetic ? h("span", { class: "peek-ph", lang: lang === "ja" ? "ja" : null, text: lang === "ja" ? e.phonetic : "/".concat(e.phonetic, "/") }) : null,
          say
        ),
        defBlock(e.translation, 3, { class: "peek-def" }),
        h("div", { class: "peek-foot" }, add)
      );
    };
    paint2();
    box.style.visibility = "hidden";
    document.body.append(box);
    const place = () => {
      const rc = rects[0], W = innerWidth, H = innerHeight;
      const bw = Math.min(340, W - 24);
      box.style.width = bw + "px";
      const bh = box.offsetHeight;
      const left = Math.max(12, Math.min(W - bw - 12, rc.left + rc.width / 2 - bw / 2));
      const above = rc.top - bh - 12 > 8;
      const top = above ? rc.top - bh - 12 : Math.min(H - bh - 8, rc.bottom + 12);
      box.style.left = left + "px";
      box.style.top = top + "px";
      box.style.setProperty("--ax", Math.max(18, Math.min(bw - 18, rc.left + rc.width / 2 - left)) + "px");
      box.classList.toggle("below", !above);
    };
    place();
    box.style.visibility = "";
    const close = () => {
      if (peekClose !== close) return;
      peekClose = null;
      layers.splice(layers.indexOf(close), 1);
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("scroll", close, true);
      removeEventListener("resize", close);
      removeEventListener("keydown", esc, true);
      box.classList.add("out");
      marks.forEach((m2) => m2.remove());
      setTimeout(() => box.remove(), reduced() ? 0 : 160);
    };
    const outside = (e) => {
      if (!box.contains(e.target)) close();
    };
    const esc = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        close();
      }
    };
    peekClose = close;
    layers.push(close);
    setTimeout(() => {
      document.addEventListener("pointerdown", outside, true);
      document.addEventListener("scroll", close, true);
      addEventListener("resize", close);
      addEventListener("keydown", esc, true);
    }, 0);
  }
  function fmtDue(ts, now) {
    if (!ts) return "—";
    const d = (ts - now) / 86400;
    if (d <= 0) return "到期";
    if (d < 1) return d * 24 < 1 ? Math.max(1, Math.round(d * 1440)) + " 分钟" : Math.round(d * 24) + " 小时";
    if (d < 30.5) return Math.round(d) + " 天";
    if (d < 365) return (d / 30.4).toFixed(1).replace(/\.0$/, "") + " 个月";
    return (d / 365).toFixed(1).replace(/\.0$/, "") + " 年";
  }
  function gpuRenderer() {
    var _a2;
    try {
      const gl = document.createElement("canvas").getContext("webgl");
      const ext = gl && gl.getExtension("WEBGL_debug_renderer_info");
      let r = gl ? gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) : "";
      (_a2 = gl == null ? void 0 : gl.getExtension("WEBGL_lose_context")) == null ? void 0 : _a2.loseContext();
      const m2 = r.match(/^ANGLE \((.*)\)$/);
      if (m2) r = m2[1].split(", ").length >= 2 ? m2[1].split(", ")[1] : m2[1];
      return r.replace(/\s*\(0x[0-9a-f]+\)/i, "").replace(/\s+(Direct3D\d+|OpenGL).*$/i, "").replace(/\/PCIe.*$/i, "").trim() || "未知";
    } catch (e) {
      return "未知";
    }
  }
  function wordExtras(it, compact = false) {
    var _a2, _b, _c, _d;
    const r = it.roots, rel = it.related;
    const rows = [];
    const words = (list, n) => h("span", { class: "wx-words" }, list.slice(0, n).map((x) => h("span", { class: "wx-w" }, h("b", { text: x.w }), x.g ? h("i", { text: x.g }) : null)));
    if (r && ((_a2 = r.parts) == null ? void 0 : _a2.length)) {
      const show = (p) => p.k === "p" ? p.t + "-" : p.k === "s" ? "-" + p.t : p.t;
      const parts = [];
      r.parts.forEach((p, i) => {
        if (i) parts.push(h("span", { class: "wx-plus", text: "+" }));
        parts.push(h("span", { class: "wx-part k-" + p.k }, h("b", { text: show(p) }), p.m ? h("i", { text: p.m }) : null));
      });
      rows.push(h("div", { class: "wx-row" }, h("span", { class: "wx-k", text: "词根" }), h("span", { class: "wx-parts" }, parts)));
      if ((_b = r.family) == null ? void 0 : _b.length) rows.push(h("div", { class: "wx-row fam" }, h("span", { class: "wx-k", text: "同根" }), words(r.family, compact ? 4 : 6)));
    }
    if ((_c = rel == null ? void 0 : rel.syn) == null ? void 0 : _c.length) rows.push(h("div", { class: "wx-row" }, h("span", { class: "wx-k", text: "近义" }), words(rel.syn, compact ? 4 : 6)));
    if ((_d = rel == null ? void 0 : rel.ant) == null ? void 0 : _d.length) rows.push(h("div", { class: "wx-row" }, h("span", { class: "wx-k", text: "反义" }), words(rel.ant, compact ? 3 : 4)));
    return rows.length ? h("div", { class: "wx" + (compact ? " compact" : "") }, rows) : null;
  }
  var $, $$, I, icons, reduced, ms, wait, EASE, fail, layers, layerOpen, tipEl, peekClose, pct, STATUS, debounce;
  var init_ui = __esm({
    "shici/web/js/ui.js"() {
      $ = (sel, root = document) => root.querySelector(sel);
      $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
      I = (d, extra = "") => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" '.concat(extra, ">").concat(d, "</svg>");
      icons = {
        speaker: I('<path d="M4 9.5v5h3.5L12 18V6L7.5 9.5H4z"/><path d="M15.5 9a4 4 0 0 1 0 6"/><path d="M18 6.5a7.5 7.5 0 0 1 0 11"/>'),
        close: I('<path d="M6 6l12 12M18 6L6 18"/>'),
        search: I('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/>'),
        upload: I('<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>'),
        moon: I('<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>'),
        sun: I('<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/>'),
        undo: I('<path d="M9.5 4.75L4.75 9.5l4.75 4.75"/><path d="M4.75 9.5h8.75a4.75 4.75 0 0 1 0 9.5h-3.75"/>')
        // 和关闭图标一样大、居中，整个图形在 24×24 以内（以前尾巴超出被裁掉）
      };
      reduced = () => document.documentElement.dataset.motion === "reduced" || document.documentElement.classList.contains("quiet") || matchMedia("(prefers-reduced-motion: reduce)").matches;
      ms = (n) => reduced() ? 0 : n;
      wait = (n) => new Promise((r) => setTimeout(r, ms(n)));
      EASE = "cubic-bezier(.22,1,.36,1)";
      fail = (e) => toast((e == null ? void 0 : e.message) || String(e), 4200);
      layers = [];
      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && layers.length) {
          e.stopPropagation();
          e.preventDefault();
          layers[layers.length - 1]();
        }
      }, true);
      layerOpen = () => $("#layer").childElementCount > 0;
      peekClose = null;
      pct = (v, digits = 0) => v == null ? "—" : (v * 100).toFixed(digits) + "%";
      STATUS = { new: "未学", learning: "学习中", young: "复习中", mature: "已掌握", suspended: "已搁置" };
      debounce = (fn, t = 220) => {
        let id;
        return (...a) => {
          clearTimeout(id);
          id = setTimeout(() => fn(...a), t);
        };
      };
    }
  });

  // shici/web/js/eink.js
  function registerTurn(fn) {
    turnHandler = fn;
    return () => {
      if (turnHandler === fn) turnHandler = null;
    };
  }
  function setFoot(part) {
    Object.assign(foot, part || {});
    paint();
  }
  function currentChapter() {
    const name = (location.hash.match(/^#\/(\w+)/) || [])[1] || "home";
    return CHAPTERS.find((c) => c.name === name) || CHAPTERS[0];
  }
  function build() {
    if (els) return els;
    const back = h("button", {
      class: "ef-turn",
      type: "button",
      title: "上一页（←）",
      "aria-label": "上一页",
      text: "←",
      onclick: () => turn(-1)
    });
    const next = h("button", {
      class: "ef-turn",
      type: "button",
      title: "下一页（→）",
      "aria-label": "下一页",
      text: "→",
      onclick: () => turn(1)
    });
    const chapter = h("span", { class: "ef-chapter" });
    const page = h("span", { class: "ef-page" });
    const note = h("span", { class: "ef-note" });
    const bar = h(
      "footer",
      { class: "eink-foot", role: "navigation", "aria-label": "翻页" },
      back,
      chapter,
      page,
      h("span", { class: "ef-spacer" }),
      note,
      next
    );
    document.body.append(bar);
    els = { bar, back, next, chapter, page, note };
    return els;
  }
  function paint() {
    if (!els) return;
    const c = foot.chapter && CHAPTERS.find((x) => x.name === foot.chapter) || currentChapter();
    els.chapter.textContent = "第 ".concat(c.no, " 章 · ").concat(c.title);
    els.page.textContent = foot.page || "";
    els.note.textContent = foot.note || "";
    const i = chapterIndex();
    const custom = !!turnHandler && c.name === "review";
    els.back.disabled = !custom && i <= 0;
    els.next.disabled = !custom && i >= CHAPTERS.length - 1;
  }
  function resetScroll() {
    for (const el of document.querySelectorAll("#view .scroll, #view .rv-stage, #view .home")) el.scrollTop = 0;
  }
  function turn(dir) {
    if (!isEink()) return false;
    if (turnHandler) {
      try {
        if (turnHandler(dir)) return true;
      } catch (e) {
      }
    }
    const i = chapterIndex(), j = Math.max(0, Math.min(CHAPTERS.length - 1, i + dir));
    if (j === i) return false;
    location.hash = "#/" + CHAPTERS[j].name;
    return true;
  }
  function bindTouch() {
    const view = document.getElementById("view");
    if (!view) return;
    let x0 = 0, y0 = 0, t0 = 0, longTimer = 0, moved = false, tracking = false;
    let swallowClick = false;
    view.addEventListener("click", (e) => {
      if (!swallowClick) return;
      swallowClick = false;
      e.stopPropagation();
      e.preventDefault();
    }, true);
    const cancelLong = () => {
      clearTimeout(longTimer);
      longTimer = 0;
    };
    view.addEventListener("pointerdown", (e) => {
      if (!isEink() || e.pointerType === "mouse") return;
      x0 = e.clientX;
      y0 = e.clientY;
      t0 = Date.now();
      moved = false;
      tracking = !e.target.closest(OWN_TOUCH);
      cancelLong();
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
      if (y0 > innerHeight * 0.82 && dy < -56 && Math.abs(dx) < 80) {
        swallowClick = true;
        if (androidCall("showSystemBars")) {
          setFoot({ note: "系统栏（几秒后自动隐藏）" });
          setTimeout(() => setFoot({ note: "" }), 2600);
          return;
        }
      }
      if (Math.abs(dx) > SWIPE_X && Math.abs(dy) < SWIPE_Y && dt < 700) {
        swallowClick = true;
        turn(dx < 0 ? 1 : -1);
        return;
      }
      if (!moved && dt < 500) {
        const w = innerWidth;
        if (e.clientX < w * EDGE) {
          swallowClick = true;
          turn(-1);
        } else if (e.clientX > w * (1 - EDGE)) {
          swallowClick = true;
          turn(1);
        }
      }
    }, { passive: true });
    view.addEventListener("pointercancel", cancelLong, { passive: true });
  }
  function enterChapter(name) {
    if (!isEink()) return;
    const n = name || currentChapter().name;
    document.body.dataset.chapter = n;
    setFoot({ chapter: n, page: "", note: "" });
    resetScroll();
  }
  function applyEink(settings) {
    const root = document.documentElement;
    build();
    root.dataset.eink = "on";
    document.body.dataset.einkFoot = "on";
    els.bar.style.display = "flex";
    androidCall("setEink", true, false);
    enterChapter();
    paint();
    return true;
  }
  var CHAPTERS, isEink, turnHandler, foot, els, chapterIndex, EDGE, SWIPE_X, SWIPE_Y, LONG_PRESS, android, androidCall, OWN_TOUCH;
  var init_eink = __esm({
    "shici/web/js/eink.js"() {
      init_ui();
      CHAPTERS = [
        { name: "home", no: "00", title: "今日" },
        { name: "review", no: "01", title: "复习" },
        { name: "library", no: "02", title: "词库" },
        { name: "stats", no: "03", title: "统计" },
        { name: "settings", no: "04", title: "设置" }
      ];
      isEink = () => true;
      turnHandler = null;
      foot = { chapter: null, page: "", note: "" };
      els = null;
      chapterIndex = () => CHAPTERS.findIndex((c) => c.name === currentChapter().name);
      EDGE = 0.18;
      SWIPE_X = 48;
      SWIPE_Y = 28;
      LONG_PRESS = 1200;
      android = () => window.ShiciAndroid && typeof window.ShiciAndroid.setEink === "function" ? window.ShiciAndroid : null;
      androidCall = (name, ...args) => {
        const b = android();
        if (!b || typeof b[name] !== "function") return false;
        try {
          b[name](...args);
          return true;
        } catch (e) {
          return false;
        }
      };
      OWN_TOUCH = "a, button, input, textarea, select, label, .rate, .toggle, .seg, .switch, .chip, .peekable, .peek, .drawer, .modal, .sheet, .scrim, .toast";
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
        document.body.dataset.chapter = c.name;
        setFoot({ chapter: c.name, page: "", note: "" });
      });
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bindTouch);
      else setTimeout(bindTouch, 0);
    }
  });

  // shici/web/js/charts.js
  function memoryIllustration() {
    const W = 520, H = 250, days = 72, top = 22, bottom = H - 40, lo = 0.6;
    const x = (t) => t / days * W, y = (r) => top + (1 - (r - lo) / (1 - lo)) * (bottom - top);
    const reviews = [[0, 9], [9, 19], [28, 38], [66, 80]];
    const R = 11;
    const pts = (t0, s, t1) => {
      const out = [];
      for (let t = t0; t <= t1 + 1e-6; t += 0.4) out.push([x(t), y(recall(t - t0, s))]);
      return out;
    };
    const f = (v) => v.toFixed(1);
    let d = "";
    const dots = [];
    reviews.forEach(([t0, s], i) => {
      var _a2, _b;
      const t1 = (_b = (_a2 = reviews[i + 1]) == null ? void 0 : _a2[0]) != null ? _b : days;
      let seg = pts(t0, s, t1);
      if (i) {
        seg = seg.filter(([px]) => px >= x(t0) + R);
        d += "L".concat(f(x(t0)), " ").concat(f(y(1) + R), "Q").concat(f(x(t0)), " ").concat(f(y(1)), " ").concat(f(seg[0][0]), " ").concat(f(seg[0][1]));
        dots.push(S("circle", {
          cx: x(t0),
          cy: y(1) - 0.5,
          r: 6.5,
          fill: css("panel-accent"),
          stroke: css("panel"),
          "stroke-width": 3,
          style: { animation: "fade .6s ".concat([0, 1.25, 1.75, 2.75][i], "s both") }
        }));
      }
      const next = reviews[i + 1];
      if (next) seg = seg.filter(([px]) => px <= x(next[0]) - R);
      seg.forEach(([px, py], k) => d += "".concat(i === 0 && k === 0 ? "M" : "L").concat(f(px), " ").concat(f(py)));
      if (next) {
        const yEnd = y(recall(next[0] - t0, s));
        d += "Q".concat(f(x(next[0])), " ").concat(f(yEnd), " ").concat(f(x(next[0])), " ").concat(f(yEnd - R));
      }
    });
    let ghost = "";
    for (let t = 0; t <= days; t += 1) ghost += "".concat(t ? "L" : "M").concat(f(x(t)), " ").concat(f(y(recall(t, 9))));
    const txt = { fill: css("on-panel-mute"), style: { font: "500 11.5px var(--mono)", "letter-spacing": ".08em" } };
    return S(
      "svg",
      { viewBox: "-8 -8 ".concat(W + 16, " ").concat(H + 8), role: "img", "aria-label": "遗忘曲线示意：每复习一次，下一次可以隔得更久" },
      S("line", { x1: 0, x2: W, y1: y(0.9), y2: y(0.9), stroke: css("panel-line"), "stroke-width": 1.5, "stroke-dasharray": "2 6", "stroke-linecap": "round" }),
      S("text", __spreadValues({ x: W, y: y(0.9) + 18, "text-anchor": "end" }, txt), "90%"),
      S("line", { x1: 0, x2: W, y1: bottom + 14, y2: bottom + 14, stroke: css("panel-line") }),
      S("path", { d: ghost, fill: "none", stroke: css("on-panel-mute"), "stroke-width": 2, "stroke-dasharray": "1 7", "stroke-linecap": "round", opacity: 0.75 }),
      S("text", __spreadValues({ x: W, y: y(recall(days, 9)) + 20, "text-anchor": "end" }, txt), "不复习"),
      S("path", {
        d,
        fill: "none",
        stroke: css("on-panel"),
        "stroke-width": 5,
        "stroke-linejoin": "round",
        "stroke-linecap": "round",
        pathLength: 1,
        style: { "stroke-dasharray": 1, "stroke-dashoffset": 1, animation: "slash 2.2s cubic-bezier(.65,0,.35,1) .8s both" }
      }),
      dots,
      ["今天", "9 天后", "28 天后", "66 天后"].map((t, i) => S("text", __spreadValues({ x: x(reviews[i][0]), y: H - 6, "text-anchor": i ? "middle" : "start" }, txt), t))
    );
  }
  function barChart(rows, series, { height = 190, highlight = -1, every = 5 } = {}) {
    const W = 720, padL = 34, padB = 22, padT = 8, plotH = height - padB - padT, plotW = W - padL;
    const totals = rows.map((r) => series.reduce((a, s) => a + (r[s.key] || 0), 0));
    const max = Math.max(4, ...totals);
    const step = niceStep(max / 3), top = Math.ceil(max / step) * step;
    const bw = plotW / rows.length, w = Math.max(3, Math.min(22, bw - 4));
    const yv = (v) => padT + plotH - v / top * plotH;
    const svg = S("svg", { viewBox: "0 0 ".concat(W, " ").concat(height), role: "img" });
    for (let v = 0; v <= top; v += step) {
      svg.append(
        S("line", { x1: padL, x2: W, y1: yv(v), y2: yv(v), stroke: css("line"), "stroke-width": 1 }),
        S("text", { x: padL - 8, y: yv(v) + 3.5, "text-anchor": "end" }, String(v))
      );
    }
    rows.forEach((r, i) => {
      const cx = padL + bw * i + bw / 2;
      const g = S("g", { class: "b", "data-tip": r.tip });
      g.append(S("rect", { class: "bar-hit", x: cx - bw / 2, y: padT, width: bw, height: plotH, fill: "transparent" }));
      let base = 0;
      series.forEach((s, si) => {
        const v = r[s.key] || 0;
        if (!v) return;
        const y1 = yv(base + v), hgt = Math.max(1.5, yv(base) - y1 - (base ? 2 : 0));
        const isTop = series.slice(si + 1).every((t) => !(r[t.key] || 0));
        const rad = isTop ? Math.min(4, w / 2, hgt) : 0;
        g.append(S("path", {
          d: "M".concat(cx - w / 2, " ").concat(y1 + hgt, "V").concat(y1 + rad, "q0 ").concat(-rad, " ").concat(rad, " ").concat(-rad, "h").concat(w - 2 * rad, "q").concat(rad, " 0 ").concat(rad, " ").concat(rad, "V").concat(y1 + hgt, "z"),
          fill: i === highlight && series.length === 1 ? css("accent") : s.color,
          style: { "transform-origin": "0 ".concat(yv(0), "px"), animation: "bar-up .9s cubic-bezier(.22,1,.36,1) ".concat(i * 14, "ms both") }
        }));
        base += v;
      });
      svg.append(g);
      if (i % every === 0 || i === rows.length - 1) svg.append(S("text", { x: cx, y: height - 5, "text-anchor": "middle" }, r.label));
    });
    return svg;
  }
  function niceStep(raw) {
    const p = Math.pow(10, Math.floor(Math.log10(Math.max(1, raw))));
    return [1, 2, 5, 10].map((m2) => m2 * p).find((s) => s >= raw) || 10 * p;
  }
  function curveChart(points, { retention = 0.9, marks = [], height = 200, width = 720, unit = "天" } = {}) {
    const W = width, padL = 40, padB = 24, padT = 12, plotH = height - padB - padT, plotW = W - padL - 10;
    const span = points[points.length - 1][0] || 1;
    const lo = Math.max(0, Math.floor(Math.min(retention, ...points.map((p) => p[1])) * 10 - 1) / 10);
    const x = (t) => padL + t / span * plotW, y = (r) => padT + (1 - (r - lo) / (1 - lo)) * plotH;
    const svg = S("svg", { viewBox: "0 0 ".concat(W, " ").concat(height), role: "img" });
    for (let r = lo; r <= 1.0001; r += 1 - lo > 0.45 ? 0.2 : 0.1) {
      svg.append(S("line", { x1: padL, x2: W - 10, y1: y(r), y2: y(r), stroke: css("line") }), S("text", { x: padL - 8, y: y(r) + 3.5, "text-anchor": "end" }, Math.round(r * 100) + "%"));
    }
    const ticks = niceStep(span / 5);
    for (let t = 0; t <= span + 1e-6; t += ticks) svg.append(S("text", { x: x(t), y: height - 5, "text-anchor": "middle" }, t ? "".concat(+t.toFixed(1), " ").concat(unit) : "0"));
    svg.append(
      S("line", { x1: padL, x2: W - 10, y1: y(retention), y2: y(retention), stroke: css("accent"), "stroke-dasharray": "3 5", "stroke-width": 1.2 }),
      S("text", { x: W - 12, y: y(retention) - 6, "text-anchor": "end", style: { fill: css("accent") } }, "期望 ".concat(Math.round(retention * 100), "%"))
    );
    const d = points.map((p, i) => "".concat(i ? "L" : "M").concat(x(p[0]).toFixed(1), " ").concat(y(p[1]).toFixed(1))).join("");
    svg.append(
      S("path", { d: "".concat(d, "L").concat(x(span), " ").concat(y(lo), "L").concat(x(0), " ").concat(y(lo), "z"), fill: css("line"), style: { animation: "fade 1.2s .4s both" } }),
      S("path", { d, fill: "none", stroke: css("ink"), "stroke-width": 2, pathLength: 1, style: { "stroke-dasharray": 1, "stroke-dashoffset": 1, animation: "slash 1.6s cubic-bezier(.65,0,.35,1) .1s both" } })
    );
    const at = (t) => {
      const i = points.findIndex((p) => p[0] >= t);
      if (i <= 0) return points[0][1];
      const [a, b] = [points[i - 1], points[i]];
      return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0] || 1);
    };
    marks.filter((m2) => m2.t <= span).forEach((m2) => {
      const r = at(m2.t);
      svg.append(S(
        "g",
        { "data-tip": "".concat(m2.label, "<br>").concat((r * 100).toFixed(0), "%"), style: { animation: "fade .6s 1.2s both" } },
        S("line", { x1: x(m2.t), x2: x(m2.t), y1: y(r), y2: y(lo), stroke: m2.accent ? css("accent") : css("line-2"), "stroke-dasharray": "2 4" }),
        S("circle", { cx: x(m2.t), cy: y(r), r: 12, fill: "transparent" }),
        S("circle", { cx: x(m2.t), cy: y(r), r: 5, fill: m2.accent ? css("accent") : css("ink"), stroke: css("card"), "stroke-width": 2 }),
        S("text", { x: Math.min(W - 60, x(m2.t) + 10), y: y(r) - 10, style: { fill: css("ink-2") } }, m2.label)
      ));
    });
    return svg;
  }
  function heatmap(days, todayIso) {
    const max = Math.max(1, ...days.map((d) => d.count));
    const level = (n) => n === 0 ? 0 : Math.min(4, 1 + Math.floor(n / max * 3.999 * 0.999));
    const first = /* @__PURE__ */ new Date(days[0].date + "T00:00:00");
    const pad = (first.getDay() + 6) % 7;
    return h(
      "div",
      { class: "heat" },
      Array.from({ length: pad }, () => h("i", { class: "pad" })),
      days.map((d, i) => h("i", {
        "data-l": level(d.count),
        class: d.date === todayIso ? "today" : null,
        "data-tip": "".concat(fmtDate(d.date), "<br>").concat(d.count, " 次"),
        style: { animation: "fade .5s ".concat(Math.floor(i / 7) * 16, "ms both") }
      }))
    );
  }
  var S, css, fmtDate, DECAY, FACTOR, recall;
  var init_charts = __esm({
    "shici/web/js/charts.js"() {
      init_ui();
      S = (tag, attrs, ...kids) => h(tag, __spreadValues({ svg: 1 }, attrs), ...kids);
      css = (name) => "var(--".concat(name, ")");
      fmtDate = (iso) => {
        const [, m2, d] = iso.split("-");
        return "".concat(+m2, "月").concat(+d, "日");
      };
      DECAY = 0.1542;
      FACTOR = Math.pow(0.9, -1 / DECAY) - 1;
      recall = (t, s) => Math.pow(1 + FACTOR * t / s, -DECAY);
    }
  });

  // shici/web/js/pages/home.js
  var home_exports = {};
  __export(home_exports, {
    mount: () => mount
  });
  async function mount(root) {
    var _a2, _b;
    const d = await api("home");
    const c = d.counts, st = d.states;
    refreshNav(c);
    const learned = st.learning + st.young + st.mature;
    const tomorrow = (_b = (_a2 = d.forecast[1]) == null ? void 0 : _a2.count) != null ? _b : 0;
    let label = "00 / TODAY", title, sub, cta;
    const numEl = h("em", { text: "0" });
    if (!d.has_items) {
      title = ["从一本词书", h("br"), "开始。"];
      sub = "选一本词书，或者导入你自己的词表。每天花十来分钟，剩下的交给遗忘曲线。";
      cta = [h("a", { class: "btn", href: "#/library" }, "去选词书", h("span", { class: "arr", text: "→" }))];
    } else if (c.total > 0) {
      title = c.done > 0 ? ["还剩 ", numEl, " 个词，慢慢来。"] : ["今天有 ", numEl, " 个词等你回来。"];
      sub = c.done > 0 ? "今天已经背了 ".concat(c.done, " 次。不用赶，背完为止。") : "先复习到期的词，再学新词。想不起来也没关系，照实选就好。";
      cta = [
        h("a", { class: "btn", href: "#/review" }, c.done > 0 ? "继续复习" : "开始复习", h("span", { class: "arr", text: "→" })),
        h("a", { class: "btn ghost", href: "#/review?mode=spell" }, "拼写模式")
      ];
    } else if (c.done > 0) {
      title = ["今天的词背完了。"];
      sub = tomorrow ? "明天有 ".concat(tomorrow, " 个词到期。今天可以到此为止，也可以再练练拼写。") : "今天可以到此为止，也可以再练练拼写。";
      cta = [
        h("a", { class: "btn", href: "#/review?mode=practice" }, "自由拼写练习", h("span", { class: "arr", text: "→" })),
        h("a", { class: "btn ghost", href: "#/stats" }, "看看统计")
      ];
    } else {
      title = ["今天没有要背的词。"];
      sub = c.unseen > 0 ? "每日新词数现在是 0，可以在设置里调高。" : "词库里的词都学过了，可以再加一本词书。";
      cta = [h("a", { class: "btn", href: c.unseen > 0 ? "#/settings" : "#/library" }, c.unseen > 0 ? "去设置" : "去词库", h("span", { class: "arr", text: "→" }))];
    }
    const q = (name, n, i) => {
      const el = h("span", { class: "num", text: "0" });
      countUp(el, n);
      return h("div", { class: "rise", style: { "--i": i } }, h("span", { class: "label", text: name }), el);
    };
    const strip = (name, text) => {
      const [main, more] = name.split(" · ");
      return h(
        "div",
        {},
        h("span", { class: "label" }, main, more ? h("span", { class: "aux", text: " · " + more }) : null),
        typeof text === "string" ? h("span", { class: "num", text }) : h("span", { class: "num" }, text)
      );
    };
    const mins = (m2) => !m2 ? "—" : m2 >= 100 ? [String(+(m2 / 60).toFixed(1)), h("small", { text: "小时" })] : [String(m2), h("small", { text: "分" })];
    const streakEl = h("span", { text: "0" });
    const doneAll = c.done + c.total;
    const progPct = doneAll ? Math.min(100, Math.round(c.done / doneAll * 100)) : 0;
    const targetN = (app.settings.new_per_day || 0) + (app.settings.review_per_day || 0);
    const avgSec = d.today.reviews ? Math.max(20, Math.round(d.today.minutes * 60 / d.today.reviews)) : 45;
    const etaMin = c.total ? Math.max(1, Math.round(c.total * avgSec / 60)) : 0;
    root.append(h(
      "div",
      { class: "home" },
      h(
        "div",
        { class: "home-main" },
        h("span", { class: "label rise", style: { "--i": 0 }, html: '<b>00</b> / TODAY<span class="sep">·</span>今日' }),
        h("h1", { class: "display rise", style: { "--i": 1 } }, title),
        h("p", { class: "home-sub rise", style: { "--i": 2 }, text: sub }),
        doneAll ? h(
          "div",
          { class: "home-progress rise", style: { "--i": 2 } },
          h("span", { class: "label", text: "PROGRESS · 进度" }),
          h(
            "div",
            { class: "hp-bar" },
            h("i", { class: "hp-fill", style: { transform: "scaleX(".concat(progPct / 100, ")") } }),
            [25, 50, 75].map((t) => h("i", { class: "hp-tick", style: { left: t + "%" } }))
          ),
          h("span", { class: "hp-pct", text: "".concat(c.done, " / ").concat(doneAll, " · ").concat(progPct, "%") })
        ) : null,
        d.has_items ? h(
          "div",
          { class: "home-target rise", style: { "--i": 3 } },
          h("span", {}, "今日目标 ", h("b", { text: "".concat(targetN, " 词") })),
          c.total ? h("span", {}, "预计还差 ", h("b", { text: "~".concat(etaMin, " 分") })) : h("span", {}, "今天的任务已完成"),
          d.today.minutes ? h("span", {}, "已用 ", h("b", { text: "".concat(Math.round(d.today.minutes), " 分") })) : null
        ) : null,
        d.has_items ? h("div", { class: "home-queue" }, q("待复习", c.review, 3), q("学习中", c.learning, 4), q("新词", c.new, 5)) : h("div", { class: "home-queue" }),
        h("div", { class: "home-cta rise", style: { "--i": 6 } }, cta),
        h(
          "div",
          { class: "home-strip rise", style: { "--i": 8 } },
          h("div", { class: "rule", style: { "--d": "700ms" } }),
          strip("已学", learned.toLocaleString("en-US")),
          strip("已掌握", st.mature.toLocaleString("en-US")),
          strip("保持率 · 30 天", pct(d.retention.rate)),
          strip("今日用时", mins(d.today.minutes))
        )
      ),
      h(
        "div",
        { class: "home-dark" },
        h("div", { class: "slab" }, h(
          "div",
          { class: "inner" },
          h(
            "div",
            { class: "slab-head rise", style: { "--d": "500ms" } },
            h("span", { class: "label", text: "STREAK · 连续学习" }),
            d.has_items ? h("a", { class: "amb-link", href: "#/ambient", title: "黑底暗字轮流显示学过的词，手机闲着的时候放着看" }, "闲时看词", h("span", { class: "arr", text: "→" })) : null
          ),
          h("div", { class: "big rise", style: { "--d": "600ms" } }, streakEl, h("small", { text: "DAYS" })),
          h(
            "div",
            { class: "home-curve rise", style: { "--d": "800ms" } },
            memoryIllustration(),
            h(
              "div",
              { class: "cap" },
              h("span", { class: "label", text: "遗忘曲线 · 每复习一次，忘得更慢" }),
              h("span", { class: "label", text: "FSRS · ".concat(Math.round(app.settings.retention * 100), "%") }),
              h("span", { class: "label", text: "实线 记忆强度 · 虚线 不复习 · ○ 复习点" })
            )
          )
        )),
        h("div", { class: "slash" })
      )
    ));
    if (matchMedia("(max-width: 720px)").matches) {
      root.querySelector(".home-dark .inner").append(root.querySelector(".home-strip"));
      root.querySelector(".home").append(root.querySelector(".home-cta"));
    }
    countUp(numEl, c.total);
    countUp(streakEl, d.streak, { fmt: (v) => String(Math.round(v)).padStart(2, "0") });
    app.keyHandler = (e, typing) => {
      if (typing) return false;
      if ((e.key === "Enter" || e.key === " ") && c.total > 0) {
        location.hash = "#/review";
        return true;
      }
      return false;
    };
  }
  var init_home = __esm({
    "shici/web/js/pages/home.js"() {
      init_api();
      init_ui();
      init_app();
      init_charts();
    }
  });

  // shici/web/js/pages/review.js
  var review_exports = {};
  __export(review_exports, {
    mount: () => mount2
  });
  async function mount2(root, query) {
    const eink = isEink();
    const mode = ["spell", "practice"].includes(query.mode) ? query.mode : "recall";
    const S2 = {
      mode,
      card: null,
      counts: null,
      revealed: false,
      busy: true,
      done: false,
      shownAt: 0,
      stage: null,
      spell: null,
      session: { n: 0, right: 0, start: Date.now() },
      practice: [],
      practiceTotal: 0
    };
    const bar = h("i");
    const nums = { new: h("b", { class: "num", text: "0" }), learning: h("b", { class: "num", text: "0" }), review: h("b", { class: "num", text: "0" }) };
    const undoBtn = h("button", { class: "icon-btn", title: "撤销上一个 (Z)", "aria-label": "撤销", html: icons.undo, onclick: () => undo() });
    const host = h("div", { class: "rv-host" });
    const modeName = { recall: 'REVIEW<span class="sep">·</span>复习', spell: 'SPELL<span class="sep">·</span>拼写', practice: 'PRACTICE<span class="sep">·</span>自由拼写' }[mode];
    root.append(h(
      "div",
      { class: "review" },
      h(
        "div",
        { class: "rv-top rise" },
        h("div", { class: "rv-bar" }, bar),
        h("span", { class: "label", html: "<b>01</b> / ".concat(modeName) }),
        h(
          "div",
          { class: "rv-counts" },
          mode === "practice" ? null : [["新词", "new"], ["学习中", "learning"], ["待复习", "review"]].map(([t, k]) => h("span", {}, h("span", { class: "label", text: t }), nums[k])),
          mode === "practice" ? null : undoBtn,
          h("a", { class: "icon-btn", href: "#/home", title: "退出 (Esc)", "aria-label": "退出", html: icons.close })
        )
      ),
      host
    ));
    let barShown = false;
    function setBar(v) {
      if (!barShown) {
        barShown = true;
        void bar.offsetWidth;
      }
      bar.style.transform = "scaleX(".concat(v, ")");
    }
    function updateTop() {
      const c = S2.counts;
      if (mode === "practice") {
        setBar(S2.practiceTotal ? S2.session.n / S2.practiceTotal : 0);
        if (eink) setFoot({ page: S2.practiceTotal ? "第 ".concat(Math.min(S2.session.n + 1, S2.practiceTotal), " / ").concat(S2.practiceTotal, " 词") : "", note: "自由练习" });
        return;
      }
      if (!c) return;
      for (const k of Object.keys(nums)) {
        if (nums[k].textContent !== String(c[k])) {
          nums[k].textContent = c[k];
          nums[k].classList.add("bump");
          setTimeout(() => nums[k].classList.remove("bump"), 500);
        }
      }
      const all = c.done + c.total;
      setBar(all ? c.done / all : 0);
      undoBtn.style.visibility = S2.canUndo ? "visible" : "hidden";
      if (eink) setFoot({ page: all ? "第 ".concat(c.done + 1, " / ").concat(all, " 词") : "", note: c.total > 0 ? "还剩 ".concat(c.total, " 个") : "今天的词都背完了" });
      refreshNav(c);
    }
    const speakCard = () => {
      if (S2.card) S2.wordSay = speak(S2.card.term, S2.card.lang);
    };
    async function sayExample(stage) {
      const btn = stage.querySelector(".ex-say");
      if (!btn) return;
      const t0 = performance.now();
      const waited = await (S2.wordSay || Promise.resolve(true)).catch(() => false);
      const rest = (waited ? 0 : Math.max(0, 1100 - (performance.now() - t0))) + 380;
      await new Promise((r) => setTimeout(r, rest));
      if (S2.stage === stage && S2.revealed) btn.click();
    }
    async function show(card, back = false) {
      const old = S2.stage;
      if (old) {
        old.classList.add("out");
        setTimeout(() => old.remove(), ms(300));
        await wait(210);
      }
      S2.card = card;
      S2.revealed = false;
      S2.spell = null;
      if (!card) return showDone();
      const useSpell = !card.is_new && (mode !== "recall" || card.dir === 1 || card.dir === 2 && card.reps % 2 === 1);
      const stage = useSpell ? buildSpell(card) : buildRecall(card);
      if (back) stage.classList.add("in-back");
      host.append(stage);
      S2.stage = stage;
      S2.shownAt = performance.now();
      S2.busy = false;
      if (useSpell) S2.spell.input.focus();
      else if (app.settings.autoplay) speakCard();
    }
    function tagText(card) {
      var _a2;
      const src = ((_a2 = card.sources) == null ? void 0 : _a2[0]) ? " · ".concat(card.sources[0]) : "";
      if (card.is_new) return "NEW · 新词" + src;
      if (card.state !== 2) return "LEARNING · 学习中" + src;
      return "REVIEW · 第 ".concat(card.reps + 1, " 次") + src;
    }
    const isLong = (card) => card.term.length > (card.lang === "ja" ? 6 : 13);
    const readingText = (card) => card.reading ? card.lang === "ja" ? card.reading : "/".concat(card.reading, "/") : "";
    function buildRecall(card) {
      const word = h(
        "div",
        { class: "rv-word" },
        h("span", { class: "label rv-tag", text: tagText(card) }),
        h("h1", { class: "term" + (isLong(card) ? " long" : ""), lang: card.lang }, letters(card.term)),
        h(
          "div",
          { class: "reading" },
          readingText(card),
          h("button", { class: "icon-btn", title: "朗读 (R)", "aria-label": "朗读", html: icons.speaker, onclick: (e) => {
            e.stopPropagation();
            speakCard();
          } })
        )
      );
      const exList = app.settings.show_examples ? card.examples : [];
      const extras = wordExtras(card, true);
      const note = h("textarea", { class: "note-box", placeholder: "写一句帮自己记住它的话…", rows: 2 });
      note.value = card.note || "";
      note.addEventListener("change", () => api("item_update", { id: card.id, note: note.value }).then(() => {
        card.note = note.value;
        toast("助记已保存");
      }).catch(fail));
      const iv = card.intervals;
      const nowSec = Date.now() / 1e3;
      const posM = (card.definition || "").match(/^\s*([a-z]{1,5}(?:\s*[/&]\s*[a-z]{1,5})*\.)/i);
      const cnt = S2.counts;
      const sessAll = cnt ? cnt.done + cnt.total : 0;
      const front = h(
        "div",
        { class: "rv-front" },
        h(
          "div",
          { class: "fr-line" },
          posM ? h("span", { class: "fr-pos", text: posM[1].replace(/\s+/g, "") }) : null,
          card.last_review ? h("span", {}, h("b", { text: "上次" }), " ".concat(relTime(card.last_review, nowSec))) : null,
          card.reps ? h("span", { text: "已复习 ".concat(card.reps, " 次") }) : null,
          card.lapses ? h("span", { text: "遗忘 ".concat(card.lapses, " 次") }) : null,
          !(posM || card.last_review || card.reps || card.lapses) ? h("span", { text: "新词 · 第一次见" }) : null
        ),
        card.domain ? h("div", { class: "fr-line" }, h("b", { text: "熟词僻义" }), " ".concat(card.domain)) : null,
        sessAll ? h(
          "div",
          { class: "fr-prog" },
          h("span", { text: "本轮 ".concat(Math.min(cnt.done + 1, sessAll), " / ").concat(sessAll) }),
          h("i", {}, h("em", { style: { transform: "scaleX(".concat(Math.min(1, cnt.done / sessAll), ")") } }))
        ) : null
      );
      const stage = h(
        "div",
        { class: "rv-stage" },
        h(
          "div",
          { class: "rv-main", "data-sfx": "none", onclick: () => reveal() },
          word,
          front,
          h(
            "div",
            { class: "rv-hint" },
            h("span", { class: "label", text: eink ? "在心里回忆发音和释义 · 按 → 翻到答案" : "在心里回忆发音和释义" }),
            h("button", { class: "btn ghost" }, "显示答案", h("kbd", { text: eink ? "→" : "SPACE" }))
          ),
          h(
            "div",
            { class: "rv-answer" },
            h("div", { class: "rule red" }),
            defBlock(card.definition, 6, { class: "scroll" }),
            card.auto_def ? h("p", { class: "auto-def", text: "这条中文释义是程序自动匹配的，仅供参考；可在设置里切换成英日释义。" }) : null
          )
        ),
        h(
          "div",
          { class: "rv-side" },
          h("div", { class: "slab" }, h(
            "div",
            { class: "inner" },
            h(
              "div",
              {},
              h("span", { class: "label", text: "EXAMPLES · 例句" }),
              exList.length ? exList.map((ex, i) => {
                const el = exampleEl(ex, card.term, card.lang);
                if (i >= 2) el.classList.add("extra");
                return el;
              }) : h("div", { class: "ex none", text: "这个词暂时没有例句，可以在词库里自己加。" }),
              exList.length > 2 ? h(
                "button",
                {
                  class: "ex-more",
                  type: "button",
                  onclick: (e) => {
                    const side = e.currentTarget.closest(".rv-side");
                    const open = side.classList.toggle("ex-open");
                    e.currentTarget.textContent = open ? "收起例句 ▴" : "还有 ".concat(exList.length - 2, " 条例句 ▾");
                  }
                },
                "还有 ".concat(exList.length - 2, " 条例句 ▾")
              ) : null
            ),
            extras ? h("div", {}, h("span", { class: "label", text: "WORD FAMILY · 词根与近反义" }), extras) : null,
            h("div", {}, h("span", { class: "label", text: "MEMO · 助记" }), note),
            h(
              "div",
              { class: "rv-meta" },
              h("div", {}, h("span", { class: "label", text: "已复习" }), h("span", { class: "num", text: "".concat(card.reps, " 次") })),
              h("div", {}, h("span", { class: "label", text: "遗忘" }), h("span", { class: "num", text: "".concat(card.lapses, " 次") })),
              h("div", {}, h("span", { class: "label", text: "认识后下次" }), h("span", { class: "num", text: iv["3"] }))
            )
          )),
          h("div", { class: "slash" })
        ),
        h("div", { class: "rv-actions", "data-sfx": "none" }, RATES.map((x, i) => {
          const btn = h(
            "button",
            { class: "rate ".concat(x.cls), "data-r": x.r, style: { "--i": i }, onclick: () => {
              if (btn._skip) {
                btn._skip = false;
                return;
              }
              rate2(x.r);
            } },
            h("span", { class: "top" }, h("span", { class: "name", text: x.name }), h("kbd", { text: x.r })),
            h("span", { class: "iv", text: iv[String(x.r)] + "后" })
          );
          if (x.r === 3) holdEasy(btn, iv);
          return btn;
        })),
        h("button", { class: "rv-easy", "data-sfx": "none", onclick: () => rate2(4) }, "太简单了", h("kbd", { text: "4" }), "直接安排到 ".concat(iv["4"], "后"))
      );
      stage._word = word;
      stage._note = note;
      return stage;
    }
    function reveal() {
      if (S2.revealed || S2.busy || !S2.stage || S2.spell) return;
      S2.revealed = true;
      play("flip");
      const stage = S2.stage, word = stage._word, term = $(".term", word);
      const a = word.getBoundingClientRect(), aw = term.getBoundingClientRect().width;
      stage.classList.add("revealed");
      fitTerm(term);
      stage.scrollTop = 0;
      const b = word.getBoundingClientRect(), bw = term.getBoundingClientRect().width;
      if (!reduced() && bw > 0 && !matchMedia("(max-width: 720px)").matches) {
        word.animate(
          [{ transform: "translate(".concat(a.left - b.left, "px, ").concat(a.top - b.top, "px) scale(").concat(aw / bw, ")") }, { transform: "none" }],
          { duration: 820, easing: EASE }
        );
      }
      if (!app.settings.autoplay) speakCard();
      if (app.settings.autoplay_example) sayExample(stage);
    }
    function holdEasy(btn, iv) {
      let t = 0, held = false, done = false;
      const name = btn.querySelector(".name"), ivEl = btn.querySelector(".iv");
      const reset = () => {
        clearTimeout(t);
        t = 0;
        if (!held || done) return;
        held = false;
        btn.classList.remove("hold");
        name.textContent = "认识";
        ivEl.textContent = iv["3"] + "后";
      };
      btn.addEventListener("pointerdown", () => {
        clearTimeout(t);
        t = setTimeout(() => {
          var _a2;
          held = true;
          btn.classList.add("hold");
          name.textContent = "熟识";
          ivEl.textContent = iv["4"] + "后";
          if (app.settings.haptic) try {
            (_a2 = window.ShiciAndroid) == null ? void 0 : _a2.vibrate("easy");
          } catch (e) {
          }
        }, 420);
      });
      btn.addEventListener("pointerup", () => {
        clearTimeout(t);
        if (held && !done) {
          done = true;
          btn._skip = true;
          rate2(4);
        }
      });
      btn.addEventListener("pointerleave", reset);
      btn.addEventListener("pointercancel", reset);
      btn.addEventListener("contextmenu", (e) => e.preventDefault());
    }
    async function rate2(r) {
      var _a2, _b, _c;
      if (S2.busy || !S2.card || !S2.revealed && !S2.spell) return;
      S2.busy = true;
      const card = S2.card;
      (_a2 = S2.stage.querySelector('.rate[data-r="'.concat(r, '"]'))) == null ? void 0 : _a2.classList.add("picked");
      S2.session.n++;
      if (r > 1) S2.session.right++;
      if (!S2.spell) play(["again", "hard", "good", "easy"][r - 1]);
      try {
        if (mode === "practice") {
          await wait(140);
          updateTop();
          return show(S2.practice.shift() || null);
        }
        const [res] = await Promise.all([
          api("answer", { id: card.id, rating: r, elapsed_ms: Math.round(performance.now() - S2.shownAt), mode: S2.spell ? "spell" : "recall" }),
          wait(140)
        ]);
        S2.counts = res.counts;
        S2.canUndo = res.can_undo;
        updateTop();
        await show(res.card);
      } catch (e) {
        fail(e);
        S2.session.n--;
        (_c = (_b = S2.stage) == null ? void 0 : _b.querySelector(".picked")) == null ? void 0 : _c.classList.remove("picked");
        S2.busy = false;
      }
    }
    async function undo() {
      if (S2.busy || mode === "practice") return;
      S2.busy = true;
      try {
        const r = await api("undo");
        if (!r.undone) {
          S2.busy = false;
          return toast("没有可以撤销的");
        }
        S2.session.n = Math.max(0, S2.session.n - 1);
        S2.counts = r.counts;
        S2.canUndo = r.can_undo;
        S2.done = false;
        updateTop();
        await show(r.card, true);
        toast("已撤销上一个");
      } catch (e) {
        fail(e);
        S2.busy = false;
      }
    }
    function buildSpell(card) {
      var _a2;
      const input = h("input", {
        type: "text",
        autocomplete: "off",
        autocapitalize: "off",
        autocorrect: "off",
        spellcheck: "false",
        enterkeyhint: "next",
        placeholder: "· · · · ·",
        lang: card.lang,
        "aria-label": "输入单词"
      });
      input.addEventListener("beforeinput", (e) => {
        var _a3;
        if ((_a3 = S2.spell) == null ? void 0 : _a3.checked) e.preventDefault();
      });
      const form = h("form", { class: "slots rise", style: { "--i": 1 }, onsubmit: (e) => {
        e.preventDefault();
        enter();
      } }, input);
      const verdict = h("div", { class: "verdict" });
      const prompt = (card.definition || "").split("\n").slice(0, 3).join("　");
      const box = h(
        "div",
        { class: "spell" },
        h("span", { class: "label rv-tag", text: mode === "practice" ? "PRACTICE · 练习" + (((_a2 = card.sources) == null ? void 0 : _a2[0]) ? " · ".concat(card.sources[0]) : "") : tagText(card).replace(/^[A-Z]+/, "SPELL") }),
        h("p", { class: "prompt rise", text: prompt || "（这个词还没有释义）" }),
        form,
        verdict,
        // 按下按钮时不让输入框失去焦点：手机输入法保持打开
        h(
          "div",
          { class: "tools rise", style: { "--i": 2 }, onmousedown: (e) => {
            if (e.target.closest("button")) e.preventDefault();
          } },
          h("button", { class: "btn ghost sm", onclick: () => {
            speakCard();
            input.focus();
          } }, "听发音"),
          h("button", { class: "btn ghost sm", onclick: () => hint() }, "提示", h("kbd", { text: "TAB" })),
          h("button", { class: "btn ghost sm", onclick: () => check(true) }, "不会"),
          h("button", { class: "btn sm", onclick: () => enter() }, "确认", h("kbd", { text: "ENTER" }))
        )
      );
      S2.spell = { input, verdict, box, hinted: false, checked: false, wrong: false };
      return h("div", { class: "rv-stage" }, h("div", { class: "rv-main" }, box));
    }
    function hint() {
      const sp = S2.spell, card = S2.card;
      if (!sp || sp.checked) return;
      sp.hinted = true;
      const answer = card.lang === "ja" && card.reading ? card.reading : card.term;
      fill(sp.verdict, h("span", { class: "label rise", text: "提示：".concat(answer[0]).concat(" ·".repeat(Math.max(0, answer.length - 1)), "　共 ").concat(answer.length, " 个字") }));
      sp.input.focus();
    }
    function check(giveUp = false) {
      const sp = S2.spell, card = S2.card;
      if (!sp || sp.checked || S2.busy) return;
      const val = norm(sp.input.value);
      if (!val && !giveUp) return sp.input.focus();
      const answers = [card.term, card.lang === "ja" ? card.reading : null].filter(Boolean).map(norm);
      const ok = !giveUp && answers.includes(val);
      sp.checked = true;
      const truth = h("span", { class: "truth", lang: card.lang });
      if (ok) truth.textContent = card.term;
      else [...card.term].forEach((ch, i) => truth.append(val[i] === ch.toLowerCase() ? ch : h("u", { text: ch })));
      sp.box.classList.add(ok ? "ok" : "bad");
      play(ok ? "ok" : "error");
      fill(
        sp.verdict,
        h("span", { class: "label rise", text: ok ? sp.hinted ? "对了 · 用了提示" : "对了" : giveUp ? "正确拼写" : "不对 · 正确拼写" }),
        h("span", { class: "rise", style: { "--i": 1 } }, truth, readingText(card) ? h("span", { class: "reading", style: { "margin-left": "14px" }, text: readingText(card) }) : null),
        ok ? null : h("span", { class: "label rise enter-hint", style: { "--i": 2 }, text: "按 ENTER 继续" })
      );
      speakCard();
      sp.box.querySelectorAll(".tools .ghost").forEach((b) => b.style.display = "none");
      if (ok) {
        sp.box.querySelector(".tools").style.visibility = "hidden";
        setTimeout(() => rate2(sp.hinted ? 2 : 3), ms(950));
      } else {
        sp.wrong = true;
        sp.box.querySelector(".tools .btn:last-child").firstChild.textContent = "继续";
      }
    }
    const enter = () => {
      const sp = S2.spell;
      if (!sp) return;
      if (!sp.checked) check();
      else if (sp.wrong) rate2(1);
    };
    function showDone() {
      S2.done = true;
      S2.busy = false;
      S2.spell = null;
      const n = S2.session.n, mins = Math.max(1, Math.round((Date.now() - S2.session.start) / 6e4));
      const br = () => h("br");
      let title, sub;
      if (mode === "practice") {
        title = n ? ["练习", br(), "结束了。"] : ["还没有", br(), "学过的词。"];
        sub = n ? "自由练习不会改动复习安排。" : "先背几个词，再回来练拼写。";
      } else if (n) {
        title = ["今天的词", br(), "背完了。"];
        sub = "到期的词明天会自己回来，不用惦记。";
      } else if (S2.counts && !S2.counts.new && S2.counts.unseen) {
        title = ["今天的新词", br(), "学完了。"];
        sub = "到期的词明天会自己回来。还想多学，可以再来一组新词。";
      } else {
        title = ["现在没有", br(), "要背的词。"];
        sub = "可以去词库加一本词书，或者做一组自由拼写练习。";
      }
      const stat = (name, val, suffix = "") => {
        const el = h("span", { class: "num", text: "0" });
        countUp(el, val, { fmt: (v) => Math.round(v) + suffix });
        return h("div", {}, h("span", { class: "label", text: name }), el);
      };
      const stage = h("div", { class: "rv-stage" }, h(
        "div",
        { class: "done" },
        h(
          "div",
          { class: "done-text" },
          h("span", { class: "label rise", html: '<b>01</b> / DONE<span class="sep">·</span>完成' }),
          h("h1", { class: "display rise", style: { "--i": 1 } }, title),
          h("p", { class: "home-sub rise", style: { "--i": 2 }, text: sub }),
          n ? h("div", { class: "done-stats rise", style: { "--i": 3 } }, stat("本次", n, " 次"), stat("用时", mins, " 分"), stat("记住", Math.round(S2.session.right / n * 100), "%")) : h("div", { class: "done-gap", style: { height: "36px" } })
        ),
        h(
          "div",
          { class: "home-cta rise", style: { "--i": 4 } },
          h("a", { class: "btn", href: "#/home" }, "回到今日", h("span", { class: "arr", text: "→" })),
          mode === "practice" ? [
            n ? h("button", { class: "btn ghost", onclick: () => restartPractice() }, "再练一组") : null,
            h("button", { class: "btn ghost", onclick: () => practiceSetup() }, "换个范围")
          ] : [moreNew(), h("a", { class: "btn ghost", href: "#/review?mode=practice" }, "自由拼写练习")]
        )
      ));
      host.append(stage);
      S2.stage = stage;
      if (n) setTimeout(() => play("done"), 260);
      if (mode !== "practice") refreshNav();
    }
    function moreNew() {
      const c = S2.counts;
      if (!c || c.new > 0 || !c.unseen) return null;
      const n = Math.min(c.unseen, +app.settings.new_per_day || 20);
      return h("button", { class: "btn ghost more-new", onclick: async () => {
        try {
          const r = await api("extra_new", { n });
          const nx = await api("next");
          S2.counts = nx.counts;
          S2.canUndo = nx.can_undo;
          S2.done = false;
          S2.session = { n: 0, right: 0, start: Date.now() };
          updateTop();
          await show(nx.card);
          toast("再学 ".concat(n, " 个新词，今天一共多学了 ").concat(r.extra, " 个"));
        } catch (e) {
          fail(e);
        }
      } }, "再学一组新词（".concat(n, " 个）"));
    }
    const PKEY = "shici.practice";
    const pref = (() => {
      try {
        return __spreadValues({ scope: "learned", source: "", n: 20 }, JSON.parse(localStorage.getItem(PKEY) || "{}"));
      } catch (e) {
        return { scope: "learned", source: "", n: 20 };
      }
    })();
    const fromLib = query.lib && app.practiceReq ? app.practiceReq : null;
    let req = null;
    const SCOPES = [
      ["learned", "学过的词", "随机抽"],
      ["today", "今天学的", "今天复习或新学的"],
      ["week", "最近 7 天", "这一周学过的"],
      ["weak", "容易错的", "忘过的、难记的优先"],
      ["spell", "要拼写的", "标了「看释义拼写」的词"],
      ["new", "还没学的", "先练练新词"],
      ["all", "全部", "学过的和没学的"]
    ];
    async function practiceSetup() {
      S2.done = true;
      S2.busy = false;
      S2.spell = null;
      S2.card = null;
      setBar(0);
      const old = S2.stage;
      if (old) {
        old.classList.add("out");
        setTimeout(() => old.remove(), 300);
        await wait(old ? 200 : 0);
      }
      const counts = h("div", { class: "pk-scopes" });
      const go = h("button", { class: "btn", onclick: () => {
        savePref();
        restartPractice(true);
      } }, "开始练习", h("span", { class: "arr", text: "→" }));
      const savePref = () => {
        try {
          localStorage.setItem(PKEY, JSON.stringify({ scope: pref.scope, source: pref.source, n: pref.n }));
        } catch (e) {
        }
      };
      const nSeg = h("div", { class: "seg" }, [[10, "10"], [20, "20"], [50, "50"], [0, "全部"]].map(([k, t]) => h("button", { "data-k": String(k), text: t, onclick: () => {
        pref.n = k;
        syncN();
      } })));
      const syncN = () => [...nSeg.children].forEach((b) => b.classList.toggle("on", b.dataset.k === String(pref.n)));
      syncN();
      let body;
      if (fromLib) {
        body = [h(
          "div",
          { class: "pk-from" },
          h("span", { class: "label", text: "范围" }),
          h("b", { text: fromLib.title }),
          h("span", { class: "pk-n", text: "".concat(fromLib.total.toLocaleString("en-US"), " 个词") })
        )];
      } else {
        const sel = h(
          "select",
          { class: "field pk-src", "aria-label": "词书", onchange: () => {
            pref.source = sel.value;
            loadCounts();
          } },
          h("option", { value: "", text: "全部词书和词表" })
        );
        body = [
          h("div", { class: "pk-row" }, h("span", { class: "label", text: "词书" }), sel),
          h("div", { class: "pk-row top" }, h("span", { class: "label", text: "范围" }), counts)
        ];
        const loadCounts = async () => {
          var _a2;
          let d;
          try {
            d = await api("practice_options", { source: pref.source });
          } catch (e) {
            return fail(e);
          }
          if (sel.options.length === 1) {
            for (const o of d.sources) sel.append(h("option", { value: o.id, text: "".concat(o.title, "（").concat(o.count.toLocaleString("en-US"), "）") }));
            if (pref.source && !d.sources.some((o) => o.id === pref.source)) {
              pref.source = "";
              return loadCounts();
            }
            sel.value = pref.source;
          }
          if (!d.counts[pref.scope]) pref.scope = ((_a2 = SCOPES.find(([k]) => d.counts[k])) == null ? void 0 : _a2[0]) || "learned";
          fill(counts, SCOPES.map(([k, name, tip]) => {
            const b = h("button", {
              class: "pk-scope" + (k === pref.scope ? " on" : ""),
              disabled: !d.counts[k],
              title: tip,
              onclick: () => {
                pref.scope = k;
                [...counts.children].forEach((x) => x.classList.toggle("on", x === b));
                go.disabled = false;
              }
            }, h("b", { text: name }), h("span", { class: "num", text: d.counts[k].toLocaleString("en-US") }));
            return b;
          }));
          go.disabled = !d.counts[pref.scope];
        };
        loadCounts();
      }
      const stage = h("div", { class: "rv-stage" }, h(
        "div",
        { class: "done pk" },
        h(
          "div",
          { class: "done-text" },
          h("span", { class: "label rise", html: '<b>01</b> / PRACTICE<span class="sep">·</span>自由拼写' }),
          h("h1", { class: "display rise", style: { "--i": 1 } }, "练哪些词？"),
          h("p", { class: "home-sub rise", style: { "--i": 2 }, text: "自由练习不会改动复习安排，想练多少练多少。" }),
          h(
            "div",
            { class: "pk-form rise", style: { "--i": 3 } },
            body,
            h("div", { class: "pk-row" }, h("span", { class: "label", text: "数量" }), nSeg)
          )
        ),
        h("div", { class: "home-cta rise", style: { "--i": 4 } }, go)
      ));
      host.append(stage);
      S2.stage = stage;
      S2.setupGo = go;
    }
    async function restartPractice(fresh = false) {
      S2.setupGo = null;
      S2.session = { n: 0, right: 0, start: Date.now() };
      S2.done = false;
      if (fresh || !req) {
        req = fromLib ? __spreadProps(__spreadValues({}, fromLib.params), { n: pref.n }) : { scope: pref.scope, source: pref.source || null, n: pref.n };
      }
      S2.practice = (await api("practice", req)).cards;
      S2.practiceTotal = S2.practice.length;
      updateTop();
      show(S2.practice.shift() || null);
    }
    app.keyHandler = (e, typing) => {
      var _a2, _b, _c, _d;
      const k = e.key.toLowerCase();
      if (k === "escape") {
        location.hash = "#/home";
        return true;
      }
      if (S2.done && S2.setupGo) {
        if (k === "enter" && !typing && !S2.setupGo.disabled) {
          S2.setupGo.click();
          return true;
        }
        return false;
      }
      if (S2.done) {
        if (k === "enter" && !typing) {
          location.hash = "#/home";
          return true;
        }
        return false;
      }
      if (S2.spell) {
        if (k === "enter") {
          enter();
          return true;
        }
        if (k === "tab") {
          hint();
          return true;
        }
        return false;
      }
      if (typing) {
        if (k === "enter" && !e.shiftKey) {
          e.target.blur();
          return true;
        }
        return false;
      }
      if (k === "z") {
        undo();
        return true;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return false;
      if (k === "r") {
        speakCard();
        return true;
      }
      if (k === "t" && S2.revealed) {
        (_b = (_a2 = S2.stage) == null ? void 0 : _a2.querySelector(".ex-say")) == null ? void 0 : _b.click();
        return true;
      }
      if (!S2.revealed) {
        if (k === " " || k === "enter") {
          reveal();
          return true;
        }
        return false;
      }
      if ("1234".includes(k)) {
        rate2(+k);
        return true;
      }
      if (k === "e") {
        (_d = (_c = S2.stage) == null ? void 0 : _c._note) == null ? void 0 : _d.focus();
        return true;
      }
      return k === " ";
    };
    try {
      if (mode === "practice") await practiceSetup();
      else {
        const r = await api("next");
        S2.counts = r.counts;
        S2.canUndo = r.can_undo;
        updateTop();
        await show(r.card);
      }
    } catch (e) {
      fail(e);
    }
    let offTurn = null;
    if (eink) {
      offTurn = registerTurn((dir) => {
        if (S2.done) {
          location.hash = "#/home";
          return true;
        }
        if (S2.busy) return true;
        if (dir > 0) {
          if (S2.spell) enter();
          else if (!S2.revealed) reveal();
          else rate2(3);
        } else undo();
        return true;
      });
    }
    return () => {
      offTurn == null ? void 0 : offTurn();
    };
  }
  var RATES, norm, relTime;
  var init_review = __esm({
    "shici/web/js/pages/review.js"() {
      init_api();
      init_ui();
      init_app();
      init_eink();
      init_sfx();
      RATES = [
        { r: 1, cls: "again", name: "忘记" },
        { r: 2, cls: "hard", name: "模糊" },
        { r: 3, cls: "good", name: "认识" }
      ];
      norm = (s) => (s || "").trim().toLowerCase().replace(/\s+/g, " ");
      relTime = (ts, now) => {
        const d = Math.max(0, now - ts);
        if (d < 60) return "刚刚";
        if (d < 3600) return "".concat(Math.floor(d / 60), " 分钟前");
        if (d < 86400) return "".concat(Math.floor(d / 3600), " 小时前");
        return "".concat(Math.floor(d / 86400), " 天前");
      };
    }
  });

  // shici/web/js/pages/library.js
  var library_exports = {};
  __export(library_exports, {
    choose: () => choose,
    itemDrawer: () => itemDrawer,
    mount: () => mount3,
    promptName: () => promptName
  });
  async function mount3(root) {
    const S2 = {
      q: "",
      filters: /* @__PURE__ */ new Set(),
      source: null,
      sort: "due",
      offset: 0,
      total: 0,
      now: Date.now() / 1e3,
      selecting: false,
      sel: /* @__PURE__ */ new Set(),
      last: -1
    };
    const filterParam = () => S2.filters.size ? [...S2.filters] : "all";
    const booksEl = h("div", { class: "books scroll" });
    let booksShown = false;
    const wordsEl = h("div", { class: "words scroll" });
    const headEl = h("div", { class: "words-head rise", style: { "--i": 3 } }, ["单词", "读音", "释义", "状态", "下次复习"].map((t) => h("span", { class: "label", text: t })));
    const alignHead = () => {
      headEl.style.marginRight = sortSeg.style.marginRight = Math.max(0, wordsEl.offsetWidth - wordsEl.clientWidth) + "px";
    };
    const ro = new ResizeObserver(alignHead);
    ro.observe(wordsEl);
    const titleEl = h("h2", { class: "h2", text: "全部单词" });
    const countEl = h("span", { class: "label" });
    const phone = () => matchMedia("(max-width: 720px)").matches;
    const pickTitle = h("b", { class: "pick-t", text: "全部单词" }), pickMeta = h("span", { class: "pick-m" });
    const pickEl = h(
      "button",
      { class: "book-pick rise", style: { "--i": 1 }, onclick: () => openPicker() },
      h("span", { class: "pick-txt" }, h("span", { class: "label", text: "BOOK · 当前词书" }), pickTitle, pickMeta),
      h("span", { class: "pick-go" }, "切换", h("i", { html: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>' }))
    );
    let sheet = null;
    function openPicker() {
      const home = booksEl.parentNode;
      sheet = openLayer("sheet", (close) => [
        h(
          "div",
          { class: "sheet-head" },
          h("i", { class: "grab" }),
          h("div", {}, h("span", { class: "label", text: "BOOKS · 词书" }), h("h3", { class: "h2", text: "选择词书" })),
          h("button", { class: "icon-btn", "aria-label": "关闭", html: icons.close, onclick: close })
        ),
        h("p", { class: "sheet-tip", text: "点一本词书查看它的单词；点右边的按钮加入或移出学习计划。" }),
        h("div", { class: "sheet-body scroll" }, booksEl)
      ], { onClose: () => {
        home.append(booksEl);
        sheet = null;
      } });
    }
    const chips = h("div", { class: "chips" }, FILTERS.map(([k, t]) => h("button", {
      class: "chip" + (k === "all" ? " on" : ""),
      "data-f": k,
      text: t,
      onclick: () => {
        if (k === "all") S2.filters.clear();
        else if (S2.filters.has(k)) S2.filters.delete(k);
        else S2.filters.add(k);
        [...chips.children].forEach((c) => c.classList.toggle("on", c.dataset.f === "all" ? !S2.filters.size : S2.filters.has(c.dataset.f)));
        loadWords(true);
      }
    })));
    const fLabel = h("span");
    const fItems = FILTERS.map(([k, t]) => h("button", { class: "fitem", "data-f": k, onclick: (e) => {
      e.stopPropagation();
      chips.querySelector('[data-f="'.concat(k, '"]')).click();
      if (k === "all") closeMenu();
    } }, h("span", { text: t }), h("i", { class: "tick" })));
    const fMenu = h("div", { class: "fmenu", role: "menu" }, fItems);
    const syncFilter = () => {
      const on = FILTERS.filter(([k]) => S2.filters.has(k));
      fLabel.textContent = !on.length ? "全部状态" : on.length === 1 ? on[0][1] : "".concat(on[0][1], " 等 ").concat(on.length, " 项");
      fItems.forEach((b) => b.classList.toggle("on", b.dataset.f === "all" ? !on.length : S2.filters.has(b.dataset.f)));
      fBtn.classList.toggle("active", !!on.length);
    };
    const closeMenu = () => {
      fWrap.classList.remove("open");
      document.removeEventListener("pointerdown", outside, true);
    };
    const outside = (e) => {
      if (!fWrap.contains(e.target)) closeMenu();
    };
    const fBtn = h("button", { class: "fbtn", "aria-haspopup": "menu", onclick: () => {
      var _a2, _b;
      if (fWrap.classList.contains("open")) return closeMenu();
      const r = fBtn.getBoundingClientRect(), tabs = (_b = (_a2 = document.querySelector("#tabs")) == null ? void 0 : _a2.getBoundingClientRect().top) != null ? _b : innerHeight;
      fWrap.classList.toggle("up", r.bottom + fMenu.offsetHeight + 70 > tabs);
      fWrap.classList.add("open");
      document.addEventListener("pointerdown", outside, true);
    } }, fLabel, h("i", { html: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>' }));
    const fWrap = h("div", { class: "fwrap" }, fBtn, fMenu);
    chips.addEventListener("click", () => syncFilter());
    syncFilter();
    const search = h("input", { class: "field", type: "search", placeholder: "搜索单词", "aria-label": "搜索单词" });
    search.addEventListener("input", debounce(() => {
      S2.q = search.value;
      loadWords(true);
    }));
    S2.scope = phone() ? "all" : "book";
    const scopeSeg = h("div", { class: "sscope", role: "group", "aria-label": "搜索范围" }, [["all", "全部"], ["book", "本书"]].map(([k, t]) => h("button", { "data-k": k, class: S2.scope === k ? "on" : "", text: t, title: k === "all" ? "在所有词里搜索" : "只在当前词书里搜索", onclick: () => {
      S2.scope = k;
      [...scopeSeg.children].forEach((b) => b.classList.toggle("on", b.dataset.k === k));
      search.placeholder = k === "all" ? "在全部单词里搜索" : "在当前词书里搜索";
      if (S2.q) loadWords(true);
    } })));
    const searchBox = h("div", { class: "search" }, h("span", { html: icons.search }), search, scopeSeg);
    const syncScope = () => {
      searchBox.classList.toggle("scoped", S2.source !== null);
      search.placeholder = S2.source === null ? "搜索单词" : S2.scope === "all" ? "在全部单词里搜索" : "在当前词书里搜索";
    };
    const sortSeg = h("div", { class: "seg" }, [["due", "到期"], ["term", "字母"], ["added", "最近添加"]].map(([k, t]) => h("button", { class: k === "due" ? "on" : "", text: t, onclick: (e) => {
      S2.sort = k;
      [...sortSeg.children].forEach((b) => b.classList.toggle("on", b === e.target));
      loadWords(true);
    } })));
    const multiBtn = h("button", { class: "chip multi", title: "勾选多个词一起操作（按住 Shift 点击可以连选）", onclick: () => setSelecting(!S2.selecting) }, h("i"), h("span", { text: "多选" }));
    const cntEl = h("b", { text: "0" });
    const bulkBtns = {};
    const bulkBtn = (key, text, cls) => bulkBtns[key] = h("button", { class: cls || "", "data-k": key, text, onclick: () => bulk(key) });
    const allBtn = h("button", { text: "全选", onclick: () => selectAll() });
    const bulkbar = h(
      "div",
      { class: "bulkbar", "data-sfx": "bar" },
      h("span", { class: "cnt" }, "已选", cntEl, "个"),
      allBtn,
      h("span", { class: "sepv" }),
      bulkBtn("prioritize", "优先学"),
      bulkBtn("suspend", "搁置"),
      bulkBtn("lists", "加入词表"),
      bulkBtn("delete", "删除", "warn"),
      bulkBtn("more", "更多…"),
      h("span", { class: "sepv" }),
      h("button", { text: "完成", onclick: () => setSelecting(false) })
    );
    let mainEl;
    function setSelecting(on) {
      S2.selecting = on;
      S2.last = -1;
      app.backHook = on ? () => setSelecting(false) : null;
      if (!on) S2.sel.clear();
      mainEl.classList.toggle("selecting", on);
      mainEl.parentElement.classList.toggle("selecting", on);
      multiBtn.classList.toggle("on", on);
      multiBtn.lastChild.textContent = on ? "退出多选" : "多选";
      paintSel();
    }
    function paintSel() {
      if (S2.selecting) cntEl.textContent = S2.sel.size.toLocaleString("en-US");
      for (const b of Object.values(bulkBtns)) b.disabled = !S2.sel.size;
      const allOn = S2.total && S2.sel.size >= S2.total;
      allBtn.textContent = allOn ? "全不选" : phone() ? "全选" : "全选 ".concat(S2.total.toLocaleString("en-US"), " 个");
      for (const r of wordsEl.querySelectorAll(".word-row")) r.classList.toggle("picked", S2.sel.has(+r.dataset.id));
    }
    function pick(row, e) {
      const rows = [...wordsEl.querySelectorAll(".word-row")], i = rows.indexOf(row), id = +row.dataset.id;
      if (e.shiftKey && S2.last >= 0 && S2.last < rows.length) {
        const on = !S2.sel.has(id), [a, b] = [Math.min(S2.last, i), Math.max(S2.last, i)];
        for (let k = a; k <= b; k++) on ? S2.sel.add(+rows[k].dataset.id) : S2.sel.delete(+rows[k].dataset.id);
      } else if (S2.sel.has(id)) S2.sel.delete(id);
      else S2.sel.add(id);
      S2.last = i;
      paintSel();
    }
    let holdT = 0, holdXY = null;
    const cancelHold = () => {
      clearTimeout(holdT);
      holdT = 0;
    };
    wordsEl.addEventListener("pointerdown", (e) => {
      const row = e.target.closest(".word-row");
      S2.held = false;
      if (!row || e.button > 0) return;
      holdXY = [e.clientX, e.clientY];
      cancelHold();
      holdT = setTimeout(() => {
        var _a2;
        holdT = 0;
        S2.held = true;
        if (!S2.selecting) setSelecting(true);
        if (!S2.sel.has(+row.dataset.id)) pick(row, {});
        if (app.settings.haptic) try {
          (_a2 = window.ShiciAndroid) == null ? void 0 : _a2.vibrate("hard");
        } catch (e2) {
        }
      }, 460);
    });
    wordsEl.addEventListener("pointermove", (e) => {
      if (holdT && Math.hypot(e.clientX - holdXY[0], e.clientY - holdXY[1]) > 8) cancelHold();
    });
    for (const t of ["pointerup", "pointercancel", "pointerleave"]) wordsEl.addEventListener(t, cancelHold);
    wordsEl.addEventListener("contextmenu", (e) => {
      if (e.target.closest(".word-row")) e.preventDefault();
    });
    async function selectAll() {
      try {
        if (S2.total && S2.sel.size >= S2.total) S2.sel.clear();
        else S2.sel = new Set((await api("item_ids", { q: S2.q, filter: filterParam(), source: S2.source })).ids);
        paintSel();
      } catch (e) {
        fail(e);
      }
    }
    async function bulk(action) {
      var _a2;
      const n = S2.sel.size, ids = [...S2.sel];
      if (!n) return;
      if (action === "more") {
        const inList = S2.source === "manual" || ((_a2 = S2.source) == null ? void 0 : _a2.startsWith("list:"));
        const k = await choose("对选中的 ".concat(n, " 个词"), null, [
          phone() ? ["prioritize", "优先学", "排到新词最前面"] : null,
          ["dir", "考察方式…", "设成看释义拼写、两种轮流，或者改回看单词想意思"],
          inList ? ["unlist", "移出「".concat(titleEl.textContent, "」"), "只是从这个词表里拿掉，词和学习记录都留着"] : null,
          ["resume", "恢复", "搁置的词重新出现在复习里"],
          ["reset", "重新学", "学习记录清零，当作新词"],
          ["dictation", "听写纸", "排成 A4 听写纸"],
          ["practice", "练拼写", "用这些词做自由拼写练习"]
        ].filter(Boolean));
        if (!k) return;
        action = k;
      }
      if (action === "dictation") return dictationModal({ ids, total: n, title: titleEl.textContent });
      if (action === "practice") return practiceFrom({ ids }, n, "选中的 ".concat(n, " 个词"));
      if (action === "lists") return listPicker("把选中的 ".concat(n, " 个词加入词表"), async (target) => {
        const r = await api("list_members", __spreadValues({ ids, op: "add" }, target));
        toast("已把 ".concat(n, " 个词加入「").concat(r.title, "」").concat(r.count < n ? "（".concat(n - r.count, " 个本来就在里面）") : ""));
        S2.sel.clear();
        await reload();
      });
      if (action === "unlist") {
        try {
          await api("list_members", { ids, op: "remove", id: S2.source });
          toast("已从「".concat(titleEl.textContent, "」移出 ").concat(n, " 个词").concat(S2.source !== "manual" ? "，不在别的词书里的放进了「自己添加的词」" : ""));
          S2.sel.clear();
          await reload();
        } catch (e) {
          fail(e);
        }
        return;
      }
      if (action === "dir") {
        const d = await choose("选中的 ".concat(n, " 个词怎么考？"), "设成「看释义拼写」的词，复习时会给出中文释义，要把单词拼出来，也按记忆曲线安排复习。", DIRS.map(([k, t, d2]) => [String(k), t, d2]));
        if (d == null) return;
        try {
          await api("items_dir", { ids, dir: +d });
          toast("已把 ".concat(n, " 个词设成「").concat(DIRS[+d][1], "」"));
          S2.sel.clear();
          await reload();
        } catch (e) {
          fail(e);
        }
        return;
      }
      const sure = {
        reset: ["重新学这 " + n + " 个词？", "它们的学习记录会清零，当作新词重新出现。", { ok: "重新学" }],
        delete: ["删除这 " + n + " 个词？", "这些词和它们的学习记录会从词库里删掉，不能恢复。", { ok: "删除", danger: true }]
      }[action];
      if (sure && !await ask(...sure)) return;
      try {
        await api("items_bulk", { ids, action });
        toast({
          prioritize: "".concat(n, " 个词已排到新词最前面"),
          suspend: "已搁置 ".concat(n, " 个词，不会再出现在复习里"),
          resume: "已恢复 ".concat(n, " 个词"),
          reset: "".concat(n, " 个词已重置为新词"),
          delete: "已删除 ".concat(n, " 个词")
        }[action]);
        S2.sel.clear();
        S2.last = -1;
        await reload();
      } catch (e) {
        fail(e);
      }
    }
    root.append(h(
      "div",
      { class: "library" },
      h(
        "aside",
        { class: "lib-side" },
        h("div", { class: "rise" }, h("span", { class: "label", html: '<b>02</b> / LIBRARY<span class="sep">·</span>词库' })),
        h(
          "div",
          { class: "acts rise", style: { "--i": 1 } },
          h("button", { class: "btn sm", onclick: () => {
            var _a2;
            return addWordModal(reload, S2.source === "manual" || ((_a2 = S2.source) == null ? void 0 : _a2.startsWith("list:")) ? S2.source : null);
          } }, "＋ 添加单词"),
          h("button", { class: "btn ghost sm", onclick: () => importModal(reload) }, "导入词表"),
          // 手机上一排放不下：听写纸、练拼写、快速过词收进「更多…」
          h("button", { class: "btn ghost sm acts-more", onclick: async () => {
            var _a2;
            const k = await choose(S2.source ? "「".concat(titleEl.textContent, "」") : "全部单词", null, [
              ["dict", "听写纸", "把当前列表里的词排成 A4 听写纸"],
              ["spell", "练拼写", "用当前列表里的词做自由拼写练习"],
              ["check", "快速过词", "把还没学的词快速过一遍：认识的直接标掉，不认识的先学"]
            ]);
            if (k) (_a2 = root.querySelector('.acts [data-act="'.concat(k, '"]'))) == null ? void 0 : _a2.click();
          } }, "更多…"),
          h("button", { class: "btn ghost sm", onclick: () => dictationModal({
            q: S2.q,
            filter: filterParam(),
            source: S2.q && S2.scope === "all" ? null : S2.source,
            sort: S2.sort,
            total: S2.total,
            title: S2.q ? "搜索：".concat(S2.q) : titleEl.textContent
          }), "data-act": "dict" }, "听写纸"),
          h("button", { class: "btn ghost sm", onclick: () => practiceFrom(
            { lib: true, q: S2.q, filter: filterParam(), source: S2.q && S2.scope === "all" ? null : S2.source },
            S2.total,
            S2.q ? "搜索“".concat(S2.q, "”") : titleEl.textContent
          ), "data-act": "spell" }, "练拼写"),
          h("button", { class: "btn ghost sm", "data-act": "check", title: "把还没学的词快速过一遍：认识的直接标掉，不认识的排到前面先学", onclick: () => {
            app.quickReq = { source: S2.source, title: S2.source ? titleEl.textContent : "全部单词" };
            location.hash = "#/check";
          } }, "快速过词")
        ),
        pickEl,
        booksEl
      ),
      h(
        "div",
        { class: "lib-main" },
        h("div", { class: "lib-head rise", style: { "--i": 1 } }, h("div", {}, countEl, titleEl), multiBtn),
        h("div", { class: "lib-tools rise", style: { "--i": 2 } }, searchBox, chips, sortSeg, fWrap),
        headEl,
        wordsEl,
        bulkbar
      )
    ));
    mainEl = root.querySelector(".lib-main");
    syncScope();
    if (phone()) {
      root.querySelector(".lib-side > .rise").after(h("div", { class: "lib-search rise", style: { "--i": 1 } }, searchBox));
      const tools = root.querySelector(".lib-tools");
      countEl.classList.add("lib-count");
      tools.prepend(countEl);
      const acts = root.querySelector(".lib-side .acts");
      acts.classList.remove("rise");
      pickEl.classList.remove("rise");
      root.querySelector(".library").append(h("div", { class: "lib-dock rise", style: { "--i": 3 } }, pickEl, h("div", { class: "acts-wrap" }, acts, bulkbar)));
    }
    app.keyHandler = (e, typing) => {
      if (!S2.selecting) return false;
      if (e.key === "Escape") {
        setSelecting(false);
        return true;
      }
      if (!typing && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") {
        selectAll();
        return true;
      }
      return false;
    };
    async function loadBooks() {
      var _a2;
      const d = await api("books");
      const row = (b, src, isBook) => {
        const p = b.in_plan ? b.learned / b.in_plan : 0;
        const el = h(
          "div",
          { class: "book" + (S2.source === src ? " sel" : ""), onclick: () => select(src, b.title) },
          h("div", { class: "t" }, h("span", { text: b.title, title: b.title }), isBook && b.subtitle !== b.title ? h("small", { text: b.subtitle }) : null),
          h("div", { class: "m", text: b.enabled === false ? "".concat(b.count.toLocaleString("en-US"), " 词") : "已学 ".concat(b.learned, " / ").concat(b.in_plan.toLocaleString("en-US")) }),
          isBook ? h("button", {
            class: "plan" + (b.enabled !== false ? " on" : ""),
            text: b.enabled !== false ? "计划中" : "加入计划",
            title: b.enabled !== false ? "点击移出学习计划（学过的词会保留）" : "加入学习计划",
            onclick: (e) => {
              e.stopPropagation();
              toggle(b, src, isBook, e.target);
            }
          }) : h("button", {
            class: "plan" + (b.paused ? "" : " on"),
            text: b.paused ? "已暂停" : "管理",
            title: "重命名、暂停、合并、复制、删除这个词表",
            onclick: (e) => {
              e.stopPropagation();
              manageList(b);
            }
          }),
          h("div", { class: "bar" }, h("i"))
        );
        requestAnimationFrame(() => el.style.setProperty("--p", p));
        return el;
      };
      const en = d.books.filter((b) => b.lang === "en"), ja = d.books.filter((b) => b.lang === "ja");
      const cur = S2.source === null ? null : (_a2 = [...d.lists.map((b) => [b.id, b]), ...d.books.map((b) => ["book:" + b.id, b])].find(([k]) => k === S2.source)) == null ? void 0 : _a2[1];
      const inPlan = d.lists.length + d.books.filter((b) => b.enabled !== false).length;
      pickTitle.textContent = cur ? cur.title : "全部单词";
      pickMeta.textContent = !cur ? inPlan ? "".concat(inPlan, " 本在学习计划中 · 共 ").concat(d.lists.length + d.books.length, " 本可选") : "还没有词书在计划中 · 共 ".concat(d.books.length, " 本可选") : cur.enabled === false ? "".concat(cur.count.toLocaleString("en-US"), " 词 · 未加入计划") : "已学 ".concat(cur.learned, " / ").concat(cur.in_plan.toLocaleString("en-US"));
      fill(
        booksEl,
        h("div", { class: "book" + (S2.source === null ? " sel" : ""), onclick: () => select(null, "全部单词") }, h("div", { class: "t", text: "全部单词" }), h("div", { class: "m", text: "词库里的所有词" })),
        h(
          "h4",
          { class: "label lists-h" },
          h("span", { text: "我的词表" }),
          h("button", { class: "link new-list", text: "＋ 新建", title: "新建一个空词表，之后可以往里面加词", onclick: async (e) => {
            e.stopPropagation();
            const name = await promptName("新建词表", "", "给词表起个名字，比如「阅读里的生词」。之后添加单词时可以选放进这个词表，也可以在词库里多选一些词加进来。");
            if (!name) return;
            try {
              const r = await api("list_create", { name });
              toast("已新建「".concat(r.title, "」"));
              await loadBooks();
              select(r.id, r.title);
            } catch (er) {
              fail(er);
            }
          } })
        ),
        d.lists.map((b) => row(b, b.id, false)),
        h("h4", { class: "label", text: "英语词书" }),
        en.map((b) => row(b, "book:" + b.id, true)),
        h("h4", { class: "label", text: "日语词书 · JLPT" }),
        ja.map((b) => row(b, "book:" + b.id, true))
      );
      if (!booksShown) {
        booksShown = true;
        [...booksEl.children].forEach((el, i) => {
          el.classList.add("rise");
          el.style.setProperty("--i", Math.min(i + 2, 14));
          el.style.animationDuration = ".6s";
          const done = (e) => {
            if (e.target !== el) return;
            el.removeEventListener("animationend", done);
            el.classList.remove("rise");
            el.style.removeProperty("--i");
            el.style.animationDuration = "";
          };
          el.addEventListener("animationend", done);
        });
      }
    }
    async function toggle(b, src, isBook, btn) {
      btn.disabled = true;
      try {
        if (b.enabled === false) {
          const r = await api("book_enable", { id: b.id });
          toast("《".concat(b.title, "》已加入计划，新增 ").concat(r.added, " 词"));
        } else {
          const r = await api("source_remove", { id: src });
          toast("已移出《".concat(b.title, "》：删除 ").concat(r.removed, " 个没学过的词").concat(r.kept ? "，保留 ".concat(r.kept, " 个学过的") : ""));
          if (S2.source === src) {
            S2.source = null;
            titleEl.textContent = "全部单词";
          }
        }
        await reload();
      } catch (e) {
        fail(e);
        btn.disabled = false;
      }
    }
    async function manageList(b) {
      const d = await api("books");
      const others = d.lists.filter((x) => x.id !== b.id);
      const k = await choose("「".concat(b.title, "」"), "".concat(b.in_plan.toLocaleString("en-US"), " 个词，已学 ").concat(b.learned).concat(b.paused ? " · 已暂停" : ""), [
        b.paused ? ["resume", "继续学习", "这个词表里的词重新出现在新词和复习里"] : ["pause", "暂停学习", "先不学这个词表：词和学习记录都留着，随时可以继续"],
        ["rename", "重命名", null],
        ["copy", "复制一份", "复制成一个新词表，之后两边可以分别增删"],
        others.length ? ["merge", "合并到别的词表…", "把这里的词都放进另一个词表，然后删掉这个"] : null,
        ["delete", "删除词表…", "可以选只删词表、词留着，或者连同没学过的词一起删"]
      ].filter(Boolean));
      try {
        if (k === "pause" || k === "resume") {
          await api("list_pause", { id: b.id, paused: k === "pause" });
          toast(k === "pause" ? "「".concat(b.title, "」已暂停，想学的时候点「已暂停」→ 继续学习") : "「".concat(b.title, "」继续学习"));
        } else if (k === "rename") {
          const name = await promptName("重命名词表", b.id === "manual" ? "" : b.title, b.id === "manual" ? "「自己添加的词」改名后会变成一个普通词表；之后再添加的词还是先放进「自己添加的词」。" : null);
          if (!name || name === b.title) return;
          const r = await api("list_rename", { id: b.id, name });
          toast("已改名为「".concat(r.title, "」"));
          if (S2.source === b.id) {
            S2.source = r.id;
            titleEl.textContent = r.title;
          }
        } else if (k === "copy") {
          const name = await promptName("复制词表", "".concat(b.title, "（副本）"));
          if (!name) return;
          const r = await api("list_copy", { id: b.id, name });
          toast("已复制成「".concat(r.title, "」，").concat(r.count, " 个词"));
        } else if (k === "merge") {
          const into = await choose("把「".concat(b.title, "」合并到…"), "合并后这个词表会删掉，里面的词和学习记录都留着。", others.map((x) => [x.id, x.title, "".concat(x.in_plan, " 个词")]));
          if (!into) return;
          const r = await api("list_merge", { id: b.id, into });
          toast("已合并到「".concat(r.title, "」"));
          if (S2.source === b.id) {
            S2.source = into;
            titleEl.textContent = r.title;
          }
        } else if (k === "delete") {
          const how = await choose("删除「".concat(b.title, "」？"), "学过的词无论选哪种都会留着。", [
            ["keep", "只删词表，词都留着", b.id === "manual" ? "词还在词库里（在「全部单词」里能看到）" : "词放进「自己添加的词」，以后还能学"],
            ["delete", "连同没学过的词一起删", "没学过、也不在别的词书里的词会被删掉，不能恢复", true]
          ]);
          if (!how) return;
          if (how === "delete" && !await ask("确定删除「".concat(b.title, "」和里面没学过的词？"), "删掉的词不能恢复。", { ok: "删除", danger: true })) return;
          const r = await api("list_delete", { id: b.id, words: how });
          toast(how === "delete" ? "已删除「".concat(b.title, "」：删掉 ").concat(r.removed, " 个没学过的词").concat(r.kept ? "，保留 ".concat(r.kept, " 个学过的") : "") : "已删除「".concat(b.title, "」，词都留着"));
          if (S2.source === b.id) {
            S2.source = null;
            titleEl.textContent = "全部单词";
          }
        } else return;
        await reload();
      } catch (e) {
        fail(e);
      }
    }
    function select(src, title) {
      sheet == null ? void 0 : sheet.close();
      S2.source = src;
      syncScope();
      titleEl.textContent = title;
      [...booksEl.querySelectorAll(".book")].forEach((el) => el.classList.remove("sel"));
      loadBooks();
      loadWords(true);
    }
    async function loadWords(reset) {
      var _a2;
      if (reset) {
        S2.offset = 0;
        wordsEl.scrollTop = 0;
      }
      const n = pageSize();
      const d = await api("items", { q: S2.q, filter: filterParam(), source: S2.q && S2.scope === "all" ? null : S2.source, sort: S2.sort, offset: S2.offset, limit: n });
      S2.total = d.total;
      S2.now = Date.now() / 1e3;
      countEl.textContent = "".concat(d.total.toLocaleString("en-US"), " WORDS");
      const rows = d.items.map((it, i) => h(
        "button",
        {
          class: "word-row rise" + (S2.sel.has(it.id) ? " picked" : ""),
          "data-id": it.id,
          style: { "--i": Math.min(i, 14), "--d": "0ms", "animation-duration": ".5s" },
          onclick: (e) => {
            if (S2.held) {
              S2.held = false;
              return;
            }
            S2.selecting ? pick(e.currentTarget, e) : detail(it.id);
          }
        },
        h("i", { class: "ck" }),
        h("span", { class: "w", lang: it.lang, text: it.term }),
        h("span", { class: "r", text: it.reading }),
        h("span", { class: "d", text: it.definition }),
        h("span", { class: "s" }, h("i", { class: "dot " + it.status }), STATUS[it.status]),
        h("span", { class: "due", text: it.status === "new" || it.status === "suspended" ? "—" : fmtDue(it.due, S2.now) })
      ));
      if (reset) fill(wordsEl, rows);
      else {
        (_a2 = $(".more", wordsEl)) == null ? void 0 : _a2.remove();
        wordsEl.append(...rows);
      }
      const MAX_ROWS = 120, kids = [...wordsEl.querySelectorAll(".word-row")];
      if (kids.length > MAX_ROWS) kids.slice(0, kids.length - MAX_ROWS).forEach((n2) => n2.remove());
      S2.offset += d.items.length;
      if (S2.selecting) paintSel();
      if (!d.total) {
        fill(wordsEl, h(
          "div",
          { class: "empty" },
          h("p", { class: "h3", text: S2.q || S2.filters.size ? "没有符合条件的词" : "这里还没有词" }),
          h("p", { text: S2.q || S2.filters.size ? "换个搜索词或筛选条件试试。" : phone() ? "选一本词书加入学习计划，或者添加、导入自己的词。" : "在左边把一本词书加入计划，或者添加、导入自己的词。" }),
          !S2.q && !S2.filters.size && phone() ? h("button", { class: "btn sm", style: { "margin-top": "18px" }, onclick: () => openPicker() }, "选择词书") : null
        ));
      } else if (S2.offset < d.total) {
        wordsEl.append(h("button", { class: "btn ghost sm more", onclick: () => loadWords(false) }, "再显示 ".concat(Math.min(n, d.total - S2.offset), " 个")));
      }
    }
    async function reload() {
      await Promise.all([loadBooks(), loadWords(true)]);
      refreshNav();
    }
    const detail = (id) => itemDrawer(id, () => {
      loadBooks();
      loadWords(true);
      refreshNav();
    });
    await reload();
    alignHead();
    return () => {
      ro.disconnect();
      document.removeEventListener("pointerdown", outside, true);
    };
  }
  async function itemDrawer(id, onChange) {
    let it;
    try {
      it = await api("item", { id });
    } catch (e) {
      return fail(e);
    }
    let dirty = false;
    const save = async (patch, msg) => {
      try {
        it = await api("item_update", __spreadValues({ id }, patch));
        dirty = true;
        if (msg) toast(msg);
        render();
      } catch (e) {
        fail(e);
      }
    };
    const body = h("div", { class: "drawer-body scroll" });
    const foot2 = h("div", { class: "drawer-foot" });
    const layer = openLayer("drawer", (close) => [
      h("div", { class: "drawer-head" }, h("span", { class: "label", text: "WORD · 单词详情" }), h("button", { class: "icon-btn", "aria-label": "关闭", html: icons.close, onclick: close })),
      body,
      foot2
    ], { onClose: () => dirty && (onChange == null ? void 0 : onChange()) });
    bindTips(layer.box);
    function render() {
      const c = it.card, now = Date.now() / 1e3;
      const def = h("textarea", { class: "field", rows: 3, placeholder: "留空则使用内置词典的释义" });
      def.value = it.custom_definition ? it.definition : "";
      const note = h("textarea", { class: "field", rows: 2, placeholder: "写一句帮自己记住它的话…" });
      note.value = it.note;
      const exEn = h("input", { class: "field", placeholder: "例句（原文）" }), exZh = h("input", { class: "field", placeholder: "译文（可不填）", style: { "margin-top": "8px" } });
      const kv = (k, v) => h("div", {}, h("span", { class: "label", text: k }), h("span", { class: "num", text: v }));
      fill(
        body,
        h("span", { class: "label", style: { display: "flex", gap: "8px", "align-items": "center", "margin-top": "14px" } }, h("i", { class: "dot " + it.status }), STATUS[it.status], it.sources.length ? " · " + it.sources.join(" / ") : ""),
        h("h2", { class: "term", lang: it.lang, text: it.term }),
        h(
          "div",
          { class: "reading" },
          it.reading ? it.lang === "ja" ? it.reading : "/".concat(it.reading, "/") : "",
          h("button", { class: "icon-btn", "aria-label": "朗读", html: icons.speaker, onclick: () => speak(it.term, it.lang) })
        ),
        h(
          "section",
          {},
          h("span", { class: "label", text: "DEFINITION · 释义" }),
          defBlock(it.definition, 12, { style: { "max-height": "none" } }),
          it.auto_def ? h("p", { class: "auto-def", text: "这条中文释义是程序自动匹配的，仅供参考。" }) : null
        ),
        wordExtras(it) ? h("section", {}, h("span", { class: "label", text: "WORD FAMILY · 词根与近反义" }), wordExtras(it)) : null,
        c ? h(
          "section",
          {},
          h("span", { class: "label", text: "MEMORY · 记忆状态" }),
          h(
            "div",
            { class: "kv" },
            kv("现在还记得", pct(c.recall)),
            kv("稳定度", c.stability < 10 ? c.stability.toFixed(1) + " 天" : Math.round(c.stability) + " 天"),
            kv("下次复习", fmtDue(c.due, now)),
            kv("复习 / 遗忘", "".concat(c.reps, " / ").concat(c.lapses))
          ),
          h("div", { class: "chart", style: { padding: "18px 0 0" } }, curveChart(c.curve, {
            retention: c.retention,
            height: 200,
            width: 490,
            marks: [{ t: c.elapsed_days, label: "现在", accent: true }, ...c.due_days > c.elapsed_days + c.span * 0.06 ? [{ t: c.due_days, label: "下次复习" }] : []]
          })),
          it.logs.length ? h(
            "div",
            { style: { "margin-top": "14px" } },
            h("span", { class: "label", style: { display: "block", "margin-bottom": "10px" }, text: "最近的评分（新 → 旧）" }),
            h("div", { class: "hist" }, it.logs.map((l) => h("i", { class: "r" + l.rating, "data-tip": "".concat(new Date(l.ts * 1e3).toLocaleDateString("zh-CN"), "<br>").concat(["", "忘记", "模糊", "认识", "太简单"][l.rating]).concat(l.mode === "spell" ? " · 拼写" : "") })))
          ) : null
        ) : null,
        h(
          "section",
          {},
          h("span", { class: "label", text: "EXAMPLES · 例句" }),
          it.examples.length ? it.examples.map((ex, i) => {
            const el = exampleEl(ex, it.term, it.lang);
            if (i < it.my_examples.length) el.append(h("button", { class: "link", style: { "margin-top": "4px" }, text: "删除这条", onclick: () => save({ examples: it.my_examples.filter((_, j) => j !== i) }, "例句已删除") }));
            return el;
          }) : h("p", { class: "mute small", text: "暂时没有例句。" }),
          h(
            "div",
            { style: { "margin-top": "12px" } },
            exEn,
            exZh,
            h("button", { class: "btn ghost sm", style: { "margin-top": "10px" }, onclick: () => exEn.value.trim() ? save({ examples: [...it.my_examples, { en: exEn.value, zh: exZh.value }] }, "例句已添加") : exEn.focus() }, "添加例句")
          )
        ),
        h(
          "section",
          {},
          h("span", { class: "label", text: "TEST · 考察方式" }),
          h("div", { class: "seg dir-seg" }, DIRS.map(([k, t]) => h("button", {
            class: it.dir === k ? "on" : "",
            type: "button",
            text: t,
            onclick: () => it.dir !== k && save({ dir: k }, k ? "复习「".concat(it.term, "」时会").concat(k === 1 ? "看释义拼写" : "两种方式轮流考") : "改回看单词想意思")
          }))),
          h("p", { class: "mute small", style: { "margin-top": "8px" }, text: "「看释义拼写」：复习时给出中文释义，要把单词拼出来，同样按记忆曲线安排。适合要会写的词。" })
        ),
        h("section", {}, h("span", { class: "label", text: "MEMO · 助记" }), note),
        h(
          "section",
          {},
          h("span", { class: "label", text: "CUSTOM · 自定义释义" }),
          def,
          h("button", { class: "btn sm", style: { "margin-top": "12px" }, onclick: () => save({ note: note.value, definition: def.value }, "已保存") }, "保存助记和释义")
        )
      );
      fill(
        foot2,
        h("button", { class: "btn ghost sm", onclick: () => save({ suspended: !it.suspended }, it.suspended ? "已恢复，会重新出现在复习里" : "已搁置，不会再出现在复习里") }, it.suspended ? "恢复学习" : "搁置（已经很熟）"),
        c ? h("button", { class: "btn ghost sm", onclick: async () => await ask("重新学这个词？", "它的学习记录会清零，当作新词重新出现。", { ok: "重新学" }) && save({ reset: true }, "已重置为新词") }, "重新学") : null,
        h("button", { class: "btn danger sm", style: { "margin-left": "auto" }, onclick: async () => {
          if (!await ask("删除「".concat(it.term, "」？"), "这个词和它的学习记录会从词库里删掉，不能恢复。", { ok: "删除", danger: true })) return;
          try {
            await api("item_delete", { ids: [id] });
            dirty = true;
            toast("已删除");
            layer.close();
          } catch (e) {
            fail(e);
          }
        } }, "删除")
      );
    }
    render();
  }
  function choose(title, text, options) {
    return new Promise((resolve) => {
      let answer = null;
      openLayer("modal", (close) => [
        h(
          "div",
          { class: "modal-head" },
          h("div", {}, h("h3", { class: "h3", style: { "font-size": "22px" }, text: title }), text ? h("p", { class: "mute small", style: { "margin-top": "8px" }, text }) : null),
          h("button", { class: "icon-btn", "aria-label": "关闭", html: icons.close, onclick: close })
        ),
        h("div", { class: "modal-body choose" }, options.map(([k, t, d, danger]) => h("button", {
          class: "choice" + (danger ? " danger" : ""),
          type: "button",
          onclick: () => {
            answer = k;
            close();
          }
        }, h("b", { text: t }), d ? h("span", { text: d }) : null)))
      ], { width: "460px", onClose: () => resolve(answer) });
    });
  }
  function promptName(title, value = "", tip = null) {
    return new Promise((resolve) => {
      let answer = null;
      const input = h("input", { class: "field", value, maxlength: 40, placeholder: "词表名称", autocomplete: "off" });
      openLayer("modal", (close) => {
        const ok = () => {
          const v = input.value.trim();
          if (!v) return input.focus();
          answer = v;
          close();
        };
        input.addEventListener("keydown", (e) => {
          if (e.key === "Enter" && !e.isComposing) {
            e.preventDefault();
            ok();
          }
        });
        setTimeout(() => {
          input.focus();
          input.select();
        }, 60);
        return [
          h("div", { class: "modal-head" }, h("h3", { class: "h3", style: { "font-size": "22px" }, text: title })),
          h("div", { class: "modal-body" }, tip ? h("p", { class: "mute small", style: { "margin-bottom": "12px" }, text: tip }) : null, input),
          h("div", { class: "modal-foot" }, h("button", { class: "btn ghost sm", type: "button", onclick: close }, "取消"), h("button", { class: "btn sm", type: "button", onclick: ok }, "确定"))
        ];
      }, { width: "440px", onClose: () => resolve(answer) });
    });
  }
  async function listPicker(title, onPick) {
    let d;
    try {
      d = await api("books");
    } catch (e) {
      return fail(e);
    }
    const k = await choose(title, null, [...d.lists.map((x) => [x.id, x.title, "".concat(x.in_plan.toLocaleString("en-US"), " 个词")]), ["__new", "＋ 新建一个词表", null]]);
    if (!k) return;
    let target = { id: k };
    if (k === "__new") {
      const name = await promptName("新建词表");
      if (!name) return;
      target = { new_name: name };
    }
    try {
      await onPick(target);
    } catch (e) {
      fail(e);
    }
  }
  function addWordModal(onDone, listId = null) {
    let lang = "auto", added = 0;
    const listSel = h("select", { class: "field", "aria-label": "放进哪个词表" }, h("option", { value: "manual", text: "自己添加的词" }));
    api("books").then((d) => {
      for (const x of d.lists) if (x.id !== "manual") listSel.append(h("option", { value: x.id, text: x.title }));
      listSel.append(h("option", { value: "__new", text: "＋ 新建词表…" }));
      if (listId) listSel.value = listId;
    }).catch(() => {
    });
    let lastList = listSel.value;
    listSel.addEventListener("change", async () => {
      if (listSel.value !== "__new") {
        lastList = listSel.value;
        return;
      }
      const name = await promptName("新建词表");
      if (!name) {
        listSel.value = lastList;
        return;
      }
      try {
        const r = await api("list_create", { name });
        listSel.insertBefore(h("option", { value: r.id, text: r.title }), listSel.lastChild);
        listSel.value = lastList = r.id;
        added++;
      } catch (e) {
        fail(e);
        listSel.value = lastList;
      }
    });
    const term = h("input", { class: "big-input", placeholder: "输入单词", autofocus: true, autocomplete: "off", spellcheck: "false" });
    const reading = h("input", { class: "field", placeholder: "音标或假名（可不填）" });
    const def = h("textarea", { class: "field", rows: 3, placeholder: "释义。词典里有的词会自动填上，可以改。" });
    const note = h("input", { class: "field", placeholder: "助记（可不填）" });
    const sugg = h("div", { class: "sugg" });
    const status = h("span", { class: "label grow" });
    let auto = { def: "", reading: "" };
    const lookup = debounce(async () => {
      const t = term.value.trim();
      if (!t) {
        fill(sugg);
        status.textContent = "";
        return;
      }
      try {
        const r = await api("lookup", { term: t, lang });
        if (term.value.trim() !== t) return;
        const e = r.entry && r.entry.word.toLowerCase() === t.toLowerCase() ? r.entry : null;
        if (def.value === auto.def) {
          def.value = auto.def = (e == null ? void 0 : e.translation) || "";
        }
        if (reading.value === auto.reading) {
          reading.value = auto.reading = (e == null ? void 0 : e.phonetic) || "";
        }
        status.textContent = r.exists ? "已经在词库里了" : e ? "词典里有这个词" : r.entry ? "词典里有它的原形 ".concat(r.entry.word) : "词典里没有，请自己填释义";
        fill(sugg, ...r.suggest.filter((s) => s.word.toLowerCase() !== t.toLowerCase()).map((s) => h("button", { class: "chip", type: "button", text: s.word, onclick: () => {
          term.value = s.word;
          lookup();
          term.focus();
        } })));
      } catch (e) {
        fail(e);
      }
    }, 180);
    term.addEventListener("input", lookup);
    const submit = async () => {
      try {
        const given = def.value;
        const r = await api("add_word", { term: term.value, lang, reading: reading.value, definition: given, note: note.value, list: listSel.value === "__new" ? "manual" : listSel.value });
        added++;
        if (r.conflict) {
          const c = r.conflict;
          const k = await choose("「".concat(r.term, "」已经在词库里了"), "这次填的释义和它现在的释义不一样，要用哪个？", [
            ["old", "保留原来的", c.current.split("\n").slice(0, 2).join("；").slice(0, 60)],
            ["new", "换成这次填的", c.given.split("\n").slice(0, 2).join("；").slice(0, 60)],
            ["both", "两个合在一起", "原来的释义后面接上这次填的"]
          ]);
          if (k === "new" || k === "both") {
            await api("item_update", { id: c.id, definition: k === "new" ? c.given : "".concat(c.current.trim(), "\n").concat(c.given.trim()) });
            toast(k === "new" ? "已把「".concat(r.term, "」的释义换成新的") : "已把新释义合并进「".concat(r.term, "」"));
          } else toast("「".concat(r.term, "」已在词库里，释义没改，已提到前面优先学"));
        } else toast(r.added ? "已添加「".concat(r.term, "」").concat(r.list !== "自己添加的词" ? "到「".concat(r.list, "」") : "") : "「".concat(r.term, "」已在词库里").concat(r.list !== "自己添加的词" ? "，已加入「".concat(r.list, "」") : "", "，已提到前面优先学"));
        term.value = def.value = reading.value = note.value = "";
        auto = { def: "", reading: "" };
        fill(sugg);
        status.textContent = "";
        term.focus();
      } catch (e) {
        fail(e);
      }
    };
    const seg = h("div", { class: "seg" }, [["auto", "自动"], ["en", "英语"], ["ja", "日语"]].map(([k, t]) => h("button", { class: k === "auto" ? "on" : "", type: "button", text: t, onclick: (e) => {
      lang = k;
      [...seg.children].forEach((b) => b.classList.toggle("on", b === e.target));
      lookup();
    } })));
    openLayer("modal", (close) => {
      const form = h(
        "form",
        { onsubmit: (e) => {
          e.preventDefault();
          submit();
        } },
        h(
          "div",
          { class: "modal-head" },
          h("div", {}, h("span", { class: "label", text: "ADD · 添加单词" }), h("h3", { class: "h2", style: { "margin-top": "10px" }, text: "加一个生词" })),
          h("button", { class: "icon-btn", type: "button", "aria-label": "关闭", html: icons.close, onclick: close })
        ),
        h(
          "div",
          { class: "modal-body" },
          h("div", { class: "form-row" }, term, sugg),
          h("div", { class: "form-row" }, h("span", { class: "label", text: "语言" }), seg),
          h("div", { class: "form-row" }, h("span", { class: "label", text: "读音" }), reading),
          h("div", { class: "form-row" }, h("span", { class: "label", text: "释义" }), def),
          h("div", { class: "form-row" }, h("span", { class: "label", text: "助记" }), note),
          h("div", { class: "form-row" }, h("span", { class: "label", text: "放进" }), listSel)
        ),
        h("div", { class: "modal-foot" }, status, h("button", { class: "btn ghost sm", type: "button", onclick: close }, "完成"), h("button", { class: "btn sm", type: "submit" }, "添加", h("kbd", { text: "ENTER" })))
      );
      def.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          submit();
        }
      });
      return form;
    }, { onClose: () => added && onDone() });
  }
  function practiceFrom(params, total, title) {
    if (!total) return toast("现在的列表里没有词，换个词书或筛选条件再试");
    app.practiceReq = { params, total, title };
    location.hash = "#/review?mode=practice&lib=1";
  }
  function dictationModal(ctx2) {
    if (!ctx2.total) return toast("现在的列表里没有词，换个词书或筛选条件再试");
    const opt = { mode: "zh", count: Math.min(40, ctx2.total) || 40, shuffle: true, answers: true };
    const seg = (key, opts) => {
      const el = h("div", { class: "seg" }, opts.map(([k, t]) => h("button", { "data-k": String(k), text: t, onclick: () => {
        opt[key] = k;
        sync();
      } })));
      const sync = () => [...el.children].forEach((b) => b.classList.toggle("on", b.dataset.k === String(opt[key])));
      sync();
      return el;
    };
    const tog = (key, label) => {
      const el = h("button", {
        class: "toggle",
        role: "switch",
        "aria-label": label,
        "aria-checked": String(opt[key]),
        onclick: () => {
          opt[key] = !opt[key];
          el.setAttribute("aria-checked", String(opt[key]));
        }
      });
      return el;
    };
    const counts = [20, 40, 60, 100].filter((n) => n < ctx2.total).map((n) => [n, String(n)]).concat([[0, ctx2.total > 2e3 ? "2000" : "全部 ".concat(ctx2.total)]]);
    if (!counts.some(([n]) => n === opt.count)) opt.count = counts[0][0];
    const name = h("input", { class: "field", value: ctx2.title || "单词听写", maxlength: 40, "aria-label": "标题" });
    const row = (t, d, ctl) => h("div", { class: "set-row dict-row" }, h("div", { class: "txt" }, h("b", { text: t }), d ? h("span", { text: d }) : null), h("div", { class: "ctl" }, ctl));
    openLayer("modal", (close) => {
      const go = h("button", { class: "btn sm", onclick: async () => {
        go.disabled = true;
        try {
          await makeDictation(__spreadProps(__spreadValues({}, ctx2.ids ? { ids: ctx2.ids } : { q: ctx2.q, filter: ctx2.filter, source: ctx2.source, sort: ctx2.sort }), {
            mode: opt.mode,
            count: opt.count,
            shuffle: opt.shuffle,
            answers: opt.answers,
            title: name.value.trim()
          }));
          close();
        } catch (e) {
          fail(e);
        } finally {
          go.disabled = false;
        }
      } }, app.info.android ? "打印 / 存成 PDF" : "生成 PDF");
      return [
        h(
          "div",
          { class: "modal-head" },
          h(
            "div",
            {},
            h("span", { class: "label", text: "DICTATION · 听写纸" }),
            h("h3", { class: "h2", style: { "margin-top": "10px" }, text: "打印听写纸" })
          ),
          h("button", { class: "icon-btn", "aria-label": "关闭", html: icons.close, onclick: close })
        ),
        h(
          "div",
          { class: "modal-body dict-body" },
          h("p", { class: "note", text: "从".concat(ctx2.ids ? "选中的" : "当前列表里的", " ").concat(ctx2.total.toLocaleString("en-US"), " 个词里出题，排成 A4 纸，一页 40 题，最后附答案。") }),
          row("标题", null, name),
          row("题型", null, seg("mode", [["zh", "看释义写单词"], ["word", "看单词写释义"]])),
          row("题数", ctx2.total > 2e3 ? "最多 2000 个" : null, seg("count", counts)),
          row("打乱顺序", null, tog("shuffle", "打乱顺序")),
          row("附答案页", null, tog("answers", "附答案页"))
        ),
        h("div", { class: "modal-foot" }, h("button", { class: "btn ghost sm", onclick: close }, "取消"), go)
      ];
    }, { width: "600px" });
  }
  async function makeDictation(p) {
    var _a2;
    if ((_a2 = window.ShiciAndroid) == null ? void 0 : _a2.printHtml) {
      const r2 = await api("dictation", p);
      window.ShiciAndroid.printHtml(r2.html, location.origin + "/", r2.filename.replace(/\.pdf$/, ""));
      return toast("在打印页面里选「另存为 PDF」就能存到手机，也可以直接连打印机", 5e3);
    }
    if (app.info.pdf) {
      const r2 = await api("dictation_pdf", p);
      const bytes = Uint8Array.from(atob(r2.data), (c) => c.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
      const a = h("a", { href: url, download: r2.filename, style: { display: "none" } });
      document.body.append(a);
      a.click();
      setTimeout(() => {
        a.remove();
        URL.revokeObjectURL(url);
      }, 6e4);
      return toast("听写纸已生成（".concat(r2.count, " 题），选一个地方保存就行"), 4500);
    }
    const r = await api("dictation", p);
    const w = window.open("", "_blank");
    if (!w) return toast("浏览器拦截了新窗口，请允许弹出窗口后再试");
    w.document.write(r.html.replace("<head>", '<head><base href="'.concat(location.origin, '/">')));
    w.document.close();
    setTimeout(() => w.print(), 600);
  }
  function importModal(onDone) {
    let imported = false, preview2 = null, withMissing = false;
    const body = h("div", { class: "modal-body" });
    const foot2 = h("div", { class: "modal-foot" });
    const file = h("input", { type: "file", accept: ".txt,.csv,.tsv,.xlsx", style: { display: "none" } });
    const name = h("input", { class: "field", placeholder: "给这个词表起个名字" });
    const read = (f) => new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(r.result.split(",")[1] || "");
      r.onerror = rej;
      r.readAsDataURL(f);
    });
    async function take(f) {
      if (!f) return;
      if (f.size > 8e6) return toast("文件太大了（上限 8 MB）");
      try {
        preview2 = await api("import_preview", { filename: f.name, data: await read(f) });
        if (!preview2.total) return toast("没有在文件里找到单词");
        name.value = f.name.replace(/\.[^.]+$/, "");
        step2();
      } catch (e) {
        fail(e);
      }
    }
    file.addEventListener("change", () => take(file.files[0]));
    function step1() {
      const drop = h(
        "div",
        { class: "drop", tabindex: 0, onclick: () => file.click(), onkeydown: (e) => e.key === "Enter" && file.click() },
        h("span", { html: icons.upload }),
        h("b", { text: app.info.android ? "点击选择文件" : "点击选择文件，或把文件拖到这里" }),
        h("span", { class: "small mute", text: "支持 .txt  .csv  .tsv  .xlsx" })
      );
      drop.addEventListener("dragover", (e) => {
        e.preventDefault();
        drop.classList.add("over");
      });
      drop.addEventListener("dragleave", () => drop.classList.remove("over"));
      drop.addEventListener("drop", (e) => {
        e.preventDefault();
        drop.classList.remove("over");
        take(e.dataTransfer.files[0]);
      });
      fill(
        body,
        drop,
        file,
        h("p", { class: "small mute", style: { "margin-top": "16px" }, html: "每行一个单词就可以，释义会从内置词典自动补上。<br>也可以写成“单词 + 释义”两列（用制表符、逗号或两个以上空格隔开），带表头的表格会自动识别列。" })
      );
      fill(foot2);
    }
    function step2() {
      const usable = () => preview2.rows.filter((r) => r.ok || withMissing);
      const btn = h("button", { class: "btn sm" });
      const refresh = () => {
        const n = usable().length;
        btn.textContent = "导入 ".concat(n, " 个词");
        btn.disabled = !n;
      };
      const sum = (n, t) => h("span", {}, h("b", { class: "num", text: n }), t);
      const chk = h("button", {
        class: "toggle",
        role: "switch",
        "aria-checked": "false",
        "aria-label": "也导入缺释义的词",
        onclick: () => {
          withMissing = !withMissing;
          chk.setAttribute("aria-checked", withMissing);
          refresh();
        }
      });
      fill(
        body,
        h("div", { class: "sumline small mute" }, sum(preview2.total, "个词"), sum(preview2.found, "个有释义"), sum(preview2.missing, "个缺释义"), sum(preview2.existing, "个已在词库")),
        h(
          "div",
          { class: "pv scroll" },
          preview2.rows.slice(0, 300).map((r) => h(
            "div",
            { class: "pv-row" },
            h("b", { lang: r.lang, text: r.term }),
            h("span", { text: r.definition || r.dict || "—" }),
            h("span", { class: "tag" + (r.exists ? " dup" : r.ok ? "" : " miss"), text: r.exists ? "已在词库" : r.ok ? r.definition ? "自带释义" : "词典" : "缺释义" })
          )),
          preview2.total > 300 ? h("div", { class: "pv-row" }, h("span", { class: "mute", text: "…还有 ".concat(preview2.total - 300, " 个") })) : null
        ),
        preview2.missing ? h(
          "div",
          { class: "set-row", style: { padding: "6px 0 14px", border: 0 } },
          h("div", { class: "txt" }, h("b", { text: "也导入缺释义的词" }), h("span", { text: "导入后可以在词库里给它们补上释义。" })),
          chk
        ) : null,
        h("div", { class: "form-row" }, h("span", { class: "label", text: "词表名称" }), name)
      );
      btn.onclick = async () => {
        btn.disabled = true;
        try {
          const r = await api("import_commit", { name: name.value, rows: usable() });
          imported = true;
          toast("「".concat(r.name, "」：新增 ").concat(r.added, " 个词").concat(r.existed ? "，另有 ".concat(r.existed, " 个原来就在词库") : "", "，都会优先学"));
          layer.close();
        } catch (e) {
          fail(e);
          btn.disabled = false;
        }
      };
      fill(foot2, h("button", { class: "link grow", type: "button", text: "换一个文件", onclick: step1 }), btn);
      refresh();
    }
    const layer = openLayer("modal", (close) => [
      h(
        "div",
        { class: "modal-head" },
        h("div", {}, h("span", { class: "label", text: "IMPORT · 导入词表" }), h("h3", { class: "h2", style: { "margin-top": "10px" }, text: "导入自己的词表" })),
        h("button", { class: "icon-btn", "aria-label": "关闭", html: icons.close, onclick: close })
      ),
      body,
      foot2
    ], { width: "680px", onClose: () => imported && onDone() });
    step1();
  }
  var FILTERS, DIRS, PAGE, pageSize;
  var init_library = __esm({
    "shici/web/js/pages/library.js"() {
      init_api();
      init_ui();
      init_app();
      init_charts();
      FILTERS = [["all", "全部"], ["new", "未学"], ["learning", "学习中"], ["young", "复习中"], ["mature", "已掌握"], ["suspended", "已搁置"], ["spell", "要拼写"]];
      DIRS = [[0, "看单词想意思", "复习时看单词，回想意思（默认）"], [1, "看释义拼写", "复习时看中文释义，把单词拼出来"], [2, "两种轮流", "两种方式轮流考"]];
      PAGE = 60;
      pageSize = () => document.documentElement.dataset.eink === "on" ? 12 : PAGE;
    }
  });

  // shici/web/js/pages/stats.js
  var stats_exports = {};
  __export(stats_exports, {
    mount: () => mount4
  });
  async function mount4(root) {
    const s = await api("stats");
    const alt = isEink() ? "var(--eink-alt)" : "var(--accent)";
    const st = s.states, learned = st.learning + st.young + st.mature;
    const tile = (i, label, value, unit, sub, fmt, sub2) => {
      const num = h("span", { text: "0" });
      countUp(num, value != null ? value : 0, fmt ? { fmt } : void 0);
      return h(
        "div",
        { class: "panel tile rise", style: { "--i": i } },
        h("span", { class: "label", text: label }),
        h("span", { class: "num" }, value == null ? "—" : num, unit ? h("small", { text: unit }) : null),
        h("span", { class: "small mute", text: sub }),
        sub2 ? h("span", { class: "small mute", text: sub2 }) : null
      );
    };
    const chart = (i, cls, label, title, body, legend) => h(
      "div",
      { class: "panel chart rise ".concat(cls), style: { "--i": i } },
      h(
        "div",
        { class: "chart-head" },
        h("div", {}, h("span", { class: "label", text: label }), h("h3", { class: "h3", text: title })),
        legend ? h("div", { class: "legend" }, legend.map(([name, c]) => h("span", {}, h("i", { style: { "--c": c } }), name))) : null
      ),
      body
    );
    const sum = (arr, k) => arr.reduce((a, d) => a + (d[k] || 0), 0);
    const last7 = s.daily.slice(-7), prev7 = s.daily.slice(-14, -7);
    const wkReviews = sum(last7, "review") + sum(last7, "new"), prevReviews = sum(prev7, "review") + sum(prev7, "new");
    const wkNew = sum(last7, "new");
    const today = s.daily[s.daily.length - 1].date;
    const daily = s.daily.map((d) => ({
      label: fmtDate(d.date).replace("月", "/").replace("日", ""),
      review: d.review,
      new: d.new,
      tip: "".concat(fmtDate(d.date), "<br>复习 ").concat(d.review, " · 新词 ").concat(d.new)
    }));
    const forecast = s.forecast.map((d, i) => ({
      label: i === 0 ? "今天" : fmtDate(d.date).replace("月", "/").replace("日", ""),
      count: d.count,
      tip: "".concat(i === 0 ? "今天（含已过期）" : fmtDate(d.date), "<br>").concat(d.count, " 个词到期")
    }));
    const states = [["未学", st.unseen, "var(--line-2)"], ["学习中", st.learning, "var(--accent)"], ["复习中", st.young, "var(--ink)"], ["已掌握", st.mature, "var(--sage)"]];
    const total = Math.max(1, st.unseen + learned);
    const m2 = s.memory;
    const page = h(
      "div",
      { class: "page-pad scroll", style: { height: "100%" } },
      h("div", { class: "page-head" }, h("div", { class: "rise" }, h("span", { class: "label", html: '<b>03</b> / STATS<span class="sep">·</span>统计' }), h("h2", { class: "h2", text: "记了多少，忘了多少" }))),
      h(
        "div",
        { class: "stats-grid" },
        tile(1, "连续学习", s.streak, "天", "累计学习 ".concat(s.totals.days, " 天"), null, "本周评分 ".concat(wkReviews, " 次（上周 ").concat(prevReviews, "）")),
        tile(2, "已学单词", learned, "词", "其中 ".concat(st.mature, " 个已掌握"), null, "本周新学 +".concat(wkNew, " 个")),
        tile(3, "保持率 · 30 天", s.retention.rate == null ? null : s.retention.rate * 100, "%", s.retention.n ? "到期复习 ".concat(s.retention.n, " 次里答对的比例") : "复习过到期的词之后才有", (v) => v.toFixed(0), s.today.accuracy != null ? "今日答对 ".concat(pct(s.today.accuracy)) : "今天还没有评分"),
        tile(4, "累计用时", s.totals.hours, "小时", "共 ".concat(s.totals.reviews.toLocaleString("en-US"), " 次评分"), (v) => v.toFixed(1), "今日 ".concat(Math.round(s.today.minutes), " 分")),
        chart(
          5,
          "span-7",
          "ACTIVITY · 最近 30 天",
          "每天背了多少次",
          barChart(daily, [{ key: "review", color: "var(--ink)" }, { key: "new", color: alt }], { every: 5 }),
          [["复习", "var(--ink)"], ["新词", alt]]
        ),
        chart(
          6,
          "span-5",
          "WORDS · 单词状态",
          "词库里共 ".concat(st.total.toLocaleString("en-US"), " 个词"),
          h(
            "div",
            {},
            h("div", { class: "statebar" }, states.filter((x) => x[1]).map(([n, v, c]) => h("i", { style: { "--c": c, flex: "".concat(v / total, " 0 0") }, "data-tip": "".concat(n, "<br>").concat(v, " 词") }))),
            h(
              "div",
              { class: "statelist" },
              states.map(([n, v, c]) => h("div", {}, h("i", { style: { "--c": c } }), n, h("span", { class: "num", text: v.toLocaleString("en-US") }))),
              st.suspended ? h("div", {}, h("i", { style: { "--c": "transparent", "box-shadow": "inset 0 0 0 1px var(--line-2)" } }), "已搁置", h("span", { class: "num", text: st.suspended })) : null
            ),
            h(
              "div",
              { class: "today-mini" },
              h("span", { class: "label", text: "TODAY · 今天" }),
              h(
                "div",
                { class: "kv" },
                [["评分", s.today.reviews + " 次"], ["新词", s.today.new + " 个"], ["记住", pct(s.today.accuracy)], ["用时", s.today.minutes + " 分"]].map(([k, v]) => h("div", {}, h("span", { class: "label", text: k }), h("span", { class: "num", text: v })))
              )
            )
          )
        ),
        chart(7, "span-7", "FORECAST · 未来 30 天", "每天有多少词到期", barChart(forecast, [{ key: "count", color: "var(--ink)" }], { every: 5, highlight: 0, height: 230 })),
        chart(
          8,
          "span-5",
          "MEMORY · 遗忘曲线",
          m2.curve ? "一半的词能记住 ".concat(m2.median_stability < 10 ? m2.median_stability.toFixed(1) : Math.round(m2.median_stability), " 天以上") : "复习之后，这里会画出你的曲线",
          h(
            "div",
            {},
            curveChart(m2.curve || m2.example_curve, {
              retention: m2.retention,
              height: 240,
              width: 470,
              marks: m2.curve ? [{ t: m2.median_stability, label: "保持率降到 90%", accent: true }] : []
            }),
            h("p", { class: "small mute", style: { "margin-top": "10px" }, text: m2.curve ? "按复习中单词的稳定度中位数画出：不复习的话，记得的概率会沿这条线下降。" : "示意：稳定度 10 天的词，不复习时记得的概率。" })
          )
        ),
        chart(9, "span-12", "CALENDAR · 最近一年", "每天的学习量", h(
          "div",
          {},
          heatmap(s.heatmap, today),
          h(
            "div",
            { class: "heat-legend" },
            h("span", { text: "少" }),
            [0, 1, 2, 3, 4].map((l) => h("i", { "data-l": l, class: "heat-key" })),
            h("span", { text: "多" })
          )
        ))
      )
    );
    root.append(page);
    bindTips(page);
  }
  var init_stats = __esm({
    "shici/web/js/pages/stats.js"() {
      init_api();
      init_ui();
      init_eink();
      init_charts();
    }
  });

  // shici/web/js/update.js
  var update_exports = {};
  __export(update_exports, {
    checkUpdate: () => checkUpdate,
    openLink: () => openLink,
    openNetdisk: () => openNetdisk
  });
  async function openLink(url) {
    try {
      if ((await api("open_url", { url })).opened) return;
    } catch (e) {
    }
    window.open(url, "_blank", "noopener");
  }
  async function copy(text) {
    try {
      if ((await api("clipboard_copy", { text })).copied) return true;
    } catch (e) {
    }
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (e) {
      return false;
    }
  }
  async function openNetdisk(links = app.info.links) {
    const ok = await copy(links.netdisk_code);
    toast(ok ? "提取码 ".concat(links.netdisk_code, " 已复制") : "提取码：".concat(links.netdisk_code), 4200);
    openLink(links.netdisk);
  }
  async function checkUpdate(manual = false) {
    let r;
    try {
      r = await api("update_check");
    } catch (e) {
      if (manual) toast(e.message || String(e), 4200);
      return;
    }
    if (!r.ok) {
      if (manual) toast("连不上 GitHub，没能检查更新。可以去百度网盘看看有没有新版本。", 5200);
      return;
    }
    if (!r.newer) {
      if (manual) toast("已经是最新版（v".concat(r.current, "）"));
      return;
    }
    const notes = (r.notes || "").replace(/\r/g, "").split("\n").map((s) => s.replace(/^#+\s*/, "").replace(/\*\*/g, "")).filter((s) => s.trim()).slice(0, 14).join("\n");
    openLayer("modal", (close) => [
      h(
        "div",
        { class: "modal-head" },
        h("div", {}, h("span", { class: "label", text: "UPDATE · 新版本" }), h("h3", { class: "h2", style: { "margin-top": "10px" }, text: "发现新版本 v".concat(r.latest) })),
        h("button", { class: "icon-btn", "aria-label": "关闭", html: icons.close, onclick: close })
      ),
      h(
        "div",
        { class: "modal-body" },
        h("p", { class: "note", text: "当前是 v".concat(r.current, "。下载新版本的压缩包，解压覆盖原来的文件夹就行，学习记录不在程序文件夹里，不会丢。") }),
        notes ? h("pre", { class: "update-notes scroll", text: notes }) : null
      ),
      h(
        "div",
        { class: "modal-foot" },
        h("button", { class: "btn ghost sm", onclick: close }, "以后再说"),
        h("button", { class: "btn ghost sm", onclick: () => openNetdisk(r.links) }, "百度网盘下载"),
        h("button", { class: "btn sm", autofocus: true, onclick: () => {
          openLink(r.url);
          close();
        } }, "去 GitHub 下载")
      )
    ], { width: "560px" });
  }
  var init_update = __esm({
    "shici/web/js/update.js"() {
      init_api();
      init_ui();
      init_app();
    }
  });

  // shici/web/js/pages/settings.js
  var settings_exports = {};
  __export(settings_exports, {
    mount: () => mount5
  });
  async function mount5(root) {
    var _a2;
    const android2 = !!app.info.android;
    const s = __spreadValues({}, app.settings);
    const syncs = [];
    const set = async (patch, quiet) => {
      try {
        const r = await api("settings_set", patch);
        Object.assign(s, r.settings);
        applySettings(r.settings);
        syncs.forEach((fn) => fn());
        refreshNav();
        if (!quiet) toast("已保存");
      } catch (e) {
        fail(e);
      }
    };
    const askRestart = async () => {
      if (await ask("重启程序吗？", "这项设置要重启才生效。正在背的进度都已经保存了。", { ok: "立即重启" })) api("restart").catch(fail);
    };
    const gpuName = h("span", { class: "path", text: gpuRenderer() });
    const row = (title, desc, ctl, cls = "") => h("div", { class: "set-row " + cls }, h(
      "div",
      { class: "txt" },
      h("b", { text: title }),
      desc ? typeof desc === "string" ? h("span", { text: desc }) : desc : null
    ), h("div", { class: "ctl" }, ctl));
    const seg = (key, opts, after, quiet) => {
      const el = h("div", { class: "seg", "data-sfx": quiet ? "none" : null }, opts.map(([k, t]) => h("button", {
        "data-k": k,
        text: t,
        onclick: async () => {
          await set({ [key]: k }, true);
          after == null ? void 0 : after(k);
        }
      })));
      const sync = () => [...el.children].forEach((b) => b.classList.toggle("on", b.dataset.k === s[key]));
      syncs.push(sync);
      sync();
      return el;
    };
    const toggle = (get, onChange, label) => {
      const el = h("button", { class: "toggle", role: "switch", "aria-label": label, onclick: () => onChange(el.getAttribute("aria-checked") !== "true") });
      const sync = () => el.setAttribute("aria-checked", String(!!get()));
      syncs.push(sync);
      sync();
      return el;
    };
    const flag = (key, label) => toggle(() => s[key], (v) => set({ [key]: v }, true), label);
    const slider = (key, min, max, step, fmt, scale = 1, after) => {
      const val = h("span", { class: "val", text: fmt(s[key]) });
      const el = h("input", { type: "range", min, max, step, value: s[key] * scale, "aria-label": key });
      const paint2 = () => el.style.setProperty("--fill", (el.value - min) / (max - min) * 100 + "%");
      el.addEventListener("input", () => {
        val.textContent = fmt(el.value / scale);
        paint2();
      });
      el.addEventListener("change", async () => {
        await set({ [key]: el.value / scale }, true);
        after == null ? void 0 : after();
      });
      paint2();
      return [el, val];
    };
    const group = (i, label, ...rows) => h("div", { class: "set-group rise", style: { "--i": i } }, h("span", { class: "label", text: label }), rows);
    const act = (label, fn, cls = "ghost") => h("button", { class: "btn sm ".concat(cls), onclick: fn }, label);
    const hiddenRow = () => {
      const btn = act("全部恢复", async () => {
        try {
          await api("examples_unhide");
          toast("隐藏的例句都恢复了");
          paint2(0);
        } catch (e) {
          fail(e);
        }
      });
      const desc = h("span", {});
      const paint2 = (n) => {
        desc.textContent = "复习时点译文后面的「机翻」，可以隐藏翻得不好或用法不对的例句。".concat(n ? "现在隐藏了 ".concat(n, " 条。") : "现在没有隐藏的例句。");
        btn.disabled = !n;
      };
      paint2(0);
      api("examples_hidden").then((r) => paint2(r.count)).catch(() => {
      });
      return row("隐藏的例句", desc, btn);
    };
    const sfxRows = [
      row("音量", null, slider("sfx_volume", 0, 100, 5, (v) => "".concat(Math.round(v), "%"), 1, () => play("good", { force: true })), "sub"),
      row("音色", "前几种偏低沉；选一下就能听到。", seg("sfx_set", Object.entries(SETS).map(([k, v]) => [k, v.name]), (k) => play("good", { set: k, force: true }), true), "sub"),
      row("试听", "不同操作的声音略有区别：答得越好音越高。", [["翻牌", "flip"], ["忘记", "again"], ["认识", "good"], ["完成", "done"]].map(([t, ev]) => h("button", { class: "btn ghost sm", "data-sfx": "none", onclick: () => play(ev, { force: true }) }, t)), "sub")
    ];
    const paintSfx = () => sfxRows.forEach((r) => r.classList.toggle("off", !s.sfx));
    syncs.push(paintSfx);
    const fontsBox = h("div");
    let fontData = { user: app.info.user_fonts || [], system: [] };
    const fileInput = h("input", { type: "file", accept: ".ttf,.otf,.woff,.woff2", style: { display: "none" } });
    fileInput.addEventListener("change", async () => {
      const f = fileInput.files[0];
      fileInput.value = "";
      if (!f) return;
      if (f.size > 40 * 1024 * 1024) return toast("字体文件太大了（上限 40 MB）");
      try {
        const data = await new Promise((res, rej) => {
          const r2 = new FileReader();
          r2.onload = () => res(String(r2.result).split(",")[1] || "");
          r2.onerror = rej;
          r2.readAsDataURL(f);
        });
        const r = await api("font_import", { filename: f.name, data });
        fontData.user = app.info.user_fonts = r.user;
        toast("已导入「".concat(r.font.name, "」，可以在上面的列表里选用"));
        renderFonts();
      } catch (e) {
        fail(e);
      }
    });
    const fontSelect = (key) => {
      const opt = (value, text) => h("option", { value, text, selected: (s[key] || "") === value ? true : null });
      const sel = h(
        "select",
        { class: "select", "aria-label": key },
        opt("", "跟随默认"),
        h("optgroup", { label: "内置" }, opt("builtin:serif", "衬线 · 思源宋体"), opt("builtin:sans", "无衬线 · Inter / 系统黑体")),
        fontData.user.length ? h("optgroup", { label: "导入的字体" }, fontData.user.map((f) => opt("user:" + f.id, f.name))) : null,
        fontData.system.length ? h("optgroup", { label: "系统字体" }, fontData.system.map((n) => opt("system:" + n, n))) : null
      );
      sel.addEventListener("change", async () => {
        await set({ [key]: sel.value });
        renderFonts();
      });
      return sel;
    };
    function renderFonts() {
      const fam = (key, slot) => family(s[key], fontData.user, slot) || (slot === "title" ? "var(--serif)" : "var(--sans)");
      fill(
        fontsBox,
        row("标题和单词", "首页大标题、复习时的单词、各页标题。", fontSelect("font_title")),
        row("正文", "释义、例句、按钮和说明文字。", fontSelect("font_body")),
        row("导入字体", "支持 .ttf  .otf  .woff  .woff2。导入的字体会出现在上面两个列表里，文件存在数据文件夹的 fonts 里。" + (app.info.desktop ? "" : android2 ? "（手机上的系统字体程序用不了，想换字体可以导入字体文件。）" : "（在浏览器里打开时看不到系统字体，可以导入字体文件。）"), act("导入字体文件…", () => fileInput.click())),
        fontData.user.length ? h("div", { class: "font-list" }, fontData.user.map((f) => h(
          "div",
          { class: "font-item" },
          h("span", { class: "fname", style: { "font-family": '"ShiciUser-'.concat(f.id, '", var(--sans)') }, text: f.name }),
          h("span", { class: "fmeta", text: "".concat(f.format.toUpperCase(), " · ").concat((f.size / 1048576).toFixed(1), " MB") }),
          h("button", { class: "link", text: "删除", onclick: async () => {
            if (!await ask("删除字体「".concat(f.name, "」？"), "正在使用它的地方会换回默认字体。", { ok: "删除", danger: true })) return;
            try {
              const r = await api("font_delete", { id: f.id });
              fontData.user = app.info.user_fonts = r.user;
              Object.assign(s, r.settings);
              applySettings(r.settings);
              renderFonts();
              toast("已删除");
            } catch (e) {
              fail(e);
            }
          } })
        ))) : null,
        h(
          "div",
          { class: "font-preview" },
          h("span", { class: "label", text: "PREVIEW · 预览" }),
          h("p", { class: "fp-title", style: { "font-family": fam("font_title", "title") }, text: "小梦的词书 serendipity 勉強" }),
          h("p", { class: "fp-body", style: { "font-family": fam("font_body", "body") }, text: "n. 意外发现珍奇事物的本领 · It was pure serendipity that we met. · 毎日日本語を勉強しています。" })
        ),
        fileInput
      );
    }
    renderFonts();
    api("fonts").then((d) => {
      fontData = d;
      app.info.user_fonts = d.user;
      renderFonts();
    }).catch(() => {
    });
    const win = app.info.platform === "win32";
    const codeEl = h("span", { class: "sync-code" });
    const peersEl = h("div", { class: "sync-peers" });
    const ago = (t, now) => {
      const d = now - t;
      return d < 60 ? "刚刚" : d < 3600 ? "".concat(Math.floor(d / 60), " 分钟前") : d < 86400 ? "".concat(Math.floor(d / 3600), " 小时前") : "很久以前";
    };
    const paintPeers = (st) => {
      var _a3;
      if (!s.lan_sync) return fill(peersEl, h("span", { text: "打开局域网同步后，这里会显示找到的设备。" }));
      if (st == null ? void 0 : st.error) return fill(peersEl, h("span", { class: "bad", text: st.error }));
      const list = (st == null ? void 0 : st.peers) || [];
      if (!list.some((p) => p.online)) {
        fill(peersEl, h("span", { text: "正在找同一个 Wi-Fi 下的设备… 另一台设备也要打开小梦的词书和局域网同步，并填同一个同步码。一直找不到的话：学校、咖啡店这类公共 Wi-Fi 常常不让设备之间互相连接，可以改用手机热点，或者用下面的进度文件。" }));
      } else fill(peersEl);
      list.forEach((p) => peersEl.append(h(
        "div",
        { class: "peer" + (p.online ? "" : " away") },
        h("span", { class: "dot" + (p.error ? " bad" : p.online ? " on" : "") }),
        h("b", { text: p.name }),
        p.ip ? h("span", { class: "ip", text: p.ip }) : null,
        h("span", { class: p.error && !p.syncing ? "err" : null, text: p.syncing ? "正在同步…" : p.error ? p.error : p.last_ok ? "".concat(ago(p.last_ok, st.now), "同步过").concat(p.online ? "" : " · 现在不在线") : p.pending ? "找到了，马上同步" : "已连上" })
      )));
      if ((_a3 = st == null ? void 0 : st.ips) == null ? void 0 : _a3.length) peersEl.append(h("div", { class: "me" }, h("span", { text: "本机：".concat(st.name, " · ").concat(st.ips.join(" / ")) })));
    };
    const paintSync = () => {
      codeEl.textContent = s.sync_code ? s.sync_code.match(/.{1,4}/g).join(" - ") : "打开后自动生成";
      syncRows.forEach((r) => r.classList.toggle("off", !s.lan_sync));
      paintPeers(null);
    };
    const editCode = () => {
      const input = h("input", { class: "big-input sync-input", maxlength: 19, placeholder: "例如 K7Q2 - M9XD", spellcheck: "false", autocomplete: "off", "aria-label": "同步码" });
      openLayer("modal", (close) => {
        const ok = async () => {
          const v = input.value.toUpperCase().replace(/[^0-9A-Z]/g, "");
          if (v.length < 6) {
            toast("同步码要 6~16 位字母或数字");
            return input.focus();
          }
          await set({ sync_code: v, lan_sync: true }, true);
          toast("已换成新的同步码");
          close();
        };
        input.addEventListener("keydown", (e) => {
          if (e.key === "Enter") ok();
        });
        setTimeout(() => input.focus(), 60);
        return [
          h(
            "div",
            { class: "modal-head" },
            h("div", {}, h("span", { class: "label", text: "SYNC CODE · 同步码" }), h("h3", { class: "h2", style: { "margin-top": "10px" }, text: "填另一台设备的同步码" })),
            h("button", { class: "icon-btn", "aria-label": "关闭", html: icons.close, onclick: close })
          ),
          h(
            "div",
            { class: "modal-body" },
            input,
            h("p", { class: "note", text: "在另一台设备的「设置 → 同步」里能看到它的同步码，照着填进来（不分大小写，横杠和空格可以不填）。两边同步码一样才会互相同步。" })
          ),
          h("div", { class: "modal-foot" }, h("button", { class: "btn ghost sm", onclick: close }, "取消"), h("button", { class: "btn sm", onclick: ok }, "确定"))
        ];
      }, { width: "520px" });
    };
    const syncRows = [
      row("同步码", "在一台设备上打开局域网同步会自动生成一个同步码；另一台设备点「填同步码」，填一样的就行。同步码不一样的设备互相看不到。", [codeEl, act("填同步码…", editCode)], "sub"),
      win ? row(
        "Windows 防火墙",
        "手机上显示连不上这台电脑时点这里：允许小梦的词书接收同一个局域网里的连接（只限局域网，外网连不进来）。Windows 会弹出管理员确认，点「是」。",
        act("允许通过防火墙", async () => {
          try {
            toast((await api("sync_firewall")).started ? "已设置。手机上过几秒会自动重试同步" : "没能打开管理员确认窗口", 6e3);
          } catch (e) {
            fail(e);
          }
        }),
        "sub"
      ) : null,
      row("附近的设备", peersEl, null, "sub")
    ].filter(Boolean);
    syncs.push(paintSync);
    let syncTimer = 0, alive = true;
    const pollSync = async () => {
      if (!alive) return;
      if (s.lan_sync) {
        try {
          paintPeers(await api("sync_status"));
        } catch (e) {
        }
      }
      syncTimer = setTimeout(pollSync, document.documentElement.dataset.eink === "on" ? 8e3 : 2e3);
    };
    root.append(h("div", { class: "page-pad scroll", style: { height: "100%" } }, h(
      "div",
      { class: "settings" },
      h("div", { class: "page-head" }, h("div", { class: "rise" }, h("span", { class: "label", html: '<b>04</b> / SETTINGS<span class="sep">·</span>设置' }), h("h2", { class: "h2", text: "按自己的节奏来" }))),
      // 每组里同类控件放在一起：滑块 → 选项 → 开关 → 按钮
      group(
        1,
        "STUDY · 学习",
        row("每天新词", "每天最多学多少个没见过的词（也是一组的数量：学完后可以在完成页再学一组）。新词越多，之后每天要复习的也越多。", slider("new_per_day", 0, 200, 5, (v) => "".concat(Math.round(v), " 个"))),
        row("每天复习上限", "到期的词太多时，每天最多复习这么多，剩下的顺延。", slider("review_per_day", 50, 1e3, 50, (v) => "".concat(Math.round(v), " 个"))),
        row("期望保持率", "复习时希望还记得的概率。调高记得更牢，但复习更频繁；一般 85%~92% 比较省力。", slider("retention", 70, 97, 1, (v) => "".concat(Math.round(v * 100), "%"), 100)),
        row("一天从几点开始", "熬夜到凌晨时，这个时间之前都算作前一天。", slider("day_start", 0, 8, 1, (v) => "".concat(Math.round(v), ":00"))),
        row("新词顺序", "词表顺序：自己导入的词表按文件里的顺序学，词书按词书本身的顺序（常用的在前）。自己添加和导入的词总是排在词书前面。", seg("order", [["freq", "词表顺序"], ["random", "随机"], ["alpha", "字母顺序"]]))
      ),
      group(
        2,
        "VOICE · 发音",
        row(
          "语速",
          "觉得读得太快或太慢可以调，单词、例句和系统语音都按这个速度读，音调不变。拖完会读一遍示例。",
          slider("voice_rate", 60, 130, 5, (v) => "".concat(Number(v).toFixed(2).replace(/0$/, ""), "×"), 100, () => speak("vocabulary", "en"))
        ),
        row(
          "发音来源",
          "内置语音：程序自带的合成语音，词书里的英语和日语单词都有，不用联网，也不用给系统装语音包。在线真人：有道词典的发音（日语按词书上的读音去取），听过一次就存在本机。" + (android2 ? "系统语音：手机自带的文字转语音（TTS）。" : "系统语音：Windows 自带的朗读，需要装了对应语言的语音。") + "选中的来源没有某个词时，会自动换下一种。",
          seg("voice", [["builtin", "内置语音"], ["online", "在线真人"], ["system", "系统语音"]])
        ),
        row("在线发音口音", null, seg("accent", [["us", "美音"], ["uk", "英音"]])),
        row("自动朗读单词", "单词出现时自动读一遍。关掉后，显示答案时才读。", flag("autoplay", "自动朗读单词")),
        row("自动朗读例句", "显示答案时，等单词读完再接着读第一条例句。要打开「词典」里的「显示例句」。例句发音第一次要联网取，之后存在本机。", flag("autoplay_example", "自动朗读例句")),
        row("联网补充", "内置语音包里没有的词（比如自己加的生词）联网取一次发音并存下来，之后离线也能读。", flag("online_fallback", "联网补充")),
        row("试听", null, [act("英语 · vocabulary", () => speak("vocabulary", "en")), act("日语 · 勉強", () => speak("勉強", "ja"))])
      ),
      group(
        2.5,
        "DICTIONARY · 词典",
        row(
          "英语单词的释义",
          "英中：中文释义（ECDICT 英汉词典）。日英：日语释义（EJDict 英和辞典），例句也优先显示日语译文。没有日语释义的词仍显示中文。",
          seg("gloss_en", [["zh", "英中"], ["ja", "日英"]])
        ),
        row(
          "日语单词的释义",
          "中日：中文释义（主要来自维基词典，少数是程序自动匹配的，会标出来）。英日：英文释义（JMdict），例句显示英文译文。",
          seg("gloss_ja", [["zh", "中日"], ["en", "英日"]])
        ),
        row("显示例句", android2 || matchMedia("(max-width: 720px)").matches ? "复习时在释义下面显示例句。" : "复习时在右侧显示例句。", flag("show_examples", "显示例句")),
        row(
          "词根记忆",
          "英语单词显示词根拆分和同根词，比如 transport = trans-（穿过）+ port（运送）。只收词源对得上的拆法，大约三成考试词汇有。在复习时的释义下面和词库的单词详情里显示。",
          flag("show_roots", "词根记忆")
        ),
        row("近义词、反义词", "英语单词显示常用的近义词和反义词（来自维基词典和 WordNet），显示位置同上。", flag("show_related", "近义词、反义词")),
        row("专业领域释义", "显示「[计] 专有权」「[医] …」这类计算机、医学、经济等专业用法。默认不显示。", flag("show_domain", "专业领域释义")),
        hiddenRow()
      ),
      // 墨水屏只有一套白纸外观，v1.2.0 的「LOOK · 外观」组（主题/动画/暗色模式）不适用，不引入。
      app.info.can_restart && win ? group(
        3.2,
        "DISPLAY · 画面渲染",
        row(
          "画面渲染方式",
          "自动：N 卡、A 卡用 OpenGL，其他显卡用 D3D11。如果偶尔整个窗口空白闪一下（开着 Wallpaper Engine 这类动态壁纸时更容易出现），可以手动换另一种试试。改完要重启，重启后会让你确认画面是否正常，不确认 15 秒后自动换回；万一打不开，下次启动也会自动换回。",
          seg("render", [["auto", "自动"], ["d3d11", "D3D11"], ["opengl", "OpenGL"]], askRestart)
        ),
        row(
          "渲染显卡",
          "双显卡电脑上用哪张显卡画界面：高性能是独立显卡，省电是核显。和 Windows「设置 → 显示 → 图形」里给程序选显卡是同一个设置，选回「自动」会恢复原样。只有一张显卡的电脑选哪个都一样。台式机的显示器一般插在独显上，选「省电」可能打不开，程序会自动换回。改完要重启。",
          seg("gpu", [["auto", "自动"], ["high", "高性能"], ["low", "省电"]], askRestart)
        ),
        row(
          "清晰文字（实验）",
          "文字边缘发虚、有锯齿时可以试试：改用 ClearType 那样的彩色抗锯齿画字，在缩放 100% 的普通屏幕上小字更清楚。改完要重启；效果不好就关掉。",
          toggle(() => s.lcd_text, async (v) => {
            await set({ lcd_text: v }, true);
            askRestart();
          }, "清晰文字")
        ),
        row("当前使用", null, gpuName)
      ) : null,
      group(3, "FONT · 字体", fontsBox),
      group(
        4,
        android2 ? "SOUND · 音效与震动" : "SOUND · 音效",
        row("按键音效", "显示答案、评分、点按钮时给一点声音反馈。", toggle(() => s.sfx, async (v) => {
          await set({ sfx: v }, true);
          if (v) play("good", { force: true });
        }, "按键音效")),
        android2 ? row(
          "震动反馈",
          "显示答案、评分、点按钮时手机轻轻震一下，用的是手机的震动马达，和按键音效分开设置。忘记、认识、背完一组的震感各不相同。",
          toggle(() => s.haptic, async (v) => {
            await set({ haptic: v }, true);
            if (v) buzz("good");
          }, "震动反馈")
        ) : null,
        sfxRows
      ),
      group(
        4.5,
        "SYNC · 同步",
        row(
          "局域网同步",
          "手机和电脑连着同一个 Wi-Fi、都打开小梦的词书时，自动合并两边的学习进度，在哪台设备上背都行。合并规则和进度文件一样，删掉的词、撤销的复习也会同步。数据只在局域网里直接传，不经过任何服务器。" + (win ? "第一次打开时 Windows 可能会问是否允许程序访问网络，请选「允许」。" : ""),
          toggle(() => s.lan_sync, (v) => set({ lan_sync: v }, true), "局域网同步")
        ),
        syncRows
      ),
      group(
        5,
        "DATA · 数据",
        row(
          "进度文件",
          "把学习进度存成一个文件（.xmdb）。换设备时把文件拷过去（U 盘、网盘、聊天软件都行），在新设备上导入就能接着背。两边都有进度时会合并，不会丢。",
          [act("导出进度文件", () => exportFile()), act("导入…", () => importProgress())]
        ),
        row("进度密钥", "不方便传文件时，也可以把进度变成一串文字复制过去（学得越多越长）。", act("生成密钥", () => exportKey())),
        row("备份", android2 ? "存一份当前的学习记录到手机的“下载/小梦的词书”文件夹。" : "在数据文件夹的 backups 里存一份当前的学习记录。", act("立即备份", async () => {
          try {
            toast("已备份到 " + (await api("backup")).path, 5e3);
          } catch (e) {
            fail(e);
          }
        })),
        row("导出", "把词库和学习进度导出成 CSV 表格（Excel 可以直接打开）。", act("导出 CSV", async () => {
          try {
            toast("已导出到 " + (await api("export")).path, 5e3);
          } catch (e) {
            fail(e);
          }
        })),
        android2 ? [] : row("数据文件夹", h("span", {}, "学习记录都在这个文件夹的 user.db 里，复制它也是完整备份。", h("span", { class: "path", text: app.info.data_dir || "" })), act("打开文件夹", async () => {
          try {
            const r = await api("open_data_dir");
            if (!r.opened) {
              await copyText(r.path);
              toast("路径已复制：" + r.path, 5e3);
            }
          } catch (e) {
            fail(e);
          }
        })),
        row("清空学习记录", "词库保留，所有学习进度归零。清空前会自动备份一次。", act("清空…", async () => {
          if (!await ask("清空全部学习记录？", "所有单词都会回到“未学”，统计也会清零。清空前会自动备份，可以从备份文件恢复。" + (s.lan_sync ? "开着局域网同步时，另一台设备上的进度也会一起清空。" : ""), { ok: "清空", danger: true })) return;
          try {
            const r = await api("reset_progress", { confirm: "RESET" });
            refreshNav();
            toast("已清空。备份在 " + r.path, 6e3);
          } catch (e) {
            fail(e);
          }
        }, "danger"))
      ),
      group(
        5.5,
        "UPDATE · 更新",
        row("自动检查更新", "每次打开程序时联网看一下 GitHub 上有没有新版本。只读取版本号，不上传任何数据。", flag("update_check", "自动检查更新")),
        row("检查更新", "当前版本 v".concat(app.info.version || "", "。也可以去 GitHub 或百度网盘直接下载最新版。"), act("立即检查", () => checkUpdate(true)))
      ),
      group(
        6,
        "ABOUT · 关于",
        h("div", { class: "about-logo", role: "img", "aria-label": "L.Dream" }),
        h(
          "div",
          { class: "about-links" },
          h("button", { class: "btn ghost sm", onclick: () => openLink(app.info.links.github) }, "GitHub 项目主页"),
          h("button", { class: "btn ghost sm", onclick: () => openLink(app.info.links.bilibili) }, "B 站 · 千醉_LDream"),
          h("button", { class: "btn ghost sm", onclick: () => openNetdisk() }, "百度网盘（提取码 ".concat(((_a2 = app.info.links) == null ? void 0 : _a2.netdisk_code) || "2922", "）"))
        ),
        h("div", { class: "credits", style: { "padding-top": "6px" }, html: "<b>".concat(app.info.app || "小梦的词书", "</b> v").concat(app.info.version || "", " · MIT 许可证开源<br>") + "记忆算法：<b>FSRS</b>（open-spaced-repetition/py-fsrs，MIT）<br>英语词典：<b>ECDICT</b>（MIT）　例句：<b>Tatoeba</b>（CC BY 2.0 FR）、<b>WordNet 3.0</b>（Princeton University）<br>日语词表：<b>JLPT 词表</b>（Jonathan Waller, tanos.co.uk，CC BY）　日语释义：<b>JMdict</b>（EDRDG，CC BY-SA 4.0）、<b>维基词典</b>（CC BY-SA 4.0）<br>英日释义：<b>EJDict-hand</b>（公有领域）　部分例句译文为机器翻译：<b>opus-mt-en-zh</b>（Helsinki-NLP，CC BY 4.0）<br>内置语音：英语 <b>Piper · LJ Speech</b>（公有领域数据集）　日语 <b>Open JTalk · HTS voice “Mei”</b>（名古屋工业大学，CC BY 3.0）<br>字体：Noto Serif SC / Noto Serif JP、Inter、JetBrains Mono（SIL OFL 1.1）" })
      )
    )));
    paintSync();
    pollSync();
    const onOutside = () => {
      Object.assign(s, app.settings);
      syncs.forEach((fn) => fn());
    };
    document.addEventListener("shici-settings", onOutside);
    return () => {
      alive = false;
      clearTimeout(syncTimer);
      document.removeEventListener("shici-settings", onOutside);
    };
  }
  async function copyText(text, fallbackEl) {
    try {
      if ((await api("clipboard_copy", { text })).copied) return true;
    } catch (e) {
    }
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (e) {
    }
    if (fallbackEl) {
      fallbackEl.focus();
      fallbackEl.select();
      try {
        return document.execCommand("copy");
      } catch (e) {
        return false;
      }
    }
    return false;
  }
  async function exportKey() {
    let r;
    try {
      r = await api("progress_export");
    } catch (e) {
      return fail(e);
    }
    const box = h("textarea", { class: "keybox scroll", readonly: true, spellcheck: "false", "aria-label": "进度密钥" });
    box.value = r.key;
    const fact = (k, v) => h("div", {}, h("span", { class: "label", text: k }), h("span", { class: "num", text: v }));
    openLayer("modal", (close) => [
      h(
        "div",
        { class: "modal-head" },
        h("div", {}, h("span", { class: "label", text: "PROGRESS KEY · 进度密钥" }), h("h3", { class: "h2", style: { "margin-top": "10px" }, text: "带着进度走" })),
        h("button", { class: "icon-btn", "aria-label": "关闭", html: icons.close, onclick: close })
      ),
      h(
        "div",
        { class: "modal-body" },
        h("div", { class: "keyfacts" }, fact("学过的词", r.words.toLocaleString("en-US")), fact("复习记录", r.logs.toLocaleString("en-US") + " 条"), fact("密钥长度", r.chars.toLocaleString("en-US") + " 字符")),
        box,
        h("p", { class: "note", html: "把整串密钥复制到新设备，在「设置 → 进度文件 → 导入… → 改用进度密钥」里粘贴。<br>密钥太长不好复制的话，用「导出进度文件」更方便。密钥里就是进度本身（学过的词、记忆状态、复习记录、自己加的词和助记），不经过任何服务器，所以学得越多，密钥越长。它不是密码：谁拿到这串文字都能导入这份进度，别贴到公开的地方。" })
      ),
      h(
        "div",
        { class: "modal-foot" },
        h("button", { class: "btn ghost sm", onclick: close }, "关闭"),
        h("button", { class: "btn sm", autofocus: true, onclick: async () => toast(await copyText(r.key, box) ? "密钥已复制，可以去新设备粘贴了" : "没能自动复制，请在框里全选后按 Ctrl+C", 4200) }, "复制密钥")
      )
    ], { width: "640px" });
  }
  async function exportFile() {
    var _a2;
    let r;
    try {
      r = await api("progress_export", { as_file: true });
    } catch (e) {
      return fail(e);
    }
    if ((_a2 = window.ShiciAndroid) == null ? void 0 : _a2.saveFile) {
      const where = window.ShiciAndroid.saveFile(r.filename, r.data, "application/octet-stream", true);
      return toast(where ? "进度文件已存到".concat(where) : "保存失败，可以改用进度密钥", 6e3);
    }
    const bytes = Uint8Array.from(atob(r.data), (c) => c.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: "application/octet-stream" }));
    const a = h("a", { href: url, download: r.filename, style: { display: "none" } });
    document.body.append(a);
    a.click();
    setTimeout(() => {
      a.remove();
      URL.revokeObjectURL(url);
    }, 6e4);
    const size = r.bytes < 1048576 ? Math.max(1, Math.round(r.bytes / 1024)) + " KB" : (r.bytes / 1048576).toFixed(1) + " MB";
    toast(app.info.desktop ? "进度文件已生成（".concat(r.words, " 个词，").concat(size, "），选一个地方保存就行") : "进度文件已下载：".concat(r.filename, "（").concat(size, "）"), 5e3);
  }
  function importProgress(mode = "file") {
    const box = h("textarea", { class: "keybox scroll", placeholder: "在这里粘贴进度密钥（以 XMCS1. 开头，Ctrl+V）", spellcheck: "false", "aria-label": "粘贴进度密钥" });
    const picker = h("input", { type: "file", accept: ".xmdb,.txt", style: { display: "none" } });
    const drop = h(
      "div",
      { class: "drop", tabindex: 0, onclick: () => picker.click(), onkeydown: (e) => e.key === "Enter" && picker.click() },
      h("span", { html: icons.upload }),
      h("b", { text: app.info.android ? "点击选择进度文件" : "点击选择进度文件，或把文件拖到这里" }),
      h("span", { class: "small mute", text: "小梦的词书-进度-….xmdb" })
    );
    let payload = null;
    const readFile = async (f) => {
      if (!f) return;
      if (f.size > 60 * 1024 * 1024) return toast("文件太大了，不像是进度文件");
      const data = await new Promise((res, rej) => {
        const r = new FileReader();
        r.onload = () => res(String(r.result).split(",")[1] || "");
        r.onerror = rej;
        r.readAsDataURL(f);
      });
      payload = { file: data };
      fill(drop, h("span", { html: icons.upload }), h("b", { text: f.name }), h("span", { class: "small mute", text: "正在识别…" }));
      inspect();
    };
    picker.addEventListener("change", () => {
      readFile(picker.files[0]);
      picker.value = "";
    });
    drop.addEventListener("dragover", (e) => {
      e.preventDefault();
      drop.classList.add("over");
    });
    drop.addEventListener("dragleave", () => drop.classList.remove("over"));
    drop.addEventListener("drop", (e) => {
      e.preventDefault();
      drop.classList.remove("over");
      readFile(e.dataTransfer.files[0]);
    });
    const input = h("div", {});
    const info = h("div", {}), foot2 = h("div", { class: "modal-foot" });
    const day = (ts) => {
      const d = new Date(ts * 1e3);
      return "".concat(d.getFullYear(), "年").concat(d.getMonth() + 1, "月").concat(d.getDate(), "日 ").concat(String(d.getHours()).padStart(2, "0"), ":").concat(String(d.getMinutes()).padStart(2, "0"));
    };
    const fact = (k, v) => h("div", {}, h("span", { class: "label", text: k }), h("span", { class: "num", text: v }));
    let layer;
    const switchLink = () => h(
      "button",
      { class: "link grow", onclick: () => {
        mode = mode === "file" ? "key" : "file";
        start();
      } },
      mode === "file" ? "没有文件？改用进度密钥" : "改用进度文件"
    );
    const start = () => {
      payload = null;
      fill(input, mode === "file" ? [drop, picker] : box);
      fill(drop, h("span", { html: icons.upload }), h("b", { text: app.info.android ? "点击选择进度文件" : "点击选择进度文件，或把文件拖到这里" }), h("span", { class: "small mute", text: "小梦的词书-进度-….xmdb" }));
      fill(info);
      fill(foot2, switchLink(), mode === "key" ? h("button", { class: "btn sm", onclick: () => {
        payload = { key: box.value };
        inspect();
      } }, "识别密钥") : null);
      if (mode === "key") setTimeout(() => box.focus(), 50);
    };
    async function inspect() {
      if (mode === "key" && !box.value.trim()) return box.focus();
      let r;
      try {
        r = await api("progress_inspect", payload);
      } catch (e) {
        if (mode === "file") start();
        return fail(e);
      }
      if (mode === "file") drop.lastChild.textContent = "识别成功";
      fill(
        info,
        h("div", { class: "keyfacts", style: { "margin-top": "18px" } }, fact("学过的词", r.words.toLocaleString("en-US")), fact("复习记录", r.logs.toLocaleString("en-US") + " 条"), fact("生成时间", day(r.exported_at))),
        h("p", { class: "note", text: (r.books.length ? "计划里的词书：".concat(r.books.join("、"), "。") : "") + (r.local_words ? "这台设备上已经学过 ".concat(r.local_words, " 个词：导入后两边会合并，每个词以最近复习过的那一边为准，复习记录取并集，不会丢。") : "这台设备上还没有学习记录，导入后就和原来的设备一样了。") + "导入前会自动备份一次。" })
      );
      fill(
        foot2,
        h("button", { class: "link grow", onclick: start }, mode === "file" ? "换一个文件" : "换一串密钥"),
        h("button", { class: "btn sm", onclick: async (e) => {
          e.target.disabled = true;
          try {
            const res = await api("progress_import", payload);
            applySettings((await api("bootstrap")).settings);
            refreshNav();
            toast("已继承进度：更新 ".concat(res.updated, " 个词，新增 ").concat(res.logs_added, " 条复习记录") + (res.kept ? "，".concat(res.kept, " 个词保留了本机更新的进度") : ""), 6e3);
            layer.close();
            document.dispatchEvent(new CustomEvent("shici-settings"));
          } catch (err) {
            fail(err);
            e.target.disabled = false;
          }
        } }, "继承进度")
      );
    }
    box.addEventListener("input", () => {
      fill(info);
      fill(foot2, switchLink(), h("button", { class: "btn sm", onclick: () => {
        payload = { key: box.value };
        inspect();
      } }, "识别密钥"));
    });
    layer = openLayer("modal", (close) => [
      h(
        "div",
        { class: "modal-head" },
        h("div", {}, h("span", { class: "label", text: "PROGRESS · 导入进度" }), h("h3", { class: "h2", style: { "margin-top": "10px" }, text: "接着上次背" })),
        h("button", { class: "icon-btn", "aria-label": "关闭", html: icons.close, onclick: close })
      ),
      h("div", { class: "modal-body" }, input, info),
      foot2
    ], { width: "640px" });
    start();
  }
  var init_settings = __esm({
    "shici/web/js/pages/settings.js"() {
      init_api();
      init_ui();
      init_app();
      init_sfx();
      init_fonts();
      init_update();
    }
  });

  // shici/web/js/pages/ambient.js
  var ambient_exports = {};
  __export(ambient_exports, {
    mount: () => mount6
  });
  function loadPrefs() {
    try {
      return __spreadValues({ speed: 10, example: true, voice: false }, JSON.parse(localStorage.getItem(PREF_KEY) || "{}"));
    } catch (e) {
      return { speed: 10, example: true, voice: false };
    }
  }
  function savePrefs(p) {
    try {
      localStorage.setItem(PREF_KEY, JSON.stringify(p));
    } catch (e) {
    }
  }
  async function mount6(root) {
    const pref = loadPrefs();
    const html = document.documentElement;
    html.classList.add("ambient-on");
    const clock = h("div", { class: "amb-clock" });
    const card = h("div", { class: "amb-card" });
    const count = h("span", { class: "amb-count" });
    const btn = (text, on, cls = "") => h("button", { class: "amb-btn " + cls, text, onclick: (e) => {
      e.stopPropagation();
      on();
      poke();
    } });
    const speedBtn = btn("", () => {
      pref.speed = SPEEDS[(SPEEDS.indexOf(pref.speed) + 1) % SPEEDS.length];
      savePrefs(pref);
      syncBtns();
      restart();
    });
    const exBtn = btn("", () => {
      pref.example = !pref.example;
      savePrefs(pref);
      syncBtns();
      render(words[i], false);
    });
    const voiceBtn = btn("", () => {
      pref.voice = !pref.voice;
      savePrefs(pref);
      syncBtns();
      if (pref.voice) say();
    });
    const pauseBtn = btn("", () => {
      paused = !paused;
      syncBtns();
      restart();
    });
    const bar = h(
      "div",
      { class: "amb-bar" },
      btn("退出", () => {
        location.hash = "#/home";
      }, "exit"),
      h(
        "div",
        { class: "amb-ctl" },
        btn("‹", () => step(-1), "arrow"),
        pauseBtn,
        btn("›", () => step(1), "arrow")
      ),
      h("div", { class: "amb-ctl" }, speedBtn, exBtn, voiceBtn)
    );
    const hint = h("div", { class: "amb-hint", text: "点一下屏幕可以暂停、换词或退出" });
    const el = h("div", { class: "ambient" }, clock, card, h("div", { class: "amb-foot" }, count), bar, hint);
    root.append(el);
    let words = [], i = 0, timer = 0, paused = false, barT = 0, lock = null, gone = false;
    const syncBtns = () => {
      speedBtn.textContent = "".concat(pref.speed, " 秒");
      exBtn.textContent = pref.example ? "例句 开" : "例句 关";
      voiceBtn.textContent = pref.voice ? "朗读 开" : "朗读 关";
      pauseBtn.textContent = paused ? "继续" : "暂停";
      el.classList.toggle("paused", paused);
    };
    syncBtns();
    let clockT = 0;
    const tick = () => {
      const d = /* @__PURE__ */ new Date();
      clock.textContent = "".concat(String(d.getHours()).padStart(2, "0"), ":").concat(String(d.getMinutes()).padStart(2, "0"));
      clockT = setTimeout(tick, 6e4 - Date.now() % 6e4 + 50);
    };
    tick();
    const keepAwake = async () => {
      var _a2;
      if ((_a2 = window.ShiciAndroid) == null ? void 0 : _a2.ambient) {
        try {
          window.ShiciAndroid.ambient(true, 0.06);
          window.ShiciAndroid.setBars("#000000", "#000000", true);
        } catch (e) {
        }
        return;
      }
      try {
        if (navigator.wakeLock && !document.hidden) lock = await navigator.wakeLock.request("screen");
      } catch (e) {
        lock = null;
      }
    };
    keepAwake();
    function render(w, move = true) {
      if (!w) return;
      const ex = pref.example && w.example;
      const reading = w.lang === "ja" && w.reading && w.reading !== w.term ? w.reading : "";
      const defs = (w.definition || "").split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 2);
      fill(
        card,
        h("div", { class: "amb-term", lang: w.lang, text: w.term }),
        reading ? h("div", { class: "amb-reading", lang: "ja", text: reading }) : null,
        defs.length ? h("div", { class: "amb-def" }, ...defs.map((t) => h("p", { text: t }))) : null,
        ex ? h("div", { class: "amb-ex" }, h("p", { class: "src", lang: w.lang, text: ex.en }), h("p", { text: ex.zh })) : null
      );
      if (move) {
        const dx = (Math.random() * 2 - 1) * 9, dy = (Math.random() * 2 - 1) * 12;
        card.style.setProperty("--dx", dx.toFixed(1) + "vw");
        card.style.setProperty("--dy", dy.toFixed(1) + "vh");
      }
      count.textContent = "".concat(i + 1, " / ").concat(words.length);
    }
    const say = () => {
      const w = words[i];
      if (w && pref.voice && !document.hidden) speak(w.term, w.lang).catch(() => {
      });
    };
    async function show(next) {
      if (gone || !words.length) return;
      card.classList.add("out");
      await new Promise((r2) => setTimeout(r2, 1100));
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
      timer = setTimeout(async () => {
        await show(i + 1);
        restart();
      }, pref.speed * 1e3);
    }
    async function step(d) {
      clearTimeout(timer);
      await show(i + d);
      restart();
    }
    async function reload() {
      try {
        const r2 = await api("ambient", { n: 150 });
        if (r2.words.length) words = r2.words;
        return r2;
      } catch (e) {
        return null;
      }
    }
    const poke = () => {
      el.classList.add("show-bar");
      clearTimeout(barT);
      barT = setTimeout(() => el.classList.remove("show-bar"), 4e3);
    };
    el.addEventListener("click", (e) => {
      if (!e.target.closest(".amb-bar")) {
        if (el.classList.contains("show-bar")) {
          el.classList.remove("show-bar");
          clearTimeout(barT);
        } else poke();
      }
    });
    el.addEventListener("mousemove", () => {
      el.classList.add("cursor");
      clearTimeout(el._ct);
      el._ct = setTimeout(() => el.classList.remove("cursor"), 2500);
    });
    const onVis = () => {
      if (document.hidden) {
        clearTimeout(timer);
        return;
      }
      keepAwake();
      restart();
    };
    document.addEventListener("visibilitychange", onVis);
    app.keyHandler = (e) => {
      const k = e.key;
      if (k === "Escape") {
        location.hash = "#/home";
        return true;
      }
      if (k === "ArrowRight" || k === "ArrowDown") {
        step(1);
        return true;
      }
      if (k === "ArrowLeft" || k === "ArrowUp") {
        step(-1);
        return true;
      }
      if (k === " ") {
        paused = !paused;
        syncBtns();
        restart();
        poke();
        return true;
      }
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
    setTimeout(() => hint.classList.add("gone"), 5e3);
    return () => {
      var _a2;
      gone = true;
      clearTimeout(timer);
      clearTimeout(barT);
      clearTimeout(clockT);
      document.removeEventListener("visibilitychange", onVis);
      html.classList.remove("ambient-on");
      if ((_a2 = window.ShiciAndroid) == null ? void 0 : _a2.ambient) {
        try {
          window.ShiciAndroid.ambient(false, -1);
        } catch (e) {
        }
        restoreBars();
      }
      try {
        lock == null ? void 0 : lock.release();
      } catch (e) {
      }
    };
  }
  var PREF_KEY, SPEEDS;
  var init_ambient = __esm({
    "shici/web/js/pages/ambient.js"() {
      init_api();
      init_ui();
      init_app();
      PREF_KEY = "shici.ambient";
      SPEEDS = [6, 10, 20];
    }
  });

  // shici/web/js/pages/check.js
  var check_exports = {};
  __export(check_exports, {
    mount: () => mount7
  });
  async function mount7(root) {
    const req = app.quickReq || { source: null, title: "全部单词" };
    const S2 = { words: [], i: 0, total: 0, known: 0, unknown: 0, picked: null, busy: false, stage: null, skip: [] };
    const bar = h("i");
    const prog = h("b", { class: "num", text: "0 / 0" });
    const host = h("div", { class: "rv-host" });
    root.append(h(
      "div",
      { class: "review quick" },
      h(
        "div",
        { class: "rv-top rise" },
        h("div", { class: "rv-bar" }, bar),
        h("span", { class: "label", html: '<b>02</b> / CHECK<span class="sep">·</span>快速过词' }),
        h(
          "div",
          { class: "rv-counts" },
          h("span", {}, h("span", { class: "label", text: req.title }), prog),
          h("a", { class: "icon-btn", href: "#/library", title: "退出 (Esc)", "aria-label": "退出", html: icons.close })
        )
      ),
      host
    ));
    const setTop = () => {
      prog.textContent = "".concat(Math.min(S2.i + 1, S2.words.length), " / ").concat(S2.words.length);
      bar.style.transform = "scaleX(".concat(S2.words.length ? S2.i / S2.words.length : 0, ")");
    };
    async function swap(stage) {
      const old = S2.stage;
      if (old) {
        old.classList.add("out");
        setTimeout(() => old.remove(), ms(300));
        await wait(180);
      }
      host.append(stage);
      S2.stage = stage;
    }
    function card(w) {
      const reading = w.reading ? w.lang === "ja" ? w.reading : "/".concat(w.reading, "/") : "";
      const ans = h("div", { class: "qk-ans" }, h("div", { class: "rule red" }), defBlock(w.definition, 5, { class: "scroll" }));
      const verdict = h("div", { class: "qk-verdict" });
      const btns = h(
        "div",
        { class: "qk-btns" },
        h("button", { class: "qk-b no", onclick: () => pick(false) }, h("b", { text: "不认识" }), h("kbd", { text: "←" })),
        h("button", { class: "qk-b yes", onclick: () => pick(true) }, h("b", { text: "认识" }), h("kbd", { text: "→" }))
      );
      const next = h(
        "div",
        { class: "qk-next" },
        h("button", { class: "btn ghost sm", onclick: () => flip() }, "改判"),
        h("button", { class: "btn sm", onclick: () => go() }, "下一个", h("kbd", { text: "SPACE" }))
      );
      const stage = h(
        "div",
        { class: "rv-stage qk" },
        h(
          "div",
          { class: "qk-card" },
          h("span", { class: "label", text: w.lang === "ja" ? "JAPANESE · 日语" : "ENGLISH · 英语" }),
          h("h1", { class: "term" + (w.term.length > (w.lang === "ja" ? 6 : 13) ? " long" : ""), lang: w.lang }, letters(w.term)),
          h(
            "div",
            { class: "reading" },
            reading,
            h("button", { class: "icon-btn", "aria-label": "朗读", html: icons.speaker, onclick: () => speak(w.term, w.lang) })
          ),
          verdict,
          ans
        ),
        btns,
        next
      );
      stage._ans = ans;
      stage._verdict = verdict;
      return stage;
    }
    async function pick(known) {
      if (S2.busy || S2.picked !== null) return;
      const w = S2.words[S2.i];
      S2.busy = true;
      try {
        await api("quick_mark", { id: w.id, known });
        S2.picked = known;
        known ? S2.known++ : S2.unknown++;
        S2.skip.push(w.id);
        S2.stage.classList.add("shown", known ? "is-yes" : "is-no");
        S2.stage._verdict.textContent = known ? "认识：几周后再复习确认一次" : "不认识：排到新词最前面，先学它";
        play(known ? "good" : "again");
      } catch (e) {
        fail(e);
      }
      S2.busy = false;
    }
    async function flip() {
      if (S2.busy || S2.picked === null) return;
      const w = S2.words[S2.i];
      S2.busy = true;
      try {
        if (S2.picked) {
          await api("undo");
          await api("quick_mark", { id: w.id, known: false });
          S2.known--;
          S2.unknown++;
        } else {
          await api("quick_mark", { id: w.id, known: true });
          S2.unknown--;
          S2.known++;
        }
        S2.picked = !S2.picked;
        S2.stage.classList.toggle("is-yes", S2.picked);
        S2.stage.classList.toggle("is-no", !S2.picked);
        S2.stage._verdict.textContent = S2.picked ? "认识：几周后再复习确认一次" : "不认识：排到新词最前面，先学它";
      } catch (e) {
        fail(e);
      }
      S2.busy = false;
    }
    async function go() {
      if (S2.busy || S2.picked === null) return;
      S2.i++;
      S2.picked = null;
      setTop();
      if (S2.i >= S2.words.length) return done();
      await swap(card(S2.words[S2.i]));
    }
    function done() {
      refreshNav();
      const more = S2.total - S2.words.length;
      swap(h("div", { class: "rv-stage" }, h(
        "div",
        { class: "done" },
        h(
          "div",
          { class: "done-text" },
          h("span", { class: "label rise", html: '<b>02</b> / CHECK<span class="sep">·</span>完成' }),
          h("h1", { class: "display rise", style: { "--i": 1 } }, S2.words.length ? ["这一组", h("br"), "过完了。"] : ["没有", h("br"), "要过的词。"]),
          h("p", { class: "home-sub rise", style: { "--i": 2 }, text: S2.words.length ? "认识 ".concat(S2.known, " 个，几周后会再考一次确认；不认识 ").concat(S2.unknown, " 个，已经排到新词最前面。") : "这里的词都学过了，或者还没有加词书。" }),
          h("div", { class: "done-gap", style: { height: "28px" } })
        ),
        h(
          "div",
          { class: "home-cta rise", style: { "--i": 4 } },
          S2.words.length && more > 0 ? h("button", { class: "btn", onclick: () => start() }, "再过一组", h("span", { class: "arr", text: "→" })) : null,
          S2.unknown ? h("a", { class: "btn" + (more > 0 ? " ghost" : ""), href: "#/review" }, "去学不认识的词") : null,
          h("a", { class: "btn ghost", href: "#/library" }, "回到词库")
        )
      )));
    }
    async function start() {
      try {
        const r = await api("quick_list", { source: req.source, n: BATCH, skip: S2.skip.slice(-5e3) });
        Object.assign(S2, { words: r.words, total: r.total, i: 0, known: 0, unknown: 0, picked: null });
        setTop();
        if (!r.words.length) return done();
        await swap(card(r.words[0]));
        if (!sessionStorage.getItem("qk-tip")) {
          try {
            sessionStorage.setItem("qk-tip", "1");
          } catch (e) {
          }
          toast("认识的直接标掉（几周后再确认一次），不认识的排到前面先学。看完意思可以改判", 5e3);
        }
      } catch (e) {
        fail(e);
      }
    }
    app.keyHandler = (e, typing) => {
      if (typing) return false;
      const k = e.key;
      if (k === "Escape") {
        location.hash = "#/library";
        return true;
      }
      if (S2.picked === null) {
        if (k === "ArrowRight" || k === "l" || k === "2") {
          pick(true);
          return true;
        }
        if (k === "ArrowLeft" || k === "h" || k === "1") {
          pick(false);
          return true;
        }
        if (k === "r") {
          const w = S2.words[S2.i];
          if (w) speak(w.term, w.lang);
          return true;
        }
      } else {
        if (k === " " || k === "Enter" || k === "ArrowRight") {
          go();
          return true;
        }
        if (k === "Backspace" || k === "ArrowLeft") {
          flip();
          return true;
        }
      }
      return false;
    };
    await start();
  }
  var BATCH;
  var init_check = __esm({
    "shici/web/js/pages/check.js"() {
      init_api();
      init_ui();
      init_app();
      init_sfx();
      BATCH = 50;
    }
  });

  // shici/web/js/app.js
  function applySettings(s) {
    app.settings = s;
    setVoiceRate(s.voice_rate);
    applyFonts(s, app.info.user_fonts || []);
    configure(s);
    applyEink(s);
    app.lookReady = true;
  }
  async function refreshNav(counts) {
    try {
      const c = counts || (await api("home")).counts;
      const all = c.done + c.total;
      $("#navProgText").textContent = "".concat(c.done, " / ").concat(all);
      $("#navProgBar").style.transform = "scaleX(".concat(all ? c.done / all : 0, ")");
    } catch (e) {
    }
  }
  function moveInk(name) {
    const on = $('#tabs a[data-tab="'.concat(name, '"]'));
    $$("#tabs a").forEach((a) => a.classList.toggle("on", a === on));
    const ink = $("#tabInk");
    if (!on) return ink.style.width = "0";
    ink.style.width = on.offsetWidth - 36 + "px";
    ink.style.transform = "translateX(".concat(on.offsetLeft + 18, "px)");
  }
  async function route() {
    var _a2;
    const [, name = "home", query = ""] = location.hash.match(/^#\/(\w+)\??(.*)$/) || [];
    if (!routes[name]) return location.hash = "#/home";
    const my = ++seq;
    moveInk(name);
    const view = $("#view");
    if (pending) {
      pending.remove();
      pending = null;
    }
    const old = current;
    current = null;
    app.keyHandler = null;
    app.backHook = null;
    if (old) {
      (_a2 = old.cleanup) == null ? void 0 : _a2.call(old);
      old.el.classList.add("leaving");
      leaveDone = new Promise((r) => setTimeout(() => {
        old.el.remove();
        r();
      }, ms(240)));
    }
    await leaveDone;
    if (my !== seq) return;
    const el = h("section", { class: "page" });
    pending = el;
    view.append(el);
    enterChapter(name);
    try {
      const mod = await routes[name]();
      const cleanup = await mod.mount(el, Object.fromEntries(new URLSearchParams(query)));
      if (my !== seq) {
        cleanup == null ? void 0 : cleanup();
        el.remove();
        return;
      }
      pending = null;
      current = { el, cleanup };
    } catch (e) {
      if (my !== seq) {
        el.remove();
        return;
      }
      console.error(e);
      pending = null;
      el.append(h("div", { class: "page-pad" }, h("p", { class: "label", text: "ERROR" }), h("p", { class: "h3", style: { "margin-top": "12px" }, text: e.message })));
      current = { el };
    }
  }
  function confirmRender() {
    let left = 15, kept = false, timer = 0;
    const count = h("b", { text: String(left) });
    const revert = async () => {
      clearInterval(timer);
      try {
        await api("settings_set", { render: "auto", gpu: "auto" });
        await api("restart");
      } catch (e) {
        fail(e);
      }
    };
    openLayer("modal", (close) => [
      h("div", { class: "modal-head" }, h(
        "div",
        {},
        h("span", { class: "label", text: "DISPLAY · 画面" }),
        h("h3", { class: "h2", style: { "margin-top": "10px" }, text: "画面设置已更改" })
      )),
      h("div", { class: "modal-body" }, h("p", { class: "note" }, "画面显示正常吗？", count, " 秒后没有确认，会自动换回原来的方式并重启。")),
      h(
        "div",
        { class: "modal-foot" },
        h("button", { class: "btn ghost sm", onclick: () => {
          kept = true;
          close();
          revert();
        } }, "换回去"),
        h("button", { class: "btn sm", autofocus: true, onclick: () => {
          kept = true;
          clearInterval(timer);
          api("render_confirm").catch(() => {
          });
          close();
          toast("已保留新的渲染方式");
        } }, "正常，保留")
      )
    ], { width: "460px", onClose: () => {
      if (!kept) {
        kept = true;
        clearInterval(timer);
        api("render_confirm").catch(() => {
        });
      }
    } });
    timer = setInterval(() => {
      left -= 1;
      count.textContent = String(left);
      if (left <= 0) revert();
    }, 1e3);
  }
  async function quietRefresh() {
    var _a2;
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
      if (my !== seq || current !== old) {
        cleanup == null ? void 0 : cleanup();
        el.remove();
        return;
      }
      (_a2 = old.cleanup) == null ? void 0 : _a2.call(old);
      old.el.remove();
      el.style.visibility = "";
      const sc = el.querySelector(".scroll");
      if (sc) sc.scrollTop = top;
      current = { el, cleanup };
    } catch (e) {
      el.remove();
    } finally {
      setTimeout(() => root.classList.remove("quiet"), 60);
    }
  }
  async function watchSync() {
    if (app.settings.lan_sync && !document.hidden) {
      try {
        const s = await api("sync_status");
        if (s.merged_at > syncSeen && s.merged_changes) {
          const name = (location.hash.match(/^#\/(\w+)/) || [])[1] || "home";
          if ((name === "home" || name === "stats") && !layerOpen()) quietRefresh();
          refreshNav();
          if (name !== "review" && Date.now() - syncToasted > 30 * 60 * 1e3) {
            syncToasted = Date.now();
            toast("已和「".concat(s.merged_from, "」同步了学习进度"));
          }
        }
        syncSeen = Math.max(syncSeen, s.merged_at || 0);
      } catch (e) {
      }
    }
    setTimeout(watchSync, document.documentElement.dataset.eink === "on" ? 2e4 : 5e3);
  }
  async function boot() {
    var _a2, _b;
    const now = /* @__PURE__ */ new Date();
    $("#navDate").textContent = "".concat(now.getFullYear(), ".").concat(String(now.getMonth() + 1).padStart(2, "0"), ".").concat(String(now.getDate()).padStart(2, "0"), " ").concat(["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"][now.getDay()]);
    try {
      app.info = await api("bootstrap");
      window.__shiciDesktop = !!app.info.desktop;
      if (app.info.android) document.documentElement.dataset.shell = "android";
      applySettings(app.info.settings);
    } catch (e) {
      fail(e);
    }
    addEventListener("hashchange", route);
    addEventListener("resize", () => moveInk((location.hash.match(/^#\/(\w+)/) || [])[1] || "home"));
    if (!/^#\/\w+/.test(location.hash)) history.replaceState(null, "", "#/home");
    (_a2 = document.fonts) == null ? void 0 : _a2.ready.then(() => moveInk((location.hash.match(/^#\/(\w+)/) || [])[1] || "home"));
    route();
    if (app.info.can_restart) {
      requestAnimationFrame(() => requestAnimationFrame(() => api("display_ok", { renderer: gpuRenderer().replace(/^未知$/, "") }).catch(() => {
      })));
    }
    if (app.info.display_reverted) toast("上次的画面设置（渲染方式 / 显卡）没能正常打开程序，已自动换回「自动」。", 7e3);
    if (app.info.render_trial) confirmRender();
    setTimeout(() => {
      for (const f of ['700 1em "Shici Serif"', '700 1em "Shici Serif JP"', '500 1em "Shici Sans"', '500 1em "Shici Mono"']) document.fonts.load(f, "词あa").catch(() => {
      });
    }, 1200);
    if ((_b = app.settings) == null ? void 0 : _b.update_check) setTimeout(() => Promise.resolve().then(() => (init_update(), update_exports)).then((m2) => m2.checkUpdate(false)), 4e3);
    setTimeout(watchSync, 4e3);
  }
  var routes, app, restoreBars, fitT, refit, tallest, tallW, kbCheck, _a, current, seq, pending, leaveDone, syncSeen, syncToasted;
  var init_app = __esm({
    "shici/web/js/app.js"() {
      init_api();
      init_fonts();
      init_ui();
      init_eink();
      init_sfx();
      routes = {
        home: () => Promise.resolve().then(() => (init_home(), home_exports)),
        review: () => Promise.resolve().then(() => (init_review(), review_exports)),
        library: () => Promise.resolve().then(() => (init_library(), library_exports)),
        stats: () => Promise.resolve().then(() => (init_stats(), stats_exports)),
        settings: () => Promise.resolve().then(() => (init_settings(), settings_exports)),
        ambient: () => Promise.resolve().then(() => (init_ambient(), ambient_exports)),
        check: () => Promise.resolve().then(() => (init_check(), check_exports))
      };
      app = { settings: {}, info: {}, keyHandler: null, backHook: null };
      restoreBars = () => {
        if (window.ShiciAndroid) try {
          window.ShiciAndroid.setBars("#FFFFFF", "#FFFFFF", false);
        } catch (e) {
        }
      };
      fitT = 0;
      refit = () => {
        clearTimeout(fitT);
        fitT = setTimeout(() => requestAnimationFrame(() => fitTerms()), 30);
      };
      new MutationObserver((ms2) => {
        if (ms2.some((m2) => [...m2.addedNodes].some((n) => {
          var _a2;
          return n.nodeType === 1 && (n.matches(".term") || ((_a2 = n.querySelector) == null ? void 0 : _a2.call(n, ".term")));
        }))) refit();
      }).observe(document.body, { childList: true, subtree: true });
      addEventListener("resize", refit);
      tallest = 0;
      tallW = 0;
      kbCheck = () => {
        var _a2;
        const w = innerWidth, hgt = innerHeight;
        if (w !== tallW) {
          tallW = w;
          tallest = hgt;
        }
        tallest = Math.max(tallest, hgt);
        const typing = /^(INPUT|TEXTAREA)$/.test(((_a2 = document.activeElement) == null ? void 0 : _a2.tagName) || "");
        const open = typing && hgt < tallest * 0.78;
        document.documentElement.classList.toggle("kb-open", open);
        if (open) requestAnimationFrame(() => {
          var _a3, _b;
          return (_b = (_a3 = document.activeElement) == null ? void 0 : _a3.scrollIntoView) == null ? void 0 : _b.call(_a3, { block: "nearest", behavior: "smooth" });
        });
      };
      addEventListener("resize", kbCheck);
      document.addEventListener("focusin", () => setTimeout(kbCheck, 60));
      document.addEventListener("focusout", () => setTimeout(kbCheck, 60));
      (_a = document.fonts) == null ? void 0 : _a.ready.then(refit);
      window.__shiciBack = () => {
        if (closeTopLayer()) return true;
        if (app.backHook) {
          app.backHook();
          return true;
        }
        if (!/^#\/home\b/.test(location.hash) && location.hash) {
          location.hash = "#/home";
          return true;
        }
        return false;
      };
      current = null;
      seq = 0;
      pending = null;
      leaveDone = Promise.resolve();
      document.addEventListener("dragstart", (e) => {
        var _a2, _b;
        if ((_b = (_a2 = e.target).closest) == null ? void 0 : _b.call(_a2, "a, img, svg")) e.preventDefault();
      });
      for (const t of ["dragover", "drop"]) document.addEventListener(t, (e) => {
        var _a2, _b;
        if (!((_b = (_a2 = e.target).closest) == null ? void 0 : _b.call(_a2, ".drop"))) e.preventDefault();
      });
      document.addEventListener("keydown", (e) => {
        var _a2;
        if (layerOpen() || e.isComposing) return;
        const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
        if ((_a2 = app.keyHandler) == null ? void 0 : _a2.call(app, e, typing)) e.preventDefault();
      });
      document.addEventListener("shici-toast", (e) => toast(e.detail, 9e3));
      syncSeen = Math.floor(Date.now() / 1e3) - 1;
      syncToasted = 0;
      boot();
    }
  });
  init_app();
})();
