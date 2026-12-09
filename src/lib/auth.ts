/**
 * Login Google untuk Zeitplan — NATIVE (revisi v2.1.2).
 *
 * =====================================================================
 * PRIVASI — BACA DULU:
 * Alur login ini memakai pemilih akun Google SISTEM (Google Play
 * Services, lewat @react-native-google-signin/google-signin). Kata
 * sandi pengguna HANYA dimasukkan di pemilih akun / halaman Google —
 * tidak pernah lewat kode aplikasi ini, tidak pernah dikirim ke server
 * mana pun, dan TIDAK BISA dilihat oleh developer (termasuk arya).
 * Yang diterima aplikasi dari Google hanyalah profil dasar (nama,
 * email, foto) dari SDK. Profil disimpan lokal di HP (AsyncStorage)
 * saja.
 * =====================================================================
 *
 * KENAPA NATIVE (bukan browser redirect lagi):
 * Alur lama (expo-auth-session + expo-web-browser) memakai redirect
 * browser `id.my.zeitplan.app:/oauthredirect` dan
 * `id.my.zeitplan.app:/oauth2redirect`. Google MENOLAK keduanya dengan
 * "Error 400: invalid_request — Custom URI scheme is not enabled for
 * your Android client" (dites langsung ke Google, 2026-12-09) — skema
 * URI kustom tidak diizinkan untuk client Android. Alur native tidak
 * memakai redirect browser sama sekali, jadi tidak kena penolakan itu,
 * dan bekerja untuk SEMUA pengguna setelah consent screen berstatus
 * Production (lihat GOOGLE_SETUP.md).
 *
 * Expo Go: modul native Google Sign-In tidak ada di Expo Go —
 * `TurboModuleRegistry.getEnforcing('RNGoogleSignin')` melempar saat
 * require. Karena itu paket di-require MALAS di dalam fungsi di bawah,
 * dan bila tidak tersedia, login mengembalikan pesan jujur "hanya bisa
 * di APK hasil build" — aplikasi TIDAK BOLEH crash karenanya.
 */

import Constants from 'expo-constants';

export interface GoogleProfile {
  name: string;
  email: string;
  photoUri: string | null;
  googleId: string;
}

export interface GoogleConfig {
  webClientId: string;
  androidClientId: string;
  iosClientId: string;
  /** true bila semua client ID yang dibutuhkan sudah diisi di app.json */
  configured: boolean;
}

/**
 * Client ID dibaca dari `app.json` -> `expo.extra`. Nilainya kosong
 * sampai arya menyelesaikan langkah di GOOGLE_SETUP.md — sampai saat
 * itu tombol Google menampilkan pesan jujur bahwa setup belum selesai,
 * dan login Google TIDAK dipalsukan.
 */
export function getGoogleConfig(): GoogleConfig {
  const extra = (Constants.expoConfig?.extra ?? {}) as Record<string, unknown>;
  const webClientId = typeof extra.googleWebClientId === 'string' ? extra.googleWebClientId : '';
  const androidClientId =
    typeof extra.googleAndroidClientId === 'string' ? extra.googleAndroidClientId : '';
  const iosClientId = typeof extra.googleIosClientId === 'string' ? extra.googleIosClientId : '';
  return {
    webClientId,
    androidClientId,
    iosClientId,
    configured: webClientId.length > 0 && androidClientId.length > 0,
  };
}

/**
 * Tipe minimal dari @react-native-google-signin/google-signin yang
 * dipakai di sini — sengaja didefinisikan sendiri (bukan import type
 * dari paket) supaya file ini tidak bergantung pada tipe paket dan
 * require malas di bawah tetap aman.
 */
interface NativeGoogleSignin {
  configure: (opts: { webClientId?: string }) => void;
  hasPlayServices: (opts: {
    showPlayServicesUpdateDialog?: boolean;
  }) => Promise<boolean>;
  signIn: () => Promise<{
    type: string;
    data?: {
      user: {
        id: string;
        name: string | null;
        email: string;
        photo: string | null;
      };
    };
  }>;
  signOut: () => Promise<null>;
}

