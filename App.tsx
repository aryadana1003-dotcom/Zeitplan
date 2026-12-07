import React, { useState } from 'react';
import { SafeAreaView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { ZeitplanProvider } from './src/lib/store';
import { BG, BLUE, MUTED, NAVY, OwlAvatar, YELLOW } from './src/components/ui';
import TodayScreen from './src/screens/TodayScreen';
import ScheduleScreen from './src/screens/ScheduleScreen';
import TasksScreen from './src/screens/TasksScreen';
import NotesScreen from './src/screens/NotesScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import { formatDateLong, todayKey } from './src/lib/dates';

type Tab = 'today' | 'schedule' | 'tasks' | 'notes' | 'profile';

const TABS: { key: Tab; label: string; emoji: string }[] = [
  { key: 'today', label: 'Hari Ini', emoji: '🏠' },
  { key: 'schedule', label: 'Jadwal', emoji: '🗓️' },
  { key: 'tasks', label: 'Tugas', emoji: '✅' },
  { key: 'notes', label: 'Catatan', emoji: '📝' },
  { key: 'profile', label: 'Profil', emoji: '👤' },
];

function Shell() {
  const [tab, setTab] = useState<Tab>('today');

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <OwlAvatar size={40} />
        <View style={{ flex: 1, marginLeft: 10 }}>
          <Text style={styles.headerTitle}>Zeitplan</Text>
          <Text style={styles.headerDate}>{formatDateLong(todayKey())}</Text>
        </View>
        <View style={styles.headerBadge}>
          <Text style={styles.headerBadgeText}>v1.0.0</Text>
        </View>
      </View>

      <View style={styles.content}>
        {tab === 'today' ? <TodayScreen /> : null}
        {tab === 'schedule' ? <ScheduleScreen /> : null}
        {tab === 'tasks' ? <TasksScreen /> : null}
        {tab === 'notes' ? <NotesScreen /> : null}
        {tab === 'profile' ? <ProfileScreen /> : null}
      </View>

      <View style={styles.tabBar}>
        {TABS.map((t) => {
          const active = tab === t.key;
          return (
            <TouchableOpacity
              key={t.key}
              style={styles.tabButton}
              onPress={() => setTab(t.key)}>
              <Text style={styles.tabEmoji}>{t.emoji}</Text>
              <Text style={[styles.tabLabel, active ? styles.tabLabelActive : undefined]}>
                {t.label}
              </Text>
              {active ? <View style={styles.tabDot} /> : null}
            </TouchableOpacity>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <ZeitplanProvider>
      <Shell />
    </ZeitplanProvider>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: BG, flex: 1 },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  headerTitle: { color: NAVY, fontSize: 20, fontWeight: '800' },
  headerDate: { color: MUTED, fontSize: 12 },
  headerBadge: {
    backgroundColor: YELLOW,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  headerBadgeText: { color: NAVY, fontSize: 11, fontWeight: '800' },
  content: { flex: 1 },
  tabBar: {
    backgroundColor: '#fff',
    borderTopColor: '#E2E8F0',
    borderTopWidth: 1,
    flexDirection: 'row',
    paddingBottom: 8,
    paddingTop: 8,
  },
  tabButton: { alignItems: 'center', flex: 1 },
  tabEmoji: { fontSize: 20 },
  tabLabel: { color: MUTED, fontSize: 11, fontWeight: '600', marginTop: 2 },
  tabLabelActive: { color: BLUE },
  tabDot: {
    backgroundColor: BLUE,
    borderRadius: 3,
    height: 5,
    marginTop: 3,
    width: 5,
  },
});
