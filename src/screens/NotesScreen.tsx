import React, { useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { NotebookPen, Pencil, Plus, Trash2 } from 'lucide-react-native';
import { useTheme, useZeitplan } from '../lib/store';
import { formatDateShort } from '../lib/dates';
import {
  FONT,
  BLUE,
  Card,
  EmptyState,
  PrimaryButton,
  SectionTitle,
} from '../components/ui';

export default function NotesScreen() {
  const { state, addNote, updateNote, deleteNote } = useZeitplan();
  const { theme } = useTheme();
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

  const inputStyle = {
    backgroundColor: theme.inputBg,
    borderColor: theme.border,
    color: theme.text,
  };

  return (
    <ScrollView style={styles.root} showsVerticalScrollIndicator={false}>
      <SectionTitle title="Catatan" subtitle="Catatan bebas + checklist, per topik / proyek." />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.topicRow}>
        {topics.map((t) => (
          <TouchableOpacity
            key={t}
            style={[
              styles.topicButton,
              {
                backgroundColor: topicFilter === t ? BLUE : theme.card,
                borderColor: topicFilter === t ? BLUE : theme.border,
              },
            ]}
            onPress={() => setTopicFilter(t)}>
            <Text style={[styles.topicText, { color: topicFilter === t ? '#fff' : theme.text }]}>
              {t}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <Card style={styles.form}>
        <TextInput
          style={[styles.input, inputStyle]}
          placeholder="Judul catatan"
          placeholderTextColor={theme.muted}
          value={title}
          onChangeText={setTitle}
        />
        <TextInput
          style={[styles.input, inputStyle]}
          placeholder="Topik (contoh: Belajar, Proyek)"
          placeholderTextColor={theme.muted}
          value={topic}
          onChangeText={setTopic}
        />
        <TextInput
          style={[styles.input, styles.bodyInput, inputStyle]}
          placeholder="Tulis catatanmu di sini..."
          placeholderTextColor={theme.muted}
          value={body}
          onChangeText={setBody}
          multiline
        />
        <PrimaryButton
          label="Simpan catatan"
          icon={<Plus size={18} color="#fff" />}
          onPress={submitNote}
        />
      </Card>

      {notes.length === 0 ? (
        <EmptyState
          icon={<NotebookPen size={40} color={theme.muted} />}
          title="Belum ada catatan"
          subtitle="Tulis catatan pertamamu di atas."
        />
      ) : (
        notes.map((n) => {
          const editing = editingId === n.id;
          return (
            <Card key={n.id} style={styles.noteCard}>
              {editing ? (
                <>
                  <TextInput style={[styles.input, inputStyle]} value={editTitle} onChangeText={setEditTitle} />
                  <TextInput
                    style={[styles.input, styles.bodyInput, inputStyle]}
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
                      <Text style={[styles.noteTitle, { color: theme.text }]}>{n.title}</Text>
                      <Text style={[styles.noteMeta, { color: theme.muted }]}>
                        {n.topic} · {formatDateShort(n.updatedAt)}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={styles.editButton}
                      onPress={() => {
                        setEditingId(n.id);
                        setEditTitle(n.title);
                        setEditBody(n.body);
                      }}>
                      <Pencil size={14} color={BLUE} />
                      <Text style={styles.edit}>Ubah</Text>
                    </TouchableOpacity>
                  </View>
                  <Text style={[styles.noteBody, { color: theme.text }]}>{n.body}</Text>
                  <TouchableOpacity
                    style={styles.deleteButton}
                    onPress={() => deleteNote(n.id)}>
                    <Trash2 size={14} color={theme.danger} />
                    <Text style={[styles.deleteText, { color: theme.danger }]}>Hapus catatan</Text>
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
    borderRadius: 999,
    borderWidth: 1,
    marginRight: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  topicText: { fontFamily: FONT.bold },
  form: { marginTop: 12 },
  input: {
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  bodyInput: { minHeight: 90, textAlignVertical: 'top' },
  noteCard: { marginTop: 12, padding: 14 },
  noteHead: { alignItems: 'flex-start', flexDirection: 'row' },
  noteTitle: { fontSize: 15, fontFamily: FONT.bold },
  noteMeta: { fontFamily: FONT.regular, fontSize: 12, marginTop: 2 },
  noteBody: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 19, marginTop: 8 },
  editButton: { alignItems: 'center', flexDirection: 'row', gap: 3, paddingHorizontal: 4 },
  edit: { color: BLUE, fontSize: 13, fontFamily: FONT.bold },
  deleteButton: { alignItems: 'center', flexDirection: 'row', gap: 4, marginTop: 10 },
  deleteText: { fontSize: 12, fontFamily: FONT.bold },
});
