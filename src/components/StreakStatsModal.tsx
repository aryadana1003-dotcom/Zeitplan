import React, { useRef, useState } from 'react';
import { Alert, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { Info, Share2 } from 'lucide-react-native';
import { useTheme, useZeitplan } from '../lib/store';
import { errorMessage, isNativeModuleMissingError, saveImageToGallery, shareImage } from '../lib/saveImage';
import { CenteredModal, FONT, PrimaryButton } from './ui';
import { FLAME_STAGES, FlameIcon, getStreakStage, weekProgress } from './FlameIcon';

/**
 * Pop-up statistik streak (permintaan arya 2026-12-08, mengikuti gambar
 * referensi, lalu dirombak 2026-12-08 menjadi sistem target 7 hari):
 * api bertahap, angka streak, level + jarak ke minggu berikutnya,
 * progress bar 7 hari, dan tiga statistik — SEMUANYA dihitung dari
 * data asli di store (tidak ada angka karangan; aplikasi TIDAK punya
 * sistem "pemulihan"/beku streak, jadi statistik ketiga memakai jumlah
 * tugas selesai yang nyata).
 *
 * Sistem api 4 tahap (1 minggu = 1 tahap): Minggu 1 Api Emas
 * (kuning keemasan), Minggu 2 Api Oranye, Minggu 3 Api Merah Membara,
 * Minggu 4 Api Inferno. Di atas 28 hari tetap Inferno.
 *
 * Kartu statistik mengikuti TEMA APLIKASI (revisi 2026-12-08):
 * mode gelap → kartu navy solid seperti kartu lain di aplikasi, mode
 * terang → kartu putih. Hasil tangkapan gambar untuk dibagikan ikut
 * mengikuti tema, bukan lagi selalu hitam.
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
  // State proses DIPISAH per tombol (revisi v2.1.2 — laporan arya):
  // sebelumnya SATU `busy` dipakai bersama, sehingga saat menyimpan,
  // yang menampilkan "Memproses…" malah tombol "Bagikan gambar".
  // Masing-masing tombol kini menampilkan prosesnya sendiri.
  const [sharingBusy, setSharingBusy] = useState(false);
  const [savingBusy, setSavingBusy] = useState(false);
  const [showInfo, setShowInfo] = useState(false);

  const doneCount = state.tasks.filter((t) => t.done).length;
  const stage = getStreakStage(streak);
  const wp = weekProgress(streak);

  /** Tangkap kartu statistik sebagai PNG. null bila gagal (mis. Expo Go). */
  const captureCard = async (): Promise<string | null> => {
    if (!shotRef.current) return null;
    try {
      return await captureRef(shotRef, { format: 'png', quality: 1 });
    } catch (err) {
      // Pesan "belum bisa di Expo Go" HANYA bila modul native memang
      // tidak ada; error lain menampilkan pesan aslinya supaya terlacak.
      if (isNativeModuleMissingError(err)) {
        Alert.alert(
          'Bagikan belum bisa di sini',
          'Penangkapan gambar butuh modul native yang tidak tersedia di Expo Go. Pasang APK Zeitplan hasil build, lalu coba bagikan lagi.',
        );
      } else {
        Alert.alert('Gagal menangkap gambar', `${errorMessage(err)} Coba lagi.`);
      }
      return null;
    }
  };

  const shareImageAction = async () => {
    if (sharingBusy || savingBusy) return;
    setSharingBusy(true);
    try {
      const uri = await captureCard();
      if (!uri) return;
      const res = await shareImage(uri, 'Bagikan streak Zeitplan');
      if (!res.ok) {
        Alert.alert('Gagal membagikan', `${res.error ?? 'Gambar streak tidak bisa dibagikan.'} Coba lagi.`);
      }
    } finally {
      setSharingBusy(false);
    }
  };

  const saveImageAction = async () => {
    if (sharingBusy || savingBusy) return;
    setSavingBusy(true);
    try {
      const uri = await captureCard();
      if (!uri) return;
      const res = await saveImageToGallery(uri);
      if (res.ok) {
        Alert.alert('Tersimpan', 'Gambar statistik streak tersimpan di galeri.');
        return;
      }
      if (res.reason === 'permission') {
        Alert.alert(
          'Izin galeri dibutuhkan',
          'Izinkan Zeitplan mengakses galeri supaya gambar streak bisa disimpan.',
        );
        return;
      }
      // Gagal simpan: tampilkan pesan error aslinya + tawarkan Bagikan
      // sebagai jalan keluar (lewat lembar berbagi, gambar tetap bisa
      // disimpan pengguna secara manual).
      Alert.alert(
        'Gagal menyimpan',
        `Gambar streak tidak bisa disimpan.${res.error ? ` (${res.error})` : ''} Coba lagi, atau bagikan saja.`,
        [
          { text: 'Tutup', style: 'cancel' },
          {
            text: 'Bagikan',
            onPress: () => {
              void (async () => {
                const r = await shareImage(uri, 'Bagikan streak Zeitplan');
                if (!r.ok) {
                  Alert.alert('Gagal membagikan', `${r.error ?? 'Gambar tidak bisa dibagikan.'} Coba lagi.`);
                }
              })();
            },
          },
        ],
      );
    } finally {
      setSavingBusy(false);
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
          {/* Api tanpa lingkaran di belakangnya (dihapus 2026-12-08):
              cahaya glow + percikan sudah ada di dalam FlameIcon. */}
          <View style={styles.flameWrap}>
            <FlameIcon streak={streak} size={96} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.level, { color: theme.muted }]}>
              {stage.stage === 0 ? stage.name : `${stage.name} · Minggu ke-${stage.week}`}
            </Text>
            <Text style={[styles.bigNumber, { color: theme.text }]}>{streak}</Text>
            <Text style={[styles.daysLabel, { color: theme.muted }]}>hari berturut-turut</Text>
          </View>
        </View>

        <Text style={[styles.milestoneLine, { color: theme.text }]}>
          {wp.atPeak
            ? `${stage.name} · sudah di puncak`
            : stage.stage === 4
              ? `${stage.name} · ${wp.daysLeft} hari lagi menuju puncak`
              : stage.stage === 0
                ? `Minggu ke-1 · ${wp.daysLeft} hari lagi untuk menyalakan api`
                : `Minggu ke-${wp.week + 1} · ${wp.daysLeft} hari lagi`}
        </Text>
        <View style={[styles.progressBar, { backgroundColor: theme.track }]}>
          <View style={[styles.progressFill, { width: `${Math.round(wp.progress * 100)}%` }]} />
        </View>
        <Text style={[styles.progressNote, { color: theme.muted }]}>
          {wp.atPeak
            ? 'Target 7 hari tiap minggu sudah terpenuhi semua.'
            : streak === 0
              ? 'Selesaikan 1 tugas hari ini untuk menyalakan api.'
              : `Hari ke-${wp.dayInWeek} dari 7 hari minggu ini`}
        </Text>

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

      {/* Tombol info target api — di LUAR kartu yang ditangkap, supaya
          gambar yang dibagikan tetap bersih. */}
      <TouchableOpacity
        style={styles.infoButton}
        onPress={() => setShowInfo((v) => !v)}
        accessibilityLabel="Lihat info target api streak">
        <Info size={18} color={theme.accent} />
        <Text style={[styles.infoButtonText, { color: theme.accent }]}>
          {showInfo ? 'Sembunyikan info target api' : 'Info target api'}
        </Text>
      </TouchableOpacity>

      {showInfo ? (
        <View
          style={[
            styles.infoPanel,
            { backgroundColor: theme.chipBg, borderColor: theme.glassBorder },
          ]}>
          <Text style={[styles.infoTitle, { color: theme.text }]}>
            Target api streak: 7 hari tiap minggu
          </Text>
          <Text style={[styles.infoDesc, { color: theme.muted }]}>
            Selesaikan minimal 1 tugas setiap hari. Setiap 7 hari
            berturut-turut, apimu naik satu minggu — makin besar dan
            berubah warna.
          </Text>
          {FLAME_STAGES.slice(1).map((s) => (
            <View key={s.stage} style={styles.infoRow}>
              <FlameIcon streak={(s.week - 1) * 7 + 1} size={30} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.infoStageName, { color: theme.text }]}>
                  {s.name} · Minggu ke-{s.week}
                </Text>
                <Text style={[styles.infoStageDesc, { color: theme.muted }]}>
                  {s.dayRange} · {s.desc}
                </Text>
              </View>
            </View>
          ))}
        </View>
      ) : null}

      <View style={{ marginTop: 14 }}>
        <PrimaryButton
          label={sharingBusy ? 'Memproses…' : 'Bagikan gambar'}
          icon={<Share2 size={18} color="#fff" />}
          onPress={shareImageAction}
          disabled={sharingBusy || savingBusy}
        />
      </View>
      <TouchableOpacity
        style={styles.saveLink}
        onPress={saveImageAction}
        disabled={sharingBusy || savingBusy}
        accessibilityLabel="Simpan gambar streak ke galeri">
        <Text style={[styles.saveLinkText, { color: theme.accent }]}>
          {savingBusy ? 'Menyimpan…' : 'Simpan ke galeri'}
        </Text>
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
    justifyContent: 'center',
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
  progressNote: { fontFamily: FONT.regular, fontSize: 12, marginTop: 6 },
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
  infoButton: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'center',
    paddingVertical: 12,
  },
  infoButtonText: { fontFamily: FONT.bold, fontSize: 14 },
  infoPanel: {
    borderRadius: 16,
    borderWidth: 1,
    marginTop: 4,
    padding: 14,
  },
  infoTitle: { fontFamily: FONT.bold, fontSize: 15 },
  infoDesc: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 19, marginTop: 4 },
  infoRow: { alignItems: 'center', flexDirection: 'row', gap: 12, marginTop: 12 },
  infoStageName: { fontFamily: FONT.bold, fontSize: 14 },
  infoStageDesc: { fontFamily: FONT.regular, fontSize: 12, lineHeight: 17, marginTop: 2 },
  saveLink: { alignItems: 'center', paddingVertical: 12 },
  saveLinkText: { fontFamily: FONT.bold, fontSize: 14 },
});
