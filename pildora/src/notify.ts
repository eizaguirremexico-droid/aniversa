import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { type Records, type Settings, dayKey } from './pack';
import { type OwnerView, dueAt } from './pair';
import { plan } from './plan';
import { canNotify, clearNotices, onMessage, subscription, webApp } from './web';

const CHANNEL = 'pastilla';
const PAIR_CHANNEL = 'pareja'; // el servidor usa este mismo nombre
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
  if (!native) return !webApp || canNotify();
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Recordatorio de pastilla',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 400, 200, 400],
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    });
    await Notifications.setNotificationChannelAsync(PAIR_CHANNEL, { name: 'Pareja', importance: Notifications.AndroidImportance.HIGH });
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

/** `keep`: no quita de la pantalla los avisos ya mostrados. */
export const reschedule = (s: Settings, records: Records, keep?: boolean) => {
  if (webApp) return keep || !records[dayKey(new Date())] ? Promise.resolve() : clearNotices(); // los programa el servidor
  if (!native || !s.configured) return Promise.resolve();
  const run = async () => {
    await Notifications.cancelAllScheduledNotificationsAsync();
    if (!keep) await Notifications.dismissAllNotificationsAsync();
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

/** Dirección de este teléfono para recibir avisos. Nula en web, sin permiso o sin cuenta de Expo. */
export const pushToken = async (): Promise<string | null> => {
  if (!native) return subscription();
  try {
    if (!(await ensurePermission())) return null;
    return (await Notifications.getExpoPushTokenAsync()).data;
  } catch {
    return null;
  }
};

/** Teléfono de la pareja: un recordatorio por cada día que toca, sin insistir. */
export const schedulePartner = (o: OwnerView) => {
  if (!native) return Promise.resolve();
  const run = async () => {
    await Notifications.cancelAllScheduledNotificationsAsync();
    for (const day of o.days) {
      const date = dueAt(o, day);
      if (date <= Date.now() || o.taken?.day === day) continue;
      await Notifications.scheduleNotificationAsync({
        content: { title: `💊 Hora de la pastilla de ${o.name}`, body: 'Recuérdaselo o toma tú la foto del blíster.', sound: true },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: PAIR_CHANNEL },
      });
    }
  };
  chain = chain.then(run, run);
  return chain;
};

export const cancelAll = async () => { if (native) await Notifications.cancelAllScheduledNotificationsAsync(); };

/** Llama a `f` cuando llega un aviso con la app abierta. */
export const onNotice = (f: () => void) => {
  if (!native) return webApp ? onMessage(f) : () => {};
  // Los avisos invisibles también pasan por aquí.
  const sub = Notifications.addNotificationReceivedListener(f);
  return () => sub.remove();
};
