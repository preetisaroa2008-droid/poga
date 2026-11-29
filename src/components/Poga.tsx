// Poga.tsx
// Poga, the character. A soft glowing jelly blob with a face that changes
// with your mood: its colour, eyes, eyebrows, mouth, the way it floats,
// and little extras like tears, sparkles or "z z z".
//
// Everything moves with react-native-reanimated (smooth 60fps animation)
// and is drawn with react-native-svg. Both work in Expo Go.

import { useEffect, useState } from 'react';
import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  SharedValue,
  cancelAnimation,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, G, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { EMOTIONS, EmotionId } from '../logic/emotions';
import type { PogaFace } from '../logic/pogaVoice';

export type PogaMood = EmotionId | PogaFace | 'idle' | 'listening' | 'thinking' | 'caring';

type Face = {
  eyeOpen: number; // 0 closed ... 1 normal ... 1.3 wide
  eyeSmile: number; // 0 round eyes, 1 happy "^ ^" eyes
  browTilt: number; // -1 angry ... +1 worried/sad
  browY: number; // move eyebrows up (-) or down (+)
  browOpacity: number;
  mouthCurve: number; // -1 frown ... +1 big smile
  mouthOpen: number; // 0 closed ... 1 wide open
  mouthWidth: number;
  blush: number;
  lookX: number;
  lookY: number;
  squash: number; // 1 normal, <1 flatter (tired), >1 taller (excited)
};

const BASE: Face = {
  eyeOpen: 1, eyeSmile: 0, browTilt: 0, browY: 0, browOpacity: 0, mouthCurve: 0.5,
  mouthOpen: 0, mouthWidth: 14, blush: 0.35, lookX: 0, lookY: 0, squash: 1,
};

const FACES: Record<PogaMood, Partial<Face>> = {
  idle: {},
  neutral: {},
  listening: { eyeOpen: 1.12, browTilt: 0.25, browY: -2, browOpacity: 0.55, mouthCurve: 0.3, mouthOpen: 0.12, mouthWidth: 9, lookY: 2.5 },
  thinking: { eyeOpen: 0.95, lookX: 3.5, lookY: -3.5, browTilt: 0.35, browOpacity: 0.6, mouthCurve: 0.05, mouthWidth: 7 },
  caring: { eyeOpen: 0.78, eyeSmile: 0.25, browTilt: 0.55, browOpacity: 0.6, mouthCurve: 0.3, mouthWidth: 12, blush: 0.45 },
  happy: { eyeSmile: 1, mouthCurve: 1, mouthOpen: 0.55, mouthWidth: 18, blush: 0.75, squash: 1.02 },
  excited: { eyeOpen: 1.28, mouthCurve: 1, mouthOpen: 1, mouthWidth: 20, blush: 0.85, browY: -3, browOpacity: 0.5, squash: 1.05 },
  grateful: { eyeSmile: 1, mouthCurve: 0.8, mouthOpen: 0.15, mouthWidth: 14, blush: 1 },
  calm: { eyeOpen: 0.4, eyeSmile: 0.55, mouthCurve: 0.6, mouthWidth: 13, blush: 0.45 },
  tired: { eyeOpen: 0.32, browTilt: 0.35, browY: 2, browOpacity: 0.45, mouthCurve: -0.1, mouthOpen: 0.3, mouthWidth: 8, blush: 0.1, lookY: 2, squash: 0.94 },
  sad: { eyeOpen: 0.88, browTilt: 1, browOpacity: 1, mouthCurve: -0.8, mouthOpen: 0.08, mouthWidth: 12, blush: 0.2, lookY: 3, squash: 0.97 },
  lonely: { eyeOpen: 0.72, browTilt: 0.8, browOpacity: 0.85, mouthCurve: -0.5, mouthWidth: 10, blush: 0.15, lookX: -3, lookY: 3, squash: 0.97 },
  anxious: { eyeOpen: 1.18, browTilt: 0.8, browY: -2, browOpacity: 1, mouthCurve: -0.35, mouthOpen: 0.25, mouthWidth: 12, blush: 0.2 },
  angry: { eyeOpen: 0.72, browTilt: -1, browY: 1, browOpacity: 1, mouthCurve: -0.65, mouthOpen: 0.15, mouthWidth: 14, blush: 0, squash: 0.98 },
  hello: { eyeSmile: 1, mouthCurve: 1, mouthOpen: 0.7, mouthWidth: 18, blush: 0.8, browY: -3, browOpacity: 0.5, squash: 1.04 },
  laughing: { eyeSmile: 1, mouthCurve: 1, mouthOpen: 1, mouthWidth: 21, blush: 0.95, browY: -2, browOpacity: 0.45, squash: 1.03 },
  love: { eyeSmile: 0.9, mouthCurve: 0.9, mouthOpen: 0.2, mouthWidth: 13, blush: 1, lookY: 1 },
  surprised: { eyeOpen: 1.38, browY: -5, browTilt: 0.15, browOpacity: 0.9, mouthCurve: 0, mouthOpen: 0.95, mouthWidth: 9, blush: 0.4, squash: 1.07 },
};

