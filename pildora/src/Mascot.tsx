// Pili: la cápsula que avisa. Es plana, de dos colores, sin boca ni brazos:
// todo lo dice con los ojos (parpadea, voltea, frunce, sonríe) y con cómo se
// mueve el cuerpo.
import { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import type { ReactNode } from 'react';
import { color, type MoodName } from './theme';
import { haptic, nativeDriver, useReducedMotion } from './ui';

const INK = color.ink;
const SKIN = '#FFFFFF';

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

/** `size` es el alto de la cápsula; el ancho es 0.6 veces. */
export function Mascot({ mood, size = 104, still }: { mood: MoodName; size?: number; still?: boolean }) {
  const body = useRef(new Animated.Value(0)).current;
  const blink = useRef(new Animated.Value(0)).current;
  const look = useRef(new Animated.Value(0)).current;
  const poke = useRef(new Animated.Value(0)).current;
  const calm = useReducedMotion();
  const w = size * 0.6;
  const k = w / 100; // las medidas de los ojos están pensadas para 100 de ancho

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
    ? [{ rotate: body.interpolate({ inputRange: [0, 1], outputRange: ['-10deg', '-3deg'] }) }]
    : mood === 'done'
      ? [{ translateY: body.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.1] }) }]
      : [{ scaleY: body.interpolate({ inputRange: [0, 1], outputRange: [1, 1.035] }) }];

  // Si la picas, se aplasta, rebota y parpadea.
  const onPoke = () => {
    haptic.thud();
    poke.setValue(1);
    Animated.spring(poke, { toValue: 0, useNativeDriver: nativeDriver, speed: 9, bounciness: 22 }).start();
    Animated.sequence([Animated.timing(blink, { toValue: 1, duration: 60, useNativeDriver: nativeDriver }), Animated.timing(blink, { toValue: 0, duration: 140, useNativeDriver: nativeDriver })]).start();
  };
  const squash = [
    { translateY: poke.interpolate({ inputRange: [0, 1], outputRange: [0, size * 0.09] }) },
    { scaleY: poke.interpolate({ inputRange: [0, 1], outputRange: [1, 0.82] }) },
    { scaleX: poke.interpolate({ inputRange: [0, 1], outputRange: [1, 1.14] }) },
  ];

  return (
    <Pressable onPress={onPoke} hitSlop={10} accessibilityLabel="Pili">
    <Animated.View style={{ transform: squash }}>
    <Animated.View style={{ width: w, height: size, borderRadius: w / 2, backgroundColor: SKIN, overflow: 'hidden', transform }}>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '42%', backgroundColor: INK }} />
      <Animated.View
        style={{
          position: 'absolute', left: 0, right: 0, top: size * 0.2, height: 30 * k,
          flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14 * k,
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
    </Animated.View>
    </Pressable>
  );
}

/** Lo que dice Pili: texto directo sobre el color, sin globo. */
export function Say({ children, style }: { children: ReactNode; tail?: 'right' | 'bottom'; style?: StyleProp<ViewStyle> }) {
  return <View style={style}>{children}</View>;
}
