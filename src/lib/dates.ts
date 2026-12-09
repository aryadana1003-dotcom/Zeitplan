const DAYS_ID = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
];

const DAYS_SHORT_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

const MONTHS_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export function pad(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

/** "YYYY-MM-DD" dari Date lokal */
export function toKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayKey(): string {
  return toKey(new Date());
}

export function addDaysKey(key: string, days: number): string {
  // Pakai parseKey supaya timestamp ISO juga ditangani (revisi v2.1.6).
  const d = parseKey(key);
  d.setDate(d.getDate() + days);
  return toKey(d);
}

export function parseKey(key: string): Date {
  // Revisi v2.1.6 (perbaikan crash): terima juga timestamp ISO
  // ("2026-12-09T10:00:00.000Z") dengan mengambil bagian tanggalnya
  // saja. Tanpa ini, "09T10:00:00.000Z" jadi NaN, Date-nya Invalid,
  // dan formatDateShort crash di MONTHS_ID[NaN].slice() — itulah yang
  // mematikan aplikasi saat membuka layar Catatan setelah memulihkan
  // file cadangan berisi updatedAt berformat ISO.
  const datePart = key.split('T')[0];
  const [y, m, day] = datePart.split('-').map(Number);
  return new Date(y, m - 1, day);
}

/** "Senin, 8 Desember 2026" — aman: tanggal tidak valid mengembalikan key aslinya. */
export function formatDateLong(key: string): string {
  const d = parseKey(key);
  if (Number.isNaN(d.getMonth())) return key;
  return `${DAYS_ID[d.getDay()]}, ${d.getDate()} ${MONTHS_ID[d.getMonth()]} ${d.getFullYear()}`;
}

/** "8 Des" — aman: tanggal tidak valid mengembalikan string kosong. */
export function formatDateShort(key: string): string {
  const d = parseKey(key);
  if (Number.isNaN(d.getMonth())) return '';
  return `${d.getDate()} ${MONTHS_ID[d.getMonth()].slice(0, 3)}`;
}

export function dayNameShort(dayIndex: number): string {
  // dayIndex: 0 = Senin ... 6 = Minggu
  return DAYS_SHORT_ID[(dayIndex + 1) % 7];
}

export function dayNameLong(dayIndex: number): string {
  return DAYS_ID[(dayIndex + 1) % 7];
}

/** Nomor hari ini dalam skema Senin=0 ... Minggu=6 */
export function todayWeekday(): number {
  return (new Date().getDay() + 6) % 7;
}

export function isToday(key: string): boolean {
  return key === todayKey();
}

export function isOverdue(key: string, done: boolean): boolean {
  return !done && key < todayKey();
}

/** "HH:MM" -> menit sejak 00:00, untuk sorting agenda */
export function timeToMinutes(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + (m || 0);
}
