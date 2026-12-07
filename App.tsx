import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  PanResponder,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { requestNotificationPermission } from './src/lib/notifications';
import { useFonts } from 'expo-font';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ZeitplanProvider, useTheme, useZeitplan } from './src/lib/store';
import { BLUE_LIGHT, FONT } from './src/lib/theme';
import { BLUE, GlassBackground, OwlAvatar } from './src/components/ui';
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
import WidgetScreen from './src/screens/WidgetScreen';

const TABS: { key: TabKey; label: string }[] = [
  { key: 'today', label: 'Hari Ini' },
  { key: 'schedule', label: 'Jadwal' },
  { key: 'tasks', label: 'Tugas' },
  { key: 'notes', label: 'Catatan' },
  { key: 'profile', label: 'Profil' },
];

type SubPage = ProfilePage | 'licenses' | 'widget';

const TAB_BAR_PADDING_X = 6;
const TAB_BAR_HEIGHT = 76;
/** Gelembung tab aktif: pill horizontal mengikuti konten (ikon + label). */
const PILL_HEIGHT = 48;
/** Lebar dasar pill (tetap) — pill menyesuaikan lebar konten lewat
 *  `scaleX`, BUKAN lewat animasi `width`. Alasannya: `width` bukan
 *  properti transform/opacity sehingga tidak bisa dianimasikan dengan
 *  native driver; meng-animasikan `width` (JS driver) bersamaan dengan
 *  `translateX` (native driver) pada node yang sama membuat React
 *  Native melempar "Attempting to run JS driven animation on animated
 *  node that has been moved to native" dan aplikasi crash saat render
 *  (kejadian 2026-12-07 21:39 WITA). Dengan `scaleX`, SEMUA animasi
 *  pill memakai native driver dan tidak ada lagi animasi JS di node ini.
 *  Pill di-layout dengan lebar tetap PILL_BASE_WIDTH dan posisi kiri 0;
 *  `translateX` dihitung supaya tepi kiri visual pill tepat di
 *  targetLeft setelah scaling di sekitar titik tengah pill. */
const PILL_BASE_WIDTH = 100;
/** Perkiraan lebar pill (ikon 22 + gap 6 + label + padding 28) sebelum
 *  lebar konten terukur lewat onLayout — supaya pill langsung tampil
 *  dan tidak sempat berukuran 0 saat pertama render. */
const PILL_WIDTH_ESTIMATE: Record<TabKey, number> = {
  today: 96,
  schedule: 92,
  tasks: 90,
  notes: 98,
  profile: 92,
};

