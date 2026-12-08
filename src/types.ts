export type Priority = 'tinggi' | 'sedang' | 'rendah';

export type Category =
  | 'Kerja'
  | 'Freelance'
  | 'Belajar'
  | 'Pribadi'
  | 'Keluarga'
  | 'Komunitas'
  | 'Olahraga'
  | 'Liburan';

export const CATEGORY_COLORS: Record<Category, string> = {
  Kerja: '#2668E8',
  Freelance: '#7C3AED',
  Belajar: '#059669',
  Pribadi: '#FFC531',
  Keluarga: '#EF4444',
  Komunitas: '#0EA5E9',
  Olahraga: '#EA580C',
  Liburan: '#DB2777',
};

/**
 * Varian warna kategori yang LEBIH TERANG, dipakai sebagai warna TEKS
 * di mode gelap. Warna aslinya (mis. Kerja #2668E8) terlalu gelap di
 * atas permukaan navy (#1B46C4) sehingga teks kategori tidak terbaca.
 */
export const CATEGORY_COLORS_DARK: Record<Category, string> = {
  Kerja: '#7AA5F8',
  Freelance: '#B79CFF',
  Belajar: '#34D399',
  Pribadi: '#FFD666',
  Keluarga: '#F87171',
  Komunitas: '#38BDF8',
  Olahraga: '#FB923C',
  Liburan: '#F472B6',
};

/**
 * Warna kategori untuk elemen berwarna (dot chip, garis kiri kartu
 * agenda, latar tombol kategori terpilih). Di mode gelap memakai
 * varian terang (CATEGORY_COLORS_DARK) — warna dasar (mis. Kerja
 * #2668E8, Belajar #059669) terlalu gelap di atas permukaan navy
 * sehingga nyaris tidak kelihatan (laporan arya 2026-12-08).
 */
export function categoryColor(category: Category, isDark: boolean): string {
  return isDark ? CATEGORY_COLORS_DARK[category] : CATEGORY_COLORS[category];
}

/**
 * Warna teks di atas tombol kategori yang TERPILIH (latar = warna
 * kategori). Kuning Pribadi (#FFC531) terlalu terang untuk teks putih,
 * jadi memakai teks navy; kategori lain tetap teks putih.
 * Di mode gelap, latar tombol memakai varian terang, jadi teksnya
 * selalu navy supaya terbaca.
 */
export function categoryOnColor(category: Category, isDark = false): string {
  if (isDark) return '#03195b';
  return category === 'Pribadi' ? '#03195b' : '#FFFFFF';
}

export interface AgendaItem {
  id: string;
  title: string;
  category: Category;
  /** 0 = Senin, 1 = Selasa, ... 6 = Minggu */
  day: number;
  start: string; // "HH:MM"
  end: string; // "HH:MM"
  location?: string;
  /**
   * Tanggal spesifik "YYYY-MM-DD" bila agenda dibuat dari kalender
   * (menekan tanggal). Bila kosong, agenda berulang tiap minggu
   * di hari `day`.
   */
  date?: string;
  /**
   * Foto agenda (URI lokal dari galeri, dipilih saat menambah agenda).
   * TIDAK LAGI dipakai sejak revisi 2026-12-07: foto tidak ditampilkan
   * di mana pun di layar Jadwal. Field dipertahankan supaya data lama
   * yang sudah tersimpan tidak rusak; nilai baru tidak pernah ditulis.
   */
  photoUri?: string;
}

export interface Subtask {
  id: string;
  label: string;
  done: boolean;
}

export interface TaskItem {
  id: string;
  title: string;
  project: string;
  category: Category;
  /** Tanggal deadline "YYYY-MM-DD" */
  deadline: string;
  /** Jam deadline "HH:MM" */
  time: string;
  priority: Priority;
  done: boolean;
  checklist: Subtask[];
  createdAt: string;
  /**
   * Tanggal lokal "YYYY-MM-DD" saat tugas ini dicentang selesai.
   * Dipakai untuk menghitung ulang riwayat streak (completedDates)
   * saat centang dibatalkan atau tugas selesai dihapus. Tugas yang
   * sudah selesai sebelum field ini ada (revisi 2026-12-08) tidak
   * punya completedAt — itu disengaja, lihat aturan aman di
   * toggleTask/deleteTask di store.tsx.
   */
  completedAt?: string;
}

export interface NoteItem {
  id: string;
  title: string;
  body: string;
  topic: string;
  updatedAt: string;
  /** URI foto-foto yang dilampirkan ke catatan (dari galeri). */
  photos?: string[];
  /** true bila catatan dikunci dengan pola */
  locked?: boolean;
  /**
   * true bila catatan di-pin dari bar multi-pilih: catatan terpin
   * tampil PALING ATAS di daftar utama (revisi 2026-12-08).
   */
  pinned?: boolean;
  /**
   * Bila terisi ("YYYY-MM-DD"), catatan ada di Sampah sejak tanggal itu.
   * Sampah dibersihkan otomatis setelah 30 hari.
   */
  deletedAt?: string | null;
  /**
   * Isi catatan sebagai urutan BLOK (revisi 2026-12-08): teks dan gambar
   * menyatu dalam satu urutan sehingga gambar bisa dipindah posisinya
   * dengan drag & drop di editor. Catatan lama tanpa `blocks` tetap
   * jalan — `noteBlocks()` menurunkannya dari `body` + `photos`.
   */
  blocks?: NoteBlock[];
}

