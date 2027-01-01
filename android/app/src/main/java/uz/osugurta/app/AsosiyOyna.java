package uz.osugurta.app;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Message;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.GeolocationPermissions;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;
import android.window.OnBackInvokedDispatcher;

import androidx.core.content.FileProvider;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.InputStream;
import java.util.Collections;
import java.util.Set;

/**
 * Ilovaning yagona oynasi: osugurta.uz saytini ko'rsatadi va telefonga bog'liq ishlarni bajaradi
 * (kamera, galereya, to'lov ilovalari, Telegram, polis PDF, "Orqaga", internet yo'qligi).
 * Sayt yangilansa, ilova ham o'zi yangilanadi.
 */
public class AsosiyOyna extends Activity {
    private static final int S_FAYL = 1, R_KAMERA = 2, R_JOY = 3;
    private static final Uri SAYT = Uri.parse(BuildConfig.SAYT), SERVER = Uri.parse(BuildConfig.SERVER);
    private static final Set<String> MANBA = Collections.singleton(BuildConfig.SAYT);

    private FrameLayout ildiz;
    private View tepa, past, kutish, ogoh;
    private WebView web, qatlam;
    private String skript = "";
    private boolean xato;                       // oxirgi ochilish internetsiz tugagan
    private int yiqildi;                        // brauzer qismi ketma-ket necha marta to'xtagan

    private ValueCallback<Uri[]> faylKutgan;    // sahifa kutayotgan rasm
    private Uri kameraRasm;
    private PermissionRequest kameraSorov;
    private GeolocationPermissions.Callback joySorov;
    private String joyManba;
    private ConnectivityManager.NetworkCallback tarmoq;

    // ------------------------------------------------------------ ochilish

