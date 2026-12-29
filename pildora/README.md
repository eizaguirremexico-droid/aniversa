# Píldora al día 💊

Recordatorio de pastilla anticonceptiva para Android y iOS. A la hora de la toma
avisa, y **sigue avisando cada pocos minutos hasta que se sube la foto del blíster**.

- La foto se toma con la cámara de la app en el momento (no se puede elegir de la galería), con guía de encuadre y la foto de ayer superpuesta para comparar.
- Las fotos y los datos se guardan solo en el teléfono; no hay servidor ni cuenta.
- Blíster de 28 (21+7 o 24+4 placebo), 28 activas, o 21 + 7 días de descanso.

## Probarla en tu teléfono (5 minutos)

1. Instala **Expo Go** desde App Store / Play Store.
2. En una computadora con Node: `cd pildora && npm install && npx expo start`
3. Escanea el código QR con la cámara (iOS) o desde Expo Go (Android).

## Instalarla de verdad

Los avisos funcionan con la app cerrada, pero para tenerla instalada sin Expo Go
hay que compilarla con EAS (cuenta gratuita en expo.dev):

```
npx eas-cli@latest build -p android --profile preview   # genera un APK instalable
npx eas-cli@latest build -p ios                         # requiere cuenta Apple Developer (99 USD/año)
```

## Cómo funcionan los avisos

iOS solo permite 64 notificaciones locales pendientes por app. Por eso cada aviso
(hora de la pastilla, +5 min, +10 min…) se programa como repetición **diaria**:
suenan todos los días sin necesidad de abrir la app. Al subir la foto se cancelan
los que faltaban hoy y se reprograman para el siguiente día de toma
(`src/plan.ts`). Límite: hasta 58 avisos por día y nunca pasan de medianoche.

## Código

- `App.tsx` — estado, pestañas y detalle de un día
- `src/theme.ts` — sistema de diseño: colores por estado, tipografía, espaciado, radios
- `src/ui.tsx` — componentes base (texto, botón, chip, tarjeta, hoja)
- `src/Blister.tsx` — el blíster interactivo
- `src/screens/` — Hoy, Capture (cámara, revisión y celebración), Calendario, Ajustes, configuración inicial
- `src/editors.tsx` — editores de cada ajuste
- `src/pack.ts` — lógica del blíster y fechas
- `src/plan.ts` — qué notificaciones programar
- `src/notify.ts` — permisos y programación con expo-notifications
- `src/store.ts` — ajustes, registros y fotos en el teléfono

## Diseño

Dirección de arte: color pleno. Cada pantalla es un solo color plano que dice el estado del día (lila en espera, naranja si vas tarde, verde al tomarla, amarillo en descanso), con tinta casi negra y tarjetas blancas. No hay degradados ni sombras, ni piezas propias de iOS o Android: se ve igual en los dos. La jerarquía la hace la letra: etiqueta en mayúsculas, un dato gigante y una frase. El blíster (`src/Blister.tsx`) es una rejilla de círculos: relleno si ya se tomó, contorno si falta, verde suave si es placebo. Pili (`src/Mascot.tsx`) es una cápsula plana de dos colores que se expresa solo con los ojos y el movimiento. Los tokens están en `src/theme.ts`.

## Verificación de la foto

La app revisa la foto en el propio teléfono, sin internet ni modelos (`src/grid.ts`, `src/vision.ts`). En la cámara aparece una rejilla de círculos: se pone cada pastilla dentro de un círculo y el de hoy va en amarillo. Al disparar, la app recorta esa zona y mira cada casilla: una pastilla es un disco liso (blanco o verde); un hueco es aluminio roto u oscuro. La toma cuenta como verificada si la casilla de hoy está vacía y las pastillas que siguen se ven. Si no lo logra en dos intentos, deja registrar "sin verificar" para que los avisos nunca se queden sonando por un fallo de lectura. Las fotos elegidas de la galería (solo en web) se guardan sin verificar.

