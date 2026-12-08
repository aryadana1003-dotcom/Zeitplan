import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Bell, CalendarDays, ListChecks } from 'lucide-react-native';
import { FlameIcon } from '../components/FlameIcon';
import { MaterialIcon } from '../components/icons';
import { useTheme, useZeitplan } from '../lib/store';
import { agendasToday } from '../lib/agenda';
import { allReminders } from '../lib/reminders';
import { addDaysKey, formatDateLong, isToday, todayKey, todayWeekday, timeToMinutes } from '../lib/dates';
import {
  FONT,
  BLUE,
  Card,
  CategoryChip,
  CheckBox,
  EmptyState,
  PriorityBadge,
  ProfilePhoto,
  SectionTitle,
  TAB_BAR_CLEARANCE,
  YELLOW,
} from '../components/ui';

export default function TodayScreen({
  onOpenProfile,
  onOpenStreakStats,
}: {
  onOpenProfile: () => void;
  onOpenStreakStats: () => void;
}) {
  const { state, streak, showStreakOnHome, toggleTask, account } = useZeitplan();
  const { theme } = useTheme();
  const today = todayKey();
  const weekday = todayWeekday();
  const nowMinutes = new Date().getHours() * 60 + new Date().getMinutes();

  // Agenda hari ini: bertanggal hari ini, atau berulang mingguan di
  // hari ini (pakai helper — filter `a.day === weekday` saja salah,
  // karena agenda bertanggal minggu depan yang harinya sama ikut tampil).
  const todayAgenda = agendasToday(state.agenda).sort(
    (a, b) => timeToMinutes(a.start) - timeToMinutes(b.start),
  );
  const nextAgenda = todayAgenda.find(
    (a) => timeToMinutes(a.end) > nowMinutes,
  );

  const todayTasks = state.tasks.filter((t) => t.deadline === today);
  const doneToday = todayTasks.filter((t) => t.done).length;
  const urgent = [...state.tasks]
    .filter((t) => !t.done)
    .sort((a, b) => (a.deadline + a.time < b.deadline + b.time ? -1 : 1))[0];
  const reminders = allReminders(state.tasks).slice(0, 5);
  // "Progres minggu ini" — hanya tugas yang deadline-nya di minggu ini
  // (Senin–Minggu), bukan semua tugas yang pernah ada (bug 2026-12-08:
  // sebelumnya menghitung SELURUH tugas, jadi labelnya menyesatkan).
  const mondayKey = addDaysKey(today, -weekday);
  const sundayKey = addDaysKey(mondayKey, 6);
  const weekTasks = state.tasks.filter(
    (t) => t.deadline >= mondayKey && t.deadline <= sundayKey,
  );
  const weekDone = weekTasks.filter((t) => t.done).length;
  const weekTotal = weekTasks.length;

  return (
    <View style={styles.root}>
      {/* Header DIKUNCI (di luar ScrollView): avatar + sapaan tidak
          ikut ke-scroll; avatar bisa ditekan untuk membuka Profil. */}
      <View style={styles.greeting}>
        <TouchableOpacity
          onPress={onOpenProfile}
          accessibilityLabel="Buka Profil"
          accessibilityRole="button">
          <ProfilePhoto photoUri={account?.photoUri} size={56} />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={[styles.date, { color: theme.muted }]}>{formatDateLong(today)}</Text>
          <Text style={[styles.halo, { color: theme.text }]}>Halo, {state.userName}</Text>
          <Text style={[styles.sub, { color: theme.muted }]}>
            {todayTasks.length === 0
              ? 'Tidak ada tugas hari ini. Tambah satu yuk!'
              : `${doneToday} dari ${todayTasks.length} tugas hari ini selesai.`}
          </Text>
        </View>
      </View>

      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
      {/* Kartu streak bisa DITEKAN → pop-up statistik streak. Bisa
          disembunyikan lewat toggle "Streak di Beranda" di pop-up itu. */}
      {showStreakOnHome ? (
        <TouchableOpacity onPress={onOpenStreakStats} activeOpacity={0.85} accessibilityLabel="Lihat statistik streak">
          <Card style={styles.streakCard}>
            <FlameIcon streak={streak} size={30} />
            <View style={{ flex: 1, marginLeft: 10 }}>
              <Text style={styles.streakNumber}>{streak} hari</Text>
              <Text style={styles.streakLabel}>
                Streak kamu — selesaikan minimal 1 tugas sehari agar tidak putus.
              </Text>
            </View>
            <View style={styles.streakBadge}>
              <FlameIcon streak={streak} size={14} />
              <Text style={styles.streakBadgeText}>{streak}</Text>
            </View>
          </Card>
        </TouchableOpacity>
      ) : null}

      <SectionTitle title="Agenda berikutnya" />
      {nextAgenda ? (
        <Card style={[styles.agendaCard, { borderLeftColor: BLUE, borderLeftWidth: 4 }]}>
          <Text style={[styles.agendaTitle, { color: theme.text }]}>{nextAgenda.title}</Text>
          <Text style={[styles.agendaMeta, { color: theme.muted }]}>
            {nextAgenda.start}–{nextAgenda.end}
            {nextAgenda.location ? ` · ${nextAgenda.location}` : ''}
          </Text>
          <CategoryChip category={nextAgenda.category} />
        </Card>
      ) : (
        <EmptyState
          icon={<CalendarDays size={40} color={theme.muted} />}
          title="Tidak ada agenda lagi hari ini"
          subtitle="Tambah agenda baru dari tab Jadwal."
        />
      )}

      <SectionTitle title="Progres minggu ini" subtitle={`${weekDone} dari ${weekTotal} tugas selesai`} />
      <Card>
        <View style={[styles.progressBar, { backgroundColor: theme.track }]}>
          <View
            style={[
              styles.progressFill,
              { width: `${weekTotal === 0 ? 0 : Math.round((weekDone / weekTotal) * 100)}%` },
            ]}
          />
        </View>
        <Text style={[styles.progressText, { color: theme.muted }]}>
          {weekTotal === 0 ? 'Belum ada tugas.' : `${weekDone}/${weekTotal} selesai`}
        </Text>
      </Card>

      {urgent ? (
        <>
          <SectionTitle title="Paling mendesak" />
          <Card>
            <View style={styles.taskRow}>
              <CheckBox checked={urgent.done} onPress={() => toggleTask(urgent.id)} />
              <View style={{ flex: 1 }}>
                <Text
                  style={[
                    styles.taskTitle,
                    { color: urgent.done ? theme.muted : theme.text },
                    urgent.done ? styles.taskDone : undefined,
                    urgent.done ? { textDecorationColor: theme.strike } : undefined,
                  ]}>
                  {urgent.title}
                </Text>
                <Text style={[styles.taskMeta, { color: theme.muted }]}>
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
          icon={<Bell size={40} color={theme.muted} />}
          title="Tidak ada pengingat"
          subtitle="Pengingat muncul untuk tugas yang belum selesai."
        />
      ) : (
        reminders.map((r) => (
          <Card key={`${r.taskId}-${r.label}`} style={styles.reminderCard}>
            <View style={styles.reminderRow}>
              <MaterialIcon name="notifications" size={18} color={theme.muted} />
              <Text style={[styles.reminderTitle, { color: theme.text }]}>{r.taskTitle}</Text>
            </View>
            <Text style={[styles.reminderMeta, { color: theme.muted }]}>
              {r.label} · {r.whenKey}
            </Text>
          </Card>
        ))
      )}

      <SectionTitle title="Tugas hari ini" />
      {todayTasks.length === 0 ? (
        <EmptyState
          icon={<ListChecks size={40} color={theme.muted} />}
          title="Hari ini kosong"
          subtitle="Nikmati harimu, atau tambah tugas baru."
        />
      ) : (
        todayTasks.map((t) => (
          <Card key={t.id} style={styles.taskCard}>
            <View style={styles.taskRow}>
              <CheckBox checked={t.done} onPress={() => toggleTask(t.id)} />
              <View style={{ flex: 1 }}>
                <Text
                  style={[
                    styles.taskTitle,
                    { color: t.done ? theme.muted : theme.text },
                    t.done ? styles.taskDone : undefined,
                    t.done ? { textDecorationColor: theme.strike } : undefined,
                  ]}>
                  {t.title}
                </Text>
                <Text style={[styles.taskMeta, { color: theme.muted }]}>
                  {t.project} · {t.time}
                </Text>
              </View>
              <PriorityBadge priority={t.priority} />
            </View>
          </Card>
        ))
      )}
      {/* Jarak bawah supaya konten paling bawah bisa di-scroll sampai
          kelihatan penuh di atas navbar yang mengambang. */}
      <View style={{ height: TAB_BAR_CLEARANCE }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 16 },
  scroll: { flex: 1 },
  greeting: { alignItems: 'center', flexDirection: 'row', marginTop: 8 },
  date: { fontFamily: FONT.regular, fontSize: 12 },
  halo: { fontSize: 22, fontFamily: FONT.bold },
  sub: { fontFamily: FONT.regular, fontSize: 13, marginTop: 2 },
  streakCard: {
    alignItems: 'center',
    backgroundColor: BLUE,
    borderWidth: 0,
    flexDirection: 'row',
    marginTop: 16,
  },
  streakNumber: { color: '#fff', fontSize: 20, fontFamily: FONT.bold },
  streakLabel: { fontFamily: FONT.regular, color: '#DBEAFE', fontSize: 12, marginTop: 2 },
  streakBadge: {
    alignItems: 'center',
    backgroundColor: YELLOW,
    borderRadius: 999,
    flexDirection: 'row',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  streakBadgeText: { color: '#0F1E3D', fontFamily: FONT.bold },
  agendaCard: { padding: 16 },
  agendaTitle: { fontSize: 16, fontFamily: FONT.bold },
  agendaMeta: { fontFamily: FONT.regular, fontSize: 13, marginVertical: 6 },
  progressBar: {
    borderRadius: 999,
    height: 10,
    overflow: 'hidden',
  },
  progressFill: { backgroundColor: '#22C55E', height: 10 },
  progressText: { fontFamily: FONT.regular, fontSize: 12, marginTop: 8 },
  taskRow: { alignItems: 'center', flexDirection: 'row' },
  taskTitle: { fontSize: 15, fontFamily: FONT.bold },
  taskDone: { textDecorationLine: 'line-through' },
  taskMeta: { fontFamily: FONT.regular, fontSize: 12, marginTop: 2 },
  taskCard: { marginBottom: 8, padding: 14 },
  row: { flexDirection: 'row', marginTop: 6 },
  reminderCard: { marginBottom: 8, padding: 14 },
  reminderRow: { alignItems: 'center', flexDirection: 'row', gap: 6 },
  reminderTitle: { fontSize: 14, fontFamily: FONT.bold },
  reminderMeta: { fontFamily: FONT.regular, fontSize: 12, marginTop: 4 },
});
