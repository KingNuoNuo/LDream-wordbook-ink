package com.ldream.wordbook;

import android.annotation.SuppressLint;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.net.Uri;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Bundle;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.view.WindowManager;
import android.os.Environment;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.provider.MediaStore;
import android.provider.Settings;
import android.speech.tts.TextToSpeech;
import android.util.Base64;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.content.FileProvider;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.chaquo.python.PyObject;
import com.chaquo.python.Python;
import com.chaquo.python.android.AndroidPlatform;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.Locale;

/**
 * 小梦的词书安卓版：界面和电脑版是同一套网页，由手机上运行的 Python 服务（Chaquopy）提供。
 * 这里只做壳：全屏 WebView、系统栏颜色、返回键、选文件、存文件、系统朗读、复制、打开网页。
 *
 * 只有一套外观（电子纸）：整屏沉浸、纯黑白、阅读时保持亮屏、系统栏临时唤出、长按整屏重绘。
 * 没有暗色模式，也没有明暗开关。
 */
public class MainActivity extends AppCompatActivity {
    private static final int BARS_AUTO_HIDE_MS = 6000;  // 临时唤出的系统栏过几秒自己收回去

    private FrameLayout root;
    private WebView web;
    private WebView printView;
    private TextToSpeech tts;
    private volatile boolean ttsReady;
    private volatile float speechRate = 1f;   // 设置里的「语速」
    private volatile String ttsLangs = null;  // 系统 TTS 能读的语言（"en,ja"），还没初始化完是 null
    private MediaPlayer player;
    private ValueCallback<Uri[]> fileCallback;
    private ActivityResultLauncher<Intent> filePicker;
    private boolean loaded;
    private Vibrator vibrator;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        int bg = Color.WHITE;   // 只有白纸一种底色