// How Poga floats around in each mood: [height in px, time for one float].
const MOTION: Record<PogaMood, { amp: number; dur: number; wobble: number; wobbleDur: number }> = {
  idle: { amp: 6, dur: 1900, wobble: 1.5, wobbleDur: 2600 },
  neutral: { amp: 6, dur: 1900, wobble: 1.5, wobbleDur: 2600 },
  listening: { amp: 3, dur: 1500, wobble: 2.5, wobbleDur: 2200 },
  thinking: { amp: 4, dur: 1200, wobble: 4, wobbleDur: 900 },
  caring: { amp: 4, dur: 2400, wobble: 1.5, wobbleDur: 3200 },
  happy: { amp: 9, dur: 900, wobble: 3, wobbleDur: 1200 },
  excited: { amp: 16, dur: 360, wobble: 4, wobbleDur: 500 },
  grateful: { amp: 7, dur: 1500, wobble: 2.5, wobbleDur: 2000 },
  calm: { amp: 5, dur: 2800, wobble: 1, wobbleDur: 3600 },
  tired: { amp: 3, dur: 3000, wobble: 4, wobbleDur: 3400 },
  sad: { amp: 2.5, dur: 2600, wobble: 1, wobbleDur: 3000 },
  lonely: { amp: 2.5, dur: 2800, wobble: 1.5, wobbleDur: 3200 },
  anxious: { amp: 3, dur: 700, wobble: 2.2, wobbleDur: 110 },
  angry: { amp: 3, dur: 500, wobble: 1.6, wobbleDur: 90 },
  hello: { amp: 10, dur: 600, wobble: 6, wobbleDur: 380 },
  laughing: { amp: 7, dur: 220, wobble: 4, wobbleDur: 160 },
  love: { amp: 6, dur: 1600, wobble: 3, wobbleDur: 1400 },
  surprised: { amp: 4, dur: 900, wobble: 1, wobbleDur: 1800 },
};

// Which way Poga tilts its head in each mood (degrees). A tilted head reads
// as curious, caring or sad much more clearly than the face alone.
const TILT: Partial<Record<PogaMood, number>> = {
  listening: -6,
  thinking: 9,
  caring: 7,
  tired: 8,
  sad: 6,
  lonely: -7,
  grateful: -4,
  calm: 3,
  hello: -8,
  love: 6,
};

// Moods where Poga is relaxed enough to look around and fidget.
const RESTLESS = new Set<PogaMood>(['idle', 'neutral', 'listening', 'calm', 'happy', 'grateful', 'caring', 'love']);

const MOOD_COLORS: Partial<Record<PogaMood, string>> = {
  idle: '#B8A6FF',
  listening: '#B8A6FF',
  thinking: '#A9B6FF',
  caring: '#F2B8D8',
  hello: '#FFD27A',
  laughing: '#FFD27A',
  love: '#FF9EC4',
  surprised: '#8FE3FF',
};

export function colorForMood(mood: PogaMood): string {
  return MOOD_COLORS[mood] ?? EMOTIONS[mood as EmotionId].color;
}

const AEllipse = Animated.createAnimatedComponent(Ellipse);
const APath = Animated.createAnimatedComponent(Path);
const ACircle = Animated.createAnimatedComponent(Circle);

const INK = '#1E1236';
const SPRING = { damping: 15, stiffness: 120, mass: 0.9 };

type Props = {
  mood: PogaMood;
  size?: number;
  /** 0..1 microphone loudness, makes Poga pulse while you talk */
  level?: SharedValue<number>;
  /** true while Poga is "speaking" its reply */
  talking?: boolean;
  /** change this number to make Poga do a happy little jump */
  bounceKey?: number;
  /** true while you're talking: Poga nods along now and then */
  nodding?: boolean;
  /** tap Poga to make it giggle (default true) */
  tappable?: boolean;
};

