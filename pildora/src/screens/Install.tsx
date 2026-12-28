// iPhone, antes de instalar: sin este paso no hay avisos, y lo que se configure
// en Safari no pasa a la app de inicio. Por eso va primero.
import { Ionicons } from '@expo/vector-icons';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Mascot } from '../Mascot';
import { color, radius, space } from '../theme';
import { Backdrop, Rise, Txt, ui, type IconName } from '../ui';

const STEPS: { icon: IconName; title: string; sub: string }[] = [
  { icon: 'share-outline', title: 'Toca Compartir', sub: 'En Safari. Si no lo ves, está dentro del botón ···' },
  { icon: 'add', title: 'Agregar a inicio', sub: 'Baja en la lista hasta encontrarlo. Deja activado “Abrir como app web”.' },
  { icon: 'phone-portrait-outline', title: 'Ábrela desde tu inicio', sub: 'Ahí la configuras. Ya puedes cerrar esta página.' },
];

export function Install() {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1 }}>
      <Backdrop />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[ui.page, { flexGrow: 1, justifyContent: 'center', gap: space.xxl, paddingTop: insets.top + space.xxl, paddingBottom: insets.bottom + space.xxl }]}>
        <Rise from={30} style={{ alignItems: 'flex-start' }}><Mascot mood="wait" size={110} /></Rise>
        <Rise delay={80}>
          <Txt v="h1">Ponme en tu inicio</Txt>
          <Txt v="body" c={color.muted} style={{ marginTop: space.xs }}>Solo desde ahí puedo avisarte de tu pastilla.</Txt>
        </Rise>
        <Rise delay={160} from={30} style={s.card}>
          {STEPS.map((x) => (
            <View key={x.title} style={{ flexDirection: 'row', gap: space.lg, alignItems: 'center' }}>
              <View style={s.dot}><Ionicons name={x.icon} size={22} color="#fff" /></View>
              <View style={{ flex: 1 }}>
                <Txt v="title">{x.title}</Txt>
                <Txt v="small" c={color.muted}>{x.sub}</Txt>
              </View>
            </View>
          ))}
        </Rise>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: color.card, borderRadius: radius.lg, padding: space.xl, gap: space.xl },
  dot: { width: 48, height: 48, borderRadius: 24, backgroundColor: color.ink, alignItems: 'center', justifyContent: 'center' },
});
