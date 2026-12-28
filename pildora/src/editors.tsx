// Editores de cada ajuste: se usan tanto en la configuración inicial como en Ajustes.
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Blister } from './Blister';
import { CYCLE, PACKS, PACK_ORDER, type Settings, addDays, cycleDay, fmtTime, kindOf } from './pack';
import { slots } from './plan';
import { T, tap, ui, type IconName } from './ui';

type P = { value: Settings; today: string; onChange: (patch: Partial<Settings>) => void };

const PRESETS: { label: string; icon: IconName; hour: number }[] = [
  { label: 'Mañana', icon: 'sunny-outline', hour: 8 },
  { label: 'Tarde', icon: 'partly-sunny-outline', hour: 14 },
  { label: 'Noche', icon: 'moon-outline', hour: 21 },
];

function Step({ icon, onPress, testID }: { icon: IconName; onPress: () => void; testID?: string }) {
  return (
    <Pressable testID={testID} hitSlop={10} onPress={() => { tap(); onPress(); }} style={({ pressed }) => [e.step, pressed && { backgroundColor: T.line }]}>
      <Ionicons name={icon} size={22} color={T.ink} />
    </Pressable>
  );
}

export function TimeEditor({ value: v, onChange }: P) {
  const preset = (h: number) => v.minute === 0 && v.hour === h;
  return (
    <View style={{ gap: 18 }}>
      <View style={e.presets}>
        {PRESETS.map((p) => (
          <Pressable key={p.label} onPress={() => { tap(); onChange({ hour: p.hour, minute: 0 }); }} style={[e.preset, preset(p.hour) && e.on]}>
            <Ionicons name={p.icon} size={26} color={preset(p.hour) ? '#fff' : T.ink} />
            <Text style={[e.presetText, preset(p.hour) && { color: '#fff' }]}>{p.label}</Text>
          </Pressable>
        ))}
      </View>
      <View style={[ui.card, e.timeCard]}>
        <View style={e.col}>
          <Step icon="chevron-up" onPress={() => onChange({ hour: (v.hour + 1) % 24 })} />
          <Text style={e.big}>{String(v.hour).padStart(2, '0')}</Text>
          <Step icon="chevron-down" onPress={() => onChange({ hour: (v.hour + 23) % 24 })} />
        </View>
        <Text style={[e.big, { color: T.faint, marginHorizontal: 6 }]}>:</Text>
        <View style={e.col}>
          <Step icon="chevron-up" onPress={() => onChange({ minute: (v.minute + 5) % 60 })} />
          <Text style={e.big}>{String(v.minute).padStart(2, '0')}</Text>
          <Step icon="chevron-down" onPress={() => onChange({ minute: (v.minute + 55) % 60 })} />
        </View>
      </View>
    </View>
  );
}

export function PackEditor({ value: v, onChange }: P) {
  return (
    <View style={{ gap: 10 }}>
      {PACK_ORDER.map((k) => {
        const p = PACKS[k];
        const on = v.pack === k;
        return (
          <Pressable key={k} onPress={() => { tap(); onChange({ pack: k }); }} style={[ui.card, e.option, on && e.optionOn]}>
            <View style={{ flex: 1, gap: 8 }}>
              <Text style={ui.h2}>{p.short}</Text>
              <View style={e.dots}>
                {Array.from({ length: CYCLE }, (_, i) => (
                  <View key={i} style={[e.dot, i >= p.active && { backgroundColor: i < p.active + p.placebo ? '#7FB77E' : 'transparent', borderColor: T.line, borderWidth: i < p.active + p.placebo ? 0 : 1 }]} />
                ))}
              </View>
            </View>
            <Ionicons name={on ? 'checkmark-circle' : 'ellipse-outline'} size={26} color={on ? T.accent : T.faint} />
          </Pressable>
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
    <View style={{ gap: 14 }}>
      <View style={[ui.card, e.timeCard, { gap: 22 }]}>
        <Step icon="remove" onPress={() => set(n - 1)} />
        <View style={{ alignItems: 'center', minWidth: 90 }}>
          <Text style={e.big}>{n}</Text>
          <Text style={ui.small}>{kind === 'rest' ? 'descanso' : kind === 'placebo' ? 'placebo' : `de ${PACKS[v.pack].active + PACKS[v.pack].placebo}`}</Text>
        </View>
        <Step icon="add" testID="plus" onPress={() => set(n + 1)} />
      </View>
      <Blister settings={{ ...v, since: today }} records={{}} today={today} />
      <Text style={[ui.small, { textAlign: 'center' }]}>Cuenta los huecos vacíos de tu blíster y suma uno.</Text>
    </View>
  );
}

export function IntervalEditor({ value: v, onChange }: P) {
  const sl = slots(v);
  const last = sl[sl.length - 1];
  return (
    <View style={{ gap: 14 }}>
      <View style={e.presets}>
        {[5, 10, 15, 30].map((m) => (
          <Pressable key={m} onPress={() => { tap(); onChange({ intervalMin: m }); }} style={[e.preset, v.intervalMin === m && e.on]}>
            <Text style={[e.intervalNum, v.intervalMin === m && { color: '#fff' }]}>{m}</Text>
            <Text style={[e.presetText, v.intervalMin === m && { color: '#fff' }]}>min</Text>
          </Pressable>
        ))}
      </View>
      <View style={e.note}>
        <Ionicons name="notifications-outline" size={20} color={T.accent} />
        <Text style={[ui.small, { flex: 1, color: T.ink }]}>
          {sl.length} avisos, de {fmtTime(v.hour, v.minute)} a {fmtTime(Math.floor(last / 60), last % 60)}. Se apagan en cuanto subes la foto.
        </Text>
      </View>
    </View>
  );
}

const e = StyleSheet.create({
  presets: { flexDirection: 'row', gap: 10 },
  preset: { flex: 1, backgroundColor: T.card, borderRadius: 20, paddingVertical: 18, alignItems: 'center', gap: 6 },
  on: { backgroundColor: T.ink },
  presetText: { fontSize: 14, fontWeight: '600', color: T.ink },
  intervalNum: { fontSize: 28, fontWeight: '800', color: T.ink, letterSpacing: -0.5 },
  timeCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 16 },
  col: { alignItems: 'center', gap: 4 },
  big: { fontSize: 56, fontWeight: '800', color: T.ink, letterSpacing: -2, fontVariant: ['tabular-nums'], minWidth: 84, textAlign: 'center' },
  step: { width: 44, height: 44, borderRadius: 22, backgroundColor: T.chip, alignItems: 'center', justifyContent: 'center' },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderWidth: 2, borderColor: 'transparent' },
  optionOn: { borderColor: T.accent },
  dots: { flexDirection: 'row', flexWrap: 'wrap', gap: 3, width: 7 * 11 + 6 * 3 },
  dot: { width: 11, height: 11, borderRadius: 6, backgroundColor: T.faint },
  note: { flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: T.accentSoft, borderRadius: 16, padding: 14 },
});
