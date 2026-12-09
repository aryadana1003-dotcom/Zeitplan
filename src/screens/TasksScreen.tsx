import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { ListChecks, Pencil, Plus, Search, Trash2, X } from 'lucide-react-native';
import { CATEGORIES, PRIORITIES, useTheme, useZeitplan } from '../lib/store';
import { deadlineLabel } from '../lib/reminders';
import { formatDateShort, todayKey } from '../lib/dates';
import type { Category, Priority, Subtask, TaskItem } from '../types';
import {
  FONT,
  BLUE,
  Card,
  CategoryChip,
  CheckBox,
  EmptyState,
  CenteredModal,
  PrimaryButton,
  PriorityBadge,
  SectionTitle,
  StrikeText,
  TAB_BAR_CLEARANCE,
} from '../components/ui';
import { DateField, TimeField } from '../components/pickers';

type Filter = 'semua' | 'belum' | 'selesai';

const PRIORITY_WEIGHT: Record<Priority, number> = { tinggi: 0, sedang: 1, rendah: 2 };

export default function TasksScreen({
  filterRequest,
  onFilterRequestConsumed,
}: {
  /**
   * Permintaan filter dari luar (mis. kartu "tugas selesai" di Profil
   * membuka layar ini dengan filter 'selesai'). `nonce` berubah tiap
   * permintaan supaya permintaan yang sama berulang tetap diterapkan.
   * Filter yang diubah manual oleh user di layar ini TIDAK ditimpa
   * selama tidak ada permintaan baru.
   *
   * PENTING (bug 2026-12-08): permintaan HARUS dikonsumsi SEKALI lalu
   * dibersihkan lewat `onFilterRequestConsumed`. Layar ini di-unmount
   * tiap kali tab ditinggal dan di-mount ulang tiap kali tab dibuka;
   * bila permintaan tidak dibersihkan, useEffect di bawah menerapkan
   * filter 'selesai' yang sudah basi di SETIAP pembukaan layar Tugas.
   */
  filterRequest?: { filter: Filter; nonce: number } | null;
  /** Dipanggil setelah permintaan filter diterapkan, supaya Shell
      membersihkannya dan kunjungan berikutnya kembali ke 'semua'. */
  onFilterRequestConsumed?: () => void;
}) {
  const { state, toggleTask, addTask, updateTask, deleteTask, toggleSubtask, addSubtask, deleteSubtask } =
    useZeitplan();
  const { theme } = useTheme();
  const [filter, setFilter] = useState<Filter>('semua');

  useEffect(() => {
    if (filterRequest) {
      setFilter(filterRequest.filter);
      // Konsumsi sekali lalu bersihkan — jangan biarkan permintaan basi
      // diterapkan lagi saat layar di-mount ulang.
      onFilterRequestConsumed?.();
    }
  }, [filterRequest, onFilterRequestConsumed]);
  const [query, setQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDeadline, setEditDeadline] = useState('');
  const [editTime, setEditTime] = useState('19:00');
  const [subtaskDrafts, setSubtaskDrafts] = useState<Record<string, string>>({});

  // Pop-up tambah tugas
  const [addOpen, setAddOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [project, setProject] = useState('');
  const [priority, setPriority] = useState<Priority>('sedang');
  const [category, setCategory] = useState<Category>('Kerja');
  const [deadline, setDeadline] = useState(todayKey());
  const [time, setTime] = useState('19:00');
  const [subtasks, setSubtasks] = useState<string[]>([]);
  const [subtaskInput, setSubtaskInput] = useState('');

  const tasks = useMemo(() => {
    const q = query.trim().toLowerCase();
    const today = todayKey();
    const list = [...state.tasks].filter(
      (t) =>
        q === '' ||
        // Revisi v2.1.6 (perbaikan crash): field bisa undefined pada data
        // lama / file cadangan yang tidak lengkap — toLowerCase() pada
        // undefined langsung mematikan aplikasi. Pakai '' sebagai gantinya.
        (t.title ?? '').toLowerCase().includes(q) ||
        (t.project ?? '').toLowerCase().includes(q),
    );
    // Paling atas: tugas hari ini, diurutkan prioritas lalu jam deadline.
    // Lalu tugas hari lain, diurutkan tanggal lalu jam.
    list.sort((a, b) => {
      const aToday = a.deadline === today;
      const bToday = b.deadline === today;
      if (aToday !== bToday) return aToday ? -1 : 1;
      if (aToday && bToday) {
        if (a.done !== b.done) return a.done ? 1 : -1;
        const p = PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority];
        if (p !== 0) return p;
        return a.time < b.time ? -1 : 1;
      }
      const ka = a.deadline + a.time;
      const kb = b.deadline + b.time;
      return ka < kb ? -1 : ka > kb ? 1 : 0;
    });
    if (filter === 'belum') return list.filter((t) => !t.done);
    if (filter === 'selesai') return list.filter((t) => t.done);
    return list;
  }, [state.tasks, filter, query]);

  const resetAddForm = () => {
    setTitle('');
    setProject('');
    setPriority('sedang');
    setCategory('Kerja');
    setDeadline(todayKey());
    setTime('19:00');
    setSubtasks([]);
    setSubtaskInput('');
  };

  const submitTask = () => {
    if (!title.trim()) {
      Alert.alert('Judul belum diisi', 'Isi dulu judul tugasnya.');
      return;
    }
    const checklist: Subtask[] = subtasks.map((label, i) => ({
      id: `new-${Date.now()}-${i}`,
      label,
      done: false,
    }));
    addTask({
      title: title.trim(),
      project: project.trim() || 'Umum',
      category,
      deadline,
      time,
      priority,
      checklist,
    });
    resetAddForm();
    setAddOpen(false);
  };

  const startEdit = (t: TaskItem) => {
    setEditingId(t.id);
    setEditTitle(t.title);
    setEditDeadline(t.deadline);
    // Jam deadline lama: tugas lama selalu punya time, tapi amankan
    // dengan bawaan 19:00 bila kosong.
    setEditTime(t.time || '19:00');
  };

  const saveEdit = (id: string) => {
    // Hanya sertakan field yang benar-benar terisi: menyebar
    // `{ title: undefined }` akan MENIMPA judul lama menjadi undefined
    // dan membuat pencarian (`t.title.toLowerCase()`) crash.
    const patch: Partial<TaskItem> = {};
    const cleanTitle = editTitle.trim();
    if (cleanTitle) patch.title = cleanTitle;
    if (editDeadline) patch.deadline = editDeadline;
    if (editTime) patch.time = editTime;
    updateTask(id, patch);
    setEditingId(null);
  };

  const inputStyle = {
    backgroundColor: theme.inputBg,
    borderColor: theme.border,
    color: theme.text,
  };

  return (
    <ScrollView style={styles.root} showsVerticalScrollIndicator={false}>
      <SectionTitle title="Tugas & proyek" subtitle="Deadline, prioritas, dan sub-checklist." />

      <View style={[styles.searchRow, { backgroundColor: theme.inputBg, borderColor: theme.border }]}>
        <Search size={18} color={theme.muted} />
        <TextInput
          style={[styles.searchInput, { color: theme.text }]}
          placeholder="Cari tugas atau proyek..."
          placeholderTextColor={theme.muted}
          value={query}
          onChangeText={setQuery}
        />
      </View>

      <View style={styles.filterRow}>
        {(['semua', 'belum', 'selesai'] as Filter[]).map((f) => (
          <TouchableOpacity
            key={f}
            style={[
              styles.filterButton,
              {
                backgroundColor: filter === f ? BLUE : theme.card,
                borderColor: filter === f ? BLUE : theme.border,
              },
            ]}
            onPress={() => setFilter(f)}>
            <Text style={[styles.filterText, { color: filter === f ? '#fff' : theme.text }]}>
              {f === 'semua' ? 'Semua' : f === 'belum' ? 'Belum selesai' : 'Selesai'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={{ marginTop: 14 }}>
        <PrimaryButton
          label="Tambah tugas"
          icon={<Plus size={18} color="#fff" />}
          onPress={() => {
            resetAddForm();
            setAddOpen(true);
          }}
        />
      </View>

      {tasks.length === 0 ? (
        <EmptyState
          icon={<ListChecks size={40} color={theme.muted} />}
          title="Tidak ada tugas"
          subtitle="Semua beres — atau tambah tugas baru."
        />
      ) : (
        tasks.map((t) => {
          const doneCount = t.checklist.filter((c) => c.done).length;
          const editing = editingId === t.id;
          const isToday = t.deadline === todayKey();
          return (
            <Card
              key={t.id}
              style={[
                styles.taskCard,
                { borderWidth: 1.5, elevation: 3, shadowColor: theme.shadow, shadowOffset: { height: 2, width: 0 }, shadowOpacity: 0.1, shadowRadius: 6 },
                isToday ? { borderColor: BLUE } : undefined,
              ]}>
              <View style={styles.taskRow}>
                <CheckBox checked={t.done} onPress={() => toggleTask(t.id)} />
                <View style={{ flex: 1 }}>
                  {editing ? (
                    <>
                      <TextInput
                        style={[styles.input, inputStyle]}
                        value={editTitle}
                        onChangeText={setEditTitle}
                      />
                      {/* Jam deadline di atas tanggal (revisi v2.1.5,
                          permintaan arya): di layar ubah tugas tadinya
                          hanya ada pemilih tanggal, jam tidak bisa diubah. */}
                      <TimeField label="Jam deadline" value={editTime} onChange={setEditTime} />
                      {/* Deadline diedit lewat pemilih tanggal (bukan
                          ketik manual YYYY-MM-DD yang rawan salah format
                          dan merusak urutan deadline). */}
                      <DateField label="Deadline" value={editDeadline} onChange={setEditDeadline} />
                      <PrimaryButton label="Simpan perubahan" onPress={() => saveEdit(t.id)} />
                    </>
                  ) : (
                    <>
                      <StrikeText
                        struck={t.done}
                        style={[
                          styles.taskTitle,
                          { color: t.done ? theme.muted : theme.text },
                        ]}>
                        {t.title}
                      </StrikeText>
                      <Text style={[styles.taskMeta, { color: theme.muted }]}>
                        {t.project} · {formatDateShort(t.deadline)} {t.time} · {deadlineLabel(t)}
                        {isToday ? ' · Hari ini' : ''}
                      </Text>
                      <View style={styles.badgeRow}>
                        <CategoryChip category={t.category} />
                        <PriorityBadge priority={t.priority} />
                      </View>
                    </>
                  )}
                </View>
                {!editing ? (
                  <TouchableOpacity
                    onPress={() => startEdit(t)}
                    style={styles.editButton}
                    accessibilityLabel="Ubah tugas">
                    <Pencil size={16} color={theme.accent} />
                    <Text style={[styles.edit, { color: theme.accent }]}>Ubah</Text>
                  </TouchableOpacity>
                ) : null}
              </View>

              {t.checklist.length > 0 ? (
                <View style={[styles.checklist, { borderTopColor: theme.border }]}>
                  {t.checklist.map((c) => (
                    <View key={c.id} style={styles.subtask}>
                      <CheckBox
                        checked={c.done}
                        size={20}
                        onPress={() => toggleSubtask(t.id, c.id)}
                      />
                      {/* Pembungkus flex:1 supaya garis coret (StrikeText)
                          hanya sepanjang teks, sementara tombol hapus (X)
                          terdorong ke ujung kanan baris. */}
                      <View style={{ flex: 1 }}>
                        <StrikeText
                          struck={c.done}
                          style={[
                            styles.subtaskLabel,
                            { color: c.done ? theme.muted : theme.text },
                          ]}>
                          {c.label}
                        </StrikeText>
                      </View>
                      {/* Hapus sub-tugas (revisi v2.1.2, permintaan arya):
                          sebelumnya sub-tugas yang sudah dibuat di kartu
                          tugas tidak bisa dihapus — hanya di pop-up tambah
                          tugas yang ada tombol hapusnya. */}
                      <TouchableOpacity
                        onPress={() => deleteSubtask(t.id, c.id)}
                        hitSlop={8}
                        accessibilityLabel={`Hapus sub-tugas ${c.label}`}>
                        <X size={16} color={theme.danger} />
                      </TouchableOpacity>
                    </View>
                  ))}
                  <Text style={[styles.subtaskCount, { color: theme.muted }]}>
                    {doneCount}/{t.checklist.length} sub-tugas selesai
                  </Text>
                </View>
              ) : null}

              <View style={styles.subtaskAdd}>
                <TextInput
                  style={[styles.input, styles.subtaskInput, inputStyle]}
                  placeholder="+ Tambah sub-tugas"
                  placeholderTextColor={theme.muted}
                  value={subtaskDrafts[t.id] ?? ''}
                  onChangeText={(v) => setSubtaskDrafts((s) => ({ ...s, [t.id]: v }))}
                />
                <TouchableOpacity
                  style={styles.subtaskButton}
                  onPress={() => {
                    const label = (subtaskDrafts[t.id] ?? '').trim();
                    if (!label) return;
                    addSubtask(t.id, label);
                    setSubtaskDrafts((s) => ({ ...s, [t.id]: '' }));
                  }}>
                  <Text style={styles.subtaskButtonText}>Tambah</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={styles.deleteButton}
                onPress={() =>
                  Alert.alert(
                    'Hapus tugas ini?',
                    `"${t.title}" akan dihapus permanen.`,
                    [
                      { text: 'Batal', style: 'cancel' },
                      {
                        text: 'Ya, hapus',
                        style: 'destructive',
                        onPress: () => deleteTask(t.id),
                      },
                    ],
                  )
                }>
                <Trash2 size={14} color={theme.danger} />
                <Text style={[styles.deleteText, { color: theme.danger }]}>Hapus tugas</Text>
              </TouchableOpacity>
            </Card>
          );
        })
      )}
      {/* Jarak bawah supaya tugas paling bawah bisa di-scroll sampai
          kelihatan penuh di atas navbar yang mengambang. */}
      <View style={{ height: TAB_BAR_CLEARANCE }} />

      {/* Pop-up tambah tugas */}
      <CenteredModal visible={addOpen} onClose={() => setAddOpen(false)}>
        <Text style={[styles.modalTitle, { color: theme.text }]}>Tambah tugas</Text>
        <TextInput
          style={[styles.input, inputStyle]}
          placeholder="Judul tugas, contoh: Proposal klien"
          placeholderTextColor={theme.muted}
          value={title}
          onChangeText={setTitle}
        />
        <TextInput
          style={[styles.input, inputStyle]}
          placeholder="Proyek (opsional)"
          placeholderTextColor={theme.muted}
          value={project}
          onChangeText={setProject}
        />
        <Text style={[styles.formLabel, { color: theme.muted }]}>Sub-tugas</Text>
        {subtasks.map((s, i) => (
          <View key={`${i}-${s}`} style={styles.subtaskChip}>
            <Text style={[styles.subtaskChipText, { color: theme.text }]}>{s}</Text>
            <TouchableOpacity onPress={() => setSubtasks(subtasks.filter((_, j) => j !== i))}>
              <X size={16} color={theme.danger} />
            </TouchableOpacity>
          </View>
        ))}
        <View style={styles.subtaskAdd}>
          <TextInput
            style={[styles.input, styles.subtaskInput, inputStyle]}
            placeholder="+ Tambah sub-tugas"
            placeholderTextColor={theme.muted}
            value={subtaskInput}
            onChangeText={setSubtaskInput}
            onSubmitEditing={() => {
              const label = subtaskInput.trim();
              if (!label) return;
              setSubtasks([...subtasks, label]);
              setSubtaskInput('');
            }}
          />
          <TouchableOpacity
            style={styles.subtaskButton}
            onPress={() => {
              const label = subtaskInput.trim();
              if (!label) return;
              setSubtasks([...subtasks, label]);
              setSubtaskInput('');
            }}>
            <Text style={styles.subtaskButtonText}>Tambah</Text>
          </TouchableOpacity>
        </View>

        <DateField label="Hari / tanggal deadline" value={deadline} onChange={setDeadline} />
        <TimeField label="Jam deadline" value={time} onChange={setTime} />

        <Text style={[styles.formLabel, { color: theme.muted }]}>Prioritas</Text>
        <View style={styles.chipRow}>
          {PRIORITIES.map((p) => (
            <TouchableOpacity
              key={p}
              style={[styles.miniButton, { backgroundColor: priority === p ? BLUE : theme.chipBg }]}
              onPress={() => setPriority(p)}>
              <Text style={[styles.miniText, { color: priority === p ? '#fff' : theme.text }]}>
                {p === 'tinggi' ? 'Prioritas tinggi' : p === 'sedang' ? 'Sedang' : 'Rendah'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        <Text style={[styles.formLabel, { color: theme.muted }]}>Kategori</Text>
        <View style={styles.chipRow}>
          {CATEGORIES.map((c) => (
            <TouchableOpacity
              key={c}
              style={[styles.miniButton, { backgroundColor: category === c ? BLUE : theme.chipBg }]}
              onPress={() => setCategory(c)}>
              <Text style={[styles.miniText, { color: category === c ? '#fff' : theme.text }]}>{c}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <PrimaryButton label="Simpan tugas" onPress={submitTask} />
      </CenteredModal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 16 },
  searchRow: {
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  searchInput: { flex: 1, paddingVertical: 8 },
  filterRow: { flexDirection: 'row', gap: 8 },
  filterButton: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  filterText: { fontFamily: FONT.bold },
  input: {
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  miniButton: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  miniText: { fontSize: 12, fontFamily: FONT.bold },
  formLabel: { fontFamily: FONT.bold, fontSize: 12, marginBottom: 6 },
  modalTitle: { fontSize: 17, fontFamily: FONT.bold, marginBottom: 12 },
  subtaskChip: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    paddingVertical: 5,
  },
  subtaskChipText: { fontFamily: FONT.regular, fontSize: 13 },
  taskCard: { marginTop: 12, padding: 14 },
  taskRow: { alignItems: 'flex-start', flexDirection: 'row' },
  taskTitle: { fontSize: 15, fontFamily: FONT.bold },
  taskMeta: { fontFamily: FONT.regular, fontSize: 12, marginTop: 2 },
  badgeRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  editButton: { alignItems: 'center', flexDirection: 'row', gap: 3, paddingHorizontal: 4 },
  edit: { fontSize: 13, fontFamily: FONT.bold },
  checklist: { borderTopWidth: 1, marginTop: 12, paddingTop: 8 },
  subtask: { alignItems: 'center', flexDirection: 'row', paddingVertical: 4 },
  subtaskLabel: { fontFamily: FONT.regular, fontSize: 13, marginLeft: 2 },
  subtaskCount: { fontFamily: FONT.regular, fontSize: 11, marginTop: 4 },
  subtaskAdd: { alignItems: 'center', flexDirection: 'row', gap: 8, marginTop: 10 },
  subtaskInput: { flex: 1, marginBottom: 0 },
  subtaskButton: {
    backgroundColor: BLUE,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  subtaskButtonText: { color: '#fff', fontFamily: FONT.bold },
  deleteButton: { alignItems: 'center', flexDirection: 'row', gap: 4, marginTop: 12 },
  deleteText: { fontSize: 12, fontFamily: FONT.bold },
});
