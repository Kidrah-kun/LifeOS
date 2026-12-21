import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Check, Clock, Trash2 } from 'lucide-react-native';
import ScalePressable from './ScalePressable';
import { COLORS, NEU_CARD, RADIUS } from '../../theme';

const priorityConfig: any = {
  must:     { dot: '#C1584B', label: 'Must',     strip: 'rgba(193,88,75,0.7)' },
  should:   { dot: '#E3A857', label: 'Should',   strip: 'rgba(227,168,87,0.7)' },
  optional: { dot: '#6E6D68', label: 'Optional', strip: 'rgba(110,109,104,0.4)' },
};

export default function TaskItem({ task, onComplete, onDelete, onEdit }: any) {
  const isCompleted = task.status === 'completed';
  const pc = priorityConfig[task.priority] || priorityConfig.optional;

  return (
    <ScalePressable
      onPress={() => onEdit?.(task)}
      style={[styles.card, isCompleted && styles.cardCompleted]}
    >
      {/* Priority strip */}
      <View style={[styles.priorityStrip, { backgroundColor: pc.strip }]} />

      <View style={styles.contentRow}>
        {/* Check button */}
        <Pressable
          onPress={(e) => { e.stopPropagation(); onComplete?.(task); }}
          style={({ pressed }) => [styles.checkBtn, pressed && { opacity: 0.6 }]}
        >
          {isCompleted ? (
            <Animated.View entering={FadeIn} style={styles.doneCircle}>
              <Check size={13} color="#6FA86F" />
            </Animated.View>
          ) : (
            <View style={[styles.pendingCircle, { borderColor: pc.dot }]}>
              <View style={[styles.pendingDot, { backgroundColor: pc.dot }]} />
            </View>
          )}
        </Pressable>

        {/* Text */}
        <View style={styles.textContainer}>
          <Text style={[styles.title, isCompleted && styles.titleCompleted]} numberOfLines={2}>
            {task.title}
          </Text>
          {(task.due_date || task.notes) && (
            <View style={styles.metaRow}>
              {task.due_date && (
                <View style={styles.metaItem}>
                  <Clock size={11} color={COLORS.textMuted} />
                  <Text style={styles.metaText}>
                    {new Date(task.due_date + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  </Text>
                </View>
              )}
              {task.notes && (
                <Text style={styles.metaText} numberOfLines={1}>{task.notes}</Text>
              )}
            </View>
          )}
        </View>

        {/* Right actions */}
        <View style={styles.rightActions}>
          <View style={[styles.priorityBadge, { borderColor: `${pc.dot}40` }]}>
            <Text style={[styles.priorityText, { color: pc.dot }]}>{pc.label}</Text>
          </View>
          <Pressable onPress={() => onDelete?.(task)} style={({ pressed }) => [styles.iconBtn, { opacity: pressed ? 0.5 : 1 }]}>
            <Trash2 size={13} color={COLORS.error} />
          </Pressable>
        </View>
      </View>
    </ScalePressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.md,
    marginBottom: 10,
    overflow: 'hidden',
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  cardCompleted: {
    opacity: 0.55,
  },
  priorityStrip: {
    width: 3,
    borderTopLeftRadius: RADIUS.md,
    borderBottomLeftRadius: RADIUS.md,
  },
  contentRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 14,
  },
  checkBtn: {
    marginTop: 1,
  },
  doneCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(111,168,111,0.15)',
    borderWidth: 1.5,
    borderColor: '#6FA86F',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pendingCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.5,
    backgroundColor: 'rgba(255,255,255,0.03)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pendingDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    opacity: 0.7,
  },
  textContainer: {
    flex: 1,
  },
  title: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
    lineHeight: 20,
    letterSpacing: -0.1,
  },
  titleCompleted: {
    textDecorationLine: 'line-through',
    color: COLORS.textMuted,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 5,
    flexWrap: 'wrap',
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  rightActions: {
    alignItems: 'flex-end',
    gap: 8,
  },
  priorityBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  priorityText: {
    fontSize: 9,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  iconBtn: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: 'rgba(248,113,113,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(248,113,113,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
