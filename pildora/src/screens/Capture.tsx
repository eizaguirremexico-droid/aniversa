// Flujo de registro: cámara guiada → revisar → celebrar.
import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Linking, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Mascot } from '../Mascot';
import { color, maxWidth, mood, radius, space } from '../theme';
import { Backdrop, Button, Chip, Count, IconBtn, Press, Rise, Txt, haptic, nativeDriver, ui } from '../ui';

type P = {
  visible: boolean;
  title: string;
  /** Foto de ayer, para alinear y comparar. */
  ghostUri?: string;
  streakAfter: number;
  nextLabel: string;
  onClose: () => void;
  /** Guarda la foto. Se llama antes de mostrar la celebración. */
  onSave: (uri: string) => Promise<void>;
};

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

  useEffect(() => {
    if (!p.visible) return;
    setShot(null); setDone(false); setTorch(false); setPeek(false); setReady(false);
    if (perm && !perm.granted && perm.canAskAgain) ask();
  }, [p.visible, perm?.granted]); // eslint-disable-line react-hooks/exhaustive-deps

  const snap = async () => {
    if (!ready) return;
    haptic.thud();
    const pic = await cam.current?.takePictureAsync({ quality: 0.6 });
    if (pic?.uri) setShot(pic.uri);
  };
  // Solo en web (pruebas): elegir un archivo en vez de usar la cámara.
  const pick = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6 });
    if (!r.canceled) setShot(r.assets[0].uri);
  };
  const confirm = async () => {
    if (!shot) return;
    await p.onSave(shot);
    haptic.win();
    setDone(true);
  };

  return (
    <Modal visible={p.visible} animationType="slide" onRequestClose={p.onClose} statusBarTranslucent>
      {done ? (
        <Celebrate streak={p.streakAfter} nextLabel={p.nextLabel} onClose={p.onClose} />
      ) : (
        <View style={c.root}>
          {shot ? (
            <Image source={{ uri: peek && p.ghostUri ? p.ghostUri : shot }} style={StyleSheet.absoluteFill} resizeMode="cover" />
          ) : perm?.granted ? (
            <CameraView ref={cam} style={StyleSheet.absoluteFill} facing="back" enableTorch={torch} onCameraReady={() => setReady(true)} />
          ) : null}

          <View style={[c.top, { paddingTop: insets.top + space.sm }]}>
            <IconBtn name="close" onPress={p.onClose} bg="rgba(255,255,255,0.16)" fg="#fff" />
            <Txt v="title" c="#fff">{shot ? (peek ? 'Foto de ayer' : 'Revisa la foto') : p.title}</Txt>
            {shot ? <View style={{ width: 44 }} /> : <IconBtn name={torch ? 'flash' : 'flash-off'} onPress={() => setTorch(!torch)} bg={torch ? '#fff' : 'rgba(255,255,255,0.16)'} fg={torch ? color.ink : '#fff'} />}
          </View>

          {!shot && (
            <View style={c.stage} pointerEvents="none">
              <View style={c.frame}>
                {ghost && p.ghostUri && <Image source={{ uri: p.ghostUri }} style={c.ghost} resizeMode="cover" />}
                {(['tl', 'tr', 'bl', 'br'] as const).map((k) => <View key={k} style={[c.corner, c[k]]} />)}
              </View>
              <View style={c.hint}>
                <Txt v="chip" c="#fff">{ghost ? 'Alinea con la foto de ayer: debe faltar una más' : 'Encuadra el blíster completo, con el hueco de hoy'}</Txt>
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
              <Txt v="h1">¿Se ve el hueco de hoy?</Txt>
              <Txt v="body" c={color.muted} style={{ marginTop: space.xs }}>Esta foto es tu comprobante. Al registrarla se apagan los avisos.</Txt>
              {p.ghostUri && (
                <Pressable onPressIn={() => setPeek(true)} onPressOut={() => setPeek(false)} style={c.peek}>
                  <Ionicons name="eye" size={16} color={color.ink} />
                  <Txt v="chip">Mantén presionado para comparar con ayer</Txt>
                </Pressable>
              )}
              <View style={[ui.row, { gap: space.sm, marginTop: space.lg }]}>
                <Button label="Repetir" tone="ghost" onPress={() => setShot(null)} style={{ flex: 1, alignSelf: 'auto' }} />
                <Button testID="confirm" label="Registrar" icon="checkmark" onPress={confirm} style={{ flex: 1.4, alignSelf: 'auto' }} />
              </View>
            </View>
          ) : (
            <View style={[c.bottom, { paddingBottom: insets.bottom + space.xl }]}>
              <View style={c.side}>
                {p.ghostUri ? (
                  <Press onPress={() => setGhost(!ghost)} style={[c.ghostBtn, ghost && { borderColor: mood.done.bg }]}>
                    <Image source={{ uri: p.ghostUri }} style={c.ghostThumb} />
                  </Press>
                ) : Platform.OS === 'web' ? <IconBtn testID="pick" name="images" onPress={pick} bg="rgba(255,255,255,0.16)" fg="#fff" size={52} /> : null}
                {p.ghostUri && <Txt v="small" c="rgba(255,255,255,0.75)" style={{ fontSize: 11 }}>{ghost ? 'Ayer: sí' : 'Ver ayer'}</Txt>}
              </View>
              <Press testID="shutter" onPress={snap} quiet style={c.shutter}><View style={c.shutterIn} /></Press>
              <View style={c.side}>
                {p.ghostUri && Platform.OS === 'web' ? <IconBtn testID="pick" name="images" onPress={pick} bg="rgba(255,255,255,0.16)" fg="#fff" size={52} /> : null}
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

function Celebrate({ streak, nextLabel, onClose }: { streak: number; nextLabel: string; onClose: () => void }) {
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
          <Count to={streak} />
          <Txt v="h1" center style={{ marginTop: -space.xs }}>{streak === 1 ? 'día de racha' : 'días de racha'}</Txt>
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
  frame: { width: '100%', maxWidth: 420, aspectRatio: 1.7, borderRadius: radius.md, overflow: 'hidden' },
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
  review: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: color.paper, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: space.xxl, maxWidth, width: '100%', alignSelf: 'center' },
  peek: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: color.fill, borderRadius: radius.pill, paddingVertical: 10, paddingHorizontal: 14, alignSelf: 'flex-start', marginTop: space.md },
  party: { flex: 1, alignItems: 'center', padding: space.xl, paddingBottom: space.xxxl },
});
