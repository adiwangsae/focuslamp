# Audit UI Parity React Web dan Android Native

**Tanggal audit:** 2026-12-01
**Referensi visual/perilaku:** aplikasi React yang saat ini dirutekan oleh [`src/App.tsx`](../src/App.tsx), dengan style di [`src/index.css`](../src/index.css).
**Batas audit:** inspeksi source, konfigurasi, dan aset yang ada. Tidak ada source aplikasi yang diubah. Audit tidak mencakup pixel-diff screenshot atau pengujian APK langsung karena screenshot/runtime kedua platform tidak disertakan.

> **Pembaruan setelah P0 (2026-12-01):** Android kini memiliki design system Compose, preferensi theme, resource Google Sans, resource string EN/ID, serta app shell lima tujuan dengan route. Angka dan temuan di bawah adalah baseline sebelum P0 dan belum mewakili audit visual/runtime terbaru; lihat [`ANDROID_DEMO_STATUS.md`](./ANDROID_DEMO_STATUS.md) untuk verifikasi P0. Paritas halaman React tetap belum diuji melalui screenshot.

## Ringkasan

- React merutekan **14 path**: 8 halaman publik/auth/onboarding dan 6 halaman aplikasi terlindungi.
- Android saat ini memuat **5 layar demo**: Login, Beranda, Fokus, Progres, dan Perangkat. Layar-layar tersebut belum mereplikasi desain React.
- **Paritas penuh/dekat: 0 dari 14 path.** **Parsial sebagai demo: 5 dari 14.** **Belum ada layar padanan: 9 dari 14.**
- Hitungan ini adalah cakupan layar, bukan skor visual atau ukuran persentase pixel. Empat tab Android dan satu layar Login menunjukkan fungsi dasar, tetapi bukan port UI.
- Host Android di [`MainActivity.kt`](../android/app/src/main/java/com/focuslamp/app/MainActivity.kt) langsung menampilkan [`FocusLampDemo.kt`](../android/app/src/main/java/com/focuslamp/app/feature/demo/FocusLampDemo.kt). Belum ada `NavHost`, layar feature terpisah, resource `res/`, font bundle, atau string resource Android. ViewModel dan repository saat ini memberi alur demo/mock; audit ini tidak menilai atau mengusulkan perubahan business logic/backend.

## Pemetaan halaman React ke Android

