import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { type Records, type Settings, dayKey } from './pack';
import { type Link, pairDemo, pairEnabled } from './pair';
import { dropWebPhoto, keepWebPhoto, loadWebPhotos, webPhotoUri } from './web';

// En la demostración, el mismo navegador hace de los dos teléfonos.
let phone = '';
export const pickPhone = (partner: boolean) => { phone = pairDemo && partner ? 'pareja-tel.' : ''; };
const key = (k: 'settings' | 'records' | 'link') => `${phone}${k}.v1`;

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
  // Primero las fotos, que tardan; lo demás se lee al final para no devolver algo viejo.
  if (Platform.OS === 'web') {
    const r = await AsyncStorage.getItem(key('records'));
    await loadWebPhotos(Object.values((r ? JSON.parse(r) : {}) as Records).flatMap((x) => x.file ?? []));
  }
  const [s, r, l] = await Promise.all((['settings', 'records', 'link'] as const).map((k) => AsyncStorage.getItem(key(k))));
  const records: Records = r ? JSON.parse(r) : {};
  return {
    settings: s ? { ...defaultSettings(), ...JSON.parse(s) } : defaultSettings(),
    records,
    link: l && pairEnabled ? JSON.parse(l) : null,
  };
};

export const saveSettings = (s: Settings) => AsyncStorage.setItem(key('settings'), JSON.stringify(s));
export const saveLink = (l: Link | null) => (l ? AsyncStorage.setItem(key('link'), JSON.stringify(l)) : AsyncStorage.removeItem(key('link')));
export const saveRecords = (r: Records) => AsyncStorage.setItem(key('records'), JSON.stringify(r));

// Las fotos se guardan solo en el teléfono. Se guarda el nombre del archivo (no
// la ruta completa) porque en iOS la ruta de la app cambia al actualizarla.
const photosDir = () => new Directory(Paths.document, 'fotos');

export const photoUri = (file: string) =>
  file.includes(':') ? file : Platform.OS === 'web' ? webPhotoUri(file) : new File(photosDir(), file).uri;

/** Copia la foto recién tomada al almacenamiento permanente y devuelve su nombre. */
export const keepPhoto = async (tmpUri: string, key: string): Promise<string> => {
  if (Platform.OS === 'web') {
    const name = `${key}-${Date.now()}.jpg`;
    await keepWebPhoto(tmpUri, name);
    return name;
  }
  const dir = photosDir();
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  const name = `${key}-${Date.now()}.jpg`;
  new File(tmpUri).copy(new File(dir, name));
  return name;
};

export const dropPhoto = (file: string) => {
  if (file.includes(':')) return;
  if (Platform.OS === 'web') return dropWebPhoto(file);
  try {
    const f = new File(photosDir(), file);
    if (f.exists) f.delete();
  } catch {}
};
