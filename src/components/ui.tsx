import React from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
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

export function OwlAvatar({ size = 44 }: { size?: number }) {
  return (
    <View
      style={[
        styles.owl,
        { width: size, height: size, borderRadius: size / 2 },
      ]}>
      <Text style={{ fontSize: size * 0.55 }}>🦉</Text>
    </View>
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

export function SectionTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  const { theme } = useTheme();
  return (
    <View style={styles.sectionTitle}>
      <Text style={[styles.sectionTitleText, { color: theme.text }]}>{title}</Text>
      {subtitle ? (
        <Text style={[styles.sectionSubtitle, { color: theme.muted }]}>{subtitle}</Text>
      ) : null}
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
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  sectionTitle: { marginBottom: 10, marginTop: 20 },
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
