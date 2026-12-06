package io.github.parthenon2boop.gordulo;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.GeolocationPermissions;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/**
 * A Gördülünk weboldalát nyitja meg teljes képernyőn.
 * Az oldal saját címein belül marad; minden más link (pl. OpenStreetMap) a böngészőben nyílik.
 * Kezeli a helymeghatározást (Hol vagyok? gomb) és a fotófeltöltést.
 */
public class MainActivity extends Activity {
    static final String START = "https://gordulunk.hu/";
    static final String REGI_HOST = "parthenon2-boop.github.io";
    static final String REGI_UTVONAL = "/gordulo";
    static final int KEP = 1, HELY = 2;

    private WebView web;
    private ValueCallback<Uri[]> fajlValasz;
    private String helyOrigin;
    private GeolocationPermissions.Callback helyValasz;

    @Override
    protected void onCreate(Bundle allapot) {
        super.onCreate(allapot);
        web = new WebView(this);
        boolean sotet = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        web.setBackgroundColor(sotet ? Color.rgb(18, 22, 26) : Color.WHITE);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setGeolocationEnabled(true);
        s.setSupportMultipleWindows(false);
        s.setUserAgentString(s.getUserAgentString() + " GorduloApp/1");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                String h = u.getHost() == null ? "" : u.getHost();
                if (h.equals("gordulunk.hu") || h.equals("www.gordulunk.hu")) return false;
                // a régi cím ide irányít át
                if (h.equals(REGI_HOST) && u.getPath() != null && u.getPath().startsWith(REGI_UTVONAL)) return false;
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, u));
                } catch (ActivityNotFoundException e) { /* nincs mivel megnyitni */ }
                return true;
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback cb) {
                if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED) {
                    cb.invoke(origin, true, false);
                } else {
                    helyOrigin = origin;
                    helyValasz = cb;
                    requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, HELY);
                }
            }

            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (fajlValasz != null) fajlValasz.onReceiveValue(null);
                fajlValasz = cb;
                try {
                    startActivityForResult(p.createIntent(), KEP);
                } catch (ActivityNotFoundException e) {
                    fajlValasz = null;
                    return false;
                }
                return true;
            }
        });

        String cel = sajatCim(getIntent());
        if (cel != null) web.loadUrl(cel);
        else if (allapot != null) web.restoreState(allapot);
        else web.loadUrl(START);
    }

    // gyorsindító (ikon hosszú nyomása): a gordulunk.hu egy címe, pl. ?m=gyors
    static String sajatCim(Intent i) {
        Uri u = i == null ? null : i.getData();
        if (u == null || !"https".equals(u.getScheme())) return null;
        String h = u.getHost() == null ? "" : u.getHost();
        return h.equals("gordulunk.hu") || h.equals("www.gordulunk.hu") ? u.toString() : null;
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        String cel = sajatCim(i);
        if (cel != null && web != null) web.loadUrl(cel);
    }

    @Override
    protected void onActivityResult(int keres, int eredmeny, Intent adat) {
        if (keres == KEP && fajlValasz != null) {
            fajlValasz.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(eredmeny, adat));
            fajlValasz = null;
        } else {
            super.onActivityResult(keres, eredmeny, adat);
        }
    }

    @Override
    public void onRequestPermissionsResult(int keres, String[] engedelyek, int[] valasz) {
        if (keres == HELY && helyValasz != null) {
            boolean ok = false;
            for (int v : valasz) if (v == PackageManager.PERMISSION_GRANTED) ok = true;
            helyValasz.invoke(helyOrigin, ok, false);
            helyValasz = null;
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle ki) {
        super.onSaveInstanceState(ki);
        web.saveState(ki);
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }
}
