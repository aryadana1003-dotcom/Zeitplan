import React, { useMemo, useRef, useState } from 'react';
import {
  Alert,
  Dimensions,
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { CalendarDays, Plus, Table2, Trash2, Users } from 'lucide-react-native';
import { CATEGORIES, useTheme, useZeitplan } from '../lib/store';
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
  toKey,
} from '../lib/dates';
import { CATEGORY_COLORS } from '../types';
import type { Category } from '../types';
import {
  FONT,
  BLUE,
  Card,
  CategoryChip,
  EmptyState,
  ModalSheet,
  PrimaryButton,
  PriorityBadge,
  SectionTitle,
} from '../components/ui';
import { TimeField } from '../components/pickers';

const SCREEN_WIDTH = Dimensions.get('window').width;
const MONTH_WIDTH = SCREEN_WIDTH - 32;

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

const PRIORITY_ORDER: Record<string, number> = { tinggi: 0, sedang: 1, rendah: 2 };

export default function ScheduleScreen() {
  const { state, account, addAgenda, deleteAgenda } = useZeitplan();
  const { theme } = useTheme();
  const [selectedDay, setSelectedDay] = useState<number>(todayWeekday());
  const [agendaModal, setAgendaModal] = useState<{ dateKey: string | null; day: number } | null>(null);
  const [weekTableOpen, setWeekTableOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [start, setStart] = useState('09:00');
  const [end, setEnd] = useState('10:00');
  const [category, setCategory] = useState<Category>('Kerja');

  const months = useMemo(buildMonths, []);
  const monthListRef = useRef<FlatList<MonthItem> | null>(null);

  const dayAgenda = useMemo(
    () =>
      state.agenda
        .filter((a) => a.day === selectedDay && !a.date)
        .sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start)),
    [state.agenda, selectedDay],
  );

  const taskDates = useMemo(
    () => new Set(state.tasks.map((t) => t.deadline)),
    [state.tasks],
  );

  const openAgendaForDay = (day: number) => {
    setTitle('');
    setStart('09:00');
    setEnd('10:00');
    setCategory('Kerja');
    setAgendaModal({ dateKey: null, day });
  };

  const openAgendaForDate = (dateKey: string) => {
    const d = parseKey(dateKey);
    const day = (d.getDay() + 6) % 7; // Senin=0
    setTitle('');
    setStart('09:00');
    setEnd('10:00');
    setCategory('Kerja');
    setAgendaModal({ dateKey, day });
  };

  const submitAgenda = () => {
    if (!title.trim() || !agendaModal) return;
    if (timeToMinutes(end) <= timeToMinutes(start)) {
      Alert.alert('Jam tidak valid', 'Jam selesai harus setelah jam mulai.');
      return;
    }
    addAgenda({
      title: title.trim(),
      category,
      day: agendaModal.day,
      start,
      end,
      date: agendaModal.dateKey ?? undefined,
    });
    setAgendaModal(null);
    setTitle('');
  };

  const hasAgendaOn = (dateKey: string): boolean => {
    const d = parseKey(dateKey);
    const day = (d.getDay() + 6) % 7;
    return state.agenda.some(
      (a) => a.date === dateKey || (!a.date && a.day === day),
    );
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
        }));
      const items = [...agendaRows, ...taskRows].sort((a, b) => a.timeSort - b.timeSort);
      return { dateKey, day, items };
    });
  }, [weekDays, state.agenda, state.tasks]);

  const renderMonth = ({ item }: { item: MonthItem }) => {
    const { year, month } = item;
    const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7; // Senin=0
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: (number | null)[] = [
      ...Array<null>(firstWeekday).fill(null),
      ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
    ];
    return (
      <View style={{ width: MONTH_WIDTH, paddingHorizontal: 2 }}>
        <Card style={styles.monthCard}>
          <View style={styles.monthHead}>
            <Text style={[styles.monthTitle, { color: theme.text }]}>
              {MONTHS_ID[month]} {year}
            </Text>
            {year === new Date().getFullYear() && month === new Date().getMonth() ? (
              <View style={[styles.monthBadge, { backgroundColor: theme.blueSoft }]}>
                <Text style={[styles.monthBadgeText, { color: BLUE }]}>Bulan ini</Text>
              </View>
            ) : null}
          </View>
          <View style={styles.calGrid}>
            {['S', 'S', 'R', 'K', 'J', 'S', 'M'].map((d, i) => (
              <Text key={i} style={[styles.calHead, { color: theme.muted }]}>{d}</Text>
            ))}
            {cells.map((day, i) => {
              if (day === null) return <View key={`e-${i}`} style={styles.calCell} />;
              const key = `${year}-${pad(month + 1)}-${pad(day)}`;
              const hasTask = taskDates.has(key);
              const hasAgenda = hasAgendaOn(key);
              const isTodayCell = key === todayKey();
              return (
                <TouchableOpacity
                  key={day}
                  style={[
                    styles.calCell,
                    isTodayCell ? { backgroundColor: BLUE } : undefined,
                    hasAgenda && !isTodayCell ? { backgroundColor: theme.blueSoft } : undefined,
                  ]}
                  onPress={() => openAgendaForDate(key)}
                  accessibilityLabel={`Tanggal ${day} ${MONTHS_ID[month]}`}>
                  <Text
                    style={[
                      styles.calDay,
                      { color: isTodayCell ? '#fff' : theme.text },
                      isTodayCell ? styles.calDayToday : undefined,
                    ]}>
                    {day}
                  </Text>
                  <View style={styles.calDots}>
                    {hasTask ? <View style={[styles.calDot, { backgroundColor: isTodayCell ? '#fff' : BLUE }]} /> : null}
                    {hasAgenda ? <View style={[styles.calDot, { backgroundColor: isTodayCell ? '#FFC531' : '#22C55E' }]} /> : null}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
          <Text style={[styles.calLegend, { color: theme.muted }]}>
            Ketuk tanggal untuk tambah agenda · Titik biru = deadline tugas · Titik hijau = ada agenda
          </Text>
        </Card>
      </View>
    );
  };

  const inputStyle = {
    backgroundColor: theme.inputBg,
    borderColor: theme.border,
    color: theme.text,
  };

  return (
    <ScrollView style={styles.root} showsVerticalScrollIndicator={false}>
      {account?.sharedScheduleEnabled ? (
        <TouchableOpacity
          style={[styles.sharedButton, { backgroundColor: theme.blueSoft, borderColor: BLUE }]}
          onPress={() =>
            Alert.alert(
              'Jadwal bersama',
              'Belum ada jadwal yang dibagikan kepadamu. Minta pemilik jadwal membagikan tautannya, lalu jadwal bersama akan muncul di sini.',
            )
          }>
          <Users size={20} color={BLUE} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.sharedTitle, { color: theme.text }]}>Jadwal bersama</Text>
            <Text style={[styles.sharedSub, { color: theme.muted }]}>
              Lihat jadwal yang dibagikan kepadamu
            </Text>
          </View>
        </TouchableOpacity>
      ) : null}

      <SectionTitle
        title="Jadwal mingguan"
        subtitle="Pilih hari, lihat agenda, tambah yang baru."
        action={
          <TouchableOpacity
            style={[styles.tableButton, { backgroundColor: theme.card, borderColor: theme.border }]}
            onPress={() => setWeekTableOpen(true)}
            accessibilityLabel="Lihat tabel mingguan">
            <Table2 size={18} color={BLUE} />
            <Text style={[styles.tableButtonText, { color: BLUE }]}>Tabel</Text>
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
                borderColor: selectedDay === d ? BLUE : theme.border,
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
          <Card key={a.id} style={[styles.agendaCard, { borderLeftColor: CATEGORY_COLORS[a.category], borderLeftWidth: 4 }]}>
            <View style={styles.agendaRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.agendaTitle, { color: theme.text }]}>{a.title}</Text>
                <Text style={[styles.agendaMeta, { color: theme.muted }]}>
                  {a.start}–{a.end}
                  {a.location ? ` · ${a.location}` : ''}
                </Text>
                <CategoryChip category={a.category} />
              </View>
              <TouchableOpacity onPress={() => deleteAgenda(a.id)} accessibilityLabel="Hapus agenda">
                <Trash2 size={20} color={theme.danger} />
              </TouchableOpacity>
            </View>
          </Card>
        ))
      )}

      <View style={{ marginTop: 12 }}>
        <PrimaryButton
          label="Tambah agenda"
          icon={<Plus size={18} color="#fff" />}
          onPress={() => openAgendaForDay(selectedDay)}
        />
      </View>

      <SectionTitle title="Kalender" subtitle="Geser kiri-kanan untuk bulan lain. Ketuk tanggal untuk tambah agenda." />
      <FlatList
        ref={monthListRef}
        data={months}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        initialScrollIndex={6}
        getItemLayout={(_data, index) => ({
          length: MONTH_WIDTH,
          offset: MONTH_WIDTH * index,
          index,
        })}
        keyExtractor={(m) => `${m.year}-${m.month}`}
        renderItem={renderMonth}
        style={styles.monthList}
      />
      <View style={{ height: 24 }} />

      {/* Pop-up tambah agenda: yang diketik hanya judul; jam dipilih dari picker. */}
      <ModalSheet visible={agendaModal !== null} onClose={() => setAgendaModal(null)}>
        <Text style={[styles.modalTitle, { color: theme.text }]}>
          Tambah agenda —{' '}
          {agendaModal?.dateKey
            ? formatDateLong(agendaModal.dateKey)
            : dayNameLong(agendaModal?.day ?? selectedDay)}
        </Text>
        <TextInput
          style={[styles.input, inputStyle]}
          placeholder="Judul agenda, contoh: Rapat Proyek"
          placeholderTextColor={theme.muted}
          value={title}
          onChangeText={setTitle}
        />
        <View style={styles.timeRow}>
          <View style={{ flex: 1 }}>
            <TimeField label="Jam mulai" value={start} onChange={setStart} />
          </View>
          <View style={{ flex: 1 }}>
            <TimeField label="Jam selesai" value={end} onChange={setEnd} />
          </View>
        </View>
        <Text style={[styles.formLabel, { color: theme.muted }]}>Kategori</Text>
        <View style={styles.chipRow}>
          {CATEGORIES.map((c) => (
            <TouchableOpacity
              key={c}
              style={[styles.catButton, { backgroundColor: category === c ? CATEGORY_COLORS[c] : theme.chipBg }]}
              onPress={() => setCategory(c)}>
              <Text style={[styles.catButtonText, { color: category === c ? '#fff' : theme.text }]}>{c}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <PrimaryButton label="Simpan agenda" onPress={submitAgenda} />
      </ModalSheet>

      {/* Tabel seluruh jadwal satu minggu */}
      <ModalSheet visible={weekTableOpen} onClose={() => setWeekTableOpen(false)}>
        <Text style={[styles.modalTitle, { color: theme.text }]}>Tabel mingguan</Text>
        <Text style={[styles.modalSub, { color: theme.muted }]}>
          {formatDateShort(weekDays[0])} – {formatDateLong(weekDays[6])} · Agenda & tugas minggu ini
        </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={{ width: 640 }}>
            <View style={[styles.tableHead, { backgroundColor: BLUE }]}>
              <Text style={[styles.th, { width: 74 }]}>Hari</Text>
              <Text style={[styles.th, { width: 64 }]}>Tanggal</Text>
              <Text style={[styles.th, { width: 92 }]}>Waktu</Text>
              <Text style={[styles.th, { width: 200, flex: 0 }]}>Agenda / Tugas</Text>
              <Text style={[styles.th, { width: 96 }]}>Prioritas</Text>
              <Text style={[styles.th, { width: 84 }]}>Status</Text>
            </View>
            {weekRows.map((row, idx) => (
              <View key={row.dateKey}>
                <View
                  style={[
                    styles.tableDayRow,
                    { backgroundColor: idx % 2 === 0 ? theme.inputBg : theme.card },
                  ]}>
                  <Text style={[styles.td, styles.tdBold, { width: 74, color: theme.text }]}>
                    {dayNameShort(row.day)}
                  </Text>
                  <Text style={[styles.td, { width: 64, color: theme.text }]}>
                    {formatDateShort(row.dateKey)}
                  </Text>
                  <Text style={[styles.td, { width: 92, color: theme.muted }]}>—</Text>
                  <Text style={[styles.td, { width: 200, color: theme.muted }]}>
                    {row.items.length === 0 ? 'Tidak ada agenda/tugas' : `${row.items.length} item`}
                  </Text>
                  <Text style={[styles.td, { width: 96 }]}> </Text>
                  <Text style={[styles.td, { width: 84 }]}> </Text>
                </View>
                {row.items.map((item) => (
                  <View
                    key={item.id}
                    style={[
                      styles.tableRow,
                      { backgroundColor: idx % 2 === 0 ? theme.inputBg : theme.card, borderTopColor: theme.border },
                    ]}>
                    <Text style={[styles.td, { width: 74, color: theme.muted }]}>{dayNameShort(row.day)}</Text>
                    <Text style={[styles.td, { width: 64, color: theme.muted }]}>{formatDateShort(row.dateKey)}</Text>
                    <Text style={[styles.td, { width: 92, color: theme.text }]}>{item.time}</Text>
                    <Text style={[styles.td, styles.tdBold, { width: 200, color: item.done ? theme.muted : theme.text }]}>
                      {item.title}
                    </Text>
                    <View style={{ width: 96, justifyContent: 'center' }}>
                      {item.priority ? (
                        <PriorityBadge priority={item.priority as 'tinggi' | 'sedang' | 'rendah'} />
                      ) : (
                        <Text style={[styles.td, { color: theme.muted }]}>—</Text>
                      )}
                    </View>
                    <Text
                      style={[
                        styles.td,
                        { width: 84, color: item.status === 'Selesai' ? '#22C55E' : item.status === 'Terlewat' ? theme.danger : theme.text },
                      ]}>
                      {item.status}
                    </Text>
                  </View>
                ))}
              </View>
            ))}
          </View>
        </ScrollView>
      </ModalSheet>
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
  agendaRow: { alignItems: 'flex-start', flexDirection: 'row' },
  agendaTitle: { fontSize: 15, fontFamily: FONT.bold },
  agendaMeta: { fontFamily: FONT.regular, fontSize: 12, marginVertical: 6 },
  monthList: { marginHorizontal: -2 },
  monthCard: {
    borderRadius: 20,
    elevation: 4,
    padding: 16,
    shadowOffset: { height: 3, width: 0 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
  },
  monthHead: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  monthTitle: { fontSize: 17, fontFamily: FONT.bold },
  monthBadge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  monthBadgeText: { fontSize: 11, fontFamily: FONT.bold },
  calGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  calHead: {
    fontSize: 12,
    fontFamily: FONT.bold,
    paddingVertical: 4,
    textAlign: 'center',
    width: '14.28%',
  },
  calCell: {
    alignItems: 'center',
    borderRadius: 12,
    height: 46,
    justifyContent: 'center',
    width: '14.28%',
  },
  calDay: { fontFamily: FONT.regular, fontSize: 14 },
  calDayToday: { fontFamily: FONT.bold },
  calDots: { flexDirection: 'row', gap: 3, height: 8, marginTop: 1 },
  calDot: { borderRadius: 3, height: 6, width: 6 },
  calLegend: { fontFamily: FONT.regular, fontSize: 11, lineHeight: 16, marginTop: 10 },
  modalTitle: { fontSize: 17, fontFamily: FONT.bold, marginBottom: 12 },
  modalSub: { fontFamily: FONT.regular, fontSize: 13, marginBottom: 12 },
  input: {
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  timeRow: { flexDirection: 'row', gap: 10 },
  formLabel: { fontFamily: FONT.bold, fontSize: 12, marginBottom: 6 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  catButton: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  catButtonText: { fontSize: 12, fontFamily: FONT.bold },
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
});
