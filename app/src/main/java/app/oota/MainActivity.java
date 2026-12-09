package app.oota;

import android.app.Activity;
import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.provider.MediaStore;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.File;
import java.io.InputStream;
import java.util.HashMap;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** Hosts the Oota web app (assets/www) in a full-screen WebView. */
public class MainActivity extends Activity {
    private static final int PICK = 41;
    private static final String HOME = "https://appassets.androidplatform.net/assets/www/index.html";

    private WebView web;
    private ValueCallback<Uri[]> pending;
    private Uri cameraUri;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        web = new WebView(this);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setMediaPlaybackRequiresUserGesture(true);

        web.addJavascriptInterface(new Store(this), "OotaStore");
        web.addJavascriptInterface(new Share(this), "OotaShare");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return asset(r.getUrl());
            }
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if ("appassets.androidplatform.net".equals(u.getHost())) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) { }
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (pending != null) pending.onReceiveValue(null);
                pending = cb;
                if (p.isCaptureEnabled()) openCamera();
                else openPicker();
                return true;
            }
        });

        if (saved != null) web.restoreState(saved);
        else web.loadUrl(HOME);
    }

    private static final Map<String, String> TYPES = new HashMap<>();
    static {
        TYPES.put("html", "text/html");
        TYPES.put("js", "text/javascript");
        TYPES.put("css", "text/css");
        TYPES.put("woff2", "font/woff2");
        TYPES.put("png", "image/png");
        TYPES.put("svg", "image/svg+xml");
        TYPES.put("json", "application/json");
    }

    /** Serves the bundled web app from a secure https address, so storage and the AI calls behave as on the web. */
    private WebResourceResponse asset(Uri u) {
        if (!"appassets.androidplatform.net".equals(u.getHost())) return null;
        String path = u.getPath();
        if (path == null || !path.startsWith("/assets/www/") || path.contains("..")) return null;
        String name = path.substring("/assets/".length());
        String ext = name.substring(name.lastIndexOf('.') + 1);
        String type = TYPES.containsKey(ext) ? TYPES.get(ext) : "application/octet-stream";
        try {
            InputStream in = getAssets().open(name);
            return new WebResourceResponse(type, type.startsWith("text/") ? "utf-8" : null, in);
        } catch (Exception e) {
            WebResourceResponse r = new WebResourceResponse("text/plain", "utf-8", null);
            r.setStatusCodeAndReasonPhrase(404, "Not found");
            return r;
        }
    }

    /** Opens the camera straight away (the "Snap meal" buttons). */
    private void openCamera() {
        Intent cam = cameraIntent();
        if (cam == null) { openPicker(); return; }
        try {
            startActivityForResult(cam, PICK);
        } catch (Exception e) {
            openPicker();
        }
    }

    private Intent cameraIntent() {
        cameraUri = null;
        try {
            File dir = new File(getCacheDir(), "camera");
            dir.mkdirs();
            File[] old = dir.listFiles();
            if (old != null) for (File o : old) if (o.lastModified() < System.currentTimeMillis() - 86400000L) o.delete();
            File f = new File(dir, "shot-" + System.currentTimeMillis() + ".jpg");
            cameraUri = PhotoProvider.uriFor(f);
            Intent cam = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
            cam.putExtra(MediaStore.EXTRA_OUTPUT, cameraUri);
            cam.setClipData(ClipData.newRawUri("", cameraUri));
            cam.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            if (cam.resolveActivity(getPackageManager()) != null) return cam;
        } catch (Exception ignored) { }
        cameraUri = null;
        return null;
    }

    /** Lets the person take a photo with the camera or pick one from the gallery. */
    private void openPicker() {
        Intent pick = new Intent(Intent.ACTION_GET_CONTENT);
        pick.addCategory(Intent.CATEGORY_OPENABLE);
        pick.setType("image/*");

        List<Intent> extra = new ArrayList<>();
        Intent cam = cameraIntent();
        if (cam != null) extra.add(cam);

        Intent chooser = Intent.createChooser(pick, "Add a photo");
        chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, extra.toArray(new Intent[0]));
        try {
            startActivityForResult(chooser, PICK);
        } catch (Exception e) {
            pending.onReceiveValue(null);
            pending = null;
        }
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req != PICK || pending == null) return;
        Uri[] out = null;
        if (res == RESULT_OK) {
            if (data != null && data.getData() != null) {
                out = new Uri[]{data.getData()};
            } else if (cameraUri != null) {
                File f = new File(new File(getCacheDir(), "camera"), cameraUri.getLastPathSegment());
                if (f.length() > 0) out = new Uri[]{cameraUri};
            }
        }
        pending.onReceiveValue(out);
        pending = null;
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }
}
