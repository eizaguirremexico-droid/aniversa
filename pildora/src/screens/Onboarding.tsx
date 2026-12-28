import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { IntervalEditor, PackEditor, PillEditor, TimeEditor } from '../editors';
import { type Settings } from '../pack';
import { PrimaryButton, T, tap, ui } from '../ui';

const STEPS = [
  { title: '¿A qué hora tomas tu pastilla?', sub: 'Te aviso todos los días a esa hora.', Editor: TimeEditor },
  { title: '¿Cómo es tu blíster?', sub: 'Para saber qué días toca pastilla, placebo o descanso.', Editor: PackEditor },
  { title: '¿Qué pastilla te toca hoy?', sub: 'Así el blíster de la app queda igual al tuyo.', Editor: PillEditor },
  { title: 'Si no subes la foto, insisto cada…', sub: 'La única forma de apagar los avisos es tomar la foto del blíster.', Editor: IntervalEditor },
];

/** Configuración inicial: una pregunta por pantalla. */
export function Onboarding({ initial, today, onDone }: { initial: Settings; today: string; onDone: (s: Settings) => void }) {
  const [i, setI] = useState(0);
  const [d, setD] = useState(initial);
  const { title, sub, Editor } = STEPS[i];
  const last = i === STEPS.length - 1;

  return (
    <View style={{ flex: 1 }}>
      <View style={o.top}>
        <Pressable hitSlop={12} disabled={i === 0} onPress={() => { tap(); setI(i - 1); }} style={{ opacity: i === 0 ? 0 : 1 }}>
          <Ionicons name="arrow-back" size={24} color={T.ink} />
        </Pressable>
        <View style={o.bar}>
          {STEPS.map((_, k) => <View key={k} style={[o.seg, k <= i && { backgroundColor: T.ink }]} />)}
        </View>
        <View style={{ width: 24 }} />
      </View>
      <ScrollView contentContainerStyle={[ui.page, { paddingTop: 12 }]} showsVerticalScrollIndicator={false}>
        <Text style={o.title}>{title}</Text>
        <Text style={[ui.body, { marginTop: -8, marginBottom: 8 }]}>{sub}</Text>
        <Editor value={d} today={today} onChange={(patch) => setD({ ...d, ...patch })} />
      </ScrollView>
      <View style={o.footer}>
        <PrimaryButton
          label={last ? 'Activar recordatorios' : 'Continuar'}
          icon={last ? 'notifications' : undefined}
          onPress={() => (last ? onDone({ ...d, configured: true, since: today }) : setI(i + 1))}
        />
      </View>
    </View>
  );
}

const o = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 20, paddingVertical: 12, maxWidth: 560, width: '100%', alignSelf: 'center' },
  bar: { flex: 1, flexDirection: 'row', gap: 6 },
  seg: { flex: 1, height: 5, borderRadius: 3, backgroundColor: T.line },
  title: { fontSize: 30, fontWeight: '800', color: T.ink, letterSpacing: -0.8, lineHeight: 35 },
  footer: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12, maxWidth: 560, width: '100%', alignSelf: 'center' },
});
