package com.focuslamp.app.core.designsystem

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

private val LightColorScheme = lightColorScheme(
    primary = FocusLampColors.LightPrimary,
    onPrimary = Color.White,
    primaryContainer = FocusLampColors.LightSoftBlue,
    onPrimaryContainer = FocusLampColors.LightPrimary,
    secondary = FocusLampColors.LightSecondary,
    onSecondary = Color.White,
    background = FocusLampColors.LightBackground,
    onBackground = FocusLampColors.LightMainText,
    surface = FocusLampColors.LightSurface,
    onSurface = FocusLampColors.LightMainText,
    surfaceVariant = FocusLampColors.LightSoftBlue,
    onSurfaceVariant = FocusLampColors.LightMutedText,
    outline = FocusLampColors.LightBorder,
    error = FocusLampColors.ErrorRed,
)

private val DarkColorScheme = darkColorScheme(
    primary = FocusLampColors.DarkPrimary,
    onPrimary = FocusLampColors.DarkBackground,
    primaryContainer = FocusLampColors.DarkSoftBlue,
    onPrimaryContainer = FocusLampColors.DarkMainText,
    secondary = FocusLampColors.DarkSecondary,
    onSecondary = Color.White,
    background = FocusLampColors.DarkBackground,
    onBackground = FocusLampColors.DarkMainText,
    surface = FocusLampColors.DarkSurface,
    onSurface = FocusLampColors.DarkMainText,
    surfaceVariant = FocusLampColors.DarkSoftBlue,
    onSurfaceVariant = FocusLampColors.DarkMutedText,
    outline = FocusLampColors.DarkBorder,
    error = FocusLampColors.ErrorRed,
)

@Composable
fun FocusLampTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    content: @Composable () -> Unit,
) {
    val colorScheme = if (darkTheme) DarkColorScheme else LightColorScheme
    MaterialTheme(
        colorScheme = colorScheme,
        typography = FocusLampTypography,
        content = content,
    )
}
