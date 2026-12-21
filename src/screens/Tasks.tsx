import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, Pressable, ActivityIndicator, Platform, SectionList } from 'react-native';
import Animated, { FadeIn, FadeInUp, Layout, SlideInUp, SlideOutUp, FadeOut } from 'react-native-reanimated';
import { Plus, Search, SlidersHorizontal, CheckCircle, Clock, AlertCircle, Calendar as CalendarIcon, History } from 'lucide-react-native';
import { base44 } from '../api/base44Client';
import { COLORS, SPACING, SURFACE_1, SURFACE_2, RADIUS } from '../theme';

import TaskItem from '../components/lifeos/TaskItem';
import BottomSheet from '../components/lifeos/BottomSheet';
import DateTimePicker from '@react-native-community/datetimepicker';
import Confetti from '../components/lifeos/Confetti';
import HistoryChart from '../components/lifeos/HistoryChart';
import EmptyState from '../components/lifeos/EmptyState';

const priorities = ["must", "should", "optional"];
const priorityMeta: any = {
  must:     { icon: AlertCircle, label: "🔴 Must Do",   color: "#C1584B", bg: "rgba(193,88,75,0.08)",  border: "rgba(193,88,75,0.2)" },
  should:   { icon: Clock,       label: "🟡 Should Do", color: "#E3A857", bg: "rgba(227,168,87,0.08)",  border: "rgba(227,168,87,0.2)" },
  optional: { icon: CheckCircle, label: "🟢 Optional",  color: "#6E6D68", bg: "rgba(110,109,104,0.08)", border: "rgba(110,109,104,0.2)" },
};

const tags = ["Work", "Personal", "Health", "Learning", "Finance", "Home", "Social"];

