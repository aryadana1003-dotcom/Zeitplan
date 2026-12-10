import React, { useMemo, useRef, useState } from 'react';
import {
  Alert,
  Dimensions,
  FlatList,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { captureRef } from 'react-native-view-shot';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Download,
  Plus,
  Table2,
  Trash2,
  Users,
} from 'lucide-react-native';
import { CATEGORIES, useTheme, useZeitplan } from '../lib/store';
import { errorMessage, isNativeModuleMissingError, saveImageToGallery, shareImage } from '../lib/saveImage';
import { exportScheduleToExcel, type ExcelScheduleRow } from '../lib/excelExport';
import { agendasOnDate, agendasOnWeekdayThisWeek } from '../lib/agenda';
import {
  addDaysKey,
  dayNameLong,
  dayNameShort,
  formatDateLong,
  formatDateShort,
  pad,
  parseKey,
  timeToMinutes,
  todayKey,
  todayWeekday,
} from '../lib/dates';
import { AGENDA_REMINDER_OPTIONS, categoryColor, categoryOnColor } from '../types';
import type { AgendaItem, AgendaReminder, Category } from '../types';
import {
  FONT,
  BLUE,
  BLUE_LIGHT,
  Card,
  CategoryChip,
  CenteredModal,
  EmptyState,
  PrimaryButton,
  PriorityBadge,
  SectionTitle,
  TAB_BAR_CLEARANCE,
} from '../components/ui';
import { TimeField } from '../components/pickers';

const SCREEN_WIDTH = Dimensions.get('window').width;
/** Lebar satu halaman bulan = lebar layar − padding root (16×2) −
// padding kartu kalender (16×2). Dulu memakai SCREEN_WIDTH − 32
// sehingga kolom terakhir (Minggu) terpotong di tepi kanan. */
const MONTH_WIDTH = SCREEN_WIDTH - 64;

interface MonthItem {
  year: number;
  month: number; // 0-11
}

function buildMonths(): MonthItem[] {
  const now = new Date();
  const out: MonthItem[] = [];
  for (let offset = -6; offset <= 6; offset++) {
    const d = new Date(now.getFullYear(), now.getMonth() + offset, 1);
    out.push({ year: d.getFullYear(), month: d.getMonth() });
  }
  return out;
}

const MONTHS_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

/**
 * Palet TERANG eksplisit untuk tabel mingguan: tabel SELALU tampil
 * putih (latar putih, teks gelap) walau aplikasi sedang mode gelap —
 * supaya chip status (mis. "Terjadwal") tetap terbaca. Laporan arya
 * 2026-12-08: di mode gelap, chip "Terjadwal" biru di atas biru hampir
 * tidak terbaca. Semua warna di dalam pop-up tabel memakai LIGHT_TABLE,
 * bukan `theme`.
 */
const LIGHT_TABLE = {
  card: '#FFFFFF',
  text: '#03195b',
  muted: '#4B5E80',
  border: '#D7E3F7',
  rowAlt: '#F1F5FE',
  headerText: '#FFFFFF',
};

/** Pilihan lebar (resolusi) unduhan PNG tabel, diatur manual. */
const PNG_WIDTHS = [720, 1080, 1440] as const;

/**
 * Lebar penuh tabel mingguan (piksel) — dipakai View penangkap PNG dan
 * hitung tinggi tangkapan. Revisi v2.1.7: melebar dari 640 ke 800 karena
 * tambah 2 kolom (Lokasi + Pesan).
 */
const TABLE_WIDTH = 800;

