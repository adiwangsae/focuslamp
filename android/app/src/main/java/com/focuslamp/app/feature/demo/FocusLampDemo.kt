package com.focuslamp.app.feature.demo

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.BarChart
import androidx.compose.material.icons.outlined.BluetoothDisabled
import androidx.compose.material.icons.outlined.CheckCircle
import androidx.compose.material.icons.outlined.Devices
import androidx.compose.material.icons.outlined.Email
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.Lightbulb
import androidx.compose.material.icons.outlined.Lock
import androidx.compose.material.icons.outlined.Pause
import androidx.compose.material.icons.outlined.PlayArrow
import androidx.compose.material.icons.outlined.Timer
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.compose.ui.res.stringResource
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.focuslamp.app.R
import com.focuslamp.app.core.designsystem.FocusLampShapeTokens
import com.focuslamp.app.core.designsystem.FocusLampSpacing
import com.focuslamp.app.core.designsystem.LocalFocusLampPalette
import com.focuslamp.app.domain.model.ActiveSessionState
import com.focuslamp.app.domain.model.DeviceState
import com.focuslamp.app.domain.model.FocusSession
import com.focuslamp.app.domain.model.SessionStatus
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale

@Composable
fun FocusLampDemo(
    viewModel: FocusLampDemoViewModel = hiltViewModel(),
    isDarkTheme: Boolean,
    onToggleTheme: () -> Unit,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val signedIn = state.isAuthenticated && state.user != null
    if (!signedIn) {
        LoginScreen(
            isLoading = state.isLoading,
            error = state.error,
            onLogin = viewModel::login,
            isDarkTheme = isDarkTheme,
            onToggleTheme = onToggleTheme,
            modifier = Modifier.fillMaxSize(),
        )
    } else {
        FocusLampAppShell(
            state = state,
            isDarkTheme = isDarkTheme,
            onToggleTheme = onToggleTheme,
            onSelectTab = viewModel::selectTab,
            onRequestEndSession = viewModel::requestEndSession,
            onSetPlannedMinutes = viewModel::setPlannedMinutes,
            onSetSubject = viewModel::setSubject,
            onStartSession = viewModel::startSession,
            onPauseSession = viewModel::togglePause,
            onCheckDevice = viewModel::checkDeviceConnection,
        )
    }

    if (state.showEndConfirmation) {
        AlertDialog(
            onDismissRequest = viewModel::dismissEndConfirmation,
            containerColor = MaterialTheme.colorScheme.surface,
            title = { Text(stringResource(R.string.focus_end_dialog_title)) },
            text = { Text(stringResource(R.string.focus_end_dialog_message)) },
            confirmButton = {
                TextButton(onClick = viewModel::confirmEndSession) {
                    Text(
                        stringResource(R.string.focus_confirm_end),
                        color = MaterialTheme.colorScheme.error,
                    )
                }
            },
            dismissButton = {
                TextButton(onClick = viewModel::dismissEndConfirmation) {
                    Text(stringResource(R.string.focus_continue))
                }
            },
        )
    }
}

