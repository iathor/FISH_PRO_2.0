package ru.klevpro.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.DownloadManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import java.io.ByteArrayOutputStream;
import android.location.GnssStatus;
import android.location.Location;
import android.location.LocationListener;
import android.hardware.GeomagneticField;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.location.LocationManager;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.os.SystemClock;
import android.speech.tts.UtteranceProgressListener;
import android.view.Surface;
import android.media.RingtoneManager;
import android.media.ToneGenerator;
import android.os.Looper;
import android.os.PowerManager;
import android.speech.tts.TextToSpeech;
import java.util.Locale;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import android.view.Window;
import android.webkit.DownloadListener;
import android.webkit.GeolocationPermissions;
import android.webkit.PermissionRequest;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;

public class MainActivity extends Activity {
    private static final int REQ_PERMISSIONS = 1001;
    private static final int REQ_FILE_CHOOSER = 1002;
    private static final int REQ_CAMERA_CAPTURE = 1003;
    private static final int REQ_CAMERA_PERM = 1004;
    private static final int REQ_WEB_GEO_PERM = 1005;
    private static final int REQ_WEB_CAM_PERM = 1006;
    private static final int REQ_BG_LOCATION_ONLY = 5101;
    private static final int REQ_FG_BEFORE_BG_LOCATION = 5102;
    private static final String VIRTUAL_HOST = WebViewSecurityClient.VIRTUAL_HOST;
    private static final String VIRTUAL_ORIGIN = WebViewSecurityClient.VIRTUAL_ORIGIN;
    private static final int MAX_VAULT_VALUE_CHARS = 15 * 1024 * 1024;
    private static final int MAX_DOWNLOAD_FILE_BYTES = 15 * 1024 * 1024;
    private static final int MAX_TTS_TEXT_LENGTH = 1000;
    private static final String CHANNEL_ALERTS = "klev_pro_alerts";
    private static final String CHANNEL_FILES = "klev_pro_files";
    private static final String CHANNEL_NAV = "klev_pro_nav";
    private static final int NAV_ONGOING_NOTIF_ID = 1999;
    private static final String PERM_POST_NOTIFICATIONS = "android.permission.POST_NOTIFICATIONS";
    private static final String PERM_READ_MEDIA_IMAGES = "android.permission.READ_MEDIA_IMAGES";
    private static final AtomicInteger NOTIF_ID_SEQ = new AtomicInteger(2000);

    private WebView webView;
    private volatile String currentWebViewUrl = VIRTUAL_ORIGIN + "/assets/www/index.html";
    private ValueCallback<Uri[]> fileUploadCallback;
    private volatile int gnssSatellitesUsedCount = 0;
    private volatile int gnssSatellitesVisibleCount = 0;
    private volatile float lastGpsAccuracyMeters = 0f;
    private volatile boolean isAppInForeground = true;
    private volatile boolean isBgRouteTrackingActive = false;
    private volatile boolean bgVoiceGuidanceEnabled = true;
    private TextToSpeech ttsEngine;
    private volatile boolean ttsReady = false;
    private volatile String pendingTtsPhrase = null;
    private PowerManager.WakeLock bgRouteWakeLock;
    private LocationManager nativeLocationManager;
    private LocationListener nativeLocationListener;
    private GnssStatus.Callback gnssStatusCallback;
    private volatile long gpsLastFixElapsedMs = 0L;

    private SensorManager compassSm;
    private Sensor compassRv;
    private Sensor compassAccel;
    private Sensor compassMag;
    private final float[] cAccelVals = new float[3];
    private final float[] cMagVals = new float[3];
    private boolean hasAccelSample = false;
    private boolean hasMagSample = false;
    private boolean compassWanted = false;
    private boolean compassRegistered = false;
    private volatile float latestCompassHeadingDeg = -1f;
    private volatile float magDeclinationDeg = 0f;
    private long lastCompassPushMs = 0L;
    private long lastDeclinationMs = 0L;
    private float smoothHeadingSin = 0f;
    private float smoothHeadingCos = 1f;
    private boolean hasSmoothHeading = false;
    private float lastPushedHeadingDeg = -999f;
    private final float[] cRot = new float[9];
    private final float[] cRemap = new float[9];
    private final float[] cOri = new float[3];
    private AudioFocusRequest navAudioFocusRequest;
    private volatile boolean russianTtsAvailable = true;

    private static boolean isDomainOrSubdomain(String host, String domain) {
        return WebViewSecurityClient.isDomainOrSubdomain(host, domain);
    }

    private static boolean isAllowedTileProxyHost(String host) {
        return WebViewSecurityClient.isAllowedTileProxyHost(host);
    }

    private static boolean isTrustedExternalHost(String host) {
        return WebViewSecurityClient.isTrustedExternalHost(host);
    }

    private static boolean isTrustedWebOrigin(Uri uri) {
        return WebViewSecurityClient.isTrustedWebOrigin(uri);
    }

    private static boolean isTrustedWebOriginStr(String origin) {
        return WebViewSecurityClient.isTrustedWebOriginStr(origin);
    }

    private static boolean isTrustedApkUpdateUri(Uri uri) {
        return WebViewSecurityClient.isTrustedApkUpdateUri(uri);
    }

    private boolean isBridgeCallerTrusted() {
        try {
            String u = currentWebViewUrl;
            if (Looper.myLooper() == Looper.getMainLooper() && webView != null) {
                String liveUrl = webView.getUrl();
                if (liveUrl != null && !liveUrl.isEmpty()) {
                    u = liveUrl;
                    currentWebViewUrl = liveUrl;
                }
            }
            if (u == null || u.isEmpty()) return false;
            Uri parsed = Uri.parse(u);
            return "https".equalsIgnoreCase(parsed.getScheme())
                && VIRTUAL_HOST.equalsIgnoreCase(parsed.getHost());
        } catch (Exception e) {
            return false;
        }
    }

    private final SensorEventListener compassListener = new SensorEventListener() {
        @Override public void onAccuracyChanged(Sensor s, int a) {}
        @Override public void onSensorChanged(SensorEvent e) {
            try {
                int sType = e.sensor != null ? e.sensor.getType() : 0;
                if (sType == Sensor.TYPE_ACCELEROMETER) {
                    final float alpha = hasAccelSample ? 0.15f : 1.0f;
                    for (int i = 0; i < 3 && i < e.values.length; i++) {
                        cAccelVals[i] = cAccelVals[i] + alpha * (e.values[i] - cAccelVals[i]);
                    }
                    hasAccelSample = true;
                    if (!hasMagSample) return;
                    if (!SensorManager.getRotationMatrix(cRot, null, cAccelVals, cMagVals)) return;
                } else if (sType == Sensor.TYPE_MAGNETIC_FIELD) {
                    final float alpha = hasMagSample ? 0.15f : 1.0f;
                    for (int i = 0; i < 3 && i < e.values.length; i++) {
                        cMagVals[i] = cMagVals[i] + alpha * (e.values[i] - cMagVals[i]);
                    }
                    hasMagSample = true;
                    if (!hasAccelSample) return;
                    if (!SensorManager.getRotationMatrix(cRot, null, cAccelVals, cMagVals)) return;
                } else {
                    SensorManager.getRotationMatrixFromVector(cRot, e.values);
                }

                int rot = Surface.ROTATION_0;
                try { rot = getWindowManager().getDefaultDisplay().getRotation(); } catch (Exception ignored) {}
                int ax, ay;
                switch (rot) {
                    case Surface.ROTATION_90:  ax = SensorManager.AXIS_Y;       ay = SensorManager.AXIS_MINUS_X; break;
                    case Surface.ROTATION_180: ax = SensorManager.AXIS_MINUS_X; ay = SensorManager.AXIS_MINUS_Y; break;
                    case Surface.ROTATION_270: ax = SensorManager.AXIS_MINUS_Y; ay = SensorManager.AXIS_X;       break;
                    default:                   ax = SensorManager.AXIS_X;       ay = SensorManager.AXIS_Y;       break;
                }
                SensorManager.remapCoordinateSystem(cRot, ax, ay, cRemap);

                float flatWeight = Math.max(0f, Math.min(1f, (Math.abs(cRemap[8]) - 0.25f) / 0.55f));
                float eastY = cRemap[1];
                float northY = cRemap[4];
                float eastZ = -cRemap[2];
                float northZ = -cRemap[5];
                float eastMix = eastY * flatWeight + eastZ * (1f - flatWeight);
                float northMix = northY * flatWeight + northZ * (1f - flatWeight);
                if (Math.hypot(eastMix, northMix) < 1e-4f) return;

                float headingMag = (float) Math.toDegrees(Math.atan2(eastMix, northMix));
                long now = SystemClock.uptimeMillis();
                if (now - lastDeclinationMs > 60000L) { lastDeclinationMs = now; refreshMagDeclination(); }
                float rawH = (headingMag + magDeclinationDeg + 720f) % 360f;

                double rad = Math.toRadians(rawH);
                if (!hasSmoothHeading) {
                    smoothHeadingSin = (float) Math.sin(rad);
                    smoothHeadingCos = (float) Math.cos(rad);
                    hasSmoothHeading = true;
                } else {
                    final float k = 0.18f;
                    smoothHeadingSin += k * ((float) Math.sin(rad) - smoothHeadingSin);
                    smoothHeadingCos += k * ((float) Math.cos(rad) - smoothHeadingCos);
                }
                float h = (float) ((Math.toDegrees(Math.atan2(smoothHeadingSin, smoothHeadingCos)) + 360.0) % 360.0);
                latestCompassHeadingDeg = h;

                float diff = Math.abs((((h - lastPushedHeadingDeg) % 360f) + 540f) % 360f - 180f);
                if (now - lastCompassPushMs >= 80L && (lastPushedHeadingDeg < 0f || diff >= 1.2f)) {
                    lastCompassPushMs = now;
                    lastPushedHeadingDeg = h;
                    final float hh = h;
                    if (webView != null) {
                        webView.post(new Runnable() {
                            @Override public void run() {
                                try {
                                    webView.evaluateJavascript(
                                        "window.__KLEV_ON_NATIVE_COMPASS__&&window.__KLEV_ON_NATIVE_COMPASS__(" + hh + ")", null);
                                } catch (Exception ignored) {}
                            }
                        });
                    }
                }
            } catch (Exception ignored) {}
        }
    };

    private void refreshMagDeclination() {
        try {
            if (nativeLocationManager == null) return;
            Location l = nativeLocationManager.getLastKnownLocation(LocationManager.GPS_PROVIDER);
            if (l == null) l = nativeLocationManager.getLastKnownLocation(LocationManager.NETWORK_PROVIDER);
            if (l != null) {
                magDeclinationDeg = new GeomagneticField(
                    (float) l.getLatitude(), (float) l.getLongitude(), (float) l.getAltitude(),
                    System.currentTimeMillis()).getDeclination();
            }
        } catch (Exception ignored) {}
    }

