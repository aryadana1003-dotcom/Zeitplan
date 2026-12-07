# Lisensi Pihak Ketiga (Third-Party Licenses)

Zeitplan sendiri berlisensi **MIT** (lihat `LICENSE`). File ini mencantumkan
semua pustaka, font, dan perkakas yang dipakai proyek ini beserta lisensinya.
**Semua yang dipakai adalah sumber terbuka** — tidak ada pustaka, ikon, font,
model, atau data proprietary / berlisensi tertutup di repo ini.

## Pustaka runtime (dependencies)

| Pustaka | Versi | Lisensi | Sumber |
| --- | --- | --- | --- |
| expo | ^58.0.0 | MIT | https://github.com/expo/expo |
| expo-asset | ~58.0.21 | MIT | https://github.com/expo/expo (paket `expo-asset`) |
| lucide-react-native | ^1.88.0 | ISC | https://github.com/lucide-icons/lucide (paket `lucide-react-native`) |
| react-native-svg | ^15.16.2 | MIT | https://github.com/software-mansion/react-native-svg |
| @expo/vector-icons | ^15.1.1 | MIT | https://github.com/expo/expo (paket `@expo/vector-icons`) |
| Material Icons (ikon dari `@expo/vector-icons`) | — | Apache-2.0 | https://github.com/google/material-design-icons |
| react | 19.3.0 | MIT | https://github.com/facebook/react |
| react-native | 0.88.1 | MIT | https://github.com/facebook/react-native |
| @react-native-async-storage/async-storage | 2.2.0 | MIT | https://github.com/react-native-async-storage/async-storage |
| expo-status-bar | ~58.0.5 | MIT | https://github.com/expo/expo (paket `expo-status-bar`) |
| react-native-safe-area-context | ~5.11.1 | MIT | https://github.com/th3rdwave/react-native-safe-area-context |
| expo-font | ~58.0.12 | MIT | https://github.com/expo/expo (paket `expo-font`) |
| @expo-google-fonts/plus-jakarta-sans | ^0.4.2 | MIT (paket); font OFL-1.1 | https://github.com/google/fonts |
| Plus Jakarta Sans (font, dipakai lewat paket di atas) | — | OFL-1.1 | https://github.com/google/fonts |
| expo-auth-session | ^58.0.20 | MIT | https://github.com/expo/expo (paket `expo-auth-session`) |
| expo-web-browser | ^58.1.0 | MIT | https://github.com/expo/expo (paket `expo-web-browser`) |
| expo-notifications | ^58.1.11 | MIT | https://github.com/expo/expo (paket `expo-notifications`) |
| expo-image-picker | ^58.0.10 | MIT | https://github.com/expo/expo (paket `expo-image-picker`) |
| @react-native-community/datetimepicker | ^9.3.0 | MIT | https://github.com/react-native-datetimepicker/datetimepicker |
| expo-clipboard | ^58.0.4 | MIT | https://github.com/expo/expo (paket `expo-clipboard`) |
| expo-blur | ~58.0.6 | MIT | https://github.com/expo/expo (paket `expo-blur`) |
| expo-linear-gradient | ~58.0.4 | MIT | https://github.com/expo/expo (paket `expo-linear-gradient`) |
| expo-media-library | ~58.0.14 | MIT | https://github.com/expo/expo (paket `expo-media-library`) |
| expo-sharing | ~58.0.24 | MIT | https://github.com/expo/expo (paket `expo-sharing`) |
| expo-file-system | ~58.0.16 | MIT | https://github.com/expo/expo (paket `expo-file-system`) |
| react-native-view-shot | ^6.4.0 | MIT | https://github.com/gre/react-native-view-shot |
| expo-image-manipulator | ^58.0.16 | MIT | https://github.com/expo/expo (paket `expo-image-manipulator`) |

## Pustaka pengembangan (devDependencies)

| Pustaka | Versi | Lisensi | Sumber |
| --- | --- | --- | --- |
| typescript | ~5.9.2 | Apache-2.0 | https://github.com/microsoft/TypeScript |
| @babel/core | ^7.25.2 | MIT | https://github.com/babel/babel |
| @types/react | ~19.3.0 | MIT | https://github.com/DefinitelyTyped/DefinitelyTyped |
| @types/react-native | ^0.73.0 | MIT | https://github.com/DefinitelyTyped/DefinitelyTyped |
| babel-preset-expo | ~58.0.0 | MIT | https://github.com/expo/expo |

