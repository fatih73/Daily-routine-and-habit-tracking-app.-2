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
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.provider.Settings
import android.text.TextUtils
import android.util.Base64
import android.view.Gravity
import android.view.MotionEvent
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.ui.AspectRatioFrameLayout
import androidx.media3.ui.PlayerView
import java.io.File
import java.util.regex.Pattern

class FloatingOutcomeOverlayService : Service() {

    private val mainHandler = Handler(Looper.getMainLooper())
    private var windowManager: WindowManager? = null
    private var rootView: LinearLayout? = null
    private var layoutParams: WindowManager.LayoutParams? = null
    private var exoPlayer: ExoPlayer? = null
    private var webView: WebView? = null
    private var tempMediaFile: File? = null
    private var fallbackTriggered = false
    private var isFullExpanded = false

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

        fallbackTriggered = false
        isFullExpanded = false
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

    private fun triggerExternalFallback(rawUrl: String) {
        mainHandler.post {
            if (fallbackTriggered) return@post
            fallbackTriggered = true
            OutcomeMediaLauncher.openInNativeAppOrBrowser(this@FloatingOutcomeOverlayService, rawUrl)
            stopSelf()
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
        val screenHeight = resources.displayMetrics.heightPixels

        val isAudioOnly = mediaKind == "audio" &&
            !OutcomeMediaLauncher.isWebLink(mediaUrl)

        val compactWidth = (screenWidth * 0.94f).toInt().coerceAtMost(dp(420))
        val expandedWidth = (screenWidth * 0.98f).toInt()
        val compactViewportHeight = if (isAudioOnly) {
            dp(138)
        } else {
            minOf((screenHeight * 0.50f).toInt(), dp(360)).coerceAtLeast(dp(220))
        }
        val expandedViewportHeight = (screenHeight * 0.72f).toInt().coerceAtLeast(dp(300))

        val isSuccess = outcome == "completed"
        val labels = HabitNativePrefs.getLabels(this)
        val badgeLabel = if (isSuccess) labels.successLabel else labels.failLabel
        val badgeColor = if (isSuccess) Color.parseColor("#059669") else Color.parseColor("#E11D48")
        val headerBgColor = if (isSuccess) Color.parseColor("#0F1F1A") else Color.parseColor("#231117")

        val cardBg = GradientDrawable().apply {
            setColor(Color.parseColor("#020617"))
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
            setPadding(dp(10), dp(8), dp(8), dp(8))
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

        val btnBg = GradientDrawable().apply {
            setColor(Color.parseColor("#1E293B"))
            cornerRadius = dp(8).toFloat()
        }

        val playerContainer = FrameLayout(this).apply {
            setBackgroundColor(Color.BLACK)
        }

        val windowType = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
        } else {
            @Suppress("DEPRECATION")
            WindowManager.LayoutParams.TYPE_PHONE
        }

        val params = WindowManager.LayoutParams(
            compactWidth,
            ViewGroup.LayoutParams.WRAP_CONTENT,
            windowType,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = maxOf(0, (screenWidth - compactWidth) / 2)
            y = dp(48)
        }

        val expandButton = TextView(this).apply {
            text = "⤢"
            textSize = 14f
            gravity = Gravity.CENTER
            setTextColor(Color.parseColor("#E2E8F0"))
            background = btnBg
            setPadding(dp(9), dp(3), dp(9), dp(3))
            val lp = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply {
                marginEnd = dp(6)
            }
            layoutParams = lp
            setOnClickListener {
                isFullExpanded = !isFullExpanded
                text = if (isFullExpanded) "⤡" else "⤢"
                val nextWidth = if (isFullExpanded) expandedWidth else compactWidth
                val nextHeight = if (isFullExpanded) expandedViewportHeight else compactViewportHeight
                params.width = nextWidth
                params.x = maxOf(0, (screenWidth - nextWidth) / 2)
                if (isFullExpanded) {
                    params.y = dp(24)
                }
                playerContainer.layoutParams = LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    nextHeight
                )
                runCatching { wm.updateViewLayout(container, params) }
            }
        }

        val closeButton = TextView(this).apply {
            text = "✕"
            textSize = 14f
            gravity = Gravity.CENTER
            setTextColor(Color.parseColor("#E2E8F0"))
            background = btnBg.constantState?.newDrawable()?.mutate() ?: btnBg
            setPadding(dp(10), dp(3), dp(10), dp(3))
            setOnClickListener {
                stopSelf()
            }
        }

        header.addView(badgeView)
        header.addView(titleView)
        header.addView(expandButton)
        header.addView(closeButton)
        container.addView(
            header,
            LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        )

        val youTubeId = extractYouTubeVideoId(mediaUrl)
        val isWebLink = OutcomeMediaLauncher.isWebLink(mediaUrl)
        val isDirectMedia = OutcomeMediaLauncher.isDirectMediaFileUrl(mediaUrl)

        when {
            youTubeId != null -> {
                val wv = createYouTubeWebView(
                    videoId = youTubeId,
                    startSeconds = extractYouTubeStartSeconds(mediaUrl),
                    originalUrl = mediaUrl
                )
                webView = wv
                playerContainer.addView(
                    wv,
                    FrameLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT,
                        ViewGroup.LayoutParams.MATCH_PARENT
                    )
                )
            }
            isWebLink && !isDirectMedia -> {
                val wv = createGeneralLinkWebView(mediaUrl)
                webView = wv
                playerContainer.addView(
                    wv,
                    FrameLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT,
                        ViewGroup.LayoutParams.MATCH_PARENT
                    )
                )
            }
            else -> {
                val playerView = PlayerView(this).apply {
                    useController = true
                    resizeMode = AspectRatioFrameLayout.RESIZE_MODE_ZOOM
                    setShowBuffering(PlayerView.SHOW_BUFFERING_WHEN_PLAYING)
                }
                val playableUri = resolvePlayableUri(mediaUrl)
                val player = ExoPlayer.Builder(this).build().apply {
                    setAudioAttributes(
                        AudioAttributes.Builder()
                            .setContentType(C.AUDIO_CONTENT_TYPE_MOVIE)
                            .setUsage(C.USAGE_MEDIA)
                            .build(),
                        true
                    )
                    volume = 1.0f
                    addListener(object : Player.Listener {
                        override fun onPlayerError(error: PlaybackException) {
                            if (isWebLink) {
                                triggerExternalFallback(mediaUrl)
                            }
                        }
                    })
                    if (playableUri != null) {
                        setMediaItem(MediaItem.fromUri(playableUri))
                    } else if (isWebLink) {
                        triggerExternalFallback(mediaUrl)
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
        }

        container.addView(
            playerContainer,
            LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, compactViewportHeight)
        )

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
                    val curWidth = params.width.coerceAtLeast(dp(200))
                    val maxX = maxOf(0, screenWidth - curWidth)
                    val maxY = maxOf(0, screenHeight - dp(160))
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

    private fun configureSharedWebSettings(webView: WebView) {
        val cookies = CookieManager.getInstance()
        cookies.setAcceptCookie(true)
        cookies.setAcceptThirdPartyCookies(webView, true)

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            mediaPlaybackRequiresUserGesture = false
            useWideViewPort = true
            loadWithOverviewMode = true
            cacheMode = WebSettings.LOAD_DEFAULT
            mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
            allowContentAccess = true
        }
        webView.setBackgroundColor(Color.BLACK)
        webView.webChromeClient = WebChromeClient()
    }

