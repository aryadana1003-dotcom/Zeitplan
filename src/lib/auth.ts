/**
 * Login Google untuk Zeitplan.
 *
 * =====================================================================
 * PRIVASI — BACA DULU:
 * Alur login ini memakai halaman login RESMI Google di browser sistem
 * (expo-auth-session + expo-web-browser). Kata sandi pengguna HANYA
 * dimasukkan di halaman Google — tidak pernah lewat kode aplikasi ini,
 * tidak pernah dikirim ke server mana pun, dan TIDAK BISA dilihat oleh
 * developer (termasuk arya). Yang diterima aplikasi dari Google hanyalah
 * token akses dan profil dasar (nama, email, foto) lewat endpoint
 * userinfo resmi Google. Token tidak dikirim ke mana pun; profil
 * disimpan lokal di HP (AsyncStorage) saja.
 * =====================================================================
 */

import Constants from 'expo-constants';
import * as WebBrowser from 'expo-web-browser';
import type * as GoogleType from 'expo-auth-session/providers/google';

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
 * Hook login Google. Mengembalikan:
 * - `configured`: apakah client ID sudah diisi
 * - `promptAsync`: buka halaman login resmi Google
 * - `handleResponse`: panggil saat `response` berubah; bila sukses,
 *   kembalikan profil Google, bila gagal kembalikan pesan error.
 *
 * PENTING: hook ini HANYA boleh dipanggil bila `getGoogleConfig()`
 * mengembalikan `configured: true`. `Google.useAuthRequest` dari
 * expo-auth-session melempar error saat komponen di-render bila
 * `androidClientId` kosong — jadi LoginScreen hanya me-mount komponen
 * yang memakai hook ini setelah memeriksa konfigurasi. Bila client ID
 * belum diisi, layar login tetap tampil dan tombol Google menampilkan
 * pesan setup belum selesai, tanpa crash.
 */
export function useGoogleAuth() {
  const config = getGoogleConfig();
  // Provider Google di-require MALAS di sini, bukan di-import di atas.
  // `expo-auth-session/providers/google` meng-import `expo-application`
  // di baris pertamanya, dan `expo-application` memanggil native module
  // `ExpoApplication` saat modulnya dimuat. Di Expo Go modul native itu
  // tidak selalu ada — memuatnya di startup membuat seluruh aplikasi
  // crash ("Cannot find native module 'ExpoApplication'") sebelum layar
  // login sempat tampil. Hook ini hanya dipanggil bila client ID sudah
  // terisi (lihat LoginScreen), jadi require di bawah hanya berjalan
  // saat login Google benar-benar dipakai, di build yang memang punya
  // modul native-nya.
  const Google = require('expo-auth-session/providers/google') as typeof GoogleType;
  const [request, response, promptAsync] = Google.useAuthRequest({
    webClientId: config.webClientId || undefined,
    androidClientId: config.androidClientId || undefined,
    iosClientId: config.iosClientId || undefined,
    scopes: ['openid', 'profile', 'email'],
  });

  const handleResponse = async (): Promise<
    { ok: true; profile: GoogleProfile } | { ok: false; error: string }
  > => {
    if (!response) return { ok: false, error: 'Belum ada respons dari Google.' };
    if (response.type === 'cancel') {
      return { ok: false, error: 'Login dibatalkan.' };
    }
    if (response.type === 'error') {
      return { ok: false, error: 'Login Google gagal. Coba lagi.' };
    }
    if (response.type !== 'success') {
      return { ok: false, error: 'Login Google tidak berhasil.' };
    }
    // Token hanya dipakai untuk memanggil endpoint userinfo resmi Google.
    // Token tidak disimpan dan tidak dikirim ke server lain mana pun.
    const token = response.authentication?.accessToken;
    if (!token) {
      return { ok: false, error: 'Google tidak mengembalikan token akses.' };
    }
    try {
      const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        return { ok: false, error: 'Gagal mengambil profil dari Google.' };
      }
      const data = (await res.json()) as {
        sub?: string;
        name?: string;
        email?: string;
        picture?: string;
      };
      if (!data.sub || !data.name) {
        return { ok: false, error: 'Profil Google tidak lengkap.' };
      }
      return {
        ok: true,
        profile: {
          name: data.name,
          email: data.email ?? '',
          photoUri: data.picture ?? null,
          googleId: data.sub,
        },
      };
    } catch {
      return { ok: false, error: 'Tidak ada koneksi saat mengambil profil Google.' };
    }
  };

  return { config, request, response, promptAsync, handleResponse };
}

/** Panggil sekali di root agar sesi browser auth bisa kembali ke aplikasi. */
export function completeAuthSession(): void {
  WebBrowser.maybeCompleteAuthSession();
}
