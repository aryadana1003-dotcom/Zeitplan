import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Appearance } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { addDaysKey, formatDateLong, todayKey } from './dates';
import { resolveTheme } from './theme';
import type { ThemeColors, ThemeMode } from './theme';
import type {
  AccountInfo,
  AgendaItem,
  Category,
  NoteBlock,
  NoteItem,
  Priority,
  TaskItem,
  ZeitplanState,
} from '../types';

const STORAGE_KEY = '@zeitplan/v1';
const THEME_KEY = '@zeitplan/theme-mode';
const ACCOUNT_KEY = '@zeitplan/account';
/** Penanda migrasi tema satu kali (lihat pemakaian di bawah). */
const THEME_MIGRATED_KEY = '@zeitplan/theme-migrated-dark-default';

/** Username hanya boleh diganti 1x per 7 hari. */
const USERNAME_CHANGE_DAYS = 7;
/** Catatan di Sampah terhapus permanen setelah 30 hari. */
const TRASH_KEEP_DAYS = 30;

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

/** Streak TERPANJANG yang pernah dicapai (dari seluruh riwayat tanggal). */
export function computeLongestStreak(completedDates: string[]): number {
  const set = new Set(completedDates);
  let longest = 0;
  for (const key of set) {
    // Awal sebuah run: hari sebelumnya tidak ada di set.
    if (set.has(addDaysKey(key, -1))) continue;
    let run = 0;
    let cursor = key;
    while (set.has(cursor)) {
      run += 1;
      cursor = addDaysKey(cursor, 1);
    }
    if (run > longest) longest = run;
  }
  return longest;
}

function defaultAccount(): AccountInfo {
  return {
    mode: 'guest',
    name: '',
    email: null,
    photoUri: null,
    googleId: null,
    usernameChangedAt: null,
    patternHash: null,
    notifPrompted: false,
    notifGranted: false,
    updateNotifications: false,
    sharedScheduleEnabled: false,
  };
}

function parseAccount(raw: string | null): AccountInfo | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<AccountInfo>;
    if (!parsed || (parsed.mode !== 'guest' && parsed.mode !== 'google')) return null;
    if (typeof parsed.name !== 'string' || parsed.name.trim() === '') return null;
    return { ...defaultAccount(), ...parsed, name: parsed.name.trim() };
  } catch {
    return null;
  }
}

