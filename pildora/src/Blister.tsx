import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef } from 'react';
import { Animated, Easing, Image, StyleSheet, View } from 'react-native';
import { type Records, type Settings, addDays, cycleStart, diffDays, dow, kindOf } from './pack';
import { art } from './art';
import { color, radius, shadow } from './theme';
import { Press, Txt, nativeDriver } from './ui';

/**
 * El blíster es la interfaz: la pastilla de hoy late y se toca para abrir la
 * cámara; cada hueco ya registrado guarda su foto y se toca para verla.
 */
export function Blister({ settings: s, records, today, accent = color.ink, onToday, onDay }: {
  settings: Settings; records: Records; today: string; accent?: string; onToday?: () => void; onDay?: (day: string) => void;
}) {
  const start = cycleStart(s, today);
  const pulse = useRef(new Animated.Value(0)).current;
  const pending = kindOf(s, today) !== 'rest' && !records[today];

  useEffect(() => {
    if (!pending) return;
    const loop = Animated.loop(Animated.timing(pulse, { toValue: 1, duration: 1500, easing: Easing.out(Easing.quad), useNativeDriver: nativeDriver }));
    loop.start();
    return () => loop.stop();
  }, [pending, pulse]);

  return (
    <View style={b.foil}>
      {/* Franja de días, como la del blíster real, sobre aluminio liso. */}
      <View style={b.head}>
        {Array.from({ length: 7 }, (_, i) => <Image key={i} source={art.tile.flat} style={b.headTile} />)}
        <View style={b.strip}>
          {Array.from({ length: 7 }, (_, i) => <Txt key={i} v="label" center style={b.dow}>{dow(addDays(start, i))}</Txt>)}
        </View>
      </View>
      {[0, 1, 2, 3].map((r) => {
        const band = kindOf(s, addDays(start, r * 7)) === 'placebo';
        return (
          <View key={r} style={b.row}>
            {Array.from({ length: 7 }, (_, i) => {
              const d = addDays(start, r * 7 + i);
              const kind = kindOf(s, d);
              const rec = records[d];
              const prior = !rec && diffDays(d, s.since) > 0; // antes de usar la app
              const missed = !rec && !prior && kind !== 'rest' && diffDays(d, today) > 0;
              const isToday = d === today;
              const empty = !!rec || prior;
              const src =
                kind === 'rest' ? art.tile.flat :
                kind === 'placebo' ? (band ? (empty ? art.tile.bandHole : art.tile.bandPlacebo) : empty ? art.tile.hole : art.tile.placebo) :
                empty ? art.tile.hole : art.tile.pill;
              const cell = (
                <>
                  <Image source={src} style={b.tile} />
                  {rec && <View style={b.check}><Ionicons name="checkmark" size={10} color={color.paper} /></View>}
                  {missed && <View style={b.missed}><Ionicons name="alert" size={11} color="#fff" /></View>}
                </>
              );
              return (
                <View key={i} style={b.cell}>
                  {isToday && pending && onToday ? (
                    <Press testID="pill-today" onPress={onToday} style={b.touch}>{cell}</Press>
                  ) : rec && onDay ? (
                    <Press onPress={() => onDay(d)} style={b.touch}>{cell}</Press>
                  ) : <View style={b.touch}>{cell}</View>}
                  {isToday && pending && (
                    <Animated.View pointerEvents="none" style={[b.pulse, { borderColor: accent, opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.9, 0] }), transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.75, 1.25] }) }] }]} />
                  )}
                  {isToday && <View pointerEvents="none" style={[b.todayRing, { borderColor: accent }]} />}
                </View>
              );
            })}
          </View>
        );
      })}
    </View>
  );
}

const b = StyleSheet.create({
  foil: { borderRadius: radius.lg, overflow: 'hidden', backgroundColor: '#B9BDCB', ...shadow.float },
  head: { flexDirection: 'row', height: 34 },
  headTile: { flex: 1, height: '100%' },
  strip: { position: 'absolute', left: 10, right: 10, top: 8, bottom: 4, flexDirection: 'row', alignItems: 'center', backgroundColor: color.card, borderRadius: 7 },
  dow: { flex: 1, fontSize: 10, letterSpacing: 0.4 },
  row: { flexDirection: 'row' },
  cell: { flex: 1, aspectRatio: 1, alignItems: 'center', justifyContent: 'center' },
  touch: { width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' },
  tile: { width: '100%', height: '100%' },
  check: { position: 'absolute', right: '12%', bottom: '12%', width: 16, height: 16, borderRadius: 8, backgroundColor: color.ink, alignItems: 'center', justifyContent: 'center' },
  missed: { position: 'absolute', right: '10%', top: '10%', width: 17, height: 17, borderRadius: 9, backgroundColor: '#E5383B', alignItems: 'center', justifyContent: 'center' },
  todayRing: { position: 'absolute', width: '84%', aspectRatio: 1, borderRadius: 99, borderWidth: 3 },
  pulse: { position: 'absolute', width: '84%', aspectRatio: 1, borderRadius: 99, borderWidth: 3 },
});