    private fun createYouTubeWebView(
        videoId: String,
        startSeconds: Int,
        originalUrl: String
    ): WebView {
        val baseOrigin = "https://www.youtube.com"
        val startParam = if (startSeconds > 0) "&start=$startSeconds" else ""
        val embedUrl =
            "$baseOrigin/embed/$videoId?autoplay=1&mute=0&fs=1&playsinline=1&rel=0&enablejsapi=1&origin=$baseOrigin$startParam"

        val html = """
            <!doctype html>
            <html>
              <head>
                <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
                <style>
                  html, body {
                    margin: 0;
                    padding: 0;
                    width: 100%;
                    height: 100%;
                    background: #000;
                    overflow: hidden;
                  }
                  iframe {
                    position: fixed;
                    inset: 0;
                    width: 100%;
                    height: 100%;
                    border: 0;
                  }
                </style>
              </head>
              <body>
                <iframe
                  id="yt-player"
                  src="$embedUrl"
                  referrerpolicy="strict-origin-when-cross-origin"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
                  allowfullscreen>
                </iframe>
                <script>
                  (function () {
                    var frame = document.getElementById('yt-player');
                    function postCmd(func, args) {
                      if (!frame || !frame.contentWindow) return;
                      frame.contentWindow.postMessage(JSON.stringify({
                        event: 'command',
                        func: func,
                        args: args || []
                      }), '*');
                    }
                    function ensureUnmutedPlay() {
                      if (!frame || !frame.contentWindow) return;
                      frame.contentWindow.postMessage(JSON.stringify({
                        event: 'listening',
                        id: 1,
                        channel: 'widget'
                      }), '*');
                      postCmd('unMute');
                      postCmd('setVolume', [100]);
                      postCmd('playVideo');
                    }
                    window.addEventListener('message', function (ev) {
                      try {
                        var data = typeof ev.data === 'string' ? JSON.parse(ev.data) : ev.data;
                        if (!data) return;
                        if (data.event === 'onReady') {
                          ensureUnmutedPlay();
                        }
                        if (data.event === 'onError' || (data.event === 'infoDelivery' && data.info && data.info.errorCode)) {
                          var code = Number(data.event === 'onError' ? data.info : data.info.errorCode);
                          if ([2, 5, 100, 101, 150, 152, 153].indexOf(code) !== -1) {
                            if (window.OutcomeJsBridge && window.OutcomeJsBridge.reportError) {
                              window.OutcomeJsBridge.reportError('yt_' + code);
                            }
                          }
                        }
                      } catch (e) {}
                    });
                    if (frame) {
                      frame.addEventListener('load', function () {
                        setTimeout(ensureUnmutedPlay, 250);
                        setTimeout(ensureUnmutedPlay, 900);
                      });
                    }
                  })();
                </script>
              </body>
            </html>
        """.trimIndent()

        return WebView(this).apply {
            configureSharedWebSettings(this)
            addJavascriptInterface(
                OutcomeJsBridge { triggerExternalFallback(originalUrl) },
                "OutcomeJsBridge"
            )
            webViewClient = object : WebViewClient() {
                override fun onReceivedError(
                    view: WebView?,
                    request: WebResourceRequest?,
                    error: WebResourceError?
                ) {
                    if (request?.isForMainFrame == true) {
                        triggerExternalFallback(originalUrl)
                    }
                }

                override fun onReceivedHttpError(
                    view: WebView?,
                    request: WebResourceRequest?,
                    errorResponse: WebResourceResponse?
                ) {
                    val status = errorResponse?.statusCode ?: 0
                    val reqUrl = request?.url?.toString().orEmpty()
                    if (status >= 400 && (request?.isForMainFrame == true || reqUrl.contains("youtube.com/embed"))) {
                        triggerExternalFallback(originalUrl)
                    }
                }

                override fun onRenderProcessGone(
                    view: WebView?,
                    detail: RenderProcessGoneDetail?
                ): Boolean {
                    triggerExternalFallback(originalUrl)
                    return true
                }
            }
            loadDataWithBaseURL(baseOrigin, html, "text/html", "utf-8", null)
        }
    }