## Perkakas build & CI

| Perkakas | Lisensi | Sumber |
| --- | --- | --- |
| Node.js 22.13+ (SDK 58) | MIT | https://github.com/nodejs/node |
| EAS Build / EAS CLI (opsional, untuk build APK) | MIT (CLI sumber terbuka) | https://github.com/expo/eas-cli |
| GitHub Actions (`actions/checkout@v4`, `actions/setup-node@v4`) | MIT | https://github.com/actions/checkout, https://github.com/actions/setup-node |

## Ikon, font, dan aset

- **Ikon aplikasi & tab bar:** ikon vektor dari **lucide-react-native**
  (lisensi ISC) sebagai set utama — Home, CalendarDays, ListChecks,
  NotebookPen, User, Flame, Sun, Moon, Monitor, Plus, Trash2, Search,
  Bell, Check, dan lain-lain — dan **MaterialIcons dari
  `@expo/vector-icons`** (ikon Material Icons berlisensi Apache-2.0,
  paket `@expo/vector-icons` berlisensi MIT) untuk tombol pengaturan dan
  ikon pengingat. `react-native-svg` (MIT) dipakai sebagai peer
  dependency lucide. Tidak ada ikon proprietary yang dibundel.
- **Logo Mister Owl:** Mr. Owl adalah logo aplikasi (ikon, splash, dan
  mark kecil di layar masuk/Tentang, memakai `assets/adaptive-icon.png`,
  PNG transparan, karya asli untuk proyek Zeitplan). Sejak revisi desain
  2026-12-07, Mr. Owl TIDAK lagi tampil sebagai karakter maskot di dalam
  aplikasi — tidak ada lagi gambar burung hantu besar atau sapaan dari
  maskot. Logo burung hantu di landing page juga karya asli untuk proyek
  ini (bukan salinan dari aset berlisensi tertutup).
- **Font:** font utama aplikasi adalah **Plus Jakarta Sans** (lisensi
  OFL-1.1, sumber: Google Fonts — https://github.com/google/fonts),
  dimuat lewat `expo-font` (MIT) dan paket `@expo-google-fonts/plus-jakarta-sans`
  (MIT; berkas fontnya OFL-1.1). Judul/teks tebal memakai
  PlusJakartaSans-Bold, teks biasa PlusJakartaSans-Regular, dan teks
  menengah PlusJakartaSans-Medium/SemiBold. Font ini menggantikan font
  sistem HP. Script pembuat aset (`scripts/generate-assets.py`) memakai
  **DejaVu Sans Bold** bila tersedia — font bebas dengan lisensi yang
  mengizinkan distribusi ulang (berbasis Bitstream Vera, lisensi bebas)
  — atau font default Pillow bila tidak tersedia.
- **Pillow** (dipakai hanya oleh `scripts/generate-assets.py`, bukan
  oleh aplikasi): lisensi HPND (sumber terbuka),
  https://github.com/python-pillow/Pillow
- **Model / machine learning:** tidak ada model yang dipakai.

## Data contoh

Data contoh di `src/data/sampleData.ts` (agenda, tugas, catatan contoh)
adalah **karya asli yang ditulis khusus untuk proyek ini** dan ikut
berlisensi MIT bersama kode lainnya. Data contoh tidak diambil dari
dataset proprietary mana pun.

## Yang sengaja TIDAK dipakai (dan kenapa)

- `@expo/vector-icons` — **dihapus dari `package.json`** karena tidak
  dipakai di kode. Pustaka ini membundel banyak set ikon dengan lisensi
  campuran (sebagian CC-BY, Apache, OFL) yang butuh atribusi per set;
  karena aplikasi hanya memakai emoji sistem, pustaka ini tidak
  diperlukan.
- Tidak ada Google Play Services proprietary, SDK iklan, atau pelacak
  pihak ketiga di v1.

## Cara memperbarui daftar ini

Saat menambah dependensi baru, pastikan lisensinya sumber terbuka
(MIT / Apache-2.0 / BSD / ISC / OFL / CC-BY dan sejenisnya) dan tambahkan
barisnya di tabel di atas beserta sumbernya. Jangan menambah dependensi
berlisensi proprietary / tertutup.
