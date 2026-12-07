import { addDaysKey, parseKey, todayKey, todayWeekday } from './dates';
import type { AgendaItem } from '../types';

/**
 * Agenda yang berlaku pada tanggal tertentu: agenda yang memang
 * bertanggal itu, ATAU agenda berulang mingguan yang harinya sama
 * dengan hari tanggal itu.
 *
 * PENTING (bug 2026-12-08): dua tempat memakai filter yang salah —
 * Beranda memakai `a.day === weekday` tanpa memeriksa `a.date`
 * (agenda bertanggal minggu depan yang harinya sama ikut tampil hari
 * ini), sedangkan daftar mingguan Jadwal memakai `!a.date` (agenda
 * bertanggal TIDAK PERNAH tampil di daftar mingguan, hanya lewat
 * titik kalender & pop-up detail tanggal). Semua tempat harus memakai
 * helper ini supaya agenda bertanggal tampil tepat di tanggalnya.
 */
export function agendasOnDate(agenda: AgendaItem[], dateKey: string): AgendaItem[] {
  const d = parseKey(dateKey);
  const day = (d.getDay() + 6) % 7; // Senin=0
  return agenda.filter((a) => a.date === dateKey || (!a.date && a.day === day));
}

/** Agenda hari ini (dipakai Beranda). */
export function agendasToday(agenda: AgendaItem[]): AgendaItem[] {
  return agendasOnDate(agenda, todayKey());
}

/**
 * Agenda pada hari (Senin=0 ... Minggu=6) di MINGGU INI (dipakai daftar
 * mingguan di layar Jadwal).
 */
export function agendasOnWeekdayThisWeek(agenda: AgendaItem[], weekday: number): AgendaItem[] {
  const monday = addDaysKey(todayKey(), -todayWeekday());
  return agendasOnDate(agenda, addDaysKey(monday, weekday));
}
