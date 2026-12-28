// Componentes base del sistema de diseño. Las pantallas solo componen estos.
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Modal, Platform, Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { color, maxWidth, radius, space, type, type TypeName } from './theme';

export type IconName = keyof typeof Ionicons.glyphMap;
export const nativeDriver = Platform.OS !== 'web';

/** Verdadero si la persona pidió reducir el movimiento en su teléfono. */
export function useReducedMotion() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setOn).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setOn);
    return () => sub.remove();
  }, []);
  return on;
}
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export const haptic = {
  tap: () => Platform.OS !== 'web' && Haptics.selectionAsync().catch(() => {}),
  thud: () => Platform.OS !== 'web' && Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {}),
  win: () => Platform.OS !== 'web' && Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}),
};

export function Txt({ v = 'body', c = color.ink, center, style, children, lines }: { v?: TypeName; c?: string; center?: boolean; style?: StyleProp<TextStyle>; children: ReactNode; lines?: number }) {
  return <Text numberOfLines={lines} style={[type[v], { color: c }, center && { textAlign: 'center' }, style]}>{children}</Text>;
}

/** Todo lo tocable da una vibración corta. Con `lip`, la pieza tiene relieve y se hunde al presionarla. */
export function Press({ onPress, onPressIn, onPressOut, children, style, disabled, testID, quiet, lip }: {
  onPress?: () => void; onPressIn?: () => void; onPressOut?: () => void; children: ReactNode; style?: StyleProp<ViewStyle>; disabled?: boolean; testID?: string; quiet?: boolean; lip?: number;
}) {
  const s = useRef(new Animated.Value(0)).current;
  const to = (v: number) => Animated.timing(s, { toValue: v, duration: 70, useNativeDriver: nativeDriver }).start();
  const transform = lip
    ? [{ translateY: s.interpolate({ inputRange: [0, 1], outputRange: [0, lip - 1] }) }]
    : [{ scale: s.interpolate({ inputRange: [0, 1], outputRange: [1, 0.96] }) }];
  return (
    <AnimatedPressable
      testID={testID}
      disabled={disabled}
      hitSlop={6}
      onPressIn={() => { to(1); onPressIn?.(); }}
      onPressOut={() => { to(0); onPressOut?.(); }}
      onPress={() => { if (!quiet) haptic.tap(); onPress?.(); }}
      style={[style, { transform }]}
    >
      {children}
    </AnimatedPressable>
  );
}

const TONES = {
  ink: { bg: color.primary, fg: '#FFFFFF' },
  paper: { bg: color.solid, fg: color.primary },
  ghost: { bg: color.primarySoft, fg: color.primary },
  dark: { bg: color.ink, fg: '#FFFFFF' },
} as const;

/** Fondo de niebla: manchas de color difuminadas sobre la base clara. */
export function Backdrop({ tint = '#EBC4F8' }: { tint?: string }) {
  const blob = (id: string, c: string, o: number) => (
    <RadialGradient id={id} cx="50%" cy="50%" r="50%">
      <Stop offset="0" stopColor={c} stopOpacity={o} /><Stop offset="1" stopColor={c} stopOpacity={0} />
    </RadialGradient>
  );
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: color.paper }]}>
      <Svg width="100%" height="100%" viewBox="0 0 100 200" preserveAspectRatio="none">
        <Defs>{blob('b1', tint, 0.95)}{blob('b2', '#C9D4FF', 0.8)}{blob('b3', tint, 0.55)}</Defs>
        <Rect x={-45} y={-40} width={130} height={130} fill="url(#b1)" />
        <Rect x={35} y={-25} width={110} height={100} fill="url(#b2)" />
        <Rect x={-30} y={110} width={150} height={130} fill="url(#b3)" />
      </Svg>
    </View>
  );
}

export function Button({ label, icon, onPress, tone = 'ink', style, testID }: { label: string; icon?: IconName; onPress: () => void; tone?: keyof typeof TONES; style?: StyleProp<ViewStyle>; testID?: string }) {
  const t = TONES[tone];
  return (
    <Press onPress={onPress} testID={testID} style={[ui.button, { backgroundColor: t.bg }, style]}>
      {icon && <Ionicons name={icon} size={20} color={t.fg} />}
      <Txt v="button" c={t.fg}>{label}</Txt>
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
  button: { height: 54, borderRadius: radius.md, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch', paddingHorizontal: space.xxl },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: radius.pill, paddingVertical: 7, paddingHorizontal: 12, alignSelf: 'flex-start' },
  card: { borderRadius: radius.lg, padding: space.lg, borderWidth: 1, borderColor: color.edge },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.3)' },
  sheet: { backgroundColor: color.paper, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: space.xxl, paddingBottom: 36, width: '100%', maxWidth, alignSelf: 'center' },
  grabber: { width: 44, height: 5, borderRadius: 3, backgroundColor: color.line, alignSelf: 'center', marginBottom: space.lg, marginTop: -8 },
  list: { borderRadius: radius.lg, backgroundColor: color.card, paddingHorizontal: space.lg, borderWidth: 1, borderColor: color.edge },
  li: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 52, paddingVertical: space.md },
  liSep: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.line },
  page: { paddingHorizontal: space.xl, gap: space.lg, maxWidth, width: '100%', alignSelf: 'center' },
  row: { flexDirection: 'row', alignItems: 'center' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