export default function Poga({ mood, size = 220, level, talking = false, bounceKey = 0, nodding = false, tappable = true }: Props) {
  const face = { ...BASE, ...FACES[mood] };
  const color = colorForMood(mood);

  // --- One animated value for each part of the face. -----------------------
  const eyeOpen = useSharedValue(face.eyeOpen);
  const eyeSmile = useSharedValue(face.eyeSmile);
  const browTilt = useSharedValue(face.browTilt);
  const browY = useSharedValue(face.browY);
  const browOpacity = useSharedValue(face.browOpacity);
  const mouthCurve = useSharedValue(face.mouthCurve);
  const mouthOpen = useSharedValue(face.mouthOpen);
  const mouthWidth = useSharedValue(face.mouthWidth);
  const blush = useSharedValue(face.blush);
  const lookX = useSharedValue(face.lookX);
  const lookY = useSharedValue(face.lookY);
  const squash = useSharedValue(face.squash);
  const bodyColor = useSharedValue(color);

  const blink = useSharedValue(1);
  const float = useSharedValue(0);
  const wobble = useSharedValue(0);
  const pop = useSharedValue(1);
  const talk = useSharedValue(0);
  const tilt = useSharedValue(TILT[mood] ?? 0);
  const glanceX = useSharedValue(0); // quick looks around, on top of the mood's gaze
  const glanceY = useSharedValue(0);
  const browLift = useSharedValue(0); // a curious eyebrow raise
  const nod = useSharedValue(0);
  const giggle = useSharedValue(0); // 0..1, when you tap Poga

  // Move every part towards the new mood's face.
  useEffect(() => {
    eyeOpen.value = withSpring(face.eyeOpen, SPRING);
    eyeSmile.value = withSpring(face.eyeSmile, SPRING);
    browTilt.value = withSpring(face.browTilt, SPRING);
    browY.value = withSpring(face.browY, SPRING);
    browOpacity.value = withTiming(face.browOpacity, { duration: 300 });
    mouthCurve.value = withSpring(face.mouthCurve, SPRING);
    mouthOpen.value = withSpring(face.mouthOpen, SPRING);
    mouthWidth.value = withSpring(face.mouthWidth, SPRING);
    blush.value = withTiming(face.blush, { duration: 500 });
    lookX.value = withSpring(face.lookX, SPRING);
    lookY.value = withSpring(face.lookY, SPRING);
    squash.value = withSpring(face.squash, SPRING);
    bodyColor.value = withTiming(color, { duration: 700 });
    tilt.value = withSpring(TILT[mood] ?? 0, { damping: 12, stiffness: 90 });
    // a little squish whenever the feeling changes, so you notice it
    if (mood === 'hello') {
      // two happy hops, like a wave
      pop.value = withSequence(
        withSpring(1.12, { damping: 5, stiffness: 300 }), withSpring(0.96, { damping: 8, stiffness: 300 }),
        withSpring(1.1, { damping: 5, stiffness: 300 }), withSpring(1, { damping: 9, stiffness: 180 }),
      );
    } else if (mood === 'surprised') {
      pop.value = withSequence(withSpring(1.15, { damping: 4, stiffness: 400 }), withSpring(1, { damping: 10, stiffness: 160 }));
    } else {
      pop.value = withSequence(withTiming(0.93, { duration: 110 }), withSpring(1, { damping: 7, stiffness: 220 }));
    }

    const m = MOTION[mood];
    float.value = withRepeat(withTiming(-m.amp, { duration: m.dur, easing: Easing.inOut(Easing.sin) }), -1, true);
    wobble.value = withSequence(
      withTiming(-m.wobble, { duration: m.wobbleDur / 2 }),
      withRepeat(withTiming(m.wobble, { duration: m.wobbleDur, easing: Easing.inOut(Easing.sin) }), -1, true),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mood]);

  // Blink every few seconds, like a real face.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const loop = () => {
      blink.value = withSequence(withTiming(0.08, { duration: 70 }), withTiming(1, { duration: 130 }));
      timer = setTimeout(loop, 2200 + Math.random() * 3200);
    };
    timer = setTimeout(loop, 1500);
    return () => clearTimeout(timer);
  }, [blink]);

  // Little bits of life: looking around, raising an eyebrow, a tiny hop.
  useEffect(() => {
    if (!RESTLESS.has(mood) || talking) return;
    let timer: ReturnType<typeof setTimeout>;
    const act = () => {
      const r = Math.random();
      if (r < 0.45) {
        // glance somewhere, then look back
        const gx = (Math.random() * 2 - 1) * 5;
        const gy = (Math.random() * 2 - 1) * 3;
        glanceX.value = withSequence(withSpring(gx, SPRING), withDelay(700 + Math.random() * 900, withSpring(0, SPRING)));
        glanceY.value = withSequence(withSpring(gy, SPRING), withDelay(700 + Math.random() * 900, withSpring(0, SPRING)));
      } else if (r < 0.65) {
        // curious eyebrow raise with a head tilt
        browLift.value = withSequence(withSpring(1, SPRING), withDelay(900, withSpring(0, SPRING)));
        const base = TILT[mood] ?? 0;
        tilt.value = withSequence(withSpring(base + (Math.random() < 0.5 ? -8 : 8), SPRING), withDelay(900, withSpring(base, SPRING)));
      } else if (r < 0.8) {
        // double blink
        blink.value = withSequence(
          withTiming(0.08, { duration: 60 }), withTiming(1, { duration: 90 }),
          withTiming(0.08, { duration: 60 }), withTiming(1, { duration: 110 }),
        );
      } else {
        // tiny happy hop
        pop.value = withSequence(withSpring(1.07, { damping: 6, stiffness: 300 }), withSpring(1, { damping: 9, stiffness: 180 }));
      }
      timer = setTimeout(act, 2200 + Math.random() * 2600);
    };
    timer = setTimeout(act, 1200 + Math.random() * 1500);
    return () => clearTimeout(timer);
  }, [mood, talking, glanceX, glanceY, browLift, tilt, blink, pop]);

  // Nod along while you talk, like someone who's really listening.
  useEffect(() => {
    if (!nodding) return;
    let timer: ReturnType<typeof setTimeout>;
    const loop = () => {
      nod.value = withSequence(
        withTiming(5, { duration: 160, easing: Easing.out(Easing.quad) }),
        withTiming(0, { duration: 220 }),
        withTiming(3.5, { duration: 150 }),
        withTiming(0, { duration: 240 }),
      );
      timer = setTimeout(loop, 1800 + Math.random() * 1800);
    };
    timer = setTimeout(loop, 900);
    return () => clearTimeout(timer);
  }, [nodding, nod]);

  // Tap Poga: it squishes and giggles.
  const onTap = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    giggle.value = withSequence(withTiming(1, { duration: 120 }), withDelay(900, withTiming(0, { duration: 300 })));
    pop.value = withSequence(withTiming(0.86, { duration: 90 }), withSpring(1.08, { damping: 5, stiffness: 260 }), withSpring(1, { damping: 10, stiffness: 160 }));
    wobble.value = withSequence(
      withTiming(-7, { duration: 80 }), withTiming(7, { duration: 110 }), withTiming(-4, { duration: 100 }),
      withTiming(0, { duration: 120 }),
      withRepeat(withTiming(MOTION[mood].wobble, { duration: MOTION[mood].wobbleDur, easing: Easing.inOut(Easing.sin) }), -1, true),
    );
  };

  // Little jump when Poga reacts.
  useEffect(() => {
    if (bounceKey === 0) return;
    pop.value = withSequence(withSpring(1.14, { damping: 6, stiffness: 260 }), withSpring(1, { damping: 9, stiffness: 160 }));
  }, [bounceKey, pop]);

  // Mouth moves while Poga is talking.
  useEffect(() => {
    if (talking) {
      talk.value = withRepeat(
        withSequence(withTiming(0.7, { duration: 110 }), withTiming(0.15, { duration: 120 }), withTiming(0.5, { duration: 90 }), withTiming(0.05, { duration: 140 })),
        -1,
        false,
      );
    } else {
      cancelAnimation(talk);
      talk.value = withTiming(0, { duration: 150 });
    }
  }, [talking, talk]);

  // --- Whole-body movement. ------------------------------------------------
  const bodyWrapStyle = useAnimatedStyle(() => {
    const voice = level ? level.value : 0;
    const s = pop.value * (1 + voice * 0.07);
    return {
      transform: [
        { translateY: float.value + nod.value },
        { rotate: `${wobble.value + tilt.value}deg` },
        { scaleX: s * (2 - squash.value) },
        { scaleY: s * squash.value },
      ],
    };
  });
  const bodyColorStyle = useAnimatedStyle(() => ({ backgroundColor: bodyColor.value }));
  const shadowStyle = useAnimatedStyle(() => ({
    transform: [{ scaleX: 1 + float.value / 60 }],
    opacity: 0.75 + float.value / 40,
  }));
  const tuftStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${wobble.value * 4}deg` }] }));

  // --- Face parts. ---------------------------------------------------------
  const eye = (cx: number) =>
    // eslint-disable-next-line react-hooks/rules-of-hooks
    useAnimatedProps(() => ({
      cx: cx + lookX.value + glanceX.value,
      cy: 44 + lookY.value + glanceY.value,
      ry: Math.max(0.4, 8 * (eyeOpen.value + browLift.value * 0.12) * blink.value),
      opacity: 1 - Math.max(eyeSmile.value, giggle.value),
    }));
  const shine = (cx: number, r: number, dx: number, dy: number) =>
    // eslint-disable-next-line react-hooks/rules-of-hooks
    useAnimatedProps(() => ({
      cx: cx + lookX.value + glanceX.value + dx,
      cy: 44 + lookY.value + glanceY.value + dy * eyeOpen.value,
      r: r * Math.min(1, eyeOpen.value * blink.value * 1.6),
      opacity: 1 - Math.max(eyeSmile.value, giggle.value),
    }));
  const happyEye = (cx: number) =>
    // eslint-disable-next-line react-hooks/rules-of-hooks
    useAnimatedProps(() => {
      const y = 45 + lookY.value * 0.5;
      return { d: `M ${cx - 6.5} ${y + 2} Q ${cx} ${y - 7} ${cx + 6.5} ${y + 2}`, opacity: Math.max(eyeSmile.value, giggle.value) };
    });
  const brow = (side: -1 | 1) =>
    // eslint-disable-next-line react-hooks/rules-of-hooks
    useAnimatedProps(() => {
      const cx = side === -1 ? 35 : 65;
      const by = 30 + browY.value - (eyeOpen.value - 1) * 4 - browLift.value * 3.5;
      const outerX = cx + side * 7;
      const innerX = cx - side * 7;
      const t = browTilt.value * 2.6;
      return {
        d: `M ${outerX} ${by + t} Q ${cx} ${by - 1.5} ${innerX} ${by - t}`,
        opacity: Math.max(browOpacity.value, browLift.value * 0.7),
      };
    });

  const leftEye = eye(35);
  const rightEye = eye(65);
  const leftShine = shine(35, 2.3, 2, -3);
  const rightShine = shine(65, 2.3, 2, -3);
  const leftShine2 = shine(35, 1.1, -2.2, 2.5);
  const rightShine2 = shine(65, 1.1, -2.2, 2.5);
  const leftHappy = happyEye(35);
  const rightHappy = happyEye(65);
  const leftBrow = brow(-1);
  const rightBrow = brow(1);

  const mouthProps = useAnimatedProps(() => {
    const w = mouthWidth.value / 2;
    const y = 61;
    const curve = (mouthCurve.value + (1 - mouthCurve.value) * giggle.value) * 7;
    const open = Math.max(mouthOpen.value, talk.value, giggle.value * 0.75) * 11;
    return {
      d: `M ${50 - w} ${y} Q 50 ${y + curve} ${50 + w} ${y} Q 50 ${y + curve + open} ${50 - w} ${y} Z`,
    };
  });
  const blushProps = useAnimatedProps(() => ({ opacity: Math.min(1, blush.value + giggle.value * 0.6) * 0.55 }));

  const bodyW = size;
  const bodyH = size * 0.92;

  return (
    <View style={{ width: size * 1.5, height: size * 1.45, alignItems: 'center', justifyContent: 'center' }}>
      <Glow color={color} size={size * 1.55} />

      {/* soft shadow on the "floor" */}
      <Animated.View style={[styles.floorShadow, { width: size * 0.8, height: size * 0.14, top: (size * 1.45) / 2 + bodyH / 2 - size * 0.04 }, shadowStyle]}>
        <Svg width="100%" height="100%" viewBox="0 0 100 20" preserveAspectRatio="none">
          <Defs>
            <RadialGradient id="floor" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor="#05030F" stopOpacity="0.85" />
              <Stop offset="1" stopColor="#05030F" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Ellipse cx="50" cy="10" rx="50" ry="10" fill="url(#floor)" />
        </Svg>
      </Animated.View>

      <Pressable onPress={tappable ? onTap : undefined} disabled={!tappable} accessibilityLabel="Poga">
      <Animated.View style={[{ width: bodyW, height: bodyH, alignItems: 'center' }, bodyWrapStyle]}>
        {/* little antenna on top */}
        <Animated.View style={[styles.tuftWrap, { top: -size * 0.13, height: size * 0.2 }, tuftStyle]}>
          <Animated.View style={[styles.tuftBall, { width: size * 0.085, height: size * 0.085, borderRadius: size }, bodyColorStyle]}>
            <View style={styles.tuftShine} />
          </Animated.View>
          <Animated.View style={[styles.tuftStem, { height: size * 0.11 }, bodyColorStyle]} />
        </Animated.View>

        {/* the body */}
        <Animated.View
          style={[
            styles.body,
            {
              width: bodyW,
              height: bodyH,
              borderTopLeftRadius: bodyW * 0.5,
              borderTopRightRadius: bodyW * 0.5,
              borderBottomLeftRadius: bodyW * 0.44,
              borderBottomRightRadius: bodyW * 0.44,
            },
            bodyColorStyle,
          ]}
        >
          {/* light and shade that make it look round and glossy */}
          <Svg width="100%" height="100%" viewBox="0 0 100 92" preserveAspectRatio="none" style={StyleSheet.absoluteFill}>
            <Defs>
              <RadialGradient id="shade" cx="45%" cy="38%" r="68%">
                <Stop offset="0.55" stopColor="#140A30" stopOpacity="0" />
                <Stop offset="1" stopColor="#140A30" stopOpacity="0.42" />
              </RadialGradient>
              <RadialGradient id="light" cx="34%" cy="24%" r="52%">
                <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.7" />
                <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
              </RadialGradient>
              <RadialGradient id="rim" cx="50%" cy="108%" r="45%">
                <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.28" />
                <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Rect x="0" y="0" width="100" height="92" fill="url(#light)" />
            <Rect x="0" y="0" width="100" height="92" fill="url(#shade)" />
            <Rect x="0" y="0" width="100" height="92" fill="url(#rim)" />
            <Ellipse cx="29" cy="18" rx="9" ry="5" fill="#FFFFFF" opacity={0.75} transform="rotate(-28 29 18)" />
            <Circle cx="41" cy="12.5" r="1.8" fill="#FFFFFF" opacity={0.7} />
          </Svg>

          {/* the face */}
          <Svg width="100%" height="100%" viewBox="0 0 100 92" style={StyleSheet.absoluteFill}>
            <G>
              <AEllipse animatedProps={blushProps} cx="22" cy="57" rx="7.5" ry="4.2" fill="#FF6E9C" />
              <AEllipse animatedProps={blushProps} cx="78" cy="57" rx="7.5" ry="4.2" fill="#FF6E9C" />

              <APath animatedProps={leftBrow} stroke={INK} strokeWidth={2.8} strokeLinecap="round" fill="none" />
              <APath animatedProps={rightBrow} stroke={INK} strokeWidth={2.8} strokeLinecap="round" fill="none" />

              <AEllipse animatedProps={leftEye} rx="6.6" fill={INK} />
              <AEllipse animatedProps={rightEye} rx="6.6" fill={INK} />
              <ACircle animatedProps={leftShine} fill="#FFFFFF" />
              <ACircle animatedProps={rightShine} fill="#FFFFFF" />
              <ACircle animatedProps={leftShine2} fill="#FFFFFF" />
              <ACircle animatedProps={rightShine2} fill="#FFFFFF" />
              <APath animatedProps={leftHappy} stroke={INK} strokeWidth={3.4} strokeLinecap="round" fill="none" />
              <APath animatedProps={rightHappy} stroke={INK} strokeWidth={3.4} strokeLinecap="round" fill="none" />

              <APath animatedProps={mouthProps} fill="#3A1C4F" stroke={INK} strokeWidth={2.6} strokeLinejoin="round" />
            </G>
          </Svg>
        </Animated.View>
      </Animated.View>
      </Pressable>

      <Extras mood={mood} size={size} />
    </View>
  );
}

// ---------------------------------------------------------------------------
// The soft coloured glow behind Poga. Two layers cross-fade when the colour
// changes, so it always looks smooth.
// ---------------------------------------------------------------------------
function Glow({ color, size }: { color: string; size: number }) {
  const [layers, setLayers] = useState<[string, string]>([color, color]);
  const [front, setFront] = useState<0 | 1>(0);
  const fade = useSharedValue(0); // 0 = layer A visible, 1 = layer B visible
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (color === layers[front]) return;
    const next = front === 0 ? 1 : 0;
    setLayers((old) => {
      const copy: [string, string] = [...old];
      copy[next] = color;
      return copy;
    });
    setFront(next);
    fade.value = withTiming(next, { duration: 800 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [color]);

  useEffect(() => {
    pulse.value = withRepeat(withTiming(1.08, { duration: 2600, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [pulse]);

  const aStyle = useAnimatedStyle(() => ({ opacity: 1 - fade.value, transform: [{ scale: pulse.value }] }));
  const bStyle = useAnimatedStyle(() => ({ opacity: fade.value, transform: [{ scale: pulse.value }] }));

  return (
    <>
      {[aStyle, bStyle].map((style, i) => (
        <Animated.View key={i} style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }, style]} pointerEvents="none">
          <Svg width={size} height={size}>
            <Defs>
              <RadialGradient id={`glow${i}`} cx="50%" cy="50%" r="50%">
                <Stop offset="0" stopColor={layers[i]} stopOpacity="0.55" />
                <Stop offset="0.45" stopColor={layers[i]} stopOpacity="0.18" />
                <Stop offset="1" stopColor={layers[i]} stopOpacity="0" />
              </RadialGradient>
            </Defs>
            <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={`url(#glow${i})`} />
          </Svg>
        </Animated.View>
      ))}
    </>
  );
}

