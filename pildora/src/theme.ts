// ─────────────────────────────────────────────────────────────────────────────
// Sistema de diseño
//
// Dirección de arte: cristal suave. El fondo es una niebla de color
// difuminada (lila y rosa) y encima van tarjetas translúcidas con un filo
// blanco. Todo lo dibujado (pastillas, blíster y Pili) es esmalte suave
// iluminado desde arriba a la izquierda, sin contornos. Tipografía del
// sistema, apretada y en peso medio. Un solo acento, orquídea; verde,
// naranja y rojo solo dicen estado.
// ─────────────────────────────────────────────────────────────────────────────

export const color = {
  ink: '#1D1626', // texto
  paper: '#F7F2FB', // base del fondo
  card: 'rgba(255,255,255,0.62)', // cristal
  solid: '#FFFFFF',
  edge: 'rgba(255,255,255,0.95)', // filo del cristal
  fill: 'rgba(110,80,140,0.09)', // rellenos, controles en reposo
  line: 'rgba(110,80,140,0.14)', // separadores
  muted: '#6E6579', // texto secundario
  faint: '#B3AABD', // texto terciario, íconos inactivos
  primary: '#D946EF', // acción
  primarySoft: 'rgba(217,70,239,0.12)',
  accent: '#D5103A', // texto de alerta
  ok: '#1B8A4E',
  placebo: '#2FBF71',
} as const;

/** Colores por estado del día. `bg` color pleno, `soft` niebla del fondo, `deep` texto sobre claro. */
export const mood = {
  wait: { bg: '#D946EF', soft: '#EBC4F8', deep: '#A21CAF' },
  due: { bg: '#FF3B5C', soft: '#FFC2CE', deep: '#D5103A' },
  done: { bg: '#2FBF71', soft: '#BFEFD4', deep: '#1B8A4E' },
  rest: { bg: '#8B7CF6', soft: '#D3CCFB', deep: '#5B4AD6' },
} as const;
export type MoodName = keyof typeof mood;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 } as const;
export const radius = { sm: 10, md: 16, lg: 22, xl: 32, pill: 999 } as const;

const nums = ['tabular-nums' as const];

/** Escala de texto de iOS, con la fuente del sistema. */
export const type = {
  mega: { fontSize: 76, lineHeight: 80, fontWeight: '600' as const, letterSpacing: -3.5, fontVariant: nums },
  display: { fontSize: 34, lineHeight: 40, fontWeight: '600' as const, letterSpacing: -1.4 },
  h1: { fontSize: 28, lineHeight: 33, fontWeight: '600' as const, letterSpacing: -1.1 },
  h2: { fontSize: 22, lineHeight: 27, fontWeight: '600' as const, letterSpacing: -0.8 },
  title: { fontSize: 17, lineHeight: 22, fontWeight: '600' as const, letterSpacing: -0.5 },
  body: { fontSize: 17, lineHeight: 23, fontWeight: '400' as const, letterSpacing: -0.4 },
  small: { fontSize: 13, lineHeight: 18, fontWeight: '400' as const, letterSpacing: -0.2 },
  label: { fontSize: 13, lineHeight: 18, fontWeight: '500' as const, letterSpacing: -0.2 },
  button: { fontSize: 16, lineHeight: 22, fontWeight: '500' as const, letterSpacing: -0.3 },
  chip: { fontSize: 15, lineHeight: 20, fontWeight: '400' as const, letterSpacing: -0.3, fontVariant: nums },
} as const;
export type TypeName = keyof typeof type;

export const shadow = {
  card: {},
  /** Solo para lo que flota sobre el contenido. */
  float: { shadowColor: '#7A3E9A', shadowOpacity: 0.16, shadowRadius: 24, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
  soft: { shadowColor: '#7A3E9A', shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
} as const;

export const maxWidth = 560;
