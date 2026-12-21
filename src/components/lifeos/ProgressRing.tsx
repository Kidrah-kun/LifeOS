import React, { useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import Animated, { useSharedValue, useAnimatedProps, withTiming, Easing } from 'react-native-reanimated';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface ProgressRingProps {
  value?: number;
  max?: number;
  size?: number;
  stroke?: number;
  color?: string;
  glowColor?: string;
  label?: string;
  sublabel?: string;
}

export default function ProgressRing({
  value = 0,
  max = 100,
  size = 120,
  stroke = 8,
  color = "#a78bfa",
  glowColor = "rgba(167,139,250,0.4)",
  label,
  sublabel
}: ProgressRingProps) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;
  
  const offset = useSharedValue(circumference);

  useEffect(() => {
    const progress = Math.min(value / max, 1);
    const targetOffset = circumference - progress * circumference;
    offset.value = withTiming(targetOffset, {
      duration: 1200,
      easing: Easing.bezier(0.23, 1, 0.32, 1),
    });
  }, [value, max]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: offset.value,
  }));

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={center} cy={center} r={radius} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth={stroke} />
        
        {/* Glow */}
        <AnimatedCircle
          cx={center} cy={center} r={radius} fill="none"
          stroke={color} strokeWidth={stroke * 2.5} strokeLinecap="round"
          strokeDasharray={circumference}
          animatedProps={animatedProps}
          opacity={0.12}
        />
        
        {/* Main Ring */}
        <AnimatedCircle
          cx={center} cy={center} r={radius} fill="none"
          stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={circumference}
          animatedProps={animatedProps}
        />
      </Svg>
      <View style={styles.textContainer}>
        {label && <Text style={styles.label}>{label}</Text>}
        {sublabel && <Text style={styles.sublabel}>{sublabel}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  textContainer: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FFF',
    lineHeight: 20,
  },
  sublabel: {
    fontSize: 10,
    color: 'rgba(255,255,255,0.5)',
    marginTop: 2,
  },
});
