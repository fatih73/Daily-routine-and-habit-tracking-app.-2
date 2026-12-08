package com.jir.rutin

import android.Manifest
import android.app.Activity
import android.app.AlarmManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.OpenableColumns
import android.provider.Settings
import androidx.activity.result.ActivityResult
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback
import org.json.JSONArray
import org.json.JSONObject

@CapacitorPlugin(
    name = "HabitNative",
    permissions = [
        Permission(
            strings = [Manifest.permission.POST_NOTIFICATIONS],
            alias = "notifications"
        )
    ]
)
class HabitNativePlugin : Plugin() {

    private var outcomeReceiver: BroadcastReceiver? = null

    override fun load() {
        super.load()
        val receiver = object : BroadcastReceiver() {
            override fun onReceive(context: Context, intent: Intent) {
                if (intent.action != HabitNotificationActionReceiver.ACTION_OUTCOME_RECORDED) return
                val payload = JSObject().apply {
                    put("taskId", intent.getStringExtra(HabitAudioAlarmService.EXTRA_TASK_ID) ?: "")
                    put("slotId", intent.getStringExtra(HabitAudioAlarmService.EXTRA_SLOT_ID) ?: "")
                    put("subtaskId", intent.getStringExtra(HabitAudioAlarmService.EXTRA_SUBTASK_ID) ?: "")
                    put("dateStr", intent.getStringExtra(HabitAudioAlarmService.EXTRA_DATE_STR) ?: "")
                    put("outcome", intent.getStringExtra(HabitNotificationActionReceiver.EXTRA_OUTCOME_VALUE) ?: "completed")
                    put("alertId", intent.getStringExtra(HabitAudioAlarmService.EXTRA_ALERT_ID) ?: "")
                }
                notifyListeners("habitOutcomeAction", payload)
            }
        }
        ContextCompat.registerReceiver(
            context,
            receiver,
            IntentFilter(HabitNotificationActionReceiver.ACTION_OUTCOME_RECORDED),
            ContextCompat.RECEIVER_NOT_EXPORTED
        )
        outcomeReceiver = receiver
    }

    override fun handleOnDestroy() {
        outcomeReceiver?.let { r ->
            runCatching { context.unregisterReceiver(r) }
        }
        outcomeReceiver = null
        super.handleOnDestroy()
    }

    @PluginMethod
    fun checkPermissionsStatus(call: PluginCall) {
        call.resolve(buildPermissionsJson())
    }

