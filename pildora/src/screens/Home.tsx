import { Ionicons } from '@expo/vector-icons';
import { Image, Linking, ScrollView, StyleSheet, View } from 'react-native';
import { art } from '../art';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Blister } from '../Blister';
import {
  CYCLE, ON_TIME, PACKS, type Records, type Settings, addDays, cycleDay, cycleStart, delayMin, diffDays, dow, fmtDay, fmtDur, fmtDurShort, fmtLong, fmtTime, kindOf, nextPillDay,
} from '../pack';
import { slots } from '../plan';
import { color, maxWidth, mood, radius, space, type MoodName } from '../theme';
import { Bubble, Button, Card, Chip, Press, Txt, ui } from '../ui';

export const streakOf = (s: Settings, records: Records, today: string) => {
  let n = 0;
  for (let d = records[today] ? today : addDays(today, -1); diffDays(s.since, d) >= 0; d = addDays(d, -1)) {
    if (kindOf(s, d) === 'rest') continue;
    if (!records[d]) break;
    n++;
  }
  return n;
};

export const moodOf = (s: Settings, records: Records, today: string, now: Date): MoodName => {
  if (kindOf(s, today) === 'rest') return 'rest';
  if (records[today]) return 'done';
  return now.getHours() * 60 + now.getMinutes() >= s.hour * 60 + s.minute ? 'due' : 'wait';
};

type P = { settings: Settings; records: Records; today: string; now: Date; notifOk: boolean; onPhoto: () => void; onDay: (day: string) => void };