| React path / referensi | Padanan Android saat ini | Status dan kesenjangan utama |
|---|---|---|
| `/` — [`LandingPage.tsx`](../src/pages/LandingPage.tsx) | Tidak ada | **Belum ada.** React punya landing publik responsif, bagian fitur/cara kerja/tentang, CTA, ilustrasi dan foto produk. Android langsung membuka Login jika belum terautentikasi. |
| `/auth` — [`AuthLandingPage.tsx`](../src/pages/AuthLandingPage.tsx) | Tidak ada | **Belum ada.** Tidak ada halaman pemilih Masuk/Daftar atau header publik. |
| `/login` — [`AuthSplitShell.tsx`](../src/components/auth/AuthSplitShell.tsx) (mode login) | `LoginScreen` di [`FocusLampDemo.kt`](../android/app/src/main/java/com/focuslamp/app/feature/demo/FocusLampDemo.kt) | **Parsial.** Ada input email/kata sandi dan aksi Masuk, tetapi berupa form demo sederhana dengan nilai contoh terisi. Tidak ada split layout/artwork, show/hide password, remember me, tautan lupa kata sandi, language toggle, atau gaya/form state React. `App.tsx` merender `AuthSplitShell`; `LoginPage.tsx` bukan komponen route aktif saat ini. |
| `/register` — [`AuthSplitShell.tsx`](../src/components/auth/AuthSplitShell.tsx) (mode register) | Tidak ada | **Belum ada.** Form pendaftaran, validasi, persetujuan, serta peralihan mode login/register tidak tersedia di Android. |
| `/forgot-password` — [`ForgotPasswordPage.tsx`](../src/pages/ForgotPasswordPage.tsx) | Tidak ada | **Belum ada.** |
| `/reset-password` — [`PasswordResetPage.tsx`](../src/pages/PasswordResetPage.tsx) | Tidak ada | **Belum ada.** |
| `/verify-email` — [`EmailVerificationPage.tsx`](../src/pages/EmailVerificationPage.tsx) | Tidak ada | **Belum ada.** |
| `/onboarding` — [`OnboardingPage.tsx`](../src/pages/OnboardingPage.tsx) | Tidak ada | **Belum ada.** Onboarding ber-slide, pilihan preferensi dan navigasi lanjut/selesai belum ada. |
| `/home` — [`HomePage.tsx`](../src/pages/HomePage.tsx) | `HomeScreen` di [`FocusLampDemo.kt`](../android/app/src/main/java/com/focuslamp/app/feature/demo/FocusLampDemo.kt) | **Parsial/demo.** Web memiliki hero progres target harian, status FL-01, level/XP/streak dan progress level, achievement terbaru, insight FocusMate, serta aktivitas terbaru. Demo Android hanya menyajikan target sederhana, XP/jumlah sesi, tiga sesi terbaru dan label data demo; hierarki, isi, dan kartu berbeda. |
| `/focus` — [`FocusPage.tsx`](../src/pages/FocusPage.tsx) | `FocusScreen` di [`FocusLampDemo.kt`](../android/app/src/main/java/com/focuslamp/app/feature/demo/FocusLampDemo.kt) | **Parsial/demo; perilaku juga berbeda.** Web menyediakan setup, sesi aktif dan hasil sesi/refleksi; Android menyediakan setup sederhana, countdown, pause/resume dan konfirmasi akhiri. Web menampilkan ring SVG 244 px, status sesi, waktu fokus/away dan ringkasan hardware; demo Android memakai `CircularProgressIndicator` 260 dp. Web menerima 1–60 menit (preset 15/25/30/45), sedangkan demo Android 1–480 menit dengan langkah ±5. Web end-session saat ini langsung memanggil aksi akhir tanpa dialog; konfirmasi Android adalah perilaku tambahan, bukan parity yang sudah ada di React. |
| `/dashboard` — [`DashboardPage.tsx`](../src/pages/DashboardPage.tsx) | `DashboardScreen` di [`FocusLampDemo.kt`](../android/app/src/main/java/com/focuslamp/app/feature/demo/FocusLampDemo.kt) | **Parsial/demo.** Web memiliki 5 KPI, 4 grafik, progres bulanan, status ML, analitik sensor, filter/pencarian, ekspor CSV dan modal detail sesi. Android hanya memiliki dua metric card dan daftar sesi; tidak ada grafik/filter/export/detail. Empty state juga berbeda. |
| `/device` — [`DevicePage.tsx`](../src/pages/DevicePage.tsx) | `DeviceScreen` di [`FocusLampDemo.kt`](../android/app/src/main/java/com/focuslamp/app/feature/demo/FocusLampDemo.kt) | **Parsial/demo.** Web membedakan status tanpa/perangkat terhubung, menampilkan status dock/lampu/presence/lux/network dan expandable technical details. Android hanya menampilkan ringkasan koneksi simulasi dan aksi periksa koneksi. Tidak ada panel visual setara; status simulasi diberi label demo. |
| `/profile` — [`ProfilePage.tsx`](../src/pages/ProfilePage.tsx) | Tidak ada | **Belum ada.** Edit identitas, ringkasan level/streak, pengaturan tampilan/bahasa/notifikasi, preferensi timer dan logout tidak tersedia. |
| `/profile?tab=achievements` — [`AchievementCatalogSection.tsx`](../src/components/profile/AchievementCatalogSection.tsx) | Tidak ada | **Belum ada.** Ini tab/query state di Profile, bukan route terpisah. Katalog dan kartu achievement tidak tersedia di Android. |
| `/ai` — [`FocusMatePage.tsx`](../src/pages/FocusMatePage.tsx) | Tidak ada | **Belum ada.** Tidak ada halaman chat penuh, riwayat/threads, prompt, error/retry atau panel AI mengambang. |

**Catatan penghitungan:** 14 path di atas adalah path yang tercantum di `App.tsx`; tab Achievement adalah state tambahan di halaman Profile, tidak dihitung sebagai path ke-15. File React `LoginPage.tsx` dan `RegisterPage.tsx` ada di repo, tetapi router aktif memakai `AuthSplitShell` untuk `/login` dan `/register`.

## Kesenjangan lintas halaman

### Navigasi dan komponen bersama

