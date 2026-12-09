/**
 * Codec tautan berbagi jadwal (snapshot, tanpa server) — revisi v2.1.3,
 * permintaan arya item 6.
 *
 * Cara kerjanya: seluruh isi jadwal (nama, pembuat, agenda, tugas)
 * dikemas jadi satu JSON ringkas, di-encode base64url, lalu ditempel
 * ke tautan `https://www.zeitplan.my.id/bagikan?d=<data>`. Siapa pun yang
 * membuka tautan itu mendapat SALINAN jadwal tersebut — tidak ada
 * server yang menyimpan apa pun, dan tidak ada sinkronisasi hidup:
 * perubahan pemilik setelah tautan dibuat TIDAK otomatis muncul di
 * salinan penerima. Penerima yang membuka tautan di HP dengan aplikasi
 * Zeitplan akan diarahkan lewat deep link `zeitplan://bagikan?d=...`
 * dan jadwalnya diimpor ke daftar "Jadwal yang dibagikan".
 *
 * Batas: tautan yang ter-encode lebih dari 8000 karakter DITOLAK
 * (encode mengembalikan null, decode mengembalikan null) — jadwal
 * yang sangat besar tidak bisa dibagikan lewat tautan; hapus sebagian
 * agenda/tugasnya dulu. Sekitar 8000 karakter base64url ≈ 6000 byte
 * JSON, cukup untuk puluhan agenda + tugas.
 *
 * Base64url + UTF-8 ditulis manual (tanpa dependensi baru) supaya
 * tidak bergantung pada global TextEncoder/Buffer yang belum tentu
 * ada di semua runtime.
 */
import { AGENDA_REMINDER_OPTIONS } from '../types';
import type { AgendaItem, SharedSchedule, Subtask, TaskItem } from '../types';
import { CATEGORIES, PRIORITIES } from './store';

export const SHARE_LINK_BASE = 'https://www.zeitplan.my.id/bagikan';
/** Batas panjang string ter-encode (lihat komentar di atas). */
export const SHARE_LINK_MAX_CHARS = 8000;
/** Batas jumlah item per jadwal di dalam tautan. */
const MAX_ITEMS = 200;
/** Batas jumlah sub-tugas per tugas di dalam tautan. */
const MAX_SUBTASKS = 50;

/** Hasil decode yang valid: data jadwal TANPA id (id dibuat ulang saat impor). */
export interface DecodedSharedSchedule {
  name: string;
  sharedBy: string;
  agenda: Omit<AgendaItem, 'id'>[];
  tasks: DecodedTask[];
}

/** Satu tugas hasil decode: id tugas & id sub-tugas dibuat ulang saat impor. */
export type DecodedTask = Omit<TaskItem, 'id' | 'createdAt' | 'checklist'> & {
  checklist: Omit<Subtask, 'id'>[];
};

const B64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** Encode string menjadi array byte UTF-8 (tulis manual). */
function utf8ToBytes(str: string): number[] {
  const bytes: number[] = [];
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code < 0x80) {
      bytes.push(code);
    } else if (code < 0x800) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < str.length) {
      // Surrogate pair (emoji dsb.) -> satu code point 4 byte.
      const next = str.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        const cp = 0x10000 + ((code - 0xd800) << 10) + (next - 0xdc00);
        bytes.push(
          0xf0 | (cp >> 18),
          0x80 | ((cp >> 12) & 0x3f),
          0x80 | ((cp >> 6) & 0x3f),
          0x80 | (cp & 0x3f),
        );
        i++;
      } else {
        bytes.push(0xef, 0xbf, 0xbd); // karakter pengganti
      }
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      bytes.push(0xef, 0xbf, 0xbd);
    } else {
      bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    }
  }
  return bytes;
}

/** Decode array byte UTF-8 menjadi string (tulis manual). */
function bytesToUtf8(bytes: number[]): string {
  let out = '';
  let i = 0;
  while (i < bytes.length) {
    const b0 = bytes[i++];
    if (b0 < 0x80) {
      out += String.fromCharCode(b0);
    } else if ((b0 & 0xe0) === 0xc0 && i < bytes.length) {
      const b1 = bytes[i++];
      out += String.fromCharCode(((b0 & 0x1f) << 6) | (b1 & 0x3f));
    } else if ((b0 & 0xf0) === 0xe0 && i + 1 < bytes.length) {
      const b1 = bytes[i++];
      const b2 = bytes[i++];
      out += String.fromCharCode(
        ((b0 & 0x0f) << 12) | ((b1 & 0x3f) << 6) | (b2 & 0x3f),
      );
    } else if ((b0 & 0xf8) === 0xf0 && i + 2 < bytes.length) {
      const b1 = bytes[i++];
      const b2 = bytes[i++];
      const b3 = bytes[i++];
      const cp =
        ((b0 & 0x07) << 18) | ((b1 & 0x3f) << 12) | ((b2 & 0x3f) << 6) | (b3 & 0x3f);
      const c = cp - 0x10000;
      out += String.fromCharCode(0xd800 + (c >> 10), 0xdc00 + (c & 0x3ff));
    } else {
      out += '�';
    }
  }
  return out;
}

