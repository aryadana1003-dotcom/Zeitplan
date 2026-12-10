/**
 * Tabel jadwal bersama (dipakai di dua tempat, revisi v2.1.3):
 * - pop-up tabel di editor jadwal bersama
 * - halaman tabel jadwal yang dibagikan (diimpor lewat tautan)
 *
 * Tampilannya SAMA dengan tabel mingguan di layar Jadwal: tabel SELALU
 * putih (palet terang eksplisit) walau aplikasi sedang mode gelap,
 * supaya chip status tetap terbaca. Tabel memuat SELURUH isi jadwal
 * (semua agenda + tugas), diurutkan tanggal lalu jam; agenda berulang
 * mingguan (tanpa tanggal) tampil di bawah dengan label harinya.
 * Di bawah tabel ada pilihan resolusi + tombol Unduh PNG ke galeri
 * (pola yang sama seperti tabel mingguan: view-shot + saveImage.ts).
 */
import React, { useMemo, useRef, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { captureRef } from 'react-native-view-shot';
import { Download } from 'lucide-react-native';
import { formatDateShort, dayNameShort, timeToMinutes, todayKey } from '../lib/dates';
import { errorMessage, isNativeModuleMissingError, saveImageToGallery, shareImage } from '../lib/saveImage';
import { exportScheduleToExcel, type ExcelScheduleRow } from '../lib/excelExport';
import type { AgendaItem, Category, Priority, TaskItem } from '../types';
import { BLUE, BLUE_LIGHT, FONT, PrimaryButton, PriorityBadge } from './ui';

/** Palet TERANG eksplisit — sama seperti tabel mingguan di ScheduleScreen. */
const LIGHT_TABLE = {
  card: '#FFFFFF',
  text: '#03195b',
  muted: '#4B5E80',
  border: '#D7E3F7',
  rowAlt: '#F1F5FE',
};

/** Pilihan lebar (resolusi) unduhan PNG tabel, diatur manual. */
const PNG_WIDTHS = [720, 1080, 1440] as const;

/**
 * Lebar penuh tabel (piksel) — dipakai View penangkap PNG dan hitung
 * tinggi tangkapan. Revisi v2.1.7: melebar dari 640 ke 800 karena
 * tambah 2 kolom (Lokasi + Pesan).
 */
const TABLE_WIDTH = 800;

interface TableRow {
  id: string;
  dateLabel: string;
  /** Kunci urut tanggal: "YYYY-MM-DD", atau '9999-99-99' untuk agenda mingguan. */
  dateSort: string;
  time: string;
  timeSort: number;
  title: string;
  category: Category;
  priority: Priority | null;
  status: string;
  done: boolean;
  /** Lokasi agenda; kosong untuk tugas. */
  location: string;
  /** Pesan agenda; kosong untuk tugas. */
  message: string;
}

function buildRows(agenda: AgendaItem[], tasks: TaskItem[]): TableRow[] {
  const rows: TableRow[] = [];
  for (const a of agenda) {
    rows.push({
      id: `a-${a.id}`,
      dateLabel: a.date ? formatDateShort(a.date) : `${dayNameShort(a.day)} (mingguan)`,
      dateSort: a.date ?? '9999-99-99',
      time: `${a.start}–${a.end}`,
      timeSort: timeToMinutes(a.start),
      title: a.title,
      category: a.category,
      priority: null,
      status: 'Terjadwal',
      done: false,
      location: a.location ?? '',
      message: a.note ?? '',
    });
  }
  for (const t of tasks) {
    rows.push({
      id: `t-${t.id}`,
      dateLabel: formatDateShort(t.deadline),
      dateSort: t.deadline,
      time: t.time,
      timeSort: timeToMinutes(t.time),
      title: t.title,
      category: t.category,
      priority: t.priority,
      status: t.done ? 'Selesai' : t.deadline < todayKey() ? 'Terlewat' : 'Belum',
      done: t.done,
      // Tugas tidak punya lokasi/pesan — tampil "—" di tabel & Excel.
      location: '',
      message: '',
    });
  }
  rows.sort((x, y) =>
    x.dateSort !== y.dateSort
      ? x.dateSort < y.dateSort
        ? -1
        : 1
      : x.timeSort - y.timeSort,
  );
  return rows;
}

function statusColors(status: string): { bg: string; fg: string } {
  switch (status) {
    case 'Selesai':
      return { bg: '#DCFCE7', fg: '#15803D' };
    case 'Terlewat':
      return { bg: '#FEE2E2', fg: '#B91C1C' };
    case 'Terjadwal':
      return { bg: '#DBEAFE', fg: '#1D4ED8' };
    default:
      return { bg: '#FEF3C7', fg: '#B45309' };
  }
}

export default function SharedScheduleTable({
  agenda,
  tasks,
  title,
  subtitle,
}: {
  agenda: AgendaItem[];
  tasks: TaskItem[];
  /** Judul di atas tabel (mis. nama jadwal). */
  title: string;
  subtitle?: string;
}) {
  // Ref bertipe `any`: @types/react-native 0.73 mendeklarasikan View
  // sebagai ForwardRefExoticComponent sehingga `useRef<View>` terurai
  // ke tipe komponen, bukan instance — captureRef menolaknya.
  const tableShotRef = useRef<any>(null);
  const tableHeightRef = useRef(0);
  const [pngWidth, setPngWidth] = useState<number>(1080);
  const [pngBusy, setPngBusy] = useState(false);
  const [excelBusy, setExcelBusy] = useState(false);

  const rows = useMemo(() => buildRows(agenda, tasks), [agenda, tasks]);

  /**
   * Unduh tabel sebagai file Excel (.xlsx) lewat lembar berbagi sistem.
   * Isi Excel = baris tabel yang sama (tanggal, waktu, judul, lokasi,
   * pesan, prioritas, status), jadi pengguna bisa membukanya di Excel /
   * Google Sheets. Revisi v2.1.7.
   */
  const downloadTableExcel = async () => {
    setExcelBusy(true);
    try {
      const excelRows: ExcelScheduleRow[] = rows.map((r) => ({
        date: r.dateLabel,
        time: r.time,
        title: r.title,
        location: r.location,
        message: r.message,
        priority: r.priority ?? '—',
        status: r.status,
      }));
      const result = await exportScheduleToExcel(excelRows, title);
      if (!result.ok) {
        Alert.alert('Gagal mengunduh Excel', `${result.error ?? 'Tabel tidak bisa dibuat.'} Coba lagi.`);
      }
    } finally {
      setExcelBusy(false);
    }
  };

  /**
   * Unduh SELURUH tabel sebagai PNG ke galeri. Yang ditangkap adalah
   * View isi tabel (lebar penuh 640, BUKAN ScrollView-nya) — jadi PNG
   * memuat semua kolom & baris, bukan hanya bagian yang terlihat.
   * `collapsable={false}` wajib di Android supaya view bisa ditangkap.
   */
  const downloadTablePng = async () => {
    if (!tableShotRef.current) return;
    if (tableHeightRef.current <= 0) {
      Alert.alert('Tabel belum siap', 'Tunggu sebentar lalu coba unduh lagi.');
      return;
    }
    setPngBusy(true);
    try {
      const uri = await captureRef(tableShotRef, {
        format: 'png',
        quality: 1,
        width: pngWidth,
        height: Math.round((pngWidth * tableHeightRef.current) / TABLE_WIDTH),
      });
      const result = await saveImageToGallery(uri);
      if (result.ok) {
        Alert.alert(
          'Tabel tersimpan',
          `Tabel "${title}" (${pngWidth} px) tersimpan di galeri.`,
          [
            { text: 'Tutup', style: 'cancel' },
            {
              text: 'Bagikan',
              onPress: () => {
                void (async () => {
                  const r = await shareImage(uri, `Bagikan tabel ${title}`);
                  if (!r.ok) {
                    Alert.alert('Gagal membagikan', `${r.error ?? 'Tabel tidak bisa dibagikan.'} Coba lagi.`);
                  }
                })();
              },
            },
          ],
        );
        return;
      }
      if (result.reason === 'permission') {
        Alert.alert(
          'Izin galeri dibutuhkan',
          'Izinkan Zeitplan mengakses galeri supaya tabel bisa disimpan sebagai PNG.',
        );
        return;
      }
      if (result.reason === 'unavailable') {
        Alert.alert(
          'Unduh PNG belum bisa di sini',
          'Penangkapan gambar tidak tersedia di perangkat ini. Coba lagi nanti.',
        );
        return;
      }
      Alert.alert(
        'Gagal menyimpan',
        `Tabel tidak bisa disimpan.${result.error ? ` (${result.error})` : ''} Coba lagi, atau bagikan saja.`,
        [
          { text: 'Tutup', style: 'cancel' },
          {
            text: 'Bagikan',
            onPress: () => {
              void (async () => {
                const r = await shareImage(uri, `Bagikan tabel ${title}`);
                if (!r.ok) {
                  Alert.alert('Gagal membagikan', `${r.error ?? 'Tabel tidak bisa dibagikan.'} Coba lagi.`);
                }
              })();
            },
          },
        ],
      );
    } catch (err) {
      if (isNativeModuleMissingError(err)) {
        Alert.alert(
          'Unduh PNG belum bisa di sini',
          'Penangkapan gambar tidak tersedia di perangkat ini. Coba lagi nanti.',
        );
      } else {
        Alert.alert('Gagal mengunduh', `Tabel tidak bisa ditangkap. (${errorMessage(err)}) Coba lagi.`);
      }
    } finally {
      setPngBusy(false);
    }
  };

  return (
    <View>
      <Text style={[styles.title, { color: LIGHT_TABLE.text }]}>{title}</Text>
      {subtitle ? (
        <Text style={[styles.subtitle, { color: LIGHT_TABLE.muted }]}>{subtitle}</Text>
      ) : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        {/* View yang ditangkap untuk PNG: lebar penuh TABLE_WIDTH (semua
            kolom), collapsable={false} wajib di Android. */}
        <View
          ref={tableShotRef}
          collapsable={false}
          onLayout={(e) => {
            tableHeightRef.current = e.nativeEvent.layout.height;
          }}
          style={{ width: TABLE_WIDTH, backgroundColor: LIGHT_TABLE.card }}>
          <LinearGradient
            colors={[BLUE, BLUE_LIGHT]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.tableHead}>
            <Text style={[styles.th, { width: 100 }]}>Tanggal</Text>
            <Text style={[styles.th, { width: 80 }]}>Waktu</Text>
            <Text style={[styles.th, { width: 160, flex: 0 }]}>Agenda / Tugas</Text>
            <Text style={[styles.th, { width: 120 }]}>Lokasi</Text>
            <Text style={[styles.th, { width: 140 }]}>Pesan</Text>
            <Text style={[styles.th, { width: 84 }]}>Prioritas</Text>
            <Text style={[styles.th, { width: 84 }]}>Status</Text>
          </LinearGradient>
          {rows.length === 0 ? (
            <View style={styles.emptyRow}>
              <Text style={[styles.td, { color: LIGHT_TABLE.muted }]}>
                Belum ada agenda atau tugas di jadwal ini.
              </Text>
            </View>
          ) : (
            rows.map((item, idx) => {
              const sc = statusColors(item.status);
              return (
                <View
                  key={item.id}
                  style={[
                    styles.tableRow,
                    {
                      backgroundColor: idx % 2 === 0 ? LIGHT_TABLE.rowAlt : 'transparent',
                      borderTopColor: LIGHT_TABLE.border,
                    },
                  ]}>
                  <Text style={[styles.td, { width: 100, color: LIGHT_TABLE.text }]}>
                    {item.dateLabel}
                  </Text>
                  <Text style={[styles.td, { width: 80, color: LIGHT_TABLE.text }]}>
                    {item.time}
                  </Text>
                  <Text
                    style={[
                      styles.td,
                      styles.tdBold,
                      { width: 160, color: item.done ? LIGHT_TABLE.muted : LIGHT_TABLE.text },
                    ]}>
                    {item.title}
                  </Text>
                  <Text style={[styles.td, { width: 120, color: LIGHT_TABLE.text }]}>
                    {item.location || '—'}
                  </Text>
                  <Text style={[styles.td, { width: 140, color: LIGHT_TABLE.text }]}>
                    {item.message || '—'}
                  </Text>
                  <View style={{ width: 84, justifyContent: 'center' }}>
                    {item.priority ? (
                      <PriorityBadge priority={item.priority} />
                    ) : (
                      <Text style={[styles.td, { color: LIGHT_TABLE.muted }]}>—</Text>
                    )}
                  </View>
                  <View style={{ width: 84, justifyContent: 'center' }}>
                    <View style={[styles.statusChip, { backgroundColor: sc.bg }]}>
                      <Text style={[styles.statusText, { color: sc.fg }]}>{item.status}</Text>
                    </View>
                  </View>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>

      {/* Unduh tabel sebagai PNG — resolusi diatur manual */}
      <Text style={[styles.formLabel, { color: LIGHT_TABLE.muted, marginTop: 16 }]}>
        Resolusi unduhan (lebar)
      </Text>
      <View style={styles.chipRow}>
        {PNG_WIDTHS.map((w) => (
          <TouchableOpacity
            key={w}
            style={[
              styles.resButton,
              { backgroundColor: pngWidth === w ? BLUE : LIGHT_TABLE.rowAlt },
            ]}
            onPress={() => setPngWidth(w)}
            accessibilityLabel={`Resolusi ${w} piksel`}>
            <Text
              style={[
                styles.resButtonText,
                { color: pngWidth === w ? '#fff' : LIGHT_TABLE.text },
              ]}>
              {w} px
            </Text>
          </TouchableOpacity>
        ))}
      </View>
      <View style={{ marginTop: 4 }}>
        <PrimaryButton
          label={pngBusy ? 'Mengunduh…' : 'Unduh PNG'}
          icon={<Download size={18} color="#fff" />}
          onPress={downloadTablePng}
          disabled={pngBusy}
        />
      </View>
      <Text style={[styles.pngHint, { color: LIGHT_TABLE.muted }]}>
        PNG memuat seluruh tabel (semua kolom & baris) dan tersimpan di galeri.
      </Text>

      {/* Unduh tabel sebagai Excel — lewat lembar berbagi sistem */}
      <View style={{ marginTop: 12 }}>
        <PrimaryButton
          label={excelBusy ? 'Membuat Excel…' : 'Unduh Excel'}
          icon={<Download size={18} color="#fff" />}
          onPress={downloadTableExcel}
          disabled={excelBusy}
        />
      </View>
      <Text style={[styles.pngHint, { color: LIGHT_TABLE.muted }]}>
        Excel berisi tabel yang sama (tanggal, waktu, judul, lokasi, pesan,
        prioritas, status) dan bisa dibuka di Excel / Google Sheets.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 17, fontFamily: FONT.bold, marginBottom: 4 },
  subtitle: { fontFamily: FONT.regular, fontSize: 13, marginBottom: 12 },
  formLabel: { fontFamily: FONT.bold, fontSize: 12, marginBottom: 6 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  resButton: {
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  resButtonText: { fontSize: 12, fontFamily: FONT.bold },
  pngHint: { fontFamily: FONT.regular, fontSize: 11, lineHeight: 16, marginTop: 10, textAlign: 'center' },
  tableHead: {
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    flexDirection: 'row',
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  th: { color: '#fff', fontSize: 12, fontFamily: FONT.bold },
  tableRow: { borderTopWidth: 1, flexDirection: 'row', paddingHorizontal: 10, paddingVertical: 10 },
  emptyRow: { paddingHorizontal: 10, paddingVertical: 18 },
  td: { fontFamily: FONT.regular, fontSize: 12, paddingRight: 6 },
  tdBold: { fontFamily: FONT.bold },
  statusChip: { alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  statusText: { fontSize: 11, fontFamily: FONT.bold },
});
