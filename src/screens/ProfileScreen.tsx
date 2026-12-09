import React, { useState } from 'react';
import {
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import {
  Camera,
  ChevronRight,
  Database,
  ListChecks,
  NotebookPen,
  Palette,
  Pencil,
  Settings2,
  Share2,
  Info,
  User,
} from 'lucide-react-native';
import { FlameIcon } from '../components/FlameIcon';
import { useTheme, useZeitplan } from '../lib/store';
import { BLUE, Card, FONT, CenteredModal, PrimaryButton, ProfilePhoto, SectionTitle, TAB_BAR_CLEARANCE } from '../components/ui';

export type ProfilePage = 'theme' | 'account' | 'sharing' | 'storage' | 'settings' | 'about';

/**
 * Ikon menu disimpan sebagai KOMPONEN (bukan elemen jadi) supaya
 * warnanya bisa mengikuti tema saat di-render di dalam komponen —
 * ikon biru BLUE (#1951fc) tidak terbaca di mode gelap, jadi di-render
 * dengan `theme.accent` (biru terang di mode gelap).
 */
type MenuIcon = React.ComponentType<{ size?: number | string; color?: string }>;

const MENU: {
  page: ProfilePage;
  label: string;
  desc: string;
  icon: MenuIcon;
}[] = [
  { page: 'theme', label: 'Tema aplikasi', desc: 'Terang, gelap, atau mengikuti HP', icon: Palette },
  { page: 'account', label: 'Akun & Sinkronisasi', desc: 'Info akun & logout', icon: User },
  { page: 'sharing', label: 'Berbagi jadwal', desc: 'Bagikan jadwal lewat tautan', icon: Share2 },
  { page: 'storage', label: 'Penyimpanan & Data', desc: 'Ukuran, ekspor, dan hapus data', icon: Database },
  { page: 'settings', label: 'Pengaturan', desc: 'Notifikasi, pengingat, pembaruan', icon: Settings2 },
  { page: 'about', label: 'Tentang Zeitplan', desc: 'Versi, pengembang & traktir admin', icon: Info },
];

/**
 * Profil: foto bisa diganti dari galeri (dengan crop manual),
 * username bisa diganti maks. 1x seminggu, lalu menu halaman sendiri.
 * Kartu statistik bisa DITEKAN: streak → pop-up statistik streak,
 * tugas selesai → layar Tugas (filter Selesai), catatan → layar Catatan.
 */
export default function ProfileScreen({
  onOpenPage,
  onOpenStreakStats,
  onOpenTasksDone,
  onOpenNotes,
}: {
  onOpenPage: (page: ProfilePage) => void;
  onOpenStreakStats: () => void;
  onOpenTasksDone: () => void;
  onOpenNotes: () => void;
}) {
  const { state, account, streak, setUserName, setProfilePhoto } = useZeitplan();
  const { theme } = useTheme();
  const doneCount = state.tasks.filter((t) => t.done).length;
  const [nameModal, setNameModal] = useState(false);
  const [newName, setNewName] = useState('');
  // Foto profil BESAR (revisi v2.1.2, permintaan arya): ketuk foto
  // menampilkan foto besar; foto HANYA bisa diganti lewat tombol kamera
  // kecil di kanan bawah (sebelumnya ketuk foto langsung membuka pemilih).
  const [photoViewerOpen, setPhotoViewerOpen] = useState(false);

  const pickPhoto = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (perm.status !== 'granted') {
      Alert.alert(
        'Izin galeri dibutuhkan',
        'Izinkan Zeitplan mengakses galeri supaya kamu bisa memilih foto profil.',
      );
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      // allowsEditing: user bisa memotong/menyesuaikan ukuran foto sendiri.
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) {
      setProfilePhoto(result.assets[0].uri);
    }
  };

  const saveName = () => {
    const clean = newName.trim();
    if (!clean) {
      Alert.alert('Username kosong', 'Isi dulu username barunya.');
      return;
    }
    const res = setUserName(clean);
    if (!res.ok) {
      Alert.alert(
        'Belum bisa ganti username',
        `Username hanya bisa diganti 1x seminggu. Kamu bisa ganti lagi pada ${res.nextAllowed ?? 'minggu depan'}.`,
      );
      return;
    }
    setNameModal(false);
    setNewName('');
  };

  return (
    <ScrollView style={styles.root} showsVerticalScrollIndicator={false}>
      <View style={styles.profileHead}>
        <View style={styles.photoWrap}>
          <TouchableOpacity
            onPress={() => {
              if (account?.photoUri) setPhotoViewerOpen(true);
            }}
            accessibilityLabel="Lihat foto profil"
            activeOpacity={account?.photoUri ? 0.8 : 1}>
            <ProfilePhoto photoUri={account?.photoUri} size={88} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.cameraBadge, { backgroundColor: BLUE }]}
            onPress={pickPhoto}
            accessibilityLabel="Ganti foto profil">
            <Camera size={14} color="#fff" />
          </TouchableOpacity>
        </View>
        <View style={styles.nameRow}>
          <Text style={[styles.name, { color: theme.text }]}>{account?.name ?? state.userName}</Text>
          <TouchableOpacity
            onPress={() => {
              setNewName(account?.name ?? state.userName);
              setNameModal(true);
            }}
            accessibilityLabel="Ubah username">
            <Pencil size={16} color={theme.accent} />
          </TouchableOpacity>
        </View>
        <Text style={[styles.tagline, { color: theme.muted }]}>
          {account?.mode === 'google'
            ? `Login dengan Google${account.email ? ` · ${account.email}` : ''}`
            : 'Masuk tanpa akun (tamu)'}
        </Text>
        <Text style={[styles.tagline, { color: theme.muted }]}>Ketuk foto untuk melihatnya · ganti lewat tombol kamera</Text>
      </View>

      <View style={styles.statsRow}>
        <TouchableOpacity
          style={{ flex: 1 }}
          onPress={onOpenStreakStats}
          activeOpacity={0.8}
          accessibilityLabel="Lihat statistik streak">
          <Card style={styles.stat}>
            <FlameIcon streak={streak} size={20} />
            <Text style={[styles.statNumber, { color: theme.text }]}>{streak}</Text>
            <Text style={[styles.statLabel, { color: theme.muted }]}>hari streak</Text>
          </Card>
        </TouchableOpacity>
        <TouchableOpacity
          style={{ flex: 1 }}
          onPress={onOpenTasksDone}
          activeOpacity={0.8}
          accessibilityLabel="Lihat tugas selesai">
          <Card style={styles.stat}>
            <ListChecks size={20} color={theme.accent} />
            <Text style={[styles.statNumber, { color: theme.text }]}>{doneCount}</Text>
            <Text style={[styles.statLabel, { color: theme.muted }]}>tugas selesai</Text>
          </Card>
        </TouchableOpacity>
        <TouchableOpacity
          style={{ flex: 1 }}
          onPress={onOpenNotes}
          activeOpacity={0.8}
          accessibilityLabel="Buka layar catatan">
          <Card style={styles.stat}>
            <NotebookPen size={20} color={theme.accent} />
            <Text style={[styles.statNumber, { color: theme.text }]}>
              {state.notes.filter((n) => !n.deletedAt).length}
            </Text>
            <Text style={[styles.statLabel, { color: theme.muted }]}>catatan</Text>
          </Card>
        </TouchableOpacity>
      </View>

      <SectionTitle title="Menu" />
      <Card style={styles.menuCard}>
        {MENU.map((item, idx) => (
          <View key={item.page}>
            {idx > 0 ? <View style={[styles.divider, { backgroundColor: theme.border }]} /> : null}
            <TouchableOpacity style={styles.menuRow} onPress={() => onOpenPage(item.page)}>
              <item.icon size={20} color={theme.accent} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.menuLabel, { color: theme.text }]}>{item.label}</Text>
                <Text style={[styles.menuDesc, { color: theme.muted }]}>{item.desc}</Text>
              </View>
              <ChevronRight size={18} color={theme.muted} />
            </TouchableOpacity>
          </View>
        ))}
      </Card>
      {/* Jarak bawah supaya menu paling bawah bisa di-scroll sampai
          kelihatan penuh di atas navbar yang mengambang. */}
      <View style={{ height: TAB_BAR_CLEARANCE }} />

      {/* Pop-up ganti username (maks. 1x seminggu) */}
      <CenteredModal visible={nameModal} onClose={() => setNameModal(false)}>
        <Text style={[styles.modalTitle, { color: theme.text }]}>Ubah username</Text>
        <Text style={[styles.modalSub, { color: theme.muted }]}>
          Username hanya bisa diganti 1x seminggu.
        </Text>
        <TextInput
          style={[
            styles.input,
            { backgroundColor: theme.inputBg, borderColor: theme.border, color: theme.text },
          ]}
          placeholder="Username baru"
          placeholderTextColor={theme.muted}
          value={newName}
          onChangeText={setNewName}
          autoCapitalize="none"
        />
        <PrimaryButton label="Simpan username" onPress={saveName} />
      </CenteredModal>

      {/* Foto profil BESAR: ketuk foto -> tampil besar, ketuk di luar
          untuk menutup. Tombol kembali Android juga menutupnya
          (CenteredModal -> onRequestClose). */}
      <CenteredModal visible={photoViewerOpen} onClose={() => setPhotoViewerOpen(false)}>
        {account?.photoUri ? (
          <Image
            source={{ uri: account.photoUri }}
            style={styles.photoLarge}
            resizeMode="contain"
          />
        ) : null}
        <Text style={[styles.photoViewerHint, { color: theme.muted }]}>
          Ketuk di luar foto untuk menutup
        </Text>
      </CenteredModal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 16 },
  profileHead: { alignItems: 'center', marginTop: 16 },
  photoWrap: { position: 'relative' },
  photoLarge: { borderRadius: 16, height: 320, width: '100%' },
  photoViewerHint: { fontFamily: FONT.regular, fontSize: 12, marginTop: 10, textAlign: 'center' },
  cameraBadge: {
    alignItems: 'center',
    borderRadius: 999,
    bottom: 0,
    height: 26,
    justifyContent: 'center',
    position: 'absolute',
    right: 0,
    width: 26,
  },
  nameRow: { alignItems: 'center', flexDirection: 'row', gap: 8, marginTop: 10 },
  name: { fontSize: 22, fontFamily: FONT.bold },
  tagline: { fontFamily: FONT.regular, fontSize: 13, marginTop: 2, textAlign: 'center' },
  statsRow: { flexDirection: 'row', gap: 10, marginTop: 16 },
  stat: { alignItems: 'center', flex: 1, gap: 4, padding: 14 },
  statNumber: { fontSize: 17, fontFamily: FONT.bold },
  statLabel: { fontFamily: FONT.regular, fontSize: 11, marginTop: 2 },
  menuCard: { paddingHorizontal: 14, paddingVertical: 6 },
  divider: { height: 1 },
  menuRow: { alignItems: 'center', flexDirection: 'row', gap: 10, paddingVertical: 12 },
  menuLabel: { fontFamily: FONT.bold, fontSize: 14 },
  menuDesc: { fontFamily: FONT.regular, fontSize: 12, marginTop: 2 },
  modalTitle: { fontSize: 17, fontFamily: FONT.bold, marginBottom: 6 },
  modalSub: { fontFamily: FONT.regular, fontSize: 13, marginBottom: 12 },
  input: {
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
});
