import React, { useMemo, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Lock, NotebookPen, Plus, RotateCcw, Trash2, Unlock } from 'lucide-react-native';
import { useTheme, useZeitplan } from '../lib/store';
import { hashPattern, verifyPattern } from '../lib/pattern';
import { formatDateShort } from '../lib/dates';
import type { NoteItem } from '../types';
import {
  FONT,
  BLUE,
  Card,
  EmptyState,
  CenteredModal,
  PrimaryButton,
  SectionTitle,
} from '../components/ui';
import PatternLock from '../components/PatternLock';

type EditorState = { note: NoteItem | null };

/**
 * Catatan ala aplikasi Catatan bawaan Android: grid kartu (judul, cuplikan,
 * tanggal, topik), warna mengikuti tema Zeitplan. Catatan bisa dikunci
 * dengan pola; catatan yang dihapus masuk ke Sampah (30 hari).
 */
export default function NotesScreen() {
  const {
    state,
    account,
    addNote,
    updateNote,
    deleteNote,
    restoreNote,
    deleteNoteForever,
    toggleNoteLock,
    setPatternHash,
  } = useZeitplan();
  const { theme } = useTheme();
  const [topicFilter, setTopicFilter] = useState<string>('Semua');
  const [view, setView] = useState<'list' | 'trash'>('list');
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editTopic, setEditTopic] = useState('');
  const [editBody, setEditBody] = useState('');
  const [patternFor, setPatternFor] = useState<{ note: NoteItem; mode: 'create' | 'verify' } | null>(null);
  const [unlockedIds, setUnlockedIds] = useState<Set<string>>(new Set());

  const activeNotes = useMemo(
    () => state.notes.filter((n) => !n.deletedAt),
    [state.notes],
  );
  const trashNotes = useMemo(
    () => state.notes.filter((n) => n.deletedAt),
    [state.notes],
  );

  const topics = useMemo(() => {
    const set = new Set(activeNotes.map((n) => n.topic));
    return ['Semua', ...Array.from(set)];
  }, [activeNotes]);

  const notes = useMemo(
    () =>
      topicFilter === 'Semua'
        ? activeNotes
        : activeNotes.filter((n) => n.topic === topicFilter),
    [activeNotes, topicFilter],
  );

  const openEditor = (note: NoteItem | null) => {
    setEditTitle(note?.title ?? '');
    setEditTopic(note?.topic ?? '');
    setEditBody(note?.body ?? '');
    setEditor({ note });
  };

  const saveEditor = () => {
    if (!editor) return;
    if (editor.note) {
      updateNote(editor.note.id, { title: editTitle, body: editBody, topic: editTopic });
    } else {
      addNote(editTitle, editBody, editTopic);
    }
    setEditor(null);
  };

  const openNote = (note: NoteItem) => {
    if (note.locked && !unlockedIds.has(note.id)) {
      setPatternFor({ note, mode: 'verify' });
      return;
    }
    openEditor(note);
  };

  const onPatternComplete = (dots: number[]) => {
    if (!patternFor) return;
    const { note, mode } = patternFor;
    if (mode === 'verify') {
      if (verifyPattern(dots, account?.patternHash ?? null)) {
        setUnlockedIds((s) => new Set(s).add(note.id));
        setPatternFor(null);
        openEditor(note);
      } else {
        Alert.alert('Pola salah', 'Pola yang dimasukkan tidak cocok. Coba lagi.');
      }
      return;
    }
    // mode create: simpan hash pola, lalu kunci catatan
    setPatternHash(hashPattern(dots));
    toggleNoteLock(note.id, true);
    setPatternFor(null);
    Alert.alert('Catatan dikunci', 'Catatan ini sekarang terkunci dengan polamu.');
  };

  const onLockPress = (note: NoteItem) => {
    if (note.locked) {
      toggleNoteLock(note.id, false);
      return;
    }
    if (!account?.patternHash) {
      setPatternFor({ note, mode: 'create' });
      return;
    }
    toggleNoteLock(note.id, true);
  };

  const inputStyle = {
    backgroundColor: theme.inputBg,
    borderColor: theme.border,
    color: theme.text,
  };

  const noteCard = (n: NoteItem) => {
    const locked = !!n.locked && !unlockedIds.has(n.id);
    return (
      <TouchableOpacity
        key={n.id}
        style={[styles.noteCard, { backgroundColor: theme.card, borderColor: theme.border }]}
        onPress={() => openNote(n)}>
        {locked ? (
          <>
            <Lock size={22} color={theme.muted} />
            <Text style={[styles.noteTitle, { color: theme.text }]}>Catatan terkunci</Text>
            <Text style={[styles.noteSnippet, { color: theme.muted }]}>
              Ketuk dan gambar pola untuk membuka.
            </Text>
            <Text style={[styles.noteMeta, { color: theme.muted }]}>
              {n.topic} · {formatDateShort(n.updatedAt)}
            </Text>
          </>
        ) : (
          <>
            <Text style={[styles.noteTitle, { color: theme.text }]} numberOfLines={2}>
              {n.title}
            </Text>
            <Text style={[styles.noteSnippet, { color: theme.muted }]} numberOfLines={4}>
              {n.body || 'Tidak ada isi.'}
            </Text>
            <View style={styles.noteFoot}>
              <Text style={[styles.noteMeta, { color: theme.muted }]}>
                {n.topic} · {formatDateShort(n.updatedAt)}
              </Text>
              {n.locked ? <Lock size={14} color={BLUE} /> : null}
            </View>
          </>
        )}
      </TouchableOpacity>
    );
  };

  return (
    <ScrollView style={styles.root} showsVerticalScrollIndicator={false}>
      <SectionTitle
        title="Catatan"
        subtitle="Catatan bebas per topik / proyek. Ketuk kartu untuk membuka."
        action={
          <TouchableOpacity
            style={[styles.trashButton, { backgroundColor: theme.card, borderColor: theme.border }]}
            onPress={() => setView(view === 'list' ? 'trash' : 'list')}>
            <Trash2 size={16} color={view === 'trash' ? BLUE : theme.muted} />
            <Text style={[styles.trashButtonText, { color: view === 'trash' ? BLUE : theme.text }]}>
              Sampah{trashNotes.length > 0 ? ` (${trashNotes.length})` : ''}
            </Text>
          </TouchableOpacity>
        }
      />

      {view === 'trash' ? (
        <>
          <Text style={[styles.trashNote, { color: theme.muted }]}>
            Catatan di Sampah terhapus permanen secara otomatis setelah 30 hari.
          </Text>
          {trashNotes.length === 0 ? (
            <EmptyState
              icon={<Trash2 size={40} color={theme.muted} />}
              title="Sampah kosong"
              subtitle="Catatan yang dihapus akan muncul di sini."
            />
          ) : (
            trashNotes.map((n) => (
              <Card key={n.id} style={styles.trashCard}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.noteTitle, { color: theme.text }]}>{n.title}</Text>
                  <Text style={[styles.noteMeta, { color: theme.muted }]}>
                    Dihapus {n.deletedAt ? formatDateShort(n.deletedAt) : ''} · {n.topic}
                  </Text>
                </View>
                <View style={styles.trashActions}>
                  <TouchableOpacity
                    style={[styles.trashAction, { backgroundColor: theme.blueSoft }]}
                    onPress={() => restoreNote(n.id)}>
                    <RotateCcw size={14} color={BLUE} />
                    <Text style={[styles.trashActionText, { color: BLUE }]}>Pulihkan</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.trashAction, { backgroundColor: '#FEE2E2' }]}
                    onPress={() =>
                      Alert.alert('Hapus permanen?', `"${n.title}" akan dihapus selamanya.`, [
                        { text: 'Batal', style: 'cancel' },
                        { text: 'Hapus', style: 'destructive', onPress: () => deleteNoteForever(n.id) },
                      ])
                    }>
                    <Trash2 size={14} color={theme.danger} />
                    <Text style={[styles.trashActionText, { color: theme.danger }]}>Hapus</Text>
                  </TouchableOpacity>
                </View>
              </Card>
            ))
          )}
        </>
      ) : (
        <>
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

          <View style={{ marginTop: 12 }}>
            <PrimaryButton
              label="Catatan baru"
              icon={<Plus size={18} color="#fff" />}
              onPress={() => openEditor(null)}
            />
          </View>

          {notes.length === 0 ? (
            <EmptyState
              icon={<NotebookPen size={40} color={theme.muted} />}
              title="Belum ada catatan"
              subtitle="Tulis catatan pertamamu dengan tombol di atas."
            />
          ) : (
            <View style={styles.grid}>{notes.map(noteCard)}</View>
          )}
        </>
      )}
      <View style={{ height: 24 }} />

      {/* Editor catatan */}
      <CenteredModal visible={editor !== null} onClose={() => setEditor(null)}>
        <Text style={[styles.modalTitle, { color: theme.text }]}>
          {editor?.note ? 'Ubah catatan' : 'Catatan baru'}
        </Text>
        <TextInput
          style={[styles.input, inputStyle]}
          placeholder="Judul catatan"
          placeholderTextColor={theme.muted}
          value={editTitle}
          onChangeText={setEditTitle}
        />
        <TextInput
          style={[styles.input, inputStyle]}
          placeholder="Topik (contoh: Belajar, Proyek)"
          placeholderTextColor={theme.muted}
          value={editTopic}
          onChangeText={setEditTopic}
        />
        <TextInput
          style={[styles.input, styles.bodyInput, inputStyle]}
          placeholder="Tulis catatanmu di sini..."
          placeholderTextColor={theme.muted}
          value={editBody}
          onChangeText={setEditBody}
          multiline
        />
        <PrimaryButton label="Simpan catatan" onPress={saveEditor} />
        {editor?.note ? (
          <View style={styles.editorActions}>
            <TouchableOpacity
              style={[styles.editorAction, { backgroundColor: theme.chipBg }]}
              onPress={() => onLockPress(editor.note!)}>
              {editor.note.locked ? (
                <Unlock size={16} color={BLUE} />
              ) : (
                <Lock size={16} color={BLUE} />
              )}
              <Text style={[styles.editorActionText, { color: theme.text }]}>
                {editor.note.locked ? 'Buka kunci' : 'Kunci dengan pola'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.editorAction, { backgroundColor: '#FEE2E2' }]}
              onPress={() => {
                deleteNote(editor.note!.id);
                setEditor(null);
              }}>
              <Trash2 size={16} color={theme.danger} />
              <Text style={[styles.editorActionText, { color: theme.danger }]}>Hapus</Text>
            </TouchableOpacity>
          </View>
        ) : null}
      </CenteredModal>

      {/* Pola kunci */}
      <CenteredModal visible={patternFor !== null} onClose={() => setPatternFor(null)}>
        {patternFor ? (
          <PatternLock
            mode={patternFor.mode}
            title={patternFor.mode === 'create' ? 'Buat pola kunci' : 'Buka catatan terkunci'}
            onComplete={onPatternComplete}
            onCancel={() => setPatternFor(null)}
          />
        ) : null}
      </CenteredModal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 16 },
  trashButton: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  trashButtonText: { fontSize: 13, fontFamily: FONT.bold },
  trashNote: { fontFamily: FONT.regular, fontSize: 12, lineHeight: 17, marginBottom: 10 },
  trashCard: { alignItems: 'center', flexDirection: 'row', gap: 10, marginTop: 10, padding: 14 },
  trashActions: { flexDirection: 'row', gap: 8 },
  trashAction: {
    alignItems: 'center',
    borderRadius: 10,
    flexDirection: 'row',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  trashActionText: { fontSize: 12, fontFamily: FONT.bold },
  topicRow: { marginBottom: 4 },
  topicButton: {
    borderRadius: 999,
    borderWidth: 1,
    marginRight: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  topicText: { fontFamily: FONT.bold },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 },
  noteCard: {
    borderRadius: 16,
    borderWidth: 1,
    gap: 6,
    minHeight: 120,
    padding: 14,
    width: '48%',
  },
  noteTitle: { fontSize: 15, fontFamily: FONT.bold },
  noteSnippet: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 18 },
  noteFoot: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 'auto' },
  noteMeta: { fontFamily: FONT.regular, fontSize: 11, marginTop: 2 },
  modalTitle: { fontSize: 17, fontFamily: FONT.bold, marginBottom: 12 },
  input: {
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  bodyInput: { minHeight: 140, textAlignVertical: 'top' },
  editorActions: { flexDirection: 'row', gap: 10, marginTop: 12 },
  editorAction: {
    alignItems: 'center',
    borderRadius: 10,
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'center',
    paddingVertical: 11,
  },
  editorActionText: { fontFamily: FONT.bold, fontSize: 13 },
});