function Shell() {
  const [tab, setTab] = useState<TabKey>('today');
  const [page, setPage] = useState<SubPage | null>(null);
  const [licensesReturn, setLicensesReturn] = useState<SubPage | null>(null);
  const [authStep, setAuthStep] = useState<'login' | 'guest-name'>('login');
  const insets = useSafeAreaInsets();
  const { theme, isDark } = useTheme();
  const { account, authReady, loginGuest, loginGoogle, setNotifPrompted } = useZeitplan();
  const notifAskedRef = useRef(false);

  // --- Navbar liquid glass: gelembung kaca (pill horizontal) yang
  // berpindah mengikuti tab aktif. Pill mengikuti LEBAR KONTEN tab aktif
  // (ikon + label), BUKAN lebar satu slot tab — pill selebar slot
  // (dulu: tinggi 64px × lebar ~55px) jadi lingkaran raksasa yang
  // menelan label ("Hari Ini" terpotong jadi "Hari In").
  const [barWidth, setBarWidth] = useState(0);
  const tabWidth = barWidth > 0 ? (barWidth - TAB_BAR_PADDING_X * 2) / TABS.length : 0;
  const activeIndex = TABS.findIndex((t) => t.key === tab);
  // Lebar konten (ikon + label) tab aktif, diukur lewat onLayout.
  const [measuredWidths, setMeasuredWidths] = useState<Partial<Record<TabKey, number>>>({});
  const pillLeft = useRef(new Animated.Value(0)).current;
  const pillScaleX = useRef(new Animated.Value(PILL_WIDTH_ESTIMATE.today / PILL_BASE_WIDTH)).current;
  const dragX = useRef(new Animated.Value(0)).current;
  const pillScale = useRef(new Animated.Value(1)).current;
  // Ref untuk PanResponder (dibuat sekali) supaya callback-nya selalu
  // membaca index & lebar tab terbaru, bukan nilai render pertama.
  const activeIndexRef = useRef(activeIndex);
  const tabWidthRef = useRef(0);
  activeIndexRef.current = activeIndex;

  // Posisi X dan lebar pill dihitung dari slot tab aktif + lebar konten,
  // lalu dianimasikan keduanya dengan spring saat pindah tab. Pill
  // dijepit (clamp) di dalam bar supaya tidak terpotong tepi bar pada
  // tab pertama/terakhir — label tetap tertutup penuh oleh pill.
  // Lebar pill diwujudkan lewat scaleX (native driver), bukan animasi
  // width (JS driver) — mencampur keduanya pada node yang sama membuat
  // aplikasi crash (lihat komentar PILL_BASE_WIDTH di atas).
  useEffect(() => {
    tabWidthRef.current = tabWidth;
    if (tabWidth <= 0 || barWidth <= 0) return;
    const contentWidth = measuredWidths[tab] ?? 0;
    const targetWidth =
      contentWidth > 0 ? contentWidth + 28 : PILL_WIDTH_ESTIMATE[tab];
    const slotCenter = TAB_BAR_PADDING_X + tabWidth * activeIndex + tabWidth / 2;
    const targetLeft = Math.max(
      TAB_BAR_PADDING_X,
      Math.min(
        slotCenter - targetWidth / 2,
        barWidth - TAB_BAR_PADDING_X - targetWidth,
      ),
    );
    const targetScaleX = targetWidth / PILL_BASE_WIDTH;
    // scaleX bekerja di sekitar titik tengah pill (lebar dasar 100):
    // tepi kiri visual = tx + 50 - 50*scaleX, jadi tx berikut membuat
    // tepi kiri visual tepat di targetLeft.
    const targetTx = targetLeft - (PILL_BASE_WIDTH / 2) * (1 - targetScaleX);
    Animated.parallel([
      Animated.spring(pillLeft, {
        toValue: targetTx,
        friction: 9,
        tension: 110,
        useNativeDriver: true,
      }),
      Animated.spring(pillScaleX, {
        toValue: targetScaleX,
        friction: 9,
        tension: 110,
        useNativeDriver: true,
      }),
    ]).start();
  }, [activeIndex, tabWidth, barWidth, tab, measuredWidths, pillLeft, pillScaleX]);

  const pressPill = (to: number) => {
    Animated.sequence([
      Animated.timing(pillScale, { toValue: to, duration: 110, useNativeDriver: true }),
      Animated.spring(pillScale, { toValue: 1, friction: 6, tension: 120, useNativeDriver: true }),
    ]).start();
  };

  // Geser (swipe) kiri/kanan pada tab bar untuk pindah tab.
  const tabPanResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_e, g) =>
        Math.abs(g.dx) > 12 && Math.abs(g.dy) < 24,
      onPanResponderMove: (_e, g) => {
        const w = tabWidthRef.current;
        if (w > 0) {
          dragX.setValue(Math.max(-w, Math.min(w, g.dx)));
        }
      },
      onPanResponderRelease: (_e, g) => {
        Animated.timing(dragX, { toValue: 0, duration: 160, useNativeDriver: true }).start();
        const idx = activeIndexRef.current;
        if (g.dx < -40 && idx < TABS.length - 1) {
          setTab(TABS[idx + 1].key);
        } else if (g.dx > 40 && idx > 0) {
          setTab(TABS[idx - 1].key);
        }
      },
      onPanResponderTerminate: () => {
        Animated.timing(dragX, { toValue: 0, duration: 160, useNativeDriver: true }).start();
      },
    }),
  ).current;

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
              const status = await requestNotificationPermission();
              setNotifPrompted(status === 'granted');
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
      <GlassBackground>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <View style={styles.loading}>
          <OwlAvatar size={72} />
          <ActivityIndicator size="large" color={BLUE} style={{ marginTop: 24 }} />
        </View>
      </GlassBackground>
    );
  }

  // Belum login / belum onboarding -> layar masuk.
  if (!account) {
    if (authStep === 'guest-name') {
      return (
        <GlassBackground>
          <StatusBar style={isDark ? 'light' : 'dark'} />
          <GuestNameScreen
            onSubmit={(name) => {
              loginGuest(name);
              setAuthStep('login');
            }}
          />
        </GlassBackground>
      );
    }
    return (
      <GlassBackground>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <LoginScreen
          onGoogleLogin={(profile) => loginGoogle(profile)}
          onGuest={() => setAuthStep('guest-name')}
        />
      </GlassBackground>
    );
  }

  const openLicenses = (from: SubPage | null) => {
    setLicensesReturn(from);
    setPage('licenses');
  };

  if (page === 'licenses') {
    return (
      <GlassBackground>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <LicensesScreen onBack={() => setPage(licensesReturn)} />
      </GlassBackground>
    );
  }
  if (page === 'theme') {
    return (
      <GlassBackground>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <ThemeScreen onBack={() => setPage(null)} />
      </GlassBackground>
    );
  }
  if (page === 'account') {
    return (
      <GlassBackground>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <AccountScreen onBack={() => setPage(null)} />
      </GlassBackground>
    );
  }
  if (page === 'sharing') {
    return (
      <GlassBackground>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <SharingScreen onBack={() => setPage(null)} />
      </GlassBackground>
    );
  }
  if (page === 'storage') {
    return (
      <GlassBackground>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <StorageScreen onBack={() => setPage(null)} />
      </GlassBackground>
    );
  }
  if (page === 'settings') {
    return (
      <GlassBackground>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <SettingsScreen
          onBack={() => setPage(null)}
          onOpenWidget={() => setPage('widget')}
        />
      </GlassBackground>
    );
  }
  if (page === 'widget') {
    return (
      <GlassBackground>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <WidgetScreen onBack={() => setPage('settings')} />
      </GlassBackground>
    );
  }
  if (page === 'about') {
    return (
      <GlassBackground>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <AboutScreen onBack={() => setPage(null)} onOpenLicenses={() => openLicenses('about')} />
      </GlassBackground>
    );
  }

  // Beranda utama: TIDAK ADA lagi bar atas global (logo + tanggal +
  // badge versi + tombol gear) — isinya menduplikasi layar Hari Ini.
  // Jarak aman dari status bar diatur di sini (insets.top).
  return (
    <GlassBackground>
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
        ]}
        {...tabPanResponder.panHandlers}>
        <BlurView
          intensity={isDark ? 55 : 75}
          tint={isDark ? 'dark' : 'light'}
          style={[
            styles.tabBar,
            { backgroundColor: theme.tabBar, borderColor: theme.glassBorder },
          ]}
          onLayout={(e) => setBarWidth(e.nativeEvent.layout.width)}>
          {/* Gelembung kaca tab aktif — pill horizontal mengikuti konten,
              berpindah + berubah lebar (lewat scaleX, native driver)
              dengan animasi spring */}
          {tabWidth > 0 ? (
            <Animated.View
              style={[
                styles.tabPill,
                {
                  height: PILL_HEIGHT,
                  width: PILL_BASE_WIDTH,
                  transform: [
                    { translateX: Animated.add(pillLeft, dragX) },
                    { scaleX: pillScaleX },
                    { scale: pillScale },
                  ],
                },
              ]}>
              <LinearGradient
                colors={[BLUE, BLUE_LIGHT]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.tabPillGradient}
              />
            </Animated.View>
          ) : null}
          {TABS.map((t) => {
            const active = tab === t.key;
            return (
              <TouchableOpacity
                key={t.key}
                style={styles.tabButton}
                onPress={() => setTab(t.key)}
                onPressIn={() => pressPill(1.06)}
                onLongPress={() => {
                  setTab(t.key);
                  pressPill(1.14);
                }}
                delayLongPress={220}
                accessibilityLabel={t.label}
                accessibilityState={{ selected: active }}>
                {/* Lebar konten tab aktif diukur di sini (ikon + label),
                    supaya pill tahu selebar apa ia harus mengembang. */}
                <View
                  style={styles.tabContent}
                  onLayout={
                    active
                      ? (e) => {
                          const w = e.nativeEvent.layout.width;
                          if (w > 0 && measuredWidths[t.key] !== w) {
                            setMeasuredWidths((prev) => ({ ...prev, [t.key]: w }));
                          }
                        }
                      : undefined
                  }>
                  <TabIcon
                    tab={t.key}
                    size={22}
                    color={active ? '#fff' : theme.inactive}
                  />
                  {active ? (
                    <Text style={styles.tabLabelActive} numberOfLines={1}>
                      {t.label}
                    </Text>
                  ) : null}
                </View>
              </TouchableOpacity>
            );
          })}
        </BlurView>
      </View>
    </GlassBackground>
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
        <LinearGradient
          colors={['#cbe9fd', '#EAF3FE', '#F4F7FE']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.loading}>
          <OwlAvatar size={72} />
          <ActivityIndicator size="large" color={BLUE} style={{ marginTop: 24 }} />
        </LinearGradient>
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
  loading: {
    alignItems: 'center',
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
    borderRadius: 38,
    borderWidth: 1,
    elevation: 10,
    flexDirection: 'row',
    height: TAB_BAR_HEIGHT,
    overflow: 'hidden',
    paddingHorizontal: TAB_BAR_PADDING_X,
    shadowColor: '#03195b',
    shadowOffset: { height: 6, width: 0 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
  },
  tabPill: {
    borderRadius: PILL_HEIGHT / 2,
    left: 0,
    overflow: 'hidden',
    position: 'absolute',
    top: (TAB_BAR_HEIGHT - PILL_HEIGHT) / 2,
    elevation: 4,
    shadowColor: '#03195b',
    shadowOffset: { height: 3, width: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  tabPillGradient: { flex: 1 },
  tabButton: {
    alignItems: 'center',
    flex: 1,
    height: TAB_BAR_HEIGHT - 12,
    justifyContent: 'center',
    zIndex: 1,
  },
  tabContent: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  tabLabelActive: { color: '#fff', fontSize: 12, fontFamily: FONT.bold },
});
