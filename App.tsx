import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  BackHandler,
  Linking,
  PanResponder,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import {
  requestNotificationPermission,
  rescheduleAllNotifications,
  setupNotifications,
} from './src/lib/notifications';
import { refreshWidgetData } from './src/lib/widgetData';
import { ErrorBoundary } from './src/components/ErrorBoundary';
import { decodeSharedLink } from './src/lib/shareCodec';
import { useFonts } from 'expo-font';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ZeitplanProvider, useTheme, useZeitplan } from './src/lib/store';
import { BLUE_LIGHT, FONT } from './src/lib/theme';
import { BLUE, AppBackground, OwlAvatar } from './src/components/ui';
import { TabIcon } from './src/components/icons';
import type { TabKey } from './src/components/icons';
import StreakStatsModal from './src/components/StreakStatsModal';
import TodayScreen from './src/screens/TodayScreen';
import ScheduleScreen from './src/screens/ScheduleScreen';
import TasksScreen from './src/screens/TasksScreen';
import NotesScreen from './src/screens/NotesScreen';
import NoteEditorScreen from './src/screens/NoteEditorScreen';
import type { NoteItem } from './src/types';
import ProfileScreen from './src/screens/ProfileScreen';
import type { ProfilePage } from './src/screens/ProfileScreen';
import LicensesScreen from './src/screens/LicensesScreen';
import LoginScreen from './src/screens/LoginScreen';
import GuestNameScreen from './src/screens/GuestNameScreen';
import ThemeScreen from './src/screens/ThemeScreen';
import AccountScreen from './src/screens/AccountScreen';
import SharingScreen from './src/screens/SharingScreen';
import type { SharingEntryView } from './src/screens/SharingScreen';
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

const TAB_BAR_PADDING_X = 4;
const TAB_BAR_HEIGHT = 72;
/**
 * Tab bar vertikal (revisi 2026-12-07): tiap tab berisi IKON DI ATAS
 * dan LABEL DI BAWAH ikon. Sejak revisi 2026-12-08, tab aktif ditandai
 * pill yang membungkus SELURUH item tab vertikal (ikon + label), bukan
 * lagi hanya di belakang ikon: lebar TETAP 64px × tinggi 56px
 * (setinggi area isi bar), mengikuti lebar slot tab (65,6px di layar
 * 360px) — dilebarkan dari 60px (revisi 2026-12-08) supaya label
 * "Hari Ini" tidak terlalu rapat ke pinggir pill.
 *
 * LARANGAN KERAS (pelajaran dari crash 2026-12-07 21:39 WITA): jangan
 * pernah menganimasikan properti `width` (JS driver) bersamaan dengan
 * transform native-driver pada node yang sama — React Native melempar
 * "Attempting to run JS driven animation on animated node that has
 * been moved to native" dan aplikasi crash. Karena lebar pill TETAP,
 * yang dianimasikan hanya `translateX` (dan `scale` saat ditekan),
 * semuanya dengan native driver. Tidak ada lagi pengukuran lebar
 * konten (measuredWidths) dan tidak ada scaleX.
 */
const PILL_WIDTH = 64;
const PILL_HEIGHT = 56;