function bytesToBase64(bytes: number[]): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const n = (b0 << 16) | (b1 << 8) | b2;
    out += B64_ALPHABET[(n >> 18) & 0x3f];
    out += B64_ALPHABET[(n >> 12) & 0x3f];
    out += i + 1 < bytes.length ? B64_ALPHABET[(n >> 6) & 0x3f] : '=';
    out += i + 2 < bytes.length ? B64_ALPHABET[n & 0x3f] : '=';
  }
  return out;
}

function base64ToBytes(b64: string): number[] | null {
  const clean = b64.replace(/[^A-Za-z0-9+/=]/g, '');
  if (clean.length % 4 !== 0) return null;
  const bytes: number[] = [];
  for (let i = 0; i < clean.length; i += 4) {
    const c0 = B64_ALPHABET.indexOf(clean[i]);
    const c1 = B64_ALPHABET.indexOf(clean[i + 1]);
    const c2 = clean[i + 2] === '=' ? 0 : B64_ALPHABET.indexOf(clean[i + 2]);
    const c3 = clean[i + 3] === '=' ? 0 : B64_ALPHABET.indexOf(clean[i + 3]);
    if (c0 < 0 || c1 < 0 || c2 < 0 || c3 < 0) return null;
    const n = (c0 << 18) | (c1 << 12) | (c2 << 6) | c3;
    bytes.push((n >> 16) & 0xff);
    if (clean[i + 2] !== '=') bytes.push((n >> 8) & 0xff);
    if (clean[i + 3] !== '=') bytes.push(n & 0xff);
  }
  return bytes;
}

