import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { ShieldCheck, User } from 'lucide-react-native';
import { getGoogleConfig, signInWithGoogleNative } from '../lib/auth';
import type { GoogleProfile } from '../lib/auth';
import { useTheme } from '../lib/store';
import { BLUE, FONT, OwlAvatar } from '../components/ui';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * Layar masuk Zeitplan.
 *
 * =====================================================================
 * PRIVASI: Tombol Google memakai pemilih akun Google SISTEM (Google
 * Sign-In native). Kata sandi tidak pernah dimasukkan di aplikasi ini
 * dan tidak bisa dilihat developer — kamu memilih akun lewat pemilih
 * akun Google di HP. Aplikasi hanya menerima nama, email, dan foto
 * profil dari Google setelah login berhasil.
 * =====================================================================
 */
export default function LoginScreen({
  onGoogleLogin,
  onGuest,
}: {
  onGoogleLogin: (profile: GoogleProfile) => void;
  onGuest: () => void;
}) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const config = getGoogleConfig();
  const [busy, setBusy] = useState(false);

  const onGoogleNotReadyPress = () => {
    Alert.alert(
      'Login Google belum siap',
      'Akun Google Cloud untuk Zeitplan belum disiapkan (Client ID masih kosong di app.json). ' +
        'Ikuti langkah di GOOGLE_SETUP.md di repo, lalu rebuild aplikasinya. ' +
        'Sementara itu kamu bisa masuk tanpa akun.',
    );
  };

  /**
   * Login Google NATIVE (revisi v2.1.2): pemilih akun sistem, tanpa
   * browser redirect (alur lama ditolak Google dengan Error 400
   * invalid_request). Di lingkungan tanpa modul native, modul native tidak ada — pesan jujur
   * ditampilkan, aplikasi tidak crash.
   */
  const onGooglePress = async () => {
    if (busy) return;
    setBusy(true);
    const result = await signInWithGoogleNative();
    setBusy(false);
    if (result.ok) {
      onGoogleLogin(result.profile);
      return;
    }
    if (result.cancelled) return; // Pengguna membatalkan — diam saja.
    Alert.alert('Login Google', result.error);
  };

  return (
    <View
      style={[
        styles.root,
        { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 },
      ]}>
      <View style={styles.hero}>
        <OwlAvatar size={64} />
        <Text style={[styles.title, { color: theme.text }]}>Zeitplan</Text>
        <Text style={[styles.tagline, { color: theme.muted }]}>
          Atur harimu, raih harimu.
        </Text>
        <Text style={[styles.owlSays, { color: theme.muted }]}>
          Masuk dulu yuk, supaya jadwal, tugas, dan catatanmu tersimpan atas
          namamu.
        </Text>
      </View>

      <View style={styles.body}>
        {config.configured ? (
          <TouchableOpacity
            style={[styles.googleButton, { backgroundColor: theme.card, borderColor: theme.border }]}
            onPress={onGooglePress}
            disabled={busy}>
            <View style={styles.googleG}>
              <Text style={styles.googleGText}>G</Text>
            </View>
            <Text style={[styles.googleText, { color: theme.text }]}>Lanjutkan dengan Google</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.googleButton, { backgroundColor: theme.card, borderColor: theme.border }]}
            onPress={onGoogleNotReadyPress}
            disabled={busy}>
            <View style={styles.googleG}>
              <Text style={styles.googleGText}>G</Text>
            </View>
            <Text style={[styles.googleText, { color: theme.text }]}>Lanjutkan dengan Google</Text>
          </TouchableOpacity>
        )}
        {!config.configured ? (
          <Text style={[styles.setupNote, { color: theme.muted }]}>
            Login Google masih menunggu setup di Google Cloud Console
            (lihat GOOGLE_SETUP.md).
          </Text>
        ) : null}

        <TouchableOpacity
          style={[styles.guestButton, { backgroundColor: BLUE }]}
          onPress={onGuest}
          disabled={busy}>
          <User size={18} color="#fff" />
          <Text style={styles.guestText}>Masuk tanpa akun</Text>
        </TouchableOpacity>

        {busy ? <ActivityIndicator size="large" color={theme.accent} style={{ marginTop: 20 }} /> : null}

        <View style={[styles.privacyCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <ShieldCheck size={20} color={theme.accent} />
          <Text style={[styles.privacyText, { color: theme.muted }]}>
            Privasi login: kamu memilih akun Google lewat pemilih akun
            sistem di HP — kata sandi tidak pernah dimasukkan di aplikasi
            ini dan tidak bisa dilihat developer. Zeitplan hanya menerima
            nama, email, dan foto profilmu dari Google. Semua datamu
            tersimpan di HP ini.
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 24 },
  hero: { alignItems: 'center', marginTop: 12 },
  title: { fontSize: 30, fontFamily: FONT.bold, marginTop: 12 },
  tagline: { fontFamily: FONT.regular, fontSize: 15, marginTop: 4 },
  owlSays: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 19, marginTop: 16, textAlign: 'center' },
  body: { flex: 1, justifyContent: 'flex-end' },
  googleButton: {
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'center',
    paddingVertical: 14,
  },
  googleG: {
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    height: 28,
    justifyContent: 'center',
    width: 28,
  },
  googleGText: { color: '#2668E8', fontSize: 17, fontFamily: FONT.bold },
  googleText: { fontSize: 15, fontFamily: FONT.bold },
  setupNote: { fontFamily: FONT.regular, fontSize: 12, marginTop: 8, textAlign: 'center' },
  guestButton: {
    alignItems: 'center',
    borderRadius: 14,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    marginTop: 12,
    paddingVertical: 14,
  },
  guestText: { color: '#fff', fontSize: 15, fontFamily: FONT.bold },
  privacyCard: {
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    marginTop: 20,
    padding: 14,
  },
  privacyText: { flex: 1, fontFamily: FONT.regular, fontSize: 12, lineHeight: 18 },
});
