/**
 * Pola kunci catatan (3x3).
 *
 * Pola TIDAK PERNAH disimpan mentah. Yang disimpan hanya hash FNV-1a
 * dari urutan titik + salt, di AsyncStorage lewat store. Hash satu arah:
 * pola asli tidak bisa dipulihkan dari hash-nya.
 */

const SALT = 'zeitplan-pattern-v1';

function fnv1a(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

/** Hash urutan titik pola, mis. [0, 1, 4, 8]. */
export function hashPattern(dots: number[]): string {
  return fnv1a(`${SALT}:${dots.join('-')}`);
}

/** Cek apakah pola yang dimasukkan cocok dengan hash yang tersimpan. */
export function verifyPattern(dots: number[], storedHash: string | null): boolean {
  if (!storedHash) return false;
  return hashPattern(dots) === storedHash;
}

/** Pola minimal 4 titik agar cukup aman. */
export function isValidPattern(dots: number[]): boolean {
  if (dots.length < 4) return false;
  return new Set(dots).size === dots.length;
}

/**
 * Pertanyaan keamanan pemulihan pola (revisi 2026-12-08). Dipilih SATU
 * oleh user saat pertama kali membuat pola; dipakai di halaman "Ambil
 * kata sandi" bila user lupa pola. Pertanyaannya pertanyaan dasar.
 */
export interface SecurityQuestion {
  id: string;
  text: string;
}

export const SECURITY_QUESTIONS: SecurityQuestion[] = [
  { id: 'q1', text: 'Makanan kesukaanmu?' },
  { id: 'q2', text: 'Siapa nama hewan peliharaan pertamamu?' },
  { id: 'q3', text: 'Di kota mana kamu lahir?' },
  { id: 'q4', text: 'Siapa nama sahabat masa kecilmu?' },
  { id: 'q5', text: 'Apa film favoritmu?' },
];

export function getSecurityQuestion(id: string | null | undefined): SecurityQuestion | null {
  if (!id) return null;
  return SECURITY_QUESTIONS.find((q) => q.id === id) ?? null;
}

const ANSWER_SALT = 'zeitplan-answer-v1';

/**
 * Hash jawaban pertanyaan keamanan. Jawaban dinormalisasi dulu
 * (trim + lowercase) supaya "Nasi Goreng", "nasi goreng", dan
 * " nasi goreng " dianggap sama. Jawaban mentah TIDAK PERNAH disimpan.
 */
export function hashSecurityAnswer(answer: string): string {
  const normalized = answer.trim().toLowerCase();
  return fnv1a(`${ANSWER_SALT}:${normalized}`);
}

/** Cek apakah jawaban yang dimasukkan cocok dengan hash yang tersimpan. */
export function verifySecurityAnswer(answer: string, storedHash: string | null): boolean {
  if (!storedHash) return false;
  return hashSecurityAnswer(answer) === storedHash;
}