// ---------------------------------------------------------------------------
// Little extras: tears, sparkles, "z z z", hearts, sweat drops...
// ---------------------------------------------------------------------------
function Extras({ mood, size }: { mood: PogaMood; size: number }) {
  const s = size / 220; // everything below is designed for a 220px Poga
  const at = (left: number, top: number) => ({ position: 'absolute' as const, left: size * 0.25 + left * s, top: size * 0.26 + top * s });

  switch (mood) {
    case 'happy':
    case 'excited':
      return (
        <Animated.View key={mood} entering={FadeIn} exiting={FadeOut} style={StyleSheet.absoluteFill} pointerEvents="none">
          <Twinkle style={at(-30, -10)} size={22 * s} delay={0} />
          <Twinkle style={at(225, 10)} size={16 * s} delay={400} />
          <Twinkle style={at(205, -40)} size={12 * s} delay={800} />
          {mood === 'excited' && <Twinkle style={at(-10, 150)} size={14 * s} delay={200} />}
        </Animated.View>
      );
    case 'hello':
    case 'laughing':
      return (
        <Animated.View key={mood} entering={FadeIn} exiting={FadeOut} style={StyleSheet.absoluteFill} pointerEvents="none">
          <Twinkle style={at(-25, 0)} size={20 * s} delay={0} />
          <Twinkle style={at(220, -20)} size={18 * s} delay={250} />
          <Twinkle style={at(230, 120)} size={12 * s} delay={500} />
          <Twinkle style={at(-20, 140)} size={13 * s} delay={700} />
        </Animated.View>
      );
    case 'love':
      return (
        <Animated.View key={mood} entering={FadeIn} exiting={FadeOut} style={StyleSheet.absoluteFill} pointerEvents="none">
          <FloatUp style={at(205, 10)} delay={0}><Heart size={22 * s} /></FloatUp>
          <FloatUp style={at(-20, 30)} delay={600}><Heart size={18 * s} /></FloatUp>
          <FloatUp style={at(190, 90)} delay={1200}><Heart size={14 * s} /></FloatUp>
        </Animated.View>
      );
    case 'surprised':
      return (
        <Animated.View key={mood} entering={FadeIn} exiting={FadeOut} style={[at(200, -35)]} pointerEvents="none">
          <Exclaim size={34 * s} />
        </Animated.View>
      );
    case 'grateful':
      return (
        <Animated.View key={mood} entering={FadeIn} exiting={FadeOut} style={StyleSheet.absoluteFill} pointerEvents="none">
          <FloatUp style={at(200, 0)} delay={0}><Heart size={20 * s} /></FloatUp>
          <FloatUp style={at(-15, 20)} delay={900}><Heart size={15 * s} /></FloatUp>
        </Animated.View>
      );
    case 'tired':
      return (
        <Animated.View key={mood} entering={FadeIn} exiting={FadeOut} style={StyleSheet.absoluteFill} pointerEvents="none">
          <FloatUp style={at(190, -10)} delay={0} drift={14}><Zed size={22 * s} /></FloatUp>
          <FloatUp style={at(205, -25)} delay={1000} drift={14}><Zed size={16 * s} /></FloatUp>
          <FloatUp style={at(215, -35)} delay={2000} drift={14}><Zed size={12 * s} /></FloatUp>
        </Animated.View>
      );
    case 'sad':
    case 'lonely':
      return (
        <Animated.View key={mood} entering={FadeIn} exiting={FadeOut} style={StyleSheet.absoluteFill} pointerEvents="none">
          <Tear style={at(52, 72)} size={12 * s} delay={300} />
          {mood === 'sad' && <Tear style={at(145, 72)} size={10 * s} delay={1500} />}
        </Animated.View>
      );
    case 'anxious':
      return (
        <Animated.View key={mood} entering={FadeIn} exiting={FadeOut} style={StyleSheet.absoluteFill} pointerEvents="none">
          <Tear style={at(185, 15)} size={14 * s} delay={0} color="#BFE3FF" />
        </Animated.View>
      );
    case 'angry':
      return (
        <Animated.View key={mood} entering={FadeIn} exiting={FadeOut} style={[at(190, -20)]} pointerEvents="none">
          <Throb size={30 * s} />
        </Animated.View>
      );
    case 'thinking':
      return (
        <Animated.View key={mood} entering={FadeIn} exiting={FadeOut} style={[at(165, -40), { flexDirection: 'row', gap: 6 * s }]} pointerEvents="none">
          {[0, 1, 2].map((i) => (
            <Dot key={i} delay={i * 180} size={9 * s} />
          ))}
        </Animated.View>
      );
    default:
      return null;
  }
}

