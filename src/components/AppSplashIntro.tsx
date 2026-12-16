import React, { useEffect } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, Ellipse, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { BRAND } from '../config/brand';
import { COLORS, MATH_FONT } from '../theme/tokens';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedLine = Animated.createAnimatedComponent(Line);
const AnimatedEllipse = Animated.createAnimatedComponent(Ellipse);

interface AppSplashIntroProps {
  onFinish: () => void;
}

const EASE_DRAW = Easing.bezier(0.22, 1, 0.36, 1);

export function AppSplashIntro({ onFinish }: AppSplashIntroProps) {
  const reducedMotion = useReducedMotion();

  const overlayOpacity = useSharedValue(1);
  const overlayScale = useSharedValue(1);
  const tileOpacity = useSharedValue(0);
  const tileScale = useSharedValue(0.88);
  const axesProgress = useSharedValue(0);
  const domeProgress = useSharedValue(0);
  const fillOpacity = useSharedValue(0);
  const sliceOpacity = useSharedValue(0);
  const textOpacity = useSharedValue(0);
  const textTranslateY = useSharedValue(10);

  useEffect(() => {
    if (reducedMotion) {
      tileOpacity.set(1);
      tileScale.set(1);
      textOpacity.set(1);
      textTranslateY.set(0);
      overlayOpacity.set(
        withDelay(
          650,
          withTiming(0, { duration: 240, easing: Easing.out(Easing.cubic) }, (done) => {
            if (done) scheduleOnRN(onFinish);
          })
        )
      );
      return;
    }

    tileOpacity.set(withTiming(1, { duration: 320, easing: EASE_DRAW }));
    tileScale.set(withTiming(1, { duration: 420, easing: EASE_DRAW }));

    axesProgress.set(withDelay(140, withTiming(1, { duration: 420, easing: EASE_DRAW })));
    domeProgress.set(withDelay(240, withTiming(1, { duration: 640, easing: EASE_DRAW })));
    fillOpacity.set(withDelay(620, withTiming(1, { duration: 380, easing: EASE_DRAW })));
    sliceOpacity.set(withDelay(740, withTiming(1, { duration: 340, easing: EASE_DRAW })));

    textOpacity.set(withDelay(860, withTiming(1, { duration: 360, easing: EASE_DRAW })));
    textTranslateY.set(withDelay(860, withTiming(0, { duration: 380, easing: EASE_DRAW })));

    overlayScale.set(withDelay(1520, withTiming(1.03, { duration: 320, easing: Easing.inOut(Easing.cubic) })));
    overlayOpacity.set(
      withDelay(
        1520,
        withTiming(0, { duration: 320, easing: Easing.inOut(Easing.cubic) }, (done) => {
          if (done) scheduleOnRN(onFinish);
        })
      )
    );
  }, [
    reducedMotion,
    overlayOpacity,
    overlayScale,
    tileOpacity,
    tileScale,
    axesProgress,
    domeProgress,
    fillOpacity,
    sliceOpacity,
    textOpacity,
    textTranslateY,
    onFinish,
  ]);

  const overlayStyle = useAnimatedStyle(() => ({
    opacity: overlayOpacity.get(),
    transform: [{ scale: overlayScale.get() }],
  }));

  const tileStyle = useAnimatedStyle(() => ({
    opacity: tileOpacity.get(),
    transform: [{ scale: tileScale.get() }],
  }));

  const textStyle = useAnimatedStyle(() => ({
    opacity: textOpacity.get(),
    transform: [{ translateY: textTranslateY.get() }],
  }));

  const zAxisProps = useAnimatedProps(() => ({
    strokeDashoffset: 112 * (1 - axesProgress.get()),
  }));

  const xyAxisProps = useAnimatedProps(() => ({
    strokeDashoffset: 68 * (1 - axesProgress.get()),
  }));

  const domeStrokeProps = useAnimatedProps(() => ({
    strokeDashoffset: 260 * (1 - domeProgress.get()),
  }));

  const domeFillProps = useAnimatedProps(() => ({
    fillOpacity: 0.72 * fillOpacity.get(),
  }));

  const sliceProps = useAnimatedProps(() => ({
    opacity: sliceOpacity.get(),
  }));

  return (
    <Animated.View style={[styles.overlay, overlayStyle]} pointerEvents="auto">
      <Animated.View style={[styles.tile, tileStyle]}>
        {reducedMotion ? (
          <Image
            source={require('../../assets/images/icon.png')}
            style={styles.staticIcon}
            resizeMode="cover"
          />
        ) : (
          <Svg width={132} height={132} viewBox="0 0 160 160">
            <Defs>
              <LinearGradient id="splashParaboloid" x1="0.2" y1="0" x2="0.8" y2="1">
                <Stop offset="0" stopColor="#7DD3FC" stopOpacity="0.95" />
                <Stop offset="0.55" stopColor="#0284C7" stopOpacity="0.85" />
                <Stop offset="1" stopColor="#6366F1" stopOpacity="0.65" />
              </LinearGradient>
            </Defs>

            <Rect x="4" y="4" width="152" height="152" rx="34" fill="#0B1222" stroke="rgba(148,163,184,0.18)" strokeWidth="1.5" />

            {/* 3D Coordinate Axes (Z, X, Y) */}
            <AnimatedLine
              x1="80"
              y1="132"
              x2="80"
              y2="20"
              stroke="#38BDF8"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeDasharray="112"
              animatedProps={zAxisProps}
            />
            <AnimatedLine
              x1="80"
              y1="116"
              x2="26"
              y2="138"
              stroke="#F87171"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeDasharray="68"
              animatedProps={xyAxisProps}
            />
            <AnimatedLine
              x1="80"
              y1="116"
              x2="134"
              y2="138"
              stroke="#34D399"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeDasharray="68"
              animatedProps={xyAxisProps}
            />

            {/* Paraboloid shaded volume fill */}
            <AnimatedPath
              d="M 38 116 Q 80 14 122 116 A 42 13 0 0 1 38 116 Z"
              fill="url(#splashParaboloid)"
              animatedProps={domeFillProps}
            />

            {/* Paraboloid wireframe silhouette */}
            <AnimatedPath
              d="M 38 116 Q 80 14 122 116"
              fill="none"
              stroke="#7DD3FC"
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray="260"
              animatedProps={domeStrokeProps}
            />

            {/* Base ellipse + amber slice plane */}
            <AnimatedEllipse
              cx="80"
              cy="116"
              rx="42"
              ry="13"
              fill="none"
              stroke="#38BDF8"
              strokeWidth="2"
              animatedProps={sliceProps}
            />
            <AnimatedEllipse
              cx="80"
              cy="78"
              rx="28"
              ry="9"
              fill="rgba(251, 146, 60, 0.35)"
              stroke="#FB923C"
              strokeWidth="2.4"
              animatedProps={sliceProps}
            />
          </Svg>
        )}
      </Animated.View>

      <Animated.View style={[styles.wordmarkWrap, textStyle]}>
        <View style={styles.brandRow}>
          <Text style={styles.brandText}>{BRAND.shortName}</Text>
          <View style={styles.badge3d}>
            <Text style={styles.badge3dText}>3D</Text>
          </View>
        </View>
        <Text style={styles.tagline}>Cálculo Vectorial · 100% Offline</Text>
        <Text style={styles.version}>v{BRAND.version}</Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 999,
    gap: 22,
  },
  tile: {
    width: 132,
    height: 132,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  staticIcon: {
    width: 132,
    height: 132,
    borderRadius: 34,
  },
  wordmarkWrap: {
    alignItems: 'center',
    gap: 6,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandText: {
    color: COLORS.text,
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  badge3d: {
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  badge3dText: {
    color: COLORS.primary,
    fontSize: 16,
    fontWeight: '800',
    fontFamily: MATH_FONT,
  },
  tagline: {
    color: COLORS.textSecondary,
    fontSize: 13.5,
    fontWeight: '600',
  },
  version: {
    color: COLORS.textSubtle,
    fontSize: 12,
    fontFamily: MATH_FONT,
    fontWeight: '600',
    marginTop: 2,
  },
});
