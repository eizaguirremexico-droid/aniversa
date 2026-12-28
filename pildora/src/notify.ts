import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { type Records, type Settings } from './pack';
import { plan } from './plan';

const CHANNEL = 'pastilla';
const native = Platform.OS !== 'web';

if (native) {
  // Mostrar el aviso también cuando la app está abierta.
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export const ensurePermission = async (): Promise<boolean> => {
  if (!native) return true;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Recordatorio de pastilla',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 400, 200, 400],
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    });
  }
  let p = await Notifications.getPermissionsAsync();
  if (!p.granted && p.canAskAgain) p = await Notifications.requestPermissionsAsync();
  return p.granted;
};

const content = (n: number, safety?: boolean): Notifications.NotificationContentInput => ({
  title: n === 0 && !safety ? '💊 Hora de tu pastilla' : '💊 Falta la foto del blíster',
  body: safety
    ? 'No registraste tu pastilla. Abre la app y sube la foto.'
    : n === 0
      ? 'Tómala y sube la foto del blíster para apagar los recordatorios.'
      : `Recordatorio ${n + 1}: no voy a parar hasta que subas la foto.`,
  sound: true,
  interruptionLevel: 'timeSensitive',
});

// Evita que dos reprogramaciones seguidas se pisen.
let chain: Promise<unknown> = Promise.resolve();

export const reschedule = (s: Settings, records: Records) => {
  if (!native || !s.configured) return Promise.resolve();
  const run = async () => {
    await Notifications.cancelAllScheduledNotificationsAsync();
    await Notifications.dismissAllNotificationsAsync();
    for (const p of plan(s, records, new Date())) {
      await Notifications.scheduleNotificationAsync({
        content: content(p.n, p.kind === 'date' && p.safety),
        trigger:
          p.kind === 'daily'
            ? { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: p.hour, minute: p.minute, channelId: CHANNEL }
            : { type: Notifications.SchedulableTriggerInputTypes.DATE, date: p.at, channelId: CHANNEL },
      });
    }
  };
  chain = chain.then(run, run);
  return chain;
};

export const testNotification = async () => {
  if (!native) return;
  await Notifications.scheduleNotificationAsync({
    content: { title: '💊 Prueba', body: 'Así se verán tus recordatorios.', sound: true },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 5, channelId: CHANNEL },
  });
};