function Twinkle({ style, size, delay }: { style: object; size: number; delay: number }) {
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(delay, withRepeat(withSequence(withTiming(1, { duration: 500 }), withTiming(0.2, { duration: 700 })), -1, false));
  }, [v, delay]);
  const anim = useAnimatedStyle(() => ({ opacity: v.value, transform: [{ scale: 0.6 + v.value * 0.5 }, { rotate: `${v.value * 30}deg` }] }));
  return (
    <Animated.View style={[style, anim]}>
      <Svg width={size} height={size} viewBox="0 0 20 20">
        <Path d="M10 0 C11 7 13 9 20 10 C13 11 11 13 10 20 C9 13 7 11 0 10 C7 9 9 7 10 0 Z" fill="#FFF4C7" />
      </Svg>
    </Animated.View>
  );
}

function FloatUp({ style, delay, children, drift = 0 }: { style: object; delay: number; children: React.ReactNode; drift?: number }) {
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(delay, withRepeat(withTiming(1, { duration: 2800, easing: Easing.out(Easing.quad) }), -1, false));
  }, [v, delay]);
  const anim = useAnimatedStyle(() => ({
    opacity: v.value < 0.15 ? v.value / 0.15 : 1 - (v.value - 0.15) / 0.85,
    transform: [{ translateY: -v.value * 50 }, { translateX: v.value * drift }, { scale: 0.7 + v.value * 0.4 }],
  }));
  return <Animated.View style={[style, anim]}>{children}</Animated.View>;
}

