import React from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import {
  Check,
  ChevronRight,
  Flame,
  ListChecks,
  Lock,
  Monitor,
  Moon,
  NotebookPen,
  RotateCcw,
  Scale,
  Sun,
  Trash2,
  Users,
} from 'lucide-react-native';
import { useTheme, useZeitplan } from '../lib/store';
import type { ThemeMode } from '../lib/theme';
import { BLUE, Card, FONT, OwlAvatar, SectionTitle } from '../components/ui';

const THEME_OPTIONS: {
  mode: ThemeMode;
  label: string;
  desc: string;
  icon: React.ReactNode;
}[] = [
  { mode: 'light', label: 'Terang', desc: 'Tampilan terang', icon: <Sun size={20} color={BLUE} /> },
  { mode: 'dark', label: 'Gelap', desc: 'Nyaman di malam hari', icon: <Moon size={20} color={BLUE} /> },
  { mode: 'system', label: 'Sistem', desc: 'Mengikuti pengaturan HP', icon: <Monitor size={20} color={BLUE} /> },
];

export default function ProfileScreen({ onOpenLicenses }: { onOpenLicenses: () => void }) {
  const { state, streak, resetToSample, clearAll } = useZeitplan();
  const { theme, themeMode, setThemeMode } = useTheme();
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
        <Text style={[styles.name, { color: theme.text }]}>{state.userName}</Text>
        <Text style={[styles.tagline, { color: theme.muted }]}>Pengguna Zeitplan · v1.0.0 (lokal)</Text>
      </View>

      <View style={styles.statsRow}>
        <Card style={styles.stat}>
          <Flame size={20} color="#F97316" fill="#F97316" />
          <Text style={[styles.statNumber, { color: theme.text }]}>{streak}</Text>
          <Text style={[styles.statLabel, { color: theme.muted }]}>hari streak</Text>
        </Card>
        <Card style={styles.stat}>
          <ListChecks size={20} color={BLUE} />
          <Text style={[styles.statNumber, { color: theme.text }]}>{doneCount}</Text>
          <Text style={[styles.statLabel, { color: theme.muted }]}>tugas selesai</Text>
        </Card>
        <Card style={styles.stat}>
          <NotebookPen size={20} color={BLUE} />
          <Text style={[styles.statNumber, { color: theme.text }]}>{state.notes.length}</Text>
          <Text style={[styles.statLabel, { color: theme.muted }]}>catatan</Text>
        </Card>
      </View>

      <SectionTitle title="Pengaturan" subtitle="Tampilan aplikasi." />
      <Card style={styles.settingsCard}>
        <Text style={[styles.settingsLabel, { color: theme.text }]}>Tema</Text>
        {THEME_OPTIONS.map((opt) => {
          const active = themeMode === opt.mode;
          return (
            <TouchableOpacity
              key={opt.mode}
              style={[
                styles.themeRow,
                {
                  backgroundColor: active ? theme.blueSoft : 'transparent',
                  borderColor: active ? BLUE : theme.border,
                },
              ]}
              onPress={() => setThemeMode(opt.mode)}
              accessibilityState={{ selected: active }}>
              {opt.icon}
              <View style={{ flex: 1 }}>
                <Text style={[styles.themeLabel, { color: theme.text }]}>{opt.label}</Text>
                <Text style={[styles.themeDesc, { color: theme.muted }]}>{opt.desc}</Text>
              </View>
              {active ? <Check size={20} color={BLUE} strokeWidth={3} /> : null}
            </TouchableOpacity>
          );
        })}
      </Card>

      <SectionTitle title="Akun & sinkronisasi" subtitle="v1 lokal dulu — tanpa server, tanpa akun." />
      <Card style={styles.v2Card}>
        <View style={styles.v2Head}>
          <Lock size={18} color={theme.text} />
          <Text style={[styles.v2Title, { color: theme.text }]}>Login dengan Google</Text>
        </View>
        <Text style={[styles.v2Body, { color: theme.muted }]}>
          Segera hadir di v2. Di v1, Zeitplan bisa dipakai penuh tanpa akun —
          datamu hanya tersimpan di HP ini.
        </Text>
        <TouchableOpacity style={[styles.v2Button, styles.v2ButtonDisabled]} disabled>
          <Text style={styles.v2ButtonText}>Segera hadir di v2</Text>
        </TouchableOpacity>
      </Card>

      <Card style={styles.v2Card}>
        <View style={styles.v2Head}>
          <Users size={18} color={theme.text} />
          <Text style={[styles.v2Title, { color: theme.text }]}>Berbagi jadwal</Text>
        </View>
        <Text style={[styles.v2Body, { color: theme.muted }]}>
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
        <Text style={[styles.dataText, { color: theme.muted }]}>
          Data tersimpan lokal di HP (AsyncStorage). Data contoh bisa dimuat
          ulang atau dihapus seluruhnya.
        </Text>
        <TouchableOpacity style={styles.actionButton} onPress={resetToSample}>
          <RotateCcw size={16} color={BLUE} />
          <Text style={styles.actionText}>Muat ulang data contoh</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionButton} onPress={confirmClear}>
          <Trash2 size={16} color={theme.danger} />
          <Text style={[styles.actionText, { color: theme.danger }]}>Hapus semua data</Text>
        </TouchableOpacity>
      </Card>

      <SectionTitle title="Lisensi" />
      <Card>
        <TouchableOpacity style={styles.licenseRow} onPress={onOpenLicenses}>
          <Scale size={20} color={BLUE} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.licenseLabel, { color: theme.text }]}>Lisensi sumber terbuka</Text>
            <Text style={[styles.licenseDesc, { color: theme.muted }]}>
              Pustaka, font, dan ikon yang dipakai Zeitplan
            </Text>
          </View>
          <ChevronRight size={18} color={theme.muted} />
        </TouchableOpacity>
      </Card>

      <SectionTitle title="Tentang Zeitplan" />
      <Card>
        <Text style={[styles.aboutText, { color: theme.muted }]}>
          Zeitplan (bahasa Jerman: jadwal) — aplikasi produktivitas untuk
          jadwal, tugas, catatan, proyek, dan rencana dalam satu tempat.
          Gratis, tanpa iklan, tanpa langganan. Maskot: Mister Owl 🦉
        </Text>
        <Text style={[styles.aboutText, { color: theme.muted }]}>Versi 1.0.0 · Lisensi MIT (lihat LICENSE)</Text>
        <Text style={[styles.aboutText, { color: theme.muted }]}>Landing page: zeitplan.my.id</Text>
        <Text style={[styles.aboutText, { color: theme.muted }]}>
          Daftar lengkap pustaka, font, dan ikon beserta lisensinya ada di menu
          Lisensi sumber terbuka di atas, dan di THIRD-PARTY-LICENSES.md.
        </Text>
      </Card>
      <View style={{ height: 24 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 16 },
  profileHead: { alignItems: 'center', marginTop: 16 },
  name: { fontSize: 22, fontFamily: FONT.bold, marginTop: 10 },
  tagline: { fontFamily: FONT.regular, fontSize: 13, marginTop: 2 },
  statsRow: { flexDirection: 'row', gap: 10, marginTop: 16 },
  stat: { alignItems: 'center', flex: 1, gap: 4, padding: 14 },
  statNumber: { fontSize: 17, fontFamily: FONT.bold },
  statLabel: { fontFamily: FONT.regular, fontSize: 11, marginTop: 2 },
  settingsCard: { gap: 8 },
  settingsLabel: { fontSize: 15, fontFamily: FONT.bold, marginBottom: 4 },
  themeRow: {
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  themeLabel: { fontSize: 14, fontFamily: FONT.bold },
  themeDesc: { fontFamily: FONT.regular, fontSize: 12, marginTop: 1 },
  v2Card: { marginBottom: 12 },
  v2Head: { alignItems: 'center', flexDirection: 'row', gap: 6 },
  v2Title: { fontSize: 15, fontFamily: FONT.bold },
  v2Body: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 19, marginVertical: 8 },
  v2Button: {
    alignItems: 'center',
    backgroundColor: BLUE,
    borderRadius: 10,
    paddingVertical: 11,
  },
  v2ButtonDisabled: { backgroundColor: '#CBD5E1' },
  v2ButtonText: { color: '#fff', fontFamily: FONT.bold },
  dataText: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 19 },
  actionButton: { alignItems: 'center', flexDirection: 'row', gap: 6, paddingVertical: 10 },
  actionText: { color: BLUE, fontSize: 14, fontFamily: FONT.bold },
  licenseRow: { alignItems: 'center', flexDirection: 'row', gap: 10 },
  licenseLabel: { fontFamily: FONT.bold, fontSize: 14 },
  licenseDesc: { fontFamily: FONT.regular, fontSize: 12, marginTop: 2 },
  aboutText: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 19, marginBottom: 6 },
});
