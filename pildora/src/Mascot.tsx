// Pili: la cápsula que avisa. Está hecha del mismo material que las pastillas
// del blíster y no tiene boca ni brazos: todo lo dice con los ojos (parpadea,
// voltea a ver, los entrecierra, los arquea) y con cómo se mueve el cuerpo.
import { useEffect, useRef } from 'react';
import { Animated, Easing, View, type StyleProp, type ViewStyle } from 'react-native';
import type { ReactNode } from 'react';
import Svg, { ClipPath, Defs, Ellipse, G, RadialGradient, Rect, Stop } from 'react-native-svg';
import { color, shadow, type MoodName } from './theme';
import { nativeDriver, useReducedMotion } from './ui';

const INK = color.ink;
const SKIN = '#FBFBFD'; // el blanco de la cápsula a la altura de los ojos

/** Un ojo, en unidades del dibujo (200 de ancho). `side` es -1 izquierdo, 1 derecho. */
function Eye({ mood, side, k }: { mood: MoodName; side: -1 | 1; k: number }) {
  if (mood === 'done') {
    // Arco de sonrisa: la mitad de arriba de un aro.
    return (
      <View style={{ width: 30 * k, height: 17 * k, overflow: 'hidden' }}>
        <View style={{ width: 30 * k, height: 30 * k, borderRadius: 15 * k, borderWidth: 9 * k, borderColor: INK }} />
      </View>
    );
  }
  if (mood === 'rest') return <View style={{ width: 24 * k, height: 7 * k, borderRadius: 4 * k, backgroundColor: INK }} />;
  return (
    <View style={{ width: 17 * k, height: 28 * k, overflow: 'hidden', alignItems: 'center' }}>
      <View style={{ width: 17 * k, height: 28 * k, borderRadius: 9 * k, backgroundColor: INK }} />
      {mood === 'due' && (
        // Párpado inclinado hacia el centro: ceño.
        <View style={{ position: 'absolute', top: -9 * k, width: 40 * k, height: 16 * k, backgroundColor: SKIN, transform: [{ rotate: `${side * -24}deg` }] }} />
      )}
    </View>
  );
}

