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
  ImportedSchedule,
  NoteBlock,
  NoteItem,
  Priority,
  SharedSchedule,
  TaskItem,
  ZeitplanState,
} from '../types';
import type { DecodedSharedSchedule } from './shareCodec';

const STORAGE_KEY = '@zeitplan/v1';
const THEME_KEY = '@zeitplan/theme-mode';
const ACCOUNT_KEY = '@zeitplan/account';
/** Penanda migrasi tema satu kali (lihat pemakaian di bawah). */
const THEME_LIGHT_DEFAULT_KEY = '@zeitplan/theme-migrated-light-default';
/**
 * Penanda migrasi data per-akun satu kali (revisi v2.1.3): berisi kunci
 * akun yang menerima data lama dari STORAGE_KEY. Mencegah data lama
 * disalin ke akun KEDUA bila pengguna berganti akun setelah migrasi.
 * Kunci lama STORAGE_KEY sendiri TIDAK dihapus (cadangan keselamatan).
 */
const MIGRATED_KEY = '@zeitplan/v1:migrated-to';

/**
 * Kunci AsyncStorage data PER AKUN (revisi v2.1.3, perbaikan item 13):
 * sebelum revisi ini SELURUH data (agenda/tugas/catatan/streak) disimpan
 * di satu kunci `@zeitplan/v1` tanpa membedakan akun, sehingga data yang
 * dibuat saat login Google ikut muncul saat login akun lain / tanpa akun.
 * Sekarang tiap akun punya kunci sendiri:
 * - Google: `@zeitplan/v1:google:<googleId>`
 * - Tamu (tanpa akun, satu profil lokal per HP): `@zeitplan/v1:guest`
 * - Belum login: kunci lama (data dibaca dari sana, lalu dimigrasikan
 *   ke kunci akun saat login pertama setelah update).
 * Sinkronisasi antar-perangkat TIDAK ada di sini (lihat penjelasan di
 * laporan v2.1.3): data tetap tersimpan lokal per HP, hanya dipisah
 * per akun supaya tidak bocor antar-akun di HP yang sama.
 */
function accountDataKey(account: AccountInfo | null): string {
  if (!account) return STORAGE_KEY;
  if (account.mode === 'google' && account.googleId) {
    return `@zeitplan/v1:google:${account.googleId}`;
  }
  return '@zeitplan/v1:guest';
}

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
  loginGuest: (name: string) => Promise<void>;
  loginGoogle: (profile: {
    name: string;
    email: string;
    photoUri: string | null;
    googleId: string;
  }) => Promise<void>;
  /**
   * Keluar akun. Data jadwal/tugas/catatan akun ini tetap tersimpan
   * di HP (di kunci datanya sendiri) dan muncul lagi bila login
   * dengan akun yang sama. Data akun lain tidak ikut tampil.
   */
  logout: () => Promise<void>;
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
  // --- Jadwal bersama (revisi v2.1.3, permintaan arya item 6) ---
  /** Buat jadwal bersama baru (nama wajib diisi); mengembalikan id-nya, null bila nama kosong. */
  createSharedSchedule: (name: string) => string | null;
  updateSharedSchedule: (id: string, patch: Partial<SharedSchedule>) => void;
  deleteSharedSchedule: (id: string) => void;
  addSharedAgenda: (scheduleId: string, item: Omit<AgendaItem, 'id'>) => void;
  updateSharedAgenda: (scheduleId: string, agendaId: string, patch: Partial<AgendaItem>) => void;
  deleteSharedAgenda: (scheduleId: string, agendaId: string) => void;
  addSharedTask: (scheduleId: string, task: Omit<TaskItem, 'id' | 'createdAt' | 'done'>) => void;
  updateSharedTask: (scheduleId: string, taskId: string, patch: Partial<TaskItem>) => void;
  deleteSharedTask: (scheduleId: string, taskId: string) => void;
  /** Centang tugas di jadwal bersama — sinkron dua arah dengan sub-tugas, TANPA streak. */
  toggleSharedTask: (scheduleId: string, taskId: string) => void;
  toggleSharedSubtask: (scheduleId: string, taskId: string, subtaskId: string) => void;
  addSharedSubtask: (scheduleId: string, taskId: string, label: string) => void;
  deleteSharedSubtask: (scheduleId: string, taskId: string, subtaskId: string) => void;
  /**
   * Impor jadwal dari tautan berbagi (hasil decode yang sudah divalidasi).
   * Bila jadwal dengan nama + pembuat yang sama sudah ada, isinya DITIMPA
   * (bukan diduplikat). Mengembalikan id jadwal hasil impor.
   */
  importSharedSchedule: (decoded: DecodedSharedSchedule, sourceLink: string) => string;
  /** Hapus satu jadwal yang dibagikan dari daftar impor. */
  deleteImportedSchedule: (id: string) => void;
  addNote: (title: string, body: string, topic: string, photos?: string[], blocks?: NoteBlock[]) => void;
  updateNote: (id: string, patch: Partial<NoteItem>) => void;
  /** Hapus catatan -> pindah ke Sampah (bisa dipulihkan 30 hari). */
  deleteNote: (id: string) => void;
  restoreNote: (id: string) => void;
  /** Hapus permanen dari Sampah. */
  deleteNoteForever: (id: string) => void;
  toggleNoteLock: (id: string, locked: boolean) => void;
  clearAll: () => void;
  /**
   * Ganti SELURUH data akun yang sedang aktif dengan state hasil
   * pemulihan file cadangan (dipakai tombol "Pulihkan dari file
   * cadangan"). Data akun lain tidak tersentuh. Akun yang sedang
   * login TIDAK berubah — hanya datanya yang diganti.
   */
  importState: (next: ZeitplanState) => void;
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
  sharedSchedules: [],
  importedSchedules: [],
};

