import React, { useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { CATEGORIES, useZeitplan } from '../lib/store';
import { dayNameLong, dayNameShort, pad, timeToMinutes, todayKey, todayWeekday } from '../lib/dates';
import { CATEGORY_COLORS } from '../types';
import type { Category } from '../types';
import {
  BLUE,
  Card,
  CategoryChip,
  EmptyState,
  MUTED,
  NAVY,
  PrimaryButton,
  SectionTitle,
} from '../components/ui';

export default function ScheduleScreen() {
  const { state, addAgenda, deleteAgenda } = useZeitplan();
  const [selectedDay, setSelectedDay] = useState<number>(todayWeekday());
  const [title, setTitle] = useState('');
  const [start, setStart] = useState('09:00');
  const [end, setEnd] = useState('10:00');
  const [category, setCategory] = useState<Category>('Kerja');
  const [showForm, setShowForm] = useState(false);

  const dayAgenda = useMemo(
    () =>
      state.agenda
        .filter((a) => a.day === selectedDay)
        .sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start)),
    [state.agenda, selectedDay],
  );

  // Kalender bulan ini: tandai tanggal yang punya deadline tugas
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7; // Senin=0
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const taskDates = useMemo(
    () => new Set(state.tasks.map((t) => t.deadline)),
    [state.tasks],
  );
  const cells: (number | null)[] = [
    ...Array<null>(firstWeekday).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const submitAgenda = () => {
    if (!title.trim()) return;
    addAgenda({ title: title.trim(), category, day: selectedDay, start, end });
    setTitle('');
    setShowForm(false);
  };

  return (
    <ScrollView style={styles.root} showsVerticalScrollIndicator={false}>
      <SectionTitle title="Jadwal mingguan" subtitle="Pilih hari, lihat agenda, tambah yang baru." />
      <View style={styles.dayRow}>
        {[0, 1, 2, 3, 4, 5, 6].map((d) => (
          <TouchableOpacity
            key={d}
            style={[styles.dayButton, selectedDay === d ? styles.dayButtonActive : undefined]}
            onPress={() => setSelectedDay(d)}>
            <Text style={[styles.dayButtonText, selectedDay === d ? styles.dayButtonTextActive : undefined]}>
              {dayNameShort(d)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.dayTitle}>{dayNameLong(selectedDay)}</Text>
      {dayAgenda.length === 0 ? (
        <EmptyState emoji="🗓️" title="Belum ada agenda" subtitle="Tambah agenda untuk hari ini." />
      ) : (
        dayAgenda.map((a) => (
          <Card key={a.id} style={[styles.agendaCard, { borderLeftColor: CATEGORY_COLORS[a.category], borderLeftWidth: 4 }]}>
            <View style={styles.agendaRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.agendaTitle}>{a.title}</Text>
                <Text style={styles.agendaMeta}>
                  {a.start}–{a.end}
                  {a.location ? ` · ${a.location}` : ''}
                </Text>
                <CategoryChip category={a.category} />
              </View>
              <TouchableOpacity onPress={() => deleteAgenda(a.id)}>
                <Text style={styles.delete}>✕</Text>
              </TouchableOpacity>
            </View>
          </Card>
        ))
      )}

      {showForm ? (
        <Card style={styles.form}>
          <Text style={styles.formTitle}>Tambah agenda — {dayNameLong(selectedDay)}</Text>
          <TextInput
            style={styles.input}
            placeholder="Judul agenda, contoh: Rapat Proyek"
            value={title}
            onChangeText={setTitle}
          />
          <View style={styles.timeRow}>
            <TextInput style={[styles.input, styles.timeInput]} placeholder="Mulai 09:00" value={start} onChangeText={setStart} />
            <TextInput style={[styles.input, styles.timeInput]} placeholder="Selesai 10:00" value={end} onChangeText={setEnd} />
          </View>
          <View style={styles.chipRow}>
            {CATEGORIES.map((c) => (
              <TouchableOpacity
                key={c}
                style={[styles.catButton, category === c ? { backgroundColor: CATEGORY_COLORS[c] } : undefined]}
                onPress={() => setCategory(c)}>
                <Text style={[styles.catButtonText, category === c ? { color: '#fff' } : undefined]}>{c}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <PrimaryButton label="Simpan agenda" onPress={submitAgenda} />
        </Card>
      ) : (
        <View style={{ marginTop: 12 }}>
          <PrimaryButton label="+ Tambah agenda" onPress={() => setShowForm(true)} />
        </View>
      )}

      <SectionTitle title="Kalender bulan ini" subtitle="Titik biru = ada deadline tugas di tanggal itu." />
      <Card>
        <View style={styles.calGrid}>
          {['S', 'S', 'R', 'K', 'J', 'S', 'M'].map((d, i) => (
            <Text key={i} style={styles.calHead}>{d}</Text>
          ))}
          {cells.map((day, i) => {
            if (day === null) return <View key={`e-${i}`} style={styles.calCell} />;
            const key = `${year}-${pad(month + 1)}-${pad(day)}`;
            const hasTask = taskDates.has(key);
            const isTodayCell = key === todayKey();
            return (
              <View
                key={day}
                style={[styles.calCell, isTodayCell ? styles.calToday : undefined]}>
                <Text style={[styles.calDay, isTodayCell ? styles.calDayToday : undefined]}>{day}</Text>
                {hasTask ? <View style={styles.calDot} /> : null}
              </View>
            );
          })}
        </View>
      </Card>
      <View style={{ height: 24 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 16 },
  dayRow: { flexDirection: 'row', justifyContent: 'space-between' },
  dayButton: {
    alignItems: 'center',
    backgroundColor: '#fff',
    borderColor: '#E2E8F0',
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 10,
    width: 44,
  },
  dayButtonActive: { backgroundColor: BLUE, borderColor: BLUE },
  dayButtonText: { color: NAVY, fontWeight: '700' },
  dayButtonTextActive: { color: '#fff' },
  dayTitle: { color: NAVY, fontSize: 18, fontWeight: '800', marginTop: 16 },
  agendaCard: { marginTop: 10, padding: 14 },
  agendaRow: { alignItems: 'flex-start', flexDirection: 'row' },
  agendaTitle: { color: NAVY, fontSize: 15, fontWeight: '700' },
  agendaMeta: { color: MUTED, fontSize: 12, marginVertical: 6 },
  delete: { color: '#EF4444', fontSize: 18, paddingHorizontal: 6 },
  form: { marginTop: 14 },
  formTitle: { color: NAVY, fontSize: 15, fontWeight: '700', marginBottom: 10 },
  input: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  timeRow: { flexDirection: 'row', gap: 10 },
  timeInput: { flex: 1 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  catButton: {
    backgroundColor: '#F1F5F9',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  catButtonText: { color: NAVY, fontSize: 12, fontWeight: '700' },
  calGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  calHead: {
    color: MUTED,
    fontSize: 12,
    fontWeight: '700',
    paddingVertical: 4,
    textAlign: 'center',
    width: '14.28%',
  },
  calCell: {
    alignItems: 'center',
    borderRadius: 10,
    height: 44,
    justifyContent: 'center',
    width: '14.28%',
  },
  calToday: { backgroundColor: '#DBEAFE' },
  calDay: { color: NAVY, fontSize: 14 },
  calDayToday: { color: BLUE, fontWeight: '800' },
  calDot: { backgroundColor: BLUE, borderRadius: 3, height: 6, marginTop: 2, width: 6 },
});
