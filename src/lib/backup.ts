/**
 * Cadangan manual (backup file) — revisi v2.1.3, pilihan arya 2026-12-09.
 *
 * Zeitplan TIDAK punya server, jadi TIDAK ADA sinkronisasi otomatis
 * antar-perangkat. Cara pindah perangkat yang dipilih arya: file
 * cadangan manual. Alurnya:
 * 1) Di HP LAMA: Penyimpanan & Data -> "Buat file cadangan" -> file
 *    JSON berisi SELURUH data akun ini dibagikan lewat lembar berbagi
 *    (simpan ke Google Drive / kirim ke diri sendiri lewat WhatsApp /
 *    email / simpan ke Files).
 * 2) Di HP BARU: instal Zeitplan, login dengan AKUN YANG SAMA, lalu
 *    Penyimpanan & Data -> "Pulihkan dari file cadangan" -> pilih file
 *    cadangan tadi. Data akun itu muncul di HP baru.
 *
 * Isi file cadangan: { app, formatVersion, exportedAt, account, state }.
 * `state` adalah SELURUH ZeitplanState akun yang sedang aktif (jadwal,
 * tugas, catatan, streak, pengaturan) — termasuk jadwal bersama dan
 * jadwal yang dibagikan bila ada. Foto TIDAK ikut: foto profil dan foto
 * di dalam catatan adalah file di HP lama, jadi tidak bisa dipindah
 * lewat JSON ini. Saat pemulihan, URI foto di catatan DIBUANG (teksnya
 * tetap) supaya tidak ada gambar rusak di HP baru.
 *
 * File cadangan adalah snapshot: perubahan SETELAH file dibuat tidak
 * ikut. Buat file cadangan baru setiap kali mau pindah perangkat.
 * Siapa pun yang memegang file ini bisa membaca data di dalamnya,
 * jadi simpan di tempat yang aman dan jangan dibagikan ke orang lain.
 */
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { AccountInfo, AgendaItem, NoteItem, TaskItem, ZeitplanState } from '../types';
import { errorMessage } from './saveImage';

export const BACKUP_FORMAT_VERSION = 1;

export interface BackupFile {
  app: 'Zeitplan';
  formatVersion: number;
  exportedAt: string;
  account: { mode: string; name: string; email: string | null };
  state: ZeitplanState;
}

/** Nama file cadangan: zeitplan-cadangan-2026-12-09_1712.json */
function backupFileName(now: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `zeitplan-cadangan-${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}_${p(now.getHours())}${p(now.getMinutes())}.json`;
}

/**
 * Tulis file cadangan dari state akun yang sedang aktif, lalu kembalikan
 * URI file-nya (di cache — pengguna menyimpan/mengirimnya lewat lembar
 * berbagi). Mengembalikan null + pesan bila gagal.
 */
