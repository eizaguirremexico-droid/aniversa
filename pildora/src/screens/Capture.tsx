// Flujo de registro: cámara guiada → revisar → celebrar.
import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Animated, Easing, Image, Linking, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { webApp } from '../web';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Mascot } from '../Mascot';
import { provesDose } from '../grid';
import { color, maxWidth, mood, radius, space } from '../theme';
import { frameInPhoto, readPhoto } from '../vision';
import { Backdrop, Button, Chip, Count, IconBtn, Press, Rise, Txt, haptic, nativeDriver, ui } from '../ui';

type P = {
  visible: boolean;
  title: string;
  /** Foto de ayer, para alinear y comparar. */
  ghostUri?: string;
  streakAfter?: number;
  /** En el teléfono de la pareja: a quién se le registró. */
  told?: string;
  nextLabel: string;
  onClose: () => void;
  /** Guarda la foto. Se llama antes de mostrar la celebración. */
  onSave: (uri: string, verified: boolean) => Promise<void>;
  /** Casilla de la pastilla de hoy (0 = primera) y filas del blíster. */
  cell: number;
  rows: number;
};

/** Resultado de revisar la foto. `skip`: no se pudo revisar. */
type Box = ComponentRef<typeof View>;
type Check = 'busy' | 'ok' | 'no' | 'skip';

