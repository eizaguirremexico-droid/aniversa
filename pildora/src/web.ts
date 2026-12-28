// Lo que la versión web necesita del navegador: instalarse, pedir permiso,
// suscribirse a los avisos y guardar las fotos. En la app instalada no se usa.
import { Platform } from 'react-native';
import { apiKey, pairDemo, pairEnabled } from './pair';

/** Webapp de verdad: los recordatorios los manda el servidor. */
export const webApp = Platform.OS === 'web' && pairEnabled && !pairDemo;

const g = globalThis as any;
const iOS = webApp && (/iPhone|iPad|iPod/.test(g.navigator.userAgent) || (/Mac/.test(g.navigator.userAgent) && g.navigator.maxTouchPoints > 1));
const standalone = webApp && (g.navigator.standalone === true || g.matchMedia?.('(display-mode: standalone)').matches);
/** En iPhone los avisos solo existen si la app está en la pantalla de inicio. */
export const mustInstall = iOS && !standalone;

if (webApp && 'serviceWorker' in g.navigator) {
  g.navigator.serviceWorker.register('/sw.js').catch(() => {});
  g.navigator.storage?.persist?.().catch(() => {});
}

const permission = (): string => g.Notification?.permission ?? 'denied';
export const canNotify = () => permission() === 'granted';
export const blocked = () => permission() === 'denied';
/** Tiene que llamarse directo desde un toque: si no, el navegador lo ignora. */
export const askNotify = async () => {
  if (permission() === 'default') await g.Notification.requestPermission();
  return canNotify();
};

const worker = (): Promise<any> => Promise.race([
  g.navigator.serviceWorker.ready,
  new Promise((_, no) => setTimeout(() => no(new Error('sin service worker')), 8000)),
]);
const b64 = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/** Suscripción de este navegador, como texto. Nula sin permiso o si falla. */
export const subscription = async (): Promise<string | null> => {
  if (!webApp || !canNotify()) return null;
  try {
    const { pushManager } = await worker();
    const key = await apiKey();
    let sub = await pushManager.getSubscription();
    if (sub?.options.applicationServerKey && b64(sub.options.applicationServerKey) !== key) {
      await sub.unsubscribe();
      sub = null;
    }
    sub ??= await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    return JSON.stringify(sub);
  } catch {
    return null;
  }
};

/** Quita de la pantalla los recordatorios ya mostrados. */
export const clearNotices = async () => {
  try {
    const reg = await g.navigator.serviceWorker.getRegistration();
    for (const n of (await reg?.getNotifications()) ?? []) n.close();
  } catch {}
};

export const onMessage = (f: () => void) => {
  g.navigator.serviceWorker?.addEventListener('message', f);
  g.addEventListener('online', f);
  return () => {
    g.navigator.serviceWorker?.removeEventListener('message', f);
    g.removeEventListener('online', f);
  };
};

// --- Fotos: en IndexedDB, porque localStorage se llena con unas cuantas.

const db = (): Promise<any> => new Promise((ok, no) => {
  const r = g.indexedDB.open('pildora', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('fotos');
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});
const tx = async (mode: string, f: (s: any) => any): Promise<any> => {
  const d = await db();
  try {
    return await new Promise((ok, no) => {
      const t = d.transaction('fotos', mode);
      const r = f(t.objectStore('fotos'));
      t.oncomplete = () => ok(r?.result);
      t.onerror = t.onabort = () => no(t.error);
    });
  } finally { d.close(); }
};

const urls = new Map<string, string>();
export const webPhotoUri = (name: string) => urls.get(name) ?? '';

export const loadWebPhotos = async (names: string[]) => {
  await Promise.all(names.filter((n) => !n.includes(':') && !urls.has(n)).map(async (n) => {
    const b = await tx('readonly', (s) => s.get(n)).catch(() => null);
    if (b) urls.set(n, g.URL.createObjectURL(new Blob([b], { type: 'image/jpeg' })));
  }));
};

/** Reduce la foto y la guarda. */
export const keepWebPhoto = async (uri: string, name: string) => {
  const img = new g.Image();
  img.src = uri;
  await img.decode();
  const k = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight));
  const c = g.document.createElement('canvas');
  c.width = Math.round(img.naturalWidth * k);
  c.height = Math.round(img.naturalHeight * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  const blob: Blob = await new Promise((ok, no) => c.toBlob((b: Blob | null) => (b ? ok(b) : no(new Error('foto'))), 'image/jpeg', 0.8));
  // Como bytes: Safari ha tenido fallas guardando Blobs directamente.
  const bytes = await new Response(blob).arrayBuffer();
  await tx('readwrite', (s) => s.put(bytes, name));
  urls.set(name, g.URL.createObjectURL(blob));
};

export const dropWebPhoto = (name: string) => {
  const u = urls.get(name);
  if (u) g.URL.revokeObjectURL(u);
  urls.delete(name);
  tx('readwrite', (s) => s.delete(name)).catch(() => {});
};
