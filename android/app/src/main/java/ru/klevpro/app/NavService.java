package ru.klevpro.app;

import android.annotation.SuppressLint;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.graphics.Color;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import org.json.JSONArray;
import org.json.JSONObject;

public class NavService extends Service {
    public static final String ACTION_START_BG_GUARD = "ru.klevpro.app.ACTION_START_BG_GUARD";
    public static final String ACTION_STOP_BG_GUARD = "ru.klevpro.app.ACTION_STOP_BG_GUARD";

    private static final String CHANNEL_ALERTS = "klev_pro_alerts";
    private static final String CHANNEL_SOS = "klev_pro_sos";
    private static final String CHANNEL_BG_GUARD = "klev_pro_bg_guard";
    private static final String BG_CHAT_PREFS = "klev_bg_chat_prefs";
    private static final String DEFAULT_PRIMARY_API = "https://klevpro.ru";
    private static final String DEFAULT_FALLBACK_API = "https://klevprohbot.thorantony82.workers.dev";
    private static final long POLL_INTERVAL_MS = 45000L;
    private static final AtomicBoolean POLLER_STARTED = new AtomicBoolean(false);
    private static final AtomicBoolean POLL_IN_FLIGHT = new AtomicBoolean(false);
    private static final AtomicInteger BG_NOTIF_SEQ = new AtomicInteger(7000);
    private static final ExecutorService BG_EXECUTOR = Executors.newSingleThreadExecutor();
    private static Handler bgHandler;

    public static void ensureBackgroundChatPoller(final Context context) {
        if (context == null) return;
        final Context appCtx = context.getApplicationContext();
        if (POLLER_STARTED.compareAndSet(false, true)) {
            bgHandler = new Handler(Looper.getMainLooper());
            final Runnable pollTask = new Runnable() {
                @Override
                public void run() {
                    triggerBackgroundChatPollNow(appCtx);
                    if (bgHandler != null) {
                        bgHandler.postDelayed(this, POLL_INTERVAL_MS);
                    }
                }
            };
            bgHandler.postDelayed(pollTask, 12000L);
        } else {
            triggerBackgroundChatPollNow(appCtx);
        }
    }

    public static void triggerBackgroundChatPollNow(final Context appCtx) {
        if (appCtx == null) return;
        if (!POLL_IN_FLIGHT.compareAndSet(false, true)) return;
        BG_EXECUTOR.execute(new Runnable() {
            @Override
            public void run() {
                try {
                    pollServerForNewChatMessages(appCtx);
                } catch (Exception ignored) {
                } finally {
                    POLL_IN_FLIGHT.set(false);
                }
            }
        });
    }

