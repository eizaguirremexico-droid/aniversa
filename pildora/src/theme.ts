// ─────────────────────────────────────────────────────────────────────────────
// Sistema de diseño "Blíster"
//
// Idea: farmacia pop. Bloques de color plano, tinta casi negra, tipografía
// gruesa y formas de pastilla. El color no decora: dice en qué estado está el
// día (lila = falta tiempo, coral = ya es hora, lima = tomada, miel = descanso).
// Todo componente toma sus valores de aquí; no hay colores ni tamaños sueltos.
// ─────────────────────────────────────────────────────────────────────────────

export const color = {
  ink: '#1D1128', // texto y acción principal
  paper: '#FFF7EC', // fondo
  card: '#FFFFFF',
  fill: '#F5EBDC', // superficies hundidas, chips
  line: '#EBDFCF',
  muted: '#75687F', // texto secundario
  faint: '#B9AEC0', // texto deshabilitado
  foil: '#D6DAE5', // aluminio del blíster
  foilDeep: '#9AA1B5',
  foilLight: '#F1F3F8',
  placebo: '#3FB984',
  placeboBand: '#FFB48A',
} as const;

/** Colores por estado del día. `bg` fondo, `soft` superficies, `deep` texto/íconos sobre soft. */
export const mood = {
  wait: { bg: '#CDBBFF', soft: '#E8DFFF', deep: '#5235C9' },
  due: { bg: '#FF6A45', soft: '#FFDDD2', deep: '#B5300F' },
  done: { bg: '#B8F070', soft: '#E3F9C6', deep: '#2F7512' },
  rest: { bg: '#FFD470', soft: '#FFEFC6', deep: '#8A5A00' },
} as const;
export type MoodName = keyof typeof mood;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 } as const;
export const radius = { sm: 12, md: 20, lg: 28, xl: 40, pill: 999 } as const;

const display = 'BricolageGrotesque_800ExtraBold';
const heading = 'BricolageGrotesque_700Bold';
const body = 'DMSans_500Medium';
const semi = 'DMSans_600SemiBold';
const bold = 'DMSans_700Bold';

/** Escala tipográfica. Bricolage para lo que se lee de lejos, DM Sans para lo demás. */
export const type = {
  mega: { fontFamily: display, fontSize: 76, lineHeight: 74, letterSpacing: -3.5 },
  display: { fontFamily: display, fontSize: 42, lineHeight: 42, letterSpacing: -1.6 },
  h1: { fontFamily: display, fontSize: 32, lineHeight: 34, letterSpacing: -1 },
  h2: { fontFamily: heading, fontSize: 22, lineHeight: 26, letterSpacing: -0.4 },
  title: { fontFamily: bold, fontSize: 16, lineHeight: 21 },
  body: { fontFamily: body, fontSize: 15, lineHeight: 21 },
  small: { fontFamily: body, fontSize: 13, lineHeight: 18 },
  label: { fontFamily: bold, fontSize: 12, lineHeight: 15, letterSpacing: 1, textTransform: 'uppercase' as const },
  button: { fontFamily: bold, fontSize: 17, lineHeight: 22 },
  chip: { fontFamily: semi, fontSize: 13, lineHeight: 17 },
} as const;
export type TypeName = keyof typeof type;

export const shadow = {
  card: { shadowColor: color.ink, shadowOpacity: 0.07, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 3 },
  float: { shadowColor: color.ink, shadowOpacity: 0.22, shadowRadius: 22, shadowOffset: { width: 0, height: 12 }, elevation: 10 },
} as const;

export const fonts = { display, heading, body, semi, bold };
export const maxWidth = 560;
