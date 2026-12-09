import { File, Paths } from 'expo-file-system';
import { CATEGORY_COLORS } from '../types';
import type { ZeitplanState } from '../types';
import {
  dayNameLong,
  formatDateShort,
  timeToMinutes,
  todayKey,
  todayWeekday,
} from './dates';

/**
 * Data widget layar beranda Android.
 *
 * Alur: aplikasi menulis JSON ini ke `widget.json` (lihat
 * `refreshWidgetData`), lalu provider widget native Android
 * (`ZeitplanWidgetProvider`, dipasang lewat config plugin
 * `plugins/with-zeitplan-widget`) membaca file yang sama dan mengisi
 * RemoteViews widget.
 *
 * CATATAN: memakai `expo-file-system` (~58.0.16, dependensi langsung di
 * package.json, SDK 58) untuk menulis file JSON-nya.
 */

/** Nama file JSON yang dibaca provider widget Android. */
export const WIDGET_FILE_NAME = 'widget.json';

export interface WidgetItem {
  /** Judul agenda / tugas */
  title: string;
  /** Jam tampil, mis. "09:00" atau "31 Okt 09:00" untuk tugas besok */
  time: string;
  /** Warna kategori (hex), dipakai sebagai garis warna di widget */
  color: string;
}

export interface WidgetData {
  /** Tanggal hari ini, mis. "30 Okt" */
  dateLabel: string;
  /** Nama hari ini, mis. "Kamis" */
  dayLabel: string;
  /** Jumlah acara hari ini (agenda + tugas yang deadline-nya hari ini) */
  totalCount: number;
  /** Maks. 3 agenda/tugas terdekat */
  items: WidgetItem[];
}

interface Candidate {
  /** "YYYY-MM-DD" untuk sorting */
  dateKey: string;
  minutes: number;
  item: WidgetItem;
}

/**
 * Hitung data widget dari state — dipakai juga untuk pratinjau di dalam
 * aplikasi (WidgetScreen) supaya tampilannya sama dengan widget asli.
 *
 * Aturan "terdekat":
 * - Agenda hari ini yang belum selesai (jam selesai >= jam sekarang),
 *   termasuk agenda berulang mingguan maupun agenda bertanggal hari ini.
 * - Tugas yang belum selesai dengan deadline hari ini atau sesudahnya.
 * - Diurutkan berdasarkan tanggal lalu jam; diambil 3 pertama.
 */
export function getWidgetPreview(state: ZeitplanState): WidgetData {
  const today = todayKey();
  const weekday = todayWeekday();
  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  const candidates: Candidate[] = [];

  // Agenda hari ini: bertanggal hari ini, atau berulang di hari ini.
  const agendaToday = state.agenda.filter(
    (a) => a.date === today || (!a.date && a.day === weekday),
  );
  for (const a of agendaToday) {
    // "Belum lewat" = jam selesainya belum lewat, jadi agenda yang sedang
    // berjalan tetap tampil.
    if (timeToMinutes(a.end) < nowMinutes) continue;
    candidates.push({
      dateKey: today,
      minutes: timeToMinutes(a.start),
      item: { title: a.title, time: a.start, color: CATEGORY_COLORS[a.category] },
    });
  }

  // Tugas belum selesai, deadline hari ini atau sesudahnya.
  for (const t of state.tasks) {
    if (t.done || t.deadline < today) continue;
    const timeLabel =
      t.deadline === today ? t.time : `${formatDateShort(t.deadline)} ${t.time}`;
    candidates.push({
      dateKey: t.deadline,
      minutes: timeToMinutes(t.time),
      item: { title: t.title, time: timeLabel, color: CATEGORY_COLORS[t.category] },
    });
  }

  candidates.sort((a, b) =>
    a.dateKey === b.dateKey ? a.minutes - b.minutes : a.dateKey < b.dateKey ? -1 : 1,
  );

  const tasksDueToday = state.tasks.filter((t) => !t.done && t.deadline === today).length;

  return {
    dateLabel: formatDateShort(today),
    dayLabel: dayNameLong(weekday),
    totalCount: agendaToday.length + tasksDueToday,
    items: candidates.slice(0, 3).map((c) => c.item),
  };
}

/**
 * Tulis data widget terbaru ke `widget.json` di document directory
 * (expo-file-system v18: `Paths.document`) supaya provider widget
 * Android bisa membacanya.
 *
 * Dipanggil OTOMATIS dari Shell (App.tsx) setiap kali agenda/tugas
 * berubah (debounce 800ms) — tidak ada lagi tombol manual.
 * Widget sendiri me-refresh tampilannya paling cepat tiap 30 menit
 * (updatePeriodMillis).
 */
export async function refreshWidgetData(state: ZeitplanState): Promise<void> {
  const data = getWidgetPreview(state);
  const file = new File(Paths.document, WIDGET_FILE_NAME);
  // expo-file-system v18 (SDK 58): API baru memakai File.write().
  // writeAsStringAsync dari "expo-file-system" adalah stub deprecated
  // yang MELEMPAR error saat runtime — itu sebabnya widget.json tidak
  // pernah tertulis dan widget asli tidak pernah mendapat data.
  await file.write(JSON.stringify(data));
}
