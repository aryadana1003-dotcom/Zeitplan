import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Lock } from 'lucide-react-native';
import { isValidPattern } from '../lib/pattern';
import { BLUE, FONT } from '../lib/theme';
import { useTheme } from '../lib/store';

/**
 * Pola kunci 3x3 (diketuk berurutan, bukan digeser).
 *
 * - mode 'create': user menggambar pola 2x (pola + konfirmasi). Minimal 4 titik.
 * - mode 'verify': user menggambar pola sekali; hasilnya dikirim ke
 *   onComplete untuk dicocokkan dengan hash yang tersimpan.
 *
 * Pola mentah tidak pernah disimpan — hanya hash-nya (lihat lib/pattern.ts).
 */
export default function PatternLock({
  mode,
  title,
  onComplete,
  onCancel,
  onForgotPassword,
}: {
  mode: 'create' | 'verify';
  title: string;
  onComplete: (dots: number[]) => void;
  onCancel: () => void;
  /** Bila diisi (mode verify saja): tautan "Lupa sandi?" di bawah
   *  tombol, membuka halaman pemulihan via pertanyaan keamanan. */
  onForgotPassword?: () => void;
}) {
  const { theme } = useTheme();
  const [dots, setDots] = useState<number[]>([]);
  const [first, setFirst] = useState<number[] | null>(null);
  const [error, setError] = useState('');

  const tap = (i: number) => {
    if (dots.includes(i)) return;
    setDots((d) => [...d, i]);
    setError('');
  };

  const reset = () => {
    setDots([]);
    setError('');
  };

  const submit = () => {
    if (mode === 'verify') {
      if (dots.length < 4) {
        setError('Pola minimal 4 titik.');
        return;
      }
      onComplete(dots);
      // Bersihkan titik supaya user bisa langsung mencoba lagi bila
      // polanya salah (sebelumnya titik tetap terpilih dan user harus
      // menekan "Ulang" dulu — bug kecil 2026-12-08).
      setDots([]);
      return;
    }
    // mode create: dua tahap
    if (!isValidPattern(dots)) {
      setError('Pola minimal 4 titik yang berbeda.');
      return;
    }
    if (!first) {
      setFirst(dots);
      setDots([]);
      return;
    }
    if (first.join(',') !== dots.join(',')) {
      setError('Pola konfirmasi tidak sama. Ulangi dari awal.');
      setFirst(null);
      setDots([]);
      return;
    }
    onComplete(dots);
  };

  const hint =
    mode === 'verify'
      ? 'Gambar pola untuk membuka catatan ini.'
      : first
        ? 'Gambar lagi pola yang sama untuk konfirmasi.'
        : 'Ketuk minimal 4 titik berurutan untuk membuat pola.';

  return (
    <View style={styles.root}>
      <Lock size={28} color={theme.accent} />
      <Text style={[styles.title, { color: theme.text }]}>{title}</Text>
      <Text style={[styles.hint, { color: theme.muted }]}>{hint}</Text>

      <View style={styles.grid}>
        {Array.from({ length: 9 }, (_, i) => {
          const order = dots.indexOf(i);
          const selected = order >= 0;
          return (
            <TouchableOpacity
              key={i}
              style={[
                styles.dot,
                {
                  backgroundColor: selected ? BLUE : theme.inputBg,
                  borderColor: selected ? BLUE : theme.border,
                },
              ]}
              onPress={() => tap(i)}
              accessibilityLabel={`Titik ${i + 1}`}>
              {selected ? (
                <Text style={styles.dotNumber}>{order + 1}</Text>
              ) : null}
            </TouchableOpacity>
          );
        })}
      </View>

      {error ? <Text style={[styles.error, { color: theme.danger }]}>{error}</Text> : null}

      <View style={styles.row}>
        <TouchableOpacity
          style={[styles.button, { backgroundColor: theme.chipBg }]}
          onPress={onCancel}>
          <Text style={[styles.buttonText, { color: theme.text }]}>Batal</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.button, { backgroundColor: BLUE, flex: 1 }]}
          onPress={submit}>
          <Text style={[styles.buttonText, { color: '#fff' }]}>
            {mode === 'verify' ? 'Buka' : first ? 'Simpan pola' : 'Lanjut'}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.button, { backgroundColor: theme.chipBg }]} onPress={reset}>
          <Text style={[styles.buttonText, { color: theme.text }]}>Ulang</Text>
        </TouchableOpacity>
      </View>

      {mode === 'verify' && onForgotPassword ? (
        <TouchableOpacity
          style={styles.forgotButton}
          onPress={onForgotPassword}
          accessibilityLabel="Lupa sandi, pulihkan dengan pertanyaan keamanan">
          <Text style={[styles.forgotText, { color: theme.accent }]}>Lupa sandi?</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: 'center', paddingVertical: 8 },
  title: { fontSize: 17, fontFamily: FONT.bold, marginTop: 10 },
  hint: { fontFamily: FONT.regular, fontSize: 13, marginTop: 6, textAlign: 'center' },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    marginTop: 20,
    width: 216,
  },
  dot: {
    alignItems: 'center',
    borderRadius: 34,
    borderWidth: 2,
    height: 56,
    justifyContent: 'center',
    margin: 8,
    width: 56,
  },
  dotNumber: { color: '#fff', fontSize: 16, fontFamily: FONT.bold },
  error: { fontFamily: FONT.regular, fontSize: 13, marginTop: 10, textAlign: 'center' },
  row: { flexDirection: 'row', gap: 10, marginTop: 20, width: '100%' },
  forgotButton: { alignItems: 'center', marginTop: 16, paddingVertical: 6 },
  forgotText: { fontSize: 14, fontFamily: FONT.bold },
  button: {
    alignItems: 'center',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  buttonText: { fontFamily: FONT.bold, fontSize: 14 },
});
