package com.jir.rutin

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat

class HabitAudioAlarmService : Service() {

    private var mediaPlayer: MediaPlayer? = null

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP_ALARM) {
            stopAlarmPlayback()
            stopSelf()
            return START_NOT_STICKY
        }

        val isSilentRefresh = intent?.action == ACTION_REFRESH_SILENT_NOTIFICATION

        val alertId = intent?.getStringExtra(EXTRA_ALERT_ID) ?: "alarm_${System.currentTimeMillis()}"
        val taskId = intent?.getStringExtra(EXTRA_TASK_ID) ?: ""
        val slotId = intent?.getStringExtra(EXTRA_SLOT_ID) ?: ""
        val subtaskId = intent?.getStringExtra(EXTRA_SUBTASK_ID) ?: ""
        val dateStr = intent?.getStringExtra(EXTRA_DATE_STR) ?: ""
        val title = intent?.getStringExtra(EXTRA_TITLE) ?: "Habit Reminder"
        val body = intent?.getStringExtra(EXTRA_BODY) ?: ""
        val successMediaUrl = intent?.getStringExtra(EXTRA_SUCCESS_MEDIA_URL) ?: ""
        val successMediaKind = intent?.getStringExtra(EXTRA_SUCCESS_MEDIA_KIND) ?: ""
        val successMediaTitle = intent?.getStringExtra(EXTRA_SUCCESS_MEDIA_TITLE) ?: ""
        val failMediaUrl = intent?.getStringExtra(EXTRA_FAIL_MEDIA_URL) ?: ""
        val failMediaKind = intent?.getStringExtra(EXTRA_FAIL_MEDIA_KIND) ?: ""
        val failMediaTitle = intent?.getStringExtra(EXTRA_FAIL_MEDIA_TITLE) ?: ""

        ensureNotificationChannel()

        val silentOn = HabitNativePrefs.isSilentMode(this)
        val notification = buildAlarmNotification(
            alertId = alertId,
            taskId = taskId,
            slotId = slotId,
            subtaskId = subtaskId,
            dateStr = dateStr,
            title = title,
            body = body,
            successMediaUrl = successMediaUrl,
            successMediaKind = successMediaKind,
            successMediaTitle = successMediaTitle,
            failMediaUrl = failMediaUrl,
            failMediaKind = failMediaKind,
            failMediaTitle = failMediaTitle,
            silentOn = silentOn
        )

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            ServiceCompat.startForeground(
                this,
                ALARM_NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
            )
        } else {
            startForeground(ALARM_NOTIFICATION_ID, notification)
        }

        val nm = getSystemService(NotificationManager::class.java)
        nm?.notify(ALARM_NOTIFICATION_ID, notification)

        if (isSilentRefresh) {
            if (silentOn) {
                stopAlarmPlayback()
            }
        } else {
            startLoopingAudio()
        }

        return START_NOT_STICKY
    }

    private fun ensureNotificationChannel() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val manager = getSystemService(NotificationManager::class.java) ?: return
        val labels = HabitNativePrefs.getLabels(this)
        val channel = NotificationChannel(
            CHANNEL_ID,
            labels.channelName,
            NotificationManager.IMPORTANCE_HIGH
        ).apply {
            description = labels.channelDesc
            // Sound is played smoothly in a continuous loop via MediaPlayer
            setSound(null, null)
            enableVibration(true)
            vibrationPattern = longArrayOf(0, 350, 200, 350)
            lockscreenVisibility = Notification.VISIBILITY_PUBLIC
        }
        manager.createNotificationChannel(channel)
    }

    private fun buildAlarmNotification(
        alertId: String,
        taskId: String,
        slotId: String,
        subtaskId: String,
        dateStr: String,
        title: String,
        body: String,
        successMediaUrl: String,
        successMediaKind: String,
        successMediaTitle: String,
        failMediaUrl: String,
        failMediaKind: String,
        failMediaTitle: String,
        silentOn: Boolean
    ): Notification {
        val labels = HabitNativePrefs.getLabels(this)

        val openAppIntent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
        }
        val openPendingIntent = PendingIntent.getActivity(
            this,
            901,
            openAppIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val successIntent = Intent(this, HabitNotificationActionReceiver::class.java).apply {
            action = HabitNotificationActionReceiver.ACTION_HABIT_SUCCESS
            putExtra(EXTRA_ALERT_ID, alertId)
            putExtra(EXTRA_TASK_ID, taskId)
            putExtra(EXTRA_SLOT_ID, slotId)
            putExtra(EXTRA_SUBTASK_ID, subtaskId)
            putExtra(EXTRA_DATE_STR, dateStr)
            putExtra(EXTRA_TITLE, title)
            putExtra(EXTRA_SUCCESS_MEDIA_URL, successMediaUrl)
            putExtra(EXTRA_SUCCESS_MEDIA_KIND, successMediaKind)
            putExtra(EXTRA_SUCCESS_MEDIA_TITLE, successMediaTitle)
        }
        val successPendingIntent = PendingIntent.getBroadcast(
            this,
            1001,
            successIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val failIntent = Intent(this, HabitNotificationActionReceiver::class.java).apply {
            action = HabitNotificationActionReceiver.ACTION_HABIT_FAIL
            putExtra(EXTRA_ALERT_ID, alertId)
            putExtra(EXTRA_TASK_ID, taskId)
            putExtra(EXTRA_SLOT_ID, slotId)
            putExtra(EXTRA_SUBTASK_ID, subtaskId)
            putExtra(EXTRA_DATE_STR, dateStr)
            putExtra(EXTRA_TITLE, title)
            putExtra(EXTRA_FAIL_MEDIA_URL, failMediaUrl)
            putExtra(EXTRA_FAIL_MEDIA_KIND, failMediaKind)
            putExtra(EXTRA_FAIL_MEDIA_TITLE, failMediaTitle)
        }
        val failPendingIntent = PendingIntent.getBroadcast(
            this,
            1002,
            failIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val toggleSilentIntent = Intent(this, HabitNotificationActionReceiver::class.java).apply {
            action = HabitNotificationActionReceiver.ACTION_HABIT_TOGGLE_SILENT
            putExtra(EXTRA_ALERT_ID, alertId)
            putExtra(EXTRA_TASK_ID, taskId)
            putExtra(EXTRA_SLOT_ID, slotId)
            putExtra(EXTRA_SUBTASK_ID, subtaskId)
            putExtra(EXTRA_DATE_STR, dateStr)
            putExtra(EXTRA_TITLE, title)
            putExtra(EXTRA_BODY, body)
            putExtra(EXTRA_SUCCESS_MEDIA_URL, successMediaUrl)
            putExtra(EXTRA_SUCCESS_MEDIA_KIND, successMediaKind)
            putExtra(EXTRA_SUCCESS_MEDIA_TITLE, successMediaTitle)
            putExtra(EXTRA_FAIL_MEDIA_URL, failMediaUrl)
            putExtra(EXTRA_FAIL_MEDIA_KIND, failMediaKind)
            putExtra(EXTRA_FAIL_MEDIA_TITLE, failMediaTitle)
        }
        val toggleSilentPendingIntent = PendingIntent.getBroadcast(
            this,
            1004,
            toggleSilentIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val dismissIntent = Intent(this, HabitNotificationActionReceiver::class.java).apply {
            action = HabitNotificationActionReceiver.ACTION_HABIT_DISMISS
            putExtra(EXTRA_ALERT_ID, alertId)
        }
        val dismissPendingIntent = PendingIntent.getBroadcast(
            this,
            1003,
            dismissIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val silentButtonLabel = if (silentOn) "Sessiz: AÇIK" else "Sessiz: KAPALI"

        val smallIconRes = resources.getIdentifier("ic_stat_cadence", "drawable", packageName)
            .takeIf { it != 0 } ?: applicationInfo.icon

        val notification = NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(smallIconRes)
            .setContentTitle(title)
            .setContentText(body.ifBlank { title })
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setContentIntent(openPendingIntent)
            .setDeleteIntent(dismissPendingIntent)
            .setAutoCancel(true)
            .setOnlyAlertOnce(silentOn)
            .addAction(
                NotificationCompat.Action.Builder(
                    0,
                    labels.successLabel,
                    successPendingIntent
                ).build()
            )
            .addAction(
                NotificationCompat.Action.Builder(
                    0,
                    labels.failLabel,
                    failPendingIntent
                ).build()
            )
            .addAction(
                NotificationCompat.Action.Builder(
                    0,
                    silentButtonLabel,
                    toggleSilentPendingIntent
                ).build()
            )
            .build()

        if (!silentOn) {
            notification.flags = notification.flags or Notification.FLAG_INSISTENT
        }
        return notification
    }

    private fun startLoopingAudio() {
        stopAlarmPlayback()

        val customUriStr = HabitNativePrefs.getCustomAlarmSoundUri(this)
        val fallbackUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
            ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)

        val targetUri = customUriStr?.let { runCatching { Uri.parse(it) }.getOrNull() } ?: fallbackUri
        if (targetUri == null) return

        val audioAttrs = AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
            .build()

        try {
            val player = MediaPlayer().apply {
                setAudioAttributes(audioAttrs)
                setDataSource(this@HabitAudioAlarmService, targetUri)
                isLooping = true
                setOnPreparedListener { mp -> mp.start() }
                setOnErrorListener { _, _, _ ->
                    if (targetUri != fallbackUri && fallbackUri != null) {
                        playFallbackTone(fallbackUri, audioAttrs)
                    }
                    true
                }
                prepareAsync()
            }
            mediaPlayer = player
        } catch (_: Exception) {
            if (targetUri != fallbackUri && fallbackUri != null) {
                playFallbackTone(fallbackUri, audioAttrs)
            }
        }
    }

    private fun playFallbackTone(uri: Uri, audioAttrs: AudioAttributes) {
        stopAlarmPlayback()
        runCatching {
            val fallbackPlayer = MediaPlayer().apply {
                setAudioAttributes(audioAttrs)
                setDataSource(this@HabitAudioAlarmService, uri)
                isLooping = true
                setOnPreparedListener { mp -> mp.start() }
                prepareAsync()
            }
            mediaPlayer = fallbackPlayer
        }
    }

    private fun stopAlarmPlayback() {
        mediaPlayer?.let { mp ->
            runCatching {
                if (mp.isPlaying) {
                    mp.stop()
                }
                mp.reset()
                mp.release()
            }
        }
        mediaPlayer = null
    }

    override fun onDestroy() {
        stopAlarmPlayback()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            stopForeground(STOP_FOREGROUND_REMOVE)
        } else {
            @Suppress("DEPRECATION")
            stopForeground(true)
        }
        super.onDestroy()
    }

    companion object {
        const val CHANNEL_ID = "cadence_reminders_looping"
        const val ALARM_NOTIFICATION_ID = 4401

        const val ACTION_STOP_ALARM = "com.jir.rutin.ACTION_STOP_ALARM"
        const val ACTION_REFRESH_SILENT_NOTIFICATION = "com.jir.rutin.ACTION_REFRESH_SILENT_NOTIFICATION"

        const val EXTRA_ALERT_ID = "extra_alert_id"
        const val EXTRA_TASK_ID = "extra_task_id"
        const val EXTRA_SLOT_ID = "extra_slot_id"
        const val EXTRA_SUBTASK_ID = "extra_subtask_id"
        const val EXTRA_DATE_STR = "extra_date_str"
        const val EXTRA_TITLE = "extra_title"
        const val EXTRA_BODY = "extra_body"
        const val EXTRA_SUCCESS_MEDIA_URL = "extra_success_media_url"
        const val EXTRA_SUCCESS_MEDIA_KIND = "extra_success_media_kind"
        const val EXTRA_SUCCESS_MEDIA_TITLE = "extra_success_media_title"
        const val EXTRA_FAIL_MEDIA_URL = "extra_fail_media_url"
        const val EXTRA_FAIL_MEDIA_KIND = "extra_fail_media_kind"
        const val EXTRA_FAIL_MEDIA_TITLE = "extra_fail_media_title"
        const val EXTRA_PREVIEW_ONLY = "extra_preview_only"

        fun stopAlarm(context: Context) {
            val stopIntent = Intent(context, HabitAudioAlarmService::class.java).apply {
                action = ACTION_STOP_ALARM
            }
            context.stopService(stopIntent)
            val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
            nm?.cancel(ALARM_NOTIFICATION_ID)
        }
    }
}
