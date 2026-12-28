import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { type Records, type Settings, addDays, cycleStart, diffDays, dow, kindOf } from './pack';
import { T } from './ui';

/** Dibujo del blíster: mismas columnas de días que el real, fila de placebo al final. */
export function Blister({ settings: s, records, today }: { settings: Settings; records: Records; today: string }) {
  const start = cycleStart(s, today);
  return (
    <View style={b.foil}>
      <View style={b.row}>
        {Array.from({ length: 7 }, (_, i) => <Text key={i} style={b.dow}>{dow(addDays(start, i))}</Text>)}
      </View>
      {[0, 1, 2, 3].map((r) => {
        const rowKind = kindOf(s, addDays(start, r * 7 + 6));
        return (
          <View key={r} style={[b.row, rowKind === 'placebo' && kindOf(s, addDays(start, r * 7)) === 'placebo' && b.placeboRow]}>
            {Array.from({ length: 7 }, (_, i) => {
              const d = addDays(start, r * 7 + i);
              const kind = kindOf(s, d);
              const done = !!records[d];
              const prior = !done && diffDays(d, s.since) > 0; // antes de usar la app
              const missed = !done && !prior && kind !== 'rest' && diffDays(d, today) > 0;
              return (
                <View key={i} style={[b.cell, d === today && b.today]}>
                  {kind === 'rest' ? (
                    <View style={b.rest} />
                  ) : done || prior ? (
                    <View style={[b.hole, prior && { opacity: 0.35 }]}>{done && <Ionicons name="checkmark" size={14} color="#fff" />}</View>
                  ) : (
                    <View style={[b.pill, kind === 'placebo' && { backgroundColor: '#7FB77E' }, missed && b.missed]}>
                      {missed && <Ionicons name="alert" size={13} color={T.accent} />}
                    </View>
                  )}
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
  foil: { backgroundColor: '#E3E5EA', borderRadius: 20, padding: 12, gap: 2 },
  row: { flexDirection: 'row', borderRadius: 14 },
  placeboRow: { backgroundColor: '#F0B899' },
  dow: { flex: 1, textAlign: 'center', fontSize: 10, fontWeight: '700', color: '#5B6470', letterSpacing: 0.3, marginBottom: 4 },
  cell: { flex: 1, aspectRatio: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 14 },
  today: { backgroundColor: '#fff', shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 3 },
  pill: { width: '58%', aspectRatio: 1, borderRadius: 99, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 2, shadowOffset: { width: 0, height: 1 } },
  missed: { borderWidth: 2, borderColor: T.accent },
  hole: { width: '58%', aspectRatio: 1, borderRadius: 99, backgroundColor: '#5B6470', alignItems: 'center', justifyContent: 'center' },
  rest: { width: 10, height: 2, borderRadius: 1, backgroundColor: '#A9AEB8' },
});
