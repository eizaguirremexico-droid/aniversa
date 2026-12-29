import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, AppState, Image, Linking, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { askNotify, blocked, inBrowser, soundHelp, update, webApp } from './src/web';
import { cancelAll, ensurePermission, onNotice, pushToken, reschedule, schedulePartner, testNotification } from './src/notify';
import { ON_TIME, PACKS, type Records, type Settings, addDays, cycleDay, dayKey, delayMin, fmtDay, fmtDur, fmtLong, fmtTime, kindOf, nextPillDay } from './src/pack';
import { type Link, dueAt, fetchOwner, isGone, newOwner, ownerCell, ownerDay, pairDemo, pairMessage, receipts, syncOwner, takeFor, testPush } from './src/pair';
import { Calendar } from './src/screens/Calendar';
import { Capture } from './src/screens/Capture';
import { Home, moodOf, streakOf } from './src/screens/Home';
import { Onboarding } from './src/screens/Onboarding';
import { Guide } from './src/Guide';
import { Join, PartnerHome } from './src/screens/Partner';
import { SettingsScreen } from './src/screens/Settings';
import { dropPhoto, keepPhoto, loadAll, photoUri, pickPhone, saveLink, saveRecords, saveSettings } from './src/store';
import { color, mood, radius, shadow, space } from './src/theme';
import { Backdrop, Chip, Press, Rise, Sheet, Txt, nativeDriver, notice, ui, type IconName } from './src/ui';

type Tab = 'hoy' | 'calendario' | 'ajustes';
const TABS: { key: Tab; label: string; icon: IconName }[] = [
  { key: 'hoy', label: 'Hoy', icon: 'today' },
  { key: 'calendario', label: 'Calendario', icon: 'calendar' },
  { key: 'ajustes', label: 'Ajustes', icon: 'options' },
];

export default function App() {
  return <SafeAreaProvider>{pairDemo ? <Demo /> : <Main />}</SafeAreaProvider>;
}