/** undefined = belum pernah dicoba; null = modul native tidak ada. */
let nativeModule: NativeGoogleSignin | null | undefined;
let configuredWebClientId = '';

/**
 * Muat modul native Google Sign-In secara malas. null bila tidak
 * tersedia (Expo Go) — pemanggil menampilkan pesan jujur, bukan crash.
 */
function loadNativeGoogleSignin(): NativeGoogleSignin | null {
  if (nativeModule !== undefined) return nativeModule;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('@react-native-google-signin/google-signin') as {
      GoogleSignin?: NativeGoogleSignin;
    };
    const gs = mod?.GoogleSignin ?? null;
    nativeModule = gs && typeof gs.signIn === 'function' ? gs : null;
  } catch {
    // Modul native tidak ada (Expo Go): getEnforcing melempar saat require.
    nativeModule = null;
  }
  return nativeModule;
}

/** true bila login Google native tersedia di build ini (APK, bukan Expo Go). */
export function isGoogleSigninAvailable(): boolean {
  return loadNativeGoogleSignin() !== null;
}

export type GoogleSignInResult =
  | { ok: true; profile: GoogleProfile }
  | {
      ok: false;
      error: string;
      /** true bila pengguna membatalkan (pemanggil diam saja, tanpa alert) */
      cancelled?: boolean;
      /** true bila modul native tidak ada (Expo Go) */
      nativeUnavailable?: boolean;
    };

/**
 * Masuk dengan Google lewat pemilih akun sistem. Kembalikan profil
 * bila berhasil; bila gagal, kembalikan pesan error yang bisa
 * ditampilkan apa adanya.
 */
export async function signInWithGoogleNative(): Promise<GoogleSignInResult> {
  const gs = loadNativeGoogleSignin();
  if (!gs) {
    return {
      ok: false,
      nativeUnavailable: true,
      error: 'Login Google hanya bisa di APK hasil build, bukan di Expo Go.',
    };
  }
  const config = getGoogleConfig();
  if (!config.configured) {
    return {
      ok: false,
      error: 'Login Google belum siap — Client ID masih kosong di app.json.',
    };
  }
  try {
    // Konfigurasi sekali (atau ulang bila Web Client ID berubah).
    if (configuredWebClientId !== config.webClientId) {
      gs.configure({ webClientId: config.webClientId });
      configuredWebClientId = config.webClientId;
    }
    const hasPlay = await gs.hasPlayServices({ showPlayServicesUpdateDialog: true });
    if (!hasPlay) {
      return { ok: false, error: 'Google Play Services tidak tersedia di HP ini.' };
    }
    const res = await gs.signIn();
    if (res.type !== 'success' || !res.data) {
      return { ok: false, cancelled: true, error: 'Login dibatalkan.' };
    }
    const u = res.data.user;
    if (!u.id || !u.name) {
      return { ok: false, error: 'Profil Google tidak lengkap.' };
    }
    return {
      ok: true,
      profile: {
        name: u.name,
        email: u.email ?? '',
        photoUri: u.photo ?? null,
        googleId: u.id,
      },
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    return {
      ok: false,
      error: msg ? `Login Google gagal: ${msg}` : 'Login Google gagal. Coba lagi.',
    };
  }
}

/**
 * Keluar dari akun Google (dipanggil saat logout dari Akun &
 * Sinkronisasi). Aman dipanggil kapan pun: bila modul native tidak ada
 * atau belum pernah masuk, fungsi ini diam saja — sesi lokal tetap
 * dihapus oleh pemanggil (store.logout).
 */
export async function signOutGoogle(): Promise<void> {
  const gs = loadNativeGoogleSignin();
  if (!gs) return;
  try {
    await gs.signOut();
  } catch {
    // Abaikan — sesi lokal tetap dihapus pemanggil.
  }
}
