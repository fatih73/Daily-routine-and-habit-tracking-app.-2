package com.jir.rutin

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

data class OutcomeMediaEntry(
    val url: String,
    val kind: String,
    val title: String
)

data class ScheduledHabitAlarm(
    val alertId: String,
    val taskId: String,
    val slotId: String,
    val subtaskId: String,
    val dateStr: String,
    val title: String,
    val body: String,
    val triggerAtMillis: Long,
    val successMedia: OutcomeMediaEntry?,
    val failMedia: OutcomeMediaEntry?
)

data class NotificationLabels(
    val successLabel: String = "Success",
    val failLabel: String = "Fail",
    val dismissLabel: String = "Dismiss",
    val channelName: String = "Habit Reminders",
    val channelDesc: String = "Persistent looping reminders with Success & Fail actions"
)

object HabitNativePrefs {
    private const val PREFS_NAME = "iro_disa_habit_native"
    private const val KEY_SOUND_URI = "custom_alarm_sound_uri"
    private const val KEY_SOUND_NAME = "custom_alarm_sound_name"
    private const val KEY_MEDIA_MAP = "habit_outcome_media_map"
    private const val KEY_ALARMS = "scheduled_habit_alarms"
    private const val KEY_PENDING_OUTCOMES = "pending_habit_outcomes"
    private const val KEY_LABELS = "notification_labels"
    private const val KEY_SILENT_MODE = "silent_mode_enabled"

    private fun prefs(context: Context) =
        context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    fun isSilentMode(context: Context): Boolean =
        prefs(context).getBoolean(KEY_SILENT_MODE, false)

    fun setSilentMode(context: Context, enabled: Boolean) {
        prefs(context).edit().putBoolean(KEY_SILENT_MODE, enabled).apply()
    }

    fun toggleSilentMode(context: Context): Boolean {
        val next = !isSilentMode(context)
        setSilentMode(context, next)
        return next
    }

    fun saveCustomAlarmSound(context: Context, uri: String?, name: String?) {
        prefs(context).edit().apply {
            if (uri.isNullOrBlank()) {
                remove(KEY_SOUND_URI)
                remove(KEY_SOUND_NAME)
            } else {
                putString(KEY_SOUND_URI, uri)
                putString(KEY_SOUND_NAME, name ?: "Custom Audio")
            }
            apply()
        }
    }

    fun getCustomAlarmSoundUri(context: Context): String? =
        prefs(context).getString(KEY_SOUND_URI, null)

    fun getCustomAlarmSoundName(context: Context): String? =
        prefs(context).getString(KEY_SOUND_NAME, null)

    fun saveLabels(context: Context, labels: NotificationLabels) {
        val obj = JSONObject().apply {
            put("successLabel", labels.successLabel)
            put("failLabel", labels.failLabel)
            put("dismissLabel", labels.dismissLabel)
            put("channelName", labels.channelName)
            put("channelDesc", labels.channelDesc)
        }
        prefs(context).edit().putString(KEY_LABELS, obj.toString()).apply()
    }

    fun getLabels(context: Context): NotificationLabels {
        val raw = prefs(context).getString(KEY_LABELS, null) ?: return NotificationLabels()
        return try {
            val obj = JSONObject(raw)
            NotificationLabels(
                successLabel = obj.optString("successLabel", "Success").ifBlank { "Success" },
                failLabel = obj.optString("failLabel", "Fail").ifBlank { "Fail" },
                dismissLabel = obj.optString("dismissLabel", "Dismiss").ifBlank { "Dismiss" },
                channelName = obj.optString("channelName", "Habit Reminders").ifBlank { "Habit Reminders" },
                channelDesc = obj.optString("channelDesc", "Persistent habit reminders").ifBlank { "Persistent habit reminders" }
            )
        } catch (_: Exception) {
            NotificationLabels()
        }
    }

    fun saveOutcomeMediaMap(context: Context, mediaMapJson: String) {
        prefs(context).edit().putString(KEY_MEDIA_MAP, mediaMapJson).apply()
    }