/** String -> base64url (aman untuk ditempel di URL, tanpa padding). */
export function stringToBase64Url(str: string): string {
  return bytesToBase64(utf8ToBytes(str))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

/** base64url -> string; null bila tidak bisa di-decode. */
export function base64UrlToString(b64url: string): string | null {
  let b64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
  while (b64.length % 4 !== 0) b64 += '=';
  const bytes = base64ToBytes(b64);
  if (!bytes) return null;
  return bytesToUtf8(bytes);
}

/** Agenda -> bentuk ringkas untuk payload (buang id & foto). */
function stripAgenda(a: AgendaItem): Record<string, unknown> {
  const out: Record<string, unknown> = {
    title: a.title,
    category: a.category,
    day: a.day,
    start: a.start,
    end: a.end,
  };
  if (a.location) out.location = a.location;
  if (a.note) out.note = a.note;
  if (a.reminder) out.reminder = a.reminder;
  if (a.date) out.date = a.date;
  return out;
}

/** Tugas -> bentuk ringkas untuk payload (buang id & createdAt). */
function stripTask(t: TaskItem): Record<string, unknown> {
  return {
    title: t.title,
    project: t.project,
    category: t.category,
    deadline: t.deadline,
    time: t.time,
    priority: t.priority,
    done: t.done,
    checklist: t.checklist.map((c) => ({ label: c.label, done: c.done })),
  };
}

/**
 * Buat tautan berbagi untuk satu jadwal bersama. Mengembalikan null
 * bila jadwal terlalu besar untuk tautan (lihat batas di atas) atau
 * namanya kosong — pemanggil menampilkan penjelasan jujur.
 */
export function encodeSharedSchedule(s: SharedSchedule): string | null {
  const name = s.name.trim();
  const by = s.ownerName.trim();
  if (!name || !by) return null;
  const payload = {
    v: 1,
    name,
    by,
    agenda: s.agenda.map(stripAgenda),
    tasks: s.tasks.map(stripTask),
  };
  const encoded = stringToBase64Url(JSON.stringify(payload));
  if (encoded.length > SHARE_LINK_MAX_CHARS) return null;
  return `${SHARE_LINK_BASE}?d=${encoded}`;
}

/** Deep link pembuka aplikasi untuk tautan berbagi yang sama. */
export function shareDeepLink(link: string): string {
  const match = link.match(/[?&]d=([^&#]+)/);
  const encoded = match ? match[1] : link;
  return `zeitplan://bagikan?d=${encoded}`;
}

// ---------- Validasi decode ----------

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function validHhmm(v: unknown): v is string {
  if (typeof v !== 'string') return false;
  const m = /^(\d{2}):(\d{2})$/.exec(v);
  if (!m) return false;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h >= 0 && h <= 23 && min >= 0 && min <= 59;
}

function validDateKey(v: unknown): v is string {
  if (typeof v !== 'string') return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const [y, m, d] = v.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

const VALID_REMINDERS = new Set<string>(AGENDA_REMINDER_OPTIONS.map((o) => o.value));

function cleanString(v: unknown, max: number): string | null {
  if (typeof v !== 'string') return null;
  const t = v.trim();
  if (t.length === 0 || t.length > max) return null;
  return t;
}

/** Bersihkan satu agenda dari payload; null bila cacat (item dibuang). */
function cleanAgenda(raw: unknown): Omit<AgendaItem, 'id'> | null {
  if (!isRecord(raw)) return null;
  const title = cleanString(raw.title, 200);
  if (!title) return null;
  if (!CATEGORIES.includes(raw.category as never)) return null;
  if (typeof raw.day !== 'number' || !Number.isInteger(raw.day) || raw.day < 0 || raw.day > 6) {
    return null;
  }
  if (!validHhmm(raw.start) || !validHhmm(raw.end)) return null;
  const out: Omit<AgendaItem, 'id'> = {
    title,
    category: raw.category as AgendaItem['category'],
    day: raw.day,
    start: raw.start,
    end: raw.end,
  };
  const location = typeof raw.location === 'string' ? raw.location.trim() : '';
  if (location) out.location = location.slice(0, 200);
  const note = typeof raw.note === 'string' ? raw.note.trim() : '';
  if (note) out.note = note.slice(0, 500);
  if (typeof raw.reminder === 'string' && VALID_REMINDERS.has(raw.reminder)) {
    out.reminder = raw.reminder as AgendaItem['reminder'];
  }
  if (validDateKey(raw.date)) out.date = raw.date;
  return out;
}

/** Bersihkan satu tugas dari payload; null bila cacat (item dibuang). */
function cleanTask(raw: unknown): DecodedTask | null {
  if (!isRecord(raw)) return null;
  const title = cleanString(raw.title, 200);
  if (!title) return null;
  if (!CATEGORIES.includes(raw.category as never)) return null;
  if (!validDateKey(raw.deadline) || !validHhmm(raw.time)) return null;
  if (!PRIORITIES.includes(raw.priority as never)) return null;
  const project =
    typeof raw.project === 'string' && raw.project.trim()
      ? raw.project.trim().slice(0, 100)
      : 'Umum';
  const checklist: { label: string; done: boolean }[] = [];
  if (Array.isArray(raw.checklist)) {
    for (const c of raw.checklist.slice(0, MAX_SUBTASKS)) {
      if (!isRecord(c)) continue;
      const label = cleanString(c.label, 200);
      if (!label) continue;
      checklist.push({ label, done: c.done === true });
    }
  }
  return {
    title,
    project,
    category: raw.category as TaskItem['category'],
    deadline: raw.deadline,
    time: raw.time,
    priority: raw.priority as TaskItem['priority'],
    done: raw.done === true,
    checklist,
  };
}

function validatePayload(obj: unknown): DecodedSharedSchedule | null {
  if (!isRecord(obj)) return null;
  if (obj.v !== 1) return null;
  const name = cleanString(obj.name, 100);
  const by = cleanString(obj.by, 100);
  if (!name || !by) return null;
  if (!Array.isArray(obj.agenda) || !Array.isArray(obj.tasks)) return null;
  if (obj.agenda.length > MAX_ITEMS || obj.tasks.length > MAX_ITEMS) return null;
  const agenda: Omit<AgendaItem, 'id'>[] = [];
  for (const raw of obj.agenda) {
    const cleaned = cleanAgenda(raw);
    if (cleaned) agenda.push(cleaned);
  }
  const tasks: DecodedTask[] = [];
  for (const raw of obj.tasks) {
    const cleaned = cleanTask(raw);
    if (cleaned) tasks.push(cleaned);
  }
  return { name, sharedBy: by, agenda, tasks };
}

/**
 * Decode tautan berbagi (tautan web lengkap, deep link, atau hanya
 * parameter `d`-nya). Mengembalikan null bila tautan tidak valid —
 * pemanggil menampilkan "Link jadwal tidak valid." dan TIDAK mengimpor
 * apa pun. Item yang cacat di dalam payload yang valid dibuang satu
 * per satu, bukan menggagalkan seluruh jadwal.
 */
export function decodeSharedLink(input: string): DecodedSharedSchedule | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const match = trimmed.match(/[?&]d=([^&#]+)/);
  const encoded = match ? match[1] : trimmed;
  if (!encoded || encoded.length > SHARE_LINK_MAX_CHARS) return null;
  if (!/^[A-Za-z0-9\-_]+$/.test(encoded)) return null;
  let json: string | null = null;
  try {
    json = base64UrlToString(encoded);
  } catch {
    return null;
  }
  if (!json) return null;
  let obj: unknown;
  try {
    obj = JSON.parse(json);
  } catch {
    return null;
  }
  return validatePayload(obj);
}
