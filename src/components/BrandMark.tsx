import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { BRAND } from '../config/brand';
import { COLORS } from '../theme/tokens';

export interface BrandMarkProps {
  size?: number;
  showName?: boolean;
}

export function BrandMark({ size = 26, showName = true }: BrandMarkProps) {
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
          <Ionicons name="cube-outline" size={Math.round(size * 0.62)} color={COLORS.primary} />
        </View>
      )}
      {showName && (
        <Text style={styles.title} numberOfLines={1}>
          {BRAND.name}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  emblem: {
    backgroundColor: 'rgba(56, 189, 248, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoImg: {
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  title: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
});
