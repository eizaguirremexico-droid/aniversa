import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Animated, AppState, Image, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ensurePermission, reschedule } from './src/notify';
import { ON_TIME, PACKS, type Records, type Settings, addDays, cycleDay, dayKey, delayMin, fmtDay, fmtDur, fmtLong, fmtTime, kindOf, nextPillDay } from './src/pack';
import { Calendar } from './src/screens/Calendar';
import { Capture } from './src/screens/Capture';
import { Home, moodOf, streakOf } from './src/screens/Home';
import { Onboarding } from './src/screens/Onboarding';
import { SettingsScreen } from './src/screens/Settings';
import { dropPhoto, keepPhoto, loadAll, photoUri, saveRecords, saveSettings } from './src/store';
import { color, mood, radius, shadow, space } from './src/theme';
import { Backdrop, Chip, Press, Rise, Sheet, Txt, nativeDriver, ui, type IconName } from './src/ui';

type Tab = 'hoy' | 'calendario' | 'ajustes';
const TABS: { key: Tab; label: string; icon: IconName }[] = [
  { key: 'hoy', label: 'Hoy', icon: 'today' },
  { key: 'calendario', label: 'Calendario', icon: 'calendar' },
  { key: 'ajustes', label: 'Ajustes', icon: 'options' },
];

export default function App() {
  return <SafeAreaProvider><Main /></SafeAreaProvider>;
}

function Main() {
  const insets = useSafeAreaInsets();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [records, setRecords] = useState<Records>({});
  const [tab, setTab] = useState<Tab>('hoy');
  const [now, setNow] = useState(new Date());
  const [notifOk, setNotifOk] = useState(true);
  const [camera, setCamera] = useState(false);
  const [barW, setBarW] = useState(0);
  const slide = useRef(new Animated.Value(0)).current;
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

  const savePhoto = async (uri: string, verified: boolean) => {
    if (!settings) return;
    try {
      const key = dayKey(new Date());
      const file = keepPhoto(uri, key);
      if (records[key]) dropPhoto(records[key].file);
      const next = { ...records, [key]: { file, at: Date.now(), due: settings.hour * 60 + settings.minute, verified } };
      setRecords(next);
      setNow(new Date());
      await saveRecords(next);
      await reschedule(settings, next);
    } catch (e) {
      Alert.alert('No se pudo guardar la foto', String(e));
      throw e;
    }
  };

  // La marca de la pestaña activa se desliza con rebote.
  useEffect(() => {
    Animated.spring(slide, { toValue: TABS.findIndex((x) => x.key === tab), useNativeDriver: nativeDriver, speed: 14, bounciness: 9 }).start();
  }, [tab, slide]);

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
      <Backdrop tint={mood[tab === 'hoy' ? moodOf(s, records, today, now) : 'wait'].bg} />
      <StatusBar style="dark" />
      <Rise key={tab} from={14} style={{ flex: 1 }}>
      {tab === 'hoy' && <Home settings={s} records={records} today={today} now={now} notifOk={notifOk} onPhoto={() => setCamera(true)} onDay={setDetail} />}
      {tab === 'calendario' && <Calendar settings={s} records={records} today={today} onDay={setDetail} />}
      {tab === 'ajustes' && <SettingsScreen settings={s} today={today} notifOk={notifOk} onSave={updateSettings} />}
      </Rise>


      {/* Pestañas: solo texto y una marca, igual en cualquier teléfono. */}
      <View style={{ borderTopWidth: 1.5, borderTopColor: color.line }}>
      <View style={[st.bar, { paddingBottom: insets.bottom }]} onLayout={(e) => setBarW(e.nativeEvent.layout.width)}>
        <Animated.View style={[st.mark, { left: barW / 6 - 11, transform: [{ translateX: slide.interpolate({ inputRange: [0, 2], outputRange: [0, (barW / 3) * 2] }) }] }]} />
        {TABS.map((t) => {
          const on = tab === t.key;
          return (
            <Press key={t.key} testID={`tab-${t.key}`} onPress={() => setTab(t.key)} style={st.tab}>
              <Txt v="small" c={on ? color.ink : color.muted} style={{ fontWeight: on ? '800' : '600', marginTop: 12 }}>{t.label}</Txt>
            </Press>
          );
        })}
      </View>
      </View>

      <Capture
        visible={camera}
        title={`${kindOf(s, today) === 'placebo' ? 'Placebo' : 'Pastilla'} ${cycleDay(s, today) + 1}`}
        ghostUri={yesterday ? photoUri(yesterday.file) : undefined}
        cell={cycleDay(s, today)}
        rows={Math.ceil((PACKS[s.pack].active + PACKS[s.pack].placebo) / 7)}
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
              <Chip icon={late <= ON_TIME ? 'checkmark-circle' : 'alert-circle'} label={late <= ON_TIME ? 'A tiempo' : `${fmtDur(late)} tarde`} bg={late <= ON_TIME ? '#DDF5E5' : '#FFE3DC'} fg={late <= ON_TIME ? mood.done.deep : mood.due.deep} />
              <Chip icon={rec.verified ? 'shield-checkmark' : 'help-circle'} label={rec.verified ? 'Hueco verificado' : 'Sin verificar'} />
              <Chip icon="ellipse" label={`${kindOf(s, detail) === 'placebo' ? 'Placebo' : 'Pastilla'} ${cycleDay(s, detail) + 1}`} />
            </View>
          </View>
        )}
      </Sheet>
    </View>
  );
}

const st = StyleSheet.create({
  bar: { flexDirection: 'row', width: '100%', maxWidth: 560, alignSelf: 'center' },
  tab: { flex: 1, height: 64, alignItems: 'center', justifyContent: 'center', gap: 8 },
  mark: { position: 'absolute', top: 12, width: 22, height: 4, borderRadius: 2, backgroundColor: color.ink },
  photo: { width: '100%', aspectRatio: 1.25, borderRadius: radius.md, backgroundColor: color.fill },
});
