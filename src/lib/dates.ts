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
  const [y, m, day] = key.split('-').map(Number);
  const d = new Date(y, m - 1, day + days);
  return toKey(d);
}

export function parseKey(key: string): Date {
  const [y, m, day] = key.split('-').map(Number);
  return new Date(y, m - 1, day);
}

/** "Senin, 8 Desember 2026" */
export function formatDateLong(key: string): string {
  const d = parseKey(key);
  return `${DAYS_ID[d.getDay()]}, ${d.getDate()} ${MONTHS_ID[d.getMonth()]} ${d.getFullYear()}`;
}

/** "8 Des" */
export function formatDateShort(key: string): string {
  const d = parseKey(key);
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
