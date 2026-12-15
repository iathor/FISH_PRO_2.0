package ru.klevpro.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

public class BgBootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (context == null || intent == null) return;
        String action = intent.getAction();
        if (!Intent.ACTION_BOOT_COMPLETED.equals(action)
            && !Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)
            && !"android.intent.action.QUICKBOOT_POWERON".equals(action)
            && !"com.htc.intent.action.QUICKBOOT_POWERON".equals(action)) {
            return;
        }
        Context appCtx = context.getApplicationContext();
        try {
            BgPollJobService.schedulePeriodicPoll(appCtx);
            BgPollAlarmReceiver.scheduleNextAlarm(appCtx);
        } catch (Exception ignored) {}

        // На Android 15+ (API 35+) запуск ForegroundService dataSync из BOOT_COMPLETED ограничен системой;
        // оборачиваем в try/catch, чтобы при отказе ОС эстафету без падения подхватывали AlarmManager и JobScheduler.
        try {
            SharedPreferences prefs = appCtx.getSharedPreferences("klev_bg_chat_prefs", Context.MODE_PRIVATE);
            boolean bgMonitor = prefs.getBoolean("bg_monitor_enabled", false);
            if (bgMonitor && Build.VERSION.SDK_INT < 35) {
                Intent svc = new Intent(appCtx, NavService.class);
                svc.setAction(NavService.ACTION_START_BG_GUARD);
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    appCtx.startForegroundService(svc);
                } else {
                    appCtx.startService(svc);
                }
            }
        } catch (Exception ignored) {}
    }
}
