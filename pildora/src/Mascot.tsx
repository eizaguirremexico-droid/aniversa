// Pili: la cápsula que avisa. Su cara y su postura cambian con el estado del día.
import { useEffect, useRef } from 'react';
import { Animated, Easing, View, type StyleProp, type ViewStyle } from 'react-native';
import type { ReactNode } from 'react';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Path, Rect } from 'react-native-svg';
import { color, shadow, type MoodName } from './theme';
import { nativeDriver, useReducedMotion } from './ui';

const INK = color.ink;
const line = { stroke: INK, strokeWidth: 5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };

function Face({ mood }: { mood: MoodName }) {
  if (mood === 'due') {
    return (
      <G>
        <Path d="M68 58 L92 68" {...line} />
        <Path d="M132 58 L108 68" {...line} />
        <Circle cx={82} cy={82} r={11} fill="#fff" stroke={INK} strokeWidth={5} />
        <Circle cx={118} cy={82} r={11} fill="#fff" stroke={INK} strokeWidth={5} />
        <Circle cx={82} cy={83} r={4} fill={INK} />
        <Circle cx={118} cy={83} r={4} fill={INK} />
        <Ellipse cx={100} cy={112} rx={15} ry={13} fill={INK} />
        <Ellipse cx={100} cy={118} rx={8} ry={5} fill="#FF7A7A" />
      </G>
    );
  }
  if (mood === 'done') {
    return (
      <G>
        <Path d="M70 84 Q82 68 94 84" {...line} />
        <Path d="M106 84 Q118 68 130 84" {...line} />
        <Path d="M80 100 Q100 128 120 100 Z" fill={INK} stroke={INK} strokeWidth={5} strokeLinejoin="round" />
        <Ellipse cx={66} cy={100} rx={8} ry={5} fill="#FF9E8A" />
        <Ellipse cx={134} cy={100} rx={8} ry={5} fill="#FF9E8A" />
      </G>
    );
  }
  if (mood === 'rest') {
    return (
      <G>
        <Path d="M70 80 Q82 92 94 80" {...line} />
        <Path d="M106 80 Q118 92 130 80" {...line} />
        <Ellipse cx={100} cy={108} rx={6} ry={7} fill={INK} />
      </G>
    );
  }
  return (
    <G>
      <Ellipse cx={82} cy={80} rx={7} ry={9} fill={INK} />
      <Ellipse cx={118} cy={80} rx={7} ry={9} fill={INK} />
      <Circle cx={84.5} cy={76.5} r={2.6} fill="#fff" />
      <Circle cx={120.5} cy={76.5} r={2.6} fill="#fff" />
      <Path d="M86 102 Q100 114 114 102" {...line} />
    </G>
  );
}

function Arms({ mood }: { mood: MoodName }) {
  if (mood === 'due') return <><Path d="M52 120 L22 84" {...line} /><Path d="M148 120 L178 84" {...line} /></>;
  if (mood === 'done') return <><Path d="M52 116 Q26 104 24 74" {...line} /><Path d="M148 116 Q174 104 176 74" {...line} /></>;
  if (mood === 'rest') return <><Path d="M52 128 Q40 146 50 160" {...line} /><Path d="M148 128 Q160 146 150 160" {...line} /></>;
  return <><Path d="M52 126 Q32 138 30 158" {...line} /><Path d="M148 122 Q170 116 176 96" {...line} /></>;
}

function Extras({ mood }: { mood: MoodName }) {
  if (mood === 'due') {
    return (
      <G>
        <Path d="M14 56 L4 46" {...line} /><Path d="M8 76 L-4 76" {...line} />
        <Path d="M186 56 L196 46" {...line} /><Path d="M192 76 L204 76" {...line} />
      </G>
    );
  }
  if (mood === 'done') {
    const star = (x: number, y: number, s: number) => <Path d={`M${x} ${y - s} L${x + s * 0.3} ${y - s * 0.3} L${x + s} ${y} L${x + s * 0.3} ${y + s * 0.3} L${x} ${y + s} L${x - s * 0.3} ${y + s * 0.3} L${x - s} ${y} L${x - s * 0.3} ${y - s * 0.3} Z`} fill="#FFC93C" stroke={INK} strokeWidth={3} strokeLinejoin="round" />;
    return <G>{star(20, 40, 12)}{star(184, 36, 9)}{star(190, 130, 7)}</G>;
  }
  if (mood === 'rest') {
    return (
      <G>
        <Path d="M150 34 L168 34 L150 52 L168 52" {...line} strokeWidth={5} />
        <Path d="M174 8 L186 8 L174 20 L186 20" {...line} strokeWidth={4} />
      </G>
    );
  }
  return null;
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

  // Tarde: tiembla. Tomada: brinca. En espera y descanso: respira.
  const transform = mood === 'due'
    ? [{ rotate: a.interpolate({ inputRange: [0, 1], outputRange: ['-4deg', '4deg'] }) }]
    : mood === 'done'
      ? [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [0, -10] }) }]
      : [{ scaleY: a.interpolate({ inputRange: [0, 1], outputRange: [1, 1.03] }) }];

  return (
    <Animated.View style={{ width: size, height: size * 1.1, transform }}>
      <Svg width="100%" height="100%" viewBox="-6 0 212 220">
        <Defs><ClipPath id="body"><Rect x={52} y={22} width={96} height={166} rx={48} /></ClipPath></Defs>
        <Ellipse cx={100} cy={212} rx={46} ry={6} fill="rgba(0,0,0,0.14)" />
        <Path d="M84 184 L84 204 L72 204" {...line} />
        <Path d="M116 184 L116 204 L128 204" {...line} />
        <Arms mood={mood} />
        <G clipPath="url(#body)">
          <Rect x={52} y={22} width={96} height={166} fill="#FFFDF8" />
          <Rect x={52} y={132} width={96} height={60} fill={mood === 'rest' ? '#5856D6' : '#FF9500'} />
          <Path d="M66 70 Q66 40 92 34" stroke="#fff" strokeWidth={7} strokeLinecap="round" fill="none" opacity={0.9} />
        </G>
        <Path d="M52 132 L148 132" {...line} />
        <Rect x={52} y={22} width={96} height={166} rx={48} {...line} />
        <Face mood={mood} />
        <Extras mood={mood} />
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
