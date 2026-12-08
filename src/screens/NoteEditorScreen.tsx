import React, { useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  PanResponder,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Check, ImagePlus, Lock, Trash2, Unlock, X } from 'lucide-react-native';
import { useTheme, useZeitplan } from '../lib/store';
import { hashPattern } from '../lib/pattern';
import { BLUE, CenteredModal, FONT, SubPageHeader } from '../components/ui';
import PatternLock from '../components/PatternLock';
import type { NoteBlock, NoteItem } from '../types';
import { blocksToBody, blocksToPhotos, noteBlockId, noteBlocks } from '../types';

/**
 * Halaman editor catatan SENDIRI (layar penuh, bukan pop-up) — supaya
 * area mengetik lebih luas (permintaan arya 2026-12-08).
 *
 * Revisi 2026-12-08 — editor BERBASIS BLOK: isi catatan adalah urutan
 * blok teks dan blok gambar yang menyatu dalam satu ScrollView. Gambar
 * bisa DITAHAN (long-press ~260ms) lalu DIGESER vertikal; saat
 * dilepaskan, blok gambar pindah ke posisi blok/baris tempat ia
 * dilepaskan (ada garis penanda posisi lepas). Urutan blok disimpan ke
 * store saat tombol Simpan ditekan — beserta `body` (gabungan teks)
 * dan `photos` (daftar URI gambar) yang diturunkan dari blok, supaya
 * pencarian & cuplikan di layar Catatan tetap jalan.
 *
 * Revisi 2026-12-08 (rombakan layar Catatan, ala Catatan Android):
 * editor FULL-BLEED — tidak ada lagi kartu/bingkai untuk isi catatan;
 * judul, topik dan teks diketik langsung di halaman, dan gambar tampil
 * LEBAR PENUH layar (tanpa radius, tanpa kartu). Tombol Simpan, Kunci
 * dan Hapus kini tombol IKON saja (bukan tombol besar berlabel).
 * Kunci memakai pola TUNGGAL untuk semua catatan terkunci
 * (`state.lockPatternHash`).
 *
 * Catatan lama (tanpa `blocks`) dimigrasikan otomatis saat dibuka:
 * `body` jadi satu blok teks, foto-foto lama jadi blok gambar di akhir.
 */
