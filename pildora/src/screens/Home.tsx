import { Ionicons } from '@expo/vector-icons';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Blister } from '../Blister';
import {
  CYCLE, ON_TIME, PACKS, type Records, type Settings, addDays, cycleDay, cycleStart, delayMin, diffDays, dow, fmtDay, fmtDur, fmtLong, fmtTime, kindOf, nextPillDay,
} from '../pack';
import { slots } from '../plan';
import { Mascot, Say } from '../Mascot';
import { color, mood, space, type MoodName } from '../theme';
import { Button, Press, Txt, ui } from '../ui';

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

  // Pili habla: dice qué pasa hoy y sube el tono mientras más tarde vas.
  const what = `${placebo ? 'el placebo' : 'la pastilla'} ${pillNo}`;
  const lateNow = nowMin - dueMin;
  const nags = Math.min(slots(s).length, Math.floor(lateNow / s.intervalMin) + 1);
  const head = {
    wait: { big: `Hoy a las ${time}`, sub: `Faltan ${fmtDur(dueMin - nowMin)} para ${what}. Si ya te la tomaste, mándame la foto.` },
    due: lateNow < 15
      ? { big: '¡Ya es hora!', sub: `Toca ${what}. Mándame la foto del blíster y te dejo en paz.` }
      : lateNow < 60
        ? { big: `¡Oye! Vas ${fmtDur(lateNow)} tarde`, sub: `Ya van ${nags} avisos. Yo no me canso.` }
        : { big: `¡${fmtDur(lateNow)} tarde!`, sub: `Van ${nags} avisos y voy a seguir. Solo la foto me calla.` },
    done: { big: `¡Eso! A las ${rec ? fmtTime(new Date(rec.at).getHours(), new Date(rec.at).getMinutes()) : ''}`, sub: `${late <= ON_TIME ? 'Justo a tiempo' : `${fmtDur(late)} tarde, pero cuenta`}. Me callo hasta ${nextLabel} a las ${time}.` },
    rest: { big: 'Hoy descansamos', sub: `Día ${cycleDay(s, today) - PACKS[s.pack].active + 1} de ${CYCLE - PACKS[s.pack].active} sin pastilla. Blíster nuevo ${nextLabel}.` },
  }[name];

  const left = total - cycleDay(s, today) - (rec ? 1 : 0);
  const taken = total - left;
  const packEnd = addDays(cycleStart(s, today), total - 1);
  const week = [-6, -5, -4, -3, -2, -1, 0].map((o) => addDays(today, o));

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 120 }} style={{ backgroundColor: color.paper }}>
      {/* El estado tiñe la parte alta y se funde con el fondo. */}
      <View style={h.tint} pointerEvents="none">
        <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 10 10">
          <Defs><LinearGradient id="tint" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={m.soft} /><Stop offset="1" stopColor={color.paper} /></LinearGradient></Defs>
          <Rect x={0} y={0} width={10} height={10} fill="url(#tint)" />
        </Svg>
      </View>

      <View style={[ui.page, { paddingTop: top + space.md }]}>
        <View>
          <Txt v="label" c={color.muted}>{cap(fmtLong(today))}</Txt>
          <Txt v="display">Hoy</Txt>
        </View>

        <View style={[ui.row, { alignItems: 'flex-end' }]}>
          <Say style={{ flex: 1, marginBottom: space.lg }}>
            <Txt v="h2" c={name === 'due' ? color.accent : color.ink}>{head.big}</Txt>
            <Txt v="chip" c={color.muted} style={{ marginTop: 2 }}>{head.sub}</Txt>
          </Say>
          <View style={{ marginLeft: space.md }}><Mascot mood={name} size={104} /></View>
        </View>

        <Blister settings={s} records={records} today={today} accent={name === 'due' ? mood.due.bg : color.primary} onToday={onPhoto} onDay={onDay} />

        {name === 'rest' ? null : rec ? (
          <View style={[ui.row, { gap: space.sm }]}>
            <Button label="Ver la foto" tone="ghost" onPress={() => onDay(today)} style={{ flex: 1, alignSelf: 'auto' }} />
            <Button label="Repetir" tone="ghost" icon="camera" onPress={onPhoto} style={{ flex: 1, alignSelf: 'auto' }} />
          </View>
        ) : (
          <Button testID="cta" label="Tomar la foto" icon="camera" onPress={onPhoto} style={name === 'due' ? { backgroundColor: mood.due.bg } : undefined} />
        )}

        {(!notifOk || missedYesterday) && (
          <View style={ui.list}>
            {!notifOk && (
              <Press onPress={() => Linking.openSettings()} style={ui.li}>
                <Ionicons name="notifications-off" size={22} color={mood.due.bg} />
                <View style={{ flex: 1 }}>
                  <Txt v="title">Me tienes silenciada</Txt>
                  <Txt v="small" c={color.muted}>Activa los avisos en los ajustes del teléfono.</Txt>
                </View>
                <Ionicons name="chevron-forward" size={18} color={color.faint} />
              </Press>
            )}
            {missedYesterday && (
              <View style={[ui.li, !notifOk && ui.liSep]}>
                <Ionicons name="alert-circle" size={22} color={mood.due.bg} />
                <View style={{ flex: 1 }}>
                  <Txt v="title">Ayer no vi tu foto</Txt>
                  <Txt v="small" c={color.muted}>Si no la tomaste, revisa el instructivo de tu anticonceptivo.</Txt>
                </View>
              </View>
            )}
          </View>
        )}

        {/* Un solo resumen: la semana y lo que queda del blíster. */}
        <View style={ui.list}>
          <View style={{ paddingVertical: space.lg, gap: space.md }}>
            <View style={ui.between}>
              <Txt v="title">Esta semana</Txt>
              <View style={[ui.row, { gap: 4 }]}>
                <Ionicons name="flame" size={15} color={streak ? color.primary : color.faint} />
                <Txt v="chip" c={color.muted}>{streak === 1 ? '1 día seguido' : `${streak} días seguidos`}</Txt>
              </View>
            </View>
            <View style={ui.between}>
              {week.map((d) => {
                const r = records[d];
                const off = kindOf(s, d) === 'rest' || diffDays(s.since, d) < 0;
                const miss = !r && !off && d !== today;
                const isToday = d === today;
                return (
                  <View key={d} style={{ alignItems: 'center', gap: 6 }}>
                    <Txt v="small" c={isToday ? color.ink : color.muted} style={{ fontSize: 12, fontWeight: isToday ? '700' : '500' }}>{dow(d).slice(0, 1)}</Txt>
                    <View style={[h.day, r && { backgroundColor: delayMin(r, s) <= ON_TIME ? mood.done.bg : '#FF9500' }, miss && { backgroundColor: mood.due.soft }, isToday && !r && !off && { borderWidth: 2, borderColor: color.primary }]}>
                      {r ? <Ionicons name="checkmark" size={17} color="#fff" /> : miss ? <Ionicons name="close" size={15} color={mood.due.deep} /> : !isToday || off ? <View style={h.dot} /> : null}
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
          <View style={[ui.liSep, { paddingVertical: space.lg, gap: space.md }]}>
            <View style={ui.between}>
              <Txt v="title">{name === 'rest' ? 'Blíster terminado' : left === 1 ? 'Te queda 1' : `Te quedan ${left}`}</Txt>
              <Txt v="chip" c={color.muted}>{name === 'rest' ? `nuevo ${nextLabel}` : `hasta el ${fmtDay(packEnd)}`}</Txt>
            </View>
            <View style={h.track}><View style={[h.fill, { width: `${Math.max(4, (taken / total) * 100)}%` }]} /></View>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1).toLowerCase();

const h = StyleSheet.create({
  tint: { position: 'absolute', top: 0, left: 0, right: 0, height: 380 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: color.line },
  day: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  track: { height: 8, borderRadius: 4, backgroundColor: color.fill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4, backgroundColor: color.primary },
});
