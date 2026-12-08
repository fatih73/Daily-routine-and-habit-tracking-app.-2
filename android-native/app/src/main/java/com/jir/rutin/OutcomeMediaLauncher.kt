package com.jir.rutin

import android.app.ActivityOptions
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Rect
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.ContextCompat

object OutcomeMediaLauncher {

    private const val WINDOWING_MODE_FREEFORM = 5

    private val KNOWN_BROWSER_PACKAGES = setOf(
        "com.android.chrome",
        "com.chrome.beta",
        "com.chrome.dev",
        "com.chrome.canary",
        "org.mozilla.firefox",
        "org.mozilla.firefox_beta",
        "org.mozilla.focus",
        "com.sec.android.app.sbrowser",
        "com.opera.browser",
        "com.opera.mini.native",
        "com.brave.browser",
        "com.microsoft.emmx",
        "com.duckduckgo.mobile.android",
        "com.vivaldi.browser",
        "com.kiwibrowser.browser",
        "com.android.browser"
    )

    fun isWebLink(url: String): Boolean =
        url.startsWith("http://", ignoreCase = true) ||
            url.startsWith("https://", ignoreCase = true)

    fun isDirectMediaFileUrl(url: String): Boolean {
        val clean = url.substringBefore('?').substringBefore('#').lowercase()
        return clean.endsWith(".mp4") ||
            clean.endsWith(".webm") ||
            clean.endsWith(".mov") ||
            clean.endsWith(".m4v") ||
            clean.endsWith(".mp3") ||
            clean.endsWith(".wav") ||
            clean.endsWith(".ogg") ||
            clean.endsWith(".m4a") ||
            clean.endsWith(".aac") ||
            clean.endsWith(".flac")
    }

    /**
     * Launches saved outcome media or external links immediately upon tapping Success / Fail:
     * 1. For web/social links (YouTube, Instagram, X, TikTok, etc.):
     *    - Checks if a dedicated non-browser native app is installed.
     *    - If installed: tries freeform floating window first; if blocked/unsupported, opens
     *      the native app directly in fullscreen immediately (NEVER loads in in-app WebView).
     * 2. If NO native app is installed (or for local media / direct media URLs):
     *    - Opens in floating TYPE_APPLICATION_OVERLAY (ExoPlayer for local/direct media,
     *      unmuted full-screen WebView for web links).
     * 3. If overlay permission is missing or WebView embedding fails:
     *    - Falls back to opening directly in the device's web browser.
     */
    fun launchOutcomeMedia(
        context: Context,
        habitTitle: String,
        outcome: String,
        media: OutcomeMediaEntry
    ): Boolean {
        val url = media.url.trim()
        if (url.isBlank()) return false

        val webLink = isWebLink(url)
        val directMedia = isDirectMediaFileUrl(url)

        // 1. Native App First for any external web/social link
        if (webLink && !directMedia) {
            if (launchInstalledNativeAppFirst(context, url)) {
                return true
            }
        }

        // 2. Local media files, direct media URLs, or web links with NO native app installed:
        //    play unmuted & full-screen inside TYPE_APPLICATION_OVERLAY
        if (Settings.canDrawOverlays(context)) {
            val overlayIntent = Intent(context, FloatingOutcomeOverlayService::class.java).apply {
                putExtra(FloatingOutcomeOverlayService.EXTRA_HABIT_TITLE, habitTitle)
                putExtra(FloatingOutcomeOverlayService.EXTRA_OUTCOME, outcome)
                putExtra(FloatingOutcomeOverlayService.EXTRA_MEDIA_URL, url)
                putExtra(FloatingOutcomeOverlayService.EXTRA_MEDIA_KIND, media.kind)
                putExtra(FloatingOutcomeOverlayService.EXTRA_MEDIA_TITLE, media.title)
            }
            val started = runCatching {
                ContextCompat.startForegroundService(context, overlayIntent)
                true
            }.getOrDefault(false)
            if (started) return true
        }

        // 3. Fallback: open link directly in browser (or local media via ACTION_VIEW)
        if (webLink) {
            return openInBrowser(context, url)
        }

        val uri = runCatching { Uri.parse(url) }.getOrNull() ?: return false
        val localViewIntent = Intent(Intent.ACTION_VIEW, uri).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        return runCatching {
            context.startActivity(localViewIntent)
            true
        }.getOrDefault(false)
    }

    /**
     * Checks if a non-browser native app can handle [rawUrl].
     * If found: tries freeform floating window first; if blocked by OS/device,
     * immediately launches the native app directly in normal/fullscreen mode.
     * Returns false ONLY if no dedicated native app is installed for the URL.
     */
    fun launchInstalledNativeAppFirst(context: Context, rawUrl: String): Boolean {
        val uri = runCatching { Uri.parse(rawUrl) }.getOrNull() ?: return false
        val nativePkg = findDedicatedNativeAppPackage(context, uri)

        if (nativePkg != null) {
            // Try freeform floating window first
            if (tryStartIntentInFreeform(context, buildPackageViewIntent(uri, nativePkg))) {
                return true
            }
            // Device/OS blocked freeform -> immediately launch native app directly in fullscreen
            val fullscreenIntent = Intent(Intent.ACTION_VIEW, uri).apply {
                setPackage(nativePkg)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            val openedFullscreen = runCatching {
                context.startActivity(fullscreenIntent)
                true
            }.getOrDefault(false)
            if (openedFullscreen) return true
        }

        // Secondary Android 11+ (API 30+) check with FLAG_ACTIVITY_REQUIRE_NON_BROWSER
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            val nonBrowserFreeformIntent = Intent(Intent.ACTION_VIEW, uri).apply {
                addCategory(Intent.CATEGORY_BROWSABLE)
                addFlags(
                    Intent.FLAG_ACTIVITY_NEW_TASK or
                        Intent.FLAG_ACTIVITY_MULTIPLE_TASK or
                        Intent.FLAG_ACTIVITY_REQUIRE_NON_BROWSER
                )
            }
            if (supportsFreeformWindowing(context) &&
                tryStartIntentInFreeform(context, nonBrowserFreeformIntent)
            ) {
                return true
            }

            val nonBrowserIntent = Intent(Intent.ACTION_VIEW, uri).apply {
                addCategory(Intent.CATEGORY_BROWSABLE)
                addFlags(
                    Intent.FLAG_ACTIVITY_NEW_TASK or
                        Intent.FLAG_ACTIVITY_REQUIRE_NON_BROWSER
                )
            }
            try {
                context.startActivity(nonBrowserIntent)
                return true
            } catch (_: ActivityNotFoundException) {
                return false
            } catch (_: Exception) {
                return false
            }
        }

        return false
    }