export async function buildBackupFile(
  state: ZeitplanState,
  account: AccountInfo | null,
): Promise<{ ok: true; uri: string; fileName: string } | { ok: false; error: string }> {
  try {
    const fileName = backupFileName(new Date());
    const payload: BackupFile = {
      app: 'Zeitplan',
      formatVersion: BACKUP_FORMAT_VERSION,
      exportedAt: new Date().toISOString(),
      account: {
        mode: account?.mode ?? 'guest',
        name: account?.name ?? state.userName,
        email: account?.email ?? null,
      },
      state,
    };
    const file = new File(Paths.cache, fileName);
    // expo-file-system v18 (SDK 58): API baru memakai File.write().
    // writeAsStringAsync dari "expo-file-system" adalah stub deprecated
    // yang MELEMPAR error saat runtime — jangan dipakai.
    await file.write(JSON.stringify(payload));
    return { ok: true, uri: file.uri, fileName };
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
}

/** Bagikan file cadangan lewat lembar berbagi sistem. */
export async function shareBackupFile(
  uri: string,
): Promise<{ ok: boolean; error?: string }> {
  try {
    if (!(await Sharing.isAvailableAsync())) {
      return { ok: false, error: 'Berbagi tidak tersedia di HP ini.' };
    }
    await Sharing.shareAsync(uri, {
      dialogTitle: 'Bagikan file cadangan Zeitplan',
      mimeType: 'application/json',
    });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
}

type BackupParseResult =
  | {
      ok: true;
      state: ZeitplanState;
      accountName: string;
      exportedAt: string | null;
      photosStripped: boolean;
    }
  | { ok: false; error: string };

/** Validasi ringan satu agenda; item cacat dibuang saat pemulihan. */
function isValidAgenda(a: unknown): a is AgendaItem {
  if (!a || typeof a !== 'object') return false;
  const x = a as Partial<AgendaItem>;
  return (
    typeof x.id === 'string' &&
    typeof x.title === 'string' &&
    x.title.trim() !== '' &&
    typeof x.day === 'number' &&
    x.day >= 0 &&
    x.day <= 6 &&
    typeof x.start === 'string' &&
    typeof x.end === 'string'
  );
}

function isValidTask(t: unknown): t is TaskItem {
  if (!t || typeof t !== 'object') return false;
  const x = t as Partial<TaskItem>;
  return (
    typeof x.id === 'string' &&
    typeof x.title === 'string' &&
    x.title.trim() !== '' &&
    typeof x.deadline === 'string' &&
    typeof x.time === 'string'
  );
}

function isValidNote(n: unknown): n is NoteItem {
  if (!n || typeof n !== 'object') return false;
  const x = n as Partial<NoteItem>;
  return typeof x.id === 'string' && typeof x.title === 'string';
}

/**
 * Baca + validasi isi file cadangan (teks JSON). Mengembalikan state yang
 * sudah dibersihkan (item cacat dibuang, URI foto di catatan dibuang
 * karena file fotonya tidak ikut pindah perangkat) atau pesan error
 * yang bisa ditampilkan ke pengguna. Dipakai tombol "Pulihkan dari
 * file cadangan" (tahap berikutnya — butuh pemilih file + fungsi
 * pengganti state di store).
 */
export function parseBackupFile(jsonText: string): BackupParseResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return { ok: false, error: 'File ini bukan file cadangan Zeitplan yang valid (JSON tidak bisa dibaca).' };
  }
  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'File ini bukan file cadangan Zeitplan yang valid.' };
  }
  const p = parsed as Partial<BackupFile>;
  if (p.app !== 'Zeitplan' || p.formatVersion !== BACKUP_FORMAT_VERSION) {
    return { ok: false, error: 'File ini bukan file cadangan Zeitplan versi 1. Mungkin file dari aplikasi lain atau versi yang berbeda.' };
  }
  const s = p.state as Partial<ZeitplanState> | undefined;
  if (!s || !Array.isArray(s.agenda) || !Array.isArray(s.tasks) || !Array.isArray(s.notes)) {
    return { ok: false, error: 'Isi file cadangan tidak lengkap (jadwal/tugas/catatan tidak ditemukan).' };
  }
  const agenda = s.agenda.filter(isValidAgenda).slice(0, 500);
  const tasks = s.tasks.filter(isValidTask).slice(0, 500).map((t) => ({
    // Revisi v2.1.6 (perbaikan crash): normalisasi field teks supaya
    // file cadangan yang tidak lengkap tidak mematikan aplikasi saat
    // pencarian memanggil toLowerCase() pada field undefined.
    ...t,
    project: typeof t.project === 'string' ? t.project : 'Umum',
    checklist: Array.isArray(t.checklist) ? t.checklist : [],
  }));
  // Foto catatan dibuang: file fotonya ada di HP lama, tidak ikut
  // pindah. Blok gambar di catatan juga dibuang, blok teks dipertahankan.
  let photosStripped = false;
  const notes = (s.notes as unknown[]).filter(isValidNote).slice(0, 500).map((n) => {
    const hadPhotos = (n.photos && n.photos.length > 0) || (n.blocks ?? []).some((b) => b.type === 'image');
    if (hadPhotos) photosStripped = true;
    return {
      ...n,
      // Normalisasi field teks (revisi v2.1.6, alasan sama seperti tugas).
      body: typeof n.body === 'string' ? n.body : '',
      topic: typeof n.topic === 'string' ? n.topic : 'Umum',
      photos: undefined,
      blocks: (n.blocks ?? [])
        .filter((b) => b.type === 'text')
        .map((b) => ({ ...b })),
    };
  });
  const state: ZeitplanState = {
    // Field tambahan (mis. jadwal bersama / yang dibagikan) ikut
    // dipulihkan bila ada di file — disebar DULU supaya field yang
    // dibersihkan di bawah tidak tertimpa data mentah.
    ...(s as Record<string, unknown>),
    userName: typeof s.userName === 'string' && s.userName.trim() !== '' ? s.userName : 'Pengguna',
    agenda,
    tasks,
    notes,
    completedDates: Array.isArray(s.completedDates) ? s.completedDates.filter((d) => typeof d === 'string') : [],
    seededAt: typeof s.seededAt === 'string' ? s.seededAt : null,
    lockPatternHash: typeof s.lockPatternHash === 'string' ? s.lockPatternHash : null,
    lockSecurityQuestionId: typeof s.lockSecurityQuestionId === 'string' ? s.lockSecurityQuestionId : null,
    lockSecurityAnswerHash: typeof s.lockSecurityAnswerHash === 'string' ? s.lockSecurityAnswerHash : null,
    showStreakOnHome: s.showStreakOnHome,
  };
  // Pastikan field jadwal berbagi (bila ada) berbentuk array; bila
  // bukan array, buang supaya tidak merusak state.
  const withSharing = state as ZeitplanState & Record<string, unknown>;
  for (const key of ['sharedSchedules', 'importedSchedules']) {
    if (key in withSharing && !Array.isArray(withSharing[key])) {
      delete withSharing[key];
    }
  }
  return {
    ok: true,
    state,
    accountName: typeof p.account?.name === 'string' ? p.account.name : '',
    exportedAt: typeof p.exportedAt === 'string' ? p.exportedAt : null,
    photosStripped,
  };
}
