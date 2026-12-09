/**
 * Berbagi jadwal — lewat tautan (revisi v2.1.3, permintaan arya item 6).
 *
 * Halaman hub dengan navigasi internal:
 * - 'menu': dua pilihan — Buat jadwal bersama / Lihat jadwal yang dibagikan.
 * - 'mine': daftar jadwal bersama yang dibuat pengguna ini (frame:
 *   nama + "dibuat oleh [nama user]"). Ketuk frame -> editor.
 * - 'editor': editor satu jadwal bersama (layar terpisah).
 * - 'imported': daftar jadwal yang dibagikan ke pengguna ini (frame:
 *   nama + "dibagikan oleh [nama pembagi]"). Ketuk frame -> tabel.
 * - 'importedTable': tabel lengkap satu jadwal yang dibagikan.
 *
 * Cara berbagi (jujur, tanpa server): isi jadwal dikemas ke dalam
 * tautan itu sendiri. Penerima yang membuka tautan mendapat SALINAN
 * jadwal saat tautan dibuat — bukan sinkronisasi hidup.
 */
import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { ChevronRight, Link2, Plus, Trash2, Users } from 'lucide-react-native';
import { useTheme, useZeitplan } from '../lib/store';
import { formatDateShort } from '../lib/dates';
import { Card, EmptyState, FONT, PrimaryButton, CenteredModal, SubPageHeader } from '../components/ui';
import SharedScheduleEditorScreen from './SharedScheduleEditorScreen';
import ImportedScheduleScreen from './ImportedScheduleScreen';

/** Tampilan awal saat halaman dibuka (diatur pemanggil: Profil / pop-up Jadwal / deep link). */
export type SharingEntryView = 'menu' | 'mine' | 'imported' | 'importedTable';

type SharingView = 'menu' | 'mine' | 'editor' | 'imported' | 'importedTable';

