import React from 'react';
import {
  Image,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { ChevronLeft } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check } from 'lucide-react-native';
import { CATEGORY_COLORS } from '../types';
import type { Category, Priority } from '../types';
import { BLUE, FONT, YELLOW } from '../lib/theme';
import { useTheme } from '../lib/store';

export { BLUE, FONT, YELLOW };
export const NAVY = '#0F1E3D';
export const BG = '#F4F7FE';
export const MUTED = '#64748B';
export const CARD = '#FFFFFF';
export const BORDER = '#E2E8F0';

/**
 * Gambar Mister Owl asli (assets/adaptive-icon.png, PNG transparan) —
 * menggantikan emoji burung hantu yang dipakai di v1.
 */
export const OWL_IMAGE = require('../../assets/adaptive-icon.png');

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

/** Gambar Mister Owl tanpa bingkai lingkaran (untuk layar login dsb.). */
export function OwlImage({ size = 96 }: { size?: number }) {
  return (
    <Image
      source={OWL_IMAGE}
      style={{ width: size, height: size }}
      resizeMode="contain"
    />
  );
}

/**
 * Foto profil: tampilkan foto user (URI lokal dari galeri / foto Google)
 * bila ada, kalau tidak tampilkan Mister Owl.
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
        style={[styles.backButton, { backgroundColor: theme.card, borderColor: theme.border }]}
        onPress={onBack}
        accessibilityLabel="Kembali">
        <ChevronLeft size={22} color={theme.text} />
      </TouchableOpacity>
      <Text style={[styles.subHeaderTitle, { color: theme.text }]}>{title}</Text>
      <View style={{ width: 40 }} />
    </View>
  );
}

/** Pop-up bawah (bottom sheet) yang dipakai form tambah agenda/tugas dsb. */
export function ModalSheet({
  visible,
  onClose,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.sheetOverlay}>
        <TouchableOpacity style={styles.sheetDismiss} onPress={onClose} activeOpacity={1} />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: theme.card,
              borderColor: theme.border,
              paddingBottom: insets.bottom + 20,
            },
          ]}>
          <View style={[styles.sheetHandle, { backgroundColor: theme.border }]} />
          {children}
        </View>
      </View>
    </Modal>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: object }) {
  const { theme } = useTheme();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: theme.card, borderColor: theme.border },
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
  return (
    <View style={[styles.chip, { backgroundColor: `${color}1A` }]}>
      <View style={[styles.chipDot, { backgroundColor: color }]} />
      <Text style={[styles.chipText, { color }]}>{category}</Text>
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
      disabled={disabled}>
      <View style={styles.buttonInner}>
        {icon}
        <Text style={styles.buttonText}>{label}</Text>
      </View>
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
          borderColor: checked ? BLUE : theme.border,
          backgroundColor: checked ? BLUE : 'transparent',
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
    backgroundColor: '#DBEAFE',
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
  sheetOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(15,30,61,0.45)' },
  sheetDismiss: { flex: 1 },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderBottomWidth: 0,
    maxHeight: '88%',
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  sheetHandle: {
    alignSelf: 'center',
    borderRadius: 3,
    height: 5,
    marginBottom: 12,
    width: 44,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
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
  chipText: { fontSize: 11, fontFamily: FONT.bold },
  priority: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  priorityText: { fontSize: 11, fontFamily: FONT.bold },
  button: {
    alignItems: 'center',
    backgroundColor: BLUE,
    borderRadius: 12,
    paddingVertical: 13,
  },
  buttonDisabled: { opacity: 0.5 },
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
