import { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, TextInputProps, View, ViewStyle } from 'react-native';
import { c } from './theme';

export function Btn({ label, onPress, kind = 'plain', disabled, style, big }: {
  label: string; onPress: () => void; kind?: 'plain' | 'dark' | 'red' | 'green'; disabled?: boolean; style?: ViewStyle; big?: boolean;
}) {
  const bg = { plain: c.bg, dark: c.text, red: c.red, green: c.green }[kind];
  const fg = kind === 'plain' ? c.text : '#fff';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [s.btn, big && s.btnBig, { backgroundColor: bg, borderColor: kind === 'plain' ? c.border : bg, opacity: disabled ? 0.35 : pressed ? 0.75 : 1 }, style]}
    >
      <Text style={[s.btnTxt, big && { fontSize: 19 }, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

export function Chip({ label, on, onPress, badge }: { label: string; on?: boolean; onPress: () => void; badge?: number }) {
  return (
    <Pressable onPress={onPress} style={[s.chip, on && s.chipOn]}>
      <Text style={[s.chipTxt, on && { color: '#fff' }]}>{label}</Text>
      {!!badge && (
        <View style={[s.badge, on && { backgroundColor: '#fff' }]}>
          <Text style={[s.badgeTxt, on && { color: c.text }]}>{badge}</Text>
        </View>
      )}
    </Pressable>
  );
}

export function Sheet({ visible, onClose, children, title }: { visible: boolean; onClose: () => void; children: ReactNode; title?: string }) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} supportedOrientations={['portrait', 'landscape']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={s.sheet}>
          {!!title && <Text style={s.sheetTitle}>{title}</Text>}
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 8 }}>
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function Field(p: TextInputProps & { label?: string }) {
  return (
    <View style={{ gap: 4, flex: (p.style as any)?.flex }}>
      {!!p.label && <Text style={s.label}>{p.label}</Text>}
      <TextInput placeholderTextColor={c.muted} {...p} style={[s.input, p.style]} />
    </View>
  );
}

export const s = StyleSheet.create({
  btn: { minHeight: 46, paddingHorizontal: 16, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  btnBig: { minHeight: 58 },
  btnTxt: { fontSize: 16, fontWeight: '700' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, minHeight: 42, borderRadius: 21, backgroundColor: c.bg, borderWidth: 1, borderColor: c.border },
  chipOn: { backgroundColor: c.text, borderColor: c.text },
  chipTxt: { fontSize: 15, fontWeight: '700', color: c.text },
  badge: { backgroundColor: c.red, borderRadius: 10, minWidth: 22, paddingHorizontal: 6, height: 20, alignItems: 'center', justifyContent: 'center' },
  badgeTxt: { color: '#fff', fontWeight: '900', fontSize: 12 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end', alignItems: 'center' },
  sheet: { width: '100%', maxWidth: 620, maxHeight: '92%', backgroundColor: c.bg, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 18, paddingBottom: 30 },
  sheetTitle: { fontSize: 20, fontWeight: '900', color: c.text, marginBottom: 10 },
  label: { fontSize: 14, fontWeight: '700', color: c.muted },
  input: { backgroundColor: c.page, borderWidth: 1, borderColor: c.border, borderRadius: 10, paddingHorizontal: 12, minHeight: 46, fontSize: 16, color: c.text },
  empty: { color: c.muted, textAlign: 'center', padding: 24, fontSize: 15 },
});
