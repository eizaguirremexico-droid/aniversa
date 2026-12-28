import { Ionicons } from '@expo/vector-icons';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Blister } from '../Blister';
import {
  CYCLE, ON_TIME, PACKS, type Records, type Settings, addDays, cycleDay, delayMin, diffDays, fmtDay, fmtDur, fmtLong, fmtTime, kindOf, nextPillDay,
} from '../pack';
import { slots } from '../plan';
import { InstallCard } from '../Guide';
import { Mascot } from '../Mascot';
import { Quiet } from '../PairPanel';
import { color, space, type MoodName } from '../theme';
import { Button, Press, Txt, ui, Rise } from '../ui';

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

type P = { settings: Settings; records: Records; today: string; now: Date; notifOk: boolean; onNotif: () => void; offline: boolean; onGuide: () => void; onPhoto: () => void; onDay: (day: string) => void; onDeny: () => void };

export function Home({ settings: s, records, today, now, notifOk, onNotif, offline, onGuide, onPhoto, onDay, onDeny }: P) {
  const top = useSafeAreaInsets().top;
  const name = moodOf(s, records, today, now);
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

  // Jerarquía: una etiqueta, un dato gigante y una frase. El tono sube con el retraso.
  const what = `${placebo ? 'Placebo' : 'Pastilla'} ${pillNo} de ${total}`;
  const lateNow = nowMin - dueMin;
  const nags = Math.min(slots(s).length, Math.floor(lateNow / s.intervalMin) + 1);
  const dur = (min: number): Big => (min < 60 ? [[`${min}`, 'min']] : min % 60 ? [[`${Math.floor(min / 60)}`, 'h'], [`${min % 60}`, 'min']] : [[`${Math.floor(min / 60)}`, 'h']]);
  const restDay = cycleDay(s, today) - PACKS[s.pack].active + 1;
  const one = (n: string, unit?: string): Big => [[n, unit]];
  const head: { over: string; big: Big; sub: string } = {
    wait: { over: what, big: one(time), sub: `Faltan ${fmtDur(dueMin - nowMin)}. Te aviso a esa hora.` },
    due: lateNow < 15
      ? { over: 'Ya es hora', big: one(time), sub: `Toca: ${what.toLowerCase()}. Mándame la foto del blíster y te dejo en paz.` }
      : { over: 'Vas tarde', big: dur(lateNow), sub: `Van ${nags} avisos y voy a seguir. Solo la foto me calla.` },
    done: { over: rec?.by ? `La registró ${rec.by}` : 'Tomada', big: one(rec ? fmtTime(new Date(rec.at).getHours(), new Date(rec.at).getMinutes()) : ''), sub: `${late <= ON_TIME ? 'Justo a tiempo' : `${fmtDur(late)} tarde, pero cuenta`}. Me callo hasta ${nextLabel} a las ${time}.` },
    rest: { over: 'Descanso', big: one(`${restDay}`, `de ${CYCLE - PACKS[s.pack].active}`), sub: `Hoy no hay pastilla. Blíster nuevo ${nextLabel}.` },
  }[name];

  const wide = useWindowDimensions().width >= 700;
  const left = total - cycleDay(s, today) - (rec ? 1 : 0);
  const hasPlacebo = PACKS[s.pack].placebo > 0;

  const topbar = (
      <Rise style={ui.between}>
        <Txt v="small" c={color.muted}>{cap(fmtLong(today))}</Txt>
        <Txt v="small" c={color.muted}><Txt v="small" style={{ fontWeight: '800' }}>{streak}</Txt> {streak === 1 ? 'día seguido' : 'días seguidos'}</Txt>
      </Rise>
  );
  const hero = (
      <Rise delay={60} style={{ marginTop: space.lg }}>
        <Rise key={head.over} from={10}><Txt v="over">{head.over}</Txt></Rise>
        <View style={[ui.between, { alignItems: 'flex-end', marginTop: space.sm }]}>
          <Rise key={head.big.map((x) => x.join('')).join('|')} from={28} style={{ flex: 1 }}>
            {head.big.map(([n, unit]) => (
              <Txt key={n + (unit ?? '')} v="mega" lines={1}>
                {n}{unit ? <Txt v="display" style={{ letterSpacing: -1 }}> {unit}</Txt> : null}
              </Txt>
            ))}
          </Rise>
          <View style={{ marginBottom: 10, marginRight: 4 }}><Mascot mood={name} size={104} /></View>
        </View>
        <Txt v="body" c={color.muted} style={{ marginTop: space.md, maxWidth: 320 }}>{head.sub}</Txt>
      </Rise>
  );
  const pack = (
      <Rise delay={130}>
      <Blister
        settings={s} records={records} today={today} onToday={onPhoto} onDay={onDay}
        footer={(
          <View style={[ui.between, { marginTop: space.lg, paddingHorizontal: space.sm }]}>
            <Txt v="small" c={color.muted}>{name === 'rest' ? `Blíster nuevo ${nextLabel}` : left === 1 ? 'Queda 1' : `Quedan ${left}`}</Txt>
            {hasPlacebo && (
              <View style={[ui.row, { gap: 6 }]}>
                <View style={h.key} />
                <Txt v="small" c={color.muted}>Placebo</Txt>
              </View>
            )}
          </View>
        )}
      />
      </Rise>
  );
  const notes = (
    <>
      {offline && (
        <View style={h.note}>
          <View style={{ flex: 1 }}>
            <Txt v="title">Sin conexión</Txt>
            <Txt v="small" c={color.muted}>{rec ? 'Tu foto está guardada. Los avisos paran cuando vuelva el internet.' : 'Los avisos necesitan internet. Reintento sola.'}</Txt>
          </View>
        </View>
      )}
      {!notifOk && (
        <Press testID="notif-on" onPress={onNotif} style={h.note}>
          <View style={{ flex: 1 }}>
            <Txt v="title">Me tienes silenciada</Txt>
            <Txt v="small" c={color.muted}>Toca aquí para activar los avisos. Sin ellos no puedo recordarte.</Txt>
          </View>
          <Ionicons name="arrow-forward" size={20} color={color.ink} />
        </Press>
      )}
      {missedYesterday && (
        <View style={h.note}>
          <View style={{ flex: 1 }}>
            <Txt v="title">Ayer no vi tu foto</Txt>
            <Txt v="small" c={color.muted}>Si no la tomaste, revisa el instructivo de tu anticonceptivo.</Txt>
          </View>
        </View>
      )}
    </>
  );
  const cta = (
      <Rise delay={220} from={30}>
      {name === 'rest' ? null : rec?.by ? (
        <View style={{ gap: space.sm }}>
          <Button label="Tomar mi propia foto" tone="ghost" onPress={onPhoto} />
          <Quiet testID="deny" label="No la he tomado" onPress={onDeny} />
        </View>
      ) : rec ? (
        <View style={[ui.row, { gap: space.sm }]}>
          <Button label="Ver la foto" tone="ghost" onPress={() => onDay(today)} style={{ flex: 1, alignSelf: 'auto' }} />
          <Button label="Repetir" tone="ghost" onPress={onPhoto} style={{ flex: 1, alignSelf: 'auto' }} />
        </View>
      ) : (
        <Button testID="cta" label="Tomar foto del blíster" onPress={onPhoto} />
      )}
      </Rise>
  );

  const add = <InstallCard onPress={onGuide} />;

  // Pantalla ancha (teléfono plegable abierto, tableta): dos columnas, el
  // estado y la acción a la izquierda y el blíster a la derecha.
  if (wide) {
    return (
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[ui.page, { maxWidth: 1040, paddingTop: top + space.xl, paddingBottom: space.xxl, flexGrow: 1 }]}>
        {topbar}
        <View style={{ flex: 1, flexDirection: 'row', gap: space.xxxl, alignItems: 'center' }}>
          <View style={{ flex: 1, gap: space.xl }}>{hero}{cta}{add}</View>
          <View style={{ flex: 1, gap: space.lg }}>{pack}{notes}</View>
        </View>
      </ScrollView>
    );
  }

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[ui.page, { paddingTop: top + space.xl, paddingBottom: space.xxl, flexGrow: 1 }]}>
      {topbar}
      {hero}
      {pack}
      {notes}
      <View style={{ flex: 1, minHeight: space.sm }} />
      {cta}
      {add}
    </ScrollView>
  );
}

type Big = [string, string?][];

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1).toLowerCase();

const h = StyleSheet.create({
  key: { width: 14, height: 14, borderRadius: 7, backgroundColor: color.placebo },
  note: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: color.card, borderRadius: 22, padding: space.lg },
});
