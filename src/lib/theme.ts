/** Sistem tema Zeitplan: Terang / Gelap / Sistem (mengikuti HP). */

export type ThemeMode = 'light' | 'dark' | 'system';

export interface ThemeColors {
  /** Latar utama layar */
  bg: string;
  /** Latar kartu */
  card: string;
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
  /** Latar bottom tab bar */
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

export const BLUE = '#2668E8';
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
  bg: '#F4F7FE',
  card: '#FFFFFF',
  text: '#0F1E3D',
  muted: '#64748B',
  border: '#E2E8F0',
  inputBg: '#F8FAFC',
  chipBg: '#F1F5F9',
  track: '#E2E8F0',
  tabBar: '#FFFFFF',
  inactive: '#94A3B8',
  shadow: '#0F1E3D',
  onBlue: '#FFFFFF',
  blueSoft: '#DBEAFE',
  danger: '#EF4444',
  success: '#22C55E',
};

export const DARK_THEME: ThemeColors = {
  bg: '#0F1E3D',
  card: '#16294D',
  text: '#FFFFFF',
  muted: '#94A3B8',
  border: '#24365E',
  inputBg: '#1B3055',
  chipBg: '#1B3055',
  track: '#24365E',
  tabBar: '#16294D',
  inactive: '#7C8DB0',
  shadow: '#000000',
  onBlue: '#FFFFFF',
  blueSoft: '#1E3A6E',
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
