import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import * as Notifications from 'expo-notifications';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ZeitplanProvider, useTheme, useZeitplan } from './src/lib/store';
import { FONT } from './src/lib/theme';
import { BLUE, OwlAvatar } from './src/components/ui';
import { TabIcon } from './src/components/icons';
import type { TabKey } from './src/components/icons';
import TodayScreen from './src/screens/TodayScreen';
import ScheduleScreen from './src/screens/ScheduleScreen';
import TasksScreen from './src/screens/TasksScreen';
import NotesScreen from './src/screens/NotesScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import type { ProfilePage } from './src/screens/ProfileScreen';
import LicensesScreen from './src/screens/LicensesScreen';
import LoginScreen from './src/screens/LoginScreen';
import GuestNameScreen from './src/screens/GuestNameScreen';
import ThemeScreen from './src/screens/ThemeScreen';
import AccountScreen from './src/screens/AccountScreen';
import SharingScreen from './src/screens/SharingScreen';
import StorageScreen from './src/screens/StorageScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import AboutScreen from './src/screens/AboutScreen';

const TABS: { key: TabKey; label: string }[] = [
  { key: 'today', label: 'Hari Ini' },
  { key: 'schedule', label: 'Jadwal' },
  { key: 'tasks', label: 'Tugas' },
  { key: 'notes', label: 'Catatan' },
  { key: 'profile', label: 'Profil' },
];

type SubPage = ProfilePage | 'licenses';

function Shell() {
  const [tab, setTab] = useState<TabKey>('today');
  const [page, setPage] = useState<SubPage | null>(null);
  const [licensesReturn, setLicensesReturn] = useState<SubPage | null>(null);
  const [authStep, setAuthStep] = useState<'login' | 'guest-name'>('login');
  const insets = useSafeAreaInsets();
  const { theme, isDark } = useTheme();
  const { account, authReady, loginGuest, loginGoogle, setNotifPrompted } = useZeitplan();
  const notifAskedRef = useRef(false);

  // Minta izin notifikasi SEKALI, saat user pertama kali masuk beranda.
  useEffect(() => {
    if (!authReady || !account || account.notifPrompted || notifAskedRef.current) return;
    notifAskedRef.current = true;
    Alert.alert(
      'Aktifkan notifikasi?',
      'Aktifkan notifikasi agar Zeitplan bisa mengingatkan jadwal dan tugasmu.',
      [
        {
          text: 'Nanti saja',
          style: 'cancel',
          onPress: () => setNotifPrompted(false),
        },
        {
          text: 'Aktifkan notifikasi',
          onPress: async () => {
            try {
              const res = await Notifications.requestPermissionsAsync();
              setNotifPrompted(res.status === 'granted');
            } catch {
              setNotifPrompted(false);
            }
          },
        },
      ],
    );
  }, [authReady, account, setNotifPrompted]);

  if (!authReady) {
    return (
      <View style={[styles.root, { backgroundColor: theme.bg }]}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <View style={styles.loading}>
          <OwlAvatar size={72} />
          <ActivityIndicator size="large" color={BLUE} style={{ marginTop: 24 }} />
        </View>
      </View>
    );
  }

  // Belum login / belum onboarding -> layar masuk.
  if (!account) {
    if (authStep === 'guest-name') {
      return (
        <View style={[styles.root, { backgroundColor: theme.bg }]}>
          <StatusBar style={isDark ? 'light' : 'dark'} />
          <GuestNameScreen
            onSubmit={(name) => {
              loginGuest(name);
              setAuthStep('login');
            }}
          />
        </View>
      );
    }
    return (
      <View style={[styles.root, { backgroundColor: theme.bg }]}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <LoginScreen
          onGoogleLogin={(profile) => loginGoogle(profile)}
          onGuest={() => setAuthStep('guest-name')}
        />
      </View>
    );
  }

  const openLicenses = (from: SubPage | null) => {
    setLicensesReturn(from);
    setPage('licenses');
  };

  if (page === 'licenses') {
    return (
      <View style={[styles.root, { backgroundColor: theme.bg }]}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <LicensesScreen onBack={() => setPage(licensesReturn)} />
      </View>
    );
  }
  if (page === 'theme') {
    return (
      <View style={[styles.root, { backgroundColor: theme.bg }]}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <ThemeScreen onBack={() => setPage(null)} />
      </View>
    );
  }
  if (page === 'account') {
    return (
      <View style={[styles.root, { backgroundColor: theme.bg }]}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <AccountScreen onBack={() => setPage(null)} />
      </View>
    );
  }
  if (page === 'sharing') {
    return (
      <View style={[styles.root, { backgroundColor: theme.bg }]}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <SharingScreen onBack={() => setPage(null)} />
      </View>
    );
  }
  if (page === 'storage') {
    return (
      <View style={[styles.root, { backgroundColor: theme.bg }]}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <StorageScreen onBack={() => setPage(null)} />
      </View>
    );
  }
  if (page === 'settings') {
    return (
      <View style={[styles.root, { backgroundColor: theme.bg }]}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <SettingsScreen onBack={() => setPage(null)} />
      </View>
    );
  }
  if (page === 'about') {
    return (
      <View style={[styles.root, { backgroundColor: theme.bg }]}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <AboutScreen onBack={() => setPage(null)} onOpenLicenses={() => openLicenses('about')} />
      </View>
    );
  }

  // Beranda utama: TIDAK ADA lagi bar atas global (logo + tanggal +
  // badge versi + tombol gear) — isinya menduplikasi layar Hari Ini.
  // Jarak aman dari status bar diatur di sini (insets.top).
  return (
    <View style={[styles.root, { backgroundColor: theme.bg }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <View style={[styles.content, { paddingTop: insets.top + 10 }]}>
        {tab === 'today' ? <TodayScreen /> : null}
        {tab === 'schedule' ? <ScheduleScreen /> : null}
        {tab === 'tasks' ? <TasksScreen /> : null}
        {tab === 'notes' ? <NotesScreen /> : null}
        {tab === 'profile' ? <ProfileScreen onOpenPage={(p) => setPage(p)} /> : null}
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
