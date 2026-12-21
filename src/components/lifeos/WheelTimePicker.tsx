import React, { useRef, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  interpolate,
  Extrapolation,
  runOnJS,
  useAnimatedReaction,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';

const ITEM_HEIGHT = 56;
const VISIBLE_ITEMS = 5;
const PICKER_HEIGHT = ITEM_HEIGHT * VISIBLE_ITEMS;
const PAD = Math.floor(VISIBLE_ITEMS / 2); // 2 blank rows top & bottom

interface WheelColumnProps {
  data: number[];
  initialIndex: number;
  onValueChange: (value: number) => void;
  label: string;
}

const WheelColumn: React.FC<WheelColumnProps> = ({
  data,
  initialIndex,
  onValueChange,
  label,
}) => {
  const scrollRef = useRef<Animated.ScrollView>(null);
  const scrollY = useSharedValue(initialIndex * ITEM_HEIGHT);
  const ignoreFirst = useRef(true);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      if (scrollRef.current) {
        scrollRef.current.scrollTo({ y: initialIndex * ITEM_HEIGHT, animated: false });
      }
    }, 150);
    return () => clearTimeout(t);
  }, []);

  const handleValueChange = useCallback((clampedIndex: number) => {
    if (ignoreFirst.current) {
      ignoreFirst.current = false;
      return;
    }
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => {
      onValueChange(data[clampedIndex]);
    }, 50);
  }, [data, onValueChange]);

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollY.value = event.contentOffset.y;
    }
  });

  useAnimatedReaction(
    () => {
      return Math.round(scrollY.value / ITEM_HEIGHT);
    },
    (idx, prevIdx) => {
      if (idx !== prevIdx && prevIdx !== null) {
        const clamped = Math.max(0, Math.min(idx, data.length - 1));
        runOnJS(handleValueChange)(clamped);
      }
    }
  );

  const onScrollBeginDrag = useCallback(() => {
    ignoreFirst.current = false;
  }, []);

  return (
    <View style={styles.columnWrap}>
      <Text style={styles.columnLabel}>{label}</Text>
      <View style={styles.wheelOuter}>
        {/* Purple selection highlight — sits behind items */}
        <View style={styles.selectionBar} pointerEvents="none" />

        <Animated.ScrollView
          ref={scrollRef}
          style={{ height: PICKER_HEIGHT }}
          contentContainerStyle={{ paddingTop: PAD * ITEM_HEIGHT, paddingBottom: PAD * ITEM_HEIGHT }}
          showsVerticalScrollIndicator={false}
          snapToInterval={ITEM_HEIGHT}
          decelerationRate="fast"
          bounces={false}
          onScroll={scrollHandler}
          onScrollBeginDrag={onScrollBeginDrag}
          scrollEventThrottle={16}
          nestedScrollEnabled={true}
        >
          {data.map((item, idx) => {
            const inputRange = [
              (idx - 2) * ITEM_HEIGHT,
              (idx - 1) * ITEM_HEIGHT,
              idx * ITEM_HEIGHT,
              (idx + 1) * ITEM_HEIGHT,
              (idx + 2) * ITEM_HEIGHT,
            ];

            const animatedStyle = useAnimatedStyle(() => {
              const scale = interpolate(
                scrollY.value,
                inputRange,
                [0.75, 0.85, 1.15, 0.85, 0.75],
                Extrapolation.CLAMP
              );
              
              const rotateX = interpolate(
                scrollY.value,
                inputRange,
                [60, 30, 0, -30, -60],
                Extrapolation.CLAMP
              );

              const opacity = interpolate(
                scrollY.value,
                inputRange,
                [0.15, 0.4, 1, 0.4, 0.15],
                Extrapolation.CLAMP
              );

              return {
                transform: [
                  { perspective: 600 },
                  { rotateX: `${rotateX}deg` },
                  { scale }
                ],
                opacity,
              };
            });

            return (
              <Animated.View key={idx} style={[styles.item, animatedStyle]}>
                <Text style={styles.itemText}>
                  {String(item).padStart(2, '0')}
                </Text>
              </Animated.View>
            );
          })}
        </Animated.ScrollView>

        {/* Top & bottom fade masks using LinearGradient for ultra-smooth blending */}
        <LinearGradient
          colors={['rgba(17,17,22,1)', 'rgba(17,17,22,0.8)', 'rgba(17,17,22,0)']}
          style={[styles.fadeMask, styles.fadeMaskTop]}
          pointerEvents="none"
        />
        <LinearGradient
          colors={['rgba(17,17,22,0)', 'rgba(17,17,22,0.8)', 'rgba(17,17,22,1)']}
          style={[styles.fadeMask, styles.fadeMaskBottom]}
          pointerEvents="none"
        />
      </View>
    </View>
  );
};

