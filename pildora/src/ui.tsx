// Componentes base del sistema de diseño. Las pantallas solo componen estos.
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Alert, Animated, Easing, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle, useWindowDimensions } from 'react-native';
import { color, maxWidth, radius, space, type, type TypeName } from './theme';

export type IconName = keyof typeof Ionicons.glyphMap;
/** Aviso breve. `Alert` no hace nada en el navegador. */
export const notice = (title: string, body: string) => (Platform.OS === 'web' ? (globalThis as any).alert(`${title}\n\n${body}`) : Alert.alert(title, body));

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
  // Baja rápido y regresa con rebote: se siente como un botón físico.
  const to = (v: number) => Animated.spring(s, { toValue: v, useNativeDriver: nativeDriver, speed: v ? 60 : 16, bounciness: v ? 0 : 14 }).start();
  const transform = lip
    ? [{ translateY: s.interpolate({ inputRange: [0, 1], outputRange: [0, lip - 1] }) }]
    : [{ scale: s.interpolate({ inputRange: [0, 1], outputRange: [1, 0.94] }) }];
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
  ghost: { bg: color.solid, fg: color.ink },
  dark: { bg: color.ink, fg: '#FFFFFF' },
} as const;

/**
 * Fondo de la pantalla: un solo color plano. Cuando cambia, el color nuevo
 * crece como una mancha desde abajo (donde está el botón) hasta cubrirlo todo.
 */
export function Backdrop({ tint = color.paper }: { tint?: string }) {
  const [base, setBase] = useState(tint);
  const grow = useRef(new Animated.Value(1)).current;
  const calm = useReducedMotion();
  const { width, height } = useWindowDimensions(); // sigue al teléfono si se pliega o gira
  const d = Math.hypot(width, height) * 2.1;

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    // La barra de estado y los bordes del navegador siguen el color de la pantalla.
    const doc = (globalThis as any).document;
    doc.body.style.backgroundColor = tint;
    doc.querySelector('meta[name=theme-color]')?.setAttribute('content', tint);
  }, [tint]);

  useEffect(() => {
    if (tint === base) return;
    if (calm) { setBase(tint); return; }
    grow.setValue(0);
    Animated.timing(grow, { toValue: 1, duration: 620, easing: Easing.bezier(0.22, 1, 0.36, 1), useNativeDriver: nativeDriver }).start(({ finished }) => finished && setBase(tint));
  }, [tint]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: base, overflow: 'hidden' }]}>
      {tint !== base && (
        <Animated.View style={{ position: 'absolute', width: d, height: d, borderRadius: d / 2, left: width / 2 - d / 2, top: height - 90 - d / 2, backgroundColor: tint, transform: [{ scale: grow }] }} />
      )}
    </View>
  );
}

/** Entrada: la pieza sube unos puntos y aparece. `delay` las escalona. */
export function Rise({ children, delay = 0, from = 18, style }: { children: ReactNode; delay?: number; from?: number; style?: StyleProp<ViewStyle> }) {
  const v = useRef(new Animated.Value(0)).current;
  const calm = useReducedMotion();
  useEffect(() => {
    const a = Animated.timing(v, { toValue: 1, duration: 520, delay, easing: Easing.bezier(0.22, 1, 0.36, 1), useNativeDriver: nativeDriver });
    a.start();
    return () => a.stop();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [calm ? 0 : from, 0] }) }] }]}>
      {children}
    </Animated.View>
  );
}

/** Número que cuenta hasta su valor. */
export function Count({ to, v = 'mega', ms = 700 }: { to: number; v?: TypeName; ms?: number }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    const a = new Animated.Value(0);
    const id = a.addListener(({ value }) => setN(Math.round(value)));
    Animated.timing(a, { toValue: to, duration: ms, delay: 250, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    return () => a.removeListener(id);
  }, [to, ms]);
  return <Txt v={v} center>{n}</Txt>;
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
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <Pressable style={ui.backdrop} onPress={onClose} />
      <View style={ui.sheet}>
        <View style={ui.grabber} />
        <Txt v="h1" style={{ marginBottom: space.lg }}>{title}</Txt>
        {children}
        {action && <Button label={action} onPress={onClose} style={{ marginTop: space.xl }} />}
      </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export const ui = StyleSheet.create({
  button: { height: 60, borderRadius: radius.md, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch', paddingHorizontal: space.xxl },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: radius.pill, paddingVertical: 7, paddingHorizontal: 12, alignSelf: 'flex-start' },
  card: { borderRadius: radius.lg, padding: space.lg },
  backdrop: { flex: 1, backgroundColor: 'rgba(23,17,43,0.55)' },
  sheet: { backgroundColor: color.solid, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: space.xxl, paddingBottom: 36, width: '100%', maxWidth, alignSelf: 'center' },
  grabber: { width: 44, height: 5, borderRadius: 3, backgroundColor: color.line, alignSelf: 'center', marginBottom: space.lg, marginTop: -8 },
  list: { borderRadius: radius.lg, backgroundColor: color.card, paddingHorizontal: space.lg },
  li: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 52, paddingVertical: space.md },
  liSep: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.line },
  page: { paddingHorizontal: space.xl, gap: space.lg, maxWidth, width: '100%', alignSelf: 'center' },
  row: { flexDirection: 'row', alignItems: 'center' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
