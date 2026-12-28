import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef } from 'react';
import { Animated, Easing, Image, StyleSheet, View } from 'react-native';
import { type Records, type Settings, addDays, cycleStart, diffDays, dow, kindOf } from './pack';
import { photoUri } from './store';
import { color, radius } from './theme';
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
      <View style={b.strip}>
        {Array.from({ length: 7 }, (_, i) => <Txt key={i} v="label" center style={b.dow}>{dow(addDays(start, i))}</Txt>)}
      </View>
      {[0, 1, 2, 3].map((r) => {
        const band = kindOf(s, addDays(start, r * 7)) === 'placebo';
        return (
          <View key={r} style={[b.row, band && b.band]}>
            {Array.from({ length: 7 }, (_, i) => {
              const d = addDays(start, r * 7 + i);
              const kind = kindOf(s, d);
              const rec = records[d];
              const prior = !rec && diffDays(d, s.since) > 0; // antes de usar la app
              const missed = !rec && !prior && kind !== 'rest' && diffDays(d, today) > 0;
              const isToday = d === today;
              const cell = kind === 'rest' ? <View style={b.rest} /> : rec || prior ? (
                <View style={[b.hole, band && { backgroundColor: '#E0975A', borderColor: '#B9703A' }]}>
                  {rec && <Image source={{ uri: photoUri(rec.file) }} style={b.photo} />}
                  {rec && <View style={b.check}><Ionicons name="checkmark" size={13} color="#fff" /></View>}
                </View>
              ) : (
                <View style={[b.pill, kind === 'placebo' && { backgroundColor: color.placebo, borderColor: '#278F5A' }]}>
                  <View style={b.shine} />
                  {missed && <View style={b.missed}><Ionicons name="alert" size={11} color="#fff" /></View>}
                </View>
              );
              return (
                <View key={i} style={b.cell}>
                  {isToday && pending && (
                    <Animated.View pointerEvents="none" style={[b.pulse, { borderColor: accent, opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.9, 0] }), transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.35] }) }] }]} />
                  )}
                  {isToday && pending && onToday ? (
                    <Press testID="pill-today" onPress={onToday} style={b.touch}>{cell}</Press>
                  ) : rec && onDay ? (
                    <Press onPress={() => onDay(d)} style={b.touch}>{cell}</Press>
                  ) : <View style={b.touch}>{cell}</View>}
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
  foil: { borderRadius: radius.lg, backgroundColor: color.foil, borderWidth: 2, borderBottomWidth: 6, borderColor: color.foilDeep, padding: 8, paddingBottom: 6, overflow: 'hidden' },
  strip: { flexDirection: 'row', backgroundColor: color.card, borderRadius: 8, paddingVertical: 4, marginBottom: 4 },
  dow: { flex: 1, fontSize: 10, lineHeight: 14, letterSpacing: 0.3 },
  row: { flexDirection: 'row' },
  band: { backgroundColor: '#FFC48A', marginHorizontal: -8, paddingHorizontal: 8, marginTop: 4 },
  cell: { flex: 1, aspectRatio: 1, alignItems: 'center', justifyContent: 'center' },
  touch: { width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' },
  pill: { width: '70%', aspectRatio: 1, borderRadius: 99, backgroundColor: '#FFFFFF', borderWidth: 2, borderBottomWidth: 4, borderColor: color.foilDeep },
  shine: { position: 'absolute', left: '18%', top: '14%', width: '30%', height: '22%', borderRadius: 99, backgroundColor: 'rgba(255,255,255,0.75)', transform: [{ rotate: '-30deg' }] },
  hole: { width: '70%', aspectRatio: 1, borderRadius: 99, backgroundColor: '#BEC6D3', borderWidth: 2, borderTopWidth: 4, borderColor: '#98A1B2', alignItems: 'center', justifyContent: 'center' },
  photo: { position: 'absolute', width: '100%', height: '100%', borderRadius: 99, opacity: 0.55 },
  rest: { width: 8, height: 8, borderRadius: 4, backgroundColor: color.foilDeep },
  check: { position: 'absolute', width: 20, height: 20, borderRadius: 10, backgroundColor: color.ok, alignItems: 'center', justifyContent: 'center' },
  missed: { position: 'absolute', right: -6, top: -6, width: 18, height: 18, borderRadius: 9, backgroundColor: '#E5383B', alignItems: 'center', justifyContent: 'center' },
  todayRing: { position: 'absolute', width: '88%', aspectRatio: 1, borderRadius: 99, borderWidth: 3 },
  pulse: { position: 'absolute', width: '88%', aspectRatio: 1, borderRadius: 99, borderWidth: 3 },
});
