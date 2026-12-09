import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import type { TextStyle, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ChevronLeft } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check } from 'lucide-react-native';
import { CATEGORY_COLORS, CATEGORY_COLORS_DARK, categoryColor } from '../types';
import type { Category, Priority } from '../types';
import { BLUE, BLUE_LIGHT, FONT, YELLOW } from '../lib/theme';
import { useTheme } from '../lib/store';

export { BLUE, BLUE_LIGHT, FONT, YELLOW };
/**
 * Jarak bawah yang harus disediakan tiap layar tab (Beranda, Jadwal,
 * Tugas, Catatan, Profil) di akhir ScrollView-nya, supaya item paling
 * bawah bisa di-scroll sampai kelihatan penuh DI ATAS navbar yang
 * mengambang (navbar: tinggi 72 + jarak bawah ~10 + safe-area + margin).
 * 116px cukup untuk safe-area bawah sampai ~24px (navigasi gestur).
 */
export const TAB_BAR_CLEARANCE = 116;
/**
 * Konstanta warna lama (NAVY/BG/MUTED/CARD/BORDER) sudah dihapus pada
 * ronde perbaikan desain 2026-12-07: semuanya sudah tidak dipakai di
 * layar mana pun, dan CARD = '#FFFFFF' adalah latar putih solid yang
 * tidak boleh lagi dipakai di dalam kartu.
 */

/**
 * Gambar Mister Owl asli (assets/adaptive-icon.png, PNG transparan).
 * Sejak revisi desain 2026-12-07, Mr. Owl TIDAK lagi tampil sebagai
 * karakter maskot di dalam aplikasi — ia hanya dipakai sebagai LOGO:
 * mark kecil di layar login, Tentang, dan avatar profil (placeholder).
 *
 * Mata ikon SUDAH diperbaiki (2026-12-08, terverifikasi piksel):
 * iris mata biru solid #2668E8 dan tidak ada lagi piksel transparan di
 * area mata, jadi logo terbaca solid di atas latar apa pun. Latar
 * #CBE9FD di bawah tetap dipertahankan sebagai jaring pengaman supaya
 * logo selalu terbaca di kedua tema.
 */
export const OWL_IMAGE = require('../../assets/adaptive-icon.png');

/** Logo kecil Mister Owl (mark bundar) — dipakai di login & Tentang. */
export function OwlAvatar({ size = 44 }: { size?: number }) {
  return (
    <View
      style={[
        styles.owl,
        { width: size, height: size, borderRadius: size / 2 },
      ]}>
      <Image
        source={OWL_IMAGE}
        style={{ width: size * 0.86, height: size * 0.86 }}
        resizeMode="contain"
      />
    </View>
  );
}

/** Gambar Mister Owl tanpa bingkai lingkaran (logo kecil di Tentang).
 *  Asetnya (adaptive-icon.png) adalah PNG TRANSPARAN di luar gambar
 *  burungnya; mata burungnya sendiri sudah opak (iris #2668E8,
 *  terverifikasi 2026-12-08). Gambar ini tetap ditampilkan di atas
 *  latar TERANG (#CBE9FD) supaya logo selalu terbaca di kedua tema. */
export function OwlImage({ size = 96 }: { size?: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: '#CBE9FD',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}>
      <Image
        source={OWL_IMAGE}
        style={{ width: size * 0.92, height: size * 0.92 }}
        resizeMode="contain"
      />
    </View>
  );
}

/**
 * Latar gradasi untuk seluruh layar. Dipakai sebagai root di App.tsx;
 * gradasi biru dipertahankan, tetapi TIDAK ADA lagi efek kaca/blur —
 * semua permukaan di atasnya memakai warna solid (lihat theme.ts).
 */
export function AppBackground({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: object;
}) {
  const { theme } = useTheme();
  return (
    <LinearGradient
      colors={theme.gradient as [string, string, ...string[]]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[{ flex: 1 }, style]}>
      {children}
    </LinearGradient>
  );
}

/**
 * Foto profil: tampilkan foto user (URI lokal dari galeri / foto Google)
 * bila ada, kalau tidak tampilkan logo Mister Owl kecil.
 */
