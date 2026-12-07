/**
 * Sistem tema Zeitplan: Terang / Gelap / Sistem (mengikuti HP).
 *
 * Sejak revisi desain 2026-12-07, tema Zeitplan adalah LIQUID GLASS
 * glossy dengan gradasi biru ala Auvalys:
 *   #03195b (navy pekat) → #0b2cb1 → #1951fc → #3781fc → #cbe9fd
 * Tema Terang = kaca terang (frosted putih/biru muda), tema Gelap = kaca
 * navy gelap glossy. Kartu memakai latar semi-transparan (`card`/`glass`)
 * dengan border terang (`glassBorder`) supaya terasa seperti kaca di atas
 * gradasi latar. Latar utama layar dirender dengan LinearGradient
 * (`gradient`) — lihat komponen `GlassBackground` di components/ui.tsx.
 *
 * Catatan ronde perbaikan 2026-12-07: tema terang lama terlihat flat dan
 * pudar — kartu putih 0.66 di atas gradasi nyaris putih terbaca sebagai
 * kotak putih bersarang di dalam kartu, bukan kaca. Karena itu tema
 * terang kini memakai gradasi biru muda yang lebih berani, kartu hampir
 * pekat (0.92) dengan border biru yang JELAS terlihat, supaya kartu
 * terbaca sebagai satu lempeng kaca yang utuh. Tema default aplikasi
 * adalah GELAP (lihat store.tsx), supaya tampilan pertama adalah liquid
 * glass navy glossy seperti referensi.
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
  /** Latar kartu kaca (semi-transparan) */
  card: string;
  /** Latar kaca — sama dengan card, untuk komponen kaca */
  glass: string;
  /** Border terang untuk kartu kaca */
  glassBorder: string;
  /** Latar kaca yang lebih pekat (untuk pop-up) */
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
  /** Latar bottom tab bar (dipakai sebagai fallback; tab bar memakai BlurView) */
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
  card: 'rgba(255,255,255,0.92)',
  glass: 'rgba(255,255,255,0.92)',
  glassBorder: 'rgba(11,44,177,0.30)',
  glassStrong: 'rgba(255,255,255,0.97)',
  text: '#03195b',
  muted: '#4B5E80',
  border: '#9DB9E8',
  inputBg: 'rgba(255,255,255,0.95)',
  chipBg: 'rgba(255,255,255,0.85)',
  track: 'rgba(11,44,177,0.12)',
  tabBar: 'rgba(255,255,255,0.88)',
  inactive: '#5F7099',
  shadow: '#03195b',
  onBlue: '#FFFFFF',
  blueSoft: '#b3d9f8',
  danger: '#DC2626',
  success: '#16A34A',
};

export const DARK_THEME: ThemeColors = {
  bg: '#03195b',
  gradient: ['#03195b', '#07246B', '#0b2cb1', '#123FA8'],
  card: 'rgba(25,81,252,0.20)',
  glass: 'rgba(25,81,252,0.20)',
  glassBorder: 'rgba(203,233,253,0.35)',
  glassStrong: 'rgba(11,44,177,0.72)',
  text: '#FFFFFF',
  muted: '#A9BEE8',
  border: 'rgba(203,233,253,0.16)',
  inputBg: 'rgba(3,25,91,0.55)',
  chipBg: 'rgba(25,81,252,0.28)',
  track: 'rgba(203,233,253,0.18)',
  tabBar: 'rgba(3,25,91,0.72)',
  inactive: '#7C8DB0',
  shadow: '#000000',
  onBlue: '#FFFFFF',
  blueSoft: 'rgba(55,129,252,0.38)',
  danger: '#F87171',
  success: '#4ADE80',
};

export function resolveTheme(
  mode: ThemeMode,
  system: 'light' | 'dark' | null | undefined,
): { colors: ThemeColors; isDark: boolean } {
  const isDark = mode === 'dark' || (mode === 'system' && system === 'dark');
  return { colors: isDark ? DARK_THEME : LIGHT_THEME, isDark };
}
