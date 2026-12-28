import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState, Image, Linking, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { ensurePermission, reschedule } from './src/notify';
import { type Records, type Settings, dayKey } from './src/pack';
import { History } from './src/screens/History';
import { Home } from './src/screens/Home';
import { Onboarding } from './src/screens/Onboarding';
import { SettingsScreen } from './src/screens/Settings';
import { dropPhoto, keepPhoto, loadAll, photoUri, saveRecords, saveSettings } from './src/store';
import { T, success, tap, type IconName } from './src/ui';

const TABS: { key: Tab; label: string; icon: IconName; iconOn: IconName }[] = [
  { key: 'hoy', label: 'Hoy', icon: 'today-outline', iconOn: 'today' },
  { key: 'historial', label: 'Historial', icon: 'images-outline', iconOn: 'images' },
  { key: 'ajustes', label: 'Ajustes', icon: 'options-outline', iconOn: 'options' },
];

type Tab = 'hoy' | 'historial' | 'ajustes';

export default function App() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [records, setRecords] = useState<Records>({});
  const [tab, setTab] = useState<Tab>('hoy');
  const [now, setNow] = useState(new Date());
  const today = dayKey(now);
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
      setNow(new Date());
      const { settings: s, records: r } = live.current;
      if (s) sync(s, r);
    });
    const tick = setInterval(() => setNow(new Date()), 30000);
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
      setNow(new Date());
      success();
      await saveRecords(next);
      await reschedule(settings, next);
    } catch (e) {
      Alert.alert('No se pudo guardar la foto', String(e));
    }
  };

  if (!settings) return <View style={{ flex: 1, backgroundColor: T.bg }} />;

  return (
    <SafeAreaProvider>
      <SafeAreaView style={st.root} edges={['top', 'left', 'right']}>
        <StatusBar style="dark" />
        {!settings.configured ? (
          <Onboarding initial={settings} today={today} onDone={updateSettings} />
        ) : (
          <>
            <View style={{ flex: 1 }}>
              {tab === 'hoy' && <Home settings={settings} records={records} today={today} now={now} notifOk={notifOk} onPhoto={takePhoto} onView={setViewer} />}
              {tab === 'historial' && <History settings={settings} records={records} today={today} onView={setViewer} />}
              {tab === 'ajustes' && <SettingsScreen settings={settings} today={today} notifOk={notifOk} onSave={updateSettings} />}
            </View>
            <SafeAreaView edges={['bottom']} style={st.tabs}>
              {TABS.map((t) => (
                <Pressable key={t.key} style={st.tab} onPress={() => { tap(); setTab(t.key); }}>
                  <Ionicons name={tab === t.key ? t.iconOn : t.icon} size={24} color={tab === t.key ? T.ink : T.faint} />
                  <Text style={[st.tabText, tab === t.key && { color: T.ink }]}>{t.label}</Text>
                </Pressable>
              ))}
            </SafeAreaView>
          </>
        )}
        <Modal visible={!!viewer} transparent animationType="fade" onRequestClose={() => setViewer(null)}>
          <Pressable style={st.viewer} onPress={() => setViewer(null)}>
            {viewer && <Image source={{ uri: viewer }} style={{ width: '100%', height: '85%' }} resizeMode="contain" />}
            <Text style={{ color: '#fff', marginTop: 12, opacity: 0.7 }}>Toca para cerrar</Text>
          </Pressable>
        </Modal>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: T.bg },
  tabs: { flexDirection: 'row', backgroundColor: T.card, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: T.line },
  tab: { flex: 1, alignItems: 'center', paddingTop: 10, paddingBottom: 6, gap: 3 },
  tabText: { fontSize: 11, fontWeight: '600', color: T.faint },
  viewer: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', alignItems: 'center', justifyContent: 'center' },
});