export function ProfilePhoto({
  photoUri,
  size = 72,
}: {
  photoUri: string | null | undefined;
  size?: number;
}) {
  if (photoUri) {
    return (
      <Image
        source={{ uri: photoUri }}
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          borderColor: YELLOW,
          borderWidth: 2,
        }}
      />
    );
  }
  return <OwlAvatar size={size} />;
}

/** Header halaman sendiri: tombol kembali + judul, dengan safe area atas. */
export function SubPageHeader({
  title,
  onBack,
}: {
  title: string;
  onBack: () => void;
}) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.subHeader, { paddingTop: insets.top + 8 }]}>
      <TouchableOpacity
        style={[styles.backButton, { backgroundColor: theme.glass, borderColor: theme.glassBorder }]}
        onPress={onBack}
        accessibilityLabel="Kembali">
        <ChevronLeft size={22} color={theme.text} />
      </TouchableOpacity>
      <Text style={[styles.subHeaderTitle, { color: theme.text }]}>{title}</Text>
      <View style={{ width: 40 }} />
    </View>
  );
}

/**
 * Pop-up TERPUSAT (CenteredModal): semua pop-up di Zeitplan muncul di
 * tengah layar dengan animasi fade + scale, BUKAN slide dari bawah.
 * Isinya dibungkus KeyboardAvoidingView + ScrollView supaya kolom input
 * ikut naik saat keyboard HP muncul dan tombol tetap terlihat.
 */
export function CenteredModal({
  visible,
  onClose,
  children,
  wide,
  forceLight,
}: {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  /** true untuk pop-up lebar (mis. tabel mingguan) */
  wide?: boolean;
  /**
   * true = pop-up SELALU memakai palet terang (kartu putih), walau
   * aplikasi sedang mode gelap. Dipakai pop-up tabel mingguan — isinya
   * memakai palet terang eksplisit supaya chip "Terjadwal" dkk. tetap
   * terbaca (laporan arya 2026-12-08).
   */
  forceLight?: boolean;
}) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const fade = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.94)).current;
  const [show, setShow] = useState(visible);

  useEffect(() => {
    if (visible) {
      setShow(true);
      Animated.parallel([
        Animated.timing(fade, { toValue: 1, duration: 180, useNativeDriver: true }),
        Animated.spring(scale, { toValue: 1, friction: 9, tension: 140, useNativeDriver: true }),
      ]).start();
    } else {
      Animated.timing(fade, { toValue: 0, duration: 140, useNativeDriver: true }).start(
        () => {
          setShow(false);
          scale.setValue(0.94);
        },
      );
    }
  }, [visible, fade, scale]);

  if (!show) return null;

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}>
        <Animated.View style={[styles.modalOverlay, { opacity: fade }]}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            onPress={onClose}
            activeOpacity={1}
          />
          <Animated.View
            style={[
              styles.modalCard,
              wide ? styles.modalCardWide : undefined,
              {
                transform: [{ scale }],
                backgroundColor: forceLight ? '#FFFFFF' : theme.glassStrong,
                borderColor: forceLight ? '#B9CBF2' : theme.glassBorder,
                shadowColor: theme.shadow,
                paddingBottom: insets.bottom + 18,
              },
            ]}>
            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled">
              {children}
            </ScrollView>
          </Animated.View>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Alias lama — semua pemakaian sudah beralih ke CenteredModal. */
export const ModalSheet = CenteredModal;

/** Kartu solid: latar solid + border jelas (tanpa efek kaca). */
export function Card({ children, style }: { children: React.ReactNode; style?: object }) {
  const { theme } = useTheme();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: theme.card, borderColor: theme.glassBorder, shadowColor: theme.shadow },
        style,
      ]}>
      {children}
    </View>
  );
}

