package com.jir.rutin

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.drawable.GradientDrawable
import android.net.Uri
import android.os.Build
import android.os.IBinder
import android.provider.Settings
import android.text.TextUtils
import android.util.Base64
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.WebChromeClient
import android.webkit.WebSettings
import android.webkit.WebView
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import androidx.media3.common.MediaItem
import androidx.media3.common.Player
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.ui.PlayerView
import java.io.File
import java.util.regex.Pattern

class FloatingOutcomeOverlayService : Service() {

    private var windowManager: WindowManager? = null
    private var rootView: LinearLayout? = null
    private var layoutParams: WindowManager.LayoutParams? = null
    private var exoPlayer: ExoPlayer? = null
    private var webView: WebView? = null
    private var tempMediaFile: File? = null

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_CLOSE_OVERLAY) {
            stopSelf()
            return START_NOT_STICKY
        }

        if (!Settings.canDrawOverlays(this)) {
            stopSelf()
            return START_NOT_STICKY
        }

        val habitTitle = intent?.getStringExtra(EXTRA_HABIT_TITLE) ?: "Îro Dîsa"
        val outcome = intent?.getStringExtra(EXTRA_OUTCOME) ?: "completed"
        val mediaUrl = intent?.getStringExtra(EXTRA_MEDIA_URL) ?: ""
        val mediaKind = intent?.getStringExtra(EXTRA_MEDIA_KIND) ?: "video"
        val mediaTitle = intent?.getStringExtra(EXTRA_MEDIA_TITLE) ?: ""

        if (mediaUrl.isBlank()) {
            stopSelf()
            return START_NOT_STICKY
        }

        startForegroundNotification(habitTitle, outcome)
        showOverlayWindow(habitTitle, outcome, mediaUrl, mediaKind, mediaTitle)

        return START_NOT_STICKY
    }

    private fun startForegroundNotification(habitTitle: String, outcome: String) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val nm = getSystemService(NotificationManager::class.java)
            val channel = NotificationChannel(
                OVERLAY_CHANNEL_ID,
                "Floating Outcome Player",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                setSound(null, null)
            }
            nm?.createNotificationChannel(channel)
        }

        val closeIntent = Intent(this, FloatingOutcomeOverlayService::class.java).apply {
            action = ACTION_CLOSE_OVERLAY
        }
        val closePending = PendingIntent.getService(
            this,
            920,
            closeIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val smallIconRes = resources.getIdentifier("ic_stat_cadence", "drawable", packageName)
            .takeIf { it != 0 } ?: applicationInfo.icon

        val labels = HabitNativePrefs.getLabels(this)
        val statusText = if (outcome == "completed") labels.successLabel else labels.failLabel

        val notification: Notification = NotificationCompat.Builder(this, OVERLAY_CHANNEL_ID)
            .setSmallIcon(smallIconRes)
            .setContentTitle(habitTitle)
            .setContentText(statusText)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setOngoing(true)
            .addAction(0, labels.dismissLabel, closePending)
            .build()

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            ServiceCompat.startForeground(
                this,
                OVERLAY_NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
            )
        } else {
            startForeground(OVERLAY_NOTIFICATION_ID, notification)
        }
    }

    private fun showOverlayWindow(
        habitTitle: String,
        outcome: String,
        mediaUrl: String,
        mediaKind: String,
        mediaTitle: String
    ) {
        tearDownOverlayViews()

        val wm = getSystemService(WINDOW_SERVICE) as WindowManager
        windowManager = wm

        val density = resources.displayMetrics.density
        fun dp(value: Int): Int = (value * density).toInt()

        val screenWidth = resources.displayMetrics.widthPixels
        val windowWidth = minOf(dp(336), (screenWidth * 0.9f).toInt())

        val isSuccess = outcome == "completed"
        val labels = HabitNativePrefs.getLabels(this)
        val badgeLabel = if (isSuccess) labels.successLabel else labels.failLabel
        val badgeColor = if (isSuccess) Color.parseColor("#059669") else Color.parseColor("#E11D48")
        val headerBgColor = if (isSuccess) Color.parseColor("#0F1F1A") else Color.parseColor("#231117")

        val cardBg = GradientDrawable().apply {
            setColor(Color.parseColor("#0F172A"))
            cornerRadius = dp(16).toFloat()
            setStroke(dp(1), Color.parseColor("#334155"))
        }

        val container = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            background = cardBg
            clipToOutline = true
            elevation = dp(16).toFloat()
        }

        // Draggable Top Header Bar
        val header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setBackgroundColor(headerBgColor)
            setPadding(dp(12), dp(10), dp(8), dp(10))
        }

        val badgeBg = GradientDrawable().apply {
            setColor(badgeColor)
            cornerRadius = dp(6).toFloat()
        }
        val badgeView = TextView(this).apply {
            text = badgeLabel
            textSize = 11f
            setTextColor(Color.WHITE)
            background = badgeBg
            setPadding(dp(8), dp(3), dp(8), dp(3))
        }

        val titleView = TextView(this).apply {
            text = if (mediaTitle.isNotBlank()) "$habitTitle · $mediaTitle" else habitTitle
            textSize = 13f
            setTextColor(Color.WHITE)
            maxLines = 1
            ellipsize = TextUtils.TruncateAt.END
            setPadding(dp(8), 0, dp(8), 0)
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        }

        val closeBtnBg = GradientDrawable().apply {
            setColor(Color.parseColor("#1E293B"))
            cornerRadius = dp(8).toFloat()
        }
        val closeButton = TextView(this).apply {
            text = "✕"
            textSize = 14f
            gravity = Gravity.CENTER
            setTextColor(Color.parseColor("#E2E8F0"))
            background = closeBtnBg
            setPadding(dp(10), dp(4), dp(10), dp(4))
            setOnClickListener {
                stopSelf()
            }
        }

        header.addView(badgeView)
        header.addView(titleView)
        header.addView(closeButton)
        container.addView(
            header,
            LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        )

        // Media Content Viewport
        val isAudio = mediaKind == "audio"
        val youTubeId = extractYouTubeVideoId(mediaUrl)
        val viewportHeight = if (youTubeId == null && isAudio) dp(128) else dp(212)

        val playerContainer = FrameLayout(this).apply {
            setBackgroundColor(Color.BLACK)
        }

        if (youTubeId != null) {
            val wv = createYouTubeWebView(youTubeId, extractYouTubeStartSeconds(mediaUrl))
            webView = wv
            playerContainer.addView(
                wv,
                FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.MATCH_PARENT
                )
            )
        } else {
            val playerView = PlayerView(this).apply {
                useController = true
                setShowBuffering(PlayerView.SHOW_BUFFERING_WHEN_PLAYING)
            }
            val playableUri = resolvePlayableUri(mediaUrl)
            val player = ExoPlayer.Builder(this).build().apply {
                if (playableUri != null) {
                    setMediaItem(MediaItem.fromUri(playableUri))
                }
                repeatMode = Player.REPEAT_MODE_OFF
                playWhenReady = true
                prepare()
            }
            exoPlayer = player
            playerView.player = player
            playerContainer.addView(
                playerView,
                FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.MATCH_PARENT
                )
            )
        }

        container.addView(
            playerContainer,
            LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, viewportHeight)
        )

        val windowType = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
        } else {
            @Suppress("DEPRECATION")
            WindowManager.LayoutParams.TYPE_PHONE
        }

        val params = WindowManager.LayoutParams(
            windowWidth,
            ViewGroup.LayoutParams.WRAP_CONTENT,
            windowType,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = maxOf(0, (screenWidth - windowWidth) / 2)
            y = dp(72)
        }

        // Smooth Touch Dragging on the Overlay Header
        var initialX = 0
        var initialY = 0
        var initialTouchX = 0f
        var initialTouchY = 0f

        header.setOnTouchListener { _, event ->
            when (event.actionMasked) {
                MotionEvent.ACTION_DOWN -> {
                    initialX = params.x
                    initialY = params.y
                    initialTouchX = event.rawX
                    initialTouchY = event.rawY
                    true
                }
                MotionEvent.ACTION_MOVE -> {
                    val maxX = maxOf(0, screenWidth - windowWidth)
                    val maxY = maxOf(0, resources.displayMetrics.heightPixels - dp(160))
                    params.x = (initialX + (event.rawX - initialTouchX).toInt()).coerceIn(0, maxX)
                    params.y = (initialY + (event.rawY - initialTouchY).toInt()).coerceIn(0, maxY)
                    runCatching { wm.updateViewLayout(container, params) }
                    true
                }
                else -> false
            }
        }

        layoutParams = params
        rootView = container
        wm.addView(container, params)
    }

    private fun createYouTubeWebView(videoId: String, startSeconds: Int): WebView {
        val startParam = if (startSeconds > 0) "&start=$startSeconds" else ""
        val embedUrl = "https://www.youtube.com/embed/$videoId?autoplay=1&playsinline=1&rel=0$startParam"
        val html = """
            <!doctype html>
            <html>
              <head>
                <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0" />
                <style>
                  html, body { margin: 0; padding: 0; width: 100%; height: 100%; background: #000; overflow: hidden; }
                  iframe { width: 100%; height: 100%; border: 0; }
                </style>
              </head>
              <body>
                <iframe
                  src="$embedUrl"
                  allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                  allowfullscreen>
                </iframe>
              </body>
            </html>
        """.trimIndent()

        return WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.mediaPlaybackRequiresUserGesture = false
            settings.cacheMode = WebSettings.LOAD_DEFAULT
            webChromeClient = WebChromeClient()
            loadDataWithBaseURL("https://www.youtube.com", html, "text/html", "utf-8", null)
        }
    }

    private fun resolvePlayableUri(mediaUrl: String): Uri? {
        if (!mediaUrl.startsWith("data:")) {
            return runCatching { Uri.parse(mediaUrl) }.getOrNull()
        }
        return try {
            val commaIdx = mediaUrl.indexOf(',')
            if (commaIdx <= 0) return null
            val header = mediaUrl.substring(5, commaIdx)
            val ext = when {
                header.contains("audio/mpeg") || header.contains("audio/mp3") -> "mp3"
                header.contains("audio/wav") -> "wav"
                header.contains("audio/") -> "m4a"
                header.contains("video/webm") -> "webm"
                else -> "mp4"
            }
            val decoded = Base64.decode(mediaUrl.substring(commaIdx + 1), Base64.DEFAULT)
            val temp = File(cacheDir, "outcome_overlay_${System.currentTimeMillis()}.$ext")
            temp.writeBytes(decoded)
            tempMediaFile?.delete()
            tempMediaFile = temp
            Uri.fromFile(temp)
        } catch (_: Exception) {
            null
        }
    }

    private fun extractYouTubeVideoId(url: String): String? {
        val pattern = Pattern.compile(
            "(?:youtube\\.com/(?:watch\\?(?:.*&)?v=|shorts/|live/|embed/)|youtu\\.be/)([A-Za-z0-9_-]{11})"
        )
        val matcher = pattern.matcher(url)
        return if (matcher.find()) matcher.group(1) else null
    }

    private fun extractYouTubeStartSeconds(url: String): Int {
        val query = runCatching { Uri.parse(url).getQueryParameter("t") ?: Uri.parse(url).getQueryParameter("start") }
            .getOrNull() ?: return 0
        query.toIntOrNull()?.let { return maxOf(0, it) }
        val m = Pattern.compile("(?:(\\d+)h)?(?:(\\d+)m)?(?:(\\d+)s)?").matcher(query)
        if (!m.matches()) return 0
        val h = m.group(1)?.toIntOrNull() ?: 0
        val mins = m.group(2)?.toIntOrNull() ?: 0
        val s = m.group(3)?.toIntOrNull() ?: 0
        return h * 3600 + mins * 60 + s
    }

    private fun tearDownOverlayViews() {
        exoPlayer?.let { p ->
            runCatching {
                p.stop()
                p.release()
            }
        }
        exoPlayer = null

        webView?.let { w ->
            runCatching {
                w.stopLoading()
                w.loadUrl("about:blank")
                w.destroy()
            }
        }
        webView = null

        rootView?.let { view ->
            runCatching { windowManager?.removeViewImmediate(view) }
        }
        rootView = null
        layoutParams = null

        tempMediaFile?.let { file ->
            runCatching { file.delete() }
        }
        tempMediaFile = null
    }

    override fun onDestroy() {
        tearDownOverlayViews()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            stopForeground(STOP_FOREGROUND_REMOVE)
        } else {
            @Suppress("DEPRECATION")
            stopForeground(true)
        }
        super.onDestroy()
    }

    companion object {
        const val OVERLAY_CHANNEL_ID = "cadence_floating_overlay"
        const val OVERLAY_NOTIFICATION_ID = 4402
        const val ACTION_CLOSE_OVERLAY = "com.jir.rutin.ACTION_CLOSE_OVERLAY"

        const val EXTRA_HABIT_TITLE = "extra_habit_title"
        const val EXTRA_OUTCOME = "extra_outcome"
        const val EXTRA_MEDIA_URL = "extra_media_url"
        const val EXTRA_MEDIA_KIND = "extra_media_kind"
        const val EXTRA_MEDIA_TITLE = "extra_media_title"
    }
}
