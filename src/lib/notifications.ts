/**
 * Notifikasi terjadwal NYATA (expo-notifications) — revisi v2.1.2.
 *
 * Sebelum revisi ini, "pengingat" hanya berupa daftar di dalam aplikasi
 * (layar Hari Ini); tidak ada notifikasi sistem yang pernah dijadwalkan.
 * Sekarang pengingat dijadwalkan sungguhan ke sistem HP:
 * - Agenda: H-1 pukul 19:00 DAN 1 jam sebelum agenda dimulai.
 * - Tugas: H-1 pukul 19:00 DAN 1 jam sebelum deadline.
 * - Pembaruan aplikasi: notifikasi langsung saat "Periksa pembaruan"
 *   menemukan versi lebih baru (dan toggle updateNotifications menyala).
 *
 * Penjadwalan ulang (batalkan yang lama, jadwalkan dari data saat ini)
 * dipanggil dari Shell (App.tsx) setiap kali agenda/tugas berubah
 * (debounce) dan saat aplikasi dibuka — jadi jadwal selalu mengikuti
 * data terbaru. Waktu yang sudah lewat TIDAK PERNAH dijadwalkan.
 *
 * `expo-notifications` di-require MALAS (lihat komentar di bawah):
 * meng-import-nya di atas file membuat aplikasi crash saat startup di
 * Expo Go ("Cannot find native module 'ExpoApplication'"). Bila modul
 * native tidak ada, semua fungsi di sini diam saja — aplikasi tidak
 * boleh crash karenanya.
 */
import { Platform } from 'react-native';
import type { AgendaItem, TaskItem } from '../types';

export type NotifPermission = 'granted' | 'denied' | 'unavailable';

/** Tipe minimal dari expo-notifications yang dipakai di sini. */
interface NotificationsModule {
  getPermissionsAsync: () => Promise<{ status: string }>;
  requestPermissionsAsync: () => Promise<{ status: string }>;
  setNotificationHandler: (handler: {
    handleNotification: () => Promise<{
      shouldShowAlert: boolean;
      shouldPlaySound: boolean;
      shouldSetBadge: boolean;
      shouldShowBanner: boolean;
      shouldShowList: boolean;
    }>;
  } | null) => void;
  setNotificationChannelAsync: (
    channelId: string,
    channel: { name: string; importance: number; vibrationPattern?: number[]; lightColor?: string },
  ) => Promise<unknown>;
  scheduleNotificationAsync: (request: {
    content: { title: string; body: string; data?: Record<string, string> };
    trigger: { type: string; date: Date } | null;
  }) => Promise<string>;
  cancelAllScheduledNotificationsAsync: () => Promise<void>;
}

/** undefined = belum pernah dicoba; null = modul native tidak ada. */
let modCache: NotificationsModule | null | undefined;

function loadNotifications(): NotificationsModule | null {
  if (modCache !== undefined) return modCache;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('expo-notifications') as NotificationsModule;
    modCache =
      mod && typeof mod.scheduleNotificationAsync === 'function' ? mod : null;
  } catch {
    modCache = null;
  }
  return modCache;
}

export async function requestNotificationPermission(): Promise<NotifPermission> {
  const N = loadNotifications();
  if (!N) return 'unavailable';
  try {
    const res = await N.requestPermissionsAsync();
    return res.status === 'granted' ? 'granted' : 'denied';
  } catch {
    return 'unavailable';
  }
}

/**
 * Pasang handler + channel Android sekali saat startup (App.tsx).
 * Aman dipanggil berulang; bila modul tidak ada, diam saja.
 */
let setupDone = false;
export function setupNotifications(): void {
  if (setupDone) return;
  setupDone = true;
  const N = loadNotifications();
  if (!N) return;
  try {
    N.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });
  } catch {
    // Abaikan — notifikasi tetap bisa dijadwalkan.
  }
  if (Platform.OS === 'android') {
    N.setNotificationChannelAsync('default', {
      name: 'Pengingat Zeitplan',
      importance: 4,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#1951fc',
    }).catch(() => undefined);
  }
}

/** "YYYY-MM-DD" + "HH:MM" -> Date lokal; null bila tidak valid. */
function occurrenceDate(dateKey: string, hhmm: string): Date | null {
  const [y, m, d] = dateKey.split('-').map(Number);
  const [hh, mm] = hhmm.split(':').map(Number);
  if (!y || !m || !d || Number.isNaN(hh) || Number.isNaN(mm)) return null;
  return new Date(y, m - 1, d, hh, mm, 0, 0);
}

