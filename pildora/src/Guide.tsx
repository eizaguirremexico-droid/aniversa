// Tutorial para agregar la app al teléfono, al final de la configuración.
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Mascot } from './Mascot';
import { color, maxWidth, radius, space } from './theme';
import { Backdrop, Button, Press, Rise, Txt, haptic, ui, useReducedMotion, type IconName } from './ui';
import { needsInstall, canInstall, device, installNow, onInstall, phoneBrowser } from './web';

type Os = 'ios' | 'android';
const STEPS: Record<Os, { icon: IconName; title: string; sub: string }[]> = {
  ios: [
    { icon: 'share-outline', title: 'Toca Compartir', sub: 'En Safari. Si no lo ves, está dentro del botón ···' },
    { icon: 'add', title: 'Agregar a inicio', sub: 'Baja en la lista hasta encontrarlo. Deja activado “Abrir como app web”.' },
    { icon: 'phone-portrait-outline', title: 'Ábrela desde tu inicio', sub: 'Tus respuestas ya van guardadas. Ahí activas los avisos.' },
  ],
  android: [
    { icon: 'ellipsis-vertical', title: 'Abre el menú', sub: 'Los tres puntos de arriba en Chrome. En Samsung Internet son tres rayas, abajo.' },
    { icon: 'add', title: 'Agregar a pantalla principal', sub: 'También puede decir “Instalar app”.' },
    { icon: 'phone-portrait-outline', title: 'Ábrela desde tu inicio', sub: 'Lo que configuraste sigue ahí.' },
  ],
};

/** Pasos con selector de teléfono. El paso activo avanza solo; al tocar uno, se queda ahí. */
export function InstallSteps({ partner, bare }: { partner?: boolean; bare?: boolean }) {
  const [os, setOs] = useState<Os>(device === 'android' ? 'android' : 'ios');
  const [on, setOn] = useState(0);
  const [held, setHeld] = useState(false);
  const [direct, setDirect] = useState(canInstall());
  const calm = useReducedMotion();

  useEffect(() => onInstall(() => setDirect(canInstall())), []);
  useEffect(() => {
    if (held || calm) return;
    const t = setInterval(() => setOn((n) => (n + 1) % 3), 2600);
    return () => clearInterval(t);
  }, [held, calm, os]);

  return (
    <View style={{ gap: space.lg }}>
      <View style={[s.tabs, bare && { backgroundColor: color.fill }]}>
        {(['ios', 'android'] as Os[]).map((x) => (
          <Press key={x} testID={`os-${x}`} onPress={() => { haptic.tap(); setOs(x); setOn(0); setHeld(false); }} style={[s.tab, os === x && { backgroundColor: color.ink }]}>
            <Txt v="title" c={os === x ? '#fff' : color.ink}>{x === 'ios' ? 'iPhone' : 'Android'}</Txt>
          </Press>
        ))}
      </View>
      <Rise key={os} from={20} style={[s.card, bare && { padding: 0 }]}>
        {STEPS[os].map((x, k) => (
          <Step key={x.title} {...x} on={k === on} onPress={() => { setOn(k); setHeld(true); }}
            sub={k === 2 && device !== os ? 'Ahí la configuras y activas los avisos.' : partner && k === 2 ? (os === 'ios' ? 'Ahí escribes tu código, así que tenlo a la mano.' : 'Tu conexión sigue ahí.') : x.sub} />
        ))}
        {os === 'android' && direct && <Button testID="install-now" label="Instalar ahora" onPress={installNow} />}
      </Rise>
      {!phoneBrowser && <Txt v="small" c={color.muted} center>Estás en una computadora. Abre esta misma página en tu teléfono para agregarla.</Txt>}
    </View>
  );
}

function Step({ icon, title, sub, on, onPress }: { icon: IconName; title: string; sub: string; on: boolean; onPress: () => void }) {
  const v = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: on ? 1 : 0, duration: 420, easing: Easing.bezier(0.22, 1, 0.36, 1), useNativeDriver: false }).start();
  }, [on, v]);
  return (
    <Press onPress={onPress} style={{ flexDirection: 'row', gap: space.lg, alignItems: 'center' }}>
      <Animated.View style={[s.dot, { backgroundColor: v.interpolate({ inputRange: [0, 1], outputRange: [color.paper, color.ink] }), transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1] }) }] }]}>
        <Ionicons name={icon} size={22} color={on ? '#fff' : color.ink} />
      </Animated.View>
      <View style={{ flex: 1 }}>
        <Txt v="title">{title}</Txt>
        <Txt v="small" c={color.muted}>{sub}</Txt>
      </View>
    </Press>
  );
}

/** Recordatorio fijo para quien se saltó el tutorial. Desaparece al instalarla. */
export function InstallCard({ onPress }: { onPress: () => void }) {
  const [show, setShow] = useState(needsInstall());
  useEffect(() => onInstall(() => setShow(needsInstall())), []);
  if (!show) return null;
  return (
    <Press testID="install-card" onPress={onPress} style={s.note}>
      <Ionicons name="phone-portrait-outline" size={22} color={color.ink} />
      <View style={{ flex: 1 }}>
        <Txt v="title">Agrégame a tu teléfono</Txt>
        <Txt v="small" c={color.muted}>Mira cómo tenerme como app en tu inicio.</Txt>
      </View>
      <Ionicons name="arrow-forward" size={20} color={color.ink} />
    </Press>
  );
}

/** Pantalla completa, para cuando la configuración ya terminó. */
export function Guide({ partner, onClose }: { partner?: boolean; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1 }}>
      <Backdrop />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[ui.page, { flexGrow: 1, justifyContent: 'center', gap: space.xl, paddingTop: insets.top + space.xxl, paddingBottom: space.xl }]}>
        <Rise from={30} style={{ alignItems: 'flex-start' }}><Mascot mood="done" size={96} /></Rise>
        <Rise delay={80}>
          <Txt v="h1">Ponme en tu inicio</Txt>
          <Txt v="body" c={color.muted} style={{ marginTop: space.xs }}>Ya está todo listo. Así me abres como cualquier app.</Txt>
        </Rise>
        <Rise delay={160} from={30}><InstallSteps partner={partner} /></Rise>
      </ScrollView>
      <View style={[s.foot, { paddingBottom: insets.bottom + space.md }]}><Button testID="guide-close" tone="ghost" label="Seguir aquí" onPress={onClose} /></View>
    </View>
  );
}

const s = StyleSheet.create({
  note: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: color.card, borderRadius: radius.lg, padding: space.lg },
  tabs: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: radius.pill, backgroundColor: color.card },
  tab: { flex: 1, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: color.card, borderRadius: radius.lg, padding: space.xl, gap: space.xl },
  dot: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  foot: { paddingHorizontal: space.xl, paddingTop: space.sm, maxWidth, width: '100%', alignSelf: 'center' },
});
