import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Image, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MONTHS, ON_TIME, type Records, type Settings, addDays, dayKey, delayMin, diffDays, fmtDurShort, kindOf, parseKey } from '../pack';
import { photoUri } from '../store';
import { color, mood, radius, space } from '../theme';
import { Card, IconBtn, Press, Txt, ui } from '../ui';
import { streakOf } from './Home';

const WEEK = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

/** Calendario de fotos: cada día registrado muestra su comprobante. */
export function Calendar({ settings: s, records, today, onDay }: { settings: Settings; records: Records; today: string; onDay: (day: string) => void }) {
  const top = useSafeAreaInsets().top;
  const [offset, setOffset] = useState(0);
  const base = parseKey(today);
  const first = new Date(base.getFullYear(), base.getMonth() + offset, 1);
  const lead = (first.getDay() + 6) % 7; // semana empieza en lunes
  const count = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: count }, (_, i) => dayKey(new Date(first.getFullYear(), first.getMonth(), i + 1)))];
  while (cells.length % 7) cells.push(null);

  // Estadísticas desde que se usa la app.
  const span = Math.max(diffDays(s.since, today), 0);
  const days = Array.from({ length: span + 1 }, (_, i) => addDays(s.since, i)).filter((d) => kindOf(s, d) !== 'rest');
  const recs = days.filter((d) => records[d]).map((d) => records[d]);
  const due = days.filter((d) => d !== today || records[d]).length;
  const onTime = recs.filter((r) => delayMin(r, s) <= ON_TIME).length;
  const avg = recs.length ? Math.round(recs.reduce((a, r) => a + Math.max(0, delayMin(r, s)), 0) / recs.length) : 0;

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[ui.page, { paddingTop: top + space.lg, paddingBottom: 120 }]} style={{ backgroundColor: color.paper }}>
      <Txt v="h1">Calendario</Txt>

      <Card style={{ padding: space.lg }}>
        <View style={ui.between}>
          <IconBtn name="chevron-back" size={38} onPress={() => setOffset(offset - 1)} />
          <Txt v="h2">{MONTHS[first.getMonth()]} {first.getFullYear()}</Txt>
          <IconBtn name="chevron-forward" size={38} onPress={() => setOffset(Math.min(0, offset + 1))} fg={offset === 0 ? color.faint : color.ink} />
        </View>
        <View style={[ui.row, { marginTop: space.lg }]}>
          {WEEK.map((w, i) => <Txt key={i} v="label" c={color.faint} center style={{ flex: 1 }}>{w}</Txt>)}
        </View>
        <View style={k.grid}>
          {cells.map((d, i) => {
            if (!d) return <View key={i} style={k.cell} />;
            const rec = records[d];
            const kind = kindOf(s, d);
            const past = diffDays(d, today) > 0;
            const tracked = diffDays(s.since, d) >= 0;
            const missed = !rec && past && tracked && kind !== 'rest';
            const num = parseKey(d).getDate();
            return (
              <View key={i} style={k.cell}>
                {rec ? (
                  <Press onPress={() => onDay(d)} style={[k.dot, { borderWidth: 3, borderColor: delayMin(rec, s) <= ON_TIME ? mood.done.bg : mood.due.bg }]}>
                    <Image source={{ uri: photoUri(rec.file) }} style={k.img} />
                    <View style={k.scrim} />
                    <Txt v="chip" c="#fff">{num}</Txt>
                  </Press>
                ) : (
                  <View style={[k.dot, missed && { backgroundColor: mood.due.soft }, d === today && { borderWidth: 2.5, borderColor: color.ink }, kind === 'rest' && tracked && { backgroundColor: mood.rest.soft }]}>
                    {missed ? <Ionicons name="close" size={16} color={mood.due.deep} /> : <Txt v="chip" c={past && !tracked ? color.faint : d === today ? color.ink : color.muted}>{num}</Txt>}
                  </View>
                )}
                {kind === 'placebo' && tracked && <View style={k.placebo} />}
              </View>
            );
          })}
        </View>
        <View style={[ui.row, k.legend]}>
          <Legend c={mood.done.bg} t="a tiempo" /><Legend c={mood.due.bg} t="tarde" /><Legend c={mood.due.soft} t="sin foto" /><Legend c={color.placebo} t="placebo" small />
        </View>
      </Card>

      <View style={[ui.row, { gap: space.md }]}>
        <Stat big={String(streakOf(s, records, today))} label="días seguidos" bg={mood.rest.soft} />
        <Stat big={due ? `${Math.round((onTime / due) * 100)}%` : '–'} label="a tiempo" bg={mood.done.soft} />
        <Stat big={recs.length ? fmtDurShort(avg) : '–'} label="retraso medio" bg={mood.wait.soft} />
      </View>

      <View style={[ui.row, { gap: 6, justifyContent: 'center' }]}>
        <Ionicons name="lock-closed" size={13} color={color.muted} />
        <Txt v="small" c={color.muted}>Las fotos se guardan solo en tu teléfono.</Txt>
      </View>
    </ScrollView>
  );
}

const Legend = ({ c, t, small }: { c: string; t: string; small?: boolean }) => (
  <View style={[ui.row, { gap: 5 }]}>
    <View style={{ width: small ? 6 : 10, height: small ? 6 : 10, borderRadius: 5, backgroundColor: c }} />
    <Txt v="small" c={color.muted} style={{ fontSize: 12 }}>{t}</Txt>
  </View>
);

const Stat = ({ big, label, bg }: { big: string; label: string; bg: string }) => (
  <View style={[k.stat, { backgroundColor: bg }]}>
    <Txt v="display" lines={1} style={{ fontSize: 24, lineHeight: 30, letterSpacing: -0.8 }}>{big}</Txt>
    <Txt v="small" c={color.muted}>{label}</Txt>
  </View>
);

const k = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: space.sm },
  cell: { width: `${100 / 7}%`, aspectRatio: 0.92, alignItems: 'center', justifyContent: 'center' },
  dot: { width: '84%', aspectRatio: 1, borderRadius: 99, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: color.fill },
  img: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  scrim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(29,17,40,0.25)' },
  placebo: { position: 'absolute', bottom: 0, width: 5, height: 5, borderRadius: 3, backgroundColor: color.placebo },
  legend: { gap: space.md, justifyContent: 'center', flexWrap: 'wrap', marginTop: space.md },
  stat: { flex: 1, borderRadius: radius.md, padding: space.md, alignSelf: 'stretch' },
});
