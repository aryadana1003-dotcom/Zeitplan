import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../lib/store';
import { FONT, OwlImage, PrimaryButton } from '../components/ui';

/** Onboarding tamu: isi nama/username supaya Mister Owl bisa menyapa. */
export default function GuestNameScreen({ onSubmit }: { onSubmit: (name: string) => void }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const [name, setName] = useState('');

  return (
    <View
      style={[
        styles.root,
        { backgroundColor: theme.bg, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 },
      ]}>
      <View style={styles.hero}>
        <OwlImage size={110} />
        <Text style={[styles.title, { color: theme.text }]}>Kenalan dulu yuk!</Text>
        <Text style={[styles.sub, { color: theme.muted }]}>
          Kamu masuk tanpa akun. Isi nama atau username supaya Mister Owl
          bisa menyapamu dengan benar. Nama ini bisa diganti di Profil
          (maks. 1x seminggu).
        </Text>
      </View>

      <View style={styles.body}>
        <Text style={[styles.label, { color: theme.muted }]}>Nama / username</Text>
        <TextInput
          style={[
            styles.input,
            { backgroundColor: theme.inputBg, borderColor: theme.border, color: theme.text },
          ]}
          placeholder="Contoh: Arya"
          placeholderTextColor={theme.muted}
          value={name}
          onChangeText={setName}
          autoCapitalize="words"
          returnKeyType="done"
          onSubmitEditing={() => {
            if (name.trim()) onSubmit(name.trim());
          }}
        />
        <PrimaryButton label="Lanjut ke beranda" onPress={() => onSubmit(name.trim())} disabled={!name.trim()} />
        <Text style={[styles.note, { color: theme.muted }]}>
          Nanti kamu tetap bisa login dengan Google dari menu Akun di Profil.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 24 },
  hero: { alignItems: 'center', marginTop: 12 },
  title: { fontSize: 24, fontFamily: FONT.bold, marginTop: 14, textAlign: 'center' },
  sub: { fontFamily: FONT.regular, fontSize: 14, lineHeight: 21, marginTop: 10, textAlign: 'center' },
  body: { flex: 1, justifyContent: 'flex-end' },
  label: { fontFamily: FONT.bold, fontSize: 13, marginBottom: 6 },
  input: {
    borderRadius: 12,
    borderWidth: 1,
    fontFamily: FONT.regular,
    fontSize: 16,
    marginBottom: 14,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  note: { fontFamily: FONT.regular, fontSize: 12, marginTop: 12, textAlign: 'center' },
});
