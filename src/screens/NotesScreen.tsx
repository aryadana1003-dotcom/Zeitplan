import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Lock, NotebookPen, Plus, RotateCcw, Trash2 } from 'lucide-react-native';
import { useTheme, useZeitplan } from '../lib/store';
import { verifyPattern } from '../lib/pattern';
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
  TAB_BAR_CLEARANCE,
} from '../components/ui';
import PatternLock from '../components/PatternLock';

/** Thumbnail foto pertama catatan — foto yang sudah dihapus dari
 *  galeri disembunyikan saja (tidak crash). */
function NotePhotoThumb({ uri }: { uri: string }) {
  const [broken, setBroken] = useState(false);
  if (broken) return null;
  return (
    <Image
      source={{ uri }}
      style={styles.notePhoto}
      onError={() => setBroken(true)}
    />
  );
}

/**
 * Catatan ala aplikasi Catatan bawaan Android: grid kartu (judul, cuplikan,
 * tanggal, topik), warna mengikuti tema Zeitplan. Catatan bisa dikunci
 * dengan pola; catatan yang dihapus masuk ke Sampah (30 hari).
 *
 * Sejak revisi 2026-12-08, mengetik catatan TIDAK LAGI di pop-up —
 * tombol "Catatan baru" dan kartu catatan membuka HALAMAN EDITOR
 * SENDIRI (NoteEditorScreen, layar penuh) supaya area mengetik lebih
 * luas, lengkap dengan lampiran foto.
 */
export default function NotesScreen({
  onOpenEditor,
}: {
  onOpenEditor: (note: NoteItem | null) => void;
}) {
  const {
    state,
    account,
    restoreNote,
    deleteNoteForever,
  } = useZeitplan();
  const { theme } = useTheme();
  const [topicFilter, setTopicFilter] = useState<string>('Semua');
  const [view, setView] = useState<'list' | 'trash'>('list');
  const [patternFor, setPatternFor] = useState<{ note: NoteItem } | null>(null);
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

  // Bila topik yang sedang difilter sudah tidak ada lagi (semua catatan
  // topik itu dihapus/diubah topiknya), kembalikan ke 'Semua' — kalau
  // tidak, daftar tampil kosong padahal catatan lain masih ada, dan
  // chip topik itu sudah tidak tampil untuk dipilih (bug 2026-12-08).
  useEffect(() => {
    if (topicFilter !== 'Semua' && !topics.includes(topicFilter)) {
      setTopicFilter('Semua');
    }
  }, [topics, topicFilter]);

  const notes = useMemo(
    () =>
      topicFilter === 'Semua'
        ? activeNotes
        : activeNotes.filter((n) => n.topic === topicFilter),
    [activeNotes, topicFilter],
  );

  const openNote = (note: NoteItem) => {
    if (note.locked && !unlockedIds.has(note.id)) {
      setPatternFor({ note });
      return;
    }
    onOpenEditor(note);
  };

  const onPatternComplete = (dots: number[]) => {
    if (!patternFor) return;
    if (verifyPattern(dots, account?.patternHash ?? null)) {
      setUnlockedIds((s) => new Set(s).add(patternFor.note.id));
      const note = patternFor.note;
      setPatternFor(null);
      onOpenEditor(note);
    } else {
      Alert.alert('Pola salah', 'Pola yang dimasukkan tidak cocok. Coba lagi.');
    }
  };

  const noteCard = (n: NoteItem) => {
    const locked = !!n.locked && !unlockedIds.has(n.id);
    const firstPhoto = n.photos?.[0];
    const photoCount = n.photos?.length ?? 0;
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
            {firstPhoto ? <NotePhotoThumb uri={firstPhoto} /> : null}
            <Text style={[styles.noteTitle, { color: theme.text }]} numberOfLines={2}>
              {n.title}
            </Text>
            <Text style={[styles.noteSnippet, { color: theme.muted }]} numberOfLines={4}>
              {n.body || 'Tidak ada isi.'}
            </Text>
            <View style={styles.noteFoot}>
              <Text style={[styles.noteMeta, { color: theme.muted }]}>
                {n.topic} · {formatDateShort(n.updatedAt)}
                {photoCount > 1 ? ` · ${photoCount} foto` : ''}
              </Text>
              {n.locked ? <Lock size={14} color={theme.accent} /> : null}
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
                    style={[styles.trashAction, { backgroundColor: '#DBEAFE' }]}
                    onPress={() => restoreNote(n.id)}>
                    <RotateCcw size={14} color="#1D4ED8" />
                    <Text style={[styles.trashActionText, { color: '#1D4ED8' }]}>Pulihkan</Text>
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
              onPress={() => onOpenEditor(null)}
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
      {/* Jarak bawah supaya kartu paling bawah bisa di-scroll sampai
          kelihatan penuh di atas navbar yang mengambang. */}
      <View style={{ height: TAB_BAR_CLEARANCE }} />

      {/* Pola kunci */}
      <CenteredModal visible={patternFor !== null} onClose={() => setPatternFor(null)}>
        {patternFor ? (
          <PatternLock
            mode="verify"
            title="Buka catatan terkunci"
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
  notePhoto: { borderRadius: 10, height: 90, width: '100%' },
  noteTitle: { fontSize: 15, fontFamily: FONT.bold },
  noteSnippet: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 18 },
  noteFoot: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 'auto' },
  noteMeta: { fontFamily: FONT.regular, fontSize: 11, marginTop: 2 },
});
