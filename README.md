# Zeitplan

**Zeitplan** (bahasa Jerman, artinya *jadwal*) adalah aplikasi produktivitas
untuk semua kalangan: menulis, merencanakan, dan mengatur **jadwal, catatan,
proyek, dan tugas dalam satu tempat**. Untuk belajar, bekerja, berkarya,
sampai urusan keluarga.

- 💰 Gratis, tanpa iklan, tanpa langganan
- 📱 Android (unduhan APK langsung, **bukan** Play Store / App Store)
- 📥 Unduh APK lewat landing page: https://www.zeitplan.my.id
- 🌐 Landing page: https://www.zeitplan.my.id

## Status: v2.1.7 (Android)

v2.1.7 adalah aplikasi **local-first**: semua data tersimpan di HP
(AsyncStorage), tanpa server. Cocok untuk dipakai sendiri sehari-hari.

### Yang baru di v2.1.7

- Tabel jadwal (mingguan dan jadwal bersama) kini punya kolom **Lokasi**
  dan **Pesan**, dan bisa diunduh sebagai file **Excel (.xlsx)** selain
  gambar (PNG)
- Agenda bisa diisi **lokasi (opsional)** di antara judul dan pesan
- **Jam deadline** tugas di jadwal bersama bisa diubah di layar ubah tugas
- Halaman web berbagi jadwal (`/bagikan`) kini tabelnya lebih lebar dan
  bisa digeser ke samping, plus tombol Unduh Excel
- Catatan yang dikunci langsung pindah ke halaman **Catatan Terkunci** dan
  tidak tampil lagi di Semua
- v2.1.6: perbaikan crash saat membuka layar Catatan dan layar pemulihan
  bila terjadi error saat menampilkan halaman

### Yang bisa dilakukan

- **Hari Ini** — dashboard: sapaan, agenda berikutnya, streak, progres
  minggu ini, tugas paling mendesak, dan daftar pengingat
- **Jadwal** — jadwal mingguan (Senin–Minggu) dengan warna per kegiatan,
  tambah agenda baru (judul, lokasi opsional, pesan opsional, jam, kategori,
  dan pengingat yang bisa diatur: mati, saat dimulai, 5/10/30 menit, 1 jam,
  1 hari, atau 1 minggu sebelumnya), kalender bulanan, dan tabel mingguan
  yang bisa diunduh sebagai gambar (PNG) dengan ukuran yang bisa diatur,
  atau sebagai file Excel (.xlsx)
- **Jadwal Bersama** — buat jadwal bersama (nama, agenda, dan tugas
  sendiri), lalu bagikan lewat tautan. Penerima membuka tautan di web
  atau di aplikasi dan melihat salinan jadwalnya. Tautan berisi salinan
  saat dibuat, bukan sinkronisasi hidup. Jam deadline tugas di jadwal
  bersama bisa diubah di layar ubah tugas. Tabel jadwal bersama bisa
  diunduh sebagai gambar (PNG) atau file Excel (.xlsx), dengan kolom
  Lokasi dan Pesan
- **Tugas** — tugas dengan deadline, prioritas, dan sub-tugas; centang
  tugas dan sub-tugas sinkron dua arah (centang tugas ikut mencentang
  semua sub-tugasnya, dan bila semua sub-tugas tercentang, tugas ikut
  tercentang). Tanggal dan jam deadline bisa diubah di layar ubah tugas
- **Catatan** — catatan bebas + checklist, dikelompokkan per topik/proyek,
  bisa dikunci dengan pola (lupa pola bisa dipulihkan lewat pertanyaan
  keamanan), disematkan, dan dihapus ke Sampah (pulih 30 hari). Catatan
  yang dikunci hanya tampil di halaman Catatan Terkunci
- **Streak** — hitung hari beruntun menyelesaikan minimal 1 tugas,
  dalam 4 tahap mingguan (Minggu 1–4), lengkap dengan animasi api
- **Profil** — profil, streak harian, statistik, dan pengaturan
- **Login Google & tamu** — login dengan akun Google, atau masuk sebagai
  tamu dengan nama. Data tiap akun terpisah di HP yang sama: jadwal dan
  tugas akun lain tidak muncul di akun ini