/** `size` es el ancho; el alto es 1.1 veces. */
export function Mascot({ mood, size = 140, still }: { mood: MoodName; size?: number; still?: boolean }) {
  const body = useRef(new Animated.Value(0)).current;
  const blink = useRef(new Animated.Value(0)).current;
  const look = useRef(new Animated.Value(0)).current;
  const calm = useReducedMotion();
  const k = size / 200;

  useEffect(() => {
    body.setValue(0); blink.setValue(0); look.setValue(0);
    if (still || calm) return;
    const t = (v: Animated.Value, to: number, ms: number) => Animated.timing(v, { toValue: to, duration: ms, easing: Easing.inOut(Easing.quad), useNativeDriver: nativeDriver });
    const dur = mood === 'due' ? 100 : mood === 'done' ? 240 : mood === 'rest' ? 2400 : 1700;
    const beat = [t(body, 1, dur), t(body, 0, dur)];
    // Tarde: unas sacudidas y pausa. Tomada: dos brincos y pausa. Si no, respira.
    const steps = mood === 'due' ? [...beat, ...beat, ...beat, Animated.delay(1600)] : mood === 'done' ? [...beat, ...beat, Animated.delay(2200)] : beat;
    const loops = [Animated.loop(Animated.sequence(steps))];
    if (mood === 'wait' || mood === 'due') {
      loops.push(Animated.loop(Animated.sequence([Animated.delay(mood === 'due' ? 1900 : 3100), t(blink, 1, 70), t(blink, 0, 110)])));
    }
    if (mood === 'wait') {
      // De vez en cuando voltea a ver lo que dice.
      loops.push(Animated.loop(Animated.sequence([Animated.delay(4200), t(look, 1, 220), Animated.delay(1300), t(look, 0, 260), Animated.delay(2600)])));
    }
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [mood, still, calm, body, blink, look]);

  const transform = mood === 'due'
    ? [{ rotate: body.interpolate({ inputRange: [0, 1], outputRange: ['-4deg', '4deg'] }) }]
    : mood === 'done'
      ? [{ translateY: body.interpolate({ inputRange: [0, 1], outputRange: [0, -10 * (size / 104)] }) }]
      : [{ scaleY: body.interpolate({ inputRange: [0, 1], outputRange: [1, 1.035] }) }];

  return (
    <View style={{ width: size, height: size * 1.1 }}>
      <Svg width="100%" height="100%" viewBox="0 0 200 220" style={{ position: 'absolute' }}>
        <Defs>
          <RadialGradient id="mShade" cx="50%" cy="50%" r="50%">
            <Stop offset="0.3" stopColor="#000" stopOpacity="0.16" /><Stop offset="1" stopColor="#000" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Ellipse cx={100} cy={204} rx={58} ry={12} fill="url(#mShade)" />
      </Svg>
      <Animated.View style={{ width: size, height: size * 1.1, transform }}>
        <Svg width="100%" height="100%" viewBox="0 0 200 220">
          <Defs>
            <ClipPath id="body"><Rect x={50} y={14} width={100} height={176} rx={50} /></ClipPath>
            <RadialGradient id="mTop" cx="36%" cy="22%" r="90%">
              <Stop offset="0" stopColor="#FFFFFF" /><Stop offset="0.6" stopColor={SKIN} /><Stop offset="1" stopColor="#D5D9E1" />
            </RadialGradient>
            <RadialGradient id="mBot" cx="36%" cy="10%" r="100%">
              <Stop offset="0" stopColor="#F3A8FA" /><Stop offset="0.55" stopColor="#D946EF" /><Stop offset="1" stopColor="#A21CAF" />
            </RadialGradient>
          </Defs>
          <G clipPath="url(#body)">
            <Rect x={50} y={14} width={100} height={176} fill="url(#mTop)" />
            <Rect x={50} y={132} width={100} height={58} fill="url(#mBot)" />
            <Rect x={50} y={130} width={100} height={3} fill="#000" opacity={0.08} />
          </G>
          <Ellipse cx={74} cy={38} rx={14} ry={7} fill="#FFFFFF" opacity={0.95} transform="rotate(-32 74 38)" />
        </Svg>
        {/* Ojos: vistas aparte para poder animarlos. */}
        <Animated.View
          style={{
            position: 'absolute', left: 50 * k, width: 100 * k, top: 62 * k, height: 44 * k,
            flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16 * k,
            transform: [{ translateX: look.interpolate({ inputRange: [0, 1], outputRange: [0, -7 * k] }) }],
          }}
        >
          {([-1, 1] as const).map((side) => (
            <Animated.View key={side} style={{ transform: [{ scaleY: blink.interpolate({ inputRange: [0, 1], outputRange: [1, 0.12] }) }] }}>
              <Eye mood={mood} side={side} k={k} />
            </Animated.View>
          ))}
        </Animated.View>
      </Animated.View>
    </View>
  );
}

/** Lo que dice Pili. `tail` indica de qué lado sale el piquito. */
export function Say({ children, tail = 'right', style }: { children: ReactNode; tail?: 'right' | 'bottom'; style?: StyleProp<ViewStyle> }) {
  const tip = tail === 'right' ? { right: -6, top: 28 } : { bottom: -6, alignSelf: 'center' as const };
  return (
    <View style={[{ backgroundColor: color.solid, borderRadius: 22, padding: 16, ...shadow.soft }, style]}>
      <View style={[{ position: 'absolute', width: 16, height: 16, borderRadius: 3, backgroundColor: color.solid, transform: [{ rotate: '45deg' }] }, tip]} />
      {children}
    </View>
  );
}