/** Solo en la demostración: cambia entre los dos teléfonos. */
function Demo() {
  const [partner, setPartner] = useState(false);
  const go = (v: boolean) => { pickPhone(v); setPartner(v); };
  return (
    <View style={{ flex: 1 }}>
      <View style={st.demo}>
        {[false, true].map((v) => (
          <Press key={`${v}`} testID={v ? 'demo-pareja' : 'demo-ella'} onPress={() => go(v)} style={[st.demoTab, v === partner && { backgroundColor: '#fff' }]}>
            <Txt v="chip" c={v === partner ? color.ink : '#fff'}>{v ? 'Su pareja' : 'Quien la toma'}</Txt>
          </Press>
        ))}
      </View>
      <View style={{ flex: 1 }}><Main key={`${partner}`} /></View>
    </View>
  );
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
  const [link, setLinkState] = useState<Link | null>(null);
  const [stale, setStale] = useState(false);
  const linkRef = useRef<Link | null>(null);
  const staleRef = useRef(false);
  const [guide, setGuide] = useState(false);
  const [joining, setJoining] = useState(false);
  staleRef.current = stale;
  // Actualizar recarga la página: nunca a media foto ni mientras escribe un código o su configuración.
  const idle = useRef(false);
  idle.current = !camera && !joining && !guide && (link?.role === 'partner' || (!!settings?.configured && tab !== 'ajustes'));

  const setLink = useCallback(async (l: Link | null) => {
    linkRef.current = l;
    setLinkState(l);
    await saveLink(l);
  }, []);

  /** Pone al día la conexión con la pareja, del lado que toque. Sin red, se reintenta sola. */
  const syncPair = useCallback(async (s: Settings, r: Records) => {
    let l = linkRef.current;
    if (!l) return;
    if (l.role === 'owner' && l.partner && !l.told) {
      // Se conectaron cuando se compartía menos: que lo sepa antes de mandarlo.
      l = { ...l, told: true };
      await setLink(l);
      notice(`${l.partner} ahora ve tu blíster`, 'Verá qué días la tomaste, no tus fotos. Puedes dejar de compartir en Ajustes.');
    }
    const id = l.id;
    try {
      const push = await pushToken();
      const got = l.role === 'owner' ? await syncOwner(l, s, r, push) : null;
      const next = got ? got.link : await fetchOwner(l as Extract<Link, { role: 'partner' }>, push);
      if (linkRef.current?.id !== id) return; // se desconectó mientras tanto
      if (got && got.records !== r) {
        // La registró la pareja: cuenta igual y se apagan los avisos de hoy.
        const all = { ...got.records, ...live.current.records };
        setRecords(all);
        await saveRecords(all);
        await reschedule(s, all);
      }
      await setLink(next);
      setStale(false);
      if (next.role === 'partner') await schedulePartner(next.owner);
    } catch (e) {
      if (linkRef.current?.id !== id) return;
      if (!isGone(e)) return setStale(true);
      await setLink(null);
      if (l.role === 'partner') {
        await cancelAll();
        notice('Ya no están conectados', 'La invitación se canceló o dejó de usarse.');
      }
    }
  }, [setLink]);

  const sync = useCallback(async (s: Settings, r: Records) => {
    if (linkRef.current?.role === 'partner') setNotifOk(await ensurePermission());
    else if (s.configured) {
      setNotifOk(await ensurePermission());
      await reschedule(s, r);
      if (webApp && !linkRef.current) await setLink(newOwner());
    }
    await syncPair(s, r);
  }, [syncPair, setLink]);

  useEffect(() => {
    // Lo guardado manda: pudo cambiar en segundo plano mientras la app dormía.
    const boot = () => loadAll().then(({ settings: s, records: r, link: l }) => {
      linkRef.current = l;
      setLinkState(l);
      setSettings(s);
      setRecords(r);
      sync(s, r);
    });
    boot();
    // Al volver a la app: refrescar la hora y reprogramar los avisos.
    const sub = AppState.addEventListener('change', (st) => {
      if (st !== 'active') return;
      setNow(new Date());
      boot();
      update(() => idle.current);
    });
    const fresh = setInterval(() => { if (AppState.currentState === 'active') update(() => idle.current); }, 300000);
    const first = setTimeout(() => update(() => idle.current), 3000);
    const refresh = () => { const { settings: s, records: r } = live.current; if (s) syncPair(s, r); };
    const tick = setInterval(() => {
      setNow(new Date());
      // Con la app abierta: la pareja ve el cambio pronto y quien invita ve quién entró.
      const l = linkRef.current;
      if (AppState.currentState === 'active' && l && (l.role === 'partner' || staleRef.current || (l.code && !l.partner) || (l.partner && !live.current.records[dayKey(new Date())]))) refresh();
    }, 20000);
    const off = onNotice(() => { if (linkRef.current) refresh(); });
    return () => {
      off();
      linkRef.current = null; // descarta respuestas que lleguen tarde
      sub.remove();
      clearInterval(tick);
      clearInterval(fresh);
      clearTimeout(first);
    };
  }, [sync, syncPair]);

  const updateSettings = async (s: Settings) => {
    setSettings(s);
    await saveSettings(s);
    await sync(s, records);
  };

  const savePhoto = async (uri: string, verified: boolean) => {
    if (!settings) return;
    try {
      const key = dayKey(new Date());
      const file = await keepPhoto(uri, key);
      if (records[key]?.file) dropPhoto(records[key].file);
      const next = { ...records, [key]: { file, at: Date.now(), due: settings.hour * 60 + settings.minute, verified } };
      setRecords(next);
      setNow(new Date());
      await saveRecords(next);
      await reschedule(settings, next);
      syncPair(settings, next); // sin esperar: la celebración no depende de la red
    } catch (e) {
      notice('No se pudo guardar la foto', String(e));
      throw e;
    }
  };

  /** Toque en "activar avisos": pide el permiso o explica dónde se cambia. */
  const fixNotif = async () => {
    if (!settings) return;
    if (!webApp) return void Linking.openSettings();
    if (blocked()) return notice('Los avisos están bloqueados', 'Actívalos en los ajustes del teléfono, en Notificaciones → Píldora, y vuelve a abrir la app.');
    await askNotify();
    await sync(settings, records);
  };
  const sendTest = async () => {
    if (!webApp) { testNotification(); return 'Llega en 5 s'; }
    if (!link) return 'Sin conexión';
    try {
      const { at, other } = await testPush(link);
      // Espera a que los teléfonos confirmen que lo mostraron.
      const got = { me: false, other: !other?.sent };
      for (let i = 0; i < 8 && !(got.me && got.other); i++) {
        await new Promise((ok) => setTimeout(ok, 1500));
        const r = await receipts(link);
        got.me ||= !!r.me?.seen && r.me.at >= at;
        got.other ||= !!r.other?.seen && r.other.at >= at;
      }
      if (!got.me) { notice('Salió, pero tu teléfono no lo mostró', soundHelp); return 'No llegó'; }
      if (!other) return 'Llegó';
      if (link.role === 'owner' && !link.partner && settings) syncPair(settings, records); // acaba de entrar
      if (other.sent && got.other) return 'Llegó a los dos';
      if (other.sent) { notice(`A ti sí te llegó, a ${other.name} todavía no`, `Puede estar sin internet, con ahorro de batería o con una versión vieja de la app. Que ${other.name} la abra una vez y prueben de nuevo.`); return 'Solo a ti'; }
      notice('Solo te llegó a ti', `${other.name} no tiene los avisos activos. Tiene que abrir la app desde su inicio y activarlos.`);
      return 'Solo a ti';
    } catch (e) { notice('No se pudo enviar', pairMessage(e)); return ''; }
  };

  /** La pareja se equivocó: hoy vuelve a estar pendiente y los avisos regresan. */
  const denyTaken = async () => {
    const l = linkRef.current;
    const wrong = records[today];
    if (!settings || !wrong?.by) return;
    const { [today]: _, ...rest } = records;
    try {
      if (l?.role === 'owner') await setLink((await syncOwner(l, settings, rest, null, wrong.at)).link);
    } catch (e) {
      if (!isGone(e)) return notice('No se pudo corregir', pairMessage(e));
    }
    setRecords(rest);
    await saveRecords(rest);
    await reschedule(settings, rest);
  };

  // La marca de la pestaña activa se desliza con rebote.
  useEffect(() => {
    Animated.spring(slide, { toValue: TABS.findIndex((x) => x.key === tab), useNativeDriver: nativeDriver, speed: 14, bounciness: 9 }).start();
  }, [tab, slide]);

  if (!settings) return <View style={{ flex: 1, backgroundColor: color.paper }} />;
  if (guide && (settings.configured || link?.role === 'partner')) {
    return <><StatusBar style="dark" /><Guide partner={link?.role === 'partner'} onClose={() => setGuide(false)} /></>;
  }
  if (link?.role === 'partner') {
    const o = link.owner;
    const day = ownerDay(o, now);
    const following = o.days.find((d) => d > day);
    const due = new Date(dueAt(o, following ?? day));
    return (
      <>
        <StatusBar style="dark" />
        <PartnerHome link={link} now={now} notifOk={notifOk} onNotif={fixNotif} stale={stale} onGuide={() => setGuide(true)} onPhoto={() => setCamera(true)} onTest={sendTest} onLeave={async () => { await setLink(null); await cancelAll(); }} />
        <Capture
          visible={camera}
          title={`Pastilla ${ownerCell(o, day) + 1} de ${o.name}`}
          cell={ownerCell(o, day)}
          rows={o.rows}
          told={o.name}
          nextLabel={`${!following || following === addDays(day, 1) ? 'mañana' : `el ${fmtDay(following)}`} a las ${fmtTime(due.getHours(), due.getMinutes())}`}
          onClose={() => setCamera(false)}
          onSave={async (_, verified) => {
            try {
              const l = await takeFor(link, verified);
              await setLink(l);
              if (l.role === 'partner') schedulePartner(l.owner);
            } catch (e) {
              notice('No se pudo registrar', pairMessage(e));
              throw e;
            }
          }}
        />
      </>
    );
  }
  if (joining) {
    return (
      <>
        <StatusBar style="dark" />
        <Join own={link} onBack={() => setJoining(false)} onLink={async (l) => {
          // Pasa a acompañar. Sus fotos y su historial se quedan en el teléfono.
          const off = { ...settings, configured: false };
          await setLink(l);
          setSettings(off);
          await saveSettings(off);
          setJoining(false);
          setTab('hoy');
          await sync(off, records);
        }} />
      </>
    );
  }
  if (!settings.configured) {
    return (
      <>
        <StatusBar style="dark" />
        <Onboarding initial={settings} today={today} link={link} onLink={async (l) => { await setLink(l); if (l?.role === 'partner') { setGuide(inBrowser); await sync(settings, records); } }} onDone={(s) => { setGuide(inBrowser); updateSettings(s); }} />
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
      {tab === 'hoy' && <Home settings={s} records={records} today={today} now={now} notifOk={notifOk} onNotif={fixNotif} offline={webApp && stale} onGuide={() => setGuide(true)} onPhoto={() => setCamera(true)} onDay={setDetail} onDeny={denyTaken} />}
      {tab === 'calendario' && <Calendar settings={s} records={records} today={today} onDay={setDetail} />}
      {tab === 'ajustes' && <SettingsScreen settings={s} today={today} notifOk={notifOk} onNotif={fixNotif} onTest={sendTest} onSave={updateSettings} link={link} onLink={setLink} onJoin={() => setJoining(true)} />}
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
        ghostUri={yesterday?.file ? photoUri(yesterday.file) : undefined}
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
            {rec.file ? <Image source={{ uri: photoUri(rec.file) }} style={st.photo} /> : <Txt v="body" c={color.muted}>La registró {rec.by}. Su foto se quedó en su teléfono y no se guarda.</Txt>}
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
  demo: { flexDirection: 'row', gap: 4, padding: 6, backgroundColor: color.ink },
  demoTab: { flex: 1, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  bar: { flexDirection: 'row', width: '100%', maxWidth: 560, alignSelf: 'center' },
  tab: { flex: 1, height: 64, alignItems: 'center', justifyContent: 'center', gap: 8 },
  mark: { position: 'absolute', top: 12, width: 22, height: 4, borderRadius: 2, backgroundColor: color.ink },
  photo: { width: '100%', aspectRatio: 1.25, borderRadius: radius.md, backgroundColor: color.fill },
});