export function Capture(p: P) {
  const insets = useSafeAreaInsets();
  const cam = useRef<CameraView>(null);
  const [perm, ask] = useCameraPermissions();
  const [ready, setReady] = useState(false);
  const [torch, setTorch] = useState(false);
  const [ghost, setGhost] = useState(false);
  const [shot, setShot] = useState<string | null>(null);
  const [peek, setPeek] = useState(false);
  const [done, setDone] = useState(false);
  const [check, setCheck] = useState<Check>('busy');
  const [count, setCount] = useState(0);
  const [fails, setFails] = useState(0);
  const saving = useRef(false);
  const root = useRef<Box>(null);
  const frame = useRef<Box>(null);

  useEffect(() => {
    if (!p.visible) return;
    setShot(null); setDone(false); setFails(0); setTorch(false); setPeek(false); setReady(false);
    if (perm && !perm.granted && perm.canAskAgain) ask();
  }, [p.visible, perm?.granted]); // eslint-disable-line react-hooks/exhaustive-deps

  const box = (v: Box | null) => new Promise<{ x: number; y: number; width: number; height: number }>((ok) => {
    if (!v) return ok({ x: 0, y: 0, width: 0, height: 0 });
    v.measureInWindow((x, y, width, height) => ok({ x, y, width, height }));
  });

  const snap = async () => {
    if (!ready) return;
    haptic.thud();
    const [view, fr] = await Promise.all([box(root.current), box(frame.current)]);
    const pic = await cam.current?.takePictureAsync({ quality: 0.8 });
    if (!pic?.uri) return;
    setCheck('busy');
    setShot(pic.uri);
    try {
      // La app mira solo lo que quedó dentro del marco y busca el hueco de hoy.
      const crop = frameInPhoto(pic, view, { ...fr, x: fr.x - view.x, y: fr.y - view.y });
      const read = await readPhoto(pic.uri, pic, crop, p.rows);
      const ok = provesDose(read, p.cell);
      setCount(read.count);
      setCheck(ok ? 'ok' : 'no');
      if (ok) haptic.win(); else setFails((n) => n + 1);
    } catch {
      setCheck('skip');
    }
  };
  // Solo en web (pruebas): elegir un archivo. Sin marco no hay cómo revisarlo.
  const pick = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6 });
    if (!r.canceled) { setCheck('skip'); setShot(r.assets[0].uri); }
  };
  const confirm = async () => {
    if (!shot) return;
    if (saving.current) return;
    saving.current = true;
    try { await p.onSave(shot, check === 'ok'); } catch { return; } finally { saving.current = false; } // el aviso ya se mostró
    haptic.win();
    setDone(true);
  };
  // Con cámara no se ofrece: la foto elegida no se puede verificar.
  const canPick = Platform.OS === 'web' && (!webApp || !perm?.granted);
  const pillNo = p.cell + 1;
  const verdict = {
    busy: { h: 'Revisando la foto…', s: 'Busco el hueco de hoy en el blíster.' },
    ok: { h: 'Veo el hueco de hoy', s: `La pastilla ${pillNo} ya no está. Conté ${count} en el blíster.` },
    no: { h: 'No veo el hueco de hoy', s: `Parece que la pastilla ${pillNo} sigue ahí, o la foto quedó movida. Pon cada pastilla dentro de un círculo.` },
    skip: { h: 'No pude revisar esta foto', s: 'Se registrará marcada sin verificar.' },
  }[check];

  return (
    <Modal visible={p.visible} animationType="slide" onRequestClose={p.onClose} statusBarTranslucent>
      {done ? (
        <Celebrate streak={p.streakAfter} told={p.told} nextLabel={p.nextLabel} onClose={p.onClose} />
      ) : (
        <View ref={root} style={c.root}>
          {shot ? (
            <Image source={{ uri: peek && p.ghostUri ? p.ghostUri : shot }} style={StyleSheet.absoluteFill} resizeMode="cover" />
          ) : perm?.granted ? (
            <CameraView ref={cam} style={StyleSheet.absoluteFill} facing="back" mirror={false} enableTorch={torch} onCameraReady={() => setReady(true)} />
          ) : null}

          <View style={[c.top, { paddingTop: insets.top + space.sm }]}>
            <IconBtn name="close" onPress={p.onClose} bg="rgba(255,255,255,0.16)" fg="#fff" />
            <Txt v="title" c="#fff">{shot ? (peek ? 'Foto de ayer' : 'Revisa la foto') : p.title}</Txt>
            {shot ? <View style={{ width: 44 }} /> : <IconBtn name={torch ? 'flash' : 'flash-off'} onPress={() => setTorch(!torch)} bg={torch ? '#fff' : 'rgba(255,255,255,0.16)'} fg={torch ? color.ink : '#fff'} />}
          </View>

          {!shot && (
            <View style={c.stage} pointerEvents="none">
              <View ref={frame} testID="frame" style={[c.frame, { aspectRatio: 7 / (p.rows * 1.1) }]}>
                {ghost && p.ghostUri && <Image source={{ uri: p.ghostUri }} style={c.ghost} resizeMode="cover" />}
                {Array.from({ length: p.rows }, (_, j) => (
                  <View key={j} style={c.gridRow}>
                    {Array.from({ length: 7 }, (_, i) => (
                      <View key={i} style={c.gridCell}>
                        <View style={[c.ring, j * 7 + i === p.cell && c.ringNow]} />
                      </View>
                    ))}
                  </View>
                ))}
              </View>
              <View style={c.hint}>
                <Txt v="chip" c="#fff">Pon cada pastilla dentro de un círculo. El amarillo es el hueco de hoy.</Txt>
              </View>
            </View>
          )}

          {!shot && perm && !perm.granted && (
            <View style={c.denied}>
              <Ionicons name="camera" size={40} color="#fff" />
              <Txt v="h2" c="#fff" center>Necesito la cámara</Txt>
              <Txt v="body" c="rgba(255,255,255,0.7)" center>La foto del blíster es lo único que apaga los avisos.</Txt>
              <Button label={perm.canAskAgain ? 'Permitir cámara' : 'Abrir ajustes'} tone="paper" onPress={() => (perm.canAskAgain ? ask() : Linking.openSettings())} style={{ marginTop: space.md }} />
            </View>
          )}

          {shot ? (
            <View style={[c.review, { paddingBottom: insets.bottom + space.xl }]}>
              <Rise key={check} from={12}>
                <Txt v="h1">{verdict.h}</Txt>
                <Txt v="body" c={color.muted} style={{ marginTop: space.xs }}>{verdict.s}</Txt>
              </Rise>
              {p.ghostUri && (
                <Pressable onPressIn={() => setPeek(true)} onPressOut={() => setPeek(false)} style={c.peek}>
                  <Ionicons name="eye" size={16} color={color.ink} />
                  <Txt v="chip">Mantén presionado para comparar con ayer</Txt>
                </Pressable>
              )}
              <View style={[ui.row, { gap: space.sm, marginTop: space.lg }]}>
                <Button label="Repetir" tone={check === 'no' ? 'ink' : 'ghost'} onPress={() => setShot(null)} style={{ flex: 1, alignSelf: 'auto' }} />
                {(check === 'ok' || check === 'skip') && <Button testID="confirm" label="Registrar" icon="checkmark" onPress={confirm} style={{ flex: 1.4, alignSelf: 'auto' }} />}
              </View>
              {check === 'no' && fails >= 2 && (
                <Press onPress={confirm} style={{ alignSelf: 'center', marginTop: space.lg }}>
                  <Txt v="small" c={color.muted} style={{ textDecorationLine: 'underline' }}>Registrar sin verificar</Txt>
                </Press>
              )}
            </View>
          ) : (
            <View style={[c.bottom, { paddingBottom: insets.bottom + space.xl }]}>
              <View style={c.side}>
                {p.ghostUri ? (
                  <Press onPress={() => setGhost(!ghost)} style={[c.ghostBtn, ghost && { borderColor: mood.done.bg }]}>
                    <Image source={{ uri: p.ghostUri }} style={c.ghostThumb} />
                  </Press>
                ) : canPick ? <IconBtn testID="pick" name="images" onPress={pick} bg="rgba(255,255,255,0.16)" fg="#fff" size={52} /> : null}
                {p.ghostUri && <Txt v="small" c="rgba(255,255,255,0.75)" style={{ fontSize: 11 }}>{ghost ? 'Ayer: sí' : 'Ver ayer'}</Txt>}
              </View>
              <Press testID="shutter" onPress={snap} quiet style={c.shutter}><View style={c.shutterIn} /></Press>
              <View style={c.side}>
                {p.ghostUri && canPick ? <IconBtn testID="pick" name="images" onPress={pick} bg="rgba(255,255,255,0.16)" fg="#fff" size={52} /> : null}
              </View>
            </View>
          )}
        </View>
      )}
    </Modal>
  );
}