- React memakai `AppShell`: sidebar desktop selebar 248 px, header desktop, header ringkas mobile 56 px, dan bottom navigation mengambang 64 px dengan **5 item** (Fokus, Dashboard, Home, Device, Profile). Tablet juga mendapat shortcut Achievement. Demo Android hanya punya Material `NavigationBar` dengan **4 item**; tidak ada header, sidebar/rail adaptif, Profile, notifikasi, atau shortcut Achievement.
- React memakai URL route, protected/public routing, redirect, query tab dan identitas halaman. Android memakai `DemoTab` lokal dalam satu `Scaffold`; tidak ada route per halaman atau deep link UI yang setara.
- Komponen React bersama yang belum punya padanan UI Android: [`PublicHeader.tsx`](../src/components/navigation/PublicHeader.tsx), [`BrandLogoLink.tsx`](../src/components/navigation/BrandLogoLink.tsx), [`SplashScreen.tsx`](../src/components/common/SplashScreen.tsx), [`StatePrimitives.tsx`](../src/components/common/StatePrimitives.tsx), [`MotionPrimitives.tsx`](../src/components/motion/MotionPrimitives.tsx), [`NotificationCenter.tsx`](../src/components/notifications/NotificationCenter.tsx), [`FloatingFocusMate.tsx`](../src/components/ai/FloatingFocusMate.tsx), serta kartu katalog achievement.
- Branding juga berbeda: web menggunakan ikon outline `LampDesk` dengan dot status; Android menggambar ikon filled `Lightbulb` dalam kotak. Web menampilkan toast, notification popover, splash, status badge dan empty-state yang distandardisasi; UI demo Android belum punya padanan global tersebut.
- Saat sesi fokus aktif, React menyembunyikan launcher `FloatingFocusMate`, tetapi sidebar/bottom nav tetap dirender oleh `AppShell`. Android menyembunyikan bottom navigation ketika sesi aktif. Perbedaan ini perlu dipertahankan sebagai temuan sampai keputusan parity disetujui; jangan menganggap dokumentasi rencana lama sebagai perilaku React aktual.

### Warna dan design token

| Token | React light | Android light | React dark | Android dark |
|---|---|---|---|---|
| Primary | `#0F2557` | `#0028B3` | `#8BA8FF` | `#8BA8FF` |
| Secondary | `#1E3F9E` | `#1746C8` | `#688CFF` | `#5479E8` |
| Background | `#F6F8FC` | `#F5F7FB` | `#0B1222` | `#111827` |
| Surface | `#FFFFFF` | `#FFFFFF` | `#131D33` | `#1C2638` |
| Main text | `#141E36` | `#252B38` | `#F3F6FC` | `#F3F5FA` |
| Muted / border / soft blue | `#52617E` / `#DCE4F0` / `#EAF0FC` | sama | `#9BA8C4` / `#24334F` / `#1B2742` | `#9BA8C4` / `#24334F` / `#202B42` |
| Warm accent | `#E5A94C` | `#F5C26B` | `#F5C26B` | `#F5C26B` |

Sumber web adalah token CSS di [`index.css`](../src/index.css); Android token berada di [`Color.kt`](../android/app/src/main/java/com/focuslamp/app/core/designsystem/Color.kt) dan pemetaannya di [`Theme.kt`](../android/app/src/main/java/com/focuslamp/app/core/designsystem/Theme.kt). Beberapa token memang selaras (muted/border/soft-blue light, sebagian token dark), tetapi palette utama belum setara.

Token/efek web yang tidak didefinisikan sebagai padanan Android saat ini: `electric`, `ultramarine`, sage-soft/sage-border, olive/olive-soft, surface-subtle, glass background/border/ring, shadow-sm/md, lamp-glow, gradient kartu utama, grain/liquid field dan gaya bottom-nav. Sebaliknya, komponen Home Android memakai `LightPrimary` eksplisit pada kartu sehingga warna kartu dapat tetap light ketika theme gelap. Theme Android mengikuti system dark mode; web memiliki pilihan theme akun di Profile.

### Tipografi, layout dan spacing