/**
 * Lengkapi field jadwal bersama pada data lama (sebelum v2.1.3) yang
 * belum punya array tersebut — dipakai di semua jalur muat state.
 */
function withSharingDefaults(s: ZeitplanState): ZeitplanState {
  return {
    ...s,
    sharedSchedules: s.sharedSchedules ?? [],
    importedSchedules: s.importedSchedules ?? [],
  };
}

/** Terapkan perubahan pada SATU jadwal bersama di dalam daftar. */
function mapSharedSchedule(
  schedules: SharedSchedule[] | undefined,
  id: string,
  fn: (sc: SharedSchedule) => SharedSchedule,
): SharedSchedule[] {
  return (schedules ?? []).map((sc) => (sc.id === id ? fn(sc) : sc));
}

function parseThemeMode(raw: string | null): ThemeMode {
  if (raw === 'light' || raw === 'dark' || raw === 'system') return raw;
  return 'light';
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
  const [themeMode, setThemeModeState] = useState<ThemeMode>('light');
  const [systemScheme, setSystemScheme] = useState<'light' | 'dark' | null>(
    Appearance.getColorScheme(),
  );
  /**
   * Kunci data akun yang SEDANG aktif (lihat accountDataKey). Semua
   * penulisan state memakai kunci ini. Ref (bukan state) supaya efek
   * simpan selalu membaca nilai terbaru tanpa perlu jadi dependensi.
   */
  const dataKeyRef = useRef<string>(STORAGE_KEY);
  /**
   * true selama pergantian akun (login/logout) sedang memuat data akun
   * tujuan. Efek simpan TIDAK menulis selama flag ini menyala, supaya
   * state peralihan (kosong) tidak menimpa data akun tujuan sebelum
   * data aslinya selesai dimuat.
   */
  const switchingRef = useRef(false);
  /**
   * Ref ke state terbaru — dibaca callback async (ganti akun / logout)
   * supaya data akun lama yang disimpan adalah data TERAKHIR, bukan
   * hasil closure basi dari render sebelumnya.
   */
  const stateRef = useRef<ZeitplanState>(EMPTY_STATE);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    (async () => {
      try {
        // 1) Akun dulu, karena kunci data bergantung pada akun.
        let nextAccount: AccountInfo | null = null;
        try {
          nextAccount = parseAccount(await AsyncStorage.getItem(ACCOUNT_KEY));
        } catch {
          nextAccount = null;
        }
        // 2) Data akun itu (atau data lama bila belum login).
        const targetKey = accountDataKey(nextAccount);
        const targetRaw = await AsyncStorage.getItem(targetKey);
        let nextState: ZeitplanState | null = null;
        if (targetRaw) {
          try {
            const parsed = JSON.parse(targetRaw) as ZeitplanState;
            nextState = withSharingDefaults({ ...parsed, notes: purgeOldTrash(parsed.notes ?? []) });
          } catch {
            nextState = null;
          }
        }
        // 3) Migrasi satu kali: akun ini belum punya data, tapi kunci
        // lama masih punya data DAN belum dimigrasikan ke akun lain —
        // salin data lama ke kunci akun ini. Kunci lama dipertahankan
        // sebagai cadangan; marker mencegah penyalinan kedua.
        if (!nextState && targetKey !== STORAGE_KEY) {
          const legacyRaw = await AsyncStorage.getItem(STORAGE_KEY);
          const migratedTo = await AsyncStorage.getItem(MIGRATED_KEY);
          if (legacyRaw && (!migratedTo || migratedTo === targetKey)) {
            try {
              const parsed = JSON.parse(legacyRaw) as ZeitplanState;
              nextState = withSharingDefaults({ ...parsed, notes: purgeOldTrash(parsed.notes ?? []) });
              await AsyncStorage.setItem(targetKey, legacyRaw);
              await AsyncStorage.setItem(MIGRATED_KEY, targetKey);
            } catch {
              // Data lama rusak — mulai kosong, jangan crash.
              nextState = null;
            }
          }
        }
        // 4) Instalasi baru / akun baru tanpa data: KOSONG, tanpa data
        // contoh (revisi v2.1.2, permintaan arya).
        dataKeyRef.current = targetKey;
        setAccount(nextAccount);
        setState(nextState ?? EMPTY_STATE);
      } catch {
        setState(EMPTY_STATE);
      } finally {
        setLoaded(true);
        // Akun sudah dimuat di IIFE ini (langkah 1), jadi authReady
        // ikut selesai di sini — IIFE pemuat akun terpisah dihapus
        // (revisi v2.1.3) supaya tidak ada dua sumber akun.
        setAuthReady(true);
      }
    })();
    (async () => {
      try {
        // Migrasi SATU KALI (revisi v2.1.5, permintaan arya): tema
        // default berubah menjadi 'light', supaya tampilan pertama
        // yang dilihat saat aplikasi diinstal dan dibuka adalah tema
        // terang. Migrasi ini juga berlaku untuk HP yang sudah
        // terinstal: saat pertama kali membuka v2.1.5, tema diatur
        // ke terang. Setelah migrasi, pilihan pengguna dihormati
        // penuh — kalau ia memilih Gelap/Sistem di Pengaturan > Tema,
        // pilihan itu tetap berlaku dan tidak ditimpa lagi.
        // (Migrasi lama '@zeitplan/theme-migrated-dark-default' yang
        // memaksa gelap sudah tidak dipakai lagi.)
        const migrated = await AsyncStorage.getItem(THEME_LIGHT_DEFAULT_KEY);
        if (!migrated) {
          setThemeModeState('light');
          await AsyncStorage.setItem(THEME_KEY, 'light');
          await AsyncStorage.setItem(THEME_LIGHT_DEFAULT_KEY, '1');
        } else {
          const raw = await AsyncStorage.getItem(THEME_KEY);
          setThemeModeState(parseThemeMode(raw));
        }
      } catch {
        // biarkan default 'light'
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

  /**
   * Simpan otomatis setiap kali data berubah — ke kunci data akun yang
   * SEDANG aktif (dataKeyRef), BUKAN ke kunci lama. Tidak menulis bila
   * belum login (tidak ada akun aktif: tidak ada data yang boleh
   * disimpan ke kunci lama) dan tidak menulis selama pergantian akun
   * (switchingRef) supaya state peralihan tidak menimpa data akun tujuan.
   */
  useEffect(() => {
    if (!loaded || switchingRef.current) return;
    if (!account) return;
    AsyncStorage.setItem(dataKeyRef.current, JSON.stringify(state)).catch(
      () => undefined,
    );
  }, [state, loaded, account]);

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

  /**
   * Ganti akun (dipakai loginGuest & loginGoogle). Urutan ini penting:
   * 1) simpan dulu data akun LAMA ke kunci lamanya (efek simpan sudah
   *    menulis berkala, tapi tulis eksplisit di sini supaya tidak ada
   *    perubahan terakhir yang tertinggal);
   * 2) muat data akun TUJUAN dari kunci datanya (atau migrasi dari
   *    kunci lama bila akun ini belum punya data dan kunci lama belum
   *    dimigrasikan ke akun lain);
   * 3) BARU ganti akun + state bersamaan — layar utama baru tampil
   *    setelah data akun tujuan siap, jadi tidak ada kilasan data
   *    akun lama di layar akun baru.
   * Mengembalikan akun baru supaya pemanggil bisa memakai hasilnya.
   */
  const switchAccount = useCallback(
    async (next: AccountInfo): Promise<AccountInfo> => {
      switchingRef.current = true;
      try {
        // 1) Simpan data akun lama (bila sedang login).
        if (account) {
          await AsyncStorage.setItem(
            dataKeyRef.current,
            JSON.stringify(stateRef.current),
          ).catch(() => undefined);
        }
        // 2) Muat data akun tujuan.
        const targetKey = accountDataKey(next);
        let nextState: ZeitplanState | null = null;
        const targetRaw = await AsyncStorage.getItem(targetKey);
        if (targetRaw) {
          try {
            const parsed = JSON.parse(targetRaw) as ZeitplanState;
            nextState = withSharingDefaults({ ...parsed, notes: purgeOldTrash(parsed.notes ?? []) });
          } catch {
            nextState = null;
          }
        }
        if (!nextState) {
          const legacyRaw = await AsyncStorage.getItem(STORAGE_KEY);
          const migratedTo = await AsyncStorage.getItem(MIGRATED_KEY);
          if (legacyRaw && (!migratedTo || migratedTo === targetKey)) {
            try {
              const parsed = JSON.parse(legacyRaw) as ZeitplanState;
              nextState = withSharingDefaults({ ...parsed, notes: purgeOldTrash(parsed.notes ?? []) });
              await AsyncStorage.setItem(targetKey, legacyRaw);
              await AsyncStorage.setItem(MIGRATED_KEY, targetKey);
            } catch {
              nextState = null;
            }
          }
        }
        // 3) Ganti akun + state bersamaan.
        dataKeyRef.current = targetKey;
        persistAccount(next);
        setState(nextState ?? { ...EMPTY_STATE, userName: next.name });
        return next;
      } finally {
        switchingRef.current = false;
      }
    },
    [account, persistAccount],
  );

  const loginGuest = useCallback(
    async (name: string) => {
      const clean = name.trim();
      if (!clean) return;
      await switchAccount({ ...defaultAccount(), mode: 'guest', name: clean });
    },
    [switchAccount],
  );

  const loginGoogle = useCallback(
    async (profile: {
      name: string;
      email: string;
      photoUri: string | null;
      googleId: string;
    }) => {
      const clean = profile.name.trim() || 'Pengguna Google';
      await switchAccount({
        ...defaultAccount(),
        mode: 'google',
        name: clean,
        email: profile.email || null,
        photoUri: profile.photoUri,
        googleId: profile.googleId,
      });
    },
    [switchAccount],
  );

  /**
   * Keluar akun: simpan dulu data akun ini ke kunci datanya, lalu
   * kosongkan state di memori dan kembalikan kunci data ke kunci lama
   * (supaya efek simpan — yang tidak menulis saat tidak ada akun —
   * tidak menimpa apa pun). Data akun ini tetap tersimpan dan muncul
   * lagi bila login dengan akun yang sama.
   */
  const logout = useCallback(async () => {
    switchingRef.current = true;
    try {
      if (account) {
        await AsyncStorage.setItem(
          dataKeyRef.current,
          JSON.stringify(stateRef.current),
        ).catch(() => undefined);
      }
      await AsyncStorage.removeItem(ACCOUNT_KEY).catch(() => undefined);
      dataKeyRef.current = STORAGE_KEY;
      setAccount(null);
      setState(EMPTY_STATE);
    } finally {
      switchingRef.current = false;
    }
  }, [account]);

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
          t.id === id
            ? {
                ...t,
                done,
                completedAt,
                // Sinkron dua arah (revisi v2.1.3, permintaan arya
                // item 7): mencentang tugas ikut mencentang SEMUA
                // sub-tugasnya; membatalkan centang tugas ikut
                // membatalkan centang semua sub-tugasnya.
                checklist: t.checklist.map((c) => ({ ...c, done })),
              }
            : t,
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

  /**
   * Centang/batalkan satu sub-tugas — sinkron dua arah (revisi v2.1.3,
   * permintaan arya item 7):
   * - Bila SEMUA sub-tugas jadi tercentang, tugas ikut tercentang
   *   otomatis (lengkap dengan pencatatan streak seperti toggleTask).
   * - Bila ada sub-tugas yang dibatalkan padahal tugas sedang selesai,
   *   tugas ikut tidak tercentang (dan harinya dihapus dari riwayat
   *   streak dengan aturan aman yang sama seperti toggleTask).
   */
  const toggleSubtask = useCallback((taskId: string, subtaskId: string) => {
    setState((s) => {
      const task = s.tasks.find((t) => t.id === taskId);
      if (!task) return s;
      const checklist = task.checklist.map((c) =>
        c.id === subtaskId ? { ...c, done: !c.done } : c,
      );
      const allDone = checklist.length > 0 && checklist.every((c) => c.done);
      let done = task.done;
      let completedAt = task.completedAt;
      let completedDates = s.completedDates;
      const today = todayKey();
      if (allDone && !task.done) {
        done = true;
        completedAt = today;
        completedDates = Array.from(new Set([...s.completedDates, today]));
      } else if (!allDone && task.done) {
        done = false;
        completedAt = undefined;
        const day = task.completedAt;
        if (day) {
          const stillDoneThatDay = s.tasks.some(
            (t) => t.id !== taskId && t.done && t.completedAt === day,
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
          t.id === taskId ? { ...t, checklist, done, completedAt } : t,
        ),
      };
    });
  }, []);

  const addSubtask = useCallback((taskId: string, label: string) => {
    setState((s) => {
      const task = s.tasks.find((t) => t.id === taskId);
      if (!task) return s;
      // Menambah sub-tugas baru (belum selesai) ke tugas yang sedang
      // selesai berarti tugas itu belum tuntas lagi — tugas ikut tidak
      // tercentang (aturan sinkron dua arah, revisi v2.1.3) dan harinya
      // dihapus dari riwayat streak dengan aturan aman yang sama.
      let completedDates = s.completedDates;
      let done = task.done;
      let completedAt = task.completedAt;
      if (task.done) {
        done = false;
        completedAt = undefined;
        const day = task.completedAt;
        if (day) {
          const stillDoneThatDay = s.tasks.some(
            (t) => t.id !== taskId && t.done && t.completedAt === day,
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
          t.id === taskId
            ? {
                ...t,
                done,
                completedAt,
                checklist: [...t.checklist, { id: uid(), label, done: false }],
              }
            : t,
        ),
      };
    });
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

  // ---------- Jadwal bersama (revisi v2.1.3, permintaan arya item 6) ----------
  // Jadwal bersama disimpan TERPISAH dari agenda/tugas utama (field
  // sharedSchedules / importedSchedules di state). Notifikasi & streak
  // TIDAK berlaku untuk isi jadwal bersama — hanya untuk jadwal pribadi.

  const createSharedSchedule = useCallback(
    (name: string): string | null => {
      const clean = name.trim();
      if (!clean) return null;
      const id = uid();
      const now = todayKey();
      const item: SharedSchedule = {
        id,
        name: clean,
        ownerName: account?.name?.trim() || state.userName?.trim() || 'Pengguna',
        agenda: [],
        tasks: [],
        createdAt: now,
        updatedAt: now,
      };
      setState((s) => ({
        ...s,
        sharedSchedules: [...(s.sharedSchedules ?? []), item],
      }));
      return id;
    },
    [account, state.userName],
  );

  const updateSharedSchedule = useCallback((id: string, patch: Partial<SharedSchedule>) => {
    setState((s) => ({
      ...s,
      sharedSchedules: mapSharedSchedule(s.sharedSchedules, id, (sc) => ({
        ...sc,
        ...patch,
        updatedAt: todayKey(),
      })),
    }));
  }, []);

  const deleteSharedSchedule = useCallback((id: string) => {
    setState((s) => ({
      ...s,
      sharedSchedules: (s.sharedSchedules ?? []).filter((sc) => sc.id !== id),
    }));
  }, []);

  const addSharedAgenda = useCallback((scheduleId: string, item: Omit<AgendaItem, 'id'>) => {
    setState((s) => ({
      ...s,
      sharedSchedules: mapSharedSchedule(s.sharedSchedules, scheduleId, (sc) => ({
        ...sc,
        agenda: [...sc.agenda, { ...item, id: uid() }],
        updatedAt: todayKey(),
      })),
    }));
  }, []);

  const updateSharedAgenda = useCallback(
    (scheduleId: string, agendaId: string, patch: Partial<AgendaItem>) => {
      setState((s) => ({
        ...s,
        sharedSchedules: mapSharedSchedule(s.sharedSchedules, scheduleId, (sc) => ({
          ...sc,
          agenda: sc.agenda.map((a) => (a.id === agendaId ? { ...a, ...patch } : a)),
          updatedAt: todayKey(),
        })),
      }));
    },
    [],
  );

  const deleteSharedAgenda = useCallback((scheduleId: string, agendaId: string) => {
    setState((s) => ({
      ...s,
      sharedSchedules: mapSharedSchedule(s.sharedSchedules, scheduleId, (sc) => ({
        ...sc,
        agenda: sc.agenda.filter((a) => a.id !== agendaId),
        updatedAt: todayKey(),
      })),
    }));
  }, []);

  const addSharedTask = useCallback(
    (scheduleId: string, task: Omit<TaskItem, 'id' | 'createdAt' | 'done'>) => {
      const item: TaskItem = {
        ...task,
        id: uid(),
        createdAt: todayKey(),
        done: false,
      };
      setState((s) => ({
        ...s,
        sharedSchedules: mapSharedSchedule(s.sharedSchedules, scheduleId, (sc) => ({
          ...sc,
          tasks: [item, ...sc.tasks],
          updatedAt: todayKey(),
        })),
      }));
    },
    [],
  );

  const updateSharedTask = useCallback(
    (scheduleId: string, taskId: string, patch: Partial<TaskItem>) => {
      setState((s) => ({
        ...s,
        sharedSchedules: mapSharedSchedule(s.sharedSchedules, scheduleId, (sc) => ({
          ...sc,
          tasks: sc.tasks.map((t) => (t.id === taskId ? { ...t, ...patch } : t)),
          updatedAt: todayKey(),
        })),
      }));
    },
    [],
  );

  const deleteSharedTask = useCallback((scheduleId: string, taskId: string) => {
    setState((s) => ({
      ...s,
      sharedSchedules: mapSharedSchedule(s.sharedSchedules, scheduleId, (sc) => ({
        ...sc,
        tasks: sc.tasks.filter((t) => t.id !== taskId),
        updatedAt: todayKey(),
      })),
    }));
  }, []);

  /**
   * Centang tugas di jadwal bersama — sinkron dua arah dengan sub-tugas
   * (pola yang sama seperti toggleTask, TETAPI tanpa streak: tugas
   * jadwal bersama tidak masuk hitungan streak tugas pribadi).
   */
  const toggleSharedTask = useCallback((scheduleId: string, taskId: string) => {
    setState((s) => ({
      ...s,
      sharedSchedules: mapSharedSchedule(s.sharedSchedules, scheduleId, (sc) => ({
        ...sc,
        tasks: sc.tasks.map((t) => {
          if (t.id !== taskId) return t;
          const done = !t.done;
          return { ...t, done, checklist: t.checklist.map((c) => ({ ...c, done })) };
        }),
        updatedAt: todayKey(),
      })),
    }));
  }, []);

  const toggleSharedSubtask = useCallback(
    (scheduleId: string, taskId: string, subtaskId: string) => {
      setState((s) => ({
        ...s,
        sharedSchedules: mapSharedSchedule(s.sharedSchedules, scheduleId, (sc) => ({
          ...sc,
          tasks: sc.tasks.map((t) => {
            if (t.id !== taskId) return t;
            const checklist = t.checklist.map((c) =>
              c.id === subtaskId ? { ...c, done: !c.done } : c,
            );
            // Semua sub-tugas tercentang -> tugas ikut tercentang;
            // ada yang dibatalkan -> tugas ikut tidak tercentang.
            const done =
              checklist.length === 0
                ? t.done
                : checklist.every((c) => c.done);
            return { ...t, checklist, done };
          }),
          updatedAt: todayKey(),
        })),
      }));
    },
    [],
  );

  const addSharedSubtask = useCallback(
    (scheduleId: string, taskId: string, label: string) => {
      const clean = label.trim();
      if (!clean) return;
      setState((s) => ({
        ...s,
        sharedSchedules: mapSharedSchedule(s.sharedSchedules, scheduleId, (sc) => ({
          ...sc,
          tasks: sc.tasks.map((t) =>
            t.id === taskId
              ? {
                  ...t,
                  // Sub-tugas baru belum selesai, jadi tugas belum tuntas.
                  done: false,
                  checklist: [...t.checklist, { id: uid(), label: clean, done: false }],
                }
              : t,
          ),
          updatedAt: todayKey(),
        })),
      }));
    },
    [],
  );

  const deleteSharedSubtask = useCallback(
    (scheduleId: string, taskId: string, subtaskId: string) => {
      setState((s) => ({
        ...s,
        sharedSchedules: mapSharedSchedule(s.sharedSchedules, scheduleId, (sc) => ({
          ...sc,
          tasks: sc.tasks.map((t) =>
            t.id === taskId
              ? { ...t, checklist: t.checklist.filter((c) => c.id !== subtaskId) }
              : t,
          ),
          updatedAt: todayKey(),
        })),
      }));
    },
    [],
  );

  /**
   * Impor jadwal dari tautan berbagi. Dibaca dari stateRef (bukan dari
   * closure setState) supaya id hasil impor bisa dikembalikan secara
   * sinkron — pemanggil (deep link) langsung menavigasi ke tabel jadwal
   * yang baru diimpor. Jadwal dengan nama + pembuat yang sama DITIMPA
   * isinya, bukan diduplikat.
   */
  const importSharedSchedule = useCallback(
    (decoded: DecodedSharedSchedule, sourceLink: string): string => {
      const now = todayKey();
      const list = stateRef.current.importedSchedules ?? [];
      const existing = list.find(
        (im) => im.name === decoded.name && im.sharedBy === decoded.sharedBy,
      );
      const agenda: AgendaItem[] = decoded.agenda.map((a) => ({ ...a, id: uid() }));
      const tasks: TaskItem[] = decoded.tasks.map((t) => ({
        ...t,
        id: uid(),
        createdAt: now,
        checklist: t.checklist.map((c) => ({ ...c, id: uid() })),
      }));
      if (existing) {
        setState((s) => ({
          ...s,
          importedSchedules: (s.importedSchedules ?? []).map((im) =>
            im.id === existing.id
              ? { ...im, agenda, tasks, importedAt: now, sourceLink }
              : im,
          ),
        }));
        return existing.id;
      }
      const id = uid();
      const item: ImportedSchedule = {
        id,
        name: decoded.name,
        sharedBy: decoded.sharedBy,
        agenda,
        tasks,
        importedAt: now,
        sourceLink,
      };
      setState((s) => ({
        ...s,
        importedSchedules: [item, ...(s.importedSchedules ?? [])],
      }));
      return id;
    },
    [],
  );

  const deleteImportedSchedule = useCallback((id: string) => {
    setState((s) => ({
      ...s,
      importedSchedules: (s.importedSchedules ?? []).filter((im) => im.id !== id),
    }));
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

  /**
   * Hapus SEMUA data akun yang sedang aktif (agenda/tugas/catatan/
   * streak). Hanya menghapus data akun ini — data akun lain di kunci
   * datanya masing-masing TIDAK ikut terhapus (revisi v2.1.3).
   */
  const clearAll = useCallback(() => {
    const empty: ZeitplanState = {
      ...EMPTY_STATE,
      userName: state.userName,
      seededAt: todayKey(),
    };
    setState(empty);
    if (account) {
      AsyncStorage.setItem(dataKeyRef.current, JSON.stringify(empty)).catch(
        () => undefined,
      );
    }
  }, [state.userName, account]);

  /**
   * Pulihkan data dari file cadangan: ganti seluruh state akun aktif
   * dengan state hasil parse (sudah divalidasi di backup.ts).
   * Normalisasi diterapkan (field jadwal bersama + sampah lama)
   * supaya data lama dari file tetap aman. Efek simpan otomatis
   * menulis state baru ini ke kunci data akun aktif.
   */
  const importState = useCallback((next: ZeitplanState) => {
    const cleaned = withSharingDefaults({
      ...next,
      notes: purgeOldTrash(next.notes ?? []),
    });
    setState(cleaned);
  }, []);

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
    createSharedSchedule,
    updateSharedSchedule,
    deleteSharedSchedule,
    addSharedAgenda,
    updateSharedAgenda,
    deleteSharedAgenda,
    addSharedTask,
    updateSharedTask,
    deleteSharedTask,
    toggleSharedTask,
    toggleSharedSubtask,
    addSharedSubtask,
    deleteSharedSubtask,
    importSharedSchedule,
    deleteImportedSchedule,
    addNote,
    updateNote,
    deleteNote,
    restoreNote,
    deleteNoteForever,
    toggleNoteLock,
    clearAll,
    importState,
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
