import { Ionicons } from '@expo/vector-icons';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Blister } from '../Blister';
import {
  CYCLE, ON_TIME, PACKS, type Records, type Settings, addDays, cycleDay, cycleStart, delayMin, diffDays, dow, fmtDay, fmtDur, fmtLong, fmtTime, kindOf, nextPillDay,
} from '../pack';
import { slots } from '../plan';
import { Mascot, Say } from '../Mascot';
import { color, maxWidth, mood, radius, space, type MoodName } from '../theme';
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
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: space.xxxl }} style={{ backgroundColor: color.paper }}>
      <View style={[h.hero, { backgroundColor: m.bg, paddingTop: top + space.md }]}>
        <View style={h.inner}>
          <View style={ui.between}>
            <Txt v="label" c={color.ink}>{cap(fmtLong(today))}</Txt>
            <View style={h.streak}>
              <Ionicons name="flame" size={16} color={streak ? '#FF8A1F' : color.faint} />
              <Txt v="chip">{streak}</Txt>
            </View>
          </View>
          <View style={[ui.row, { alignItems: 'flex-end', marginTop: space.md }]}>
            <Say style={{ flex: 1, marginBottom: space.xxl }}>
              <Txt v="h2">{head.big}</Txt>
              <Txt v="small" c={color.muted} style={{ marginTop: 2, fontSize: 14, lineHeight: 19 }}>{head.sub}</Txt>
            </Say>
            <View style={{ marginLeft: space.sm, marginBottom: -6 }}><Mascot mood={name} size={118} /></View>
          </View>
        </View>
      </View>

      <View style={[ui.page, { marginTop: -space.lg }]}>
        <Blister settings={s} records={records} today={today} accent={name === 'due' ? mood.due.bg : color.ink} onToday={onPhoto} onDay={onDay} />

        {name === 'rest' ? null : rec ? (
          <View style={[ui.row, { gap: space.sm }]}>
            <Button label="Ver la foto" tone="ghost" onPress={() => onDay(today)} style={{ flex: 1, alignSelf: 'auto' }} />
            <Button label="Repetir" tone="ghost" icon="camera" onPress={onPhoto} style={{ flex: 1, alignSelf: 'auto' }} />
          </View>
        ) : (
          <Button testID="cta" label="Tomar la foto" icon="camera" onPress={onPhoto} />
        )}

        {!notifOk && (
          <Press onPress={() => Linking.openSettings()} style={[ui.card, h.alert]}>
            <Ionicons name="notifications-off" size={22} color={color.accent} />
            <View style={{ flex: 1 }}>
              <Txt v="title">Me tienes silenciada</Txt>
              <Txt v="small" c={color.muted}>Activa los avisos en los ajustes del teléfono.</Txt>
            </View>
            <Ionicons name="chevron-forward" size={18} color={color.faint} />
          </Press>
        )}
        {missedYesterday && (
          <View style={[ui.card, h.alert]}>
            <Ionicons name="alert-circle" size={22} color={color.accent} />
            <View style={{ flex: 1 }}>
              <Txt v="title">Ayer no vi tu foto</Txt>
              <Txt v="small" c={color.muted}>Si no la tomaste, revisa el instructivo de tu anticonceptivo.</Txt>
            </View>
          </View>
        )}

        <View style={[ui.card, { backgroundColor: color.card, gap: space.md }]}>
          <View style={ui.between}>
            <Txt v="title">Esta semana</Txt>
            <Txt v="chip" c={color.muted}>{streak === 1 ? '1 día de racha' : `${streak} días de racha`}</Txt>
          </View>
          <View style={ui.between}>
            {week.map((d) => {
              const r = records[d];
              const off = kindOf(s, d) === 'rest' || diffDays(s.since, d) < 0;
              const miss = !r && !off && d !== today;
              const bg = r ? (delayMin(r, s) <= ON_TIME ? mood.done.bg : '#FFC93C') : miss ? mood.due.soft : color.fill;
              return (
                <View key={d} style={{ alignItems: 'center', gap: 4 }}>
                  <Txt v="small" c={d === today ? color.ink : color.faint} style={d === today ? { fontFamily: 'Nunito_800ExtraBold' } : undefined}>{dow(d).slice(0, 2)}</Txt>
                  <View style={[h.day, { backgroundColor: bg }, d === today && !r && { borderWidth: 2, borderColor: color.ink, borderStyle: 'dashed' }]}>
                    {r ? <Ionicons name="checkmark" size={18} color={color.ink} /> : miss ? <Ionicons name="close" size={16} color={color.accent} /> : null}
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        <View style={[ui.card, { backgroundColor: color.card, gap: space.sm }]}>
          <View style={ui.between}>
            <Txt v="title">{name === 'rest' ? 'Blíster terminado' : `Te quedan ${left}`}</Txt>
            <Txt v="chip" c={left <= 7 && name !== 'rest' ? color.accent : color.muted}>{name === 'rest' ? `nuevo ${nextLabel}` : `hasta el ${fmtDay(packEnd)}`}</Txt>
          </View>
          <View style={h.track}><View style={[h.fill, { width: `${Math.max(6, (taken / total) * 100)}%` }]} /></View>
        </View>
      </View>
    </ScrollView>
  );
}

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1).toLowerCase();

const h = StyleSheet.create({
  hero: { paddingBottom: space.xxl },
  inner: { paddingHorizontal: space.xl, maxWidth, width: '100%', alignSelf: 'center' },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: color.card, borderRadius: radius.pill, paddingVertical: 4, paddingHorizontal: 10, borderWidth: 2, borderColor: color.ink },
  alert: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: mood.due.soft, borderColor: '#F5C3B0' },
  day: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  track: { height: 16, borderRadius: 8, backgroundColor: color.fill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 8, backgroundColor: color.primary },
});
