/**
 * AnimatedCounter — smoothly counts up/down to a target number.
 * Drop-in replacement for <Text>{value}</Text> wherever numbers should animate.
 */
import React, { useEffect } from 'react';
import { Text, TextStyle } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedProps,
  withTiming,
  Easing,
} from 'react-native-reanimated';

const AnimatedText = Animated.createAnimatedComponent(Text);

interface Props {
  value: number;
  duration?: number;
  decimals?: number;
  suffix?: string;
  prefix?: string;
  style?: TextStyle;
}

export default function AnimatedCounter({
  value,
  duration = 900,
  decimals = 0,
  suffix = '',
  prefix = '',
  style,
}: Props) {
  const animValue = useSharedValue(0);

  useEffect(() => {
    animValue.value = withTiming(value, {
      duration,
      easing: Easing.out(Easing.cubic),
    });
  }, [value]);

  const animProps = useAnimatedProps(() => ({
    text: `${prefix}${animValue.value.toFixed(decimals)}${suffix}`,
  }));

  // @ts-ignore — animatedProps works with text on Reanimated v3
  return <AnimatedText animatedProps={animProps} style={style} />;
}
