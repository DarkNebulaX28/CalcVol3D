import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Polygon, Stop } from 'react-native-svg';
import { BRAND } from '../config/brand';
import { COLORS, MATH_FONT, RADII } from '../theme/tokens';

export interface BrandMarkProps {
  size?: number;
  showName?: boolean;
}

export function BrandMark({ size = 28, showName = true }: BrandMarkProps) {
  return (
    <View style={styles.row}>
      {BRAND.useCustomLogo ? (
        <Image
          source={require('../../assets/images/icon.png')}
          style={[
            styles.logoImg,
            { width: size, height: size, borderRadius: Math.round(size * 0.28) },
          ]}
          resizeMode="cover"
          accessibilityLabel={BRAND.name}
        />
      ) : (
        <View
          style={[
            styles.emblem,
            { width: size, height: size, borderRadius: Math.round(size * 0.28) },
          ]}
        >
          <Svg width={Math.round(size * 0.72)} height={Math.round(size * 0.72)} viewBox="0 0 24 24">
            <Defs>
              <LinearGradient id="cvTop" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor="#7DD3FC" stopOpacity="0.95" />
                <Stop offset="1" stopColor="#38BDF8" stopOpacity="0.65" />
              </LinearGradient>
              <LinearGradient id="cvLeft" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#0284C7" stopOpacity="0.9" />
                <Stop offset="1" stopColor="#0369A1" stopOpacity="0.55" />
              </LinearGradient>
            </Defs>
            {/* Isometric volume prism */}
            <Polygon points="12,2.5 20.5,7.2 12,11.9 3.5,7.2" fill="url(#cvTop)" />
            <Polygon points="3.5,7.2 12,11.9 12,21 3.5,16.3" fill="url(#cvLeft)" />
            <Polygon points="20.5,7.2 12,11.9 12,21 20.5,16.3" fill="#0F294A" />
            {/* Paraboloid slice curve */}
            <Path
              d="M5.5 11.2 Q12 16.2 18.5 11.2"
              stroke="#34D399"
              strokeWidth="1.6"
              strokeLinecap="round"
              fill="none"
            />
          </Svg>
        </View>
      )}
      {showName && (
        <View style={styles.nameWrap}>
          <Text style={styles.title} numberOfLines={1}>
            {BRAND.shortName}
          </Text>
          <View style={styles.badge3d}>
            <Text style={styles.badge3dText}>3D</Text>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  emblem: {
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoImg: {
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  nameWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  title: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  badge3d: {
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: RADII.xs,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  badge3dText: {
    color: COLORS.primary,
    fontSize: 10.5,
    fontWeight: '800',
    fontFamily: MATH_FONT,
  },
});
