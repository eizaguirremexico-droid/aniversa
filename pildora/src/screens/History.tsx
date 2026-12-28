import { Ionicons } from '@expo/vector-icons';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { type Records, type Settings, addDays, diffDays, fmtLong, fmtTime, kindOf } from '../pack';
import { photoUri } from '../store';
import { Card, T, ui } from '../ui';
import { streakOf } from './Home';

export function History({ settings: s, records, today, onView }: { settings: Settings; records: Records; today: string; onView: (u: string) => void }) {
  const first = Object.keys(records).concat(s.since).sort()[0];
  const n = Math.min(Math.max(diffDays(first, today), 0), 89);
  const days = Array.from({ length: n + 1 }, (_, i) => addDays(today, -i)).filter((d) => kindOf(s, d) !== 'rest' || records[d]);
  const done = days.filter((d) => records[d]).length;
  const missed = days.filter((d) => !records[d] && d !== today).length;

  return (
    <ScrollView contentContainerStyle={ui.page} showsVerticalScrollIndicator={false}>
      <Text style={ui.h1}>Historial</Text>
      <View style={y.stats}>
        <Stat value={streakOf(s, records, today)} label="racha" color={T.warn} />
        <Stat value={done} label="registradas" color={T.ok} />
        <Stat value={missed} label="olvidos" color={missed ? T.accent : T.faint} />
      </View>
      <Card style={{ padding: 6 }}>
        {days.map((d, i) => {
          const rec = records[d];
          const t = rec && new Date(rec.at);
          const pending = !rec && d === today;
          return (
            <Pressable key={d} disabled={!rec} onPress={() => rec && onView(photoUri(rec.file))} style={[y.row, i > 0 && y.sep]}>
              {rec ? <Image source={{ uri: photoUri(rec.file) }} style={y.thumb} /> : (
                <View style={[y.thumb, y.empty, !pending && { backgroundColor: T.accentSoft }]}>
                  <Ionicons name={pending ? 'time-outline' : 'close'} size={22} color={pending ? T.sub : T.accent} />
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={y.day}>{fmtLong(d)}</Text>
                <Text style={[ui.small, !rec && !pending && { color: T.accent }]}>
                  {t ? `Registrada a las ${fmtTime(t.getHours(), t.getMinutes())}` : pending ? 'Pendiente' : 'Sin registrar'}
                  {kindOf(s, d) === 'placebo' ? ' · placebo' : ''}
                </Text>
              </View>
              {rec && <Ionicons name="chevron-forward" size={18} color={T.faint} />}
            </Pressable>
          );
        })}
      </Card>
      <View style={y.privacy}>
        <Ionicons name="lock-closed-outline" size={14} color={T.sub} />
        <Text style={ui.small}>Las fotos se guardan solo en tu teléfono.</Text>
      </View>
    </ScrollView>
  );
}

function Stat({ value, label, color }: { value: number; label: string; color: string }) {
  return (
    <Card style={y.stat}>
      <Text style={[y.statNum, { color }]}>{value}</Text>
      <Text style={ui.small}>{label}</Text>
    </Card>
  );
}

const y = StyleSheet.create({
  stats: { flexDirection: 'row', gap: 10 },
  stat: { flex: 1, padding: 14, borderRadius: 20 },
  statNum: { fontSize: 30, fontWeight: '800', letterSpacing: -1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 10 },
  sep: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: T.line },
  thumb: { width: 56, height: 56, borderRadius: 14, backgroundColor: T.line },
  empty: { alignItems: 'center', justifyContent: 'center', backgroundColor: T.chip },
  day: { fontSize: 16, fontWeight: '700', color: T.ink, marginBottom: 2 },
  privacy: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
});
