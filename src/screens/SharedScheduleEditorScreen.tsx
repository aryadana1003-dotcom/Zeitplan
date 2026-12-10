/**
 * Editor jadwal bersama (revisi v2.1.3, permintaan arya item 6).
 *
 * Halaman sendiri untuk SATU jadwal bersama: gabungan layar Jadwal +
 * layar Tugas, dengan aturan & tampilan yang sama seperti keduanya:
 * - kalender bulanan (ketuk tanggal -> detail hari itu),
 * - baris hari + daftar agenda hari itu + tambah agenda,
 * - daftar tugas + tambah tugas (sub-tugas, deadline, prioritas),
 * - tombol tabel (lihat & unduh jadwal, ukuran bisa diatur),
 * - tombol bagikan (ikon) -> pop-up tautan + Bagikan/Salin link.
 *
 * Agenda/tugas di sini milik jadwal bersama ini SAJA — tidak mengubah
 * agenda/tugas utama, dan tidak masuk notifikasi maupun streak.
 * Layar ini dirender dari dalam SharingScreen (bukan tab), jadi tidak
 * memakai TAB_BAR_CLEARANCE.
 */
import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ListChecks,
  Pencil,
  Plus,
  Share2,
  Table2,
  Trash2,
  X,
} from 'lucide-react-native';
import { CATEGORIES, PRIORITIES, useTheme, useZeitplan } from '../lib/store';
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
import { deadlineLabel } from '../lib/reminders';
import { encodeSharedSchedule } from '../lib/shareCodec';
import { AGENDA_REMINDER_OPTIONS, categoryColor, categoryOnColor } from '../types';
import type { AgendaItem, AgendaReminder, Category, Priority, Subtask, TaskItem } from '../types';
import {
  FONT,
  BLUE,
  Card,
  CategoryChip,
  CenteredModal,
  CheckBox,
  EmptyState,
  PrimaryButton,
  PriorityBadge,
  SectionTitle,
  StrikeText,
} from '../components/ui';
import { DateField, TimeField } from '../components/pickers';
import SharedScheduleTable from '../components/SharedScheduleTable';

const MONTHS_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const PRIORITY_WEIGHT: Record<Priority, number> = { tinggi: 0, sedang: 1, rendah: 2 };

