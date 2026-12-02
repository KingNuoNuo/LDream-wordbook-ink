/* 老 WebView 的垫片：只给不认 ESM 的浏览器用（index.html 里挂在 nomodule 上）。
 *
 * 目标机是 Chrome 59 内核的 WebView：语法可以让 esbuild 降级，但下面这几个运行时方法
 * 是浏览器自己提供的，降级降不出来，只能补。全是按标准行为的最小实现。
 */
(function () {
  "use strict";

  // Object.fromEntries —— 每页的查询参数都靠它转成对象
  if (!Object.fromEntries) {
    Object.fromEntries = function (entries) {
      var out = {};
      var list = entries && typeof entries[Symbol.iterator] === "function" ? entries : [];
      var arr = Array.isArray(list) ? list : Array.from(list);
      for (var i = 0; i < arr.length; i++) out[arr[i][0]] = arr[i][1];
      return out;
    };
  }

  // Array.prototype.flat —— ui.js 里拼 DOM 子树用
  if (!Array.prototype.flat) {
    Object.defineProperty(Array.prototype, "flat", {
      configurable: true,
      writable: true,
      value: function (depth) {
        var d = depth === undefined ? 1 : Math.floor(depth);
        var out = [];
        (function walk(list, level) {
          for (var i = 0; i < list.length; i++) {
            var v = list[i];
            if (Array.isArray(v) && level > 0) walk(v, level - 1);
            else out.push(v);
          }
        })(this, d === Infinity ? 32 : d);
        return out;
      },
    });
  }

  // Promise.prototype.finally —— 首次启动的动画收尾用
  if (typeof Promise !== "undefined" && !Promise.prototype.finally) {
    Promise.prototype.finally = function (cb) {
      var run = typeof cb === "function" ? cb : function () {};
      return this.then(
        function (v) { return Promise.resolve(run()).then(function () { return v; }); },
        function (e) { return Promise.resolve(run()).then(function () { throw e; }); }
      );
    };
  }

  // Element.prototype.replaceChildren / append —— ui.js 建节点
  if (!Element.prototype.replaceChildren) {
    Element.prototype.replaceChildren = function () {
      while (this.firstChild) this.removeChild(this.firstChild);
      this.append.apply(this, arguments);
    };
  }
  if (!Element.prototype.append) {
    Element.prototype.append = function () {
      for (var i = 0; i < arguments.length; i++) {
        var n = arguments[i];
        this.appendChild(typeof n === "string" ? document.createTextNode(n) : n);
      }
    };
  }

  // ResizeObserver —— 词库表头对齐用。老内核没有，就给个「窗口变化时回调一次」的替代品：
  // 对齐不完美但不报错，页面照常能用
  if (!window.ResizeObserver) {
    window.ResizeObserver = function (cb) {
      this._cb = cb;
      this._els = [];
      var self = this;
      this._onResize = function () {
        var entries = self._els.map(function (el) {
          return { target: el, contentRect: el.getBoundingClientRect() };
        });
        if (entries.length) cb(entries, self);
      };
      window.addEventListener("resize", this._onResize);
      window.addEventListener("orientationchange", this._onResize);
    };
    window.ResizeObserver.prototype.observe = function (el) {
      if (this._els.indexOf(el) < 0) this._els.push(el);
    };
    window.ResizeObserver.prototype.unobserve = function (el) {
      var i = this._els.indexOf(el);
      if (i >= 0) this._els.splice(i, 1);
    };
    window.ResizeObserver.prototype.disconnect = function () {
      this._els = [];
      window.removeEventListener("resize", this._onResize);
      window.removeEventListener("orientationchange", this._onResize);
    };
  }

  // NodeList.forEach —— 少数地方直接遍历查询结果
  if (window.NodeList && !NodeList.prototype.forEach) NodeList.prototype.forEach = Array.prototype.forEach;
})();
