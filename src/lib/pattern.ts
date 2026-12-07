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
