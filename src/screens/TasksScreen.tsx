import React, { useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { CATEGORIES, PRIORITIES, useZeitplan } from '../lib/store';
import { deadlineLabel } from '../lib/reminders';
import { addDaysKey, formatDateShort, todayKey } from '../lib/dates';
import type { Category, Priority, TaskItem } from '../types';
import {
  BLUE,
  Card,
  CategoryChip,
  EmptyState,
  MUTED,
  NAVY,
  PrimaryButton,
  PriorityBadge,
  SectionTitle,
} from '../components/ui';

type Filter = 'semua' | 'belum' | 'selesai';

export default function TasksScreen() {
  const { state, toggleTask, addTask, updateTask, deleteTask, toggleSubtask, addSubtask } =
    useZeitplan();
  const [filter, setFilter] = useState<Filter>('semua');
  const [title, setTitle] = useState('');
  const [project, setProject] = useState('');
  const [priority, setPriority] = useState<Priority>('sedang');
  const [category, setCategory] = useState<Category>('Kerja');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDeadline, setEditDeadline] = useState('');
  const [subtaskDrafts, setSubtaskDrafts] = useState<Record<string, string>>({});

  const tasks = useMemo(() => {
    const list = [...state.tasks].sort((a, b) =>
      a.deadline + a.time < b.deadline + b.time ? -1 : 1,
    );
    if (filter === 'belum') return list.filter((t) => !t.done);
    if (filter === 'selesai') return list.filter((t) => t.done);
    return list;
  }, [state.tasks, filter]);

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

  return (
    <ScrollView style={styles.root} showsVerticalScrollIndicator={false}>
      <SectionTitle title="Tugas & proyek" subtitle="Deadline, prioritas, dan sub-checklist." />
      <View style={styles.filterRow}>
        {(['semua', 'belum', 'selesai'] as Filter[]).map((f) => (
          <TouchableOpacity
            key={f}
            style={[styles.filterButton, filter === f ? styles.filterActive : undefined]}
            onPress={() => setFilter(f)}>
            <Text style={[styles.filterText, filter === f ? styles.filterTextActive : undefined]}>
              {f === 'semua' ? 'Semua' : f === 'belum' ? 'Belum selesai' : 'Selesai'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <Card style={styles.form}>
        <TextInput
          style={styles.input}
          placeholder="Tugas baru, contoh: Proposal klien"
          value={title}
          onChangeText={setTitle}
        />
        <TextInput
          style={styles.input}
          placeholder="Proyek (opsional)"
          value={project}
          onChangeText={setProject}
        />
        <View style={styles.chipRow}>
          {PRIORITIES.map((p) => (
            <TouchableOpacity
              key={p}
              style={[styles.miniButton, priority === p ? { backgroundColor: BLUE } : undefined]}
              onPress={() => setPriority(p)}>
              <Text style={[styles.miniText, priority === p ? { color: '#fff' } : undefined]}>
                {p === 'tinggi' ? 'Prioritas tinggi' : p === 'sedang' ? 'Sedang' : 'Rendah'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        <View style={styles.chipRow}>
          {CATEGORIES.map((c) => (
            <TouchableOpacity
              key={c}
              style={[styles.miniButton, category === c ? { backgroundColor: NAVY } : undefined]}
              onPress={() => setCategory(c)}>
              <Text style={[styles.miniText, category === c ? { color: '#fff' } : undefined]}>{c}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <PrimaryButton label="+ Tambah tugas (deadline besok, 19:00)" onPress={submitTask} />
      </Card>

      {tasks.length === 0 ? (
        <EmptyState emoji="✅" title="Tidak ada tugas" subtitle="Semua beres — atau tambah tugas baru di atas." />
      ) : (
        tasks.map((t) => {
          const doneCount = t.checklist.filter((c) => c.done).length;
          const editing = editingId === t.id;
          return (
            <Card key={t.id} style={styles.taskCard}>
              <View style={styles.taskRow}>
                <TouchableOpacity onPress={() => toggleTask(t.id)}>
                  <Text style={styles.checkbox}>{t.done ? '✅' : '⬜'}</Text>
                </TouchableOpacity>
                <View style={{ flex: 1 }}>
                  {editing ? (
                    <>
                      <TextInput
                        style={styles.input}
                        value={editTitle}
                        onChangeText={setEditTitle}
                      />
                      <TextInput
                        style={styles.input}
                        value={editDeadline}
                        onChangeText={setEditDeadline}
                        placeholder="Deadline YYYY-MM-DD"
                      />
                      <PrimaryButton label="Simpan perubahan" onPress={() => saveEdit(t.id)} />
                    </>
                  ) : (
                    <>
                      <Text style={[styles.taskTitle, t.done ? styles.taskDone : undefined]}>
                        {t.title}
                      </Text>
                      <Text style={styles.taskMeta}>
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
                  <TouchableOpacity onPress={() => startEdit(t)}>
                    <Text style={styles.edit}>Ubah</Text>
                  </TouchableOpacity>
                ) : null}
              </View>

              {t.checklist.length > 0 ? (
                <View style={styles.checklist}>
                  {t.checklist.map((c) => (
                    <TouchableOpacity
                      key={c.id}
                      style={styles.subtask}
                      onPress={() => toggleSubtask(t.id, c.id)}>
                      <Text style={styles.subtaskCheck}>{c.done ? '☑️' : '⬜'}</Text>
                      <Text style={[styles.subtaskLabel, c.done ? styles.taskDone : undefined]}>
                        {c.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                  <Text style={styles.subtaskCount}>
                    {doneCount}/{t.checklist.length} sub-tugas selesai
                  </Text>
                </View>
              ) : null}

              <View style={styles.subtaskAdd}>
                <TextInput
                  style={[styles.input, styles.subtaskInput]}
                  placeholder="+ Tambah sub-tugas"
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

              <TouchableOpacity onPress={() => deleteTask(t.id)}>
                <Text style={styles.deleteText}>Hapus tugas</Text>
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
  filterRow: { flexDirection: 'row', gap: 8 },
  filterButton: {
    backgroundColor: '#fff',
    borderColor: '#E2E8F0',
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  filterActive: { backgroundColor: BLUE, borderColor: BLUE },
  filterText: { color: NAVY, fontWeight: '700' },
  filterTextActive: { color: '#fff' },
  form: { marginTop: 14 },
  input: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  miniButton: {
    backgroundColor: '#F1F5F9',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  miniText: { color: NAVY, fontSize: 12, fontWeight: '700' },
  taskCard: { marginTop: 12, padding: 14 },
  taskRow: { alignItems: 'flex-start', flexDirection: 'row' },
  checkbox: { fontSize: 22, marginRight: 10, marginTop: 2 },
  taskTitle: { color: NAVY, fontSize: 15, fontWeight: '700' },
  taskDone: { color: MUTED, textDecorationLine: 'line-through' },
  taskMeta: { color: MUTED, fontSize: 12, marginTop: 2 },
  badgeRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  edit: { color: BLUE, fontSize: 13, fontWeight: '700', paddingHorizontal: 4 },
  checklist: { borderTopColor: '#F1F5F9', borderTopWidth: 1, marginTop: 12, paddingTop: 8 },
  subtask: { alignItems: 'center', flexDirection: 'row', paddingVertical: 4 },
  subtaskCheck: { fontSize: 16, marginRight: 8 },
  subtaskLabel: { color: NAVY, fontSize: 13 },
  subtaskCount: { color: MUTED, fontSize: 11, marginTop: 4 },
  subtaskAdd: { alignItems: 'center', flexDirection: 'row', gap: 8, marginTop: 10 },
  subtaskInput: { flex: 1, marginBottom: 0 },
  subtaskButton: {
    backgroundColor: BLUE,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  subtaskButtonText: { color: '#fff', fontWeight: '700' },
  deleteText: { color: '#EF4444', fontSize: 12, fontWeight: '700', marginTop: 12 },
});
