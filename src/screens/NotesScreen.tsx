import React, { useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useZeitplan } from '../lib/store';
import { formatDateShort } from '../lib/dates';
import {
  BLUE,
  Card,
  EmptyState,
  MUTED,
  NAVY,
  PrimaryButton,
  SectionTitle,
} from '../components/ui';

export default function NotesScreen() {
  const { state, addNote, updateNote, deleteNote } = useZeitplan();
  const [topicFilter, setTopicFilter] = useState<string>('Semua');
  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState('');
  const [body, setBody] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editBody, setEditBody] = useState('');

  const topics = useMemo(() => {
    const set = new Set(state.notes.map((n) => n.topic));
    return ['Semua', ...Array.from(set)];
  }, [state.notes]);

  const notes = useMemo(
    () =>
      topicFilter === 'Semua'
        ? state.notes
        : state.notes.filter((n) => n.topic === topicFilter),
    [state.notes, topicFilter],
  );

  const submitNote = () => {
    if (!title.trim() && !body.trim()) return;
    addNote(title, body, topic);
    setTitle('');
    setTopic('');
    setBody('');
  };

  return (
    <ScrollView style={styles.root} showsVerticalScrollIndicator={false}>
      <SectionTitle title="Catatan" subtitle="Catatan bebas + checklist, per topik / proyek." />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.topicRow}>
        {topics.map((t) => (
          <TouchableOpacity
            key={t}
            style={[styles.topicButton, topicFilter === t ? styles.topicActive : undefined]}
            onPress={() => setTopicFilter(t)}>
            <Text style={[styles.topicText, topicFilter === t ? styles.topicTextActive : undefined]}>
              {t}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <Card style={styles.form}>
        <TextInput
          style={styles.input}
          placeholder="Judul catatan"
          value={title}
          onChangeText={setTitle}
        />
        <TextInput
          style={styles.input}
          placeholder="Topik (contoh: Belajar, Proyek)"
          value={topic}
          onChangeText={setTopic}
        />
        <TextInput
          style={[styles.input, styles.bodyInput]}
          placeholder="Tulis catatanmu di sini..."
          value={body}
          onChangeText={setBody}
          multiline
        />
        <PrimaryButton label="+ Simpan catatan" onPress={submitNote} />
      </Card>

      {notes.length === 0 ? (
        <EmptyState emoji="📝" title="Belum ada catatan" subtitle="Tulis catatan pertamamu di atas." />
      ) : (
        notes.map((n) => {
          const editing = editingId === n.id;
          return (
            <Card key={n.id} style={styles.noteCard}>
              {editing ? (
                <>
                  <TextInput style={styles.input} value={editTitle} onChangeText={setEditTitle} />
                  <TextInput
                    style={[styles.input, styles.bodyInput]}
                    value={editBody}
                    onChangeText={setEditBody}
                    multiline
                  />
                  <PrimaryButton
                    label="Simpan perubahan"
                    onPress={() => {
                      updateNote(n.id, { title: editTitle, body: editBody });
                      setEditingId(null);
                    }}
                  />
                </>
              ) : (
                <>
                  <View style={styles.noteHead}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.noteTitle}>{n.title}</Text>
                      <Text style={styles.noteMeta}>
                        {n.topic} · {formatDateShort(n.updatedAt)}
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => {
                        setEditingId(n.id);
                        setEditTitle(n.title);
                        setEditBody(n.body);
                      }}>
                      <Text style={styles.edit}>Ubah</Text>
                    </TouchableOpacity>
                  </View>
                  <Text style={styles.noteBody}>{n.body}</Text>
                  <TouchableOpacity onPress={() => deleteNote(n.id)}>
                    <Text style={styles.deleteText}>Hapus catatan</Text>
                  </TouchableOpacity>
                </>
              )}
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
  topicRow: { marginBottom: 4 },
  topicButton: {
    backgroundColor: '#fff',
    borderColor: '#E2E8F0',
    borderRadius: 999,
    borderWidth: 1,
    marginRight: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  topicActive: { backgroundColor: BLUE, borderColor: BLUE },
  topicText: { color: NAVY, fontWeight: '700' },
  topicTextActive: { color: '#fff' },
  form: { marginTop: 12 },
  input: {
    backgroundColor: '#F8FAFC',
    borderColor: '#E2E8F0',
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  bodyInput: { minHeight: 90, textAlignVertical: 'top' },
  noteCard: { marginTop: 12, padding: 14 },
  noteHead: { alignItems: 'flex-start', flexDirection: 'row' },
  noteTitle: { color: NAVY, fontSize: 15, fontWeight: '700' },
  noteMeta: { color: MUTED, fontSize: 12, marginTop: 2 },
  noteBody: { color: NAVY, fontSize: 13, lineHeight: 19, marginTop: 8 },
  edit: { color: BLUE, fontSize: 13, fontWeight: '700', paddingHorizontal: 4 },
  deleteText: { color: '#EF4444', fontSize: 12, fontWeight: '700', marginTop: 10 },
});
