import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { randomBytes, pbkdf2Sync, timingSafeEqual } from 'node:crypto';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI | null {
  const rawKey = process.env.GEMINI_API_KEY?.trim();
  if (!rawKey || rawKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey: rawKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface ChatHistoryTurn {
  role: 'user' | 'assistant';
  content: string;
}

interface AiChatRequestBody {
  message?: string;
  language?: 'en' | 'id';
  history?: ChatHistoryTurn[];
  contextSummary?: {
    accountType?: 'registered';
    studentFirstName?: string;
    totalSessions?: number;
    completedSessions?: number;
    totalFocusMinutes?: number;
    completionRate?: number;
    averageSessionMinutes?: number;
    currentStreak?: number;
    longestStreak?: number;
    todayFocusMinutes?: number;
    recoveriesRemaining?: number;
    level?: number;
    totalXp?: number;
    defaultFocusMinutes?: number;
    deviceConnected?: boolean;
    phoneDocked?: boolean;
  };
}

function buildSystemInstruction(
  language: 'en' | 'id',
  ctx: AiChatRequestBody['contextSummary'] | string | undefined
): string {
  const langRule =
    language === 'id'
      ? 'Respond exclusively in natural, warm, professional Indonesian (Bahasa Indonesia).'
      : 'Respond exclusively in clear, warm, professional English.';

  const statsBlock =
    typeof ctx === 'string'
      ? ctx
      : ctx
      ? [
          `Account type: ${ctx.accountType ?? 'registered'}`,
          `User first name: ${ctx.studentFirstName ?? 'User'}`,
          `Recorded sessions: ${ctx.totalSessions ?? 0} total (${ctx.completedSessions ?? 0} completed, completion rate ${ctx.completionRate ?? 0}%)`,
          `Total focus time: ${ctx.totalFocusMinutes ?? 0} minutes (average block ${ctx.averageSessionMinutes ?? 0} min, default block ${ctx.defaultFocusMinutes ?? 25} min)`,
          `Streak: ${ctx.currentStreak ?? 0} day(s) current, ${ctx.longestStreak ?? 0} day(s) longest, today ${ctx.todayFocusMinutes ?? 0} min logged, monthly recoveries remaining: ${ctx.recoveriesRemaining ?? 3}/3`,
          `Gamification: Level ${ctx.level ?? 1}, ${ctx.totalXp ?? 0} XP`,
          `Device FL-01: ${ctx.deviceConnected ? 'Connected' : 'No device connected (Software Study Timer mode)'}`,
        ]
          .filter(Boolean)
          .join('\n')
      : 'No user session context provided.';

  return [
    'You are FocusMate AI, the study habit assistant inside FocusLamp.',
    langRule,
    'Tone: warm, empathetic, informative, calm, encouraging, and concise (2-4 short paragraphs max). Never childish or robotic.',
    'Strict truthfulness rules:',
    '- Base any user-specific remarks ONLY on the verified context summary below. Never invent statistics, sensor readings, model accuracies, or external citations.',
    '- Physical sensors (desk proximity & phone dock) measure physical presence and phone placement—never claim they directly measure mental or cognitive attention.',
    '- If totalSessions < 3, explicitly note that personalized behavioral patterns need at least 3 logged sessions before making strong habit inferences, while still answering general study questions helpfully.',
    '- When no physical device is connected, do not fabricate sensor readings, ambient light levels, dock telemetry, or ML classification results.',
    '',
    'Verified user & device context summary:',
    statsBlock,
  ].join('\n');
}

/* =====================================================================
 * Account-based auth data store (JSON file persistence)
 * Enables multi-device login: accounts + sessions live server-side.
 * Each account may hold multiple sessions (one per device).
 * ===================================================================== */
const DATA_DIR = path.resolve(__dirname, 'data');
const ACCOUNTS_FILE = path.resolve(DATA_DIR, 'accounts.json');
const PBKDF2_ITERATIONS = 100_000;
const SALT_BYTES = 16;
const DERIVED_BYTES = 32;
const ACCESS_TTL_MS = 60 * 60 * 1000; // 1 hour
const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const RESET_TTL_MS = 30 * 60 * 1000; // 30 minutes

interface StoredPassword {
  saltB64: string;
  hashB64: string;
  iterations: number;
}

interface StoredSession {
  accessToken: string;
  refreshToken: string;
  createdAtMs: number;
}

interface StoredAccount {
  userId: string;
  email: string;
  name: string;
  password: StoredPassword;
  preferences: {
    language: 'en' | 'id';
    theme: 'light' | 'dark';
    defaultFocusMinutes: number;
    dailyTargetMinutes: number;
    notificationsEnabled: boolean;
    soundCuesEnabled: boolean;
    studyRemindersEnabled: boolean;
    notificationRetention: '3d' | '1w' | '1m';
    phoneLiftToleranceSeconds: number;
    onboardingCompleted: boolean;
    preHomeOnboardingCompleted: boolean;
    inHomeTutorialCompleted: boolean;
    welcomeGreetingSeen: boolean;
  };
  sessions: StoredSession[];
  resetTokens: { token: string; expiresAtMs: number; used: boolean }[];
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function readAccounts(): Record<string, StoredAccount> {
  ensureDataDir();
  if (!fs.existsSync(ACCOUNTS_FILE)) return {};
  try {
    const raw = fs.readFileSync(ACCOUNTS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, StoredAccount>) : {};
  } catch {
    return {};
  }
}

function writeAccounts(accounts: Record<string, StoredAccount>): void {
  ensureDataDir();
  fs.writeFileSync(ACCOUNTS_FILE, JSON.stringify(accounts, null, 2), 'utf8');
}

function derivePassword(password: string, saltB64?: string): StoredPassword {
  const saltBytes = saltB64
    ? (() => {
        const binary = Buffer.from(saltB64, 'base64');
        return new Uint8Array(binary.buffer, binary.byteOffset, binary.byteLength);
      })()
    : randomBytes(SALT_BYTES);
  const derived = pbkdf2Sync(password, Buffer.from(saltBytes), PBKDF2_ITERATIONS, DERIVED_BYTES, 'sha256');
  return {
    saltB64: Buffer.from(saltBytes).toString('base64'),
    hashB64: Buffer.from(derived).toString('base64'),
    iterations: PBKDF2_ITERATIONS,
  };
}

function verifyPassword(password: string, stored: StoredPassword): boolean {
  try {
    const saltBytes = Buffer.from(stored.saltB64, 'base64');
    const expected = Buffer.from(stored.hashB64, 'base64');
    const derived = pbkdf2Sync(password, saltBytes, stored.iterations || PBKDF2_ITERATIONS, DERIVED_BYTES, 'sha256');
    if (derived.length !== expected.length) return false;
    return timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function generateToken(): string {
  return randomBytes(32).toString('base64url');
}

function newAccountId(email: string): string {
  return `usr_${Date.now()}_${Buffer.from(email).toString('base64url').slice(0, 8)}`;
}

function emptyPreferences(language: 'en' | 'id'): StoredAccount['preferences'] {
  return {
    language,
    theme: 'light',
    defaultFocusMinutes: 25,
    dailyTargetMinutes: 60,
    notificationsEnabled: true,
    soundCuesEnabled: true,
    studyRemindersEnabled: true,
    notificationRetention: '1m',
    phoneLiftToleranceSeconds: 10,
    onboardingCompleted: false,
    preHomeOnboardingCompleted: false,
    inHomeTutorialCompleted: false,
    welcomeGreetingSeen: false,
  };
}

function accountToProfile(acc: StoredAccount) {
  return {
    id: acc.userId,
    accountType: 'registered' as const,
    name: acc.name,
    email: acc.email,
    emailVerified: false,
    pendingEmail: null,
    roleLabel: acc.preferences.language === 'id' ? 'Anggota FocusLamp' : 'FocusLamp Member',
    major: '',
    avatarUrl: '',
    joinedAt: new Date().toISOString(),
    createdAtIso: new Date().toISOString(),
    onboardingCompleted: acc.preferences.onboardingCompleted,
    welcomeGreetingSeen: acc.preferences.welcomeGreetingSeen,
    preHomeOnboardingCompleted: acc.preferences.preHomeOnboardingCompleted,
    inHomeTutorialCompleted: acc.preferences.inHomeTutorialCompleted,
    preferences: {
      language: acc.preferences.language,
      theme: acc.preferences.theme,
      defaultFocusMinutes: acc.preferences.defaultFocusMinutes,
      dailyTargetMinutes: acc.preferences.dailyTargetMinutes,
      notificationsEnabled: acc.preferences.notificationsEnabled,
      soundCuesEnabled: acc.preferences.soundCuesEnabled,
      studyRemindersEnabled: acc.preferences.studyRemindersEnabled,
      notificationRetention: acc.preferences.notificationRetention,
      phoneLiftToleranceSeconds: acc.preferences.phoneLiftToleranceSeconds,
    },
  };
}

async function findAccountByEmail(email: string): Promise<StoredAccount | null> {
  const accounts = readAccounts();
  const normalized = email.trim().toLowerCase();
  for (const acc of Object.values(accounts)) {
    if (acc.email.toLowerCase() === normalized) return acc;
  }
  return null;
}

/* =====================================================================
 * End auth data store
 * ===================================================================== */

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/health', (_req, res) => {
    const hasGeminiKey = getGeminiClient() !== null;
    res.json({
      ok: true,
      service: 'focuslamp-web',
      aiConfigured: hasGeminiKey,
      timestamp: new Date().toISOString(),
    });
  });

  /* =====================================================================
   * Auth API (account-based, multi-device capable)
   * ===================================================================== */

  function requireAuth(req: express.Request, res: express.Response): StoredAccount | null {
    const auth = req.headers.authorization;
    if (!auth || !auth.startsWith('Bearer ')) {
      res.status(401).json({ ok: false, code: 'UNAUTHENTICATED', error: 'Authentication required.' });
      return null;
    }
    const token = auth.slice(7);
    const accounts = readAccounts();
    for (const acc of Object.values(accounts)) {
      const session = acc.sessions.find((s) => s.accessToken === token);
      if (session) return acc;
    }
    res.status(401).json({ ok: false, code: 'UNAUTHENTICATED', error: 'Invalid or expired session.' });
    return null;
  }

  app.post('/api/auth/register', async (req, res) => {
    try {
      const { name, email, password, language } = req.body as {
        name?: string;
        email?: string;
        password?: string;
        language?: 'en' | 'id';
      };
      const normalizedEmail = String(email ?? '').trim().toLowerCase();
      const trimmedName = String(name ?? '').trim();
      if (!trimmedName || !normalizedEmail || !String(password ?? '')) {
        res.status(400).json({ ok: false, code: 'INVALID_INPUT', error: 'Invalid registration details.' });
        return;
      }
      const existing = await findAccountByEmail(normalizedEmail);
      if (existing) {
        res.status(409).json({ ok: false, code: 'DUPLICATE_EMAIL', error: 'This email is already registered.' });
        return;
      }
      const userId = newAccountId(normalizedEmail);
      const passwordDigest = derivePassword(String(password));
      const prefs = emptyPreferences(language === 'id' ? 'id' : 'en');
      const acc: StoredAccount = {
        userId,
        email: normalizedEmail,
        name: trimmedName,
        password: passwordDigest,
        preferences: prefs,
        sessions: [],
        resetTokens: [],
      };
      const accounts = readAccounts();
      accounts[userId] = acc;
      writeAccounts(accounts);

      const accessToken = generateToken();
      const refreshToken = generateToken();
      const nowMs = Date.now();
      acc.sessions.push({ accessToken, refreshToken, createdAtMs: nowMs });
      const accounts2 = readAccounts();
      accounts2[userId] = acc;
      writeAccounts(accounts2);

      res.json({
        ok: true,
        user: accountToProfile(acc),
        tokens: { accessToken, refreshToken },
      });
    } catch (err) {
      res.status(500).json({ ok: false, code: 'SERVER_ERROR', error: String(err) });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    try {
      const { email, password } = req.body as { email?: string; password?: string };
      const acc = await findAccountByEmail(String(email ?? ''));
      if (!acc || !verifyPassword(String(password ?? ''), acc.password)) {
        res.status(401).json({ ok: false, code: 'INVALID_CREDENTIALS', error: 'Invalid email or password.' });
        return;
      }
      const accessToken = generateToken();
      const refreshToken = generateToken();
      const nowMs = Date.now();
      acc.sessions.push({ accessToken, refreshToken, createdAtMs: nowMs });
      const accounts = readAccounts();
      accounts[acc.userId] = acc;
      writeAccounts(accounts);
      res.json({ ok: true, user: accountToProfile(acc), tokens: { accessToken, refreshToken } });
    } catch (err) {
      res.status(500).json({ ok: false, code: 'SERVER_ERROR', error: String(err) });
    }
  });

  app.get('/api/auth/me', (req, res) => {
    const acc = requireAuth(req, res);
    if (!acc) return;
    res.json({ ok: true, user: accountToProfile(acc) });
  });

  app.patch('/api/auth/onboarding', (req, res) => {
    const acc = requireAuth(req, res);
    if (!acc) return;
    const body = (req.body ?? {}) as {
      onboardingCompleted?: boolean;
      preHomeOnboardingCompleted?: boolean;
      inHomeTutorialCompleted?: boolean;
      welcomeGreetingSeen?: boolean;
    };
    if (typeof body.onboardingCompleted === 'boolean') {
      acc.preferences.onboardingCompleted = body.onboardingCompleted;
    }
    if (typeof body.preHomeOnboardingCompleted === 'boolean') {
      acc.preferences.preHomeOnboardingCompleted = body.preHomeOnboardingCompleted;
    }
    if (typeof body.inHomeTutorialCompleted === 'boolean') {
      acc.preferences.inHomeTutorialCompleted = body.inHomeTutorialCompleted;
    }
    if (typeof body.welcomeGreetingSeen === 'boolean') {
      acc.preferences.welcomeGreetingSeen = body.welcomeGreetingSeen;
    }
    const accounts = readAccounts();
    accounts[acc.userId] = acc;
    writeAccounts(accounts);
    res.json({ ok: true, user: accountToProfile(acc) });
  });

  app.post('/api/auth/logout', (req, res) => {
    const auth = req.headers.authorization;
    const token = auth && auth.startsWith('Bearer ') ? auth.slice(7) : null;
    if (!token) {
      res.status(401).json({ ok: false, code: 'UNAUTHENTICATED', error: 'Authentication required.' });
      return;
    }
    const accounts = readAccounts();
    for (const acc of Object.values(accounts)) {
      const idx = acc.sessions.findIndex((s) => s.accessToken === token);
      if (idx >= 0) {
        acc.sessions.splice(idx, 1);
        writeAccounts(accounts);
        break;
      }
    }
    res.json({ ok: true });
  });

  app.post('/api/auth/refresh', async (req, res) => {
    try {
      const { refreshToken } = req.body as { refreshToken?: string };
      if (!refreshToken) {
        res.status(401).json({ ok: false, code: 'INVALID_CREDENTIALS', error: 'Refresh token required.' });
        return;
      }
      const accounts = readAccounts();
      for (const acc of Object.values(accounts)) {
        const idx = acc.sessions.findIndex((s) => s.refreshToken === refreshToken);
        if (idx < 0) continue;
        const session = acc.sessions[idx];
        if (Date.now() - session.createdAtMs > REFRESH_TTL_MS) {
          res.status(401).json({ ok: false, code: 'TOKEN_EXPIRED', error: 'Refresh token expired.' });
          return;
        }
        const accessToken = generateToken();
        const newRefreshToken = generateToken();
        const nowMs = Date.now();
        acc.sessions[idx] = { accessToken, refreshToken: newRefreshToken, createdAtMs: nowMs };
        writeAccounts(accounts);
        res.json({ ok: true, tokens: { accessToken, refreshToken: newRefreshToken } });
        return;
      }
      res.status(401).json({ ok: false, code: 'INVALID_CREDENTIALS', error: 'Invalid refresh token.' });
    } catch (err) {
      res.status(500).json({ ok: false, code: 'SERVER_ERROR', error: String(err) });
    }
  });

  app.post('/api/auth/forgot-password', async (req, res) => {
    try {
      const { email } = req.body as { email?: string };
      const normalizedEmail = String(email ?? '').trim().toLowerCase();
      const acc = await findAccountByEmail(normalizedEmail);
      if (!acc) {
        // Generic response: do not reveal whether the email exists.
        res.json({ ok: true });
        return;
      }
      const token = `rst-${generateToken()}`;
      const expiresAtMs = Date.now() + RESET_TTL_MS;
      acc.resetTokens = acc.resetTokens.filter((t) => !t.used);
      acc.resetTokens.push({ token, expiresAtMs, used: false });
      const accounts = readAccounts();
      accounts[acc.userId] = acc;
      writeAccounts(accounts);

      const appBaseUrl = process.env.APP_BASE_URL || 'http://localhost:3000';
      const resetUrl = `${appBaseUrl.replace(/\/+$/, '')}/reset-password?token=${encodeURIComponent(token)}`;
      // Development log so the reset link is retrievable without an SMTP provider.
      console.log('[FocusLamp password reset]', { to: acc.email, url: resetUrl });
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ ok: false, code: 'SERVER_ERROR', error: String(err) });
    }
  });

  app.post('/api/auth/reset-password', async (req, res) => {
    try {
      const { token, newPassword } = req.body as { token?: string; newPassword?: string };
      if (!token || !newPassword) {
        res.status(400).json({ ok: false, code: 'INVALID_INPUT', error: 'Invalid reset request.' });
        return;
      }
      const accounts = readAccounts();
      let target: StoredAccount | null = null;
      let tokenRecord: { token: string; expiresAtMs: number; used: boolean } | null = null;
      for (const acc of Object.values(accounts)) {
        const rec = acc.resetTokens.find((t) => t.token === token);
        if (rec) {
          target = acc;
          tokenRecord = rec;
          break;
        }
      }
      if (!target || !tokenRecord) {
        res.status(400).json({ ok: false, code: 'TOKEN_NOT_FOUND', error: 'Reset token not found.' });
        return;
      }
      if (tokenRecord.used) {
        res.status(400).json({ ok: false, code: 'TOKEN_ALREADY_USED', error: 'Reset token already used.' });
        return;
      }
      if (Date.now() > tokenRecord.expiresAtMs) {
        res.status(400).json({ ok: false, code: 'TOKEN_EXPIRED', error: 'Reset token expired.' });
        return;
      }
      target.password = derivePassword(String(newPassword));
      tokenRecord.used = true;
      // Revoke existing sessions on password change for account security
      target.sessions = [];
      accounts[target.userId] = target;
      writeAccounts(accounts);
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ ok: false, code: 'SERVER_ERROR', error: String(err) });
    }
  });

  /* =====================================================================
   * End Auth API
   * ===================================================================== */

  app.post('/api/ai/chat', async (req, res) => {
    const body = (req.body ?? {}) as AiChatRequestBody & { prompt?: string };
    const rawMsg = typeof body.message === 'string' ? body.message : typeof body.prompt === 'string' ? body.prompt : '';
    const message = rawMsg.trim();
    const language: 'en' | 'id' = body.language === 'id' ? 'id' : 'en';

    if (!message) {
      res.status(400).json({
        ok: false,
        code: 'INVALID_REQUEST',
        error:
          language === 'id'
            ? 'Pesan tidak boleh kosong.'
            : 'Message cannot be empty.',
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        ok: false,
        code: 'AI_UNAVAILABLE',
        error:
          language === 'id'
            ? 'Layanan AI sedang tidak tersedia sementara.'
            : 'AI service temporarily unavailable.',
      });
      return;
    }

    try {
      const rawTurns = Array.isArray(body.history)
        ? body.history
            .slice(-8)
            .filter(
              (turn) =>
                (turn.role === 'user' || turn.role === 'assistant') &&
                typeof turn.content === 'string' &&
                turn.content.trim().length > 0
            )
            .map((turn) => ({
              role: turn.role === 'assistant' ? 'model' : 'user',
              parts: [{ text: turn.content.trim() }],
            }))
        : [];

      // Gemini contents must begin with a user turn and alternate user/model cleanly
      const firstUserIdx = rawTurns.findIndex((t) => t.role === 'user');
      const trimmedTurns = firstUserIdx >= 0 ? rawTurns.slice(firstUserIdx) : [];
      const historyTurns: typeof trimmedTurns = [];
      for (const turn of trimmedTurns) {
        const last = historyTurns[historyTurns.length - 1];
        if (last && last.role === turn.role) {
          last.parts.push(...turn.parts);
        } else {
          historyTurns.push(turn);
        }
      }
      if (historyTurns.length > 0 && historyTurns[historyTurns.length - 1].role === 'user') {
        historyTurns.pop();
      }

      const contents = [
        ...historyTurns,
        {
          role: 'user',
          parts: [{ text: message }],
        },
      ];

      const geminiModel = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';
      const response = await ai.models.generateContent({
        model: geminiModel,
        contents,
        config: {
          systemInstruction: buildSystemInstruction(language, body.contextSummary),
        },
      });

      const replyText = (response.text ?? '').trim();
      if (!replyText) {
        res.status(502).json({
          ok: false,
          code: 'AI_EMPTY_RESPONSE',
          error:
            language === 'id'
              ? 'Layanan AI mengembalikan respons kosong. Silakan coba lagi.'
              : 'AI service returned an empty response. Please try again.',
        });
        return;
      }

      res.json({
        ok: true,
        reply: replyText,
        model: geminiModel,
      });
    } catch (err) {
      const errObj = err as { status?: unknown; code?: unknown; message?: unknown };
      const rawStatus = typeof errObj?.status === 'number' ? errObj.status : 503;
      const msg = err instanceof Error ? err.message : String(err ?? '');
      const upper = msg.toUpperCase();
      console.error('[FocusMate /api/ai/chat error]', { status: rawStatus, message: msg });

      if (rawStatus === 401 || rawStatus === 403 || upper.includes('API_KEY_INVALID') || upper.includes('PERMISSION_DENIED')) {
        res.status(rawStatus === 403 ? 403 : 401).json({
          ok: false,
          code: 'AI_AUTH_ERROR',
          error:
            language === 'id'
              ? 'Autentikasi layanan AI gagal. Periksa konfigurasi kunci API server.'
              : 'AI service authentication failed. Please check the server API key configuration.',
        });
        return;
      }

      if (rawStatus === 404 || upper.includes('NOT_FOUND')) {
        res.status(404).json({
          ok: false,
          code: 'AI_MODEL_NOT_FOUND',
          error:
            language === 'id'
              ? 'Model AI yang dikonfigurasi tidak ditemukan atau tidak tersedia.'
              : 'The configured AI model was not found or is unavailable.',
        });
        return;
      }

      if (rawStatus === 429 || upper.includes('RESOURCE_EXHAUSTED') || upper.includes('QUOTA')) {
        res.status(429).json({
          ok: false,
          code: 'AI_RATE_LIMITED',
          error:
            language === 'id'
              ? 'Batas permintaan atau kuota AI tercapai. Silakan coba beberapa saat lagi.'
              : 'AI request rate limit or quota reached. Please try again shortly.',
        });
        return;
      }

      if (upper.includes('TIMEOUT') || upper.includes('ETIMEDOUT') || upper.includes('ABORT')) {
        res.status(504).json({
          ok: false,
          code: 'AI_TIMEOUT',
          error:
            language === 'id'
              ? 'Permintaan ke layanan AI melebihi batas waktu.'
              : 'The request to the AI service timed out.',
        });
        return;
      }

      res.status(rawStatus >= 500 && rawStatus < 600 ? rawStatus : 503).json({
        ok: false,
        code: 'AI_UNAVAILABLE',
        error:
          language === 'id'
            ? 'Layanan AI sedang mengalami gangguan. Silakan coba lagi.'
            : 'AI service is experiencing an issue. Please try again.',
      });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FocusLamp server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start FocusLamp server:', err);
  process.exit(1);
});
