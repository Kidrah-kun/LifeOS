import React from 'react';
import { Pressable, PressableProps, StyleProp, ViewStyle } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';

interface ScalePressableProps extends PressableProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  scaleValue?: number;
}

export default function ScalePressable({ children, style, scaleValue = 0.96, ...props }: ScalePressableProps) {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const onPressIn = (e: any) => {
    scale.value = withSpring(scaleValue, { damping: 10, stiffness: 200 });
    props.onPressIn?.(e);
  };

  const onPressOut = (e: any) => {
    scale.value = withSpring(1, { damping: 10, stiffness: 200 });
    props.onPressOut?.(e);
  };

  return (
    <Pressable {...props} onPressIn={onPressIn} onPressOut={onPressOut}>
      <Animated.View style={[style, animatedStyle]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}