export function Home({ settings: s, records, today, now, notifOk, onPhoto, onDay }: P) {
  const top = useSafeAreaInsets().top;
  const name = moodOf(s, records, today, now);
  const m = mood[name];
  const rec = records[today];
  const total = PACKS[s.pack].active + PACKS[s.pack].placebo;
  const pillNo = cycleDay(s, today) + 1;
  const time = fmtTime(s.hour, s.minute);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const dueMin = s.hour * 60 + s.minute;
  const next = nextPillDay(s, today);
  const nextLabel = next === addDays(today, 1) ? 'mañana' : `el ${fmtDay(next)}`;
  const streak = streakOf(s, records, today);
  const placebo = kindOf(s, today) === 'placebo';
  const late = rec ? delayMin(rec, s) : 0;
  const yesterday = addDays(today, -1);
  const missedYesterday = !records[yesterday] && kindOf(s, yesterday) !== 'rest' && diffDays(s.since, yesterday) >= 0;

  // El titular cambia con el estado: cuánto falta, cuánto llevas tarde o a qué hora la tomaste.
  const head = {
    wait: { label: 'Faltan', big: fmtDurShort(dueMin - nowMin), sub: `Hoy a las ${time}. Puedes registrarla desde ya.` },
    due: { label: nowMin - dueMin < 1 ? 'Es ahora' : 'Vas tarde', big: nowMin - dueMin < 1 ? time : fmtDurShort(nowMin - dueMin), sub: `Van ${Math.min(slots(s).length, Math.floor((nowMin - dueMin) / s.intervalMin) + 1)} avisos. No paro hasta ver la foto.` },
    done: { label: 'Tomada a las', big: rec ? fmtTime(new Date(rec.at).getHours(), new Date(rec.at).getMinutes()) : '', sub: `${late <= ON_TIME ? 'A tiempo' : `${fmtDur(late)} tarde`}. Avisos apagados hasta ${nextLabel} a las ${time}.` },
    rest: { label: 'Descanso', big: `${cycleDay(s, today) - PACKS[s.pack].active + 1} de ${CYCLE - PACKS[s.pack].active}`, sub: `Sin pastilla hoy. Blíster nuevo ${nextLabel} a las ${time}.` },
  }[name];

  const left = total - cycleDay(s, today) - (rec ? 1 : 0);
  const packEnd = addDays(cycleStart(s, today), total - 1);

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 120 }} style={{ backgroundColor: color.paper }}>
      <View style={[h.hero, { backgroundColor: m.bg, paddingTop: top + space.md }]}>
        <View style={h.inner}>
          {/* El objeto 3D del estado asoma por la esquina. */}
          <Image source={art.mood[name]} style={h.mascot} />
          <Txt v="label" style={{ opacity: 0.7 }}>{fmtLong(today)}</Txt>
          <View style={[h.streak, { marginTop: space.sm }]}>
            <Ionicons name="flame" size={15} color={streak ? '#FFB020' : color.faint} />
            <Txt v="title" c={color.paper}>{streak}</Txt>
          </View>

          <View style={{ marginTop: space.xxl }}>
            <Txt v="h2">{head.label}</Txt>
            <Txt v="mega" lines={1} style={{ marginTop: -2 }}>{head.big}</Txt>
            <Txt v="body" style={{ opacity: 0.8, marginTop: space.xs }}>{head.sub}</Txt>
          </View>

          <View style={{ marginTop: space.xl }}>
            <Blister settings={s} records={records} today={today} onToday={onPhoto} onDay={onDay} />
          </View>

          {name === 'rest' ? null : rec ? (
            <View style={[ui.row, { gap: space.sm, marginTop: space.lg }]}>
              <Button label="Ver foto" icon="image" onPress={() => onDay(today)} style={{ flex: 1, alignSelf: 'auto' }} />
              <Button label="Repetir" icon="camera" tone="ghost" onPress={onPhoto} style={{ flex: 1, alignSelf: 'auto' }} />
            </View>
          ) : (
            <Button testID="cta" label={`Sacar ${placebo ? 'el placebo' : 'la pastilla'} ${pillNo}`} icon="camera" onPress={onPhoto} style={{ marginTop: space.lg }} />
          )}
        </View>
      </View>

      <View style={[ui.page, { marginTop: space.xl }]}>
        {!notifOk && (
          <Press onPress={() => Linking.openSettings()}>
            <Card bg={mood.due.soft} style={h.alert}>
              <Bubble name="notifications-off" bg={color.card} fg={mood.due.deep} />
              <View style={{ flex: 1 }}>
                <Txt v="title">Los avisos están apagados</Txt>
                <Txt v="small" c={color.muted}>Toca para activarlos en los ajustes del teléfono.</Txt>
              </View>
              <Ionicons name="arrow-forward" size={18} color={color.ink} />
            </Card>
          </Press>
        )}

        {missedYesterday && (
          <Card bg={mood.due.soft} style={h.alert}>
            <Bubble name="alert" bg={color.card} fg={mood.due.deep} />
            <View style={{ flex: 1 }}>
              <Txt v="title">Ayer no hubo foto</Txt>
              <Txt v="small" c={color.muted}>Si no la tomaste, revisa el instructivo de tu anticonceptivo para saber qué hacer.</Txt>
            </View>
          </Card>
        )}

        <View style={[ui.row, { gap: space.md, alignItems: 'stretch' }]}>
          <Card style={h.tile}>
            <Txt v="label" c={color.muted}>Últimos 7 días</Txt>
            <View style={h.bars}>
              {[-6, -5, -4, -3, -2, -1, 0].map((o) => {
                const d = addDays(today, o);
                const r = records[d];
                const off = kindOf(s, d) === 'rest' || diffDays(s.since, d) < 0;
                const delay = r ? Math.max(0, delayMin(r, s)) : 0;
                const hgt = r ? 22 + Math.min(delay, 120) / 120 * 34 : 8;
                const bg = r ? (delay <= ON_TIME ? mood.done.bg : mood.due.bg) : off || o === 0 ? color.fill : mood.due.soft;
                return (
                  <View key={o} style={h.barCol}>
                    <View style={[h.bar, { height: hgt, backgroundColor: bg }]} />
                    <Txt v="small" c={o === 0 ? color.ink : color.faint} style={{ fontSize: 11 }}>{dow(d).slice(0, 1)}</Txt>
                  </View>
                );
              })}
            </View>
            <Txt v="small" c={color.muted}>Barra baja y verde: a tiempo.</Txt>
          </Card>

          <Card style={h.tile} bg={left <= 7 && name !== 'rest' ? mood.rest.soft : color.card}>
            <Txt v="label" c={color.muted}>Te quedan</Txt>
            <Txt v="display" style={{ marginTop: space.sm }}>{name === 'rest' ? 0 : left}</Txt>
            <Txt v="small" c={color.muted} style={{ marginTop: space.xs }}>
              {name === 'rest' ? `Empiezas blíster ${nextLabel}.` : left <= 7 ? `Se acaba el ${fmtDay(packEnd)}. Ten listo el siguiente.` : `Este blíster se acaba el ${fmtDay(packEnd)}.`}
            </Txt>
          </Card>
        </View>

        <View style={[ui.row, { gap: space.sm, justifyContent: 'center', marginTop: space.xs }]}>
          <Chip icon="finger-print" label="Toca la pastilla de hoy para registrarla" bg="transparent" fg={color.muted} />
        </View>
      </View>
    </ScrollView>
  );
}

const h = StyleSheet.create({
  hero: { borderBottomLeftRadius: radius.xl, borderBottomRightRadius: radius.xl, paddingBottom: space.xxl },
  inner: { paddingHorizontal: space.xl, maxWidth, width: '100%', alignSelf: 'center' },
  mascot: { position: 'absolute', right: space.md, top: -12, width: 122, height: 122 },
  streak: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: color.ink, borderRadius: radius.pill, paddingVertical: 6, paddingHorizontal: 12 },
  alert: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, shadowOpacity: 0 },
  tile: { flex: 1, padding: space.lg },
  bars: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: 78, marginVertical: space.sm },
  barCol: { alignItems: 'center', justifyContent: 'flex-end', gap: 4, flex: 1 },
  bar: { width: 12, borderRadius: 6 },
});
