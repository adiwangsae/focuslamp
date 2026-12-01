package com.focuslamp.app.feature.demo

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.focuslamp.app.domain.model.ActiveSessionRuntime
import com.focuslamp.app.domain.model.ActiveSessionState
import com.focuslamp.app.domain.model.DeviceState
import com.focuslamp.app.domain.model.FocusSession
import com.focuslamp.app.domain.model.SessionStatus
import com.focuslamp.app.domain.model.UserProfile
import com.focuslamp.app.domain.repository.AuthRepository
import com.focuslamp.app.domain.repository.DeviceRepository
import com.focuslamp.app.domain.repository.RepoResult
import com.focuslamp.app.domain.repository.SessionRepository
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.collect
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch

data class FocusLampDemoState(
    val user: UserProfile? = null,
    val isAuthenticated: Boolean = false,
    val sessions: List<FocusSession> = emptyList(),
    val device: DeviceState? = null,
    val activeSession: ActiveSessionRuntime? = null,
    val remainingSeconds: Long = 0L,
    val selectedTab: DemoTab = DemoTab.HOME,
    val plannedMinutes: Int = 25,
    val subject: String = "",
    val isLoading: Boolean = false,
    val error: String? = null,
    val showEndConfirmation: Boolean = false,
)

enum class DemoTab {
    HOME,
    FOCUS,
    DASHBOARD,
    DEVICE,
}

@HiltViewModel
class FocusLampDemoViewModel @Inject constructor(
    private val authRepository: AuthRepository,
    private val sessionRepository: SessionRepository,
    private val deviceRepository: DeviceRepository,
) : ViewModel() {
    private val _state = MutableStateFlow(FocusLampDemoState())
    val state = _state.asStateFlow()

    init {
        viewModelScope.launch {
            authRepository.currentUser.collect { user ->
                _state.update { it.copy(user = user) }
            }
        }
        viewModelScope.launch {
            sessionRepository.sessions.collect { sessions ->
                _state.update { it.copy(sessions = sessions) }
            }
        }
        viewModelScope.launch {
            sessionRepository.activeSession.collect { active ->
                _state.update {
                    it.copy(
                        activeSession = active,
                        remainingSeconds = active?.computeRemainingSeconds() ?: 0L,
                    )
                }
            }
        }
        viewModelScope.launch {
            deviceRepository.deviceState.collect { device ->
                _state.update { it.copy(device = device) }
            }
        }
        viewModelScope.launch {
            while (isActive) {
                val active = _state.value.activeSession
                if (active != null) {
                    val remaining = active.computeRemainingSeconds()
                    _state.update { it.copy(remainingSeconds = remaining) }
                    if (remaining == 0L && active.state == ActiveSessionState.FOCUSING) {
                        completeSession(SessionStatus.COMPLETED)
                    }
                }
                delay(1_000L)
            }
        }
        viewModelScope.launch {
            sessionRepository.recoverActiveSession()
            sessionRepository.refreshSessions()
            deviceRepository.refreshDevice()
        }
    }

    fun login(email: String, password: String) {
        viewModelScope.launch {
            _state.update { it.copy(isLoading = true, error = null) }
            when (val result = authRepository.login(email.trim(), password)) {
                is RepoResult.Success -> {
                    _state.update {
                        it.copy(
                            user = result.data,
                            isAuthenticated = true,
                            selectedTab = if (it.activeSession == null) DemoTab.HOME else DemoTab.FOCUS,
                            isLoading = false,
                        )
                    }
                    sessionRepository.refreshSessions()
                    deviceRepository.refreshDevice()
                }
                is RepoResult.Error -> {
                    _state.update { it.copy(isLoading = false, error = result.message) }
                }
            }
        }
    }

    fun selectTab(tab: DemoTab) {
        _state.update { it.copy(selectedTab = tab, error = null) }
    }

    fun setPlannedMinutes(minutes: Int) {
        _state.update { it.copy(plannedMinutes = minutes.coerceIn(1, 480)) }
    }

    fun setSubject(subject: String) {
        _state.update { it.copy(subject = subject.take(80)) }
    }

    fun startSession() {
        viewModelScope.launch {
            val current = _state.value
            _state.update { it.copy(isLoading = true, error = null) }
            when (val result = sessionRepository.startSession(current.plannedMinutes, current.subject)) {
                is RepoResult.Success -> {
                    _state.update {
                        it.copy(
                            activeSession = result.data,
                            remainingSeconds = result.data.computeRemainingSeconds(),
                            selectedTab = DemoTab.FOCUS,
                            isLoading = false,
                        )
                    }
                }
                is RepoResult.Error -> {
                    _state.update { it.copy(isLoading = false, error = result.message) }
                }
            }
        }
    }

    fun togglePause() {
        viewModelScope.launch {
            val active = _state.value.activeSession ?: return@launch
            val result = if (active.state == ActiveSessionState.PAUSED) {
                sessionRepository.resumeSession()
            } else {
                sessionRepository.pauseSession()
            }
            if (result is RepoResult.Error) _state.update { it.copy(error = result.message) }
        }
    }

    fun requestEndSession() {
        _state.update { it.copy(showEndConfirmation = true) }
    }

    fun dismissEndConfirmation() {
        _state.update { it.copy(showEndConfirmation = false) }
    }

    fun confirmEndSession() {
        _state.update { it.copy(showEndConfirmation = false) }
        viewModelScope.launch { completeSession(SessionStatus.MANUALLY_ENDED) }
    }

    fun checkDeviceConnection() {
        viewModelScope.launch {
            when (val result = deviceRepository.refreshDevice()) {
                is RepoResult.Success -> _state.update { it.copy(device = result.data, error = null) }
                is RepoResult.Error -> _state.update { it.copy(error = result.message) }
            }
        }
    }

    private suspend fun completeSession(status: SessionStatus) {
        when (val result = sessionRepository.completeSession(status)) {
            is RepoResult.Success -> {
                _state.update {
                    it.copy(
                        activeSession = null,
                        remainingSeconds = 0L,
                        selectedTab = DemoTab.HOME,
                        error = null,
                    )
                }
                sessionRepository.refreshSessions()
            }
            is RepoResult.Error -> _state.update { it.copy(error = result.message) }
        }
    }
}
