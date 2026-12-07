import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { requestNotificationPermission } from '../lib/notifications';
import { Bell, BellRing, ChevronRight, LayoutGrid } from 'lucide-react-native';
import { useTheme, useZeitplan } from '../lib/store';
import { BLUE, Card, FONT, SubPageHeader } from '../components/ui';

/** Pengaturan: notifikasi, pengingat, pembaruan, widget. */
export default function SettingsScreen({
  onBack,
  onOpenWidget,
}: {
  onBack: () => void;
  onOpenWidget: () => void;
}) {
  const { account, setNotifPrompted, setUpdateNotifications } = useZeitplan();
  const { theme } = useTheme();
  const [checking, setChecking] = useState(false);

  const requestNotif = async () => {
    setChecking(true);
    try {
      const status = await requestNotificationPermission();
      if (status === 'unavailable') {
        Alert.alert(
          'Notifikasi',
          'Izin notifikasi tidak tersedia di perangkat ini (misalnya saat dijalankan lewat Expo Go). Coba lagi di APK hasil build.',
        );
        return;
      }
      setNotifPrompted(status === 'granted');
      Alert.alert(
        'Notifikasi',
        status === 'granted'
          ? 'Notifikasi diaktifkan. Zeitplan bisa mengingatkan jadwal dan tugasmu.'
          : 'Izin notifikasi belum diberikan. Kamu bisa mengaktifkannya dari Pengaturan HP.',
      );
    } catch {
      Alert.alert('Notifikasi', 'Gagal meminta izin notifikasi.');
    } finally {
      setChecking(false);
    }
  };

  return (
    <View style={styles.root}>
      <SubPageHeader title="Pengaturan" onBack={onBack} />
      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
        <Card style={styles.card}>
          <View style={styles.head}>
            <Bell size={20} color={theme.accent} />
            <Text style={[styles.title, { color: theme.text }]}>Notifikasi</Text>
          </View>
          <Text style={[styles.body, { color: theme.muted }]}>
            Status izin notifikasi:{' '}
            {account?.notifGranted ? 'diizinkan' : 'belum diizinkan'}
            {account?.notifPrompted ? '' : ' (belum pernah diminta)'}.
            Aktifkan agar Zeitplan bisa mengingatkan jadwal dan tugasmu.
          </Text>
          <TouchableOpacity
            style={[styles.button, { backgroundColor: BLUE }]}
            onPress={requestNotif}
            disabled={checking}>
            <BellRing size={16} color="#fff" />
            <Text style={styles.buttonText}>
              {checking ? 'Meminta izin…' : 'Minta izin notifikasi'}
            </Text>
          </TouchableOpacity>
        </Card>

        <Card style={styles.card}>
          <Text style={[styles.title, { color: theme.text }]}>Pengingat</Text>
          <Text style={[styles.body, { color: theme.muted }]}>
            Pengingat di dalam aplikasi: H-1 pukul 19:00 dan 1 jam sebelum
            deadline tugas. Pengingat ditampilkan di layar Hari Ini.
          </Text>
        </Card>

        <Card style={[styles.card, styles.toggleCard]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: theme.text }]}>Notifikasi pembaruan</Text>
            <Text style={[styles.body, { color: theme.muted }]}>
              Beri tahu aku saat ada versi baru Zeitplan.
            </Text>
          </View>
          <Switch
            value={account?.updateNotifications ?? false}
            onValueChange={setUpdateNotifications}
            trackColor={{ false: theme.border, true: BLUE }}
          />
        </Card>

        <Card style={styles.card}>
          <TouchableOpacity style={styles.widgetRow} onPress={onOpenWidget}>
            <LayoutGrid size={20} color={theme.accent} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: theme.text }]}>Widget layar beranda</Text>
              <Text style={[styles.body, { color: theme.muted }]}>
                Tampilkan jadwal hari ini di layar beranda HP (hanya di APK hasil build).
              </Text>
            </View>
            <ChevronRight size={18} color={theme.muted} />
          </TouchableOpacity>
        </Card>
        <View style={{ height: 24 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flex: 1, paddingHorizontal: 16 },
  card: { marginTop: 8 },
  toggleCard: { alignItems: 'center', flexDirection: 'row', gap: 10 },
  head: { alignItems: 'center', flexDirection: 'row', gap: 8, marginBottom: 6 },
  title: { fontSize: 15, fontFamily: FONT.bold },
  body: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 19 },
  button: {
    alignItems: 'center',
    borderRadius: 10,
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'center',
    marginTop: 12,
    paddingVertical: 11,
  },
  buttonText: { color: '#fff', fontFamily: FONT.bold },
  widgetRow: { alignItems: 'center', flexDirection: 'row', gap: 10 },
});
