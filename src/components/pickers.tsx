import React, { useState } from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import DateTimePicker, {
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { Clock } from 'lucide-react-native';
import { formatDateLong, pad, parseKey, toKey } from '../lib/dates';
import { BLUE, FONT } from '../lib/theme';
import { useTheme } from '../lib/store';

/**
 * Pemilih tanggal & jam (bukan ketik):
 * - DateField: pilih tanggal dari kalender native.
 * - TimeField: pilih jam & menit dari pemilih jam native.
 */

function toDate(key: string): Date {
  // Revisi v2.1.6 (perbaikan crash): bila key kosong/rusak, parseKey
  // menghasilkan Invalid Date — DateTimePicker native dengan nilai
  // Invalid Date bisa mematikan aplikasi. Pakai hari ini sebagai gantinya.
  const d = parseKey(key);
  return Number.isNaN(d.getTime()) ? new Date() : d;
}

function toTimeDate(hhmm: string): Date {
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date();
  d.setHours(h || 0, m || 0, 0, 0);
  return d;
}

export function DateField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string; // "YYYY-MM-DD"
  onChange: (key: string) => void;
}) {
  const { theme } = useTheme();
  const [show, setShow] = useState(false);

  // PENTING: di Android, `onChange` dipanggil DUA macam peristiwa —
  // 'set' (user menekan OK, membawa tanggal/jam BARU) dan 'dismissed'
  // (dialog ditutup tanpa OK, membawa nilai LAMA saat dialog dibuka).
  // Handler lama mengabaikan `event.type` dan memakai `date` apa adanya,
  // sehingga peristiwa 'dismissed' yang datang belakangan menimpa jam
  // yang baru dipilih dengan jam lama — jam "kembali-kembali sendiri".
  // Perbaikan: hanya terapkan nilai bila type === 'set'; saat 'dismissed'
  // jangan ubah apa-apa, cukup sembunyikan picker.
  const onPick = (e: DateTimePickerEvent, date?: Date) => {
    if (Platform.OS === 'android') setShow(false);
    if (e.type === 'set' && date) onChange(toKey(date));
  };

  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: theme.muted }]}>{label}</Text>
      <TouchableOpacity
        style={[styles.button, { backgroundColor: theme.inputBg, borderColor: theme.border }]}
        onPress={() => setShow(true)}>
        <Text style={[styles.value, { color: theme.text }]}>{formatDateLong(value)}</Text>
      </TouchableOpacity>
      {show ? (
        <View>
          <DateTimePicker value={toDate(value)} mode="date" display="default" onChange={onPick} />
          {Platform.OS === 'ios' ? (
            <TouchableOpacity style={[styles.done, { backgroundColor: BLUE }]} onPress={() => setShow(false)}>
              <Text style={styles.doneText}>Selesai</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

export function TimeField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string; // "HH:MM"
  onChange: (hhmm: string) => void;
}) {
  const { theme } = useTheme();
  const [show, setShow] = useState(false);

  // Sama seperti DateField: hanya terapkan nilai bila type === 'set'.
  // Peristiwa 'dismissed' membawa nilai lama dan tidak boleh menimpa
  // jam yang baru dipilih (lihat komentar di DateField).
  const onPick = (e: DateTimePickerEvent, date?: Date) => {
    if (Platform.OS === 'android') setShow(false);
    if (e.type === 'set' && date) onChange(`${pad(date.getHours())}:${pad(date.getMinutes())}`);
  };

  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: theme.muted }]}>{label}</Text>
      <TouchableOpacity
        style={[styles.button, { backgroundColor: theme.inputBg, borderColor: theme.border }]}
        onPress={() => setShow(true)}>
        <Clock size={16} color={theme.muted} />
        <Text style={[styles.value, { color: theme.text }]}>{value}</Text>
      </TouchableOpacity>
      {show ? (
        <View>
          <DateTimePicker
            value={toTimeDate(value)}
            mode="time"
            is24Hour
            display="default"
            onChange={onPick}
          />
          {Platform.OS === 'ios' ? (
            <TouchableOpacity style={[styles.done, { backgroundColor: BLUE }]} onPress={() => setShow(false)}>
              <Text style={styles.doneText}>Selesai</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { marginBottom: 10 },
  label: { fontFamily: FONT.bold, fontSize: 12, marginBottom: 6 },
  button: {
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  value: { fontFamily: FONT.bold, fontSize: 14 },
  done: {
    alignItems: 'center',
    borderRadius: 10,
    marginTop: 6,
    paddingVertical: 10,
  },
  doneText: { color: '#fff', fontFamily: FONT.bold },
});
