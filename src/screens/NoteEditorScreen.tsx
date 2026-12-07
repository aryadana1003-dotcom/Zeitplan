import React, { useState } from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ImagePlus, Lock, Trash2, Unlock, X } from 'lucide-react-native';
import { useTheme, useZeitplan } from '../lib/store';
import { hashPattern } from '../lib/pattern';
import { CenteredModal, FONT, PrimaryButton, SubPageHeader } from '../components/ui';
import PatternLock from '../components/PatternLock';
import type { NoteItem } from '../types';

/**
 * Halaman editor catatan SENDIRI (layar penuh, bukan pop-up) — supaya
 * area mengetik lebih luas (permintaan arya 2026-12-08). Dibuka dari
 * layar Catatan untuk catatan baru maupun mengubah catatan lama.
 * Mendukung lampiran foto dari galeri (disimpan sebagai URI di
 * `note.photos`); foto yang sudah dihapus dari galeri tidak membuat
 * aplikasi crash — thumbnail-nya disembunyikan saja.
 */
export default function NoteEditorScreen({
  note,
  onBack,
}: {
  note: NoteItem | null;
  onBack: () => void;
}) {
  const { account, addNote, updateNote, deleteNote, toggleNoteLock, setPatternHash } =
    useZeitplan();
  const { theme } = useTheme();
  const [title, setTitle] = useState(note?.title ?? '');
  const [topic, setTopic] = useState(note?.topic ?? '');
  const [body, setBody] = useState(note?.body ?? '');
  const [photos, setPhotos] = useState<string[]>(note?.photos ?? []);
  const [brokenPhotos, setBrokenPhotos] = useState<Set<string>>(new Set());
  const [patternOpen, setPatternOpen] = useState(false);

  const inputStyle = {
    backgroundColor: theme.inputBg,
    borderColor: theme.border,
    color: theme.text,
  };

  const pickPhotos = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (perm.status !== 'granted') {
      Alert.alert(
        'Izin galeri dibutuhkan',
        'Izinkan Zeitplan mengakses galeri supaya foto bisa ditambahkan ke catatan.',
      );
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
      allowsMultipleSelection: true,
    });
    if (result.canceled) return;
    const uris = result.assets.map((a) => a.uri).filter((u) => !photos.includes(u));
    if (uris.length > 0) setPhotos((prev) => [...prev, ...uris]);
  };

  const save = () => {
    if (note) {
      updateNote(note.id, {
        title,
        body,
        topic,
        photos: photos.length > 0 ? photos : undefined,
      });
    } else {
      addNote(title, body, topic, photos);
    }
    onBack();
  };

  const onLockPress = () => {
    if (!note) return;
    if (note.locked) {
      toggleNoteLock(note.id, false);
      return;
    }
    if (!account?.patternHash) {
      setPatternOpen(true);
      return;
    }
    toggleNoteLock(note.id, true);
  };

  const onPatternComplete = (dots: number[]) => {
    if (!note) return;
    setPatternHash(hashPattern(dots));
    toggleNoteLock(note.id, true);
    setPatternOpen(false);
    Alert.alert('Catatan dikunci', 'Catatan ini sekarang terkunci dengan polamu.');
  };

  const confirmDelete = () => {
    if (!note) return;
    Alert.alert('Hapus catatan?', `"${note.title || 'Catatan ini'}" akan dipindah ke Sampah.`, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: () => {
          deleteNote(note.id);
          onBack();
        },
      },
    ]);
  };

  return (
    <View style={styles.root}>
      <SubPageHeader title={note ? 'Ubah catatan' : 'Catatan baru'} onBack={onBack} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}>
        <ScrollView
          style={styles.scroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled">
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

          {/* Foto lampiran */}
          <Text style={[styles.formLabel, { color: theme.muted }]}>Foto</Text>
          <View style={styles.photoRow}>
            {photos
              .filter((uri) => !brokenPhotos.has(uri))
              .map((uri) => (
                <View key={uri} style={styles.photoWrap}>
                  <Image
                    source={{ uri }}
                    style={styles.photo}
                    onError={() => setBrokenPhotos((s) => new Set(s).add(uri))}
                  />
                  <TouchableOpacity
                    style={[styles.photoRemove, { backgroundColor: theme.danger }]}
                    onPress={() => setPhotos((prev) => prev.filter((p) => p !== uri))}
                    accessibilityLabel="Hapus foto">
                    <X size={14} color="#fff" />
                  </TouchableOpacity>
                </View>
              ))}
            <TouchableOpacity
              style={[styles.addPhoto, { backgroundColor: theme.inputBg, borderColor: theme.border }]}
              onPress={pickPhotos}
              accessibilityLabel="Tambah foto">
              <ImagePlus size={22} color={theme.accent} />
              <Text style={[styles.addPhotoText, { color: theme.accent }]}>Tambah foto</Text>
            </TouchableOpacity>
          </View>

          <View style={{ marginTop: 16 }}>
            <PrimaryButton label="Simpan catatan" onPress={save} />
          </View>

          {note ? (
            <View style={styles.editorActions}>
              <TouchableOpacity
                style={[styles.editorAction, { backgroundColor: theme.chipBg }]}
                onPress={onLockPress}>
                {note.locked ? (
                  <Unlock size={16} color={theme.accent} />
                ) : (
                  <Lock size={16} color={theme.accent} />
                )}
                <Text style={[styles.editorActionText, { color: theme.text }]}>
                  {note.locked ? 'Buka kunci' : 'Kunci dengan pola'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.editorAction, { backgroundColor: '#FEE2E2' }]}
                onPress={confirmDelete}>
                <Trash2 size={16} color={theme.danger} />
                <Text style={[styles.editorActionText, { color: theme.danger }]}>Hapus</Text>
              </TouchableOpacity>
            </View>
          ) : null}
          <View style={{ height: 24 }} />
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Buat pola kunci (bila akun belum punya pola) */}
      <CenteredModal visible={patternOpen} onClose={() => setPatternOpen(false)}>
        <PatternLock
          mode="create"
          title="Buat pola kunci"
          onComplete={onPatternComplete}
          onCancel={() => setPatternOpen(false)}
        />
      </CenteredModal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flex: 1, paddingHorizontal: 16 },
  input: {
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  bodyInput: { minHeight: 320, textAlignVertical: 'top' },
  formLabel: { fontFamily: FONT.bold, fontSize: 12, marginBottom: 6 },
  photoRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  photoWrap: { position: 'relative' },
  photo: { borderRadius: 12, height: 96, width: 96 },
  photoRemove: {
    alignItems: 'center',
    borderRadius: 999,
    height: 22,
    justifyContent: 'center',
    position: 'absolute',
    right: -6,
    top: -6,
    width: 22,
  },
  addPhoto: {
    alignItems: 'center',
    borderRadius: 12,
    borderStyle: 'dashed',
    borderWidth: 1,
    gap: 4,
    height: 96,
    justifyContent: 'center',
    width: 96,
  },
  addPhotoText: { fontSize: 11, fontFamily: FONT.bold },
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
