package com.focuslamp.app.core.designsystem

import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color

data class FocusLampPalette(
    val primary: Color,
    val onPrimary: Color,
    val secondary: Color,
    val onSecondary: Color,
    val softBlue: Color,
    val background: Color,
    val mainText: Color,
    val surface: Color,
    val mutedText: Color,
    val border: Color,
    val surfaceSubtle: Color,
    val electric: Color,
    val ultramarine: Color,
    val sage: Color,
    val sageSoft: Color,
    val sageBorder: Color,
    val olive: Color,
    val oliveSoft: Color,
    val warmAccent: Color,
    val warmAccentSoft: Color,
    val glassBackground: Color,
    val glassBorder: Color,
    val glassRing: Color,
    val error: Color,
)

object FocusLampPalettes {
    val Light = FocusLampPalette(
        primary = Color(0xFF0028B3),
        onPrimary = Color.White,
        secondary = Color(0xFF1746C8),
        onSecondary = Color.White,
        softBlue = Color(0xFFEAF0FC),
        background = Color(0xFFF5F7FB),
        mainText = Color(0xFF252B38),
        surface = Color.White,
        mutedText = Color(0xFF52617E),
        border = Color(0xFFDCE4F0),
        surfaceSubtle = Color(0xFFEEF2F8),
        electric = Color(0xFF2454FF),
        ultramarine = Color(0xFF102B7A),
        sage = Color(0xFF4B735C),
        sageSoft = Color(0xFFE9F2EC),
        sageBorder = Color(0xFFC9DED1),
        olive = Color(0xFF687849),
        oliveSoft = Color(0xFFEFF2E6),
        warmAccent = Color(0xFFF5C26B),
        warmAccentSoft = Color(0xFFFFE8B8),
        glassBackground = Color(0xC7FFFFFF),
        glassBorder = Color(0xB8FFFFFF),
        glassRing = Color(0x170F2557),
        error = Color(0xFFDC2626),
    )

    val Dark = FocusLampPalette(
        primary = Color(0xFF8BA8FF),
        onPrimary = Color(0xFF111827),
        secondary = Color(0xFF5479E8),
        onSecondary = Color.White,
        softBlue = Color(0xFF202B42),
        background = Color(0xFF111827),
        mainText = Color(0xFFF3F5FA),
        surface = Color(0xFF1C2638),
        mutedText = Color(0xFF9BA8C4),
        border = Color(0xFF24334F),
        surfaceSubtle = Color(0xFF0F182B),
        electric = Color(0xFF5D87FF),
        ultramarine = Color(0xFF152D6E),
        sage = Color(0xFF7FB395),
        sageSoft = Color(0xFF15261F),
        sageBorder = Color(0xFF264034),
        olive = Color(0xFFA4B57E),
        oliveSoft = Color(0xFF212818),
        warmAccent = Color(0xFFF5C26B),
        warmAccentSoft = Color(0x33F5C26B),
        glassBackground = Color(0xC71C2638),
        glassBorder = Color(0x298BA8FF),
        glassRing = Color(0x248BA8FF),
        error = Color(0xFFEF5350),
    )
}

val LocalFocusLampPalette = staticCompositionLocalOf { FocusLampPalettes.Light }
