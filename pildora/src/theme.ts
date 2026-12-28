// ─────────────────────────────────────────────────────────────────────────────
// Sistema de diseño
//
// Dirección de arte: un solo material. Todo lo que se dibuja (pastillas,
// blíster y Pili) es esmalte suave iluminado desde arriba a la izquierda, sin
// contornos, con una sola sombra blanda. La interfaz alrededor es la de iOS:
// fondo gris agrupado, tarjetas blancas, tipografía del sistema.
// Color: blanco, grises y un solo azul. Verde, naranja y rojo solo dicen
// estado (a tiempo, tarde, falta); nunca decoran.
// ─────────────────────────────────────────────────────────────────────────────

export const color = {
  ink: '#1C1C1E', // texto
  paper: '#F2F2F7', // fondo agrupado
  card: '#FFFFFF',
  fill: '#E9E9EE', // rellenos, controles en reposo
  line: '#E5E5EA', // separadores
  muted: '#6C6C70', // texto secundario
  faint: '#AEAEB2', // texto terciario, íconos inactivos
  primary: '#007AFF', // acción
  primarySoft: '#E5F1FF',
  accent: '#D70015', // texto de alerta
  ok: '#248A3D',
  placebo: '#34C759',
} as const;

/** Colores por estado del día. `bg` color pleno, `soft` tinte de fondo, `deep` texto sobre claro. */
export const mood = {
  wait: { bg: '#007AFF', soft: '#DCEBFF', deep: '#0062CC' },
  due: { bg: '#FF3B30', soft: '#FFE0DD', deep: '#D70015' },
  done: { bg: '#34C759', soft: '#DDF5E3', deep: '#248A3D' },
  rest: { bg: '#5856D6', soft: '#E6E6FA', deep: '#3634A3' },
} as const;
export type MoodName = keyof typeof mood;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 } as const;
export const radius = { sm: 10, md: 16, lg: 24, xl: 32, pill: 999 } as const;

const nums = ['tabular-nums' as const];

/** Escala de texto de iOS, con la fuente del sistema. */
export const type = {
  mega: { fontSize: 76, lineHeight: 80, fontWeight: '700' as const, letterSpacing: -2, fontVariant: nums },
  display: { fontSize: 34, lineHeight: 41, fontWeight: '700' as const, letterSpacing: 0.2 },
  h1: { fontSize: 28, lineHeight: 34, fontWeight: '700' as const, letterSpacing: 0.2 },
  h2: { fontSize: 22, lineHeight: 28, fontWeight: '700' as const },
  title: { fontSize: 17, lineHeight: 22, fontWeight: '600' as const },
  body: { fontSize: 17, lineHeight: 22, fontWeight: '400' as const },
  small: { fontSize: 13, lineHeight: 18, fontWeight: '400' as const },
  label: { fontSize: 13, lineHeight: 18, fontWeight: '600' as const },
  button: { fontSize: 17, lineHeight: 22, fontWeight: '600' as const },
  chip: { fontSize: 15, lineHeight: 20, fontWeight: '400' as const, fontVariant: nums },
} as const;
export type TypeName = keyof typeof type;

export const shadow = {
  card: {},
  /** Solo para lo que flota sobre el contenido. */
  float: { shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 20, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
  soft: { shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
} as const;

export const maxWidth = 560;
