import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ZeitplanProvider, useTheme } from './src/lib/store';
import { FONT } from './src/lib/theme';
import { BLUE, OwlAvatar, YELLOW } from './src/components/ui';
import { MaterialIcon, TabIcon } from './src/components/icons';
import type { TabKey } from './src/components/icons';
import TodayScreen from './src/screens/TodayScreen';
import ScheduleScreen from './src/screens/ScheduleScreen';
import TasksScreen from './src/screens/TasksScreen';
import NotesScreen from './src/screens/NotesScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import LicensesScreen from './src/screens/LicensesScreen';
import { formatDateLong, todayKey } from './src/lib/dates';

const TABS: { key: TabKey; label: string }[] = [
  { key: 'today', label: 'Hari Ini' },
  { key: 'schedule', label: 'Jadwal' },
  { key: 'tasks', label: 'Tugas' },
  { key: 'notes', label: 'Catatan' },
  { key: 'profile', label: 'Profil' },
];

function Shell() {
  const [tab, setTab] = useState<TabKey>('today');
  const [screen, setScreen] = useState<'main' | 'licenses'>('main');
  const insets = useSafeAreaInsets();
  const { theme, isDark } = useTheme();

  if (screen === 'licenses') {
    return (
      <View style={[styles.root, { backgroundColor: theme.bg }]}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <LicensesScreen onBack={() => setScreen('main')} />
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: theme.bg }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <View
        style={[
          styles.header,
          { paddingTop: insets.top + 12, paddingBottom: 8 },
        ]}>
        <OwlAvatar size={40} />
        <View style={{ flex: 1, marginLeft: 10 }}>
          <Text style={[styles.headerTitle, { color: theme.text }]}>Zeitplan</Text>
          <Text style={[styles.headerDate, { color: theme.muted }]}>
            {formatDateLong(todayKey())}
          </Text>
        </View>
        <View style={styles.headerBadge}>
          <Text style={styles.headerBadgeText}>v1.0.0</Text>
        </View>
        <TouchableOpacity
          style={[styles.settingsButton, { backgroundColor: theme.card, borderColor: theme.border }]}
          onPress={() => setTab('profile')}
          accessibilityLabel="Buka pengaturan">
          <MaterialIcon name="settings" size={22} color={theme.muted} />
        </TouchableOpacity>
      </View>

      <View style={styles.content}>
        {tab === 'today' ? <TodayScreen /> : null}
        {tab === 'schedule' ? <ScheduleScreen /> : null}
        {tab === 'tasks' ? <TasksScreen /> : null}
        {tab === 'notes' ? <NotesScreen /> : null}
        {tab === 'profile' ? <ProfileScreen onOpenLicenses={() => setScreen('licenses')} /> : null}
      </View>

      <View
        style={[
          styles.tabBarWrap,
          { paddingBottom: insets.bottom + 10 },
        ]}>
        <View
          style={[
            styles.tabBar,
            {
              backgroundColor: theme.tabBar,
              borderColor: theme.border,
              shadowColor: theme.shadow,
            },
          ]}>
          {TABS.map((t) => {
            const active = tab === t.key;
            return (
              <TouchableOpacity
                key={t.key}
                style={[
                  styles.tabButton,
                  active ? styles.tabButtonActive : undefined,
                ]}
                onPress={() => setTab(t.key)}
                accessibilityLabel={t.label}
                accessibilityState={{ selected: active }}>
                <TabIcon
                  tab={t.key}
                  size={22}
                  color={active ? '#fff' : theme.inactive}
                />
                {active ? (
                  <Text style={styles.tabLabelActive}>{t.label}</Text>
                ) : null}
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </View>
  );
}

export default function App() {
  // Muat Plus Jakarta Sans dulu; jangan render teks aplikasi sebelum
  // font siap, supaya tidak ada teks yang sempat tampil dengan font sistem.
  // Kalau pemuatan font gagal (seharusnya tidak terjadi karena font
  // terbundel lokal), lanjutkan saja agar aplikasi tidak macet di layar muat.
  const [fontsLoaded, fontError] = useFonts({
    [FONT.regular]: PlusJakartaSans_400Regular,
    [FONT.medium]: PlusJakartaSans_500Medium,
    [FONT.semiBold]: PlusJakartaSans_600SemiBold,
    [FONT.bold]: PlusJakartaSans_700Bold,
  });

  if (!fontsLoaded && !fontError) {
    return (
      <SafeAreaProvider>
        <View style={styles.loading}>
          <OwlAvatar size={72} />
          <ActivityIndicator size="large" color={BLUE} style={{ marginTop: 24 }} />
        </View>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <ZeitplanProvider>
        <Shell />
      </ZeitplanProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  loading: {
    alignItems: 'center',
    backgroundColor: '#F4F7FE',
    flex: 1,
    justifyContent: 'center',
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    paddingHorizontal: 16,
  },
  headerTitle: { fontSize: 20, fontFamily: FONT.bold },
  headerDate: { fontFamily: FONT.regular, fontSize: 12 },
  headerBadge: {
    backgroundColor: YELLOW,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  headerBadgeText: { color: '#0F1E3D', fontSize: 11, fontFamily: FONT.bold },
  settingsButton: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    height: 40,
    justifyContent: 'center',
    marginLeft: 8,
    width: 40,
  },
  content: { flex: 1 },
  tabBarWrap: {
    backgroundColor: 'transparent',
    paddingHorizontal: 16,
    paddingTop: 6,
  },
  tabBar: {
    alignItems: 'center',
    borderRadius: 26,
    borderWidth: 1,
    elevation: 8,
    flexDirection: 'row',
    paddingHorizontal: 6,
    paddingVertical: 6,
    shadowOffset: { height: 4, width: 0 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
  },
  tabButton: {
    alignItems: 'center',
    borderRadius: 20,
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'center',
    paddingVertical: 9,
  },
  tabButtonActive: { backgroundColor: BLUE, flex: 1.6, paddingHorizontal: 10 },
  tabLabelActive: { color: '#fff', fontSize: 12, fontFamily: FONT.bold },
});