/** Satu blok isi catatan: paragraf teks atau satu gambar. */
export type NoteBlock =
  | { id: string; type: 'text'; text: string }
  | { id: string; type: 'image'; uri: string };

/** ID unik untuk blok catatan (lebih pendek dari uid() store). */
export function noteBlockId(): string {
  return `b-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Urutan blok sebuah catatan. Bila catatan sudah punya `blocks`, pakai
 * itu; bila belum (catatan lama), migrasikan otomatis: seluruh `body`
 * jadi satu blok teks, lalu tiap foto di `photos` jadi blok gambar di
 * akhir. Tidak pernah mengubah data tersimpan — hanya turunan tampilan.
 */
export function noteBlocks(note: NoteItem): NoteBlock[] {
  if (note.blocks && note.blocks.length > 0) return note.blocks;
  const blocks: NoteBlock[] = [];
  if (note.body.trim() !== '') {
    blocks.push({ id: noteBlockId(), type: 'text', text: note.body });
  }
  (note.photos ?? []).forEach((uri) => {
    blocks.push({ id: noteBlockId(), type: 'image', uri });
  });
  if (blocks.length === 0) {
    blocks.push({ id: noteBlockId(), type: 'text', text: '' });
  }
  return blocks;
}

/** Gabungan teks semua blok teks (dipakai pencarian & cuplikan). */
export function blocksToBody(blocks: NoteBlock[]): string {
  return blocks
    .filter((b): b is Extract<NoteBlock, { type: 'text' }> => b.type === 'text')
    .map((b) => b.text)
    .filter((t) => t.trim() !== '')
    .join('\n\n');
}

/** URI semua blok gambar (dipakai thumbnail & field `photos`). */
export function blocksToPhotos(blocks: NoteBlock[]): string[] {
  return blocks
    .filter((b): b is Extract<NoteBlock, { type: 'image' }> => b.type === 'image')
    .map((b) => b.uri);
}

export interface ZeitplanState {
  userName: string;
  agenda: AgendaItem[];
  tasks: TaskItem[];
  notes: NoteItem[];
  /**
   * Hash pola kunci TUNGGAL untuk semua catatan terkunci (revisi
   * 2026-12-08, rombakan layar Catatan). Satu pola berlaku untuk
   * semua catatan yang dikunci — tidak lagi satu pola per catatan.
   * null bila pengguna belum pernah membuat pola kunci.
   * Field lama `AccountInfo.patternHash` dipertahankan sebagai sumber
   * migrasi: saat pertama kali dibuka setelah update ini, isinya
   * diadopsi ke sini (lihat store.tsx) supaya catatan yang sudah
   * terkunci tetap terkunci dengan pola yang sama.
   */
  lockPatternHash?: string | null;
  /**
   * Pertanyaan keamanan pemulihan pola (revisi 2026-12-08): ID
   * pertanyaan yang dipilih user saat membuat pola + hash jawabannya
   * (jawaban dinormalisasi lowercase + trim, lalu di-hash — tidak
   * pernah disimpan mentah). null bila belum diatur (mis. user lama
   * yang membuat pola sebelum fitur ini ada).
   */
  lockSecurityQuestionId?: string | null;
  lockSecurityAnswerHash?: string | null;
  /** Daftar tanggal "YYYY-MM-DD" di mana >= 1 tugas selesai */
  completedDates: string[];
  seededAt: string | null;
  /**
   * false = kartu streak disembunyikan dari layar Hari Ini (diatur lewat
   * toggle "Streak di Beranda" di pop-up statistik streak). undefined
   * dianggap true (perilaku lama).
   */
  showStreakOnHome?: boolean;
}

/**
 * Info akun yang tersimpan lokal (AsyncStorage, kunci `@zeitplan/account`).
 * Tidak ada server: data akun hanya ada di HP ini.
 */
export interface AccountInfo {
  /** 'google' = login Google, 'guest' = masuk tanpa akun */
  mode: 'guest' | 'google';
  /** Nama tampilan (dari Google, atau nama yang diisi tamu) */
  name: string;
  /** Email Google; null untuk tamu */
  email: string | null;
  /** Foto profil: URL foto Google, atau URI file lokal dari galeri */
  photoUri: string | null;
  /** ID pengguna Google (sub); null untuk tamu */
  googleId: string | null;
  /** ISO timestamp perubahan username terakhir; null bila belum pernah */
  usernameChangedAt: string | null;
  /** Hash pola kunci catatan (FNV-1a + salt); null bila belum dibuat */
  patternHash: string | null;
  /** true bila permintaan izin notifikasi sudah pernah ditampilkan */
  notifPrompted: boolean;
  /** true bila user mengizinkan notifikasi */
  notifGranted: boolean;
  /** true bila user mau diingatkan saat ada pembaruan aplikasi */
  updateNotifications: boolean;
  /** true bila tombol "Jadwal bersama" diuji/ditampilkan di layar Jadwal */
  sharedScheduleEnabled: boolean;
}