- Web memuat **Google Sans 400–700** melalui `index.html`; skala `fl-type-*` responsif mencakup page 28–36 px, section 22–28 px, card 16–20 px, body 14–16 px, timer 52–60 px dan angka tabular. Android memakai `FontFamily.SansSerif` pada [`Type.kt`](../android/app/src/main/java/com/focuslamp/app/core/designsystem/Type.kt), bukan Google Sans. Catatan `Plus Jakarta Sans` di file Android tersebut adalah TODO; font asset belum tersedia.
- Web memakai container mobile maksimal 580 px, desktop maksimal `max-w-6xl`, breakpoint mobile/tablet/desktop, grid multi-kolom dan jarak antar-kartu 24 px. Demo Android memakai padding layar 20–24 dp dan column/lazy list; belum ada adaptive tablet/desktop layout yang mengikuti komposisi React. Ukuran px web dan dp Android tidak boleh disamakan mentah tanpa cek density/screenshot.
- Web menetapkan bentuk surface konsisten (kartu 20 px, panel 24 px), varian elevated/soft/sage/olive/primary dan glass blur. Android mengandalkan Material 3 `Card`/`Surface` dengan beberapa radius lokal 18–24 dp; belum ada set komponen dan token reusable yang mengimplementasikan varian web.
- Demo Android memakai copy hard-coded Bahasa Indonesia; web memiliki EN/ID dan kontrol pergantian bahasa. Android belum memiliki `strings.xml` atau `values-in/strings.xml`.

### Ikon, aset dan ilustrasi

- Web memakai outline icon dari Lucide dengan stroke yang konsisten; demo Android memakai beberapa ikon Material filled seperti Home/Timer/BarChart/Devices/Lightbulb. Inventaris ikon dan proporsi visualnya berbeda.
- Dua foto yang benar-benar dirujuk landing React adalah `src/assets/images/hero_focuslamp_desk_1795318233019.jpg` dan `src/assets/images/lamp_dock_detail_1795318232577.jpg`. Keduanya tidak dikemas sebagai Android resource; folder `android/app/src/main/res` belum ada.
- Empat JPEG di `public/assets/aistudio/` tidak ditemukan sebagai referensi source React pada pencarian audit. Statusnya **tidak terpakai/tujuan belum diketahui**, bukan otomatis aset yang harus dimigrasikan.
- Ilustrasi auth React dibuat sebagai SVG/gradien oleh [`AuthShowcaseArtwork.tsx`](../src/components/auth/AuthShowcaseArtwork.tsx); tidak ada artwork setara Android.

### Animasi dan perilaku

- React memakai `motion/react`: transisi antar halaman, stagger masuknya bagian halaman, transisi tab/profile, indikator nav yang meluncur, expand/collapse, modal, animasi angka/progres, serta reduced-motion preference. Android demo tidak memakai API Compose animation eksplisit; perubahan tab/surface memakai perilaku standar Material.
- Demo Android memiliki countdown, pause/resume, BackHandler dan dialog konfirmasi akhir. Focus web saat ini memiliki setup/active/result, timer ring dan status sensor, namun tidak menampilkan tombol pause/resume atau dialog konfirmasi pada aksi akhir; end action langsung memanggil `endFocusSessionManually`.
- Perbedaan batas durasi Focus: React memvalidasi 1–60 menit dengan preset 15/25/30/45; Android demo memberi rentang 1–480 menit dan kontrol ±5. Ini adalah perbedaan perilaku UI yang terlihat—audit mencatatnya, tidak memilih platform mana yang harus diubah.
- Halaman Dashboard dan Device web memiliki empty-state, detail modal, filter, feedback status dan expand/collapse yang belum direplikasi. Status demo Android untuk Device juga tidak sama dengan panel status sensor pada web.

## Daftar file yang perlu ditangani pada implementasi parity

Daftar berikut adalah **target kandidat setelah persetujuan**, bukan perubahan yang dilakukan dalam audit ini.

### Referensi React — pertahankan sebagai sumber parity

- [`src/App.tsx`](../src/App.tsx), [`src/components/navigation/AppShell.tsx`](../src/components/navigation/AppShell.tsx), [`src/components/auth/AuthSplitShell.tsx`](../src/components/auth/AuthSplitShell.tsx), dan [`src/index.css`](../src/index.css) — routing, struktur shell, state layout dan token.
- `src/pages/*.tsx` — seluruh 14 path pada matriks; khususnya Landing, Home, Focus, Dashboard, Device, Profile, FocusMate dan halaman auth.
- `src/components/` — header/logo, artwork auth, notification, splash, motion/state primitives, FocusMate floating panel dan achievement catalog.
- `src/assets/images/` — gambar produk yang dipakai landing. Jangan memilih empat JPEG `public/assets/aistudio/` tanpa konfirmasi pengguna/desain.

