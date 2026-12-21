import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, TextInput, Platform, Alert } from 'react-native';
import Animated, { FadeInUp, FadeIn } from 'react-native-reanimated';
import { ChevronLeft, Smartphone, Target, Clock, TrendingDown, Plus, Check } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { base44 } from '../api/base44Client';
import { COLORS } from '../theme';

const APPS = [
  { id: 'instagram', label: 'Instagram', emoji: '📸', color: '#e1306c' },
  { id: 'youtube',   label: 'YouTube',   emoji: '▶️',  color: '#ff0000' },
  { id: 'twitter',   label: 'X/Twitter', emoji: '🐦', color: '#1da1f2' },
  { id: 'reddit',    label: 'Reddit',    emoji: '🤖', color: '#ff4500' },
  { id: 'snapchat',  label: 'Snapchat',  emoji: '👻', color: '#fffc00' },
  { id: 'whatsapp',  label: 'WhatsApp',  emoji: '💬', color: '#25d366' },
  { id: 'games',     label: 'Games',     emoji: '🎮', color: COLORS.accent },
  { id: 'total',     label: 'Total',     emoji: '📱', color: '#94a3b8' },
];

function fmt(mins: number) {
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60), m = mins % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

function statusColor(actual: number, goal: number) {
  if (!goal) return '#94a3b8';
  const ratio = actual / goal;
  if (ratio <= 0.7) return '#34d399';
  if (ratio <= 1.0) return '#fbbf24';
  return '#ef4444';
}