export default function SharedScheduleEditorScreen({
  scheduleId,
  onBack,
}: {
  scheduleId: string;
  onBack: () => void;
}) {
  const {
    state,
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
  } = useZeitplan();
  const { theme, isDark } = useTheme();

  const schedule = state.sharedSchedules?.find((s) => s.id === scheduleId) ?? null;

  // --- Nama jadwal (edit di tempat, disimpan saat selesai diketik) ---
  const [nameDraft, setNameDraft] = useState(schedule?.name ?? '');
  useEffect(() => {
    setNameDraft(schedule?.name ?? '');
  }, [scheduleId, schedule?.name]);

  /** Simpan nama draft bila valid; mengembalikan nama efektif (null bila kosong). */
  const commitName = (): string | null => {
    if (!schedule) return null;
    const clean = nameDraft.trim();
    if (!clean) {
      setNameDraft(schedule.name);
      return null;
    }
    if (clean !== schedule.name) {
      updateSharedSchedule(schedule.id, { name: clean });
    }
    return clean;
  };

  // --- Agenda: hari terpilih + kalender + form ---
  const [selectedDay, setSelectedDay] = useState<number>(todayWeekday());
  const [agendaModal, setAgendaModal] = useState<{
    dateKey: string | null;
    day: number;
    editId?: string;
  } | null>(null);
  const [dayDetail, setDayDetail] = useState<string | null>(null);
  const [deleteAgendaTarget, setDeleteAgendaTarget] = useState<AgendaItem | null>(null);
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  // Revisi v2.1.7: lokasi agenda (opsional) di jadwal bersama.
  const [location, setLocation] = useState('');
  const [start, setStart] = useState('09:00');
  const [end, setEnd] = useState('10:00');
  const [category, setCategory] = useState<Category>('Kerja');
  const [reminder, setReminder] = useState<AgendaReminder>('1h');
  const [applyToAll, setApplyToAll] = useState(false);

  // Kalender: satu bulan (tombol < > untuk pindah bulan).
  const now = new Date();
  const [calYear, setCalYear] = useState(now.getFullYear());
  const [calMonth, setCalMonth] = useState(now.getMonth());
  const [selectedDate, setSelectedDate] = useState<string>(todayKey());

  // --- Tugas: form tambah + edit inline + draft sub-tugas ---
  const [taskAddOpen, setTaskAddOpen] = useState(false);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskProject, setTaskProject] = useState('');
  const [taskPriority, setTaskPriority] = useState<Priority>('sedang');
  const [taskCategory, setTaskCategory] = useState<Category>('Kerja');
  const [taskDeadline, setTaskDeadline] = useState(todayKey());
  const [taskTime, setTaskTime] = useState('19:00');
  const [taskSubtasks, setTaskSubtasks] = useState<string[]>([]);
  const [taskSubtaskInput, setTaskSubtaskInput] = useState('');
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editTaskTitle, setEditTaskTitle] = useState('');
  const [editTaskDeadline, setEditTaskDeadline] = useState('');
  // Revisi v2.1.7: form ubah tugas di jadwal bersama juga bisa ubah jam
  // deadline (seperti layar Tugas) — sebelumnya hanya tanggal.
  const [editTaskTime, setEditTaskTime] = useState('19:00');
  const [subtaskDrafts, setSubtaskDrafts] = useState<Record<string, string>>({});

  // --- Tabel & bagikan ---
  const [tableOpen, setTableOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareLink, setShareLink] = useState('');

  const agenda = schedule?.agenda ?? [];
  const tasks = schedule?.tasks ?? [];

  const dayAgenda = useMemo(
    () =>
      agendasOnWeekdayThisWeek(agenda, selectedDay).sort(
        (a, b) => timeToMinutes(a.start) - timeToMinutes(b.start),
      ),
    [agenda, selectedDay],
  );

  const taskDates = useMemo(() => new Set(tasks.map((t) => t.deadline)), [tasks]);

  const sortedTasks = useMemo(() => {
    const today = todayKey();
    const list = [...tasks];
    list.sort((a, b) => {
      const aToday = a.deadline === today;
      const bToday = b.deadline === today;
      if (aToday !== bToday) return aToday ? -1 : 1;
      if (aToday && bToday) {
        if (a.done !== b.done) return a.done ? 1 : -1;
        const p = PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority];
        if (p !== 0) return p;
        return a.time < b.time ? -1 : 1;
      }
      const ka = a.deadline + a.time;
      const kb = b.deadline + b.time;
      return ka < kb ? -1 : ka > kb ? 1 : 0;
    });
    return list;
  }, [tasks]);

  const agendasOnDateFor = (dateKey: string): AgendaItem[] =>
    agendasOnDate(agenda, dateKey).sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start));
  const hasAgendaOn = (dateKey: string): boolean => agendasOnDateFor(dateKey).length > 0;
  const dayDetailAgendas = dayDetail ? agendasOnDateFor(dayDetail) : [];

  // Sel kalender bulan yang tampil (tanggal bulan sebelum/sesudah
  // mengisi minggu yang tidak lengkap — pola yang sama seperti kalender
  // di layar Jadwal).
  const calCells = useMemo(() => {
    const firstWeekday = (new Date(calYear, calMonth, 1).getDay() + 6) % 7; // Senin=0
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(calYear, calMonth, 0).getDate();
    const cells: { day: number; key: string; inMonth: boolean }[] = [];
    for (let i = 0; i < firstWeekday; i++) {
      const day = daysInPrevMonth - firstWeekday + 1 + i;
      const d = new Date(calYear, calMonth - 1, day);
      cells.push({ day, key: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(day)}`, inMonth: false });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      cells.push({ day, key: `${calYear}-${pad(calMonth + 1)}-${pad(day)}`, inMonth: true });
    }
    let nextDay = 1;
    while (cells.length % 7 !== 0) {
      const d = new Date(calYear, calMonth + 1, nextDay);
      cells.push({ day: nextDay, key: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(nextDay)}`, inMonth: false });
      nextDay += 1;
    }
    return cells;
  }, [calYear, calMonth]);

  const shiftMonth = (delta: number) => {
    const d = new Date(calYear, calMonth + delta, 1);
    setCalYear(d.getFullYear());
    setCalMonth(d.getMonth());
  };

  const nextOccurrenceKey = (day: number): string => {
    const monday = addDaysKey(todayKey(), -todayWeekday());
    const thisWeek = addDaysKey(monday, day);
    return thisWeek >= todayKey() ? thisWeek : addDaysKey(thisWeek, 7);
  };

  const shiftTime = (hhmm: string, minutes: number): string => {
    const total = Math.max(0, Math.min(24 * 60 - 1, timeToMinutes(hhmm) + minutes));
    return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
  };

  const onStartChange = (v: string) => {
    setStart(v);
    if (timeToMinutes(end) <= timeToMinutes(v)) {
      setEnd(shiftTime(v, 60));
    }
  };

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

  const openEditAgenda = (a: AgendaItem) => {
    setTitle(a.title);
    setLocation(a.location ?? '');
    setNote(a.note ?? '');
    setReminder(a.reminder ?? '1h');
    setStart(a.start);
    setEnd(a.end);
    setCategory(a.category);
    setApplyToAll(!a.date);
    setAgendaModal({ dateKey: a.date ?? null, day: a.day, editId: a.id });
  };

  const submitAgenda = () => {
    if (!schedule || !title.trim() || !agendaModal) return;
    if (timeToMinutes(end) <= timeToMinutes(start)) {
      Alert.alert('Jam tidak valid', 'Jam selesai harus setelah jam mulai.');
      return;
    }
    const date = applyToAll
      ? undefined
      : (agendaModal.dateKey ?? nextOccurrenceKey(agendaModal.day));
    const data = {
      title: title.trim(),
      category,
      day: agendaModal.day,
      start,
      end,
      date,
      location: location.trim() ? location.trim() : undefined,
      note: note.trim() ? note.trim() : undefined,
      reminder,
    };
    if (agendaModal.editId) {
      updateSharedAgenda(schedule.id, agendaModal.editId, data);
    } else {
      addSharedAgenda(schedule.id, data);
    }
    setAgendaModal(null);
    setDayDetail(null);
    setTitle('');
    setLocation('');
    setNote('');
  };

  const resetTaskForm = () => {
    setTaskTitle('');
    setTaskProject('');
    setTaskPriority('sedang');
    setTaskCategory('Kerja');
    setTaskDeadline(todayKey());
    setTaskTime('19:00');
    setTaskSubtasks([]);
    setTaskSubtaskInput('');
  };

  const submitTask = () => {
    if (!schedule) return;
    if (!taskTitle.trim()) {
      Alert.alert('Judul belum diisi', 'Isi dulu judul tugasnya.');
      return;
    }
    const checklist: Subtask[] = taskSubtasks.map((label, i) => ({
      id: `new-${Date.now()}-${i}`,
      label,
      done: false,
    }));
    addSharedTask(schedule.id, {
      title: taskTitle.trim(),
      project: taskProject.trim() || 'Umum',
      category: taskCategory,
      deadline: taskDeadline,
      time: taskTime,
      priority: taskPriority,
      checklist,
    });
    resetTaskForm();
    setTaskAddOpen(false);
  };

  const saveTaskEdit = (id: string) => {
    if (!schedule) return;
    const patch: Partial<TaskItem> = {};
    const cleanTitle = editTaskTitle.trim();
    if (cleanTitle) patch.title = cleanTitle;
    if (editTaskDeadline) patch.deadline = editTaskDeadline;
    if (editTaskTime) patch.time = editTaskTime;
    updateSharedTask(schedule.id, id, patch);
    setEditingTaskId(null);
  };

  const openShare = () => {
    if (!schedule) return;
    const effectiveName = commitName();
    if (!effectiveName) {
      Alert.alert('Nama belum diisi', 'Isi dulu nama jadwal sebelum membagikannya.');
      return;
    }
    const link = encodeSharedSchedule({ ...schedule, name: effectiveName });
    if (!link) {
      Alert.alert(
        'Jadwal terlalu besar untuk tautan',
        'Isi jadwal ini terlalu banyak untuk dimuat dalam satu tautan. Hapus sebagian agenda atau tugas, lalu coba bagikan lagi.',
      );
      return;
    }
    setShareLink(link);
    setShareOpen(true);
  };

  const inputStyle = {
    backgroundColor: theme.inputBg,
    borderColor: theme.border,
    color: theme.text,
  };

  if (!schedule) {
    return (
      <ScrollView style={styles.root} showsVerticalScrollIndicator={false}>
        <EmptyState
          icon={<CalendarDays size={40} color={theme.muted} />}
          title="Jadwal tidak ditemukan"
          subtitle="Jadwal ini mungkin sudah dihapus."
        />
        <PrimaryButton label="Kembali" onPress={onBack} />
        <View style={{ height: 24 }} />
      </ScrollView>
    );
  }

  return (
    <ScrollView style={styles.root} showsVerticalScrollIndicator={false}>
      {/* Nama jadwal (bisa diubah di sini) + tombol bagikan */}
      <View style={styles.nameRow}>
        <TextInput
          style={[styles.nameInput, inputStyle]}
          placeholder="Nama jadwal bersama"
          placeholderTextColor={theme.muted}
          value={nameDraft}
          onChangeText={setNameDraft}
          onEndEditing={() => {
            if (!commitName()) {
              Alert.alert('Nama belum diisi', 'Nama jadwal tidak boleh kosong.');
            }
          }}
          returnKeyType="done"
        />
        <TouchableOpacity
          style={[styles.shareButton, { backgroundColor: BLUE }]}
          onPress={openShare}
          accessibilityLabel="Bagikan jadwal">
          <Share2 size={20} color="#fff" />
        </TouchableOpacity>
      </View>
      <Text style={[styles.ownerLine, { color: theme.muted }]}>
        dibuat oleh {schedule.ownerName}
      </Text>

      <SectionTitle
        title="Agenda"
        subtitle="Pilih hari, lihat agenda, tambah yang baru."
        action={
          <TouchableOpacity
            style={[styles.tableButton, { backgroundColor: theme.card, borderColor: theme.glassBorder }]}
            onPress={() => setTableOpen(true)}
            accessibilityLabel="Lihat tabel jadwal">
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
                  onPress={() => setDeleteAgendaTarget(a)}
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

      <SectionTitle title="Kalender" subtitle="Geser bulan dengan tombol panah. Ketuk tanggal untuk melihat agenda." />

      <Card style={styles.calCard}>
        <View style={styles.calNav}>
          <TouchableOpacity
            style={[styles.navButton, { backgroundColor: theme.chipBg }]}
            onPress={() => shiftMonth(-1)}
            accessibilityLabel="Bulan sebelumnya">
            <ChevronLeft size={20} color={theme.text} />
          </TouchableOpacity>
          <Text style={[styles.calTitle, { color: theme.text }]}>
            {`${MONTHS_ID[calMonth]} ${calYear}`}
          </Text>
          <TouchableOpacity
            style={[styles.navButton, { backgroundColor: theme.chipBg }]}
            onPress={() => shiftMonth(1)}
            accessibilityLabel="Bulan berikutnya">
            <ChevronRight size={20} color={theme.text} />
          </TouchableOpacity>
        </View>
        <View style={styles.monthGrid}>
          {['S', 'S', 'R', 'K', 'J', 'S', 'M'].map((d, i) => (
            <Text key={i} style={[styles.calHead, { color: theme.muted }]}>{d}</Text>
          ))}
          {calCells.map((cell) => {
            const { day, key, inMonth } = cell;
            const hasTask = taskDates.has(key);
            const hasAgenda = hasAgendaOn(key);
            const isTodayCell = key === todayKey();
            const isSelected = key === selectedDate;
            return (
              <TouchableOpacity
                key={key}
                style={styles.calCell}
                onPress={() => {
                  setSelectedDate(key);
                  setDayDetail(key);
                }}
                accessibilityLabel={`Tanggal ${day} ${MONTHS_ID[calMonth]}`}>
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
        <Text style={[styles.calLegend, { color: theme.muted }]}>
          Ketuk tanggal untuk melihat agenda · Titik biru = deadline tugas · Titik hijau = ada agenda
        </Text>
      </Card>

      <SectionTitle title="Tugas" subtitle="Deadline, prioritas, dan sub-checklist." />
      <View style={{ marginTop: 4 }}>
        <PrimaryButton
          label="Tambah tugas"
          icon={<Plus size={18} color="#fff" />}
          onPress={() => {
            resetTaskForm();
            setTaskAddOpen(true);
          }}
        />
      </View>
      {sortedTasks.length === 0 ? (
        <EmptyState
          icon={<ListChecks size={40} color={theme.muted} />}
          title="Belum ada tugas"
          subtitle="Tambah tugas untuk jadwal bersama ini."
        />
      ) : (
        sortedTasks.map((t) => {
          const doneCount = t.checklist.filter((c) => c.done).length;
          const editing = editingTaskId === t.id;
          const isToday = t.deadline === todayKey();
          return (
            <Card
              key={t.id}
              style={[
                styles.taskCard,
                { borderWidth: 1.5, elevation: 3, shadowColor: theme.shadow, shadowOffset: { height: 2, width: 0 }, shadowOpacity: 0.1, shadowRadius: 6 },
                isToday ? { borderColor: BLUE } : undefined,
              ]}>
              <View style={styles.taskRow}>
                <CheckBox checked={t.done} onPress={() => toggleSharedTask(schedule.id, t.id)} />
                <View style={{ flex: 1 }}>
                  {editing ? (
                    <>
                      <TextInput
                        style={[styles.input, inputStyle]}
                        value={editTaskTitle}
                        onChangeText={setEditTaskTitle}
                      />
                      <TimeField label="Jam deadline" value={editTaskTime} onChange={setEditTaskTime} />
                      <DateField label="Deadline" value={editTaskDeadline} onChange={setEditTaskDeadline} />
                      <PrimaryButton label="Simpan perubahan" onPress={() => saveTaskEdit(t.id)} />
                    </>
                  ) : (
                    <>
                      <StrikeText
                        struck={t.done}
                        style={[
                          styles.taskTitle,
                          { color: t.done ? theme.muted : theme.text },
                        ]}>
                        {t.title}
                      </StrikeText>
                      <Text style={[styles.taskMeta, { color: theme.muted }]}>
                        {t.project} · {formatDateShort(t.deadline)} {t.time} · {deadlineLabel(t)}
                        {isToday ? ' · Hari ini' : ''}
                      </Text>
                      <View style={styles.badgeRow}>
                        <CategoryChip category={t.category} />
                        <PriorityBadge priority={t.priority} />
                      </View>
                    </>
                  )}
                </View>
                {!editing ? (
                  <TouchableOpacity
                    onPress={() => {
                      setEditingTaskId(t.id);
                      setEditTaskTitle(t.title);
                      setEditTaskDeadline(t.deadline);
                      setEditTaskTime(t.time || '19:00');
                    }}
                    style={styles.editButton}
                    accessibilityLabel="Ubah tugas">
                    <Pencil size={16} color={theme.accent} />
                    <Text style={[styles.edit, { color: theme.accent }]}>Ubah</Text>
                  </TouchableOpacity>
                ) : null}
              </View>

              {t.checklist.length > 0 ? (
                <View style={[styles.checklist, { borderTopColor: theme.border }]}>
                  {t.checklist.map((c) => (
                    <View key={c.id} style={styles.subtask}>
                      <CheckBox
                        checked={c.done}
                        size={20}
                        onPress={() => toggleSharedSubtask(schedule.id, t.id, c.id)}
                      />
                      <View style={{ flex: 1 }}>
                        <StrikeText
                          struck={c.done}
                          style={[
                            styles.subtaskLabel,
                            { color: c.done ? theme.muted : theme.text },
                          ]}>
                          {c.label}
                        </StrikeText>
                      </View>
                      <TouchableOpacity
                        onPress={() => deleteSharedSubtask(schedule.id, t.id, c.id)}
                        hitSlop={8}
                        accessibilityLabel={`Hapus sub-tugas ${c.label}`}>
                        <X size={16} color={theme.danger} />
                      </TouchableOpacity>
                    </View>
                  ))}
                  <Text style={[styles.subtaskCount, { color: theme.muted }]}>
                    {doneCount}/{t.checklist.length} sub-tugas selesai
                  </Text>
                </View>
              ) : null}

              <View style={styles.subtaskAdd}>
                <TextInput
                  style={[styles.input, styles.subtaskInput, inputStyle]}
                  placeholder="+ Tambah sub-tugas"
                  placeholderTextColor={theme.muted}
                  value={subtaskDrafts[t.id] ?? ''}
                  onChangeText={(v) => setSubtaskDrafts((s) => ({ ...s, [t.id]: v }))}
                />
                <TouchableOpacity
                  style={styles.subtaskButton}
                  onPress={() => {
                    const label = (subtaskDrafts[t.id] ?? '').trim();
                    if (!label) return;
                    addSharedSubtask(schedule.id, t.id, label);
                    setSubtaskDrafts((s) => ({ ...s, [t.id]: '' }));
                  }}>
                  <Text style={styles.subtaskButtonText}>Tambah</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={styles.deleteButton}
                onPress={() =>
                  Alert.alert(
                    'Hapus tugas ini?',
                    `"${t.title}" akan dihapus dari jadwal bersama ini.`,
                    [
                      { text: 'Batal', style: 'cancel' },
                      {
                        text: 'Ya, hapus',
                        style: 'destructive',
                        onPress: () => deleteSharedTask(schedule.id, t.id),
                      },
                    ],
                  )
                }>
                <Trash2 size={14} color={theme.danger} />
                <Text style={[styles.deleteText, { color: theme.danger }]}>Hapus tugas</Text>
              </TouchableOpacity>
            </Card>
          );
        })
      )}

      {/* Hapus jadwal bersama ini */}
      <TouchableOpacity
        style={styles.deleteScheduleButton}
        onPress={() =>
          Alert.alert(
            'Hapus jadwal bersama ini?',
            `"${schedule.name}" beserta semua agenda dan tugasnya akan dihapus. Tautan yang sudah dibagikan tidak lagi bisa diimpor ulang dari HP ini, tapi salinan yang sudah diimpor orang lain tetap ada di HP mereka.`,
            [
              { text: 'Batal', style: 'cancel' },
              {
                text: 'Ya, hapus',
                style: 'destructive',
                onPress: () => {
                  deleteSharedSchedule(schedule.id);
                  onBack();
                },
              },
            ],
          )
        }>
        <Trash2 size={16} color={theme.danger} />
        <Text style={[styles.deleteScheduleText, { color: theme.danger }]}>Hapus jadwal bersama ini</Text>
      </TouchableOpacity>
      <View style={{ height: 24 }} />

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
              <View style={[styles.dayAgendaRow, { borderColor: theme.border }]}>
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
                    setDeleteAgendaTarget(a);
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
      <CenteredModal visible={deleteAgendaTarget !== null} onClose={() => setDeleteAgendaTarget(null)}>
        <Text style={[styles.modalTitle, { color: theme.text, textAlign: 'center' }]}>
          Hapus agenda ini?
        </Text>
        <Text style={[styles.modalSub, { color: theme.muted, textAlign: 'center' }]}>
          {deleteAgendaTarget ? `"${deleteAgendaTarget.title}"` : ''}
        </Text>
        <View style={styles.confirmRow}>
          <TouchableOpacity
            style={[styles.confirmButton, { backgroundColor: theme.chipBg }]}
            onPress={() => setDeleteAgendaTarget(null)}>
            <Text style={[styles.confirmText, { color: theme.text }]}>Tidak</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.confirmButton, { backgroundColor: theme.danger }]}
            onPress={() => {
              if (deleteAgendaTarget) deleteSharedAgenda(schedule.id, deleteAgendaTarget.id);
              setDeleteAgendaTarget(null);
            }}>
            <Text style={[styles.confirmText, { color: '#fff' }]}>Ya, hapus</Text>
          </TouchableOpacity>
        </View>
      </CenteredModal>

      {/* Pop-up tambah / ubah agenda */}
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
        <TextInput
          style={[styles.input, inputStyle]}
          placeholder="Lokasi (opsional), contoh: Lab Komputer 2"
          placeholderTextColor={theme.muted}
          value={location}
          onChangeText={setLocation}
        />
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
              const target = agenda.find((a) => a.id === agendaModal.editId);
              setAgendaModal(null);
              if (target) setDeleteAgendaTarget(target);
            }}
            accessibilityLabel="Hapus agenda">
            <Trash2 size={16} color={theme.danger} />
            <Text style={[styles.deleteAgendaText, { color: theme.danger }]}>Hapus agenda</Text>
          </TouchableOpacity>
        ) : null}
      </CenteredModal>

      {/* Pop-up tambah tugas */}
      <CenteredModal visible={taskAddOpen} onClose={() => setTaskAddOpen(false)}>
        <Text style={[styles.modalTitle, { color: theme.text }]}>Tambah tugas</Text>
        <TextInput
          style={[styles.input, inputStyle]}
          placeholder="Judul tugas, contoh: Proposal klien"
          placeholderTextColor={theme.muted}
          value={taskTitle}
          onChangeText={setTaskTitle}
        />
        <TextInput
          style={[styles.input, inputStyle]}
          placeholder="Proyek (opsional)"
          placeholderTextColor={theme.muted}
          value={taskProject}
          onChangeText={setTaskProject}
        />
        <Text style={[styles.formLabel, { color: theme.muted }]}>Sub-tugas</Text>
        {taskSubtasks.map((s, i) => (
          <View key={`${i}-${s}`} style={styles.subtaskChip}>
            <Text style={[styles.subtaskChipText, { color: theme.text }]}>{s}</Text>
            <TouchableOpacity onPress={() => setTaskSubtasks(taskSubtasks.filter((_, j) => j !== i))}>
              <X size={16} color={theme.danger} />
            </TouchableOpacity>
          </View>
        ))}
        <View style={styles.subtaskAdd}>
          <TextInput
            style={[styles.input, styles.subtaskInput, inputStyle]}
            placeholder="+ Tambah sub-tugas"
            placeholderTextColor={theme.muted}
            value={taskSubtaskInput}
            onChangeText={setTaskSubtaskInput}
            onSubmitEditing={() => {
              const label = taskSubtaskInput.trim();
              if (!label) return;
              setTaskSubtasks([...taskSubtasks, label]);
              setTaskSubtaskInput('');
            }}
          />
          <TouchableOpacity
            style={styles.subtaskButton}
            onPress={() => {
              const label = taskSubtaskInput.trim();
              if (!label) return;
              setTaskSubtasks([...taskSubtasks, label]);
              setTaskSubtaskInput('');
            }}>
            <Text style={styles.subtaskButtonText}>Tambah</Text>
          </TouchableOpacity>
        </View>

        <DateField label="Hari / tanggal deadline" value={taskDeadline} onChange={setTaskDeadline} />
        <TimeField label="Jam deadline" value={taskTime} onChange={setTaskTime} />

        <Text style={[styles.formLabel, { color: theme.muted }]}>Prioritas</Text>
        <View style={styles.chipRow}>
          {PRIORITIES.map((p) => (
            <TouchableOpacity
              key={p}
              style={[styles.miniButton, { backgroundColor: taskPriority === p ? BLUE : theme.chipBg }]}
              onPress={() => setTaskPriority(p)}>
              <Text style={[styles.miniText, { color: taskPriority === p ? '#fff' : theme.text }]}>
                {p === 'tinggi' ? 'Prioritas tinggi' : p === 'sedang' ? 'Sedang' : 'Rendah'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        <Text style={[styles.formLabel, { color: theme.muted }]}>Kategori</Text>
        <View style={styles.chipRow}>
          {CATEGORIES.map((c) => (
            <TouchableOpacity
              key={c}
              style={[styles.miniButton, { backgroundColor: taskCategory === c ? BLUE : theme.chipBg }]}
              onPress={() => setTaskCategory(c)}>
              <Text style={[styles.miniText, { color: taskCategory === c ? '#fff' : theme.text }]}>{c}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <PrimaryButton label="Simpan tugas" onPress={submitTask} />
      </CenteredModal>

      {/* Pop-up tabel jadwal bersama */}
      <CenteredModal wide forceLight visible={tableOpen} onClose={() => setTableOpen(false)}>
        <SharedScheduleTable
          agenda={agenda}
          tasks={tasks}
          title={schedule.name}
          subtitle={`Agenda & tugas di jadwal "${schedule.name}"`}
        />
      </CenteredModal>

      {/* Pop-up bagikan jadwal */}
      <CenteredModal visible={shareOpen} onClose={() => setShareOpen(false)}>
        <Text style={[styles.modalTitle, { color: theme.text }]}>Bagikan jadwal</Text>
        <Text style={[styles.modalSub, { color: theme.muted }]}>
          Siapa pun yang membuka tautan ini mendapat salinan jadwal
          &quot;{schedule.name}&quot;. Perubahan setelah tautan dibuat tidak
          otomatis terkirim — bagikan lagi tautan baru bila jadwal berubah.
        </Text>
        <TextInput
          style={[styles.linkInput, inputStyle]}
          value={shareLink}
          editable={false}
          multiline
          selectTextOnFocus
        />
        <View style={{ marginTop: 4 }}>
          <PrimaryButton
            label="Bagikan link"
            icon={<Share2 size={18} color="#fff" />}
            onPress={async () => {
              try {
                await Share.share({ message: shareLink });
              } catch {
                Alert.alert('Gagal membagikan', 'Tautan tidak bisa dibagikan. Coba salin tautannya.');
              }
            }}
          />
        </View>
        <View style={{ marginTop: 10 }}>
          <TouchableOpacity
            style={[styles.copyButton, { backgroundColor: theme.chipBg }]}
            onPress={async () => {
              try {
                await Clipboard.setStringAsync(shareLink);
                Alert.alert('Tautan disalin', 'Tautan jadwal sudah disalin. Tempel di chat untuk membagikannya.');
              } catch {
                Alert.alert('Gagal menyalin', 'Tautan tidak bisa disalin. Coba lagi.');
              }
            }}>
            <Text style={[styles.copyButtonText, { color: theme.text }]}>Salin link</Text>
          </TouchableOpacity>
        </View>
      </CenteredModal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 16 },
  nameRow: { alignItems: 'center', flexDirection: 'row', gap: 10, marginTop: 4 },
  nameInput: {
    borderRadius: 12,
    borderWidth: 1,
    flex: 1,
    fontFamily: FONT.bold,
    fontSize: 16,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  shareButton: {
    alignItems: 'center',
    borderRadius: 12,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  ownerLine: { fontFamily: FONT.regular, fontSize: 12, marginTop: 6 },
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
  agendaNote: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 18, marginBottom: 6 },
  noteInput: { minHeight: 56, textAlignVertical: 'top' },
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
  miniButton: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  miniText: { fontSize: 12, fontFamily: FONT.bold },
  deleteAgendaButton: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'center',
    marginTop: 16,
    paddingVertical: 8,
  },
  deleteAgendaText: { fontSize: 13, fontFamily: FONT.bold },
  taskCard: { marginTop: 12, padding: 14 },
  taskRow: { alignItems: 'flex-start', flexDirection: 'row' },
  taskTitle: { fontSize: 15, fontFamily: FONT.bold },
  taskMeta: { fontFamily: FONT.regular, fontSize: 12, marginTop: 2 },
  badgeRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  editButton: { alignItems: 'center', flexDirection: 'row', gap: 3, paddingHorizontal: 4 },
  edit: { fontSize: 13, fontFamily: FONT.bold },
  checklist: { borderTopWidth: 1, marginTop: 12, paddingTop: 8 },
  subtask: { alignItems: 'center', flexDirection: 'row', paddingVertical: 4 },
  subtaskLabel: { fontFamily: FONT.regular, fontSize: 13, marginLeft: 2 },
  subtaskCount: { fontFamily: FONT.regular, fontSize: 11, marginTop: 4 },
  subtaskAdd: { alignItems: 'center', flexDirection: 'row', gap: 8, marginTop: 10 },
  subtaskInput: { flex: 1, marginBottom: 0 },
  subtaskButton: {
    backgroundColor: BLUE,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  subtaskButtonText: { color: '#fff', fontFamily: FONT.bold },
  subtaskChip: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    paddingVertical: 5,
  },
  subtaskChipText: { fontFamily: FONT.regular, fontSize: 13 },
  deleteButton: { alignItems: 'center', flexDirection: 'row', gap: 4, marginTop: 12 },
  deleteText: { fontSize: 12, fontFamily: FONT.bold },
  deleteScheduleButton: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'center',
    marginTop: 24,
    paddingVertical: 8,
  },
  deleteScheduleText: { fontSize: 13, fontFamily: FONT.bold },
  linkInput: {
    borderRadius: 10,
    borderWidth: 1,
    fontFamily: FONT.regular,
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 12,
    minHeight: 72,
    paddingHorizontal: 12,
    paddingVertical: 10,
    textAlignVertical: 'top',
  },
  copyButton: {
    alignItems: 'center',
    borderRadius: 14,
    paddingVertical: 13,
  },
  copyButtonText: { fontSize: 15, fontFamily: FONT.bold },
});
