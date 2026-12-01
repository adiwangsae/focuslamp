package com.focuslamp.app.core.designsystem

import androidx.compose.animation.animateColor
import androidx.compose.animation.core.tween
import androidx.compose.animation.core.updateTransition
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.graphics.Color

private val LightColorScheme = lightColorScheme(
    primary = FocusLampPalettes.Light.primary,
    onPrimary = FocusLampPalettes.Light.onPrimary,
    primaryContainer = FocusLampPalettes.Light.softBlue,
    onPrimaryContainer = FocusLampPalettes.Light.primary,
    secondary = FocusLampPalettes.Light.secondary,
    onSecondary = FocusLampPalettes.Light.onSecondary,
    secondaryContainer = FocusLampPalettes.Light.sageSoft,
    onSecondaryContainer = FocusLampPalettes.Light.sage,
    tertiary = FocusLampPalettes.Light.sage,
    onTertiary = Color.White,
    tertiaryContainer = FocusLampPalettes.Light.sageSoft,
    onTertiaryContainer = FocusLampPalettes.Light.sage,
    background = FocusLampPalettes.Light.background,
    onBackground = FocusLampPalettes.Light.mainText,
    surface = FocusLampPalettes.Light.surface,
    onSurface = FocusLampPalettes.Light.mainText,
    surfaceVariant = FocusLampPalettes.Light.softBlue,
    onSurfaceVariant = FocusLampPalettes.Light.mutedText,
    outline = FocusLampPalettes.Light.border,
    outlineVariant = FocusLampPalettes.Light.border,
    error = FocusLampPalettes.Light.error,
)

private val DarkColorScheme = darkColorScheme(
    primary = FocusLampPalettes.Dark.primary,
    onPrimary = FocusLampPalettes.Dark.onPrimary,
    primaryContainer = FocusLampPalettes.Dark.softBlue,
    onPrimaryContainer = FocusLampPalettes.Dark.mainText,
    secondary = FocusLampPalettes.Dark.secondary,
    onSecondary = FocusLampPalettes.Dark.onSecondary,
    secondaryContainer = FocusLampPalettes.Dark.sageSoft,
    onSecondaryContainer = FocusLampPalettes.Dark.sage,
    tertiary = FocusLampPalettes.Dark.sage,
    onTertiary = FocusLampPalettes.Dark.background,
    tertiaryContainer = FocusLampPalettes.Dark.sageSoft,
    onTertiaryContainer = FocusLampPalettes.Dark.sage,
    background = FocusLampPalettes.Dark.background,
    onBackground = FocusLampPalettes.Dark.mainText,
    surface = FocusLampPalettes.Dark.surface,
    onSurface = FocusLampPalettes.Dark.mainText,
    surfaceVariant = FocusLampPalettes.Dark.softBlue,
    onSurfaceVariant = FocusLampPalettes.Dark.mutedText,
    outline = FocusLampPalettes.Dark.border,
    outlineVariant = FocusLampPalettes.Dark.border,
    error = FocusLampPalettes.Dark.error,
)

