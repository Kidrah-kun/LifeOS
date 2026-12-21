import React, { useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, Dimensions } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, Easing, runOnJS } from 'react-native-reanimated';
import { X } from 'lucide-react-native';
import { COLORS } from '../../theme';

const { height } = Dimensions.get('window');

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
}

export default function BottomSheet({ open, onClose, title, children }: BottomSheetProps) {
  const translateY = useSharedValue(height);
  const opacity = useSharedValue(0);

  useEffect(() => {
    if (open) {
      opacity.value = withTiming(1, { duration: 300 });
      translateY.value = withTiming(0, {
        duration: 400,
        easing: Easing.out(Easing.exp),
      });
    } else {
      opacity.value = withTiming(0, { duration: 300 });
      translateY.value = withTiming(height, {
        duration: 300,
        easing: Easing.in(Easing.exp),
      });
    }
  }, [open]);

  const bgStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    display: opacity.value === 0 && !open ? 'none' : 'flex',
  }));

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  return (
    <Animated.View style={[styles.overlay, bgStyle]}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <Animated.View style={[styles.sheet, sheetStyle]}>
        {/* Top highlight line (glass effect) */}
        <View style={styles.topHighlight} />
        <View style={styles.handle} />
        {title && (
          <View style={styles.header}>
            <Text style={styles.title}>{title}</Text>
            <Pressable onPress={onClose} style={({pressed}) => [styles.closeBtn, { opacity: pressed ? 0.5 : 1 }]}>
              <X size={18} color="rgba(255,255,255,0.5)" />
            </Pressable>
          </View>
        )}
        <View style={styles.content}>
          {children}
        </View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 100,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(8,9,28,0.8)',
  },
  sheet: {
    backgroundColor: COLORS.elevated,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderBottomWidth: 0,
    paddingTop: 0,
    paddingBottom: 44,
    minHeight: 300,
  },
  topHighlight: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    marginBottom: 12,
  },
  handle: {
    width: 36,
    height: 4,
    backgroundColor: COLORS.accent,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    marginBottom: 20,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.textPrimary,
    letterSpacing: -0.3,
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    paddingHorizontal: 24,
  },
});
