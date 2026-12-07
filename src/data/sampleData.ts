import { addDaysKey, todayKey } from '../lib/dates';
import type { AgendaItem, NoteItem, TaskItem, ZeitplanState } from '../types';

const today = todayKey();

function uid(prefix: string, n: number): string {
  return `${prefix}-${n}`;
}

export function buildSampleState(): ZeitplanState {
  const agenda: AgendaItem[] = [
    { id: uid('ag', 1), title: 'Rapat Proyek', category: 'Kerja', day: 0, start: '09:00', end: '10:30', location: 'Kantor' },
    { id: uid('ag', 2), title: 'Belajar Bahasa Inggris', category: 'Belajar', day: 0, start: '19:00', end: '20:00' },
    { id: uid('ag', 3), title: 'Kerja Freelance — Desain', category: 'Freelance', day: 1, start: '13:00', end: '16:00' },
    { id: uid('ag', 4), title: 'Kelas Online', category: 'Belajar', day: 2, start: '10:00', end: '11:30' },
    { id: uid('ag', 5), title: 'Olahraga Pagi', category: 'Pribadi', day: 3, start: '06:30', end: '07:30' },
    { id: uid('ag', 6), title: 'Makan Malam Keluarga', category: 'Keluarga', day: 4, start: '19:00', end: '20:30', location: 'Rumah' },
    { id: uid('ag', 7), title: 'Kumpul Komunitas', category: 'Komunitas', day: 5, start: '15:00', end: '17:00' },
    { id: uid('ag', 8), title: 'Ibadah & Refleksi', category: 'Pribadi', day: 6, start: '08:00', end: '09:00' },
  ];

  const tasks: TaskItem[] = [
    {
      id: uid('t', 1), title: 'Proposal klien', project: 'Freelance', category: 'Freelance',
      deadline: addDaysKey(today, 1), time: '23:59', priority: 'tinggi', done: false,
      checklist: [
        { id: 't1-c1', label: 'Rangkum kebutuhan klien', done: true },
        { id: 't1-c2', label: 'Buat draf penawaran harga', done: false },
        { id: 't1-c3', label: 'Kirim lewat email', done: false },
      ],
      createdAt: today,
    },
    {
      id: uid('t', 2), title: 'Belajar bahasa — 30 menit', project: 'Belajar', category: 'Belajar',
      deadline: addDaysKey(today, 1), time: '19:00', priority: 'sedang', done: false,
      checklist: [
        { id: 't2-c1', label: 'Hafal 10 kata baru', done: false },
        { id: 't2-c2', label: 'Latihan percakapan', done: false },
      ],
      createdAt: today,
    },
    {
      id: uid('t', 3), title: 'Siapkan materi presentasi', project: 'Kerja', category: 'Kerja',
      deadline: addDaysKey(today, 2), time: '09:00', priority: 'tinggi', done: false,
      checklist: [
        { id: 't3-c1', label: 'Kumpulkan data', done: true },
        { id: 't3-c2', label: 'Buat slide', done: false },
      ],
      createdAt: today,
    },
    {
      id: uid('t', 4), title: 'Belanja mingguan', project: 'Rumah', category: 'Keluarga',
      deadline: today, time: '17:00', priority: 'rendah', done: false,
      checklist: [
        { id: 't4-c1', label: 'Sayur & buah', done: false },
        { id: 't4-c2', label: 'Bahan dapur', done: false },
      ],
      createdAt: today,
    },
    {
      id: uid('t', 5), title: 'Olahraga pagi', project: 'Sehat', category: 'Pribadi',
      deadline: today, time: '06:30', priority: 'sedang', done: true,
      checklist: [{ id: 't5-c1', label: 'Lari 3 km', done: true }],
      createdAt: today,
    },
    {
      id: uid('t', 6), title: 'Tulis ide konten minggu ini', project: 'Komunitas', category: 'Komunitas',
      deadline: addDaysKey(today, 3), time: '20:00', priority: 'rendah', done: false,
      checklist: [],
      createdAt: today,
    },
  ];

  const notes: NoteItem[] = [
    {
      id: uid('n', 1), title: 'Ide proyek Zeitplan', topic: 'Proyek',
      body: 'v1: lokal dulu (jadwal, tugas, catatan, streak).\nv2: login Google + berbagi jadwal ke maks. 50 orang.\nDistribusi: APK lewat MediaFire / GitHub Releases.',
      updatedAt: today,
    },
    {
      id: uid('n', 2), title: 'Catatan belajar bahasa', topic: 'Belajar',
      body: 'Kata baru minggu ini:\n- schedule = jadwal\n- deadline = batas waktu\n- streak = rentetan hari',
      updatedAt: today,
    },
    {
      id: uid('n', 3), title: 'Daftar belanja', topic: 'Keluarga',
      body: '- Beras 5 kg\n- Telur 1 rak\n- Sayur bayam & wortel\n- Kopi',
      updatedAt: today,
    },
    {
      id: uid('n', 4), title: 'Ide konten komunitas', topic: 'Komunitas',
      body: '1. Cara atur jadwal mingguan\n2. Tips jaga streak belajar\n3. Template catatan proyek',
      updatedAt: today,
    },
  ];

  // Contoh streak 12 hari: 12 hari terakhir (termasuk hari ini) ada tugas selesai.
  const completedDates: string[] = [];
  for (let i = 11; i >= 0; i--) {
    completedDates.push(addDaysKey(today, -i));
  }

  return {
    userName: 'Arya',
    agenda,
    tasks,
    notes,
    completedDates,
    seededAt: today,
  };
}
