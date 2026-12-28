import { Fredoka_600SemiBold, Fredoka_700Bold, useFonts } from '@expo-google-fonts/fredoka';
import { Nunito_600SemiBold, Nunito_800ExtraBold, Nunito_900Black } from '@expo-google-fonts/nunito';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, Image, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ensurePermission, reschedule } from './src/notify';
import { ON_TIME, type Records, type Settings, addDays, cycleDay, dayKey, delayMin, fmtDay, fmtDur, fmtLong, fmtTime, kindOf, nextPillDay } from './src/pack';
import { Calendar } from './src/screens/Calendar';
import { Capture } from './src/screens/Capture';
import { Home, streakOf } from './src/screens/Home';
import { Onboarding } from './src/screens/Onboarding';
import { SettingsScreen } from './src/screens/Settings';
import { dropPhoto, keepPhoto, loadAll, photoUri, saveRecords, saveSettings } from './src/store';
import { color, mood, radius, space } from './src/theme';
import { Chip, Press, Sheet, Txt, ui, type IconName } from './src/ui';

type Tab = 'hoy' | 'calendario' | 'ajustes';
const TABS: { key: Tab; label: string; icon: IconName }[] = [
  { key: 'hoy', label: 'Hoy', icon: 'today' },
  { key: 'calendario', label: 'Calendario', icon: 'calendar' },
  { key: 'ajustes', label: 'Ajustes', icon: 'options' },
];

export default function App() {
  const [fontsReady] = useFonts({ Fredoka_600SemiBold, Fredoka_700Bold, Nunito_600SemiBold, Nunito_800ExtraBold, Nunito_900Black });
  return <SafeAreaProvider>{fontsReady ? <Main /> : <View style={{ flex: 1, backgroundColor: color.paper }} />}</SafeAreaProvider>;
}

function Main() {
  const insets = useSafeAreaInsets();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [records, setRecords] = useState<Records>({});
  const [tab, setTab] = useState<Tab>('hoy');
  const [now, setNow] = useState(new Date());
  const [notifOk, setNotifOk] = useState(true);
  const [camera, setCamera] = useState(false);
  const [detail, setDetail] = useState<string | null>(null);
  const today = dayKey(now);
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
    // Al volver a la app: refrescar la hora y reprogramar los avisos.
    const sub = AppState.addEventListener('change', (st) => {
      if (st !== 'active') return;
      setNow(new Date());
      const { settings: s, records: r } = live.current;
      if (s) sync(s, r);
    });
    const tick = setInterval(() => setNow(new Date()), 20000);
    return () => {
      sub.remove();
      clearInterval(tick);
    };
  }, [sync]);

  const updateSettings = async (s: Settings) => {
    setSettings(s);
    await saveSettings(s);
    await sync(s, records);
  };

  const savePhoto = async (uri: string) => {
    if (!settings) return;
    try {
      const key = dayKey(new Date());
      const file = keepPhoto(uri, key);
      if (records[key]) dropPhoto(records[key].file);
      const next = { ...records, [key]: { file, at: Date.now(), due: settings.hour * 60 + settings.minute } };
      setRecords(next);
      setNow(new Date());
      await saveRecords(next);
      await reschedule(settings, next);
    } catch (e) {
      Alert.alert('No se pudo guardar la foto', String(e));
      throw e;
    }
  };

  if (!settings) return <View style={{ flex: 1, backgroundColor: color.paper }} />;
  if (!settings.configured) {
    return (
      <>
        <StatusBar style="dark" />
        <Onboarding initial={settings} today={today} onDone={updateSettings} />
      </>
    );
  }

  const s = settings;
  const yesterday = records[addDays(today, -1)];
  const next = nextPillDay(s, today);
  const rec = detail ? records[detail] : null;
  const late = rec ? delayMin(rec, s) : 0;

  return (
    <View style={{ flex: 1, backgroundColor: color.paper }}>
      <StatusBar style="dark" />
      <View style={{ flex: 1 }}>
      {tab === 'hoy' && <Home settings={s} records={records} today={today} now={now} notifOk={notifOk} onPhoto={() => setCamera(true)} onDay={setDetail} />}
      {tab === 'calendario' && <Calendar settings={s} records={records} today={today} onDay={setDetail} />}
      {tab === 'ajustes' && <SettingsScreen settings={s} today={today} notifOk={notifOk} onSave={updateSettings} />}

      </View>

      {/* Barra de pestañas estándar: tres secciones, siempre con nombre. */}
      <View style={[st.bar, { paddingBottom: Math.max(insets.bottom, space.sm) }]}>
        {TABS.map((t) => {
          const on = tab === t.key;
          return (
            <Press key={t.key} testID={`tab-${t.key}`} onPress={() => setTab(t.key)} style={st.tab}>
              <View style={[st.tabIcon, on && { backgroundColor: mood.wait.soft, borderColor: mood.wait.bg }]}><Ionicons name={on ? t.icon : (`${t.icon}-outline` as IconName)} size={24} color={on ? color.ink : color.faint} /></View>
              <Txt v="small" c={on ? color.ink : color.muted} style={{ fontSize: 11, lineHeight: 14, fontFamily: on ? 'Nunito_800ExtraBold' : 'Nunito_600SemiBold' }}>{t.label}</Txt>
            </Press>
          );
        })}
      </View>

      <Capture
        visible={camera}
        title={`${kindOf(s, today) === 'placebo' ? 'Placebo' : 'Pastilla'} ${cycleDay(s, today) + 1}`}
        ghostUri={yesterday ? photoUri(yesterday.file) : undefined}
        streakAfter={streakOf(s, records, today) + (records[today] ? 0 : 1)}
        nextLabel={`${next === addDays(today, 1) ? 'mañana' : `el ${fmtDay(next)}`} a las ${fmtTime(s.hour, s.minute)}`}
        onClose={() => setCamera(false)}
        onSave={savePhoto}
      />

      <Sheet visible={!!rec} title={detail ? fmtLong(detail) : ''} onClose={() => setDetail(null)} action="Cerrar">
        {rec && detail && (
          <View style={{ gap: space.md }}>
            <Image source={{ uri: photoUri(rec.file) }} style={st.photo} />
            <View style={[ui.row, { gap: space.sm, flexWrap: 'wrap' }]}>
              <Chip icon="time" label={fmtTime(new Date(rec.at).getHours(), new Date(rec.at).getMinutes())} />
              <Chip icon={late <= ON_TIME ? 'checkmark-circle' : 'alert-circle'} label={late <= ON_TIME ? 'A tiempo' : `${fmtDur(late)} tarde`} bg={late <= ON_TIME ? mood.done.soft : mood.due.soft} fg={late <= ON_TIME ? mood.done.deep : mood.due.deep} />
              <Chip icon="ellipse" label={`${kindOf(s, detail) === 'placebo' ? 'Placebo' : 'Pastilla'} ${cycleDay(s, detail) + 1}`} />
            </View>
          </View>
        )}
      </Sheet>
    </View>
  );
}

const st = StyleSheet.create({
  bar: { flexDirection: 'row', backgroundColor: color.card, borderTopWidth: 2, borderTopColor: color.line, paddingTop: space.sm },
  tabIcon: { width: 52, height: 36, borderRadius: 12, borderWidth: 2, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  tab: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', gap: 2 },
  photo: { width: '100%', aspectRatio: 1.25, borderRadius: radius.md, backgroundColor: color.fill },
});
