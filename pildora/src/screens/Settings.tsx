import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { IntervalEditor, PackEditor, PillEditor, TimeEditor } from '../editors';
import { testNotification } from '../notify';
import { PACKS, type Settings, cycleDay, fmtTime } from '../pack';
import { Card, IconBubble, Sheet, T, tap, ui, type IconName } from '../ui';

type Key = 'time' | 'interval' | 'pack' | 'pill';
const TITLES: Record<Key, string> = { time: 'Hora de la pastilla', interval: 'Insistir cada…', pack: 'Tipo de blíster', pill: 'Pastilla de hoy' };

export function SettingsScreen({ settings: s, today, notifOk, onSave }: { settings: Settings; today: string; notifOk: boolean; onSave: (s: Settings) => void }) {
  const [open, setOpen] = useState<Key | null>(null);
  const [sent, setSent] = useState(false);
  const change = (patch: Partial<Settings>) => onSave({ ...s, ...patch });
  const ed = { value: s, today, onChange: change };

  return (
    <ScrollView contentContainerStyle={ui.page} showsVerticalScrollIndicator={false}>
      <Text style={ui.h1}>Ajustes</Text>

      <Text style={z.group}>Recordatorio</Text>
      <Card style={z.list}>
        <Row icon="alarm-outline" label="Hora" value={fmtTime(s.hour, s.minute)} onPress={() => setOpen('time')} />
        <Row icon="repeat-outline" label="Insistir cada" value={`${s.intervalMin} min`} onPress={() => setOpen('interval')} sep />
      </Card>

      <Text style={z.group}>Blíster</Text>
      <Card style={z.list}>
        <Row icon="grid-outline" label="Tipo" value={PACKS[s.pack].short} onPress={() => setOpen('pack')} />
        <Row icon="ellipse-outline" label="Pastilla de hoy" value={`nº ${cycleDay(s, today) + 1}`} onPress={() => setOpen('pill')} sep />
      </Card>

      <Text style={z.group}>Notificaciones</Text>
      <Card style={z.list}>
        <Row icon={notifOk ? 'notifications-outline' : 'notifications-off-outline'} label="Permiso" value={notifOk ? 'Activado' : 'Desactivado'} tone={notifOk ? T.ok : T.warn} onPress={() => Linking.openSettings()} />
        <Row icon="paper-plane-outline" label="Enviar una de prueba" value={sent ? 'Llega en 5 s' : ''} sep onPress={() => { testNotification(); setSent(true); setTimeout(() => setSent(false), 6000); }} />
      </Card>

      <Text style={z.disclaimer}>
        Esta app solo es un recordatorio y no sustituye la orientación médica. Si olvidas una pastilla, sigue el instructivo de tu anticonceptivo o consulta a tu médico.
      </Text>

      <Sheet visible={!!open} title={open ? TITLES[open] : ''} onClose={() => setOpen(null)}>
        {open === 'time' && <TimeEditor {...ed} />}
        {open === 'interval' && <IntervalEditor {...ed} />}
        {open === 'pack' && <PackEditor {...ed} />}
        {open === 'pill' && <PillEditor {...ed} />}
      </Sheet>
    </ScrollView>
  );
}

function Row({ icon, label, value, tone, sep, onPress }: { icon: IconName; label: string; value: string; tone?: string; sep?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={() => { tap(); onPress(); }} style={({ pressed }) => [z.row, sep && z.sep, pressed && { opacity: 0.6 }]}>
      <IconBubble name={icon} size={36} />
      <Text style={z.label}>{label}</Text>
      {!!value && <Text style={[z.value, tone ? { color: tone } : null]}>{value}</Text>}
      <Ionicons name="chevron-forward" size={18} color={T.faint} />
    </Pressable>
  );
}

const z = StyleSheet.create({
  group: { fontSize: 13, fontWeight: '700', color: T.sub, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: -8, marginTop: 6, marginLeft: 6 },
  list: { paddingVertical: 4, paddingHorizontal: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  sep: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: T.line },
  label: { flex: 1, fontSize: 16, fontWeight: '600', color: T.ink },
  value: { fontSize: 15, fontWeight: '600', color: T.sub },
  disclaimer: { color: T.faint, fontSize: 12, lineHeight: 17, textAlign: 'center', marginTop: 8, paddingHorizontal: 12 },
});
