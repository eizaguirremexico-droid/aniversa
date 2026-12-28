import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { type ReactNode } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

// Un solo color de acento sobre neutros cálidos; el negro se reserva para la acción principal.
export const T = {
  bg: '#F6F4F1', card: '#FFFFFF', ink: '#161314', sub: '#7A7275', faint: '#B4ADB0', line: '#ECE8E4', chip: '#F1EEEA',
  accent: '#E8467C', accentSoft: '#FDE9F0', ok: '#1F9D6B', okSoft: '#E3F5EC', warn: '#D9480F', warnSoft: '#FFF1E8',
};

export type IconName = keyof typeof Ionicons.glyphMap;

export const tap = () => {
  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
};
export const success = () => {
  if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
};

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[ui.card, style]}>{children}</View>;
}

export function PrimaryButton({ label, icon, onPress, style }: { label: string; icon?: IconName; onPress: () => void; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable onPress={() => { tap(); onPress(); }} style={({ pressed }) => [ui.primary, pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] }, style]}>
      {icon && <Ionicons name={icon} size={20} color="#fff" />}
      <Text style={ui.primaryText}>{label}</Text>
    </Pressable>
  );
}

export function SoftButton({ label, icon, onPress, style }: { label: string; icon?: IconName; onPress: () => void; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable onPress={() => { tap(); onPress(); }} style={({ pressed }) => [ui.soft, pressed && { opacity: 0.7 }, style]}>
      {icon && <Ionicons name={icon} size={17} color={T.ink} />}
      <Text style={ui.softText}>{label}</Text>
    </Pressable>
  );
}

export function IconBubble({ name, color = T.ink, bg = T.chip, size = 40 }: { name: IconName; color?: string; bg?: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={name} size={size * 0.48} color={color} />
    </View>
  );
}

/** Anillo de progreso con contenido al centro. */
export function Ring({ size, stroke, progress, color, children }: { size: number; stroke: number; progress: number; color: string; children?: ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, progress));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={T.chip} strokeWidth={stroke} fill="none" />
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={`${c * p} ${c}`} />
      </Svg>
      {children}
    </View>
  );
}

/** Hoja inferior para editar un ajuste. */
export function Sheet({ visible, title, onClose, children }: { visible: boolean; title: string; onClose: () => void; children: ReactNode }) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={ui.backdrop} onPress={onClose} />
      <View style={ui.sheet}>
        <View style={ui.grabber} />
        <Text style={ui.sheetTitle}>{title}</Text>
        {children}
        <PrimaryButton label="Listo" onPress={onClose} style={{ marginTop: 20 }} />
      </View>
    </Modal>
  );
}

export const ui = StyleSheet.create({
  card: {
    backgroundColor: T.card, borderRadius: 24, padding: 20,
    shadowColor: '#2A1A20', shadowOpacity: 0.06, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 2,
  },
  primary: { backgroundColor: T.ink, borderRadius: 99, height: 58, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch' },
  primaryText: { color: '#fff', fontSize: 17, fontWeight: '700', letterSpacing: 0.1 },
  soft: { backgroundColor: T.chip, borderRadius: 99, height: 44, paddingHorizontal: 18, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
  softText: { color: T.ink, fontSize: 15, fontWeight: '600' },
  backdrop: { flex: 1, backgroundColor: 'rgba(22,19,20,0.45)' },
  sheet: { backgroundColor: T.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: 36, width: '100%', maxWidth: 560, alignSelf: 'center' },
  grabber: { width: 40, height: 5, borderRadius: 3, backgroundColor: T.line, alignSelf: 'center', marginBottom: 18, marginTop: -8 },
  sheetTitle: { fontSize: 24, fontWeight: '800', color: T.ink, letterSpacing: -0.4, marginBottom: 18 },
  page: { padding: 20, paddingBottom: 32, gap: 16, maxWidth: 560, width: '100%', alignSelf: 'center' },
  kicker: { color: T.sub, fontSize: 13, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.8 },
  h1: { color: T.ink, fontSize: 34, fontWeight: '800', letterSpacing: -0.8 },
  h2: { color: T.ink, fontSize: 18, fontWeight: '700', letterSpacing: -0.2 },
  body: { color: T.sub, fontSize: 15, lineHeight: 21 },
  small: { color: T.sub, fontSize: 13, lineHeight: 18 },
});