    private static String fetchPollJson(String apiBase, String fisherId, String regionCode, String boxes, long lastTs, String authTokenHash, String deviceId) {
        HttpURLConnection conn = null;
        try {
            StringBuilder urlSb = new StringBuilder();
            urlSb.append(apiBase)
                .append("/api/chat/poll?fid=").append(URLEncoder.encode(fisherId, "UTF-8"))
                .append("&viewer=").append(URLEncoder.encode(fisherId, "UTF-8"))
                .append("&region=").append(URLEncoder.encode(regionCode, "UTF-8"))
                .append("&boxes=").append(URLEncoder.encode(boxes, "UTF-8"))
                .append("&since=").append(lastTs);
            if (deviceId != null && !deviceId.isEmpty()) {
                urlSb.append("&deviceId=").append(URLEncoder.encode(deviceId, "UTF-8"));
            }
            URL url = new URL(urlSb.toString());
            conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("GET");
            conn.setConnectTimeout(6500);
            conn.setReadTimeout(6500);
            conn.setRequestProperty("Accept", "application/json");
            if (authTokenHash != null && !authTokenHash.isEmpty()) {
                conn.setRequestProperty("X-Auth-Token", authTokenHash);
            }
            if (deviceId != null && !deviceId.isEmpty()) {
                conn.setRequestProperty("X-Device-Id", deviceId);
            }
            int code = conn.getResponseCode();
            if (code != 200) return null;

            InputStream is = conn.getInputStream();
            BufferedReader reader = new BufferedReader(new InputStreamReader(is, StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            String line;
            while ((line = reader.readLine()) != null) {
                sb.append(line);
            }
            reader.close();
            return sb.toString();
        } catch (Exception ignored) {
            return null;
        } finally {
            if (conn != null) {
                try { conn.disconnect(); } catch (Exception ignored) {}
            }
        }
    }

    public static boolean pollServerForNewChatMessages(Context ctx) {
        if (ctx == null) return false;
        SharedPreferences prefs = ctx.getSharedPreferences(BG_CHAT_PREFS, Context.MODE_PRIVATE);
        String fisherId = prefs.getString("fisherId", "");
        if (fisherId == null) return false;
        fisherId = fisherId.trim().toUpperCase(Locale.ROOT);
        if (fisherId.isEmpty() || fisherId.matches("^FP_\\d{2}RZ\\d{4}$")) return false;

        String regionCode = prefs.getString("regionCode", "89");
        if (regionCode == null || regionCode.trim().isEmpty()) regionCode = "89";
        regionCode = regionCode.trim();

        String apiBase = prefs.getString("apiBase", DEFAULT_FALLBACK_API);
        if (apiBase == null || apiBase.trim().isEmpty()) {
            apiBase = DEFAULT_FALLBACK_API;
        }
        apiBase = apiBase.trim().replaceAll("/+$", "");

        String authTokenHash = prefs.getString("authTokenHash", "");
        if (authTokenHash == null) authTokenHash = "";
        authTokenHash = authTokenHash.trim();

        String deviceId = prefs.getString("deviceId", "");
        if (deviceId == null) deviceId = "";
        deviceId = deviceId.trim();

        long lastTs = prefs.getLong("lastNotifiedTs", 0L);
        if (lastTs <= 0L) {
            lastTs = System.currentTimeMillis() - 3600000L;
        }

        String boxes = "DM_" + fisherId + ",CREW_REG-" + regionCode + ",SOS_ALL,SOS_REG-" + regionCode;
        String rawResponse = fetchPollJson(apiBase, fisherId, regionCode, boxes, lastTs, authTokenHash, deviceId);
        if (rawResponse == null) {
            String fallbackApi = apiBase.contains("klevpro.ru") ? DEFAULT_FALLBACK_API : DEFAULT_PRIMARY_API;
            rawResponse = fetchPollJson(fallbackApi, fisherId, regionCode, boxes, lastTs, authTokenHash, deviceId);
        }
        if (rawResponse == null) return false;

        try {
            JSONObject json = new JSONObject(rawResponse);
            JSONArray packets = json.optJSONArray("packets");
            if (packets == null) return true;

            long maxTs = lastTs;
            for (int i = 0; i < packets.length(); i++) {
                JSONObject pkt = packets.optJSONObject(i);
                if (pkt == null) continue;
                long ts = pkt.optLong("ts", 0L);
                if (ts > maxTs) maxTs = ts;
                String senderId = pkt.optString("senderId", "").trim().toUpperCase(Locale.ROOT);
                if (senderId.isEmpty() || senderId.equals(fisherId)) continue;
                if (ts <= lastTs) continue;

                String kind = pkt.optString("kind", "").trim().toLowerCase(Locale.ROOT);
                String box = pkt.optString("box", "").trim().toUpperCase(Locale.ROOT);

                if ("sos".equals(kind) || box.startsWith("SOS_")) {
                    String sosTitle = "СИГНАЛ SOS НА ВОДЕ (" + senderId + ")";
                    String sosBody = "Рыбак " + senderId + " подал сигнал бедствия! Откройте Клёв ПРО 2.0 для просмотра координат.";
                    JSONObject sosAction = new JSONObject();
                    sosAction.put("category", "sos");
                    sosAction.put("subTab", "circle");
                    sosAction.put("senderId", senderId);
                    postBackgroundSosNotification(ctx, sosTitle, sosBody, sosAction.toString());
                    continue;
                }

                if (!"dm_chat".equals(kind) && !"crew_chat".equals(kind)) continue;

                boolean isCrew = "crew_chat".equals(kind);
                String crewKey = pkt.optString("crewKey", "");
                String channelId = isCrew
                    ? ("crew:" + (!crewKey.isEmpty() ? crewKey : ("REG-" + regionCode)))
                    : ("dm:" + (fisherId.compareTo(senderId) <= 0 ? (fisherId + ":" + senderId) : (senderId + ":" + fisherId)));

                String title = isCrew
                    ? ("Сообщение в чате Экипажа " + (!crewKey.isEmpty() ? crewKey : regionCode))
                    : ("Новое сообщение от " + senderId);
                String body = "Откройте Клёв ПРО 2.0, чтобы прочитать сообщение в чате.";

                JSONObject actionObj = new JSONObject();
                actionObj.put("category", isCrew ? "crew" : "dm");
                actionObj.put("subTab", "chats");
                actionObj.put("channelId", channelId);

                postBackgroundChatNotification(ctx, title, body, actionObj.toString());
            }

            if (maxTs > lastTs) {
                prefs.edit().putLong("lastNotifiedTs", maxTs).apply();
            }
            return true;
        } catch (Exception ignored) {
            return false;
        }
    }

    @SuppressLint("MissingPermission")
    private static void postBackgroundSosNotification(Context ctx, String title, String body, String actionJson) {
        try {
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;
            if (Build.VERSION.SDK_INT >= 33 && ctx.checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) {
                return;
            }
            long[] sosVib = new long[]{0L, 400L, 200L, 400L, 200L, 600L};
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                NotificationChannel ch = nm.getNotificationChannel(CHANNEL_SOS);
                if (ch == null) {
                    ch = new NotificationChannel(CHANNEL_SOS, "Клёв ПРО • Экстренные сигналы SOS", NotificationManager.IMPORTANCE_HIGH);
                    ch.enableVibration(true);
                    ch.setVibrationPattern(sosVib);
                    ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
                    nm.createNotificationChannel(ch);
                }
            }
            int notifId = BG_NOTIF_SEQ.incrementAndGet();
            Intent tapIntent = new Intent(ctx, MainActivity.class);
            tapIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_NEW_TASK);
            if (actionJson != null && !actionJson.isEmpty()) {
                tapIntent.putExtra("klev_notif_action_json", actionJson);
            }
            int piFlags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                piFlags |= PendingIntent.FLAG_IMMUTABLE;
            }
            PendingIntent pi = PendingIntent.getActivity(ctx, notifId, tapIntent, piFlags);

            Notification.Builder builder;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                builder = new Notification.Builder(ctx, CHANNEL_SOS);
            } else {
                builder = new Notification.Builder(ctx)
                    .setPriority(Notification.PRIORITY_MAX)
                    .setVibrate(sosVib)
                    .setDefaults(Notification.DEFAULT_SOUND);
            }
            builder.setSmallIcon(R.drawable.ic_launcher)
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(new Notification.BigTextStyle().bigText(body))
                .setAutoCancel(true)
                .setContentIntent(pi);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                builder.setCategory(Notification.CATEGORY_ALARM);
                builder.setVisibility(Notification.VISIBILITY_PUBLIC);
                builder.setColor(Color.parseColor("#dc2626"));
            }
            nm.notify(notifId, builder.build());
        } catch (Exception ignored) {}
    }

    @SuppressLint("MissingPermission")
    private static void postBackgroundChatNotification(Context ctx, String title, String body, String actionJson) {
        try {
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;
            if (Build.VERSION.SDK_INT >= 33 && ctx.checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) {
                return;
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                NotificationChannel ch = nm.getNotificationChannel(CHANNEL_ALERTS);
                if (ch == null) {
                    ch = new NotificationChannel(CHANNEL_ALERTS, "Клёв ПРО • Чаты и Круг", NotificationManager.IMPORTANCE_HIGH);
                    ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
                    nm.createNotificationChannel(ch);
                }
            }
            int notifId = BG_NOTIF_SEQ.incrementAndGet();
            Intent tapIntent = new Intent(ctx, MainActivity.class);
            tapIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_NEW_TASK);
            if (actionJson != null && !actionJson.isEmpty()) {
                tapIntent.putExtra("klev_notif_action_json", actionJson);
            }
            int piFlags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                piFlags |= PendingIntent.FLAG_IMMUTABLE;
            }
            PendingIntent pi = PendingIntent.getActivity(ctx, notifId, tapIntent, piFlags);

            Notification.Builder builder;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                builder = new Notification.Builder(ctx, CHANNEL_ALERTS);
            } else {
                builder = new Notification.Builder(ctx)
                    .setPriority(Notification.PRIORITY_HIGH)
                    .setDefaults(Notification.DEFAULT_ALL);
            }
            builder.setSmallIcon(R.drawable.ic_launcher)
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(new Notification.BigTextStyle().bigText(body))
                .setAutoCancel(true)
                .setContentIntent(pi);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                builder.setVisibility(Notification.VISIBILITY_PUBLIC);
                builder.setColor(Color.parseColor("#0284c7"));
            }
            nm.notify(notifId, builder.build());
        } catch (Exception ignored) {}
    }

    @Override
    public void onCreate() {
        super.onCreate();
        ensureBackgroundChatPoller(this);
    }

    @Override
    public int onStartCommand(Intent i, int flags, int id) {
        String action = i != null ? i.getAction() : null;
        if (ACTION_STOP_BG_GUARD.equals(action)) {
            try {
                stopForeground(true);
            } catch (Exception ignored) {}
            stopSelf();
            return START_NOT_STICKY;
        }

        ensureBackgroundChatPoller(this);

        if (ACTION_START_BG_GUARD.equals(action)) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
                if (nm != null && nm.getNotificationChannel(CHANNEL_BG_GUARD) == null) {
                    NotificationChannel ch = new NotificationChannel(CHANNEL_BG_GUARD, "Клёв ПРО • Фоновый мониторинг SOS", NotificationManager.IMPORTANCE_LOW);
                    ch.setShowBadge(false);
                    nm.createNotificationChannel(ch);
                }
            }
            Intent openIntent = new Intent(this, MainActivity.class);
            openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            int piFlags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                piFlags |= PendingIntent.FLAG_IMMUTABLE;
            }
            PendingIntent pi = PendingIntent.getActivity(this, 2001, openIntent, piFlags);
            Notification n;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                n = new Notification.Builder(this, CHANNEL_BG_GUARD)
                    .setContentTitle("Клёв ПРО 2.0 • мониторинг SOS и чатов")
                    .setContentText("Фоновая служба активна для приёма экстренных сигналов")
                    .setSmallIcon(R.drawable.ic_launcher)
                    .setOngoing(true)
                    .setContentIntent(pi)
                    .build();
            } else {
                n = new Notification.Builder(this)
                    .setContentTitle("Клёв ПРО 2.0 • мониторинг SOS и чатов")
                    .setContentText("Фоновая служба активна для приёма экстренных сигналов")
                    .setSmallIcon(R.drawable.ic_launcher)
                    .setOngoing(true)
                    .setContentIntent(pi)
                    .build();
            }
            try {
                if (Build.VERSION.SDK_INT >= 29) {
                    startForeground(2001, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC);
                } else {
                    startForeground(2001, n);
                }
            } catch (SecurityException | IllegalStateException e) {
                stopSelf();
            }
            return START_STICKY;
        }

        Notification n;
        if (Build.VERSION.SDK_INT >= 26) {
            n = new Notification.Builder(this, "klev_pro_nav")
                .setContentTitle("Клёв ПРО 2.0 • ведение по маршруту")
                .setSmallIcon(R.drawable.ic_launcher)
                .setOngoing(true)
                .build();
        } else {
            n = new Notification.Builder(this)
                .setContentTitle("Клёв ПРО 2.0 • ведение по маршруту")
                .setSmallIcon(R.drawable.ic_launcher)
                .setOngoing(true)
                .build();
        }
        try {
            if (Build.VERSION.SDK_INT >= 29) {
                startForeground(1999, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION);
            } else {
                startForeground(1999, n);
            }
        } catch (SecurityException | IllegalStateException e) {
            stopSelf();
        }
        return START_STICKY;
    }

    @Override
    public IBinder onBind(Intent i) {
        return null;
    }
}