    private fun createGeneralLinkWebView(originalUrl: String): WebView {
        val targetUrl = resolveEmbeddableSocialUrl(originalUrl) ?: originalUrl
        return WebView(this).apply {
            configureSharedWebSettings(this)
            addJavascriptInterface(
                OutcomeJsBridge { triggerExternalFallback(originalUrl) },
                "OutcomeJsBridge"
            )
            webViewClient = object : WebViewClient() {
                override fun onPageFinished(view: WebView?, url: String?) {
                    super.onPageFinished(view, url)
                    view?.evaluateJavascript(
                        """
                        (function() {
                          try {
                            var bodyText = (document.body && document.body.innerText) ? document.body.innerText.trim() : '';
                            if (bodyText.indexOf('refused to connect') !== -1 || bodyText.indexOf('X-Frame-Options') !== -1) {
                              if (window.OutcomeJsBridge) window.OutcomeJsBridge.reportError('blocked_frame');
                              return;
                            }
                            var els = document.querySelectorAll('video, audio');
                            for (var i = 0; i < els.length; i++) {
                              els[i].muted = false;
                              els[i].volume = 1.0;
                              var p = els[i].play && els[i].play();
                              if (p && p.catch) p.catch(function(){});
                            }
                          } catch (e) {}
                        })();
                        """.trimIndent(),
                        null
                    )
                }

                override fun onReceivedError(
                    view: WebView?,
                    request: WebResourceRequest?,
                    error: WebResourceError?
                ) {
                    if (request?.isForMainFrame == true) {
                        triggerExternalFallback(originalUrl)
                    }
                }

                override fun onReceivedHttpError(
                    view: WebView?,
                    request: WebResourceRequest?,
                    errorResponse: WebResourceResponse?
                ) {
                    val status = errorResponse?.statusCode ?: 0
                    if (request?.isForMainFrame == true && status >= 400) {
                        triggerExternalFallback(originalUrl)
                    }
                }

                override fun onRenderProcessGone(
                    view: WebView?,
                    detail: RenderProcessGoneDetail?
                ): Boolean {
                    triggerExternalFallback(originalUrl)
                    return true
                }
            }
            loadUrl(targetUrl, mapOf("Referer" to targetUrl))
        }
    }