Límites: está probado con una sola foto real de un blíster de 21+7; otras marcas, luces o ángulos pueden necesitar ajustar los umbrales de `src/grid.ts`. Comprueba que la pastilla salió del blíster, no que se tomó.

## Pareja

Quien toma la pastilla invita con un código de un solo uso (al final de la configuración o en Ajustes); su pareja entra con "Tengo un código". La pareja recibe un recordatorio diario a esa hora y un aviso cuando se registra la foto. Los dos ven el mismo blíster. Cualquiera de los dos puede tomar la foto: se revisa en el teléfono que la toma, cuenta para ambos y apaga los avisos. Si la pareja se equivocó, quien toma la pastilla lo corrige con "No la he tomado". "Probar avisos" manda uno a los dos teléfonos. Quien ya tenía su propio registro puede pasar a acompañar con "Tengo un código" en Ajustes: sus recordatorios se borran del servidor y su historial se queda en el teléfono. Cualquiera de los dos puede cortar la conexión, y entonces se borra del servidor sin avisar al otro.

- `server/core.js`: lógica del servidor, sin dependencias. Guarda nombres, hora, zona horaria, próximos días de toma, tipo de blíster y días ya tomados del actual, tomas recientes, quién las registró y la dirección para avisos. No recibe fotos. Se borra tras 90 días sin uso. Pruebas: `cd server && npm test`.
- `src/pair.ts`: cliente. Si quien toma la pastilla registra sin red, se manda al recuperar la conexión; la pareja sí necesita red para registrar.
- `src/background.ts` (app instalada): cuando la pareja registra, un aviso invisible intenta apagar los recordatorios de ese día sin abrir la app. iOS y Android pueden retrasarlo o descartarlo.

Con `EXPO_PUBLIC_PAREJA_URL=demo` el servidor se simula en el navegador y una barra arriba cambia entre los dos teléfonos.

## Webapp

Un navegador no puede programar recordatorios, así que los manda el servidor: a la hora, y luego cada tantos minutos hasta medianoche o hasta que cualquiera de los dos sube la foto. En iPhone los avisos solo existen si la app se agrega a la pantalla de inicio; por eso el último paso de la configuración en Safari es ese tutorial (`src/Guide.tsx`). Lo guardado en Safari no pasa a la app de inicio, así que las respuestas viajan en la dirección del ícono (`?c=`, solo hora y blíster) y la app instalada retoma en la invitación. En Android y computadora el tutorial aparece al terminar y se puede saltar; una tarjeta en la pantalla principal de ambos lo vuelve a abrir hasta que se instala, y también está en Ajustes.

- Confirmación: cada aviso lleva una clave cifrada que el service worker devuelve al mostrarlo. Así la prueba y "Último aviso" distinguen "salió" de "llegó". Que llegue no garantiza que suene: el silencio del teléfono manda.
- Actualización: al volver a la app y cada 5 minutos compara su versión con la del servidor y se recarga, salvo a media foto o configuración. Un cambio de `CACHE` en `public/sw.js` recarga además los teléfonos con versiones que no sabían hacerlo. La versión se ve al final de Ajustes y de la pantalla de la pareja.
- `src/web.ts`: permiso, suscripción a los avisos y fotos (en IndexedDB). `public/`: página, manifiesto, íconos y `sw.js`, que muestra los avisos y permite abrir sin internet.
- `server/worker/`: versión para Cloudflare. Un Durable Object guarda todo y se despierta a la hora de cada aviso. Crea solo sus llaves para avisos; borrarlo obliga a todos a volver a suscribirse.

Subir una versión nueva:

```sh
node server/build-web.js
cd server && npx wrangler@4 deploy   # con CLOUDFLARE_API_TOKEN y CLOUDFLARE_ACCOUNT_ID
```

La app de tienda puede usar el mismo servidor: basta compilarla con `EXPO_PUBLIC_PAREJA_URL=https://<servidor>/api`. Los avisos entre teléfonos necesitan además `npx eas-cli init`.
