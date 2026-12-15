package ru.klevpro.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.PowerManager;
import android.os.SystemClock;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class BgPollAlarmReceiver extends BroadcastReceiver {
    public static final String ACTION_BG_POLL_ALARM = "ru.klevpro.app.ACTION_BG_POLL_ALARM";
    private static final int ALARM_REQ_CODE = 4202;
    private static final long ACTIVE_MONITOR_INTERVAL_MS = 30000L;
    private static final long ECO_MODE_INTERVAL_MS = 90000L;
    private static final ExecutorService ALARM_EXECUTOR = Executors.newSingleThreadExecutor();

    public static void scheduleNextAlarm(Context context) {
        if (context == null) return;
        try {
            Context appCtx = context.getApplicationContext();
            SharedPreferences prefs = appCtx.getSharedPreferences("klev_bg_chat_prefs", Context.MODE_PRIVATE);
            String fid = prefs.getString("fisherId", "");
            if (fid == null || fid.trim().isEmpty() || fid.trim().matches("^FP_\\d{2}RZ\\d{4}$")) {
                return;
            }
            boolean bgMonitor = prefs.getBoolean("bg_monitor_enabled", false);
            long delayMs = bgMonitor ? ACTIVE_MONITOR_INTERVAL_MS : ECO_MODE_INTERVAL_MS;

            AlarmManager am = (AlarmManager) appCtx.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;

            Intent intent = new Intent(appCtx, BgPollAlarmReceiver.class);
            intent.setAction(ACTION_BG_POLL_ALARM);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                flags |= PendingIntent.FLAG_IMMUTABLE;
            }
            PendingIntent pi = PendingIntent.getBroadcast(appCtx, ALARM_REQ_CODE, intent, flags);
            long triggerAt = SystemClock.elapsedRealtime() + delayMs;

            if (Build.VERSION.SDK_INT >= 31) {
                boolean canExact = false;
                try { canExact = am.canScheduleExactAlarms(); } catch (Exception ignored) {}
                if (bgMonitor && canExact) {
                    am.setExactAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, triggerAt, pi);
                } else {
                    am.setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, triggerAt, pi);
                }
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                if (bgMonitor) {
                    am.setExactAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, triggerAt, pi);
                } else {
                    am.setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, triggerAt, pi);
                }
            } else {
                am.set(AlarmManager.ELAPSED_REALTIME_WAKEUP, triggerAt, pi);
            }
        } catch (Exception ignored) {}
    }

    @Override
    public void onReceive(final Context context, Intent intent) {
        if (context == null) return;
        final Context appCtx = context.getApplicationContext();
        scheduleNextAlarm(appCtx);

        final PendingResult pendingResult = goAsync();
        PowerManager.WakeLock wakeLock = null;
        try {
            PowerManager pm = (PowerManager) appCtx.getSystemService(Context.POWER_SERVICE);
            if (pm != null) {
                wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "KlevPro::BgPollAlarmLock");
                wakeLock.setReferenceCounted(false);
                wakeLock.acquire(12000L);
            }
        } catch (Exception ignored) {}

        final PowerManager.WakeLock finalWakeLock = wakeLock;
        ALARM_EXECUTOR.execute(new Runnable() {
            @Override
            public void run() {
                try {
                    SharedPreferences prefs = appCtx.getSharedPreferences("klev_bg_chat_prefs", Context.MODE_PRIVATE);
                    prefs.edit().putLong("lastAlarmTs", System.currentTimeMillis()).apply();
                    NavService.pollServerForNewChatMessages(appCtx);
                } catch (Exception ignored) {
                } finally {
                    if (finalWakeLock != null) {
                        try {
                            if (finalWakeLock.isHeld()) finalWakeLock.release();
                        } catch (Exception ignored) {}
                    }
                    if (pendingResult != null) {
                        try { pendingResult.finish(); } catch (Exception ignored) {}
                    }
                }
            }
        });
    }
}
