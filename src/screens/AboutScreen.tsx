import React from 'react';
import { Alert, Linking, ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { Camera, ChevronRight, HandHeart, Scale, Send, Music2 } from 'lucide-react-native';
import { useTheme, useZeitplan } from '../lib/store';
import { BLUE, Card, FONT, OwlImage, SubPageHeader } from '../components/ui';

/**
 * Tentang Zeitplan: nama + versi, periksa pembaruan, notifikasi pembaruan,
 * pengembang, media sosial, Traktir admin, Lisensi sumber terbuka.
 */
export default function AboutScreen({
  onBack,
  onOpenLicenses,
}: {
  onBack: () => void;
  onOpenLicenses: () => void;
}) {
  const { account, setUpdateNotifications } = useZeitplan();
  const { theme } = useTheme();

  const checkUpdate = () => {
    // Jujur: belum ada kanal pembaruan otomatis di v1. Pemeriksaan hanya
    // menampilkan versi yang terpasang saat ini.
    Alert.alert(
      'Periksa pembaruan',
      'Kamu memakai Zeitplan v1.0.0 — versi terbaru yang terpasang di HP ini. ' +
        'Pemeriksaan pembaruan otomatis akan tersedia setelah rilis pertama ' +
        'di zeitplan.my.id. Aktifkan "Notifikasi pembaruan" supaya kamu diberi tahu.',
    );
  };

  const openLink = (url: string, label: string) => {
    Linking.openURL(url).catch(() =>
      Alert.alert('Tidak bisa membuka tautan', `Tautan ${label} tidak bisa dibuka dari HP ini.`),
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.bg }]}>
      <SubPageHeader title="Tentang Zeitplan" onBack={onBack} />
      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <OwlImage size={96} />
          <Text style={[styles.appName, { color: theme.text }]}>Zeitplan</Text>
          <Text style={[styles.version, { color: theme.muted }]}>Versi 1.0.0 · Lisensi MIT</Text>
          <Text style={[styles.desc, { color: theme.muted }]}>
            Zeitplan (bahasa Jerman: jadwal) — aplikasi produktivitas untuk
            jadwal, tugas, catatan, proyek, dan rencana dalam satu tempat.
            Gratis, tanpa iklan, tanpa langganan. Maskot: Mister Owl.
          </Text>
        </View>

        <Card style={styles.card}>
          <TouchableOpacity style={styles.row} onPress={checkUpdate}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.rowLabel, { color: theme.text }]}>Periksa pembaruan</Text>
              <Text style={[styles.rowDesc, { color: theme.muted }]}>
                Versi terpasang: 1.0.0
              </Text>
            </View>
            <ChevronRight size={18} color={theme.muted} />
          </TouchableOpacity>
          <View style={[styles.divider, { backgroundColor: theme.border }]} />
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.rowLabel, { color: theme.text }]}>Notifikasi pembaruan</Text>
              <Text style={[styles.rowDesc, { color: theme.muted }]}>
                Beri tahu aku saat ada versi baru
              </Text>
            </View>
            <Switch
              value={account?.updateNotifications ?? false}
              onValueChange={setUpdateNotifications}
              trackColor={{ false: theme.border, true: BLUE }}
            />
          </View>
        </Card>

        <Card style={styles.card}>
          <Text style={[styles.sectionLabel, { color: theme.text }]}>Pengembang</Text>
          <Text style={[styles.body, { color: theme.muted }]}>
            Aryadana Agung Karama — mahasiswa Sistem Informasi, Universitas
            Tadulako, Palu.
          </Text>
          <TouchableOpacity
            style={styles.socialRow}
            onPress={() => openLink('https://t.me/aryaxdevz', 'Telegram')}>
            <Send size={18} color={BLUE} />
            <Text style={[styles.socialText, { color: theme.text }]}>Telegram: t.me/aryaxdevz</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.socialRow}
            onPress={() =>
              openLink('https://www.instagram.com/aryaxrya?dmpr=Y2huMzd6eHYwNmVi', 'Instagram')
            }>
            <Camera size={18} color={BLUE} />
            <Text style={[styles.socialText, { color: theme.text }]}>Instagram: @aryaxrya</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.socialRow}
            onPress={() =>
              openLink('https://www.tiktok.com/@aryaxrya?_r=1&_t=ZS-9C1eVlnlpJq', 'TikTok')
            }>
            <Music2 size={18} color={BLUE} />
            <Text style={[styles.socialText, { color: theme.text }]}>TikTok: @aryaxrya</Text>
          </TouchableOpacity>
        </Card>

        <TouchableOpacity
          style={[styles.traktirButton, { backgroundColor: BLUE }]}
          onPress={() => openLink('https://zeitplan.my.id/#traktir', 'Traktir admin')}>
          <HandHeart size={18} color="#fff" />
          <Text style={styles.traktirText}>Traktir admin</Text>
        </TouchableOpacity>
        <Text style={[styles.traktirNote, { color: theme.muted }]}>
          Dukung pengembangan Zeitplan lewat QRIS di halaman Traktir.
        </Text>

        <Card style={styles.card}>
          <TouchableOpacity style={styles.row} onPress={onOpenLicenses}>
            <Scale size={20} color={BLUE} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.rowLabel, { color: theme.text }]}>Lisensi sumber terbuka</Text>
              <Text style={[styles.rowDesc, { color: theme.muted }]}>
                Pustaka, font, dan ikon yang dipakai Zeitplan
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
  hero: { alignItems: 'center', marginTop: 8 },
  appName: { fontSize: 22, fontFamily: FONT.bold, marginTop: 10 },
  version: { fontFamily: FONT.regular, fontSize: 13, marginTop: 2 },
  desc: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 19, marginTop: 10, textAlign: 'center' },
  card: { marginTop: 16 },
  row: { alignItems: 'center', flexDirection: 'row', gap: 10, paddingVertical: 4 },
  rowLabel: { fontFamily: FONT.bold, fontSize: 14 },
  rowDesc: { fontFamily: FONT.regular, fontSize: 12, marginTop: 2 },
  divider: { height: 1, marginVertical: 8 },
  sectionLabel: { fontSize: 15, fontFamily: FONT.bold, marginBottom: 6 },
  body: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 19 },
  socialRow: { alignItems: 'center', flexDirection: 'row', gap: 8, marginTop: 12 },
  socialText: { fontFamily: FONT.bold, fontSize: 13 },
  traktirButton: {
    alignItems: 'center',
    borderRadius: 12,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    marginTop: 16,
    paddingVertical: 13,
  },
  traktirText: { color: '#fff', fontSize: 15, fontFamily: FONT.bold },
  traktirNote: { fontFamily: FONT.regular, fontSize: 12, marginTop: 8, textAlign: 'center' },
});
