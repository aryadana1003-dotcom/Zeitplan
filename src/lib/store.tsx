import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { Appearance } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { buildSampleState } from '../data/sampleData';
import { addDaysKey, todayKey } from './dates';
import { resolveTheme } from './theme';
import type { ThemeColors, ThemeMode } from './theme';
import type {
  AgendaItem,
  Category,
  NoteItem,
  Priority,
  TaskItem,
  ZeitplanState,
} from '../types';

const STORAGE_KEY = '@zeitplan/v1';
const THEME_KEY = '@zeitplan/theme-mode';

export function uid(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Hitung streak: hari beruntun (sampai hari ini/kemarin) dengan >= 1 tugas selesai. */
export function computeStreak(completedDates: string[]): number {
  const set = new Set(completedDates);
  let streak = 0;
  let cursor = todayKey();
  // Kalau hari ini belum ada yang selesai, streak dihitung dari kemarin.
  if (!set.has(cursor)) cursor = addDaysKey(cursor, -1);
  while (set.has(cursor)) {
    streak += 1;
    cursor = addDaysKey(cursor, -1);
  }
  return streak;
}

interface StoreApi {
  state: ZeitplanState;
  loaded: boolean;
  streak: number;
  /** Warna tema yang sedang aktif (sudah mengikuti pilihan Terang/Gelap/Sistem). */
  theme: ThemeColors;
  isDark: boolean;
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
  toggleTask: (id: string) => void;
  addTask: (task: Omit<TaskItem, 'id' | 'createdAt' | 'done'>) => void;
  updateTask: (id: string, patch: Partial<TaskItem>) => void;
  deleteTask: (id: string) => void;
  toggleSubtask: (taskId: string, subtaskId: string) => void;
  addSubtask: (taskId: string, label: string) => void;
  addAgenda: (item: Omit<AgendaItem, 'id'>) => void;
  deleteAgenda: (id: string) => void;
  addNote: (title: string, body: string, topic: string) => void;
  updateNote: (id: string, patch: Partial<NoteItem>) => void;
  deleteNote: (id: string) => void;
  resetToSample: () => void;
  clearAll: () => void;
}

const StoreContext = createContext<StoreApi | null>(null);

const EMPTY_STATE: ZeitplanState = {
  userName: 'Arya',
  agenda: [],
  tasks: [],
  notes: [],
  completedDates: [],
  seededAt: null,
};

function parseThemeMode(raw: string | null): ThemeMode {
  if (raw === 'light' || raw === 'dark' || raw === 'system') return raw;
  return 'system';
}

export function ZeitplanProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<ZeitplanState>(EMPTY_STATE);
  const [loaded, setLoaded] = useState(false);
  const [themeMode, setThemeModeState] = useState<ThemeMode>('system');
  const [systemScheme, setSystemScheme] = useState<'light' | 'dark' | null>(
    Appearance.getColorScheme(),
  );

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) {
          setState(JSON.parse(raw) as ZeitplanState);
        } else {
          const sample = buildSampleState();
          setState(sample);
          await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(sample));
        }
      } catch {
        setState(buildSampleState());
      } finally {
        setLoaded(true);
      }
    })();
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(THEME_KEY);
        setThemeModeState(parseThemeMode(raw));
      } catch {
        // biarkan default 'system'
      }
    })();
  }, []);

  // Ikuti perubahan tema sistem HP saat mode = 'system'.
  useEffect(() => {
    const sub = Appearance.addChangeListener(({ colorScheme }) => {
      setSystemScheme(colorScheme);
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!loaded) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => undefined);
  }, [state, loaded]);

  const setThemeMode = useCallback((mode: ThemeMode) => {
    setThemeModeState(mode);
    AsyncStorage.setItem(THEME_KEY, mode).catch(() => undefined);
  }, []);

  const { colors: theme, isDark } = useMemo(
    () => resolveTheme(themeMode, systemScheme),
    [themeMode, systemScheme],
  );

  const toggleTask = useCallback((id: string) => {
    setState((s) => {
      const task = s.tasks.find((t) => t.id === id);
      if (!task) return s;
      const done = !task.done;
      const today = todayKey();
      const completedDates = done
        ? Array.from(new Set([...s.completedDates, today]))
        : s.completedDates;
      return {
        ...s,
        completedDates,
        tasks: s.tasks.map((t) => (t.id === id ? { ...t, done } : t)),
      };
    });
  }, []);

  const addTask = useCallback(
    (task: Omit<TaskItem, 'id' | 'createdAt' | 'done'>) => {
      const item: TaskItem = {
        ...task,
        id: uid(),
        createdAt: todayKey(),
        done: false,
      };
      setState((s) => ({ ...s, tasks: [item, ...s.tasks] }));
    },
    [],
  );

  const updateTask = useCallback((id: string, patch: Partial<TaskItem>) => {
    setState((s) => ({
      ...s,
      tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    }));
  }, []);

  const deleteTask = useCallback((id: string) => {
    setState((s) => ({ ...s, tasks: s.tasks.filter((t) => t.id !== id) }));
  }, []);

  const toggleSubtask = useCallback((taskId: string, subtaskId: string) => {
    setState((s) => ({
      ...s,
      tasks: s.tasks.map((t) =>
        t.id === taskId
          ? {
              ...t,
              checklist: t.checklist.map((c) =>
                c.id === subtaskId ? { ...c, done: !c.done } : c,
              ),
            }
          : t,
      ),
    }));
  }, []);

  const addSubtask = useCallback((taskId: string, label: string) => {
    setState((s) => ({
      ...s,
      tasks: s.tasks.map((t) =>
        t.id === taskId
          ? { ...t, checklist: [...t.checklist, { id: uid(), label, done: false }] }
          : t,
      ),
    }));
  }, []);

  const addAgenda = useCallback((item: Omit<AgendaItem, 'id'>) => {
    setState((s) => ({ ...s, agenda: [...s.agenda, { ...item, id: uid() }] }));
  }, []);

  const deleteAgenda = useCallback((id: string) => {
    setState((s) => ({ ...s, agenda: s.agenda.filter((a) => a.id !== id) }));
  }, []);

  const addNote = useCallback((title: string, body: string, topic: string) => {
    const note: NoteItem = {
      id: uid(),
      title: title.trim() || 'Catatan baru',
      body,
      topic: topic.trim() || 'Umum',
      updatedAt: todayKey(),
    };
    setState((s) => ({ ...s, notes: [note, ...s.notes] }));
  }, []);

  const updateNote = useCallback((id: string, patch: Partial<NoteItem>) => {
    setState((s) => ({
      ...s,
      notes: s.notes.map((n) =>
        n.id === id ? { ...n, ...patch, updatedAt: todayKey() } : n,
      ),
    }));
  }, []);

  const deleteNote = useCallback((id: string) => {
    setState((s) => ({ ...s, notes: s.notes.filter((n) => n.id !== id) }));
  }, []);

  const resetToSample = useCallback(() => {
    const sample = buildSampleState();
    setState(sample);
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(sample)).catch(() => undefined);
  }, []);

  const clearAll = useCallback(() => {
    const empty: ZeitplanState = {
      ...EMPTY_STATE,
      userName: state.userName,
      seededAt: todayKey(),
    };
    setState(empty);
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(empty)).catch(() => undefined);
  }, [state.userName]);

  const streak = useMemo(() => computeStreak(state.completedDates), [state.completedDates]);

  const value: StoreApi = {
    state,
    loaded,
    streak,
    theme,
    isDark,
    themeMode,
    setThemeMode,
    toggleTask,
    addTask,
    updateTask,
    deleteTask,
    toggleSubtask,
    addSubtask,
    addAgenda,
    deleteAgenda,
    addNote,
    updateNote,
    deleteNote,
    resetToSample,
    clearAll,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useZeitplan(): StoreApi {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useZeitplan harus dipakai di dalam <ZeitplanProvider>');
  return ctx;
}

/** Pintasan untuk memakai tema dari komponen mana pun di dalam provider. */
export function useTheme(): {
  theme: ThemeColors;
  isDark: boolean;
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
} {
  const { theme, isDark, themeMode, setThemeMode } = useZeitplan();
  return { theme, isDark, themeMode, setThemeMode };
}

export const CATEGORIES: Category[] = [
  'Kerja',
  'Freelance',
  'Belajar',
  'Pribadi',
  'Keluarga',
  'Komunitas',
];

export const PRIORITIES: Priority[] = ['tinggi', 'sedang', 'rendah'];