/** Pili celebra y la racha crece. */
// Confeti plano: puntos y pastillitas que salen del centro y caen.
const BITS = Array.from({ length: 18 }, (_, i) => {
  const ang = (i / 18) * Math.PI * 2 + (i % 2) * 0.3;
  const far = 150 + (i % 5) * 34;
  return { x: Math.cos(ang) * far, y: Math.sin(ang) * far - 60, c: ['#17112B', '#FFFFFF', '#C9B6FF', '#FFD36B'][i % 4], w: i % 3 === 0 ? 22 : 12, r: `${(i * 47) % 180}deg` };
});

function Celebrate({ streak, told, nextLabel, onClose }: { streak?: number; told?: string; nextLabel: string; onClose: () => void }) {
  const pop = useRef(new Animated.Value(0)).current;
  const burst = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    haptic.win();
    Animated.spring(pop, { toValue: 1, useNativeDriver: nativeDriver, bounciness: 14, speed: 10 }).start();
    Animated.timing(burst, { toValue: 1, duration: 1500, delay: 120, easing: Easing.out(Easing.cubic), useNativeDriver: nativeDriver }).start();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <View style={c.party}>
      <Backdrop tint={mood.done.soft} />
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch' }}>
        <View pointerEvents="none" style={{ position: 'absolute', width: 0, height: 0 }}>
          {BITS.map((p, i) => (
            <Animated.View
              key={i}
              style={{
                position: 'absolute', width: p.w, height: 12, borderRadius: 6, backgroundColor: p.c,
                opacity: burst.interpolate({ inputRange: [0, 0.08, 0.7, 1], outputRange: [0, 1, 1, 0] }),
                transform: [
                  { translateX: burst.interpolate({ inputRange: [0, 1], outputRange: [0, p.x] }) },
                  { translateY: burst.interpolate({ inputRange: [0, 0.55, 1], outputRange: [0, p.y, p.y + 90] }) },
                  { rotate: burst.interpolate({ inputRange: [0, 1], outputRange: ['0deg', p.r] }) },
                ],
              }}
            />
          ))}
        </View>
        <Rise delay={80}><Txt v="over" center>Tomada</Txt></Rise>
        <Animated.View style={{ marginTop: space.lg, transform: [{ scale: pop }] }}><Mascot mood="done" size={170} /></Animated.View>
        <Rise delay={200} style={{ alignItems: 'center', marginTop: space.lg }}>
          {streak !== undefined ? (
            <>
              <Count to={streak} />
              <Txt v="h1" center style={{ marginTop: -space.xs }}>{streak === 1 ? 'día de racha' : 'días de racha'}</Txt>
            </>
          ) : <Txt v="h1" center>Quedó registrada para {told}</Txt>}
          <Txt v="body" c={color.muted} center style={{ marginTop: space.md }}>Ya me callo hasta {nextLabel}.</Txt>
        </Rise>
      </View>
      <Rise delay={420} from={30} style={{ alignSelf: 'stretch' }}><Button testID="party-close" label="Seguir" onPress={onClose} /></Rise>
    </View>
  );
}

const CORNER = { position: 'absolute' as const, width: 34, height: 34, borderColor: '#fff' };
const c = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0B0710' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.xl, zIndex: 2 },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xl, gap: space.lg },
  frame: { width: '100%', maxWidth: 420, overflow: 'hidden' },
  gridRow: { flex: 1, flexDirection: 'row' },
  gridCell: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  ring: { width: '62%', aspectRatio: 1, borderRadius: 999, borderWidth: 2, borderColor: 'rgba(255,255,255,0.75)' },
  ringNow: { borderColor: '#FFD36B', borderWidth: 3.5 },
  ghost: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: 0.4 },
  corner: CORNER,
  tl: { top: 0, left: 0, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: radius.md },
  tr: { top: 0, right: 0, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: radius.md },
  bl: { bottom: 0, left: 0, borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: radius.md },
  br: { bottom: 0, right: 0, borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: radius.md },
  hint: { backgroundColor: 'rgba(11,7,16,0.6)', borderRadius: radius.pill, paddingVertical: 8, paddingHorizontal: 14 },
  denied: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', padding: space.xxxl, gap: space.sm },
  bottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.xxxl, paddingTop: space.lg },
  side: { width: 64, alignItems: 'center', gap: 4 },
  shutter: { width: 84, height: 84, borderRadius: 42, borderWidth: 5, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  shutterIn: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#fff' },
  ghostBtn: { width: 52, height: 52, borderRadius: 14, borderWidth: 2.5, borderColor: 'rgba(255,255,255,0.5)', overflow: 'hidden' },
  ghostThumb: { width: '100%', height: '100%' },
  review: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: color.solid, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: space.xxl, maxWidth, width: '100%', alignSelf: 'center' },
  peek: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: color.fill, borderRadius: radius.pill, paddingVertical: 10, paddingHorizontal: 14, alignSelf: 'flex-start', marginTop: space.md },
  party: { flex: 1, alignItems: 'center', padding: space.xl, paddingBottom: space.xxxl },
});
