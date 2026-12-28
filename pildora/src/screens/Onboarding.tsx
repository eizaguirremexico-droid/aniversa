import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, ScrollView, StyleSheet, View } from 'react-native';
import { Mascot } from '../Mascot';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IntervalEditor, PackEditor, PillEditor, TimeEditor } from '../editors';
import { type Settings } from '../pack';
import { type Link, pairEnabled } from '../pair';
import { PairPanel, Quiet } from '../PairPanel';
import { color, maxWidth, mood, radius, space } from '../theme';
import { Backdrop, Button, IconBtn, Rise, Txt, ui } from '../ui';
import { InstallSteps } from '../Guide';
import { askNotify, carried, carry, iosBrowser, webApp } from '../web';
import { Join } from './Partner';

const STEPS = [
  { title: '¿A qué hora tomas tu pastilla?', sub: 'Te aviso todos los días a esa hora.', Editor: TimeEditor },
  { title: '¿Cómo es tu blíster?', sub: 'Para saber qué días toca pastilla, placebo o descanso.', Editor: PackEditor },
  { title: '¿Qué pastilla te toca hoy?', sub: 'Así el blíster de la app queda igual al tuyo.', Editor: PillEditor },
  { title: 'Si no hay foto, insisto cada…', sub: 'La única forma de apagar los avisos es la foto del blíster.', Editor: IntervalEditor },
  // En Safari el último paso es agregarla a inicio; la invitación se hace ya dentro de la app.
  ...(iosBrowser ? [{ title: 'Ponme en tu inicio', sub: 'Solo desde ahí puedo avisarte de tu pastilla.', Editor: null }] : pairEnabled ? [{ title: '¿Quieres que tu pareja te acompañe?', sub: 'Es opcional. También puedes invitarla después, en Ajustes.', Editor: null }] : []),
];

/** Bienvenida + una pregunta por pantalla. */
export function Onboarding({ initial, today, link, onLink, onDone }: { initial: Settings; today: string; link: Link | null; onLink: (l: Link | null) => Promise<void>; onDone: (s: Settings) => void }) {
  const insets = useSafeAreaInsets();
  const answers = carried && carried !== 'pareja' ? carried : null;
  const [i, setI] = useState(answers ? STEPS.length - 1 : -1);
  const [d, setD] = useState({ ...initial, ...answers });
  const invited = link?.role === 'owner' && !!link.code;
  const [joining, setJoining] = useState(carried === 'pareja');

  if (joining && iosBrowser) {
    return (
      <View style={{ flex: 1, paddingTop: insets.top }}>
        <Backdrop />
        <View style={o.top}><IconBtn name="arrow-back" size={40} onPress={() => setJoining(false)} /></View>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[ui.page, { paddingTop: space.md, paddingBottom: space.xxl }]}>
          <Rise from={22}>
            <Txt v="h1">Primero, ponme en tu inicio</Txt>
            <Txt v="body" c={color.muted} style={{ marginTop: space.xs }}>Solo desde ahí puedo avisarte de la pastilla de tu pareja.</Txt>
          </Rise>
          <Rise delay={90} from={30}><InstallSteps partner /></Rise>
        </ScrollView>
      </View>
    );
  }
  if (joining) return <Join onBack={() => setJoining(false)} onLink={onLink} />;

  if (i < 0) {
    return (
      <View style={[o.welcome, { paddingTop: insets.top + space.xxl, paddingBottom: insets.bottom + space.lg }]}>
        <Backdrop />
        <View style={[o.inner, { flex: 1, justifyContent: 'center', alignItems: 'center' }]}>
          <Rise style={{ alignSelf: 'stretch' }}>
            <Txt v="h1" center>¡Hola! Soy Pili.</Txt>
            <Txt v="body" c={color.muted} center style={{ marginTop: space.xs }}>
              Te aviso a la hora de tu pastilla. Si no me haces caso, insisto. Y solo me callo cuando veo la foto de tu blíster.
            </Txt>
          </Rise>
          <Rise delay={140} from={40} style={{ marginTop: space.xl }}><Mascot mood="done" size={190} /></Rise>
        </View>
        <Rise delay={280} from={30} style={o.inner}>
          <Button label="Empezar" onPress={() => setI(0)} />
          <Txt v="small" c={color.muted} center style={{ marginTop: space.md }}>Son cuatro preguntas. Tus fotos no salen del teléfono.</Txt>
          {pairEnabled && <Quiet testID="have-code" label="Tengo un código" onPress={() => (iosBrowser ? carry('pareja') : setJoining(true))} />}
        </Rise>
      </View>
    );
  }

  const { title, sub, Editor } = STEPS[i];
  const last = i === STEPS.length - 1;
  return (
    <View style={{ flex: 1, paddingTop: insets.top }}>
      <Backdrop />
      <View style={o.top}>
        <IconBtn name="arrow-back" size={40} onPress={() => setI(i - 1)} />
        <View style={o.bar}>
          {STEPS.map((_, k) => <Seg key={k} on={k <= i} />)}
        </View>
        <Txt v="chip" c={color.muted}>{i + 1}/{STEPS.length}</Txt>
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets contentContainerStyle={[ui.page, { paddingTop: space.md, paddingBottom: space.xxl }]} showsVerticalScrollIndicator={false}>
        <Rise key={`t${i}`} from={22} style={{ gap: space.md }}>
          <Txt v="h1">{title}</Txt>
          <Txt v="body" c={color.muted} style={{ marginTop: -space.sm, marginBottom: space.xs }}>{sub}</Txt>
        </Rise>
        <Rise key={`e${i}`} delay={90} from={30} style={{ gap: space.md }}>
          {Editor ? <Editor value={d} today={today} onChange={(patch) => setD({ ...d, ...patch })} /> : iosBrowser ? <InstallSteps /> : <PairPanel settings={d} link={link} onLink={onLink} />}
        </Rise>
      </ScrollView>
      {!(last && iosBrowser) && <View style={[o.footer, { paddingBottom: insets.bottom + space.md }]}>
        <Button
          label={!last ? 'Continuar' : !Editor && !invited ? 'Seguir sin invitar' : 'Activar recordatorios'}
          tone={!Editor && !invited ? 'ghost' : 'ink'}
          onPress={async () => {
            if (iosBrowser && i === STEPS.length - 2) return carry(d);
            if (!last) return setI(i + 1);
            if (webApp) await askNotify();
            onDone({ ...d, configured: true, since: today });
          }}
        />
      </View>}
    </View>
  );
}

/** Un tramo de la barra de avance: se llena de izquierda a derecha. */
function Seg({ on }: { on: boolean }) {
  const v = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: on ? 1 : 0, duration: 380, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [on, v]);
  return (
    <View style={[o.seg, { overflow: 'hidden' }]}>
      <Animated.View style={{ height: 4, backgroundColor: color.primary, width: v.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} />
    </View>
  );
}

const o = StyleSheet.create({
  welcome: { flex: 1, justifyContent: 'space-between' },
  inner: { paddingHorizontal: space.xl, maxWidth, width: '100%', alignSelf: 'center' },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.xl, paddingVertical: space.sm, maxWidth, width: '100%', alignSelf: 'center' },
  bar: { flex: 1, flexDirection: 'row', gap: 6 },
  seg: { flex: 1, height: 4, borderRadius: radius.pill, backgroundColor: color.line },
  footer: { paddingHorizontal: space.xl, paddingTop: space.sm, maxWidth, width: '100%', alignSelf: 'center' },
});