export default function ScheduleScreen({
  onOpenSharing,
}: {
  /**
   * Dipanggil saat pengguna memilih salah satu pilihan di pop-up
   * "Jadwal bersama" — Shell (App.tsx) membuka halaman berbagi
   * dengan tampilan awal yang sesuai ('mine' / 'imported').
   */
  onOpenSharing?: (view: 'mine' | 'imported') => void;
}) {
  const { state, addAgenda, updateAgenda, deleteAgenda } = useZeitplan();
  const { theme, isDark } = useTheme();
  const [selectedDay, setSelectedDay] = useState<number>(todayWeekday());
  const [agendaModal, setAgendaModal] = useState<{
    dateKey: string | null;
    day: number;
    /** Bila terisi, pop-up dalam mode EDIT agenda ini. */
    editId?: string;
  } | null>(null);
  const [dayDetail, setDayDetail] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AgendaItem | null>(null);
  const [weekTableOpen, setWeekTableOpen] = useState(false);
  /** Pop-up "Jadwal bersama" — dua pilihan: buat / lihat yang dibagikan. */
  const [sharingChoiceOpen, setSharingChoiceOpen] = useState(false);
  // Unduh tabel mingguan sebagai PNG (react-native-view-shot).
  // Ref bertipe `any`: @types/react-native 0.73 mendeklarasikan View
  // sebagai ForwardRefExoticComponent sehingga `useRef<View>` terurai
  // ke tipe komponen, bukan instance — captureRef menolaknya.
  const tableShotRef = useRef<any>(null);
  const tableHeightRef = useRef(0);
  const [pngWidth, setPngWidth] = useState<number>(1080);
  const [pngBusy, setPngBusy] = useState(false);
  const [excelBusy, setExcelBusy] = useState(false);
  const [title, setTitle] = useState('');
  const [start, setStart] = useState('09:00');
  const [end, setEnd] = useState('10:00');
  const [category, setCategory] = useState<Category>('Kerja');
  /**
   * Pesan agenda (opsional) + pengingat notifikasi per-agenda
   * (revisi v2.1.3, permintaan arya item 5). Default pengingat:
   * '1h' (1 jam sebelumnya) — sama dengan perilaku lama.
   */
  const [note, setNote] = useState('');
  // Lokasi agenda (opsional) — revisi v2.1.7.
  const [location, setLocation] = useState('');
  const [reminder, setReminder] = useState<AgendaReminder>('1h');
  /**
   * "Terapkan ke semua [nama hari] yang sama" (revisi v2.1.2, permintaan
   * arya): default MATI — agenda hanya berlaku di SATU tanggal (tanggal
   * yang dipilih di kalender, atau kemunculan hari itu berikutnya bila
   * dibuat dari baris hari). Bila MENYALA, agenda berulang tiap minggu
   * di hari itu (perilaku lama). Sebelum revisi ini, agenda dari baris
   * hari SELALU berulang tiap minggu tanpa pilihan.
   */
  const [applyToAll, setApplyToAll] = useState(false);

  /**
   * Kemunculan hari `day` (Senin=0) berikutnya: minggu ini bila tanggalnya
   * belum lewat, kalau tidak minggu depan. Dipakai sebagai tanggal tunggal
   * saat toggle "semua hari yang sama" MATI dan agenda dibuat dari baris hari.
   */
  const nextOccurrenceKey = (day: number): string => {
    const monday = addDaysKey(todayKey(), -todayWeekday());
    const thisWeek = addDaysKey(monday, day);
    return thisWeek >= todayKey() ? thisWeek : addDaysKey(thisWeek, 7);
  };

  /** Geser jam "HH:MM" sebanyak `minutes` menit (dijepit 00:00–23:59). */
  const shiftTime = (hhmm: string, minutes: number): string => {
    const total = Math.max(0, Math.min(24 * 60 - 1, timeToMinutes(hhmm) + minutes));
    return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
  };

  /**
   * Saat jam mulai diubah: bila jam selesai jadi lebih awal / sama dengan
   * jam mulai, geser otomatis ke 1 jam setelah jam mulai. Inilah penyebab
   * pesan "Jam tidak valid" yang dikeluhkan arya: jam selesai default
   * 10:00 langsung menjadi tidak valid begitu jam mulai diubah ke
   * (mis.) 19:00, padahal pengguna belum menyentuh jam selesai.
   * Dengan penyesuaian ini, pesan itu hanya muncul bila pengguna
   * SENGAJA mengatur jam selesai sebelum jam mulai.
   */
  const onStartChange = (v: string) => {
    setStart(v);
    if (timeToMinutes(end) <= timeToMinutes(v)) {
      setEnd(shiftTime(v, 60));
    }
  };

  // Kalender HANYA tampil BULAN (segmen Tahun/Minggu/Hari dihapus
  // atas permintaan arya, 2026-12-07). Tanggal yang dipilih ditandai
  // lingkaran biru penuh; default = hari ini.
  const [selectedDate, setSelectedDate] = useState<string>(todayKey());
  const [monthIndex, setMonthIndex] = useState(6);

  const months = useMemo(buildMonths, []);
  const monthListRef = useRef<FlatList<MonthItem> | null>(null);

  // Daftar agenda hari yang dipilih (minggu ini): agenda bertanggal
  // hari itu ATAU agenda berulang mingguan di hari itu. Sebelumnya
  // filter memakai `!a.date`, sehingga agenda yang dibuat lewat
  // kalender (bertanggal) TIDAK PERNAH tampil di daftar ini (bug
  // 2026-12-08) — hanya lewat titik kalender & pop-up detail tanggal.
  const dayAgenda = useMemo(
    () =>
      agendasOnWeekdayThisWeek(state.agenda, selectedDay).sort(
        (a, b) => timeToMinutes(a.start) - timeToMinutes(b.start),
      ),
    [state.agenda, selectedDay],
  );

  const taskDates = useMemo(
    () => new Set(state.tasks.map((t) => t.deadline)),
    [state.tasks],
  );

  /** Semua agenda pada tanggal tertentu (ber-tanggal + berulang mingguan). */
  const agendasOnDateFor = (dateKey: string): AgendaItem[] =>
    agendasOnDate(state.agenda, dateKey).sort(
      (a, b) => timeToMinutes(a.start) - timeToMinutes(b.start),
    );

  const hasAgendaOn = (dateKey: string): boolean => agendasOnDateFor(dateKey).length > 0;

  const openAgendaForDay = (day: number) => {
    setTitle('');
    setLocation('');
    setNote('');
    setReminder('1h');
    setStart('09:00');
    setEnd('10:00');
    setCategory('Kerja');
    setApplyToAll(false);
    setAgendaModal({ dateKey: null, day });
  };

  const openAgendaForDate = (dateKey: string) => {
    const d = parseKey(dateKey);
    const day = (d.getDay() + 6) % 7; // Senin=0
    setTitle('');
    setLocation('');
    setNote('');
    setReminder('1h');
    setStart('09:00');
    setEnd('10:00');
    setCategory('Kerja');
    setApplyToAll(false);
    setAgendaModal({ dateKey, day });
  };

  /** Buka pop-up dalam mode EDIT dengan field terisi data lama. */
  const openEditAgenda = (a: AgendaItem) => {
    setTitle(a.title);
    setLocation(a.location ?? '');
    setNote(a.note ?? '');
    setReminder(a.reminder ?? '1h');
    setStart(a.start);
    setEnd(a.end);
    setCategory(a.category);
    // Agenda berulang (tanpa tanggal) -> toggle menyala; bertanggal -> mati.
    setApplyToAll(!a.date);
    setAgendaModal({ dateKey: a.date ?? null, day: a.day, editId: a.id });
  };

  /** Ketuk tanggal: tandai sebagai tanggal terpilih, lalu tampilkan
      daftar agendanya + tombol tambah (juga bisa edit dari sana). */
  const onDatePress = (dateKey: string) => {
    setSelectedDate(dateKey);
    setDayDetail(dateKey);
  };

  const submitAgenda = () => {
    if (!title.trim() || !agendaModal) return;
    if (timeToMinutes(end) <= timeToMinutes(start)) {
      Alert.alert('Jam tidak valid', 'Jam selesai harus setelah jam mulai.');
      return;
    }
    // Tanggal agenda mengikuti toggle "semua hari yang sama":
    // - MATI: satu tanggal saja — tanggal yang dipilih di kalender, atau
    //   kemunculan hari itu berikutnya bila dibuat dari baris hari.
    // - MENYALA: tanpa tanggal (berulang tiap minggu di hari itu).
    // Saat edit, agenda bertanggal yang toggle-nya dimatikan tetap memakai
    // tanggal asalnya.
    const date = applyToAll
      ? undefined
      : (agendaModal.dateKey ?? nextOccurrenceKey(agendaModal.day));
    if (agendaModal.editId) {
      updateAgenda(agendaModal.editId, {
        title: title.trim(),
        category,
        day: agendaModal.day,
        start,
        end,
        date,
        location: location.trim() ? location.trim() : undefined,
        note: note.trim() ? note.trim() : undefined,
        reminder,
      });
    } else {
      addAgenda({
        title: title.trim(),
        category,
        day: agendaModal.day,
        start,
        end,
        date,
        location: location.trim() ? location.trim() : undefined,
        note: note.trim() ? note.trim() : undefined,
        reminder,
      });
    }
    setAgendaModal(null);
    setDayDetail(null);
    setTitle('');
    setLocation('');
    setNote('');
  };

  const scrollToMonth = (idx: number) => {
    const clamped = Math.max(0, Math.min(months.length - 1, idx));
    try {
      monthListRef.current?.scrollToIndex({ index: clamped, animated: true });
    } catch {
      monthListRef.current?.scrollToOffset({ offset: clamped * MONTH_WIDTH, animated: true });
    }
    setMonthIndex(clamped);
  };

  /**
   * Unduh SELURUH tabel mingguan sebagai PNG ke galeri. Yang ditangkap
   * adalah View isi tabel (lebar penuh 640, BUKAN ScrollView-nya) —
   * jadi PNG memuat semua kolom & baris, bukan hanya bagian yang
   * terlihat di layar. `collapsable={false}` wajib di Android supaya
   * view bisa ditangkap. Resolusi (lebar px) dipilih manual; tinggi
   * dihitung proporsional dari tinggi tabel yang terukur.
   * Penyimpanan memakai helper bersama (saveImage.ts): bila simpan
   * gagal, pesan error aslinya ditampilkan + ditawarkan "Bagikan".
   * Pesan "belum bisa" HANYA muncul bila modul native
   * memang tidak ada (revisi v2.1.2 — sebelumnya SEMUA error
   * penangkapan menampilkan pesan itu, termasuk di aplikasi).
   */
  const downloadTablePng = async () => {
    if (!tableShotRef.current) return;
    if (tableHeightRef.current <= 0) {
      Alert.alert('Tabel belum siap', 'Tunggu sebentar lalu coba unduh lagi.');
      return;
    }
    setPngBusy(true);
    try {
      const uri = await captureRef(tableShotRef, {
        format: 'png',
        quality: 1,
        width: pngWidth,
        height: Math.round((pngWidth * tableHeightRef.current) / TABLE_WIDTH),
      });
      const result = await saveImageToGallery(uri);
      if (result.ok) {
        Alert.alert(
          'Tabel tersimpan',
          `Tabel mingguan (${pngWidth} px) tersimpan di galeri.`,
          [
            { text: 'Tutup', style: 'cancel' },
            {
              text: 'Bagikan',
              onPress: () => {
                void (async () => {
                  const r = await shareImage(uri, 'Bagikan tabel mingguan');
                  if (!r.ok) {
                    Alert.alert('Gagal membagikan', `${r.error ?? 'Tabel tidak bisa dibagikan.'} Coba lagi.`);
                  }
                })();
              },
            },
          ],
        );
        return;
      }
      if (result.reason === 'permission') {
        Alert.alert(
          'Izin galeri dibutuhkan',
          'Izinkan Zeitplan mengakses galeri supaya tabel bisa disimpan sebagai PNG.',
        );
        return;
      }
      if (result.reason === 'unavailable') {
        Alert.alert(
          'Unduh PNG belum bisa di sini',
          'Penangkapan gambar tidak tersedia di perangkat ini. Coba lagi nanti.',
        );
        return;
      }
      Alert.alert(
        'Gagal menyimpan',
        `Tabel tidak bisa disimpan.${result.error ? ` (${result.error})` : ''} Coba lagi, atau bagikan saja.`,
        [
          { text: 'Tutup', style: 'cancel' },
          {
            text: 'Bagikan',
            onPress: () => {
              void (async () => {
                const r = await shareImage(uri, 'Bagikan tabel mingguan');
                if (!r.ok) {
                  Alert.alert('Gagal membagikan', `${r.error ?? 'Tabel tidak bisa dibagikan.'} Coba lagi.`);
                }
              })();
            },
          },
        ],
      );
    } catch (err) {
      if (isNativeModuleMissingError(err)) {
        Alert.alert(
          'Unduh PNG belum bisa di sini',
          'Penangkapan gambar tidak tersedia di perangkat ini. Coba lagi nanti.',
        );
      } else {
        Alert.alert('Gagal mengunduh', `Tabel tidak bisa ditangkap. (${errorMessage(err)}) Coba lagi.`);
      }
    } finally {
      setPngBusy(false);
    }
  };

  /**
   * Unduh tabel mingguan sebagai file Excel (.xlsx) lewat lembar berbagi
   * sistem. Isi Excel = seluruh baris tabel minggu ini (semua hari).
   * Revisi v2.1.7.
   */
  const downloadTableExcel = async () => {
    setExcelBusy(true);
    try {
      const excelRows: ExcelScheduleRow[] = [];
      for (const row of weekRows) {
        for (const item of row.items) {
          excelRows.push({
            date: `${dayNameShort(row.day)} ${formatDateShort(row.dateKey)}`,
            time: item.time,
            title: item.title,
            location: item.location,
            message: item.message,
            priority: item.priority ?? '—',
            status: item.status,
          });
        }
      }
      const result = await exportScheduleToExcel(excelRows, 'Tabel Mingguan');
      if (!result.ok) {
        Alert.alert('Gagal mengunduh Excel', `${result.error ?? 'Tabel tidak bisa dibuat.'} Coba lagi.`);
      }
    } finally {
      setExcelBusy(false);
    }
  };

  // Minggu ini (Senin-Minggu) untuk tabel mingguan.
  const weekDays = useMemo(() => {
    const monday = addDaysKey(todayKey(), -todayWeekday());
    return Array.from({ length: 7 }, (_, i) => addDaysKey(monday, i));
  }, []);

  const weekRows = useMemo(() => {
    return weekDays.map((dateKey) => {
      const d = parseKey(dateKey);
      const day = (d.getDay() + 6) % 7;
      const agendaRows = state.agenda
        .filter((a) => a.date === dateKey || (!a.date && a.day === day))
        .map((a) => ({
          id: `a-${a.id}`,
          time: `${a.start}–${a.end}`,
          timeSort: timeToMinutes(a.start),
          title: a.title,
          category: a.category,
          priority: null as string | null,
          status: 'Terjadwal',
          done: false,
          location: a.location ?? '',
          message: a.note ?? '',
        }));
      const taskRows = state.tasks
        .filter((t) => t.deadline === dateKey)
        .map((t) => ({
          id: `t-${t.id}`,
          time: t.time,
          timeSort: timeToMinutes(t.time),
          title: t.title,
          category: t.category,
          priority: t.priority,
          status: t.done ? 'Selesai' : dateKey < todayKey() ? 'Terlewat' : 'Belum',
          done: t.done,
          // Tugas tidak punya lokasi/pesan — tampil "—" di tabel & Excel.
          location: '',
          message: '',
        }));
      const items = [...agendaRows, ...taskRows].sort((a, b) => a.timeSort - b.timeSort);
      return { dateKey, day, items };
    });
  }, [weekDays, state.agenda, state.tasks]);

  const renderMonth = ({ item }: { item: MonthItem }) => {
    const { year, month } = item;
    const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7; // Senin=0
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();
    // Sel kalender: tanggal bulan sebelumnya (redup) di awal, tanggal
    // bulan ini, lalu tanggal bulan berikutnya (redup) sampai genap
    // jumlah minggu — seperti kalender referensi (Feb 2026).
    const cells: { day: number; key: string; inMonth: boolean }[] = [];
    for (let i = 0; i < firstWeekday; i++) {
      const day = daysInPrevMonth - firstWeekday + 1 + i;
      const d = new Date(year, month - 1, day);
      cells.push({ day, key: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(day)}`, inMonth: false });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      cells.push({ day, key: `${year}-${pad(month + 1)}-${pad(day)}`, inMonth: true });
    }
    let nextDay = 1;
    while (cells.length % 7 !== 0) {
      const d = new Date(year, month + 1, nextDay);
      cells.push({ day: nextDay, key: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(nextDay)}`, inMonth: false });
      nextDay += 1;
    }
    return (
      <View style={{ width: MONTH_WIDTH }}>
        <View style={styles.monthGrid}>
          {['S', 'S', 'R', 'K', 'J', 'S', 'M'].map((d, i) => (
            <Text key={i} style={[styles.calHead, { color: theme.muted }]}>{d}</Text>
          ))}
          {cells.map((cell) => {
            const { day, key, inMonth } = cell;
            const hasTask = taskDates.has(key);
            const hasAgenda = hasAgendaOn(key);
            const isTodayCell = key === todayKey();
            const isSelected = key === selectedDate;
            return (
              <TouchableOpacity
                key={key}
                style={styles.calCell}
                onPress={() => onDatePress(key)}
                accessibilityLabel={`Tanggal ${day} ${MONTHS_ID[month]}`}>
                {/* Tanggal terpilih = lingkaran penuh biru (angka putih),
                    seperti kalender referensi. Hari ini (bila tidak
                    dipilih) ditandai cincin biru. */}
                <View
                  style={[
                    styles.calCircle,
                    isSelected ? { backgroundColor: BLUE } : undefined,
                    !isSelected && isTodayCell ? { borderColor: BLUE, borderWidth: 1.5 } : undefined,
                  ]}>
                  <Text
                    style={[
                      styles.calDay,
                      { color: isSelected ? '#fff' : inMonth ? theme.text : theme.muted },
                      isSelected || isTodayCell ? styles.calDayBold : undefined,
                    ]}>
                    {day}
                  </Text>
                </View>
                <View style={styles.calDots}>
                  {hasTask ? <View style={[styles.calDot, { backgroundColor: BLUE }]} /> : null}
                  {hasAgenda ? <View style={[styles.calDot, { backgroundColor: '#22C55E' }]} /> : null}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    );
  };

  const inputStyle = {
    backgroundColor: theme.inputBg,
    borderColor: theme.border,
    color: theme.text,
  };

  const currentMonth = months[monthIndex] ?? months[6];
  const dayDetailAgendas = dayDetail ? agendasOnDateFor(dayDetail) : [];

  return (
    <ScrollView style={styles.root} showsVerticalScrollIndicator={false}>
      {/* Tombol Jadwal bersama — selalu tampil (revisi v2.1.3):
          membuka pop-up dengan dua pilihan: buat jadwal bersama atau
          lihat jadwal yang dibagikan. */}
      <TouchableOpacity
        style={[styles.sharedButton, { backgroundColor: theme.blueSoft, borderColor: BLUE }]}
        onPress={() => setSharingChoiceOpen(true)}
        accessibilityLabel="Jadwal bersama">
        <Users size={20} color={theme.accent} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.sharedTitle, { color: theme.text }]}>Jadwal bersama</Text>
          <Text style={[styles.sharedSub, { color: theme.muted }]}>
            Buat jadwal untuk dibagikan, atau lihat yang dibagikan kepadamu
          </Text>
        </View>
      </TouchableOpacity>

      <SectionTitle
        title="Jadwal mingguan"
        subtitle="Pilih hari, lihat agenda, tambah yang baru."
        action={
          <TouchableOpacity
            style={[styles.tableButton, { backgroundColor: theme.card, borderColor: theme.glassBorder }]}
            onPress={() => setWeekTableOpen(true)}
            accessibilityLabel="Lihat tabel mingguan">
            <Table2 size={18} color={theme.accent} />
            <Text style={[styles.tableButtonText, { color: theme.accent }]}>Tabel</Text>
          </TouchableOpacity>
        }
      />
      <View style={styles.dayRow}>
        {[0, 1, 2, 3, 4, 5, 6].map((d) => (
          <TouchableOpacity
            key={d}
            style={[
              styles.dayButton,
              {
                backgroundColor: selectedDay === d ? BLUE : theme.card,
                borderColor: selectedDay === d ? BLUE : theme.glassBorder,
              },
            ]}
            onPress={() => setSelectedDay(d)}>
            <Text
              style={[
                styles.dayButtonText,
                { color: selectedDay === d ? '#fff' : theme.text },
              ]}>
              {dayNameShort(d)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={[styles.dayTitle, { color: theme.text }]}>{dayNameLong(selectedDay)}</Text>
      {dayAgenda.length === 0 ? (
        <EmptyState
          icon={<CalendarDays size={40} color={theme.muted} />}
          title="Belum ada agenda"
          subtitle="Tambah agenda untuk hari ini."
        />
      ) : (
        dayAgenda.map((a) => (
          <TouchableOpacity
            key={a.id}
            onPress={() => openEditAgenda(a)}
            accessibilityLabel={`Ubah agenda ${a.title}`}
            activeOpacity={0.85}>
            <Card style={[styles.agendaCard, { borderLeftColor: categoryColor(a.category, isDark), borderLeftWidth: 4 }]}>
              <View style={styles.agendaRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.agendaTitle, { color: theme.text }]}>{a.title}</Text>
                  <Text style={[styles.agendaMeta, { color: theme.muted }]}>
                    {a.start}–{a.end}
                    {a.location ? ` · ${a.location}` : ''}
                  </Text>
                  {a.note ? (
                    <Text style={[styles.agendaNote, { color: theme.muted }]} numberOfLines={2}>
                      {a.note}
                    </Text>
                  ) : null}
                  <CategoryChip category={a.category} />
                </View>
                <TouchableOpacity
                  onPress={() => setDeleteTarget(a)}
                  accessibilityLabel="Hapus agenda">
                  <Trash2 size={20} color={theme.danger} />
                </TouchableOpacity>
              </View>
            </Card>
          </TouchableOpacity>
        ))
      )}

      <View style={{ marginTop: 12 }}>
        <PrimaryButton
          label="Tambah agenda"
          icon={<Plus size={18} color="#fff" />}
          onPress={() => openAgendaForDay(selectedDay)}
        />
      </View>

      <SectionTitle title="Kalender" subtitle="Geser kiri-kanan untuk bulan lain. Ketuk tanggal untuk melihat agenda." />

      {/* Kartu kalender — hanya tampilan bulan */}
      <Card style={styles.calCard}>
        <View style={styles.calNav}>
          <TouchableOpacity
            style={[styles.navButton, { backgroundColor: theme.chipBg }]}
            onPress={() => scrollToMonth(monthIndex - 1)}
            accessibilityLabel="Bulan sebelumnya">
            <ChevronLeft size={20} color={theme.text} />
          </TouchableOpacity>
          <Text style={[styles.calTitle, { color: theme.text }]}>
            {`${MONTHS_ID[currentMonth.month]} ${currentMonth.year}`}
          </Text>
          <TouchableOpacity
            style={[styles.navButton, { backgroundColor: theme.chipBg }]}
            onPress={() => scrollToMonth(monthIndex + 1)}
            accessibilityLabel="Bulan berikutnya">
            <ChevronRight size={20} color={theme.text} />
          </TouchableOpacity>
        </View>

        <FlatList
          ref={monthListRef}
          data={months}
          horizontal
          showsHorizontalScrollIndicator={false}
          decelerationRate="fast"
          snapToInterval={MONTH_WIDTH}
          snapToAlignment="center"
          disableIntervalMomentum
          initialScrollIndex={6}
          getItemLayout={(_data, index) => ({
            length: MONTH_WIDTH,
            offset: MONTH_WIDTH * index,
            index,
          })}
          keyExtractor={(m) => `${m.year}-${m.month}`}
          renderItem={renderMonth}
          onMomentumScrollEnd={(e) => {
            const idx = Math.round(e.nativeEvent.contentOffset.x / MONTH_WIDTH);
            setMonthIndex(Math.max(0, Math.min(months.length - 1, idx)));
          }}
          onScrollToIndexFailed={(info) => {
            monthListRef.current?.scrollToOffset({
              offset: info.index * MONTH_WIDTH,
              animated: false,
            });
          }}
          style={styles.monthList}
        />

        <Text style={[styles.calLegend, { color: theme.muted }]}>
          Ketuk tanggal untuk melihat agenda · Titik biru = deadline tugas · Titik hijau = ada agenda
        </Text>
      </Card>
      <View style={{ height: TAB_BAR_CLEARANCE }} />

      {/* Detail tanggal: daftar agenda + tombol tambah */}
      <CenteredModal visible={dayDetail !== null} onClose={() => setDayDetail(null)}>
        <Text style={[styles.modalTitle, { color: theme.text }]}>
          {dayDetail ? formatDateLong(dayDetail) : ''}
        </Text>
        {dayDetailAgendas.length === 0 ? (
          <Text style={[styles.modalSub, { color: theme.muted }]}>
            Belum ada agenda di tanggal ini.
          </Text>
        ) : (
          dayDetailAgendas.map((a) => (
            <TouchableOpacity
              key={a.id}
              onPress={() => {
                setDayDetail(null);
                openEditAgenda(a);
              }}
              accessibilityLabel={`Ubah agenda ${a.title}`}
              activeOpacity={0.85}>
              <View
                style={[styles.dayAgendaRow, { borderColor: theme.border }]}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.agendaTitle, { color: theme.text }]}>{a.title}</Text>
                  <Text style={[styles.agendaMeta, { color: theme.muted }]}>
                    {a.start}–{a.end} · {a.category}
                  </Text>
                  {a.note ? (
                    <Text style={[styles.agendaNote, { color: theme.muted }]} numberOfLines={2}>
                      {a.note}
                    </Text>
                  ) : null}
                </View>
                <TouchableOpacity
                  onPress={() => {
                    setDayDetail(null);
                    setDeleteTarget(a);
                  }}
                  accessibilityLabel="Hapus agenda">
                  <Trash2 size={18} color={theme.danger} />
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          ))
        )}
        <View style={{ marginTop: 14 }}>
          <PrimaryButton
            label="Tambah agenda"
            icon={<Plus size={18} color="#fff" />}
            onPress={() => {
              if (dayDetail) {
                const keep = dayDetail;
                setDayDetail(null);
                openAgendaForDate(keep);
              }
            }}
          />
        </View>
      </CenteredModal>

      {/* Konfirmasi hapus agenda */}
      <CenteredModal visible={deleteTarget !== null} onClose={() => setDeleteTarget(null)}>
        <Text style={[styles.modalTitle, { color: theme.text, textAlign: 'center' }]}>
          Hapus agenda ini?
        </Text>
        <Text style={[styles.modalSub, { color: theme.muted, textAlign: 'center' }]}>
          {deleteTarget ? `"${deleteTarget.title}"` : ''}
        </Text>
        <View style={styles.confirmRow}>
          <TouchableOpacity
            style={[styles.confirmButton, { backgroundColor: theme.chipBg }]}
            onPress={() => setDeleteTarget(null)}>
            <Text style={[styles.confirmText, { color: theme.text }]}>Tidak</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.confirmButton, { backgroundColor: theme.danger }]}
            onPress={() => {
              if (deleteTarget) deleteAgenda(deleteTarget.id);
              setDeleteTarget(null);
            }}>
            <Text style={[styles.confirmText, { color: '#fff' }]}>Ya, hapus</Text>
          </TouchableOpacity>
        </View>
      </CenteredModal>

      {/* Pop-up tambah / ubah agenda: yang diketik hanya judul; jam dipilih dari picker. */}
      <CenteredModal visible={agendaModal !== null} onClose={() => setAgendaModal(null)}>
        <Text style={[styles.modalTitle, { color: theme.text }]}>
          {agendaModal?.editId
            ? 'Ubah agenda'
            : `Tambah agenda — ${
                agendaModal?.dateKey
                  ? formatDateLong(agendaModal.dateKey)
                  : dayNameLong(agendaModal?.day ?? selectedDay)
              }`}
        </Text>
        <TextInput
          style={[styles.input, inputStyle]}
          placeholder="Judul agenda, contoh: Rapat Proyek"
          placeholderTextColor={theme.muted}
          value={title}
          onChangeText={setTitle}
        />
        {/* Lokasi agenda (opsional) — revisi v2.1.7, di antara judul dan pesan. */}
        <TextInput
          style={[styles.input, inputStyle]}
          placeholder="Lokasi (opsional), contoh: Lab Komputer 2"
          placeholderTextColor={theme.muted}
          value={location}
          onChangeText={setLocation}
        />
        {/* Pesan agenda (opsional) — revisi v2.1.3, permintaan arya item 5. */}
        <TextInput
          style={[styles.input, inputStyle, styles.noteInput]}
          placeholder="Pesan (opsional), contoh: Bawa laptop dan charger"
          placeholderTextColor={theme.muted}
          value={note}
          onChangeText={setNote}
          multiline
          numberOfLines={2}
        />
        <View style={styles.timeRow}>
          <View style={{ flex: 1 }}>
            <TimeField label="Jam mulai" value={start} onChange={onStartChange} />
          </View>
          <View style={{ flex: 1 }}>
            <TimeField label="Jam selesai" value={end} onChange={setEnd} />
          </View>
        </View>
        {/* Terapkan ke semua hari yang sama — default MATI (hanya tanggal ini). */}
        <View style={[styles.applyRow, { borderColor: theme.border }]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.applyLabel, { color: theme.text }]}>
              Terapkan ke semua {dayNameLong(agendaModal?.day ?? selectedDay)} yang sama
            </Text>
            <Text style={[styles.applySub, { color: theme.muted }]}>
              {applyToAll
                ? 'Agenda berulang tiap minggu di hari ini.'
                : 'Hanya di satu tanggal ini saja.'}
            </Text>
          </View>
          <Switch
            value={applyToAll}
            onValueChange={setApplyToAll}
            trackColor={{ false: theme.border, true: BLUE }}
          />
        </View>
        <Text style={[styles.formLabel, { color: theme.muted }]}>Kategori</Text>
        <View style={styles.chipRow}>
          {CATEGORIES.map((c) => (
            <TouchableOpacity
              key={c}
              style={[styles.catButton, { backgroundColor: category === c ? categoryColor(c, isDark) : theme.chipBg }]}
              onPress={() => setCategory(c)}>
              <Text style={[styles.catButtonText, { color: category === c ? categoryOnColor(c, isDark) : theme.text }]}>{c}</Text>
            </TouchableOpacity>
          ))}
        </View>
        {/* Pengingat notifikasi agenda — revisi v2.1.3, permintaan arya item 5.
            Default '1h' (1 jam sebelumnya); 'off' = tidak ada notifikasi. */}
        <Text style={[styles.formLabel, { color: theme.muted }]}>Pengingat notifikasi</Text>
        <View style={styles.chipRow}>
          {AGENDA_REMINDER_OPTIONS.map((o) => (
            <TouchableOpacity
              key={o.value}
              style={[styles.catButton, { backgroundColor: reminder === o.value ? BLUE : theme.chipBg }]}
              onPress={() => setReminder(o.value)}>
              <Text style={[styles.catButtonText, { color: reminder === o.value ? '#FFFFFF' : theme.text }]}>
                {o.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        <View style={{ marginTop: 12 }}>
          <PrimaryButton
            label={agendaModal?.editId ? 'Perbarui agenda' : 'Simpan agenda'}
            onPress={submitAgenda}
          />
        </View>
        {agendaModal?.editId ? (
          <TouchableOpacity
            style={styles.deleteAgendaButton}
            onPress={() => {
              const target = state.agenda.find((a) => a.id === agendaModal.editId);
              setAgendaModal(null);
              if (target) setDeleteTarget(target);
            }}
            accessibilityLabel="Hapus agenda">
            <Trash2 size={16} color={theme.danger} />
            <Text style={[styles.deleteAgendaText, { color: theme.danger }]}>Hapus agenda</Text>
          </TouchableOpacity>
        ) : null}
      </CenteredModal>

      {/* Tabel seluruh jadwal satu minggu — SELALU tampil putih
          (forceLight + palet LIGHT_TABLE), walau aplikasi mode gelap.
          Di bawah tabel ada pilihan resolusi + tombol Unduh PNG. */}
      <CenteredModal wide forceLight visible={weekTableOpen} onClose={() => setWeekTableOpen(false)}>
        <Text style={[styles.modalTitle, { color: LIGHT_TABLE.text }]}>Tabel mingguan</Text>
        <Text style={[styles.modalSub, { color: LIGHT_TABLE.muted }]}>
          {formatDateShort(weekDays[0])} – {formatDateLong(weekDays[6])} · Agenda & tugas minggu ini
        </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {/* View yang ditangkap untuk PNG: lebar penuh TABLE_WIDTH (semua
              kolom), collapsable={false} wajib di Android. */}
          <View
            ref={tableShotRef}
            collapsable={false}
            onLayout={(e) => {
              tableHeightRef.current = e.nativeEvent.layout.height;
            }}
            style={{ width: TABLE_WIDTH, backgroundColor: LIGHT_TABLE.card }}>
            <LinearGradient
              colors={[BLUE, BLUE_LIGHT]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.tableHead}>
              <Text style={[styles.th, { width: 64 }]}>Hari</Text>
              <Text style={[styles.th, { width: 64 }]}>Tanggal</Text>
              <Text style={[styles.th, { width: 80 }]}>Waktu</Text>
              <Text style={[styles.th, { width: 150, flex: 0 }]}>Agenda / Tugas</Text>
              <Text style={[styles.th, { width: 110 }]}>Lokasi</Text>
              <Text style={[styles.th, { width: 130 }]}>Pesan</Text>
              <Text style={[styles.th, { width: 84 }]}>Prioritas</Text>
              <Text style={[styles.th, { width: 84 }]}>Status</Text>
            </LinearGradient>
            {weekRows.map((row, idx) => (
              <View key={row.dateKey}>
                <View
                  style={[
                    styles.tableDayRow,
                    { backgroundColor: idx % 2 === 0 ? LIGHT_TABLE.rowAlt : 'transparent' },
                  ]}>
                  <Text style={[styles.td, styles.tdBold, { width: 64, color: LIGHT_TABLE.text }]}>
                    {dayNameShort(row.day)}
                  </Text>
                  <Text style={[styles.td, { width: 64, color: LIGHT_TABLE.text }]}>
                    {formatDateShort(row.dateKey)}
                  </Text>
                  <Text style={[styles.td, { width: 80, color: LIGHT_TABLE.muted }]}>—</Text>
                  <Text style={[styles.td, { width: 150, color: LIGHT_TABLE.muted }]}>
                    {row.items.length === 0 ? 'Tidak ada agenda/tugas' : `${row.items.length} item`}
                  </Text>
                  <Text style={[styles.td, { width: 110 }]}> </Text>
                  <Text style={[styles.td, { width: 130 }]}> </Text>
                  <Text style={[styles.td, { width: 84 }]}> </Text>
                  <Text style={[styles.td, { width: 84 }]}> </Text>
                </View>
                {row.items.map((item) => (
                  <View
                    key={item.id}
                    style={[
                      styles.tableRow,
                      { backgroundColor: idx % 2 === 0 ? LIGHT_TABLE.rowAlt : 'transparent', borderTopColor: LIGHT_TABLE.border },
                    ]}>
                    <Text style={[styles.td, { width: 64, color: LIGHT_TABLE.muted }]}>{dayNameShort(row.day)}</Text>
                    <Text style={[styles.td, { width: 64, color: LIGHT_TABLE.muted }]}>{formatDateShort(row.dateKey)}</Text>
                    <Text style={[styles.td, { width: 80, color: LIGHT_TABLE.text }]}>{item.time}</Text>
                    <Text style={[styles.td, styles.tdBold, { width: 150, color: item.done ? LIGHT_TABLE.muted : LIGHT_TABLE.text }]}>
                      {item.title}
                    </Text>
                    <Text style={[styles.td, { width: 110, color: LIGHT_TABLE.text }]}>
                      {item.location || '—'}
                    </Text>
                    <Text style={[styles.td, { width: 130, color: LIGHT_TABLE.text }]}>
                      {item.message || '—'}
                    </Text>
                    <View style={{ width: 84, justifyContent: 'center' }}>
                      {item.priority ? (
                        <PriorityBadge priority={item.priority as 'tinggi' | 'sedang' | 'rendah'} />
                      ) : (
                        <Text style={[styles.td, { color: LIGHT_TABLE.muted }]}>—</Text>
                      )}
                    </View>
                    <View style={{ width: 84, justifyContent: 'center' }}>
                      <View
                        style={[
                          styles.statusChip,
                          {
                            backgroundColor:
                              item.status === 'Selesai'
                                ? '#DCFCE7'
                                : item.status === 'Terlewat'
                                  ? '#FEE2E2'
                                  : item.status === 'Terjadwal'
                                    ? '#DBEAFE'
                                    : '#FEF3C7',
                          },
                        ]}>
                        <Text
                          style={[
                            styles.statusText,
                            {
                              color:
                                item.status === 'Selesai'
                                  ? '#15803D'
                                  : item.status === 'Terlewat'
                                    ? '#B91C1C'
                                    : item.status === 'Terjadwal'
                                      ? '#1D4ED8'
                                      : '#B45309',
                            },
                          ]}>
                          {item.status}
                        </Text>
                      </View>
                    </View>
                  </View>
                ))}
              </View>
            ))}
          </View>
        </ScrollView>

        {/* Unduh tabel sebagai PNG — resolusi diatur manual */}
        <Text style={[styles.formLabel, { color: LIGHT_TABLE.muted, marginTop: 16 }]}>
          Resolusi unduhan (lebar)
        </Text>
        <View style={styles.chipRow}>
          {PNG_WIDTHS.map((w) => (
            <TouchableOpacity
              key={w}
              style={[
                styles.resButton,
                { backgroundColor: pngWidth === w ? BLUE : LIGHT_TABLE.rowAlt },
              ]}
              onPress={() => setPngWidth(w)}
              accessibilityLabel={`Resolusi ${w} piksel`}>
              <Text
                style={[
                  styles.resButtonText,
                  { color: pngWidth === w ? '#fff' : LIGHT_TABLE.text },
                ]}>
                {w} px
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        <View style={{ marginTop: 4 }}>
          <PrimaryButton
            label={pngBusy ? 'Mengunduh…' : 'Unduh PNG'}
            icon={<Download size={18} color="#fff" />}
            onPress={downloadTablePng}
            disabled={pngBusy}
          />
        </View>
        <Text style={[styles.pngHint, { color: LIGHT_TABLE.muted }]}>
          PNG memuat seluruh tabel (semua kolom & baris) dan tersimpan di galeri.
        </Text>

        {/* Unduh tabel sebagai Excel — lewat lembar berbagi sistem */}
        <View style={{ marginTop: 12 }}>
          <PrimaryButton
            label={excelBusy ? 'Membuat Excel…' : 'Unduh Excel'}
            icon={<Download size={18} color="#fff" />}
            onPress={downloadTableExcel}
            disabled={excelBusy}
          />
        </View>
        <Text style={[styles.pngHint, { color: LIGHT_TABLE.muted }]}>
          Excel berisi tabel yang sama (hari, tanggal, waktu, judul, lokasi,
          pesan, prioritas, status) dan bisa dibuka di Excel / Google Sheets.
        </Text>
      </CenteredModal>

      {/* Pop-up "Jadwal bersama" — dua pilihan (revisi v2.1.3). */}
      <CenteredModal visible={sharingChoiceOpen} onClose={() => setSharingChoiceOpen(false)}>
        <Text style={[styles.modalTitle, { color: theme.text }]}>Jadwal bersama</Text>
        <Text style={[styles.modalSub, { color: theme.muted }]}>
          Buat jadwal untuk dibagikan lewat tautan, atau lihat jadwal yang
          dibagikan orang lain kepadamu.
        </Text>
        <View style={{ marginTop: 4 }}>
          <PrimaryButton
            label="Buat jadwal bersama"
            onPress={() => {
              setSharingChoiceOpen(false);
              onOpenSharing?.('mine');
            }}
          />
        </View>
        <View style={{ marginTop: 10 }}>
          <TouchableOpacity
            style={[styles.secondaryButton, { backgroundColor: theme.chipBg }]}
            onPress={() => {
              setSharingChoiceOpen(false);
              onOpenSharing?.('imported');
            }}>
            <Text style={[styles.secondaryButtonText, { color: theme.text }]}>
              Lihat jadwal yang dibagikan
            </Text>
          </TouchableOpacity>
        </View>
      </CenteredModal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 16 },
  sharedButton: {
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
    padding: 14,
  },
  sharedTitle: { fontSize: 15, fontFamily: FONT.bold },
  sharedSub: { fontFamily: FONT.regular, fontSize: 12, marginTop: 2 },
  /** Tombol sekunder di pop-up "Jadwal bersama" (latar chip, teks tema). */
  secondaryButton: {
    alignItems: 'center',
    borderRadius: 14,
    paddingVertical: 13,
  },
  secondaryButtonText: { fontSize: 15, fontFamily: FONT.bold },
  tableButton: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  tableButtonText: { fontSize: 13, fontFamily: FONT.bold },
  dayRow: { flexDirection: 'row', justifyContent: 'space-between' },
  dayButton: {
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 10,
    width: 44,
  },
  dayButtonText: { fontFamily: FONT.bold },
  dayTitle: { fontSize: 18, fontFamily: FONT.bold, marginTop: 16 },
  agendaCard: { marginTop: 10, padding: 14 },
  agendaRow: { alignItems: 'flex-start', flexDirection: 'row', gap: 10 },
  agendaTitle: { fontSize: 15, fontFamily: FONT.bold },
  agendaMeta: { fontFamily: FONT.regular, fontSize: 12, marginVertical: 6 },
  /** Pesan agenda di kartu (revisi v2.1.3). */
  agendaNote: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 18, marginBottom: 6 },
  /** Input pesan agenda di form (multiline, 2 baris). */
  noteInput: { minHeight: 56, textAlignVertical: 'top' },
  monthList: {},
  calCard: {
    borderRadius: 24,
    elevation: 6,
    padding: 16,
    shadowOffset: { height: 4, width: 0 },
    shadowOpacity: 0.14,
    shadowRadius: 14,
  },
  calNav: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  navButton: { alignItems: 'center', borderRadius: 999, height: 36, justifyContent: 'center', width: 36 },
  calTitle: { fontSize: 16, fontFamily: FONT.bold, textAlign: 'center' },
  monthGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  calHead: {
    fontSize: 12,
    fontFamily: FONT.bold,
    paddingVertical: 4,
    textAlign: 'center',
    width: '14.28%',
  },
  calCell: {
    alignItems: 'center',
    borderRadius: 14,
    height: 52,
    justifyContent: 'center',
    width: '14.28%',
  },
  // Lingkaran di belakang angka tanggal: tanggal terpilih terisi biru
  // penuh (angka putih), hari ini bercincin biru bila tidak dipilih.
  calCircle: {
    alignItems: 'center',
    borderRadius: 18,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  calDay: { fontFamily: FONT.regular, fontSize: 14 },
  calDayBold: { fontFamily: FONT.bold },
  calDots: { flexDirection: 'row', gap: 3, height: 8, marginTop: 2 },
  calDot: { borderRadius: 3, height: 6, width: 6 },
  calLegend: { fontFamily: FONT.regular, fontSize: 11, lineHeight: 16, marginTop: 12 },
  modalTitle: { fontSize: 17, fontFamily: FONT.bold, marginBottom: 12 },
  modalSub: { fontFamily: FONT.regular, fontSize: 13, marginBottom: 12 },
  dayAgendaRow: {
    alignItems: 'center',
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: 10,
    paddingVertical: 10,
  },
  confirmRow: { flexDirection: 'row', gap: 10, marginTop: 8 },
  confirmButton: {
    alignItems: 'center',
    borderRadius: 12,
    flex: 1,
    paddingVertical: 13,
  },
  confirmText: { fontFamily: FONT.bold, fontSize: 15 },
  input: {
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  timeRow: { flexDirection: 'row', gap: 10 },
  applyRow: {
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    marginBottom: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  applyLabel: { fontFamily: FONT.bold, fontSize: 13 },
  applySub: { fontFamily: FONT.regular, fontSize: 12, marginTop: 2 },
  formLabel: { fontFamily: FONT.bold, fontSize: 12, marginBottom: 6 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  catButton: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  catButtonText: { fontSize: 12, fontFamily: FONT.bold },
  deleteAgendaButton: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'center',
    marginTop: 16,
    paddingVertical: 8,
  },
  deleteAgendaText: { fontSize: 13, fontFamily: FONT.bold },
  tableHead: {
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    flexDirection: 'row',
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  th: { color: '#fff', fontSize: 12, fontFamily: FONT.bold },
  tableDayRow: { flexDirection: 'row', paddingHorizontal: 10, paddingVertical: 8 },
  tableRow: { borderTopWidth: 1, flexDirection: 'row', paddingHorizontal: 10, paddingVertical: 10 },
  td: { fontFamily: FONT.regular, fontSize: 12, paddingRight: 6 },
  tdBold: { fontFamily: FONT.bold },
  statusChip: { alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  statusText: { fontSize: 11, fontFamily: FONT.bold },
  resButton: {
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  resButtonText: { fontSize: 12, fontFamily: FONT.bold },
  pngHint: { fontFamily: FONT.regular, fontSize: 11, lineHeight: 16, marginTop: 10, textAlign: 'center' },
});