    private fun buildPackageViewIntent(uri: Uri, packageName: String): Intent {
        val intent = Intent(Intent.ACTION_VIEW, uri).apply {
            setPackage(packageName)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_MULTIPLE_TASK)
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            intent.addFlags(Intent.FLAG_ACTIVITY_LAUNCH_ADJACENT)
        }
        return intent
    }

    private fun tryStartIntentInFreeform(context: Context, intent: Intent): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.N) return false
        if (!supportsFreeformWindowing(context)) return false

        return try {
            val options = ActivityOptions.makeBasic()
            runCatching {
                val method = ActivityOptions::class.java.getMethod(
                    "setLaunchWindowingMode",
                    Int::class.javaPrimitiveType
                )
                method.invoke(options, WINDOWING_MODE_FREEFORM)
            }

            val dm = context.resources.displayMetrics
            val width = (dm.widthPixels * 0.88f).toInt().coerceAtLeast(600)
            val height = (dm.heightPixels * 0.56f).toInt().coerceAtLeast(480)
            val left = ((dm.widthPixels - width) / 2).coerceAtLeast(0)
            val top = ((dm.heightPixels - height) / 4).coerceAtLeast(48)
            options.setLaunchBounds(Rect(left, top, left + width, top + height))

            context.startActivity(intent, options.toBundle())
            true
        } catch (_: Exception) {
            false
        }
    }

    fun openInBrowser(context: Context, rawUrl: String): Boolean {
        val uri = runCatching { Uri.parse(rawUrl) }.getOrNull() ?: return false
        val browserIntent = Intent(Intent.ACTION_VIEW, uri).apply {
            addCategory(Intent.CATEGORY_BROWSABLE)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        return runCatching {
            context.startActivity(browserIntent)
            true
        }.getOrElse {
            val plainIntent = Intent(Intent.ACTION_VIEW, uri).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            runCatching {
                context.startActivity(plainIntent)
                true
            }.getOrDefault(false)
        }
    }

    fun openInNativeAppOrBrowser(context: Context, rawUrl: String): Boolean {
        if (launchInstalledNativeAppFirst(context, rawUrl)) {
            return true
        }
        return openInBrowser(context, rawUrl)
    }

    private fun supportsFreeformWindowing(context: Context): Boolean {
        if (context.packageManager.hasSystemFeature(PackageManager.FEATURE_FREEFORM_WINDOW_MANAGEMENT)) {
            return true
        }
        return runCatching {
            Settings.Global.getInt(context.contentResolver, "enable_freeform_support", 0) == 1
        }.getOrDefault(false)
    }

    private fun findDedicatedNativeAppPackage(context: Context, uri: Uri): String? {
        val pm = context.packageManager
        val browserPkgs = getInstalledBrowserPackages(pm)

        val viewIntent = Intent(Intent.ACTION_VIEW, uri).addCategory(Intent.CATEGORY_BROWSABLE)
        val matches = queryActivitiesCompat(pm, viewIntent)
        val nonBrowser = matches.firstOrNull { resolveInfo ->
            val pkg = resolveInfo.activityInfo?.packageName ?: return@firstOrNull false
            pkg != context.packageName && pkg !in browserPkgs && pkg !in KNOWN_BROWSER_PACKAGES
        }
        if (nonBrowser != null) {
            return nonBrowser.activityInfo.packageName
        }

        // Secondary check without BROWSABLE category filter for deep-linked social apps
        val directMatches = queryActivitiesCompat(pm, Intent(Intent.ACTION_VIEW, uri))
        val fallbackApp = directMatches.firstOrNull { resolveInfo ->
            val pkg = resolveInfo.activityInfo?.packageName ?: return@firstOrNull false
            pkg != context.packageName && pkg !in browserPkgs && pkg !in KNOWN_BROWSER_PACKAGES
        }
        return fallbackApp?.activityInfo?.packageName
    }

    private fun getInstalledBrowserPackages(pm: PackageManager): Set<String> {
        val probe = Intent(Intent.ACTION_VIEW, Uri.parse("https://www.example.com"))
            .addCategory(Intent.CATEGORY_BROWSABLE)
        val results = queryActivitiesCompat(pm, probe)
        return buildSet {
            addAll(KNOWN_BROWSER_PACKAGES)
            results.forEach { info ->
                info.activityInfo?.packageName?.let { add(it) }
            }
        }
    }

    private fun queryActivitiesCompat(
        pm: PackageManager,
        intent: Intent
    ): List<android.content.pm.ResolveInfo> {
        val flags = PackageManager.MATCH_ALL
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            pm.queryIntentActivities(intent, PackageManager.ResolveInfoFlags.of(flags.toLong()))
        } else {
            @Suppress("DEPRECATION")
            pm.queryIntentActivities(intent, flags)
        }
    }
}
