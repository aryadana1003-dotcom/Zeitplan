import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  BackHandler,
  Dimensions,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Check,
  LayoutList,
  Lock,
  NotebookPen,
  PanelLeft,
  Pin,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react-native';
import { useTheme, useZeitplan } from '../lib/store';
import {
  getSecurityQuestion,
  hashPattern,
  hashSecurityAnswer,
  SECURITY_QUESTIONS,
  verifyPattern,
  verifySecurityAnswer,
} from '../lib/pattern';
import { formatDateShort } from '../lib/dates';
import type { NoteItem } from '../types';
import {
  BLUE,
  Card,
  EmptyState,
  CenteredModal,
  FONT,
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

type NotesView = 'list' | 'locked' | 'trash';

/** Aksi yang menunggu pola selesai dimasukkan (disimpan di ref
 *  supaya modal pola cukup tahu mode + judulnya). */
type PendingPatternAction =
  | { kind: 'open-note'; note: NoteItem }
  | { kind: 'enter-locked' }
  | { kind: 'lock-selected' };

const DRAWER_WIDTH = Math.round(Dimensions.get('window').width * 0.75);

/**
 * Catatan ala aplikasi Catatan bawaan Android: grid kartu (judul, cuplikan,
 * tanggal, topik), warna mengikuti tema Zeitplan. Catatan bisa dikunci
 * dengan SATU pola tunggal untuk semua catatan terkunci; catatan yang
 * dihapus masuk ke Sampah (30 hari).
 *
 * Rombakan 2026-12-08:
 * - Sidebar/drawer 3/4 layar (tombol PanelLeft di kanan atas) berisi
 *   "Semua catatan", "Catatan terkunci", dan "Baru dihapus" — Sampah
 *   tidak lagi tampil di halaman utama.
 * - Halaman "Catatan terkunci" sendiri: masuknya meminta pola tunggal
 *   (atau buat pola baru bila belum ada).
 * - Multi-pilih: TEKAN LAMA kartu untuk mulai memilih, lalu ketuk
 *   kartu lain untuk mencentang. Bar mengambang di atas navbar berisi
 *   ikon Kunci / Pin / Hapus untuk semua yang tercentang.
 * - Pencarian + filter topik + thumbnail foto tetap jalan; catatan
 *   terpin tampil paling atas.
 *
 * Mengetik catatan TIDAK di pop-up — tombol "Catatan baru" dan kartu
 * catatan membuka HALAMAN EDITOR SENDIRI (NoteEditorScreen).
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
    deleteNote,
    deleteNoteForever,
    updateNote,
    setPatternHash,
    setLockPatternHash,
    setLockSecurity,
  } = useZeitplan();
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const [topicFilter, setTopicFilter] = useState<string>('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [view, setView] = useState<NotesView>('list');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [patternRequest, setPatternRequest] = useState<{
    mode: 'create' | 'verify';
    title: string;
  } | null>(null);
  const [unlockedIds, setUnlockedIds] = useState<Set<string>>(new Set());
  const [lockedPageUnlocked, setLockedPageUnlocked] = useState(false);
  const pendingActionRef = useRef<PendingPatternAction | null>(null);
  /**
   * Alur pemulihan pola (revisi 2026-12-08): pop-up "Ambil kata
   * sandi" (jawab pertanyaan keamanan) + halaman "Pilih pertanyaan
   * keamanan" (saat pertama kali membuat pola, atau setelah reset).
   */
  const [securityModal, setSecurityModal] = useState<
    null | { kind: 'recover' } | { kind: 'setup' }
  >(null);
  const [securityAnswer, setSecurityAnswer] = useState('');
  const [securityError, setSecurityError] = useState('');
  const [selectedQuestionId, setSelectedQuestionId] = useState<string>(
    SECURITY_QUESTIONS[0].id,
  );
  /** Tawaran satu kali per sesi untuk mengatur pertanyaan keamanan
   *  (bila user lama sudah punya pola tapi belum punya pertanyaan). */
  const recoveryOfferedRef = useRef(false);
  /** 'setup' = setelah pola baru dibuat, lanjut ke halaman pilih
   *  pertanyaan keamanan (dipakai alur reset lewat "Lupa sandi?"). */
  const afterCreateRef = useRef<'setup' | null>(null);

  const selectMode = selectedIds.size > 0;

  // Tombol kembali Android (revisi v2.1.2): drawer (View biasa, bukan
  // Modal) tidak menutup sendiri saat back ditekan — tutup drawer dulu,
  // lalu batalkan mode multi-pilih bila aktif. Pop-up pola/keamanan
  // memakai CenteredModal dan sudah menangani back sendiri.
  useEffect(() => {
    if (!drawerOpen && !selectMode) return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (drawerOpen) {
        setDrawerOpen(false);
        return true;
      }
      if (selectMode) {
        setSelectedIds(new Set());
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [drawerOpen, selectMode]);

  // Pola kunci TUNGGAL: hash di state, dengan `account.patternHash`
  // sebagai cadangan selama masa migrasi (lihat store.tsx).
  const lockHash = state.lockPatternHash ?? account?.patternHash ?? null;

  const activeNotes = useMemo(
    () => state.notes.filter((n) => !n.deletedAt),
    [state.notes],
  );
  const trashNotes = useMemo(
    () => state.notes.filter((n) => n.deletedAt),
    [state.notes],
  );
  const lockedNotes = useMemo(
    () => activeNotes.filter((n) => n.locked),
    [activeNotes],
  );
  // Revisi v2.1.7: catatan terkunci TIDAK tampil di halaman "Semua" —
  // hanya di halaman "Catatan terkunci". Sebelumnya catatan terkunci
  // tetap muncul di "Semua" sebagai kartu "Catatan terkunci".
  const unlockedNotes = useMemo(
    () => activeNotes.filter((n) => !n.locked),
    [activeNotes],
  );

  const topics = useMemo(() => {
    const set = new Set(unlockedNotes.map((n) => n.topic));
    return ['Semua', ...Array.from(set)];
  }, [unlockedNotes]);

  // Bila topik yang sedang difilter sudah tidak ada lagi (semua catatan
  // topik itu dihapus/diubah topiknya), kembalikan ke 'Semua' — kalau
  // tidak, daftar tampil kosong padahal catatan lain masih ada, dan
  // chip topik itu sudah tidak tampil untuk dipilih (bug 2026-12-08).
  useEffect(() => {
    if (topicFilter !== 'Semua' && !topics.includes(topicFilter)) {
      setTopicFilter('Semua');
    }
  }, [topics, topicFilter]);

  /** Pencarian (judul/isi/topik) + filter topik, terpin paling atas. */
  const filterAndSort = (list: NoteItem[], applyTopic: boolean) => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = list.filter((n) => {
      if (applyTopic && topicFilter !== 'Semua' && n.topic !== topicFilter) return false;
      if (q === '') return true;
      // Revisi v2.1.6 (perbaikan crash): field bisa undefined pada data
      // lama / file cadangan yang tidak lengkap — toLowerCase() pada
      // undefined langsung mematikan aplikasi. Pakai '' sebagai gantinya.
      return (
        (n.title ?? '').toLowerCase().includes(q) ||
        (n.body ?? '').toLowerCase().includes(q) ||
        (n.topic ?? '').toLowerCase().includes(q)
      );
    });
    // Stabil: yang terpin ke atas, urutan sisanya tetap seperti semula.
    return [...filtered].sort((a, b) => Number(b.pinned ?? false) - Number(a.pinned ?? false));
  };

  const notes = useMemo(
    () => filterAndSort(unlockedNotes, true),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [unlockedNotes, topicFilter, searchQuery],
  );
  const lockedList = useMemo(
    () => filterAndSort(lockedNotes, false),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lockedNotes, searchQuery],
  );

  // --- Pola tunggal ---
  const requestPattern = (
    mode: 'create' | 'verify',
    title: string,
    action: PendingPatternAction,
  ) => {
    pendingActionRef.current = action;
    setPatternRequest({ mode, title });
  };

  const runPendingAction = () => {
    const action = pendingActionRef.current;
    pendingActionRef.current = null;
    if (!action) return;
    if (action.kind === 'open-note') {
      setUnlockedIds((s) => new Set(s).add(action.note.id));
      onOpenEditor(action.note);
    } else if (action.kind === 'enter-locked') {
      setLockedPageUnlocked(true);
      setView('locked');
    } else if (action.kind === 'lock-selected') {
      selectedIds.forEach((id) => updateNote(id, { locked: true }));
      setSelectedIds(new Set());
    }
  };

  const onPatternComplete = (dots: number[]) => {
    if (!patternRequest) return;
    if (patternRequest.mode === 'create') {
      // Buat pola TUNGGAL baru: simpan di state (dan di akun sebagai
      // cadangan migrasi). Setelah pola dibuat, user LANGSUNG masuk ke
      // halaman "Pilih pertanyaan keamanan" (bila belum ada pertanyaan
      // yang tersimpan, atau bila pola dibuat ulang lewat "Lupa
      // sandi?") — aksi yang menunggu baru jalan setelah itu.
      const hash = hashPattern(dots);
      setLockPatternHash(hash);
      setPatternHash(hash);
      setPatternRequest(null);
      const needsSetup =
        afterCreateRef.current === 'setup' ||
        !state.lockSecurityQuestionId ||
        !state.lockSecurityAnswerHash;
      afterCreateRef.current = null;
      if (needsSetup) {
        setSelectedQuestionId(state.lockSecurityQuestionId ?? SECURITY_QUESTIONS[0].id);
        setSecurityAnswer('');
        setSecurityError('');
        setSecurityModal({ kind: 'setup' });
        return;
      }
      runPendingAction();
      return;
    }
    if (verifyPattern(dots, lockHash)) {
      setPatternRequest(null);
      runPendingAction();
      // User lama yang sudah punya pola tapi BELUM punya pertanyaan
      // keamanan: tawarkan SATU KALI per sesi untuk mengaturnya.
      if (
        !state.lockSecurityQuestionId ||
        !state.lockSecurityAnswerHash
      ) {
        if (!recoveryOfferedRef.current) {
          recoveryOfferedRef.current = true;
          Alert.alert(
            'Atur pertanyaan keamanan?',
            'Supaya polamu bisa dipulihkan bila lupa, atur satu pertanyaan keamanan sekarang.',
            [
              { text: 'Nanti', style: 'cancel' },
              {
                text: 'Atur sekarang',
                onPress: () => {
                  setSelectedQuestionId(SECURITY_QUESTIONS[0].id);
                  setSecurityAnswer('');
                  setSecurityError('');
                  setSecurityModal({ kind: 'setup' });
                },
              },
            ],
          );
        }
      }
    } else {
      Alert.alert('Pola salah', 'Pola yang dimasukkan tidak cocok. Coba lagi.');
    }
  };

  /** "Lupa sandi?" di pop-up pola: masuk ke halaman Ambil kata sandi. */
  const onForgotPassword = () => {
    const q = getSecurityQuestion(state.lockSecurityQuestionId);
    if (!q || !state.lockSecurityAnswerHash) {
      // Jujur: belum ada pertanyaan pemulihan yang diatur, jadi tidak
      // ada yang bisa dijawab — pop-up pola dibiarkan terbuka supaya
      // user bisa mencoba polanya lagi.
      Alert.alert(
        'Belum ada pertanyaan pemulihan',
        'Kamu belum mengatur pertanyaan keamanan untuk pola ini. Buka catatan dengan polamu, lalu atur pertanyaan keamanan supaya pola bisa dipulihkan bila lupa.',
      );
      return;
    }
    // Tutup pop-up pola TANPA menghapus aksi yang menunggu (aksi itu
    // tetap jalan setelah pola baru dibuat).
    setPatternRequest(null);
    setSecurityAnswer('');
    setSecurityError('');
    setSecurityModal({ kind: 'recover' });
  };

  /** Jawaban pertanyaan keamanan di halaman "Ambil kata sandi". */
  const submitRecoveryAnswer = () => {
    if (!verifySecurityAnswer(securityAnswer, state.lockSecurityAnswerHash ?? null)) {
      setSecurityError('Jawaban tidak cocok. Coba lagi.');
      return;
    }
    setSecurityModal(null);
    setSecurityAnswer('');
    setSecurityError('');
    // Jawaban benar → izinkan membuat pola baru; setelah pola baru
    // dibuat, pilih pertanyaan keamanan lagi, lalu jalankan aksi yang
    // menunggu (pendingActionRef masih terisi dari requestPattern).
    afterCreateRef.current = 'setup';
    requestPattern(
      'create',
      'Buat pola baru',
      pendingActionRef.current ?? { kind: 'enter-locked' },
    );
  };

  /** Simpan pertanyaan keamanan yang dipilih + jawabannya. */
  const submitSecuritySetup = () => {
    const answer = securityAnswer.trim();
    if (answer.length < 2) {
      setSecurityError('Jawaban minimal 2 karakter.');
      return;
    }
    setLockSecurity(selectedQuestionId, hashSecurityAnswer(answer));
    setSecurityModal(null);
    setSecurityAnswer('');
    setSecurityError('');
    // Aksi yang menunggu (mis. masuk ke Catatan terkunci) jalan
    // setelah pertanyaan tersimpan; bila tidak ada aksi yang menunggu
    // (tawaran satu kali setelah verifikasi), tidak terjadi apa-apa.
    runPendingAction();
  };

  /** Batal di halaman pilih pertanyaan keamanan: pola sudah tersimpan,
   *  jadi aksi yang menunggu tetap dijalankan tanpa pertanyaan. */
  const cancelSecuritySetup = () => {
    setSecurityModal(null);
    setSecurityAnswer('');
    setSecurityError('');
    runPendingAction();
  };

  // --- Navigasi drawer / halaman ---
  const clearSelection = () => setSelectedIds(new Set());

  const goToList = () => {
    setLockedPageUnlocked(false);
    setView('list');
    setDrawerOpen(false);
    clearSelection();
  };

  const goToLockedPage = () => {
    setDrawerOpen(false);
    clearSelection();
    // Bila SUDAH berada di halaman Catatan terkunci, pop-up pola TIDAK
    // BOLEH muncul lagi (bug 2026-12-08) — cukup tutup drawer.
    // Pop-up hanya muncul bila masuk ke halaman Terkunci dari halaman lain.
    if (view === 'locked' && lockedPageUnlocked) return;
    if (!lockHash) {
      requestPattern('create', 'Buat pola kunci', { kind: 'enter-locked' });
      return;
    }
    requestPattern('verify', 'Buka catatan terkunci', { kind: 'enter-locked' });
  };

  const goToTrash = () => {
    setLockedPageUnlocked(false);
    setView('trash');
    setDrawerOpen(false);
    clearSelection();
  };

  // --- Buka catatan ---
  const openNote = (note: NoteItem) => {
    if (selectMode) {
      toggleSelect(note.id);
      return;
    }
    // Di halaman Catatan Terkunci, pola SUDAH diverifikasi saat masuk
    // halaman — ketuk kartu langsung membuka editor tanpa pola lagi.
    // (Bug check 2026-12-08: sebelumnya tiap ketukan di halaman ini
    // tetap meminta pola, padahal halaman itu sendiri hanya bisa
    // dimasuki setelah pola benar.)
    if (note.locked && !unlockedIds.has(note.id) && !(view === 'locked' && lockedPageUnlocked)) {
      requestPattern('verify', 'Buka catatan terkunci', { kind: 'open-note', note });
      return;
    }
    onOpenEditor(note);
  };

  // --- Multi-pilih ---
  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const startSelect = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  const lockSelected = () => {
    if (selectedIds.size === 0) return;
    if (!lockHash) {
      requestPattern('create', 'Buat pola kunci', { kind: 'lock-selected' });
      return;
    }
    selectedIds.forEach((id) => updateNote(id, { locked: true }));
    clearSelection();
  };

  const pinSelected = () => {
    if (selectedIds.size === 0) return;
    const selected = unlockedNotes.filter((n) => selectedIds.has(n.id));
    const allPinned = selected.length > 0 && selected.every((n) => n.pinned);
    selected.forEach((n) => updateNote(n.id, { pinned: !allPinned }));
    clearSelection();
  };

  const deleteSelected = () => {
    if (selectedIds.size === 0) return;
    const count = selectedIds.size;
    Alert.alert(
      'Hapus catatan?',
      `${count} catatan akan dipindah ke Sampah dan bisa dipulihkan.`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: () => {
            selectedIds.forEach((id) => deleteNote(id));
            clearSelection();
          },
        },
      ],
    );
  };

  const noteCard = (n: NoteItem, inLockedPage = false) => {
    const locked = !!n.locked && !inLockedPage && !unlockedIds.has(n.id);
    const selected = selectedIds.has(n.id);
    const firstPhoto = n.photos?.[0];
    const photoCount = n.photos?.length ?? 0;
    return (
      <TouchableOpacity
        key={n.id}
        style={[
          styles.noteCard,
          {
            backgroundColor: selected ? theme.chipBg : theme.card,
            borderColor: selected ? BLUE : theme.border,
            borderWidth: selected ? 2 : 1,
          },
        ]}
        onPress={() => openNote(n)}
        onLongPress={() => startSelect(n.id)}
        delayLongPress={350}>
        {selected ? (
          <View style={[styles.checkBadge, { backgroundColor: BLUE }]}>
            <Check size={14} color="#fff" />
          </View>
        ) : null}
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
              <View style={styles.noteFootIcons}>
                {n.pinned ? <Pin size={14} color={theme.accent} /> : null}
                {n.locked ? <Lock size={14} color={theme.accent} /> : null}
              </View>
            </View>
          </>
        )}
      </TouchableOpacity>
    );
  };

  const viewTitle =
    view === 'locked' ? 'Catatan terkunci' : view === 'trash' ? 'Baru dihapus' : 'Catatan';
  const viewSubtitle =
    view === 'locked'
      ? 'Semua catatan yang kamu kunci dengan pola.'
      : view === 'trash'
        ? 'Catatan yang dihapus bisa dipulihkan dari sini.'
        : 'Catatan bebas per topik / proyek. Ketuk kartu untuk membuka.';

  const drawerItem = (
    label: string,
    icon: React.ReactNode,
    active: boolean,
    onPress: () => void,
    badge?: string,
  ) => (
    <TouchableOpacity
      style={[
        styles.drawerItem,
        { backgroundColor: active ? theme.chipBg : 'transparent' },
      ]}
      onPress={onPress}>
      {icon}
      <Text
        style={[
          styles.drawerItemText,
          { color: active ? theme.accent : theme.text },
        ]}>
        {label}
      </Text>
      {badge ? (
        <Text style={[styles.drawerBadge, { color: theme.muted }]}>{badge}</Text>
      ) : null}
    </TouchableOpacity>
  );

  return (
    <View style={styles.root}>
      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
        <SectionTitle
          title={viewTitle}
          subtitle={selectMode ? `${selectedIds.size} catatan dipilih` : viewSubtitle}
          action={
            <View style={styles.headerActions}>
              {selectMode ? (
                <TouchableOpacity
                  style={[styles.iconButton, { backgroundColor: theme.card, borderColor: theme.border }]}
                  onPress={clearSelection}
                  accessibilityLabel="Batalkan pilihan">
                  <X size={18} color={theme.text} />
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity
                style={[styles.iconButton, { backgroundColor: theme.card, borderColor: theme.border }]}
                onPress={() => setDrawerOpen(true)}
                accessibilityLabel="Buka menu catatan">
                <PanelLeft size={18} color={theme.text} />
              </TouchableOpacity>
            </View>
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
        ) : view === 'locked' ? (
          <>
            <View style={[styles.searchBox, { backgroundColor: theme.inputBg, borderColor: theme.border }]}>
              <Search size={16} color={theme.muted} />
              <TextInput
                style={[styles.searchInput, { color: theme.text }]}
                placeholder="Cari catatan terkunci..."
                placeholderTextColor={theme.muted}
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
            </View>
            {!lockedPageUnlocked ? (
              <EmptyState
                icon={<Lock size={40} color={theme.muted} />}
                title="Catatan terkunci"
                subtitle="Buka lewat menu untuk memasukkan pola."
              />
            ) : lockedList.length === 0 ? (
              <EmptyState
                icon={<Lock size={40} color={theme.muted} />}
                title="Belum ada catatan terkunci"
                subtitle="Kunci catatan dari daftar utama dengan tekan lama, lalu pilih ikon gembok."
              />
            ) : (
              <View style={styles.grid}>{lockedList.map((n) => noteCard(n, true))}</View>
            )}
          </>
        ) : (
          <>
            {/* Pencarian (judul / isi / topik). */}
            <View style={[styles.searchBox, { backgroundColor: theme.inputBg, borderColor: theme.border }]}>
              <Search size={16} color={theme.muted} />
              <TextInput
                style={[styles.searchInput, { color: theme.text }]}
                placeholder="Cari catatan..."
                placeholderTextColor={theme.muted}
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
              {searchQuery !== '' ? (
                <TouchableOpacity onPress={() => setSearchQuery('')} accessibilityLabel="Hapus pencarian">
                  <X size={16} color={theme.muted} />
                </TouchableOpacity>
              ) : null}
            </View>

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
                onPress={() => {
                  clearSelection();
                  onOpenEditor(null);
                }}
              />
            </View>

            {notes.length === 0 ? (
              <EmptyState
                icon={<NotebookPen size={40} color={theme.muted} />}
                title="Belum ada catatan"
                subtitle={
                  searchQuery
                    ? 'Tidak ada catatan yang cocok dengan pencarian.'
                    : 'Tulis catatan pertamamu dengan tombol di atas.'
                }
              />
            ) : (
              <View style={styles.grid}>{notes.map((n) => noteCard(n))}</View>
            )}
          </>
        )}
        {/* Jarak bawah supaya kartu paling bawah bisa di-scroll sampai
            kelihatan penuh di atas navbar yang mengambang; tambah ruang
            saat bar multi-pilih tampil. */}
        <View style={{ height: TAB_BAR_CLEARANCE + (selectMode ? 72 : 0) }} />
      </ScrollView>

      {/* Bar mengambang multi-pilih — DIKUNCI di atas navbar aplikasi
          (bawah = tinggi navbar 72 + jarak bawah navbar 10 + celah 16),
          overlay di atas daftar, bukan di dalam ScrollView. */}
      {selectMode ? (
        <View
          style={[
            styles.floatBar,
            {
              backgroundColor: theme.card,
              borderColor: theme.border,
              bottom: insets.bottom + 98,
            },
          ]}>
          <TouchableOpacity
            style={styles.floatButton}
            onPress={clearSelection}
            accessibilityLabel="Batalkan pilihan">
            <X size={20} color={theme.muted} />
          </TouchableOpacity>
          <Text style={[styles.floatCount, { color: theme.text }]}>
            {selectedIds.size} dipilih
          </Text>
          <View style={{ flex: 1 }} />
          <TouchableOpacity
            style={[styles.floatButton, { backgroundColor: theme.chipBg }]}
            onPress={lockSelected}
            accessibilityLabel="Kunci catatan yang dipilih">
            <Lock size={20} color={theme.accent} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.floatButton, { backgroundColor: theme.chipBg }]}
            onPress={pinSelected}
            accessibilityLabel="Pin catatan yang dipilih">
            <Pin size={20} color={theme.accent} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.floatButton, { backgroundColor: '#FEE2E2' }]}
            onPress={deleteSelected}
            accessibilityLabel="Hapus catatan yang dipilih">
            <Trash2 size={20} color={theme.danger} />
          </TouchableOpacity>
        </View>
      ) : null}

      {/* Sidebar / drawer 3/4 layar dari kiri, dengan scrim di atas daftar. */}
      {drawerOpen ? (
        <View style={styles.drawerOverlay}>
          <TouchableOpacity
            style={styles.scrim}
            activeOpacity={1}
            onPress={() => setDrawerOpen(false)}
            accessibilityLabel="Tutup menu"
          />
          <View style={[styles.drawer, { backgroundColor: theme.card, paddingTop: insets.top + 16 }]}>
            <View style={styles.drawerHeader}>
              <NotebookPen size={22} color={theme.accent} />
              <Text style={[styles.drawerTitle, { color: theme.text }]}>Catatan</Text>
              <View style={{ flex: 1 }} />
              <TouchableOpacity
                style={[styles.iconButton, { backgroundColor: theme.chipBg }]}
                onPress={() => setDrawerOpen(false)}
                accessibilityLabel="Tutup menu">
                <X size={18} color={theme.text} />
              </TouchableOpacity>
            </View>
            {drawerItem(
              'Semua catatan',
              <LayoutList size={20} color={view === 'list' ? theme.accent : theme.text} />,
              view === 'list',
              goToList,
              unlockedNotes.length > 0 ? String(unlockedNotes.length) : undefined,
            )}
            {drawerItem(
              'Catatan terkunci',
              <Lock size={20} color={view === 'locked' ? theme.accent : theme.text} />,
              view === 'locked',
              goToLockedPage,
              lockedNotes.length > 0 ? String(lockedNotes.length) : undefined,
            )}
            {drawerItem(
              'Baru dihapus',
              <Trash2 size={20} color={view === 'trash' ? theme.accent : theme.text} />,
              view === 'trash',
              goToTrash,
              trashNotes.length > 0 ? String(trashNotes.length) : undefined,
            )}
            <Text style={[styles.drawerHint, { color: theme.muted }]}>
              Ketuk di luar menu untuk menutup.
            </Text>
          </View>
        </View>
      ) : null}

      {/* Pola kunci tunggal (buat / verifikasi). */}
      <CenteredModal
        visible={patternRequest !== null}
        onClose={() => {
          pendingActionRef.current = null;
          setPatternRequest(null);
        }}>
        {patternRequest ? (
          <PatternLock
            mode={patternRequest.mode}
            title={patternRequest.title}
            onComplete={onPatternComplete}
            onCancel={() => {
              pendingActionRef.current = null;
              setPatternRequest(null);
            }}
            onForgotPassword={
              patternRequest.mode === 'verify' ? onForgotPassword : undefined
            }
          />
        ) : null}
      </CenteredModal>

      {/* Halaman "Ambil kata sandi": jawab 1 pertanyaan keamanan yang
          sudah dipilih saat membuat pola. Jawaban benar → buat pola baru. */}
      <CenteredModal
        visible={securityModal?.kind === 'recover'}
        onClose={() => {
          setSecurityModal(null);
          setSecurityAnswer('');
          setSecurityError('');
        }}>
        <Text style={[styles.modalTitle, { color: theme.text }]}>Ambil kata sandi</Text>
        <Text style={[styles.modalSub, { color: theme.muted }]}>
          Jawab pertanyaan keamanan yang kamu pilih saat membuat pola.
        </Text>
        <Text style={[styles.securityQuestion, { color: theme.text }]}>
          {getSecurityQuestion(state.lockSecurityQuestionId)?.text ?? ''}
        </Text>
        <TextInput
          style={[styles.securityInput, { backgroundColor: theme.inputBg, borderColor: theme.border, color: theme.text }]}
          placeholder="Jawabanmu"
          placeholderTextColor={theme.muted}
          value={securityAnswer}
          onChangeText={(v) => {
            setSecurityAnswer(v);
            setSecurityError('');
          }}
          autoCapitalize="none"
        />
        {securityError ? (
          <Text style={[styles.securityError, { color: theme.danger }]}>{securityError}</Text>
        ) : null}
        <View style={styles.securityRow}>
          <TouchableOpacity
            style={[styles.securityButton, { backgroundColor: theme.chipBg }]}
            onPress={() => {
              setSecurityModal(null);
              setSecurityAnswer('');
              setSecurityError('');
            }}>
            <Text style={[styles.securityButtonText, { color: theme.text }]}>Batal</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.securityButton, { backgroundColor: BLUE, flex: 1 }]}
            onPress={submitRecoveryAnswer}>
            <Text style={[styles.securityButtonText, { color: '#fff' }]}>Periksa jawaban</Text>
          </TouchableOpacity>
        </View>
      </CenteredModal>

      {/* Halaman "Pilih pertanyaan keamanan": 5 pertanyaan dasar, pilih
          SATU lalu isi jawabannya, lalu Simpan. Muncul langsung setelah
          pola baru dibuat, atau saat mengatur pertanyaan untuk pertama kali. */}
      <CenteredModal visible={securityModal?.kind === 'setup'} onClose={cancelSecuritySetup}>
        <Text style={[styles.modalTitle, { color: theme.text }]}>Pilih pertanyaan keamanan</Text>
        <Text style={[styles.modalSub, { color: theme.muted }]}>
          Pilih satu pertanyaan dan isi jawabannya. Jawaban ini dipakai
          untuk memulihkan polamu bila kamu lupa.
        </Text>
        {SECURITY_QUESTIONS.map((q) => {
          const selected = selectedQuestionId === q.id;
          return (
            <TouchableOpacity
              key={q.id}
              style={[
                styles.securityOption,
                {
                  backgroundColor: selected ? theme.chipBg : 'transparent',
                  borderColor: selected ? BLUE : theme.border,
                },
              ]}
              onPress={() => setSelectedQuestionId(q.id)}>
              <View
                style={[
                  styles.radioDot,
                  {
                    borderColor: selected ? BLUE : theme.border,
                    backgroundColor: selected ? BLUE : 'transparent',
                  },
                ]}
              />
              <Text style={[styles.securityOptionText, { color: theme.text }]}>{q.text}</Text>
            </TouchableOpacity>
          );
        })}
        <TextInput
          style={[styles.securityInput, { backgroundColor: theme.inputBg, borderColor: theme.border, color: theme.text }]}
          placeholder="Jawabanmu"
          placeholderTextColor={theme.muted}
          value={securityAnswer}
          onChangeText={(v) => {
            setSecurityAnswer(v);
            setSecurityError('');
          }}
          autoCapitalize="none"
        />
        {securityError ? (
          <Text style={[styles.securityError, { color: theme.danger }]}>{securityError}</Text>
        ) : null}
        <View style={styles.securityRow}>
          <TouchableOpacity
            style={[styles.securityButton, { backgroundColor: theme.chipBg }]}
            onPress={cancelSecuritySetup}>
            <Text style={[styles.securityButtonText, { color: theme.text }]}>Batal</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.securityButton, { backgroundColor: BLUE, flex: 1 }]}
            onPress={submitSecuritySetup}>
            <Text style={[styles.securityButtonText, { color: '#fff' }]}>Simpan</Text>
          </TouchableOpacity>
        </View>
      </CenteredModal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flex: 1, paddingHorizontal: 16 },
  headerActions: { flexDirection: 'row', gap: 8 },
  iconButton: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  searchBox: {
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  searchInput: { flex: 1, fontFamily: FONT.regular, fontSize: 14, paddingVertical: 0 },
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
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    justifyContent: 'center',
    marginRight: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  topicText: {
    fontFamily: FONT.bold,
    fontSize: 14,
    lineHeight: 18,
    textAlign: 'center',
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 },
  noteCard: {
    borderRadius: 16,
    borderWidth: 1,
    gap: 6,
    minHeight: 120,
    padding: 14,
    width: '48%',
  },
  checkBadge: {
    alignItems: 'center',
    borderRadius: 999,
    height: 24,
    justifyContent: 'center',
    position: 'absolute',
    right: 8,
    top: 8,
    width: 24,
    zIndex: 1,
  },
  notePhoto: { borderRadius: 10, height: 90, width: '100%' },
  noteTitle: { fontSize: 15, fontFamily: FONT.bold },
  noteSnippet: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 18 },
  noteFoot: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 'auto' },
  noteFootIcons: { flexDirection: 'row', gap: 6 },
  noteMeta: { fontFamily: FONT.regular, fontSize: 11, marginTop: 2 },
  /** Bar mengambang multi-pilih: 1 frame, ikon saja, di atas navbar. */
  floatBar: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    elevation: 8,
    flexDirection: 'row',
    gap: 6,
    left: 16,
    paddingHorizontal: 10,
    paddingVertical: 8,
    position: 'absolute',
    right: 16,
    shadowColor: '#03195b',
    shadowOffset: { height: 4, width: 0 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    zIndex: 20,
  },
  floatButton: {
    alignItems: 'center',
    borderRadius: 999,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  floatCount: { fontFamily: FONT.bold, fontSize: 13 },
  /** Drawer 3/4 layar dari kiri + scrim semi-transparan. */
  drawerOverlay: {
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
    zIndex: 30,
  },
  scrim: {
    backgroundColor: 'rgba(0,0,0,0.45)',
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  drawer: {
    bottom: 0,
    left: 0,
    paddingHorizontal: 16,
    position: 'absolute',
    top: 0,
    width: DRAWER_WIDTH,
  },
  drawerHeader: { alignItems: 'center', flexDirection: 'row', gap: 10, marginBottom: 16 },
  drawerTitle: { fontSize: 18, fontFamily: FONT.bold },
  drawerItem: {
    alignItems: 'center',
    borderRadius: 12,
    flexDirection: 'row',
    gap: 12,
    marginBottom: 6,
    paddingHorizontal: 12,
    paddingVertical: 13,
  },
  drawerItemText: { flex: 1, fontSize: 15, fontFamily: FONT.bold },
  drawerBadge: { fontSize: 13, fontFamily: FONT.bold },
  drawerHint: { fontFamily: FONT.regular, fontSize: 12, marginTop: 16 },
  /** Pop-up pemulihan pola (Ambil kata sandi / Pilih pertanyaan). */
  modalTitle: { fontSize: 17, fontFamily: FONT.bold, marginBottom: 6 },
  modalSub: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 19, marginBottom: 12 },
  securityQuestion: { fontSize: 16, fontFamily: FONT.bold, marginBottom: 12 },
  securityOption: {
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  radioDot: { borderRadius: 999, borderWidth: 2, height: 18, width: 18 },
  securityOptionText: { flex: 1, fontSize: 14, fontFamily: FONT.bold },
  securityInput: {
    borderRadius: 10,
    borderWidth: 1,
    marginTop: 4,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  securityError: { fontFamily: FONT.regular, fontSize: 13, marginTop: 8, textAlign: 'center' },
  securityRow: { flexDirection: 'row', gap: 10, marginTop: 16 },
  securityButton: {
    alignItems: 'center',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  securityButtonText: { fontSize: 14, fontFamily: FONT.bold },
});
