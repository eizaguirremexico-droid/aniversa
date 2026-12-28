import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { type Records, type Settings, dayKey } from './pack';

const K_SETTINGS = 'settings.v1';
const K_RECORDS = 'records.v1';

export const defaultSettings = (): Settings => ({
  configured: false,
  hour: 21,
  minute: 0,
  intervalMin: 5,
  pack: '21+7',
  packStart: dayKey(new Date()),
  since: dayKey(new Date()),
});

export const loadAll = async (): Promise<{ settings: Settings; records: Records }> => {
  const [s, r] = await Promise.all([AsyncStorage.getItem(K_SETTINGS), AsyncStorage.getItem(K_RECORDS)]);
  return {
    settings: s ? { ...defaultSettings(), ...JSON.parse(s) } : defaultSettings(),
    records: r ? JSON.parse(r) : {},
  };
};

export const saveSettings = (s: Settings) => AsyncStorage.setItem(K_SETTINGS, JSON.stringify(s));
export const saveRecords = (r: Records) => AsyncStorage.setItem(K_RECORDS, JSON.stringify(r));

// Las fotos se guardan solo en el teléfono. Se guarda el nombre del archivo (no
// la ruta completa) porque en iOS la ruta de la app cambia al actualizarla.
const photosDir = () => new Directory(Paths.document, 'fotos');

export const photoUri = (file: string) =>
  Platform.OS === 'web' || file.includes(':') ? file : new File(photosDir(), file).uri;

/** Copia la foto recién tomada al almacenamiento permanente y devuelve su nombre. */
export const keepPhoto = (tmpUri: string, key: string): string => {
  if (Platform.OS === 'web') return tmpUri;
  const dir = photosDir();
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  const name = `${key}-${Date.now()}.jpg`;
  new File(tmpUri).copy(new File(dir, name));
  return name;
};

export const dropPhoto = (file: string) => {
  if (Platform.OS === 'web' || file.includes(':')) return;
  try {
    const f = new File(photosDir(), file);
    if (f.exists) f.delete();
  } catch {}
};
