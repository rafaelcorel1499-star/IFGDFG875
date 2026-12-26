package com.llanteriarapd.app;

import android.Manifest;
import android.app.Activity;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebView;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.NetworkInterface;
import java.net.Socket;
import java.util.Collections;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

public class MainActivity extends Activity {
    private WebView web;
    private ValueCallback<Uri[]> picker;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        web.setBackgroundColor(0xFF000000);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setTextZoom(100);
        web.addJavascriptInterface(new Bridge(), "Android");
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (picker != null) picker.onReceiveValue(null);
                picker = cb;
                try {
                    startActivityForResult(p.createIntent(), 1);
                } catch (Exception e) {
                    picker = null;
                    return false;
                }
                return true;
            }
        });
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
        if (Build.VERSION.SDK_INT >= 23 && Build.VERSION.SDK_INT < 29
                && checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.WRITE_EXTERNAL_STORAGE}, 2);
        }
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        if (req == 1 && picker != null) {
            picker.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(res, data));
            picker = null;
        }
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("back()", new ValueCallback<String>() {
            public void onReceiveValue(String handled) {
                if (!"true".equals(handled)) finish();
            }
        });
    }

    private void js(final String code) {
        runOnUiThread(new Runnable() {
            public void run() { web.evaluateJavascript(code, null); }
        });
    }

    private String localPrefix() throws Exception {
        String fallback = null;
        for (NetworkInterface ni : Collections.list(NetworkInterface.getNetworkInterfaces())) {
            if (!ni.isUp() || ni.isLoopback()) continue;
            for (InetAddress a : Collections.list(ni.getInetAddresses())) {
                if (a instanceof Inet4Address && a.isSiteLocalAddress()) {
                    String ip = a.getHostAddress();
                    String prefix = ip.substring(0, ip.lastIndexOf('.') + 1);
                    if (ni.getName().startsWith("wlan") || ni.getName().startsWith("eth")) return prefix;
                    fallback = prefix;
                }
            }
        }
        return fallback;
    }

    class Bridge {
        @JavascriptInterface
        public String load() {
            return getSharedPreferences("rapd", MODE_PRIVATE).getString("db", "");
        }

        @JavascriptInterface
        public void save(String json) {
            getSharedPreferences("rapd", MODE_PRIVATE).edit().putString("db", json).apply();
        }

        /** Guarda el Excel en Descargas. Devuelve "" si todo salió bien. */
        @JavascriptInterface
        public String saveExcel(String name, String base64) {
            try {
                byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentValues cv = new ContentValues();
                    cv.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
                    cv.put(MediaStore.MediaColumns.MIME_TYPE, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
                    cv.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                    Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
                    OutputStream out = getContentResolver().openOutputStream(uri);
                    try { out.write(bytes); } finally { out.close(); }
                } else {
                    File dir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
                    dir.mkdirs();
                    FileOutputStream out = new FileOutputStream(new File(dir, name));
                    try { out.write(bytes); } finally { out.close(); }
                }
                return "";
            } catch (Exception e) {
                return "No se pudo guardar: " + e.getMessage();
            }
        }

        /** Busca impresoras con el puerto 9100 abierto en la red local. */
        @JavascriptInterface
        public void scanPrinters() {
            new Thread(new Runnable() {
                public void run() {
                    final StringBuffer found = new StringBuffer();
                    try {
                        final String prefix = localPrefix();
                        if (prefix != null) {
                            ExecutorService pool = Executors.newFixedThreadPool(40);
                            for (int i = 1; i < 255; i++) {
                                final String ip = prefix + i;
                                pool.execute(new Runnable() {
                                    public void run() {
                                        try {
                                            Socket s = new Socket();
                                            try {
                                                s.connect(new InetSocketAddress(ip, 9100), 500);
                                                found.append(ip).append(',');
                                            } finally { s.close(); }
                                        } catch (Exception ignored) { }
                                    }
                                });
                            }
                            pool.shutdown();
                            pool.awaitTermination(20, TimeUnit.SECONDS);
                        }
                    } catch (Exception ignored) { }
                    js("onPrinters('" + found + "')");
                }
            }).start();
        }

        @JavascriptInterface
        public void print(final String ip, final String base64) {
            new Thread(new Runnable() {
                public void run() {
                    try {
                        Socket s = new Socket();
                        try {
                            s.connect(new InetSocketAddress(ip, 9100), 3000);
                            OutputStream out = s.getOutputStream();
                            out.write(Base64.decode(base64, Base64.DEFAULT));
                            out.flush();
                        } finally { s.close(); }
                        js("onPrint(true)");
                    } catch (Exception e) {
                        js("onPrint(false)");
                    }
                }
            }).start();
        }
    }
}
