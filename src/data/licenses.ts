/**
 * Data "Lisensi sumber terbuka" untuk layar Lisensi di aplikasi.
 *
 * Hanya pustaka, font, dan ikon yang BENAR-BENAR dipakai Zeitplan yang
 * dicantumkan di sini. Pustaka Android/Kotlin dan model machine learning
 * yang ada di daftar lisensi aplikasi lain (mis. Auvalys) TIDAK dicantumkan
 * karena tidak dipakai Zeitplan.
 */

export interface LicenseItem {
  name: string;
  version?: string;
  license: string;
  source: string;
  description: string;
  licenseSummary: string;
}

export interface LicenseGroup {
  id: string;
  title: string;
  items: LicenseItem[];
}

const MIT_SUMMARY =
  'Boleh dipakai, disalin, diubah, dan dibagikan, termasuk untuk keperluan komersial, selama pemberitahuan hak cipta dan lisensi ini disertakan. Disediakan "sebagaimana adanya", tanpa jaminan apa pun.';

const APACHE_SUMMARY =
  'Boleh dipakai, diubah, dan dibagikan, termasuk untuk keperluan komersial, dengan syarat mencantumkan pemberitahuan hak cipta, lisensi, dan perubahan yang dibuat. Lisensi ini juga memberi lisensi paten dari para kontributor.';

const ISC_SUMMARY =
  'Boleh dipakai, disalin, diubah, dan dibagikan untuk tujuan apa pun, dengan atau tanpa biaya, selama pemberitahuan hak cipta dan izin ini disertakan. Disediakan "sebagaimana adanya", tanpa jaminan apa pun.';

const OFL_SUMMARY =
  'Font bebas: boleh dipakai, dipelajari, diubah, dan dibagikan. Font tidak boleh dijual sendiri; font yang diubah harus memakai nama berbeda dan tetap berlisensi OFL.';

