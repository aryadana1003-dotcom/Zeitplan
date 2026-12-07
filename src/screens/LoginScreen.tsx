import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { ShieldCheck, User } from 'lucide-react-native';
import { completeAuthSession, getGoogleConfig, useGoogleAuth } from '../lib/auth';
import type { GoogleProfile } from '../lib/auth';
import { useTheme } from '../lib/store';
import { BLUE, FONT, OwlImage } from '../components/ui';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Selesaikan sesi browser auth saat kembali ke aplikasi.
completeAuthSession();

/**
 * Layar masuk Zeitplan.
 *
 * =====================================================================
 * PRIVASI: Tombol Google membuka halaman login RESMI Google di browser
 * sistem. Kata sandi hanya dimasukkan di halaman Google — tidak pernah
 * lewat kode aplikasi ini, tidak pernah dikirim ke server mana pun, dan
 * tidak bisa dilihat developer. Aplikasi hanya menerima nama, email,
 * dan foto profil dari Google setelah login berhasil.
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

  return (
    <View
      style={[
        styles.root,
        { backgroundColor: theme.bg, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 },
      ]}>
      <View style={styles.hero}>
        <OwlImage size={120} />
        <Text style={[styles.title, { color: theme.text }]}>Zeitplan</Text>
        <Text style={[styles.tagline, { color: theme.muted }]}>
          Atur harimu, raih harimu.
        </Text>
        <Text style={[styles.owlSays, { color: theme.muted }]}>
          Halo! Aku Mister Owl. Masuk dulu yuk, supaya jadwal, tugas, dan
          catatanmu tersimpan atas namamu.
        </Text>
      </View>

      <View style={styles.body}>
        {config.configured ? (
          <GoogleSignInButton
            onGoogleLogin={onGoogleLogin}
            busy={busy}
            setBusy={setBusy}
          />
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

        {busy ? <ActivityIndicator size="large" color={BLUE} style={{ marginTop: 20 }} /> : null}

        <View style={[styles.privacyCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <ShieldCheck size={20} color={BLUE} />
          <Text style={[styles.privacyText, { color: theme.muted }]}>
            Privasi login: kata sandimu hanya dimasukkan di halaman resmi
            Google, tidak pernah lewat aplikasi ini dan tidak bisa dilihat
            developer. Zeitplan hanya menerima nama, email, dan foto profilmu
            dari Google. Semua datamu tersimpan di HP ini.
          </Text>
        </View>
      </View>
    </View>
  );
}

/**
 * Tombol Google yang sesungguhnya. Komponen ini HANYA di-mount bila
 * client ID Google sudah terisi — karena `useGoogleAuth` (dan
 * `Google.useAuthRequest` di dalamnya) melempar error saat render bila
 * `androidClientId` kosong, dan error itu membuat seluruh layar login
 * crash sebelum pengguna sempat menekan apa pun.
 */
function GoogleSignInButton({
  onGoogleLogin,
  busy,
  setBusy,
}: {
  onGoogleLogin: (profile: GoogleProfile) => void;
  busy: boolean;
  setBusy: (value: boolean) => void;
}) {
  const { theme } = useTheme();
  const { request, response, promptAsync, handleResponse } = useGoogleAuth();

  useEffect(() => {
    if (!response) return;
    (async () => {
      setBusy(true);
      const result = await handleResponse();
      setBusy(false);
      if (result.ok) {
        onGoogleLogin(result.profile);
      } else if (result.error !== 'Login dibatalkan.') {
        Alert.alert('Login Google', result.error);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [response]);

  return (
    <TouchableOpacity
      style={[styles.googleButton, { backgroundColor: theme.card, borderColor: theme.border }]}
      onPress={() => {
        if (!request) return;
        void promptAsync();
      }}
      disabled={busy}>
      <View style={styles.googleG}>
        <Text style={styles.googleGText}>G</Text>
      </View>
      <Text style={[styles.googleText, { color: theme.text }]}>Lanjutkan dengan Google</Text>
    </TouchableOpacity>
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
