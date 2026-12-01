package com.focuslamp.app.core.datastore

import android.content.Context
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import com.focuslamp.app.domain.model.ThemeMode
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

private val Context.focusLampDataStore by preferencesDataStore(name = "focuslamp_preferences")

class ThemePreferenceStore(context: Context) {
    private val dataStore = context.applicationContext.focusLampDataStore

    val themeMode: Flow<ThemeMode?> = dataStore.data.map { preferences ->
        when (preferences[THEME_MODE_KEY]) {
            null -> null
            LIGHT_MODE -> ThemeMode.LIGHT
            DARK_MODE -> ThemeMode.DARK
            else -> error("Unsupported persisted FocusLamp theme mode")
        }
    }

    suspend fun setThemeMode(themeMode: ThemeMode) {
        dataStore.edit { preferences ->
            preferences[THEME_MODE_KEY] = when (themeMode) {
                ThemeMode.LIGHT -> LIGHT_MODE
                ThemeMode.DARK -> DARK_MODE
            }
        }
    }

    private companion object {
        val THEME_MODE_KEY = stringPreferencesKey("theme_mode")
        const val LIGHT_MODE = "light"
        const val DARK_MODE = "dark"
    }
}
