/**
 * Sistem tema Zeitplan: Terang / Gelap / Sistem (mengikuti HP).
 *
 * Sejak revisi 2026-12-07, efek GLOSSY / LIQUID GLASS DIHAPUS dari
 * seluruh aplikasi (atas permintaan arya): tidak ada lagi BlurView dan
 * tidak ada lagi latar semi-transparan/kaca. Semua permukaan memakai
 * warna SOLID. Yang dipertahankan adalah WARNA & GRADASI biru dari
 * contoh desain arya:
 *   #03195b (navy pekat) → #0b2cb1 → #1951fc → #3781fc → #cbe9fd
 * Latar utama layar tetap dirender dengan LinearGradient (`gradient`) —
 * lihat komponen `AppBackground` di components/ui.tsx. Kartu, pop-up,
 * dan tab bar memakai warna solid dari tabel di bawah (field `card`,
 * `glass`, `glassStrong`, `tabBar` — namanya warisan dari era kaca,
 * isinya kini solid).
 *
 * Tema default aplikasi adalah GELAP (lihat store.tsx).
 */

export type ThemeMode = 'light' | 'dark' | 'system';

/** Gradasi biru Zeitplan (dari contoh desain arya). */
export const GRADIENT_BLUE = ['#03195b', '#0b2cb1', '#1951fc', '#3781fc'] as const;
/** Aksen terang gradasi. */
export const GRADIENT_LIGHT = '#cbe9fd';

export interface ThemeColors {
  /** Latar utama layar (warna fallback solid; gradasi ada di `gradient`) */
  bg: string;
  /** Warna gradasi latar layar, dari atas ke bawah */
  gradient: string[];
  /** Latar kartu (SOLID — bukan lagi kaca semi-transparan) */
  card: string;
  /** Latar permukaan — sama dengan card */
  glass: string;
  /** Border untuk kartu & permukaan */
  glassBorder: string;
  /** Latar yang lebih pekat (untuk pop-up) */
  glassStrong: string;
  /** Warna teks utama */
  text: string;
  /** Warna teks sekunder/redup */
  muted: string;
  /** Warna garis/border kartu & input */
  border: string;
  /** Latar input teks */
  inputBg: string;
  /** Latar chip / tombol kecil tidak aktif */
  chipBg: string;
  /** Latar track progress bar */
  track: string;
  /** Latar bottom tab bar (solid; tab bar tidak lagi memakai BlurView) */
  tabBar: string;
  /** Warna ikon tab tidak aktif */
  inactive: string;
  /** Warna bayangan kartu/tab bar */
  shadow: string;
  /** Teks di atas aksen biru */
  onBlue: string;
  /** Latar biru muda (mis. sel "hari ini" di kalender) */
  blueSoft: string;
  /** Warna bahaya (hapus) */
  danger: string;
  /** Warna sukses (progress) */
  success: string;
  /**
   * Aksen biru untuk TEKS & IKON di atas permukaan (bukan untuk latar
   * tombol — tombol tetap memakai gradasi BLUE→BLUE_LIGHT dengan teks
   * putih). Di mode gelap, BLUE (#1951fc) terlalu gelap di atas
   * permukaan navy sehingga ikon/teks biru tidak terbaca (contoh:
   * chip "Terjadwal" biru di atas biru, ikon menu Profil); karena itu
   * aksen gelap memakai biru yang jauh lebih terang (#8FB0FF).
   */
  accent: string;
  /** Border kotak centang (checkbox) saat BELUM dicentang — harus
   * jelas terlihat di atas kartu (revisi 2026-12-08: border lama
   * `theme.border` gelap di mode gelap hampir tidak kelihatan). */
  checkboxBorder: string;
  /** Latar kotak centang saat BELUM dicentang. */
  checkboxBg: string;
  /** Warna garis coret untuk tugas/sub-tugas yang sudah dicentang:
   * merah di mode terang, kuning cerah di mode gelap. */
  strike: string;
}

/** Biru utama Zeitplan (dari palet gradasi). */
export const BLUE = '#1951fc';
export const BLUE_DARK = '#0b2cb1';
export const BLUE_DEEP = '#03195b';
export const BLUE_LIGHT = '#3781fc';
export const BLUE_PALE = '#cbe9fd';
export const YELLOW = '#FFC531';

/**
 * Keluarga font Plus Jakarta Sans (OFL-1.1, dimuat lewat expo-font).
 * Nama family harus sama persis dengan nama ekspor dari
 * @expo-google-fonts/plus-jakarta-sans.
 */
export const FONT = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semiBold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
} as const;

export const LIGHT_THEME: ThemeColors = {
  bg: '#DCEBFE',
  gradient: ['#7fb5f2', '#a5d0f8', '#cbe9fd', '#e2f0fd'],
  card: '#FFFFFF',
  glass: '#FFFFFF',
  glassBorder: '#B9CBF2',
  glassStrong: '#FFFFFF',
  text: '#03195b',
  muted: '#4B5E80',
  border: '#9DB9E8',
  inputBg: '#FFFFFF',
  chipBg: '#EAF2FE',
  track: '#D7E3F7',
  tabBar: '#FFFFFF',
  inactive: '#5F7099',
  shadow: '#03195b',
  onBlue: '#FFFFFF',
  blueSoft: '#b3d9f8',
  danger: '#DC2626',
  success: '#16A34A',
  accent: '#1951fc',
  checkboxBorder: '#7C93C4',
  checkboxBg: '#FFFFFF',
  strike: '#DC2626',
};

export const DARK_THEME: ThemeColors = {
  bg: '#03195b',
  gradient: ['#03195b', '#07246B', '#0b2cb1', '#123FA8'],
  card: '#1440B8',
  glass: '#1440B8',
  glassBorder: '#3B5FCE',
  glassStrong: '#0B2CB1',
  text: '#FFFFFF',
  muted: '#A9BEE8',
  border: '#2C4BA0',
  inputBg: '#0A2378',
  chipBg: '#1B46C4',
  track: '#223C8C',
  tabBar: '#07246B',
  inactive: '#9DB4DC',
  shadow: '#000000',
  onBlue: '#FFFFFF',
  blueSoft: '#1D4ED8',
  danger: '#F87171',
  success: '#4ADE80',
  accent: '#8FB0FF',
  checkboxBorder: '#C7D6F5',
  checkboxBg: '#0A2378',
  strike: '#FDE047',
};

export function resolveTheme(
  mode: ThemeMode,
  system: 'light' | 'dark' | null | undefined,
): { colors: ThemeColors; isDark: boolean } {
  const isDark = mode === 'dark' || (mode === 'system' && system === 'dark');
  return { colors: isDark ? DARK_THEME : LIGHT_THEME, isDark };
}
