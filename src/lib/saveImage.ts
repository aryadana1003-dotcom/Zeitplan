/**
 * Helper bersama untuk menyimpan / membagikan gambar ke galeri.
 *
 * Dipakai di tiga tempat (revisi v2.1.2 — sebelumnya tiap layar punya
 * salinan logika sendiri, dan kegagalan simpan hanya menampilkan
 * "Coba lagi" tanpa jejak penyebabnya):
 * - gambar streak (StreakStatsModal)
 * - QRIS Traktir (AboutScreen)
 * - tabel mingguan PNG (ScheduleScreen)
 *
 * Alur simpan: minta izin galeri -> simpan (saveToLibraryAsync).
 * Bila gagal, pemanggil menampilkan pesan error ASLI (bukan hanya
 * "Coba lagi") supaya penyebabnya terlacak, dan menawarkan "Bagikan"
 * sebagai jalan keluar — lewat lembar berbagi, gambar tetap bisa
 * disimpan pengguna ke galeri secara manual.
 *
 * PENTING (revisi v2.1.3 — akar masalah simpan gagal di APK 2.1.2):
 * di expo-media-library v18 (SDK 58), `saveToLibraryAsync` dari entri
 * utama ('expo-media-library') adalah stub yang MELEMPAR error
 * "deprecated — import the legacy API from expo-media-library/legacy".
 * Karena itu file ini mengimpor dari 'expo-media-library/legacy',
 * yang memanggil modul native yang sama seperti SDK lama dan
 * `saveToLibraryAsync`-nya benar-benar menyimpan ke galeri.
 */
import * as MediaLibrary from 'expo-media-library/legacy';
import * as Sharing from 'expo-sharing';

export type SaveImageResult =
  | { ok: true }
  | {
      ok: false;
      /** 'permission' = izin galeri tidak diberikan; 'error' = simpan gagal */
      reason: 'permission' | 'unavailable' | 'error';
      /** Pesan error asli (dipangkas), bila ada. */
      error?: string;
    };

/** Pesan error asli yang dipangkas supaya muat di alert. */
export function errorMessage(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  const clean = msg.trim();
  if (!clean) return 'Kesalahan tidak diketahui.';
  return clean.length > 140 ? `${clean.slice(0, 137)}…` : clean;
}

/**
 * Apakah error ini menandakan modul native tidak ada di build ini?
 * Bila modul native penangkap gambar tidak tersedia, penangkapan
 * melempar error yang menyebut modul native. Pesan untuk kasus ini
 * harus generik (tanpa menyebut lingkungan pengembangan apa pun).
 */
export function isNativeModuleMissingError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err ?? '')).toLowerCase();
  return msg.includes('native module') || msg.includes('cannot find native');
}

/**
 * Simpan URI gambar (file hasil view-shot / ImageManipulator) ke galeri.
 * Meminta izin dulu; bila izin ditolak, kembalikan reason 'permission'
 * (pemanggil menampilkan penjelasan izin, bukan "gagal").
 */
export async function saveImageToGallery(uri: string): Promise<SaveImageResult> {
  try {
    const perm = await MediaLibrary.requestPermissionsAsync();
    if (perm.status !== 'granted') {
      return { ok: false, reason: 'permission' };
    }
  } catch (err) {
    return { ok: false, reason: 'unavailable', error: errorMessage(err) };
  }
  try {
    await MediaLibrary.saveToLibraryAsync(uri);
    return { ok: true };
  } catch (err) {
    return { ok: false, reason: 'error', error: errorMessage(err) };
  }
}

/**
 * Bagikan gambar lewat lembar berbagi sistem (dipakai sebagai aksi utama
 * maupun sebagai jalan keluar bila simpan ke galeri gagal).
 */
export async function shareImage(
  uri: string,
  dialogTitle: string,
): Promise<{ ok: boolean; error?: string }> {
  try {
    if (!(await Sharing.isAvailableAsync())) {
      return { ok: false, error: 'Berbagi tidak tersedia di HP ini.' };
    }
    await Sharing.shareAsync(uri, { dialogTitle, mimeType: 'image/png' });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
}
