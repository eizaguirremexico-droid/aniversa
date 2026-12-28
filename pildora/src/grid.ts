// Lector del blíster: sin modelos ni internet. La foto llega ya recortada a
// la rejilla de pastillas (7 columnas × `rows` filas, cada pastilla en el
// centro de su casilla). En cada casilla busca la zona más pareja: una
// pastilla es un disco liso (blanco o verde); un hueco es aluminio roto, con
// sombras y reflejos, o un fondo oscuro.

export type GridRead = { filled: boolean[]; count: number };

const R = 0.14; // radio de la muestra, en casillas
const REACH = 0.22; // cuánto se permite que la foto esté movida, en casillas
const EVEN = 0.05; // qué tan parejo debe ser el disco, respecto al blanco de referencia
const BRIGHT = 0.7; // qué tan claro debe ser una pastilla blanca
const GREEN = 3.5; // dominancia de verde para las de placebo

/** `rgba`: píxeles en filas, 4 bytes por píxel. */
export function readGrid(rgba: Uint8Array | Uint8ClampedArray, w: number, h: number, rows: number): GridRead {
  const px = w / 7;
  const py = h / rows;
  const r = Math.max(2, Math.round(R * px));
  const cells: { lum: number; dev: number; green: number }[] = [];

  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < 7; i++) {
      let best = { lum: 0, dev: Infinity, green: 0 };
      for (let a = -2; a <= 2; a++) {
        for (let b = -2; b <= 2; b++) {
          const cx = Math.round((i + 0.5) * px + (a / 2) * REACH * px);
          const cy = Math.round((j + 0.5) * py + (b / 2) * REACH * py);
          if (cx - r < 0 || cy - r < 0 || cx + r >= w || cy + r >= h) continue;
          let n = 0, sum = 0, sq = 0, g = 0;
          for (let y = -r; y <= r; y++) {
            for (let x = -r; x <= r; x++) {
              if (x * x + y * y > r * r) continue;
              const k = ((cy + y) * w + cx + x) * 4;
              const l = (rgba[k] + rgba[k + 1] + rgba[k + 2]) / 3;
              sum += l; sq += l * l; g += rgba[k + 1] - (rgba[k] + rgba[k + 2]) / 2; n++;
            }
          }
          const lum = sum / n;
          const dev = Math.sqrt(Math.max(0, sq / n - lum * lum));
          if (dev < best.dev) best = { lum, dev, green: g / n };
        }
      }
      cells.push(best);
    }
  }

  // Blanco de referencia: las casillas más claras de la foto, para no depender de la luz.
  const top = cells.map((c) => c.lum).sort((a, b) => b - a).slice(0, 5);
  const ref = top.reduce((a, b) => a + b, 0) / top.length;
  const filled = cells.map((c) => c.dev < EVEN * ref && (c.lum > BRIGHT * ref || c.green > GREEN));
  return { filled, count: filled.filter(Boolean).length };
}

/**
 * ¿La foto demuestra la toma de hoy? El hueco de hoy debe estar vacío y las
 * pastillas que siguen deben verse, para descartar fotos oscuras o de otra cosa.
 */
export function provesDose(read: GridRead, cell: number): boolean {
  if (read.filled[cell]) return false;
  const after = read.filled.slice(cell + 1);
  const seen = after.filter(Boolean).length;
  return seen >= after.length - 2;
}
