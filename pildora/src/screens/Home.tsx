import { Ionicons } from '@expo/vector-icons';
import { Image, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Blister } from '../Blister';
import { PACKS, type Records, type Settings, addDays, cycleDay, diffDays, dow, fmtDay, fmtLong, fmtTime, kindOf, nextPillDay, parseKey } from '../pack';
import { photoUri } from '../store';
import { Card, IconBubble, PrimaryButton, Ring, SoftButton, T, ui } from '../ui';

export const streakOf = (s: Settings, records: Records, today: string) => {
  let n = 0;
  for (let d = records[today] ? today : addDays(today, -1); diffDays(s.since, d) >= 0; d = addDays(d, -1)) {
    if (kindOf(s, d) === 'rest') continue;
    if (!records[d]) break;
    n++;
  }
  return n;
};

type P = { settings: Settings; records: Records; today: string; now: Date; notifOk: boolean; onPhoto: () => void; onView: (u: string) => void };

export function Home({ settings: s, records, today, now, notifOk, onPhoto, onView }: P) {
  const kind = kindOf(s, today);
  const rec = records[today];
  const yesterday = records[addDays(today, -1)];
  const total = PACKS[s.pack].active + PACKS[s.pack].placebo;
  const pillNo = cycleDay(s, today) + 1;
  const time = fmtTime(s.hour, s.minute);
  const late = now.getHours() * 60 + now.getMinutes() >= s.hour * 60 + s.minute;
  const next = nextPillDay(s, today);
  const nextLabel = next === addDays(today, 1) ? 'mañana' : `el ${fmtDay(next)}`;
  const streak = streakOf(s, records, today);

  return (
    <ScrollView contentContainerStyle={ui.page} showsVerticalScrollIndicator={false}>
      <View style={h.header}>
        <View>
          <Text style={ui.kicker}>{fmtLong(today)}</Text>
          <Text style={ui.h1}>Hoy</Text>
        </View>
        <View style={h.streak}>
          <Ionicons name="flame" size={16} color={streak ? T.warn : T.faint} />
          <Text style={[h.streakText, !streak && { color: T.faint }]}>{streak}</Text>
        </View>
      </View>

      <View style={h.week}>
        {[-3, -2, -1, 0, 1, 2, 3].map((o) => {
          const d = addDays(today, o);
          const k = kindOf(s, d);
          const done = !!records[d];
          const missed = !done && o < 0 && k !== 'rest' && diffDays(s.since, d) >= 0;
          return (
            <View key={o} style={h.day}>
              <Text style={[h.dayName, o === 0 && { color: T.ink }]}>{dow(d).slice(0, 2)}</Text>
              <View style={[h.dayDot, o === 0 && h.dayToday, done && h.dayDone, missed && h.dayMissed]}>
                {done ? <Ionicons name="checkmark" size={16} color="#fff" /> : missed ? <Ionicons name="close" size={15} color={T.accent} /> : (
                  <Text style={[h.dayNum, o === 0 && { color: T.ink }]}>{parseKey(d).getDate()}</Text>
                )}
              </View>
            </View>
          );
        })}
      </View>

      {!notifOk && (
        <Pressable onPress={() => Linking.openSettings()}>
          <Card style={h.alert}>
            <IconBubble name="notifications-off" color={T.warn} bg="#fff" />
            <View style={{ flex: 1 }}>
              <Text style={ui.h2}>Notificaciones apagadas</Text>
              <Text style={ui.small}>Toca para activarlas; sin ellas no puedo avisarte.</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={T.sub} />
          </Card>
        </Pressable>
      )}

      <Card style={h.hero}>
        {kind === 'rest' ? (
          <>
            <IconBubble name="cafe-outline" size={72} />
            <Text style={h.title}>Semana de descanso</Text>
            <Text style={[ui.body, h.center]}>Empiezas blíster nuevo {nextLabel} a las {time}. Ese día vuelven los recordatorios.</Text>
          </>
        ) : (
          <>
            <Ring size={176} stroke={14} progress={(rec ? pillNo : pillNo - 1) / total} color={rec ? T.ok : T.accent}>
              {rec ? <Ionicons name="checkmark" size={30} color={T.ok} style={{ marginBottom: -4 }} /> : <Text style={h.ringLabel}>{kind === 'placebo' ? 'placebo' : 'pastilla'}</Text>}
              <Text style={h.ringNum}>{pillNo}</Text>
              <Text style={h.ringSub}>de {total}</Text>
            </Ring>

            {rec ? (
              <>
                <Text style={h.title}>Registrada a las {fmtTime(new Date(rec.at).getHours(), new Date(rec.at).getMinutes())}</Text>
                <Text style={[ui.body, h.center]}>Recordatorios apagados. El siguiente es {nextLabel} a las {time}.</Text>
                <Pressable style={h.proof} onPress={() => onView(photoUri(rec.file))}>
                  <Image source={{ uri: photoUri(rec.file) }} style={h.proofImg} />
                  <View style={{ flex: 1 }}>
                    <Text style={h.proofTitle}>Foto de hoy</Text>
                    <Text style={ui.small}>Toca para verla</Text>
                  </View>
                  <SoftButton label="Repetir" icon="camera-outline" onPress={onPhoto} />
                </Pressable>
              </>
            ) : (
              <>
                <Text style={h.title}>{late ? 'Ya es hora de tu pastilla' : `Hoy a las ${time}`}</Text>
                <View style={[h.pillChip, late && { backgroundColor: T.accentSoft }]}>
                  <Ionicons name={late ? 'notifications' : 'notifications-outline'} size={14} color={late ? T.accent : T.sub} />
                  <Text style={[h.pillChipText, late && { color: T.accent }]}>
                    {late ? `Insistiendo cada ${s.intervalMin} min` : `Insistiré cada ${s.intervalMin} min hasta ver la foto`}
                  </Text>
                </View>
                <PrimaryButton label="Tomar foto del blíster" icon="camera" onPress={onPhoto} style={{ marginTop: 18 }} />
                {yesterday && (
                  <Pressable style={h.proof} onPress={() => onView(photoUri(yesterday.file))}>
                    <Image source={{ uri: photoUri(yesterday.file) }} style={h.proofImg} />
                    <View style={{ flex: 1 }}>
                      <Text style={h.proofTitle}>Foto de ayer</Text>
                      <Text style={ui.small}>En la de hoy debe faltar una más</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={T.faint} />
                  </Pressable>
                )}
              </>
            )}
          </>
        )}
      </Card>

      <Card style={{ gap: 14 }}>
        <View style={h.header}>
          <Text style={ui.h2}>Tu blíster</Text>
          <View style={h.legend}>
            <View style={[h.legendDot, { backgroundColor: '#5B6470' }]} /><Text style={ui.small}>tomada</Text>
            <View style={[h.legendDot, { backgroundColor: '#7FB77E' }]} /><Text style={ui.small}>placebo</Text>
          </View>
        </View>
        <Blister settings={s} records={records} today={today} />
      </Card>
    </ScrollView>
  );
}