export default function SharingScreen({
  onBack,
  initialView = 'menu',
  initialImportedId,
}: {
  onBack: () => void;
  initialView?: SharingEntryView;
  /** Bila terisi, langsung buka tabel jadwal impor ini. */
  initialImportedId?: string;
}) {
  const {
    state,
    createSharedSchedule,
    deleteSharedSchedule,
    deleteImportedSchedule,
  } = useZeitplan();
  const { theme } = useTheme();

  const [view, setView] = useState<SharingView>(initialView);
  const [editorId, setEditorId] = useState<string | null>(null);
  const [importedId, setImportedId] = useState<string | null>(initialImportedId ?? null);
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');

  const sharedSchedules = state.sharedSchedules ?? [];
  const importedSchedules = state.importedSchedules ?? [];
  const editingSchedule = editorId
    ? sharedSchedules.find((s) => s.id === editorId) ?? null
    : null;
  const viewingImported = importedId
    ? importedSchedules.find((s) => s.id === importedId) ?? null
    : null;

  const headerTitle =
    view === 'mine'
      ? 'Buat jadwal bersama'
      : view === 'editor'
        ? editingSchedule?.name ?? 'Ubah jadwal bersama'
        : view === 'imported'
          ? 'Jadwal yang dibagikan'
          : view === 'importedTable'
            ? viewingImported?.name ?? 'Jadwal yang dibagikan'
            : 'Berbagi jadwal';

  const headerBack = () => {
    if (view === 'editor') setView('mine');
    else if (view === 'importedTable') setView('imported');
    else if (view === 'mine' || view === 'imported') setView('menu');
    else onBack();
  };

  const submitCreate = () => {
    if (!newName.trim()) {
      Alert.alert('Nama belum diisi', 'Isi dulu nama jadwal bersamanya.');
      return;
    }
    const id = createSharedSchedule(newName.trim());
    if (!id) {
      Alert.alert('Nama belum diisi', 'Isi dulu nama jadwal bersamanya.');
      return;
    }
    setNewName('');
    setCreateOpen(false);
    setEditorId(id);
    setView('editor');
  };

  const inputStyle = {
    backgroundColor: theme.inputBg,
    borderColor: theme.border,
    color: theme.text,
  };

  return (
    <View style={styles.root}>
      <SubPageHeader title={headerTitle} onBack={headerBack} />

      {view === 'editor' && editorId ? (
        <SharedScheduleEditorScreen
          scheduleId={editorId}
          onBack={() => setView('mine')}
        />
      ) : view === 'importedTable' && viewingImported ? (
        <ImportedScheduleScreen schedule={viewingImported} />
      ) : (
        <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
          {view === 'menu' ? (
            <>
              <Card style={styles.card}>
                <View style={styles.head}>
                  <Users size={20} color={theme.accent} />
                  <Text style={[styles.title, { color: theme.text }]}>Berbagi lewat tautan</Text>
                </View>
                <Text style={[styles.body, { color: theme.muted }]}>
                  Buat jadwal bersama, lalu bagikan tautannya ke siapa pun.
                  Penerima mendapat salinan jadwalmu dan bisa melihat
                  tabelnya — tanpa perlu akun yang sama.
                </Text>
                <Text style={[styles.body, { color: theme.muted }]}>
                  Tautan berisi salinan jadwal saat dibuat. Perubahan
                  setelah tautan dibuat tidak otomatis terkirim — bagikan
                  lagi tautan baru bila jadwal berubah.
                </Text>
              </Card>

              <TouchableOpacity
                style={[styles.optionCard, { backgroundColor: theme.card, borderColor: theme.glassBorder }]}
                onPress={() => setView('mine')}
                activeOpacity={0.85}>
                <Link2 size={22} color={theme.accent} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.optionTitle, { color: theme.text }]}>Buat jadwal bersama</Text>
                  <Text style={[styles.optionSub, { color: theme.muted }]}>
                    {sharedSchedules.length === 0
                      ? 'Buat jadwal baru untuk dibagikan'
                      : `${sharedSchedules.length} jadwal siap dibagikan`}
                  </Text>
                </View>
                <ChevronRight size={20} color={theme.muted} />
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.optionCard, { backgroundColor: theme.card, borderColor: theme.glassBorder }]}
                onPress={() => setView('imported')}
                activeOpacity={0.85}>
                <Users size={22} color={theme.accent} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.optionTitle, { color: theme.text }]}>Lihat jadwal yang dibagikan</Text>
                  <Text style={[styles.optionSub, { color: theme.muted }]}>
                    {importedSchedules.length === 0
                      ? 'Belum ada jadwal yang dibagikan kepadamu'
                      : `${importedSchedules.length} jadwal dibagikan kepadamu`}
                  </Text>
                </View>
                <ChevronRight size={20} color={theme.muted} />
              </TouchableOpacity>
            </>
          ) : null}

          {view === 'mine' ? (
            <>
              <View style={{ marginTop: 8 }}>
                <PrimaryButton
                  label="Buat jadwal baru"
                  icon={<Plus size={18} color="#fff" />}
                  onPress={() => {
                    setNewName('');
                    setCreateOpen(true);
                  }}
                />
              </View>
              {sharedSchedules.length === 0 ? (
                <EmptyState
                  icon={<Link2 size={40} color={theme.muted} />}
                  title="Belum ada jadwal bersama"
                  subtitle="Buat jadwal baru, isi agenda dan tugasnya, lalu bagikan tautannya."
                />
              ) : (
                sharedSchedules.map((s) => (
                  <TouchableOpacity
                    key={s.id}
                    onPress={() => {
                      setEditorId(s.id);
                      setView('editor');
                    }}
                    activeOpacity={0.85}>
                    <Card style={styles.frame}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.frameTitle, { color: theme.text }]}>{s.name}</Text>
                        <Text style={[styles.frameSub, { color: theme.muted }]}>
                          dibuat oleh {s.ownerName}
                        </Text>
                        <Text style={[styles.frameMeta, { color: theme.muted }]}>
                          {s.agenda.length} agenda · {s.tasks.length} tugas
                          {s.updatedAt ? ` · diubah ${formatDateShort(s.updatedAt)}` : ''}
                        </Text>
                      </View>
                      <TouchableOpacity
                        onPress={() =>
                          Alert.alert(
                            'Hapus jadwal bersama ini?',
                            `"${s.name}" beserta semua agenda dan tugasnya akan dihapus.`,
                            [
                              { text: 'Batal', style: 'cancel' },
                              {
                                text: 'Ya, hapus',
                                style: 'destructive',
                                onPress: () => deleteSharedSchedule(s.id),
                              },
                            ],
                          )
                        }
                        hitSlop={8}
                        accessibilityLabel={`Hapus jadwal ${s.name}`}>
                        <Trash2 size={18} color={theme.danger} />
                      </TouchableOpacity>
                    </Card>
                  </TouchableOpacity>
                ))
              )}
            </>
          ) : null}

          {view === 'imported' ? (
            <>
              {importedSchedules.length === 0 ? (
                <EmptyState
                  icon={<Users size={40} color={theme.muted} />}
                  title="Belum ada jadwal yang dibagikan"
                  subtitle="Minta pemilik jadwal membagikan tautannya, lalu buka tautan itu di HP ini — jadwalnya akan muncul di sini."
                />
              ) : (
                importedSchedules.map((s) => (
                  <TouchableOpacity
                    key={s.id}
                    onPress={() => {
                      setImportedId(s.id);
                      setView('importedTable');
                    }}
                    activeOpacity={0.85}>
                    <Card style={styles.frame}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.frameTitle, { color: theme.text }]}>{s.name}</Text>
                        <Text style={[styles.frameSub, { color: theme.muted }]}>
                          dibagikan oleh {s.sharedBy}
                        </Text>
                        <Text style={[styles.frameMeta, { color: theme.muted }]}>
                          {s.agenda.length} agenda · {s.tasks.length} tugas
                          {s.importedAt ? ` · diimpor ${formatDateShort(s.importedAt)}` : ''}
                        </Text>
                      </View>
                      <TouchableOpacity
                        onPress={() =>
                          Alert.alert(
                            'Hapus jadwal ini dari daftar?',
                            `"${s.name}" akan dihapus dari daftar jadwal yang dibagikan. Kamu bisa mengimpornya lagi dari tautan yang sama.`,
                            [
                              { text: 'Batal', style: 'cancel' },
                              {
                                text: 'Ya, hapus',
                                style: 'destructive',
                                onPress: () => deleteImportedSchedule(s.id),
                              },
                            ],
                          )
                        }
                        hitSlop={8}
                        accessibilityLabel={`Hapus jadwal ${s.name}`}>
                        <Trash2 size={18} color={theme.danger} />
                      </TouchableOpacity>
                    </Card>
                  </TouchableOpacity>
                ))
              )}
            </>
          ) : null}
          {view === 'importedTable' && !viewingImported ? (
            <EmptyState
              icon={<Users size={40} color={theme.muted} />}
              title="Jadwal tidak ditemukan"
              subtitle="Jadwal ini mungkin sudah dihapus dari daftar."
            />
          ) : null}
          <View style={{ height: 24 }} />
        </ScrollView>
      )}

      {/* Pop-up buat jadwal baru — nama wajib diisi */}
      <CenteredModal visible={createOpen} onClose={() => setCreateOpen(false)}>
        <Text style={[styles.modalTitle, { color: theme.text }]}>Buat jadwal bersama</Text>
        <Text style={[styles.modalSub, { color: theme.muted }]}>
          Beri nama jadwalnya dulu. Agenda dan tugas diisi setelah ini, di
          halaman editor.
        </Text>
        <TextInput
          style={[styles.input, inputStyle]}
          placeholder="Nama jadwal, contoh: Jadwal UAS Kelompok 3"
          placeholderTextColor={theme.muted}
          value={newName}
          onChangeText={setNewName}
          onSubmitEditing={submitCreate}
          returnKeyType="done"
        />
        <PrimaryButton label="Buat jadwal" onPress={submitCreate} />
      </CenteredModal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flex: 1, paddingHorizontal: 16 },
  card: { marginTop: 8 },
  head: { alignItems: 'center', flexDirection: 'row', gap: 8, marginBottom: 8 },
  title: { fontSize: 15, fontFamily: FONT.bold },
  body: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 19, marginTop: 4 },
  optionCard: {
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    marginTop: 12,
    padding: 16,
  },
  optionTitle: { fontSize: 15, fontFamily: FONT.bold },
  optionSub: { fontFamily: FONT.regular, fontSize: 12, marginTop: 2 },
  frame: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  frameTitle: { fontSize: 15, fontFamily: FONT.bold },
  frameSub: { fontFamily: FONT.regular, fontSize: 13, marginTop: 2 },
  frameMeta: { fontFamily: FONT.regular, fontSize: 11, marginTop: 4 },
  modalTitle: { fontSize: 17, fontFamily: FONT.bold, marginBottom: 8 },
  modalSub: { fontFamily: FONT.regular, fontSize: 13, marginBottom: 12 },
  input: {
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
});
