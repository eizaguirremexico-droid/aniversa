// Cuando uno registra la toma, al otro le llega un aviso invisible que despierta
// la app para apagar los recordatorios de ese día. El sistema puede retrasarlo
// o no entregarlo (por ejemplo, si la app se cerró a la fuerza): en ese caso se
// apagan al abrir la app.
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import { reschedule, schedulePartner } from './notify';
import { fetchOwner, pairEnabled, syncOwner } from './pair';
import { loadAll, saveLink, saveRecords } from './store';

const TASK = 'pareja-sync';

if (Platform.OS !== 'web' && pairEnabled) {
  TaskManager.defineTask(TASK, async () => {
    try {
      const { settings, records, link } = await loadAll();
      if (link?.role === 'owner') {
        const r = await syncOwner(link, settings, records, null);
        await saveLink(r.link);
        if (r.records !== records) {
          await saveRecords(r.records);
          await reschedule(settings, r.records, true);
        }
      } else if (link) {
        const l = await fetchOwner(link, null);
        await saveLink(l);
        if (l.role === 'partner') await schedulePartner(l.owner);
      }
      return Notifications.BackgroundNotificationTaskResult.NewData;
    } catch {
      return Notifications.BackgroundNotificationTaskResult.Failed;
    }
  });
  Notifications.registerTaskAsync(TASK).catch(() => {}); // Expo Go no lo permite
}