### Android — target adaptasi atau padanan baru

- Existing demo/entry point: [`MainActivity.kt`](../android/app/src/main/java/com/focuslamp/app/MainActivity.kt), [`FocusLampDemo.kt`](../android/app/src/main/java/com/focuslamp/app/feature/demo/FocusLampDemo.kt), [`FocusLampDemoViewModel.kt`](../android/app/src/main/java/com/focuslamp/app/feature/demo/FocusLampDemoViewModel.kt). Pertahankan arsitektur Native dan perilaku yang telah ada; rencanakan pemisahan layar dan navigasi secara bertahap, bukan menghapus demo tanpa pengganti yang disetujui.
- Design system: [`Color.kt`](../android/app/src/main/java/com/focuslamp/app/core/designsystem/Color.kt), [`Theme.kt`](../android/app/src/main/java/com/focuslamp/app/core/designsystem/Theme.kt), [`Type.kt`](../android/app/src/main/java/com/focuslamp/app/core/designsystem/Type.kt); kemudian resource font/gambar dan string lokal di `android/app/src/main/res/` (folder ini belum ada).
- Tambahkan UI Compose dalam package feature yang sesuai dengan struktur Android saat ini: `feature/auth`, `feature/onboarding`, `feature/home`, `feature/focus`, `feature/dashboard`, `feature/profile`, `feature/achievement`, `feature/device`, dan `feature/focusmate`.
- Tambahkan padanan Compose untuk shell/navigation, header/brand, notification center, splash/toast/state primitives, serta motion/empty-state. Nama dan pemecahan file final ditentukan saat implementasi, setelah rencana ini disetujui.

## Urutan prioritas migrasi

| Prioritas | Cakupan | Hasil yang perlu disetujui/diterima |
|---|---|---|
| **P0 — Fondasi visual dan shell** | Petakan token warna/type/shape/spacing web ke Compose; siapkan resource Google Sans dan gambar; implementasikan shell, route, adaptive navigation, branding dan komponen global. | Layar Native punya fondasi yang sama sebelum tiap halaman dipindahkan; EN/ID, light/dark dan reduced-motion memiliki jalur padanan. |
| **P1 — Entry, auth dan onboarding (8 path)** | Landing, auth landing, login, register, forgot/reset password, verifikasi email dan onboarding. | Struktur/konten, form states, navigasi, visual, artwork dan bahasa sesuai route React yang aktif. |
| **P2 — Pengalaman harian (Home dan Focus)** | Home dashboard ringkas; setup, active dan result Focus. | Kartu dan states Home cocok; setup, progress ring, status fokus/hardware, hasil/refleksi dan perilaku akhir disepakati dengan membandingkan implementasi React aktual. |
| **P3 — Analitik, profil dan komponen akun** | Dashboard, Profile, tab Achievement, notification center. | Grafik/metric, riwayat/filter/export/detail, preferensi, achievement, notifikasi dan state kosong/error memiliki padanan Compose. |
| **P4 — Device dan FocusMate** | Device states/technical detail; FocusMate launcher dan halaman percakapan penuh. | Tata letak, status/empty/error, thread/chat/prompt dan animasi sesuai tampilan React tanpa menyamarkan simulasi sebagai perangkat nyata. |
| **P5 — Verifikasi parity** | Bandingkan screenshot route/state yang sama di ukuran viewport representatif; cek aksesibilitas, theme, bahasa, reduced motion, navigasi dan form state. | Daftar selisih visual/perilaku ditutup atau disetujui eksplisit; uji Native tetap memakai Compose, bukan WebView. |

Prioritas di atas mengurutkan dependensi UI, bukan keputusan untuk mengganti backend, kontrak API, database atau business logic.

## Batas kesimpulan audit

Audit membandingkan source React aktual dengan source Compose saat ini, termasuk token dan inventaris aset. Tanpa screenshot/render kedua aplikasi pada viewport dan state identik, estimasi paritas di atas bukan klaim pixel-perfect. Implementasi menunggu persetujuan; tidak ada kode aplikasi, API, database, atau konfigurasi yang diubah oleh audit ini.
