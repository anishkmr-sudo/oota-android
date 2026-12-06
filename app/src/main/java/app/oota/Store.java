package app.oota;

import android.content.Context;
import android.webkit.JavascriptInterface;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;

/**
 * Keeps Oota's data as small files in the app's private storage, so meal and
 * progress photos are not limited by the WebView's few-megabyte localStorage cap.
 * Android removes these files when the app is uninstalled.
 */
public class Store {
    private final File dir;

    Store(Context c) {
        dir = new File(c.getFilesDir(), "oota");
        dir.mkdirs();
    }

    private File file(String key) {
        StringBuilder b = new StringBuilder();
        for (char ch : key.toCharArray()) {
            b.append(Character.isLetterOrDigit(ch) || ch == '-' || ch == '_' ? ch : '_');
        }
        return new File(dir, b + ".json");
    }

    @JavascriptInterface
    public synchronized String get(String key) {
        File f = file(key);
        if (!f.exists()) return null;
        try (FileInputStream in = new FileInputStream(f)) {
            byte[] buf = new byte[(int) f.length()];
            int n = 0;
            while (n < buf.length) {
                int r = in.read(buf, n, buf.length - n);
                if (r < 0) break;
                n += r;
            }
            return new String(buf, 0, n, StandardCharsets.UTF_8);
        } catch (Exception e) {
            return null;
        }
    }

    @JavascriptInterface
    public synchronized boolean set(String key, String value) {
        File f = file(key), tmp = new File(dir, f.getName() + ".tmp");
        try (FileOutputStream out = new FileOutputStream(tmp)) {
            out.write(value.getBytes(StandardCharsets.UTF_8));
            out.getFD().sync();
        } catch (Exception e) {
            return false;
        }
        return tmp.renameTo(f);
    }

    @JavascriptInterface
    public synchronized void remove(String key) {
        file(key).delete();
    }
}
