// NightSky.tsx
// The background on every screen: a deep night gradient, soft coloured
// "aurora" glows and a few twinkling stars.

import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useMemo } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { colors } from '../theme';

// A tiny "random" generator that gives the same stars every time.
function seeded(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

export default function NightSky({ tint }: { tint?: string }) {
  const { width, height } = useWindowDimensions();
  const stars = useMemo(() => {
    const rand = seeded(42);
    return Array.from({ length: 46 }, (_, i) => ({
      x: rand() * width,
      y: 60 + rand() * height * 0.7,
      r: rand() * 1.1 + 0.35,
      o: rand() * 0.5 + 0.25,
      twinkle: i % 6 === 0,
      delay: rand() * 3000,
    }));
  }, [width, height]);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <LinearGradient colors={[colors.skyTop, colors.skyMid, colors.skyBottom]} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFill} />

      {/* aurora glows */}
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient id="auroraA" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={tint ?? '#7B5CFF'} stopOpacity="0.28" />
            <Stop offset="1" stopColor={tint ?? '#7B5CFF'} stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="auroraB" cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor="#FF8FB1" stopOpacity="0.16" />
            <Stop offset="1" stopColor="#FF8FB1" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Circle cx={width * 0.15} cy={height * 0.18} r={width * 0.7} fill="url(#auroraA)" />
        <Circle cx={width * 0.95} cy={height * 0.9} r={width * 0.8} fill="url(#auroraB)" />
        {stars.filter((s) => !s.twinkle).map((s, i) => (
          <Circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#FFFFFF" opacity={s.o} />
        ))}
      </Svg>

      {stars.filter((s) => s.twinkle).map((s, i) => (
        <Twinkle key={i} x={s.x} y={s.y} delay={s.delay} />
      ))}
    </View>
  );
}

function Twinkle({ x, y, delay }: { x: number; y: number; delay: number }) {
  const v = useSharedValue(0.2);
  useEffect(() => {
    v.value = withDelay(delay, withRepeat(withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [v, delay]);
  const style = useAnimatedStyle(() => ({ opacity: v.value, transform: [{ scale: 0.6 + v.value * 0.6 }] }));
  return <Animated.View style={[{ position: 'absolute', left: x - 2, top: y - 2, width: 4, height: 4, borderRadius: 2, backgroundColor: '#FFFFFF' }, style]} />;
}