        // 内容画在系统栏后面；白纸铺满整块屏幕，边距露出来的也是白
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        root = new FrameLayout(this);
        web = new WebView(this);
        root.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root);
        ViewCompat.setOnApplyWindowInsetsListener(root, (v, insets) -> {
            // 全屏阅读：系统栏是临时唤出来的，浮在内容上面就好，不要为了它把整页重排（重排会让电子纸整屏闪一次）
            Insets ime = insets.getInsets(WindowInsetsCompat.Type.ime());
            v.setPadding(0, 0, 0, ime.bottom);
            return WindowInsetsCompat.CONSUMED;
        });
        applyBars(bg, bg);
        applyImmersive();

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);  // 不跟系统字体大小缩放，否则排版会乱
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        web.setBackgroundColor(bg);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        // 调试版打开 DevTools 远程调试：接上电脑后在 Chrome 里 chrome://inspect 就能看这个页面，
        // 量元素尺寸、改 CSS 都不用重新打包。正式版是关着的
        if ((getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0) {
            WebView.setWebContentsDebuggingEnabled(true);
        }
        web.addJavascriptInterface(new JsBridge(), "ShiciAndroid");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                Uri u = req.getUrl();
                String host = u.getHost();
                if ("127.0.0.1".equals(host) || "localhost".equals(host)) return false;
                openUrl(u.toString());  // 外部链接交给浏览器
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("*/*");  // 词表、字体、进度文件的类型系统都不一定认得，干脆都让选
                try {
                    filePicker.launch(Intent.createChooser(i, "选择文件"));
                } catch (Exception e) {
                    fileCallback = null;
                    return false;
                }
                return true;
            }
        });
        filePicker = registerForActivityResult(new ActivityResultContracts.StartActivityForResult(), r -> {
            if (fileCallback == null) return;
            Uri[] picked = null;
            if (r.getResultCode() == RESULT_OK && r.getData() != null && r.getData().getData() != null)
                picked = new Uri[]{r.getData().getData()};
            fileCallback.onReceiveValue(picked);
            fileCallback = null;
        });

        // 返回键：先关浮层，再回“今日”，在“今日”再按一次才退出
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (!loaded) { moveTaskToBack(true); return; }
                web.evaluateJavascript("window.__shiciBack ? window.__shiciBack() : false", v -> {
                    if (!"true".equals(v)) moveTaskToBack(true);
                });
            }
        });

        if (Build.VERSION.SDK_INT >= 31) {
            VibratorManager vm = (VibratorManager) getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
            if (vm != null) vibrator = vm.getDefaultVibrator();
        } else {
            vibrator = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
        }

        tts = new TextToSpeech(this, status -> {
            ttsReady = status == TextToSpeech.SUCCESS;
            // 看看系统 TTS 装没装英语 / 日语：没装日语时，它会拿中文的声音去读汉字（只念出中文），不如不读
            StringBuilder sb = new StringBuilder();
            if (ttsReady) {
                try {
                    if (tts.isLanguageAvailable(Locale.US) >= TextToSpeech.LANG_AVAILABLE) sb.append("en");
                    if (tts.isLanguageAvailable(Locale.JAPAN) >= TextToSpeech.LANG_AVAILABLE) sb.append(sb.length() > 0 ? ",ja" : "ja");
                } catch (Exception ignored) { }
            }
            ttsLangs = sb.toString();
        });

        showSplash(bg);
        new Thread(() -> {
            String url;
            try {
                // 词典 / 语音包放在 assets 里（APK 内 STORED），流式复制到 <files>/res/data。
                // 以前走 Chaquopy extractPackages，首次 import shici 会把 102MB 整包解压、
                // 升级时还要整体 rmtree 重来；现在只复制这几个文件，且已存在即跳过。
                prepareRes();
                // 在后台线程里启动 Python：第一次要解压运行环境，放在主线程会白屏卡住
                if (!Python.isStarted()) Python.start(new AndroidPlatform(getApplicationContext()));
                PyObject m = Python.getInstance().getModule("android_main");
                url = m.callAttr("start", getFilesDir().getAbsolutePath(), new PyBridge()).toString();
            } catch (Throwable e) {
                String msg = String.valueOf(e);
                runOnUiThread(() -> web.loadDataWithBaseURL(null,
                        "<meta name=viewport content='width=device-width'><body style='font:15px sans-serif;padding:24px;color:#333'>"
                                + "<h3>启动失败</h3><p>请把这一页截图发给作者（GitHub 或 B 站 千醉_LDream）。</p><pre style='white-space:pre-wrap;font-size:12px'>"
                                + android.text.Html.escapeHtml(msg) + "</pre></body>", "text/html", "utf-8", null));
                return;
            }
            final String go = url;
            runOnUiThread(() -> { loaded = true; web.loadUrl(go); });
        }).start();
    }

    /** 把 assets 下的只读词典 / 语音包 / 界面文件流式复制到 <files>/res。
     *  Python 侧用 SHICI_RES 指向 <files>/res，见 android_main.py / paths.py。
     *  只在目标文件缺失或大小不同时才复制（升级 APK 后 assets 变了会重拷），
     *  平时启动零 I/O；整个复制在后台线程，缓冲 64KB，峰值内存不到 100KB。 */
    private void prepareRes() throws java.io.IOException {
        File root = new File(getFilesDir(), "res");
        copyDbAssets(new File(root, "data"));
        copyAssetTree("web", new File(root, "web"));
    }

    /** db 在 APK 里是 deflate 压缩的，openFd 用不了；sizes.txt 记录解压后大小，
     *  目标文件存在且长度一致就跳过，否则用 open() 流式复制（自动解压）。 */
    private void copyDbAssets(File outDir) throws java.io.IOException {
        if (!outDir.exists() && !outDir.mkdirs()) throw new java.io.IOException("mkdir " + outDir + " failed");
        java.util.Map<String, Long> sizes = new java.util.HashMap<>();
        try (java.io.BufferedReader r = new java.io.BufferedReader(
                new java.io.InputStreamReader(getAssets().open("databases/sizes.txt"), "UTF-8"))) {
            String line;
            while ((line = r.readLine()) != null) {
                String[] p = line.trim().split("\\s+");
                if (p.length == 2) try { sizes.put(p[0], Long.parseLong(p[1])); } catch (NumberFormatException ignored) { }
            }
        }
        for (java.util.Map.Entry<String, Long> e : sizes.entrySet()) {
            File out = new File(outDir, e.getKey());
            if (out.exists() && out.length() == e.getValue()) continue;
            try (InputStream in = getAssets().open("databases/" + e.getKey());
                 OutputStream os = new FileOutputStream(out)) {
                byte[] buf = new byte[65536];
                int n;
                while ((n = in.read(buf)) > 0) os.write(buf, 0, n);
            }
        }
    }

    private void copyAssetTree(String assetDir, File outDir) throws java.io.IOException {
        String[] names;
        try { names = getAssets().list(assetDir); }
        catch (java.io.IOException e) { return; }
        if (names == null) return;
        if (!outDir.exists() && !outDir.mkdirs()) throw new java.io.IOException("mkdir " + outDir + " failed");
        for (String name : names) {
            String assetPath = assetDir + "/" + name;
            File out = new File(outDir, name);
            String[] sub = getAssets().list(assetPath);
            if (sub != null && sub.length > 0) { copyAssetTree(assetPath, out); continue; }
            if ("sizes.txt".equals(name)) continue;  // 清单不复制到 data/
            try (InputStream in = getAssets().open(assetPath);
                 OutputStream os = new FileOutputStream(out)) {
                byte[] buf = new byte[65536];
                int n;
                while ((n = in.read(buf)) > 0) os.write(buf, 0, n);
            }
        }
    }

    /** 第一次打开要把词典解压到手机里，要等一会儿：先显示一个小猫的等待页 */
    private void showSplash(int bg) {
        String ink = "#18181B";
        String html = "<!doctype html><meta name=viewport content='width=device-width,initial-scale=1'>"
                + "<body style='margin:0;height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;"
                + "background:" + String.format("#%06X", 0xFFFFFF & bg) + ";color:" + ink + ";font:14px sans-serif'>"
                + "<div style='width:96px;height:38px;background:" + ink + ";-webkit-mask:url(file:///android_asset/cat.png) center/contain no-repeat'></div>"
                + "<p style='margin-top:22px;opacity:.55;letter-spacing:.08em'>正在打开…</p>"
                + "<p style='opacity:.4;font-size:12px'>第一次打开要准备一下，稍等片刻</p></body>";
        web.loadDataWithBaseURL("file:///android_asset/", html, "text/html", "utf-8", null);
    }

    private void applyBars(int top, int bottom) {
        root.setBackgroundColor(top);
        getWindow().getDecorView().setBackgroundColor(bottom);
        WindowInsetsControllerCompat c = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        c.setAppearanceLightStatusBars(true);   // 白底 → 深色图标
        c.setAppearanceLightNavigationBars(true);
        if (Build.VERSION.SDK_INT < 35) {
            getWindow().setStatusBarColor(top);
            getWindow().setNavigationBarColor(bottom);
        }
    }

    // ---------------------------------------------------------------- 沉浸全屏
    /**
     * 电子纸上的两件要紧事：一是别让系统栏一直占着一行（那是白刷的像素和电），
     * 二是别出现彩色 / 渐变 / 半透明的底（设备会抖成脏灰）。所以界面永远是白纸 + 沉浸全屏。
     */
    private void applyImmersive() {
        WindowInsetsControllerCompat c = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        c.hide(WindowInsetsCompat.Type.systemBars());
        c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);  // 一直翻页时不要中途黑屏
        if (Build.VERSION.SDK_INT >= 28) getWindow().setNavigationBarDividerColor(Color.TRANSPARENT);  // 系统栏那条分隔线在电子纸上很脏
        root.setBackgroundColor(Color.WHITE);
        web.setBackgroundColor(Color.WHITE);
        getWindow().getDecorView().setBackgroundColor(Color.WHITE);
    }

    /** 临时唤出系统栏（网页里从屏幕最下面往上划触发），过几秒自己收回去 */
    private void showSystemBars() {
        WindowInsetsControllerCompat c = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        c.show(WindowInsetsCompat.Type.systemBars());
        root.postDelayed(() -> {
            WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView())
                    .hide(WindowInsetsCompat.Type.systemBars());
        }, BARS_AUTO_HIDE_MS);
    }

    /**
     * 让 WebView 整屏重画一次。真正的「全刷（GC16）」要看设备厂商的 EPD 接口，
     * 一般应用调不到；这里能做的是把整块视图标脏重绘，多数墨水屏设备会因此压掉一层残影。
     */
    private void refreshScreen() {
        web.invalidate();
        web.postDelayed(web::invalidate, 80);
    }

    private void openUrl(String url) {
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
        } catch (Exception ignored) {
        }
    }

    /** 把文件复制到“下载/小梦的词书”里，返回给人看的位置 */
    private String saveToDownloads(File src, String name, String mime) throws Exception {
        if (Build.VERSION.SDK_INT >= 29) {
            ContentValues v = new ContentValues();
            v.put(MediaStore.Downloads.DISPLAY_NAME, name);
            v.put(MediaStore.Downloads.MIME_TYPE, mime);
            v.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/小梦的词书");
            Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
            if (uri == null) throw new Exception("无法写入下载文件夹");
            try (InputStream in = new FileInputStream(src); OutputStream out = getContentResolver().openOutputStream(uri)) {
                copy(in, out);
            }
            return "手机的“下载/小梦的词书/" + name + "”";
        }
        File dir = new File(getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), "");
        dir.mkdirs();
        File dst = new File(dir, name);
        try (InputStream in = new FileInputStream(src); OutputStream out = new FileOutputStream(dst)) {
            copy(in, out);
        }
        return dst.getAbsolutePath();
    }

    private static void copy(InputStream in, OutputStream out) throws Exception {
        byte[] buf = new byte[65536];
        int n;
        while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
    }

    private static String mimeOf(String name) {
        String n = name.toLowerCase(Locale.ROOT);
        if (n.endsWith(".csv")) return "text/csv";
        if (n.endsWith(".db")) return "application/vnd.sqlite3";
        return "application/octet-stream";
    }

    private void speak(String text, String lang, String path) {
        runOnUiThread(() -> {
            if (player != null) { player.release(); player = null; }
            if (path != null && !path.isEmpty()) {
                try {
                    player = new MediaPlayer();
                    player.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA)
                            .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build());
                    player.setDataSource(path);
                    player.setOnPreparedListener(mp -> {
                        try { if (Math.abs(speechRate - 1f) > 0.01f) mp.setPlaybackParams(mp.getPlaybackParams().setSpeed(speechRate)); }
                        catch (Exception ignored) { }
                        mp.start();
                    });
                    player.prepareAsync();
                    return;
                } catch (Exception ignored) {
                }
            }
            if (!ttsReady) return;
            Locale loc = "ja".equals(lang) ? Locale.JAPAN : Locale.US;
            if (tts.isLanguageAvailable(loc) < TextToSpeech.LANG_AVAILABLE) return;  // 没有这种语言的声音：不拿中文声音硬读
            tts.setLanguage(loc);
            tts.setSpeechRate(("ja".equals(lang) ? 0.95f : 0.9f) * speechRate);
            tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "shici");
        });
    }

    private void copyText(String text) {
        runOnUiThread(() -> {
            ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
            cm.setPrimaryClip(ClipData.newPlainText("小梦的词书", text));
        });
    }

    // 局域网同步要收其他设备的广播：不少手机为了省电默认会丢掉 Wi-Fi 广播包，程序在前台时申请收下来
    private WifiManager.MulticastLock multicastLock;

    @Override
    protected void onResume() {
        super.onResume();
        applyImmersive();  // 从后台回来时系统栏常常又冒出来了，重新藏一次
        try {
            if (multicastLock == null) {
                WifiManager wm = (WifiManager) getApplicationContext().getSystemService(Context.WIFI_SERVICE);
                multicastLock = wm.createMulticastLock("xmcs-lan-sync");
                multicastLock.setReferenceCounted(false);
            }
            multicastLock.acquire();
        } catch (Exception ignored) { }
    }

    @Override
    protected void onPause() {
        try { if (multicastLock != null) multicastLock.release(); } catch (Exception ignored) { }
        super.onPause();
    }

    @Override
    public void onTrimMemory(int level) {
        super.onTrimMemory(level);
        // 低内存设备：系统开始收紧时主动丢掉 WebView 的缓存（页面本身是本地服务、
        // 所有资源 no-store，清缓存不会丢东西），别等系统把整个进程杀掉
        if (level >= android.content.ComponentCallbacks2.TRIM_MEMORY_RUNNING_LOW && web != null) {
            try { web.clearCache(true); } catch (Throwable ignored) { }
        }
        if (level >= android.content.ComponentCallbacks2.TRIM_MEMORY_MODERATE && web != null) {
            try { web.clearFormData(); } catch (Throwable ignored) { }
        }
    }

    @Override
    public void onLowMemory() {
        super.onLowMemory();
        if (web != null) {
            try { web.clearCache(true); } catch (Throwable ignored) { }
        }
    }

    @Override
    protected void onDestroy() {
        if (tts != null) tts.shutdown();
        if (player != null) player.release();
        // WebView 是这块内存里最大的一块，Activity 结束必须显式释放并从视图树摘掉，
        // 否则系统回收 Activity 时整块 WebView 会跟着泄漏（低内存设备上尤其明显）
        if (web != null) {
            try {
                web.stopLoading();
                web.removeJavascriptInterface("ShiciAndroid");
                web.setWebViewClient(null);
                web.setWebChromeClient(null);
                web.removeAllViews();
                web.destroy();
            } catch (Throwable ignored) { }
            web = null;
        }
        if (root != null) root.removeAllViews();
        super.onDestroy();
    }

    /** Python 那边（android_main.py）调用的方法 */
    public class PyBridge {
        public void speak(String text, String lang, String path) { MainActivity.this.speak(text, lang, path); }

        public void openUrl(String url) { runOnUiThread(() -> MainActivity.this.openUrl(url)); }

        public void copy(String text) { copyText(text); }

        /** 系统 TTS 能读的语言："en,ja" / "en" / ""；还没初始化完返回 null */
        public String ttsLangs() { return ttsLangs; }

        /** 局域网同步时给电脑看的名字：优先用系统设置里的“设备名称”（比如 Xiaomi 17 Pro），没有就用型号 */
        public String deviceName() {
            try {
                String n = Settings.Global.getString(getContentResolver(), "device_name");
                if (n != null && !n.trim().isEmpty()) return n.trim();
            } catch (Exception ignored) { }
            try {
                String n = Settings.Secure.getString(getContentResolver(), "bluetooth_name");
                if (n != null && !n.trim().isEmpty()) return n.trim();
            } catch (Exception ignored) { }
            return Build.MANUFACTURER + " " + Build.MODEL;
        }

        public String saveFile(String path) {
            try {
                File f = new File(path);
                return saveToDownloads(f, f.getName(), mimeOf(f.getName()));
            } catch (Exception e) {
                return path;
            }
        }
    }

    /** 网页里的脚本调用的方法（window.ShiciAndroid） */
    public class JsBridge {
        /** 设置里的「语速」：系统 TTS 和 MediaPlayer 播放都按这个倍速 */
        @JavascriptInterface
        public void setSpeechRate(float rate) { speechRate = Math.max(0.5f, Math.min(1.5f, rate)); }

        /** 旧版本的「跟着主题换系统栏颜色」。只有白纸一套外观，系统栏又是藏起来的：留着方法只为兼容旧网页 */
        @JavascriptInterface
        public void setBars(String top, String bottom, boolean dark) {
        }

        /** 旧版本的「开关墨水屏模式」。现在任何时候都是这一套外观，网页每次启动调一次，这里只保证沉浸全屏 */
        @JavascriptInterface
        public void setEink(boolean on, boolean dark) {
            runOnUiThread(MainActivity.this::applyImmersive);
        }

        /** 临时唤出系统栏（网页里从屏幕最下面往上划） */
        @JavascriptInterface
        public void showSystemBars() {
            runOnUiThread(MainActivity.this::showSystemBars);
        }

        /** 整屏重绘一次（网页里长按留白处触发），能压掉一部分残影 */
        @JavascriptInterface
        public void refreshScreen() {
            runOnUiThread(MainActivity.this::refreshScreen);
        }

        /** 网页里生成的文件（进度文件）：存到“下载”文件夹，再弹出分享，方便直接发到电脑上 */
        @JavascriptInterface
        public String saveFile(String name, String base64, String mime, boolean share) {
            try {
                File dir = new File(getCacheDir(), "out");
                dir.mkdirs();
                File f = new File(dir, name);
                try (OutputStream out = new FileOutputStream(f)) {
                    out.write(Base64.decode(base64, Base64.DEFAULT));
                }
                String where = saveToDownloads(f, name, mime);
                if (share) {
                    Uri uri = FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".files", f);
                    Intent send = new Intent(Intent.ACTION_SEND).setType(mime).putExtra(Intent.EXTRA_STREAM, uri)
                            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    runOnUiThread(() -> startActivity(Intent.createChooser(send, "发送进度文件")));
                }
                return where;
            } catch (Exception e) {
                return "";
            }
        }

        @JavascriptInterface
        public void speak(String text, String lang) { MainActivity.this.speak(text, lang, ""); }

        /** 听写纸：在看不见的网页里排好版，交给系统打印（打印页面里可以选「另存为 PDF」） */
        @JavascriptInterface
        public void printHtml(String html, String base, String name) {
            runOnUiThread(() -> {
                WebView pv = new WebView(MainActivity.this);
                pv.getSettings().setJavaScriptEnabled(false);
                printView = pv;  // 留着引用，打印完之前别被回收
                pv.setWebViewClient(new WebViewClient() {
                    @Override
                    public void onPageFinished(WebView view, String url) {
                        view.postDelayed(() -> {
                            try {
                                PrintManager pm = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                                PrintDocumentAdapter ad = view.createPrintDocumentAdapter(name);
                                pm.print(name, ad, new PrintAttributes.Builder()
                                        .setMediaSize(PrintAttributes.MediaSize.ISO_A4)
                                        .setMinMargins(PrintAttributes.Margins.NO_MARGINS).build());
                            } catch (Exception ignored) {
                            }
                        }, 400);
                    }
                });
                pv.loadDataWithBaseURL(base, html, "text/html", "utf-8", null);
            });
        }

        /** 闲置背词模式：屏幕常亮，并把这个窗口的亮度压低（level < 0 恢复跟随系统） */
        @JavascriptInterface
        public void ambient(boolean on, float level) {
            runOnUiThread(() -> {
                WindowManager.LayoutParams lp = getWindow().getAttributes();
                if (on) {
                    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                    lp.screenBrightness = level < 0 ? WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE : Math.max(0.01f, Math.min(1f, level));
                } else {
                    getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                    lp.screenBrightness = WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE;
                }
                getWindow().setAttributes(lp);
            });
        }

        /** 震动反馈：不同操作用不同的震感。用系统预设的震动效果，支持线性马达的手机上是清脆的“哒”一下 */
        @JavascriptInterface
        public void vibrate(String kind) {
            if (vibrator == null || !vibrator.hasVibrator()) return;
            try {
                if (Build.VERSION.SDK_INT >= 29) {
                    VibrationEffect fx;
                    switch (kind == null ? "" : kind) {
                        case "again": case "error":
                            fx = VibrationEffect.createPredefined(VibrationEffect.EFFECT_DOUBLE_CLICK); break;
                        case "hard":
                            fx = VibrationEffect.createPredefined(VibrationEffect.EFFECT_HEAVY_CLICK); break;
                        case "good": case "easy": case "ok": case "flip":
                            fx = VibrationEffect.createPredefined(VibrationEffect.EFFECT_CLICK); break;
                        case "done":  // 背完一组：轻、轻、重三下
                            fx = VibrationEffect.createWaveform(new long[]{0, 14, 80, 14, 80, 28}, new int[]{0, 110, 0, 150, 0, 255}, -1); break;
                        default:      // 普通按钮、开关
                            fx = VibrationEffect.createPredefined(VibrationEffect.EFFECT_TICK);
                    }
                    vibrator.vibrate(fx);
                } else if (Build.VERSION.SDK_INT >= 26) {
                    long ms = "tap".equals(kind) || "toggle".equals(kind) ? 8 : "done".equals(kind) ? 40 : 18;
                    vibrator.vibrate(VibrationEffect.createOneShot(ms, VibrationEffect.DEFAULT_AMPLITUDE));
                } else {
                    vibrator.vibrate(15);
                }
            } catch (Exception ignored) {
            }
        }
    }
}
