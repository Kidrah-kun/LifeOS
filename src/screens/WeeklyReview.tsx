import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Platform, ActivityIndicator } from 'react-native';
import Animated, { FadeInUp, FadeIn } from 'react-native-reanimated';
import { ChevronLeft, Trophy, Flame, Brain, Activity, TrendingUp, CheckCircle2, Star, ChevronLeft as ChevLeft, ChevronRight } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { base44 } from '../api/base44Client';
import { callGroq } from '../api/groq';
import { COLORS } from '../theme';

function getWeekRange(offset = 0) {
  const now = new Date();
  const day = now.getDay(); // 0=Sun
  const monday = new Date(now);
  monday.setDate(now.getDate() - ((day + 6) % 7) + offset * 7);
  monday.setHours(0, 0, 0, 0);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  return { monday, sunday };
}

function dateRange(monday: Date, sunday: Date) {
  const dates: string[] = [];
  const d = new Date(monday);
  while (d <= sunday) {
    dates.push(d.toISOString().split('T')[0]);
    d.setDate(d.getDate() + 1);
  }
  return dates;
}

function scoreColor(score: number) {
  if (score >= 80) return '#34d399';
  if (score >= 60) return '#fbbf24';
  if (score >= 40) return '#fb923c';
  return '#ef4444';
}

function ScoreRing({ score, size = 100, color = '#34d399' }: any) {
  const r = (size - 10) / 2;
  const C = 2 * Math.PI * r;
  const offset = C - (score / 100) * C;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ position: 'absolute', width: size, height: size }}>
        {/* Simple ring using border */}
      </View>
      <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 8, borderColor: 'rgba(255,255,255,0.07)', alignItems: 'center', justifyContent: 'center', position: 'absolute' }} />
      <Text style={{ fontSize: 26, fontWeight: '900', color }}>{score}</Text>
      <Text style={{ fontSize: 10, color: 'rgba(183,186,212,0.5)' }}>/ 100</Text>
    </View>
  );
}

