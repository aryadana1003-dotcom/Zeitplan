import React from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { Link2, Users } from 'lucide-react-native';
import { useTheme, useZeitplan } from '../lib/store';
import { BLUE, Card, FONT, SubPageHeader } from '../components/ui';

/**
 * Berbagi jadwal — lewat tautan.
 * Jujur: belum ada server, jadi tautan berbagi belum bisa dibuat.
 * Toggle lokal di bawah hanya mengaktifkan tampilan tombol
 * "Jadwal bersama" di layar Jadwal (untuk uji tampilan).
 */
export default function SharingScreen({ onBack }: { onBack: () => void }) {
  const { account, setSharedScheduleEnabled } = useZeitplan();
  const { theme } = useTheme();

  return (
    <View style={[styles.root, { backgroundColor: theme.bg }]}>
      <SubPageHeader title="Berbagi jadwal" onBack={onBack} />
      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
        <Card style={styles.card}>
          <View style={styles.head}>
            <Users size={20} color={BLUE} />
            <Text style={[styles.title, { color: theme.text }]}>Berbagi lewat tautan</Text>
          </View>
          <Text style={[styles.body, { color: theme.muted }]}>
            Segera hadir di v2. Nanti kamu bisa membagikan jadwal lewat
            tautan ke maks. 50 orang. Penerima hanya bisa melihat dan
            menerima notifikasi yang sama seperti kamu; mereka tidak bisa
            mengedit kecuali kamu memberi izin khusus.
          </Text>
          <Text style={[styles.body, { color: theme.muted }]}>
            Berbagi jadwal butuh server, jadi tautan aktif belum bisa dibuat
            di v1 yang sepenuhnya lokal ini. Tautan palsu tidak dibuat.
          </Text>
        </Card>

        <Card style={[styles.card, styles.toggleCard]}>
          <Link2 size={20} color={BLUE} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: theme.text }]}>Jadwal bersama</Text>
            <Text style={[styles.body, { color: theme.muted }]}>
              Tampilkan tombol “Jadwal bersama” di atas Jadwal mingguan
              (uji tampilan).
            </Text>
          </View>
          <Switch
            value={account?.sharedScheduleEnabled ?? false}
            onValueChange={setSharedScheduleEnabled}
            trackColor={{ false: theme.border, true: BLUE }}
          />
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
  toggleCard: { alignItems: 'center', flexDirection: 'row', gap: 10, marginTop: 14 },
  head: { alignItems: 'center', flexDirection: 'row', gap: 8, marginBottom: 8 },
  title: { fontSize: 15, fontFamily: FONT.bold },
  body: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 19, marginTop: 4 },
});