    @PluginMethod
    fun requestNotificationPermission(call: PluginCall) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            call.resolve(buildPermissionsJson())
            return
        }
        if (
            ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
        ) {
            call.resolve(buildPermissionsJson())
            return
        }
        requestPermissionForAlias("notifications", call, "onNotificationPermissionResult")
    }

    @PermissionCallback
    private fun onNotificationPermissionResult(call: PluginCall) {
        call.resolve(buildPermissionsJson())
    }

    @PluginMethod
    fun requestOverlayPermission(call: PluginCall) {
        if (Settings.canDrawOverlays(context)) {
            call.resolve(buildPermissionsJson())
            return
        }
        val intent = Intent(
            Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
            Uri.parse("package:${context.packageName}")
        )
        startActivityForResult(call, intent, "onOverlayPermissionResult")
    }

    @ActivityCallback
    private fun onOverlayPermissionResult(call: PluginCall, result: ActivityResult) {
        call.resolve(buildPermissionsJson())
    }

    @PluginMethod
    fun pickCustomAlarmSound(call: PluginCall) {
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "audio/*"
            addFlags(
                Intent.FLAG_GRANT_READ_URI_PERMISSION or
                    Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION
            )
        }
        startActivityForResult(call, intent, "onPickCustomAudioResult")
    }

    @ActivityCallback
    private fun onPickCustomAudioResult(call: PluginCall, result: ActivityResult) {
        if (result.resultCode != Activity.RESULT_OK) {
            call.resolve(JSObject().apply { put("cancelled", true) })
            return
        }
        val uri = result.data?.data
        if (uri == null) {
            call.resolve(JSObject().apply { put("cancelled", true) })
            return
        }

        val takeFlags = (result.data?.flags ?: 0) and Intent.FLAG_GRANT_READ_URI_PERMISSION
        runCatching {
            context.contentResolver.takePersistableUriPermission(
                uri,
                if (takeFlags != 0) takeFlags else Intent.FLAG_GRANT_READ_URI_PERMISSION
            )
        }

        val name = resolveDisplayName(uri) ?: "Custom Sound"
        HabitNativePrefs.saveCustomAlarmSound(context, uri.toString(), name)

        call.resolve(
            JSObject().apply {
                put("cancelled", false)
                put("uri", uri.toString())
                put("name", name)
            }
        )
    }

    @PluginMethod
    fun getCustomAlarmSound(call: PluginCall) {
        val uri = HabitNativePrefs.getCustomAlarmSoundUri(context)
        val name = HabitNativePrefs.getCustomAlarmSoundName(context)
        call.resolve(
            JSObject().apply {
                put("uri", uri)
                put("name", name)
            }
        )
    }

    @PluginMethod
    fun clearCustomAlarmSound(call: PluginCall) {
        HabitNativePrefs.saveCustomAlarmSound(context, null, null)
        call.resolve()
    }

    @PluginMethod
    fun pickOutcomeMedia(call: PluginCall) {
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "*/*"
            putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("video/*", "audio/*"))
            addFlags(
                Intent.FLAG_GRANT_READ_URI_PERMISSION or
                    Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION
            )
        }
        startActivityForResult(call, intent, "onPickOutcomeMediaResult")
    }

    @ActivityCallback
    private fun onPickOutcomeMediaResult(call: PluginCall, result: ActivityResult) {
        if (result.resultCode != Activity.RESULT_OK) {
            call.resolve(JSObject().apply { put("cancelled", true) })
            return
        }
        val uri = result.data?.data
        if (uri == null) {
            call.resolve(JSObject().apply { put("cancelled", true) })
            return
        }
        val takeFlags = (result.data?.flags ?: 0) and Intent.FLAG_GRANT_READ_URI_PERMISSION
        runCatching {
            context.contentResolver.takePersistableUriPermission(
                uri,
                if (takeFlags != 0) takeFlags else Intent.FLAG_GRANT_READ_URI_PERMISSION
            )
        }

        val mimeType = context.contentResolver.getType(uri) ?: "video/mp4"
        val name = resolveDisplayName(uri) ?: "Selected Media"

        call.resolve(
            JSObject().apply {
                put("cancelled", false)
                put("uri", uri.toString())
                put("name", name)
                put("mimeType", mimeType)
            }
        )
    }

    @PluginMethod
    fun syncHabitReminders(call: PluginCall) {
        val labelsObj = call.getObject("labels")
        if (labelsObj != null) {
            HabitNativePrefs.saveLabels(
                context,
                NotificationLabels(
                    successLabel = labelsObj.optString("successLabel", "Success"),
                    failLabel = labelsObj.optString("failLabel", "Fail"),
                    dismissLabel = labelsObj.optString("dismissLabel", "Dismiss"),
                    channelName = labelsObj.optString("channelName", "Habit Reminders"),
                    channelDesc = labelsObj.optString("channelDesc", "Looping habit reminders")
                )
            )
        }

        val mediaMap = call.getObject("mediaMap")
        if (mediaMap != null) {
            HabitNativePrefs.saveOutcomeMediaMap(context, mediaMap.toString())
        }

        val alarmsJson: JSArray = call.getArray("alarms") ?: JSArray()
        val parsedAlarms = buildList {
            for (i in 0 until alarmsJson.length()) {
                val item = alarmsJson.optJSONObject(i) ?: continue
                add(
                    ScheduledHabitAlarm(
                        alertId = item.optString("alertId"),
                        taskId = item.optString("taskId"),
                        slotId = item.optString("slotId"),
                        subtaskId = item.optString("subtaskId"),
                        dateStr = item.optString("dateStr"),
                        title = item.optString("title"),
                        body = item.optString("body"),
                        triggerAtMillis = item.optLong("triggerAtMillis", 0L),
                        successMedia = parseOutcomeEntry(item.optJSONObject("successMedia")),
                        failMedia = parseOutcomeEntry(item.optJSONObject("failMedia"))
                    )
                )
            }
        }

        val count = HabitAlarmScheduler.scheduleAlarms(context, parsedAlarms)
        call.resolve(JSObject().apply { put("scheduledCount", count) })
    }

    @PluginMethod
    fun triggerImmediateTestAlarm(call: PluginCall) {
        val intent = Intent(context, HabitAudioAlarmService::class.java).apply {
            putExtra(HabitAudioAlarmService.EXTRA_ALERT_ID, call.getString("alertId") ?: "test_${System.currentTimeMillis()}")
            putExtra(HabitAudioAlarmService.EXTRA_TASK_ID, call.getString("taskId") ?: "preview")
            putExtra(HabitAudioAlarmService.EXTRA_SLOT_ID, call.getString("slotId") ?: "")
            putExtra(HabitAudioAlarmService.EXTRA_SUBTASK_ID, call.getString("subtaskId") ?: "")
            putExtra(HabitAudioAlarmService.EXTRA_DATE_STR, call.getString("dateStr") ?: "")
            putExtra(HabitAudioAlarmService.EXTRA_TITLE, call.getString("title") ?: "Habit Reminder")
            putExtra(HabitAudioAlarmService.EXTRA_BODY, call.getString("body") ?: "Tap Success or Fail")
            putExtra(HabitAudioAlarmService.EXTRA_SUCCESS_MEDIA_URL, call.getString("successMediaUrl") ?: "")
            putExtra(HabitAudioAlarmService.EXTRA_SUCCESS_MEDIA_KIND, call.getString("successMediaKind") ?: "video")
            putExtra(HabitAudioAlarmService.EXTRA_SUCCESS_MEDIA_TITLE, call.getString("successMediaTitle") ?: "")
            putExtra(HabitAudioAlarmService.EXTRA_FAIL_MEDIA_URL, call.getString("failMediaUrl") ?: "")
            putExtra(HabitAudioAlarmService.EXTRA_FAIL_MEDIA_KIND, call.getString("failMediaKind") ?: "video")
            putExtra(HabitAudioAlarmService.EXTRA_FAIL_MEDIA_TITLE, call.getString("failMediaTitle") ?: "")
        }
        ContextCompat.startForegroundService(context, intent)
        call.resolve()
    }

    @PluginMethod
    fun stopAlarmSound(call: PluginCall) {
        HabitAudioAlarmService.stopAlarm(context)
        call.resolve()
    }

    @PluginMethod
    fun isSilentMode(call: PluginCall) {
        call.resolve(JSObject().apply {
            put("silent", HabitNativePrefs.isSilentMode(context))
        })
    }

    @PluginMethod
    fun openFloatingOutcomeOverlay(call: PluginCall) {
        val respectSilent = call.getBoolean("respectSilent", false) ?: false
        if (respectSilent && HabitNativePrefs.isSilentMode(context)) {
            call.resolve(JSObject().apply {
                put("opened", false)
                put("reason", "silent_mode_active")
            })
            return
        }

        val mediaUrl = call.getString("mediaUrl") ?: ""
        if (mediaUrl.isBlank()) {
            call.resolve(JSObject().apply {
                put("opened", false)
                put("reason", "empty_media")
            })
            return
        }

        val entry = OutcomeMediaEntry(
            url = mediaUrl,
            kind = call.getString("mediaKind") ?: "video",
            title = call.getString("mediaTitle") ?: ""
        )
        val launched = OutcomeMediaLauncher.launchOutcomeMedia(
            context = context,
            habitTitle = call.getString("habitTitle") ?: "Îro Dîsa",
            outcome = call.getString("outcome") ?: "completed",
            media = entry
        )
        call.resolve(JSObject().apply {
            put("opened", launched)
            if (!launched && !Settings.canDrawOverlays(context)) {
                put("reason", "overlay_permission_missing")
            }
        })
    }

    @PluginMethod
    fun consumePendingOutcomes(call: PluginCall) {
        val arr: JSONArray = HabitNativePrefs.drainPendingOutcomes(context)
        call.resolve(JSObject().apply { put("outcomes", JSArray(arr.toString())) })
    }

    private fun parseOutcomeEntry(obj: JSONObject?): OutcomeMediaEntry? {
        if (obj == null) return null
        val url = obj.optString("url", "")
        if (url.isBlank()) return null
        return OutcomeMediaEntry(
            url = url,
            kind = obj.optString("kind", "video"),
            title = obj.optString("title", "")
        )
    }

    private fun resolveDisplayName(uri: Uri): String? {
        return runCatching {
            context.contentResolver.query(uri, null, null, null, null)?.use { cursor ->
                val nameIndex = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                if (nameIndex >= 0 && cursor.moveToFirst()) {
                    cursor.getString(nameIndex)
                } else {
                    null
                }
            }
        }.getOrNull()
    }

    private fun buildPermissionsJson(): JSObject {
        val notificationsGranted = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
        } else {
            NotificationManagerCompat.from(context).areNotificationsEnabled()
        }

        val overlayGranted = Settings.canDrawOverlays(context)

        val exactAlarmGranted = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            val am = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager
            am?.canScheduleExactAlarms() ?: true
        } else {
            true
        }

        return JSObject().apply {
            put("notificationsGranted", notificationsGranted)
            put("overlayGranted", overlayGranted)
            put("exactAlarmGranted", exactAlarmGranted)
        }
    }
}
