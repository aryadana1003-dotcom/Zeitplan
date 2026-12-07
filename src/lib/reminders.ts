import { parseKey, todayKey } from './dates';
import type { TaskItem } from '../types';

export interface Reminder {
  taskId: string;
  taskTitle: string;
  label: string;
  /** Kapan pengingat berbunyi, "YYYY-MM-DD HH:MM" */
  whenKey: string;
  whenLabel: string;
}

/**
 * Pengingat lokal v1 (ditampilkan di aplikasi):
 * - H-1 pukul 19:00
 * - 1 jam sebelum deadline
 *
 * Aturan jujur: ini daftar pengingat di dalam aplikasi. Notifikasi
 * sistem HP (expo-notifications) menyusul di v1.1.
 */
export function remindersForTask(task: TaskItem): Reminder[] {
  if (task.done) return [];
  const out: Reminder[] = [];
  const [y, m, d] = task.deadline.split('-').map(Number);
  const [hh, mm] = task.time.split(':').map(Number);

  // H-1 pukul 19:00
  const hMinus1 = new Date(y, m - 1, d - 1, 19, 0);
  const hMinus1Key = `${hMinus1.getFullYear()}-${String(hMinus1.getMonth() + 1).padStart(2, '0')}-${String(hMinus1.getDate()).padStart(2, '0')} 19:00`;
  out.push({
    taskId: task.id,
    taskTitle: task.title,
    label: 'H-1 pukul 19:00',
    whenKey: hMinus1Key,
    whenLabel: `Besok deadline — diingatkan H-1 pukul 19:00`,
  });

  // 1 jam sebelum deadline
  const oneHourBefore = new Date(y, m - 1, d, hh - 1, mm);
  const obKey = `${task.deadline} ${String(oneHourBefore.getHours()).padStart(2, '0')}:${String(oneHourBefore.getMinutes()).padStart(2, '0')}`;
  out.push({
    taskId: task.id,
    taskTitle: task.title,
    label: '1 jam sebelum',
    whenKey: obKey,
    whenLabel: `1 jam sebelum deadline (${task.time})`,
  });
  return out;
}

/** Semua pengingat tugas yang belum selesai, diurutkan berdasarkan waktu.
 *  Pengingat yang waktunya sudah lewat (mis. tugas deadline hari ini:
 *  H-1 kemarin 19:00) TIDAK ditampilkan lagi (bug 2026-12-08: sebelumnya
 *  semua pengingat tampil walau sudah lewat, jadi daftarnya menyesatkan). */
export function allReminders(tasks: TaskItem[]): Reminder[] {
  const today = todayKey();
  const now = new Date();
  const nowKey = `${today} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  return tasks
    .filter((t) => !t.done && t.deadline >= today)
    .flatMap(remindersForTask)
    .filter((r) => r.whenKey >= nowKey)
    .sort((a, b) => (a.whenKey < b.whenKey ? -1 : 1));
}

/** Apakah deadline tugas ini sudah lewat hari ini? */
export function isTaskDueToday(task: TaskItem): boolean {
  return task.deadline === todayKey();
}

export function deadlineLabel(task: TaskItem): string {
  const diffDays = Math.round(
    (parseKey(task.deadline).getTime() - parseKey(todayKey()).getTime()) /
      (1000 * 60 * 60 * 24),
  );
  if (diffDays < 0) return `Terlambat ${-diffDays} hari`;
  if (diffDays === 0) return 'Hari ini';
  if (diffDays === 1) return 'Besok';
  return `${diffDays} hari lagi`;
}
