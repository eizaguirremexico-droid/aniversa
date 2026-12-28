import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { type Records, type Settings, addDays, cycleStart, diffDays, dow, kindOf } from './pack';
import { color } from './theme';
import { Press, Txt, nativeDriver, useReducedMotion } from './ui';

const W = 700; // 7 columnas de 100
const PAD = 26;
const ROW = 96;
const H = PAD * 2 + ROW * 4;
const R = 30; // radio de la pastilla
const cx = (i: number) => PAD + (W - PAD * 2) / 7 * (i + 0.5);
const cy = (r: number) => PAD + ROW * (r + 0.5);

/**
 * El blíster es la interfaz: la pastilla de hoy late y se toca para abrir la
 * cámara; cada hueco ya registrado se toca para ver su foto.
 */
export function Blister({ settings: s, records, today, accent = color.primary, onToday, onDay }: {
  settings: Settings; records: Records; today: string; accent?: string; onToday?: () => void; onDay?: (day: string) => void;
}) {
  const start = cycleStart(s, today);
  const pulse = useRef(new Animated.Value(0)).current;
  const pending = kindOf(s, today) !== 'rest' && !records[today];

  const calm = useReducedMotion();
  useEffect(() => {
    if (!pending || calm) return;
    const loop = Animated.loop(Animated.timing(pulse, { toValue: 1, duration: 1600, easing: Easing.out(Easing.quad), useNativeDriver: nativeDriver }));
    loop.start();
    return () => loop.stop();
  }, [pending, calm, pulse]);

  const cells = Array.from({ length: 28 }, (_, n) => {
    const d = addDays(start, n);
    const kind = kindOf(s, d);
    const rec = records[d];
    const prior = !rec && diffDays(d, s.since) > 0; // antes de usar la app
    return { d, n, r: Math.floor(n / 7), i: n % 7, kind, rec, empty: !!rec || prior, missed: !rec && !prior && kind !== 'rest' && diffDays(d, today) > 0, isToday: d === today };
  });
  const bandRow = [0, 1, 2, 3].find((r) => kindOf(s, addDays(start, r * 7)) === 'placebo');
  const pos = (c: { r: number; i: number }) => ({ left: `${(cx(c.i) / W) * 100}%` as const, top: `${(cy(c.r) / H) * 100}%` as const });

  return (
    <View style={b.card}>
      <View style={b.days}>
        {Array.from({ length: 7 }, (_, i) => <Txt key={i} v="small" c={color.muted} center style={b.dow}>{dow(addDays(start, i))}</Txt>)}
      </View>
      <View style={b.pack}>
        <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`}>
          <Defs>
            <LinearGradient id="foil" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#F4EEF8" /><Stop offset="1" stopColor="#E9E0F0" />
            </LinearGradient>
            <RadialGradient id="pill" cx="38%" cy="32%" r="75%">
              <Stop offset="0" stopColor="#FFFFFF" /><Stop offset="0.7" stopColor="#FDFBFE" /><Stop offset="1" stopColor="#E7DEEE" />
            </RadialGradient>
            <RadialGradient id="placebo" cx="38%" cy="32%" r="75%">
              <Stop offset="0" stopColor="#C4F5D0" /><Stop offset="0.65" stopColor="#6EDB8A" /><Stop offset="1" stopColor="#4CC56C" />
            </RadialGradient>
            <RadialGradient id="well" cx="50%" cy="62%" r="62%">
              <Stop offset="0" stopColor="#E4DAEC" /><Stop offset="0.75" stopColor="#DDD2E6" /><Stop offset="1" stopColor="#D0C4DB" />
            </RadialGradient>
            <RadialGradient id="shade" cx="50%" cy="50%" r="50%">
              <Stop offset="0.35" stopColor="#000" stopOpacity="0.1" /><Stop offset="1" stopColor="#000" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Rect x={0} y={0} width={W} height={H} rx={44} fill="url(#foil)" />
          <Rect x={1} y={1} width={W - 2} height={H - 2} rx={43} fill="none" stroke="#FFFFFF" strokeWidth={2} />
          {bandRow !== undefined && <Rect x={12} y={PAD + ROW * bandRow + 6} width={W - 24} height={ROW - 12} rx={(ROW - 12) / 2} fill="#000000" opacity={0.035} />}
          {cells.map((c) => {
            const x = cx(c.i), y = cy(c.r);
            if (c.kind === 'rest') return <Circle key={c.n} cx={x} cy={y} r={5} fill="#CFC4DA" />;
            if (c.empty) {
              return (
                <Path key={c.n} d={`M${x - R - 4} ${y} a${R + 4} ${R + 4} 0 1 0 ${(R + 4) * 2} 0 a${R + 4} ${R + 4} 0 1 0 ${-(R + 4) * 2} 0`} fill="url(#well)" />
              );
            }
            return [
              <Circle key={`d${c.n}`} cx={x} cy={y} r={R + 8} fill="#FFFFFF" opacity={0.45} />,
              <Ellipse key={`s${c.n}`} cx={x + 1} cy={y + 7} rx={R + 9} ry={R + 7} fill="url(#shade)" />,
              <Circle key={`p${c.n}`} cx={x} cy={y} r={R} fill={c.kind === 'placebo' ? 'url(#placebo)' : 'url(#pill)'} />,
              <Ellipse key={`h${c.n}`} cx={x - 9} cy={y - 12} rx={10} ry={6} fill="#FFFFFF" opacity={c.kind === 'placebo' ? 0.45 : 0.9} transform={`rotate(-28 ${x - 9} ${y - 12})`} />,
            ];
          })}
          {cells.filter((c) => c.rec).map((c) => (
            <Path key={`k${c.n}`} d={`M${cx(c.i) - 11} ${cy(c.r) + 1} l8 8 l15 -17`} stroke={color.ok} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          ))}
          {cells.filter((c) => c.missed).map((c) => (
            <Circle key={`m${c.n}`} cx={cx(c.i) + 22} cy={cy(c.r) - 22} r={10} fill="#FF3B30" stroke="#FFFFFF" strokeWidth={3} />
          ))}
        </Svg>

        {cells.filter((c) => c.isToday).map((c) => (
          <View key="today" pointerEvents="none" style={[b.spot, pos(c)]}>
            {pending && <Animated.View style={[b.ring, { borderColor: accent, opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.7, 0] }), transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.5] }) }] }]} />}
            <View style={[b.ring, { borderColor: accent }]} />
          </View>
        ))}
        {cells.filter((c) => (c.isToday && pending && onToday) || (c.rec && onDay)).map((c) => (
          <View key={`t${c.n}`} style={[b.spot, pos(c)]}>
            <Press testID={c.isToday && pending ? 'pill-today' : undefined} onPress={() => (c.isToday && pending ? onToday?.() : onDay?.(c.d))} style={b.hit}><View /></Press>
          </View>
        ))}
      </View>
    </View>
  );
}

const b = StyleSheet.create({
  card: { backgroundColor: color.card, borderRadius: 28, padding: 12, paddingTop: 10, borderWidth: 1, borderColor: color.edge },
  days: { flexDirection: 'row', paddingHorizontal: `${(PAD / W) * 100}%`, marginBottom: 6 },
  dow: { flex: 1, fontSize: 11, lineHeight: 14, fontWeight: '600' },
  pack: { width: '100%', aspectRatio: W / H },
  spot: { position: 'absolute', width: 0, height: 0, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: 44, height: 44, borderRadius: 22, borderWidth: 3 },
  hit: { width: 44, height: 44, borderRadius: 22 },
});
