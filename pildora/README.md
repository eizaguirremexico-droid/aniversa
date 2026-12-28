# Píldora al día 💊

Recordatorio de pastilla anticonceptiva para Android y iOS. A la hora de la toma
avisa, y **sigue avisando cada pocos minutos hasta que se sube la foto del blíster**.

- La foto se toma con la cámara en el momento (no se puede elegir de la galería).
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

- `App.tsx` — estado, cámara y pestañas
- `src/screens/` — Hoy, Historial, Ajustes y configuración inicial
- `src/ui.tsx`, `src/editors.tsx`, `src/Blister.tsx` — sistema de diseño y componentes
- `src/pack.ts` — lógica del blíster y fechas
- `src/plan.ts` — qué notificaciones programar
- `src/notify.ts` — permisos y programación con expo-notifications
- `src/store.ts` — ajustes, registros y fotos en el teléfono
