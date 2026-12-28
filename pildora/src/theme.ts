// ─────────────────────────────────────────────────────────────────────────────
// Sistema de diseño "Pili"
//
// La app tiene un personaje, Pili, que avisa, insiste y celebra. Todo lo demás
// la acompaña: color plano por estado del día, piezas con relieve que se hunden
// al tocarlas, contornos de tinta y tipografía redonda.
// ─────────────────────────────────────────────────────────────────────────────

export const color = {
  ink: '#2B2118', // texto y contornos
  paper: '#FFF8EE', // fondo
  card: '#FFFFFF',
  fill: '#F4EADB', // superficies hundidas
  line: '#E7DAC6', // bordes de tarjetas
  muted: '#6B5E50', // texto secundario
  faint: '#A89A88', // texto terciario, íconos inactivos
  accent: '#C2410C', // texto de alerta
  ok: '#1F8A4C',
  primary: '#FF8A1F', // acción principal: el naranja del blíster
  primaryLip: '#D9650A',
  placebo: '#3DBE7B',
  foil: '#DDE2EA', // aluminio del blíster
  foilDeep: '#AEB6C4',
} as const;

/** Colores por estado del día. `bg` fondo, `soft` superficie, `deep` texto sobre papel. */
export const mood = {
  wait: { bg: '#8ED8F8', soft: '#DDF3FD', deep: '#0E6E99' },
  due: { bg: '#FF6B3D', soft: '#FFE1D6', deep: '#C2410C' },
  done: { bg: '#5FD39A', soft: '#DCF5E8', deep: '#1F8A4C' },
  rest: { bg: '#C9C4F5', soft: '#ECEAFC', deep: '#4B3FB3' },
} as const;
export type MoodName = keyof typeof mood;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 } as const;
export const radius = { sm: 10, md: 16, lg: 20, xl: 28, pill: 999 } as const;

const display = 'Fredoka_700Bold';
const heading = 'Fredoka_600SemiBold';
const body = 'Nunito_600SemiBold';
const bold = 'Nunito_800ExtraBold';
const black = 'Nunito_900Black';
const nums = ['tabular-nums' as const];

export const type = {
  mega: { fontFamily: display, fontSize: 72, lineHeight: 76, letterSpacing: -1, fontVariant: nums },
  display: { fontFamily: display, fontSize: 32, lineHeight: 36 },
  h1: { fontFamily: display, fontSize: 28, lineHeight: 33 },
  h2: { fontFamily: heading, fontSize: 21, lineHeight: 26 },
  title: { fontFamily: bold, fontSize: 16, lineHeight: 22 },
  body: { fontFamily: body, fontSize: 16, lineHeight: 23 },
  small: { fontFamily: body, fontSize: 13, lineHeight: 18 },
  label: { fontFamily: bold, fontSize: 13, lineHeight: 18 },
  button: { fontFamily: black, fontSize: 16, lineHeight: 20, letterSpacing: 0.8, textTransform: 'uppercase' as const },
  chip: { fontFamily: bold, fontSize: 14, lineHeight: 19, fontVariant: nums },
} as const;
export type TypeName = keyof typeof type;

export const shadow = { card: {}, float: {} } as const;
export const fonts = { display, heading, body, bold, black };
export const maxWidth = 560;
