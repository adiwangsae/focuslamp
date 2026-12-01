package com.focuslamp.app.feature.demo

import androidx.activity.compose.BackHandler
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.core.tween
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.BarChart
import androidx.compose.material.icons.outlined.DarkMode
import androidx.compose.material.icons.outlined.Devices
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.LightMode
import androidx.compose.material.icons.outlined.Lightbulb
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.outlined.Timer
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationDrawerItem
import androidx.compose.material3.NavigationRail
import androidx.compose.material3.NavigationRailItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavHostController
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navDeepLink
import com.focuslamp.app.R
import com.focuslamp.app.core.designsystem.FocusLampElevation
import com.focuslamp.app.core.designsystem.FocusLampPalette
import com.focuslamp.app.core.designsystem.FocusLampShapeTokens
import com.focuslamp.app.core.designsystem.FocusLampSpacing
import com.focuslamp.app.core.designsystem.LocalFocusLampPalette
import com.focuslamp.app.domain.model.ActiveSessionState
import com.focuslamp.app.domain.model.DeviceState
import com.focuslamp.app.domain.model.FocusSession
import com.focuslamp.app.domain.model.SessionStatus

private data class FocusLampDestination(
    val route: String,
    val label: Int,
    val icon: ImageVector,
    val demoTab: DemoTab?,
    val isHome: Boolean = false,
) {
    companion object {
        val Focus = FocusLampDestination("focus", R.string.nav_focus, Icons.Outlined.Timer, DemoTab.FOCUS)
        val Dashboard = FocusLampDestination("dashboard", R.string.nav_dashboard, Icons.Outlined.BarChart, DemoTab.DASHBOARD)
        val Home = FocusLampDestination("home", R.string.nav_home, Icons.Outlined.Home, DemoTab.HOME, isHome = true)
        val Device = FocusLampDestination("device", R.string.nav_device, Icons.Outlined.Devices, DemoTab.DEVICE)
        val Profile = FocusLampDestination("profile", R.string.nav_profile, Icons.Outlined.Person, null)

        val all = listOf(Focus, Dashboard, Home, Device, Profile)

        fun forRoute(route: String?) = all.firstOrNull { it.route == route } ?: Home
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun FocusLampAppShell(
    state: FocusLampDemoState,
    isDarkTheme: Boolean,
    onToggleTheme: () -> Unit,
    onSelectTab: (DemoTab) -> Unit,
    onRequestEndSession: () -> Unit,
    onSetPlannedMinutes: (Int) -> Unit,
    onSetSubject: (String) -> Unit,
    onStartSession: () -> Unit,
    onPauseSession: () -> Unit,
    onCheckDevice: () -> Unit,
) {
    val startDestination = remember {
        when (state.selectedTab) {
            DemoTab.HOME -> FocusLampDestination.Home.route
            DemoTab.FOCUS -> FocusLampDestination.Focus.route
            DemoTab.DASHBOARD -> FocusLampDestination.Dashboard.route
            DemoTab.DEVICE -> FocusLampDestination.Device.route
        }
    }
    val navController = rememberNavController()
    val backStackEntry by navController.currentBackStackEntryAsState()
    val currentRoute = backStackEntry?.destination?.route ?: startDestination
    val activeFocus = currentRoute == FocusLampDestination.Focus.route && state.activeSession != null

    BackHandler(enabled = activeFocus, onBack = onRequestEndSession)

    LaunchedEffect(currentRoute) {
        FocusLampDestination.forRoute(currentRoute).demoTab?.let(onSelectTab)
    }

    BoxWithConstraints(Modifier.fillMaxSize()) {
        val useRail = maxWidth >= 600.dp
        val useSidebar = maxWidth >= 1000.dp
        val contentMaxWidth = if (useSidebar) 1152.dp else 640.dp

        Scaffold(
            containerColor = MaterialTheme.colorScheme.background,
            topBar = {
                FocusLampTopBar(
                    isDarkTheme = isDarkTheme,
                    onToggleTheme = onToggleTheme,
                )
            },
            bottomBar = {
                if (!useRail && !activeFocus) {
                    FocusLampBottomNavigation(
                        selectedRoute = currentRoute,
                        onSelect = { destination ->
                            navController.navigateTo(destination)
                        },
                    )
                }
            },
        ) { contentPadding ->
            Row(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(contentPadding),
            ) {
                if (useSidebar && !activeFocus) {
                    FocusLampSidebar(
                        selectedRoute = currentRoute,
                        onSelect = { destination ->
                            navController.navigateTo(destination)
                        },
                    )
                } else if (useRail && !activeFocus) {
                    FocusLampNavigationRail(
                        selectedRoute = currentRoute,
                        onSelect = { destination ->
                            navController.navigateTo(destination)
                        },
                    )
                }

                Box(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxHeight(),
                    contentAlignment = Alignment.TopCenter,
                ) {
                    NavHost(
                        navController = navController,
                        startDestination = startDestination,
                        modifier = Modifier
                            .fillMaxHeight()
                            .widthIn(max = contentMaxWidth)
                            .fillMaxWidth(),
                        enterTransition = {
                            fadeIn(tween(180)) + slideInHorizontally(tween(180)) { it / 24 }
                        },
                        exitTransition = {
                            fadeOut(tween(140)) + slideOutHorizontally(tween(140)) { -it / 32 }
                        },
                        popEnterTransition = {
                            fadeIn(tween(180)) + slideInHorizontally(tween(180)) { -it / 32 }
                        },
                        popExitTransition = {
                            fadeOut(tween(140)) + slideOutHorizontally(tween(140)) { it / 24 }
                        },
                    ) {
                        composable(
                            route = FocusLampDestination.Home.route,
                            deepLinks = listOf(navDeepLink { uriPattern = "focuslamp://home" }),
                        ) {
                            HomeScreen(
                                name = state.user?.name.orEmpty(),
                                sessions = state.sessions,
                                isDarkTheme = isDarkTheme,
                                onStartFocus = {
                                    navController.navigateTo(FocusLampDestination.Focus)
                                },
                            )
                        }
                        composable(
                            route = FocusLampDestination.Focus.route,
                            deepLinks = listOf(navDeepLink { uriPattern = "focuslamp://focus" }),
                        ) {
                            FocusScreen(
                                activeSession = state.activeSession,
                                remainingSeconds = state.remainingSeconds,
                                plannedMinutes = state.plannedMinutes,
                                subject = state.subject,
                                isLoading = state.isLoading,
                                error = state.error,
                                onDurationChange = onSetPlannedMinutes,
                                onSubjectChange = onSetSubject,
                                onStart = onStartSession,
                                onPause = onPauseSession,
                                onEnd = onRequestEndSession,
                            )
                        }
                        composable(
                            route = FocusLampDestination.Dashboard.route,
                            deepLinks = listOf(navDeepLink { uriPattern = "focuslamp://dashboard" }),
                        ) {
                            DashboardScreen(sessions = state.sessions)
                        }
                        composable(
                            route = FocusLampDestination.Device.route,
                            deepLinks = listOf(navDeepLink { uriPattern = "focuslamp://device" }),
                        ) {
                            DeviceScreen(
                                device = state.device,
                                error = state.error,
                                onCheck = onCheckDevice,
                            )
                        }
                        composable(
                            route = FocusLampDestination.Profile.route,
                            deepLinks = listOf(navDeepLink { uriPattern = "focuslamp://profile" }),
                        ) {
                            ProfilePlaceholder()
                        }
                    }
                }
            }
        }
    }
}

private fun NavHostController.navigateTo(destination: FocusLampDestination) {
    navigate(destination.route) {
        popUpTo(graph.findStartDestination().id) {
            saveState = true
        }
        launchSingleTop = true
        restoreState = true
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun FocusLampTopBar(
    isDarkTheme: Boolean,
    onToggleTheme: () -> Unit,
) {
    TopAppBar(
        title = { FocusLampWordmark() },
        actions = {
            ThemeToggleButton(isDarkTheme = isDarkTheme, onToggleTheme = onToggleTheme)
        },
        colors = TopAppBarDefaults.topAppBarColors(
            containerColor = MaterialTheme.colorScheme.surface,
            titleContentColor = MaterialTheme.colorScheme.onSurface,
        ),
    )
}

@Composable
internal fun ThemeToggleButton(
    isDarkTheme: Boolean,
    onToggleTheme: () -> Unit,
) {
    IconButton(
        onClick = onToggleTheme,
        modifier = Modifier.padding(end = FocusLampSpacing.small),
    ) {
        Icon(
            imageVector = if (isDarkTheme) Icons.Outlined.LightMode else Icons.Outlined.DarkMode,
            contentDescription = stringResource(
                if (isDarkTheme) R.string.theme_switch_to_light else R.string.theme_switch_to_dark,
            ),
            tint = MaterialTheme.colorScheme.onSurface,
        )
    }
}

@Composable
private fun FocusLampWordmark() {
    val palette = LocalFocusLampPalette.current
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(FocusLampSpacing.small),
    ) {
        Box(
            modifier = Modifier
                .size(36.dp)
                .padding(0.dp),
            contentAlignment = Alignment.Center,
        ) {
            Surface(
                modifier = Modifier.fillMaxSize(),
                shape = FocusLampShapeTokens.control,
                color = palette.primary,
            ) {}
            Icon(
                imageVector = Icons.Outlined.Lightbulb,
                contentDescription = null,
                tint = palette.onPrimary,
                modifier = Modifier.size(21.dp),
            )
        }
        Text(
            text = stringResource(R.string.app_name),
            style = MaterialTheme.typography.titleLarge,
            fontWeight = FontWeight.Bold,
            color = MaterialTheme.colorScheme.primary,
        )
    }
}

@Composable
private fun FocusLampBottomNavigation(
    selectedRoute: String,
    onSelect: (FocusLampDestination) -> Unit,
) {
    NavigationBar(
        containerColor = MaterialTheme.colorScheme.surface,
        tonalElevation = FocusLampElevation.card,
    ) {
        FocusLampDestination.all.forEach { destination ->
            val selected = selectedRoute == destination.route
            NavigationBarItem(
                selected = selected,
                onClick = { onSelect(destination) },
                icon = {
                    DestinationIcon(
                        destination = destination,
                        selected = selected,
                        emphasized = destination.isHome,
                    )
                },
                label = { Text(stringResource(destination.label)) },
            )
        }
    }
}

@Composable
private fun FocusLampNavigationRail(
    selectedRoute: String,
    onSelect: (FocusLampDestination) -> Unit,
) {
    NavigationRail(
        containerColor = MaterialTheme.colorScheme.surface,
        header = { FocusLampWordmark() },
    ) {
        FocusLampDestination.all.forEach { destination ->
            val selected = selectedRoute == destination.route
            NavigationRailItem(
                selected = selected,
                onClick = { onSelect(destination) },
                icon = {
                    DestinationIcon(
                        destination = destination,
                        selected = selected,
                        emphasized = destination.isHome,
                    )
                },
                label = { Text(stringResource(destination.label)) },
                alwaysShowLabel = true,
            )
        }
    }
}

@Composable
private fun FocusLampSidebar(
    selectedRoute: String,
    onSelect: (FocusLampDestination) -> Unit,
) {
    Column(
        modifier = Modifier
            .fillMaxHeight()
            .width(248.dp)
            .padding(FocusLampSpacing.large),
        verticalArrangement = Arrangement.spacedBy(FocusLampSpacing.small),
    ) {
        FocusLampWordmark()
        Spacer(Modifier.height(FocusLampSpacing.large))
        FocusLampDestination.all.forEach { destination ->
            val selected = selectedRoute == destination.route
            NavigationDrawerItem(
                selected = selected,
                onClick = { onSelect(destination) },
                icon = {
                    DestinationIcon(
                        destination = destination,
                        selected = selected,
                        emphasized = destination.isHome,
                    )
                },
                label = { Text(stringResource(destination.label)) },
                modifier = Modifier.fillMaxWidth(),
                shape = FocusLampShapeTokens.control,
            )
        }
    }
}

@Composable
private fun DestinationIcon(
    destination: FocusLampDestination,
    selected: Boolean,
    emphasized: Boolean,
) {
    val palette: FocusLampPalette = LocalFocusLampPalette.current
    val iconSize = if (emphasized) 28.dp else 22.dp
    Box(
        modifier = Modifier
            .size(if (emphasized) 44.dp else 32.dp),
        contentAlignment = Alignment.Center,
    ) {
        if (emphasized && selected) {
            Surface(
                modifier = Modifier.fillMaxSize(),
                shape = CircleShape,
                color = palette.primary,
            ) {}
        }
        Icon(
            imageVector = destination.icon,
            contentDescription = null,
            modifier = Modifier.size(iconSize),
            tint = when {
                emphasized && selected -> palette.onPrimary
                selected -> MaterialTheme.colorScheme.primary
                else -> MaterialTheme.colorScheme.onSurfaceVariant
            },
        )
    }
}

@Composable
private fun ProfilePlaceholder() {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(FocusLampSpacing.xxLarge),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text(
            text = stringResource(R.string.profile_pending_heading),
            style = MaterialTheme.typography.headlineLarge,
            color = MaterialTheme.colorScheme.onBackground,
        )
        Spacer(Modifier.height(FocusLampSpacing.small))
        Text(
            text = stringResource(R.string.profile_pending_message),
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
    }
}
