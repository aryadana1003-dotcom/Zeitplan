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
 * Warna teks di atas tombol kategori yang TERPILIH (latar = warna
 * kategori). Kuning Pribadi (#FFC531) terlalu terang untuk teks putih,
 * jadi memakai teks navy; kategori lain tetap teks putih.
 */
export function categoryOnColor(category: Category): string {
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
   * Bila terisi ("YYYY-MM-DD"), catatan ada di Sampah sejak tanggal itu.
   * Sampah dibersihkan otomatis setelah 30 hari.
   */
  deletedAt?: string | null;
}

export interface ZeitplanState {
  userName: string;
  agenda: AgendaItem[];
  tasks: TaskItem[];
  notes: NoteItem[];
  /** Daftar tanggal "YYYY-MM-DD" di mana >= 1 tugas selesai */
  completedDates: string[];
  seededAt: string | null;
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
