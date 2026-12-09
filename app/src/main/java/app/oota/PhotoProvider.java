package app.oota;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;

import java.io.File;
import java.io.FileNotFoundException;

/** Gives the camera app a place to save a new meal photo (the app's private cache/camera folder only). */
public class PhotoProvider extends ContentProvider {
    static final String AUTHORITY = "app.oota.files";

    static Uri uriFor(File f) { return uriFor("camera", f); }

    static Uri uriFor(String folder, File f) {
        return new Uri.Builder().scheme("content").authority(AUTHORITY).appendPath(folder).appendPath(f.getName()).build();
    }

    /** Only files named shot-* in cache/camera (new camera photos) or cache/share (photos being shared). */
    private File fileFor(Uri uri) throws FileNotFoundException {
        java.util.List<String> seg = uri.getPathSegments();
        if (seg.size() != 2) throw new FileNotFoundException();
        String folder = seg.get(0), name = seg.get(1);
        if (!("camera".equals(folder) || "share".equals(folder))) throw new FileNotFoundException();
        if (name.contains("/") || name.contains("..") || !name.startsWith("shot-")) throw new FileNotFoundException();
        return new File(new File(getContext().getCacheDir(), folder), name);
    }

    @Override public boolean onCreate() { return true; }

    @Override
    public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
        File f = fileFor(uri);
        if (mode.contains("w") && !"camera".equals(uri.getPathSegments().get(0))) throw new FileNotFoundException();
        int m = mode.contains("w")
                ? ParcelFileDescriptor.MODE_READ_WRITE | ParcelFileDescriptor.MODE_CREATE | ParcelFileDescriptor.MODE_TRUNCATE
                : ParcelFileDescriptor.MODE_READ_ONLY;
        return ParcelFileDescriptor.open(f, m);
    }

    @Override
    public Cursor query(Uri uri, String[] proj, String sel, String[] args, String sort) {
        try {
            File f = fileFor(uri);
            MatrixCursor c = new MatrixCursor(new String[]{OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE});
            c.addRow(new Object[]{f.getName(), f.length()});
            return c;
        } catch (FileNotFoundException e) {
            return null;
        }
    }

    @Override public String getType(Uri uri) { return "image/jpeg"; }
    @Override public Uri insert(Uri uri, ContentValues v) { return null; }
    @Override public int delete(Uri uri, String s, String[] a) { return 0; }
    @Override public int update(Uri uri, ContentValues v, String s, String[] a) { return 0; }
}
