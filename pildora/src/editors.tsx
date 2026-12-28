// Editores de cada ajuste: se usan en la configuración inicial y en Ajustes.
import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { Blister } from './Blister';
import { CYCLE, PACKS, PACK_ORDER, type Settings, addDays, cycleDay, fmtTime, kindOf } from './pack';
import { slots } from './plan';
import { color, mood, radius, space } from './theme';
import { Card, IconBtn, Press, Txt, ui, type IconName } from './ui';

type P = { value: Settings; today: string; onChange: (patch: Partial<Settings>) => void };

const PRESETS: { label: string; icon: IconName; hour: number }[] = [
  { label: 'Mañana', icon: 'sunny', hour: 8 },
  { label: 'Tarde', icon: 'partly-sunny', hour: 14 },
  { label: 'Noche', icon: 'moon', hour: 21 },
];

export function TimeEditor({ value: v, onChange }: P) {
  const on = (h: number) => v.minute === 0 && v.hour === h;
  return (
    <View style={{ gap: space.md }}>
      <View style={[ui.row, { gap: space.sm }]}>
        {PRESETS.map((p) => (
          <Press key={p.label} onPress={() => onChange({ hour: p.hour, minute: 0 })} style={[e.tile, on(p.hour) && e.tileOn]}>
            <Ionicons name={p.icon} size={24} color={on(p.hour) ? mood.rest.bg : color.ink} />
            <Txt v="title" c={on(p.hour) ? color.paper : color.ink}>{p.label}</Txt>
          </Press>
        ))}
      </View>
      <Card style={e.dial}>
        <View style={e.col}>
          <IconBtn name="chevron-up" onPress={() => onChange({ hour: (v.hour + 1) % 24 })} />
          <Txt v="mega" style={e.num}>{String(v.hour).padStart(2, '0')}</Txt>
          <IconBtn name="chevron-down" onPress={() => onChange({ hour: (v.hour + 23) % 24 })} />
        </View>
        <Txt v="mega" c={color.faint}>:</Txt>
        <View style={e.col}>
          <IconBtn name="chevron-up" onPress={() => onChange({ minute: (v.minute + 5) % 60 })} />
          <Txt v="mega" style={e.num}>{String(v.minute).padStart(2, '0')}</Txt>
          <IconBtn name="chevron-down" onPress={() => onChange({ minute: (v.minute + 55) % 60 })} />
        </View>
      </Card>
    </View>
  );
}

export function PackEditor({ value: v, onChange }: P) {
  return (
    <View style={{ gap: space.sm }}>
      {PACK_ORDER.map((k) => {
        const p = PACKS[k];
        const on = v.pack === k;
        return (
          <Press key={k} onPress={() => onChange({ pack: k })} style={[e.option, on && e.tileOn]}>
            <View style={e.dots}>
              {Array.from({ length: CYCLE }, (_, i) => {
                const placebo = i >= p.active && i < p.active + p.placebo;
                const rest = i >= p.active + p.placebo;
                return <View key={i} style={[e.dot, { backgroundColor: rest ? 'transparent' : placebo ? color.placebo : on ? color.paper : color.foilDeep }, rest && { borderWidth: 1, borderColor: on ? color.muted : color.faint }]} />;
              })}
            </View>
            <View style={{ flex: 1 }}>
              <Txt v="h2" c={on ? color.paper : color.ink}>{p.short}</Txt>
              <Txt v="small" c={on ? color.faint : color.muted}>{p.label}</Txt>
            </View>
            {on && <Ionicons name="checkmark-circle" size={26} color={mood.done.bg} />}
          </Press>
        );
      })}
    </View>
  );
}

export function PillEditor({ value: v, today, onChange }: P) {
  const n = cycleDay(v, today) + 1;
  const set = (x: number) => onChange({ packStart: addDays(today, -((((x - 1) % CYCLE) + CYCLE) % CYCLE)) });
  const kind = kindOf(v, today);
  return (
    <View style={{ gap: space.md }}>
      <Card style={[e.dial, { gap: space.xl }]}>
        <IconBtn name="remove" size={52} onPress={() => set(n - 1)} />
        <View style={{ alignItems: 'center', minWidth: 110 }}>
          <Txt v="mega" style={e.num}>{n}</Txt>
          <Txt v="label" c={color.muted}>{kind === 'rest' ? 'descanso' : kind === 'placebo' ? 'placebo' : `de ${PACKS[v.pack].active + PACKS[v.pack].placebo}`}</Txt>
        </View>
        <IconBtn testID="plus" name="add" size={52} onPress={() => set(n + 1)} />
      </Card>
      <Blister settings={{ ...v, since: today }} records={{}} today={today} />
      <Txt v="small" c={color.muted} center>Cuenta los huecos vacíos de tu blíster y suma uno. El dibujo debe quedar igual al tuyo.</Txt>
    </View>
  );
}

export function IntervalEditor({ value: v, onChange }: P) {
  const sl = slots(v);
  const last = sl[sl.length - 1];
  return (
    <View style={{ gap: space.md }}>
      <View style={[ui.row, { gap: space.sm }]}>
        {[5, 10, 15, 30].map((m) => {
          const on = v.intervalMin === m;
          return (
            <Press key={m} onPress={() => onChange({ intervalMin: m })} style={[e.tile, on && e.tileOn]}>
              <Txt v="display" c={on ? color.paper : color.ink} style={{ fontSize: 34, lineHeight: 36 }}>{m}</Txt>
              <Txt v="chip" c={on ? color.faint : color.muted}>min</Txt>
            </Press>
          );
        })}
      </View>
      {/* Línea de tiempo: cada marca es un aviso. */}
      <Card bg={mood.due.soft} style={{ shadowOpacity: 0, padding: space.lg, gap: space.sm }}>
        <View style={e.ticks}>
          {sl.slice(0, 36).map((_, i) => <View key={i} style={[e.tick, i === 0 && { height: 22, backgroundColor: color.ink }]} />)}
        </View>
        <View style={ui.between}>
          <Txt v="chip">{fmtTime(v.hour, v.minute)}</Txt>
          <Txt v="chip">{fmtTime(Math.floor(last / 60), last % 60)}</Txt>
        </View>
        <Txt v="small" c={mood.due.deep}>{sl.length} avisos como máximo. Se apagan en cuanto registras la foto.</Txt>
      </Card>
    </View>
  );
}

const e = StyleSheet.create({
  tile: { flex: 1, backgroundColor: color.card, borderRadius: radius.md, paddingVertical: space.lg, alignItems: 'center', gap: 6 },
  tileOn: { backgroundColor: color.ink },
  dial: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: space.lg, gap: space.sm },
  col: { alignItems: 'center', gap: 2 },
  num: { minWidth: 104, textAlign: 'center', fontVariant: ['tabular-nums'] },
  option: { flexDirection: 'row', alignItems: 'center', gap: space.lg, backgroundColor: color.card, borderRadius: radius.md, padding: space.lg },
  dots: { flexDirection: 'row', flexWrap: 'wrap', gap: 3, width: 7 * 9 + 6 * 3 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  ticks: { flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 22 },
  tick: { flex: 1, height: 12, borderRadius: 2, backgroundColor: mood.due.bg },
});
