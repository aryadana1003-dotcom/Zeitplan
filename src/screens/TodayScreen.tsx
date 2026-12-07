import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useZeitplan } from '../lib/store';
import { allReminders } from '../lib/reminders';
import { formatDateLong, isToday, todayKey, todayWeekday, timeToMinutes } from '../lib/dates';
import {
  BLUE,
  Card,
  CategoryChip,
  EmptyState,
  NAVY,
  MUTED,
  OwlAvatar,
  PriorityBadge,
  SectionTitle,
  YELLOW,
} from '../components/ui';

export default function TodayScreen() {
  const { state, streak, toggleTask } = useZeitplan();
  const today = todayKey();
  const weekday = todayWeekday();
  const nowMinutes = new Date().getHours() * 60 + new Date().getMinutes();

  const todayAgenda = state.agenda
    .filter((a) => a.day === weekday)
    .sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start));
  const nextAgenda = todayAgenda.find(
    (a) => timeToMinutes(a.end) > nowMinutes,
  );

  const todayTasks = state.tasks.filter((t) => t.deadline === today);
  const doneToday = todayTasks.filter((t) => t.done).length;
  const urgent = [...state.tasks]
    .filter((t) => !t.done)
    .sort((a, b) => (a.deadline + a.time < b.deadline + b.time ? -1 : 1))[0];
  const reminders = allReminders(state.tasks).slice(0, 5);
  const weekDone = state.tasks.filter((t) => t.done).length;
  const weekTotal = state.tasks.length;

  return (
    <ScrollView style={styles.root} showsVerticalScrollIndicator={false}>
      <View style={styles.greeting}>
        <OwlAvatar size={56} />
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={styles.date}>{formatDateLong(today)}</Text>
          <Text style={styles.halo}>Halo, {state.userName} 👋</Text>
          <Text style={styles.sub}>
            {todayTasks.length === 0
              ? 'Tidak ada tugas hari ini. Tambah satu yuk!'
              : `${doneToday} dari ${todayTasks.length} tugas hari ini selesai.`}
          </Text>
        </View>
      </View>

      <Card style={styles.streakCard}>
        <Text style={styles.streakEmoji}>🔥</Text>
        <View style={{ flex: 1 }}>
          <Text style={styles.streakNumber}>{streak} hari</Text>
          <Text style={styles.streakLabel}>
            Streak kamu — selesaikan minimal 1 tugas sehari agar tidak putus.
          </Text>
        </View>
        <View style={styles.streakBadge}>
          <Text style={styles.streakBadgeText}>🔥 {streak}</Text>
        </View>
      </Card>

      <SectionTitle title="Agenda berikutnya" />
      {nextAgenda ? (
        <Card style={[styles.agendaCard, { borderLeftColor: BLUE, borderLeftWidth: 4 }]}>
          <Text style={styles.agendaTitle}>{nextAgenda.title}</Text>
          <Text style={styles.agendaMeta}>
            {nextAgenda.start}–{nextAgenda.end}
            {nextAgenda.location ? ` · ${nextAgenda.location}` : ''}
          </Text>
          <CategoryChip category={nextAgenda.category} />
        </Card>
      ) : (
        <EmptyState
          emoji="🗓️"
          title="Tidak ada agenda lagi hari ini"
          subtitle="Tambah agenda baru dari tab Jadwal."
        />
      )}

      <SectionTitle title="Progres minggu ini" subtitle={`${weekDone} dari ${weekTotal} tugas selesai`} />
      <Card>
        <View style={styles.progressBar}>
          <View
            style={[
              styles.progressFill,
              { width: `${weekTotal === 0 ? 0 : Math.round((weekDone / weekTotal) * 100)}%` },
            ]}
          />
        </View>
        <Text style={styles.progressText}>
          {weekTotal === 0 ? 'Belum ada tugas.' : `${weekDone}/${weekTotal} selesai`}
        </Text>
      </Card>

      {urgent ? (
        <>
          <SectionTitle title="Paling mendesak" />
          <Card>
            <View style={styles.taskRow}>
              <TouchableOpacity onPress={() => toggleTask(urgent.id)}>
                <Text style={styles.checkbox}>{urgent.done ? '✅' : '⬜'}</Text>
              </TouchableOpacity>
              <View style={{ flex: 1 }}>
                <Text style={styles.taskTitle}>{urgent.title}</Text>
                <Text style={styles.taskMeta}>
                  {urgent.project} · deadline {urgent.deadline} {urgent.time}
                </Text>
                <View style={styles.row}>
                  <PriorityBadge priority={urgent.priority} />
                </View>
              </View>
            </View>
          </Card>
        </>
      ) : null}

      <SectionTitle
        title="Pengingat"
        subtitle="H-1 pukul 19:00 dan 1 jam sebelum deadline"
      />
      {reminders.length === 0 ? (
        <EmptyState
          emoji="⏰"
          title="Tidak ada pengingat"
          subtitle="Pengingat muncul untuk tugas yang belum selesai."
        />
      ) : (
        reminders.map((r) => (
          <Card key={`${r.taskId}-${r.label}`} style={styles.reminderCard}>
            <Text style={styles.reminderTitle}>⏰ {r.taskTitle}</Text>
            <Text style={styles.reminderMeta}>
              {r.label} · {r.whenKey}
            </Text>
          </Card>
        ))
      )}

      <SectionTitle title="Tugas hari ini" />
      {todayTasks.length === 0 ? (
        <EmptyState emoji="✅" title="Hari ini kosong" subtitle="Nikmati harimu, atau tambah tugas baru." />
      ) : (
        todayTasks.map((t) => (
          <Card key={t.id} style={styles.taskCard}>
            <View style={styles.taskRow}>
              <TouchableOpacity onPress={() => toggleTask(t.id)}>
                <Text style={styles.checkbox}>{t.done ? '✅' : '⬜'}</Text>
              </TouchableOpacity>
              <View style={{ flex: 1 }}>
                <Text style={[styles.taskTitle, t.done ? styles.taskDone : undefined]}>
                  {t.title}
                </Text>
                <Text style={styles.taskMeta}>
                  {t.project} · {t.time}
                </Text>
              </View>
              <PriorityBadge priority={t.priority} />
            </View>
          </Card>
        ))
      )}
      <View style={{ height: 24 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 16 },
  greeting: { alignItems: 'center', flexDirection: 'row', marginTop: 8 },
  date: { color: MUTED, fontSize: 12 },
  halo: { color: NAVY, fontSize: 22, fontWeight: '800' },
  sub: { color: MUTED, fontSize: 13, marginTop: 2 },
  streakCard: {
    alignItems: 'center',
    backgroundColor: BLUE,
    borderWidth: 0,
    flexDirection: 'row',
    marginTop: 16,
  },
  streakEmoji: { fontSize: 28, marginRight: 10 },
  streakNumber: { color: '#fff', fontSize: 20, fontWeight: '800' },
  streakLabel: { color: '#DBEAFE', fontSize: 12, marginTop: 2 },
  streakBadge: {
    backgroundColor: YELLOW,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  streakBadgeText: { color: NAVY, fontWeight: '800' },
  agendaCard: { padding: 16 },
  agendaTitle: { color: NAVY, fontSize: 16, fontWeight: '700' },
  agendaMeta: { color: MUTED, fontSize: 13, marginVertical: 6 },
  progressBar: {
    backgroundColor: '#E2E8F0',
    borderRadius: 999,
    height: 10,
    overflow: 'hidden',
  },
  progressFill: { backgroundColor: '#22C55E', height: 10 },
  progressText: { color: MUTED, fontSize: 12, marginTop: 8 },
  taskRow: { alignItems: 'center', flexDirection: 'row' },
  checkbox: { fontSize: 22, marginRight: 10 },
  taskTitle: { color: NAVY, fontSize: 15, fontWeight: '700' },
  taskDone: { color: MUTED, textDecorationLine: 'line-through' },
  taskMeta: { color: MUTED, fontSize: 12, marginTop: 2 },
  taskCard: { marginBottom: 8, padding: 14 },
  row: { flexDirection: 'row', marginTop: 6 },
  reminderCard: { marginBottom: 8, padding: 14 },
  reminderTitle: { color: NAVY, fontSize: 14, fontWeight: '700' },
  reminderMeta: { color: MUTED, fontSize: 12, marginTop: 4 },
});
