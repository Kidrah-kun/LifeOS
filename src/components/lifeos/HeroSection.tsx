import React, { useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, Platform, Image } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { TrendingUp, Zap } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { useSharedValue, useAnimatedStyle, withRepeat, withTiming, withSequence, Easing, FadeIn, FadeInDown } from 'react-native-reanimated';
import { COLORS, FONT_SIZES, SPACING, RADIUS } from '../../theme';

// State-based copy: dynamic, never harsh unless appropriate
const getHeroState = (productivity: number, streak: number, todayFocusMins: number) => {
  const hour = new Date().getHours();
  const isEarlyDay = hour < 11;
  const isMidDay = hour >= 11 && hour < 16;

  if (productivity >= 80 && streak >= 3)
    return { headline: "On a roll 🔥", sub: "Exceptional pace. Keep the momentum." };
  if (productivity >= 60)
    return { headline: "Great pace today ⚡", sub: "You're building something meaningful." };
  if (todayFocusMins >= 60)
    return { headline: "Deep work mode 🧠", sub: "Focus is your edge today." };
  if (productivity < 20 && !isEarlyDay && isMidDay)
    return { headline: "Time to catch up", sub: "Pick one task. Start there." };
  if (productivity < 20 && hour >= 16)
    return { headline: "You're slipping", sub: "One thing. Right now." };
  if (isEarlyDay)
    return { headline: "Let's start the day", sub: "Nothing logged yet — pick one thing." };
  return { headline: "Let's build today", sub: "Every great day starts with intention." };
};

interface HeroProps {
  productivity?: number;
  streak?: number;
  todayFocusMins?: number;
  displayName?: string;
}

export default function HeroSection({ productivity = 0, streak = 0, todayFocusMins = 0, displayName = 'Operator' }: HeroProps) {
  const navigation = useNavigation<any>();
  const hour = new Date().getHours();
  const timeGreet = hour < 5 ? 'Good night' : hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : hour < 21 ? 'Good evening' : 'Good night';
  const hero = getHeroState(productivity, streak, todayFocusMins);
  const date = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });

  const pulseOpacity = useSharedValue(0.6);
  const scale = useSharedValue(1);

  useEffect(() => {
    pulseOpacity.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 3000, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.6, { duration: 3000, easing: Easing.inOut(Easing.ease) })
      ), -1, true
    );
    scale.value = withRepeat(
      withSequence(
        withTiming(1.12, { duration: 5000, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 5000, easing: Easing.inOut(Easing.ease) })
      ), -1, true
    );
  }, []);

  const bgAnimatedStyle = useAnimatedStyle(() => ({ opacity: pulseOpacity.value }));
  const orbAnimatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <View style={styles.container}>
      <Animated.View style={[StyleSheet.absoluteFill, bgAnimatedStyle]}>
        <LinearGradient
          colors={['rgba(227,168,87,0.12)', 'rgba(30,32,36,0.0)', 'transparent']}
          style={StyleSheet.absoluteFill}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        />
      </Animated.View>

      <Image 
        source={require('../../../assets/dashboard_texture.jpg')} 
        style={[StyleSheet.absoluteFill, { width: '100%', height: '100%', opacity: 0.15 }]} 
        resizeMode="cover"
      />

      {/* Subtle warm orb */}
      <Animated.View style={[styles.orb, orbAnimatedStyle]} />

      <View style={styles.content}>
        <Animated.Text entering={Platform.OS !== 'web' ? FadeInDown.delay(80) : undefined} style={styles.dateText}>
          {timeGreet}, {displayName} · {date}
        </Animated.Text>

        <Animated.Text entering={Platform.OS !== 'web' ? FadeInDown.delay(160) : undefined} style={styles.headline}>
          {hero.headline}
        </Animated.Text>

        <Animated.Text entering={Platform.OS !== 'web' ? FadeIn.delay(240) : undefined} style={styles.subText}>
          {hero.sub}
        </Animated.Text>

        {/* Stats chips */}
        <Animated.View entering={Platform.OS !== 'web' ? FadeIn.delay(300) : undefined} style={styles.chipsRow}>
          <View style={styles.chip}>
            <Text style={[styles.chipValue, { color: COLORS.accent }]}>{productivity}%</Text>
            <Text style={styles.chipLabel}>Done</Text>
          </View>
          <View style={styles.chipDivider} />
          <View style={styles.chip}>
            <Text style={[styles.chipValue, { color: streak > 0 ? COLORS.success : COLORS.textMuted }]}>{streak}d</Text>
            <Text style={styles.chipLabel}>Streak</Text>
          </View>
          <View style={styles.chipDivider} />
          <View style={styles.chip}>
            <Text style={[styles.chipValue, { color: COLORS.accent }]}>{todayFocusMins}m</Text>
            <Text style={styles.chipLabel}>Focus</Text>
          </View>
        </Animated.View>

        <View style={styles.buttonRow}>
          <Pressable
            onPress={() => navigation.navigate('Focus')}
            style={({ pressed }) => [styles.primaryButton, pressed && { opacity: 0.75 }]}
          >
            <Zap size={13} color={COLORS.accent} />
            <Text style={styles.primaryButtonText}>Deep Work</Text>
          </Pressable>

          <Pressable onPress={() => navigation.navigate('Stats')} style={({ pressed }) => [styles.secondaryButton, pressed && { opacity: 0.75 }]}>
            <TrendingUp size={13} color={COLORS.textMuted} />
            <Text style={styles.secondaryButtonText}>Stats</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: RADIUS.lg,
    marginBottom: SPACING.lg,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: COLORS.elevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  orb: {
    position: 'absolute',
    top: -60,
    right: -60,
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: COLORS.accent,
    opacity: 0.06,
  },
  content: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.lg,
    position: 'relative',
    zIndex: 1,
  },
  dateText: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 6,
    color: COLORS.textMuted,
  },
  headline: {
    fontSize: FONT_SIZES.hero,
    fontWeight: '900',
    color: COLORS.textPrimary,
    letterSpacing: -1.2,
    lineHeight: 44,
  },
  subText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    marginTop: 4,
    lineHeight: 20,
  },
  chipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 16,
    marginBottom: 16,
    backgroundColor: 'rgba(0,0,0,0.3)',
    borderRadius: RADIUS.md,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 0,
  },
  chip: {
    flex: 1,
    alignItems: 'center',
  },
  chipValue: {
    fontSize: 17,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  chipLabel: {
    fontSize: FONT_SIZES.xs,
    fontWeight: '600',
    color: COLORS.textMuted,
    marginTop: 2,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  chipDivider: {
    width: 1,
    height: 24,
    backgroundColor: COLORS.border,
  },
  buttonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.accentMutedBg,
    borderWidth: 1,
    borderColor: `${COLORS.accent}40`,
  },
  primaryButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.accent,
  },
  secondaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  secondaryButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
});
