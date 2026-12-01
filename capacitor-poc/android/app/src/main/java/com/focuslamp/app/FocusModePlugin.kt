package com.focuslamp.app

import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

@CapacitorPlugin(name = "FocusMode")
class FocusModePlugin : Plugin() {
    @Volatile
    private var immersiveModeEnabled = false

    @PluginMethod
    fun setImmersiveMode(call: PluginCall) {
        val enabled = call.getBoolean("enabled", false) ?: false
        immersiveModeEnabled = enabled
        updateSystemBars(enabled) {
            call.resolve()
        }
    }

    override fun handleOnPause() {
        updateSystemBars(false)
        super.handleOnPause()
    }

    override fun handleOnResume() {
        super.handleOnResume()
        updateSystemBars(immersiveModeEnabled)
    }

    override fun handleOnDestroy() {
        immersiveModeEnabled = false
        super.handleOnDestroy()
    }

    private fun updateSystemBars(immersive: Boolean, onUpdated: (() -> Unit)? = null) {
        val hostActivity = activity
        hostActivity.runOnUiThread {
            val window = hostActivity.window
            val decorView = window.decorView
            WindowCompat.setDecorFitsSystemWindows(window, !immersive)

            val controller = WindowCompat.getInsetsController(window, decorView)
            controller.systemBarsBehavior =
                if (immersive) {
                    WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
                } else {
                    WindowInsetsControllerCompat.BEHAVIOR_DEFAULT
                }

            if (immersive) {
                controller.hide(WindowInsetsCompat.Type.systemBars())
            } else {
                controller.show(WindowInsetsCompat.Type.systemBars())
            }
            onUpdated?.invoke()
        }
    }
}