    fun getOutcomeMedia(
        context: Context,
        taskId: String,
        slotId: String,
        subtaskId: String,
        outcome: String
    ): OutcomeMediaEntry? {
        val raw = prefs(context).getString(KEY_MEDIA_MAP, null) ?: return null
        return try {
            val map = JSONObject(raw)
            val candidateKeys = buildList {
                if (subtaskId.isNotBlank()) add("${taskId}::sub::${subtaskId}")
                if (slotId.isNotBlank()) add("${taskId}::slot::${slotId}")
                add("${taskId}::__general__")
            }
            val fieldPrefix = if (outcome == "completed") "success" else "fail"
            for (key in candidateKeys) {
                val entry = map.optJSONObject(key) ?: continue
                val mediaObj = entry.optJSONObject(fieldPrefix) ?: continue
                val url = mediaObj.optString("url", "")
                if (url.isNotBlank()) {
                    return OutcomeMediaEntry(
                        url = url,
                        kind = mediaObj.optString("kind", "video"),
                        title = mediaObj.optString("title", "")
                    )
                }
            }
            null
        } catch (_: Exception) {
            null
        }
    }

    fun saveScheduledAlarms(context: Context, alarms: List<ScheduledHabitAlarm>) {
        val arr = JSONArray()
        alarms.forEach { alarm ->
            val obj = JSONObject().apply {
                put("alertId", alarm.alertId)
                put("taskId", alarm.taskId)
                put("slotId", alarm.slotId)
                put("subtaskId", alarm.subtaskId)
                put("dateStr", alarm.dateStr)
                put("title", alarm.title)
                put("body", alarm.body)
                put("triggerAtMillis", alarm.triggerAtMillis)
                alarm.successMedia?.let { m ->
                    put("successMedia", JSONObject().apply {
                        put("url", m.url)
                        put("kind", m.kind)
                        put("title", m.title)
                    })
                }
                alarm.failMedia?.let { m ->
                    put("failMedia", JSONObject().apply {
                        put("url", m.url)
                        put("kind", m.kind)
                        put("title", m.title)
                    })
                }
            }
            arr.put(obj)
        }
        prefs(context).edit().putString(KEY_ALARMS, arr.toString()).apply()
    }

    fun getScheduledAlarms(context: Context): List<ScheduledHabitAlarm> {
        val raw = prefs(context).getString(KEY_ALARMS, null) ?: return emptyList()
        return try {
            val arr = JSONArray(raw)
            buildList {
                for (i in 0 until arr.length()) {
                    val obj = arr.optJSONObject(i) ?: continue
                    add(
                        ScheduledHabitAlarm(
                            alertId = obj.optString("alertId"),
                            taskId = obj.optString("taskId"),
                            slotId = obj.optString("slotId"),
                            subtaskId = obj.optString("subtaskId"),
                            dateStr = obj.optString("dateStr"),
                            title = obj.optString("title"),
                            body = obj.optString("body"),
                            triggerAtMillis = obj.optLong("triggerAtMillis", 0L),
                            successMedia = parseMediaEntry(obj.optJSONObject("successMedia")),
                            failMedia = parseMediaEntry(obj.optJSONObject("failMedia"))
                        )
                    )
                }
            }
        } catch (_: Exception) {
            emptyList()
        }
    }

    private fun parseMediaEntry(obj: JSONObject?): OutcomeMediaEntry? {
        if (obj == null) return null
        val url = obj.optString("url", "")
        if (url.isBlank()) return null
        return OutcomeMediaEntry(
            url = url,
            kind = obj.optString("kind", "video"),
            title = obj.optString("title", "")
        )
    }

    @Synchronized
    fun enqueuePendingOutcome(
        context: Context,
        taskId: String,
        slotId: String,
        subtaskId: String,
        dateStr: String,
        outcome: String,
        alertId: String
    ) {
        val existingRaw = prefs(context).getString(KEY_PENDING_OUTCOMES, "[]") ?: "[]"
        val arr = try {
            JSONArray(existingRaw)
        } catch (_: Exception) {
            JSONArray()
        }
        val item = JSONObject().apply {
            put("taskId", taskId)
            put("slotId", slotId)
            put("subtaskId", subtaskId)
            put("dateStr", dateStr)
            put("outcome", outcome)
            put("alertId", alertId)
            put("recordedAt", System.currentTimeMillis())
        }
        arr.put(item)
        prefs(context).edit().putString(KEY_PENDING_OUTCOMES, arr.toString()).apply()
    }

    @Synchronized
    fun drainPendingOutcomes(context: Context): JSONArray {
        val existingRaw = prefs(context).getString(KEY_PENDING_OUTCOMES, "[]") ?: "[]"
        prefs(context).edit().remove(KEY_PENDING_OUTCOMES).apply()
        return try {
            JSONArray(existingRaw)
        } catch (_: Exception) {
            JSONArray()
        }
    }
}
