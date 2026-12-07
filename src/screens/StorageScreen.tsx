import React, { useMemo } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Copy, Database, RotateCcw, Trash2 } from 'lucide-react-native';
import { useTheme, useZeitplan } from '../lib/store';
import { Card, FONT, SubPageHeader } from '../components/ui';

/** Penyimpanan & Data: ukuran data lokal, ekspor, hapus data. */
export default function StorageScreen({ onBack }: { onBack: () => void }) {
  const { state, resetToSample, clearAll } = useZeitplan();
  const { theme } = useTheme();

  const sizeKb = useMemo(() => {
    const bytes = new TextEncoder().encode(JSON.stringify(state)).length;
    return (bytes / 1024).toFixed(1);
  }, [state]);

  const exportData = async () => {
    try {
      await Clipboard.setStringAsync(JSON.stringify(state, null, 2));
      Alert.alert('Data disalin', 'Seluruh data Zeitplan (JSON) sudah disalin ke clipboard. Tempel di mana pun kamu mau menyimpannya.');
    } catch {
      Alert.alert('Gagal menyalin', 'Data tidak bisa disalin ke clipboard.');
    }
  };

  // "Muat ulang data contoh" MENGGANTI semua data user dengan data
  // contoh — tindakan destruktif, jadi harus ada konfirmasi dulu
  // (sebelumnya langsung jalan tanpa konfirmasi, tidak seperti
  // "Hapus semua data" — bug 2026-12-08).
  const confirmReset = () => {
    Alert.alert(
      'Muat ulang data contoh?',
      'Semua data kamu saat ini akan diganti dengan data contoh. Tindakan ini tidak bisa dibatalkan.',
      [
        { text: 'Batal', style: 'cancel' },
        { text: 'Ya, muat ulang', style: 'destructive', onPress: resetToSample },
      ],
    );
  };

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
    <View style={styles.root}>
      <SubPageHeader title="Penyimpanan & Data" onBack={onBack} />
      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
        <Card style={styles.card}>
          <View style={styles.head}>
            <Database size={20} color={theme.accent} />
            <Text style={[styles.title, { color: theme.text }]}>Data lokal</Text>
          </View>
          <Text style={[styles.body, { color: theme.muted }]}>
            Semua data tersimpan lokal di HP ini (AsyncStorage), tanpa server.
          </Text>
          <View style={styles.rows}>
            <Text style={[styles.row, { color: theme.text }]}>{state.agenda.length} agenda</Text>
            <Text style={[styles.row, { color: theme.text }]}>{state.tasks.length} tugas</Text>
            <Text style={[styles.row, { color: theme.text }]}>{state.notes.filter((n) => !n.deletedAt).length} catatan</Text>
            <Text style={[styles.row, { color: theme.text }]}>
              {state.notes.filter((n) => n.deletedAt).length} catatan di Sampah
            </Text>
            <Text style={[styles.row, { color: theme.text }]}>Ukuran data: ±{sizeKb} KB</Text>
          </View>
        </Card>

        <Card style={styles.card}>
          <TouchableOpacity style={styles.actionButton} onPress={exportData}>
            <Copy size={16} color={theme.accent} />
            <Text style={[styles.actionText, { color: theme.accent }]}>Salin data (JSON) ke clipboard</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButton} onPress={confirmReset}>
            <RotateCcw size={16} color={theme.accent} />
            <Text style={[styles.actionText, { color: theme.accent }]}>Muat ulang data contoh</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButton} onPress={confirmClear}>
            <Trash2 size={16} color={theme.danger} />
            <Text style={[styles.actionText, { color: theme.danger }]}>Hapus semua data</Text>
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
  head: { alignItems: 'center', flexDirection: 'row', gap: 8, marginBottom: 6 },
  title: { fontSize: 15, fontFamily: FONT.bold },
  body: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 19 },
  rows: { gap: 4, marginTop: 10 },
  row: { fontFamily: FONT.regular, fontSize: 13 },
  actionButton: { alignItems: 'center', flexDirection: 'row', gap: 6, paddingVertical: 10 },
  actionText: { fontSize: 14, fontFamily: FONT.bold },
});
