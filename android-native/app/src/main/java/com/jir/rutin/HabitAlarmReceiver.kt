package com.jir.rutin

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.content.ContextCompat
import kotlin.math.abs

class HabitAlarmReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        val serviceIntent = Intent(context, HabitAudioAlarmService::class.java).apply {
            putExtras(intent)
        }
        ContextCompat.startForegroundService(context, serviceIntent)
    }
}

object HabitAlarmScheduler {

    fun scheduleAlarms(context: Context, alarms: List<ScheduledHabitAlarm>): Int {
        val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return 0

        // Cancel previously scheduled alarms cleanly
        cancelAllAlarms(context)
        HabitNativePrefs.saveScheduledAlarms(context, alarms)

        val now = System.currentTimeMillis()
        val canExact = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            alarmManager.canScheduleExactAlarms()
        } else {
            true
        }

        var scheduledCount = 0
        alarms.forEach { alarm ->
            if (alarm.triggerAtMillis <= now + 1500L) return@forEach

            val requestCode = stableRequestCode(alarm.alertId)
            val intent = Intent(context, HabitAlarmReceiver::class.java).apply {
                putExtra(HabitAudioAlarmService.EXTRA_ALERT_ID, alarm.alertId)
                putExtra(HabitAudioAlarmService.EXTRA_TASK_ID, alarm.taskId)
                putExtra(HabitAudioAlarmService.EXTRA_SLOT_ID, alarm.slotId)
                putExtra(HabitAudioAlarmService.EXTRA_SUBTASK_ID, alarm.subtaskId)
                putExtra(HabitAudioAlarmService.EXTRA_DATE_STR, alarm.dateStr)
                putExtra(HabitAudioAlarmService.EXTRA_TITLE, alarm.title)
                putExtra(HabitAudioAlarmService.EXTRA_BODY, alarm.body)
                alarm.successMedia?.let { m ->
                    putExtra(HabitAudioAlarmService.EXTRA_SUCCESS_MEDIA_URL, m.url)
                    putExtra(HabitAudioAlarmService.EXTRA_SUCCESS_MEDIA_KIND, m.kind)
                    putExtra(HabitAudioAlarmService.EXTRA_SUCCESS_MEDIA_TITLE, m.title)
                }
                alarm.failMedia?.let { m ->
                    putExtra(HabitAudioAlarmService.EXTRA_FAIL_MEDIA_URL, m.url)
                    putExtra(HabitAudioAlarmService.EXTRA_FAIL_MEDIA_KIND, m.kind)
                    putExtra(HabitAudioAlarmService.EXTRA_FAIL_MEDIA_TITLE, m.title)
                }
            }

            val pending = PendingIntent.getBroadcast(
                context,
                requestCode,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )

            try {
                if (canExact) {
                    alarmManager.setExactAndAllowWhileIdle(
                        AlarmManager.RTC_WAKEUP,
                        alarm.triggerAtMillis,
                        pending
                    )
                } else {
                    alarmManager.setAndAllowWhileIdle(
                        AlarmManager.RTC_WAKEUP,
                        alarm.triggerAtMillis,
                        pending
                    )
                }
                scheduledCount++
            } catch (_: SecurityException) {
                alarmManager.setAndAllowWhileIdle(
                    AlarmManager.RTC_WAKEUP,
                    alarm.triggerAtMillis,
                    pending
                )
                scheduledCount++
            }
        }
        return scheduledCount
    }

    fun cancelAllAlarms(context: Context) {
        val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return
        val existing = HabitNativePrefs.getScheduledAlarms(context)
        existing.forEach { alarm ->
            val requestCode = stableRequestCode(alarm.alertId)
            val intent = Intent(context, HabitAlarmReceiver::class.java)
            val pending = PendingIntent.getBroadcast(
                context,
                requestCode,
                intent,
                PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE
            )
            if (pending != null) {
                alarmManager.cancel(pending)
                pending.cancel()
            }
        }
    }

    private fun stableRequestCode(id: String): Int {
        val code = abs(id.hashCode())
        return if (code == 0) 1 else code
    }
}
