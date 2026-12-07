/**
 * Ikon aplikasi Zeitplan.
 *
 * Set utama: lucide-react-native (lisensi ISC) — ikon vektor garis yang
 * konsisten di semua layar. MaterialIcons dari @expo/vector-icons
 * (ikon Material Icons berlisensi Apache-2.0, paketnya MIT) dipakai di
 * tempat yang cocok: tombol pengaturan di header dan ikon pengingat.
 */
import React from 'react';
import {
  CalendarDays,
  Home,
  ListChecks,
  NotebookPen,
  User,
} from 'lucide-react-native';
import { MaterialIcons } from '@expo/vector-icons';

export type TabKey = 'today' | 'schedule' | 'tasks' | 'notes' | 'profile';

const TAB_ICONS = {
  today: Home,
  schedule: CalendarDays,
  tasks: ListChecks,
  notes: NotebookPen,
  profile: User,
} as const;

export function TabIcon({
  tab,
  size = 22,
  color,
}: {
  tab: TabKey;
  size?: number;
  color: string;
}) {
  const Icon = TAB_ICONS[tab];
  return <Icon size={size} color={color} />;
}

/** Pembungkus MaterialIcons agar pemakaiannya konsisten. */
export function MaterialIcon({
  name,
  size = 22,
  color,
}: {
  name: React.ComponentProps<typeof MaterialIcons>['name'];
  size?: number;
  color: string;
}) {
  return <MaterialIcons name={name} size={size} color={color} />;
}
