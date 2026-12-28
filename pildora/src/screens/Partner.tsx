// El teléfono de la pareja: entrar con el código y ver cómo va el día.
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { InstallCard } from '../Guide';
import { Mascot } from '../Mascot';
import { pushToken } from '../notify';
import { addDays, fmtDay, fmtDur, fmtTime } from '../pack';
import { type Link, type OwnerView, dueAt, join, leave, ownerDay, pairDemo, pairMessage } from '../pair';
import { Busy, Fact, Field, Quiet } from '../PairPanel';
import { askNotify, webApp } from '../web';
import { color, maxWidth, mood, radius, space, type MoodName } from '../theme';
import { Backdrop, Button, IconBtn, Press, Rise, Txt, haptic, notice, ui } from '../ui';

export function Join({ own, onBack, onLink }: { /** Registro propio que se deja al entrar como acompañante. */ own?: Link | null; onBack: () => void; onLink: (l: Link) => Promise<void> }) {
  const insets = useSafeAreaInsets();
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const go = async () => {
    if (code.length < 6) return setErr('El código tiene 6 letras o números.');
    if (!name.trim()) return setErr('Escribe tu nombre para que sepa que entraste.');
    setBusy(true); setErr('');
    try {
      if (webApp) await askNotify();
      const l = await join(code, name, await pushToken(), own);
      haptic.win();
      await onLink(l);
    } catch (e) {
      setErr(pairMessage(e));
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, paddingTop: insets.top }}>
      <Backdrop />
      <View style={[s.wrap, { paddingVertical: space.sm }]}><IconBtn name="arrow-back" size={40} onPress={onBack} /></View>
      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={[ui.page, { paddingTop: space.md, paddingBottom: space.xxl }]}>
        <Rise from={22}>
          <Txt v="h1">Acompaña a tu pareja</Txt>
          <Txt v="body" c={color.muted} style={{ marginTop: space.xs }}>Escribe el código que te mandó.</Txt>
        </Rise>
        <Rise delay={90} from={30} style={s.card}>
          <Field testID="join-code" label="Código" value={code} onChange={setCode} code />
          <Field testID="join-name" label="Tu nombre" value={name} onChange={setName} />
          <Fact icon="notifications">Te aviso a la hora de su pastilla y cuando la registre.</Fact>
          <Fact icon="camera">Tú también puedes registrarla con una foto del blíster.</Fact>
          {own && <Fact icon="swap-horizontal">Este teléfono deja de recordarte tu propia pastilla y pasa a acompañar.</Fact>}
          {!!err && <Txt v="small" c={color.accent}>{err}</Txt>}
        </Rise>
      </ScrollView>
      <View style={[s.wrap, { paddingTop: space.sm, paddingBottom: insets.bottom + space.md }]}>
        {busy ? <Busy /> : <Button testID="join-go" label="Conectar" onPress={go} />}
      </View>
    </KeyboardAvoidingView>
  );
}

const clock = (ms: number) => { const d = new Date(ms); return fmtTime(d.getHours(), d.getMinutes()); };

/** Estado del día de quien toma la pastilla. */
export const partnerMood = (o: OwnerView, now: Date): MoodName => {
  const day = ownerDay(o, now);
  if (o.taken?.day === day) return 'done';
  if (!o.days.includes(day)) return 'rest';
  return now.getTime() < dueAt(o, day) ? 'wait' : 'due';
};

export function PartnerHome({ link, now, notifOk, onNotif, stale, onGuide, onPhoto, onTest, onLeave }: { link: Extract<Link, { role: 'partner' }>; now: Date; notifOk: boolean; onNotif: () => void; stale: boolean; onGuide: () => void; onPhoto: () => void; onTest: () => Promise<string>; onLeave: () => Promise<void> }) {
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState('');
  const o = link.owner;
  const day = ownerDay(o, now);
  const m = partnerMood(o, now);
  const due = dueAt(o, day);
  const next = o.days.find((d) => d > day);
  const nextLabel = !next ? 'el próximo blíster' : next === addDays(day, 1) ? 'mañana' : `el ${fmtDay(next)}`;
  const lateMin = Math.floor((now.getTime() - due) / 60000);
  const head = {
    wait: { over: `La pastilla de ${o.name}`, big: clock(due), sub: 'Te aviso a esa hora. Cualquiera de los dos puede tomar la foto.' },
    due: { over: `${o.name} no la ha registrado`, big: clock(due), sub: lateMin < 1 ? 'Le toca justo ahora.' : `Le tocaba hace ${fmtDur(lateMin)}. Recuérdaselo o toma tú la foto.` },
    done: { over: o.taken?.by === 'partner' ? 'La registraste tú' : `${o.name} ya la tomó`, big: o.taken ? clock(o.taken.at) : '', sub: `Hoy ya no hay pendientes. Sigue ${nextLabel}.` },
    rest: { over: `${o.name} está en descanso`, big: 'Hoy no', sub: `No le toca pastilla. Vuelve ${nextLabel}.` },
  }[m];

  const out = async () => {
    setBusy(true);
    try { await leave(link); await onLeave(); } catch (e) { notice('No se pudo salir', pairMessage(e)); setBusy(false); }
  };

  return (
    <View style={{ flex: 1 }}>
      <Backdrop tint={mood[m].bg} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[ui.page, { flexGrow: 1, paddingTop: insets.top + space.xxxl, paddingBottom: insets.bottom + space.md }]}>
        <View style={{ flex: 1, justifyContent: 'center', gap: space.xxxl }}>
          <Rise key={`m${m}`} from={34} style={{ alignItems: 'flex-start' }}><Mascot mood={m} size={150} /></Rise>
          <Rise key={head.over + head.big} delay={80} from={24}>
            <Txt v="over">{head.over}</Txt>
            <Txt v="mega" lines={1} style={{ marginTop: space.sm }}>{head.big}</Txt>
            <Txt v="body" c={color.muted} style={{ marginTop: space.md, maxWidth: 320 }}>{head.sub}</Txt>
          </Rise>
        </View>
        {stale && <Note title="Sin conexión">Esto es lo último que supe. Se actualiza solo cuando vuelva el internet.</Note>}
        {!notifOk && <Press testID="notif-on" onPress={onNotif}><Note title="Me tienes silenciada">Toca aquí para activar los avisos.</Note></Press>}
        {pairDemo && <Note title="Demostración">Hace de segundo teléfono. Los avisos solo llegan en la app instalada.</Note>}
        {(m === 'wait' || m === 'due') && <Rise delay={200} from={30}><Button testID="partner-cta" label="Tomar foto del blíster" onPress={onPhoto} /></Rise>}
        <InstallCard onPress={onGuide} />
        {busy ? <Busy /> : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' }}>
            <Quiet testID="partner-test" label={sent || 'Probar avisos'} onPress={async () => { setSent(await onTest()); setTimeout(() => setSent(''), 6000); }} />
            <Quiet testID="partner-leave" label="Dejar de acompañar" onPress={out} />
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function Note({ title, children }: { title: string; children: string }) {
  return (
    <View style={{ backgroundColor: color.card, borderRadius: radius.lg, padding: space.lg }}>
      <Txt v="title">{title}</Txt>
      <Txt v="small" c={color.muted}>{children}</Txt>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { paddingHorizontal: space.xl, maxWidth, width: '100%', alignSelf: 'center' },
  card: { backgroundColor: color.card, borderRadius: radius.lg, padding: space.xl, gap: space.xl },
});
