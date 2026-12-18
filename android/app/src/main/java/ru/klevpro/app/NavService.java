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
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.NetworkRequest;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.speech.tts.TextToSpeech;
import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import android.util.Base64;
import java.math.BigInteger;
import java.nio.charset.StandardCharsets;
import java.security.KeyFactory;
import java.security.PublicKey;
import java.security.SecureRandom;
import java.security.spec.MGF1ParameterSpec;
import java.security.spec.RSAPublicKeySpec;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.OAEPParameterSpec;
import javax.crypto.spec.PSource;
import javax.crypto.spec.SecretKeySpec;
import java.util.ArrayList;
import java.util.List;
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
    private static final String WORKER_E2E1_RSA_N_B64U = "uUKdVSoSUA9nkx2CN0M56samAgYJI4LmM09ToPoDv20IHKO-PjY-I9kmqT6a7Dqzg4UeYKmA66Bw8qH6NKYdaO_oohiAE_F3q3h5U7xnuTxGpeJvOvniCoEbjMsfQwZ2NhKA8HWI1LEUURLRdOpu1iuLjkgFVgfz9-jmAtzDyxmi0L2Dew8cBkZNSL47hJeVWCzcJhgBPWKl4r-LOBZedge-Ve3L37fmPDykxMNDCk_JSgFtw05R31_5it3rnH_paqMPOliSd5APNkHCEdktKR9KujMXB76BFhQ2cRy5XNe7647Xdj0IY39sxKbAHtFjZmdAptXHrpNRP6aeUka0Gw";
    private static final String WORKER_E2E1_RSA_E_B64U = "AQAB";
    private static volatile PublicKey cachedWorkerRsaPubKey = null;
    private static final long POLL_INTERVAL_MS = 20000L;
    private static volatile long lastPollCompletedTs = 0L;
    private static final AtomicBoolean POLLER_STARTED = new AtomicBoolean(false);
    private static final AtomicBoolean POLL_IN_FLIGHT = new AtomicBoolean(false);
    private static final AtomicInteger BG_NOTIF_SEQ = new AtomicInteger(7000);
    private static final ExecutorService BG_EXECUTOR = Executors.newSingleThreadExecutor();
    private static Handler bgHandler;
    private static final AtomicBoolean NET_CB_REGISTERED = new AtomicBoolean(false);
    private static volatile ConnectivityManager.NetworkCallback registeredNetCallback = null;
    private static volatile TextToSpeech bgSosTts;
    private static volatile long lastNetPollTriggerTs = 0L;

    private static final String[] GATEWAY_CASCADE = new String[]{
        "direct_primary",
        "direct_worker",
        "relay_hexlet_raw",
        "relay_hexlet_json",
        "relay_vercel_seven",
        "relay_everyorigin"
    };

    private static class PollHttpResult {
        final String body;
        final String gateway;
        final String error;

        PollHttpResult(String body, String gateway, String error) {
            this.body = body;
            this.gateway = gateway;
            this.error = error;
        }
    }

    private static void registerNetworkRecoveryCallback(final Context appCtx) {
        if (appCtx == null || !NET_CB_REGISTERED.compareAndSet(false, true)) return;
        try {
            ConnectivityManager cm = (ConnectivityManager) appCtx.getSystemService(Context.CONNECTIVITY_SERVICE);
            if (cm == null) {
                NET_CB_REGISTERED.set(false);
                return;
            }
            ConnectivityManager.NetworkCallback cb = new ConnectivityManager.NetworkCallback() {
                @Override
                public void onAvailable(Network network) {
                    long now = System.currentTimeMillis();
                    if (now - lastNetPollTriggerTs < 15000L) return;
                    lastNetPollTriggerTs = now;
                    triggerBackgroundChatPollNow(appCtx);
                }
            };
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                cm.registerDefaultNetworkCallback(cb);
            } else {
                NetworkRequest req = new NetworkRequest.Builder()
                    .addCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
                    .build();
                cm.registerNetworkCallback(req, cb);
            }
            registeredNetCallback = cb;
        } catch (Exception ignored) {
            NET_CB_REGISTERED.set(false);
        }
    }

    public static void ensureBackgroundChatPoller(final Context context) {
        if (context == null) return;
        final Context appCtx = context.getApplicationContext();
        registerNetworkRecoveryCallback(appCtx);
        BgPollAlarmReceiver.scheduleNextAlarm(appCtx);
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
        triggerBackgroundChatPollWithCallback(appCtx, null);
    }

    public static void triggerBackgroundChatPollWithCallback(final Context appCtx, final Runnable onDone) {
        if (appCtx == null) {
            if (onDone != null) onDone.run();
            return;
        }
        if (!POLL_IN_FLIGHT.compareAndSet(false, true)) {
            if (onDone != null) onDone.run();
            return;
        }
        BG_EXECUTOR.execute(new Runnable() {
            @Override
            public void run() {
                try {
                    pollServerForNewChatMessages(appCtx);
                } catch (Exception ignored) {
                } finally {
                    POLL_IN_FLIGHT.set(false);
                    if (onDone != null) {
                        try {
                            onDone.run();
                        } catch (Exception ignored) {}
                    }
                }
            }
        });
    }

    private static PublicKey getWorkerRsaPublicKey() throws Exception {
        if (cachedWorkerRsaPubKey != null) return cachedWorkerRsaPubKey;
        byte[] nBytes = Base64.decode(WORKER_E2E1_RSA_N_B64U, Base64.URL_SAFE | Base64.NO_WRAP | Base64.NO_PADDING);
        byte[] eBytes = Base64.decode(WORKER_E2E1_RSA_E_B64U, Base64.URL_SAFE | Base64.NO_WRAP | Base64.NO_PADDING);
        RSAPublicKeySpec spec = new RSAPublicKeySpec(new BigInteger(1, nBytes), new BigInteger(1, eBytes));
        cachedWorkerRsaPubKey = KeyFactory.getInstance("RSA").generatePublic(spec);
        return cachedWorkerRsaPubKey;
    }

    private static String bytesToHexUpper(byte[] bytes) {
        StringBuilder sb = new StringBuilder(bytes.length * 2);
        for (byte b : bytes) {
            sb.append(String.format(Locale.ROOT, "%02X", b & 0xFF));
        }
        return sb.toString();
    }

    private static String b64UrlNoPad(byte[] bytes) {
        return Base64.encodeToString(bytes, Base64.URL_SAFE | Base64.NO_WRAP | Base64.NO_PADDING);
    }

    private static final class E2E1Session {
        final String e2eParam;
        final byte[] respKeyBytes;
        E2E1Session(String e2eParam, byte[] respKeyBytes) {
            this.e2eParam = e2eParam;
            this.respKeyBytes = respKeyBytes;
        }
    }

    private static E2E1Session buildE2E1Envelope(String origQueryWithQ, String authTokenHash, String deviceId) throws Exception {
        SecureRandom rng = new SecureRandom();
        byte[] respKeyBytes = new byte[32];
        byte[] nonceBytes = new byte[12];
        byte[] aesRaw = new byte[32];
        byte[] iv = new byte[12];
        rng.nextBytes(respKeyBytes);
        rng.nextBytes(nonceBytes);
        rng.nextBytes(aesRaw);
        rng.nextBytes(iv);

        JSONObject hdrs = new JSONObject();
        if (authTokenHash != null && !authTokenHash.isEmpty()) {
            hdrs.put("X-Auth-Token", authTokenHash);
        }
        if (deviceId != null && !deviceId.isEmpty()) {
            hdrs.put("X-Device-Id", deviceId);
        }
        JSONObject envPayload = new JSONObject();
        envPayload.put("v", 1);
        envPayload.put("m", "GET");
        envPayload.put("q", origQueryWithQ != null ? origQueryWithQ : "");
        envPayload.put("b", "");
        envPayload.put("h", hdrs);
        envPayload.put("rk", bytesToHexUpper(respKeyBytes));
        envPayload.put("ts", System.currentTimeMillis());
        envPayload.put("n", bytesToHexUpper(nonceBytes));

        byte[] plainBytes = envPayload.toString().getBytes(StandardCharsets.UTF_8);
        Cipher aes = Cipher.getInstance("AES/GCM/NoPadding");
        aes.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(aesRaw, "AES"), new GCMParameterSpec(128, iv));
        byte[] cipherBytes = aes.doFinal(plainBytes);

        OAEPParameterSpec oaepSpec = new OAEPParameterSpec(
            "SHA-256",
            "MGF1",
            MGF1ParameterSpec.SHA256,
            PSource.PSpecified.DEFAULT
        );
        Cipher rsa = Cipher.getInstance("RSA/ECB/OAEPPadding");
        rsa.init(Cipher.ENCRYPT_MODE, getWorkerRsaPublicKey(), oaepSpec);
        byte[] wrappedKey = rsa.doFinal(aesRaw);

        String e2eParam = "E2E1." + b64UrlNoPad(wrappedKey) + "." + b64UrlNoPad(iv) + "." + b64UrlNoPad(cipherBytes);
        return new E2E1Session(e2eParam, respKeyBytes);
    }

    private static String decryptE2E1ResponseBody(String e2eRespStr, byte[] respKeyBytes) throws Exception {
        if (e2eRespStr == null || !e2eRespStr.startsWith("E2E1.")) return null;
        String[] parts = e2eRespStr.split("\\.");
        if (parts.length != 3) return null;
        byte[] iv = Base64.decode(parts[1], Base64.URL_SAFE | Base64.NO_WRAP | Base64.NO_PADDING);
        byte[] cipherBytes = Base64.decode(parts[2], Base64.URL_SAFE | Base64.NO_WRAP | Base64.NO_PADDING);
        Cipher aes = Cipher.getInstance("AES/GCM/NoPadding");
        aes.init(Cipher.DECRYPT_MODE, new SecretKeySpec(respKeyBytes, "AES"), new GCMParameterSpec(128, iv));
        byte[] plain = aes.doFinal(cipherBytes);
        JSONObject decoded = new JSONObject(new String(plain, StandardCharsets.UTF_8));
        return decoded.optString("body", "").trim();
    }

    private static String fetchSingleGatewayBody(String gatewayKind, String innerWorkerUrl, String authTokenHash, String deviceId) {
        HttpURLConnection conn = null;
        try {
            String requestUrl;
            boolean unwrapContentsJson = false;
            boolean isDirect = "direct_primary".equals(gatewayKind) || "direct_worker".equals(gatewayKind);
            E2E1Session e2eSession = null;

            if (isDirect) {
                if ("direct_primary".equals(gatewayKind)) {
                    requestUrl = innerWorkerUrl.replace(DEFAULT_FALLBACK_API, DEFAULT_PRIMARY_API);
                } else {
                    requestUrl = innerWorkerUrl;
                }
            } else {
                // [r345 Security] Для публичных релеев оборачиваем запрос и X-Auth-Token в E2E1 (RSA-OAEP-2048 + AES-256-GCM)
                int qIdx = innerWorkerUrl.indexOf('?');
                String baseEndpoint = qIdx >= 0 ? innerWorkerUrl.substring(0, qIdx) : innerWorkerUrl;
                String origQuery = qIdx >= 0 ? innerWorkerUrl.substring(qIdx) : "";
                e2eSession = buildE2E1Envelope(origQuery, authTokenHash, deviceId);
                String e2eInnerUrl = baseEndpoint + "?e2e=" + URLEncoder.encode(e2eSession.e2eParam, "UTF-8") + "&_t=" + System.currentTimeMillis();
                String encodedInner = URLEncoder.encode(e2eInnerUrl, "UTF-8");
                if ("relay_hexlet_raw".equals(gatewayKind)) {
                    requestUrl = "https://allorigins.hexlet.app/raw?disableCache=true&url=" + encodedInner;
                } else if ("relay_hexlet_json".equals(gatewayKind)) {
                    requestUrl = "https://allorigins.hexlet.app/get?disableCache=true&url=" + encodedInner;
                    unwrapContentsJson = true;
                } else if ("relay_vercel_seven".equals(gatewayKind)) {
                    requestUrl = "https://corsproxy-seven.vercel.app/api?url=" + encodedInner;
                } else {
                    requestUrl = "https://every-origin.vercel.app/api/get?url=" + encodedInner + "&_t=" + System.currentTimeMillis();
                    unwrapContentsJson = true;
                }
            }

            URL url = new URL(requestUrl);
            conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("GET");
            conn.setConnectTimeout(isDirect ? 3200 : 4200);
            conn.setReadTimeout(isDirect ? 3200 : 4500);
            conn.setRequestProperty("Accept", "application/json, text/plain, */*");
            conn.setRequestProperty("Cache-Control", "no-cache");
            if (isDirect) {
                if (authTokenHash != null && !authTokenHash.isEmpty()) {
                    conn.setRequestProperty("X-Auth-Token", authTokenHash);
                }
                if (deviceId != null && !deviceId.isEmpty()) {
                    conn.setRequestProperty("X-Device-Id", deviceId);
                }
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
            String raw = sb.toString().trim();
            if (raw.isEmpty() || !raw.startsWith("{")) return null;

            if (unwrapContentsJson) {
                JSONObject wrapper = new JSONObject(raw);
                String contents = wrapper.optString("contents", "").trim();
                if (contents.isEmpty() || !contents.startsWith("{")) return null;
                raw = contents;
            }

            if (e2eSession != null) {
                JSONObject outer = new JSONObject(raw);
                String e2eResp = outer.optString("e2eResp", "").trim();
                if (e2eResp.isEmpty()) return null;
                raw = decryptE2E1ResponseBody(e2eResp, e2eSession.respKeyBytes);
                if (raw == null || raw.isEmpty() || !raw.startsWith("{")) return null;
            }

            JSONObject check = new JSONObject(raw);
            if (!check.has("packets") && !check.has("ok")) return null;
            return raw;
        } catch (Exception ignored) {
            return null;
        } finally {
            if (conn != null) {
                try { conn.disconnect(); } catch (Exception ignored) {}
            }
        }
    }

    private static PollHttpResult fetchPollJsonViaCascade(
        SharedPreferences prefs,
        String fisherId,
        String regionCode,
        String boxes,
        long lastTs,
        String authTokenHash,
        String deviceId
    ) {
        try {
            StringBuilder innerSb = new StringBuilder();
            innerSb.append(DEFAULT_FALLBACK_API)
                .append("/api/chat/poll?fid=").append(URLEncoder.encode(fisherId, "UTF-8"))
                .append("&viewer=").append(URLEncoder.encode(fisherId, "UTF-8"))
                .append("&region=").append(URLEncoder.encode(regionCode, "UTF-8"))
                .append("&boxes=").append(URLEncoder.encode(boxes, "UTF-8"))
                .append("&since=").append(lastTs)
                .append("&_t=").append(System.currentTimeMillis());
            // [r343 Security] Никогда не передаём authTokenHash и deviceId в открытом query URL
            // (через сторонние публичные релеи); токены отправляются только в заголовках direct HTTPS.
            String innerWorkerUrl = innerSb.toString();

            String lastGood = prefs != null ? prefs.getString("lastWorkingGateway", "") : "";
            List<String> order = new ArrayList<>();
            if (lastGood != null && !lastGood.isEmpty()) {
                order.add(lastGood);
            }
            for (String gw : GATEWAY_CASCADE) {
                if (!order.contains(gw)) {
                    order.add(gw);
                }
            }

            for (String gw : order) {
                String body = fetchSingleGatewayBody(gw, innerWorkerUrl, authTokenHash, deviceId);
                if (body != null) {
                    if (prefs != null) {
                        prefs.edit().putString("lastWorkingGateway", gw).apply();
                    }
                    return new PollHttpResult(body, gw, "");
                }
            }
            return new PollHttpResult(null, "", "all_gateways_failed");
        } catch (Exception e) {
            return new PollHttpResult(null, "", e.getClass().getSimpleName());
        }
    }

    private static void savePollDiagnostics(
        SharedPreferences prefs,
        boolean ok,
        String gateway,
        int packetsCount,
        int notifiedCount,
        String error
    ) {
        if (prefs == null) return;
        try {
            prefs.edit()
                .putLong("lastPollTs", System.currentTimeMillis())
                .putBoolean("lastPollOk", ok)
                .putString("lastPollGateway", gateway != null ? gateway : "")
                .putInt("lastPollPackets", packetsCount)
                .putInt("lastPollNotified", notifiedCount)
                .putString("lastPollError", error != null ? error : "")
                .apply();
        } catch (Exception ignored) {}
    }

    public static String getBackgroundPollDiagnosticsJson(Context ctx) {
        JSONObject out = new JSONObject();
        try {
            if (ctx == null) return out.toString();
            SharedPreferences prefs = ctx.getSharedPreferences(BG_CHAT_PREFS, Context.MODE_PRIVATE);
            String fid = prefs.getString("fisherId", "");
            String auth = prefs.getString("authTokenHash", "");
            boolean permGranted = true;
            if (Build.VERSION.SDK_INT >= 33) {
                permGranted = ctx.checkSelfPermission("android.permission.POST_NOTIFICATIONS") == PackageManager.PERMISSION_GRANTED;
            }
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            boolean osNotifsEnabled = nm == null || Build.VERSION.SDK_INT < Build.VERSION_CODES.N || nm.areNotificationsEnabled();

            out.put("fisherId", fid != null ? fid : "");
            out.put("hasAuth", auth != null && !auth.trim().isEmpty());
            out.put("bgMonitorEnabled", prefs.getBoolean("bg_monitor_enabled", false));
            out.put("notifPermGranted", permGranted && osNotifsEnabled);
            out.put("androidSdk", Build.VERSION.SDK_INT);
            out.put("lastAlarmTs", prefs.getLong("lastAlarmTs", 0L));
            out.put("lastPollTs", prefs.getLong("lastPollTs", 0L));
            out.put("lastPollOk", prefs.getBoolean("lastPollOk", false));
            out.put("lastPollGateway", prefs.getString("lastPollGateway", ""));
            out.put("lastWorkingGateway", prefs.getString("lastWorkingGateway", ""));
            out.put("lastPollPackets", prefs.getInt("lastPollPackets", 0));
            out.put("lastPollNotified", prefs.getInt("lastPollNotified", 0));
            out.put("lastPollError", prefs.getString("lastPollError", ""));
        } catch (Exception ignored) {}
        return out.toString();
    }

    public static boolean sendTestBackgroundNotification(Context ctx) {
        if (ctx == null) return false;
        if (Build.VERSION.SDK_INT >= 33 && ctx.checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) {
            return false;
        }
        postBackgroundChatNotification(
            ctx,
            "Клёв ПРО 2.0 • Тест фоновых уведомлений",
            "Системный канал уведомлений Android работает исправно.",
            "{\"category\":\"dm\",\"subTab\":\"chats\"}"
        );
        return true;
    }

    public static synchronized boolean pollServerForNewChatMessages(Context ctx) {
        if (ctx == null) return false;
        long nowCheck = System.currentTimeMillis();
        if (nowCheck - lastPollCompletedTs < 4000L) return true;
        SharedPreferences prefs = ctx.getSharedPreferences(BG_CHAT_PREFS, Context.MODE_PRIVATE);
        String fisherId = prefs.getString("fisherId", "");
        if (fisherId == null) fisherId = "";
        fisherId = fisherId.trim().toUpperCase(Locale.ROOT);
        if (fisherId.isEmpty() || fisherId.matches("^FP_\\d{2}RZ\\d{4}$")) {
            savePollDiagnostics(prefs, false, "", 0, 0, "guest_or_empty_id");
            return false;
        }

        String regionCode = prefs.getString("regionCode", "89");
        if (regionCode == null || regionCode.trim().isEmpty()) regionCode = "89";
        regionCode = regionCode.trim();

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
        PollHttpResult res = fetchPollJsonViaCascade(prefs, fisherId, regionCode, boxes, lastTs, authTokenHash, deviceId);
        if (res.body == null) {
            savePollDiagnostics(prefs, false, "", 0, 0, res.error);
            return false;
        }

        try {
            JSONObject json = new JSONObject(res.body);
            JSONArray packets = json.optJSONArray("packets");
            int totalPackets = packets != null ? packets.length() : 0;
            if (packets == null) {
                savePollDiagnostics(prefs, true, res.gateway, 0, 0, "");
                return true;
            }

            boolean isAppInForeground = prefs.getBoolean("app_in_foreground", false);
            java.util.LinkedHashSet<String> seenPacketIds = new java.util.LinkedHashSet<>();
            try {
                JSONArray seenArr = new JSONArray(prefs.getString("seenPacketIdsJson", "[]"));
                for (int si = 0; si < seenArr.length(); si++) {
                    String sid = seenArr.optString(si, "").trim();
                    if (!sid.isEmpty()) seenPacketIds.add(sid);
                }
            } catch (Exception ignored) {}

            JSONObject contactNames = new JSONObject();
            try {
                contactNames = new JSONObject(prefs.getString("contactNamesJson", "{}"));
            } catch (Exception ignored) {}

            long maxTs = lastTs;
            int notifiedCount = 0;
            boolean seenChanged = false;
            for (int i = 0; i < packets.length(); i++) {
                JSONObject pkt = packets.optJSONObject(i);
                if (pkt == null) continue;
                long ts = pkt.optLong("ts", 0L);
                if (ts > maxTs) maxTs = ts;
                String pktId = pkt.optString("id", "").trim();
                String senderId = pkt.optString("senderId", "").trim().toUpperCase(Locale.ROOT);
                if (senderId.isEmpty() || senderId.equals(fisherId)) continue;
                if (!pktId.isEmpty() && seenPacketIds.contains(pktId)) continue;
                if (ts <= lastTs) continue;

                String kind = pkt.optString("kind", "").trim().toLowerCase(Locale.ROOT);
                String pktBox = pkt.optString("channelId", pkt.optString("box", "")).trim().toUpperCase(Locale.ROOT);
                String senderDisplay = resolveSenderDisplayName(contactNames, senderId, pkt);

                if ("sos".equals(kind) || pktBox.startsWith("SOS_")) {
                    String sosTitle = "СИГНАЛ SOS НА ВОДЕ (" + senderDisplay + ")";
                    String sosBody = "Рыбак " + senderDisplay + " подал сигнал бедствия! Откройте Клёв ПРО 2.0 для просмотра координат.";
                    JSONObject sosAction = new JSONObject();
                    sosAction.put("category", "sos");
                    sosAction.put("subTab", "circle");
                    sosAction.put("senderId", senderId);
                    postBackgroundSosNotification(ctx, sosTitle, sosBody, sosAction.toString());
                    speakSosAlertInBackground(ctx, senderDisplay);
                    if (!pktId.isEmpty()) {
                        seenPacketIds.add(pktId);
                        seenChanged = true;
                    }
                    notifiedCount++;
                    continue;
                }

                boolean isDmBox = pktBox.startsWith("DM_");
                boolean isCrewBox = pktBox.startsWith("CREW_");
                boolean isChatKind = "dm_chat".equals(kind) || "crew_chat".equals(kind) || "chat".equals(kind);
                if (!isChatKind && !isDmBox && !isCrewBox) continue;

                if (isAppInForeground) {
                    continue;
                }

                boolean isCrew = "crew_chat".equals(kind) || isCrewBox;
                String crewKey = pkt.optString("crewKey", "");
                String channelId = isCrew
                    ? ("crew:" + (!crewKey.isEmpty() ? crewKey : ("REG-" + regionCode)))
                    : ("dm:" + (fisherId.compareTo(senderId) <= 0 ? (fisherId + ":" + senderId) : (senderId + ":" + fisherId)));

                String title = isCrew
                    ? ("Сообщение в чате Экипажа " + (!crewKey.isEmpty() ? crewKey : regionCode))
                    : ("Новое сообщение от " + senderDisplay);
                String body = "Откройте Клёв ПРО 2.0, чтобы прочитать сообщение в чате.";

                JSONObject actionObj = new JSONObject();
                actionObj.put("category", isCrew ? "crew" : "dm");
                actionObj.put("subTab", "chats");
                actionObj.put("channelId", channelId);

                postBackgroundChatNotification(ctx, title, body, actionObj.toString());
                if (!pktId.isEmpty()) {
                    seenPacketIds.add(pktId);
                    seenChanged = true;
                }
                notifiedCount++;
            }

            if (maxTs > lastTs || seenChanged) {
                SharedPreferences.Editor ed = prefs.edit();
                if (maxTs > lastTs) {
                    ed.putLong("lastNotifiedTs", maxTs);
                }
                if (seenChanged) {
                    List<String> list = new ArrayList<>(seenPacketIds);
                    if (list.size() > 150) {
                        list = list.subList(list.size() - 150, list.size());
                    }
                    JSONArray outArr = new JSONArray();
                    for (String s : list) outArr.put(s);
                    ed.putString("seenPacketIdsJson", outArr.toString());
                }
                ed.apply();
            }
            lastPollCompletedTs = System.currentTimeMillis();
            savePollDiagnostics(prefs, true, res.gateway, totalPackets, notifiedCount, "");
            return true;
        } catch (Exception e) {
            savePollDiagnostics(prefs, false, res.gateway, 0, 0, "parse_error");
            return false;
        }
    }

    private static android.graphics.drawable.Icon cachedSmallNotifIcon = null;

    public static void applySmallNotificationIcon(Notification.Builder builder) {
        if (builder == null) return;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            try {
                if (cachedSmallNotifIcon == null) {
                    int size = 64;
                    android.graphics.Bitmap bmp = android.graphics.Bitmap.createBitmap(size, size, android.graphics.Bitmap.Config.ARGB_8888);
                    android.graphics.Canvas canvas = new android.graphics.Canvas(bmp);
                    android.graphics.Paint paint = new android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG);
                    paint.setColor(Color.WHITE);
                    paint.setStyle(android.graphics.Paint.Style.STROKE);
                    paint.setStrokeWidth(4.5f);
                    canvas.drawCircle(32f, 32f, 25f, paint);

                    paint.setStyle(android.graphics.Paint.Style.FILL);
                    android.graphics.Path fish = new android.graphics.Path();
                    fish.moveTo(13f, 23f);
                    fish.lineTo(22f, 32f);
                    fish.lineTo(13f, 41f);
                    fish.close();
                    canvas.drawPath(fish, paint);

                    android.graphics.RectF body = new android.graphics.RectF(19f, 22f, 51f, 42f);
                    canvas.drawOval(body, paint);

                    paint.setXfermode(new android.graphics.PorterDuffXfermode(android.graphics.PorterDuff.Mode.CLEAR));
                    canvas.drawCircle(43f, 30f, 2.3f, paint);
                    paint.setXfermode(null);

                    cachedSmallNotifIcon = android.graphics.drawable.Icon.createWithBitmap(bmp);
                }
                builder.setSmallIcon(cachedSmallNotifIcon);
                return;
            } catch (Exception ignored) {}
        }
        builder.setSmallIcon(R.drawable.ic_launcher);
    }

    private static String resolveSenderDisplayName(JSONObject contactNames, String senderId, JSONObject pkt) {
        if (pkt != null) {
            String pktName = pkt.optString("senderName", "").trim();
            if (!pktName.isEmpty() && !pktName.equalsIgnoreCase(senderId)) {
                return pktName;
            }
        }
        if (contactNames != null && senderId != null && !senderId.isEmpty()) {
            String cached = contactNames.optString(senderId.trim().toUpperCase(Locale.ROOT), "").trim();
            if (!cached.isEmpty()) {
                return cached;
            }
        }
        return senderId != null && !senderId.isEmpty() ? senderId : "Рыболов";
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
            int notifId = 18000;
            try {
                if (actionJson != null && !actionJson.isEmpty()) {
                    JSONObject aj = new JSONObject(actionJson);
                    String sid = aj.optString("senderId", "");
                    if (!sid.isEmpty()) notifId = 18000 + Math.abs(sid.hashCode() % 1000);
                }
            } catch (Exception ignored) {}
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
            applySmallNotificationIcon(builder);
            builder                .setContentTitle(title)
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
            int notifId = 7000;
            try {
                if (actionJson != null && !actionJson.isEmpty()) {
                    JSONObject aj = new JSONObject(actionJson);
                    String cid = aj.optString("channelId", "");
                    if (!cid.isEmpty()) notifId = 7000 + Math.abs(cid.hashCode() % 10000);
                } else if (title != null && !title.isEmpty()) {
                    notifId = 7000 + Math.abs(title.hashCode() % 10000);
                }
            } catch (Exception ignored) {}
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
            applySmallNotificationIcon(builder);
            builder                .setContentTitle(title)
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

    private static void cleanupBackgroundResources(Context ctx) {
        try {
            if (bgHandler != null) {
                bgHandler.removeCallbacksAndMessages(null);
            }
        } catch (Exception ignored) {}
        POLLER_STARTED.set(false);
        try {
            ConnectivityManager.NetworkCallback cb = registeredNetCallback;
            registeredNetCallback = null;
            if (cb != null && ctx != null) {
                ConnectivityManager cm = (ConnectivityManager) ctx.getApplicationContext().getSystemService(Context.CONNECTIVITY_SERVICE);
                if (cm != null) {
                    cm.unregisterNetworkCallback(cb);
                }
            }
        } catch (Exception ignored) {}
        NET_CB_REGISTERED.set(false);
        try {
            TextToSpeech tts = bgSosTts;
            bgSosTts = null;
            if (tts != null) {
                tts.stop();
                tts.shutdown();
            }
        } catch (Exception ignored) {}
    }

    private void startBgGuardForeground() {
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
        Notification.Builder nb = (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O)
            ? new Notification.Builder(this, CHANNEL_BG_GUARD)
            : new Notification.Builder(this);
        nb.setContentTitle("Клёв ПРО 2.0 • мониторинг SOS и чатов")
            .setContentText("Фоновая служба активна для приёма экстренных сигналов")
            .setOngoing(true)
            .setContentIntent(pi);
        applySmallNotificationIcon(nb);
        Notification n = nb.build();
        try {
            if (Build.VERSION.SDK_INT >= 29) {
                startForeground(2001, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC);
            } else {
                startForeground(2001, n);
            }
        } catch (SecurityException | IllegalStateException e) {
            stopSelf();
        }
    }

    @Override
    public int onStartCommand(Intent i, int flags, int id) {
        if (i == null) {
            boolean bgMonitorEnabled = false;
            try {
                SharedPreferences prefs = getSharedPreferences(BG_CHAT_PREFS, Context.MODE_PRIVATE);
                bgMonitorEnabled = prefs.getBoolean("bg_monitor_enabled", false);
            } catch (Exception ignored) {}
            if (!bgMonitorEnabled) {
                stopSelf();
                return START_NOT_STICKY;
            }
            ensureBackgroundChatPoller(this);
            startBgGuardForeground();
            return START_STICKY;
        }

        String action = i.getAction();
        if (ACTION_STOP_BG_GUARD.equals(action)) {
            cleanupBackgroundResources(this);
            try {
                stopForeground(true);
            } catch (Exception ignored) {}
            stopSelf();
            return START_NOT_STICKY;
        }

        ensureBackgroundChatPoller(this);

        if (ACTION_START_BG_GUARD.equals(action)) {
            startBgGuardForeground();
            return START_STICKY;
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null && nm.getNotificationChannel("klev_pro_nav") == null) {
                NotificationChannel navCh = new NotificationChannel(
                    "klev_pro_nav",
                    "Навигация и ведение по маршруту в фоне",
                    NotificationManager.IMPORTANCE_LOW
                );
                navCh.setShowBadge(false);
                navCh.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
                nm.createNotificationChannel(navCh);
            }
        }
        Notification.Builder nbNav = (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O)
            ? new Notification.Builder(this, "klev_pro_nav")
            : new Notification.Builder(this);
        nbNav.setContentTitle("Клёв ПРО 2.0 • ведение по маршруту")
            .setOngoing(true);
        applySmallNotificationIcon(nbNav);
        Notification n = nbNav.build();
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
    public void onDestroy() {
        cleanupBackgroundResources(this);
        super.onDestroy();
    }

    private static void speakSosAlertInBackground(final Context ctx, final String senderId) {
        if (ctx == null) return;
        try {
            final Context appCtx = ctx.getApplicationContext();
            final String phrase = "Внимание! Сигнал СОС на воде от рыбака " + (senderId != null ? senderId : "");
            Handler mainH = new Handler(Looper.getMainLooper());
            mainH.post(new Runnable() {
                @Override
                public void run() {
                    try {
                        if (bgSosTts != null) {
                            speakWithBgTts(bgSosTts, phrase);
                            return;
                        }
                        bgSosTts = new TextToSpeech(appCtx, new TextToSpeech.OnInitListener() {
                            @Override
                            public void onInit(int status) {
                                if (status == TextToSpeech.SUCCESS && bgSosTts != null) {
                                    try {
                                        int res = bgSosTts.setLanguage(new Locale("ru", "RU"));
                                        if (res == TextToSpeech.LANG_MISSING_DATA || res == TextToSpeech.LANG_NOT_SUPPORTED) {
                                            bgSosTts.setLanguage(new Locale("ru"));
                                        }
                                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                                            bgSosTts.setAudioAttributes(new AudioAttributes.Builder()
                                                .setUsage(AudioAttributes.USAGE_ASSISTANCE_NAVIGATION_GUIDANCE)
                                                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                                                .build());
                                        }
                                        speakWithBgTts(bgSosTts, phrase);
                                    } catch (Exception ignored) {}
                                }
                            }
                        });
                    } catch (Exception ignored) {}
                }
            });
        } catch (Exception ignored) {}
    }

    private static void speakWithBgTts(TextToSpeech tts, String phrase) {
        if (tts == null || phrase == null || phrase.isEmpty()) return;
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                Bundle params = new Bundle();
                params.putInt(TextToSpeech.Engine.KEY_PARAM_STREAM, AudioManager.STREAM_MUSIC);
                params.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, 1.0f);
                tts.speak(phrase, TextToSpeech.QUEUE_FLUSH, params, "klev_bg_sos_" + System.currentTimeMillis());
            } else {
                java.util.HashMap<String, String> params = new java.util.HashMap<>();
                params.put(TextToSpeech.Engine.KEY_PARAM_STREAM, String.valueOf(AudioManager.STREAM_MUSIC));
                tts.speak(phrase, TextToSpeech.QUEUE_FLUSH, params);
            }
        } catch (Exception ignored) {}
    }

    private void handleFgsTimeout(int startId) {
        try {
            BgPollAlarmReceiver.scheduleNextAlarm(getApplicationContext());
            BgPollJobService.schedulePeriodicPoll(getApplicationContext());
            stopForeground(true);
        } catch (Exception ignored) {}
        stopSelf(startId);
    }

    @Override
    public void onTimeout(int startId) {
        handleFgsTimeout(startId);
    }

    // Android 15-18 (API 35+): без @Override для совместимости с compileSdk 34
    public void onTimeout(int startId, int fgsType) {
        handleFgsTimeout(startId);
    }

    @Override
    public IBinder onBind(Intent i) {
        return null;
    }
}
