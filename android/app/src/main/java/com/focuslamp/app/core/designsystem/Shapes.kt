package com.focuslamp.app.core.designsystem

import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Shapes
import androidx.compose.ui.unit.dp

object FocusLampSpacing {
    val xSmall = 4.dp
    val small = 8.dp
    val medium = 12.dp
    val large = 16.dp
    val xLarge = 20.dp
    val xxLarge = 24.dp
    val xxxLarge = 32.dp
    val screenHorizontal = 20.dp
}

object FocusLampShapeTokens {
    val control = RoundedCornerShape(12.dp)
    val button = RoundedCornerShape(14.dp)
    val card = RoundedCornerShape(20.dp)
    val panel = RoundedCornerShape(24.dp)
    val largePanel = RoundedCornerShape(32.dp)
    val pill = CircleShape
}

object FocusLampElevation {
    val flat = 0.dp
    val card = 2.dp
    val raised = 8.dp
    val overlay = 16.dp
}

val FocusLampShapes = Shapes(
    extraSmall = RoundedCornerShape(8.dp),
    small = FocusLampShapeTokens.control,
    medium = RoundedCornerShape(18.dp),
    large = FocusLampShapeTokens.panel,
    extraLarge = FocusLampShapeTokens.largePanel,
)
