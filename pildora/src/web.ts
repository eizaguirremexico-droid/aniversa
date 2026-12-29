// Lo que la versión web necesita del navegador: instalarse, pedir permiso,
// suscribirse a los avisos y guardar las fotos. En la app instalada no se usa.
import { Platform } from 'react-native';
import { PACK_ORDER, type Settings } from './pack';
import { apiKey, pairDemo, pairEnabled } from './pair';

/** Webapp de verdad: los recordatorios los manda el servidor. */
export const webApp = Platform.OS === 'web' && pairEnabled && !pairDemo;

const g = globalThis as any;
const iOS = webApp && (/iPhone|iPad|iPod/.test(g.navigator.userAgent) || (/Mac/.test(g.navigator.userAgent) && g.navigator.maxTouchPoints > 1));
const standalone = webApp && (g.navigator.standalone === true || g.matchMedia?.('(display-mode: standalone)').matches);
const android = webApp && /Android/.test(g.navigator.userAgent);
export const device = iOS ? 'ios' : android ? 'android' : 'otro';
export const phoneBrowser = iOS || android;
/** Qué revisar cuando los avisos no llegan o no suenan. Una página web no puede saltarse el silencio. */
export const soundSteps: [string, string][] = iOS ? [
  ['Quita el silencio', 'Revisa el modo silencio y que no haya un modo de concentración activo a la hora de tu pastilla.'],
  ['Permite sonidos', 'Ajustes → Notificaciones → Píldora: activa Sonidos, Pantalla bloqueada y Tiras.'],
  ['Pon una alarma de respaldo', 'En silencio el aviso llega sin sonar. Una alarma del reloj sí suena.'],
] : [
  ['Quita el silencio', 'Con el teléfono en silencio y sin vibrar, el aviso llega pero no suena.'],
  ['Apaga el ahorro de batería', 'O en Ajustes → Batería → Límites de uso en segundo plano, agrega Píldora y Chrome a las que nunca se suspenden.'],
  ['Permite sonidos', 'Ajustes → Notificaciones → Píldora (o Chrome): que alerte con sonido, no en silencio.'],
  ['Pon una alarma de respaldo', 'Una alarma del reloj suena aunque el teléfono esté en silencio.'],
];
export const soundHelp = soundSteps.map(([a, b]) => `• ${a}. ${b}`).join('\n\n');

/** Abierta en el navegador, sin agregar a inicio. */
export const inBrowser = webApp && !standalone;
/** En iPhone los avisos solo existen desde la pantalla de inicio. */
export const iosBrowser = iOS && !standalone;

// En iPhone, lo guardado en Safari no pasa a la app de inicio. Las respuestas
// viajan en la dirección que abre el ícono (`?c=`): solo hora y blíster, nunca
// llaves ni nombres, porque esa dirección se podría compartir.
export const carry = (s: Settings | 'pareja') => {
  const c = s === 'pareja' ? s : [s.hour, s.minute, s.intervalMin, PACK_ORDER.indexOf(s.pack), s.packStart].join('.');
  g.location.replace(`/?c=${c}`);
};
export const carried: Partial<Settings> | 'pareja' | null = (() => {
  const c = webApp ? new URLSearchParams(g.location.search).get('c') : null;
  if (!c) return null;
  if (c === 'pareja') return c;
  const m = c.match(/^(\d{1,2})\.(\d{1,2})\.(\d{1,3})\.([0-3])\.(\d{4}-\d{2}-\d{2})$/);
  if (!m || +m[1] > 23 || +m[2] > 59 || +m[3] < 1 || +m[3] > 240 || Number.isNaN(Date.parse(m[5]))) return null;
  return { hour: +m[1], minute: +m[2], intervalMin: +m[3], pack: PACK_ORDER[+m[4]], packStart: m[5] };
})();

// Android ofrece instalar con un botón propio, si el navegador lo permite.
let offer: any = null;
const watchers = new Set<() => void>();
if (webApp) {
  const set = (e: any) => { offer = e; watchers.forEach((f) => f()); };
  g.addEventListener('beforeinstallprompt', (e: any) => { e.preventDefault(); set(e); });
  g.addEventListener('appinstalled', () => { try { g.localStorage.setItem('instalada', '1'); } catch {} set(null); });
}
/** Falta agregarla a este teléfono. */
export const needsInstall = () => { try { return inBrowser && !g.localStorage.getItem('instalada'); } catch { return inBrowser; } };
export const canInstall = () => !!offer;
export const installNow = () => { offer?.prompt(); offer = null; watchers.forEach((f) => f()); };
export const onInstall = (f: () => void) => { watchers.add(f); return () => { watchers.delete(f); }; };

if (webApp && 'serviceWorker' in g.navigator) {
  g.navigator.serviceWorker.register('/sw.js').catch(() => {});
  g.navigator.storage?.persist?.().catch(() => {});
}

const buildOf = (html: string): string => html.match(/\/_expo\/static\/js\/web\/[\w-]+-([0-9a-f]{8,})\.js/)?.[1] ?? '';
const build = webApp ? buildOf([...g.document.scripts].map((x: any) => x.src).join(' ')) : '';
/** Para saber de un vistazo si un teléfono está al día. */
export const version = build.slice(0, 5);

/** Recarga si el servidor ya tiene otra versión. Un intento por versión cada 10 minutos, para no quedar en un ciclo. */
export const update = async (idle: () => boolean) => {
  if (!build) return;
  try {
    const html = await (await fetch('/', { cache: 'no-store' })).text();
    const now = buildOf(html);
    const [tried, at] = (g.sessionStorage.getItem('version') ?? '').split(':');
    if (!now || now === build || (tried === now && Date.now() - +at < 600000)) return;
    // Recién publicada puede tardar en llegar completa: sin su código, la pantalla quedaría en blanco.
    if (!(await fetch(html.match(/\/_expo\/static\/js\/web\/[\w.-]+\.js/)![0])).ok || !idle()) return;
    g.sessionStorage.setItem('version', `${now}:${Date.now()}`);
    g.location.reload();
  } catch {}
};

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
