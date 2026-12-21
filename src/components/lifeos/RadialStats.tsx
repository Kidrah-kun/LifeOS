import React, { useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import Animated, { useSharedValue, useAnimatedProps, withTiming, withDelay, Easing, FadeIn, FadeInRight } from 'react-native-reanimated';
import { FONT_SIZES } from '../../theme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const rings = [
  { key: "productivity", label: "Tasks",    color: "rgba(227,168,87,1.0)", trackColor: "rgba(227,168,87,0.12)",  r: 88, stroke: 9 },
  { key: "habits",       label: "Habits",   color: "rgba(227,168,87,0.7)", trackColor: "rgba(227,168,87,0.08)", r: 68, stroke: 9 },
  { key: "focus",        label: "Focus",    color: "rgba(227,168,87,0.4)", trackColor: "rgba(227,168,87,0.04)",     r: 48, stroke: 9 },
];

function Ring({ r, stroke, color, trackColor, progress, delay }: any) {
  const circumference = 2 * Math.PI * r;
  const offset = useSharedValue(circumference);

  useEffect(() => {
    const targetOffset = circumference - Math.min(progress, 1) * circumference;
    // Animate from circumference (empty) to target (filled)
    offset.value = circumference;
    offset.value = withDelay(delay, withTiming(targetOffset, { duration: 1400, easing: Easing.bezier(0.23, 1, 0.32, 1) }));
  }, [progress, circumference, delay]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: offset.value,
  }));

  return (
    <>
      <Circle cx={100} cy={100} r={r} fill="none" stroke={trackColor} strokeWidth={stroke} />
      <AnimatedCircle
        cx={100}
        cy={100}
        r={r}
        fill="none"
        stroke={color}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={circumference}
        animatedProps={animatedProps}
      />
    </>
  );
}

interface RadialStatsProps {
  productivity?: number;
  habits?: number;
  focus?: number;
  focusGoalMins?: number;
}

export default function RadialStats({ productivity = 0, habits = 0, focus = 0, focusGoalMins = 60 }: RadialStatsProps) {
  const values: any = { productivity: productivity / 100, habits: habits / 100, focus: Math.min(focus / focusGoalMins, 1) };

  return (
    <View style={styles.container}>
      <View style={styles.svgContainer}>
        <Svg width={200} height={200} style={{ transform: [{ rotate: '-90deg' }] }}>
          {rings.map((ring, i) => {
            const { key, ...ringProps } = ring;
            return <Ring key={key} {...ringProps} progress={values[key]} delay={i * 150} />;
          })}
        </Svg>
        <View style={styles.centerTextContainer}>
          <Animated.Text entering={FadeIn.delay(600)} style={styles.centerPercent}>
            {productivity}%
          </Animated.Text>
          <Text style={styles.centerSub}>Today</Text>
        </View>
      </View>

      <View style={styles.legendContainer}>
        {rings.map((ring, i) => {
          const rawVal = ring.key === "focus" ? Math.round(focus) : ring.key === "productivity" ? productivity : habits;
          const val = ring.key === "focus" ? rawVal : Math.min(rawVal, 100);
          const suffix = ring.key === "focus" ? "m" : "%";

          return (
            <Animated.View key={ring.key} entering={FadeInRight.delay(300 + i * 100)} style={styles.legendItem}>
              <View style={styles.legendHeader}>
                <View style={styles.legendLabelRow}>
                  <View style={[styles.dot, { backgroundColor: ring.color }]} />
                  <Text style={styles.legendLabel}>{ring.label}</Text>
                </View>
                <Text style={styles.legendValue}>{val}{suffix}</Text>
              </View>
              <View style={styles.track}>
                <Animated.View style={[styles.fill, { backgroundColor: ring.color, width: `${Math.min(values[ring.key] * 100, 100)}%` }]} />
              </View>
            </Animated.View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  svgContainer: {
    position: 'relative',
    width: 200,
    height: 200,
  },
  centerTextContainer: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerPercent: {
    fontSize: 32,
    fontWeight: '900',
    color: '#F2F1ED',
  },
  centerSub: {
    fontSize: 9,
    color: '#6E6D68',
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginTop: 2,
  },
  legendContainer: {
    flex: 1,
    gap: 16,
  },
  legendItem: {
    width: '100%',
  },
  legendHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  legendLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendLabel: {
    fontSize: 10,
    color: 'rgba(255,255,255,0.5)',
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  legendValue: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '900',
    color: '#FFF',
  },
  track: {
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
    width: '100%',
  },
  fill: {
    height: '100%',
    borderRadius: 2,
  },
});
