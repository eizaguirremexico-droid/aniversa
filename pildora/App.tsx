import * as ImagePicker from 'expo-image-picker';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, Image, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { ensurePermission, reschedule, testNotification } from './src/notify';
import {
  CYCLE, PACKS, PACK_ORDER, type Records, type Settings,
  addDays, cycleDay, cycleStart, dayKey, diffDays, dow, fmtDay, fmtTime, kindOf, nextPillDay,
} from './src/pack';
import { slots } from './src/plan';
import { dropPhoto, keepPhoto, loadAll, photoUri, saveRecords, saveSettings } from './src/store';

const C = {
  bg: '#FFF5F7', card: '#FFFFFF', ink: '#2B1B24', soft: '#8A6F7C', line: '#F1DCE3',
  main: '#D6336C', mainSoft: '#FCE4EC', ok: '#2F9E44', okSoft: '#E6F6EA', warn: '#E8590C', warnSoft: '#FFF0E6',
  foil: '#C9CED6', placebo: '#7FB77E',
};

type Tab = 'hoy' | 'historial' | 'ajustes';

export default function App() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [records, setRecords] = useState<Records>({});
  const [tab, setTab] = useState<Tab>('hoy');
  const [today, setToday] = useState(dayKey(new Date()));
  const [notifOk, setNotifOk] = useState(true);
  const [viewer, setViewer] = useState<string | null>(null);
  const live = useRef({ settings, records });
  live.current = { settings, records };

  const sync = useCallback(async (s: Settings, r: Records) => {
    if (!s.configured) return;
    setNotifOk(await ensurePermission());
    await reschedule(s, r);
  }, []);

  useEffect(() => {
    loadAll().then(({ settings: s, records: r }) => {
      setSettings(s);
      setRecords(r);
      sync(s, r);
    });
    // Al volver a la app: refrescar el día y reprogramar los avisos.
    const sub = AppState.addEventListener('change', (st) => {
      if (st !== 'active') return;
      setToday(dayKey(new Date()));
      const { settings: s, records: r } = live.current;
      if (s) sync(s, r);
    });
    return () => sub.remove();
  }, [sync]);

  const updateSettings = async (s: Settings) => {
    setSettings(s);
    await saveSettings(s);
    await sync(s, records);
  };

  const takePhoto = async () => {
    if (!settings) return;
    try {
      let res: ImagePicker.ImagePickerResult;
      if (Platform.OS === 'web') {
        res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6 });
      } else {
        // Solo cámara (no galería): la foto tiene que ser de ahora.
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          Alert.alert('Se necesita la cámara', 'Activa el permiso de cámara para registrar tu pastilla.', [
            { text: 'Cancelar', style: 'cancel' },
            { text: 'Abrir ajustes', onPress: () => Linking.openSettings() },
          ]);
          return;
        }
        res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.6 });
      }
      if (res.canceled) return;
      const key = dayKey(new Date());
      const file = keepPhoto(res.assets[0].uri, key);
      if (records[key]) dropPhoto(records[key].file);
      const next = { ...records, [key]: { file, at: Date.now() } };
      setRecords(next);
      setToday(key);
      await saveRecords(next);
      await reschedule(settings, next);
    } catch (e) {
      Alert.alert('No se pudo guardar la foto', String(e));
    }
  };

  if (!settings) return <View style={{ flex: 1, backgroundColor: C.bg }} />;

  return (
    <SafeAreaProvider>
      <SafeAreaView style={st.root} edges={['top', 'left', 'right']}>
        <StatusBar style="dark" />
        {!settings.configured ? (
          <SettingsScreen settings={settings} today={today} first onSave={updateSettings} />
        ) : (
          <>
            <View style={{ flex: 1 }}>
              {tab === 'hoy' && (
                <Home settings={settings} records={records} today={today} notifOk={notifOk} onPhoto={takePhoto} onView={setViewer} />
              )}
              {tab === 'historial' && <History settings={settings} records={records} today={today} onView={setViewer} />}
              {tab === 'ajustes' && <SettingsScreen settings={settings} today={today} onSave={updateSettings} />}
            </View>
            <SafeAreaView edges={['bottom']} style={st.tabs}>
              {(['hoy', 'historial', 'ajustes'] as Tab[]).map((t) => (
                <Pressable key={t} style={st.tab} onPress={() => setTab(t)}>
                  <Text style={{ fontSize: 20, opacity: tab === t ? 1 : 0.45 }}>{t === 'hoy' ? '💊' : t === 'historial' ? '🗓️' : '⚙️'}</Text>
                  <Text style={[st.tabText, tab === t && { color: C.main, fontWeight: '700' }]}>
                    {t === 'hoy' ? 'Hoy' : t === 'historial' ? 'Historial' : 'Ajustes'}
                  </Text>
                </Pressable>
              ))}
            </SafeAreaView>
          </>
        )}
        <Modal visible={!!viewer} transparent animationType="fade" onRequestClose={() => setViewer(null)}>
          <Pressable style={st.viewer} onPress={() => setViewer(null)}>
            {viewer && <Image source={{ uri: viewer }} style={{ width: '100%', height: '85%' }} resizeMode="contain" />}
            <Text style={{ color: '#fff', marginTop: 12 }}>Toca para cerrar</Text>
          </Pressable>
        </Modal>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

// ───────────────────────── Hoy ─────────────────────────

function Home(p: { settings: Settings; records: Records; today: string; notifOk: boolean; onPhoto: () => void; onView: (u: string) => void }) {
  const { settings: s, records, today } = p;
  const kind = kindOf(s, today);
  const rec = records[today];
  const yesterday = records[addDays(today, -1)];
  const pillNo = cycleDay(s, today) + 1;
  const time = fmtTime(s.hour, s.minute);

  let streak = 0;
  for (let d = rec ? today : addDays(today, -1); diffDays(s.since, d) >= 0; d = addDays(d, -1)) {
    if (kindOf(s, d) === 'rest') continue;
    if (!records[d]) break;
    streak++;
  }

  return (
    <ScrollView contentContainerStyle={st.page}>
      <Text style={st.kicker}>{fmtDay(today)}</Text>
      <Text style={st.h1}>{kind === 'rest' ? 'Semana de descanso' : `Pastilla ${pillNo} de ${PACKS[s.pack].active + PACKS[s.pack].placebo}`}</Text>

      {!p.notifOk && (
        <Pressable style={[st.card, { backgroundColor: C.warnSoft, borderColor: C.warn }]} onPress={() => Linking.openSettings()}>
          <Text style={[st.cardTitle, { color: C.warn }]}>⚠️ Notificaciones apagadas</Text>
          <Text style={st.body}>Sin permiso no puedo recordarte la pastilla. Toca aquí para activarlas en los ajustes del teléfono.</Text>
        </Pressable>
      )}

      {kind === 'rest' ? (
        <View style={st.card}>
          <Text style={st.cardTitle}>Hoy no toca pastilla</Text>
          <Text style={st.body}>Empiezas blíster nuevo el {fmtDay(nextPillDay(s, today))} a las {time}. Ese día vuelven los recordatorios.</Text>
        </View>
      ) : rec ? (
        <View style={[st.card, { backgroundColor: C.okSoft, borderColor: C.ok }]}>
          <Text style={[st.cardTitle, { color: C.ok }]}>✓ Registrada a las {fmtTime(new Date(rec.at).getHours(), new Date(rec.at).getMinutes())}</Text>
          <Text style={st.body}>Recordatorios apagados por hoy. El siguiente: {fmtDay(nextPillDay(s, today))} a las {time}.</Text>
          <Pressable onPress={() => p.onView(photoUri(rec.file))}>
            <Image source={{ uri: photoUri(rec.file) }} style={st.photo} />
          </Pressable>
          <Pressable style={st.ghostBtn} onPress={p.onPhoto}>
            <Text style={st.ghostBtnText}>Repetir foto</Text>
          </Pressable>
        </View>
      ) : (
        <View style={st.card}>
          <Text style={st.cardTitle}>{kind === 'placebo' ? 'Hoy toca placebo' : 'Falta registrar la de hoy'}</Text>
          <Text style={st.body}>
            Desde las {time} te aviso cada {s.intervalMin} min y no paro hasta que subas la foto del blíster.
          </Text>
          <Pressable style={st.bigBtn} onPress={p.onPhoto}>
            <Text style={st.bigBtnText}>📸  Tomar foto del blíster</Text>
          </Pressable>
          {yesterday && (
            <Pressable style={st.compare} onPress={() => p.onView(photoUri(yesterday.file))}>
              <Image source={{ uri: photoUri(yesterday.file) }} style={st.thumb} />
              <Text style={[st.body, { flex: 1, marginTop: 0 }]}>Foto de ayer. En la de hoy debe faltar una pastilla más.</Text>
            </Pressable>
          )}
        </View>
      )}

      <View style={st.card}>
        <View style={st.rowBetween}>
          <Text style={st.cardTitle}>Tu blíster</Text>
          <Text style={st.streak}>🔥 {streak} {streak === 1 ? 'día seguido' : 'días seguidos'}</Text>
        </View>
        <Blister settings={s} records={records} today={today} />
      </View>
    </ScrollView>
  );
}

function Blister({ settings: s, records, today }: { settings: Settings; records: Records; today: string }) {
  const start = cycleStart(s, today);
  const rows = [0, 1, 2, 3];
  return (
    <View style={st.blister}>
      <View style={st.blisterRow}>
        {Array.from({ length: 7 }, (_, i) => (
          <Text key={i} style={st.dow}>{dow(addDays(start, i))}</Text>
        ))}
      </View>
      {rows.map((r) => (
        <View key={r} style={[st.blisterRow, kindOf(s, addDays(start, r * 7)) === 'placebo' && r === 3 && st.placeboRow]}>
          {Array.from({ length: 7 }, (_, i) => {
            const d = addDays(start, r * 7 + i);
            const kind = kindOf(s, d);
            const done = !!records[d];
            const prior = !done && diffDays(d, s.since) > 0; // antes de instalar la app
            const missed = !done && !prior && kind !== 'rest' && diffDays(d, today) > 0;
            const isToday = d === today;
            return (
              <View key={i} style={[st.cell, isToday && st.cellToday]}>
                {kind === 'rest' ? (
                  <Text style={{ color: C.soft }}>–</Text>
                ) : done || prior ? (
                  <View style={[st.hole, prior && { opacity: 0.45 }]}>{done && <Text style={{ color: '#fff', fontSize: 12 }}>✓</Text>}</View>
                ) : (
                  <View style={[st.pill, kind === 'placebo' && { backgroundColor: C.placebo }, missed && st.pillMissed]}>
                    {missed && <Text style={{ color: C.main, fontSize: 12, fontWeight: '800' }}>!</Text>}
                  </View>
                )}
              </View>
            );
          })}
        </View>
      ))}
      <Text style={st.legend}>✓ registrada · ! sin registrar · verde = placebo</Text>
    </View>
  );
}

// ───────────────────────── Historial ─────────────────────────

function History({ settings: s, records, today, onView }: { settings: Settings; records: Records; today: string; onView: (u: string) => void }) {
  const first = Object.keys(records).concat(s.since).sort()[0];
  const n = Math.min(Math.max(diffDays(first, today), 0), 89);
  const days = Array.from({ length: n + 1 }, (_, i) => addDays(today, -i)).filter((d) => kindOf(s, d) !== 'rest' || records[d]);
  return (
    <ScrollView contentContainerStyle={st.page}>
      <Text style={st.h1}>Historial</Text>
      <Text style={[st.body, { marginBottom: 8 }]}>Las fotos se guardan solo en tu teléfono.</Text>
      {days.map((d) => {
        const rec = records[d];
        const t = rec && new Date(rec.at);
        return (
          <Pressable key={d} style={st.histRow} disabled={!rec} onPress={() => rec && onView(photoUri(rec.file))}>
            {rec ? <Image source={{ uri: photoUri(rec.file) }} style={st.thumb} /> : <View style={[st.thumb, st.thumbEmpty]}><Text style={{ fontSize: 20 }}>{d === today ? '⏳' : '❌'}</Text></View>}
            <View style={{ flex: 1 }}>
              <Text style={st.histDay}>{fmtDay(d)}{kindOf(s, d) === 'placebo' ? ' · placebo' : ''}</Text>
              <Text style={[st.body, { marginTop: 2 }, !rec && d !== today && { color: C.main }]}>
                {t ? `Registrada a las ${fmtTime(t.getHours(), t.getMinutes())}` : d === today ? 'Pendiente' : 'Sin registrar'}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

// ───────────────────────── Ajustes ─────────────────────────

function SettingsScreen({ settings, today, first, onSave }: { settings: Settings; today: string; first?: boolean; onSave: (s: Settings) => void }) {
  const [d, setD] = useState(settings);
  const set = (patch: Partial<Settings>) => {
    const next = { ...d, ...patch };
    setD(next);
    if (!first) onSave(next); // en ajustes los cambios se guardan al momento
  };
  const pillNo = cycleDay(d, today) + 1;
  const setPillNo = (n: number) => set({ packStart: addDays(today, -(((n - 1) % CYCLE) + CYCLE) % CYCLE) });
  const nags = slots(d);
  const last = nags[nags.length - 1];

  return (
    <ScrollView contentContainerStyle={st.page}>
      <Text style={st.h1}>{first ? 'Configura tu recordatorio' : 'Ajustes'}</Text>
      {first && <Text style={st.body}>Te aviso a la hora de tu pastilla y sigo avisando hasta que subas la foto del blíster.</Text>}

      <View style={st.card}>
        <Text style={st.cardTitle}>¿A qué hora la tomas?</Text>
        <View style={st.timeRow}>
          <Stepper label={String(d.hour).padStart(2, '0')} onMinus={() => set({ hour: (d.hour + 23) % 24 })} onPlus={() => set({ hour: (d.hour + 1) % 24 })} />
          <Text style={st.colon}>:</Text>
          <Stepper label={String(d.minute).padStart(2, '0')} onMinus={() => set({ minute: (d.minute + 55) % 60 })} onPlus={() => set({ minute: (d.minute + 5) % 60 })} />
        </View>
      </View>

      <View style={st.card}>
        <Text style={st.cardTitle}>Si no subes la foto, insistir cada…</Text>
        <View style={st.chips}>
          {[5, 10, 15, 30].map((m) => (
            <Chip key={m} label={`${m} min`} on={d.intervalMin === m} onPress={() => set({ intervalMin: m })} />
          ))}
        </View>
        <Text style={st.body}>
          {nags.length} avisos al día, de {fmtTime(d.hour, d.minute)} a {fmtTime(Math.floor(last / 60), last % 60)}, o hasta que subas la foto.
        </Text>
      </View>

      <View style={st.card}>
        <Text style={st.cardTitle}>Tipo de blíster</Text>
        <View style={{ gap: 8, marginTop: 10 }}>
          {PACK_ORDER.map((k) => (
            <Chip key={k} wide label={PACKS[k].label} on={d.pack === k} onPress={() => set({ pack: k })} />
          ))}
        </View>
      </View>

      <View style={st.card}>
        <Text style={st.cardTitle}>Hoy me toca la pastilla número…</Text>
        <View style={st.timeRow}>
          <Stepper label={String(pillNo)} onMinus={() => setPillNo(pillNo - 1)} onPlus={() => setPillNo(pillNo + 1)} />
        </View>
        <Text style={st.body}>
          {kindOf(d, today) === 'rest' ? 'Hoy estás en la semana de descanso.' : kindOf(d, today) === 'placebo' ? 'Hoy toca placebo.' : 'Cuenta las que ya faltan en el blíster y suma una.'}
        </Text>
      </View>

      {first ? (
        <Pressable style={st.bigBtn} onPress={() => onSave({ ...d, configured: true, since: today })}>
          <Text style={st.bigBtnText}>Empezar</Text>
        </Pressable>
      ) : (
        <Pressable style={st.ghostBtn} onPress={testNotification}>
          <Text style={st.ghostBtnText}>Probar notificación (llega en 5 s)</Text>
        </Pressable>
      )}
      <Text style={st.disclaimer}>
        Esta app solo es un recordatorio y no sustituye la orientación médica. Si olvidas una pastilla, sigue el instructivo de tu anticonceptivo o consulta a tu médico.
      </Text>
    </ScrollView>
  );
}

function Stepper({ label, onMinus, onPlus }: { label: string; onMinus: () => void; onPlus: () => void }) {
  return (
    <View style={st.stepper}>
      <Pressable style={st.stepBtn} onPress={onMinus} hitSlop={8}><Text style={st.stepBtnText}>−</Text></Pressable>
      <Text style={st.stepVal}>{label}</Text>
      <Pressable style={st.stepBtn} onPress={onPlus} hitSlop={8}><Text style={st.stepBtnText}>+</Text></Pressable>
    </View>
  );
}

function Chip({ label, on, wide, onPress }: { label: string; on: boolean; wide?: boolean; onPress: () => void }) {
  return (
    <Pressable style={[st.chip, wide && { alignSelf: 'stretch' }, on && st.chipOn]} onPress={onPress}>
      <Text style={[st.chipText, on && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  page: { padding: 20, paddingBottom: 40, gap: 14, maxWidth: 560, width: '100%', alignSelf: 'center' },
  kicker: { color: C.soft, fontSize: 14, textTransform: 'uppercase', letterSpacing: 1 },
  h1: { color: C.ink, fontSize: 28, fontWeight: '800', marginTop: -8 },
  card: { backgroundColor: C.card, borderRadius: 18, padding: 18, borderWidth: 1, borderColor: C.line },
  cardTitle: { color: C.ink, fontSize: 17, fontWeight: '700' },
  body: { color: C.soft, fontSize: 14, lineHeight: 20, marginTop: 6 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  streak: { color: C.warn, fontWeight: '700', fontSize: 13 },
  bigBtn: { backgroundColor: C.main, borderRadius: 16, paddingVertical: 18, alignItems: 'center', marginTop: 14 },
  bigBtnText: { color: '#fff', fontSize: 18, fontWeight: '800' },
  ghostBtn: { borderRadius: 14, paddingVertical: 12, alignItems: 'center', marginTop: 10, borderWidth: 1, borderColor: C.line, backgroundColor: C.card },
  ghostBtnText: { color: C.main, fontSize: 15, fontWeight: '700' },
  photo: { width: '100%', height: 200, borderRadius: 12, marginTop: 12, backgroundColor: C.line },
  compare: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14 },
  thumb: { width: 56, height: 56, borderRadius: 10, backgroundColor: C.line },
  thumbEmpty: { alignItems: 'center', justifyContent: 'center', backgroundColor: C.mainSoft },
  blister: { backgroundColor: C.foil, borderRadius: 14, padding: 10, marginTop: 12, gap: 4 },
  blisterRow: { flexDirection: 'row', borderRadius: 10 },
  placeboRow: { backgroundColor: '#E8A27C' },
  dow: { flex: 1, textAlign: 'center', fontSize: 10, fontWeight: '800', color: C.ink },
  cell: { flex: 1, aspectRatio: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 10, borderWidth: 2, borderColor: 'transparent' },
  cellToday: { borderColor: C.main, backgroundColor: 'rgba(255,255,255,0.55)' },
  pill: { width: '62%', aspectRatio: 1, borderRadius: 99, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(0,0,0,0.08)' },
  pillMissed: { borderWidth: 2, borderColor: C.main },
  hole: { width: '62%', aspectRatio: 1, borderRadius: 99, backgroundColor: '#5B6470', alignItems: 'center', justifyContent: 'center' },
  legend: { fontSize: 11, color: C.ink, opacity: 0.7, textAlign: 'center', marginTop: 4 },
  histRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.card, borderRadius: 14, padding: 10, borderWidth: 1, borderColor: C.line },
  histDay: { color: C.ink, fontSize: 15, fontWeight: '700' },
  timeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 12 },
  colon: { fontSize: 28, fontWeight: '800', color: C.ink },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.mainSoft, alignItems: 'center', justifyContent: 'center' },
  stepBtnText: { color: C.main, fontSize: 22, fontWeight: '800', lineHeight: 26 },
  stepVal: { fontSize: 30, fontWeight: '800', color: C.ink, minWidth: 44, textAlign: 'center', fontVariant: ['tabular-nums'] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  chip: { paddingVertical: 10, paddingHorizontal: 16, borderRadius: 99, borderWidth: 1, borderColor: C.line, backgroundColor: C.bg },
  chipOn: { backgroundColor: C.main, borderColor: C.main },
  chipText: { color: C.ink, fontWeight: '600', fontSize: 14 },
  disclaimer: { color: C.soft, fontSize: 12, lineHeight: 17, textAlign: 'center', marginTop: 6 },
  tabs: { flexDirection: 'row', backgroundColor: C.card, borderTopWidth: 1, borderTopColor: C.line },
  tab: { flex: 1, alignItems: 'center', paddingTop: 8, paddingBottom: 6 },
  tabText: { fontSize: 12, color: C.soft, marginTop: 2 },
  viewer: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', alignItems: 'center', justifyContent: 'center' },
});
