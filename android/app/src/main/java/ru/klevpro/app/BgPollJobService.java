package ru.klevpro.app;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.os.Build;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class BgPollJobService extends JobService {
    private static final int JOB_ID = 4201;
    private static final long PERIOD_MS = 15L * 60L * 1000L;
    private static final ExecutorService JOB_EXECUTOR = Executors.newSingleThreadExecutor();

    public static void schedulePeriodicPoll(Context context) {
        if (context == null || Build.VERSION.SDK_INT < Build.VERSION_CODES.LOLLIPOP) return;
        try {
            Context appCtx = context.getApplicationContext();
            JobScheduler scheduler = (JobScheduler) appCtx.getSystemService(Context.JOB_SCHEDULER_SERVICE);
            if (scheduler == null) return;
            ComponentName cn = new ComponentName(appCtx, BgPollJobService.class);
            JobInfo.Builder builder = new JobInfo.Builder(JOB_ID, cn)
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                .setPersisted(true);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                builder.setPeriodic(PERIOD_MS, 5L * 60L * 1000L);
            } else {
                builder.setPeriodic(PERIOD_MS);
            }
            scheduler.schedule(builder.build());
        } catch (Exception ignored) {}
    }

    @Override
    public boolean onStartJob(final JobParameters params) {
        final Context appCtx = getApplicationContext();
        JOB_EXECUTOR.execute(new Runnable() {
            @Override
            public void run() {
                try {
                    NavService.pollServerForNewChatMessages(appCtx);
                } catch (Exception ignored) {
                } finally {
                    try {
                        jobFinished(params, false);
                    } catch (Exception ignored) {}
                }
            }
        });
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters params) {
        return true;
    }
}
