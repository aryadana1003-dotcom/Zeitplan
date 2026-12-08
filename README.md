# Zeitplan

**Zeitplan** (bahasa Jerman, artinya *jadwal*) adalah aplikasi produktivitas
untuk semua kalangan: menulis, merencanakan, dan mengatur **jadwal, catatan,
proyek, dan tugas dalam satu tempat**. Untuk belajar, bekerja, berkarya,
sampai urusan keluarga.

- 🦉 Maskot: **Mister Owl / Mr. Owl** (logo asli)
- 💰 Gratis, tanpa iklan, tanpa langganan
- 📱 Android & iOS dari 1 codebase (React Native + Expo SDK 58 + TypeScript)
- 📥 Distribusi lewat unduhan APK (MediaFire), **bukan** Play Store / App Store
- 🌐 Landing page: https://www.zeitplan.my.id

## Status: v2.0.0 (saat ini)

v2.0.0 adalah versi **local-first**: semua data tersimpan di HP
(AsyncStorage), tanpa server. Login Google sudah bisa dipakai di APK
untuk masuk dengan akun Google; mode tamu tetap tersedia tanpa akun.

### Yang sudah bisa di v2.0.0

- **Hari Ini** — dashboard: sapaan, agenda berikutnya, streak, progres
  minggu ini, tugas paling mendesak, dan daftar pengingat
- **Jadwal** — jadwal mingguan (Senin–Minggu) dengan warna per kegiatan,
  kalender bulanan, tambah/edit agenda, dan unduh tabel mingguan sebagai
  gambar PNG (hanya di APK)
- **Tugas** — tugas dengan deadline, prioritas, dan sub-checklist;
  centang, tambah, edit, dan hapus tugas (tersimpan lokal)
- **Catatan** — editor berbasis blok (teks & gambar, gambar bisa
  digeser untuk disusun ulang), catatan terkunci dengan pola + pertanyaan
  keamanan ("Lupa sandi?"), pin, multi-pilih, dan sampah 30 hari
- **Profil** — foto profil (galeri + crop), username (ganti maks. 1x per
  7 hari), statistik yang bisa ditekan, tema, akun & sinkronisasi,
  penyimpanan, pengaturan, tentang, dan lisensi
- **Streak** — 4 tahap mingguan (kuning keemasan → oranye → merah →
  inferno) dengan animasi api, pop-up statistik, dan bagikan sebagai
  gambar (hanya di APK)
- **Login Google** — masuk dengan akun Google lewat halaman resmi Google
  (hanya di APK, tidak di Expo Go); atau lanjut sebagai tamu dengan
  mengisi nama dulu. Lihat [`GOOGLE_SETUP.md`](GOOGLE_SETUP.md).
- **Tema** — Terang, Gelap, atau mengikuti sistem HP
- **Widget Android** — widget jadwal & tugas di layar utama HP, data
  diperbarui otomatis (hanya di APK)
- **Traktir Admin** — dukung pengembang lewat QRIS di landing page dan
  di aplikasi (simpan QRIS sebagai PNG ke galeri)
- **Pengingat lokal** — daftar pengingat di layar Hari Ini: H-1 pukul
  19:00 dan 1 jam sebelum deadline (ditampilkan di aplikasi; notifikasi
  sistem HP menyusul)

### Yang masih "Segera hadir"

- ❌ **Berbagi jadwal** — berbagi ke maksimal 50 orang (penerima hanya
  bisa melihat & menerima notifikasi yang sama, edit hanya dengan izin
  khusus dari pemilik). Butuh server + akun, belum ada servernya.
- ❌ Sinkronisasi antar perangkat (butuh akun/server)
- ❌ Notifikasi sistem HP terjadwal (`expo-notifications`, menyusul)

Di v2.0.0, data contoh sudah terisi (campuran kerja, freelance, belajar,
pribadi, keluarga, dan komunitas — termasuk "Halo, Arya" dan streak
12 hari sebagai contoh). Data contoh bisa dihapus dari Profil
("Hapus semua data") dan diganti dengan datamu sendiri.

## Lisensi & sumber terbuka

Zeitplan berlisensi **MIT** — lihat file [`LICENSE`](LICENSE).
Bebas dipakai, diubah, dan dibagikan, selama pemberitahuan hak cipta
dan lisensi MIT tetap disertakan.

Aturan sumber terbuka yang diterapkan di repo ini:

- **Kode** — semua kode di repo ini berlisensi MIT.
- **Pustaka** — semua dependensi adalah sumber terbuka (Expo, React,
  React Native, AsyncStorage, dan lainnya, mayoritas MIT). Daftar lengkap
  beserta sumbernya ada di [`THIRD-PARTY-LICENSES.md`](THIRD-PARTY-LICENSES.md).
- **Ikon & font** — tidak ada aset proprietary. Ikon aplikasi memakai
  Lucide (ISC) dan Material Icons (Apache-2.0); font Plus Jakarta Sans
  (OFL-1.1); logo Mister Owl adalah karya asli untuk proyek ini.
- **Model** — tidak ada model machine learning yang dipakai.
- **Data contoh** — data contoh di `src/data/sampleData.ts` adalah karya
  asli untuk proyek ini, ikut berlisensi MIT.

