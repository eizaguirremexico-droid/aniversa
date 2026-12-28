import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { type Records, type Settings, dayKey } from './pack';
import { type Link, pairDemo, pairEnabled } from './pair';

// En la demostración, abrir la página con #pareja hace de segundo teléfono.
const PRE = pairDemo && globalThis.location?.hash === '#pareja' ? 'pareja-tel.' : '';
const K_SETTINGS = `${PRE}settings.v1`;
const K_RECORDS = `${PRE}records.v1`;
const K_LINK = `${PRE}link.v1`;

export const defaultSettings = (): Settings => ({
  configured: false,
  hour: 21,
  minute: 0,
  intervalMin: 5,
  pack: '21+7',
  packStart: dayKey(new Date()),
  since: dayKey(new Date()),
});

export const loadAll = async (): Promise<{ settings: Settings; records: Records; link: Link | null }> => {
  const [s, r, l] = await Promise.all([K_SETTINGS, K_RECORDS, K_LINK].map((k) => AsyncStorage.getItem(k)));
  return {
    settings: s ? { ...defaultSettings(), ...JSON.parse(s) } : defaultSettings(),
    records: r ? JSON.parse(r) : {},
    link: l && pairEnabled ? JSON.parse(l) : null,
  };
};

export const saveSettings = (s: Settings) => AsyncStorage.setItem(K_SETTINGS, JSON.stringify(s));
export const saveLink = (l: Link | null) => (l ? AsyncStorage.setItem(K_LINK, JSON.stringify(l)) : AsyncStorage.removeItem(K_LINK));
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