/**
 * Kemunculan berikutnya dari agenda berulang mingguan (hari Senin=0):
 * hari itu minggu ini bila jam mulainya belum lewat, kalau tidak minggu
 * depan. Dipakai supaya agenda berulang dijadwalkan untuk kemunculan
 * terdekat, bukan tanggal yang sudah lewat.
 */
function nextWeeklyOccurrence(day: number, start: string): Date | null {
  const [hh, mm] = start.split(':').map(Number);
  if (Number.isNaN(hh) || Number.isNaN(mm)) return null;
  for (let offset = 0; offset < 8; offset++) {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    d.setHours(hh, mm, 0, 0);
    if ((d.getDay() + 6) % 7 !== day) continue;
    if (d.getTime() > Date.now()) return d;
  }
  return null;
}

/**
 * Jadwalkan ulang SEMUA pengingat agenda & tugas dari data saat ini:
 * batalkan jadwal lama, lalu jadwalkan yang baru. Diam saja bila izin
 * belum diberikan atau modul tidak ada. Waktu yang sudah lewat tidak
 * dijadwalkan.
 */
export async function rescheduleAllNotifications(
  agenda: AgendaItem[],
  tasks: TaskItem[],
): Promise<void> {
  const N = loadNotifications();
  if (!N) return;
  try {
    const perm = await N.getPermissionsAsync();
    if (perm.status !== 'granted') return;
    await N.cancelAllScheduledNotificationsAsync();
    const now = Date.now();
    const schedule = async (date: Date, title: string, body: string) => {
      if (date.getTime() <= now) return;
      try {
        await N.scheduleNotificationAsync({
          content: { title, body },
          trigger: { type: 'date', date },
        });
      } catch {
        // Satu jadwal gagal — lanjutkan yang lain.
      }
    };
    for (const a of agenda) {
      const startDate = a.date
        ? occurrenceDate(a.date, a.start)
        : nextWeeklyOccurrence(a.day, a.start);
      if (!startDate) continue;
      // H-1 pukul 19:00
      const hMinus1 = new Date(startDate);
      hMinus1.setDate(hMinus1.getDate() - 1);
      hMinus1.setHours(19, 0, 0, 0);
      await schedule(hMinus1, 'Pengingat agenda', `"${a.title}" besok pukul ${a.start}.`);
      // 1 jam sebelum mulai
      await schedule(
        new Date(startDate.getTime() - 60 * 60 * 1000),
        'Pengingat agenda',
        `"${a.title}" dimulai 1 jam lagi (${a.start}).`,
      );
    }
    for (const t of tasks) {
      if (t.done) continue;
      const deadline = occurrenceDate(t.deadline, t.time);
      if (!deadline) continue;
      // H-1 pukul 19:00
      const hMinus1 = new Date(deadline);
      hMinus1.setDate(hMinus1.getDate() - 1);
      hMinus1.setHours(19, 0, 0, 0);
      await schedule(hMinus1, 'Pengingat tugas', `Besok deadline "${t.title}" (${t.time}).`);
      // 1 jam sebelum deadline
      await schedule(
        new Date(deadline.getTime() - 60 * 60 * 1000),
        'Pengingat tugas',
        `Deadline "${t.title}" 1 jam lagi (${t.time}).`,
      );
    }
  } catch {
    // Penjadwalan gagal — aplikasi tetap jalan tanpa notifikasi.
  }
}

/**
 * Notifikasi pembaruan aplikasi (langsung, bukan terjadwal). Dipanggil
 * dari "Periksa pembaruan" di Tentang bila ada versi lebih baru dan
 * toggle notifikasi pembaruan menyala. Diam saja bila izin belum ada.
 */
export async function notifyUpdateAvailable(latestVersion: string): Promise<void> {
  const N = loadNotifications();
  if (!N) return;
  try {
    const perm = await N.getPermissionsAsync();
    if (perm.status !== 'granted') return;
    await N.scheduleNotificationAsync({
      content: {
        title: 'Pembaruan Zeitplan tersedia',
        body: `Zeitplan v${latestVersion} sudah tersedia. Buka Tentang Zeitplan untuk memperbarui.`,
        data: { kind: 'update', version: latestVersion },
      },
      trigger: null,
    });
  } catch {
    // Abaikan.
  }
}
