import React, { useMemo, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Info, LayoutGrid, RefreshCw } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme, useZeitplan } from '../lib/store';
import { BLUE, Card, FONT, PrimaryButton, SubPageHeader } from '../components/ui';
import { getWidgetPreview, refreshWidgetData } from '../lib/widgetData';

/**
 * Pengaturan widget layar beranda Android.
 *
 * Menampilkan pratinjau widget (tampilan yang sama dengan widget asli:
 * kartu gelap solid + tanggal hari ini + 3 upcoming), penjelasan jujur
 * bahwa widget hanya berfungsi di APK hasil build (bukan di Expo Go),
 * langkah menambahkannya, dan tombol untuk memperbarui data widget.
 *
 * Halaman ini belum di-wire ke Pengaturan / app.json — induk yang
 * mendaftarkan plugin dan navigasinya.
 */
export default function WidgetScreen({ onBack }: { onBack: () => void }) {
  const { state } = useZeitplan();
  const { theme } = useTheme();
  const [busy, setBusy] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const preview = useMemo(() => getWidgetPreview(state), [state]);

  const handleRefresh = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await refreshWidgetData(state);
      setLastUpdated(new Date());
      Alert.alert(
        'Data widget diperbarui',
        'Widget layar beranda akan menampilkan jadwal terbaru saat Android me-refresh-nya (paling cepat 30 menit).',
      );
    } catch (e) {
      Alert.alert(
        'Gagal memperbarui data widget',
        e instanceof Error ? e.message : 'Terjadi kesalahan tak terduga.',
      );
    } finally {
      setBusy(false);
    }
  };

  const lastUpdatedLabel = lastUpdated
    ? `Terakhir diperbarui: ${String(lastUpdated.getHours()).padStart(2, '0')}:${String(lastUpdated.getMinutes()).padStart(2, '0')}`
    : 'Belum pernah diperbarui di sesi ini.';

  return (
    <View style={[styles.root, { backgroundColor: theme.bg }]}>
      <SubPageHeader title="Widget layar beranda" onBack={onBack} />
      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={[styles.sectionLabel, { color: theme.text }]}>Pratinjau widget</Text>
        <Text style={[styles.sectionDesc, { color: theme.muted }]}>
          Seperti inilah widget Zeitplan di layar beranda — dihitung dari jadwalmu hari ini.
        </Text>

        {/* Tiruan widget: kartu gradasi biru solid, selalu gelap seperti
            widget asli (tanpa efek kaca/blur). */}
        <LinearGradient
          colors={['#0B2CB1', '#03195B']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.widgetCard}>
          <Text style={styles.widgetBrand}>Zeitplan</Text>
          <Text style={styles.widgetDate}>{preview.dateLabel}</Text>
          <Text style={styles.widgetDay}>{preview.dayLabel}</Text>
          <Text style={styles.widgetCount}>
            {preview.totalCount} acara hari ini
          </Text>
          {preview.items.length === 0 ? (
            <Text style={styles.widgetEmpty}>
              Belum ada acara berikutnya. Tambah agenda atau tugas, lalu perbarui data widget.
            </Text>
          ) : (
            preview.items.map((item) => (
              <View key={`${item.title}-${item.time}`} style={styles.widgetRow}>
                <View style={[styles.widgetBar, { backgroundColor: item.color }]} />
                <View style={styles.widgetRowText}>
                  <Text style={styles.widgetTitle} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <Text style={styles.widgetTime}>{item.time}</Text>
                </View>
              </View>
            ))
          )}
        </LinearGradient>

        <Card style={styles.card}>
          <View style={styles.noteRow}>
            <Info size={20} color={theme.accent} />
            <Text style={[styles.noteTitle, { color: theme.text }]}>
              Hanya berfungsi di APK hasil build
            </Text>
          </View>
          <Text style={[styles.body, { color: theme.muted }]}>
            Widget ini tidak bisa jalan di Expo Go, karena widget adalah
            fitur native Android yang baru terpasang saat aplikasi di-build.
            Widget hanya muncul di HP Android setelah kamu memasang APK
            hasil `eas build` (development / preview build).
          </Text>
          <Text style={[styles.body, { color: theme.muted }]}>
            Data widget diperbarui paling cepat tiap 30 menit oleh Android,
            dan setiap kali kamu menekan tombol &quot;Perbarui data
            widget&quot; di bawah. Jadi perubahan jadwal tidak langsung
            terlihat di widget sebelum salah satu dari keduanya terjadi.
          </Text>
        </Card>

        <Card style={styles.card}>
          <View style={styles.noteRow}>
            <LayoutGrid size={20} color={theme.accent} />
            <Text style={[styles.noteTitle, { color: theme.text }]}>
              Cara menambah ke layar beranda
            </Text>
          </View>
          {[
            'Pasang APK Zeitplan hasil build (bukan Expo Go), lalu buka aplikasi sekali.',
            'Tekan tombol "Perbarui data widget" di bawah supaya widget punya data terbaru.',
            'Tekan lama area kosong di layar beranda, lalu pilih Widget.',
            'Cari Zeitplan di daftar widget, lalu seret widget-nya ke layar beranda.',
            'Ketuk widget kapan saja untuk membuka aplikasi Zeitplan.',
          ].map((step, i) => (
            <View key={step} style={styles.stepRow}>
              <View style={styles.stepNumber}>
                <Text style={styles.stepNumberText}>{i + 1}</Text>
              </View>
              <Text style={[styles.stepText, { color: theme.text }]}>{step}</Text>
            </View>
          ))}
        </Card>

        <PrimaryButton
          label={busy ? 'Memperbarui…' : 'Perbarui data widget'}
          onPress={handleRefresh}
          disabled={busy}
          icon={<RefreshCw size={18} color="#fff" />}
        />
        <Text style={[styles.updatedNote, { color: theme.muted }]}>
          {lastUpdatedLabel}
        </Text>
        <View style={{ height: 24 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flex: 1, paddingHorizontal: 16 },
  sectionLabel: { fontSize: 16, fontFamily: FONT.bold, marginTop: 8 },
  sectionDesc: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 19, marginTop: 4 },
  widgetCard: {
    borderColor: '#3781FC',
    borderRadius: 24,
    borderWidth: 1,
    marginTop: 12,
    padding: 16,
  },
  widgetBrand: { color: '#3781FC', fontFamily: FONT.bold, fontSize: 12 },
  widgetDate: { color: '#FFFFFF', fontFamily: FONT.bold, fontSize: 22, marginTop: 2 },
  widgetDay: { color: '#CBE9FD', fontFamily: FONT.regular, fontSize: 14 },
  widgetCount: { color: '#9DB8E8', fontFamily: FONT.regular, fontSize: 12, marginTop: 2 },
  widgetRow: {
    alignItems: 'center',
    flexDirection: 'row',
    marginTop: 10,
  },
  widgetBar: { borderRadius: 2, height: 36, width: 4 },
  widgetRowText: { flex: 1, marginLeft: 10 },
  widgetTitle: { color: '#FFFFFF', fontFamily: FONT.bold, fontSize: 14 },
  widgetTime: { color: '#CBE9FD', fontFamily: FONT.regular, fontSize: 12, marginTop: 2 },
  widgetEmpty: { color: '#CBE9FD', fontFamily: FONT.regular, fontSize: 13, lineHeight: 19, marginTop: 12 },
  card: { marginTop: 16 },
  noteRow: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  noteTitle: { fontSize: 15, fontFamily: FONT.bold },
  body: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 19, marginTop: 8 },
  stepRow: { alignItems: 'flex-start', flexDirection: 'row', gap: 10, marginTop: 12 },
  stepNumber: {
    alignItems: 'center',
    backgroundColor: BLUE,
    borderRadius: 999,
    height: 22,
    justifyContent: 'center',
    width: 22,
  },
  stepNumberText: { color: '#fff', fontFamily: FONT.bold, fontSize: 12 },
  stepText: { flex: 1, fontFamily: FONT.regular, fontSize: 13, lineHeight: 19 },
  updatedNote: { fontFamily: FONT.regular, fontSize: 12, marginTop: 8, textAlign: 'center' },
});
