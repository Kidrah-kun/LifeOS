import React, { useEffect } from 'react';
import { View, StyleSheet, Dimensions } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, withDelay, withSequence, withRepeat, cancelAnimation, interpolate } from 'react-native-reanimated';

const { width, height } = Dimensions.get('window');

const COLORS = ['#8b5cf6', '#34d399', '#f472b6', '#fbbf24', '#60a5fa'];

const ConfettiPiece = ({ index }: { index: number }) => {
  const y = useSharedValue(-20);
  const x = useSharedValue(Math.random() * width);
  const rotate = useSharedValue(0);
  const opacity = useSharedValue(1);

  useEffect(() => {
    const duration = 2000 + Math.random() * 2000;
    const delay = Math.random() * 1000;

    y.value = withDelay(delay, withTiming(height + 20, { duration }));
    x.value = withDelay(delay, withTiming(x.value + (Math.random() - 0.5) * 200, { duration }));
    rotate.value = withDelay(delay, withTiming(720, { duration }));
    opacity.value = withDelay(delay + duration - 500, withTiming(0, { duration: 500 }));
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: y.value },
      { translateX: x.value },
      { rotate: `${rotate.value}deg` }
    ],
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[
        styles.piece,
        { backgroundColor: COLORS[index % COLORS.length] },
        animatedStyle
      ]}
    />
  );
};

export default function Confetti({ active }: { active: boolean }) {
  if (!active) return null;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {[...Array(40)].map((_, i) => (
        <ConfettiPiece key={i} index={i} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  piece: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 2,
  },
});
