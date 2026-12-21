import React, { useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, Platform } from 'react-native';
import Animated, { FadeInUp, Layout, useSharedValue, useAnimatedStyle, useAnimatedProps, withSpring, withTiming, Easing } from 'react-native-reanimated';
import { Check, Flame, ChevronDown, Edit3, Droplet, Activity, Book, Heart, Trophy, Target, Edit, Moon, Coffee, Pill, Brain, Sun, Music, Palette, Waves, Apple, Briefcase, FileText } from 'lucide-react-native';
import Svg, { Circle } from 'react-native-svg';
import HeatmapGrid from './HeatmapGrid';
import { COLORS, NEU_CARD, GLASS_CARD, RADIUS } from '../../theme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

// Single unified color config — Ink & Amber
const HABIT_CFG = {
  ring:   COLORS.accent,
  bg:     'rgba(227,168,87,0.10)',
  border: 'rgba(227,168,87,0.25)',
};

function MiniRing({ progress, color, size = 48, stroke = 4 }: any) {
  const r = (size - stroke) / 2;
  const C = 2 * Math.PI * r;
  const offset = useSharedValue(C);

  useEffect(() => {
    offset.value = withTiming(C - Math.min(progress, 1) * C, { duration: 900, easing: Easing.out(Easing.exp) });
  }, [progress, C]);

  const animatedProps = useAnimatedProps(() => ({ strokeDashoffset: offset.value }));

  return (
    <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
      <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth={stroke} />
      <AnimatedCircle
        cx={size / 2} cy={size / 2} r={r} fill="none"
        stroke={color} strokeWidth={stroke} strokeLinecap="round"
        strokeDasharray={C} animatedProps={animatedProps}
      />
    </Svg>
  );
}

const EMOJI_TO_ICON: any = {
  "💧": Droplet,
  "🏃": Activity,
  "📚": Book,
  "🧘": Heart,
  "💪": Trophy,
  "🎯": Target,
  "✍️": Edit,
  "😴": Moon,
  "🥗": Coffee,
  "💊": Pill,
  "🧠": Brain,
  "☀️": Sun,
  "🌙": Moon,
  "🎵": Music,
  "🎨": Palette,
  "🚶": Activity,
  "🏊": Waves,
  "🍎": Apple,
  "🧹": Briefcase,
  "📝": FileText
};

