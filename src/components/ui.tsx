import React from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { CATEGORY_COLORS } from '../types';
import type { Category, Priority } from '../types';

export const BLUE = '#2668E8';
export const YELLOW = '#FFC531';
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
  return <View style={[styles.card, style]}>{children}</View>;
}

export function SectionTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View style={styles.sectionTitle}>
      <Text style={styles.sectionTitleText}>{title}</Text>
      {subtitle ? <Text style={styles.sectionSubtitle}>{subtitle}</Text> : null}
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
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <TouchableOpacity
      style={[styles.button, disabled ? styles.buttonDisabled : undefined]}
      onPress={onPress}
      disabled={disabled}>
      <Text style={styles.buttonText}>{label}</Text>
    </TouchableOpacity>
  );
}

export function EmptyState({ emoji, title, subtitle }: { emoji: string; title: string; subtitle: string }) {
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyEmoji}>{emoji}</Text>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptySubtitle}>{subtitle}</Text>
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
    backgroundColor: CARD,
    borderColor: BORDER,
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  sectionTitle: { marginBottom: 10, marginTop: 20 },
  sectionTitleText: { color: NAVY, fontSize: 18, fontWeight: '800' },
  sectionSubtitle: { color: MUTED, fontSize: 13, marginTop: 2 },
  chip: {
    alignItems: 'center',
    borderRadius: 999,
    flexDirection: 'row',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  chipDot: { borderRadius: 4, height: 8, marginRight: 5, width: 8 },
  chipText: { fontSize: 11, fontWeight: '700' },
  priority: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  priorityText: { fontSize: 11, fontWeight: '700' },
  button: {
    alignItems: 'center',
    backgroundColor: BLUE,
    borderRadius: 12,
    paddingVertical: 13,
  },
  buttonDisabled: { opacity: 0.5 },
  buttonText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  empty: { alignItems: 'center', paddingVertical: 32 },
  emptyEmoji: { fontSize: 40 },
  emptyTitle: { color: NAVY, fontSize: 16, fontWeight: '700', marginTop: 8 },
  emptySubtitle: { color: MUTED, fontSize: 13, marginTop: 4, textAlign: 'center' },
});