export default function NoteEditorScreen({
  note,
  onBack,
}: {
  note: NoteItem | null;
  onBack: () => void;
}) {
  const {
    state,
    account,
    addNote,
    updateNote,
    deleteNote,
    toggleNoteLock,
    setPatternHash,
    setLockPatternHash,
  } = useZeitplan();
  const { theme } = useTheme();
  const [title, setTitle] = useState(note?.title ?? '');
  const [topic, setTopic] = useState(note?.topic ?? '');
  const [blocks, setBlocks] = useState<NoteBlock[]>(() =>
    ensureTrailingTextBlock(note ? noteBlocks(note) : [{ id: noteBlockId(), type: 'text', text: '' }]),
  );
  const [brokenPhotos, setBrokenPhotos] = useState<Set<string>>(new Set());
  const [patternOpen, setPatternOpen] = useState(false);

  // Pola kunci TUNGGAL: hash di state, dengan `account.patternHash`
  // sebagai cadangan selama masa migrasi (lihat store.tsx).
  const lockHash = state.lockPatternHash ?? account?.patternHash ?? null;

  // --- Drag & drop gambar ---
  // Blok gambar diaktifkan dengan long-press; PanResponder di tiap
  // bungkus gambar hanya mengambil alih sentuhan SETELAH drag aktif
  // (onMoveShouldSetPanResponder membaca ref) — jadi sapuan biasa di
  // atas gambar tetap men-scroll seperti biasa.
  const [scrollEnabled, setScrollEnabled] = useState(true);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const draggingIdRef = useRef<string | null>(null);
  const dragStartYRef = useRef(0);
  const dragDy = useRef(new Animated.Value(0)).current;
  const blocksRef = useRef(blocks);
  blocksRef.current = blocks;
  const dropIndexRef = useRef<number | null>(null);
  // Posisi tiap blok (y + tinggi, relatif terhadap wadah blok) —
  // dipakai menghitung posisi lepas saat drag.
  const layoutsRef = useRef(new Map<string, { y: number; height: number }>());

  const setActiveBlock = (id: string) => {
    activeBlockRef.current = id;
  };
  const activeBlockRef = useRef<string | null>(null);

  const updateTextBlock = (id: string, text: string) => {
    setBlocks((prev) => prev.map((b) => (b.id === id && b.type === 'text' ? { ...b, text } : b)));
  };

  const removeBlock = (id: string) => {
    setBlocks((prev) => ensureTrailingTextBlock(prev.filter((b) => b.id !== id)));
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
    const existing = new Set(blocksToPhotos(blocks));
    const newBlocks: NoteBlock[] = result.assets
      .map((a) => a.uri)
      .filter((u) => !existing.has(u))
      .map((uri) => ({ id: noteBlockId(), type: 'image' as const, uri }));
    if (newBlocks.length === 0) return;
    setBlocks((prev) => {
      // Sisipkan gambar SETELAH blok teks yang terakhir disentuh
      // (atau di akhir bila belum ada), lalu pastikan selalu ada blok
      // teks kosong di bawah gambar terakhir untuk mengetik.
      const anchor = prev.findIndex((b) => b.id === activeBlockRef.current);
      const at = anchor >= 0 ? anchor + 1 : prev.length;
      const next = [...prev];
      next.splice(at, 0, ...newBlocks);
      return ensureTrailingTextBlock(next);
    });
  };

  /** Akhiri drag tanpa memindah (dipakai bila dilepas tanpa geser). */
  const cancelDrag = () => {
    if (draggingIdRef.current === null) return;
    draggingIdRef.current = null;
    dropIndexRef.current = null;
    setDraggingId(null);
    setDropIndex(null);
    setScrollEnabled(true);
    dragDy.setValue(0);
  };

  const startDrag = (block: Extract<NoteBlock, { type: 'image' }>) => {
    const layout = layoutsRef.current.get(block.id);
    if (!layout) return;
    Keyboard.dismiss();
    draggingIdRef.current = block.id;
    dragStartYRef.current = layout.y;
    dropIndexRef.current = null;
    dragDy.setValue(0);
    setDraggingId(block.id);
    setDropIndex(null);
    setScrollEnabled(false);
  };

  /**
   * Hitung indeks sisip dari posisi Y lepas (tengah blok yang digeser):
   * jumlah blok lain yang titik tengahnya berada di atas posisi lepas.
   */
  const computeDrop = (dropY: number): { target: number; lineY: number } => {
    const draggedId = draggingIdRef.current;
    const others = blocksRef.current.filter((b) => b.id !== draggedId);
    let target = 0;
    let lineY = 0;
    for (let i = 0; i < others.length; i++) {
      const lay = layoutsRef.current.get(others[i].id);
      if (!lay) continue;
      const mid = lay.y + lay.height / 2;
      if (dropY > mid) {
        target = i + 1;
        lineY = lay.y + lay.height;
      } else if (i === 0) {
        lineY = lay.y;
      }
    }
    if (others.length === 0) lineY = 0;
    return { target, lineY };
  };

  const dragPan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      // Hanya ambil alih sentuhan bila drag sudah diaktifkan lewat
      // long-press — sapuan biasa tetap menjadi scroll.
      onMoveShouldSetPanResponder: () => draggingIdRef.current !== null,
      onPanResponderTerminationRequest: () => draggingIdRef.current === null,
      onPanResponderMove: (_e, g) => {
        if (draggingIdRef.current === null) return;
        dragDy.setValue(g.dy);
        const dragged = blocksRef.current.find((b) => b.id === draggingIdRef.current);
        const draggedLay = dragged ? layoutsRef.current.get(dragged.id) : undefined;
        const centerY = dragStartYRef.current + (draggedLay?.height ?? 180) / 2 + g.dy;
        const { target } = computeDrop(centerY);
        if (dropIndexRef.current !== target) {
          dropIndexRef.current = target;
          setDropIndex(target);
        }
      },
      onPanResponderRelease: (_e, g) => {
        const draggedId = draggingIdRef.current;
        if (draggedId === null) return;
        const dragged = blocksRef.current.find((b) => b.id === draggedId);
        const draggedLay = dragged ? layoutsRef.current.get(dragged.id) : undefined;
        const centerY = dragStartYRef.current + (draggedLay?.height ?? 180) / 2 + g.dy;
        const { target } = computeDrop(centerY);
        if (dragged) {
          const others = blocksRef.current.filter((b) => b.id !== draggedId);
          const clamped = Math.max(0, Math.min(target, others.length));
          others.splice(clamped, 0, dragged);
          setBlocks(ensureTrailingTextBlock(others));
        }
        cancelDrag();
      },
      onPanResponderTerminate: () => cancelDrag(),
    }),
  ).current;

  const save = () => {
    // Buang blok teks kosong (kecuali bila tidak ada isi sama sekali),
    // lalu turunkan body & photos dari blok supaya pencarian, cuplikan,
    // dan thumbnail di layar Catatan tetap jalan. Judul dirapikan dulu
    // supaya judul kosong tidak tersimpan sebagai spasi (bug 2026-12-08).
    const cleanTitle = title.trim() || 'Catatan baru';
    const cleaned = cleanBlocks(blocks);
    const body = blocksToBody(cleaned);
    const photos = blocksToPhotos(cleaned);
    if (note) {
      updateNote(note.id, {
        title: cleanTitle,
        body,
        topic,
        photos: photos.length > 0 ? photos : undefined,
        blocks: cleaned,
      });
    } else {
      addNote(cleanTitle, body, topic, photos, cleaned);
    }
    onBack();
  };

  const onLockPress = () => {
    if (!note) return;
    if (note.locked) {
      toggleNoteLock(note.id, false);
      return;
    }
    if (!lockHash) {
      setPatternOpen(true);
      return;
    }
    toggleNoteLock(note.id, true);
  };

  const onPatternComplete = (dots: number[]) => {
    if (!note) return;
    // Pola TUNGGAL: simpan hash-nya di state (dan tetap di akun
    // sebagai cadangan migrasi), lalu kunci catatan ini.
    const hash = hashPattern(dots);
    setLockPatternHash(hash);
    setPatternHash(hash);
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

  const draggedBlock = draggingId
    ? blocks.find((b) => b.id === draggingId && b.type === 'image')
    : undefined;
  const dropLineY = (() => {
    if (dropIndex === null || draggingId === null) return null;
    const others = blocks.filter((b) => b.id !== draggingId);
    if (others.length === 0) return 0;
    if (dropIndex <= 0) {
      return layoutsRef.current.get(others[0].id)?.y ?? 0;
    }
    const prev = others[Math.min(dropIndex - 1, others.length - 1)];
    const lay = layoutsRef.current.get(prev.id);
    return lay ? lay.y + lay.height : 0;
  })();

  return (
    <View style={styles.root}>
      <SubPageHeader title={note ? 'Ubah catatan' : 'Catatan baru'} onBack={onBack} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}>
        <ScrollView
          style={styles.scroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          scrollEnabled={scrollEnabled}>
          {/* Judul & topik: diketik langsung di halaman (full-bleed,
              tanpa kartu/bingkai). */}
          <TextInput
            style={[styles.titleInput, { color: theme.text }]}
            placeholder="Judul catatan"
            placeholderTextColor={theme.muted}
            value={title}
            onChangeText={setTitle}
          />
          <TextInput
            style={[styles.topicInput, { color: theme.muted }]}
            placeholder="Topik (contoh: Belajar, Proyek)"
            placeholderTextColor={theme.muted}
            value={topic}
            onChangeText={setTopic}
          />

          {/* Toolbar: tombol IKON tambah gambar. Gambar disisipkan
              setelah blok teks yang terakhir disentuh (atau di akhir). */}
          <View style={styles.toolbar}>
            <TouchableOpacity
              style={[styles.toolButton, { backgroundColor: theme.inputBg, borderColor: theme.border }]}
              onPress={pickPhotos}
              accessibilityLabel="Tambah gambar">
              <ImagePlus size={20} color={theme.accent} />
            </TouchableOpacity>
          </View>
          <Text style={[styles.dragHint, { color: theme.muted }]}>
            Tahan gambar lalu geser ke atas/bawah untuk memindahkan posisinya di dalam catatan.
          </Text>

          {/* Isi catatan: urutan blok teks & gambar yang menyatu,
              full-bleed — teks menempel ke tepi dengan padding 16,
              gambar selebar layar tanpa kartu. */}
          <View style={styles.blocksContainer}>
            {blocks.map((block) => {
              if (block.type === 'text') {
                return (
                  <TextInput
                    key={block.id}
                    style={[styles.bodyInput, { color: theme.text }]}
                    placeholder="Tulis catatanmu di sini..."
                    placeholderTextColor={theme.muted}
                    value={block.text}
                    onChangeText={(t) => updateTextBlock(block.id, t)}
                    onFocus={() => setActiveBlock(block.id)}
                    onLayout={(e) => {
                      const { y, height } = e.nativeEvent.layout;
                      layoutsRef.current.set(block.id, { y, height });
                    }}
                    multiline
                  />
                );
              }
              const isDragging = draggingId === block.id;
              const broken = brokenPhotos.has(block.uri);
              return (
                <View
                  key={block.id}
                  style={styles.imageBlock}
                  onLayout={(e) => {
                    const { y, height } = e.nativeEvent.layout;
                    layoutsRef.current.set(block.id, { y, height });
                  }}
                  {...dragPan.panHandlers}>
                  {isDragging ? (
                    // Placeholder saat digeser: blok asli "menghilang"
                    // dan hanya menyisakan garis putus-putus.
                    <View style={[styles.imagePlaceholder, { borderColor: theme.accent }]} />
                  ) : broken ? (
                    <View style={[styles.imageBroken, { backgroundColor: theme.inputBg }]}>
                      <Text style={[styles.imageBrokenText, { color: theme.muted }]}>
                        Foto tidak ditemukan di galeri.
                      </Text>
                      <TouchableOpacity onPress={() => removeBlock(block.id)}>
                        <Text style={[styles.imageBrokenRemove, { color: theme.danger }]}>Hapus</Text>
                      </TouchableOpacity>
                    </View>
                  ) : (
                    <View>
                      <TouchableOpacity
                        onLongPress={() => startDrag(block)}
                        onPressOut={() => cancelDrag()}
                        delayLongPress={260}
                        activeOpacity={0.9}
                        accessibilityLabel="Tahan lalu geser untuk memindahkan gambar">
                        <Image
                          source={{ uri: block.uri }}
                          style={styles.blockImage}
                          onError={() =>
                            setBrokenPhotos((s) => new Set(s).add(block.uri))
                          }
                        />
                      </TouchableOpacity>
                      {/* Tombol hapus gambar: ikon X kecil di sudut
                          kanan atas gambar. */}
                      <TouchableOpacity
                        style={styles.imageDelete}
                        onPress={() => removeBlock(block.id)}
                        accessibilityLabel="Hapus gambar">
                        <X size={16} color="#fff" />
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              );
            })}

            {/* Gambar yang sedang digeser (mengikuti jari). */}
            {draggedBlock && draggedBlock.type === 'image' ? (
              <Animated.View
                style={[
                  styles.dragFloat,
                  {
                    top: dragStartYRef.current,
                    transform: [{ translateY: dragDy }],
                  },
                ]}
                pointerEvents="none">
                <Image source={{ uri: draggedBlock.uri }} style={styles.blockImage} />
              </Animated.View>
            ) : null}

            {/* Garis penanda posisi lepas. */}
            {dropLineY !== null && draggingId !== null ? (
              <View
                style={[styles.dropLine, { top: dropLineY, backgroundColor: theme.accent }]}
                pointerEvents="none"
              />
            ) : null}
          </View>

          {/* Aksi editor: tombol IKON saja (Simpan / Kunci / Hapus). */}
          <View style={styles.editorActions}>
            {note ? (
              <>
                <TouchableOpacity
                  style={[styles.iconButton, { backgroundColor: theme.chipBg }]}
                  onPress={onLockPress}
                  accessibilityLabel={note.locked ? 'Buka kunci catatan' : 'Kunci catatan dengan pola'}>
                  {note.locked ? (
                    <Unlock size={20} color={theme.accent} />
                  ) : (
                    <Lock size={20} color={theme.accent} />
                  )}
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.iconButton, { backgroundColor: '#FEE2E2' }]}
                  onPress={confirmDelete}
                  accessibilityLabel="Hapus catatan">
                  <Trash2 size={20} color={theme.danger} />
                </TouchableOpacity>
              </>
            ) : null}
            <TouchableOpacity
              style={[styles.iconButton, { backgroundColor: BLUE }]}
              onPress={save}
              accessibilityLabel="Simpan catatan">
              <Check size={22} color="#fff" />
            </TouchableOpacity>
          </View>
          <View style={{ height: 24 }} />
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Buat pola kunci (bila belum ada pola tunggal) */}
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

/**
 * Pastikan selalu ada blok teks kosong di akhir urutan, supaya pengguna
 * selalu punya tempat mengetik di bawah gambar terakhir.
 */
function ensureTrailingTextBlock(blocks: NoteBlock[]): NoteBlock[] {
  if (blocks.length === 0) {
    return [{ id: noteBlockId(), type: 'text', text: '' }];
  }
  const last = blocks[blocks.length - 1];
  if (last.type === 'text') return blocks;
  return [...blocks, { id: noteBlockId(), type: 'text', text: '' }];
}

/** Buang blok teks kosong saat menyimpan (kecuali bila itu satu-satunya blok). */
function cleanBlocks(blocks: NoteBlock[]): NoteBlock[] {
  const kept = blocks.filter(
    (b) => b.type === 'image' || (b.type === 'text' && b.text.trim() !== ''),
  );
  if (kept.length === 0) return [{ id: noteBlockId(), type: 'text', text: '' }];
  return kept;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flex: 1 },
  /** Judul & topik full-bleed: tanpa latar/bingkai, langsung di halaman. */
  titleInput: {
    fontFamily: FONT.bold,
    fontSize: 20,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 2,
  },
  topicInput: {
    fontFamily: FONT.regular,
    fontSize: 13,
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  toolbar: { flexDirection: 'row', paddingHorizontal: 16, marginBottom: 6 },
  toolButton: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  dragHint: {
    fontFamily: FONT.regular,
    fontSize: 12,
    lineHeight: 17,
    marginBottom: 10,
    paddingHorizontal: 16,
  },
  blocksContainer: { position: 'relative' },
  /** Isi teks full-bleed: tanpa latar/bingkai, menempel ke tepi halaman. */
  bodyInput: {
    fontFamily: FONT.regular,
    fontSize: 15,
    lineHeight: 21,
    minHeight: 48,
    paddingHorizontal: 16,
    paddingVertical: 4,
    textAlignVertical: 'top',
  },
  /** Gambar full-bleed: selebar layar, tanpa radius/kartu. */
  imageBlock: { marginBottom: 10 },
  blockImage: { height: 260, width: '100%' },
  imageDelete: {
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: 999,
    height: 30,
    justifyContent: 'center',
    position: 'absolute',
    right: 10,
    top: 10,
    width: 30,
  },
  imagePlaceholder: {
    borderStyle: 'dashed',
    borderWidth: 2,
    height: 260,
  },
  imageBroken: {
    alignItems: 'center',
    gap: 8,
    justifyContent: 'center',
    minHeight: 120,
    padding: 16,
  },
  imageBrokenText: { fontFamily: FONT.regular, fontSize: 13, textAlign: 'center' },
  imageBrokenRemove: { fontFamily: FONT.bold, fontSize: 13 },
  dragFloat: {
    elevation: 8,
    left: 0,
    opacity: 0.95,
    position: 'absolute',
    right: 0,
    shadowColor: '#03195b',
    shadowOffset: { height: 4, width: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
  },
  dropLine: { borderRadius: 2, height: 4, left: 0, position: 'absolute', right: 0 },
  /** Bar aksi bawah: tombol IKON saja, rata kanan. */
  editorActions: {
    flexDirection: 'row',
    gap: 10,
    justifyContent: 'flex-end',
    marginTop: 16,
    paddingHorizontal: 16,
  },
  iconButton: {
    alignItems: 'center',
    borderRadius: 999,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
});
