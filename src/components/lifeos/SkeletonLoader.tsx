/**
 * Skeleton loader with shimmer animation.
 * Use SkeletonCard / SkeletonMetric / SkeletonList for common layouts.
 */
import React, { useEffect } from 'react';
import { View, StyleSheet, Dimensions } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  interpolate,
  Easing,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// ─── Base shimmer cell ─────────────────────────────────────────────────────────
interface CellProps {
  width?: number | string;
  height?: number;
  borderRadius?: number;
  style?: any;
}

export function SkeletonCell({ width = '100%', height = 14, borderRadius = 8, style }: CellProps) {
  const shimmer = useSharedValue(-1);

  useEffect(() => {
    shimmer.value = withRepeat(
      withTiming(1, { duration: 1400, easing: Easing.linear }),
      -1,
      false
    );
  }, []);

  const shimmerStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: interpolate(shimmer.value, [-1, 1], [-SCREEN_WIDTH, SCREEN_WIDTH]) },
    ],
  }));

  return (
    <View
      style={[
        { width: width as any, height, borderRadius, backgroundColor: 'rgba(255,255,255,0.06)', overflow: 'hidden' },
        style,
      ]}
    >
      <Animated.View style={[StyleSheet.absoluteFill, shimmerStyle]}>
        <LinearGradient
          colors={['transparent', 'rgba(255,255,255,0.10)', 'transparent']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </View>
  );
}

// ─── Pre-built layouts ─────────────────────────────────────────────────────────

/** Generic card skeleton (task, habit, journal entry) */
export function SkeletonCard({ style }: { style?: any }) {
  return (
    <View style={[skStyles.card, style]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 }}>
        <SkeletonCell width={40} height={40} borderRadius={12} />
        <View style={{ flex: 1, gap: 8 }}>
          <SkeletonCell width="65%" height={14} />
          <SkeletonCell width="40%" height={10} />
        </View>
      </View>
      <SkeletonCell width="100%" height={10} style={{ marginBottom: 8 }} />
      <SkeletonCell width="75%" height={10} />
    </View>
  );
}

/** Health metric tile */
export function SkeletonMetric({ style }: { style?: any }) {
  return (
    <View style={[skStyles.metric, style]}>
      <SkeletonCell width={28} height={28} borderRadius={8} style={{ marginBottom: 10 }} />
      <SkeletonCell width="70%" height={20} borderRadius={6} style={{ marginBottom: 8 }} />
      <SkeletonCell width="45%" height={10} />
    </View>
  );
}

/** Dashboard hero skeleton */
export function SkeletonHero() {
  return (
    <View style={skStyles.hero}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16 }}>
        <View style={{ gap: 8 }}>
          <SkeletonCell width={140} height={18} />
          <SkeletonCell width={100} height={12} />
        </View>
        <SkeletonCell width={48} height={48} borderRadius={16} />
      </View>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
        {[0, 1, 2].map(i => (
          <SkeletonCell key={i} width={80} height={64} borderRadius={16} />
        ))}
      </View>
    </View>
  );
}

/** Stacked list skeleton (3 cards) */
export function SkeletonList({ count = 3 }: { count?: number }) {
  return (
    <View style={{ gap: 12 }}>
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonCard key={i} />
      ))}
    </View>
  );
}

/** Two-column metric grid */
export function SkeletonMetricGrid({ count = 4 }: { count?: number }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonMetric key={i} style={{ width: '48%' }} />
      ))}
    </View>
  );
}

const skStyles = StyleSheet.create({
  card: {
    padding: 16,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.025)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.04)',
  },
  metric: {
    padding: 16,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.025)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.04)',
  },
  hero: {
    padding: 20,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.025)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.04)',
    marginBottom: 20,
  },
});
