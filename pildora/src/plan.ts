// Planificador puro: decide qué notificaciones locales programar.
//
// iOS solo permite 64 notificaciones locales pendientes por app, así que no se
// puede programar "una cada 5 minutos para siempre". Truco: cada aviso se
// programa como repetición DIARIA (un hueco = un aviso todos los días, para
// siempre). Al registrar la foto se cancelan y se vuelven a programar de modo
// que los avisos que faltaban hoy ya no suenen.

import { type Records, type Settings, addDays, dayKey, kindOf, nextPillDay, parseKey } from './pack';

export const MAX_NAGS = 58;

export type Planned =
  | { kind: 'daily'; hour: number; minute: number; n: number }
  | { kind: 'date'; at: number; n: number; safety?: boolean };

/** Minutos del día en los que suena un aviso (el primero es la hora de la pastilla). */
export const slots = (s: Settings) => {
  const out: number[] = [];
  for (let m = s.hour * 60 + s.minute; m < 1440 && out.length < MAX_NAGS; m += s.intervalMin) out.push(m);
  return out;
};

const at = (k: string, minuteOfDay: number) => {
  const d = parseKey(k);
  d.setHours(Math.floor(minuteOfDay / 60), minuteOfDay % 60, 0, 0);
  return d.getTime();
};

export const plan = (s: Settings, records: Records, now: Date): Planned[] => {
  const today = dayKey(now);
  const sl = slots(s);
  const daily = (m: number, n: number): Planned => ({ kind: 'daily', hour: Math.floor(m / 60), minute: m % 60, n });

  // Hoy toca y falta la foto: todos los avisos repiten a diario hasta que se suba.
  if (kindOf(s, today) !== 'rest' && !records[today]) return sl.map(daily);

  // Hoy ya está (o es descanso): que no suene nada más hoy.
  const next = nextPillDay(s, today);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const out: Planned[] = [];
  let oneOffs = false;
  sl.forEach((m, n) => {
    if (next === addDays(today, 1) && m <= nowMin) {
      out.push(daily(m, n)); // ya pasó hoy → su próxima vez es mañana
    } else {
      out.push({ kind: 'date', at: at(next, m), n });
      oneOffs = true;
    }
  });
  // Red de seguridad por si no se abre la app el próximo día de toma.
  if (oneOffs) {
    for (let i = 1; i <= 3; i++) {
      const d = addDays(next, i);
      if (kindOf(s, d) !== 'rest') out.push({ kind: 'date', at: at(d, sl[0]), n: 0, safety: true });
    }
  }
  return out;
};