export default function HabitCard({ habit, checkIns = [], isCheckedToday, streak, onToggle, onEdit, healthToday, focusToday, index = 0 }: any) {
  const [expanded, setExpanded] = React.useState(false);
  const cfg = HABIT_CFG;

  const totalCheckIns = checkIns.length;
  const weeklyRate = checkIns.filter((c: any) => {
    const d = new Date(); d.setDate(d.getDate() - 7);
    return new Date(c.date) >= d;
  }).length;
  const weeklyProgress = weeklyRate / 7;

  const metricMap: any = { steps: 'steps', active_calories: 'active_calories', water_ml: 'water_ml' };
  const currentHealthVal = habit.health_metric ? (healthToday?.[metricMap[habit.health_metric]] || 0) : 0;
  const healthProgress = (habit.health_metric && habit.health_goal) ? Math.min(currentHealthVal / habit.health_goal, 1) : 0;
  const currentFocusVal = habit.focus_tag ? (focusToday?.[habit.focus_tag] || 0) : 0;
  const focusProgress = (habit.focus_tag && habit.focus_goal_mins) ? Math.min(currentFocusVal / habit.focus_goal_mins, 1) : 0;

  const checkScale = useSharedValue(isCheckedToday ? 1 : 0);
  useEffect(() => {
    checkScale.value = withSpring(isCheckedToday ? 1 : 0, { damping: 12, stiffness: 200 });
  }, [isCheckedToday]);
  const animatedCheckStyle = useAnimatedStyle(() => ({
    transform: [{ scale: checkScale.value }],
    opacity: checkScale.value,
  }));

  const bgColor = isCheckedToday ? cfg.bg : 'transparent';

  return (
    <Animated.View
      entering={Platform.OS !== 'web' ? FadeInUp.delay(index * 55) : undefined}
      layout={Platform.OS !== 'web' ? Layout.springify() : undefined}
      style={[styles.card, { borderColor: isCheckedToday ? cfg.border : 'rgba(255,255,255,0.06)', backgroundColor: bgColor }]}
    >
      <View style={styles.content}>
        <View style={styles.topRow}>
          {/* Ring + check */}
          <Pressable onPress={() => onToggle(habit.id)} style={styles.ringContainer}>
            <MiniRing progress={weeklyProgress} color={cfg.ring} />
            <View style={styles.iconContainer}>
              {isCheckedToday ? (
                <Animated.View style={[styles.checkCircle, { backgroundColor: cfg.bg, borderColor: cfg.ring }, animatedCheckStyle]}>
                  <Check size={14} color={cfg.ring} />
                </Animated.View>
              ) : (
                (() => {
                  const IconComponent = EMOJI_TO_ICON[habit.icon] || Target;
                  return <IconComponent size={20} color={COLORS.textSecondary} />;
                })()
              )}
            </View>
          </Pressable>

          {/* Info */}
          <View style={styles.infoContainer}>
            <Text style={styles.habitName} numberOfLines={1}>{habit.name}</Text>
            <View style={styles.statsRow}>
              {streak > 0 && (
                <View style={styles.streakBadge}>
                  <Flame size={11} color={COLORS.success} />
                  <Text style={[styles.streakText, { color: COLORS.success }]}>{streak}d</Text>
                </View>
              )}
              {habit.health_metric ? (
                <Text style={[styles.metricText, { color: cfg.ring }]}>
                  {Number(currentHealthVal || 0).toLocaleString()} / {Number(habit.health_goal || 0).toLocaleString()}
                </Text>
              ) : habit.focus_tag && habit.focus_tag !== 'none' ? (
                <Text style={[styles.metricText, { color: cfg.ring }]}>
                  {currentFocusVal}/{habit.focus_goal_mins}m focus
                </Text>
              ) : (
                <Text style={styles.statSubText}>{Math.round(weeklyProgress * 100)}% this week</Text>
              )}
            </View>
          </View>

          {/* Actions */}
          <View style={styles.actionsContainer}>
            <Pressable onPress={() => onEdit(habit)} style={({ pressed }) => [styles.actionBtn, pressed && { opacity: 0.6 }]}>
              <Edit3 size={13} color={COLORS.textMuted} />
            </Pressable>
            <Pressable onPress={() => setExpanded(!expanded)} style={({ pressed }) => [styles.actionBtn, pressed && { opacity: 0.6 }]}>
              <ChevronDown size={13} color={COLORS.textMuted} style={{ transform: [{ rotate: expanded ? '180deg' : '0deg' }] }} />
            </Pressable>
          </View>
        </View>

        {/* Mini progress bar (single, cleaner) */}
        {(healthProgress > 0 || focusProgress > 0) && (
          <View style={styles.progressBarBg}>
            <View style={[styles.progressBarFill, { width: `${Math.round((healthProgress || focusProgress) * 100)}%`, backgroundColor: cfg.ring }]} />
          </View>
        )}
      </View>

      {/* Expanded heatmap */}
      {expanded && (
        <Animated.View entering={FadeInUp} layout={Layout.springify()} style={styles.expandedContent}>
          <View style={styles.divider} />
          <View style={styles.expandedHeaderRow}>
            <Text style={styles.expandedTitle}>12-WEEK ACTIVITY</Text>
            <View style={styles.expandedStats}>
              <View style={styles.expandedStatBox}>
                <Text style={[styles.expandedStatNum, { color: cfg.ring }]}>{streak}</Text>
                <Text style={styles.expandedStatLabel}>Streak</Text>
              </View>
              <View style={styles.expandedStatBox}>
                <Text style={styles.expandedStatNum}>{totalCheckIns}</Text>
                <Text style={styles.expandedStatLabel}>Total</Text>
              </View>
              <View style={styles.expandedStatBox}>
                <Text style={styles.expandedStatNum}>{totalCheckIns > 0 ? `${Math.round((totalCheckIns / 90) * 100)}%` : '–'}</Text>
                <Text style={styles.expandedStatLabel}>90d rate</Text>
              </View>
            </View>
          </View>
          <HeatmapGrid checkIns={checkIns} weeks={12} />
        </Animated.View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    marginBottom: 12,
    overflow: 'hidden',
  },
  content: {
    padding: 16,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  ringContainer: {
    position: 'relative',
  },
  iconContainer: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: {
    fontSize: 18,
  },
  checkCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoContainer: {
    flex: 1,
  },
  habitName: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
    letterSpacing: -0.1,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 3,
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  streakText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6FA86F',
  },
  metricText: {
    fontSize: 10,
    fontWeight: '700',
  },
  statSubText: {
    fontSize: 10,
    color: COLORS.textMuted,
  },
  actionsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actionBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressBarBg: {
    height: 3,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 2,
    overflow: 'hidden',
    marginTop: 12,
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 2,
  },
  expandedContent: {
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
    marginBottom: 12,
  },
  expandedHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  expandedTitle: {
    fontSize: 9,
    fontWeight: '900',
    color: COLORS.textMuted,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  expandedStats: {
    flexDirection: 'row',
    gap: 16,
  },
  expandedStatBox: {
    alignItems: 'center',
  },
  expandedStatNum: {
    fontSize: 12,
    fontWeight: '900',
    color: COLORS.textPrimary,
  },
  expandedStatLabel: {
    fontSize: 9,
    color: COLORS.textMuted,
  },
});
