import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { FONT } from '../lib/theme';

/**
 * Error Boundary (revisi v2.1.6, perbaikan crash): penangkap error
 * render React.
 *
 * Tanpa ini, SATU error render di layar mana pun (mis. memanggil
 * method pada nilai undefined) langsung mematikan SELURUH aplikasi —
 * Android menampilkan "Zeitplan telah berhenti" dan aplikasi keluar.
 * Dengan boundary ini, error ditangkap dan pengguna melihat layar
 * pemulihan ("Terjadi kesalahan, coba lagi") — aplikasi tetap hidup
 * dan bisa dicoba lagi tanpa keluar paksa.
 *
 * Boundary ini TIDAK memperbaiki penyebab error-nya; ia hanya
 * mencegah aplikasi mati karenanya. Penyebab tetap harus diperbaiki
 * di kode (lihat perbaikan pencarian & DateField di v2.1.6).
 */
interface Props {
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    // Catat ke log supaya penyebabnya bisa dilacak (bukan ke server).
    console.error('[Zeitplan] ErrorBoundary menangkap error render:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.root}>
          <Text style={styles.title}>Terjadi kesalahan</Text>
          <Text style={styles.body}>
            Maaf, ada yang tidak beres di layar ini. Datamu aman — coba muat
            ulang layarnya. Kalau terus muncul, tutup lalu buka lagi
            aplikasinya.
          </Text>
          <TouchableOpacity
            style={styles.button}
            onPress={() => this.setState({ hasError: false })}>
            <Text style={styles.buttonText}>Coba lagi</Text>
          </TouchableOpacity>
        </View>
      );
    }
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  root: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  title: { color: '#03195B', fontFamily: FONT.bold, fontSize: 20, textAlign: 'center' },
  body: {
    color: '#4B5E80',
    fontFamily: FONT.regular,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 12,
    textAlign: 'center',
  },
  button: {
    backgroundColor: '#0B2CB1',
    borderRadius: 12,
    marginTop: 20,
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  buttonText: { color: '#FFFFFF', fontFamily: FONT.bold, fontSize: 15 },
});
