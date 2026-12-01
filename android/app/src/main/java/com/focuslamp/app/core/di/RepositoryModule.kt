package com.focuslamp.app.core.di

import android.content.Context
import androidx.room.Room
import com.focuslamp.app.BuildConfig
import com.focuslamp.app.core.database.ActiveSessionDao
import com.focuslamp.app.core.database.FocusLampDatabase
import com.focuslamp.app.data.mock.MockAiRepository
import com.focuslamp.app.data.mock.MockAuthRepository
import com.focuslamp.app.data.mock.MockDeviceRepository
import com.focuslamp.app.data.mock.MockSessionRepository
import com.focuslamp.app.domain.repository.AiRepository
import com.focuslamp.app.domain.repository.AuthRepository
import com.focuslamp.app.domain.repository.DeviceRepository
import com.focuslamp.app.domain.repository.SessionRepository
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.android.qualifiers.ApplicationContext
import dagger.hilt.components.SingletonComponent
import javax.inject.Singleton

@Module
@InstallIn(SingletonComponent::class)
object DatabaseModule {
    @Provides
    @Singleton
    fun provideDatabase(@ApplicationContext context: Context): FocusLampDatabase =
        Room.databaseBuilder(context, FocusLampDatabase::class.java, "focuslamp.db").build()

    @Provides
    fun provideActiveSessionDao(db: FocusLampDatabase): ActiveSessionDao = db.activeSessionDao()
}

@Module
@InstallIn(SingletonComponent::class)
object RepositoryModule {
    private fun requireMockData() {
        check(BuildConfig.USE_MOCK_DATA) {
            "API repositories are not implemented yet; use the dev flavor for the mock-backed demo."
        }
    }

    @Provides
    @Singleton
    fun provideAuthRepository(impl: MockAuthRepository): AuthRepository {
        requireMockData()
        return impl
    }

    @Provides
    @Singleton
    fun provideSessionRepository(impl: MockSessionRepository): SessionRepository {
        requireMockData()
        return impl
    }

    @Provides
    @Singleton
    fun provideDeviceRepository(impl: MockDeviceRepository): DeviceRepository {
        requireMockData()
        return impl
    }

    @Provides
    @Singleton
    fun provideAiRepository(impl: MockAiRepository): AiRepository {
        requireMockData()
        return impl
    }
}
