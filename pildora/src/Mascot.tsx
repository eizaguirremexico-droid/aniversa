// Pili: la cápsula que avisa. Está hecha del mismo material que las pastillas
// del blíster (volumen suave, luz desde arriba a la izquierda, sin contornos);
// solo cambian su cara y su postura con el estado del día.
import { useEffect, useRef } from 'react';
import { Animated, Easing, View, type StyleProp, type ViewStyle } from 'react-native';
import type { ReactNode } from 'react';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { color, shadow, type MoodName } from './theme';
import { nativeDriver, useReducedMotion } from './ui';

const INK = color.ink;
const line = { stroke: INK, strokeWidth: 6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };

function Face({ mood }: { mood: MoodName }) {
  if (mood === 'due') {
    return (
      <G>
        <Path d="M68 60 L90 68" {...line} />
        <Path d="M132 60 L110 68" {...line} />
        <Circle cx={82} cy={84} r={7} fill={INK} />
        <Circle cx={118} cy={84} r={7} fill={INK} />
        <Ellipse cx={100} cy={108} rx={9} ry={8} fill={INK} />
      </G>
    );
  }
  if (mood === 'done') {
    return (
      <G>
        <Path d="M72 86 Q82 74 92 86" {...line} />
        <Path d="M108 86 Q118 74 128 86" {...line} />
        <Path d="M86 100 Q100 116 114 100" {...line} />
      </G>
    );
  }
  if (mood === 'rest') {
    return (
      <G>
        <Path d="M72 82 Q82 90 92 82" {...line} />
        <Path d="M108 82 Q118 90 128 82" {...line} />
        <Path d="M94 104 L106 104" {...line} />
      </G>
    );
  }
  return (
    <G>
      <Ellipse cx={82} cy={82} rx={6.5} ry={8} fill={INK} />
      <Ellipse cx={118} cy={82} rx={6.5} ry={8} fill={INK} />
      <Path d="M90 102 Q100 110 110 102" {...line} />
    </G>
  );
}

/** `size` es el ancho; el alto es 1.1 veces. */
export function Mascot({ mood, size = 140, still }: { mood: MoodName; size?: number; still?: boolean }) {
  const a = useRef(new Animated.Value(0)).current;
  const calm = useReducedMotion();
  useEffect(() => {
    a.setValue(0);
    if (still || calm) return;
    const dur = mood === 'due' ? 110 : mood === 'done' ? 260 : 1600;
    const beat = [
      Animated.timing(a, { toValue: 1, duration: dur, easing: Easing.inOut(Easing.quad), useNativeDriver: nativeDriver }),
      Animated.timing(a, { toValue: 0, duration: dur, easing: Easing.inOut(Easing.quad), useNativeDriver: nativeDriver }),
    ];
    // Tarde: unas sacudidas y pausa. Tomada: dos brincos y pausa. Si no, respira.
    const steps = mood === 'due' ? [...beat, ...beat, ...beat, Animated.delay(1800)] : mood === 'done' ? [...beat, ...beat, Animated.delay(2400)] : beat;
    const loop = Animated.loop(Animated.sequence(steps));
    loop.start();
    return () => loop.stop();
  }, [mood, still, calm, a]);

  const transform = mood === 'due'
    ? [{ rotate: a.interpolate({ inputRange: [0, 1], outputRange: ['-4deg', '4deg'] }) }]
    : mood === 'done'
      ? [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [0, -10] }) }]
      : [{ scaleY: a.interpolate({ inputRange: [0, 1], outputRange: [1, 1.03] }) }];
  const tilt = mood === 'rest' ? 'rotate(8 100 110)' : undefined;

  return (
    <Animated.View style={{ width: size, height: size * 1.1, transform }}>
      <Svg width="100%" height="100%" viewBox="0 0 200 220">
        <Defs>
          <ClipPath id="body"><Rect x={50} y={14} width={100} height={176} rx={50} /></ClipPath>
          <RadialGradient id="mTop" cx="36%" cy="22%" r="90%">
            <Stop offset="0" stopColor="#FFFFFF" /><Stop offset="0.55" stopColor="#FAFAFC" /><Stop offset="1" stopColor="#CDD2DB" />
          </RadialGradient>
          <RadialGradient id="mBot" cx="36%" cy="10%" r="100%">
            <Stop offset="0" stopColor="#6FB8FF" /><Stop offset="0.55" stopColor="#007AFF" /><Stop offset="1" stopColor="#0058BF" />
          </RadialGradient>
          <RadialGradient id="mShade" cx="50%" cy="50%" r="50%">
            <Stop offset="0.3" stopColor="#000" stopOpacity="0.2" /><Stop offset="1" stopColor="#000" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Ellipse cx={100} cy={204} rx={58} ry={12} fill="url(#mShade)" />
        <G transform={tilt}>
          <G clipPath="url(#body)">
            <Rect x={50} y={14} width={100} height={176} fill="url(#mTop)" />
            <Rect x={50} y={128} width={100} height={62} fill="url(#mBot)" />
            <Rect x={50} y={126} width={100} height={3} fill="#000" opacity={0.1} />
          </G>
          <Ellipse cx={76} cy={42} rx={15} ry={8} fill="#FFFFFF" opacity={0.95} transform="rotate(-32 76 42)" />
          <Face mood={mood} />
        </G>
        {mood === 'done' && [[30, 46, 9], [172, 38, 7], [178, 120, 5]].map(([x, y, s]) => (
          <Path key={`${x}`} d={`M${x} ${y - s} Q${x} ${y} ${x + s} ${y} Q${x} ${y} ${x} ${y + s} Q${x} ${y} ${x - s} ${y} Q${x} ${y} ${x} ${y - s} Z`} fill="#FFCC00" />
        ))}
      </Svg>
    </Animated.View>
  );
}

/** Lo que dice Pili. `tail` indica de qué lado sale el piquito. */
export function Say({ children, tail = 'right', style }: { children: ReactNode; tail?: 'right' | 'bottom'; style?: StyleProp<ViewStyle> }) {
  const tip = tail === 'right' ? { right: -6, top: 28 } : { bottom: -6, alignSelf: 'center' as const };
  return (
    <View style={[{ backgroundColor: color.card, borderRadius: 22, padding: 16, ...shadow.soft }, style]}>
      <View style={[{ position: 'absolute', width: 16, height: 16, borderRadius: 3, backgroundColor: color.card, transform: [{ rotate: '45deg' }] }, tip]} />
      {children}
    </View>
  );
}
