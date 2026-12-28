import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IntervalEditor, PackEditor, PillEditor, TimeEditor } from '../editors';
import { testNotification } from '../notify';
import { PACKS, type Settings, cycleDay, fmtTime } from '../pack';
import { color, mood, space } from '../theme';
import { Bubble, Card, Press, Sheet, Txt, ui, type IconName } from '../ui';

type Key = 'time' | 'interval' | 'pack' | 'pill';
const TITLES: Record<Key, string> = { time: 'Hora de la pastilla', interval: 'Insistir cada…', pack: 'Tipo de blíster', pill: 'Pastilla de hoy' };

export function SettingsScreen({ settings: s, today, notifOk, onSave }: { settings: Settings; today: string; notifOk: boolean; onSave: (s: Settings) => void }) {
  const top = useSafeAreaInsets().top;
  const [open, setOpen] = useState<Key | null>(null);
  const [sent, setSent] = useState(false);
  const ed = { value: s, today, onChange: (patch: Partial<Settings>) => onSave({ ...s, ...patch }) };

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[ui.page, { paddingTop: top + space.lg, paddingBottom: 120 }]} style={{ backgroundColor: color.paper }}>
      <Txt v="h1">Ajustes</Txt>

      {/* Resumen: lo que la app va a hacer, en una frase. */}
      <Card bg={color.ink}>
        <Txt v="label" c={color.faint}>Tu recordatorio</Txt>
        <Txt v="h2" c={color.paper} style={{ marginTop: space.sm }}>
          Todos los días a las <Txt v="h2" c={mood.wait.bg}>{fmtTime(s.hour, s.minute)}</Txt>, y cada <Txt v="h2" c={mood.due.bg}>{s.intervalMin} min</Txt> hasta ver la foto.
        </Txt>
      </Card>

      <Group title="Recordatorio">
        <Row icon="alarm" tint={mood.wait} label="Hora" value={fmtTime(s.hour, s.minute)} onPress={() => setOpen('time')} />
        <Row icon="repeat" tint={mood.due} label="Insistir cada" value={`${s.intervalMin} min`} onPress={() => setOpen('interval')} sep />
      </Group>

      <Group title="Blíster">
        <Row icon="grid" tint={mood.rest} label="Tipo" value={PACKS[s.pack].short} onPress={() => setOpen('pack')} />
        <Row icon="ellipse" tint={mood.done} label="Pastilla de hoy" value={`nº ${cycleDay(s, today) + 1}`} onPress={() => setOpen('pill')} sep />
      </Group>

      <Group title="Avisos">
        <Row icon={notifOk ? 'notifications' : 'notifications-off'} tint={notifOk ? mood.done : mood.due} label="Permiso" value={notifOk ? 'Activado' : 'Apagado'} onPress={() => Linking.openSettings()} />
        <Row icon="paper-plane" tint={mood.wait} label="Enviar uno de prueba" value={sent ? 'Llega en 5 s' : ''} sep onPress={() => { testNotification(); setSent(true); setTimeout(() => setSent(false), 6000); }} />
      </Group>

      <Txt v="small" c={color.faint} center style={{ paddingHorizontal: space.lg }}>
        Esta app solo es un recordatorio y no sustituye la orientación médica. Si olvidas una pastilla, sigue el instructivo de tu anticonceptivo o consulta a tu médico.
      </Txt>

      <Sheet visible={!!open} title={open ? TITLES[open] : ''} onClose={() => setOpen(null)}>
        {open === 'time' && <TimeEditor {...ed} />}
        {open === 'interval' && <IntervalEditor {...ed} />}
        {open === 'pack' && <PackEditor {...ed} />}
        {open === 'pill' && <PillEditor {...ed} />}
      </Sheet>
    </ScrollView>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: space.sm }}>
      <Txt v="label" c={color.muted} style={{ marginLeft: space.sm }}>{title}</Txt>
      <Card style={{ paddingVertical: space.xs, paddingHorizontal: space.lg }}>{children}</Card>
    </View>
  );
}

function Row({ icon, tint, label, value, sep, onPress }: { icon: IconName; tint: { soft: string; deep: string }; label: string; value: string; sep?: boolean; onPress: () => void }) {
  return (
    <Press onPress={onPress} style={[z.row, sep && z.sep]}>
      <Bubble name={icon} bg={tint.soft} fg={tint.deep} size={38} />
      <Txt v="title" style={{ flex: 1 }}>{label}</Txt>
      {!!value && <Txt v="chip" c={color.muted}>{value}</Txt>}
      <Ionicons name="chevron-forward" size={18} color={color.faint} />
    </Press>
  );
}

const z = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  sep: { borderTopWidth: 1, borderTopColor: color.line },
});
