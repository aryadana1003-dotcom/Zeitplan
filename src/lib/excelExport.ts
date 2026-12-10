/**
 * Ekspor tabel jadwal ke file Excel (.xlsx) — revisi v2.1.7.
 *
 * Memakai SheetJS (`xlsx` 0.18.5, Apache-2.0) untuk membangun workbook
 * dari baris tabel. SheetJS menulis workbook sebagai string base64
 * (tidak memakai `fs` Node — aman di React Native), lalu file ditulis
 * lewat `File.write()` (API baru expo-file-system SDK 58, dengan
 * encoding base64) dan dibagikan lewat lembar berbagi sistem
 * (expo-sharing). Pengguna bisa menyimpan ke Files / Drive / WhatsApp
 * dari lembar berbagi itu.
 *
 * Dipakai oleh SEMUA tabel jadwal: tabel mingguan (ScheduleScreen),
 * tabel jadwal bersama (SharedScheduleTable), dan halaman web /bagikan
 * memakai SheetJS lewat CDN (bukan file ini).
 */
import * as XLSX from 'xlsx';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { errorMessage } from './saveImage';

/** Satu baris tabel jadwal — kolomnya sama dengan yang tampil di tabel. */
export interface ExcelScheduleRow {
  /** Label tanggal, mis. "9 Des" atau "Sen (mingguan)". */
  date: string;
  /** Jam, mis. "07:30–10:00" atau "10:00". */
  time: string;
  /** Judul agenda / tugas. */
  title: string;
  /** Lokasi agenda; kosong untuk tugas. */
  location: string;
  /** Pesan agenda; kosong untuk tugas. */
  message: string;
  /** Prioritas tugas ("Tinggi"/"Sedang"/"Rendah"); "-" untuk agenda. */
  priority: string;
  /** Status: "Terjadwal" / "Selesai" / "Belum" / "Terlewat". */
  status: string;
}

/** Header kolom Excel — urutannya sama dengan kolom di tabel. */
const HEADERS = ['Tanggal', 'Waktu', 'Agenda / Tugas', 'Lokasi', 'Pesan', 'Prioritas', 'Status'] as const;

/** Lebar kolom (karakter) supaya isi tidak terpotong saat dibuka. */
const COL_WIDTHS = [
  { wch: 16 }, // Tanggal
  { wch: 14 }, // Waktu
  { wch: 34 }, // Agenda / Tugas
  { wch: 20 }, // Lokasi
  { wch: 36 }, // Pesan
  { wch: 12 }, // Prioritas
  { wch: 12 }, // Status
];

/** Bersihkan judul supaya aman dipakai sebagai nama file. */
export function sanitizeExcelFileName(name: string): string {
  const clean = name
    .replace(/[\\/:*?"<>|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return clean.length > 0 ? clean : 'Jadwal';
}

/**
 * Bangun workbook .xlsx dari baris tabel dan bagikan lewat lembar
 * berbagi sistem. Mengembalikan `{ ok: true }` bila lembar berbagi
 * berhasil dibuka; kegagalan (mis. berbagi tidak tersedia di perangkat)
 * dikembalikan sebagai `{ ok: false, error }` — tidak melempar.
 */
export async function exportScheduleToExcel(
  rows: ExcelScheduleRow[],
  fileBaseName: string,
): Promise<{ ok: boolean; error?: string }> {
  try {
    const sheetRows = rows.map((r) => ({
      Tanggal: r.date,
      Waktu: r.time,
      'Agenda / Tugas': r.title,
      Lokasi: r.location,
      Pesan: r.message,
      Prioritas: r.priority,
      Status: r.status,
    }));
    const ws = XLSX.utils.json_to_sheet(sheetRows, { header: [...HEADERS] });
    ws['!cols'] = COL_WIDTHS;
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Jadwal');
    const base64 = XLSX.write(wb, { type: 'base64', bookType: 'xlsx' });

    const fileName = `${sanitizeExcelFileName(fileBaseName)}.xlsx`;
    const file = new File(Paths.cache, fileName);
    // File.write() menerima base64 lewat options.encoding (SDK 58).
    await file.write(base64, { encoding: 'base64' });

    if (!(await Sharing.isAvailableAsync())) {
      return { ok: false, error: 'Berbagi tidak tersedia di perangkat ini.' };
    }
    await Sharing.shareAsync(file.uri, {
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      dialogTitle: `Bagikan ${fileName}`,
      UTI: 'org.openxmlformats.spreadsheetml.sheet',
    });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: errorMessage(err) };
  }
}
