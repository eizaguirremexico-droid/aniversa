import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Blister } from '../Blister';
import { IntervalEditor, PackEditor, PillEditor, TimeEditor } from '../editors';
import { type Settings, addDays } from '../pack';
import { color, maxWidth, mood, radius, space } from '../theme';
import { Bubble, Button, IconBtn, Txt, ui, type IconName } from '../ui';

const STEPS = [
  { title: '¿A qué hora tomas tu pastilla?', sub: 'Te aviso todos los días a esa hora.', Editor: TimeEditor },
  { title: '¿Cómo es tu blíster?', sub: 'Para saber qué días toca pastilla, placebo o descanso.', Editor: PackEditor },
  { title: '¿Qué pastilla te toca hoy?', sub: 'Así el blíster de la app queda igual al tuyo.', Editor: PillEditor },
  { title: 'Si no hay foto, insisto cada…', sub: 'La única forma de apagar los avisos es la foto del blíster.', Editor: IntervalEditor },
];

const PROMISES: { icon: IconName; text: string }[] = [
  { icon: 'notifications', text: 'Te aviso a tu hora, todos los días.' },
  { icon: 'repeat', text: 'Si no haces caso, insisto cada pocos minutos.' },
  { icon: 'camera', text: 'Solo me callo cuando veo la foto del blíster.' },
];

/** Bienvenida + una pregunta por pantalla. */
export function Onboarding({ initial, today, onDone }: { initial: Settings; today: string; onDone: (s: Settings) => void }) {
  const insets = useSafeAreaInsets();
  const [i, setI] = useState(-1);
  const [d, setD] = useState(initial);

  if (i < 0) {
    // Muestra un blíster a medio usar para que se entienda la idea de un vistazo.
    const demo = { ...d, pack: '21+7' as const, packStart: addDays(today, -9), since: today };
    return (
      <View style={[o.welcome, { paddingTop: insets.top + space.xxl, paddingBottom: insets.bottom + space.lg }]}>
        <View style={o.inner}>
          <Txt v="label" style={{ opacity: 0.7 }}>Píldora al día</Txt>
          <Txt v="display" style={{ marginTop: space.sm }}>El recordatorio que no se deja ignorar.</Txt>
          <View style={o.demo}><Blister settings={demo} records={{}} today={today} /></View>
          <View style={{ gap: space.md, marginTop: space.xl }}>
            {PROMISES.map((p) => (
              <View key={p.icon} style={[ui.row, { gap: space.md }]}>
                <Bubble name={p.icon} bg={color.ink} fg={mood.wait.bg} size={36} />
                <Txt v="title" style={{ flex: 1 }}>{p.text}</Txt>
              </View>
            ))}
          </View>
        </View>
        <View style={o.inner}><Button label="Empezar" icon="arrow-forward" onPress={() => setI(0)} /></View>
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
          {STEPS.map((_, k) => <View key={k} style={[o.seg, k <= i && { backgroundColor: color.ink }]} />)}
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
          icon={last ? 'notifications' : undefined}
          onPress={() => (last ? onDone({ ...d, configured: true, since: today }) : setI(i + 1))}
        />
      </View>
    </View>
  );
}

const o = StyleSheet.create({
  welcome: { flex: 1, backgroundColor: mood.wait.bg, justifyContent: 'space-between' },
  inner: { paddingHorizontal: space.xl, maxWidth, width: '100%', alignSelf: 'center' },
  demo: { marginTop: space.xxl, transform: [{ rotate: '-3deg' }] },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.xl, paddingVertical: space.sm, maxWidth, width: '100%', alignSelf: 'center' },
  bar: { flex: 1, flexDirection: 'row', gap: 6 },
  seg: { flex: 1, height: 6, borderRadius: radius.pill, backgroundColor: color.line },
  footer: { paddingHorizontal: space.xl, paddingTop: space.sm, maxWidth, width: '100%', alignSelf: 'center' },
});
