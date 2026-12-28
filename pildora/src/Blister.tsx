import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { type Records, type Settings, addDays, cycleStart, diffDays, dow, kindOf } from './pack';
import { color } from './theme';
import { Press, Txt, nativeDriver, useReducedMotion } from './ui';

const D = 34; // diámetro de cada pastilla
const NOW = 40; // la de hoy es más grande

/**
 * El blíster como rejilla plana: un círculo por pastilla, en el mismo orden
 * que el blíster real. Relleno: ya tomada. Contorno: falta. Verde: placebo.
 * La de hoy es más grande, lleva su número y se toca para abrir la cámara;
 * las ya registradas se tocan para ver su foto.
 */
export function Blister({ settings: s, records, today, onToday, onDay, footer }: {
  settings: Settings; records: Records; today: string; accent?: string; onToday?: () => void; onDay?: (day: string) => void; footer?: ReactNode;
}) {
  const start = cycleStart(s, today);
  const pulse = useRef(new Animated.Value(0)).current;
  const calm = useReducedMotion();
  const pending = kindOf(s, today) !== 'rest' && !records[today];

  useEffect(() => {
    if (!pending || calm) return;
    const loop = Animated.loop(Animated.timing(pulse, { toValue: 1, duration: 1600, easing: Easing.out(Easing.quad), useNativeDriver: nativeDriver }));
    loop.start();
    return () => loop.stop();
  }, [pending, calm, pulse]);

  const letter = (d: string) => { const n = dow(d); return n.startsWith('MI') ? 'X' : n.charAt(0); };

  return (
    <View style={b.card}>
      <View style={b.row}>
        {Array.from({ length: 7 }, (_, i) => <View key={i} style={b.cell}><Txt v="small" c={color.muted} style={b.dow}>{letter(addDays(start, i))}</Txt></View>)}
      </View>
      {[0, 1, 2, 3].map((r) => (
        <View key={r} style={[b.row, { marginTop: 8 }]}>
          {Array.from({ length: 7 }, (_, i) => {
            const n = r * 7 + i;
            const d = addDays(start, n);
            const kind = kindOf(s, d);
            const rec = records[d];
            const isToday = d === today;
            const past = diffDays(d, today) > 0;
            const prior = !rec && diffDays(d, s.since) > 0; // antes de usar la app
            const taken = !!rec || prior;
            const missed = !taken && past && kind !== 'rest';

            let dot: ReactNode;
            if (kind === 'rest') dot = <View style={b.rest} />;
            else if (isToday && !rec) {
              dot = (
                <View style={b.nowBox}>
                  <Animated.View style={[b.ring, { opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] }), transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.5] }) }] }]} />
                  <View style={[b.dot, b.now, b.full]}><Txt v="small" c="#fff" style={b.num}>{n + 1}</Txt></View>
                </View>
              );
            } else if (isToday) dot = <View style={[b.dot, b.now, b.full]}><Ionicons name="checkmark" size={22} color="#fff" /></View>;
            else if (taken) dot = <View style={[b.dot, b.full]} />;
            else if (missed) dot = <View style={[b.dot, b.missed]}><Ionicons name="close" size={18} color={color.accent} /></View>;
            else if (kind === 'placebo') dot = <View style={[b.dot, b.placebo]} />;
            else dot = <View style={[b.dot, b.empty]} />;

            const tap = isToday && pending ? onToday : rec ? () => onDay?.(d) : undefined;
            return (
              <View key={i} style={b.cell}>
                {tap ? <Press testID={isToday && pending ? 'pill-today' : undefined} onPress={tap} style={b.hit}>{dot}</Press> : <View style={b.hit}>{dot}</View>}
              </View>
            );
          })}
        </View>
      ))}
      {footer}
    </View>
  );
}

const b = StyleSheet.create({
  card: { backgroundColor: color.card, borderRadius: 22, paddingVertical: 18, paddingHorizontal: 12 },
  row: { flexDirection: 'row' },
  cell: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  dow: { fontSize: 12, lineHeight: 16, fontWeight: '700' },
  hit: { width: 44, height: 40, alignItems: 'center', justifyContent: 'center' },
  dot: { width: D, height: D, borderRadius: D / 2, alignItems: 'center', justifyContent: 'center' },
  full: { backgroundColor: color.ink },
  empty: { borderWidth: 2, borderColor: color.line },
  placebo: { backgroundColor: color.placebo },
  missed: { borderWidth: 2, borderColor: color.accent },
  now: { width: NOW, height: NOW, borderRadius: NOW / 2 },
  nowBox: { width: NOW, height: NOW, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: NOW, height: NOW, borderRadius: NOW / 2, backgroundColor: color.ink },
  num: { fontSize: 14, lineHeight: 18, fontWeight: '800' },
  rest: { width: 6, height: 6, borderRadius: 3, backgroundColor: color.line },
});