export default function WeeklyReview() {
  const navigation = useNavigation<any>();
  const [weekOffset, setWeekOffset] = useState(0);
  const [data, setData] = useState<any>(null);
  const [aiSummary, setAiSummary] = useState('');
  const [loading, setLoading] = useState(true);
  const [aiLoading, setAiLoading] = useState(false);

  useEffect(() => {
    loadWeek();
  }, [weekOffset]);

  const loadWeek = async () => {
    setLoading(true);
    setAiSummary('');
    const { monday, sunday } = getWeekRange(weekOffset);
    const dates = dateRange(monday, sunday);

    const [tasks, checkIns, habits, focus, healthLogs, journals] = await Promise.all([
      base44.entities.Task.list('-created_date', 500),
      base44.entities.HabitCheckIn.list('-created_date', 1000),
      base44.entities.Habit.list('-created_date', 50),
      base44.entities.FocusSession.list('-created_date', 200),
      base44.entities.HealthLog.list('-date', 7),
      base44.entities.JournalEntry?.list('-date', 7).catch(() => []),
    ]);

    // --- Tasks ---
    const weekTasks = tasks.filter((t: any) => {
      const created = (t.created_date || '').split('T')[0];
      return dates.includes(created);
    });
    const completed = weekTasks.filter((t: any) => t.status === 'completed').length;
    const totalTasks = weekTasks.length;

    // --- Habits ---
    const weekCheckIns = checkIns.filter((c: any) => dates.includes(c.date));
    const maxPossible = habits.length * 7;
    const habitRate = maxPossible > 0 ? Math.round((weekCheckIns.length / maxPossible) * 100) : 0;
    const bestHabit = (() => {
      const counts: Record<string, number> = {};
      weekCheckIns.forEach((c: any) => { counts[c.habit_id] = (counts[c.habit_id] || 0) + 1; });
      const topId = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0];
      return habits.find((h: any) => h.id === topId);
    })();
    const missedHabit = (() => {
      const counts: Record<string, number> = {};
      weekCheckIns.forEach((c: any) => { counts[c.habit_id] = (counts[c.habit_id] || 0) + 1; });
      const sorted = habits.map((h: any) => ({ h, count: counts[h.id] || 0 })).sort((a: any, b: any) => a.count - b.count);
      return sorted[0]?.h;
    })();

    // --- Focus ---
    const weekFocus = focus.filter((s: any) => dates.includes(s.date));
    const totalFocusMins = weekFocus.reduce((s: number, f: any) => s + (f.duration_minutes || 0), 0);
    const focusDays = new Set(weekFocus.map((f: any) => f.date)).size;
    const avgFocusPerDay = focusDays > 0 ? Math.round(totalFocusMins / focusDays) : 0;
    const bestFocusDay = (() => {
      const byDay: Record<string, number> = {};
      weekFocus.forEach((s: any) => { byDay[s.date] = (byDay[s.date] || 0) + (s.duration_minutes || 0); });
      return Object.entries(byDay).sort((a, b) => b[1] - a[1])[0];
    })();

    // --- Health ---
    const weekHealth = healthLogs.filter((l: any) => dates.includes(l.date));
    const avgSteps = weekHealth.length > 0
      ? Math.round(weekHealth.reduce((s: number, l: any) => s + (l.steps || 0), 0) / weekHealth.length)
      : 0;
    const avgSleep = weekHealth.length > 0
      ? Math.round(weekHealth.reduce((s: number, l: any) => s + (l.sleep_hours || 0), 0) / weekHealth.length * 10) / 10
      : 0;

    // --- Productivity Score ---
    const taskScore = totalTasks > 0 ? (completed / totalTasks) * 30 : 0;
    const habitScore = habitRate * 0.30;
    const focusScore = Math.min((totalFocusMins / 420) * 25, 25); // 7h/wk = 100%
    const healthScore = avgSteps >= 8000 ? 15 : (avgSteps / 8000) * 15;
    const weekScore = Math.round(taskScore + habitScore + focusScore + healthScore);

    setData({
      dates, monday, sunday,
      weekScore,
      tasks: { completed, total: totalTasks },
      habits: { rate: habitRate, best: bestHabit, missed: missedHabit, checkIns: weekCheckIns.length, total: maxPossible },
      focus: { totalMins: totalFocusMins, days: focusDays, avgPerDay: avgFocusPerDay, bestDay: bestFocusDay },
      health: { avgSteps, avgSleep },
      journals: (journals || []).filter((j: any) => dates.includes(j.date)).length,
    });
    setLoading(false);
    generateAiSummary({ weekScore, completed, totalTasks, habitRate, totalFocusMins, avgSteps, avgSleep });
  };

  const generateAiSummary = async (stats: any) => {
    setAiLoading(true);
    const prompt = `Weekly productivity review:
- Week score: ${stats.weekScore}/100
- Tasks: ${stats.completed}/${stats.totalTasks} completed
- Habits: ${stats.habitRate}% completion rate
- Focus: ${stats.totalFocusMins} total minutes
- Avg steps/day: ${stats.avgSteps}
- Avg sleep: ${stats.avgSleep}h/night

Give a 2-sentence motivational/constructive summary of this week and one specific improvement for next week. Be direct and personal.`;
    const res = await callGroq(prompt);
    setAiSummary(res);
    setAiLoading(false);
  };

  const isCurrentWeek = weekOffset === 0;
  const { monday, sunday } = getWeekRange(weekOffset);
  const weekLabel = isCurrentWeek
    ? 'This Week'
    : weekOffset === -1
    ? 'Last Week'
    : `${monday.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${sunday.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={COLORS.accent} />
      </View>
    );
  }

  const sc = scoreColor(data.weekScore);

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Header */}
        <Animated.View entering={Platform.OS !== 'web' ? FadeInUp : undefined} style={styles.header}>
          <Pressable onPress={() => navigation.goBack()} style={styles.backBtn}>
            <ChevronLeft size={20} color="#FFF" />
          </Pressable>
          <View style={{ alignItems: 'center' }}>
            <Text style={styles.title}>Weekly Review</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 4 }}>
              <Pressable onPress={() => setWeekOffset(w => w - 1)}>
                <ChevLeft size={16} color="rgba(255,255,255,0.4)" />
              </Pressable>
              <Text style={styles.weekLabel}>{weekLabel}</Text>
              <Pressable onPress={() => !isCurrentWeek && setWeekOffset(w => w + 1)} style={{ opacity: isCurrentWeek ? 0.2 : 1 }}>
                <ChevronRight size={16} color="rgba(255,255,255,0.4)" />
              </Pressable>
            </View>
          </View>
          <View style={{ width: 40 }} />
        </Animated.View>

        {/* Score Hero */}
        <Animated.View entering={Platform.OS !== 'web' ? FadeInUp.delay(60) : undefined} style={[styles.heroCard, { borderColor: sc + '30' }]}>
          <View style={{ alignItems: 'center' }}>
            <Text style={styles.heroLabel}>WEEK SCORE</Text>
            <Text style={[styles.heroScore, { color: sc }]}>{data.weekScore}</Text>
            <Text style={styles.heroScoreMax}>/100</Text>
            <View style={[styles.scoreBadge, { backgroundColor: sc + '20' }]}>
              <Text style={[styles.scoreBadgeText, { color: sc }]}>
                {data.weekScore >= 80 ? '🏆 Excellent' : data.weekScore >= 60 ? '⚡ Good' : data.weekScore >= 40 ? '💪 Fair' : '📈 Needs Work'}
              </Text>
            </View>
          </View>

          {/* Score breakdown bars */}
          <View style={{ marginTop: 20, gap: 10 }}>
            {[
              { label: 'Tasks', val: data.tasks.total > 0 ? Math.round((data.tasks.completed / data.tasks.total) * 100) : 0, color: '#60a5fa' },
              { label: 'Habits', val: data.habits.rate, color: '#34d399' },
              { label: 'Focus', val: Math.min(Math.round((data.focus.totalMins / 420) * 100), 100), color: '#a78bfa' },
              { label: 'Health', val: Math.min(Math.round((data.health.avgSteps / 8000) * 100), 100), color: '#f472b6' },
            ].map(item => (
              <View key={item.label}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                  <Text style={styles.barLabel}>{item.label}</Text>
                  <Text style={[styles.barPct, { color: item.color }]}>{item.val}%</Text>
                </View>
                <View style={styles.barBg}>
                  <View style={[styles.barFill, { width: `${item.val}%`, backgroundColor: item.color }]} />
                </View>
              </View>
            ))}
          </View>
        </Animated.View>

        {/* AI Summary */}
        <Animated.View entering={Platform.OS !== 'web' ? FadeInUp.delay(100) : undefined} style={styles.aiCard}>
          <Text style={styles.aiLabel}>🤖 AI SUMMARY</Text>
          <Text style={styles.aiText}>
            {aiLoading ? 'Analyzing your week...' : aiSummary || 'Generating your personalized review...'}
          </Text>
        </Animated.View>

        {/* Stats Grid */}
        <Animated.View entering={Platform.OS !== 'web' ? FadeInUp.delay(140) : undefined} style={styles.statsGrid}>
          {[
            { label: 'Tasks Done', value: `${data.tasks.completed}/${data.tasks.total}`, emoji: '✅', color: '#60a5fa' },
            { label: 'Habit Rate', value: `${data.habits.rate}%`, emoji: '🔥', color: '#34d399' },
            { label: 'Focus Time', value: `${Math.floor(data.focus.totalMins / 60)}h ${data.focus.totalMins % 60}m`, emoji: '🧠', color: '#a78bfa' },
            { label: 'Focus Days', value: `${data.focus.days}/7`, emoji: '⚡', color: '#fbbf24' },
            { label: 'Avg Steps', value: (data.health.avgSteps || 0).toLocaleString(), emoji: '👟', color: '#f472b6' },
            { label: 'Avg Sleep', value: `${data.health.avgSleep || 0}h`, emoji: '😴', color: '#818cf8' },
          ].map(stat => (
            <View key={stat.label} style={[styles.statCard, { borderColor: stat.color + '20' }]}>
              <Text style={{ fontSize: 22, marginBottom: 6 }}>{stat.emoji}</Text>
              <Text style={[styles.statValue, { color: stat.color }]}>{stat.value}</Text>
              <Text style={styles.statLabel}>{stat.label}</Text>
            </View>
          ))}
        </Animated.View>

        {/* Highlights */}
        <Animated.View entering={Platform.OS !== 'web' ? FadeInUp.delay(180) : undefined}>
          <Text style={styles.sectionLabel}>HIGHLIGHTS</Text>
          {data.habits.best && (
            <View style={styles.highlightCard}>
              <Star size={16} color="#fbbf24" />
              <Text style={styles.highlightText}>
                Best habit: <Text style={{ color: '#FFF', fontWeight: 'bold' }}>{data.habits.best.icon} {data.habits.best.name}</Text>
              </Text>
            </View>
          )}
          {data.focus.bestDay && (
            <View style={styles.highlightCard}>
              <Brain size={16} color="#a78bfa" />
              <Text style={styles.highlightText}>
                Best focus day: <Text style={{ color: '#FFF', fontWeight: 'bold' }}>
                  {new Date(data.focus.bestDay[0] + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long' })} ({Math.round(data.focus.bestDay[1])}m)
                </Text>
              </Text>
            </View>
          )}
          {data.habits.missed && data.habits.missed.id !== data.habits.best?.id && (
            <View style={styles.highlightCard}>
              <TrendingUp size={16} color="#fb923c" />
              <Text style={styles.highlightText}>
                Needs work: <Text style={{ color: '#FFF', fontWeight: 'bold' }}>{data.habits.missed.icon} {data.habits.missed.name}</Text>
              </Text>
            </View>
          )}
          {data.journals > 0 && (
            <View style={styles.highlightCard}>
              <CheckCircle2 size={16} color="#34d399" />
              <Text style={styles.highlightText}>
                Journaled <Text style={{ color: '#FFF', fontWeight: 'bold' }}>{data.journals} times</Text> this week
              </Text>
            </View>
          )}
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scroll: { padding: 20, paddingTop: 60, paddingBottom: 60 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 },
  backBtn: { width: 40, height: 40, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 20, fontWeight: '900', color: '#FFF' },
  weekLabel: { fontSize: 12, color: '#B8BAD4' },
  heroCard: { backgroundColor: '#1A1B38', borderRadius: 28, padding: 24, borderWidth: 1, marginBottom: 16 },
  heroLabel: { fontSize: 10, fontWeight: '900', color: 'rgba(183,186,212,0.5)', letterSpacing: 1, marginBottom: 4 },
  heroScore: { fontSize: 72, fontWeight: '900', letterSpacing: -2 },
  heroScoreMax: { fontSize: 14, color: 'rgba(183,186,212,0.5)', marginTop: -4 },
  scoreBadge: { paddingHorizontal: 16, paddingVertical: 6, borderRadius: 20, marginTop: 12 },
  scoreBadgeText: { fontSize: 13, fontWeight: '900' },
  barLabel: { fontSize: 11, color: '#6B6E92' },
  barPct: { fontSize: 11, fontWeight: '900' },
  barBg: { height: 6, backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 3, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 3 },
  aiCard: { backgroundColor: 'rgba(167,139,250,0.06)', borderRadius: 20, padding: 16, borderWidth: 1, borderColor: 'rgba(167,139,250,0.15)', marginBottom: 16 },
  aiLabel: { fontSize: 10, fontWeight: '900', color: 'rgba(167,139,250,0.7)', letterSpacing: 1, marginBottom: 8 },
  aiText: { fontSize: 13, color: 'rgba(255,255,255,0.6)', lineHeight: 20 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 20 },
  statCard: { width: '30%', flex: 1, backgroundColor: '#1A1B38', borderRadius: 20, padding: 14, alignItems: 'center', borderWidth: 1 },
  statValue: { fontSize: 16, fontWeight: '900', marginBottom: 2 },
  statLabel: { fontSize: 9, color: 'rgba(183,186,212,0.5)', fontWeight: '900', textTransform: 'uppercase', textAlign: 'center' },
  sectionLabel: { fontSize: 10, fontWeight: '900', color: 'rgba(255,255,255,0.25)', letterSpacing: 1, marginBottom: 12 },
  highlightCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#1A1B38', borderRadius: 16, padding: 14, marginBottom: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)' },
  highlightText: { fontSize: 13, color: '#B8BAD4', flex: 1 },
});