const h = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: T.card, borderRadius: 99, paddingVertical: 8, paddingHorizontal: 14 },
  streakText: { fontSize: 16, fontWeight: '800', color: T.ink },
  week: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { alignItems: 'center', gap: 6, flex: 1 },
  dayName: { fontSize: 11, fontWeight: '700', color: T.faint, letterSpacing: 0.4 },
  dayDot: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: T.chip },
  dayToday: { backgroundColor: T.card, borderWidth: 2, borderColor: T.ink },
  dayDone: { backgroundColor: T.ok, borderWidth: 0 },
  dayMissed: { backgroundColor: T.accentSoft },
  dayNum: { fontSize: 14, fontWeight: '700', color: T.faint },
  alert: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: T.warnSoft, padding: 14 },
  hero: { alignItems: 'center', paddingTop: 28, paddingBottom: 22 },
  center: { textAlign: 'center', marginTop: 6 },
  ringLabel: { fontSize: 12, fontWeight: '700', color: T.sub, textTransform: 'uppercase', letterSpacing: 1 },
  ringNum: { fontSize: 64, fontWeight: '800', color: T.ink, letterSpacing: -3, lineHeight: 68 },
  ringSub: { fontSize: 14, fontWeight: '600', color: T.sub, marginTop: -4 },
  title: { fontSize: 24, fontWeight: '800', color: T.ink, letterSpacing: -0.5, textAlign: 'center', marginTop: 20 },
  pillChip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: T.chip, borderRadius: 99, paddingVertical: 7, paddingHorizontal: 12, marginTop: 10 },
  pillChipText: { fontSize: 13, fontWeight: '600', color: T.sub },
  proof: { flexDirection: 'row', alignItems: 'center', gap: 12, alignSelf: 'stretch', backgroundColor: T.bg, borderRadius: 18, padding: 10, marginTop: 16 },
  proofImg: { width: 52, height: 52, borderRadius: 12, backgroundColor: T.line },
  proofTitle: { fontSize: 15, fontWeight: '700', color: T.ink },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 9, height: 9, borderRadius: 5, marginLeft: 6 },
});
