// Invitar, ver el código y dejar de compartir. Se usa en la configuración
// inicial y en Ajustes.
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Share, StyleSheet, TextInput, View } from 'react-native';
import { pushToken } from './notify';
import { type Settings } from './pack';
import { type Link, invite, leave, pairDemo, pairMessage } from './pair';
import { webApp } from './web';
import { color, radius, space, type } from './theme';
import { Button, Press, Rise, Txt, type IconName } from './ui';

export function Field({ label, value, onChange, code, testID }: { label: string; value: string; onChange: (v: string) => void; code?: boolean; testID?: string }) {
  const [on, setOn] = useState(false);
  return (
    <View style={{ gap: space.sm }}>
      <Txt v="over">{label}</Txt>
      <TextInput
        testID={testID}
        accessibilityLabel={label}
        value={value}
        onChangeText={(v) => onChange(code ? v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) : v)}
        onFocus={() => setOn(true)}
        onBlur={() => setOn(false)}
        maxLength={code ? undefined : 24}
        autoCapitalize={code ? 'characters' : 'words'}
        autoCorrect={false}
        autoComplete={code ? 'off' : 'given-name'}
        selectionColor={color.ink}
        style={[p.input, code && p.code, { borderColor: on ? color.ink : color.line }]}
      />
    </View>
  );
}

export function Fact({ icon, children }: { icon: IconName; children: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: space.md }}>
      <Ionicons name={icon} size={20} color={color.ink} style={{ marginTop: 1 }} />
      <Txt v="body" style={{ flex: 1, fontSize: 16, lineHeight: 22 }}>{children}</Txt>
    </View>
  );
}

const canShare = Platform.OS !== 'web' || !!(globalThis as any).navigator?.share;

export function PairPanel({ settings, link, onLink, bare }: { settings: Settings; link: Link | null; onLink: (l: Link | null) => Promise<void>; bare?: boolean }) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const own = link?.role === 'owner' && link.code ? link : null;
  const box = bare ? null : p.card;

  const run = async (f: () => Promise<Link | null>) => {
    if (busy) return;
    setBusy(true); setErr('');
    try { await onLink(await f()); } catch (e) { setErr(pairMessage(e)); }
    setBusy(false);
  };
  const cut = () => run(async () => { return own ? leave(own) : null; });
  const problem = !!err && <Txt v="small" c={color.accent}>{err}</Txt>;

  if (!own) {
    return (
      <View style={[box, { gap: space.xl }]}>
        <View style={{ gap: space.md }}>
          <Fact icon="notifications">Le llega un recordatorio a la hora de tu pastilla y otro aviso cuando la registras.</Fact>
          <Fact icon="camera">También puede tomar la foto del blíster por ti.</Fact>
          <Fact icon="lock-closed">Ve la hora, tu blíster y qué días la tomaste, no tus fotos. Puedes dejar de compartir cuando quieras.</Fact>
        </View>
        <Field testID="pair-name" label="Tu nombre" value={name} onChange={setName} />
        {problem}
        {busy ? <Busy /> : <Button testID="pair-create" label="Crear invitación" onPress={() => (name.trim() ? run(async () => invite(name, settings, await pushToken(), link)) : setErr('Escribe tu nombre para que sepa quién le invita.'))} />}
      </View>
    );
  }

  if (own.partner) {
    return (
      <Rise style={[box, { gap: space.xl }]}>
        <View style={{ gap: space.xs }}>
          <Txt v="over" c={color.muted}>Contigo</Txt>
          <Txt v="display">{own.partner}</Txt>
          <Txt v="body" c={color.muted}>Recibe el recordatorio, ve tu blíster y puede registrar tu pastilla con una foto. Tus fotos no las ve.</Txt>
        </View>
        {problem}
        {busy ? <Busy /> : <Quiet testID="pair-cut" label="Dejar de compartir" onPress={cut} />}
      </Rise>
    );
  }

  const old = own.expires < Date.now();
  return (
    <Rise style={[box, { gap: space.lg }]}>
      <View style={{ alignItems: 'center', gap: space.xs }}>
        <Txt v="over" c={color.muted}>{old ? 'Código caducado' : 'Tu código'}</Txt>
        <Txt v="mega" center lines={1} c={old ? color.faint : color.ink} style={p.big}>{own.code}</Txt>
        <Txt v="small" c={color.muted} center>{old ? 'Cancela esta invitación y crea otra.' : 'Sirve una sola vez y caduca en 24 horas.'}</Txt>
      </View>
      {!old && <Txt v="body" c={color.muted} center>Tu pareja abre la app, toca “Tengo un código” y lo escribe.</Txt>}
      {pairDemo && <Txt v="small" center>Demostración: copia el código y toca “Su pareja” arriba para hacer de su teléfono.</Txt>}
      {problem}
      {busy ? <Busy /> : (
        <View style={{ gap: space.lg }}>
          {!old && canShare && <Button label="Mandar código" onPress={() => { Share.share({ message: `Acompáñame con mi pastilla en Píldora al día. Abre la app, toca “Tengo un código” y escribe ${own.code}. Caduca en 24 horas.${webApp ? ` ${(globalThis as any).location.origin}` : ''}` }).catch(() => {}); }} />}
          <Quiet testID="pair-cut" label="Cancelar invitación" onPress={cut} />
        </View>
      )}
    </Rise>
  );
}

export const Busy = () => <View style={{ height: 60, justifyContent: 'center' }}><ActivityIndicator color={color.ink} /></View>;

/** Botón de prueba: dice que está enviando y no manda otra mientras tanto. */
export function useTest(send: () => Promise<string>): [string, () => Promise<void>] {
  const [label, setLabel] = useState('');
  const busy = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  return [label, async () => {
    if (busy.current) return;
    busy.current = true;
    clearTimeout(timer.current);
    setLabel('Enviando…');
    try { setLabel(await send()); } finally { busy.current = false; }
    timer.current = setTimeout(() => setLabel(''), 6000);
  }];
}

export function Quiet({ label, onPress, testID }: { label: string; onPress: () => void; testID?: string }) {
  return (
    <Press testID={testID} onPress={onPress} style={{ alignSelf: 'center', paddingVertical: space.md, paddingHorizontal: space.lg }}>
      <Txt v="title" style={{ textDecorationLine: 'underline' }}>{label}</Txt>
    </Press>
  );
}

const p = StyleSheet.create({
  card: { backgroundColor: color.card, borderRadius: radius.lg, padding: space.xl },
  input: { ...type.title, width: '100%', minWidth: 0, height: 56, borderRadius: radius.md, borderWidth: 2, paddingHorizontal: space.lg, color: color.ink, backgroundColor: color.solid, lineHeight: undefined },
  code: { fontSize: 30, height: 72, textAlign: 'center', letterSpacing: 8, fontWeight: '800' },
  big: { fontSize: 54, lineHeight: 64, letterSpacing: 2 },
});
