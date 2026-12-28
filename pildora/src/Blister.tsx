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
      <View style={b.shine} />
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
              const cell =
                kind === 'rest' ? <View style={b.rest} /> :
                rec ? (
                  <View style={b.hole}>
                    <Image source={{ uri: photoUri(rec.file) }} style={b.holeImg} />
                    <View style={b.holeCheck}><Ionicons name="checkmark" size={11} color={color.ink} /></View>
                  </View>
                ) : prior ? <View style={[b.hole, { opacity: 0.4 }]} /> : (
                  <View style={[b.pill, kind === 'placebo' && { backgroundColor: color.placebo }, missed && b.missed]}>
                    <View style={[b.gloss, kind === 'placebo' && { backgroundColor: 'rgba(255,255,255,0.35)' }]} />
                    {missed && <Ionicons name="alert" size={14} color="#E5383B" style={{ position: 'absolute' }} />}
                  </View>
                );
              return (
                <View key={i} style={b.cell}>
                  {isToday && pending && (
                    <Animated.View style={[b.pulse, { borderColor: accent, opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.9, 0] }), transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1.35] }) }] }]} />
                  )}
                  {isToday && <View style={[b.todayRing, { borderColor: accent }]} />}
                  {isToday && pending && onToday ? (
                    <Press testID="pill-today" onPress={onToday} style={b.touch}>{cell}</Press>
                  ) : rec && onDay ? (
                    <Press onPress={() => onDay(d)} style={b.touch}>{cell}</Press>
                  ) : <View style={b.touch}>{cell}</View>}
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
  foil: { backgroundColor: color.foil, borderRadius: radius.lg, padding: 12, gap: 2, overflow: 'hidden', borderWidth: 1, borderColor: color.foilLight },
  shine: { position: 'absolute', top: -60, left: -40, width: 220, height: 220, borderRadius: 110, backgroundColor: color.foilLight, opacity: 0.55 },
  strip: { flexDirection: 'row', backgroundColor: color.card, borderRadius: 8, paddingVertical: 5, marginBottom: 6 },
  dow: { flex: 1, fontSize: 10, letterSpacing: 0.4 },
  row: { flexDirection: 'row', borderRadius: 16 },
  band: { backgroundColor: color.placeboBand },
  cell: { flex: 1, aspectRatio: 1, alignItems: 'center', justifyContent: 'center' },
  touch: { width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' },
  pill: { width: '62%', aspectRatio: 1, borderRadius: 99, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', shadowColor: '#2A2F45', shadowOpacity: 0.28, shadowRadius: 3, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  gloss: { position: 'absolute', top: '14%', left: '18%', width: '34%', height: '24%', borderRadius: 99, backgroundColor: 'rgba(214,218,229,0.6)', transform: [{ rotate: '-30deg' }] },
  missed: { borderWidth: 2, borderColor: '#E5383B' },
  hole: { width: '62%', aspectRatio: 1, borderRadius: 99, backgroundColor: color.foilDeep, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(29,17,40,0.18)' },
  holeImg: { position: 'absolute', width: '100%', height: '100%', opacity: 0.55 },
  holeCheck: { width: 16, height: 16, borderRadius: 8, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  rest: { width: 12, height: 3, borderRadius: 2, backgroundColor: color.foilDeep, opacity: 0.6 },
  todayRing: { position: 'absolute', width: '88%', aspectRatio: 1, borderRadius: 99, borderWidth: 2.5 },
  pulse: { position: 'absolute', width: '88%', aspectRatio: 1, borderRadius: 99, borderWidth: 3 },
});
