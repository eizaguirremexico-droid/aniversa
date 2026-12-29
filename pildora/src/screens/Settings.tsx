import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IntervalEditor, PackEditor, PillEditor, TimeEditor } from '../editors';
import { PACKS, type Settings, cycleDay, fmtTime } from '../pack';
import { type Link, pairEnabled } from '../pair';
import { InstallSteps } from '../Guide';
import { PairPanel, useTest } from '../PairPanel';
import { type Receipt, receipts } from '../pair';
import { soundSteps, version, webApp } from '../web';
import { color, space } from '../theme';
import { Press, Sheet, Txt, ui } from '../ui';

type Key = 'time' | 'interval' | 'pack' | 'pill' | 'pair' | 'add' | 'help';
const TITLES: Record<Key, string> = { time: 'Hora de la pastilla', interval: 'Insistir cada…', pack: 'Tipo de blíster', pill: 'Pastilla de hoy', pair: 'Tu pareja', add: 'Agregar a tu teléfono', help: 'Que sí te lleguen' };

export function SettingsScreen({ settings: s, today, notifOk, onNotif, onTest, onSave, link, onLink, onJoin }: { onJoin: () => void; link: Link | null; onLink: (l: Link | null) => Promise<void>; settings: Settings; today: string; notifOk: boolean; onNotif: () => void; onTest: () => Promise<string>; onSave: (s: Settings) => void }) {
  const top = useSafeAreaInsets().top;
  const [open, setOpen] = useState<Key | null>(null);
  const [sent, tryPush] = useTest(onTest);
  const [last, setLast] = useState<Receipt>(null);
  useEffect(() => {
    if (!webApp || !link || sent.startsWith('Enviando')) return;
    let on = true;
    receipts(link).then((r) => { if (on) setLast(r.me); }).catch(() => {});
    return () => { on = false; };
  }, [link, sent]);
  const at = last && new Date(last.seen ?? last.at);
  const ed = { value: s, today, onChange: (patch: Partial<Settings>) => onSave({ ...s, ...patch }) };

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[ui.page, { paddingTop: top + space.lg, paddingBottom: space.xxl }]}>
      <Txt v="h1">Ajustes</Txt>

      <Txt v="body" c={color.muted} style={{ marginTop: -space.sm }}>
        Aviso todos los días a las {fmtTime(s.hour, s.minute)} y cada {s.intervalMin} min hasta que subas la foto.
      </Txt>

      <Group title="Recordatorio">
        <Row label="Hora" value={fmtTime(s.hour, s.minute)} onPress={() => setOpen('time')} />
        <Row label="Insistir cada" value={`${s.intervalMin} min`} onPress={() => setOpen('interval')} sep />
      </Group>

      <Group title="Blíster">
        <Row label="Tipo" value={PACKS[s.pack].short} onPress={() => setOpen('pack')} />
        <Row label="Pastilla de hoy" value={`nº ${cycleDay(s, today) + 1}`} onPress={() => setOpen('pill')} sep />
      </Group>

      {pairEnabled && (
        <Group title="Pareja">
          <Row label="Acompañamiento" value={link?.role !== 'owner' || !link.code ? 'Invitar' : (link.partner ?? 'Esperando')} onPress={() => setOpen('pair')} />
          <Row testID="be-partner" label="Tengo un código" value="Acompañar" sep onPress={onJoin} />
        </Group>
      )}

      <Group title="Avisos">
        <Row label="Permiso" value={notifOk ? 'Activado' : 'Apagado'} onPress={onNotif} />
        <Row label="Probar avisos" value={sent} sep onPress={tryPush} />
        {last && at && <Row testID="last-notice" label="Último aviso" value={`${last.failed ? 'Falló' : last.seen ? 'Llegó' : 'Sin confirmar'} · ${fmtTime(at.getHours(), at.getMinutes())}`} sep onPress={() => setOpen('help')} />}
        {webApp && <Row testID="help" label="¿No te suenan?" value="Qué revisar" sep onPress={() => setOpen('help')} />}
      </Group>

      {webApp && (
        <Group title="App">
          <Row label="Agregar a tu teléfono" value="Ver cómo" onPress={() => setOpen('add')} />
        </Group>
      )}

      <Txt v="small" c={color.muted} center style={{ paddingHorizontal: space.lg }}>
        Esta app solo es un recordatorio y no sustituye la orientación médica. Si olvidas una pastilla, sigue el instructivo de tu anticonceptivo o consulta a tu médico.
      </Txt>
      {!!version && <Txt v="small" c={color.muted} center>Versión {version}</Txt>}

      <Sheet visible={!!open} title={open ? TITLES[open] : ''} onClose={() => setOpen(null)} action={open === 'pair' || open === 'add' || open === 'help' ? 'Cerrar' : 'Listo'}>
        {open === 'time' && <TimeEditor {...ed} />}
        {open === 'interval' && <IntervalEditor {...ed} />}
        {open === 'pack' && <PackEditor {...ed} />}
        {open === 'pill' && <PillEditor {...ed} />}
        {open === 'pair' && <PairPanel settings={s} link={link} onLink={onLink} bare />}
        {open === 'add' && <InstallSteps bare />}
        {open === 'help' && (
          <View style={{ gap: space.lg }}>
            {soundSteps.map(([a, b], i) => (
              <View key={a} style={{ flexDirection: 'row', gap: space.md }}>
                <Txt v="title" style={{ width: 20 }}>{i + 1}</Txt>
                <View style={{ flex: 1 }}><Txt v="title">{a}</Txt><Txt v="small" c={color.muted}>{b}</Txt></View>
              </View>
            ))}
          </View>
        )}
      </Sheet>
    </ScrollView>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: space.sm }}>
      <Txt v="small" c={color.muted} style={{ marginLeft: space.lg }}>{title}</Txt>
      <View style={ui.list}>{children}</View>
    </View>
  );
}

function Row({ testID, label, value, sep, onPress }: { testID?: string; label: string; value: string; sep?: boolean; onPress: () => void }) {
  return (
    <Press testID={testID} onPress={onPress} style={[ui.li, sep && ui.liSep]}>
      <Txt v="body" style={{ flex: 1 }}>{label}</Txt>
      {!!value && <Txt v="chip" c={color.muted}>{value}</Txt>}
      <Ionicons name="chevron-forward" size={18} color={color.faint} />
    </Press>
  );
}
