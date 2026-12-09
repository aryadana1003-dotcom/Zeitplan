import React from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { LogOut } from 'lucide-react-native';
import { useTheme, useZeitplan } from '../lib/store';
import { signOutGoogle } from '../lib/auth';
import { Card, FONT, ProfilePhoto, SubPageHeader } from '../components/ui';

/** Akun & Sinkronisasi: info akun + Logout. */
export default function AccountScreen({ onBack }: { onBack: () => void }) {
  const { account, logout } = useZeitplan();
  const { theme } = useTheme();

  const confirmLogout = () => {
    Alert.alert(
      'Keluar akun?',
      'Kamu akan kembali ke layar masuk. Jadwal, tugas, dan catatan tetap tersimpan di HP ini dan bisa dipakai lagi setelah masuk.',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Keluar',
          style: 'destructive',
          onPress: () => {
            // Akun Google: keluarkan juga sesi Google native-nya supaya
            // login berikutnya meminta pilih akun lagi (revisi v2.1.2).
            if (account?.mode === 'google') void signOutGoogle();
            logout();
          },
        },
      ],
    );
  };

  return (
    <View style={styles.root}>
      <SubPageHeader title="Akun & Sinkronisasi" onBack={onBack} />
      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
        <Card style={styles.accountCard}>
          <ProfilePhoto photoUri={account?.photoUri} size={64} />
          <Text style={[styles.name, { color: theme.text }]}>{account?.name ?? '—'}</Text>
          <Text style={[styles.email, { color: theme.muted }]}>
            {account?.mode === 'google'
              ? `Login dengan Google${account.email ? ` · ${account.email}` : ''}`
              : 'Masuk tanpa akun (tamu)'}
          </Text>
        </Card>

        <Card style={styles.infoCard}>
          <Text style={[styles.infoTitle, { color: theme.text }]}>Sinkronisasi</Text>
          <Text style={[styles.infoText, { color: theme.muted }]}>
            Lokal dulu — tanpa server, tanpa akun cloud. Semua data hanya
            tersimpan di HP ini. Login Google baru dipakai untuk identitas
            (nama & foto), belum untuk sinkronisasi antar perangkat.
            Sinkronisasi dan berbagi jadwal menyusul (berbagi jadwal di v2.1.3).
          </Text>
        </Card>

        <View style={{ marginTop: 20 }}>
          <TouchableOpacity
            style={[styles.logoutButton, { backgroundColor: '#FEE2E2' }]}
            onPress={confirmLogout}>
            <LogOut size={18} color={theme.danger} />
            <Text style={[styles.logoutText, { color: theme.danger }]}>Logout akun</Text>
          </TouchableOpacity>
        </View>
        <View style={{ height: 24 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flex: 1, paddingHorizontal: 16 },
  accountCard: { alignItems: 'center', gap: 6, marginTop: 8 },
  name: { fontSize: 19, fontFamily: FONT.bold },
  email: { fontFamily: FONT.regular, fontSize: 13, textAlign: 'center' },
  infoCard: { marginTop: 14 },
  infoTitle: { fontSize: 15, fontFamily: FONT.bold, marginBottom: 6 },
  infoText: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 19 },
  logoutButton: {
    alignItems: 'center',
    borderRadius: 12,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    paddingVertical: 13,
  },
  logoutText: { fontSize: 15, fontFamily: FONT.bold },
});
