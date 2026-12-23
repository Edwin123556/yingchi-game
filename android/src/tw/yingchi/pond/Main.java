package tw.yingchi.pond;

import android.app.Activity;
import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.ValueCallback;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/** 全螢幕殼：遊戲本體在 assets/index.html，不需要網路。 */
public class Main extends Activity {
    private WebView web;
    private boolean ready;
    private int top;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        Window w = getWindow();
        w.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        // layoutInDisplayCutoutMode = SHORT_EDGES（API 28 起），畫面延伸到鏡頭孔旁
        try {
            WindowManager.LayoutParams p = w.getAttributes();
            WindowManager.LayoutParams.class.getField("layoutInDisplayCutoutMode").setInt(p, 1);
            w.setAttributes(p);
        } catch (Exception ignored) { }

        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(0x14, 0x56, 0x5A));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        s.setSupportZoom(false);
        web.setWebViewClient(new WebViewClient() {
            @Override public void onPageFinished(WebView v, String url) { ready = true; sendTop(); }
            @Override public boolean shouldOverrideUrlLoading(WebView v, String url) { return true; }
        });
        web.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override public WindowInsets onApplyWindowInsets(View v, WindowInsets in) {
                try {
                    Object cut = WindowInsets.class.getMethod("getDisplayCutout").invoke(in);
                    top = cut == null ? 0 : (Integer) cut.getClass().getMethod("getSafeInsetTop").invoke(cut);
                    sendTop();
                } catch (Exception ignored) { }
                return v.onApplyWindowInsets(in);
            }
        });
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
        hideBars();
    }

    private void sendTop() {
        if (!ready) return;
        float dp = top / getResources().getDisplayMetrics().density;
        web.evaluateJavascript("window.setTop&&setTop(" + dp + ")", null);
    }

    private void hideBars() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
            | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override public void onWindowFocusChanged(boolean has) { super.onWindowFocusChanged(has); if (has) hideBars(); }
    @Override protected void onPause() { web.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); hideBars(); }
    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }

    @Override public void onBackPressed() {
        if (!ready) { finish(); return; }
        web.evaluateJavascript("window.goBack?goBack():'exit'", new ValueCallback<String>() {
            @Override public void onReceiveValue(String r) { if (r == null || r.contains("exit") || r.equals("null")) finish(); }
        });
    }
}
