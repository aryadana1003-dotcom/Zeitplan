export type Priority = 'tinggi' | 'sedang' | 'rendah';

export type Category =
  | 'Kerja'
  | 'Freelance'
  | 'Belajar'
  | 'Pribadi'
  | 'Keluarga'
  | 'Komunitas';

export const CATEGORY_COLORS: Record<Category, string> = {
  Kerja: '#2668E8',
  Freelance: '#7C3AED',
  Belajar: '#059669',
  Pribadi: '#FFC531',
  Keluarga: '#EF4444',
  Komunitas: '#0EA5E9',
};

export interface AgendaItem {
  id: string;
  title: string;
  category: Category;
  /** 0 = Senin, 1 = Selasa, ... 6 = Minggu */
  day: number;
  start: string; // "HH:MM"
  end: string; // "HH:MM"
  location?: string;
}

export interface Subtask {
  id: string;
  label: string;
  done: boolean;
}

export interface TaskItem {
  id: string;
  title: string;
  project: string;
  category: Category;
  /** Tanggal deadline "YYYY-MM-DD" */
  deadline: string;
  /** Jam deadline "HH:MM" */
  time: string;
  priority: Priority;
  done: boolean;
  checklist: Subtask[];
  createdAt: string;
}

export interface NoteItem {
  id: string;
  title: string;
  body: string;
  topic: string;
  updatedAt: string;
}

export interface ZeitplanState {
  userName: string;
  agenda: AgendaItem[];
  tasks: TaskItem[];
  notes: NoteItem[];
  /** Daftar tanggal "YYYY-MM-DD" di mana >= 1 tugas selesai */
  completedDates: string[];
  seededAt: string | null;
}
