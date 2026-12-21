import React from 'react';
import { View, Text, StyleSheet, Pressable, Platform } from 'react-native';
import Animated, { FadeIn, FadeOut, SlideInLeft, SlideOutRight, Layout } from 'react-native-reanimated';
import { Check, Trash2 } from 'lucide-react-native';
import { COLORS } from '../../theme';

const priorityConfig: any = {
  must: { dot: "#ef4444", glow: "rgba(239,68,68,0.6)", label: "Must", text: "#ef4444" },
  should: { dot: "#fbbf24", glow: "rgba(251,191,36,0.6)", label: "Should", text: "#fbbf24" },
  optional: { dot: "#6b7280", glow: "rgba(107,114,128,0.4)", label: "Optional", text: "#9ca3af" },
};

export default function TimelineTask({ tasks = [], onComplete, onDelete, onEdit }: any) {
  if (tasks.length === 0) return null;

  return (
    <View style={styles.container}>
      {/* Vertical timeline line */}
      <View style={styles.verticalLine} />

      <View style={styles.list}>
        {tasks.map((task: any, i: number) => {
          const pc = priorityConfig[task.priority] || priorityConfig.optional;
          const isCompleted = task.status === "completed";

          return (
            <Animated.View
              key={task.id || i}
              entering={Platform.OS !== 'web' ? SlideInLeft.delay(i * 60) : undefined}
              exiting={Platform.OS !== 'web' ? SlideOutRight : undefined}
              layout={Platform.OS !== 'web' ? Layout.springify() : undefined}
              style={styles.taskRow}
            >
              {/* Timeline dot */}
              <Pressable
                onPress={() => onComplete?.(task)}
                style={({ pressed }) => [styles.dotContainer, { opacity: pressed ? 0.7 : 1 }]}
              >
                {isCompleted ? (
                  <Animated.View entering={FadeIn} style={styles.completedDot}>
                    <Check size={16} color={COLORS.accent} />
                  </Animated.View>
                ) : (
                  <View style={[styles.pendingDotOuter, { borderColor: pc.dot, backgroundColor: `${pc.dot}15` }]}>
                    <View style={[styles.pendingDotInner, { backgroundColor: pc.dot }]} />
                  </View>
                )}
              </Pressable>

              {/* Task card */}
              <Pressable
                onPress={() => onEdit?.(task)}
                style={({ pressed }) => [
                  styles.taskCard,
                  isCompleted ? styles.taskCardCompleted : styles.taskCardPending,
                  { opacity: pressed ? 0.8 : 1 }
                ]}
              >
                <View style={styles.cardHeader}>
                  <Text style={[styles.taskTitle, isCompleted && styles.taskTitleCompleted]}>
                    {task.title}
                  </Text>
                  
                  <View style={styles.actionRow}>
                    <View style={[styles.priorityBadge, { backgroundColor: `${pc.dot}18`, borderColor: `${pc.dot}30` }]}>
                      <Text style={[styles.priorityText, { color: pc.text }]}>{pc.label}</Text>
                    </View>
                    {!isCompleted && (
                      <Pressable onPress={() => onDelete?.(task)} style={({ pressed }) => [{ opacity: pressed ? 0.5 : 0.8 }]}>
                        <Trash2 size={16} color="#9ca3af" />
                      </Pressable>
                    )}
                  </View>
                </View>
                
                {task.due_date && (
                  <Text style={styles.dateText}>
                    {new Date(task.due_date + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                  </Text>
                )}
                {task.notes && (
                  <Text style={styles.notesText} numberOfLines={1}>{task.notes}</Text>
                )}
              </Pressable>
            </Animated.View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    paddingLeft: 8,
  },
  verticalLine: {
    position: 'absolute',
    left: 23,
    top: 12,
    bottom: 12,
    width: 2,
    backgroundColor: 'rgba(167,139,250,0.2)', // simplified gradient
    borderRadius: 1,
  },
  list: {
    gap: 8,
  },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  dotContainer: {
    paddingTop: 12,
    zIndex: 10,
    width: 32,
    alignItems: 'center',
  },
  completedDot: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(52,211,153,0.2)',
    borderWidth: 2,
    borderColor: '#34d399',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pendingDotOuter: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pendingDotInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  taskCard: {
    flex: 1,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
  },
  taskCardPending: {
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderColor: 'rgba(255,255,255,0.08)',
  },
  taskCardCompleted: {
    backgroundColor: 'rgba(255,255,255,0.02)',
    borderColor: 'rgba(255,255,255,0.05)',
    opacity: 0.6,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  taskTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: '#FFF',
    lineHeight: 20,
  },
  taskTitleCompleted: {
    textDecorationLine: 'line-through',
    color: 'rgba(255,255,255,0.4)',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  priorityBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 12,
    borderWidth: 1,
  },
  priorityText: {
    fontSize: 9,
    fontWeight: '900',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  dateText: {
    fontSize: 10,
    color: 'rgba(255,255,255,0.4)',
    marginTop: 4,
  },
  notesText: {
    fontSize: 10,
    color: 'rgba(255,255,255,0.4)',
    marginTop: 2,
  },
});
