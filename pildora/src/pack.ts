// Lógica pura (sin React Native) del blíster y de las fechas.

export type PackType = '21+7' | '24+4' | '28' | '21';
export type DayKind = 'active' | 'placebo' | 'rest';

export const PACKS: Record<PackType, { label: string; short: string; active: number; placebo: number }> = {
  '21+7': { short: '21 + 7 placebo', label: '28 pastillas (21 + 7 placebo)', active: 21, placebo: 7 },
  '24+4': { short: '24 + 4 placebo', label: '28 pastillas (24 + 4 placebo)', active: 24, placebo: 4 },
  '28': { short: '28 activas', label: '28 pastillas (todas activas)', active: 28, placebo: 0 },
  '21': { short: '21 + descanso', label: '21 pastillas + 7 días de descanso', active: 21, placebo: 0 },
};

export const PACK_ORDER: PackType[] = ['21+7', '24+4', '28', '21'];

export const CYCLE = 28;

export type Settings = {
  configured: boolean;
  hour: number;
  minute: number;
  intervalMin: number;
  pack: PackType;
  /** Día (YYYY-MM-DD) en que se tomó la pastilla nº 1 del blíster actual. */
  packStart: string;
  /** Día en que se empezó a usar la app: lo anterior no cuenta como olvido. */
  since: string;
};

/** `due`: minuto del día en que tocaba. `verified`: la app vio el hueco de hoy en la foto. */
export type DoseRecord = {
  /** Falta si la registró la pareja: su foto se queda en su teléfono. */
  file?: string;
  /** Nombre de la pareja, si la registró ella. */
  by?: string;
  at: number; due?: number; verified?: boolean };
export type Records = Record<string, DoseRecord>;

const pad = (n: number) => String(n).padStart(2, '0');

export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const parseKey = (k: string) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const addDays = (k: string, n: number) => {
  const d = parseKey(k);
  d.setDate(d.getDate() + n);
  return dayKey(d);
};

export const diffDays = (a: string, b: string) =>
  Math.round((parseKey(b).getTime() - parseKey(a).getTime()) / 86400000);

/** Posición dentro del ciclo de 28 días: 0..27 */
export const cycleDay = (s: Settings, k: string) => (((diffDays(s.packStart, k) % CYCLE) + CYCLE) % CYCLE);

export const kindOf = (s: Settings, k: string): DayKind => {
  const p = PACKS[s.pack];
  const c = cycleDay(s, k);
  if (c < p.active) return 'active';
  if (c < p.active + p.placebo) return 'placebo';
  return 'rest';
};

/** Primer día del ciclo que contiene a `k`. */
export const cycleStart = (s: Settings, k: string) => addDays(k, -cycleDay(s, k));

/** Siguiente día (después de `k`) en el que toca pastilla. */
export const nextPillDay = (s: Settings, k: string) => {
  for (let i = 1; i <= CYCLE; i++) {
    const d = addDays(k, i);
    if (kindOf(s, d) !== 'rest') return d;
  }
  return addDays(k, 1);
};

export const fmtTime = (h: number, m: number) => `${pad(h)}:${pad(m)}`;

const DOW = ['DOM', 'LUN', 'MAR', 'MIÉR', 'JUE', 'VIER', 'SÁB'];
const MON = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export const dow = (k: string) => DOW[parseKey(k).getDay()];
export const fmtDay = (k: string) => {
  const d = parseKey(k);
  return `${DOW[d.getDay()].toLowerCase()} ${d.getDate()} ${MON[d.getMonth()]}`;
};

const DAY_LONG = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MON_LONG = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
/** "lunes 28 de diciembre" */
export const fmtLong = (k: string) => {
  const d = parseKey(k);
  return `${DAY_LONG[d.getDay()]} ${d.getDate()} de ${MON_LONG[d.getMonth()]}`;
};

/** Minutos de retraso de un registro (negativo = antes de la hora). */
export const delayMin = (r: DoseRecord, s: Settings) => {
  const d = new Date(r.at);
  return d.getHours() * 60 + d.getMinutes() - (r.due ?? s.hour * 60 + s.minute);
};
/** A tiempo = hasta 30 minutos después de la hora. */
export const ON_TIME = 30;
export const fmtDur = (min: number) => (min < 60 ? `${min} min` : min % 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${Math.floor(min / 60)} h`);
export const fmtDurShort = (min: number) => (min < 60 ? `${min}m` : `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, '0')}m`);
export const MONTHS = MON_LONG;
