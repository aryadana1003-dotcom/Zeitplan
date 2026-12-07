import React, { useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { ListChecks, Pencil, Plus, Search, Trash2 } from 'lucide-react-native';
import { CATEGORIES, PRIORITIES, useTheme, useZeitplan } from '../lib/store';
import { deadlineLabel } from '../lib/reminders';
import { addDaysKey, formatDateShort, todayKey } from '../lib/dates';
import type { Category, Priority, TaskItem } from '../types';
import {
  FONT,
  BLUE,
  Card,
  CategoryChip,
  CheckBox,
  EmptyState,
  PrimaryButton,
  PriorityBadge,
  SectionTitle,
} from '../components/ui';

type Filter = 'semua' | 'belum' | 'selesai';

export default function TasksScreen() {
  const { state, toggleTask, addTask, updateTask, deleteTask, toggleSubtask, addSubtask } =
    useZeitplan();
  const { theme } = useTheme();
  const [filter, setFilter] = useState<Filter>('semua');
  const [query, setQuery] = useState('');
  const [title, setTitle] = useState('');
  const [project, setProject] = useState('');
  const [priority, setPriority] = useState<Priority>('sedang');
  const [category, setCategory] = useState<Category>('Kerja');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDeadline, setEditDeadline] = useState('');
  const [subtaskDrafts, setSubtaskDrafts] = useState<Record<string, string>>({});

  const tasks = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = [...state.tasks]
      .sort((a, b) =>
        a.deadline + a.time < b.deadline + b.time ? -1 : 1,
      )
      .filter((t) =>
        q === '' ||
        t.title.toLowerCase().includes(q) ||
        t.project.toLowerCase().includes(q),
      );
    if (filter === 'belum') return list.filter((t) => !t.done);
    if (filter === 'selesai') return list.filter((t) => t.done);
    return list;
  }, [state.tasks, filter, query]);

  const submitTask = () => {
    if (!title.trim()) return;
    addTask({
      title: title.trim(),
      project: project.trim() || 'Umum',
      category,
      deadline: addDaysKey(todayKey(), 1),
      time: '19:00',
      priority,
      checklist: [],
    });
    setTitle('');
    setProject('');
  };

  const startEdit = (t: TaskItem) => {
    setEditingId(t.id);
    setEditTitle(t.title);
    setEditDeadline(t.deadline);
  };

  const saveEdit = (id: string) => {
    updateTask(id, { title: editTitle.trim() || undefined, deadline: editDeadline || undefined });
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

      <Card style={styles.form}>
        <TextInput
          style={[styles.input, inputStyle]}
          placeholder="Tugas baru, contoh: Proposal klien"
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
        <PrimaryButton
          label="Tambah tugas (deadline besok, 19:00)"
          icon={<Plus size={18} color="#fff" />}
          onPress={submitTask}
        />
      </Card>

      {tasks.length === 0 ? (
        <EmptyState
          icon={<ListChecks size={40} color={theme.muted} />}
          title="Tidak ada tugas"
          subtitle="Semua beres — atau tambah tugas baru di atas."
        />
      ) : (
        tasks.map((t) => {
          const doneCount = t.checklist.filter((c) => c.done).length;
          const editing = editingId === t.id;
          return (
            <Card key={t.id} style={styles.taskCard}>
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
                      <TextInput
                        style={[styles.input, inputStyle]}
                        value={editDeadline}
                        onChangeText={setEditDeadline}
                        placeholder="Deadline YYYY-MM-DD"
                        placeholderTextColor={theme.muted}
                      />
                      <PrimaryButton label="Simpan perubahan" onPress={() => saveEdit(t.id)} />
                    </>
                  ) : (
                    <>
                      <Text
                        style={[
                          styles.taskTitle,
                          { color: t.done ? theme.muted : theme.text },
                          t.done ? styles.taskDone : undefined,
                        ]}>
                        {t.title}
                      </Text>
                      <Text style={[styles.taskMeta, { color: theme.muted }]}>
                        {t.project} · {formatDateShort(t.deadline)} {t.time} · {deadlineLabel(t)}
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
                    <Pencil size={16} color={BLUE} />
                    <Text style={styles.edit}>Ubah</Text>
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
                      <Text
                        style={[
                          styles.subtaskLabel,
                          { color: c.done ? theme.muted : theme.text },
                          c.done ? styles.taskDone : undefined,
                        ]}>
                        {c.label}
                      </Text>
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
                onPress={() => deleteTask(t.id)}>
                <Trash2 size={14} color={theme.danger} />
                <Text style={[styles.deleteText, { color: theme.danger }]}>Hapus tugas</Text>
              </TouchableOpacity>
            </Card>
          );
        })
      )}
      <View style={{ height: 24 }} />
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
  form: { marginTop: 14 },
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
  taskCard: { marginTop: 12, padding: 14 },
  taskRow: { alignItems: 'flex-start', flexDirection: 'row' },
  taskTitle: { fontSize: 15, fontFamily: FONT.bold },
  taskDone: { textDecorationLine: 'line-through' },
  taskMeta: { fontFamily: FONT.regular, fontSize: 12, marginTop: 2 },
  badgeRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  editButton: { alignItems: 'center', flexDirection: 'row', gap: 3, paddingHorizontal: 4 },
  edit: { color: BLUE, fontSize: 13, fontFamily: FONT.bold },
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
