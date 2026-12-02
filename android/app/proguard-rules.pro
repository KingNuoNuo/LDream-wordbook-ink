# 打正式包（minifyEnabled true）时的保留规则。
#
# 这个应用里「名字」很重要，因为有两处是从外面按名字找进来的：
#   1. 网页通过 ShiciAndroid 调 @JavascriptInterface 方法（setEink / speak / refreshScreen …），
#      方法名被混淆掉，网页就再也调不到了；
#   2. Chaquopy 用反射加载 Python 运行时和代理类。
# 其余照旧让 R8 去删。

# WebView 的 JS 桥：所有标了 @JavascriptInterface 的方法，一个都不许改名
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keep class com.ldream.wordbook.MainActivity$JsBridge { *; }

# 外壳自己就这几个类，全留（体积可以忽略，省得以后加重构时踩坑）
-keep class com.ldream.wordbook.** { *; }

# Chaquopy：Python 运行时、proxy 生成器都靠反射
-keep class com.chaquo.python.** { *; }
-keep class com.chaquo.python.android.** { *; }
-dontwarn com.chaquo.python.**

# AndroidX 里一些只在特定版本才用到的类，缺了也只是警告
-dontwarn androidx.**
