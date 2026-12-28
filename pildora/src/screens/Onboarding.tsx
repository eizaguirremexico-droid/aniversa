import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Mascot, Say } from '../Mascot';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IntervalEditor, PackEditor, PillEditor, TimeEditor } from '../editors';
import { type Settings } from '../pack';
import { color, maxWidth, mood, radius, space } from '../theme';
import { Button, IconBtn, Txt, ui } from '../ui';

const STEPS = [
  { title: '¿A qué hora tomas tu pastilla?', sub: 'Te aviso todos los días a esa hora.', Editor: TimeEditor },
  { title: '¿Cómo es tu blíster?', sub: 'Para saber qué días toca pastilla, placebo o descanso.', Editor: PackEditor },
  { title: '¿Qué pastilla te toca hoy?', sub: 'Así el blíster de la app queda igual al tuyo.', Editor: PillEditor },
  { title: 'Si no hay foto, insisto cada…', sub: 'La única forma de apagar los avisos es la foto del blíster.', Editor: IntervalEditor },
];

/** Bienvenida + una pregunta por pantalla. */
export function Onboarding({ initial, today, onDone }: { initial: Settings; today: string; onDone: (s: Settings) => void }) {
  const insets = useSafeAreaInsets();
  const [i, setI] = useState(-1);
  const [d, setD] = useState(initial);

  if (i < 0) {
    return (
      <View style={[o.welcome, { paddingTop: insets.top + space.xxl, paddingBottom: insets.bottom + space.lg }]}>
        <View style={[o.inner, { flex: 1, justifyContent: 'center', alignItems: 'center' }]}>
          <Say tail="bottom" style={{ alignSelf: 'stretch' }}>
            <Txt v="h1" center>¡Hola! Soy Pili.</Txt>
            <Txt v="body" c={color.muted} center style={{ marginTop: space.xs }}>
              Te aviso a la hora de tu pastilla. Si no me haces caso, insisto. Y solo me callo cuando veo la foto de tu blíster.
            </Txt>
          </Say>
          <View style={{ marginTop: space.xl }}><Mascot mood="done" size={190} /></View>
        </View>
        <View style={o.inner}>
          <Button label="Empezar" tone="dark" onPress={() => setI(0)} />
          <Txt v="small" c={color.ink} center style={{ marginTop: space.md }}>Son cuatro preguntas. Tus fotos no salen del teléfono.</Txt>
        </View>
      </View>
    );
  }

  const { title, sub, Editor } = STEPS[i];
  const last = i === STEPS.length - 1;
  return (
    <View style={{ flex: 1, backgroundColor: color.paper, paddingTop: insets.top }}>
      <View style={o.top}>
        <IconBtn name="arrow-back" size={40} onPress={() => setI(i - 1)} />
        <View style={o.bar}>
          {STEPS.map((_, k) => <View key={k} style={[o.seg, k <= i && { backgroundColor: color.primary }]} />)}
        </View>
        <Txt v="chip" c={color.muted}>{i + 1}/{STEPS.length}</Txt>
      </View>
      <ScrollView contentContainerStyle={[ui.page, { paddingTop: space.md, paddingBottom: space.xxl }]} showsVerticalScrollIndicator={false}>
        <Txt v="h1">{title}</Txt>
        <Txt v="body" c={color.muted} style={{ marginTop: -space.sm, marginBottom: space.xs }}>{sub}</Txt>
        <Editor value={d} today={today} onChange={(patch) => setD({ ...d, ...patch })} />
      </ScrollView>
      <View style={[o.footer, { paddingBottom: insets.bottom + space.md }]}>
        <Button
          label={last ? 'Activar recordatorios' : 'Continuar'}
                    onPress={() => (last ? onDone({ ...d, configured: true, since: today }) : setI(i + 1))}
        />
      </View>
    </View>
  );
}

const o = StyleSheet.create({
  welcome: { flex: 1, backgroundColor: mood.wait.bg, justifyContent: 'space-between' },
  inner: { paddingHorizontal: space.xl, maxWidth, width: '100%', alignSelf: 'center' },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.xl, paddingVertical: space.sm, maxWidth, width: '100%', alignSelf: 'center' },
  bar: { flex: 1, flexDirection: 'row', gap: 6 },
  seg: { flex: 1, height: 10, borderRadius: radius.pill, backgroundColor: color.line },
  footer: { paddingHorizontal: space.xl, paddingTop: space.sm, maxWidth, width: '100%', alignSelf: 'center' },
});