Yang sengaja **dihapus** demi aturan ini: `@expo/vector-icons` dikeluarkan
dari `package.json` karena tidak dipakai di kode dan membundel set ikon
dengan lisensi campuran.

## Cara menjalankan

### Syarat

- Node.js 22+ dan npm (Expo SDK 58 butuh Node >= 22.13)
- Aplikasi **Expo Go** di HP Android/iOS (untuk coba cepat), atau
  Android Studio / Xcode (untuk emulator)

### 1. Install dependency

```bash
npm install
```

### 2. Jalankan

```bash
npx expo start
```

Lalu:

- **Di HP sendiri:** buka Expo Go, pindai QR code yang muncul di terminal
- **Di emulator Android:** tekan `a` di terminal
- **Di web (pratinjau saja):** tekan `w` di terminal

> Catatan: login Google dan fitur yang butuh build native (unduh PNG,
> bagikan streak sebagai gambar, widget) hanya jalan di APK hasil
> `eas build`, tidak di Expo Go.

### 3. Build APK Android (untuk dibagikan lewat MediaFire)

```bash
# Sekali saja: login & setup EAS
npx eas login
npx eas build:configure

# Build APK (bukan AAB) untuk dibagikan langsung
npx eas build --platform android --profile preview
```

File APK hasil build bisa diunggah ke MediaFire, lalu tautan unduhnya
 dipasang di landing page https://www.zeitplan.my.id.

## Cek kode (typecheck)

```bash
npx tsc --noEmit
```

Setiap push ke `main` juga dicek otomatis oleh GitHub Actions
(`.github/workflows/ci.yml`): `npm ci` + `npx tsc --noEmit`.

## Struktur proyek

```
App.tsx                  Entry point + navigasi 5 tab
app.json                 Konfigurasi Expo (versi, ikon, Google Client ID)
GOOGLE_SETUP.md          Langkah setup Google OAuth (Cloud Console)
eas.json                 Profil build EAS (preview = APK)
src/
  types.ts               Tipe data (agenda, tugas, catatan)
  data/sampleData.ts     Data contoh (bisa dihapus dari Profil)
  data/licenses.ts       Daftar lisensi pihak ketiga (layar Lisensi)
  lib/dates.ts           Helper tanggal (Bahasa Indonesia)
  lib/reminders.ts       Hitung pengingat H-1 19:00 & 1 jam sebelum
  lib/agenda.ts          Helper agenda & jadwal mingguan
  lib/auth.ts            Login Google (expo-auth-session) & tamu
  lib/notifications.ts   Izin notifikasi (penjadwalan sistem menyusul)
  lib/pattern.ts         Kunci pola + pertanyaan keamanan catatan
  lib/store.tsx          State + AsyncStorage (simpan lokal)
  lib/theme.ts           Tema Terang / Gelap / Sistem
  lib/widgetData.ts      Data untuk widget Android
  components/ui.tsx      Kartu, chip, avatar Mister Owl, tombol
  components/FlameIcon.tsx  Api streak 4 tahap (SVG + animasi)
  components/StreakStatsModal.tsx  Pop-up statistik streak
  components/PatternLock.tsx       Kunci pola catatan terkunci
  components/icons.tsx   Ikon Lucide / Material
  components/pickers.tsx Pemilih tanggal & jam
  screens/
    TodayScreen.tsx      Hari Ini (dashboard)
    ScheduleScreen.tsx   Jadwal mingguan + kalender
    TasksScreen.tsx      Tugas + deadline + prioritas + checklist
    NotesScreen.tsx      Catatan per topik + drawer & multi-pilih
    NoteEditorScreen.tsx Editor catatan berbasis blok
    ProfileScreen.tsx    Profil, streak, statistik, pengaturan
    LoginScreen.tsx      Login Google / tamu
    GuestNameScreen.tsx  Isi nama untuk tamu
    AccountScreen.tsx    Akun & Sinkronisasi (logout di sini)
    SharingScreen.tsx    Berbagi jadwal ("Segera hadir")
    ThemeScreen.tsx      Pilih tema
    SettingsScreen.tsx   Pengaturan
    StorageScreen.tsx    Penyimpanan & Data
    AboutScreen.tsx      Tentang Zeitplan
    LicensesScreen.tsx   Lisensi sumber terbuka
    WidgetScreen.tsx     Pengaturan widget
assets/                  Ikon Mister Owl, splash, favicon, QRIS
plugins/with-zeitplan-widget/  Plugin config widget Android
scripts/generate-assets.py     Script pembuat aset (Pillow)
```

## Roadmap

- **v2.0.0 (sekarang)** — lokal dulu + login Google (APK) + catatan
  terkunci + streak 4 tahap + widget Android
- **Berikutnya** — notifikasi sistem HP terjadwal (`expo-notifications`)
- **Nanti** — berbagi jadwal ke maks. 50 orang dan sinkronisasi antar
  perangkat (butuh server + akun)

## Lisensi

MIT — lihat [`LICENSE`](LICENSE). Hak cipta © 2026 Aryadana Agung Karama.
Pustaka pihak ketiga yang dipakai tercantum di
[`THIRD-PARTY-LICENSES.md`](THIRD-PARTY-LICENSES.md).

