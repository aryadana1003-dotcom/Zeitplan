import React from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useZeitplan } from '../lib/store';
import {
  BLUE,
  Card,
  MUTED,
  NAVY,
  OwlAvatar,
  SectionTitle,
  YELLOW,
} from '../components/ui';

export default function ProfileScreen() {
  const { state, streak, resetToSample, clearAll } = useZeitplan();
  const doneCount = state.tasks.filter((t) => t.done).length;

  const confirmClear = () => {
    Alert.alert(
      'Hapus semua data?',
      'Semua jadwal, tugas, dan catatan di HP ini akan dihapus. Tindakan ini tidak bisa dibatalkan.',
      [
        { text: 'Batal', style: 'cancel' },
        { text: 'Hapus', style: 'destructive', onPress: clearAll },
      ],
    );
  };

  return (
    <ScrollView style={styles.root} showsVerticalScrollIndicator={false}>
      <View style={styles.profileHead}>
        <OwlAvatar size={72} />
        <Text style={styles.name}>{state.userName}</Text>
        <Text style={styles.tagline}>Pengguna Zeitplan · v1.0.0 (lokal)</Text>
      </View>

      <View style={styles.statsRow}>
        <Card style={styles.stat}>
          <Text style={styles.statNumber}>🔥 {streak}</Text>
          <Text style={styles.statLabel}>hari streak</Text>
        </Card>
        <Card style={styles.stat}>
          <Text style={styles.statNumber}>✅ {doneCount}</Text>
          <Text style={styles.statLabel}>tugas selesai</Text>
        </Card>
        <Card style={styles.stat}>
          <Text style={styles.statNumber}>📝 {state.notes.length}</Text>
          <Text style={styles.statLabel}>catatan</Text>
        </Card>
      </View>

      <SectionTitle title="Akun & sinkronisasi" subtitle="v1 lokal dulu — tanpa server, tanpa akun." />
      <Card style={styles.v2Card}>
        <Text style={styles.v2Title}>🔐 Login dengan Google</Text>
        <Text style={styles.v2Body}>
          Segera hadir di v2. Di v1, Zeitplan bisa dipakai penuh tanpa akun —
          datamu hanya tersimpan di HP ini.
        </Text>
        <TouchableOpacity style={[styles.v2Button, styles.v2ButtonDisabled]} disabled>
          <Text style={styles.v2ButtonText}>Segera hadir di v2</Text>
        </TouchableOpacity>
      </Card>

      <Card style={styles.v2Card}>
        <Text style={styles.v2Title}>👥 Berbagi jadwal</Text>
        <Text style={styles.v2Body}>
          Segera hadir di v2. Nanti kamu bisa berbagi jadwal ke maks. 50 orang.
          Penerima hanya bisa melihat & menerima notifikasi yang sama; edit
          hanya kalau pemilik memberi izin khusus.
        </Text>
        <TouchableOpacity style={[styles.v2Button, styles.v2ButtonDisabled]} disabled>
          <Text style={styles.v2ButtonText}>Segera hadir di v2</Text>
        </TouchableOpacity>
      </Card>

      <SectionTitle title="Data" />
      <Card>
        <Text style={styles.dataText}>
          Data tersimpan lokal di HP (AsyncStorage). Data contoh bisa dimuat
          ulang atau dihapus seluruhnya.
        </Text>
        <TouchableOpacity style={styles.actionButton} onPress={resetToSample}>
          <Text style={styles.actionText}>↺ Muat ulang data contoh</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionButton} onPress={confirmClear}>
          <Text style={[styles.actionText, { color: '#EF4444' }]}>🗑 Hapus semua data</Text>
        </TouchableOpacity>
      </Card>

      <SectionTitle title="Tentang Zeitplan" />
      <Card>
        <Text style={styles.aboutText}>
          Zeitplan (bahasa Jerman: jadwal) — aplikasi produktivitas untuk
          jadwal, tugas, catatan, proyek, dan rencana dalam satu tempat.
          Gratis, tanpa iklan, tanpa langganan. Maskot: Mister Owl 🦉
        </Text>
        <Text style={styles.aboutText}>Versi 1.0.0 · Lisensi MIT (lihat LICENSE)</Text>
        <Text style={styles.aboutText}>Landing page: zeitplan.my.id</Text>
        <Text style={styles.aboutText}>
          Pustaka sumber terbuka yang dipakai tercantum di THIRD-PARTY-LICENSES.md
        </Text>
      </Card>
      <View style={{ height: 24 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 16 },
  profileHead: { alignItems: 'center', marginTop: 16 },
  name: { color: NAVY, fontSize: 22, fontWeight: '800', marginTop: 10 },
  tagline: { color: MUTED, fontSize: 13, marginTop: 2 },
  statsRow: { flexDirection: 'row', gap: 10, marginTop: 16 },
  stat: { alignItems: 'center', flex: 1, padding: 14 },
  statNumber: { color: NAVY, fontSize: 17, fontWeight: '800' },
  statLabel: { color: MUTED, fontSize: 11, marginTop: 4 },
  v2Card: { marginBottom: 12 },
  v2Title: { color: NAVY, fontSize: 15, fontWeight: '800' },
  v2Body: { color: MUTED, fontSize: 13, lineHeight: 19, marginVertical: 8 },
  v2Button: {
    alignItems: 'center',
    backgroundColor: BLUE,
    borderRadius: 10,
    paddingVertical: 11,
  },
  v2ButtonDisabled: { backgroundColor: '#CBD5E1' },
  v2ButtonText: { color: '#fff', fontWeight: '700' },
  dataText: { color: MUTED, fontSize: 13, lineHeight: 19 },
  actionButton: { paddingVertical: 10 },
  actionText: { color: BLUE, fontSize: 14, fontWeight: '700' },
  aboutText: { color: MUTED, fontSize: 13, lineHeight: 19, marginBottom: 6 },
});
