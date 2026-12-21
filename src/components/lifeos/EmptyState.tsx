import React from 'react';
import { View, Text, StyleSheet, Image, Pressable } from 'react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { COLORS, FONT_SIZES, RADIUS, SPACING } from '../../theme';

interface EmptyStateProps {
  title: string;
  subtitle: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: any;
}

export default function EmptyState({ title, subtitle, actionLabel, onAction, icon }: EmptyStateProps) {
  return (
    <Animated.View entering={FadeInUp} style={styles.container}>
      <View style={styles.imageContainer}>
        {icon ? icon : (
          <Image 
            source={require('../../../assets/empty_state.jpg')} 
            style={styles.image} 
            resizeMode="contain" 
          />
        )}
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.subtitle}>{subtitle}</Text>
      
      {actionLabel && onAction && (
        <Pressable onPress={onAction} style={({ pressed }) => [styles.actionButton, pressed && { opacity: 0.8 }]}>
          <Text style={styles.actionText}>{actionLabel}</Text>
        </Pressable>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: SPACING.xl,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    width: '100%',
    marginVertical: SPACING.md,
  },
  imageContainer: {
    width: 120,
    height: 120,
    marginBottom: SPACING.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: {
    width: '100%',
    height: '100%',
    opacity: 0.8,
  },
  title: {
    fontSize: FONT_SIZES.md,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 6,
    letterSpacing: -0.2,
  },
  subtitle: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: '80%',
    marginBottom: SPACING.lg,
  },
  actionButton: {
    backgroundColor: COLORS.accentMutedBg,
    paddingHorizontal: SPACING.lg,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: `${COLORS.accent}40`,
  },
  actionText: {
    color: COLORS.accent,
    fontWeight: '700',
    fontSize: FONT_SIZES.sm,
  },
});
