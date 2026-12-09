/**
 * Halaman tabel jadwal yang dibagikan (revisi v2.1.3, permintaan arya
 * item 6): tampilkan TABEL LENGKAP satu jadwal yang dibagikan orang
 * lain (hasil impor tautan), beserta tombol unduh PNG dengan ukuran
 * yang bisa diatur.
 *
 * Jujur soal batasnya: ini SALINAN saat tautan dibuat — perubahan
 * pemilik setelah tautan dibuat tidak otomatis muncul di sini.
 * Jadwal ini hanya bisa dilihat, tidak bisa diedit.
 */
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../lib/store';
import { formatDateLong } from '../lib/dates';
import type { ImportedSchedule } from '../types';
import { FONT } from '../components/ui';
import SharedScheduleTable from '../components/SharedScheduleTable';

export default function ImportedScheduleScreen({
  schedule,
}: {
  schedule: ImportedSchedule;
}) {
  const { theme } = useTheme();

  return (
    <ScrollView style={styles.root} showsVerticalScrollIndicator={false}>
      <Text style={[styles.title, { color: theme.text }]}>{schedule.name}</Text>
      <Text style={[styles.meta, { color: theme.muted }]}>
        dibagikan oleh {schedule.sharedBy} · diimpor {formatDateLong(schedule.importedAt)}
      </Text>
      <Text style={[styles.note, { color: theme.muted }]}>
        Ini salinan jadwal saat tautan dibuat. Perubahan pemilik setelah
        itu tidak otomatis muncul di sini — minta tautan baru bila jadwal
        berubah.
      </Text>
      <View style={[styles.tableCard, { backgroundColor: '#FFFFFF' }]}>
        <SharedScheduleTable
          agenda={schedule.agenda}
          tasks={schedule.tasks}
          title={schedule.name}
          subtitle={`${schedule.agenda.length} agenda · ${schedule.tasks.length} tugas`}
        />
      </View>
      <View style={{ height: 24 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 16 },
  title: { fontSize: 20, fontFamily: FONT.bold, marginTop: 4 },
  meta: { fontFamily: FONT.regular, fontSize: 13, marginTop: 4 },
  note: { fontFamily: FONT.regular, fontSize: 12, lineHeight: 18, marginTop: 8 },
  tableCard: {
    borderRadius: 20,
    marginTop: 16,
    padding: 16,
  },
});