function Exclaim({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M12 3v11" stroke="#FFF4C7" strokeWidth={3.4} strokeLinecap="round" />
      <Circle cx="12" cy="20" r="2" fill="#FFF4C7" />
    </Svg>
  );
}

function Heart({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.1 0 3.6 1.2 5.3 3.1 1.7-1.9 3.2-3.1 5.3-3.1 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z" fill="#FF8DB5" />
    </Svg>
  );
}

function Zed({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20">
      <Path d="M4 4 H16 L4 16 H16" stroke="#DCE0FF" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

function Tear({ style, size, delay, color = '#A8D4FF' }: { style: object; size: number; delay: number; color?: string }) {
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(delay, withRepeat(withTiming(1, { duration: 2200, easing: Easing.in(Easing.quad) }), -1, false));
  }, [v, delay]);
  const anim = useAnimatedStyle(() => ({
    opacity: v.value < 0.1 ? v.value * 10 : 1 - v.value,
    transform: [{ translateY: v.value * 34 }, { scale: 0.6 + Math.min(v.value * 2, 0.4) }],
  }));
  return (
    <Animated.View style={[style, anim]}>
      <Svg width={size} height={size * 1.4} viewBox="0 0 10 14">
        <Path d="M5 0 C7 4 10 7 10 9.5 A5 5 0 0 1 0 9.5 C0 7 3 4 5 0 Z" fill={color} />
        <Circle cx="3.4" cy="9.2" r="1.3" fill="#FFFFFF" opacity={0.8} />
      </Svg>
    </Animated.View>
  );
}

