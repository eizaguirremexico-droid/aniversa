import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { PACKS, type Records, type Settings, addDays, cycleDay, cycleStart, diffDays, dow, fmtDay, kindOf, nextPillDay } from './pack';
import { color, space } from './theme';
import { Press, Txt, nativeDriver, ui, useReducedMotion } from './ui';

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
  const wave = useRef(new Animated.Value(0)).current;
  const tick = useRef(new Animated.Value(1)).current;
  const wasPending = useRef<boolean | null>(null);
  const calm = useReducedMotion();
  const pending = kindOf(s, today) !== 'rest' && !records[today];

  useEffect(() => {
    if (!pending || calm) return;
    const loop = Animated.loop(Animated.timing(pulse, { toValue: 1, duration: 1600, easing: Easing.out(Easing.quad), useNativeDriver: nativeDriver }));
    loop.start();
    return () => loop.stop();
  }, [pending, calm, pulse]);

  useEffect(() => {
    if (calm) { wave.setValue(1); return; }
    Animated.timing(wave, { toValue: 1, duration: 900, delay: 160, easing: Easing.linear, useNativeDriver: nativeDriver }).start();
  }, [calm, wave]);

  // Al registrarse la de hoy, la palomita salta.
  useEffect(() => {
    if (wasPending.current === true && !pending && !calm) {
      tick.setValue(0.3);
      Animated.spring(tick, { toValue: 1, useNativeDriver: nativeDriver, speed: 8, bounciness: 20 }).start();
    }
    wasPending.current = pending;
  }, [pending, calm, tick]);

  // Cada pastilla aparece un poco después de la anterior, con un pequeño rebote.
  const pop = (n: number) => {
    const a = (n / 28) * 0.66;
    return { transform: [{ scale: wave.interpolate({ inputRange: [0, a, a + 0.2, a + 0.34, 1], outputRange: [0, 0, 1.18, 1, 1] }) }] };
  };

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
            } else if (isToday) dot = <Animated.View style={[b.dot, b.now, b.full, { transform: [{ scale: tick }] }]}><Ionicons name="checkmark" size={22} color="#fff" /></Animated.View>;
            else if (taken) dot = <View style={[b.dot, b.full]} />;
            else if (missed) dot = <View style={[b.dot, b.missed]}><Ionicons name="close" size={18} color={color.accent} /></View>;
            else if (kind === 'placebo') dot = <View style={[b.dot, b.placebo]} />;
            else dot = <View style={[b.dot, b.empty]} />;

            const tap = isToday && pending ? onToday : rec && onDay ? () => onDay(d) : undefined;
            return (
              <Animated.View key={i} style={[b.cell, pop(n)]}>
                {tap ? <Press testID={isToday && pending ? 'pill-today' : undefined} onPress={tap} style={b.hit}>{dot}</Press> : <View style={b.hit}>{dot}</View>}
              </Animated.View>
            );
          })}
        </View>
      ))}
      {footer}
    </View>
  );
}

/** Cuántas quedan y qué significa el verde. Igual para quien la toma y para su pareja. */
export function PackFoot({ settings: s, records, today }: { settings: Settings; records: Records; today: string }) {
  const { active, placebo } = PACKS[s.pack];
  const left = active + placebo - cycleDay(s, today) - (records[today] ? 1 : 0);
  const next = nextPillDay(s, today);
  return (
    <View style={[ui.between, { marginTop: space.lg, paddingHorizontal: space.sm }]}>
      <Txt v="small" c={color.muted}>{kindOf(s, today) === 'rest' ? `Blíster nuevo ${next === addDays(today, 1) ? 'mañana' : `el ${fmtDay(next)}`}` : left === 1 ? 'Queda 1' : `Quedan ${left}`}</Txt>
      {placebo > 0 && (
        <View style={[ui.row, { gap: 6 }]}>
          <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: color.placebo }} />
          <Txt v="small" c={color.muted}>Placebo</Txt>
        </View>
      )}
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
