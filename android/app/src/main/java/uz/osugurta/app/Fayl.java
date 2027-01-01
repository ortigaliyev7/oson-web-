package uz.osugurta.app;

import android.content.Context;
import android.net.Uri;
import android.webkit.MimeTypeMap;

import androidx.core.content.FileProvider;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Locale;

/** Ochiladigan yoki yuboriladigan fayllar: ilovaning vaqtinchalik papkasida turadi, bir kundan keyin o'chadi. */
final class Fayl {
    private static final long ENG_KATTA = 30L << 20;

    final File fayl;
    final String tur;

    private Fayl(File fayl, String tur) { this.fayl = fayl; this.tur = tur; }

    Uri uri(Context c) { return FileProvider.getUriForFile(c, c.getPackageName() + ".fayl", fayl); }

    static File papka(Context c) {
        File p = new File(c.getCacheDir(), "ulash");
        //noinspection ResultOfMethodCallIgnored
        p.mkdirs();
        return p;
    }

    static void tozala(Context c) {
        File[] hammasi = papka(c).listFiles();
        if (hammasi == null) return;
        for (File f : hammasi) if (System.currentTimeMillis() - f.lastModified() > 86400000L) //noinspection ResultOfMethodCallIgnored
            f.delete();
    }

    private static String toza(String nom) {
        String n = nom == null ? "" : nom.replaceAll("[^\\p{L}\\p{N}._-]+", "-").replaceAll("^[.-]+", "");
        return n.isEmpty() ? "fayl" : n.length() > 80 ? n.substring(n.length() - 80) : n;
    }

    static Fayl yoz(Context c, String nom, String tur, byte[] ichi) throws IOException {
        File f = new File(papka(c), toza(nom));
        try (OutputStream o = new FileOutputStream(f)) { o.write(ichi); }
        return new Fayl(f, tur == null || tur.isEmpty() ? "application/octet-stream" : tur);
    }

    /** Serverdagi fayl (polis PDF, chek rasmi). Tarmoq oqimida chaqiriladi. */
    static Fayl yukla(Context c, String havola) throws IOException {
        HttpURLConnection h = (HttpURLConnection) new URL(havola).openConnection();
        try {
            h.setConnectTimeout(15000);
            h.setReadTimeout(30000);
            if (h.getResponseCode() != 200) throw new IOException("javob " + h.getResponseCode());
            String nom = toza(Uri.parse(havola).getLastPathSegment());
            String tur = h.getContentType() == null ? "" : h.getContentType().split(";")[0].trim().toLowerCase(Locale.ROOT);
            int nuqta = nom.lastIndexOf('.');
            String ext = nuqta < 0 ? "" : nom.substring(nuqta + 1).toLowerCase(Locale.ROOT);
            String extTur = MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
            if (tur.isEmpty() || tur.equals("application/octet-stream")) tur = extTur == null ? "application/octet-stream" : extTur;
            if (tur.equals("text/html")) throw new IOException("fayl emas");
            if (ext.isEmpty() && tur.equals("application/pdf")) nom += ".pdf";
            File f = new File(papka(c), nom);
            long jami = 0;
            try (InputStream i = h.getInputStream(); OutputStream o = new FileOutputStream(f)) {
                byte[] b = new byte[16384];
                for (int n; (n = i.read(b)) > 0; ) {
                    if ((jami += n) > ENG_KATTA) throw new IOException("juda katta");
                    o.write(b, 0, n);
                }
            }
            if (jami == 0) throw new IOException("bo'sh");
            return new Fayl(f, tur);
        } finally { h.disconnect(); }
    }
}
