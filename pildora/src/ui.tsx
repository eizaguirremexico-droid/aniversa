// Componentes base del sistema de diseño. Las pantallas solo componen estos.
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useRef, type ReactNode } from 'react';
import { Animated, Modal, Platform, Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { color, maxWidth, radius, shadow, space, type, type TypeName } from './theme';

export type IconName = keyof typeof Ionicons.glyphMap;
export const nativeDriver = Platform.OS !== 'web';
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export const haptic = {
  tap: () => Platform.OS !== 'web' && Haptics.selectionAsync().catch(() => {}),
  thud: () => Platform.OS !== 'web' && Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {}),
  win: () => Platform.OS !== 'web' && Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}),
};

export function Txt({ v = 'body', c = color.ink, center, style, children, lines }: { v?: TypeName; c?: string; center?: boolean; style?: StyleProp<TextStyle>; children: ReactNode; lines?: number }) {
  return <Text numberOfLines={lines} style={[type[v], { color: c }, center && { textAlign: 'center' }, style]}>{children}</Text>;
}

/** Todo lo tocable se encoge un poco al presionarlo y da una vibración corta. */
export function Press({ onPress, onPressIn, onPressOut, children, style, disabled, testID, quiet }: {
  onPress?: () => void; onPressIn?: () => void; onPressOut?: () => void; children: ReactNode; style?: StyleProp<ViewStyle>; disabled?: boolean; testID?: string; quiet?: boolean;
}) {
  const s = useRef(new Animated.Value(1)).current;
  const to = (v: number) => Animated.spring(s, { toValue: v, useNativeDriver: nativeDriver, speed: 40, bounciness: 8 }).start();
  return (
    <AnimatedPressable
      testID={testID}
      disabled={disabled}
      hitSlop={6}
      onPressIn={() => { to(0.95); onPressIn?.(); }}
      onPressOut={() => { to(1); onPressOut?.(); }}
      onPress={() => { if (!quiet) haptic.tap(); onPress?.(); }}
      style={[style, { transform: [{ scale: s }] }]}
    >
      {children}
    </AnimatedPressable>
  );
}

export function Button({ label, icon, onPress, tone = 'ink', style, testID }: { label: string; icon?: IconName; onPress: () => void; tone?: 'ink' | 'paper' | 'ghost'; style?: StyleProp<ViewStyle>; testID?: string }) {
  const bg = tone === 'ink' ? color.ink : tone === 'paper' ? color.paper : 'transparent';
  const fg = tone === 'ink' ? color.paper : color.ink;
  return (
    <Press onPress={onPress} testID={testID} style={[ui.button, { backgroundColor: bg }, tone === 'ghost' && { borderWidth: 2, borderColor: color.ink }, style]}>
      {icon && <Ionicons name={icon} size={20} color={fg} />}
      <Txt v="button" c={fg}>{label}</Txt>
    </Press>
  );
}

export function Chip({ label, icon, bg = color.fill, fg = color.ink, onPress }: { label: string; icon?: IconName; bg?: string; fg?: string; onPress?: () => void }) {
  const inner = (
    <>
      {icon && <Ionicons name={icon} size={14} color={fg} />}
      <Txt v="chip" c={fg}>{label}</Txt>
    </>
  );
  return onPress ? <Press onPress={onPress} style={[ui.chip, { backgroundColor: bg }]}>{inner}</Press> : <View style={[ui.chip, { backgroundColor: bg }]}>{inner}</View>;
}

export function IconBtn({ name, onPress, bg = color.fill, fg = color.ink, size = 44, testID }: { name: IconName; onPress: () => void; bg?: string; fg?: string; size?: number; testID?: string }) {
  return (
    <Press onPress={onPress} testID={testID} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={name} size={size * 0.5} color={fg} />
    </Press>
  );
}

export function Card({ children, style, bg = color.card }: { children: ReactNode; style?: StyleProp<ViewStyle>; bg?: string }) {
  return <View style={[ui.card, { backgroundColor: bg }, style]}>{children}</View>;
}

export function Bubble({ name, bg = color.fill, fg = color.ink, size = 40 }: { name: IconName; bg?: string; fg?: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={name} size={size * 0.5} color={fg} />
    </View>
  );
}

export function Sheet({ visible, title, onClose, children, action = 'Listo' }: { visible: boolean; title: string; onClose: () => void; children: ReactNode; action?: string | null }) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={ui.backdrop} onPress={onClose} />
      <View style={ui.sheet}>
        <View style={ui.grabber} />
        <Txt v="h1" style={{ marginBottom: space.lg }}>{title}</Txt>
        {children}
        {action && <Button label={action} onPress={onClose} style={{ marginTop: space.xl }} />}
      </View>
    </Modal>
  );
}

export const ui = StyleSheet.create({
  button: { height: 60, borderRadius: radius.pill, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch', paddingHorizontal: space.xxl },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: radius.pill, paddingVertical: 7, paddingHorizontal: 12, alignSelf: 'flex-start' },
  card: { borderRadius: radius.lg, padding: space.xl, ...shadow.card },
  backdrop: { flex: 1, backgroundColor: 'rgba(29,17,40,0.55)' },
  sheet: { backgroundColor: color.paper, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: space.xxl, paddingBottom: 36, width: '100%', maxWidth, alignSelf: 'center' },
  grabber: { width: 44, height: 5, borderRadius: 3, backgroundColor: color.line, alignSelf: 'center', marginBottom: space.lg, marginTop: -8 },
  page: { paddingHorizontal: space.xl, gap: space.lg, maxWidth, width: '100%', alignSelf: 'center' },
  row: { flexDirection: 'row', alignItems: 'center' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
