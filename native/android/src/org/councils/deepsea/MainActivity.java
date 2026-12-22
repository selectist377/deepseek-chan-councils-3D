package org.councils.deepsea;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.Base64;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.ByteBuffer;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONObject;

/** Offline HTML/WebGL host; scoped document picker, no network/storage permission. */
public final class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String GAME_URL = "https://" + HOST + "/assets/game.html";
    private static final int OPEN_SAVE = 2101;
    private static final int CREATE_EXPORT = 2102;
    private static final int JSON_LIMIT = 8 * 1024 * 1024;
    private static final int TEXT_LIMIT = 4 * 1024 * 1024;
    private final ExecutorService documentWriter = Executors.newSingleThreadExecutor();
    private volatile boolean trustedPage;
    private WebView game;
    private AlertDialog exitDialog;
    private ValueCallback<Uri[]> importCallback;
    private byte[] pendingExport;

    @Override public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN,
                WindowManager.LayoutParams.FLAG_FULLSCREEN);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        getWindow().setNavigationBarColor(Color.BLACK);
        game = new WebView(this);
        game.setBackgroundColor(Color.rgb(5, 12, 22));
        game.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings settings = game.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        if (Build.VERSION.SDK_INT >= 26) settings.setSafeBrowsingEnabled(true);
        if (Build.VERSION.SDK_INT >= 29) settings.setForceDark(WebSettings.FORCE_DARK_OFF);
        // Only the packaged top-level document can run: CSP disallows frames and
        // both navigation callbacks/interception reject every other origin/path.
        game.addJavascriptInterface(new FileExports(), "DeepseaFiles");
        game.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view,
                    ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (importCallback != null) importCallback.onReceiveValue(null);
                importCallback = callback;
                if (!trustedGame()) { finishImport(null); return true; }
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("application/json");
                intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                try { startActivityForResult(intent, OPEN_SAVE); }
                catch (ActivityNotFoundException error) {
                    finishImport(null);
                    toast("系统没有可用的文件选择器");
                }
                return true;
            }
        });
        game.setWebViewClient(new WebViewClient() {
            @Override public void onPageStarted(WebView view, String url,
                    android.graphics.Bitmap favicon) { trustedPage = false; }
            @Override public void onPageFinished(WebView view, String url) {
                trustedPage = url != null && view.getUrl() != null
                        && isGame(Uri.parse(url)) && isGame(Uri.parse(view.getUrl()));
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view,
                    WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (isGame(uri)) {
                    try {
                        Map<String, String> headers = new HashMap<>();
                        headers.put("Cache-Control", "no-cache");
                        headers.put("X-Content-Type-Options", "nosniff");
                        headers.put("Content-Security-Policy", "default-src 'none'; "
                            + "script-src 'unsafe-inline' 'unsafe-eval' blob: data:; "
                            + "style-src 'unsafe-inline' blob: data:; "
                            + "img-src data: blob:; font-src data: blob:; "
                            + "media-src data: blob:; connect-src 'none'; worker-src blob:");
                        return new WebResourceResponse("text/html", "UTF-8", 200, "OK", headers,
                                getAssets().open("game.html"));
                    } catch (IOException error) {
                        return response(500, "Game asset missing");
                    }
                }
                return response(403, "Offline application");
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view,
                    WebResourceRequest request) {
                return !isGame(request.getUrl());
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return !isGame(Uri.parse(url));
            }
        });
        setContentView(game);
        // Android's WebView handles multi-touch, pointer/touch events and the IME.
        game.setFocusableInTouchMode(true);
        game.requestFocus();
        game.loadUrl(GAME_URL);
    }

    private static boolean isGame(Uri uri) {
        return uri != null && "https".equals(uri.getScheme())
                && HOST.equals(uri.getEncodedAuthority())
                && "/assets/game.html".equals(uri.getEncodedPath()) && uri.getQuery() == null;
    }

    /** UI thread only: recheck the actual committed main-frame URL. */
    private boolean trustedGame() {
        return trustedPage && game != null && game.getUrl() != null
                && isGame(Uri.parse(game.getUrl())) && !isFinishing() && !isDestroyed();
    }

    public final class FileExports {
        /** UTF-8 standard base64, fixed filenames only; no filesystem path API. */
        @JavascriptInterface public void saveExport(String name, String base64) {
            boolean json = "对议牌-航程备份.json".equals(name);
            if (!json && !"对议牌-反思手记.txt".equals(name)) return;
            int limit = json ? JSON_LIMIT : TEXT_LIMIT;
            if (!trustedPage || base64 == null || base64.length() == 0
                    || base64.length() > 4 * ((limit + 2) / 3)) return;
            try {
                for (int i = 0; i < base64.length(); i++) {
                    char c = base64.charAt(i);
                    if (!(c >= 'A' && c <= 'Z') && !(c >= 'a' && c <= 'z')
                            && !(c >= '0' && c <= '9') && c != '+' && c != '/' && c != '=')
                        throw new IllegalArgumentException("Invalid base64");
                }
                byte[] data = Base64.decode(base64, Base64.NO_WRAP);
                if (data.length == 0 || data.length > limit)
                    throw new IllegalArgumentException("Export too large");
                String text = StandardCharsets.UTF_8.newDecoder()
                    .onMalformedInput(CodingErrorAction.REPORT)
                    .onUnmappableCharacter(CodingErrorAction.REPORT)
                    .decode(ByteBuffer.wrap(data)).toString();
                if (text.indexOf('\0') >= 0) throw new IllegalArgumentException("Binary export");
                if (json) {
                    JSONObject save = new JSONObject(text);
                    JSONObject meta = save.optJSONObject("meta");
                    if (!"deepsea-councils-save".equals(save.optString("type"))
                            || save.optInt("version") != 2 || meta == null
                            || meta.optJSONArray("profiles") == null
                            || meta.optJSONArray("profiles").length() != 4
                            || save.optJSONArray("slots") == null
                            || save.optJSONArray("slots").length() != 4)
                        throw new IllegalArgumentException("Invalid save document");
                }
                runOnUiThread(() -> createExport(name, json ? "application/json" : "text/plain", data));
            } catch (Exception error) {
                runOnUiThread(() -> { if (trustedGame()) toast("导出失败：文件格式或大小不受支持"); });
            }
        }
    }

    private void createExport(String name, String mime, byte[] data) {
        if (!trustedGame()) return;
        if (pendingExport != null) { toast("请先完成当前文件保存"); return; }
        pendingExport = data;
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType(mime);
        intent.putExtra(Intent.EXTRA_TITLE, name);
        intent.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
        try { startActivityForResult(intent, CREATE_EXPORT); }
        catch (ActivityNotFoundException error) {
            pendingExport = null;
            toast("系统没有可用的文件保存入口");
        }
    }

    private void finishImport(Uri uri) {
        ValueCallback<Uri[]> callback = importCallback;
        importCallback = null;
        if (callback != null) callback.onReceiveValue(uri == null ? null : new Uri[] { uri });
    }

    @Override protected void onActivityResult(int request, int result, Intent intent) {
        super.onActivityResult(request, result, intent);
        Uri uri = result == RESULT_OK && intent != null ? intent.getData() : null;
        if (uri != null && !"content".equals(uri.getScheme())) uri = null;
        if (request == OPEN_SAVE) {
            finishImport(trustedGame() ? uri : null);
        } else if (request == CREATE_EXPORT) {
            byte[] data = pendingExport;
            pendingExport = null;
            if (uri == null || data == null) return;
            final Uri document = uri;
            documentWriter.execute(() -> {
                try (OutputStream output = getContentResolver().openOutputStream(document, "wt")) {
                    if (output == null) throw new IOException("No writable document");
                    output.write(data);
                    output.flush();
                    runOnUiThread(() -> toast("文件已保存"));
                } catch (IOException | SecurityException error) {
                    runOnUiThread(() -> toast("保存失败，请重新选择文件位置"));
                }
            });
        }
    }

    private void toast(String message) {
        if (!isDestroyed()) Toast.makeText(this, message, Toast.LENGTH_LONG).show();
    }

    private static WebResourceResponse response(int status, String text) {
        return new WebResourceResponse("text/plain", "UTF-8", status, "Offline", null,
                new ByteArrayInputStream(text.getBytes(java.nio.charset.StandardCharsets.UTF_8)));
    }

    @Override public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused && game != null) {
            game.setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    @Override public void onBackPressed() { confirmExit(); }

    @Override public boolean onKeyDown(int code, KeyEvent event) {
        if (code == KeyEvent.KEYCODE_ESCAPE) { confirmExit(); return true; }
        return super.onKeyDown(code, event);
    }

    private void confirmExit() {
        if (exitDialog != null && exitDialog.isShowing()) return;
        exitDialog = new AlertDialog.Builder(this)
            .setTitle("离开对议牌？")
            .setMessage("游戏进度会按游戏自身的存档规则保留。")
            .setNegativeButton("继续游戏", (dialog, which) -> dialog.dismiss())
            .setPositiveButton("退出", (dialog, which) -> finishAndRemoveTask())
            .create();
        exitDialog.show();
    }

    @Override protected void onPause() {
        if (game != null) { game.onPause(); game.pauseTimers(); }
        super.onPause();
    }
    @Override protected void onResume() {
        super.onResume();
        if (game != null) { game.onResume(); game.resumeTimers(); }
    }
    @Override protected void onDestroy() {
        trustedPage = false;
        finishImport(null);
        pendingExport = null;
        if (game != null) {
            game.removeJavascriptInterface("DeepseaFiles");
            game.stopLoading(); game.destroy(); game = null;
        }
        documentWriter.shutdown();
        super.onDestroy();
    }
}