@Composable
fun FocusLampTheme(
    darkTheme: Boolean,
    content: @Composable () -> Unit,
) {
    val transition = updateTransition(targetState = darkTheme, label = "theme-transition")
    val palette = FocusLampPalette(
        primary = transition.color(FocusLampPalettes.Light.primary, FocusLampPalettes.Dark.primary, "primary"),
        onPrimary = transition.color(FocusLampPalettes.Light.onPrimary, FocusLampPalettes.Dark.onPrimary, "on-primary"),
        secondary = transition.color(FocusLampPalettes.Light.secondary, FocusLampPalettes.Dark.secondary, "secondary"),
        onSecondary = transition.color(FocusLampPalettes.Light.onSecondary, FocusLampPalettes.Dark.onSecondary, "on-secondary"),
        softBlue = transition.color(FocusLampPalettes.Light.softBlue, FocusLampPalettes.Dark.softBlue, "soft-blue"),
        background = transition.color(FocusLampPalettes.Light.background, FocusLampPalettes.Dark.background, "background"),
        mainText = transition.color(FocusLampPalettes.Light.mainText, FocusLampPalettes.Dark.mainText, "main-text"),
        surface = transition.color(FocusLampPalettes.Light.surface, FocusLampPalettes.Dark.surface, "surface"),
        mutedText = transition.color(FocusLampPalettes.Light.mutedText, FocusLampPalettes.Dark.mutedText, "muted-text"),
        border = transition.color(FocusLampPalettes.Light.border, FocusLampPalettes.Dark.border, "border"),
        surfaceSubtle = transition.color(FocusLampPalettes.Light.surfaceSubtle, FocusLampPalettes.Dark.surfaceSubtle, "surface-subtle"),
        electric = transition.color(FocusLampPalettes.Light.electric, FocusLampPalettes.Dark.electric, "electric"),
        ultramarine = transition.color(FocusLampPalettes.Light.ultramarine, FocusLampPalettes.Dark.ultramarine, "ultramarine"),
        sage = transition.color(FocusLampPalettes.Light.sage, FocusLampPalettes.Dark.sage, "sage"),
        sageSoft = transition.color(FocusLampPalettes.Light.sageSoft, FocusLampPalettes.Dark.sageSoft, "sage-soft"),
        sageBorder = transition.color(FocusLampPalettes.Light.sageBorder, FocusLampPalettes.Dark.sageBorder, "sage-border"),
        olive = transition.color(FocusLampPalettes.Light.olive, FocusLampPalettes.Dark.olive, "olive"),
        oliveSoft = transition.color(FocusLampPalettes.Light.oliveSoft, FocusLampPalettes.Dark.oliveSoft, "olive-soft"),
        warmAccent = transition.color(FocusLampPalettes.Light.warmAccent, FocusLampPalettes.Dark.warmAccent, "warm-accent"),
        warmAccentSoft = transition.color(FocusLampPalettes.Light.warmAccentSoft, FocusLampPalettes.Dark.warmAccentSoft, "warm-accent-soft"),
        glassBackground = transition.color(FocusLampPalettes.Light.glassBackground, FocusLampPalettes.Dark.glassBackground, "glass-background"),
        glassBorder = transition.color(FocusLampPalettes.Light.glassBorder, FocusLampPalettes.Dark.glassBorder, "glass-border"),
        glassRing = transition.color(FocusLampPalettes.Light.glassRing, FocusLampPalettes.Dark.glassRing, "glass-ring"),
        error = transition.color(FocusLampPalettes.Light.error, FocusLampPalettes.Dark.error, "error"),
    )
    val targetScheme = if (darkTheme) DarkColorScheme else LightColorScheme
    val colorScheme = targetScheme.copy(
        primary = palette.primary,
        onPrimary = palette.onPrimary,
        primaryContainer = palette.softBlue,
        onPrimaryContainer = palette.primary,
        secondary = palette.secondary,
        onSecondary = palette.onSecondary,
        secondaryContainer = palette.sageSoft,
        onSecondaryContainer = palette.sage,
        tertiary = palette.sage,
        tertiaryContainer = palette.sageSoft,
        onTertiaryContainer = palette.sage,
        background = palette.background,
        onBackground = palette.mainText,
        surface = palette.surface,
        onSurface = palette.mainText,
        surfaceVariant = palette.softBlue,
        onSurfaceVariant = palette.mutedText,
        surfaceTint = palette.primary,
        outline = palette.border,
        outlineVariant = palette.border,
        error = palette.error,
    )

    CompositionLocalProvider(LocalFocusLampPalette provides palette) {
        MaterialTheme(
            colorScheme = colorScheme,
            typography = FocusLampTypography,
            shapes = FocusLampShapes,
            content = content,
        )
    }
}

@Composable
private fun androidx.compose.animation.core.Transition<Boolean>.color(
    light: Color,
    dark: Color,
    label: String,
): Color = animateColor(
    transitionSpec = { tween(durationMillis = 280) },
    label = label,
) { isDark -> if (isDark) dark else light }.value