export default function Tasks() {
  const [tasks, setTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [filterPriority, setFilterPriority] = useState("all");
  const [filterStatus, setFilterStatus] = useState("pending");
  const [searchQuery, setSearchQuery] = useState("");
  const [showFilters, setShowFilters] = useState(false);

  // Bottom Sheet State
  const [sheetOpen, setSheetOpen] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [editTask, setEditTask] = useState<any>(null);

  // Form State
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState("must");
  const [dueDate, setDueDate] = useState("");
  const [notes, setNotes] = useState("");
  const [tag, setTag] = useState("");
  const [recurrence, setRecurrence] = useState("none");
  const [selectedDays, setSelectedDays] = useState<number[]>([]);

  const last7DaysData = useMemo(() => {
    const days = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const ds = d.toISOString().split('T')[0];
      const dayName = d.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase().slice(0, 3);
      const count = tasks.filter(t => t.status === "completed" && (t.updated_date || "").startsWith(ds)).length;
      days.push({ day: dayName, value: count });
    }
    return days;
  }, [tasks]);

  useEffect(() => { loadTasks(); }, []);

  const loadTasks = async () => {
    const data = await base44.entities.Task.list("-created_date", 200);
    setTasks(data.filter((t: any) => t.status !== "deleted"));
    setLoading(false);
  };

  const openCreate = () => {
    setEditTask(null); setTitle(""); setPriority("must"); setDueDate(""); setNotes(""); setTag("");
    setRecurrence("none");
    setSheetOpen(true);
  };

  const openEdit = useCallback((task: any) => {
    setEditTask(task); setTitle(task.title); setPriority(task.priority);
    setDueDate(task.due_date || ""); setNotes(task.notes || ""); setTag(task.tag || "");
    setRecurrence(task.recurrence || "none");
    if (task.recurrence?.startsWith("custom:")) {
      setSelectedDays(task.recurrence.split(":")[1].split(",").map(Number));
      setRecurrence("custom");
    } else {
      setSelectedDays([]);
    }
    setSheetOpen(true);
  }, []);

  const handleSave = async () => {
    if (!title.trim()) return;
    const data = {
      title: title.trim(),
      priority,
      status: editTask?.status || "pending",
      due_date: dueDate || undefined,
      notes: notes || undefined,
      tag: tag || undefined,
      recurrence: recurrence === "custom" ? `custom:${selectedDays.join(",")}` : (recurrence !== "none" ? recurrence : undefined)
    };
    if (editTask) {
      await base44.entities.Task.update(editTask.id, data);
      setTasks(prev => prev.map(t => t.id === editTask.id ? { ...t, ...data } : t));
    } else {
      const c = await base44.entities.Task.create(data);
      setTasks(prev => [c, ...prev]);
    }
    setSheetOpen(false);
  };

  const handleComplete = useCallback(async (task: any) => {
    const s = task.status === "completed" ? "pending" : "completed";
    await base44.entities.Task.update(task.id, { status: s });

    if (s === "completed") {
      setShowConfetti(true);
      setTimeout(() => setShowConfetti(false), 3000);
    }

    // Handle Recurrence
    if (s === "completed" && task.recurrence && task.recurrence !== "none") {
      const nextDueDate = new Date(task.due_date || new Date());
      if (task.recurrence === "daily") {
        nextDueDate.setDate(nextDueDate.getDate() + 1);
      } else if (task.recurrence === "weekly") {
        nextDueDate.setDate(nextDueDate.getDate() + 7);
      } else if (task.recurrence === "monthly") {
        nextDueDate.setMonth(nextDueDate.getMonth() + 1);
      } else if (task.recurrence.startsWith("custom:")) {
        const days = task.recurrence.split(":")[1].split(",").map(Number).sort((a: number, b: number) => a - b);
        const current = nextDueDate.getDay();
        let nextDay = days.find((d: number) => d > current);
        if (nextDay === undefined) nextDay = days[0];
        
        let diff = nextDay - current;
        if (diff <= 0) diff += 7;
        nextDueDate.setDate(nextDueDate.getDate() + diff);
      }

      const nextTask = await base44.entities.Task.create({
        ...task,
        id: undefined,
        status: "pending",
        due_date: nextDueDate.toISOString().split('T')[0],
        created_date: undefined,
        updated_date: undefined
      });
      setTasks(prev => [nextTask, ...prev]);
    }

    setTasks(prev => prev.map(t => t.id === task.id ? { ...t, status: s } : t));
  }, []);

  const handleDelete = useCallback(async (task: any) => {
    await base44.entities.Task.delete(task.id);
    setTasks(prev => prev.filter(t => t.id !== task.id));
  }, []);

  const filtered = useMemo(() => {
    return tasks.filter(t => {
      const matchesPriority = filterPriority === "all" || t.priority === filterPriority;
      const matchesStatus = filterStatus === "all" || t.status === filterStatus;
      const matchesSearch = !searchQuery || t.title.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesPriority && matchesStatus && matchesSearch;
    });
  }, [tasks, filterPriority, filterStatus, searchQuery]);

  const grouped = useMemo(() =>
    priorities.reduce((acc: any, p) => {
      acc[p] = filtered.filter(t => t.priority === p && t.status === "pending");
      return acc;
    }, {}), [filtered]);

  const completedTasks = filtered.filter(t => t.status === "completed");
  const pendingCount = tasks.filter(t => t.status === "pending").length;
  const completedCount = tasks.filter(t => t.status === "completed").length;

  const sections = useMemo(() => {
    if (loading) return [];
    const result = [];
    priorities.forEach(p => {
      if (grouped[p]?.length > 0) {
        result.push({
          title: p,
          data: grouped[p],
          type: 'pending',
          meta: priorityMeta[p]
        });
      }
    });
    if (completedTasks.length > 0 && filterStatus !== "pending") {
      result.push({
        title: 'Completed',
        data: completedTasks,
        type: 'completed'
      });
    }
    return result;
  }, [loading, grouped, completedTasks, filterStatus]);
  const renderTaskItem = useCallback(({ item }: any) => (
    <TaskItem task={item} onComplete={handleComplete} onDelete={handleDelete} onEdit={openEdit} />
  ), [handleComplete, handleDelete, openEdit]);

  const renderHeader = () => (
    <View>
      <Animated.View entering={Platform.OS !== 'web' ? FadeInUp : undefined} style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Tasks</Text>
          <Text style={styles.headerSubtitle}>{pendingCount === 0 ? '—' : pendingCount} pending · {completedCount === 0 ? '—' : completedCount} done</Text>
        </View>
        <Pressable onPress={openCreate} style={({ pressed }) => [styles.fabBtn, { opacity: pressed ? 0.8 : 1 }]}>
          <Plus size={20} color="#FFF" />
        </Pressable>
      </Animated.View>

      <Animated.View entering={Platform.OS !== 'web' ? FadeInUp.delay(100) : undefined} style={styles.statsRow}>
        {[
          { icon: AlertCircle, label: "Must", count: tasks.filter(t => t.priority === "must" && t.status === "pending").length, color: "#C1584B", bg: "rgba(193,88,75,0.1)" },
          { icon: Clock, label: "Should", count: tasks.filter(t => t.priority === "should" && t.status === "pending").length, color: "#E3A857", bg: "rgba(227,168,87,0.1)" },
          { icon: CheckCircle, label: "Optional", count: tasks.filter(t => t.priority === "optional" && t.status === "pending").length, color: "#6E6D68", bg: "rgba(110,109,104,0.1)" },
        ].map((s, i) => {
          const Icon = s.icon;
          return (
          <View key={i} style={[styles.statBox, { backgroundColor: s.bg }]}>
            <Icon size={14} color={s.color} style={{ marginRight: 6 }} />
            <View>
              <Text style={styles.statCount}>{s.count === 0 ? '—' : s.count}</Text>
              <Text style={styles.statLabel}>{s.label}</Text>
            </View>
          </View>
          );
        })}
      </Animated.View>

      <Animated.View entering={Platform.OS !== 'web' ? FadeInUp.delay(150) : undefined} style={styles.searchRow}>
        <View style={styles.searchInputContainer}>
          <Search size={16} color="rgba(255,255,255,0.4)" style={{ marginRight: 8 }} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search tasks..."
            placeholderTextColor="rgba(255,255,255,0.3)"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>
        <Pressable onPress={() => setShowFilters(!showFilters)} style={[styles.filterBtn, showFilters && styles.filterBtnActive]}>
          <SlidersHorizontal size={16} color={showFilters ? COLORS.accent : "rgba(255,255,255,0.4)"} />
        </Pressable>
      </Animated.View>

      {showFilters && (
        <Animated.View
          entering={Platform.OS !== 'web' ? SlideInUp : undefined}
          exiting={Platform.OS !== 'web' ? SlideOutUp : undefined}
          layout={Platform.OS !== 'web' ? Layout.springify() : undefined}
          style={styles.filtersContainer}
        >
          <Text style={styles.filterSectionTitle}>Priority</Text>
          <View style={styles.filterGroupRow}>
            {["all", ...priorities].map(f => (
              <Pressable key={f} onPress={() => setFilterPriority(f)}
                style={[styles.filterPill, filterPriority === f ? styles.filterPillActive : styles.filterPillInactive]}>
                <Text style={[styles.filterPillText, filterPriority === f && { color: '#FFF' }]}>
                  {f === "all" ? "All" : f}
                </Text>
              </Pressable>
            ))}
          </View>
          <Text style={[styles.filterSectionTitle, { marginTop: 12 }]}>Status</Text>
          <View style={styles.filterGroupRow}>
            {["all", "pending", "completed"].map(f => (
              <Pressable key={f} onPress={() => setFilterStatus(f)}
                style={[styles.filterPill, filterStatus === f ? styles.filterPillActiveStatus : styles.filterPillInactive]}>
                <Text style={[styles.filterPillText, filterStatus === f && { color: '#000' }]}>
                  {f}
                </Text>
              </Pressable>
            ))}
          </View>
        </Animated.View>
      )}
    </View>
  );

  const renderFooter = () => (
    <View>
      <HistoryChart 
        data={last7DaysData} 
        color={COLORS.accent} 
        title="7-Day Productivity History" 
        unit=" tasks" 
        type="bar"
      />
      <WeekHistory tasks={tasks} />
    </View>
  );

  const renderEmpty = () => {
    if (loading) {
      return (
        <View style={{ gap: 10 }}>
          {[1, 2, 3, 4, 5].map(i => (
            <View key={i} style={styles.skeletonItem} />
          ))}
        </View>
      );
    }
    return (
      <EmptyState 
        title="No tasks found" 
        subtitle={searchQuery ? "Try a different search" : "Tap + to add your first task"} 
      />
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.bgGlow} />
      <Confetti active={showConfetti} />

      <SectionList
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        sections={sections}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={renderHeader}
        ListFooterComponent={renderFooter}
        ListEmptyComponent={renderEmpty}
        initialNumToRender={10}
        windowSize={5}
        removeClippedSubviews={Platform.OS === 'android'}
        renderItem={renderTaskItem}
        renderSectionHeader={({ section }) => {
          if (section.type === 'completed') {
            return (
              <Animated.View entering={FadeInUp.delay(350)}>
                <Text style={styles.completedHeader}>✅ Completed ({section.data.length})</Text>
              </Animated.View>
            );
          }
          const meta = (section as any).meta;
          return (
            <Animated.View entering={Platform.OS !== 'web' ? FadeInUp : undefined}>
              <View style={[styles.priorityGroupHeader, { backgroundColor: meta.bg, borderColor: meta.border, marginTop: 16 }]}>
                <Text style={[styles.priorityGroupText, { color: meta.color }]}>{meta.label}</Text>
              </View>
            </Animated.View>
          );
        }}
      />

      {/* Create/Edit Bottom Sheet */}
      <BottomSheet open={sheetOpen} onClose={() => setSheetOpen(false)} title={editTask ? "Edit Task" : "New Task"}>
        <View style={styles.sheetForm}>
          <Text style={styles.formLabel}>TITLE</Text>
          <TextInput
            style={styles.sheetInput}
            placeholder="What needs to be done?"
            placeholderTextColor="rgba(255,255,255,0.3)"
            value={title}
            onChangeText={setTitle}
            autoFocus={sheetOpen && !editTask}
          />

          <Text style={styles.formLabel}>PRIORITY</Text>
          <View style={styles.formPriorityRow}>
            {priorities.map(p => {
              const isActive = priority === p;
              const color = priorityMeta[p].color;
              return (
                <Pressable
                  key={p}
                  onPress={() => setPriority(p)}
                  style={[
                    styles.formPriorityBtn,
                    isActive ? { backgroundColor: priorityMeta[p].bg, borderColor: priorityMeta[p].border } : {}
                  ]}
                >
                  <Text style={[styles.formPriorityText, { color: isActive ? color : 'rgba(255,255,255,0.3)' }]}>{p}</Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.formLabel}>TAG</Text>
          <View style={styles.formTagGrid}>
            {tags.map(t => (
              <Pressable key={t} onPress={() => setTag(tag === t ? "" : t)}
                style={[styles.formTagBtn, tag === t && styles.formTagBtnActive]}>
                <Text style={[styles.formTagText, tag === t && { color: COLORS.primary }]}>{t}</Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.formLabel}>DUE DATE</Text>
          {Platform.OS === 'web' ? (
            <TextInput
              style={styles.sheetInput}
              {...({ type: 'date' } as any)}
              value={dueDate}
              onChangeText={setDueDate}
            />
          ) : (
            <Pressable
              onPress={() => setShowDatePicker(true)}
              style={[styles.sheetInput, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}
            >
              <Text style={{ color: dueDate ? '#FFF' : 'rgba(255,255,255,0.3)' }}>
                {dueDate || "Select a date..."}
              </Text>
              <CalendarIcon size={16} color={COLORS.accent} />
            </Pressable>
          )}

          {Platform.OS !== 'web' && showDatePicker && (
            <DateTimePicker
              value={dueDate ? new Date(dueDate) : new Date()}
              mode="date"
              display="default"
              onChange={(event, selectedDate) => {
                setShowDatePicker(false);
                if (selectedDate) {
                  setDueDate(selectedDate.toISOString().split('T')[0]);
                }
              }}
              minimumDate={new Date()}
            />
          )}

          <Text style={styles.formLabel}>RECURRENCE</Text>
          <View style={styles.formPriorityRow}>
            {["none", "daily", "weekly", "monthly", "custom"].map(r => (
              <Pressable key={r} onPress={() => setRecurrence(r)}
                style={[styles.formPriorityBtn, recurrence === r && { backgroundColor: 'rgba(255,255,255,0.1)', borderColor: COLORS.accent }]}>
                <Text style={[styles.formPriorityText, { color: recurrence === r ? COLORS.accent : 'rgba(255,255,255,0.3)' }]}>{r}</Text>
              </Pressable>
            ))}
          </View>

          {recurrence === 'custom' && (
            <Animated.View entering={FadeInUp} style={{ marginTop: 12 }}>
              <Text style={[styles.formLabel, { marginBottom: 8 }]}>SELECT DAYS</Text>
              <View style={styles.daySelectorRow}>
                {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => {
                  const isActive = selectedDays.includes(i);
                  return (
                    <Pressable
                      key={i}
                      onPress={() => {
                        setSelectedDays(prev => isActive ? prev.filter(day => day !== i) : [...prev, i].sort());
                      }}
                      style={[styles.dayCircle, isActive && styles.dayCircleActive]}
                    >
                      <Text style={[styles.dayText, isActive && styles.dayTextActive]}>{d}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </Animated.View>
          )}

          <Text style={styles.formLabel}>NOTES</Text>
          <TextInput
            style={[styles.sheetInput, { height: 60, textAlignVertical: 'top' }]}
            placeholder="Additional details..."
            placeholderTextColor="rgba(255,255,255,0.3)"
            value={notes}
            onChangeText={setNotes}
            multiline
          />

          <View style={styles.formActionRow}>
            {editTask && (
              <Pressable onPress={() => { handleDelete(editTask); setSheetOpen(false); }} style={styles.deleteBtn}>
                <Text style={styles.deleteBtnText}>Delete</Text>
              </Pressable>
            )}
            <Pressable onPress={handleSave} style={styles.saveBtn}>
              <Text style={styles.saveBtnText}>{editTask ? "Save Changes" : "Create Task"}</Text>
            </Pressable>
          </View>
        </View>
      </BottomSheet>
    </View>
  );
}

/* ─────────────────────────────────────────────────
   WeekHistory: shows last 7 days of completed tasks
───────────────────────────────────────────────── */
function WeekHistory({ tasks }: { tasks: any[] }) {
  const [expanded, setExpanded] = useState(false);

  const weekDays = useMemo(() => {
    const days: { dateStr: string; label: string; tasks: any[] }[] = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];
      const isToday = i === 0;
      const label = isToday
        ? 'Today'
        : i === 1
        ? 'Yesterday'
        : d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
      const dayTasks = tasks.filter(
        t => t.status === 'completed' && (t.updated_date || t.created_date || '').startsWith(dateStr)
      );
      days.push({ dateStr, label, tasks: dayTasks });
    }
    return days.reverse(); // most recent first
  }, [tasks]);

  const totalThisWeek = weekDays.reduce((a, d) => a + d.tasks.length, 0);

  return (
    <View style={histStyles.container}>
      <Pressable onPress={() => setExpanded(e => !e)} style={histStyles.header}>
        <View style={histStyles.headerLeft}>
          <History size={14} color={COLORS.accent} />
          <Text style={histStyles.title}>Past 7 Days History</Text>
        </View>
        <View style={histStyles.badge}>
          <Text style={histStyles.badgeText}>{totalThisWeek} done</Text>
        </View>
      </Pressable>

      {expanded && (
        <Animated.View entering={FadeInUp}>
          {weekDays.map(day => (
            <View key={day.dateStr} style={histStyles.dayBlock}>
              <View style={histStyles.dayHeader}>
                <Text style={histStyles.dayLabel}>{day.label}</Text>
                <View style={[
                  histStyles.dayCount,
                  { backgroundColor: day.tasks.length > 0 ? 'rgba(52,211,153,0.15)' : 'rgba(255,255,255,0.04)' }
                ]}>
                  <Text style={[
                    histStyles.dayCountText,
                    { color: day.tasks.length > 0 ? '#34d399' : 'rgba(255,255,255,0.2)' }
                  ]}>
                    {day.tasks.length === 0 ? '—' : day.tasks.length + ' tasks'}
                  </Text>
                </View>
              </View>
              {day.tasks.length === 0 ? (
                <Text style={histStyles.emptyDay}>—</Text>
              ) : (
                day.tasks.map((t, idx) => (
                  <View key={t.id || idx} style={histStyles.taskRow}>
                    <View style={[
                      histStyles.taskDot,
                      { backgroundColor: t.priority === 'must' ? '#C1584B' : t.priority === 'should' ? '#E3A857' : '#6E6D68' }
                    ]} />
                    <Text style={histStyles.taskTitle} numberOfLines={1}>{t.title}</Text>
                    {t.tag ? <Text style={histStyles.taskTag}>{t.tag}</Text> : null}
                  </View>
                ))
              )}
            </View>
          ))}
        </Animated.View>
      )}
    </View>
  );
}

const histStyles = StyleSheet.create({
  container: {
    marginTop: 24,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 12,
    fontWeight: '900',
    color: 'rgba(255,255,255,0.7)',
    letterSpacing: 0.3,
  },
  badge: {
    backgroundColor: 'rgba(52,211,153,0.12)',
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: 'rgba(52,211,153,0.25)',
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '900',
    color: '#34d399',
  },
  dayBlock: {
    paddingHorizontal: 16,
    paddingBottom: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.05)',
  },
  dayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  dayLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.6)',
  },
  dayCount: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  dayCountText: {
    fontSize: 10,
    fontWeight: '700',
  },
  emptyDay: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.18)',
    fontStyle: 'italic',
    marginLeft: 4,
  },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  taskDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  taskTitle: {
    flex: 1,
    fontSize: 12,
    color: 'rgba(255,255,255,0.6)',
  },
  taskTag: {
    fontSize: 10,
    color: 'rgba(255,255,255,0.25)',
    fontWeight: '600',
  },
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  bgGlow: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: 'rgba(227,168,87,0.06)',
    transform: [{ scale: 2 }],
  },
  scrollContent: {
    padding: SPACING.lg,
    paddingTop: 60,
    paddingBottom: 40,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '900',
    color: COLORS.textPrimary,
    letterSpacing: -0.5,
  },
  headerSubtitle: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  fabBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.accent,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  statBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  statCount: {
    fontSize: 15,
    fontWeight: '900',
    color: COLORS.textPrimary,
    letterSpacing: -0.3,
  },
  statLabel: {
    fontSize: 9,
    color: COLORS.textMuted,
    marginTop: 1,
  },
  searchRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  searchInputContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    ...SURFACE_1,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
  },
  searchInput: {
    flex: 1,
    height: 44,
    color: COLORS.textPrimary,
    fontSize: 14,
  },
  filterBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.sm,
    ...SURFACE_1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterBtnActive: {
    backgroundColor: 'rgba(227,168,87,0.15)',
    borderColor: 'rgba(227,168,87,0.3)',
  },
  filtersContainer: {
    marginBottom: 16,
  },
  filterSectionTitle: {
    fontSize: 10,
    fontWeight: 'bold',
    color: 'rgba(255,255,255,0.4)',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 8,
  },
  filterGroupRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
  },
  filterPillInactive: {
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderColor: 'rgba(255,255,255,0.08)',
  },
  filterPillActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  filterPillActiveStatus: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.4)',
    textTransform: 'capitalize',
  },
  priorityGroupHeader: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 12,
  },
  priorityGroupText: {
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  completedHeader: {
    fontSize: 10,
    fontWeight: 'bold',
    color: 'rgba(255,255,255,0.4)',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 12,
    marginTop: 8,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(111,168,111,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FFF',
  },
  emptySub: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.4)',
    marginTop: 4,
  },
  sheetForm: {
    gap: 16,
  },
  formLabel: {
    fontSize: 10,
    fontWeight: '900',
    color: 'rgba(255,255,255,0.4)',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: -8,
  },
  sheetInput: {
    width: '100%',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: '#FFF',
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    fontSize: 14,
  },
  formPriorityRow: {
    flexDirection: 'row',
    gap: 8,
  },
  formPriorityBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
  },
  formPriorityText: {
    fontSize: 10,
    fontWeight: '900',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  formTagGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  formTagBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  formTagBtnActive: {
    backgroundColor: 'rgba(227,168,87,0.15)',
    borderColor: 'rgba(227,168,87,0.3)',
  },
  formTagText: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.4)',
  },
  formActionRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  deleteBtn: {
    flex: 1,
    paddingVertical: 16,
    borderRadius: 14,
    backgroundColor: 'rgba(193,88,75,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(193,88,75,0.2)',
    alignItems: 'center',
  },
  deleteBtnText: {
    color: '#C1584B',
    fontWeight: '900',
    fontSize: 14,
  },
  saveBtn: {
    flex: 2,
    paddingVertical: 16,
    borderRadius: 14,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
  },
  saveBtnText: {
    color: '#FFF',
    fontWeight: '900',
    fontSize: 14,
  },
  skeletonItem: {
    height: 72,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  daySelectorRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
    marginBottom: 16,
  },
  dayCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.05)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  dayCircleActive: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  dayText: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 12,
    fontWeight: 'bold',
  },
  dayTextActive: {
    color: '#000',
  },
});