interface StoreApi {
  state: ZeitplanState;
  loaded: boolean;
  streak: number;
  /** Streak terpanjang yang pernah dicapai (dihitung dari riwayat). */
  longestStreak: number;
  /** Jumlah hari berbeda dengan >= 1 tugas selesai. */
  totalActiveDays: number;
  /** false bila kartu streak disembunyikan dari layar Hari Ini. */
  showStreakOnHome: boolean;
  setShowStreakOnHome: (value: boolean) => void;
  /** Warna tema yang sedang aktif (sudah mengikuti pilihan Terang/Gelap/Sistem). */
  theme: ThemeColors;
  isDark: boolean;
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
  /** Akun yang sedang masuk; null bila belum login / belum onboarding. */
  account: AccountInfo | null;
  /** true bila info akun sudah dibaca dari penyimpanan lokal. */
  authReady: boolean;
  loginGuest: (name: string) => void;
  loginGoogle: (profile: {
    name: string;
    email: string;
    photoUri: string | null;
    googleId: string;
  }) => void;
  /** Keluar akun. Data jadwal/tugas/catatan tetap tersimpan di HP. */
  logout: () => void;
  /**
   * Ganti username, maks. 1x per 7 hari. Mengembalikan ok=false beserta
   * tanggal kapan boleh ganti lagi bila belum seminggu.
   */
  setUserName: (name: string) => { ok: boolean; nextAllowed?: string };
  setProfilePhoto: (uri: string | null) => void;
  setPatternHash: (hash: string | null) => void;
  /**
   * Simpan hash pola kunci TUNGGAL untuk semua catatan terkunci
   * (revisi 2026-12-08). Disimpan di state (bukan akun) supaya
   * mengikuti data catatan; lihat `lockPatternHash` di types.ts.
   */
  setLockPatternHash: (hash: string | null) => void;
  /**
   * Simpan pertanyaan keamanan + hash jawabannya untuk pemulihan pola
   * (revisi 2026-12-08). Disimpan di state supaya ikut tersimpan ke
   * AsyncStorage bersama data catatan lainnya.
   */
  setLockSecurity: (questionId: string | null, answerHash: string | null) => void;
  setNotifPrompted: (granted: boolean) => void;
  setUpdateNotifications: (value: boolean) => void;
  setSharedScheduleEnabled: (value: boolean) => void;
  toggleTask: (id: string) => void;
  addTask: (task: Omit<TaskItem, 'id' | 'createdAt' | 'done'>) => void;
  updateTask: (id: string, patch: Partial<TaskItem>) => void;
  deleteTask: (id: string) => void;
  toggleSubtask: (taskId: string, subtaskId: string) => void;
  addSubtask: (taskId: string, label: string) => void;
  /** Hapus satu sub-tugas dari sebuah tugas. */
  deleteSubtask: (taskId: string, subtaskId: string) => void;
  addAgenda: (item: Omit<AgendaItem, 'id'>) => void;
  /** Ubah agenda yang sudah ada (dipakai pop-up edit agenda). */
  updateAgenda: (id: string, patch: Partial<AgendaItem>) => void;
  deleteAgenda: (id: string) => void;
  addNote: (title: string, body: string, topic: string, photos?: string[], blocks?: NoteBlock[]) => void;
  updateNote: (id: string, patch: Partial<NoteItem>) => void;
  /** Hapus catatan -> pindah ke Sampah (bisa dipulihkan 30 hari). */
  deleteNote: (id: string) => void;
  restoreNote: (id: string) => void;
  /** Hapus permanen dari Sampah. */
  deleteNoteForever: (id: string) => void;
  toggleNoteLock: (id: string, locked: boolean) => void;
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
  lockPatternHash: null,
  lockSecurityQuestionId: null,
  lockSecurityAnswerHash: null,
};

function parseThemeMode(raw: string | null): ThemeMode {
  if (raw === 'light' || raw === 'dark' || raw === 'system') return raw;
  return 'dark';
}

/** Hapus permanen catatan Sampah yang sudah lebih dari 30 hari. */
function purgeOldTrash(notes: NoteItem[]): NoteItem[] {
  const cutoff = addDaysKey(todayKey(), -TRASH_KEEP_DAYS);
  return notes.filter((n) => !n.deletedAt || n.deletedAt >= cutoff);
}

