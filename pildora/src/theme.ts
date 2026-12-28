// ─────────────────────────────────────────────────────────────────────────────
// Sistema de diseño
//
// Dirección de arte: color pleno. Cada pantalla es un solo color plano que
// dice el estado del día (lila en espera, naranja si vas tarde, verde al
// tomarla, amarillo en descanso). Encima va tinta casi negra y tarjetas
// blancas. Nada de degradados, sombras ni contornos decorativos, y ningún
// elemento propio de un sistema (ni iOS ni Android). La jerarquía la hace la
// letra: una etiqueta en mayúsculas, un dato gigante y una frase.
// ─────────────────────────────────────────────────────────────────────────────

export const color = {
  ink: '#17112B', // texto y acción
  paper: '#C9B6FF', // fondo por defecto
  card: '#FFFFFF',
  solid: '#FFFFFF',
  edge: 'transparent',
  fill: 'rgba(23,17,43,0.08)', // rellenos, controles en reposo
  line: 'rgba(23,17,43,0.16)', // separadores y círculos vacíos
  muted: 'rgba(23,17,43,0.68)', // texto secundario
  faint: 'rgba(23,17,43,0.38)', // texto terciario
  primary: '#17112B', // acción
  primarySoft: '#FFFFFF',
  accent: '#C2260A', // texto de alerta sobre blanco
  ok: '#0E7A43',
  placebo: '#A9DDBC', // verde apagado: se distingue sin pelear con el fondo
  late: '#FFB02E',
} as const;

/** Colores por estado del día. `bg` es el fondo de la pantalla. */
export const mood = {
  wait: { bg: '#C9B6FF', soft: '#C9B6FF', deep: '#17112B' },
  due: { bg: '#FF6A4D', soft: '#FF6A4D', deep: '#C2260A' },
  done: { bg: '#8BE0A6', soft: '#8BE0A6', deep: '#0E7A43' },
  rest: { bg: '#FFD36B', soft: '#FFD36B', deep: '#17112B' },
} as const;
export type MoodName = keyof typeof mood;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 } as const;
export const radius = { sm: 10, md: 16, lg: 22, xl: 32, pill: 999 } as const;

const nums = ['tabular-nums' as const];

/** Escala de texto de iOS, con la fuente del sistema. */
export const type = {
  mega: { fontSize: 86, lineHeight: 84, fontWeight: '800' as const, letterSpacing: -4.3, fontVariant: nums },
  display: { fontSize: 34, lineHeight: 38, fontWeight: '800' as const, letterSpacing: -1.4 },
  h1: { fontSize: 30, lineHeight: 34, fontWeight: '800' as const, letterSpacing: -1.2 },
  h2: { fontSize: 22, lineHeight: 27, fontWeight: '700' as const, letterSpacing: -0.6 },
  title: { fontSize: 17, lineHeight: 22, fontWeight: '700' as const, letterSpacing: -0.3 },
  body: { fontSize: 17, lineHeight: 24, fontWeight: '400' as const },
  small: { fontSize: 14, lineHeight: 19, fontWeight: '500' as const },
  label: { fontSize: 14, lineHeight: 19, fontWeight: '500' as const },
  over: { fontSize: 14, lineHeight: 18, fontWeight: '700' as const, letterSpacing: 0.9, textTransform: 'uppercase' as const },
  button: { fontSize: 18, lineHeight: 24, fontWeight: '700' as const, letterSpacing: -0.2 },
  chip: { fontSize: 15, lineHeight: 20, fontWeight: '500' as const, fontVariant: nums },
} as const;
export type TypeName = keyof typeof type;

/** Sin sombras: la profundidad la da el color. */
export const shadow = { card: {}, float: {}, soft: {} } as const;

export const maxWidth = 560;
