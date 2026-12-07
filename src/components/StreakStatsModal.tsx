import React, { useRef, useState } from 'react';
import { Alert, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import * as MediaLibrary from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import { Flame, Share2 } from 'lucide-react-native';
import { useTheme, useZeitplan } from '../lib/store';
import { CenteredModal, FONT, PrimaryButton } from './ui';

/**
 * Milestone streak (hari). Level naik tiap milestone tercapai.
 * "1 hari lagi" dihitung jujur dari jarak ke milestone berikutnya.
 */
export const STREAK_MILESTONES = [7, 14, 30, 60, 100];

export function streakLevel(streak: number): string {
  if (streak >= 100) return 'Legenda';
  if (streak >= 60) return 'Luar biasa';
  if (streak >= 30) return 'Hebat';
  if (streak >= 14) return 'Berkobar';
  if (streak >= 7) return 'Membara';
  if (streak >= 1) return 'Menyala';
  return 'Baru mulai';
}

/** Milestone berikutnya yang belum tercapai; null bila sudah di puncak. */
export function nextMilestone(streak: number): number | null {
  for (const m of STREAK_MILESTONES) {
    if (streak < m) return m;
  }
  return null;
}

/**
 * Pop-up statistik streak (permintaan arya 2026-12-08, mengikuti gambar
 * referensi): api menyala, angka streak, level + jarak ke milestone
 * berikutnya, progress bar, dan tiga statistik — SEMUANYA dihitung dari
 * data asli di store (tidak ada angka karangan; aplikasi TIDAK punya
 * sistem "pemulihan"/beku streak, jadi statistik ketiga memakai jumlah
 * tugas selesai yang nyata).
 *
 * Kartu statistik mengikuti TEMA APLIKASI (revisi 2026-12-08):
 * mode gelap → kartu navy solid seperti kartu lain di aplikasi, mode
 * terang → kartu putih. Api dan progress bar tetap oranye (identitas
 * streak), tombol tetap gradasi biru aplikasi. Hasil tangkapan gambar
 * untuk dibagikan ikut mengikuti tema, bukan lagi selalu hitam.
 */
export default function StreakStatsModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const { streak, longestStreak, totalActiveDays, state, showStreakOnHome, setShowStreakOnHome } =
    useZeitplan();
  const { theme, isDark } = useTheme();
  const shotRef = useRef<any>(null);
  const [busy, setBusy] = useState(false);

  const doneCount = state.tasks.filter((t) => t.done).length;
  const next = nextMilestone(streak);
  const prev = [...STREAK_MILESTONES].reverse().find((m) => m <= streak) ?? 0;
  const progress = next === null ? 1 : (streak - prev) / (next - prev);
  const daysLeft = next === null ? 0 : next - streak;
  const nextLevel = next === null ? null : streakLevel(next);

  /** Tangkap kartu statistik sebagai PNG. null bila gagal (mis. Expo Go). */
  const captureCard = async (): Promise<string | null> => {
    if (!shotRef.current) return null;
    try {
      return await captureRef(shotRef, { format: 'png', quality: 1 });
    } catch {
      Alert.alert(
        'Bagikan belum bisa di sini',
        'Penangkapan gambar butuh modul native yang tidak tersedia di Expo Go. Pasang APK Zeitplan hasil build, lalu coba bagikan lagi.',
      );
      return null;
    }
  };

  const shareImage = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const uri = await captureCard();
      if (!uri) return;
      if (!(await Sharing.isAvailableAsync())) {
        Alert.alert('Berbagi tidak tersedia', 'Berbagi tidak tersedia di HP ini.');
        return;
      }
      await Sharing.shareAsync(uri, {
        dialogTitle: 'Bagikan streak Zeitplan',
        mimeType: 'image/png',
      });
    } catch {
      Alert.alert('Gagal membagikan', 'Gambar streak tidak bisa dibagikan. Coba lagi.');
    } finally {
      setBusy(false);
    }
  };

  const saveImage = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const uri = await captureCard();
      if (!uri) return;
      const perm = await MediaLibrary.requestPermissionsAsync();
      if (perm.status !== 'granted') {
        Alert.alert(
          'Izin galeri dibutuhkan',
          'Izinkan Zeitplan mengakses galeri supaya gambar streak bisa disimpan.',
        );
        return;
      }
      await MediaLibrary.saveToLibraryAsync(uri);
      Alert.alert('Tersimpan', 'Gambar statistik streak tersimpan di galeri.');
    } catch {
      Alert.alert('Gagal menyimpan', 'Gambar streak tidak bisa disimpan. Coba lagi.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <CenteredModal visible={visible} onClose={onClose}>
      {/* Kartu yang ditangkap sebagai gambar: mengikuti tema aplikasi. */}
      <View
        ref={shotRef}
        collapsable={false}
        style={[
          styles.card,
          { backgroundColor: theme.card, borderColor: theme.glassBorder },
        ]}>
        <View style={styles.topRow}>
          <View style={styles.flameWrap}>
            <Flame size={96} color="#F97316" fill="#F97316" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.level, { color: theme.muted }]}>{streakLevel(streak)}</Text>
            <Text style={[styles.bigNumber, { color: theme.text }]}>{streak}</Text>
            <Text style={[styles.daysLabel, { color: theme.muted }]}>hari berturut-turut</Text>
          </View>
        </View>

        <Text style={[styles.milestoneLine, { color: theme.text }]}>
          {next === null
            ? `${streakLevel(streak)} · sudah di puncak`
            : `${nextLevel} · ${daysLeft} hari lagi`}
        </Text>
        <View style={[styles.progressBar, { backgroundColor: theme.track }]}>
          <View style={[styles.progressFill, { width: `${Math.round(progress * 100)}%` }]} />
        </View>

        <View style={[styles.statsRow, { backgroundColor: theme.chipBg }]}>
          <View style={styles.stat}>
            <Text style={[styles.statNumber, { color: theme.text }]}>{longestStreak}</Text>
            <Text style={[styles.statLabel, { color: theme.muted }]}>Terpanjang</Text>
          </View>
          <View style={styles.stat}>
            <Text style={[styles.statNumber, { color: theme.text }]}>{totalActiveDays}</Text>
            <Text style={[styles.statLabel, { color: theme.muted }]}>Total hari</Text>
          </View>
          <View style={styles.stat}>
            <Text style={[styles.statNumber, { color: theme.text }]}>{doneCount}</Text>
            <Text style={[styles.statLabel, { color: theme.muted }]}>Tugas selesai</Text>
          </View>
        </View>

        <View style={styles.toggleRow}>
          <Text style={[styles.toggleLabel, { color: theme.text }]}>Streak di Beranda</Text>
          <Switch
            value={showStreakOnHome}
            onValueChange={setShowStreakOnHome}
            trackColor={{ false: isDark ? '#4B5563' : '#CBD5E1', true: '#1951fc' }}
            thumbColor="#FFFFFF"
          />
        </View>
      </View>

      <View style={{ marginTop: 14 }}>
        <PrimaryButton
          label={busy ? 'Memproses…' : 'Bagikan gambar'}
          icon={<Share2 size={18} color="#fff" />}
          onPress={shareImage}
          disabled={busy}
        />
      </View>
      <TouchableOpacity
        style={styles.saveLink}
        onPress={saveImage}
        disabled={busy}
        accessibilityLabel="Simpan gambar streak ke galeri">
        <Text style={[styles.saveLinkText, { color: theme.accent }]}>Simpan ke galeri</Text>
      </TouchableOpacity>
    </CenteredModal>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 20,
  },
  topRow: { alignItems: 'center', flexDirection: 'row', gap: 16 },
  flameWrap: {
    alignItems: 'center',
    // Lingkaran cokelat gelap di balik api dipertahankan di kedua tema:
    // api oranye tetap terbaca dan menjadi identitas streak.
    backgroundColor: '#3A1F0D',
    borderRadius: 999,
    height: 128,
    justifyContent: 'center',
    width: 128,
  },
  level: { fontFamily: FONT.bold, fontSize: 16 },
  bigNumber: { fontFamily: FONT.bold, fontSize: 56, lineHeight: 62 },
  daysLabel: { fontFamily: FONT.regular, fontSize: 14 },
  milestoneLine: { fontFamily: FONT.bold, fontSize: 16, marginTop: 18 },
  progressBar: {
    borderRadius: 999,
    height: 10,
    marginTop: 10,
    overflow: 'hidden',
  },
  progressFill: { backgroundColor: '#F59E0B', height: 10 },
  statsRow: {
    borderRadius: 16,
    flexDirection: 'row',
    marginTop: 16,
    paddingVertical: 14,
  },
  stat: { alignItems: 'center', flex: 1 },
  statNumber: { fontFamily: FONT.bold, fontSize: 22 },
  statLabel: { fontFamily: FONT.regular, fontSize: 12, marginTop: 2 },
  toggleRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 18,
  },
  toggleLabel: { fontFamily: FONT.bold, fontSize: 16 },
  saveLink: { alignItems: 'center', paddingVertical: 12 },
  saveLinkText: { fontFamily: FONT.bold, fontSize: 14 },
});
