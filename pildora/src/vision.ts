// Prepara la foto para el lector: recorta la zona del marco, la reduce y la
// convierte en píxeles. Todo ocurre en el teléfono.
import { SaveFormat, manipulateAsync } from 'expo-image-manipulator';
import jpeg from 'jpeg-js';
import { type GridRead, readGrid } from './grid';

/** Rectángulo del marco dentro de la foto, en fracciones de su ancho y alto. */
export type Crop = { x: number; y: number; w: number; h: number };

const WIDTH = 630; // 90 píxeles por casilla: suficiente para distinguir un disco liso

export async function readPhoto(uri: string, size: { width: number; height: number }, crop: Crop, rows: number): Promise<GridRead> {
  const out = await manipulateAsync(
    uri,
    [
      { crop: { originX: Math.round(crop.x * size.width), originY: Math.round(crop.y * size.height), width: Math.round(crop.w * size.width), height: Math.round(crop.h * size.height) } },
      { resize: { width: WIDTH } },
    ],
    { base64: true, format: SaveFormat.JPEG, compress: 0.9 },
  );
  if (!out.base64) throw new Error('sin datos');
  const bin = atob(out.base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const img = jpeg.decode(bytes, { useTArray: true });
  return readGrid(img.data, img.width, img.height, rows);
}

/**
 * Dónde cae el marco dentro de la foto. La vista previa llena la pantalla
 * recortando lo que sobra, así que hay que deshacer ese recorte.
 */
export function frameInPhoto(photo: { width: number; height: number }, view: { width: number; height: number }, frame: { x: number; y: number; width: number; height: number }): Crop {
  const k = Math.max(view.width / photo.width, view.height / photo.height);
  const ox = (photo.width * k - view.width) / 2;
  const oy = (photo.height * k - view.height) / 2;
  const clamp = (v: number) => Math.min(1, Math.max(0, v));
  const x = clamp((frame.x + ox) / k / photo.width);
  const y = clamp((frame.y + oy) / k / photo.height);
  return { x, y, w: Math.min(1 - x, frame.width / k / photo.width), h: Math.min(1 - y, frame.height / k / photo.height) };
}
