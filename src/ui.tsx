import { useState } from 'react';
import type { ReactNode } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { TextInputProps } from 'react-native';
import { Feather } from '@expo/vector-icons';

export const color = {
  green: '#153D30', deep: '#102F25', muted: '#52685D', paper: '#F7F8F4',
  white: '#FFFFFF', gold: '#C6A465', goldInk: '#79551C', line: '#DDE5DC',
  sage: '#E9F0E9', error: '#9A292F', goldSurface: '#F5E8D0', borderStrong: '#87998E',
};
export type IconName = keyof typeof Feather.glyphMap;
export const serif = Platform.select({ ios: 'Georgia', android: 'serif', default: 'serif' });

export function Icon({ name, size = 20, tint = color.green }: { name: IconName; size?: number; tint?: string }) {
  return <Feather name={name} size={size} color={tint} accessible={false} aria-hidden={true} />;
}

type ButtonTone = 'quiet' | 'danger' | 'action';

export function Button({ label, onPress, icon, secondary, disabled, tone }: {
  label: string; onPress: () => void; icon?: IconName; secondary?: boolean; disabled?: boolean; tone?: ButtonTone;
}) {
  const mobileTone = tone;
  const subtle = secondary || !!mobileTone;
  const tint = mobileTone === 'danger' ? color.error : subtle ? color.green : color.white;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.button, subtle && styles.secondary,
      mobileTone === 'quiet' && styles.quietButton, mobileTone === 'danger' && styles.quietButton,
      mobileTone === 'action' && styles.actionButton, (pressed || disabled) && styles.dim]}>
    {disabled && /…$/.test(label) ? <ActivityIndicator color={tint} />
      : icon && <Icon name={icon} size={18} tint={tint} />}
    <Text style={[styles.buttonText, { color: tint }, mobileTone === 'action' && styles.actionText]}>{label}</Text>
  </Pressable>;
}

export function IconButton({ name, label, onPress, emphasis = false }: { name: IconName; label: string; onPress: () => void; emphasis?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
    style={({ pressed }) => [styles.iconButton, emphasis && styles.emphasizedIcon, pressed && styles.dim]}>
    <Icon name={name} tint={emphasis ? color.white : color.green} />
  </Pressable>;
}

export function Field({ label, multiline, ...props }: TextInputProps & { label: string }) {
  const [focused, setFocused] = useState(false);
  return <View style={styles.field}>
    <Text style={styles.label}>{label}</Text>
    <TextInput accessibilityLabel={label} placeholderTextColor={color.muted} multiline={multiline}
      {...props} onFocus={event => { setFocused(true); props.onFocus?.(event); }}
      onBlur={event => { setFocused(false); props.onBlur?.(event); }}
      style={[styles.input, multiline && styles.multiline, focused && styles.focusedInput, props.style]} />
  </View>;
}

export function Title({ children }: { children: ReactNode }) {
  return <Text accessibilityRole="header" style={styles.title}>{children}</Text>;
}

export function Message({ children, error = false }: { children: ReactNode; error?: boolean }) {
  return <Text accessibilityRole={error ? 'alert' : undefined} accessibilityLiveRegion="polite" style={[styles.message, error && styles.error]}>{children}</Text>;
}

export function Loading() {
  return <View style={styles.loading} accessibilityRole="progressbar" accessibilityLabel="Carregando"><ActivityIndicator color={color.green} size="large" /><Text style={styles.message}>Carregando…</Text></View>;
}

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.paper },
  content: { width: '100%', maxWidth: 680, alignSelf: 'center', padding: 16, paddingBottom: 24, gap: 12 },
  narrow: { maxWidth: 500 },
  title: { fontFamily: serif, color: color.deep, fontSize: 29, lineHeight: 36 },
  message: { color: color.muted, fontSize: 15, lineHeight: 22 },
  error: { color: color.error },
  label: { fontSize: 15, fontWeight: '700', color: color.deep },
  section: { fontSize: 18, fontWeight: '700', color: color.deep },
  button: { minHeight: Platform.OS === 'ios' ? 44 : 48, justifyContent: 'center', alignItems: 'center', flexDirection: 'row', gap: 8,
    borderRadius: 9, paddingHorizontal: 14, paddingVertical: 7, backgroundColor: color.green },
  secondary: { backgroundColor: color.white, borderWidth: 1, borderColor: color.borderStrong },
  quietButton: { backgroundColor: 'transparent', borderWidth: 0, alignSelf: 'flex-start', paddingHorizontal: 8 },
  actionButton: { backgroundColor: color.sage, borderWidth: 0, justifyContent: 'flex-start', paddingHorizontal: 12 },
  actionText: { flexShrink: 1, textAlign: 'left' },
  buttonText: { color: color.white, fontSize: 15, fontWeight: '600', textAlign: 'center', flexShrink: 1 },
  secondaryText: { color: color.green },
  iconButton: { minWidth: 48, minHeight: 48, borderRadius: 8, backgroundColor: 'transparent',
    alignItems: 'center', justifyContent: 'center' },
  emphasizedIcon: { backgroundColor: color.green },
  dim: { opacity: 0.62 },
  field: { gap: 5 },
  input: { backgroundColor: color.white, borderColor: color.borderStrong, borderWidth: 1, borderRadius: 8,
    paddingHorizontal: 12, minHeight: 48, paddingVertical: 9, fontSize: 16, color: color.deep },
  focusedInput: { borderColor: color.green, borderWidth: 2, paddingHorizontal: 11, paddingVertical: 8 },
  multiline: { minHeight: 112, textAlignVertical: 'top' },
  card: { padding: 12, backgroundColor: color.white, borderColor: color.line, borderWidth: 1,
    borderRadius: 10, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  between: { justifyContent: 'space-between' },
  fill: { flex: 1 },
  loading: { flex: 1, justifyContent: 'center', minHeight: 130, alignItems: 'center', gap: 12 },
});