- **Widget** — widget layar beranda Android yang menampilkan agenda
  dan tugas hari ini, diperbarui otomatis
- **Pengingat** — notifikasi agenda sesuai pengaturan per agenda, dan
  notifikasi tugas H-1 pukul 19:00 serta 1 jam sebelum deadline
- **Cadangan manual (pindah perangkat)** — karena tidak ada server,
  pindah perangkat memakai file cadangan: buat file cadangan di
  Penyimpanan & Data, simpan/kirim file itu (Drive/WhatsApp/email),
  lalu pulihkan di HP baru setelah login dengan akun yang sama.
  Foto di catatan dan foto profil tidak ikut pindah (hanya teks,
  jadwal, dan tugas). File cadangan adalah foto sesaat dan memulihkan
  akan mengganti seluruh data di akun yang sedang login
- **Traktir Admin** — dukung pengembangan lewat QRIS di halaman Tentang
- **Tema** — terang (bawaan), gelap, atau mengikuti pengaturan HP

### Privasi

- Semua data tersimpan lokal di HP, tanpa server, tanpa iklan, tanpa
  pelacak/analitik pihak ketiga. Data tidak dijual atau dibagikan.
- Login Google hanya mengambil nama, email, dan foto profil dari akun
  Google; kata sandi hanya dimasukkan di halaman resmi Google.
- Kebijakan privasi lengkap: https://www.zeitplan.my.id/privasi

## Lisensi & sumber terbuka

Zeitplan berlisensi **MIT** — lihat file [`LICENSE`](LICENSE).
Bebas dipakai, diubah, dan dibagikan, selama pemberitahuan hak cipta
dan lisensi MIT tetap disertakan.

Aturan sumber terbuka yang diterapkan di repo ini:

- **Kode** — semua kode di repo ini berlisensi MIT.
- **Pustaka** — semua dependensi adalah sumber terbuka (mayoritas MIT,
  Apache-2.0, dan sejenisnya). Daftar lengkap beserta sumbernya ada di
  [`THIRD-PARTY-LICENSES.md`](THIRD-PARTY-LICENSES.md).
- **Ikon & font** — tidak ada aset proprietary. Font Plus Jakarta Sans
  (OFL-1.1), ikon Material dan Lucide (Apache-2.0 / ISC). Logo aplikasi
  adalah karya asli.
- **Data** — tidak ada data contoh di aplikasi; instalasi baru mulai
  kosong.

## Struktur proyek

```
App.tsx                  Entry point + navigasi 5 tab
src/
  types.ts               Tipe data (agenda, tugas, catatan, jadwal bersama)
  lib/dates.ts           Helper tanggal (Bahasa Indonesia)
  lib/notifications.ts   Notifikasi agenda & tugas
  lib/reminders.ts       Daftar pengingat di aplikasi
  lib/store.tsx          State + AsyncStorage (simpan lokal, per akun)
  lib/shareCodec.ts      Codec tautan berbagi jadwal (snapshot)
  lib/backup.ts          Cadangan manual (file JSON)
  lib/saveImage.ts       Simpan/bagikan gambar ke galeri
  lib/widgetData.ts      Data widget layar beranda
  lib/excelExport.ts     Export tabel jadwal ke Excel (.xlsx)
  components/ui.tsx      Kartu, chip, tombol
  screens/
    TodayScreen.tsx      Hari Ini (dashboard)
    ScheduleScreen.tsx   Jadwal mingguan + kalender + Jadwal Bersama
    TasksScreen.tsx      Tugas + deadline + prioritas + sub-tugas
    NotesScreen.tsx      Catatan per topik
    ProfileScreen.tsx    Profil, streak, pengaturan
    SharingScreen.tsx    Buat & lihat jadwal bersama
    StorageScreen.tsx    Penyimpanan, cadangan & pindah perangkat
assets/                  Ikon & splash aplikasi
plugins/
  with-zeitplan-widget/  Plugin widget Android
```

## Lisensi

MIT — lihat [`LICENSE`](LICENSE). Hak cipta © 2026 Aryadana Agung Karama.
Pustaka pihak ketiga yang dipakai tercantum di
[`THIRD-PARTY-LICENSES.md`](THIRD-PARTY-LICENSES.md).