// ─────────────────────────────────────────────────────────────────────────────

interface WheelTimePickerProps {
  initialHours?: number;
  initialMinutes?: number;
  onTimeChange: (totalMinutes: number) => void;
  minMinutes?: number;
  maxMinutes?: number;
}

const WheelTimePicker: React.FC<WheelTimePickerProps> = ({
  initialHours = 0,
  initialMinutes = 10,
  onTimeChange,
  minMinutes = 1,
  maxMinutes = 180,
}) => {
  const hoursRef = useRef(initialHours);
  const minutesRef = useRef(initialMinutes);

  const hours = Array.from({ length: 4 }, (_, i) => i);     // 0 1 2 3
  const minutes = Array.from({ length: 60 }, (_, i) => i);  // 0 … 59

  const emit = useCallback(() => {
    const total = Math.max(minMinutes, Math.min(maxMinutes, hoursRef.current * 60 + minutesRef.current));
    onTimeChange(total);
  }, [onTimeChange, minMinutes, maxMinutes]);

  const onHoursChange = useCallback((v: number) => { hoursRef.current = v; emit(); }, [emit]);
  const onMinutesChange = useCallback((v: number) => { minutesRef.current = v; emit(); }, [emit]);

  return (
    <View style={styles.container}>
      <WheelColumn
        data={hours}
        initialIndex={initialHours}
        onValueChange={onHoursChange}
        label="HOURS"
      />
      <Text style={styles.colon}>:</Text>
      <WheelColumn
        data={minutes}
        initialIndex={initialMinutes}
        onValueChange={onMinutesChange}
        label="MINUTES"
      />
    </View>
  );
};

// ─────────────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#111116',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    paddingVertical: 20,
    paddingHorizontal: 12,
    marginTop: 16,
    marginHorizontal: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.4,
    shadowRadius: 20,
    elevation: 8,
  },
  columnWrap: {
    alignItems: 'center',
    width: 110,
  },
  columnLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 2.5,
    color: 'rgba(255,255,255,0.4)',
    marginBottom: 12,
    textTransform: 'uppercase',
  },
  wheelOuter: {
    height: PICKER_HEIGHT,
    overflow: 'hidden',
    borderRadius: 16,
    position: 'relative',
    width: '100%',
  },
  selectionBar: {
    position: 'absolute',
    top: ITEM_HEIGHT * PAD,
    left: 4,
    right: 4,
    height: ITEM_HEIGHT,
    backgroundColor: 'rgba(139,92,246,0.15)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(139,92,246,0.3)',
    zIndex: 1,
  },
  fadeMask: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: ITEM_HEIGHT * 2,
    zIndex: 2,
  },
  fadeMaskTop: {
    top: 0,
  },
  fadeMaskBottom: {
    bottom: 0,
  },
  item: {
    height: ITEM_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemText: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '700',
  },
  colon: {
    fontSize: 34,
    fontWeight: '700',
    color: 'rgba(139,92,246,0.8)',
    paddingTop: 24,
    marginHorizontal: 8,
  },
});

export default WheelTimePicker;
