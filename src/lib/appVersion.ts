/**
 * Versi aplikasi yang sedang berjalan — SATU sumber kebenaran.
 *
 * Sebelum v2.1.2, teks versi di-hardcode "1.0.0" di beberapa tempat
 * (hero Tentang, "Versi terpasang", alert periksa pembaruan), sehingga
 * layar Tentang selalu menampilkan 1.0.0 walau APK yang terpasang sudah
 * 2.0.0. Sekarang versi dibaca dari `app.json` (expoConfig.version),
 * dengan fallback ke nomor versi native bila perlu.
 */
import Constants from 'expo-constants';

/** Versi dari app.json, mis. "2.1.2". '' bila tidak bisa dibaca. */
export function getAppVersion(): string {
  const fromConfig = Constants.expoConfig?.version;
  if (typeof fromConfig === 'string' && fromConfig.length > 0) return fromConfig;
  try {
    // expo-application di-require malas: meng-import-nya di atas file
    // memanggil native module `ExpoApplication` saat modul dimuat, dan
    // di lingkungan tanpa modul native, modul itu tidak selalu ada (crash startup). Di sini
    // require hanya jalan bila versi dari expoConfig tidak ada.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Application = require('expo-application') as {
      nativeApplicationVersion?: string;
    };
    if (Application.nativeApplicationVersion) return Application.nativeApplicationVersion;
  } catch {
    // Modul native tidak ada — abaikan, pakai string kosong.
  }
  return '';
}

/**
 * Bandingkan dua nomor versi ("2.1.2" vs "2.0.0"): -1 bila a < b,
 * 0 bila sama, 1 bila a > b. Dipakai pemeriksaan pembaruan.
 */
export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d < 0 ? -1 : 1;
  }
  return 0;
}
