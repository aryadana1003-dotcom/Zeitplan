# Widget layar beranda Zeitplan (Android)

Config plugin Expo yang menambahkan widget layar beranda Android berlatar
gradasi biru solid ke aplikasi Zeitplan. Widget menampilkan tanggal hari
ini, jumlah acara, dan 3 agenda/tugas terdekat. Ketuk widget membuka
aplikasi.

## Cara kerja

1. **Sisi JavaScript** — `src/lib/widgetData.ts` menghitung 3 agenda/tugas
   terdekat dari state lokal (AsyncStorage) dan menulis JSON ke
   `FileSystem.documentDirectory/widget.json` lewat `refreshWidgetData()`.
   Format JSON:
   ```json
   {
     "dateLabel": "30 Okt",
     "dayLabel": "Kamis",
     "totalCount": 6,
     "items": [
       { "title": "Kuliah Pemrograman Web", "time": "09:00", "color": "#059669" }
     ]
   }
   ```
2. **Saat prebuild** (`expo prebuild` / `eas build`) plugin ini menulis
   file-file native ke proyek Android:
   - `res/xml/zeitplan_widget_info.xml` — ukuran minimal 250×180dp,
     `updatePeriodMillis` 30 menit, kategori `home_screen`.
   - `res/layout/zeitplan_widget.xml` — kartu gelap + tanggal + 3 baris
     upcoming (garis warna kategori + judul + jam).
   - `res/drawable/zeitplan_widget_bg.xml` — shape rounded navy
     (`#03195b` → `#0B2CB1`) dengan stroke biru tipis (`#3781FC`).
   - `ZeitplanWidgetProvider.kt` — `AppWidgetProvider` yang membaca
     `widget.json`, mengisi `RemoteViews`, dan membuka aplikasi saat
     diketuk.
   - Entri `<receiver>` di `AndroidManifest.xml` (aksi
     `android.appwidget.action.APPWIDGET_UPDATE` + meta-data
     `android.appwidget.provider`).
3. **Provider native** mencari `widget.json` secara rekursif (kedalaman
   maks. 3) dari `filesDir`, karena letak `documentDirectory` Expo di
   Android bisa berada langsung di `filesDir` atau di bawah
   `ExperienceData/<...>`. Bila file belum ada, widget menampilkan
   "Buka Zeitplan untuk melihat jadwalmu".

## Pemasangan (dilakukan pemilik proyek)

Tambahkan plugin ke `app.json`:

```json
"plugins": [
  "expo-font",
  "./plugins/with-zeitplan-widget/withZeitplanWidget"
]
```

Lalu build APK:

```bash
eas build -p android --profile preview
```

## Batasan — dibaca dulu

- **Widget TIDAK bisa jalan di Expo Go.** Widget adalah kode native
  Android yang baru ada setelah prebuild; di Expo Go tidak ada provider
  widget yang terdaftar. Widget hanya berfungsi di APK hasil
  `eas build` (development / preview build).
- **Data diperbarui berkala, bukan instan.** Android me-refresh widget
  paling cepat tiap 30 menit (`updatePeriodMillis="1800000"` — ini batas
  minimum sistem). Selain itu, data diperbarui setiap kali aplikasi
  menulis ulang `widget.json`, yaitu saat pengguna menekan tombol
  "Perbarui data widget" di layar Pengaturan → Widget layar beranda.
  Mengubah jadwal di aplikasi tidak langsung mengubah widget sebelum
  salah satu dari dua pemicu di atas terjadi.
- **Hanya Android.** Tidak ada widget iOS di paket ini.
- **Ukuran minimal 250×180dp** (sekitar 4×3 sel). Launcher yang tidak
  menyediakan ruang sebesar itu tidak akan menampilkan widget.
- **`expo-file-system` terpasang** sebagai dependensi langsung
  (`~58.0.16`, SDK 58) dan dipakai `src/lib/widgetData.ts` untuk menulis
  `widget.json`. Tanpa paket itu, Metro gagal membundel aplikasi.

## Menambah widget ke layar beranda

1. Instal APK hasil build (bukan Expo Go).
2. Buka aplikasi sekali, lalu di Pengaturan → Widget layar beranda tekan
   "Perbarui data widget".
3. Tekan lama area kosong di layar beranda → **Widget** → cari
   **Zeitplan** → seret ke layar.

## Troubleshooting

- Widget menampilkan "Buka Zeitplan untuk melihat jadwalmu": aplikasi
  belum pernah menulis `widget.json`. Buka aplikasi lalu tekan
  "Perbarui data widget".
- Widget tidak berubah setelah menambah jadwal: tunggu sampai 30 menit,
  atau tekan "Perbarui data widget" di aplikasi.
- Widget tidak muncul di daftar widget launcher: pastikan APK berasal
  dari `eas build` setelah plugin didaftarkan di `app.json`, bukan dari
  Expo Go.