    private fun resolveEmbeddableSocialUrl(rawUrl: String): String? {
        val parsed = runCatching { Uri.parse(rawUrl) }.getOrNull() ?: return null
        val host = parsed.host?.lowercase()?.removePrefix("www.") ?: return null
        val path = parsed.path.orEmpty()

        if (host == "tiktok.com" || host.endsWith(".tiktok.com")) {
            val m = Pattern.compile("/(?:video|photo)/(\\d+)").matcher(path)
            if (m.find()) {
                return "https://www.tiktok.com/player/v1/${m.group(1)}?autoplay=1&muted=0&music_info=1"
            }
        }
        if (host == "instagram.com" || host.endsWith(".instagram.com")) {
            val m = Pattern.compile("/(?:share/)?(p|reel|reels|tv)/([A-Za-z0-9_-]+)").matcher(path)
            if (m.find()) {
                val kind = if (m.group(1) == "reels") "reel" else m.group(1)
                return "https://www.instagram.com/$kind/${m.group(2)}/embed/captioned/"
            }
        }
        if (host == "vimeo.com" || host.endsWith(".vimeo.com")) {
            val m = Pattern.compile("/(\\d+)").matcher(path)
            if (m.find()) {
                return "https://player.vimeo.com/video/${m.group(1)}?autoplay=1&muted=0"
            }
        }
        if (host == "open.spotify.com") {
            val m = Pattern.compile("/(track|album|playlist|episode|show)/([A-Za-z0-9]+)").matcher(path)
            if (m.find()) {
                return "https://open.spotify.com/embed/${m.group(1)}/${m.group(2)}"
            }
        }
        return null
    }

    private inner class OutcomeJsBridge(private val onError: () -> Unit) {
        @JavascriptInterface
        fun reportError(@Suppress("UNUSED_PARAMETER") reason: String?) {
            onError()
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
