// 给老 WebView 打一个「降级包」：esbuild 把 js/ 下那十几个 ES module 打成一个普通 <script>。
//
// 为什么需要它：墨水屏手机（比如 Android 8.1 的 SC801a）系统里只有 Chrome 59 的 WebView，
// 它既不认 <script type="module">，也不认 ?. ?? 这些语法——整包会直接语法报错、白屏。
// 降级包把语法降到 Chrome 59 能读的样子，页面逻辑一份都不用改。
//
//   node tools/build-legacy.mjs          重新生成 shici/web/js/legacy.js
//
// 改过 shici/web/js 里的代码之后要跑一次，生成物随仓库提交（终端用户机器上不装 Node）。

import { build } from "esbuild";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const web = resolve(root, "shici/web");

const result = await build({
  entryPoints: [resolve(web, "js/app.js")],
  outfile: resolve(web, "js/legacy.js"),
  bundle: true,              // 所有 import 内联进来，动态 import() 也内联
  format: "iife",            // 普通脚本，不是 module
  target: ["chrome59"],      // 目标机的 WebView 版本
  charset: "utf8",
  minify: false,             // 留着可读：出问题时能在手机上直接看
  legalComments: "none",
  logLevel: "info",
});

console.log("legacy bundle:", result.errors.length ? "FAILED" : "ok");
