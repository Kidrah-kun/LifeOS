import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, TextInput, Platform, FlatList } from 'react-native';
import Animated, { FadeInUp, FadeIn } from 'react-native-reanimated';
import { Plus, Flame, Bell, BellOff, Droplet, Activity, Book, Heart, Trophy, Target, Edit, Moon, Coffee, Pill, Brain, Sun, Music, Palette, Waves, Apple, Briefcase, FileText } from 'lucide-react-native';
import { useFocusEffect } from '@react-navigation/native';
import { base44 } from '../api/base44Client';
import { COLORS, SPACING } from '../theme';
import { scheduleHabitNotification, cancelHabitNotification } from '../utils/notifications';

import HabitCard from '../components/lifeos/HabitCard';
import BottomSheet from '../components/lifeos/BottomSheet';
import ProgressRing from '../components/lifeos/ProgressRing';
import { isHealthConnectAvailable, initHealthConnect, requestHealthPermissions, checkHealthPermissions, readDayHealthData } from '../api/healthConnect';
import { SkeletonList } from '../components/lifeos/SkeletonLoader';
import { showToast } from '../components/lifeos/Toast';
import { getFocusTags, DEFAULT_FOCUS_TAGS, FocusTag } from '../utils/focusTags';

const habitIcons = ["💧", "🏃", "📚", "🧘", "💪", "🎯", "✍️", "😴", "🥗", "💊", "🧠", "☀️", "🌙", "🎵", "🎨", "🚶", "🏊", "🍎", "🧹", "📝"];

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

const habitColors = ["Violet", "Teal", "Orange", "Pink", "Blue"];

