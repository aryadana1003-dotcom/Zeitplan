import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Check, Monitor, Moon, Sun } from 'lucide-react-native';
import { useTheme } from '../lib/store';
import type { ThemeMode } from '../lib/theme';
import { Card, FONT, SubPageHeader } from '../components/ui';

/**
 * Ikon opsi disimpan sebagai KOMPONEN (bukan elemen jadi) supaya
 * warnanya bisa mengikuti tema saat di-render — ikon biru BLUE tidak
 * terbaca di mode gelap, jadi di-render dengan `theme.accent`.
 */
type ThemeIcon = React.ComponentType<{ size?: number | string; color?: string }>;

const THEME_OPTIONS: {
  mode: ThemeMode;
  label: string;
  desc: string;
  icon: ThemeIcon;
}[] = [
  { mode: 'light', label: 'Terang', desc: 'Tampilan terang', icon: Sun },
  { mode: 'dark', label: 'Gelap', desc: 'Nyaman di malam hari', icon: Moon },
  { mode: 'system', label: 'Sistem', desc: 'Mengikuti pengaturan HP', icon: Monitor },
];

export default function ThemeScreen({ onBack }: { onBack: () => void }) {
  const { theme, themeMode, setThemeMode } = useTheme();
  return (
    <View style={styles.root}>
      <SubPageHeader title="Tema aplikasi" onBack={onBack} />
      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={[styles.intro, { color: theme.muted }]}>
          Pilih tampilan Zeitplan. Pilihanmu tersimpan di HP ini.
        </Text>
        <Card style={styles.card}>
          {THEME_OPTIONS.map((opt) => {
            const active = themeMode === opt.mode;
            return (
              <TouchableOpacity
                key={opt.mode}
                style={[
                  styles.themeRow,
                  {
                    backgroundColor: active ? theme.blueSoft : 'transparent',
                    borderColor: active ? theme.accent : theme.border,
                  },
                ]}
                onPress={() => setThemeMode(opt.mode)}
                accessibilityState={{ selected: active }}>
                {opt.icon ? <opt.icon size={20} color={theme.accent} /> : null}
                <View style={{ flex: 1 }}>
                  <Text style={[styles.themeLabel, { color: theme.text }]}>{opt.label}</Text>
                  <Text style={[styles.themeDesc, { color: theme.muted }]}>{opt.desc}</Text>
                </View>
                {active ? <Check size={20} color={theme.accent} strokeWidth={3} /> : null}
              </TouchableOpacity>
            );
          })}
        </Card>
        <View style={{ height: 24 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flex: 1, paddingHorizontal: 16 },
  intro: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 19, marginBottom: 12 },
  card: { gap: 8 },
  themeRow: {
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  themeLabel: { fontSize: 14, fontFamily: FONT.bold },
  themeDesc: { fontFamily: FONT.regular, fontSize: 12, marginTop: 1 },
});