export function SectionTitle({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  const { theme } = useTheme();
  return (
    <View style={styles.sectionTitle}>
      <View style={{ flex: 1 }}>
        <Text style={[styles.sectionTitleText, { color: theme.text }]}>{title}</Text>
        {subtitle ? (
          <Text style={[styles.sectionSubtitle, { color: theme.muted }]}>{subtitle}</Text>
        ) : null}
      </View>
      {action}
    </View>
  );
}

export function CategoryChip({ category }: { category: Category }) {
  const color = CATEGORY_COLORS[category];
  const { theme, isDark } = useTheme();
  // Di mode gelap, teks kategori memakai varian warna yang lebih terang
  // (CATEGORY_COLORS_DARK) supaya terbaca di atas chip navy. Titik
  // warna di depan teks memakai varian yang sama — warna dasar (mis.
  // Kerja #2668E8) hampir tidak kelihatan di atas chip navy.
  const textColor = isDark ? CATEGORY_COLORS_DARK[category] : color;
  const dotColor = categoryColor(category, isDark);
  return (
    <View style={[styles.chip, { backgroundColor: theme.chipBg }]}>
      <View style={[styles.chipDot, { backgroundColor: dotColor }]} />
      <Text style={[styles.chipText, { color: textColor }]}>{category}</Text>
    </View>
  );
}

/**
 * Teks dengan garis coret EKSPLISIT (View garis), BUKAN
 * `textDecorationLine: 'line-through'`.
 *
 * Penyebab bug coretan 2026-12-08: `textDecorationLine` pada font
 * kustom (Plus Jakarta Sans) di Android tidak selalu me-render ulang
 * dengan benar saat state `done` di-toggle berulang — garis kadang
 * muncul, kadang tidak, dan tipis (1px) sehingga susah kelihatan.
 * Garis eksplisit ini dirender sebagai View yang visibilitasnya
 * dikendalikan LANGSUNG oleh prop `struck`, jadi muncul/hilangnya
 * dijamin mengikuti state. Tebal 2.5px, warna `theme.strike` (merah
 * di mode terang, kuning cerah di mode gelap), diposisikan tepat di
 * tengah tinggi teks.
 */
export function StrikeText({
  children,
  struck,
  style,
  wrapStyle,
}: {
  children: React.ReactNode;
  struck: boolean;
  style?: TextStyle | TextStyle[];
  wrapStyle?: ViewStyle | ViewStyle[];
}) {
  const { theme } = useTheme();
  return (
    <View style={[styles.strikeWrap, wrapStyle]}>
      <Text style={style}>{children}</Text>
      {struck ? (
        <View
          style={[styles.strikeLine, { backgroundColor: theme.strike }]}
          pointerEvents="none"
        />
      ) : null}
    </View>
  );
}

const PRIORITY_STYLE: Record<Priority, { label: string; bg: string; fg: string }> = {
  tinggi: { label: 'Tinggi', bg: '#FEE2E2', fg: '#B91C1C' },
  sedang: { label: 'Sedang', bg: '#FEF3C7', fg: '#B45309' },
  rendah: { label: 'Rendah', bg: '#DCFCE7', fg: '#15803D' },
};

export function PriorityBadge({ priority }: { priority: Priority }) {
  const s = PRIORITY_STYLE[priority];
  return (
    <View style={[styles.priority, { backgroundColor: s.bg }]}>
      <Text style={[styles.priorityText, { color: s.fg }]}>{s.label}</Text>
    </View>
  );
}

export function PrimaryButton({
  label,
  onPress,
  disabled,
  icon,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  icon?: React.ReactNode;
}) {
  return (
    <TouchableOpacity
      style={[styles.button, disabled ? styles.buttonDisabled : undefined]}
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.85}>
      <LinearGradient
        colors={[BLUE, BLUE_LIGHT]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.buttonGradient}>
        <View style={styles.buttonInner}>
          {icon}
          <Text style={styles.buttonText}>{label}</Text>
        </View>
      </LinearGradient>
    </TouchableOpacity>
  );
}

