import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, Pressable, ActivityIndicator, Platform } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Animated, { FadeInUp, FadeIn } from 'react-native-reanimated';
import { Plus, Zap, ChevronDown, ChevronUp, Flame, Activity, Brain, BookOpen, BarChart2, ChevronRight, Bell, Sparkles } from 'lucide-react-native';
import { base44 } from '../api/base44Client';
import { COLORS, SPACING, FONT_SIZES, RADIUS, SURFACE_1, SURFACE_2 } from '../theme';
import { callGroq } from '../api/groq';
import { isHealthConnectAvailable, readDayHealthData } from '../api/healthConnect';
import AsyncStorage from '@react-native-async-storage/async-storage';
import HeroSection from '../components/lifeos/HeroSection';
import RadialStats from '../components/lifeos/RadialStats';
import TimelineTask from '../components/lifeos/TimelineTask';
import StreakBoard from '../components/lifeos/StreakBoard';
import BottomSheet from '../components/lifeos/BottomSheet';
import ScalePressable from '../components/lifeos/ScalePressable';
import QuickCommand from '../components/lifeos/QuickCommand';
import EmptyState from '../components/lifeos/EmptyState';

export default function Dashboard() {
  const navigation = useNavigation<any>();
  const [tasks, setTasks] = useState<any[]>([]);
  const [habits, setHabits] = useState<any[]>([]);
  const [checkIns, setCheckIns] = useState<any[]>([]);
  const [focusSessions, setFocusSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [healthData, setHealthData] = useState<any>(null);
  const [aiInsight, setAiInsight] = useState('');
  const [fetchingAi, setFetchingAi] = useState(false);
  const [reminders, setReminders] = useState<any[]>([]);
  const [events, setEvents] = useState<any[]>([]);
  const [dailyFocusGoal, setDailyFocusGoal] = useState(60);
  const [aiCoachStyle, setAiCoachStyle] = useState('Encouraging');
  const [displayName, setDisplayName] = useState('Operator');

  const [taskSheet, setTaskSheet] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskPriority, setNewTaskPriority] = useState('must');
  const [streakOpen, setStreakOpen] = useState(false);
  const [doneOpen, setDoneOpen] = useState(false);

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => { loadData(); });
    loadData();
    return unsubscribe;
  }, [navigation]);

  const loadData = async () => {
    try {
      const [focusGoalPref, aiStylePref, namePref] = await Promise.all([
        AsyncStorage.getItem('lifeos_pref_daily_focus_goal_mins'),
        AsyncStorage.getItem('lifeos_pref_ai_coach_style'),
        AsyncStorage.getItem('lifeos_pref_display_name'),
      ]);
      if (focusGoalPref) setDailyFocusGoal(parseInt(focusGoalPref, 10) || 60);
      if (aiStylePref) setAiCoachStyle(aiStylePref);
      if (namePref) setDisplayName(namePref);

      const [t, h, c, f, logs, r, ev] = await Promise.all([
        base44.entities.Task.list('-created_date', 100),
        base44.entities.Habit.list('-created_date', 50),
        base44.entities.HabitCheckIn.list('-created_date', 500),
        base44.entities.FocusSession.list('-created_date', 100),
        base44.entities.HealthLog.list('-date', 1),
        base44.entities.Reminder.list('-created_date', 50),
        base44.entities.Event.list('-date', 10),
      ]);
      setTasks(t.filter((t: any) => t.status !== 'deleted'));
      setHabits(h);
      setCheckIns(c);
      setFocusSessions(f);
      setReminders(r);
      setEvents(ev.filter((e: any) => {
        const days = Math.round((new Date(e.date + 'T00:00:00').getTime() - new Date().setHours(0,0,0,0)) / 86400000);
        return days >= 0;
      }).sort((a: any, b: any) => new Date(a.date).getTime() - new Date(b.date).getTime()));

      const latestLog = logs[0];
      setHealthData(latestLog);

      // Auto-complete health habits
      if (latestLog) {
        const todayStr = new Date().toISOString().split('T')[0];
        const todayCheckIns = c.filter((ci: any) => ci.date === todayStr);
        for (const habit of h) {
          if (habit.health_metric && habit.health_goal) {
            const currentVal = latestLog[habit.health_metric] || 0;
            const alreadyDone = todayCheckIns.some((ci: any) => ci.habit_id === habit.id);
            if (currentVal >= habit.health_goal && !alreadyDone) {
              const created = await base44.entities.HabitCheckIn.create({ habit_id: habit.id, date: todayStr, value: 1, auto: true });
              setCheckIns(prev => [created, ...prev]);
            }
          }
        }
      }

      generateAiInsight(t, h, c, f, latestLog, r);
    } catch (e) {
      console.error('Dashboard loadData error:', e);
    } finally {
      setLoading(false);
    }
  };

  const generateAiInsight = async (tasks: any[], habits: any[], checkIns: any[], focus: any[], health: any, remindersList: any[]) => {
    setFetchingAi(true);
    const todayStr = new Date().toISOString().split('T')[0];
    const pending = tasks.filter(t => t.status === 'pending').length;
    const completed = tasks.filter(t => t.status === 'completed').length;
    const todayCheckIns = checkIns.filter(ci => ci.date === todayStr).length;
    const focusMins = focus.filter(s => s.date === todayStr).reduce((a, s) => a + (s.duration_minutes || 0), 0);
    const todayReminders = remindersList.filter(r => r.status === 'active' && (r.remind_at || '').startsWith(todayStr));

    let coachInstruction = 'Adopt an encouraging, positive, high-energy life coach persona.';
    if (aiCoachStyle === 'Strict') coachInstruction = 'Adopt a strict, no-excuses, drill sergeant persona. Be aggressive, direct, urgent.';
    else if (aiCoachStyle === 'Zen') coachInstruction = 'Adopt a calm, minimalist, zen philosopher persona. Be simple, mindful, quiet.';

    const prompt = `Current Status for ${new Date().toLocaleDateString()}:
- Tasks Pending: ${pending}, Completed: ${completed}
- Habit Success Rate: ${Math.round((todayCheckIns / (habits.length || 1)) * 100)}%
- Focus Time: ${focusMins} mins
- Health: ${health?.steps || 0} steps, ${health?.active_calories || 0} kcal
- Reminders Today: ${todayReminders.length}
Tell me the single most important thing I should do right now to maximize my day. Keep it under 20 words.
Persona: ${coachInstruction}`;

    const res = await callGroq(prompt);
    setAiInsight(res);
    setFetchingAi(false);
  };

  const todayStr = new Date().toISOString().split('T')[0];
  const pendingTasks = tasks.filter(t => t.status === 'pending');
  const completedTasks = tasks.filter(t => t.status === 'completed');
  const completedCount = completedTasks.length;
  const productivity = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;
  const todayCheckIns = checkIns.filter(c => c.date === todayStr);
  const habitCompletion = habits.length > 0 ? Math.round((todayCheckIns.length / habits.length) * 100) : 0;
  const todayFocusMins = focusSessions.filter(s => s.date === todayStr).reduce((a, s) => a + (s.duration_minutes || 0), 0);

  const streak = useMemo(() => {
    let count = 0;
    const d = new Date();
    for (let i = 0; i < 60; i++) {
      const ds = d.toISOString().split('T')[0];
      const has = checkIns.some(c => c.date === ds) || focusSessions.some(s => s.date === ds);
      if (has) count++; else if (i > 0) break;
      d.setDate(d.getDate() - 1);
    }
    return count;
  }, [checkIns, focusSessions]);

  const upcomingReminders = useMemo(() => {
    return reminders
      .filter(r => r.status === 'active' && new Date(r.remind_at) > new Date())
      .sort((a, b) => new Date(a.remind_at).getTime() - new Date(b.remind_at).getTime())
      .slice(0, 2);
  }, [reminders]);

  const handleComplete = async (task: any) => {
    const s = task.status === 'completed' ? 'pending' : 'completed';
    await base44.entities.Task.update(task.id, { status: s });
    setTasks(prev => prev.map(t => t.id === task.id ? { ...t, status: s } : t));
  };

  const handleDelete = async (task: any) => {
    await base44.entities.Task.delete(task.id);
    setTasks(prev => prev.filter(t => t.id !== task.id));
  };

  const handleQuickTask = async () => {
    if (!newTaskTitle.trim()) return;
    const created = await base44.entities.Task.create({ title: newTaskTitle.trim(), priority: newTaskPriority, status: 'pending' });
    setTasks(prev => [created, ...prev]);
    setNewTaskTitle(''); setTaskSheet(false);
  };

  const orderedPending = [
    ...pendingTasks.filter(t => t.priority === 'must'),
    ...pendingTasks.filter(t => t.priority === 'should'),
    ...pendingTasks.filter(t => t.priority === 'optional'),
  ];

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={COLORS.accent} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

        <HeroSection productivity={productivity} streak={streak} todayFocusMins={todayFocusMins} displayName={displayName} />

        <QuickCommand onActionComplete={loadData} />

        {/* Focus Goal — Glass card */}
        <Animated.View entering={Platform.OS !== 'web' ? FadeInUp.delay(50) : undefined} style={styles.focusGoalCard}>
          <View style={styles.focusGoalHeader}>
            <View>
              <Text style={styles.sectionLabel}>DAILY FOCUS GOAL</Text>
              <Text style={styles.focusGoalValue}>{todayFocusMins} / {dailyFocusGoal} <Text style={styles.focusGoalUnit}>mins</Text></Text>
            </View>
            <View style={[styles.iconBubble, { backgroundColor: 'rgba(227,168,87,0.12)', borderColor: 'rgba(227,168,87,0.25)' }]}>
              <Zap size={16} color={COLORS.accent} />
            </View>
          </View>
          <View style={styles.progressBarBg}>
            <Animated.View
              style={[styles.progressBarFill, { backgroundColor: COLORS.accent, width: `${Math.min((todayFocusMins / dailyFocusGoal) * 100, 100)}%` }]}
            />
          </View>
          <Text style={styles.focusGoalSub}>
            {todayFocusMins >= dailyFocusGoal ? '🦁 Goal reached! You\'re a beast.' : `${dailyFocusGoal - todayFocusMins} mins to deep work target`}
          </Text>
        </Animated.View>

        {/* Today's Rings — Neumorphic */}
        <Animated.View entering={Platform.OS !== 'web' ? FadeInUp.delay(100) : undefined}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionLabel}>TODAY'S RINGS</Text>
            <Pressable onPress={() => navigation.navigate('Profile')}>
              <Text style={styles.sectionAction}>View all →</Text>
            </Pressable>
          </View>
          <View style={styles.neuCard}>
            <RadialStats productivity={productivity} habits={habitCompletion} focus={todayFocusMins} focusGoalMins={dailyFocusGoal} />
          </View>
        </Animated.View>

        {/* Health Snapshot — Neumorphic */}
        <ScalePressable onPress={() => navigation.navigate('Health')} style={styles.neuCard}>
          <View style={styles.sectionHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Activity size={14} color={COLORS.accent} />
              <Text style={styles.sectionLabel}>HEALTH SNAPSHOT</Text>
            </View>
            <ChevronRight size={14} color={COLORS.textMuted} />
          </View>
          <View style={styles.healthStatsRow}>
            {[
              { label: 'Steps',    value: healthData?.steps || 0 },
              { label: 'Calories', value: healthData?.active_calories || 0 },
              { label: 'Sleep',    value: `${healthData?.sleep_hours || 0}h` },
            ].map((item, i) => (
              <React.Fragment key={item.label}>
                {i > 0 && <View style={styles.healthStatDivider} />}
                <View style={styles.healthStat}>
                  <Text style={styles.healthStatValue}>{item.value}</Text>
                  <Text style={styles.healthStatLabel}>{item.label}</Text>
                </View>
              </React.Fragment>
            ))}
          </View>
        </ScalePressable>

        {/* Next Event Countdown — Glass */}
        {events.length > 0 && (() => {
          const next = events[0];
          const days = Math.round((new Date(next.date + 'T00:00:00').getTime() - new Date().setHours(0,0,0,0)) / 86400000);
          const urgColor = days <= 3 ? COLORS.error : days <= 7 ? COLORS.accent : COLORS.textMuted;
          return (
            <Animated.View entering={Platform.OS !== 'web' ? FadeInUp.delay(130) : undefined} style={{ marginBottom: 24 }}>
              <Pressable onPress={() => navigation.navigate('Events')} style={[styles.countdownCard, { borderColor: `${urgColor}25` }]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.sectionLabel}>NEXT COUNTDOWN</Text>
                  <Text style={styles.countdownName} numberOfLines={1}>{next.name}</Text>
                  <Text style={styles.countdownDate}>
                    {new Date(next.date + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  </Text>
                </View>
                <View style={[styles.countdownBadge, { backgroundColor: `${urgColor}18`, borderColor: `${urgColor}30` }]}>
                  <Text style={[styles.countdownDays, { color: urgColor }]}>{days}</Text>
                  <Text style={[styles.countdownDaysLabel, { color: urgColor }]}>days</Text>
                </View>
              </Pressable>
            </Animated.View>
          );
        })()}

        {/* Quick Access */}
        <Animated.View entering={Platform.OS !== 'web' ? FadeInUp.delay(180) : undefined} style={{ marginBottom: 28 }}>
          <Text style={[styles.sectionLabel, { marginBottom: 14 }]}>QUICK ACCESS</Text>
          
          <Text style={{ fontSize: 10, fontWeight: '700', color: COLORS.textMuted, marginBottom: 8, letterSpacing: 0.5 }}>ACTION</Text>
          <View style={styles.quickAccessGrid}>
            {[
              { to: 'Focus',        icon: Zap,      label: 'Focus',     value: todayFocusMins === 0 ? '—' : `${todayFocusMins}m`,                                    color: COLORS.accent },
              { to: 'Habits',       icon: Flame,    label: 'Habits',    value: habits.length === 0 ? '—' : `${todayCheckIns.length}/${habits.length}`,              color: COLORS.accent },
              { to: 'Journal',      icon: BookOpen, label: 'Journal',   value: 'Write',                                                 color: COLORS.textMuted },
            ].map(item => (
              <Pressable
                key={item.to}
                onPress={() => navigation.navigate(item.to)}
                style={({ pressed }) => [styles.quickAccessCard, { opacity: pressed ? 0.75 : 1 }]}
              >
                <View style={[styles.quickAccessIconBg, { backgroundColor: `${item.color}15`, borderColor: `${item.color}25` }]}>
                  <item.icon size={18} color={item.color} />
                </View>
                <Text style={[styles.quickAccessValue, { color: item.color }]}>{item.value}</Text>
                <Text style={styles.quickAccessLabel}>{item.label}</Text>
              </Pressable>
            ))}
          </View>

          <Text style={{ fontSize: 10, fontWeight: '700', color: COLORS.textMuted, marginTop: 12, marginBottom: 8, letterSpacing: 0.5 }}>PLANNING & INSIGHTS</Text>
          <View style={styles.quickAccessGrid}>
            {[
              { to: 'Reminders',    icon: Bell,     label: 'Reminders', value: reminders.filter(r => r.status === 'active').length === 0 ? '—' : `${reminders.filter(r => r.status === 'active').length}`, color: COLORS.textMuted },
              { to: 'Events',       icon: Brain,    label: 'Events',    value: events.length === 0 ? '—' : `${events.length} due`,                                  color: COLORS.textMuted },
              { to: 'Stats',        icon: BarChart2,label: 'Stats',     value: 'Trends',                                                color: COLORS.textMuted },
            ].map(item => (
              <Pressable
                key={item.to}
                onPress={() => navigation.navigate(item.to)}
                style={({ pressed }) => [styles.quickAccessCard, { opacity: pressed ? 0.75 : 1 }]}
              >
                <View style={[styles.quickAccessIconBg, { backgroundColor: `${item.color}15`, borderColor: `${item.color}25` }]}>
                  <item.icon size={18} color={item.color} />
                </View>
                <Text style={[styles.quickAccessValue, { color: item.color }]}>{item.value}</Text>
                <Text style={styles.quickAccessLabel}>{item.label}</Text>
              </Pressable>
            ))}
          </View>
        </Animated.View>

        {/* Activity Heatmap — collapsible */}
        <Animated.View entering={Platform.OS !== 'web' ? FadeInUp.delay(220) : undefined} style={styles.streakSection}>
          <Pressable onPress={() => setStreakOpen(!streakOpen)} style={styles.collapsibleHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Flame size={11} color={COLORS.accent} />
              <Text style={styles.sectionLabel}>ACTIVITY HEATMAP</Text>
            </View>
            {streakOpen ? <ChevronUp size={14} color={COLORS.textMuted} /> : <ChevronDown size={14} color={COLORS.textMuted} />}
          </Pressable>
          {streakOpen && (
            <Animated.View entering={FadeIn} style={styles.streakBoardContainer}>
              <StreakBoard checkIns={checkIns} focusSessions={focusSessions} streak={streak} />
            </Animated.View>
          )}
        </Animated.View>

        {/* Upcoming Reminders */}
        {upcomingReminders.length > 0 && (
          <Animated.View entering={Platform.OS !== 'web' ? FadeInUp.delay(250) : undefined} style={{ marginBottom: 28 }}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionLabel}>UPCOMING REMINDERS</Text>
              <Pressable onPress={() => navigation.navigate('Reminders')}>
                <Text style={styles.sectionAction}>Manage →</Text>
              </Pressable>
            </View>
            {upcomingReminders.map(r => (
              <Pressable key={r.id} onPress={() => navigation.navigate('Reminders')} style={styles.reminderCard}>
                <View style={[styles.iconBubble, { backgroundColor: 'rgba(163,162,157,0.1)', borderColor: 'rgba(163,162,157,0.2)' }]}>
                  <Bell size={13} color={COLORS.textSecondary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.reminderTitle}>{r.title}</Text>
                  <Text style={styles.reminderTime}>
                    {new Date(r.remind_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · {new Date(r.remind_at).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                  </Text>
                </View>
                <ChevronRight size={13} color={COLORS.textMuted} />
              </Pressable>
            ))}
          </Animated.View>
        )}

        {/* Day Timeline */}
        <Animated.View entering={Platform.OS !== 'web' ? FadeInUp.delay(300) : undefined} style={{ marginBottom: 28 }}>
          <View style={[styles.sectionHeader, { marginBottom: 16 }]}>
            <View>
              <Text style={styles.sectionLabel}>DAY TIMELINE</Text>
              <Text style={styles.sectionSubLabel}>{pendingTasks.length} remaining · {completedCount} done</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Pressable onPress={() => setTaskSheet(true)} style={({ pressed }) => [styles.iconActionBtn, { opacity: pressed ? 0.7 : 1 }]}>
                <Plus size={15} color={COLORS.accent} />
              </Pressable>
              <Pressable onPress={() => navigation.navigate('Tasks')} style={({ pressed }) => [styles.textActionBtn, { opacity: pressed ? 0.7 : 1 }]}>
                <Text style={styles.textActionBtnText}>All →</Text>
              </Pressable>
            </View>
          </View>

          {orderedPending.length > 0 ? (
            <TimelineTask tasks={orderedPending.slice(0, 7)} onComplete={handleComplete} onDelete={handleDelete} />
          ) : (
            <EmptyState 
              title="Clean slate ✨" 
              subtitle="Add tasks to fill your day." 
              actionLabel="+ Quick Add Task" 
              onAction={() => setTaskSheet(true)} 
            />
          )}

          {completedCount > 0 && (
            <View style={{ marginTop: 20 }}>
              <Pressable onPress={() => setDoneOpen(!doneOpen)} style={styles.collapsibleHeader}>
                <Text style={styles.sectionLabel}>DONE ({completedCount})</Text>
                {doneOpen ? <ChevronUp size={14} color={COLORS.textMuted} /> : <ChevronDown size={14} color={COLORS.textMuted} />}
              </Pressable>
              {doneOpen && (
                <Animated.View entering={FadeIn}>
                  <TimelineTask tasks={completedTasks.slice(0, 3)} onComplete={handleComplete} onDelete={handleDelete} />
                </Animated.View>
              )}
            </View>
          )}
        </Animated.View>

        {/* AI Insight — Glass accent card */}
        <Pressable onPress={() => navigation.navigate('Intelligence')} style={({ pressed }) => [styles.aiInsightCard, { opacity: pressed ? 0.88 : 1 }]}>
          <View style={[styles.iconBubble, { backgroundColor: 'rgba(227,168,87,0.15)', borderColor: 'rgba(227,168,87,0.3)' }]}>
            <Sparkles size={14} color={COLORS.accent} />
          </View>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={styles.aiInsightLabel}>LIFEOS INTELLIGENCE</Text>
              <ChevronRight size={13} color="rgba(227,168,87,0.4)" />
            </View>
            <Text style={styles.aiInsightText}>
              {fetchingAi ? 'Analyzing your day…' : aiInsight || 'Chat with AI to optimize your schedule'}
            </Text>
          </View>
        </Pressable>

      </ScrollView>

      {/* Task Bottom Sheet */}
      <BottomSheet open={taskSheet} onClose={() => setTaskSheet(false)} title="Quick Add Task">
        <TextInput
          style={styles.sheetInput}
          placeholder="What needs to happen?"
          placeholderTextColor={COLORS.textMuted}
          value={newTaskTitle}
          onChangeText={setNewTaskTitle}
          onSubmitEditing={handleQuickTask}
          autoFocus={taskSheet}
        />
        <View style={styles.sheetPriorityRow}>
          {[
            { key: 'must',     label: 'Must',     color: COLORS.error },
            { key: 'should',   label: 'Should',   color: COLORS.accent },
            { key: 'optional', label: 'Optional', color: COLORS.textMuted },
          ].map(p => (
            <Pressable
              key={p.key}
              onPress={() => setNewTaskPriority(p.key)}
              style={[
                styles.priorityBtn,
                newTaskPriority === p.key
                  ? { backgroundColor: `${p.color}20`, borderColor: `${p.color}55` }
                  : { backgroundColor: 'rgba(255,255,255,0.03)', borderColor: 'rgba(255,255,255,0.07)' }
              ]}
            >
              <Text style={[styles.priorityBtnText, { color: newTaskPriority === p.key ? p.color : COLORS.textMuted }]}>
                {p.label}
              </Text>
            </Pressable>
          ))}
        </View>
        <Pressable onPress={handleQuickTask} style={styles.sheetSubmitBtn}>
          <Text style={styles.sheetSubmitText}>Add Task</Text>
        </Pressable>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    padding: SPACING.lg,
    paddingTop: 60,
    paddingBottom: 48,
  },

  // ─── Typography helpers ───
  sectionLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 1.2,
  },
  sectionSubLabel: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionAction: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.accent,
    opacity: 0.8,
  },

  // ─── Neumorphic surface ───
  neuCard: {
    ...SURFACE_1,
    borderRadius: RADIUS.lg,
    padding: 20,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },

  // ─── Icon bubbles ───
  iconBubble: {
    width: 32,
    height: 32,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBubbleLg: {
    width: 52,
    height: 52,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },

  // ─── Focus Goal card ───
  focusGoalCard: {
    ...SURFACE_2,
    borderRadius: RADIUS.lg,
    padding: 20,
    marginBottom: 24,
    borderLeftWidth: 3,
    borderLeftColor: 'rgba(52,211,153,0.5)',
  },
  focusGoalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  focusGoalValue: {
    fontSize: 22,
    fontWeight: '900',
    color: COLORS.textPrimary,
    marginTop: 3,
    letterSpacing: -0.5,
  },
  focusGoalUnit: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.textMuted,
  },
  progressBarBg: {
    height: 6,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 10,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#34d399',
    borderRadius: 3,
  },
  focusGoalSub: {
    fontSize: 11,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },

  // ─── Health Snapshot ───
  healthStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    marginTop: 4,
  },
  healthStat: {
    alignItems: 'center',
    flex: 1,
  },
  healthStatValue: {
    fontSize: 20,
    fontWeight: '900',
    color: COLORS.textPrimary,
    letterSpacing: -0.5,
  },
  healthStatLabel: {
    fontSize: 10,
    color: COLORS.textMuted,
    marginTop: 3,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  healthStatDivider: {
    width: 1,
    height: 28,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },

  // ─── Countdown ───
  countdownCard: {
    ...SURFACE_1,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.lg,
    padding: 18,
    borderWidth: 1,
  },
  countdownName: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 4,
    marginBottom: 2,
    letterSpacing: -0.3,
  },
  countdownDate: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  countdownBadge: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS.md,
    borderWidth: 1,
    padding: 12,
    minWidth: 64,
  },
  countdownDays: {
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: -1,
  },
  countdownDaysLabel: {
    fontSize: 9,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },

  // ─── Quick Access ───
  quickAccessGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  quickAccessCard: {
    width: '30%',
    flexGrow: 1,
    paddingVertical: 18,
    paddingHorizontal: 10,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    gap: 8,
    ...SURFACE_2,
  },
  quickAccessIconBg: {
    width: 42,
    height: 42,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickAccessValue: {
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  quickAccessLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: COLORS.textMuted,
  },

  // ─── Collapsible sections ───
  streakSection: {
    marginBottom: 24,
  },
  collapsibleHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
  },
  streakBoardContainer: {
    marginTop: 8,
    ...SURFACE_1,
    borderRadius: RADIUS.lg,
    padding: 16,
  },

  // ─── Reminders ───
  reminderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    ...SURFACE_1,
    borderRadius: RADIUS.md,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  reminderTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  reminderTime: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 2,
  },

  // ─── Task timeline ───
  iconActionBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(227,168,87,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(227,168,87,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textActionBtn: {
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 10,
    ...SURFACE_1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textActionBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  emptyTasksContainer: {
    ...SURFACE_1,
    borderRadius: RADIUS.lg,
    padding: 32,
    alignItems: 'center',
  },
  emptyTasksTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
    letterSpacing: -0.2,
  },
  emptyTasksSub: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 4,
  },
  quickAddBtn: {
    marginTop: 16,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: RADIUS.sm,
    backgroundColor: 'rgba(227,168,87,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(227,168,87,0.22)',
  },
  quickAddBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.accent,
  },

  // ─── AI Insight card ───
  aiInsightCard: {
    flexDirection: 'row',
    gap: 12,
    padding: 16,
    borderRadius: RADIUS.lg,
    backgroundColor: 'rgba(227,168,87,0.07)',
    borderWidth: 1,
    borderColor: 'rgba(227,168,87,0.18)',
    marginTop: 4,
    marginBottom: 8,
  },
  aiInsightLabel: {
    fontSize: 9,
    fontWeight: '900',
    color: 'rgba(227,168,87,0.8)',
    textTransform: 'uppercase',
    letterSpacing: 1.2,
    marginBottom: 5,
  },
  aiInsightText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 19,
  },

  // ─── Bottom sheet ───
  sheetInput: {
    width: '100%',
    borderRadius: RADIUS.sm,
    paddingHorizontal: 16,
    paddingVertical: 13,
    color: COLORS.textPrimary,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    fontSize: 14,
    marginBottom: 14,
  },
  sheetPriorityRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  priorityBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    alignItems: 'center',
  },
  priorityBtnText: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  sheetSubmitBtn: {
    width: '100%',
    paddingVertical: 14,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.accent,
    alignItems: 'center',
  },
  sheetSubmitText: {
    color: '#FFF',
    fontWeight: '800',
    fontSize: 14,
    letterSpacing: 0.2,
  },
});