    @Override
    protected void onCreate(Bundle eski) {
        super.onCreate(eski);
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView()).setAppearanceLightStatusBars(true);
        // Eski Android'da pastki tugmalar oq fonda ko'rinmay qoladi, shuning uchun u yerda fon qora turadi
        getWindow().setNavigationBarColor(Build.VERSION.SDK_INT >= 27 ? Color.TRANSPARENT : Color.BLACK);
        if (Build.VERSION.SDK_INT >= 27) WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView()).setAppearanceLightNavigationBars(true);
        if (Build.VERSION.SDK_INT >= 29) getWindow().setNavigationBarContrastEnforced(false);

        ildiz = new FrameLayout(this);
        ildiz.setBackgroundColor(getColor(R.color.qogoz));
        tepa = new View(this);
        past = new View(this);
        tepa.setBackgroundColor(Color.WHITE);
        past.setBackgroundColor(Color.WHITE);
        kutish = kutishOynasi();
        ildiz.addView(kutish, toliq());
        ildiz.addView(tepa, new FrameLayout.LayoutParams(-1, 0, Gravity.TOP));
        ildiz.addView(past, new FrameLayout.LayoutParams(-1, 0, Gravity.BOTTOM));
        setContentView(ildiz);
        ViewCompat.setOnApplyWindowInsetsListener(ildiz, (v, x) -> {
            Insets b = x.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            int klaviatura = x.getInsets(WindowInsetsCompat.Type.ime()).bottom;
            chet = new int[]{b.left, b.top, b.right, Math.max(b.bottom, klaviatura)};
            balandlik(tepa, b.top);
            balandlik(past, klaviatura > b.bottom ? 0 : b.bottom);
            chetla(web); chetla(qatlam); chetla(ogoh);
            return WindowInsetsCompat.CONSUMED;
        });

        if (Build.VERSION.SDK_INT >= 33)
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::orqaga);

        new Thread(() -> Fayl.tozala(this)).start();

        if (!WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT) || !WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            ogohlantir(Til.ESKI, Til.ESKI_MATN, Til.YANGILASH, () -> tashqariga(Uri.parse("market://details?id=com.google.android.webview")));
            return;
        }
        if (BuildConfig.DEBUG) WebView.setWebContentsDebuggingEnabled(true);
        skript = asset("ilova.js");
        webYarat();
        String joy = eski == null ? null : eski.getString("joy");      // Android ilovani xotiradan chiqargan bo'lsa, o'sha sahifa
        web.loadUrl(joy != null ? joy : boshManzil(getIntent()));
    }

    private int[] chet = new int[4];

    private static FrameLayout.LayoutParams toliq() { return new FrameLayout.LayoutParams(-1, -1); }

    private static void balandlik(View v, int px) {
        ViewGroup.LayoutParams p = v.getLayoutParams();
        if (p.height != px) { p.height = px; v.setLayoutParams(p); }
    }

    private void chetla(View v) {
        if (v == null) return;
        FrameLayout.LayoutParams p = (FrameLayout.LayoutParams) v.getLayoutParams();
        if (p.leftMargin == chet[0] && p.topMargin == chet[1] && p.rightMargin == chet[2] && p.bottomMargin == chet[3]) return;
        p.setMargins(chet[0], chet[1], chet[2], chet[3]);
        v.setLayoutParams(p);
    }

    /** Havola orqali ochilgan bo'lsa shu sahifa, aks holda bosh sahifa. */
    private static String boshManzil(Intent i) {
        Uri u = i == null ? null : i.getData();
        return u != null && Intent.ACTION_VIEW.equals(i.getAction()) && bizniki(u) ? u.toString() : BuildConfig.SAYT + "/";
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        setIntent(i);
        if (web != null && i.getData() != null && bizniki(i.getData())) { qatlamYop(); web.loadUrl(boshManzil(i)); }
    }

    @Override
    protected void onSaveInstanceState(Bundle b) {
        super.onSaveInstanceState(b);
        String joy = web == null || xato ? null : web.getUrl();
        if (joy != null && bizniki(Uri.parse(joy))) b.putString("joy", joy);
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (web != null) web.evaluateJavascript("localStorage.getItem('oson_lang')", this::tilniSaqla);
    }

    @Override
    protected void onDestroy() {
        tarmoqKutma();
        if (qatlam != null) qatlam.destroy();
        if (web != null) { ildiz.removeView(web); web.destroy(); }
        super.onDestroy();
    }

    private void tilniSaqla(String js) { if (js != null && js.length() > 2) Til.saqla(this, js.replace("\"", "")); }

    private String asset(String nom) {
        try (InputStream i = getAssets().open(nom); ByteArrayOutputStream o = new ByteArrayOutputStream()) {
            byte[] b = new byte[8192];
            for (int n; (n = i.read(b)) > 0; ) o.write(b, 0, n);
            return o.toString("UTF-8");
        } catch (Exception e) { throw new IllegalStateException(e); }
    }

    // ------------------------------------------------------------ sahifa

    private static boolean bizniki(Uri u) {
        return SAYT.getScheme().equals(u.getScheme()) && SAYT.getHost().equalsIgnoreCase(u.getHost()) && SAYT.getPort() == u.getPort();
    }

    private static boolean serverniki(Uri u) { return SERVER.getHost().equalsIgnoreCase(u.getHost()) && SERVER.getPort() == u.getPort(); }

    private WebView webQur() {
        WebView w = new WebView(this);
        w.setBackgroundColor(getColor(R.color.qogoz));
        WebSettings s = w.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setSupportMultipleWindows(true);
        s.setJavaScriptCanOpenWindowsAutomatically(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        s.setBuiltInZoomControls(true);         // matnni kattalashtirib o'qiydiganlar uchun
        s.setDisplayZoomControls(false);
        s.setTextZoom(yozuvKattaligi());
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setUserAgentString(s.getUserAgentString() + " OsonSugurtamIlova/" + BuildConfig.VERSION_NAME);
        w.setWebViewClient(new Mijoz());
        w.setWebChromeClient(new Krom());
        w.setDownloadListener((havola, ua, disp, tur, hajm) -> faylOch(Uri.parse(havola)));
        return w;
    }

    /** Telefonda yozuv kattalashtirilgan bo'lsa saytda ham kattaradi, lekin tugmalar ekrandan chiqib ketmaydigan darajada. */
    private int yozuvKattaligi() { return Math.max(100, Math.min(112, Math.round(getResources().getConfiguration().fontScale * 100))); }

    @Override
    public void onConfigurationChanged(Configuration c) {
        super.onConfigurationChanged(c);
        if (web != null) web.getSettings().setTextZoom(yozuvKattaligi());
        if (qatlam != null) qatlam.getSettings().setTextZoom(yozuvKattaligi());
    }

    private void webYarat() {
        web = webQur();
        WebViewCompat.addWebMessageListener(web, "OsonIlova", MANBA, (v, xabar, manba, asosiy, javob) -> sahifadan(xabar.getData()));
        WebViewCompat.addDocumentStartJavaScript(web, skript, MANBA);
        FrameLayout.LayoutParams p = toliq();
        p.setMargins(chet[0], chet[1], chet[2], chet[3]);
        ildiz.addView(web, 0, p);
    }

    /** Sahifadan keladigan buyruqlar (assets/ilova.js). */
    private void sahifadan(String json) {
        try {
            JSONObject x = new JSONObject(json);
            switch (x.optString("t")) {
                case "ulash":
                    ulash(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, x.optString("matn")));
                    break;
                case "nusxa":
                    getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("", x.optString("matn")));
                    break;
                case "fayl": {
                    Fayl f = Fayl.yoz(this, x.optString("nom"), x.optString("tur"), Base64.decode(x.optString("b64"), Base64.DEFAULT));
                    Uri u = f.uri(this);
                    Intent i = new Intent(Intent.ACTION_SEND).setType(f.tur).putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    i.setClipData(ClipData.newRawUri("", u));
                    ulash(i);
                    break;
                }
            }
        } catch (Exception e) { xabar(Til.FAYL_XATO); }
    }

    private void ulash(Intent i) { startActivity(Intent.createChooser(i, Til.ol(this, Til.ULASHISH)).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)); }

    private final class Mijoz extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            return r.isForMainFrame() && yonalt(r.getUrl(), v == qatlam);
        }

        // Telegram skripti faqat Telegram ichida kerak. Ilovada u kutilmaydi: sahifa tezroq va Telegram ishlamasa ham ochiladi
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if ("telegram.org".equals(u.getHost()) && "/js/telegram-web-app.js".equals(u.getPath()))
                return new WebResourceResponse("text/javascript", "utf-8", new ByteArrayInputStream(new byte[0]));
            return null;
        }

        @Override
        public void onPageStarted(WebView v, String havola, Bitmap b) { if (v == web) xato = false; }

        @Override
        public void onPageCommitVisible(WebView v, String havola) { if (v == web && !xato) korsat(); }

        @Override
        public void onPageFinished(WebView v, String havola) {
            if (v != web || xato) return;
            korsat();
            yiqildi = 0;
            v.evaluateJavascript("localStorage.getItem('oson_lang')", AsosiyOyna.this::tilniSaqla);
        }

        @Override
        public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) { if (r.isForMainFrame()) ochilmadi(v); }

        @Override
        public void onReceivedHttpError(WebView v, WebResourceRequest r, WebResourceResponse e) { if (r.isForMainFrame() && e.getStatusCode() >= 500) ochilmadi(v); }

        // Xotira yetmay brauzer qismi to'xtasa, ilova yopilib ketmaydi: sahifa o'sha joyidan qayta ochiladi
        @Override
        public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            if (v == qatlam) { qatlamYop(); return true; }
            if (v != web) return true;
            String joy = v.getUrl();
            ildiz.removeView(v);
            v.destroy();
            kameraSorov = null;
            kutish.setVisibility(View.VISIBLE);
            webYarat();
            if (++yiqildi > 3) { internetYoq(); return true; }
            web.loadUrl(joy != null && bizniki(Uri.parse(joy)) ? joy : BuildConfig.SAYT + "/");
            return true;
        }
    }

    /** Kutish oynasi faqat sahifaning yangi holati chizilgach olinadi: orqasidan eski yoki xato sahifa ko'rinib qolmaydi. */
    private void korsat() {
        final WebView w = web;
        w.postVisualStateCallback(0, new WebView.VisualStateCallback() {
            @Override
            public void onComplete(long n) { if (w == web) ochiq(); }
        });
        w.postDelayed(() -> { if (w == web) ochiq(); }, 2500);
    }

    private void ochiq() {
        if (xato) return;
        kutish.setVisibility(View.GONE);
        if (ogoh != null) { ildiz.removeView(ogoh); ogoh = null; }
        tarmoqKutma();
    }

    private void ochilmadi(WebView v) {
        if (v == qatlam) { qatlamYop(); xabar(Til.FAYL_XATO); return; }
        if (v == web) internetYoq();
    }

    // ------------------------------------------------------------ havolalar

    /** true — havola boshqa joyda ochildi, sahifaning o'zi joyida qoladi. */
    private boolean yonalt(Uri u, boolean qatlamdan) {
        String s = u.getScheme() == null ? "" : u.getScheme().toLowerCase(java.util.Locale.ROOT);
        if (s.equals("about") || s.equals("blob") || s.equals("data")) return false;
        if (bizniki(u)) {
            if (!qatlamdan) return false;
            String p = u.getPath();
            if (p == null || p.isEmpty() || p.equals("/") || p.equals("/index.html")) {   // "Bosh sahifa" yoki saytning bir bo'limi (./#/hisob-ochirish)
                qatlamYop();
                if (u.getFragment() != null && u.getFragment().startsWith("/") && web != null) web.loadUrl(u.toString());
                return true;
            }
            return false;
        }
        if (s.equals("http") || s.equals("https")) {
            String p = u.getPath() == null ? "" : u.getPath().toLowerCase(java.util.Locale.ROOT);
            if (serverniki(u) && p.startsWith("/uploads/") || p.endsWith(".pdf")) faylOch(u);
            else if ("t.me".equalsIgnoreCase(u.getHost()) || "telegram.me".equalsIgnoreCase(u.getHost())) telegram(u);
            else tashqariga(u);
        } else if (s.equals("tel")) ochib(new Intent(Intent.ACTION_DIAL, u));
        else if (s.equals("mailto") || s.equals("sms") || s.equals("geo") || s.equals("tg")) ochib(new Intent(Intent.ACTION_VIEW, u));
        return true;
    }

    /** target="_blank" havola: shu saytniki ustiga ochiladi (to'ldirilayotgan ariza saqlanadi), qolgani tashqarida. */
    private void yangiOyna(Uri u) {
        if (!bizniki(u)) { yonalt(u, false); return; }
        String p = u.getPath();
        if (p == null || p.isEmpty() || p.equals("/")) { web.loadUrl(u.toString()); return; }
        qatlamYop();
        qatlam = webQur();
        FrameLayout.LayoutParams j = toliq();
        j.setMargins(chet[0], chet[1], chet[2], chet[3]);
        ildiz.addView(qatlam, ildiz.indexOfChild(web) + 1, j);
        qatlam.loadUrl(u.toString());
    }

    private void qatlamYop() {
        if (qatlam == null) return;
        WebView q = qatlam;
        qatlam = null;
        ildiz.removeView(q);
        q.post(q::destroy);
    }

    /** Payme, Click, Paynet, xarita: telefonda ilovasi bo'lsa o'sha, bo'lmasa brauzer oynasi ochiladi. "Orqaga" bosilsa shu yerga qaytadi. */
    private void tashqariga(Uri u) {
        Intent i = new Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE);
        Bundle b = new Bundle();
        b.putBinder("android.support.customtabs.extra.SESSION", null);      // Chrome'ning ilova ichidagi oynasi
        b.putInt("android.support.customtabs.extra.TOOLBAR_COLOR", Color.WHITE);
        b.putInt("android.support.customtabs.extra.TITLE_VISIBILITY", 1);
        ochib(i.putExtras(b));
    }

    private void telegram(Uri u) {
        if (Build.VERSION.SDK_INT >= 30) try {
            startActivity(new Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE)
                    .addFlags(Intent.FLAG_ACTIVITY_REQUIRE_NON_BROWSER | Intent.FLAG_ACTIVITY_REQUIRE_DEFAULT));
            return;
        } catch (ActivityNotFoundException e) { /* t.me havolasi Telegram'ga biriktirilmagan, pastdagi yo'l */ }
        String nom = u.getPathSegments().size() == 1 ? u.getPathSegments().get(0) : "";
        if (nom.matches("[A-Za-z][A-Za-z0-9_]{3,31}")) {
            Uri.Builder t = Uri.parse("tg://resolve").buildUpon().appendQueryParameter("domain", nom);
            for (String k : u.getQueryParameterNames()) t.appendQueryParameter(k, u.getQueryParameter(k));
            try { startActivity(new Intent(Intent.ACTION_VIEW, t.build())); return; } catch (ActivityNotFoundException e) { /* Telegram yo'q */ }
        }
        tashqariga(u);
    }

    private void ochib(Intent i) {
        try { startActivity(i); } catch (ActivityNotFoundException | SecurityException e) { xabar(Til.ILOVA_YOQ); }
    }

    /** Polis PDF yoki chek: yuklab olinadi va telefondagi PDF/rasm ilovasida ochiladi. */
    private void faylOch(Uri u) {
        if (!"http".equals(u.getScheme()) && !"https".equals(u.getScheme())) return;
        xabar(Til.FAYL_OCHILMOQDA);
        new Thread(() -> {
            Fayl f;
            try { f = Fayl.yukla(this, u.toString()); } catch (Exception e) { f = null; }
            final Fayl tayyor = f;
            runOnUiThread(() -> {
                if (isFinishing() || isDestroyed()) return;
                if (tayyor == null) { xabar(Til.FAYL_XATO); return; }
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW).setDataAndType(tayyor.uri(this), tayyor.tur).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
                } catch (ActivityNotFoundException e) { tashqariga(u); }        // PDF ilovasi yo'q: brauzer ochadi
            });
        }).start();
    }

    // ------------------------------------------------------------ kamera, galereya, joylashuv

    private final class Krom extends WebChromeClient {
        @Override
        public boolean onCreateWindow(WebView v, boolean dialog, boolean bosildi, Message m) {
            final WebView vaqtincha = new WebView(AsosiyOyna.this);
            final boolean[] bitdi = {false};
            final ValueCallback<Uri> ol = u -> {
                if (bitdi[0] || "about".equals(u.getScheme())) return;
                bitdi[0] = true;
                vaqtincha.stopLoading();
                yangiOyna(u);
                vaqtincha.post(vaqtincha::destroy);
            };
            vaqtincha.setWebViewClient(new WebViewClient() {
                @Override
                public boolean shouldOverrideUrlLoading(WebView w, WebResourceRequest r) { ol.onReceiveValue(r.getUrl()); return true; }

                @Override
                public void onPageStarted(WebView w, String havola, Bitmap b) { if (havola != null) ol.onReceiveValue(Uri.parse(havola)); }
            });
            vaqtincha.setWebChromeClient(new WebChromeClient() {
                @Override
                public void onCloseWindow(WebView w) { if (!bitdi[0]) { bitdi[0] = true; w.post(w::destroy); } }
            });
            vaqtincha.setDownloadListener((havola, ua, disp, tur, hajm) -> ol.onReceiveValue(Uri.parse(havola)));
            ((WebView.WebViewTransport) m.obj).setWebView(vaqtincha);
            m.sendToTarget();
            return true;
        }

        @Override
        public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
            faylBer(null);
            faylKutgan = cb;
            kameraRasm = null;
            if (p.isCaptureEnabled() && bor(Manifest.permission.CAMERA)) try {
                kameraRasm = FileProvider.getUriForFile(AsosiyOyna.this, getPackageName() + ".fayl", new File(Fayl.papka(AsosiyOyna.this), "kamera-" + System.currentTimeMillis() + ".jpg"));
                Intent k = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, kameraRasm)
                        .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
                k.setClipData(ClipData.newRawUri("", kameraRasm));
                startActivityForResult(k, S_FAYL);
                return true;
            } catch (ActivityNotFoundException | SecurityException e) { kameraRasm = null; }
            String[] tur = p.getAcceptTypes();
            Intent g = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType(tur != null && tur.length == 1 && tur[0].contains("/") ? tur[0] : "*/*")
                    .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
            try { startActivityForResult(g, S_FAYL); } catch (ActivityNotFoundException e) { faylBer(null); xabar(Til.ILOVA_YOQ); }
            return true;
        }

        @Override
        public void onPermissionRequest(PermissionRequest r) {
            boolean kamera = false;
            for (String x : r.getResources()) kamera |= PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(x);
            if (!kamera || !manbaBizniki(r.getOrigin())) { r.deny(); return; }
            if (bor(Manifest.permission.CAMERA)) { r.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE}); return; }
            if (kameraSorov != null) kameraSorov.deny();
            kameraSorov = r;
            requestPermissions(new String[]{Manifest.permission.CAMERA}, R_KAMERA);
        }

        @Override
        public void onPermissionRequestCanceled(PermissionRequest r) { if (r == kameraSorov) kameraSorov = null; }

        @Override
        public void onGeolocationPermissionsShowPrompt(String manba, GeolocationPermissions.Callback cb) {
            if (!manbaBizniki(Uri.parse(manba))) { cb.invoke(manba, false, false); return; }
            if (bor(Manifest.permission.ACCESS_COARSE_LOCATION)) { cb.invoke(manba, true, false); return; }
            joySorov = cb;
            joyManba = manba;
            requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, R_JOY);
        }

        @Override
        public void onGeolocationPermissionsHidePrompt() { joySorov = null; }

        // Video hali boshlanmaganda chiqadigan kulrang belgi kerak emas
        @Override
        public Bitmap getDefaultVideoPoster() { return Bitmap.createBitmap(1, 1, Bitmap.Config.ARGB_8888); }
    }

    private static boolean manbaBizniki(Uri u) { return bizniki(u); }

    private boolean bor(String ruxsat) { return checkSelfPermission(ruxsat) == PackageManager.PERMISSION_GRANTED; }

    @Override
    public void onRequestPermissionsResult(int kod, String[] nima, int[] javob) {
        boolean ha = false;
        for (int j : javob) ha |= j == PackageManager.PERMISSION_GRANTED;
        if (kod == R_KAMERA && kameraSorov != null) {
            PermissionRequest r = kameraSorov;
            kameraSorov = null;
            if (ha) r.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE}); else r.deny();
            if (!ha && javob.length > 0 && !shouldShowRequestPermissionRationale(Manifest.permission.CAMERA)) sozlamaTaklif(Til.KAMERA_RUXSAT);
        } else if (kod == R_JOY && joySorov != null) {
            joySorov.invoke(joyManba, ha, false);
            joySorov = null;
            if (!ha && javob.length > 0 && !shouldShowRequestPermissionRationale(Manifest.permission.ACCESS_COARSE_LOCATION)) sozlamaTaklif(Til.JOY_RUXSAT);
        }
    }

    /** Ruxsat butunlay yopilgan: Android boshqa so'ramaydi, faqat sozlamadan ochiladi. */
    private void sozlamaTaklif(int matn) {
        new AlertDialog.Builder(this).setMessage(Til.ol(this, matn))
                .setNegativeButton(Til.ol(this, Til.BEKOR), null)
                .setPositiveButton(Til.ol(this, Til.SOZLAMA), (d, w) -> ochib(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getPackageName(), null))))
                .show();
    }

    @Override
    protected void onActivityResult(int kod, int natija, Intent i) {
        if (kod != S_FAYL) return;
        if (natija != RESULT_OK) faylBer(null);
        else if (kameraRasm != null) faylBer(new Uri[]{kameraRasm});
        else if (i != null && i.getClipData() != null && i.getClipData().getItemCount() > 0) {
            Uri[] u = new Uri[i.getClipData().getItemCount()];
            for (int n = 0; n < u.length; n++) u[n] = i.getClipData().getItemAt(n).getUri();
            faylBer(u);
        } else faylBer(i != null && i.getData() != null ? new Uri[]{i.getData()} : null);
    }

    private void faylBer(Uri[] u) {
        if (faylKutgan != null) faylKutgan.onReceiveValue(u);
        faylKutgan = null;
    }

    // ------------------------------------------------------------ "Orqaga"

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() { orqaga(); }

    private void orqaga() {
        if (qatlam != null) { if (qatlam.canGoBack()) qatlam.goBack(); else qatlamYop(); return; }
        if (web == null || ogoh != null) { moveTaskToBack(true); return; }
        web.evaluateJavascript("window.__osonOrqaga?__osonOrqaga():''", r -> {
            if ("\"ok\"".equals(r)) return;
            if (!"\"chiq\"".equals(r) && web != null && web.canGoBack()) web.goBack(); else moveTaskToBack(true);
        });
    }

    // ------------------------------------------------------------ internet yo'q va boshqa xabarlar

    private void internetYoq() {
        xato = true;
        ogohlantir(Til.INTERNET_YOQ, Til.INTERNET_MATN, Til.QAYTA, this::qayta);
        if (tarmoq != null) return;
        tarmoq = new ConnectivityManager.NetworkCallback() {
            @Override
            public void onAvailable(Network n) { runOnUiThread(() -> { if (xato) ildiz.postDelayed(() -> { if (xato) qayta(); }, 800); }); }
        };
        getSystemService(ConnectivityManager.class).registerDefaultNetworkCallback(tarmoq);
    }

    private void qayta() {
        if (web == null) return;
        xato = false; // eski WebView'da sahifa chizilgani haqidagi xabar "ochilish boshlandi"dan oldin keladi
        kutish.setVisibility(View.VISIBLE);
        if (ogoh != null) { ildiz.removeView(ogoh); ogoh = null; }
        String joy = web.getUrl();
        if (joy != null && bizniki(Uri.parse(joy))) web.reload(); else web.loadUrl(boshManzil(getIntent()));
    }

    private void tarmoqKutma() {
        if (tarmoq == null) return;
        getSystemService(ConnectivityManager.class).unregisterNetworkCallback(tarmoq);
        tarmoq = null;
    }

    private void xabar(int qaysi) { Toast.makeText(this, Til.ol(this, qaysi), Toast.LENGTH_LONG).show(); }

    private int dp(float x) { return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, x, getResources().getDisplayMetrics())); }

    private View kutishOynasi() {
        FrameLayout f = new FrameLayout(this);
        f.setBackgroundColor(getColor(R.color.qogoz));
        f.setClickable(true);
        ImageView l = new ImageView(this);
        l.setImageResource(R.drawable.logo);
        f.addView(l, new FrameLayout.LayoutParams(dp(112), dp(112), Gravity.CENTER));
        ProgressBar p = new ProgressBar(this);
        FrameLayout.LayoutParams j = new FrameLayout.LayoutParams(dp(34), dp(34), Gravity.CENTER);
        j.topMargin = dp(110);
        f.addView(p, j);
        return f;
    }

    private void ogohlantir(int sarlavha, int matn, int tugma, Runnable bosilsa) {
        if (ogoh != null) ildiz.removeView(ogoh);
        LinearLayout q = new LinearLayout(this);
        q.setOrientation(LinearLayout.VERTICAL);
        q.setGravity(Gravity.CENTER);
        q.setBackgroundColor(getColor(R.color.qogoz));
        q.setPadding(dp(28), dp(28), dp(28), dp(28));
        q.setClickable(true);
        ImageView l = new ImageView(this);
        l.setImageResource(R.drawable.logo);
        q.addView(l, new LinearLayout.LayoutParams(dp(88), dp(88)));
        q.addView(yozuv(Til.ol(this, sarlavha), 21, 0xFF0E1A16, true, 22));
        q.addView(yozuv(Til.ol(this, matn), 16, 0xFF38524A, false, 8));
        Button b = new Button(this);
        b.setText(Til.ol(this, tugma));
        b.setAllCaps(false);
        b.setTextSize(17);
        b.setTypeface(Typeface.DEFAULT_BOLD);
        b.setTextColor(Color.WHITE);
        b.setStateListAnimator(null);
        GradientDrawable fon = new GradientDrawable();
        fon.setColor(getColor(R.color.yashil));
        fon.setCornerRadius(dp(14));
        b.setBackground(fon);
        b.setOnClickListener(v -> bosilsa.run());
        LinearLayout.LayoutParams j = new LinearLayout.LayoutParams(-1, dp(54));
        j.topMargin = dp(26);
        q.addView(b, j);
        FrameLayout.LayoutParams p = toliq();
        p.setMargins(chet[0], chet[1], chet[2], chet[3]);
        ildiz.addView(q, p);
        ogoh = q;
        kutish.setVisibility(View.GONE);
    }

    private TextView yozuv(String matn, int sp, int rang, boolean qalin, int tepadan) {
        TextView t = new TextView(this);
        t.setText(matn);
        t.setTextSize(sp);
        t.setTextColor(rang);
        t.setGravity(Gravity.CENTER);
        if (qalin) t.setTypeface(Typeface.DEFAULT_BOLD);
        LinearLayout.LayoutParams j = new LinearLayout.LayoutParams(-2, -2);
        j.topMargin = dp(tepadan);
        t.setLayoutParams(j);
        return t;
    }
}