function Throb({ size }: { size: number }) {
  const v = useSharedValue(1);
  useEffect(() => {
    v.value = withRepeat(withSequence(withTiming(1.25, { duration: 180 }), withTiming(0.9, { duration: 260 })), -1, false);
  }, [v]);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: v.value }] }));
  return (
    <Animated.View style={anim}>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        {[0, 90, 180, 270].map((r) => (
          <Path key={r} d="M9 3 Q12 9 15 3" stroke="#FF5A6E" strokeWidth={2.8} strokeLinecap="round" fill="none" transform={`rotate(${r} 12 12)`} />
        ))}
      </Svg>
    </Animated.View>
  );
}

function Dot({ delay, size }: { delay: number; size: number }) {
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = withDelay(delay, withRepeat(withSequence(withTiming(1, { duration: 300 }), withTiming(0, { duration: 300 })), -1, false));
  }, [v, delay]);
  const anim = useAnimatedStyle(() => ({ opacity: 0.35 + v.value * 0.65, transform: [{ translateY: -v.value * 5 }] }));
  return <Animated.View style={[{ width: size, height: size, borderRadius: size, backgroundColor: '#E8E2FF' }, anim]} />;
}

const styles = StyleSheet.create({
  body: {
    overflow: 'hidden',
  },
  floorShadow: {
    position: 'absolute',
  },
  tuftWrap: {
    position: 'absolute',
    alignItems: 'center',
    transformOrigin: 'bottom',
  },
  tuftBall: {
    overflow: 'hidden',
  },
  tuftShine: {
    position: 'absolute',
    top: '18%',
    left: '22%',
    width: '35%',
    height: '28%',
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.75)',
  },
  tuftStem: {
    width: 3.5,
    borderRadius: 2,
    opacity: 0.85,
  },
});
