package com.focuslamp.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.core.view.WindowCompat
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.focuslamp.app.core.designsystem.FocusLampTheme
import com.focuslamp.app.core.datastore.ThemePreferenceStore
import com.focuslamp.app.domain.model.ThemeMode
import com.focuslamp.app.feature.demo.FocusLampDemo
import dagger.hilt.android.AndroidEntryPoint
import kotlinx.coroutines.launch

@AndroidEntryPoint
class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            val preferenceStore = remember { ThemePreferenceStore(applicationContext) }
            val savedTheme = preferenceStore.themeMode.collectAsStateWithLifecycle(initialValue = null).value
            val systemDarkTheme = isSystemInDarkTheme()
            val darkTheme = savedTheme?.let { it == ThemeMode.DARK } ?: systemDarkTheme
            val coroutineScope = rememberCoroutineScope()

            SideEffect {
                val insetsController = WindowCompat.getInsetsController(window, window.decorView)
                insetsController.isAppearanceLightStatusBars = !darkTheme
                insetsController.isAppearanceLightNavigationBars = !darkTheme
            }

            FocusLampTheme(darkTheme = darkTheme) {
                FocusLampDemo(
                    isDarkTheme = darkTheme,
                    onToggleTheme = {
                        coroutineScope.launch {
                            preferenceStore.setThemeMode(
                                if (darkTheme) ThemeMode.LIGHT else ThemeMode.DARK,
                            )
                        }
                    },
                )
            }
        }
    }
}