export function ZeitplanProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<ZeitplanState>(EMPTY_STATE);
  const [loaded, setLoaded] = useState(false);
  const [account, setAccount] = useState<AccountInfo | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [themeMode, setThemeModeState] = useState<ThemeMode>('dark');
  const [systemScheme, setSystemScheme] = useState<'light' | 'dark' | null>(
    Appearance.getColorScheme(),
  );

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as ZeitplanState;
          setState({ ...parsed, notes: purgeOldTrash(parsed.notes ?? []) });
        } else {
          // Instalasi baru: KOSONG, tanpa data contoh (revisi v2.1.2,
          // permintaan arya). Data contoh dan "Muat ulang data contoh"
          // sudah dihapus dari aplikasi.
          setState(EMPTY_STATE);
        }
      } catch {
        setState(EMPTY_STATE);
      } finally {
        setLoaded(true);
      }
    })();
    (async () => {
      try {
        // Migrasi SATU KALI (ronde perbaikan desain 2026-12-07): tema
        // default berubah dari 'system' menjadi 'dark', supaya tampilan
        // pertama yang dilihat adalah tema gelap biru seperti referensi. Tanpa migrasi ini, HP yang sudah menyimpan mode lama
        // ('system'/'light') tidak akan ikut berubah hanya karena
        // default-nya diganti. Setelah migrasi, pilihan pengguna
        // dihormati penuh — kalau ia memilih Terang/Sistem di Pengaturan,
        // pilihan itu tetap berlaku dan tidak ditimpa lagi.
        const migrated = await AsyncStorage.getItem(THEME_MIGRATED_KEY);
        if (!migrated) {
          setThemeModeState('dark');
          await AsyncStorage.setItem(THEME_KEY, 'dark');
          await AsyncStorage.setItem(THEME_MIGRATED_KEY, '1');
        } else {
          const raw = await AsyncStorage.getItem(THEME_KEY);
          setThemeModeState(parseThemeMode(raw));
        }
      } catch {
        // biarkan default 'dark'
      }
    })();
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(ACCOUNT_KEY);
        setAccount(parseAccount(raw));
      } catch {
        setAccount(null);
      } finally {
        setAuthReady(true);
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

  /**
   * Migrasi SATU KALI (rombakan layar Catatan 2026-12-08): pola kunci
   * kini TUNGGAL untuk semua catatan terkunci dan hash-nya disimpan di
   * state (`lockPatternHash`), bukan lagi di akun. Faktanya pola lama
   * pun sudah tunggal (satu `account.patternHash` untuk semua catatan
   * — tidak pernah ada hash per catatan di data), jadi migrasinya
   * aman dan otomatis: bila akun sudah punya pola tapi state belum,
   * adopsi hash itu apa adanya. Catatan yang sudah terkunci tetap
   * terkunci dengan pola YANG SAMA — tidak ada yang tiba-tiba
   * terbuka, dan pengguna tidak diminta membuat pola baru.
   * Field `account.patternHash` dibiarkan apa adanya (tidak dihapus)
   * sebagai cadangan; penulisan pola baru tetap mengisi keduanya.
   */
  const lockMigratedRef = useRef(false);
  useEffect(() => {
    if (!loaded || !authReady || lockMigratedRef.current) return;
    if (account?.patternHash && !state.lockPatternHash) {
      lockMigratedRef.current = true;
      setState((s) => ({ ...s, lockPatternHash: account.patternHash }));
    } else {
      lockMigratedRef.current = true;
    }
  }, [loaded, authReady, account, state.lockPatternHash]);

  const persistAccount = useCallback((next: AccountInfo) => {
    setAccount(next);
    AsyncStorage.setItem(ACCOUNT_KEY, JSON.stringify(next)).catch(() => undefined);
  }, []);

  const setThemeMode = useCallback((mode: ThemeMode) => {
    setThemeModeState(mode);
    AsyncStorage.setItem(THEME_KEY, mode).catch(() => undefined);
  }, []);

  const { colors: theme, isDark } = useMemo(
    () => resolveTheme(themeMode, systemScheme),
    [themeMode, systemScheme],
  );

  const loginGuest = useCallback(
    (name: string) => {
      const clean = name.trim();
      if (!clean) return;
      persistAccount({ ...defaultAccount(), mode: 'guest', name: clean });
      setState((s) => ({ ...s, userName: clean }));
    },
    [persistAccount],
  );

  const loginGoogle = useCallback(
    (profile: { name: string; email: string; photoUri: string | null; googleId: string }) => {
      const clean = profile.name.trim() || 'Pengguna Google';
      persistAccount({
        ...defaultAccount(),
        mode: 'google',
        name: clean,
        email: profile.email || null,
        photoUri: profile.photoUri,
        googleId: profile.googleId,
      });
      setState((s) => ({ ...s, userName: clean }));
    },
    [persistAccount],
  );

  const logout = useCallback(() => {
    setAccount(null);
    AsyncStorage.removeItem(ACCOUNT_KEY).catch(() => undefined);
  }, []);

  const setUserName = useCallback(
    (name: string): { ok: boolean; nextAllowed?: string } => {
      const clean = name.trim();
      if (!clean || !account) return { ok: false };
      if (clean === account.name) return { ok: true };
      if (account.usernameChangedAt) {
        const last = new Date(account.usernameChangedAt).getTime();
        const next = last + USERNAME_CHANGE_DAYS * 24 * 60 * 60 * 1000;
        if (Date.now() < next) {
          const nextKey = todayKey();
          const d = new Date(next);
          const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
          return { ok: false, nextAllowed: formatDateLong(key || nextKey) };
        }
      }
      persistAccount({ ...account, name: clean, usernameChangedAt: new Date().toISOString() });
      setState((s) => ({ ...s, userName: clean }));
      return { ok: true };
    },
    [account, persistAccount],
  );

  const setProfilePhoto = useCallback(
    (uri: string | null) => {
      if (!account) return;
      persistAccount({ ...account, photoUri: uri });
    },
    [account, persistAccount],
  );

  const setPatternHash = useCallback(
    (hash: string | null) => {
      if (!account) return;
      persistAccount({ ...account, patternHash: hash });
    },
    [account, persistAccount],
  );

  const setLockPatternHash = useCallback((hash: string | null) => {
    setState((s) => ({ ...s, lockPatternHash: hash }));
  }, []);

  const setLockSecurity = useCallback(
    (questionId: string | null, answerHash: string | null) => {
      setState((s) => ({
        ...s,
        lockSecurityQuestionId: questionId,
        lockSecurityAnswerHash: answerHash,
      }));
    },
    [],
  );

  const setNotifPrompted = useCallback(
    (granted: boolean) => {
      if (!account) return;
      persistAccount({ ...account, notifPrompted: true, notifGranted: granted });
    },
    [account, persistAccount],
  );

  const setUpdateNotifications = useCallback(
    (value: boolean) => {
      if (!account) return;
      persistAccount({ ...account, updateNotifications: value });
    },
    [account, persistAccount],
  );

  const setSharedScheduleEnabled = useCallback(
    (value: boolean) => {
      if (!account) return;
      persistAccount({ ...account, sharedScheduleEnabled: value });
    },
    [account, persistAccount],
  );

  const toggleTask = useCallback((id: string) => {
    setState((s) => {
      const task = s.tasks.find((t) => t.id === id);
      if (!task) return s;
      const done = !task.done;
      const today = todayKey();
      let completedDates = s.completedDates;
      let completedAt = task.completedAt;
      if (done) {
        // Dicentang selesai: catat tanggal penyelesaian dan tambahkan
        // hari ini ke riwayat streak.
        completedAt = today;
        completedDates = Array.from(new Set([...s.completedDates, today]));
      } else {
        // Centang dibatalkan: hapus hari itu dari riwayat streak HANYA
        // bila tugas ini sendiri yang mencatatnya (completedAt terisi)
        // DAN tidak ada tugas lain yang selesai di hari yang sama.
        // Aturan aman untuk tugas LAMA (selesai sebelum field
        // completedAt ada, jadi completedAt-nya kosong): hari TIDAK
        // pernah dihapus — bila ragu, pertahankan hari di riwayat
        // daripada mengurangi streak secara salah. Satu-satunya
        // celah yang tersisa: tugas lama yang dicentang pada hari
        // yang SAMA dengan hari yang sedang dihapus (hanya mungkin
        // di hari pemasangan update ini); ke depannya setiap
        // penyelesaian tercatat, jadi celah itu tertutup sendiri.
        completedAt = undefined;
        const day = task.completedAt;
        if (day) {
          const stillDoneThatDay = s.tasks.some(
            (t) => t.id !== id && t.done && t.completedAt === day,
          );
          if (!stillDoneThatDay) {
            completedDates = s.completedDates.filter((d) => d !== day);
          }
        }
      }
      return {
        ...s,
        completedDates,
        tasks: s.tasks.map((t) =>
          t.id === id ? { ...t, done, completedAt } : t,
        ),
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
    setState((s) => {
      const task = s.tasks.find((t) => t.id === id);
      if (!task) return s;
      const remaining = s.tasks.filter((t) => t.id !== id);
      let completedDates = s.completedDates;
      // Tugas selesai yang dihapus: hapus harinya dari riwayat streak
      // bila tidak ada lagi tugas selesai di hari itu — aturan yang
      // sama seperti batal centang di toggleTask (tugas lama tanpa
      // completedAt tidak pernah menghapus hari).
      if (task.done && task.completedAt) {
        const stillDoneThatDay = remaining.some(
          (t) => t.done && t.completedAt === task.completedAt,
        );
        if (!stillDoneThatDay) {
          completedDates = s.completedDates.filter(
            (d) => d !== task.completedAt,
          );
        }
      }
      return { ...s, tasks: remaining, completedDates };
    });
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

  const deleteSubtask = useCallback((taskId: string, subtaskId: string) => {
    setState((s) => ({
      ...s,
      tasks: s.tasks.map((t) =>
        t.id === taskId
          ? { ...t, checklist: t.checklist.filter((c) => c.id !== subtaskId) }
          : t,
      ),
    }));
  }, []);

  const addAgenda = useCallback((item: Omit<AgendaItem, 'id'>) => {
    setState((s) => ({ ...s, agenda: [...s.agenda, { ...item, id: uid() }] }));
  }, []);

  const updateAgenda = useCallback((id: string, patch: Partial<AgendaItem>) => {
    setState((s) => ({
      ...s,
      agenda: s.agenda.map((a) => (a.id === id ? { ...a, ...patch } : a)),
    }));
  }, []);

  const deleteAgenda = useCallback((id: string) => {
    setState((s) => ({ ...s, agenda: s.agenda.filter((a) => a.id !== id) }));
  }, []);

  const addNote = useCallback((title: string, body: string, topic: string, photos?: string[], blocks?: NoteBlock[]) => {
    const note: NoteItem = {
      id: uid(),
      title: title.trim() || 'Catatan baru',
      body,
      topic: topic.trim() || 'Umum',
      updatedAt: todayKey(),
      photos: photos && photos.length > 0 ? photos : undefined,
      blocks: blocks && blocks.length > 0 ? blocks : undefined,
      locked: false,
      deletedAt: null,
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
    setState((s) => ({
      ...s,
      notes: s.notes.map((n) => (n.id === id ? { ...n, deletedAt: todayKey() } : n)),
    }));
  }, []);

  const restoreNote = useCallback((id: string) => {
    setState((s) => ({
      ...s,
      notes: s.notes.map((n) => (n.id === id ? { ...n, deletedAt: null } : n)),
    }));
  }, []);

  const deleteNoteForever = useCallback((id: string) => {
    setState((s) => ({ ...s, notes: s.notes.filter((n) => n.id !== id) }));
  }, []);

  const toggleNoteLock = useCallback((id: string, locked: boolean) => {
    setState((s) => ({
      ...s,
      notes: s.notes.map((n) => (n.id === id ? { ...n, locked } : n)),
    }));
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
  const longestStreak = useMemo(
    () => computeLongestStreak(state.completedDates),
    [state.completedDates],
  );
  const totalActiveDays = useMemo(
    () => new Set(state.completedDates).size,
    [state.completedDates],
  );
  const showStreakOnHome = state.showStreakOnHome !== false;
  const setShowStreakOnHome = useCallback((value: boolean) => {
    setState((s) => ({ ...s, showStreakOnHome: value }));
  }, []);

  const value: StoreApi = {
    state,
    loaded,
    streak,
    longestStreak,
    totalActiveDays,
    showStreakOnHome,
    setShowStreakOnHome,
    theme,
    isDark,
    themeMode,
    setThemeMode,
    account,
    authReady,
    loginGuest,
    loginGoogle,
    logout,
    setUserName,
    setProfilePhoto,
    setPatternHash,
    setLockPatternHash,
    setLockSecurity,
    setNotifPrompted,
    setUpdateNotifications,
    setSharedScheduleEnabled,
    toggleTask,
    addTask,
    updateTask,
    deleteTask,
    toggleSubtask,
    addSubtask,
    deleteSubtask,
    addAgenda,
    updateAgenda,
    deleteAgenda,
    addNote,
    updateNote,
    deleteNote,
    restoreNote,
    deleteNoteForever,
    toggleNoteLock,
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
  'Olahraga',
  'Liburan',
];

export const PRIORITIES: Priority[] = ['tinggi', 'sedang', 'rendah'];

export const USERNAME_CHANGE_DAYS_LABEL = `${USERNAME_CHANGE_DAYS} hari`;