/** Kotak centang vektor (menggantikan emoji centang/kotak kosong). */
export function CheckBox({
  checked,
  onPress,
  size = 24,
}: {
  checked: boolean;
  onPress: () => void;
  size?: number;
}) {
  const { theme } = useTheme();
  return (
    <TouchableOpacity
      onPress={onPress}
      hitSlop={6}
      style={[
        styles.checkbox,
        {
          width: size,
          height: size,
          borderRadius: 7,
          // Border & latar khusus checkbox (bukan theme.border): di mode
          // gelap, border lama hampir tidak kelihatan di atas kartu navy.
          borderColor: checked ? BLUE : theme.checkboxBorder,
          backgroundColor: checked ? BLUE : theme.checkboxBg,
        },
      ]}>
      {checked ? <Check size={size - 8} color="#fff" strokeWidth={3} /> : null}
    </TouchableOpacity>
  );
}

export function EmptyState({
  emoji,
  icon,
  title,
  subtitle,
}: {
  emoji?: string;
  icon?: React.ReactNode;
  title: string;
  subtitle: string;
}) {
  const { theme } = useTheme();
  return (
    <View style={styles.empty}>
      {icon ? (
        <View style={styles.emptyIcon}>{icon}</View>
      ) : (
        <Text style={styles.emptyEmoji}>{emoji ?? ''}</Text>
      )}
      <Text style={[styles.emptyTitle, { color: theme.text }]}>{title}</Text>
      <Text style={[styles.emptySubtitle, { color: theme.muted }]}>{subtitle}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  owl: {
    alignItems: 'center',
    backgroundColor: '#CBE9FD',
    borderColor: YELLOW,
    borderWidth: 2,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  subHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingBottom: 8,
    paddingHorizontal: 16,
  },
  backButton: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  subHeaderTitle: { fontFamily: FONT.bold, fontSize: 18 },
  modalOverlay: {
    alignItems: 'center',
    // Lapisan gelap peredup di belakang pop-up (bukan efek kaca).
    backgroundColor: 'rgba(3,25,91,0.55)',
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  modalCard: {
    borderRadius: 24,
    borderWidth: 1,
    elevation: 16,
    maxHeight: '86%',
    paddingHorizontal: 18,
    paddingTop: 18,
    shadowOffset: { height: 8, width: 0 },
    shadowOpacity: 0.25,
    shadowRadius: 24,
    width: '100%',
  },
  modalCardWide: { maxHeight: '88%' },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    elevation: 3,
    padding: 16,
    shadowOffset: { height: 3, width: 0 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
  },
  sectionTitle: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 10, marginTop: 20 },
  sectionTitleText: { fontSize: 18, fontFamily: FONT.bold },
  sectionSubtitle: { fontFamily: FONT.regular, fontSize: 13, marginTop: 2 },
  chip: {
    alignItems: 'center',
    borderRadius: 999,
    flexDirection: 'row',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  chipDot: { borderRadius: 4, height: 8, marginRight: 5, width: 8 },
  chipText: { fontSize: 11, fontFamily: FONT.bold, lineHeight: 14 },
  /** Garis coret eksplisit untuk StrikeText (lihat komponen di atas). */
  strikeWrap: { alignSelf: 'flex-start', position: 'relative' },
  strikeLine: {
    borderRadius: 2,
    height: 2.5,
    left: 0,
    marginTop: -1.25,
    position: 'absolute',
    right: 0,
    top: '50%',
  },
  priority: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  priorityText: { fontSize: 11, fontFamily: FONT.bold },
  button: {
    borderRadius: 14,
    overflow: 'hidden',
  },
  buttonDisabled: { opacity: 0.5 },
  buttonGradient: {
    alignItems: 'center',
    paddingVertical: 13,
  },
  buttonInner: { alignItems: 'center', flexDirection: 'row', gap: 6 },
  buttonText: { color: '#fff', fontSize: 15, fontFamily: FONT.bold },
  checkbox: {
    alignItems: 'center',
    borderWidth: 2,
    justifyContent: 'center',
    marginRight: 10,
  },
  empty: { alignItems: 'center', paddingVertical: 32 },
  emptyIcon: { alignItems: 'center', justifyContent: 'center' },
  emptyEmoji: { fontFamily: FONT.regular, fontSize: 40 },
  emptyTitle: { fontSize: 16, fontFamily: FONT.bold, marginTop: 8 },
  emptySubtitle: { fontFamily: FONT.regular, fontSize: 13, marginTop: 4, textAlign: 'center' },
});