export default function Habits() {
  const [habits, setHabits] = useState<any[]>([]);
  const [checkIns, setCheckIns] = useState<any[]>([]);
  const [healthToday, setHealthToday] = useState<any>(null);
  const [focusToday, setFocusToday] = useState<any>({});
  const [activeTags, setActiveTags] = useState<FocusTag[]>(DEFAULT_FOCUS_TAGS);
  const [loading, setLoading] = useState(true);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<any>(null);

  const [habitName, setHabitName] = useState("");
  const [habitIcon, setHabitIcon] = useState("💧");
  const [habitColor, setHabitColor] = useState("Violet");
  const [healthMetric, setHealthMetric] = useState("none");
  const [healthGoal, setHealthGoal] = useState("");
  const [focusTag, setFocusTag] = useState("none");
  const [focusGoalMins, setFocusGoalMins] = useState("");
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderHour, setReminderHour] = useState(8);
  const [reminderMinute, setReminderMinute] = useState(0);

  const todayStr = new Date().toISOString().split("T")[0];

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  const loadData = async () => {
    const [h, c, hl, fs, tagsList] = await Promise.all([
      base44.entities.Habit.list("-created_date", 50),
      base44.entities.HabitCheckIn.list("-created_date", 1000),
      base44.entities.HealthLog.list("-date", 100),
      base44.entities.FocusSession.list("-created_date", 500),
      getFocusTags(),
    ]);
    setActiveTags(tagsList);

    let resolvedHealthToday = hl.find((x: any) => x.date === todayStr) || null;

    if (Platform.OS === 'android') {
      try {
        const available = await isHealthConnectAvailable();
        if (available) {
          const inited = await initHealthConnect();
          if (inited) {
            // Check existing permissions first — requestPermission returns [] if already granted
            let hasPerms = await checkHealthPermissions();
            if (!hasPerms) {
              const granted = await requestHealthPermissions();
              hasPerms = granted && granted.length > 0;
            }
            if (hasPerms) {
              const liveData = await readDayHealthData(todayStr);
              // Merge live data on top of DB log — live wins for numeric metrics
              resolvedHealthToday = { ...(resolvedHealthToday || {}), ...liveData };
            }
          }
        }
      } catch (e) {
        console.log('HC read in Habits skipped:', e);
      }
    }

    setHealthToday(resolvedHealthToday);

    // Build today's focus minutes object
    const todayFocus: { [tag: string]: number } = {};
    for (const session of fs) {
      if (session.date === todayStr) {
        const tag = session.tag || "other";
        todayFocus[tag] = (todayFocus[tag] || 0) + (session.duration_minutes || 0);
        todayFocus["any"] = (todayFocus["any"] || 0) + (session.duration_minutes || 0);
      }
    }
    setFocusToday(todayFocus);

    // Build a map of date -> health metrics to verify auto-completion
    const healthMap: { [date: string]: any } = {};
    for (const log of hl) {
      healthMap[log.date] = log;
    }
    if (resolvedHealthToday) {
      healthMap[todayStr] = { ...(healthMap[todayStr] || {}), ...resolvedHealthToday };
    }

    // Build a map of date -> focus tag -> total minutes to verify auto-completion
    const focusMinutesMap: { [date: string]: { [tag: string]: number } } = {};
    for (const session of fs) {
      const date = session.date;
      if (!date) continue;
      if (!focusMinutesMap[date]) {
        focusMinutesMap[date] = {};
      }
      const tag = session.tag || "other";
      focusMinutesMap[date][tag] = (focusMinutesMap[date][tag] || 0) + (session.duration_minutes || 0);
      focusMinutesMap[date]["any"] = (focusMinutesMap[date]["any"] || 0) + (session.duration_minutes || 0);
    }

    // Auto check-in any active habits linked to health or focus goals where the goal was met
    const newCheckInsToCreate: any[] = [];
    const existingCheckInMap = new Set(c.map((x: any) => `${x.habit_id}_${x.date}`));
    const activeHabits = h.filter((x: any) => x.active !== false);

    for (const habit of activeHabits) {
      // 1. Health metric goals
      if (habit.health_metric && habit.health_metric !== "none" && habit.health_goal != null) {
        const metric = habit.health_metric;
        const goal = habit.health_goal;

        // Check each day we have health data for
        for (const date of Object.keys(healthMap)) {
          const dayLog = healthMap[date];
          const val = dayLog[metric] || 0;
          if (val >= goal) {
            const key = `${habit.id}_${date}`;
            if (!existingCheckInMap.has(key)) {
              newCheckInsToCreate.push({ habit_id: habit.id, date });
            }
          }
        }
      }

      // 2. Focus session goals
      if (habit.focus_tag && habit.focus_tag !== "none" && habit.focus_goal_mins != null) {
        const tag = habit.focus_tag;
        const goalMins = habit.focus_goal_mins;

        // Check each day we have focus data for
        for (const date of Object.keys(focusMinutesMap)) {
          const tagMins = focusMinutesMap[date][tag] || 0;
          if (tagMins >= goalMins) {
            const key = `${habit.id}_${date}`;
            if (!existingCheckInMap.has(key)) {
              newCheckInsToCreate.push({ habit_id: habit.id, date });
            }
          }
        }
      }
    }

    let finalCheckIns = c;
    if (newCheckInsToCreate.length > 0) {
      try {
        const createdCheckIns = await Promise.all(
          newCheckInsToCreate.map(async item => {
            const newCheckIn = await base44.entities.HabitCheckIn.create(item);
            return newCheckIn;
          })
        );
        finalCheckIns = [...createdCheckIns, ...c];
      } catch (err) {
        console.error('Failed to auto-create habit check-ins:', err);
      }
    }

    setHabits(activeHabits);
    setCheckIns(finalCheckIns);
    setLoading(false);
  };

  const getStreak = useCallback((habitId: string) => {
    const dates = checkIns.filter(c => c.habit_id === habitId).map(c => c.date).sort().reverse();
    let count = 0;
    const d = new Date();
    for (let i = 0; i < 365; i++) {
      const ds = d.toISOString().split("T")[0];
      if (dates.includes(ds)) count++; else if (i > 0) break;
      d.setDate(d.getDate() - 1);
    }
    return count;
  }, [checkIns]);

  const isCheckedToday = useCallback((habitId: string) => checkIns.some(c => c.habit_id === habitId && c.date === todayStr), [checkIns, todayStr]);

  const toggleCheckIn = useCallback(async (habitId: string) => {
    const existing = checkIns.find(c => c.habit_id === habitId && c.date === todayStr);
    if (existing) {
      await base44.entities.HabitCheckIn.delete(existing.id);
      setCheckIns(prev => prev.filter(c => c.id !== existing.id));
    } else {
      const n = await base44.entities.HabitCheckIn.create({ habit_id: habitId, date: todayStr });
      setCheckIns(prev => [n, ...prev]);
    }
  }, [checkIns, todayStr]);

  const openCreate = () => {
    setEditingHabit(null); setHabitName(""); setHabitIcon("💧"); setHabitColor("Violet");
    setHealthMetric("none"); setHealthGoal("");
    setFocusTag("none"); setFocusGoalMins("");
    setReminderEnabled(false); setReminderHour(8); setReminderMinute(0);
    setSheetOpen(true);
  };

  const openEdit = useCallback((habit: any) => {
    setEditingHabit(habit);
    setHabitName(habit.name);
    setHabitIcon(habit.icon || "💧");
    setHabitColor(habit.color || "Violet");
    setHealthMetric(habit.health_metric || "none");
    setHealthGoal(habit.health_goal ? String(habit.health_goal) : "");
    setFocusTag(habit.focus_tag || "none");
    setFocusGoalMins(habit.focus_goal_mins ? String(habit.focus_goal_mins) : "");
    setReminderEnabled(habit.reminder_enabled === true);
    setReminderHour(habit.reminder_hour ?? 8);
    setReminderMinute(habit.reminder_minute ?? 0);
    setSheetOpen(true);
  }, []);

  const saveHabit = async () => {
    if (!habitName.trim()) return;
    const data = {
      name: habitName.trim(),
      icon: habitIcon,
      color: habitColor,
      active: true,
      health_metric: healthMetric !== "none" ? healthMetric : undefined,
      health_goal: healthGoal ? Number(healthGoal) : undefined,
      focus_tag: focusTag !== "none" ? focusTag : undefined,
      focus_goal_mins: focusGoalMins ? Number(focusGoalMins) : undefined,
      reminder_enabled: reminderEnabled,
      reminder_hour: reminderEnabled ? reminderHour : undefined,
      reminder_minute: reminderEnabled ? reminderMinute : undefined,
    };
    let savedHabit: any;
    if (editingHabit) {
      await base44.entities.Habit.update(editingHabit.id, data);
      setHabits(prev => prev.map(h => h.id === editingHabit.id ? { ...h, ...data } : h));
      savedHabit = { ...editingHabit, ...data };
    } else {
      const h = await base44.entities.Habit.create(data);
      setHabits(prev => [h, ...prev]);
      savedHabit = h;
    }
    // Schedule or cancel notification
    if (reminderEnabled) {
      await scheduleHabitNotification(savedHabit.id, savedHabit.name, savedHabit.icon || '🎯', reminderHour, reminderMinute);
    } else {
      await cancelHabitNotification(savedHabit.id);
    }
    setSheetOpen(false);
  };

  const deleteHabit = async (id: string) => {
    await cancelHabitNotification(id); // cancel notification first
    await base44.entities.Habit.delete(id);
    setHabits(prev => prev.filter(h => h.id !== id));
    setSheetOpen(false);
  };

  const todayDone = habits.filter(h => isCheckedToday(h.id)).length;
  const overallPct = habits.length > 0 ? Math.round((todayDone / habits.length) * 100) : 0;


  const renderHabitItem = useCallback(({ item, index }: any) => (
    <HabitCard
      habit={item}
      checkIns={checkIns.filter((c: any) => c.habit_id === item.id)}
      isCheckedToday={isCheckedToday(item.id)}
      streak={getStreak(item.id)}
      onToggle={toggleCheckIn}
      onEdit={openEdit}
      healthToday={healthToday}
      focusToday={focusToday}
      index={index}
    />
  ), [checkIns, isCheckedToday, getStreak, toggleCheckIn, openEdit, healthToday, focusToday]);

  if (loading) {
    return (
      <View style={[styles.container, { padding: 20, paddingTop: 80 }]}>
        <SkeletonList count={4} />
      </View>
    );
  }

  const renderHeader = () => (
    <View style={{ marginBottom: 16 }}>
      {/* Header */}
      <Animated.View entering={Platform.OS !== 'web' ? FadeInUp : undefined} style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Habits</Text>
          <Text style={styles.headerSubtitle}>{todayDone}/{habits.length} complete today</Text>
        </View>
        <Pressable onPress={openCreate} style={({ pressed }) => [styles.fabBtn, { opacity: pressed ? 0.8 : 1 }]}>
          <Plus size={20} color="#FFF" />
        </Pressable>
      </Animated.View>

      {/* Progress Overview */}
      {(() => {
        const maxStreak = habits.length > 0 ? Math.max(0, ...habits.map(h => getStreak(h.id))) : 0;
        let milestone = null;
        if (maxStreak >= 30) milestone = 30;
        else if (maxStreak >= 7) milestone = 7;

        return (
          <View style={{ gap: 12 }}>
            {milestone && (
              <Animated.View entering={Platform.OS !== 'web' ? FadeInUp.delay(50) : undefined} style={styles.milestoneBanner}>
                <Flame size={16} color={COLORS.accent} />
                <Text style={styles.milestoneText}>Incredible! You hit a {milestone}-day streak. Keep it up 🔥</Text>
              </Animated.View>
            )}
            
            {habits.length > 0 && (
              <Animated.View entering={Platform.OS !== 'web' ? FadeInUp.delay(100) : undefined} style={styles.overviewBox}>
                <ProgressRing
                  value={overallPct}
                  max={100}
                  size={84}
                  stroke={7}
                  color={COLORS.accent}
                  glowColor="rgba(227,168,87,0.4)"
                  label={`${overallPct}%`}
                  sublabel="done"
                />
                <View style={styles.overviewText}>
                  <Text style={styles.overviewTitle}>Today's Progress</Text>
                  <Text style={styles.overviewSubtitle}>{todayDone} of {habits.length} habits complete</Text>
                  <View style={styles.miniIconGrid}>
                    {habits.map(h => {
                      const checked = isCheckedToday(h.id);
                      const IconComponent = EMOJI_TO_ICON[h.icon] || Target;
                      return (
                        <View key={h.id} style={[styles.miniIconBox, { opacity: checked ? 1 : 0.2 }]}>
                          <IconComponent size={14} color={COLORS.textPrimary} />
                        </View>
                      );
                    })}
                  </View>
                </View>
              </Animated.View>
            )}
          </View>
        );
      })()}
    </View>
  );

  const renderEmpty = () => (
    <Animated.View entering={Platform.OS !== 'web' ? FadeIn : undefined} style={styles.emptyContainer}>
      <View style={styles.emptyIconCircle}>
        <Text style={{ fontSize: 36 }}>🔥</Text>
      </View>
      <Text style={styles.emptyTitle}>No habits yet</Text>
      <Text style={styles.emptySub}>Build your daily discipline system</Text>
      <Pressable onPress={openCreate} style={styles.createFirstBtn}>
        <Text style={styles.createFirstText}>Create First Habit</Text>
      </Pressable>
    </Animated.View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.bgGlow} />

      <FlatList
        data={habits}
        keyExtractor={h => h.id}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={renderEmpty}
        initialNumToRender={8}
        windowSize={5}
        removeClippedSubviews={Platform.OS === 'android'}
        renderItem={renderHabitItem}
      />

      {/* Create/Edit Bottom Sheet */}
      <BottomSheet open={sheetOpen} onClose={() => setSheetOpen(false)} title={editingHabit ? "Edit Habit" : "New Habit"}>
        <View style={styles.sheetForm}>

          <Text style={styles.formLabel}>NAME</Text>
          <TextInput
            style={styles.sheetInput}
            placeholder="e.g. Morning Meditation"
            placeholderTextColor="rgba(255,255,255,0.3)"
            value={habitName}
            onChangeText={setHabitName}
            autoFocus={sheetOpen && !editingHabit}
          />

          <Text style={styles.formLabel}>ICON</Text>
          <View style={styles.iconGrid}>
            {habitIcons.map(icon => {
              const IconComponent = EMOJI_TO_ICON[icon] || Target;
              return (
                <Pressable
                  key={icon}
                  onPress={() => setHabitIcon(icon)}
                  style={[styles.iconBtn, habitIcon === icon ? styles.iconBtnActive : {}]}
                >
                  <IconComponent size={20} color={habitIcon === icon ? COLORS.accent : COLORS.textMuted} />
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.formLabel}>LINK TO HEALTH METRIC</Text>
          <View style={styles.colorRow}>
            {["none", "steps", "active_calories", "water_ml"].map(m => (
              <Pressable key={m} onPress={() => { setHealthMetric(m); if (m !== "none") setFocusTag("none"); }}
                style={[styles.colorBtn, healthMetric === m && { borderColor: COLORS.accent, backgroundColor: 'rgba(255,255,255,0.08)' }]}>
                <Text style={[styles.colorBtnText, { color: healthMetric === m ? COLORS.accent : 'rgba(255,255,255,0.3)' }]}>{m.replace('_', ' ')}</Text>
              </Pressable>
            ))}
          </View>
          {healthMetric !== "none" && (
            <TextInput
              style={styles.sheetInput}
              placeholder="Goal value (e.g. 10000)"
              placeholderTextColor="rgba(255,255,255,0.3)"
              keyboardType="numeric"
              value={healthGoal}
              onChangeText={setHealthGoal}
            />
          )}

          <Text style={styles.formLabel}>LINK TO FOCUS SESSION</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
            <View style={styles.colorRow}>
              {["none", ...activeTags.map(t => t.id), "any"].map(tagId => {
                const tagObj = activeTags.find(t => t.id === tagId);
                const displayLabel = tagId === "none" ? "none" : tagId === "any" ? "any task" : (tagObj ? `${tagObj.emoji} ${tagObj.label}` : tagId);
                return (
                  <Pressable key={tagId} onPress={() => { setFocusTag(tagId); if (tagId !== "none") setHealthMetric("none"); }}
                    style={[styles.colorBtn, focusTag === tagId && { borderColor: COLORS.accent, backgroundColor: 'rgba(255,255,255,0.08)' }]}>
                    <Text style={[styles.colorBtnText, { color: focusTag === tagId ? COLORS.accent : 'rgba(255,255,255,0.3)' }]}>
                      {displayLabel}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
          {focusTag !== "none" && (
            <TextInput
              style={styles.sheetInput}
              placeholder="Goal minutes (e.g. 30)"
              placeholderTextColor="rgba(255,255,255,0.3)"
              keyboardType="numeric"
              value={focusGoalMins}
              onChangeText={setFocusGoalMins}
            />
          )}

          {/* Daily Reminder */}
          <Text style={styles.formLabel}>DAILY REMINDER</Text>
          <Pressable onPress={() => setReminderEnabled(v => !v)}
            style={[styles.reminderToggle, reminderEnabled && { borderColor: COLORS.accent, backgroundColor: 'rgba(227,168,87,0.08)' }]}>
            {reminderEnabled
              ? <Bell size={16} color={COLORS.accent} />
              : <BellOff size={16} color="rgba(255,255,255,0.3)" />}
            <Text style={[styles.reminderToggleText, { color: reminderEnabled ? COLORS.accent : 'rgba(255,255,255,0.3)' }]}>
              {reminderEnabled ? 'Reminder ON' : 'Reminder OFF — tap to enable'}
            </Text>
          </Pressable>

          {reminderEnabled && (
            <View style={styles.timePickerRow}>
              <View style={styles.timePickerCol}>
                <Text style={styles.timePickerLabel}>HOUR</Text>
                <View style={styles.timeAdjRow}>
                  <Pressable
                    onPress={() => {
                      const h12 = reminderHour % 12 || 12;
                      const isPm = reminderHour >= 12;
                      const newH12 = h12 === 1 ? 12 : h12 - 1;
                      setReminderHour(isPm ? (newH12 === 12 ? 12 : newH12 + 12) : (newH12 === 12 ? 0 : newH12));
                    }}
                    style={styles.timeAdj}
                  >
                    <Text style={styles.timeAdjText}>-</Text>
                  </Pressable>
                  <Text style={styles.timeValue}>
                    {String(reminderHour % 12 || 12).padStart(2, '0')}
                  </Text>
                  <Pressable
                    onPress={() => {
                      const h12 = reminderHour % 12 || 12;
                      const isPm = reminderHour >= 12;
                      const newH12 = h12 === 12 ? 1 : h12 + 1;
                      setReminderHour(isPm ? (newH12 === 12 ? 12 : newH12 + 12) : (newH12 === 12 ? 0 : newH12));
                    }}
                    style={styles.timeAdj}
                  >
                    <Text style={styles.timeAdjText}>+</Text>
                  </Pressable>
                </View>
              </View>
              <Text style={styles.timeColon}>:</Text>
              <View style={styles.timePickerCol}>
                <Text style={styles.timePickerLabel}>MIN</Text>
                <View style={styles.timeAdjRow}>
                  <Pressable onPress={() => setReminderMinute(m => Math.max(0, m - 5))} style={styles.timeAdj}>
                    <Text style={styles.timeAdjText}>-</Text>
                  </Pressable>
                  <Text style={styles.timeValue}>{String(reminderMinute).padStart(2, '0')}</Text>
                  <Pressable onPress={() => setReminderMinute(m => Math.min(55, m + 5))} style={styles.timeAdj}>
                    <Text style={styles.timeAdjText}>+</Text>
                  </Pressable>
                </View>
              </View>
              {/* Tappable AM/PM toggle */}
              <Pressable
                onPress={() => setReminderHour(h => h >= 12 ? h - 12 : h + 12)}
                style={styles.ampmToggle}
              >
                <Text style={styles.ampmText}>{reminderHour < 12 ? 'AM' : 'PM'}</Text>
              </Pressable>
            </View>
          )}

          <View style={styles.formActionRow}>
            {editingHabit && (
              <Pressable onPress={() => deleteHabit(editingHabit.id)} style={styles.deleteBtn}>
                <Text style={styles.deleteBtnText}>Delete</Text>
              </Pressable>
            )}
            <Pressable onPress={saveHabit} style={styles.saveBtn}>
              <Text style={styles.saveBtnText}>{editingHabit ? "Save" : "Create Habit"}</Text>
            </Pressable>
          </View>

        </View>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  bgGlow: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 250,
    height: 250,
    borderRadius: 125,
    backgroundColor: 'rgba(111,168,111,0.06)',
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
    color: '#FFF',
    letterSpacing: -0.5,
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#B8BAD4',
    marginTop: 2,
  },
  fabBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  overviewBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
    padding: 20,
    borderRadius: 20,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
  },
  overviewText: {
    flex: 1,
  },
  overviewTitle: {
    fontSize: 14,
    fontWeight: '900',
    color: '#FFF',
  },
  overviewSubtitle: {
    fontSize: 12,
    color: '#6B6E92',
    marginTop: 4,
  },
  miniIconGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    marginTop: 12,
  },
  miniIconBox: {
    width: 24,
    height: 24,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  milestoneBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'rgba(227,168,87,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(227,168,87,0.25)',
    padding: 14,
    borderRadius: 16,
  },
  milestoneText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.accent,
  },

  miniIconText: {
    fontSize: 14,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: 'rgba(111,168,111,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(111,168,111,0.25)',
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
    color: 'rgba(183,186,212,0.5)',
    marginTop: 4,
  },
  createFirstBtn: {
    marginTop: 16,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(111,168,111,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(111,168,111,0.25)',
  },
  createFirstText: {
    color: '#6FA86F',
    fontWeight: 'bold',
    fontSize: 14,
  },
  sheetForm: {
    gap: 16,
  },
  formLabel: {
    fontSize: 10,
    fontWeight: '900',
    color: 'rgba(183,186,212,0.5)',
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
  iconGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0.5,
  },
  iconBtnActive: {
    backgroundColor: 'rgba(227,168,87,0.2)',
    borderColor: 'rgba(227,168,87,0.6)',
    opacity: 1,
  },
  iconBtnText: {
    fontSize: 20,
  },
  colorRow: {
    flexDirection: 'row',
    gap: 8,
  },
  colorBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    alignItems: 'center',
  },
  colorBtnText: {
    fontSize: 10,
    fontWeight: '900',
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
    backgroundColor: 'rgba(193,88,75,0.08)',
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
    backgroundColor: COLORS.accent,
    alignItems: 'center',
  },
  saveBtnText: {
    color: '#FFF',
    fontWeight: '900',
    fontSize: 14,
  },
  reminderToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    backgroundColor: COLORS.card,
    marginBottom: 12,
  },
  reminderToggleText: {
    fontSize: 13,
    fontWeight: 'bold',
  },
  timePickerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 12,
    marginBottom: 16,
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(227,168,87,0.2)',
  },
  timePickerCol: {
    alignItems: 'center',
    flex: 1,
  },
  timePickerLabel: {
    fontSize: 9,
    fontWeight: '900',
    color: 'rgba(183,186,212,0.5)',
    letterSpacing: 1,
    marginBottom: 8,
  },
  timeAdjRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  timeAdj: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeAdjText: {
    fontSize: 18,
    fontWeight: '900',
    color: '#FFF',
  },
  timeValue: {
    fontSize: 24,
    fontWeight: '900',
    color: '#FFF',
    minWidth: 36,
    textAlign: 'center',
  },
  timeColon: {
    fontSize: 28,
    fontWeight: '900',
    color: '#6B6E92',
    paddingBottom: 4,
  },
  ampmToggle: {
    justifyContent: 'flex-end',
    paddingBottom: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: 'rgba(227,168,87,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(227,168,87,0.3)',
    marginLeft: 4,
  },
  ampmText: {
    fontSize: 14,
    fontWeight: '900',
    color: COLORS.accent,
    letterSpacing: 1,
  },
});