export const LICENSE_GROUPS: LicenseGroup[] = [
  {
    id: 'libraries',
    title: 'Pustaka',
    items: [
      {
        name: 'expo',
        version: '^58.0.0',
        license: 'MIT',
        source: 'https://github.com/expo/expo',
        description:
          'Kerangka kerja React Native: alat pengembangan, Metro bundler, dan layanan build.',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: 'react',
        version: '19.3.0',
        license: 'MIT',
        source: 'https://github.com/facebook/react',
        description: 'Pustaka antarmuka pengguna untuk membangun komponen aplikasi.',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: 'react-native',
        version: '0.88.1',
        license: 'MIT',
        source: 'https://github.com/facebook/react-native',
        description: 'Kerangka kerja aplikasi mobile native dengan JavaScript/TypeScript.',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: '@react-native-async-storage/async-storage',
        version: '2.2.0',
        license: 'MIT',
        source: 'https://github.com/react-native-async-storage/async-storage',
        description:
          'Penyimpanan key-value lokal di HP untuk data jadwal, tugas, dan catatan.',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: 'react-native-safe-area-context',
        version: '~5.11.1',
        license: 'MIT',
        source: 'https://github.com/th3rdwave/react-native-safe-area-context',
        description:
          'Menangani area aman layar (notch, status bar, Dynamic Island) supaya konten tidak tertutup.',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: 'expo-asset',
        version: '~58.0.21',
        license: 'MIT',
        source: 'https://github.com/expo/expo',
        description: 'Memuat dan mengelola aset aplikasi (ikon, splash, gambar).',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: 'expo-status-bar',
        version: '~58.0.5',
        license: 'MIT',
        source: 'https://github.com/expo/expo',
        description: 'Mengatur tampilan status bar mengikuti tema terang/gelap.',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: 'expo-font',
        version: '~58.0.12',
        license: 'MIT',
        source: 'https://github.com/expo/expo',
        description: 'Memuat font kustom (Plus Jakarta Sans) di aplikasi.',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: '@expo-google-fonts/plus-jakarta-sans',
        version: '^0.4.2',
        license: 'MIT',
        source: 'https://github.com/google/fonts',
        description: 'Paket font Plus Jakarta Sans untuk Expo (berkas fontnya berlisensi OFL-1.1).',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: 'lucide-react-native',
        version: '^1.88.0',
        license: 'ISC',
        source: 'https://github.com/lucide-icons/lucide',
        description: 'Set ikon vektor (Lucide) untuk tab bar, tombol, dan layar.',
        licenseSummary: ISC_SUMMARY,
      },
      {
        name: 'react-native-svg',
        version: '^15.16.2',
        license: 'MIT',
        source: 'https://github.com/software-mansion/react-native-svg',
        description: 'Merender ikon SVG (dipakai oleh lucide-react-native).',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: '@expo/vector-icons',
        version: '^15.1.1',
        license: 'MIT',
        source: 'https://github.com/expo/expo',
        description: 'Kumpulan ikon vektor, termasuk Material Icons.',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: 'babel-preset-expo',
        version: '~58.0.0',
        license: 'MIT',
        source: 'https://github.com/expo/expo',
        description: 'Preset Babel untuk mengubah kode TypeScript/JSX saat bundling.',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: 'expo-auth-session',
        version: '^58.0.20',
        license: 'MIT',
        source: 'https://github.com/expo/expo',
        description:
          'Login Google lewat halaman resmi Google di browser sistem. Kata sandi hanya dimasukkan di halaman Google, tidak pernah lewat aplikasi ini.',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: 'expo-web-browser',
        version: '^58.1.0',
        license: 'MIT',
        source: 'https://github.com/expo/expo',
        description: 'Membuka halaman login Google di browser sistem dan kembali ke aplikasi.',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: 'expo-notifications',
        version: '^58.1.11',
        license: 'MIT',
        source: 'https://github.com/expo/expo',
        description: 'Meminta izin notifikasi aplikasi ke sistem HP.',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: 'expo-image-picker',
        version: '^58.0.10',
        license: 'MIT',
        source: 'https://github.com/expo/expo',
        description: 'Memilih dan memotong foto profil dari galeri HP.',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: '@react-native-community/datetimepicker',
        version: '^9.3.0',
        license: 'MIT',
        source: 'https://github.com/react-native-datetimepicker/datetimepicker',
        description: 'Pemilih tanggal dan jam native (dipakai untuk deadline tugas dan jam agenda).',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: 'expo-clipboard',
        version: '^58.0.4',
        license: 'MIT',
        source: 'https://github.com/expo/expo',
        description: 'Menyalin data ekspor (JSON) ke clipboard.',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: 'expo-blur',
        version: '~58.0.6',
        license: 'MIT',
        source: 'https://github.com/expo/expo',
        description: 'Efek blur kaca (liquid glass) pada tab bar bawah.',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: 'expo-linear-gradient',
        version: '~58.0.4',
        license: 'MIT',
        source: 'https://github.com/expo/expo',
        description: 'Gradasi biru liquid glass untuk latar layar, tombol, dan tabel.',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: 'expo-media-library',
        version: '~58.0.14',
        license: 'MIT',
        source: 'https://github.com/expo/expo',
        description: 'Menyimpan gambar QRIS Traktir admin ke galeri HP.',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: 'expo-sharing',
        version: '~58.0.24',
        license: 'MIT',
        source: 'https://github.com/expo/expo',
        description: 'Membagikan gambar QRIS Traktir admin ke aplikasi lain.',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: 'expo-file-system',
        version: '~58.0.16',
        license: 'MIT',
        source: 'https://github.com/expo/expo',
        description: 'Menulis data jadwal untuk widget layar beranda Android.',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: 'react-native-view-shot',
        version: '^6.4.0',
        license: 'MIT',
        source: 'https://github.com/gre/react-native-view-shot',
        description: 'Menangkap tabel mingguan menjadi gambar PNG untuk diunduh ke galeri.',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: 'expo-image-manipulator',
        version: '^58.0.16',
        license: 'MIT',
        source: 'https://github.com/expo/expo',
        description: 'Mengonversi gambar QRIS Traktir admin dari JPG ke PNG saat disimpan ke galeri.',
        licenseSummary: MIT_SUMMARY,
      },
      {
        name: 'typescript',
        version: '~5.9.2',
        license: 'Apache-2.0',
        source: 'https://github.com/microsoft/TypeScript',
        description: 'Pemeriksa tipe statis untuk kode TypeScript (waktu pengembangan).',
        licenseSummary: APACHE_SUMMARY,
      },
    ],
  },
  {
    id: 'fonts',
    title: 'Font',
    items: [
      {
        name: 'Plus Jakarta Sans',
        license: 'OFL-1.1',
        source: 'https://github.com/google/fonts',
        description:
          'Font utama aplikasi. Font modern yang dirancang oleh Tokotype untuk kota Jakarta, dipakai untuk semua teks di Zeitplan.',
        licenseSummary: OFL_SUMMARY,
      },
    ],
  },
  {
    id: 'icons',
    title: 'Ikon',
    items: [
      {
        name: 'Material Icons (Rounded)',
        license: 'Apache-2.0',
        source: 'https://github.com/google/material-design-icons',
        description:
          'Set ikon Material Design Google, gaya Rounded, dipakai untuk tombol pengaturan dan ikon lain di aplikasi.',
        licenseSummary: APACHE_SUMMARY,
      },
      {
        name: 'Lucide icons',
        license: 'ISC (icons derived from Feather: MIT)',
        source: 'https://github.com/lucide-icons/lucide',
        description:
          'Set ikon open-source turunan Feather, dipakai untuk tab bar dan sebagian besar ikon di aplikasi.',
        licenseSummary: ISC_SUMMARY,
      },
    ],
  },
];

/** Catatan di bagian bawah layar Lisensi. */
export const NO_ML_NOTE =
  'Zeitplan tidak memakai model machine learning. Semua fitur (jadwal, tugas, catatan, streak, pengingat) berjalan lokal di HP tanpa model ML.';
