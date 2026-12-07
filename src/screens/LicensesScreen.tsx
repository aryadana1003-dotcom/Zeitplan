import React, { useState } from 'react';
import { Linking, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ChevronLeft, ChevronRight, Library, Shapes, Type } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../lib/store';
import { FONT } from '../lib/theme';
import { Card, SectionTitle } from '../components/ui';
import { LICENSE_GROUPS, NO_ML_NOTE } from '../data/licenses';

const GROUP_ICONS = {
  libraries: Library,
  fonts: Type,
  icons: Shapes,
} as const;

/** Layar "Lisensi sumber terbuka", seperti di Auvalys. */
export default function LicensesScreen({ onBack }: { onBack: () => void }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState<string | null>(null);

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8 }]}>
      <View style={styles.header}>
        <TouchableOpacity
          style={[styles.backButton, { backgroundColor: theme.card, borderColor: theme.border }]}
          onPress={onBack}
          accessibilityLabel="Kembali">
          <ChevronLeft size={22} color={theme.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.text }]}>Lisensi sumber terbuka</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={[styles.intro, { color: theme.muted }]}>
          Zeitplan memakai karya sumber terbuka berikut, masing-masing dengan lisensinya sendiri.
        </Text>

        {LICENSE_GROUPS.map((group) => {
          const GroupIcon = GROUP_ICONS[group.id as keyof typeof GROUP_ICONS] ?? Library;
          return (
            <View key={group.id}>
              <SectionTitle title={group.title} />
              <Card style={styles.groupCard}>
                {group.items.map((item, idx) => {
                  const key = `${group.id}:${item.name}`;
                  const isOpen = open === key;
                  return (
                    <View key={key}>
                      {idx > 0 ? <View style={[styles.divider, { backgroundColor: theme.border }]} /> : null}
                      <TouchableOpacity
                        style={styles.itemRow}
                        onPress={() => setOpen(isOpen ? null : key)}
                        accessibilityState={{ expanded: isOpen }}>
                        <GroupIcon size={18} color={theme.muted} />
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.itemName, { color: theme.text }]}>{item.name}</Text>
                          <Text style={[styles.itemLicense, { color: theme.muted }]}>
                            {item.license}
                            {item.version ? ` · ${item.version}` : ''}
                          </Text>
                        </View>
                        <ChevronRight
                          size={18}
                          color={theme.muted}
                          style={isOpen ? { transform: [{ rotate: '90deg' }] } : undefined}
                        />
                      </TouchableOpacity>
                      {isOpen ? (
                        <View style={[styles.detail, { backgroundColor: theme.inputBg }]}>
                          <Text style={[styles.detailText, { color: theme.text }]}>{item.description}</Text>
                          <Text style={[styles.detailLabel, { color: theme.muted }]}>Lisensi</Text>
                          <Text style={[styles.detailText, { color: theme.text }]}>{item.licenseSummary}</Text>
                          <TouchableOpacity onPress={() => Linking.openURL(item.source)}>
                            <Text style={[styles.detailSource, { color: theme.accent }]}>{item.source}</Text>
                          </TouchableOpacity>
                        </View>
                      ) : null}
                    </View>
                  );
                })}
              </Card>
            </View>
          );
        })}

        <Card style={styles.noteCard}>
          <Text style={[styles.noteText, { color: theme.muted }]}>{NO_ML_NOTE}</Text>
        </Card>
        <View style={{ height: insets.bottom + 24 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 16 },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingBottom: 8,
  },
  backButton: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  headerTitle: { fontFamily: FONT.bold, fontSize: 18 },
  scroll: { flex: 1 },
  intro: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 19, marginBottom: 4 },
  groupCard: { gap: 0, paddingHorizontal: 14, paddingVertical: 6 },
  divider: { height: 1, marginVertical: 2 },
  itemRow: { alignItems: 'center', flexDirection: 'row', gap: 10, paddingVertical: 11 },
  itemName: { fontFamily: FONT.bold, fontSize: 14 },
  itemLicense: { fontFamily: FONT.regular, fontSize: 12, marginTop: 2 },
  detail: { borderRadius: 10, gap: 6, marginBottom: 10, padding: 12 },
  detailText: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 19 },
  detailLabel: { fontFamily: FONT.bold, fontSize: 12, marginTop: 4 },
  detailSource: { fontFamily: FONT.regular, fontSize: 12 },
  noteCard: { marginTop: 20 },
  noteText: { fontFamily: FONT.regular, fontSize: 13, lineHeight: 19 },
});
