package com.jir.rutin

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import androidx.core.content.ContextCompat

class HabitNotificationActionReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        val action = intent.action ?: return

        if (action == ACTION_HABIT_TOGGLE_SILENT) {
            HabitNativePrefs.toggleSilentMode(context)
            val refreshIntent = Intent(context, HabitAudioAlarmService::class.java).apply {
                this.action = HabitAudioAlarmService.ACTION_REFRESH_SILENT_NOTIFICATION
                intent.extras?.let { putExtras(it) }
            }
            ContextCompat.startForegroundService(context, refreshIntent)
            return
        }

        // Always stop the persistent looping notification sound and clear notification immediately
        HabitAudioAlarmService.stopAlarm(context)

        if (action == ACTION_HABIT_DISMISS) {
            return
        }

        val outcome = when (action) {
            ACTION_HABIT_SUCCESS -> "completed"
            ACTION_HABIT_FAIL -> "failed"
            else -> return
        }

        val alertId = intent.getStringExtra(HabitAudioAlarmService.EXTRA_ALERT_ID) ?: ""
        val taskId = intent.getStringExtra(HabitAudioAlarmService.EXTRA_TASK_ID) ?: ""
        val slotId = intent.getStringExtra(HabitAudioAlarmService.EXTRA_SLOT_ID) ?: ""
        val subtaskId = intent.getStringExtra(HabitAudioAlarmService.EXTRA_SUBTASK_ID) ?: ""
        val dateStr = intent.getStringExtra(HabitAudioAlarmService.EXTRA_DATE_STR) ?: ""
        val habitTitle = intent.getStringExtra(HabitAudioAlarmService.EXTRA_TITLE) ?: "Îro Dîsa"

        if (taskId.isNotBlank()) {
            HabitNativePrefs.enqueuePendingOutcome(
                context = context,
                taskId = taskId,
                slotId = slotId,
                subtaskId = subtaskId,
                dateStr = dateStr,
                outcome = outcome,
                alertId = alertId
            )

            // Notify active WebView bridge immediately if the app is alive
            val liveUpdate = Intent(ACTION_OUTCOME_RECORDED).apply {
                `package` = context.packageName
                putExtra(HabitAudioAlarmService.EXTRA_TASK_ID, taskId)
                putExtra(HabitAudioAlarmService.EXTRA_SLOT_ID, slotId)
                putExtra(HabitAudioAlarmService.EXTRA_SUBTASK_ID, subtaskId)
                putExtra(HabitAudioAlarmService.EXTRA_DATE_STR, dateStr)
                putExtra(EXTRA_OUTCOME_VALUE, outcome)
                putExtra(HabitAudioAlarmService.EXTRA_ALERT_ID, alertId)
            }
            context.sendBroadcast(liveUpdate)
        }

        // If Silent Mode is ON, ONLY stop sound, record outcome, and dismiss notification
        if (HabitNativePrefs.isSilentMode(context)) {
            return
        }

        // Resolve outcome-specific media (Success vs Fail)
        val extraUrl = if (outcome == "completed") {
            intent.getStringExtra(HabitAudioAlarmService.EXTRA_SUCCESS_MEDIA_URL)
        } else {
            intent.getStringExtra(HabitAudioAlarmService.EXTRA_FAIL_MEDIA_URL)
        }
        val extraKind = if (outcome == "completed") {
            intent.getStringExtra(HabitAudioAlarmService.EXTRA_SUCCESS_MEDIA_KIND)
        } else {
            intent.getStringExtra(HabitAudioAlarmService.EXTRA_FAIL_MEDIA_KIND)
        }
        val extraMediaTitle = if (outcome == "completed") {
            intent.getStringExtra(HabitAudioAlarmService.EXTRA_SUCCESS_MEDIA_TITLE)
        } else {
            intent.getStringExtra(HabitAudioAlarmService.EXTRA_FAIL_MEDIA_TITLE)
        }

        val resolvedMedia = if (!extraUrl.isNullOrBlank()) {
            OutcomeMediaEntry(
                url = extraUrl,
                kind = extraKind ?: "video",
                title = extraMediaTitle ?: ""
            )
        } else {
            HabitNativePrefs.getOutcomeMedia(
                context = context,
                taskId = taskId,
                slotId = slotId,
                subtaskId = subtaskId,
                outcome = outcome
            )
        }

        if (resolvedMedia != null && resolvedMedia.url.isNotBlank()) {
            OutcomeMediaLauncher.launchOutcomeMedia(
                context = context,
                habitTitle = habitTitle,
                outcome = outcome,
                media = resolvedMedia
            )
        }
    }

    companion object {
        const val ACTION_HABIT_SUCCESS = "com.jir.rutin.ACTION_HABIT_SUCCESS"
        const val ACTION_HABIT_FAIL = "com.jir.rutin.ACTION_HABIT_FAIL"
        const val ACTION_HABIT_TOGGLE_SILENT = "com.jir.rutin.ACTION_HABIT_TOGGLE_SILENT"
        const val ACTION_HABIT_DISMISS = "com.jir.rutin.ACTION_HABIT_DISMISS"
        const val ACTION_OUTCOME_RECORDED = "com.jir.rutin.ACTION_OUTCOME_RECORDED"
        const val EXTRA_OUTCOME_VALUE = "extra_outcome_value"
    }
}