function Shell() {
  const [tab, setTab] = useState<TabKey>('today');
  const [page, setPage] = useState<SubPage | null>(null);
  // Halaman editor catatan (layar penuh): null = tidak dibuka,
  // { note: null } = catatan baru, { note } = ubah catatan lama.
  const [noteEditor, setNoteEditor] = useState<{ note: NoteItem | null } | null>(null);
  // Pop-up statistik streak (dibuka dari Beranda & Profil).
  const [streakStatsOpen, setStreakStatsOpen] = useState(false);
  // Permintaan filter Tugas dari luar (kartu "tugas selesai" di Profil).
  // PENTING (bug 2026-12-08): permintaan ini HARUS dikonsumsi SEKALI
  // lalu dibersihkan. Sebelumnya ia tidak pernah dibersihkan, dan karena
  // TasksScreen di-unmount tiap kali tab ditinggal lalu di-mount ulang
  // tiap kali tab dibuka, useEffect di TasksScreen menerapkan filter
  // 'selesai' yang sudah basi di SETIAP pembukaan layar Tugas — layar
  // Tugas selalu terbuka di kategori Selesai, bukan Semua.
  const [tasksFilterRequest, setTasksFilterRequest] = useState<{
    filter: 'semua' | 'belum' | 'selesai';
    nonce: number;
  } | null>(null);
  const clearTasksFilterRequest = useCallback(() => setTasksFilterRequest(null), []);
  const [licensesReturn, setLicensesReturn] = useState<SubPage | null>(null);
  const [authStep, setAuthStep] = useState<'login' | 'guest-name'>('login');
  /**
   * Navigasi masuk halaman berbagi jadwal (revisi v2.1.3): tampilan
   * awal mana yang dibuka ('menu' dari Profil, 'mine'/'imported' dari
   * pop-up "Jadwal bersama" di layar Jadwal, 'importedTable' dari deep
   * link). `nonce` dipakai sebagai key supaya SharingScreen me-mount
   * ulang dengan tampilan awal yang baru tiap kali dibuka.
   */
  const [sharingNav, setSharingNav] = useState<{
    view: SharingEntryView;
    importedId?: string;
    nonce: number;
  } | null>(null);
  const insets = useSafeAreaInsets();
  const { theme, isDark } = useTheme();
  const { state, loaded, account, authReady, loginGuest, loginGoogle, setNotifPrompted, importSharedSchedule } = useZeitplan();
  const notifAskedRef = useRef(false);
  /** Ref ke akun terbaru (dibaca handler deep link tanpa re-subscribe). */
  const accountRef = useRef(account);
  accountRef.current = account;
  /**
   * Id jadwal impor dari deep link yang dibuka SEBELUM akun selesai
   * dimuat / sebelum login — dinavigasikan setelah login berhasil
   * (lihat efek login di bawah).
   */
  const pendingDeepLinkRef = useRef<string | null>(null);

  // Tombol kembali Android (revisi v2.1.2): kembali ke lapisan
  // sebelumnya, BUKAN langsung keluar aplikasi. Urutan lapisan:
  // pop-up streak -> editor catatan -> sub-halaman -> tab lain ->
  // Hari Ini (baru di sini back berarti keluar aplikasi).
  // Pop-up CenteredModal sudah menangani back sendiri lewat
  // onRequestClose; lapis streak di sini menjaga bila modal tertinggal.
  // Alur login: dari isi-nama-tamu kembali ke layar login.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!account) {
        if (authStep === 'guest-name') {
          setAuthStep('login');
          return true;
        }
        return false;
      }
      if (streakStatsOpen) {
        setStreakStatsOpen(false);
        return true;
      }
      if (noteEditor) {
        setNoteEditor(null);
        return true;
      }
      if (page) {
        if (page === 'licenses') setPage(licensesReturn);
        else if (page === 'widget') setPage('settings');
        else setPage(null);
        return true;
      }
      if (tab !== 'today') {
        setTab('today');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [account, authStep, streakStatsOpen, noteEditor, page, licensesReturn, tab]);

  // --- Navbar: pill indikator tab aktif (lebar TETAP, hanya
  // translateX yang dianimasikan — semuanya native driver).
  const [barWidth, setBarWidth] = useState(0);
  const tabWidth = barWidth > 0 ? (barWidth - TAB_BAR_PADDING_X * 2) / TABS.length : 0;
  const activeIndex = TABS.findIndex((t) => t.key === tab);
  const pillLeft = useRef(new Animated.Value(0)).current;
  const dragX = useRef(new Animated.Value(0)).current;
  const pillScale = useRef(new Animated.Value(1)).current;
  // Ref untuk PanResponder (dibuat sekali) supaya callback-nya selalu
  // membaca index & lebar tab terbaru, bukan nilai render pertama.
  const activeIndexRef = useRef(activeIndex);
  const tabWidthRef = useRef(0);
  activeIndexRef.current = activeIndex;

  // Posisi X pill = tengah slot tab aktif, dijepit di dalam bar.
  // Hanya translateX yang dianimasikan (native driver) — lebar pill
  // tetap PILL_WIDTH, jadi tidak ada animasi width/JS driver di node ini.
  useEffect(() => {
    tabWidthRef.current = tabWidth;
    if (tabWidth <= 0 || barWidth <= 0) return;
    const slotLeft = TAB_BAR_PADDING_X + tabWidth * activeIndex;
    const targetLeft = Math.max(
      TAB_BAR_PADDING_X,
      Math.min(slotLeft + (tabWidth - PILL_WIDTH) / 2, barWidth - TAB_BAR_PADDING_X - PILL_WIDTH),
    );
    Animated.spring(pillLeft, {
      toValue: targetLeft,
      friction: 9,
      tension: 110,
      useNativeDriver: true,
    }).start();
  }, [activeIndex, tabWidth, barWidth, pillLeft]);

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

  // Minta izin notifikasi saat user pertama kali masuk beranda — dengan
  // tiga pilihan yang JUJUR (revisi 2026-12-08, permintaan arya):
  // - "Aktifkan notifikasi": minta izin, lalu tandai sudah ditanyakan.
  // - "Nanti saja": tutup prompt HANYA untuk sesi ini (tidak ada yang
  //   disimpan). `notifAskedRef` mencegah prompt muncul berulang dalam
  //   satu sesi yang sama; saat aplikasi dibuka lagi di sesi
  //   berikutnya, prompt MUNCUL LAGI karena `notifPrompted` tetap false.
  // - "Jangan tanyakan lagi": simpan `notifPrompted: true` secara
  //   permanen (perilaku lama) — prompt tidak muncul lagi. Notifikasi
  //   tetap bisa diaktifkan manual dari Pengaturan.
  // Sebelum revisi ini, "Nanti saja" memanggil setNotifPrompted(false)
  // yang tetap menyimpan notifPrompted: true, sehingga prompt tidak
  // pernah muncul lagi — labelnya menyesatkan.
  useEffect(() => {
    if (!authReady || !account || account.notifPrompted || notifAskedRef.current) return;
    notifAskedRef.current = true;
    Alert.alert(
      'Aktifkan notifikasi?',
      'Aktifkan notifikasi agar Zeitplan bisa mengingatkan jadwal dan tugasmu.',
      [
        {
          text: 'Jangan tanyakan lagi',
          onPress: () => setNotifPrompted(false),
        },
        {
          text: 'Nanti saja',
          style: 'cancel',
          // Sengaja TIDAK menyimpan apa-apa: prompt akan muncul lagi
          // saat aplikasi dibuka di sesi berikutnya.
          onPress: () => {},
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

  // Setelah LOGIN berhasil, aplikasi HARUS mendarat di beranda (tab
  // Hari Ini), bukan di halaman yang terakhir dibuka. Penyebab bug yang
  // dilaporkan arya (2026-12-07): `page` tidak pernah di-reset saat
  // keluar/masuk akun — bila user keluar dari halaman "Akun &
  // Sinkronisasi" lalu masuk lagi dalam sesi yang sama, `page` masih
  // bernilai 'account' sehingga Shell langsung merender AccountScreen
  // alih-alih beranda. Efek ini mengunci pendaratan ke beranda setiap
  // kali akun berubah dari null menjadi terisi (login Google maupun tamu).
  const prevAccountRef = useRef(account);
  useEffect(() => {
    const prev = prevAccountRef.current;
    prevAccountRef.current = account;
    if (account && !prev) {
      setTab('today');
      setAuthStep('login');
      // Tautan berbagi yang dibuka sebelum login: setelah login
      // berhasil, langsung buka tabel jadwal yang diimpor itu.
      const pendingId = pendingDeepLinkRef.current;
      if (pendingId) {
        pendingDeepLinkRef.current = null;
        setSharingNav({ view: 'importedTable', importedId: pendingId, nonce: Date.now() });
        setPage('sharing');
      } else {
        setPage(null);
      }
    }
  }, [account]);

  /**
   * Deep link berbagi jadwal (revisi v2.1.3): `zeitplan://bagikan?d=...`
   * (dari tombol "Buka di aplikasi" di halaman web /bagikan) maupun
   * tautan web `https://www.zeitplan.my.id/bagikan?d=...` yang dibuka
   * aplikasi. Tautan di-decode & diimpor, lalu langsung dibuka tabelnya.
   * Tautan tidak valid -> Alert jujur, tidak ada yang diimpor.
   * Bila akun belum siap / belum login, impor tetap dilakukan dan
   * navigasinya ditunda sampai login berhasil (pendingDeepLinkRef).
   */
  const handleSharedLink = useCallback((url: string) => {
    if (!url.includes('bagikan?d=')) return;
    const decoded = decodeSharedLink(url);
    if (!decoded) {
      Alert.alert(
        'Link jadwal tidak valid',
        'Tautan jadwal ini rusak atau tidak didukung. Minta pemilik jadwal membagikan ulang tautannya.',
      );
      return;
    }
    const id = importSharedSchedule(decoded, url);
    if (accountRef.current) {
      setSharingNav({ view: 'importedTable', importedId: id, nonce: Date.now() });
      setPage('sharing');
    } else {
      pendingDeepLinkRef.current = id;
    }
  }, [importSharedSchedule]);

  useEffect(() => {
    Linking.getInitialURL()
      .then((url) => {
        if (url) handleSharedLink(url);
      })
      .catch(() => undefined);
    const sub = Linking.addEventListener('url', ({ url }) => handleSharedLink(url));
    return () => sub.remove();
  }, [handleSharedLink]);

  // Data widget OTOMATIS ter-update (revisi 2026-12-08, permintaan
  // arya): setiap kali agenda/tugas berubah, tulis ulang widget.json
  // dengan debounce 800ms supaya tidak menulis berlebihan saat
  // perubahan beruntun. Tombol manual "Perbarui data widget" dihapus.
  // Widget native Android sendiri tetap me-refresh tampilannya paling
  // cepat tiap 30 menit (updatePeriodMillis) — itu batas sistem.
  // Kegagalan tulis ditelan diam-diam: widget hanya
  // berfungsi di aplikasi, dan aplikasi tidak boleh crash karenanya.
  useEffect(() => {
    const timer = setTimeout(() => {
      refreshWidgetData(state).catch(() => {});
    }, 800);
    return () => clearTimeout(timer);
  }, [state.agenda, state.tasks]);

  // Notifikasi terjadwal NYATA (revisi v2.1.2): jadwalkan ulang
  // pengingat agenda/tugas setiap kali datanya berubah (debounce 1
  // detik) dan saat aplikasi dibuka. Bila izin belum diberikan atau
  // modul tidak ada, fungsi ini diam saja — aplikasi tetap jalan.
  useEffect(() => {
    if (!loaded || !account) return;
    const timer = setTimeout(() => {
      rescheduleAllNotifications(state.agenda, state.tasks).catch(() => {});
    }, 1000);
    return () => clearTimeout(timer);
  }, [loaded, account, state.agenda, state.tasks]);

  if (!authReady) {
    return (
      <AppBackground>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <View style={styles.loading}>
          <OwlAvatar size={72} />
          <ActivityIndicator size="large" color={theme.accent} style={{ marginTop: 24 }} />
        </View>
      </AppBackground>
    );
  }

  // Belum login / belum onboarding -> layar masuk.
  if (!account) {
    if (authStep === 'guest-name') {
      return (
        <AppBackground>
          <StatusBar style={isDark ? 'light' : 'dark'} />
          <GuestNameScreen
            onSubmit={(name) => {
              loginGuest(name);
              setAuthStep('login');
            }}
          />
        </AppBackground>
      );
    }
    return (
      <AppBackground>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <LoginScreen
          onGoogleLogin={(profile) => loginGoogle(profile)}
          onGuest={() => setAuthStep('guest-name')}
        />
      </AppBackground>
    );
  }

  const openLicenses = (from: SubPage | null) => {
    setLicensesReturn(from);
    setPage('licenses');
  };

  if (page === 'licenses') {
    return (
      <AppBackground>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <LicensesScreen onBack={() => setPage(licensesReturn)} />
      </AppBackground>
    );
  }
  if (page === 'theme') {
    return (
      <AppBackground>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <ThemeScreen onBack={() => setPage(null)} />
      </AppBackground>
    );
  }
  if (page === 'account') {
    return (
      <AppBackground>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <AccountScreen onBack={() => setPage(null)} />
      </AppBackground>
    );
  }
  if (page === 'sharing') {
    return (
      <AppBackground>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <SharingScreen
          key={sharingNav?.nonce ?? 'sharing-default'}
          initialView={sharingNav?.view ?? 'menu'}
          initialImportedId={sharingNav?.importedId}
          onBack={() => setPage(null)}
        />
      </AppBackground>
    );
  }
  if (page === 'storage') {
    return (
      <AppBackground>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <StorageScreen onBack={() => setPage(null)} />
      </AppBackground>
    );
  }
  if (page === 'settings') {
    return (
      <AppBackground>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <SettingsScreen
          onBack={() => setPage(null)}
          onOpenWidget={() => setPage('widget')}
        />
      </AppBackground>
    );
  }
  if (page === 'widget') {
    return (
      <AppBackground>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <WidgetScreen onBack={() => setPage('settings')} />
      </AppBackground>
    );
  }
  if (page === 'about') {
    return (
      <AppBackground>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <AboutScreen onBack={() => setPage(null)} onOpenLicenses={() => openLicenses('about')} />
      </AppBackground>
    );
  }

  // Halaman editor catatan (layar penuh, bukan pop-up).
  if (noteEditor) {
    return (
      <AppBackground>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <NoteEditorScreen note={noteEditor.note} onBack={() => setNoteEditor(null)} />
      </AppBackground>
    );
  }

  // Beranda utama: TIDAK ADA lagi bar atas global (logo + tanggal +
  // badge versi + tombol gear) — isinya menduplikasi layar Hari Ini.
  // Jarak aman dari status bar diatur di sini (insets.top).
  return (
    <AppBackground>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <View style={[styles.content, { paddingTop: insets.top + 10 }]}>
        {tab === 'today' ? (
          <TodayScreen
            onOpenProfile={() => setTab('profile')}
            onOpenStreakStats={() => setStreakStatsOpen(true)}
          />
        ) : null}
        {tab === 'schedule' ? (
          <ScheduleScreen
            onOpenSharing={(view) => {
              setSharingNav({ view, nonce: Date.now() });
              setPage('sharing');
            }}
          />
        ) : null}
        {tab === 'tasks' ? (
          <TasksScreen
            filterRequest={tasksFilterRequest}
            onFilterRequestConsumed={clearTasksFilterRequest}
          />
        ) : null}
        {tab === 'notes' ? <NotesScreen onOpenEditor={(note) => setNoteEditor({ note })} /> : null}
        {tab === 'profile' ? (
          <ProfileScreen
            onOpenPage={(p) => {
              if (p === 'sharing') {
                setSharingNav({ view: 'menu', nonce: Date.now() });
              }
              setPage(p);
            }}
            onOpenStreakStats={() => setStreakStatsOpen(true)}
            onOpenTasksDone={() => {
              setTasksFilterRequest({ filter: 'selesai', nonce: Date.now() });
              setTab('tasks');
            }}
            onOpenNotes={() => setTab('notes')}
          />
        ) : null}
      </View>

      {/* Pop-up statistik streak (di atas semua tab). */}
      <StreakStatsModal visible={streakStatsOpen} onClose={() => setStreakStatsOpen(false)} />

      <View
        style={[
          styles.tabBarWrap,
          { bottom: insets.bottom + 10 },
        ]}
        {...tabPanResponder.panHandlers}>
        <View
          style={[
            styles.tabBar,
            { backgroundColor: theme.tabBar, borderColor: theme.glassBorder },
          ]}
          onLayout={(e) => setBarWidth(e.nativeEvent.layout.width)}>
          {/* Pill indikator tab aktif (lebar tetap 64×56) membungkus
              SELURUH item tab vertikal (ikon + label) — hanya
              translateX yang dianimasikan (native driver) */}
          {tabWidth > 0 ? (
            <Animated.View
              style={[
                styles.tabPill,
                {
                  width: PILL_WIDTH,
                  height: PILL_HEIGHT,
                  transform: [
                    { translateX: Animated.add(pillLeft, dragX) },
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
                {/* Ikon di atas, label di bawah ikon (layout vertikal) */}
                <View style={styles.tabIconWrap}>
                  <TabIcon
                    tab={t.key}
                    size={22}
                    color={active ? '#fff' : theme.inactive}
                  />
                </View>
                <Text
                  style={[
                    styles.tabLabel,
                    // Label tab aktif berwarna putih di atas pill biru
                    // (di kedua tema), karena pill kini membungkus label.
                    { color: active ? '#fff' : theme.inactive },
                    active ? styles.tabLabelActive : undefined,
                  ]}
                  numberOfLines={1}>
                  {t.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </AppBackground>
  );
}

export default function App() {
  // Pasang handler + channel notifikasi sekali saat startup (revisi
  // v2.1.2). Aman di lingkungan tanpa modul native: bila modul native tidak ada, setup diam saja.
  useEffect(() => {
    setupNotifications();
  }, []);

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
        {/* Error Boundary (revisi v2.1.6): error render di layar mana
            pun ditangkap di sini dan menampilkan layar pemulihan,
            bukan mematikan aplikasi ("Zeitplan telah berhenti"). */}
        <ErrorBoundary>
          <Shell />
        </ErrorBoundary>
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
    // Navbar MENGAMBANG (revisi 2026-12-08, klarifikasi arya): frame
    // navbar DIKUNCI posisinya dengan position absolute di bawah layar,
    // di ATAS konten — konten boleh di-scroll dan LEWAT DI BELAKANG
    // frame navbar (tetap kelihatan, tetap bisa dipakai navigasi).
    // Karena bar tidak lagi mengambil ruang layout, tiap layar memberi
    // jarak bawah sendiri (TAB_BAR_CLEARANCE di ui.tsx) supaya item
    // paling bawah bisa di-scroll sampai kelihatan penuh di atas bar.
    backgroundColor: 'transparent',
    bottom: 0,
    left: 12,
    position: 'absolute',
    right: 12,
    zIndex: 10,
  },
  tabBar: {
    alignItems: 'center',
    borderRadius: TAB_BAR_HEIGHT / 2,
    borderWidth: 1,
    elevation: 10,
    flexDirection: 'row',
    height: TAB_BAR_HEIGHT,
    overflow: 'hidden',
    paddingHorizontal: TAB_BAR_PADDING_X,
    paddingVertical: 8,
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
    // Pill setinggi area isi bar (56px): top = padding vertikal bar.
    top: 8,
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
    flexDirection: 'column',
    gap: 2,
    justifyContent: 'center',
    zIndex: 1,
  },
  tabIconWrap: {
    alignItems: 'center',
    height: 32,
    justifyContent: 'center',
    width: 60,
  },
  tabLabel: { fontSize: 11, fontFamily: FONT.medium, lineHeight: 14 },
  tabLabelActive: { fontFamily: FONT.bold },
});