export default function ScreenTime() {
  const navigation = useNavigation<any>();
  const [logs, setLogs] = useState<any[]>([]);
  const [goals, setGoals] = useState<any>({});
  const [todayLog, setTodayLog] = useState<any>(null);
  const [logMode, setLogMode] = useState(false);
  const [goalsMode, setGoalsMode] = useState(false);
  const [form, setForm] = useState<any>({});
  const [goalForm, setGoalForm] = useState<any>({});

  const todayStr = new Date().toISOString().split('T')[0];

  useEffect(() => { load(); }, []);

  const load = async () => {
    const [l, g] = await Promise.all([
      base44.entities.ScreenTimeLog.list('-date', 30),
      base44.entities.ScreenTimeGoal.list('-created_date', 1),
    ]);
    setLogs(l);
    const today = l.find((x: any) => x.date === todayStr);
    setTodayLog(today || null);
    const gData = g[0] || {};
    setGoals(gData);
    // Init forms
    const fInit: any = {};
    APPS.forEach(a => { fInit[a.id] = today?.[a.id] ? String(today[a.id]) : ''; });
    setForm(fInit);
    const gInit: any = {};
    APPS.forEach(a => { gInit[a.id] = gData[a.id] ? String(gData[a.id]) : ''; });
    setGoalForm(gInit);
  };

  const saveLog = async () => {
    const data: any = { date: todayStr };
    APPS.forEach(a => { if (form[a.id]) data[a.id] = Number(form[a.id]); });
    if (todayLog) {
      await base44.entities.ScreenTimeLog.update(todayLog.id, data);
      setLogs(prev => prev.map(l => l.id === todayLog.id ? { ...l, ...data } : l));
      setTodayLog((prev: any) => ({ ...prev, ...data }));
    } else {
      const created = await base44.entities.ScreenTimeLog.create(data);
      setLogs(prev => [created, ...prev]);
      setTodayLog(created);
    }
    setLogMode(false);
  };

  const saveGoals = async () => {
    const data: any = {};
    APPS.forEach(a => { if (goalForm[a.id]) data[a.id] = Number(goalForm[a.id]); });
    if (goals?.id) {
      await base44.entities.ScreenTimeGoal.update(goals.id, data);
      setGoals((prev: any) => ({ ...prev, ...data }));
    } else {
      const created = await base44.entities.ScreenTimeGoal.create(data);
      setGoals(created);
    }
    setGoalsMode(false);
  };

  // 7-day average
  const sevenDayAvg = (appId: string) => {
    const recent = logs.slice(0, 7).filter(l => l[appId]);
    if (!recent.length) return 0;
    return Math.round(recent.reduce((s, l) => s + (l[appId] || 0), 0) / recent.length);
  };

  const totalToday = APPS.filter(a => a.id !== 'total').reduce((s, a) => s + (todayLog?.[a.id] || 0), 0);

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Header */}
        <Animated.View entering={Platform.OS !== 'web' ? FadeInUp : undefined} style={styles.header}>
          <Pressable onPress={() => navigation.goBack()} style={styles.backBtn}>
            <ChevronLeft size={20} color="#FFF" />
          </Pressable>
          <View>
            <Text style={styles.title}>Screen Time</Text>
            <Text style={styles.subtitle}>Manual log · set daily limits</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Pressable onPress={() => setGoalsMode(true)} style={styles.goalBtn}>
              <Target size={16} color="#fbbf24" />
            </Pressable>
            <Pressable onPress={() => setLogMode(true)} style={styles.logBtn}>
              <Plus size={16} color="#FFF" />
            </Pressable>
          </View>
        </Animated.View>

        {/* How to use */}
        <Animated.View entering={Platform.OS !== 'web' ? FadeInUp.delay(40) : undefined} style={styles.hintCard}>
          <Smartphone size={16} color="#60a5fa" style={{ marginRight: 10 }} />
          <Text style={styles.hintText}>
            Check your phone's <Text style={{ color: '#60a5fa', fontWeight: 'bold' }}>Digital Wellbeing</Text> (Settings → Digital Wellbeing) and log the numbers here.
          </Text>
        </Animated.View>

        {/* Today's Summary Hero */}
        <Animated.View entering={Platform.OS !== 'web' ? FadeInUp.delay(80) : undefined} style={styles.heroCard}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <View>
              <Text style={styles.heroLabel}>TODAY'S TOTAL</Text>
              <Text style={[styles.heroValue, { color: goals?.total ? statusColor(totalToday, goals.total) : '#FFF' }]}>
                {fmt(todayLog?.total || totalToday || 0)}
              </Text>
              {goals?.total ? (
                <Text style={styles.heroGoal}>Goal: {fmt(goals.total)}</Text>
              ) : null}
            </View>
            <Pressable onPress={() => setLogMode(true)} style={styles.logTodayBtn}>
              <Text style={styles.logTodayBtnText}>{todayLog ? 'Update' : 'Log Today'}</Text>
            </Pressable>
          </View>

          {/* Goal progress bar */}
          {goals?.total ? (
            <View style={{ marginTop: 16 }}>
              <View style={styles.progressBg}>
                <View style={[styles.progressFill, {
                  width: `${Math.min(((todayLog?.total || totalToday) / goals.total) * 100, 100)}%`,
                  backgroundColor: statusColor(todayLog?.total || totalToday, goals.total),
                }]} />
              </View>
              <Text style={styles.progressLabel}>
                {(todayLog?.total || totalToday) <= goals.total
                  ? `${fmt(goals.total - (todayLog?.total || totalToday))} under limit ✓`
                  : `${fmt((todayLog?.total || totalToday) - goals.total)} over limit ⚠️`}
              </Text>
            </View>
          ) : null}
        </Animated.View>

        {/* App breakdown */}
        {todayLog && (
          <Animated.View entering={FadeIn}>
            <Text style={styles.sectionLabel}>TODAY'S BREAKDOWN</Text>
            {APPS.filter(a => todayLog[a.id] > 0).map(app => {
              const val = todayLog[app.id] || 0;
              const goal = goals?.[app.id] || 0;
              const avg = sevenDayAvg(app.id);
              return (
                <View key={app.id} style={styles.appRow}>
                  <View style={styles.appRowLeft}>
                    <Text style={{ fontSize: 20 }}>{app.emoji}</Text>
                    <View>
                      <Text style={styles.appName}>{app.label}</Text>
                      {avg > 0 && <Text style={styles.appAvg}>7-day avg: {fmt(avg)}</Text>}
                    </View>
                  </View>
                  <View style={styles.appRowRight}>
                    <Text style={[styles.appTime, { color: goal ? statusColor(val, goal) : '#FFF' }]}>{fmt(val)}</Text>
                    {goal > 0 && <Text style={styles.appGoal}>/ {fmt(goal)}</Text>}
                  </View>
                </View>
              );
            })}
          </Animated.View>
        )}

        {/* 7-day history */}
        {logs.length > 1 && (
          <View style={{ marginTop: 24 }}>
            <Text style={styles.sectionLabel}>7-DAY HISTORY</Text>
            {logs.slice(0, 7).map(log => {
              const total = log.total || APPS.filter(a => a.id !== 'total').reduce((s, a) => s + (log[a.id] || 0), 0);
              const goal = goals?.total || 0;
              return (
                <View key={log.id} style={styles.historyRow}>
                  <Text style={styles.historyDate}>
                    {new Date(log.date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                  </Text>
                  <View style={{ flex: 1, marginHorizontal: 12 }}>
                    <View style={styles.historyBarBg}>
                      <View style={[styles.historyBarFill, {
                        width: `${Math.min((total / Math.max(goal || 240, 1)) * 100, 100)}%`,
                        backgroundColor: goal ? statusColor(total, goal) : '#60a5fa',
                      }]} />
                    </View>
                  </View>
                  <Text style={[styles.historyTime, { color: goal ? statusColor(total, goal) : '#FFF' }]}>{fmt(total)}</Text>
                </View>
              );
            })}
          </View>
        )}

        {!todayLog && logs.length === 0 && (
          <Animated.View entering={FadeIn} style={styles.empty}>
            <Text style={{ fontSize: 48 }}>📱</Text>
            <Text style={styles.emptyTitle}>No Logs Yet</Text>
            <Text style={styles.emptySub}>Check Digital Wellbeing and log your first day</Text>
            <Pressable onPress={() => setLogMode(true)} style={styles.emptyBtn}>
              <Text style={styles.emptyBtnText}>+ Log Today</Text>
            </Pressable>
          </Animated.View>
        )}
      </ScrollView>

      {/* Log Today Sheet */}
      {logMode && (
        <View style={styles.sheetOverlay}>
          <Pressable style={{ flex: 1 }} onPress={() => setLogMode(false)} />
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>Log Screen Time (minutes)</Text>
            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 420 }}>
              {APPS.map(app => (
                <View key={app.id} style={styles.sheetRow}>
                  <Text style={{ fontSize: 18, width: 28 }}>{app.emoji}</Text>
                  <Text style={styles.sheetRowLabel}>{app.label}</Text>
                  <TextInput
                    style={styles.sheetInput}
                    placeholder="mins"
                    placeholderTextColor="rgba(255,255,255,0.2)"
                    keyboardType="numeric"
                    value={form[app.id] || ''}
                    onChangeText={t => setForm((p: any) => ({ ...p, [app.id]: t }))}
                  />
                </View>
              ))}
            </ScrollView>
            <Pressable onPress={saveLog} style={styles.saveBtn}>
              <Text style={styles.saveBtnText}>Save Log</Text>
            </Pressable>
          </View>
        </View>
      )}

      {/* Goals Sheet */}
      {goalsMode && (
        <View style={styles.sheetOverlay}>
          <Pressable style={{ flex: 1 }} onPress={() => setGoalsMode(false)} />
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>Set Daily Limits (minutes)</Text>
            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 420 }}>
              {APPS.map(app => (
                <View key={app.id} style={styles.sheetRow}>
                  <Text style={{ fontSize: 18, width: 28 }}>{app.emoji}</Text>
                  <Text style={styles.sheetRowLabel}>{app.label}</Text>
                  <TextInput
                    style={styles.sheetInput}
                    placeholder="limit"
                    placeholderTextColor="rgba(255,255,255,0.2)"
                    keyboardType="numeric"
                    value={goalForm[app.id] || ''}
                    onChangeText={t => setGoalForm((p: any) => ({ ...p, [app.id]: t }))}
                  />
                </View>
              ))}
            </ScrollView>
            <Pressable onPress={saveGoals} style={[styles.saveBtn, { backgroundColor: '#fbbf24' }]}>
              <Text style={[styles.saveBtnText, { color: '#000' }]}>Save Goals</Text>
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scroll: { padding: 20, paddingTop: 60, paddingBottom: 80 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 },
  backBtn: { width: 40, height: 40, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 22, fontWeight: '900', color: '#FFF' },
  subtitle: { fontSize: 12, color: '#6B6E92', marginTop: 2 },
  goalBtn: { width: 40, height: 40, borderRadius: 14, backgroundColor: 'rgba(251,191,36,0.15)', borderWidth: 1, borderColor: 'rgba(251,191,36,0.3)', alignItems: 'center', justifyContent: 'center' },
  logBtn: { width: 40, height: 40, borderRadius: 14, backgroundColor: COLORS.accent, alignItems: 'center', justifyContent: 'center' },
  hintCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(96,165,250,0.08)', borderRadius: 16, padding: 14, borderWidth: 1, borderColor: 'rgba(96,165,250,0.15)', marginBottom: 20 },
  hintText: { flex: 1, fontSize: 12, color: '#B8BAD4', lineHeight: 18 },
  heroCard: { backgroundColor: '#1A1B38', borderRadius: 20, padding: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)', marginBottom: 24 },
  heroLabel: { fontSize: 10, fontWeight: '900', color: 'rgba(183,186,212,0.5)', letterSpacing: 1, marginBottom: 4 },
  heroValue: { fontSize: 44, fontWeight: '900', letterSpacing: -1 },
  heroGoal: { fontSize: 12, color: 'rgba(183,186,212,0.5)', marginTop: 2 },
  logTodayBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 12, backgroundColor: 'rgba(167,139,250,0.15)', borderWidth: 1, borderColor: 'rgba(167,139,250,0.3)' },
  logTodayBtnText: { fontSize: 12, fontWeight: 'bold', color: COLORS.accent },
  progressBg: { height: 8, backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 4 },
  progressLabel: { fontSize: 11, color: '#6B6E92', marginTop: 6 },
  sectionLabel: { fontSize: 10, fontWeight: '900', color: 'rgba(255,255,255,0.25)', letterSpacing: 1, marginBottom: 12 },
  appRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#1A1B38', borderRadius: 16, padding: 14, marginBottom: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)' },
  appRowLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  appName: { fontSize: 13, fontWeight: 'bold', color: '#FFF' },
  appAvg: { fontSize: 10, color: 'rgba(183,186,212,0.5)', marginTop: 2 },
  appRowRight: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  appTime: { fontSize: 16, fontWeight: '900' },
  appGoal: { fontSize: 11, color: 'rgba(183,186,212,0.5)' },
  historyRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  historyDate: { fontSize: 11, color: '#6B6E92', width: 80 },
  historyBarBg: { height: 6, backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 3, overflow: 'hidden' },
  historyBarFill: { height: '100%', borderRadius: 3 },
  historyTime: { fontSize: 11, fontWeight: 'bold', width: 40, textAlign: 'right' },
  empty: { alignItems: 'center', paddingTop: 40 },
  emptyTitle: { fontSize: 18, fontWeight: 'bold', color: '#FFF', marginTop: 12 },
  emptySub: { fontSize: 12, color: 'rgba(183,186,212,0.5)', marginTop: 4, textAlign: 'center' },
  emptyBtn: { marginTop: 20, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 14, backgroundColor: 'rgba(167,139,250,0.15)', borderWidth: 1, borderColor: 'rgba(167,139,250,0.3)' },
  emptyBtnText: { color: COLORS.accent, fontWeight: 'bold', fontSize: 14 },
  sheetOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#111827', borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: 40 },
  sheetTitle: { fontSize: 16, fontWeight: '900', color: '#FFF', marginBottom: 20 },
  sheetRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  sheetRowLabel: { flex: 1, fontSize: 14, color: '#FFF', marginLeft: 8 },
  sheetInput: { width: 72, borderRadius: 10, padding: 10, color: '#FFF', backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', textAlign: 'center', fontSize: 14 },
  saveBtn: { width: '100%', height: 52, borderRadius: 16, backgroundColor: COLORS.accent, alignItems: 'center', justifyContent: 'center', marginTop: 16 },
  saveBtnText: { color: '#0B0C0E', fontWeight: '900', fontSize: 16 },
});
