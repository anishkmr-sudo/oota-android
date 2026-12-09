package app.oota;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import android.webkit.JavascriptInterface;

import org.json.JSONArray;

import java.io.File;
import java.io.FileOutputStream;
import java.util.ArrayList;

/** Lets the web app share text and meal photos (to WhatsApp and others) and read the clipboard. */
public class Share {
    private final Activity act;

    Share(Activity a) { act = a; }

    @JavascriptInterface
    public void text(final String body) {
        act.runOnUiThread(new Runnable() {
            @Override public void run() {
                Intent i = new Intent(Intent.ACTION_SEND);
                i.setType("text/plain");
                i.putExtra(Intent.EXTRA_TEXT, body);
                act.startActivity(Intent.createChooser(i, "Send with"));
            }
        });
    }

    /** dataUrlsJson: a JSON array of "data:image/jpeg;base64,..." strings. */
    @JavascriptInterface
    public void images(final String caption, String dataUrlsJson) {
        final ArrayList<Uri> uris = new ArrayList<>();
        try {
            File dir = new File(act.getCacheDir(), "share");
            dir.mkdirs();
            File[] old = dir.listFiles();
            if (old != null) for (File o : old) o.delete();
            JSONArray arr = new JSONArray(dataUrlsJson);
            for (int n = 0; n < arr.length() && n < 20; n++) {
                String d = arr.getString(n);
                int comma = d.indexOf(',');
                if (comma < 0) continue;
                byte[] bytes = Base64.decode(d.substring(comma + 1), Base64.DEFAULT);
                File f = new File(dir, "shot-meal-" + System.currentTimeMillis() + "-" + n + ".jpg");
                try (FileOutputStream out = new FileOutputStream(f)) { out.write(bytes); }
                uris.add(PhotoProvider.uriFor("share", f));
            }
        } catch (Exception ignored) { }
        if (uris.isEmpty()) return;
        act.runOnUiThread(new Runnable() {
            @Override public void run() {
                Intent i = new Intent(uris.size() == 1 ? Intent.ACTION_SEND : Intent.ACTION_SEND_MULTIPLE);
                i.setType("image/jpeg");
                if (uris.size() == 1) i.putExtra(Intent.EXTRA_STREAM, uris.get(0));
                else i.putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris);
                i.putExtra(Intent.EXTRA_TEXT, caption);
                ClipData clip = ClipData.newRawUri("", uris.get(0));
                for (int n = 1; n < uris.size(); n++) clip.addItem(new ClipData.Item(uris.get(n)));
                i.setClipData(clip);
                i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                act.startActivity(Intent.createChooser(i, "Send photos with"));
            }
        });
    }

    @JavascriptInterface
    public String paste() {
        try {
            ClipboardManager cm = (ClipboardManager) act.getSystemService(Context.CLIPBOARD_SERVICE);
            ClipData c = cm.getPrimaryClip();
            if (c == null || c.getItemCount() == 0) return "";
            StringBuilder b = new StringBuilder();
            for (int n = 0; n < c.getItemCount(); n++) {
                CharSequence t = c.getItemAt(n).coerceToText(act);
                if (t != null) b.append(t).append('\n');
            }
            return b.toString();
        } catch (Exception e) {
            return "";
        }
    }
}
