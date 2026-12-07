# Zeitplan

**Zeitplan** (bahasa Jerman, artinya *jadwal*) adalah aplikasi produktivitas
untuk semua kalangan: menulis, merencanakan, dan mengatur **jadwal, catatan,
proyek, dan tugas dalam satu tempat**. Untuk belajar, bekerja, berkarya,
sampai urusan keluarga.

- 🦉 Maskot: **Mister Owl / Mr. Owl**
- 💰 Gratis, tanpa iklan, tanpa langganan
- 📱 Android & iOS dari 1 codebase (React Native + Expo + TypeScript)
- 📥 Distribusi lewat unduhan APK (MediaFire / GitHub Releases), **bukan**
  Play Store / App Store
- 🌐 Landing page: https://www.zeitplan.my.id

## Status: v1 (lokal dulu)

v1 adalah MVP **local-first**: semua data tersimpan di HP (AsyncStorage),
tanpa server dan tanpa akun. Cocok untuk dipakai sendiri sehari-hari.

### Yang sudah bisa di v1

- **Hari Ini** — dashboard: sapaan, agenda berikutnya, streak, progres
  minggu ini, tugas paling mendesak, dan daftar pengingat
- **Jadwal** — jadwal mingguan (Senin–Minggu) dengan warna per kegiatan,
  tambah agenda baru, dan kalender bulanan
- **Tugas** — tugas dengan deadline, prioritas, dan sub-checklist;
  centang, tambah, edit, dan hapus tugas (tersimpan lokal)
- **Catatan** — catatan bebas + checklist, dikelompokkan per topik/proyek,
  bisa diedit dan dihapus
- **Profil** — profil, streak harian, statistik, dan pengaturan
- **Streak** — hitung hari beruntun menyelesaikan minimal 1 tugas
- **Pengingat lokal** — daftar pengingat di layar Hari Ini: H-1 pukul
  19:00 dan 1 jam sebelum deadline (ditampilkan di aplikasi; notifikasi
  sistem HP menyusul di v1.1 lewat `expo-notifications`)

### Yang SENGAJA belum ada di v1 (masuk v2)

- ❌ **Login Google** — di Profil hanya tampil sebagai kartu
  "Segera hadir di v2", bukan login sungguhan
- ❌ **Berbagi jadwal** — berbagi ke maksimal 50 orang (penerima hanya
  bisa melihat & menerima notifikasi yang sama, edit hanya dengan izin
  khusus dari pemilik) masuk v2, butuh server + akun
- ❌ Sinkronisasi antar perangkat (butuh akun/server, masuk v2)

Di v1, data contoh sudah terisi (campuran kerja, freelance, belajar,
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
  React Native, AsyncStorage, dan lainnya, mayoritas MIT, TypeScript
  Apache-2.0). Daftar lengkap beserta sumbernya ada di
  [`THIRD-PARTY-LICENSES.md`](THIRD-PARTY-LICENSES.md).
- **Ikon & font** — tidak ada aset proprietary. Ikon di aplikasi adalah
  emoji Unicode yang dirender font emoji sistem HP; aplikasi tidak
  membundel font apa pun (memakai font sistem). Script pembuat aset
  memakai DejaVu Sans Bold bila tersedia (font bebas, berbasis
  Bitstream Vera) atau font default Pillow (lisensi HPND).
- **Model** — tidak ada model machine learning yang dipakai.
- **Data contoh** — data contoh di `src/data/sampleData.ts` adalah karya
  asli untuk proyek ini, ikut berlisensi MIT.

Yang sengaja **dihapus** demi aturan ini: `@expo/vector-icons` dikeluarkan
dari `package.json` karena tidak dipakai di kode dan membundel set ikon
dengan lisensi campuran; aplikasi hanya memakai emoji sistem.

## Cara menjalankan

### Syarat

- Node.js 20+ dan npm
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

### 3. Build APK Android (untuk dibagikan lewat MediaFire)

```bash
# Sekali saja: login & setup EAS
npx eas login
npx eas build:configure

# Build APK (bukan AAB) untuk dibagikan langsung
npx eas build --platform android --profile preview
```

File APK hasil build bisa diunggah ke MediaFire / GitHub Releases, lalu
tautan unduhnya dipasang di landing page https://www.zeitplan.my.id.

> Catatan: ikon & splash screen aplikasi belum disertakan sebagai file
> gambar di repo ini. Buat dulu dengan `python3 scripts/generate-assets.py`
> (butuh Pillow: `pip install pillow`) atau ganti dengan gambar Mister Owl
> asli di `assets/icon.png` (1024×1024), `assets/splash.png`, dan
> `assets/adaptive-icon.png`, lalu isi `icon`/`splash` di `app.json`.
> Lihat `assets/README.md`.

## Cek kode (typecheck)

```bash
npx tsc --noEmit
```

Setiap push ke `main` juga dicek otomatis oleh GitHub Actions
(`.github/workflows/ci.yml`): `npm ci` + `npx tsc --noEmit`.

## Struktur proyek

```
App.tsx                  Entry point + navigasi 5 tab
src/
  types.ts               Tipe data (agenda, tugas, catatan)
  data/sampleData.ts     Data contoh (bisa dihapus dari Profil)
  lib/dates.ts           Helper tanggal (Bahasa Indonesia)
  lib/reminders.ts       Hitung pengingat H-1 19:00 & 1 jam sebelum
  lib/store.tsx          State + AsyncStorage (simpan lokal)
  components/ui.tsx      Kartu, chip, avatar Mister Owl, tombol
  screens/
    TodayScreen.tsx      Hari Ini (dashboard)
    ScheduleScreen.tsx   Jadwal mingguan + kalender
    TasksScreen.tsx      Tugas + deadline + prioritas + checklist
    NotesScreen.tsx      Catatan per topik
    ProfileScreen.tsx    Profil, streak, v2 (login & berbagi)
assets/                  Ikon & splash (dibuat lewat script, lihat README)
```

## Roadmap

- **v1.0.0 (sekarang)** — lokal dulu: 5 tab, streak, pengingat di aplikasi
- **v1.1** — notifikasi sistem HP (`expo-notifications`), ekspor data
- **v2** — login Google, sinkronisasi, berbagi jadwal ke maks. 50 orang
  (pelihat saja, edit hanya dengan izin khusus pemilik)

## Lisensi

MIT — lihat [`LICENSE`](LICENSE). Hak cipta © 2026 Aryadana Agung Karama.
Pustaka pihak ketiga yang dipakai tercantum di
[`THIRD-PARTY-LICENSES.md`](THIRD-PARTY-LICENSES.md).
