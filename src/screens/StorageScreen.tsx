import React, { useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { Copy, Database, Download, Smartphone, Trash2, Upload } from 'lucide-react-native';
import { useTheme, useZeitplan } from '../lib/store';
import { Card, FONT, SubPageHeader } from '../components/ui';
import { buildBackupFile, parseBackupFile, shareBackupFile } from '../lib/backup';
import { errorMessage } from '../lib/saveImage';

/** Penyimpanan & Data: ukuran data lokal, cadangan manual, hapus data. */
export default function StorageScreen({ onBack }: { onBack: () => void }) {
  const { state, account, clearAll, importState } = useZeitplan();
  const { theme } = useTheme();
  const [busy, setBusy] = useState(false);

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

  /**
   * Buat file cadangan (JSON) lalu buka lembar berbagi supaya pengguna
   * bisa menyimpannya (Drive/Files) atau mengirimnya ke diri sendiri
   * (WhatsApp/email). File berisi SELURUH data akun yang sedang aktif.
   */
  const createBackup = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const built = await buildBackupFile(state, account);
      if (!built.ok) {
        Alert.alert('Gagal membuat cadangan', built.error);
        return;
      }
      const shared = await shareBackupFile(built.uri);
      if (!shared.ok) {
        Alert.alert('Gagal membagikan', shared.error ?? 'Lembar berbagi tidak bisa dibuka.');
        return;
      }
      Alert.alert(
        'File cadangan dibuat',
        `File "${built.fileName}" sudah dibuat. Pastikan kamu MENYIMPAN atau MENGIRIM file itu (mis. ke Google Drive, atau WhatsApp ke diri sendiri) sebelum menghapus aplikasi di HP lama — kalau file-nya hilang, datanya tidak bisa dipulihkan.`,
      );
    } finally {
      setBusy(false);
    }
  };

  /**
   * Pulihkan dari file cadangan: pilih file JSON -> validasi -> minta
   * konfirmasi (karena data akun ini akan DIGANTI seluruhnya) -> impor.
   */
  const restoreBackup = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: 'application/json',
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (picked.canceled || !picked.assets || picked.assets.length === 0) return;
      const uri = picked.assets[0].uri;
      let text: string;
      try {
        text = await new File(uri).text();
      } catch (err) {
        Alert.alert('Gagal membaca file', errorMessage(err));
        return;
      }
      const parsed = parseBackupFile(text);
      if (!parsed.ok) {
        Alert.alert('File cadangan tidak valid', parsed.error);
        return;
      }
      const dateLabel = parsed.exportedAt
        ? new Date(parsed.exportedAt).toLocaleDateString('id-ID', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          })
        : 'tanggal tidak diketahui';
      const counts = `${parsed.state.agenda.length} agenda, ${parsed.state.tasks.length} tugas, ${parsed.state.notes.length} catatan`;
      const accountNote =
        parsed.accountName && account && parsed.accountName !== account.name
          ? `\n\nPerhatian: file ini dibuat oleh akun "${parsed.accountName}", sedangkan kamu sedang login sebagai "${account.name}". Datanya tetap bisa dipulihkan ke akun ini, tapi pastikan ini memang file cadangan yang benar.`
          : '';
      const photoNote = parsed.photosStripped
        ? '\n\nFoto di dalam catatan TIDAK ikut pulih (hanya teksnya) — foto hanya tersimpan sebagai file di HP lama.'
        : '';
      Alert.alert(
        'Pulihkan file cadangan?',
        `File cadangan dari ${parsed.accountName || 'pengguna'} (${dateLabel}) berisi ${counts}. Seluruh data di akun ini akan DIGANTI dengan isi file cadangan. Data yang ada sekarang di HP ini akan hilang.${accountNote}${photoNote}`,
        [
          { text: 'Batal', style: 'cancel' },
          {
            text: 'Ya, pulihkan',
            onPress: () => {
              importState(parsed.state);
              Alert.alert(
                'Data dipulihkan',
                'Data dari file cadangan sudah dipulihkan ke akun ini. Periksa jadwal, tugas, dan catatanmu.',
              );
            },
          },
        ],
      );
    } finally {
      setBusy(false);
    }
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

        {/* Panduan pindah perangkat — cadangan manual (pilihan arya
            2026-12-09). Zeitplan tidak punya server, jadi tidak ada
            sinkronisasi otomatis; pindah perangkat memakai file cadangan. */}
        <Card style={styles.card}>
          <View style={styles.head}>
            <Smartphone size={20} color={theme.accent} />
            <Text style={[styles.title, { color: theme.text }]}>Pindah perangkat</Text>
          </View>
          <Text style={[styles.body, { color: theme.muted }]}>
            Zeitplan tidak punya server, jadi datamu tidak tersinkron otomatis
            ke HP lain. Untuk pindah ke HP baru, pakai file cadangan:
          </Text>
          {[
            '1. Di HP LAMA, tekan "Buat file cadangan" di bawah ini.',
            '2. Simpan atau kirim file itu ke tempat yang bisa dibuka di HP baru — mis. Google Drive, WhatsApp ke diri sendiri, email, atau Files.',
            '3. Di HP BARU, instal Zeitplan lalu login dengan AKUN YANG SAMA.',
            '4. Di HP baru, buka halaman ini lalu tekan "Pulihkan dari file cadangan" dan pilih file tadi.',
            '5. Selesai — jadwal, tugas, catatan, dan streak kamu muncul di HP baru.',
          ].map((step) => (
            <Text key={step} style={[styles.body, styles.step, { color: theme.muted }]}>
              {step}
            </Text>
          ))}
          <Text style={[styles.body, styles.step, { color: theme.muted }]}>
            Yang perlu diketahui:{'\n'}• Foto tidak ikut pindah. Foto profil
            dan foto di dalam catatan hanya tersimpan sebagai file di HP lama,
            jadi setelah pulih foto-foto itu tidak ada di HP baru (teks
            catatan tetap utuh).{'\n'}• File cadangan adalah foto sesaat.
            Perubahan yang kamu buat SETELAH file dibuat tidak ikut. Buat
            file cadangan baru setiap kali mau pindah perangkat.{'\n'}• File
            cadangan berisi seluruh datamu. Jangan dibagikan ke orang lain
            dan simpan di tempat yang aman.{'\n'}• Memulihkan akan MENGGANTI
            seluruh data di akun yang sedang login di HP ini.
          </Text>
        </Card>

        <Card style={styles.card}>
          <TouchableOpacity style={styles.actionButton} onPress={createBackup} disabled={busy}>
            <Download size={16} color={theme.accent} />
            <Text style={[styles.actionText, { color: theme.accent }]}>
              {busy ? 'Memproses…' : 'Buat file cadangan'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButton} onPress={restoreBackup} disabled={busy}>
            <Upload size={16} color={theme.accent} />
            <Text style={[styles.actionText, { color: theme.accent }]}>
              {busy ? 'Memproses…' : 'Pulihkan dari file cadangan'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButton} onPress={exportData}>
            <Copy size={16} color={theme.accent} />
            <Text style={[styles.actionText, { color: theme.accent }]}>Salin data (JSON) ke clipboard</Text>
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
  step: { marginTop: 6 },
  rows: { gap: 4, marginTop: 10 },
  row: { fontFamily: FONT.regular, fontSize: 13 },
  actionButton: { alignItems: 'center', flexDirection: 'row', gap: 6, paddingVertical: 10 },
  actionText: { fontSize: 14, fontFamily: FONT.bold },
});