@Composable
private fun LoginScreen(
    isLoading: Boolean,
    error: String?,
    onLogin: (String, String) -> Unit,
    isDarkTheme: Boolean,
    onToggleTheme: () -> Unit,
    modifier: Modifier = Modifier,
) {
    var email by remember { mutableStateOf("dev@focuslamp.local") }
    var password by remember { mutableStateOf("focuslamp") }
    val loadingDescription = stringResource(R.string.login_loading)
    Column(
        modifier = modifier
            .fillMaxSize()
            .padding(horizontal = FocusLampSpacing.xxLarge, vertical = FocusLampSpacing.xxxLarge),
        verticalArrangement = Arrangement.Center,
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            BrandMark()
            Spacer(Modifier.weight(1f))
            ThemeToggleButton(isDarkTheme = isDarkTheme, onToggleTheme = onToggleTheme)
        }
        Spacer(Modifier.height(FocusLampSpacing.xxxLarge))
        Text(
            stringResource(R.string.login_heading),
            style = MaterialTheme.typography.headlineLarge,
            fontWeight = FontWeight.Bold,
        )
        Spacer(Modifier.height(FocusLampSpacing.small))
        Text(
            stringResource(R.string.login_subtitle),
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        Spacer(Modifier.height(FocusLampSpacing.xxLarge))
        OutlinedTextField(
            value = email,
            onValueChange = { email = it },
            modifier = Modifier.fillMaxWidth(),
            label = { Text(stringResource(R.string.login_email_label)) },
            leadingIcon = { Icon(Icons.Outlined.Email, contentDescription = null) },
            singleLine = true,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
        )
        Spacer(Modifier.height(FocusLampSpacing.medium))
        OutlinedTextField(
            value = password,
            onValueChange = { password = it },
            modifier = Modifier.fillMaxWidth(),
            label = { Text(stringResource(R.string.login_password_label)) },
            leadingIcon = { Icon(Icons.Outlined.Lock, contentDescription = null) },
            singleLine = true,
            visualTransformation = PasswordVisualTransformation(),
        )
        if (error != null) {
            Spacer(Modifier.height(FocusLampSpacing.small))
            Text(error, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.bodySmall)
        }
        Spacer(Modifier.height(FocusLampSpacing.xLarge))
        Button(
            onClick = { onLogin(email, password) },
            modifier = Modifier
                .fillMaxWidth()
                .height(54.dp),
            enabled = !isLoading,
            shape = FocusLampShapeTokens.button,
        ) {
            if (isLoading) {
                CircularProgressIndicator(
                    modifier = Modifier.size(20.dp).semantics {
                        contentDescription = loadingDescription
                    },
                    strokeWidth = 2.dp,
                    color = MaterialTheme.colorScheme.primary,
                    trackColor = MaterialTheme.colorScheme.surfaceVariant,
                )
            } else {
                Text(
                    stringResource(R.string.login_button),
                    style = MaterialTheme.typography.titleMedium,
                )
            }
        }
        Spacer(Modifier.height(FocusLampSpacing.large))
        Text(
            stringResource(R.string.login_demo_note),
            modifier = Modifier.fillMaxWidth(),
            textAlign = TextAlign.Center,
            style = MaterialTheme.typography.labelMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun HomeScreen(
    name: String,
    sessions: List<FocusSession>,
    isDarkTheme: Boolean,
    onStartFocus: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val today = LocalDate.now().toString()
    val todayMinutes = sessions
        .filter { it.localDate == today }
        .sumOf { it.actualFocusSeconds / 60 }
    val totalXp = sessions.sumOf { it.xpEarned }
    val firstName = name.substringBefore(" ").trim()
    val progress = (todayMinutes / 60f).coerceIn(0f, 1f)
    val greetingName = firstName.ifBlank { stringResource(R.string.home_default_name) }
    val palette = LocalFocusLampPalette.current

    LazyColumn(
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(FocusLampSpacing.screenHorizontal),
        verticalArrangement = Arrangement.spacedBy(FocusLampSpacing.large),
    ) {
        item {
            Text(
                stringResource(R.string.home_overline),
                style = MaterialTheme.typography.labelMedium,
                color = MaterialTheme.colorScheme.primary,
            )
            Text(
                stringResource(R.string.home_greeting, greetingName),
                style = MaterialTheme.typography.headlineSmall,
                fontWeight = FontWeight.Bold,
            )
            Text(
                stringResource(R.string.home_subtitle),
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
        item {
            Card(
                colors = CardDefaults.cardColors(containerColor = palette.primary),
                shape = FocusLampShapeTokens.panel,
            ) {
                Column(Modifier.fillMaxWidth().padding(FocusLampSpacing.xLarge)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Column(Modifier.weight(1f)) {
                            Text(
                                stringResource(R.string.daily_target_label),
                                color = palette.onPrimary.copy(alpha = 0.8f),
                            )
                            Text(
                                stringResource(R.string.daily_target_progress, todayMinutes),
                                style = MaterialTheme.typography.headlineSmall,
                                fontWeight = FontWeight.Bold,
                                color = palette.onPrimary,
                            )
                        }
                        Icon(
                            Icons.Outlined.Timer,
                            contentDescription = null,
                            tint = if (isDarkTheme) palette.onPrimary else palette.warmAccent,
                            modifier = Modifier.size(38.dp),
                        )
                    }
                    Spacer(Modifier.height(FocusLampSpacing.large))
                    androidx.compose.material3.LinearProgressIndicator(
                        progress = { progress },
                        modifier = Modifier.fillMaxWidth().height(8.dp).clip(CircleShape),
                        color = palette.onPrimary,
                        trackColor = palette.onPrimary.copy(alpha = 0.2f),
                    )
                    Spacer(Modifier.height(FocusLampSpacing.large))
                    Button(
                        onClick = onStartFocus,
                        colors = ButtonDefaults.buttonColors(
                            containerColor = palette.surface,
                            contentColor = palette.primary,
                        ),
                    ) {
                        Icon(Icons.Outlined.PlayArrow, contentDescription = null)
                        Spacer(Modifier.width(FocusLampSpacing.xSmall))
                        Text(stringResource(R.string.start_focus_session))
                    }
                }
            }
        }
        item {
            Row(horizontalArrangement = Arrangement.spacedBy(FocusLampSpacing.medium)) {
                MetricCard(
                    stringResource(R.string.xp_collected),
                    "$totalXp",
                    Icons.Outlined.CheckCircle,
                    Modifier.weight(1f),
                )
                MetricCard(
                    stringResource(R.string.sessions_recorded),
                    "${sessions.size}",
                    Icons.Outlined.Timer,
                    Modifier.weight(1f),
                )
            }
        }
        item {
            SectionTitle(stringResource(R.string.latest_sessions))
        }
        if (sessions.isEmpty()) {
            item { EmptyCard(stringResource(R.string.home_no_sessions)) }
        } else {
            items(sessions.take(3), key = { it.id }) { session ->
                SessionRow(session)
            }
        }
        item {
            Text(
                stringResource(R.string.demo_repository_note),
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun FocusScreen(
    activeSession: com.focuslamp.app.domain.model.ActiveSessionRuntime?,
    remainingSeconds: Long,
    plannedMinutes: Int,
    subject: String,
    isLoading: Boolean,
    error: String?,
    onDurationChange: (Int) -> Unit,
    onSubjectChange: (String) -> Unit,
    onStart: () -> Unit,
    onPause: () -> Unit,
    onEnd: () -> Unit,
    modifier: Modifier = Modifier,
) {
    if (activeSession == null) {
        Column(
            modifier = modifier.fillMaxSize().padding(FocusLampSpacing.xxLarge),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Icon(Icons.Outlined.Timer, contentDescription = null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(48.dp))
            Spacer(Modifier.height(FocusLampSpacing.large))
            Text(
                stringResource(R.string.focus_title),
                style = MaterialTheme.typography.headlineLarge,
                fontWeight = FontWeight.Bold,
            )
            Text(
                stringResource(R.string.focus_setup_subtitle),
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Spacer(Modifier.height(FocusLampSpacing.xxLarge))
            Card(
                shape = FocusLampShapeTokens.panel,
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
            ) {
                Column(
                    Modifier.fillMaxWidth().padding(FocusLampSpacing.xLarge),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Text(
                        stringResource(R.string.focus_duration_label),
                        style = MaterialTheme.typography.titleMedium,
                    )
                    Spacer(Modifier.height(FocusLampSpacing.small))
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        TextButton(onClick = { onDurationChange(plannedMinutes - 5) }, enabled = plannedMinutes > 1) { Text("− 5") }
                        Text("$plannedMinutes", style = MaterialTheme.typography.displaySmall, fontWeight = FontWeight.Bold)
                        TextButton(onClick = { onDurationChange(plannedMinutes + 5) }, enabled = plannedMinutes < 480) { Text("+ 5") }
                    }
                    Text(
                        stringResource(R.string.focus_duration_range),
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    Spacer(Modifier.height(FocusLampSpacing.large))
                    OutlinedTextField(
                        value = subject,
                        onValueChange = onSubjectChange,
                        modifier = Modifier.fillMaxWidth(),
                        label = { Text(stringResource(R.string.focus_subject_label)) },
                        singleLine = true,
                    )
                    if (error != null) {
                        Spacer(Modifier.height(FocusLampSpacing.small))
                        Text(error, color = MaterialTheme.colorScheme.error)
                    }
                    Spacer(Modifier.height(FocusLampSpacing.large))
                    Button(onClick = onStart, modifier = Modifier.fillMaxWidth().height(52.dp), enabled = !isLoading) {
                        if (isLoading) CircularProgressIndicator(modifier = Modifier.size(20.dp), strokeWidth = 2.dp)
                        else {
                            Icon(Icons.Outlined.PlayArrow, contentDescription = null)
                            Spacer(Modifier.width(FocusLampSpacing.xSmall))
                            Text(stringResource(R.string.focus_start_button))
                        }
                    }
                }
            }
        }
    } else {
        val isPaused = activeSession.state == ActiveSessionState.PAUSED
        Column(
            modifier = modifier.fillMaxSize().padding(FocusLampSpacing.xxLarge),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center,
        ) {
            Text(
                stringResource(R.string.focus_session_heading),
                style = MaterialTheme.typography.labelLarge,
                color = MaterialTheme.colorScheme.primary,
            )
            Spacer(Modifier.height(FocusLampSpacing.xxLarge))
            Box(contentAlignment = Alignment.Center) {
                CircularProgressIndicator(
                    progress = { (remainingSeconds.toFloat() / (activeSession.plannedMinutes * 60f)).coerceIn(0f, 1f) },
                    modifier = Modifier.size(260.dp),
                    strokeWidth = 10.dp,
                    trackColor = MaterialTheme.colorScheme.surfaceVariant,
                )
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(formatDuration(remainingSeconds), style = MaterialTheme.typography.displayLarge, fontWeight = FontWeight.Bold)
                    Text(
                        if (isPaused) stringResource(R.string.focus_paused) else activeSession.subjectTag,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }
            Spacer(Modifier.height(FocusLampSpacing.xxLarge))
            Text(
                stringResource(
                    if (isPaused) R.string.focus_pause_encouragement
                    else R.string.focus_running_encouragement,
                ),
                textAlign = TextAlign.Center,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            if (error != null) {
                Spacer(Modifier.height(FocusLampSpacing.small))
                Text(error, color = MaterialTheme.colorScheme.error, textAlign = TextAlign.Center)
            }
            Spacer(Modifier.height(FocusLampSpacing.xxLarge))
            Button(onClick = onPause, modifier = Modifier.fillMaxWidth().height(52.dp)) {
                Icon(
                    if (isPaused) Icons.Outlined.PlayArrow else Icons.Outlined.Pause,
                    contentDescription = null,
                )
                Spacer(Modifier.width(FocusLampSpacing.small))
                Text(
                    stringResource(if (isPaused) R.string.focus_resume_button else R.string.focus_pause_button),
                )
            }
            Spacer(Modifier.height(FocusLampSpacing.small))
            TextButton(onClick = onEnd) {
                Text(stringResource(R.string.focus_end_button), color = MaterialTheme.colorScheme.error)
            }
        }
    }
}

@Composable
internal fun DashboardScreen(sessions: List<FocusSession>, modifier: Modifier = Modifier) {
    val totalFocusMinutes = sessions.sumOf { it.actualFocusSeconds / 60 }
    val completed = sessions.count { it.status == SessionStatus.COMPLETED }
    val completionRate = if (sessions.isEmpty()) 0 else completed * 100 / sessions.size
    LazyColumn(
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(FocusLampSpacing.screenHorizontal),
        verticalArrangement = Arrangement.spacedBy(FocusLampSpacing.large),
    ) {
        item {
            Text(
                stringResource(R.string.dashboard_overline),
                style = MaterialTheme.typography.labelMedium,
                color = MaterialTheme.colorScheme.primary,
            )
            Text(
                stringResource(R.string.dashboard_title),
                style = MaterialTheme.typography.headlineSmall,
                fontWeight = FontWeight.Bold,
            )
            Text(
                stringResource(R.string.dashboard_subtitle),
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
        item {
            Row(horizontalArrangement = Arrangement.spacedBy(FocusLampSpacing.medium)) {
                MetricCard(
                    stringResource(R.string.dashboard_total_focus),
                    stringResource(R.string.total_focus_minutes, totalFocusMinutes),
                    Icons.Outlined.Timer,
                    Modifier.weight(1f),
                )
                MetricCard(
                    stringResource(R.string.dashboard_completion),
                    "$completionRate%",
                    Icons.Outlined.BarChart,
                    Modifier.weight(1f),
                )
            }
        }
        item { SectionTitle(stringResource(R.string.dashboard_history)) }
        if (sessions.isEmpty()) item { EmptyCard(stringResource(R.string.dashboard_empty)) }
        items(sessions, key = { it.id }) { SessionRow(it) }
        item {
            Text(
                stringResource(R.string.dashboard_later_note),
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
    }
}

@Composable
internal fun DeviceScreen(
    device: DeviceState?,
    error: String?,
    onCheck: () -> Unit,
    modifier: Modifier = Modifier,
) {
    LazyColumn(
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(FocusLampSpacing.screenHorizontal),
        verticalArrangement = Arrangement.spacedBy(FocusLampSpacing.large),
    ) {
        item {
            Text(
                stringResource(R.string.device_overline),
                style = MaterialTheme.typography.labelMedium,
                color = MaterialTheme.colorScheme.primary,
            )
            Text(
                stringResource(R.string.device_title),
                style = MaterialTheme.typography.headlineSmall,
                fontWeight = FontWeight.Bold,
            )
            Text(
                stringResource(R.string.device_subtitle),
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
        item {
            Card(
                shape = FocusLampShapeTokens.panel,
                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
            ) {
                Column(
                    modifier = Modifier.fillMaxWidth().padding(FocusLampSpacing.xxLarge),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Icon(
                        if (device?.connected == true) Icons.Outlined.Lightbulb else Icons.Outlined.BluetoothDisabled,
                        contentDescription = null,
                        tint = if (device?.connected == true) LocalFocusLampPalette.current.sage else MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.size(50.dp),
                    )
                    Spacer(Modifier.height(FocusLampSpacing.medium))
                    Text(
                        stringResource(
                            if (device?.connected == true) R.string.device_connected
                            else R.string.device_not_connected,
                        ),
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.SemiBold,
                    )
                    Spacer(Modifier.height(FocusLampSpacing.small))
                    Text(
                        stringResource(
                            if (device?.connected == true) R.string.device_simulated_status
                            else R.string.device_not_paired,
                        ),
                        textAlign = TextAlign.Center,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    Spacer(Modifier.height(FocusLampSpacing.large))
                    Button(onClick = onCheck) {
                        Icon(Icons.Outlined.Devices, contentDescription = null)
                        Spacer(Modifier.width(FocusLampSpacing.small))
                        Text(stringResource(R.string.device_check_connection))
                    }
                    if (device?.isSimulated == true) {
                        Spacer(Modifier.height(FocusLampSpacing.small))
                        Text(
                            stringResource(R.string.device_demo_badge),
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.primary,
                        )
                    }
                    if (error != null) {
                        Spacer(Modifier.height(FocusLampSpacing.small))
                        Text(error, color = MaterialTheme.colorScheme.error)
                    }
                }
            }
        }
        item {
            Text(
                stringResource(R.string.device_timer_note),
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
    }
}

@Composable
private fun BrandMark() {
    val palette = LocalFocusLampPalette.current
    Row(verticalAlignment = Alignment.CenterVertically) {
        Surface(shape = FocusLampShapeTokens.button, color = palette.primary) {
            Icon(
                Icons.Outlined.Lightbulb,
                contentDescription = null,
                tint = palette.onPrimary,
                modifier = Modifier.padding(FocusLampSpacing.small).size(28.dp),
            )
        }
        Spacer(Modifier.width(FocusLampSpacing.medium))
        Column {
            Text(
                stringResource(R.string.app_name),
                style = MaterialTheme.typography.titleLarge,
                fontWeight = FontWeight.Bold,
            )
            Text(
                stringResource(R.string.brand_tagline),
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
    }
}

@Composable
private fun MetricCard(title: String, value: String, icon: androidx.compose.ui.graphics.vector.ImageVector, modifier: Modifier = Modifier) {
    Card(
        modifier = modifier,
        shape = FocusLampShapeTokens.card,
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
    ) {
        Column(Modifier.fillMaxWidth().padding(FocusLampSpacing.large)) {
            Icon(icon, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
            Spacer(Modifier.height(FocusLampSpacing.small))
            Text(value, style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
            Text(title, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
    }
}

@Composable
private fun SessionRow(session: FocusSession) {
    Card(
        shape = FocusLampShapeTokens.card,
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth().padding(FocusLampSpacing.large),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Surface(shape = FocusLampShapeTokens.control, color = MaterialTheme.colorScheme.secondaryContainer) {
                Icon(
                    Icons.Outlined.Timer,
                    contentDescription = null,
                    tint = MaterialTheme.colorScheme.primary,
                    modifier = Modifier.padding(FocusLampSpacing.small),
                )
            }
            Spacer(Modifier.width(FocusLampSpacing.medium))
            Column(Modifier.weight(1f)) {
                Text(
                    session.subjectTag.ifBlank { stringResource(R.string.session_default_subject) },
                    fontWeight = FontWeight.SemiBold,
                )
                Text(
                    formatSessionDate(session.localDate, stringResource(R.string.session_date_unavailable)),
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
            Column(horizontalAlignment = Alignment.End) {
                Text(
                    stringResource(R.string.session_minutes, session.actualFocusSeconds / 60),
                    fontWeight = FontWeight.SemiBold,
                )
                Text(
                    stringResource(
                        if (session.status == SessionStatus.COMPLETED) R.string.session_completed
                        else R.string.session_interrupted,
                    ),
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        }
    }
}

@Composable
private fun SectionTitle(title: String) {
    Text(title, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
}

@Composable
private fun EmptyCard(message: String) {
    Card(
        shape = FocusLampShapeTokens.card,
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
    ) {
        Text(
            message,
            modifier = Modifier.fillMaxWidth().padding(FocusLampSpacing.large),
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
    }
}

private fun formatDuration(seconds: Long): String {
    val hours = seconds / 3_600
    val minutes = (seconds % 3_600) / 60
    val remainder = seconds % 60
    return if (hours > 0) "%d:%02d:%02d".format(hours, minutes, remainder)
    else "%02d:%02d".format(minutes, remainder)
}

private fun formatSessionDate(value: String, unavailableLabel: String): String {
    if (value.isBlank()) return unavailableLabel
    return try {
        LocalDate.parse(value).format(DateTimeFormatter.ofPattern("d MMM yyyy", Locale.getDefault()))
    } catch (_: java.time.format.DateTimeParseException) {
        value
    }
}