    private void startCompassSensor() {
        try {
            if (compassRegistered) return;
            if (compassSm == null) compassSm = (SensorManager) getSystemService(Context.SENSOR_SERVICE);
            if (compassSm == null) return;
            if (compassRv == null) compassRv = compassSm.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR);
            if (compassRv == null) compassRv = compassSm.getDefaultSensor(Sensor.TYPE_GEOMAGNETIC_ROTATION_VECTOR);
            if (compassRv != null) {
                compassRegistered = compassSm.registerListener(compassListener, compassRv, SensorManager.SENSOR_DELAY_GAME);
            } else {
                if (compassAccel == null) compassAccel = compassSm.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
                if (compassMag == null) compassMag = compassSm.getDefaultSensor(Sensor.TYPE_MAGNETIC_FIELD);
                if (compassAccel != null && compassMag != null) {
                    boolean okA = compassSm.registerListener(compassListener, compassAccel, SensorManager.SENSOR_DELAY_GAME);
                    boolean okM = compassSm.registerListener(compassListener, compassMag, SensorManager.SENSOR_DELAY_GAME);
                    compassRegistered = okA && okM;
                }
            }
        } catch (Exception ignored) {}
    }

    private void stopCompassSensor() {
        try {
            if (compassSm != null && compassRegistered) compassSm.unregisterListener(compassListener);
        } catch (Exception ignored) {}
        compassRegistered = false;
    }

    private boolean pendingCameraLaunchAfterPerm = false;
    private String pendingGeoOrigin = null;
    private GeolocationPermissions.Callback pendingGeoCallback = null;
    private PermissionRequest pendingWebPermRequest = null;
    private Uri pendingCameraPhotoUri = null;
    private volatile String pendingNotifActionJson = null;
    private long lastRootBackPressMs = 0L;
    private OnBackInvokedCallback backInvokedCallback;
    private AppDataVault appDataVault;

    private AppDataVault getAppDataVault() {
        if (appDataVault == null) {
            appDataVault = new AppDataVault(this);
        }
        return appDataVault;
    }

    public class NativeBridge {
        private final Context ctx;

        public NativeBridge(Context ctx) {
            this.ctx = ctx.getApplicationContext();
        }

        @JavascriptInterface
        public boolean hasCameraAndPhotoPermissions() {
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    boolean camOk = checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED;
                    boolean mediaOk = true;
                    if (Build.VERSION.SDK_INT >= 33) {
                        mediaOk = checkSelfPermission(PERM_READ_MEDIA_IMAGES) == PackageManager.PERMISSION_GRANTED;
                    } else {
                        mediaOk = checkSelfPermission(Manifest.permission.READ_EXTERNAL_STORAGE) == PackageManager.PERMISSION_GRANTED;
                    }
                    return camOk && mediaOk;
                }
                return true;
            } catch (Exception e) {
                return false;
            }
        }

        @JavascriptInterface
        public void openNativeCamera() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                        if (checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
                            pendingCameraLaunchAfterPerm = true;
                            requestPermissions(new String[]{Manifest.permission.CAMERA}, REQ_CAMERA_PERM);
                            return;
                        }
                    }
                    launchNativeCameraIntent();
                }
            });
        }

        @JavascriptInterface
        public void requestCameraAndPhotoPermissions() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                        List<String> needed = new ArrayList<>();
                        if (checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
                            needed.add(Manifest.permission.CAMERA);
                        }
                        if (Build.VERSION.SDK_INT >= 33) {
                            if (checkSelfPermission(PERM_READ_MEDIA_IMAGES) != PackageManager.PERMISSION_GRANTED) {
                                needed.add(PERM_READ_MEDIA_IMAGES);
                            }
                        } else {
                            if (checkSelfPermission(Manifest.permission.READ_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
                                needed.add(Manifest.permission.READ_EXTERNAL_STORAGE);
                            }
                        }
                        if (!needed.isEmpty()) {
                            requestPermissions(needed.toArray(new String[0]), REQ_PERMISSIONS);
                        }
                    }
                }
            });
        }

        @JavascriptInterface
        public boolean isSystemLocationEnabled() {
            try {
                android.location.LocationManager lm = (android.location.LocationManager) ctx.getSystemService(Context.LOCATION_SERVICE);
                if (lm == null) return true;
                return lm.isProviderEnabled(android.location.LocationManager.GPS_PROVIDER)
                    || lm.isProviderEnabled(android.location.LocationManager.NETWORK_PROVIDER);
            } catch (Exception e) {
                return true;
            }
        }

        @JavascriptInterface
        public void openLocationSourceSettings() {
            try {
                Intent intent = new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS);
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(intent);
            } catch (Exception ignored) {}
        }

        @JavascriptInterface
        public boolean isIgnoringBatteryOptimizations() {
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    android.os.PowerManager pm = (android.os.PowerManager) ctx.getSystemService(Context.POWER_SERVICE);
                    if (pm != null) {
                        return pm.isIgnoringBatteryOptimizations(ctx.getPackageName());
                    }
                }
                return true;
            } catch (Exception e) {
                return false;
            }
        }

        @JavascriptInterface
        public void requestIgnoreBatteryOptimizations() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                            Intent intent = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS);
                            intent.setData(Uri.parse("package:" + ctx.getPackageName()));
                            startActivity(intent);
                        }
                    } catch (Exception e) {
                        try {
                            Intent fallback = new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS);
                            startActivity(fallback);
                        } catch (Exception ignored) {}
                    }
                }
            });
        }

        @JavascriptInterface
        public boolean hasBackgroundLocationPermission() {
            try {
                if (Build.VERSION.SDK_INT >= 29) {
                    return checkSelfPermission("android.permission.ACCESS_BACKGROUND_LOCATION") == PackageManager.PERMISSION_GRANTED;
                }
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    return checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
                }
                return true;
            } catch (Exception e) {
                return false;
            }
        }

        @JavascriptInterface
        public void requestBackgroundLocationPermission() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        if (Build.VERSION.SDK_INT >= 29) {
                            if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
                                requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, REQ_FG_BEFORE_BG_LOCATION);
                            } else if (checkSelfPermission(Manifest.permission.ACCESS_BACKGROUND_LOCATION) != PackageManager.PERMISSION_GRANTED) {
                                requestPermissions(new String[]{Manifest.permission.ACCESS_BACKGROUND_LOCATION}, 5101);
                            } else if (webView != null) {
                                webView.evaluateJavascript("window.dispatchEvent(new CustomEvent('klev:bg-location-permission-result', { detail: { granted: true } }));", null);
                            }
                        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                            requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, 5101);
                        }
                    } catch (Exception ignored) {}
                }
            });
        }

        @JavascriptInterface
        public void setKeepScreenAndCpuAwake(final boolean enabled) {
            if (!isBridgeCallerTrusted()) return;
            isBgRouteTrackingActive = enabled;
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        if (enabled) {
                            initNotificationChannels();
                            getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                            acquireNativeRouteWakeLock();
                            startNativeLocationUpdates();
                            if (webView != null) {
                                webView.resumeTimers();
                            }
                            try {
                                Intent navIntent = new Intent(MainActivity.this, NavService.class);
                                if (Build.VERSION.SDK_INT >= 26) {
                                    startForegroundService(navIntent);
                                } else {
                                    startService(navIntent);
                                }
                            } catch (Exception ignored) {
                                showOngoingRouteNotification("Клёв ПРО 2.0 • Ведение по маршруту", "Фоновая запись GPS и голосовое сопровождение активны");
                            }
                        } else {
                            getWindow().clearFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                            releaseNativeRouteWakeLock();
                            try { stopService(new Intent(MainActivity.this, NavService.class)); } catch (Exception ignored) {}
                            stopCompassSensor();
                            releaseNavAudioFocus();
                            cancelOngoingRouteNotification();
                        }
                    } catch (Exception ignored) {}
                }
            });
        }

        @JavascriptInterface
        public void setBgVoiceEnabled(final boolean enabled) {
            bgVoiceGuidanceEnabled = enabled;
        }

        @JavascriptInterface
        public boolean isBgVoiceEnabled() {
            return bgVoiceGuidanceEnabled;
        }

        @JavascriptInterface
        public void speakTts(final String text, final boolean flush) {
            if (text == null || text.trim().isEmpty()) return;
            if (!isAppInForeground && !bgVoiceGuidanceEnabled) {
                return;
            }
            String trimmed = text.trim();
            final String clean = trimmed.length() > MAX_TTS_TEXT_LENGTH ? trimmed.substring(0, MAX_TTS_TEXT_LENGTH) : trimmed;
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    speakNativeRussianTts(clean, flush);
                }
            });
        }

        @JavascriptInterface
        public void stopTts() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        if (ttsEngine != null) {
                            ttsEngine.stop();
                        }
                    } catch (Exception ignored) {}
                }
            });
        }

        @JavascriptInterface
        public void playNavTone(final String kind) {
            if (!isAppInForeground && !bgVoiceGuidanceEnabled) return;
            try {
                int toneType = ToneGenerator.TONE_PROP_BEEP;
                int durMs = 160;
                if ("warn".equalsIgnoreCase(kind) || "offtrack".equalsIgnoreCase(kind)) {
                    toneType = ToneGenerator.TONE_CDMA_ALERT_CALL_GUARD;
                    durMs = 280;
                } else if ("good".equalsIgnoreCase(kind) || "arrive".equalsIgnoreCase(kind)) {
                    toneType = ToneGenerator.TONE_PROP_ACK;
                    durMs = 240;
                }
                final ToneGenerator tg = new ToneGenerator(AudioManager.STREAM_NOTIFICATION, 90);
                tg.startTone(toneType, durMs);
                new android.os.Handler(Looper.getMainLooper()).postDelayed(new Runnable() {
                    @Override
                    public void run() {
                        try { tg.release(); } catch (Exception ignored) {}
                    }
                }, durMs + 100L);
            } catch (Exception ignored) {}
        }

        @JavascriptInterface
        public void updateNavNotification(final String title, final String subtitle) {
            if (!isBgRouteTrackingActive) return;
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    showOngoingRouteNotification(
                        (title != null && !title.isEmpty()) ? title : "Клёв ПРО 2.0 • Ведение по маршруту",
                        (subtitle != null && !subtitle.isEmpty()) ? subtitle : "Навигация по маршруту активна"
                    );
                }
            });
        }

        @JavascriptInterface
        public String getDeviceId() {
            try {
                String id = Settings.Secure.getString(ctx.getContentResolver(), Settings.Secure.ANDROID_ID);
                return id != null ? id : "";
            } catch (Exception e) {
                return "";
            }
        }

        @JavascriptInterface
        public int getGnssSatellitesUsed() {
            return gnssSatellitesUsedCount;
        }

        @JavascriptInterface
        public int getGnssSatellitesVisible() {
            return gnssSatellitesVisibleCount;
        }

        @JavascriptInterface
        public float getLastLocationAccuracyMeters() {
            return lastGpsAccuracyMeters;
        }

        @JavascriptInterface
        public float getCompassHeadingDeg() {
            return latestCompassHeadingDeg;
        }

        @JavascriptInterface
        public void setCompassActive(final boolean on) {
            if (on) {
                compassWanted = true;
            } else {
                compassWanted = false;
            }
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    if (on) startCompassSensor(); else stopCompassSensor();
                }
            });
        }

        @JavascriptInterface
        public boolean isRussianTtsAvailable() {
            return russianTtsAvailable;
        }

        @JavascriptInterface
        public boolean saveAppDataKey(String key, String value) {
            if (!isBridgeCallerTrusted()) return false;
            return getAppDataVault().saveKey(key, value);
        }

        @JavascriptInterface
        public String loadAppDataKey(String key) {
            if (!isBridgeCallerTrusted()) return "";
            String val = getAppDataVault().loadKey(key);
            return val != null ? val : "";
        }

        @JavascriptInterface
        public boolean removeAppDataKey(String key) {
            if (!isBridgeCallerTrusted()) return false;
            return getAppDataVault().removeKey(key);
        }

        @JavascriptInterface
        public String loadAllAppDataJson() {
            if (!isBridgeCallerTrusted()) return "{}";
            return getAppDataVault().loadAllJson();
        }

                @JavascriptInterface
        public String getAppDataVaultStats() {
            if (!isBridgeCallerTrusted()) return "{}";
            return getAppDataVault().getStatsJson();
        }

        @JavascriptInterface
        public boolean clearAppDataVault() {
            if (!isBridgeCallerTrusted()) return false;
            try {
                File dir = getAppDataVault().getPrimaryDir();
                File[] files = dir != null ? dir.listFiles() : null;
                if (files != null) {
                    for (File f : files) {
                        if (f != null && f.isFile()) f.delete();
                    }
                }
                return true;
            } catch (Exception e) {
                return false;
            }
        }

        @JavascriptInterface
        public boolean startNativeGpsStream() {
            if (!isBridgeCallerTrusted()) return false;
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    startNativeLocationUpdates();
                }
            });
            return true;
        }

        @JavascriptInterface
        public boolean startForegroundGuidance(final String title, final String subtitle) {
            if (!isBridgeCallerTrusted()) return false;
            setKeepScreenAndCpuAwake(true);
            updateNavNotification(title, subtitle);
            return true;
        }

        @JavascriptInterface
        public boolean sendDirectEmergencySms(final String phone, final String text) {
            if (!isBridgeCallerTrusted()) return false;
            if (phone == null || phone.trim().isEmpty()) return false;
            try {
                Uri smsUri = Uri.parse("smsto:" + phone.trim());
                Intent intent = new Intent(Intent.ACTION_SENDTO, smsUri);
                if (text != null) {
                    intent.putExtra("sms_body", text);
                }
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(intent);
                return true;
            } catch (Exception e) {
                return false;
            }
        }

        @JavascriptInterface
        public String getAppVersion() {
            return "2.9.3-r369";
        }

        @JavascriptInterface
        public int getAppBuildNumber() { return 366; }

        @JavascriptInterface
        public String getAppRevision() {
            return "r369";
        }

        private boolean isTelegramUri(Uri uri) {
            if (uri == null) return false;
            String scheme = uri.getScheme();
            if (scheme == null) return false;
            String s = scheme.trim().toLowerCase(Locale.ROOT);
            if ("tg".equals(s)) return true;
            if (!"https".equals(s) && !"http".equals(s)) return false;
            return WebViewSecurityClient.isTelegramUri(uri);
        }

        private boolean isAllowedExternalUri(Uri uri) {
            if (uri == null) return false;
            if (isTelegramUri(uri)) return true;
            String scheme = uri.getScheme();
            if (scheme == null) return false;
            String s = scheme.trim().toLowerCase(Locale.ROOT);
            if (!"https".equals(s) && !"http".equals(s)) return false;
            if (!"https".equals(s)) return false;
            String host = uri.getHost();
            if (host == null) return false;
            String h = host.trim().toLowerCase(Locale.ROOT);
            String path = uri.getPath() != null ? uri.getPath().trim().toLowerCase(Locale.ROOT) : "";
            if ("github.com".equals(h) || "www.github.com".equals(h) || "raw.githubusercontent.com".equals(h)) {
                return path.startsWith("/iathor/") || path.startsWith("/antonythor/");
            }
            if ("klevpro.ru".equals(h) || "www.klevpro.ru".equals(h) || "xn--b1apdneg0j.xn--p1ai".equals(h)) {
                return true;
            }
            return WebViewSecurityClient.isAllowedExternalUri(uri);
        }

        @JavascriptInterface
        public void openExternalUrl(String url) {
            if (!isBridgeCallerTrusted()) return;
            if (url == null || url.trim().isEmpty()) return;
            try {
                Uri uri = Uri.parse(url.trim());
                if (!isAllowedExternalUri(uri)) return;
                if (isTelegramUri(uri)) {
                    Uri tgUri = uri;
                    String scheme = uri.getScheme() != null ? uri.getScheme().trim().toLowerCase(Locale.ROOT) : "";
                    if (!"tg".equals(scheme)) {
                        String tgPath = uri.getPath() != null ? uri.getPath().trim() : "";
                        if (tgPath.startsWith("/")) tgPath = tgPath.substring(1);
                        if (tgPath.toLowerCase(Locale.ROOT).startsWith("share")) {
                            Uri.Builder b = Uri.parse("tg://msg_url").buildUpon();
                            String uParam = uri.getQueryParameter("url");
                            String tParam = uri.getQueryParameter("text");
                            if (uParam != null) b.appendQueryParameter("url", uParam);
                            if (tParam != null) b.appendQueryParameter("text", tParam);
                            tgUri = b.build();
                        } else {
                            String domain = tgPath.contains("/") ? tgPath.substring(0, tgPath.indexOf('/')) : tgPath;
                            if (domain.isEmpty()) domain = "KlevProClubBot";
                            Uri.Builder b = Uri.parse("tg://resolve").buildUpon().appendQueryParameter("domain", domain);
                            String startParam = uri.getQueryParameter("start");
                            if (startParam != null && !startParam.isEmpty()) b.appendQueryParameter("start", startParam);
                            tgUri = b.build();
                        }
                    }
                    String[] tgPkgs = new String[]{"org.telegram.messenger", "org.telegram.messenger.web", "org.thunderdog.challegram", "org.telegram.plus"};
                    for (String pkg : tgPkgs) {
                        try {
                            Intent pkgIntent = new Intent(Intent.ACTION_VIEW, tgUri);
                            pkgIntent.setPackage(pkg);
                            pkgIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                            ctx.startActivity(pkgIntent);
                            return;
                        } catch (Exception ignored) {}
                    }
                    try {
                        Intent genericTgIntent = new Intent(Intent.ACTION_VIEW, tgUri);
                        genericTgIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        ctx.startActivity(genericTgIntent);
                        return;
                    } catch (Exception ignored) {}
                }
                Intent intent = new Intent(Intent.ACTION_VIEW, uri);
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(intent);
            } catch (Exception ignored) {}
        }

        @JavascriptInterface
        public boolean isRuStoreBuild() {
            return BuildConfig.IS_RUSTORE_BUILD;
        }

        @JavascriptInterface
        public void openRuStoreAppPage() {
            runOnUiThread(() -> {
                try {
                    Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse("rustore://apps.rustore.ru/app/ru.klevpro.app"));
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(intent);
                } catch (Exception e) {
                    try {
                        Intent webIntent = new Intent(Intent.ACTION_VIEW, Uri.parse("https://www.rustore.ru/catalog/app/ru.klevpro.app"));
                        webIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        startActivity(webIntent);
                    } catch (Exception ignored) {}
                }
            });
        }

        @JavascriptInterface
        public void downloadApkUpdate(String url) {
            if (BuildConfig.IS_RUSTORE_BUILD) {
                openRuStoreAppPage();
                return;
            }
            if (!isBridgeCallerTrusted()) return;
            if (url == null || url.trim().isEmpty()) return;
            try {
                Uri uri = Uri.parse(url.trim());
                if (isTelegramUri(uri)) return;
                String scheme = uri.getScheme();
                if (scheme == null || !"https".equals(scheme.trim().toLowerCase(Locale.ROOT))) return;
                if (!isAllowedExternalUri(uri)) return;
                Intent intent = new Intent(Intent.ACTION_VIEW, uri);
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(intent);
            } catch (Exception ignored) {}
        }


        @JavascriptInterface
        public void setBackgroundChatIdentity(final String fisherId, final String regionCode, final String apiBase) {
            setBackgroundChatIdentityFull(fisherId, regionCode, apiBase, "", "");
        }

        @JavascriptInterface
        public void setBackgroundChatIdentityFull(final String fisherId, final String regionCode, final String apiBase, final String authTokenHash, final String deviceId) {
            try {
                String cleanFid = fisherId != null ? fisherId.trim().toUpperCase(Locale.ROOT) : "";
                String cleanReg = regionCode != null && !regionCode.trim().isEmpty() ? regionCode.trim() : "89";
                String cleanApi = apiBase != null && !apiBase.trim().isEmpty() ? apiBase.trim() : "https://klevprohbot.thorantony82.workers.dev";
                String cleanAuth = authTokenHash != null ? authTokenHash.trim() : "";
                String cleanDev = deviceId != null ? deviceId.trim() : "";
                android.content.SharedPreferences prefs = ctx.getSharedPreferences("klev_bg_chat_prefs", Context.MODE_PRIVATE);
                android.content.SharedPreferences.Editor ed = prefs.edit()
                    .putString("fisherId", cleanFid)
                    .putString("regionCode", cleanReg)
                    .putString("apiBase", cleanApi);
                if (!cleanAuth.isEmpty()) ed.putString("authTokenHash", cleanAuth);
                if (!cleanDev.isEmpty()) ed.putString("deviceId", cleanDev);
                ed.apply();
                NavService.ensureBackgroundChatPoller(ctx);
                BgPollJobService.schedulePeriodicPoll(ctx);
                BgPollAlarmReceiver.scheduleNextAlarm(ctx);
            } catch (Exception ignored) {}
        }

        @JavascriptInterface
        public void syncBackgroundChatState(final long lastNotifiedTs, final String seenPacketIdsJson, final String contactNamesJson) {
            try {
                android.content.SharedPreferences prefs = ctx.getSharedPreferences("klev_bg_chat_prefs", Context.MODE_PRIVATE);
                android.content.SharedPreferences.Editor ed = prefs.edit();
                long currentTs = prefs.getLong("lastNotifiedTs", 0L);
                if (lastNotifiedTs > currentTs) {
                    ed.putLong("lastNotifiedTs", lastNotifiedTs);
                }
                if (seenPacketIdsJson != null && !seenPacketIdsJson.trim().isEmpty()) {
                    java.util.LinkedHashSet<String> merged = new java.util.LinkedHashSet<>();
                    try {
                        org.json.JSONArray existingArr = new org.json.JSONArray(prefs.getString("seenPacketIdsJson", "[]"));
                        for (int i = 0; i < existingArr.length(); i++) {
                            String id = existingArr.optString(i, "").trim();
                            if (!id.isEmpty()) merged.add(id);
                        }
                    } catch (Exception ignored) {}
                    try {
                        org.json.JSONArray incomingArr = new org.json.JSONArray(seenPacketIdsJson);
                        for (int i = 0; i < incomingArr.length(); i++) {
                            String id = incomingArr.optString(i, "").trim();
                            if (!id.isEmpty()) merged.add(id);
                        }
                    } catch (Exception ignored) {}
                    java.util.List<String> list = new java.util.ArrayList<>(merged);
                    if (list.size() > 150) {
                        list = list.subList(list.size() - 150, list.size());
                    }
                    org.json.JSONArray outArr = new org.json.JSONArray();
                    for (String s : list) outArr.put(s);
                    ed.putString("seenPacketIdsJson", outArr.toString());
                }
                if (contactNamesJson != null && !contactNamesJson.trim().isEmpty()) {
                    try {
                        org.json.JSONObject mergedNames = new org.json.JSONObject(prefs.getString("contactNamesJson", "{}"));
                        org.json.JSONObject incNames = new org.json.JSONObject(contactNamesJson);
                        java.util.Iterator<String> keys = incNames.keys();
                        while (keys.hasNext()) {
                            String k = keys.next();
                            String v = incNames.optString(k, "").trim();
                            if (k != null && !k.trim().isEmpty() && !v.isEmpty()) {
                                mergedNames.put(k.trim().toUpperCase(Locale.ROOT), v);
                            }
                        }
                        ed.putString("contactNamesJson", mergedNames.toString());
                    } catch (Exception ignored) {}
                }
                ed.apply();
            } catch (Exception ignored) {}
        }

        @JavascriptInterface
        public String getNativeNotifiedStateJson() {
            try {
                android.content.SharedPreferences prefs = ctx.getSharedPreferences("klev_bg_chat_prefs", Context.MODE_PRIVATE);
                org.json.JSONObject obj = new org.json.JSONObject();
                obj.put("lastNotifiedTs", prefs.getLong("lastNotifiedTs", 0L));
                obj.put("appInForeground", prefs.getBoolean("app_in_foreground", false));
                try {
                    obj.put("seenPacketIds", new org.json.JSONArray(prefs.getString("seenPacketIdsJson", "[]")));
                } catch (Exception ignored) {
                    obj.put("seenPacketIds", new org.json.JSONArray());
                }
                return obj.toString();
            } catch (Exception e) {
                return "{}";
            }
        }

        @JavascriptInterface
        public void setBackgroundMonitorEnabled(final boolean enabled) {
            try {
                android.content.SharedPreferences prefs = ctx.getSharedPreferences("klev_bg_chat_prefs", Context.MODE_PRIVATE);
                prefs.edit().putBoolean("bg_monitor_enabled", enabled).apply();
                BgPollJobService.schedulePeriodicPoll(ctx);
                BgPollAlarmReceiver.scheduleNextAlarm(ctx);
                Intent svc = new Intent(ctx, NavService.class);
                svc.setAction(enabled ? NavService.ACTION_START_BG_GUARD : NavService.ACTION_STOP_BG_GUARD);
                if (enabled) {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                        ctx.startForegroundService(svc);
                    } else {
                        ctx.startService(svc);
                    }
                } else {
                    ctx.startService(svc);
                }
            } catch (Exception ignored) {}
        }

        @JavascriptInterface
        public boolean isBackgroundMonitorEnabled() {
            try {
                android.content.SharedPreferences prefs = ctx.getSharedPreferences("klev_bg_chat_prefs", Context.MODE_PRIVATE);
                return prefs.getBoolean("bg_monitor_enabled", false);
            } catch (Exception e) {
                return false;
            }
        }

        @JavascriptInterface
        public String getBackgroundPollDiagnostics() {
            try {
                return NavService.getBackgroundPollDiagnosticsJson(ctx);
            } catch (Exception e) {
                return "{}";
            }
        }

        @JavascriptInterface
        public boolean sendTestBackgroundNotification() {
            try {
                initNotificationChannels();
                return NavService.sendTestBackgroundNotification(ctx);
            } catch (Exception e) {
                return false;
            }
        }

        @JavascriptInterface
        public void triggerBackgroundPollNow() {
            try {
                final Context appCtx = ctx.getApplicationContext();
                NavService.triggerBackgroundChatPollWithCallback(appCtx, new Runnable() {
                    @Override
                    public void run() {
                        final String diagJson = NavService.getBackgroundPollDiagnosticsJson(appCtx);
                        runOnUiThread(new Runnable() {
                            @Override
                            public void run() {
                                try {
                                    if (!isFinishing() && !isDestroyed() && webView != null) {
                                        String safeJs = org.json.JSONObject.quote(diagJson != null ? diagJson : "{}");
                                        webView.evaluateJavascript("if(typeof window.__klevOnBgPollDiagUpdate==='function')window.__klevOnBgPollDiagUpdate(" + safeJs + ");", null);
                                    }
                                } catch (Exception ignored) {}
                            }
                        });
                    }
                });
            } catch (Exception ignored) {}
        }

        @JavascriptInterface
        public boolean areNotificationsEnabled() {
            try {
                NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
                if (nm == null) return false;
                if (Build.VERSION.SDK_INT >= 33) {
                    if (checkSelfPermission(PERM_POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                        return false;
                    }
                }
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                    return nm.areNotificationsEnabled();
                }
                return true;
            } catch (Exception e) {
                return false;
            }
        }

        @JavascriptInterface
        public void requestNotificationPermission() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    initNotificationChannels();
                    if (Build.VERSION.SDK_INT >= 33) {
                        if (checkSelfPermission(PERM_POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                            requestPermissions(new String[]{PERM_POST_NOTIFICATIONS}, REQ_PERMISSIONS);
                            return;
                        }
                    }
                    NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
                    if (nm != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.N && !nm.areNotificationsEnabled()) {
                        openNotificationSettings();
                    } else {
                        showSystemNotification("Клёв ПРО 2.0 • Уведомления активны", "Системные уведомления Круга, Экипажа, Чатов и SOS успешно подключены!", "test");
                    }
                }
            });
        }

        @JavascriptInterface
        public void openNotificationSettings() {
            try {
                Intent intent = new Intent();
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    intent.setAction(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
                    intent.putExtra(Settings.EXTRA_APP_PACKAGE, ctx.getPackageName());
                } else {
                    intent.setAction(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
                    intent.setData(Uri.fromParts("package", ctx.getPackageName(), null));
                }
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(intent);
            } catch (Exception ignored) {}
        }

        @JavascriptInterface
        public String consumePendingNotificationAction() {
            String act = pendingNotifActionJson;
            pendingNotifActionJson = null;
            return act != null ? act : "";
        }

        @JavascriptInterface
        public void showSystemNotification(String title, String body, String category) {
            showSystemNotificationWithAction(title, body, category, "");
        }

        @JavascriptInterface
        public void showSystemNotificationWithAction(String title, String body, String category, String actionJson) {
            try {
                initNotificationChannels();
                NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
                if (nm == null) return;
                if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(PERM_POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                    return;
                }

                int notifId = NOTIF_ID_SEQ.incrementAndGet();
                String chanId = "files".equalsIgnoreCase(category) ? CHANNEL_FILES : CHANNEL_ALERTS;
                Intent tapIntent = new Intent(ctx, MainActivity.class);
                tapIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
                if (actionJson != null && !actionJson.trim().isEmpty()) {
                    tapIntent.putExtra("klev_notif_action_json", actionJson.trim());
                }
                int piFlags = PendingIntent.FLAG_UPDATE_CURRENT;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    piFlags |= PendingIntent.FLAG_IMMUTABLE;
                }
                PendingIntent pi = PendingIntent.getActivity(ctx, notifId, tapIntent, piFlags);

                Notification.Builder builder;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    builder = new Notification.Builder(ctx, chanId);
                } else {
                    builder = new Notification.Builder(ctx)
                        .setPriority(Notification.PRIORITY_HIGH)
                        .setDefaults(Notification.DEFAULT_ALL);
                }

                NavService.applySmallNotificationIcon(builder);
                builder                    .setContentTitle(title != null && !title.isEmpty() ? title : "Клёв ПРО 2.0")
                    .setContentText(body != null ? body : "")
                    .setStyle(new Notification.BigTextStyle().bigText(body != null ? body : ""))
                    .setAutoCancel(true)
                    .setContentIntent(pi);

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                    builder.setVisibility(Notification.VISIBILITY_PUBLIC);
                    builder.setColor(Color.parseColor("#0284c7"));
                }

                nm.notify(notifId, builder.build());
            } catch (Exception ignored) {}
        }

        @JavascriptInterface
        public boolean saveFileToDownloads(final String filename, final String content, final String mimeType, final boolean isBase64) {
            if (!isBridgeCallerTrusted()) return false;
            if (filename == null || filename.trim().isEmpty() || content == null) return false;
            if (filename.contains("..") || content.length() > MAX_VAULT_VALUE_CHARS * 2) return false;
            final String cleanName = filename.trim().replaceAll("[\\\\/:*?\"<>|]", "_");
            if (cleanName.isEmpty() || cleanName.contains("..") || cleanName.startsWith(".")) return false;
            final String lowerName = cleanName.toLowerCase(Locale.ROOT);
            if (lowerName.endsWith(".apk") || lowerName.endsWith(".dex") || lowerName.endsWith(".so") || lowerName.endsWith(".sh") || lowerName.endsWith(".jar") || lowerName.endsWith(".oat") || lowerName.endsWith(".odex")) {
                return false;
            }
            final String effMime = (mimeType != null && !mimeType.trim().isEmpty()) ? mimeType.trim() : LocalGatewayClient.guessMimeType(cleanName);
            try {
                byte[] bytes;
                if (isBase64) {
                    String pureB64 = content;
                    int commaIdx = pureB64.indexOf(',');
                    if (commaIdx != -1) {
                        pureB64 = pureB64.substring(commaIdx + 1);
                    }
                    bytes = Base64.decode(pureB64, Base64.DEFAULT);
                } else {
                    bytes = content.getBytes(StandardCharsets.UTF_8);
                }
                if (bytes == null || bytes.length > MAX_DOWNLOAD_FILE_BYTES) {
                    return false;
                }

                boolean saved = false;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    ContentResolver resolver = ctx.getContentResolver();
                    ContentValues values = new ContentValues();
                    values.put(MediaStore.Downloads.DISPLAY_NAME, cleanName);
                    values.put(MediaStore.Downloads.MIME_TYPE, effMime);
                    values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                    Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                    if (uri != null) {
                        try (OutputStream os = resolver.openOutputStream(uri)) {
                            if (os != null) {
                                os.write(bytes);
                                os.flush();
                                saved = true;
                            }
                        }
                    }
                }

                if (!saved) {
                    File dlDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
                    if (dlDir != null && (dlDir.exists() || dlDir.mkdirs())) {
                        File outFile = new File(dlDir, cleanName);
                        try (FileOutputStream fos = new FileOutputStream(outFile)) {
                            fos.write(bytes);
                            fos.flush();
                            saved = true;
                        }
                    }
                }

                if (saved) {
                    runOnUiThread(new Runnable() {
                        @Override
                        public void run() {
                            Toast.makeText(ctx, "Файл сохранён в Загрузки (Downloads): " + cleanName, Toast.LENGTH_LONG).show();
                        }
                    });
                    showSystemNotification("Файл сохранён в «Загрузки»", cleanName + " (доступен в папке Downloads устройства)", "files");
                    return true;
                }
            } catch (Exception e) {
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        Toast.makeText(ctx, "Ошибка сохранения файла: " + cleanName, Toast.LENGTH_SHORT).show();
                    }
                });
            }
            return false;
        }

        @JavascriptInterface
        public boolean saveBase64ImageToGallery(String dataUrl, String filename) {
            if (!isBridgeCallerTrusted()) return false;
            if (dataUrl == null || filename == null) return false;
            if (!dataUrl.startsWith("data:") && dataUrl.length() < 260 && (filename.startsWith("data:") || filename.length() > 260)) {
                String tmp = dataUrl;
                dataUrl = filename;
                filename = tmp;
            }
            String mimeType = "image/jpeg";
            if (dataUrl.startsWith("data:image/")) {
                int semiIdx = dataUrl.indexOf(";base64,");
                if (semiIdx == -1) semiIdx = dataUrl.indexOf(';');
                if (semiIdx > 5) {
                    String extracted = dataUrl.substring(5, semiIdx).trim();
                    if (!extracted.isEmpty()) {
                        mimeType = extracted;
                    }
                }
            }
            return saveFileToDownloads(filename, dataUrl, mimeType, true);
        }
    }

    private void initNotificationChannels() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            try {
                NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
                if (nm == null) return;

                Uri soundUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
                AudioAttributes audioAttr = new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_NOTIFICATION)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build();

                NotificationChannel alertsChannel = new NotificationChannel(
                    CHANNEL_ALERTS,
                    "Сигналы Круга, Экипажа, Чаты и SOS",
                    NotificationManager.IMPORTANCE_HIGH
                );
                alertsChannel.setDescription("Мгновенные уведомления о точках в Круге, сообщениях в чатах Экипажа и экстренных сигналах SOS на воде");
                alertsChannel.enableLights(true);
                alertsChannel.setLightColor(Color.parseColor("#38bdf8"));
                alertsChannel.enableVibration(true);
                alertsChannel.setVibrationPattern(new long[]{0, 250, 150, 250});
                alertsChannel.setShowBadge(true);
                alertsChannel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
                if (soundUri != null) {
                    alertsChannel.setSound(soundUri, audioAttr);
                }
                nm.createNotificationChannel(alertsChannel);

                NotificationChannel filesChannel = new NotificationChannel(
                    CHANNEL_FILES,
                    "Выгрузка и сохранение файлов (.GPX, .JSON, .CSV)",
                    NotificationManager.IMPORTANCE_DEFAULT
                );
                filesChannel.setDescription("Уведомления о сохранении выгруженных путевых точек, журналов уловов и резервных копий в папку Загрузки");
                filesChannel.setShowBadge(false);
                nm.createNotificationChannel(filesChannel);

                NotificationChannel navChannel = new NotificationChannel(
                    CHANNEL_NAV,
                    "Навигация и ведение по маршруту в фоне",
                    NotificationManager.IMPORTANCE_LOW
                );
                navChannel.setDescription("Постоянный статус активной записи маршрута и голосового ведения в фоновом режиме");
                navChannel.setShowBadge(false);
                navChannel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
                nm.createNotificationChannel(navChannel);
            } catch (Exception ignored) {}
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        initNotificationChannels();
        try {
            getSharedPreferences("klev_bg_chat_prefs", Context.MODE_PRIVATE)
                .edit().putBoolean("app_in_foreground", true).apply();
        } catch (Exception ignored) {}

        Window window = getWindow();
        if (window != null) {
            window.setStatusBarColor(Color.parseColor("#0b1120"));
            window.setNavigationBarColor(Color.parseColor("#151f32"));
        }

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#0b1120"));
        setContentView(webView);

        WebView.setWebContentsDebuggingEnabled(false);

        WebSettings ws = webView.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        ws.setDatabaseEnabled(true);
        ws.setGeolocationEnabled(true);
        ws.setAllowFileAccess(false);
        ws.setAllowFileAccessFromFileURLs(false);
        ws.setAllowUniversalAccessFromFileURLs(false);
        ws.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        ws.setAllowContentAccess(true);
        ws.setCacheMode(WebSettings.LOAD_DEFAULT);
        // Пользовательские данные защищены в Context.getFilesDir()/klev_appdata_vault; вызываем webView.clearCache(true) при смене BuildConfig.VERSION_CODE
        try {
            android.content.SharedPreferences cachePrefs = getSharedPreferences("klev_webview_cache_meta", Context.MODE_PRIVATE);
            int lastCleanedVersionCode = cachePrefs.getInt("last_cleaned_version_code", 0);
            if (lastCleanedVersionCode != BuildConfig.VERSION_CODE) {
                webView.clearCache(true);
                cachePrefs.edit().putInt("last_cleaned_version_code", BuildConfig.VERSION_CODE).apply();
            }
        } catch (Exception ignored) {}
        String baseUa = ws.getUserAgentString();
        ws.setUserAgentString((baseUa != null ? baseUa : "") + " KlevProAPK/2.9.3-r369" + (BuildConfig.IS_RUSTORE_BUILD ? " RuStoreBuild/1" : ""));

        NativeBridge nativeBridgeInstance = new NativeBridge(this);
        webView.addJavascriptInterface(nativeBridgeInstance, "AndroidBridge");
        webView.addJavascriptInterface(nativeBridgeInstance, "KlevAndroidNav");
        NavService.ensureBackgroundChatPoller(this);
        BgPollJobService.schedulePeriodicPoll(this);
        BgPollAlarmReceiver.scheduleNextAlarm(this);
        try {
            android.content.SharedPreferences bgPrefs = getSharedPreferences("klev_bg_chat_prefs", Context.MODE_PRIVATE);
            if (bgPrefs.getBoolean("bg_monitor_enabled", false)) {
                Intent guardIntent = new Intent(this, NavService.class);
                guardIntent.setAction(NavService.ACTION_START_BG_GUARD);
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    startForegroundService(guardIntent);
                } else {
                    startService(guardIntent);
                }
            }
        } catch (Exception ignored) {}

        webView.setDownloadListener(new DownloadListener() {
            @Override
            public void onDownloadStart(String url, String userAgent, String contentDisposition, String mimetype, long contentLength) {
                if (url == null) return;
                try {
                    Uri uri = Uri.parse(url.trim());
                    if (isTrustedApkUpdateUri(uri)) {
                        Intent intent = new Intent(Intent.ACTION_VIEW, uri);
                        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        startActivity(intent);
                    }
                } catch (Exception ignored) {}
            }
        });

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                if (url != null) {
                    currentWebViewUrl = url;
                }
                super.onPageStarted(view, url, favicon);
            }


            @Override
            public boolean onRenderProcessGone(final WebView view, android.webkit.RenderProcessGoneDetail detail) {
                boolean didCrash = (Build.VERSION.SDK_INT >= 26 && detail != null && detail.didCrash());
                android.util.Log.w("KlevProWebView", "WebView render process gone (didCrash=" + didCrash + "), recreating activity");
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        try {
                            WebView deadView = webView != null ? webView : view;
                            webView = null;
                            if (deadView != null) {
                                android.view.ViewParent parent = deadView.getParent();
                                if (parent instanceof android.view.ViewGroup) {
                                    ((android.view.ViewGroup) parent).removeView(deadView);
                                }
                                deadView.removeJavascriptInterface("AndroidBridge");
                                deadView.removeJavascriptInterface("KlevAndroidNav");
                                deadView.setWebViewClient(null);
                                deadView.setWebChromeClient(null);
                                deadView.removeAllViews();
                                deadView.destroy();
                            }
                        } catch (Exception ignored) {}
                        if (!isFinishing() && !isDestroyed()) {
                            recreate();
                        }
                    }
                });
                return true;
            }
            @Override
            public void onPageFinished(WebView view, String url) {
                if (url != null) {
                    currentWebViewUrl = url;
                }
                super.onPageFinished(view, url);
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request != null ? request.getUrl() : null;
                if (uri != null && VIRTUAL_HOST.equalsIgnoreCase(uri.getHost())) {
                    String path = uri.getPath();
                    if ("/__klev_net_gateway__".equals(path) || "/__klev_net_proxy__".equals(path)) {
                        return LocalGatewayClient.handleNetProxy(uri);
                    }
                    if ("/__klev_tile_proxy__".equals(path)) {
                        return LocalGatewayClient.handleTileProxy(uri);
                    }
                    return LocalGatewayClient.handleLocalAsset(MainActivity.this, path);
                }
                return super.shouldInterceptRequest(view, request);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request != null ? request.getUrl() : null;
                if (uri == null) return true;
                String host = uri.getHost() != null ? uri.getHost().trim().toLowerCase(Locale.ROOT) : "";
                String scheme = uri.getScheme() != null ? uri.getScheme().trim().toLowerCase(Locale.ROOT) : "";
                String path = uri.getPath() != null ? uri.getPath().trim().toLowerCase(Locale.ROOT) : "";
                if ("javascript".equals(scheme) || "file".equals(scheme) || "content".equals(scheme) || "intent".equals(scheme) || "data".equals(scheme) || "about".equals(scheme) || "blob".equals(scheme)) {
                    return true;
                }
                if ("https".equals(scheme) && host.equals(VIRTUAL_HOST)) {
                    currentWebViewUrl = uri.toString();
                    return false;
                }
                if (path.endsWith(".apk") || path.startsWith("/apk/")) {
                    if (isTrustedApkUpdateUri(uri)) {
                        try {
                            Intent intent = new Intent(Intent.ACTION_VIEW, uri);
                            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                            startActivity(intent);
                        } catch (Exception ignored) {}
                    }
                    return true;
                }
                if ("https".equals(scheme) && (host.equals("klevpro.ru") || host.equals("www.klevpro.ru") || host.equals("xn--b1apdneg0j.xn--p1ai"))) {
                    String q = uri.getEncodedQuery();
                    String frag = uri.getEncodedFragment();
                    String entryHtml = getPackageName().contains("admin") ? "kp-control-89.html" : "index.html";
                    StringBuilder sb = new StringBuilder(VIRTUAL_ORIGIN + "/assets/www/" + entryHtml);
                    if (q != null && !q.isEmpty()) sb.append("?").append(q);
                    if (frag != null && !frag.isEmpty()) sb.append("#").append(frag);
                    currentWebViewUrl = sb.toString();
                    view.loadUrl(sb.toString());
                    return true;
                }
                if (WebViewSecurityClient.isTelegramUri(uri)) {
                    try {
                        Uri tgUri = uri;
                        if (!scheme.equals("tg")) {
                            String tgPath = uri.getPath() != null ? uri.getPath().trim() : "";
                            if (tgPath.startsWith("/")) tgPath = tgPath.substring(1);
                            if (tgPath.toLowerCase(Locale.ROOT).startsWith("share")) {
                                Uri.Builder b = Uri.parse("tg://msg_url").buildUpon();
                                String uParam = uri.getQueryParameter("url");
                                String tParam = uri.getQueryParameter("text");
                                if (uParam != null) b.appendQueryParameter("url", uParam);
                                if (tParam != null) b.appendQueryParameter("text", tParam);
                                tgUri = b.build();
                            } else {
                                String domain = tgPath.contains("/") ? tgPath.substring(0, tgPath.indexOf('/')) : tgPath;
                                if (domain.isEmpty()) domain = "KlevProClubBot";
                                Uri.Builder b = Uri.parse("tg://resolve").buildUpon().appendQueryParameter("domain", domain);
                                String startParam = uri.getQueryParameter("start");
                                if (startParam != null && !startParam.isEmpty()) b.appendQueryParameter("start", startParam);
                                tgUri = b.build();
                            }
                        }
                        String[] tgPkgs = new String[]{"org.telegram.messenger", "org.telegram.messenger.web", "org.thunderdog.challegram", "org.telegram.plus"};
                        for (String pkg : tgPkgs) {
                            try {
                                Intent pkgIntent = new Intent(Intent.ACTION_VIEW, tgUri);
                                pkgIntent.setPackage(pkg);
                                pkgIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                                startActivity(pkgIntent);
                                return true;
                            } catch (Exception ignored) {}
                        }
                        Intent intent = new Intent(Intent.ACTION_VIEW, tgUri);
                        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        startActivity(intent);
                        return true;
                    } catch (Exception ignored) {
                        try {
                            Intent fallbackIntent = new Intent(Intent.ACTION_VIEW, uri);
                            fallbackIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                            startActivity(fallbackIntent);
                            return true;
                        } catch (Exception ignored2) {}
                    }
                    return true;
                }
                if (scheme.equals("mailto") || scheme.equals("sms") || scheme.equals("smsto") || scheme.equals("tel") || scheme.equals("geo") || (("https".equals(scheme) || "http".equals(scheme)) && isTrustedExternalHost(host))) {
                    try {
                        Intent intent = new Intent(Intent.ACTION_VIEW, uri);
                        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        startActivity(intent);
                    } catch (Exception ignored) {}
                    return true;
                }
                if ("https".equals(scheme) && !host.isEmpty()) {
                    try {
                        Intent intent = new Intent(Intent.ACTION_VIEW, uri);
                        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        startActivity(intent);
                    } catch (Exception ignored) {}
                }
                return true;
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                if (request == null) return;
                final Uri originUri = request.getOrigin();
                if (!isTrustedWebOrigin(originUri)) {
                    try { request.deny(); } catch (Exception ignored) {}
                    return;
                }
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        if (isFinishing() || isDestroyed()) {
                            try { request.deny(); } catch (Exception ignored) {}
                            return;
                        }
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                            if (checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
                                if (pendingWebPermRequest != null) {
                                    try { pendingWebPermRequest.deny(); } catch (Exception ignored) {}
                                }
                                pendingWebPermRequest = request;
                                requestPermissions(new String[]{Manifest.permission.CAMERA}, REQ_WEB_CAM_PERM);
                                return;
                            }
                        }
                        try {
                            request.grant(request.getResources());
                        } catch (Exception ignored) {}
                    }
                });
            }

            @Override
            public void onGeolocationPermissionsShowPrompt(final String origin, final GeolocationPermissions.Callback callback) {
                if (callback == null) return;
                if (!isTrustedWebOriginStr(origin)) {
                    callback.invoke(origin, false, false);
                    return;
                }
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    boolean hasFine = checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
                    boolean hasCoarse = checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
                    if (!hasFine && !hasCoarse) {
                        if (pendingGeoCallback != null && pendingGeoOrigin != null) {
                            try { pendingGeoCallback.invoke(pendingGeoOrigin, false, false); } catch (Exception ignored) {}
                        }
                        pendingGeoOrigin = origin;
                        pendingGeoCallback = callback;
                        requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, REQ_WEB_GEO_PERM);
                        return;
                    }
                }
                callback.invoke(origin, true, false);
            }

            @Override
            public boolean onShowFileChooser(WebView webView, ValueCallback<Uri[]> filePathCallback, FileChooserParams fileChooserParams) {
                if (fileUploadCallback != null) {
                    fileUploadCallback.onReceiveValue(null);
                }
                fileUploadCallback = filePathCallback;
                try {
                    Intent contentIntent = new Intent(Intent.ACTION_GET_CONTENT);
                    contentIntent.addCategory(Intent.CATEGORY_OPENABLE);
                    contentIntent.setType("*/*");
                    String[] acceptTypes = (fileChooserParams != null) ? fileChooserParams.getAcceptTypes() : null;
                    boolean imageOnly = false;
                    if (acceptTypes != null && acceptTypes.length >= 1 && acceptTypes[0] != null && acceptTypes[0].startsWith("image/")) {
                        imageOnly = true;
                        contentIntent.setType("image/*");
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                            List<String> mediaPerms = new ArrayList<>();
                            if (checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
                                mediaPerms.add(Manifest.permission.CAMERA);
                            }
                            if (Build.VERSION.SDK_INT >= 33) {
                                if (checkSelfPermission(PERM_READ_MEDIA_IMAGES) != PackageManager.PERMISSION_GRANTED) {
                                    mediaPerms.add(PERM_READ_MEDIA_IMAGES);
                                }
                            } else if (checkSelfPermission(Manifest.permission.READ_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
                                mediaPerms.add(Manifest.permission.READ_EXTERNAL_STORAGE);
                            }
                            if (!mediaPerms.isEmpty()) {
                                requestPermissions(mediaPerms.toArray(new String[0]), REQ_PERMISSIONS);
                            }
                        }
                    }
                    boolean isCapture = (fileChooserParams != null && fileChooserParams.isCaptureEnabled());
                    if (isCapture) {
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
                            pendingCameraLaunchAfterPerm = true;
                            requestPermissions(new String[]{Manifest.permission.CAMERA}, REQ_CAMERA_PERM);
                            return true;
                        }
                        launchNativeCameraIntent();
                        return true;
                    }
                    Intent chooser = Intent.createChooser(contentIntent, imageOnly ? "Выберите фото улова" : "Выберите файл (.GPX, .KML, .JSON, .CSV, фото)");
                    if (imageOnly) {
                        try {
                            Intent camIntent = createCameraCaptureIntentWithUri();
                            if (camIntent != null) {
                                chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[]{camIntent});
                            }
                        } catch (Exception ignored) {}
                    }
                    startActivityForResult(chooser, REQ_FILE_CHOOSER);
                } catch (Exception e) {
                    fileUploadCallback = null;
                    return false;
                }
                return true;
            }
        });

        if (Build.VERSION.SDK_INT >= 33) {
            backInvokedCallback = new OnBackInvokedCallback() {
                @Override
                public void onBackInvoked() {
                    handleAppBackGesture();
                }
            };
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                OnBackInvokedDispatcher.PRIORITY_DEFAULT,
                backInvokedCallback
            );
        }

        initNativeTextToSpeech();
        requestStartupPermissionsIfNeeded();
        startNativeLocationUpdates();
        loadEntryUrlFromIntent(getIntent());
    }

    private void initNativeTextToSpeech() {
        try {
            if (ttsEngine != null) return;
            ttsEngine = new TextToSpeech(getApplicationContext(), new TextToSpeech.OnInitListener() {
                @Override
                public void onInit(int status) {
                    if (status == TextToSpeech.SUCCESS && ttsEngine != null) {
                        try {
                            Locale ruLoc = new Locale("ru", "RU");
                            int res = ttsEngine.setLanguage(ruLoc);
                            if (res == TextToSpeech.LANG_MISSING_DATA || res == TextToSpeech.LANG_NOT_SUPPORTED) {
                                res = ttsEngine.setLanguage(new Locale("ru"));
                            }
                            russianTtsAvailable = (res != TextToSpeech.LANG_MISSING_DATA && res != TextToSpeech.LANG_NOT_SUPPORTED);
                            if (!russianTtsAvailable && webView != null) {
                                webView.post(new Runnable() {
                                    @Override public void run() {
                                        try {
                                            webView.evaluateJavascript("if(typeof window.showToast==='function')window.showToast('Не установлен русский голос синтезатора речи','warn');", null);
                                        } catch (Exception ignored) {}
                                    }
                                });
                            }
                            ttsEngine.setSpeechRate(0.98f);
                            ttsEngine.setPitch(1.0f);
                            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                                AudioAttributes ttsAttr = new AudioAttributes.Builder()
                                    .setUsage(AudioAttributes.USAGE_ASSISTANCE_NAVIGATION_GUIDANCE)
                                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                                    .build();
                                ttsEngine.setAudioAttributes(ttsAttr);
                            }
                            ttsEngine.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                                @Override public void onStart(String utteranceId) {}
                                @Override public void onDone(String utteranceId) { releaseNavAudioFocus(); }
                                @Override public void onError(String utteranceId) { releaseNavAudioFocus(); }
                            });
                            ttsReady = true;
                            if (pendingTtsPhrase != null && !pendingTtsPhrase.isEmpty()) {
                                String phr = pendingTtsPhrase;
                                pendingTtsPhrase = null;
                                speakNativeRussianTts(phr, true);
                            }
                        } catch (Exception ignored) {}
                    }
                }
            });
        } catch (Exception ignored) {}
    }

    private void speakNativeRussianTts(final String phrase, final boolean flush) {
        if (phrase == null || phrase.isEmpty()) return;
        try {
            if (ttsEngine == null) {
                pendingTtsPhrase = phrase;
                initNativeTextToSpeech();
                return;
            }
            if (!ttsReady) {
                pendingTtsPhrase = phrase;
                return;
            }
            requestNavAudioFocus();
            int queueMode = flush ? TextToSpeech.QUEUE_FLUSH : TextToSpeech.QUEUE_ADD;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                Bundle params = new Bundle();
                params.putInt(TextToSpeech.Engine.KEY_PARAM_STREAM, AudioManager.STREAM_MUSIC);
                params.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, 1.0f);
                ttsEngine.speak(phrase, queueMode, params, "klev_nav_" + System.currentTimeMillis());
            } else {
                HashMap<String, String> params = new HashMap<>();
                params.put(TextToSpeech.Engine.KEY_PARAM_STREAM, String.valueOf(AudioManager.STREAM_MUSIC));
                ttsEngine.speak(phrase, queueMode, params);
            }
        } catch (Exception ignored) {}
    }

    private void requestNavAudioFocus() {
        try {
            AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
            if (am == null) return;
            if (Build.VERSION.SDK_INT >= 26) {
                if (navAudioFocusRequest == null) {
                    AudioAttributes attr = new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_ASSISTANCE_NAVIGATION_GUIDANCE)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                        .build();
                    navAudioFocusRequest = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
                        .setAudioAttributes(attr)
                        .setAcceptsDelayedFocusGain(false)
                        .build();
                }
                am.requestAudioFocus(navAudioFocusRequest);
            } else {
                am.requestAudioFocus(null, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK);
            }
        } catch (Exception ignored) {}
    }

    private void releaseNavAudioFocus() {
        try {
            AudioManager am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
            if (am == null) return;
            if (Build.VERSION.SDK_INT >= 26 && navAudioFocusRequest != null) {
                am.abandonAudioFocusRequest(navAudioFocusRequest);
            } else {
                am.abandonAudioFocus(null);
            }
        } catch (Exception ignored) {}
    }

    private void acquireNativeRouteWakeLock() {
        try {
            if (bgRouteWakeLock == null) {
                PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
                if (pm != null) {
                    bgRouteWakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "KlevPro::RouteWakeLock");
                    bgRouteWakeLock.setReferenceCounted(false);
                }
            }
            if (bgRouteWakeLock != null && !bgRouteWakeLock.isHeld()) {
                bgRouteWakeLock.acquire(12 * 60 * 60 * 1000L);
            }
        } catch (Exception ignored) {}
    }

    private void releaseNativeRouteWakeLock() {
        try {
            if (bgRouteWakeLock != null && bgRouteWakeLock.isHeld()) {
                bgRouteWakeLock.release();
            }
        } catch (Exception ignored) {}
    }

    private void showOngoingRouteNotification(String title, String body) {
        try {
            initNotificationChannels();
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;
            if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(PERM_POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                return;
            }
            Intent tapIntent = new Intent(this, MainActivity.class);
            tapIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            int piFlags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                piFlags |= PendingIntent.FLAG_IMMUTABLE;
            }
            PendingIntent pi = PendingIntent.getActivity(this, 101, tapIntent, piFlags);
            Notification.Builder builder;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                builder = new Notification.Builder(this, CHANNEL_NAV);
            } else {
                builder = new Notification.Builder(this).setPriority(Notification.PRIORITY_LOW);
            }
            NavService.applySmallNotificationIcon(builder);
            builder                .setContentTitle(title)
                .setContentText(body)
                .setOngoing(true)
                .setContentIntent(pi);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                builder.setVisibility(Notification.VISIBILITY_PUBLIC);
                builder.setColor(Color.parseColor("#10b981"));
            }
            Notification notif = builder.build();
            notif.flags |= Notification.FLAG_ONGOING_EVENT | Notification.FLAG_NO_CLEAR;
            nm.notify(NAV_ONGOING_NOTIF_ID, notif);
        } catch (Exception ignored) {}
    }

    private void cancelOngoingRouteNotification() {
        try {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) {
                nm.cancel(NAV_ONGOING_NOTIF_ID);
            }
        } catch (Exception ignored) {}
    }

    @SuppressLint("MissingPermission")
    private void startNativeLocationUpdates() {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED
                    && checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
                    return;
                }
            }
            if (nativeLocationManager == null) {
                nativeLocationManager = (LocationManager) getSystemService(Context.LOCATION_SERVICE);
            }
            if (nativeLocationManager == null) return;

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N && gnssStatusCallback == null) {
                gnssStatusCallback = new GnssStatus.Callback() {
                    @Override
                    public void onSatelliteStatusChanged(GnssStatus status) {
                        if (status == null) return;
                        int total = status.getSatelliteCount();
                        int used = 0;
                        for (int i = 0; i < total; i++) {
                            if (status.usedInFix(i)) used++;
                        }
                        gnssSatellitesVisibleCount = total;
                        gnssSatellitesUsedCount = used;
                    }
                };
                try {
                    nativeLocationManager.registerGnssStatusCallback(gnssStatusCallback);
                } catch (Exception ignored) {}
            }

            if (nativeLocationListener == null) {
                nativeLocationListener = new LocationListener() {
                    @Override
                    public void onLocationChanged(final Location loc) {
                        if (loc == null || !loc.hasAccuracy()) return;
                        final boolean isGps = LocationManager.GPS_PROVIDER.equals(loc.getProvider());
                        long ageMs = (SystemClock.elapsedRealtimeNanos() - loc.getElapsedRealtimeNanos()) / 1000000L;
                        if (ageMs > 5000L) return;
                        if (isGps) {
                            gpsLastFixElapsedMs = SystemClock.elapsedRealtime();
                        } else if (SystemClock.elapsedRealtime() - gpsLastFixElapsedMs < 8000L) {
                            return;
                        }
                        lastGpsAccuracyMeters = loc.getAccuracy();
                        if (webView != null) {
                            final double lat = loc.getLatitude();
                            final double lon = loc.getLongitude();
                            final float acc = loc.getAccuracy();
                            final float spd = loc.hasSpeed() ? loc.getSpeed() : -1f;
                            final float brg = loc.hasBearing() ? loc.getBearing() : -1f;
                            final long ts = loc.getTime() > 0 ? loc.getTime() : System.currentTimeMillis();
                            final int gpsFlag = isGps ? 1 : 0;
                            webView.post(new Runnable() {
                                @Override
                                public void run() {
                                    try {
                                        if (isBgRouteTrackingActive && webView != null) {
                                            webView.resumeTimers();
                                        }
                                        webView.evaluateJavascript(
                                            "if(typeof window.__KLEV_ON_NATIVE_GPS_FIX__==='function'){window.__KLEV_ON_NATIVE_GPS_FIX__(" + lat + "," + lon + "," + acc + "," + spd + "," + brg + "," + ts + "," + gpsFlag + ");}",
                                            null
                                        );
                                    } catch (Exception ignored) {}
                                }
                            });
                        }
                    }
                    @Override public void onStatusChanged(String provider, int status, Bundle extras) {}
                    @Override public void onProviderEnabled(String provider) {}
                    @Override public void onProviderDisabled(String provider) {}
                };
                try {
                    if (nativeLocationManager.isProviderEnabled(LocationManager.GPS_PROVIDER)) {
                        nativeLocationManager.requestLocationUpdates(LocationManager.GPS_PROVIDER, 1000L, 0f, nativeLocationListener, Looper.getMainLooper());
                    }
                } catch (Exception ignored) {}
                try {
                    if (nativeLocationManager.isProviderEnabled(LocationManager.NETWORK_PROVIDER)) {
                        nativeLocationManager.requestLocationUpdates(LocationManager.NETWORK_PROVIDER, 2500L, 2.0f, nativeLocationListener, Looper.getMainLooper());
                    }
                } catch (Exception ignored) {}
            }
        } catch (Exception ignored) {}
    }

    private void stopNativeLocationUpdates() {
        try {
            if (nativeLocationManager != null && nativeLocationListener != null) {
                nativeLocationManager.removeUpdates(nativeLocationListener);
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N && nativeLocationManager != null && gnssStatusCallback != null) {
                nativeLocationManager.unregisterGnssStatusCallback(gnssStatusCallback);
            }
        } catch (Exception ignored) {}
        nativeLocationListener = null;
        gnssStatusCallback = null;
    }

    @Override
    protected void onResume() {
        super.onResume();
        isAppInForeground = true;
        try {
            getSharedPreferences("klev_bg_chat_prefs", Context.MODE_PRIVATE)
                .edit().putBoolean("app_in_foreground", true).apply();
        } catch (Exception ignored) {}
        try {
            if (webView != null) {
                webView.onResume();
                webView.resumeTimers();
            }
            startNativeLocationUpdates();
            if (compassWanted) startCompassSensor();
        } catch (Exception ignored) {}
    }

    @Override
    protected void onPause() {
        isAppInForeground = false;
        try {
            getSharedPreferences("klev_bg_chat_prefs", Context.MODE_PRIVATE)
                .edit().putBoolean("app_in_foreground", false).apply();
        } catch (Exception ignored) {}
        try {
            if (webView != null) {
                webView.evaluateJavascript("try{if(window.__klevFlushAllToNativeVault)window.__klevFlushAllToNativeVault();}catch(e){}", null);
            }
        } catch (Exception ignored) {}
        stopCompassSensor();
        super.onPause();
        if (!isBgRouteTrackingActive) stopNativeLocationUpdates();
        try {
            if (webView != null) {
                webView.onPause();
                if (!isBgRouteTrackingActive) {
                    webView.pauseTimers();
                } else {
                    webView.resumeTimers();
                }
            }
        } catch (Exception ignored) {}
    }

    @Override
    protected void onDestroy() {
        stopCompassSensor();
        releaseNavAudioFocus();
        releaseNativeRouteWakeLock();
        cancelOngoingRouteNotification();
        if (pendingGeoCallback != null) {
            try { pendingGeoCallback.invoke(pendingGeoOrigin, false, false); } catch (Exception ignored) {}
            pendingGeoCallback = null;
            pendingGeoOrigin = null;
        }
        if (pendingWebPermRequest != null) {
            try { pendingWebPermRequest.deny(); } catch (Exception ignored) {}
            pendingWebPermRequest = null;
        }
        try {
            if (nativeLocationManager != null && nativeLocationListener != null) {
                nativeLocationManager.removeUpdates(nativeLocationListener);
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N && nativeLocationManager != null && gnssStatusCallback != null) {
                nativeLocationManager.unregisterGnssStatusCallback(gnssStatusCallback);
            }
        } catch (Exception ignored) {}
        try {
            if (ttsEngine != null) {
                ttsEngine.stop();
                ttsEngine.shutdown();
                ttsEngine = null;
            }
        } catch (Exception ignored) {}
        if (Build.VERSION.SDK_INT >= 33 && backInvokedCallback != null) {
            try {
                getOnBackInvokedDispatcher().unregisterOnBackInvokedCallback(backInvokedCallback);
            } catch (Exception ignored) {}
        }
        try {
            if (webView != null) {
                android.view.ViewParent parent = webView.getParent();
                if (parent instanceof android.view.ViewGroup) {
                    ((android.view.ViewGroup) parent).removeView(webView);
                }
                webView.stopLoading();
                webView.removeJavascriptInterface("AndroidBridge");
                webView.removeJavascriptInterface("KlevAndroidNav");
                webView.setWebViewClient(null);
                webView.setWebChromeClient(null);
                webView.removeAllViews();
                webView.destroy();
                webView = null;
            }
        } catch (Exception ignored) {}
        super.onDestroy();
    }

    @Override
    public void onConfigurationChanged(android.content.res.Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        // При подключении/отключении Bluetooth-клавиатуры, наушников, повороте экрана или смене темы
        // НЕ пересоздаём Activity и НЕ перезагружаем WebView!
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (intent != null && intent.hasExtra("klev_notif_action_json")) {
            final String actJson = intent.getStringExtra("klev_notif_action_json");
            intent.removeExtra("klev_notif_action_json");
            if (actJson != null && !actJson.trim().isEmpty()) {
                pendingNotifActionJson = actJson.trim();
                if (webView != null) {
                    webView.post(new Runnable() {
                        @Override
                        public void run() {
                            try {
                                String quoted = org.json.JSONObject.quote(actJson.trim());
                                webView.evaluateJavascript(
                                    "if(typeof window.__KLEV_HANDLE_NOTIFICATION_TAP__==='function'){window.__KLEV_HANDLE_NOTIFICATION_TAP__(" + quoted + ");}",
                                    null
                                );
                            } catch (Exception ignored) {}
                        }
                    });
                }
                return;
            }
        }
        if (intent != null && intent.getData() != null) {
            loadEntryUrlFromIntent(intent);
        }
    }

    private void loadEntryUrlFromIntent(Intent intent) {
        if (intent != null && intent.hasExtra("klev_notif_action_json")) {
            String actJson = intent.getStringExtra("klev_notif_action_json");
            if (actJson != null && !actJson.trim().isEmpty()) {
                pendingNotifActionJson = actJson.trim();
            }
        }
        String entryHtml = getPackageName().contains("admin") ? "kp-control-89.html" : "index.html";
        String baseUrl = VIRTUAL_ORIGIN + "/assets/www/" + entryHtml + "?v=2.9.3_r369_" + System.currentTimeMillis();
        if (intent != null && intent.getData() != null) {
            Uri data = intent.getData();
            String q = data.getEncodedQuery();
            String frag = data.getEncodedFragment();
            StringBuilder sb = new StringBuilder(baseUrl);
            if (q != null && !q.isEmpty()) {
                sb.append("&").append(q);
            }
            if (frag != null && !frag.isEmpty()) {
                sb.append("#").append(frag);
            }
            currentWebViewUrl = sb.toString();
            webView.loadUrl(sb.toString());
        } else {
            currentWebViewUrl = baseUrl;
            webView.loadUrl(baseUrl);
        }
    }

    private void requestStartupPermissionsIfNeeded() {
        // Этап 5 (Just-in-Time): при старте запрашиваем только базовую геолокацию и уведомления.
        // Камера (CAMERA) и Галерея (READ_MEDIA_IMAGES) запрашиваются только при вызове Ихтио-Сканера или прикреплении фото в Журнал,
        // а фоновая геолокация (ACCESS_BACKGROUND_LOCATION) — только при запуске записи маршрута Фазы 3.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            List<String> needed = new ArrayList<>();
            if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
                needed.add(Manifest.permission.ACCESS_FINE_LOCATION);
                needed.add(Manifest.permission.ACCESS_COARSE_LOCATION);
            }
            if (Build.VERSION.SDK_INT >= 33) {
                if (checkSelfPermission(PERM_POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                    needed.add(PERM_POST_NOTIFICATIONS);
                }
            }
            if (!needed.isEmpty()) {
                requestPermissions(needed.toArray(new String[0]), REQ_PERMISSIONS);
            }
        }
    }

    private Intent createCameraCaptureIntentWithUri() {
        Intent camIntent = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
        pendingCameraPhotoUri = null;
        try {
            ContentValues values = new ContentValues();
            values.put(MediaStore.Images.Media.DISPLAY_NAME, "klev_scan_" + System.currentTimeMillis() + ".jpg");
            values.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                values.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES);
            }
            pendingCameraPhotoUri = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values);
            if (pendingCameraPhotoUri != null) {
                camIntent.putExtra(MediaStore.EXTRA_OUTPUT, pendingCameraPhotoUri);
            }
        } catch (Exception ignored) {
            pendingCameraPhotoUri = null;
        }
        return camIntent;
    }

    private void launchNativeCameraIntent() {
        try {
            Intent camIntent = createCameraCaptureIntentWithUri();
            startActivityForResult(camIntent, REQ_CAMERA_CAPTURE);
        } catch (Exception e) {
            try {
                Intent simpleCam = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
                pendingCameraPhotoUri = null;
                startActivityForResult(simpleCam, REQ_CAMERA_CAPTURE);
            } catch (Exception ex) {
                if (fileUploadCallback != null) {
                    fileUploadCallback.onReceiveValue(null);
                    fileUploadCallback = null;
                }
                Toast.makeText(this, "Не удалось открыть системную камеру устройства", Toast.LENGTH_SHORT).show();
            }
        }
    }

    private String bitmapToDataUrl(Bitmap bmp) {
        if (bmp == null) return null;
        try {
            int w = bmp.getWidth();
            int h = bmp.getHeight();
            int maxDim = 960;
            if (w > maxDim || h > maxDim) {
                float ratio = Math.min((float) maxDim / w, (float) maxDim / h);
                w = Math.max(64, Math.round(w * ratio));
                h = Math.max(64, Math.round(h * ratio));
                bmp = Bitmap.createScaledBitmap(bmp, w, h, true);
            }
            ByteArrayOutputStream baos = new ByteArrayOutputStream();
            bmp.compress(Bitmap.CompressFormat.JPEG, 84, baos);
            String b64 = Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP);
            return "data:image/jpeg;base64," + b64;
        } catch (Exception e) {
            return null;
        }
    }

    private String decodeUriToDataUrl(Uri uri) {
        if (uri == null) return null;
        try (InputStream is = getContentResolver().openInputStream(uri)) {
            if (is == null) return null;
            Bitmap bmp = BitmapFactory.decodeStream(is);
            return bitmapToDataUrl(bmp);
        } catch (Exception e) {
            return null;
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        startNativeLocationUpdates();
        if (requestCode == REQ_WEB_GEO_PERM || (requestCode == REQ_PERMISSIONS && pendingGeoCallback != null)) {
            if (pendingGeoCallback != null) {
                GeolocationPermissions.Callback cb = pendingGeoCallback;
                String orig = pendingGeoOrigin;
                pendingGeoCallback = null;
                pendingGeoOrigin = null;
                boolean locGranted = Build.VERSION.SDK_INT < Build.VERSION_CODES.M
                    || checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
                    || checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
                try {
                    cb.invoke(orig, locGranted, false);
                } catch (Exception ignored) {}
            }
            if (requestCode == REQ_WEB_GEO_PERM) return;
        }
        if (requestCode == REQ_WEB_CAM_PERM || ((requestCode == REQ_CAMERA_PERM || requestCode == REQ_PERMISSIONS) && pendingWebPermRequest != null)) {
            if (pendingWebPermRequest != null) {
                PermissionRequest req = pendingWebPermRequest;
                pendingWebPermRequest = null;
                boolean camGranted = Build.VERSION.SDK_INT < Build.VERSION_CODES.M
                    || checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED;
                try {
                    if (camGranted) {
                        req.grant(req.getResources());
                    } else {
                        req.deny();
                    }
                } catch (Exception ignored) {}
            }
            if (requestCode == REQ_WEB_CAM_PERM) return;
        }
        if (requestCode == 5102) {
            if (Build.VERSION.SDK_INT >= 29 && checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED) {
                // ActivityCompat.requestPermissions(MainActivity.this, new String[]{Manifest.permission.ACCESS_BACKGROUND_LOCATION}, 5101);
                requestPermissions(new String[]{Manifest.permission.ACCESS_BACKGROUND_LOCATION}, 5101);
            } else if (webView != null) {
                webView.post(() -> {
                    try {
                        webView.evaluateJavascript("window.dispatchEvent(new CustomEvent('klev:bg-location-permission-result', { detail: { granted: false } }));", null);
                    } catch (Exception ignored) {}
                });
            }
            return;
        }
        if (requestCode == 5101) {
            final boolean bgGranted = (Build.VERSION.SDK_INT >= 29)
                ? (checkSelfPermission(Manifest.permission.ACCESS_BACKGROUND_LOCATION) == PackageManager.PERMISSION_GRANTED)
                : (Build.VERSION.SDK_INT < Build.VERSION_CODES.M || checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED);
            if (webView != null) {
                webView.post(() -> {
                    try {
                        webView.evaluateJavascript("window.dispatchEvent(new CustomEvent('klev:bg-location-permission-result', { detail: { granted: " + (bgGranted ? "true" : "false") + " } }));", null);
                    } catch (Exception ignored) {}
                });
            }
            return;
        }
        if (requestCode == REQ_CAMERA_PERM || requestCode == REQ_PERMISSIONS) {
            if (pendingCameraLaunchAfterPerm) {
                pendingCameraLaunchAfterPerm = false;
                boolean camGranted = true;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    camGranted = checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED;
                }
                if (camGranted) {
                    launchNativeCameraIntent();
                } else {
                    if (fileUploadCallback != null) {
                        fileUploadCallback.onReceiveValue(null);
                        fileUploadCallback = null;
                    }
                    Toast.makeText(this, "Разрешите доступ к Камере в настройках приложения", Toast.LENGTH_LONG).show();
                }
            }
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_CAMERA_CAPTURE) {
            if (resultCode == Activity.RESULT_OK) {
                String dataUrl = null;
                if (pendingCameraPhotoUri != null) {
                    dataUrl = decodeUriToDataUrl(pendingCameraPhotoUri);
                }
                if (dataUrl == null && data != null && data.getData() != null) {
                    dataUrl = decodeUriToDataUrl(data.getData());
                }
                if (dataUrl == null && data != null && data.getExtras() != null) {
                    Object rawBmp = data.getExtras().get("data");
                    if (rawBmp instanceof Bitmap) {
                        dataUrl = bitmapToDataUrl((Bitmap) rawBmp);
                    }
                }
                if (fileUploadCallback != null) {
                    if (pendingCameraPhotoUri != null) {
                        fileUploadCallback.onReceiveValue(new Uri[]{pendingCameraPhotoUri});
                    } else if (data != null && data.getData() != null) {
                        fileUploadCallback.onReceiveValue(new Uri[]{data.getData()});
                    } else {
                        fileUploadCallback.onReceiveValue(null);
                    }
                    fileUploadCallback = null;
                }
                if (dataUrl != null && webView != null) {
                    final String safeDataUrl = dataUrl;
                    webView.post(new Runnable() {
                        @Override
                        public void run() {
                            String quotedDataUrl = org.json.JSONObject.quote(safeDataUrl);
                            webView.evaluateJavascript(
                                "if (typeof window.__KLEV_ON_NATIVE_CAMERA_PHOTO__ === 'function') { window.__KLEV_ON_NATIVE_CAMERA_PHOTO__(" + quotedDataUrl + "); }",
                                null
                            );
                        }
                    });
                }
            } else {
                if (pendingCameraPhotoUri != null) {
                    try { getContentResolver().delete(pendingCameraPhotoUri, null, null); } catch (Exception ignored) {}
                    pendingCameraPhotoUri = null;
                }
                if (fileUploadCallback != null) {
                    fileUploadCallback.onReceiveValue(null);
                    fileUploadCallback = null;
                }
            }
            return;
        }

        if (requestCode == REQ_FILE_CHOOSER && fileUploadCallback != null) {
            Uri[] results = null;
            if (resultCode == Activity.RESULT_OK) {
                if (data != null && data.getData() != null) {
                    results = new Uri[]{data.getData()};
                } else if (data != null && data.getClipData() != null) {
                    ClipData clip = data.getClipData();
                    int count = clip.getItemCount();
                    results = new Uri[count];
                    for (int i = 0; i < count; i++) {
                        results[i] = clip.getItemAt(i).getUri();
                    }
                } else if (pendingCameraPhotoUri != null) {
                    results = new Uri[]{pendingCameraPhotoUri};
                }
            }
            if (results == null) {
                results = WebChromeClient.FileChooserParams.parseResult(resultCode, data);
            }
            fileUploadCallback.onReceiveValue(results);
            fileUploadCallback = null;
        }
    }

    private void handleAppBackGesture() {
        if (webView == null) {
            finish();
            return;
        }
        webView.evaluateJavascript(
            "(function(){ try { if (typeof window.__KLEV_HANDLE_BACK__ === 'function') { return window.__KLEV_HANDLE_BACK__('android') ? 'HANDLED' : 'ROOT'; } } catch(e){} return 'ROOT'; })()",
            new ValueCallback<String>() {
                @Override
                public void onReceiveValue(String value) {
                    if (value != null && value.contains("HANDLED")) {
                        return;
                    }
                    String curUrl = (webView != null) ? webView.getUrl() : null;
                    if (curUrl == null || curUrl.isEmpty()) {
                        curUrl = currentWebViewUrl;
                    }
                    boolean isSpaOrigin = (curUrl != null && curUrl.startsWith("https://" + VIRTUAL_HOST));
                    if (!isSpaOrigin && webView != null && webView.canGoBack()) {
                        webView.goBack();
                        return;
                    }
                    long now = System.currentTimeMillis();
                    if (now - lastRootBackPressMs < 2200L) {
                        finish();
                    } else {
                        lastRootBackPressMs = now;
                        Toast.makeText(MainActivity.this, "Смахните «Назад» ещё раз для выхода из приложения", Toast.LENGTH_SHORT).show();
                    }
                }
            }
        );
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        handleAppBackGesture();
    }
}
