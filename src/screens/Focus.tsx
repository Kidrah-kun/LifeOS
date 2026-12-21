import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Dimensions, AppState, TextInput } from 'react-native';
import Animated, { FadeInUp, FadeIn, FadeOut, Layout, useSharedValue, useAnimatedStyle, withTiming, withRepeat, withSequence, Easing, useAnimatedProps, withSpring } from 'react-native-reanimated';
import { Play, Pause, Square, ChevronLeft, Trophy, Flame, ChevronUp, ChevronDown, Clock } from 'lucide-react-native';
import * as Notifications from 'expo-notifications';
import Svg, { Circle } from 'react-native-svg';
import { base44 } from '../api/base44Client';
import { COLORS, SPACING, FONT_SIZES, SURFACE_1, SURFACE_2, RADIUS } from '../theme';
import ScalePressable from '../components/lifeos/ScalePressable';
import HistoryChart from '../components/lifeos/HistoryChart';
import { useTimer } from '../hooks/useTimer';
import { useFocusEffect } from '@react-navigation/native';
import { getFocusTags, DEFAULT_FOCUS_TAGS, FocusTag } from '../utils/focusTags';
import AsyncStorage from '@react-native-async-storage/async-storage';
import WheelTimePicker from '../components/lifeos/WheelTimePicker';
import { Audio } from 'expo-av';

const playInAppAlert = async () => {
  try {
    await Audio.setAudioModeAsync({
      playsInSilentModeIOS: true,
      allowsRecordingIOS: false,
      staysActiveInBackground: false,
      playThroughEarpieceAndroid: false
    });
    const { sound } = await Audio.Sound.createAsync(require('../../assets/in_app_alert.mp3'));
    await sound.playAsync();
    sound.setOnPlaybackStatusUpdate((status: any) => {
      if (status.isLoaded && status.didJustFinish) sound.unloadAsync();
    });
  } catch (e) {
    console.warn("Could not play in-app alert sound", e);
  }
};


const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const presets = [15, 25, 45, 60, 90];

const FOCUS_MODES = [
  { id: 'freeflow', label: 'Free Flow', emoji: '🌊', desc: 'Auto-escalate every 30m' },
  { id: 'pomodoro', label: 'Pomodoro', emoji: '🍅', desc: '25m work + 5m break' },
  { id: 'deepwork', label: 'Deep Work', emoji: '🧠', desc: 'Fixed duration, no breaks' },
];

const breathePhases = [
  { label: "INHALE", duration: 4000 },
  { label: "HOLD", duration: 4000 },
  { label: "EXHALE", duration: 6000 },
  { label: "HOLD", duration: 2000 },
];

const RING_SIZE = 260;
const RING_STROKE = 6;
const r = (RING_SIZE - RING_STROKE) / 2;
const C = 2 * Math.PI * r;

function useBreathing(isRunning: boolean) {
  const [phase, setPhase] = useState(0);
  const [progress, setProgress] = useState(0);
  const startRef = useRef<number | null>(null);
  const frameRef = useRef<any>(null);

  useEffect(() => {
    if (!isRunning) {
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
      return;
    }
    let currentPhase = 0;
    const tick = (ts: number) => {
      if (!startRef.current) startRef.current = ts;
      const elapsed = (ts - startRef.current) % breathePhases[currentPhase].duration;
      const pct = elapsed / breathePhases[currentPhase].duration;
      setProgress(pct);
      setPhase(currentPhase);
      if (elapsed + 16 >= breathePhases[currentPhase].duration) {
        startRef.current = ts + (breathePhases[currentPhase].duration - elapsed);
        currentPhase = (currentPhase + 1) % breathePhases.length;
      }
      frameRef.current = requestAnimationFrame(tick);
    };
    startRef.current = null;
    frameRef.current = requestAnimationFrame(tick);
    return () => { if (frameRef.current) cancelAnimationFrame(frameRef.current); startRef.current = null; };
  }, [isRunning]);

  return { phase, progress };
}

export default function Focus() {
  const [activeTags, setActiveTags] = useState<FocusTag[]>(DEFAULT_FOCUS_TAGS);
  const [selectedTag, setSelectedTag] = useState<FocusTag>(DEFAULT_FOCUS_TAGS[0]);
  // isRunning + elapsed now come from useTimer hook below
  const [targetMins, setTargetMins] = useState(25);
  const [sessions, setSessions] = useState<any[]>([]);
  const [saved, setSaved] = useState(false);
  const [immersive, setImmersive] = useState(false);
  const [focusMode, setFocusMode] = useState<'freeflow'|'pomodoro'|'deepwork'>('freeflow');
  const [isBreak, setIsBreak] = useState(false);
  const [pomodoroCount, setPomodoroCount] = useState(0);
  const [milestoneFlash, setMilestoneFlash] = useState(false);
  const [pomodoroWorkMins, setPomodoroWorkMins] = useState(25);
  const [pomodoroBreakMins, setPomodoroBreakMins] = useState(5);
  const [pomodoroLongBreakMins, setPomodoroLongBreakMins] = useState(15);

  // Refs to avoid stale closures in handleSessionComplete callback
  const focusModeRef = useRef(focusMode);
  const isBreakRef = useRef(isBreak);
  const pomodoroCountRef = useRef(pomodoroCount);
  const pomodoroWorkMinsRef = useRef(pomodoroWorkMins);
  const pomodoroBreakMinsRef = useRef(pomodoroBreakMins);
  const pomodoroLongBreakMinsRef = useRef(pomodoroLongBreakMins);

  useEffect(() => { focusModeRef.current = focusMode; }, [focusMode]);
  useEffect(() => { isBreakRef.current = isBreak; }, [isBreak]);
  useEffect(() => { pomodoroCountRef.current = pomodoroCount; }, [pomodoroCount]);
  useEffect(() => { pomodoroWorkMinsRef.current = pomodoroWorkMins; }, [pomodoroWorkMins]);
  useEffect(() => { pomodoroBreakMinsRef.current = pomodoroBreakMins; }, [pomodoroBreakMins]);
  useEffect(() => { pomodoroLongBreakMinsRef.current = pomodoroLongBreakMins; }, [pomodoroLongBreakMins]);
  // ── Timer hook (timestamp-based, drift-free, background-safe) ──────────────
  const {
    formattedTime,
    remainingMs,
    progressPercent,
    isActive: isRunning,
    isPaused,
    timerState,
    start: startTimerHook,
    pause: pauseTimerHook,
    resume: resumeTimerHook,
    stop: stopTimerHook,
  } = useTimer({
    onComplete: (mode) => handleSessionComplete(mode),
  });

  // Sync UI focusMode, break state, and immersive view when restoring an active timer
  useEffect(() => {
    if (timerState.isActive) {
      if (timerState.mode === 'pomodoro') {
        setFocusMode('pomodoro');
        setIsBreak(false);
      } else if (timerState.mode === 'short_break' || timerState.mode === 'long_break') {
        setFocusMode('pomodoro');
        setIsBreak(true);
      } else if (timerState.mode === 'deepwork') {
        setFocusMode('deepwork');
        setIsBreak(false);
      } else if (timerState.mode === 'focus') {
        setFocusMode('freeflow');
        setIsBreak(false);
      }
      setImmersive(true);
    }
  }, [timerState.isActive, timerState.mode]);

  // Derived elapsed seconds (for display/session-save logic)
  const totalDurationMs = timerState.totalDurationMs;
  const elapsedMs = timerState.isActive ? (totalDurationMs - remainingMs) : 0;
  const elapsed = Math.floor(elapsedMs / 1000);
  
  const elapsedH = Math.floor(elapsed / 3600);
  const elapsedM = Math.floor((elapsed % 3600) / 60);
  const elapsedS = elapsed % 60;
  const formattedStopwatch = `${String(elapsedH).padStart(2, '0')}:${String(elapsedM).padStart(2, '0')}:${String(elapsedS).padStart(2, '0')}`;

  const appState = useRef(AppState.currentState);

  const { phase, progress: breatheProgress } = useBreathing(isRunning && !isBreak);

  const last7DaysData = useMemo(() => {
    const days = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const ds = d.toISOString().split('T')[0];
      const dayName = d.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase().slice(0, 3);
      const mins = sessions
        .filter(s => s.date === ds)
        .reduce((acc: number, s: any) => acc + (s.duration_minutes || 0), 0);
      days.push({ day: dayName, value: mins });
    }
    return days;
  }, [sessions]);

  useFocusEffect(
    useCallback(() => {
      getFocusTags().then(list => {
        setActiveTags(list);
        setSelectedTag(prev => {
          const match = list.find(t => t.id === prev?.id);
          return match || list[0] || DEFAULT_FOCUS_TAGS[0];
        });
      });
      Promise.all([
        AsyncStorage.getItem('lifeos_pref_default_focus_mins'),
        AsyncStorage.getItem('lifeos_pref_pomo_work_mins'),
        AsyncStorage.getItem('lifeos_pref_pomo_break_mins'),
        AsyncStorage.getItem('lifeos_pref_pomo_long_break_mins'),
      ]).then(([def, work, brk, longBrk]) => {
        if (def) setTargetMins(parseInt(def));
        if (work) setPomodoroWorkMins(parseInt(work));
        if (brk) setPomodoroBreakMins(parseInt(brk));
        if (longBrk) setPomodoroLongBreakMins(parseInt(longBrk));
      });
      base44.entities.FocusSession.list('-created_date', 30).then(setSessions);
    }, [])
  );

  // ── Session completion handler (called by useTimer when countdown hits 0) ──
  const handleSessionComplete = async (mode: string) => {
    playInAppAlert();
    const currentFocusMode = focusModeRef.current;
    const currentIsBreak = isBreakRef.current;
    const currentPomodoroCount = pomodoroCountRef.current;
    const currentWorkMins = pomodoroWorkMinsRef.current;
    const currentBreakMins = pomodoroBreakMinsRef.current;
    const currentLongBreakMins = pomodoroLongBreakMinsRef.current;

    if (currentFocusMode === 'deepwork') {
      // Save session and exit
      await saveSession();
      return;
    }
    if (currentFocusMode === 'pomodoro') {
      if (!currentIsBreak) {
        const newCount = currentPomodoroCount + 1;
        setPomodoroCount(newCount);
        setIsBreak(true);
        const breakMins = newCount % 4 === 0 ? currentLongBreakMins : currentBreakMins;
        setTargetMins(breakMins);
        setMilestoneFlash(true);
        setTimeout(() => setMilestoneFlash(false), 2000);
        // Auto-start break timer
        await startTimerHook('short_break', breakMins * 60 * 1000);
      } else {
        setIsBreak(false);
        setTargetMins(currentWorkMins);
        setMilestoneFlash(true);
        setTimeout(() => setMilestoneFlash(false), 2000);
        await startTimerHook('pomodoro', currentWorkMins * 60 * 1000);
      }
      return;
    }
    // Free flow: Auto-completion should theoretically never happen since it's 24 hours, but just in case:
    await saveSession();
  };


  const saveSession = async () => {
    const mins = Math.max(Math.round(elapsed / 60), 1);
    if (mins < 1) return;
    const s = await base44.entities.FocusSession.create({
      duration_minutes: mins, tag: selectedTag.id, date: new Date().toISOString().split('T')[0],
    });
    setSessions(prev => [s, ...prev]);
    setSaved(true);
    setImmersive(false);
    setTimeout(() => setSaved(false), 3000);
  };

  const handleStart = async () => {
    setIsBreak(false);
    setPomodoroCount(0);
    const startTarget = focusMode === 'pomodoro' ? pomodoroWorkMins : focusMode === 'freeflow' ? 24 * 60 : targetMins;
    if (focusMode !== 'freeflow') setTargetMins(startTarget);
    setImmersive(true);
    const timerMode = focusMode === 'pomodoro' ? 'pomodoro'
      : focusMode === 'deepwork' ? 'deepwork' : 'focus';
    await startTimerHook(timerMode, startTarget * 60 * 1000);
  };

  const handlePause = async () => {
    await pauseTimerHook();
  };

  const handleResume = async () => {
    await resumeTimerHook();
  };

  const handleStop = async () => {
    const capturedElapsed = elapsed; // snapshot before timer state resets to isActive=false
    await stopTimerHook();
    if (capturedElapsed >= 30) {
      const mins = Math.max(Math.round(capturedElapsed / 60), 1);
      const s = await base44.entities.FocusSession.create({
        duration_minutes: mins, tag: selectedTag.id, date: new Date().toISOString().split('T')[0],
      });
      setSessions(prev => [s, ...prev]);
      setSaved(true);
      setImmersive(false);
      setTimeout(() => setSaved(false), 3000);
    } else {
      setImmersive(false);
    }
  };

  const fmt = (s: number) => {
    const m = Math.floor(s / 60), sec = s % 60;
    return `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  };

  const ringProgress = Math.min(elapsed / (targetMins * 60), 1);
  const ringOffset = C - ringProgress * C;

  const breatheScale = phase === 0 ? 1 + breatheProgress * 0.18
    : phase === 1 ? 1.18
      : phase === 2 ? 1.18 - breatheProgress * 0.18
        : 1;

  const breatheScaleVal = useSharedValue(1);
  useEffect(() => {
    breatheScaleVal.value = withTiming(breatheScale, { duration: 50 });
  }, [breatheScale]);

  const breatheStyle = useAnimatedStyle(() => ({
    transform: [{ scale: breatheScaleVal.value }]
  }));

  const ringOffsetVal = useSharedValue(C);
  useEffect(() => {
    ringOffsetVal.value = withTiming(ringOffset, { duration: 1000, easing: Easing.linear });
  }, [ringOffset]);

  const ringProps = useAnimatedProps(() => ({
    strokeDashoffset: ringOffsetVal.value
  }));

  const todayMins = sessions.filter(s => s.date === new Date().toISOString().split("T")[0]).reduce((a, s) => a + (s.duration_minutes || 0), 0);

  // --- IMMERSIVE MODE ---
  if (immersive) {
    return (
      <View style={[styles.container, { backgroundColor: COLORS.background }]}>
        {/* Top bar */}
        <View style={styles.immersiveHeader}>
          <Pressable onPress={handleStop} style={styles.backBtn}>
            <ChevronLeft size={20} color="#FFF" />
          </Pressable>
          <View style={styles.tagPill}>
            <Text style={styles.tagPillEmoji}>{selectedTag.emoji}</Text>
            <Text style={styles.tagPillLabel}>{selectedTag.label}</Text>
          </View>
          <View style={{ width: 40 }} />
        </View>

        {/* Central Ring Container */}
        <View style={styles.centerRingContainer}>
          {/* Inner Breathing Ring */}
          {focusMode !== 'freeflow' && <Animated.View style={[styles.breatheRing, breatheStyle, { borderColor: COLORS.accent, shadowColor: COLORS.accent }]} />}

          <Svg width={RING_SIZE} height={RING_SIZE} style={{ transform: [{ rotate: '-90deg' }] }}>
            <Circle cx={RING_SIZE / 2} cy={RING_SIZE / 2} r={r} fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth={RING_STROKE} />
            {focusMode !== 'freeflow' && (
              <AnimatedCircle
                cx={RING_SIZE / 2} cy={RING_SIZE / 2} r={r} fill="none"
                stroke={COLORS.accent} strokeWidth={RING_STROKE} strokeLinecap="round"
                strokeDasharray={C}
                animatedProps={ringProps}
              />
            )}
          </Svg>

          <View style={styles.timerTextContainer}>
            <Text style={[styles.timerText, { fontSize: focusMode === 'freeflow' ? 64 : 84, textShadowColor: milestoneFlash ? '#fbbf24' : COLORS.accent, textShadowRadius: 30 }]}>
              {focusMode === 'freeflow' ? formattedStopwatch : formattedTime}
            </Text>
            <Text style={[styles.timerSubText, { color: isBreak ? '#34d399' : COLORS.accent }]}>
              {focusMode === 'freeflow' ? 'STOPWATCH' : (isBreak ? `Break • ${targetMins}m` : `of ${targetMins}m`)}
            </Text>
            {focusMode === 'pomodoro' && (
              <Text style={{ color: 'rgba(255,255,255,0.3)', fontSize: 10, marginTop: 4 }}>🍅 ×{pomodoroCount}</Text>
            )}
          </View>
        </View>

        {/* Breathing Phase text */}
        <Animated.View entering={FadeInUp} exiting={FadeOut} key={phase} style={styles.breathePhaseContainer}>
          <Text style={styles.breathePhaseText}>{breathePhases[phase].label}</Text>
          <View style={styles.phaseDotsRow}>
            {breathePhases.map((_, i) => (
              <View key={i} style={[
                styles.phaseDot,
                { backgroundColor: i === phase ? COLORS.accent : 'rgba(255,255,255,0.15)' }
              ]} />
            ))}
          </View>
        </Animated.View>

        {/* Controls */}
        <View style={styles.floatingActionBar}>
          <Pressable onPress={handleStop} style={styles.fabSecondary}>
            <Square size={16} color="rgba(255,255,255,0.4)" fill="currentColor" />
          </Pressable>

          <View style={styles.fabDivider} />

          <Pressable onPress={isRunning ? handlePause : handleResume} style={styles.fabPrimary}>
            {isRunning ? (
              <Pause size={20} color={COLORS.background} fill="currentColor" />
            ) : (
              <Play size={20} color={COLORS.background} fill="currentColor" style={{ marginLeft: 2 }} />
            )}
          </Pressable>
        </View>
      </View>
    );
  }

  // --- SETUP MODE ---
  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent}>
      <View style={[styles.bgGlow, { backgroundColor: selectedTag.color }]} />

      {/* Setup Mode Header */}
      <Animated.View entering={FadeInUp} style={styles.header}>
        <Text style={styles.headerTitle}>Focus Session</Text>
        <Text style={styles.headerSubtitle}>
          {todayMins}m focused today · {sessions.length} sessions
        </Text>
      </Animated.View>

      {/* Main Setup Card */}
      <Animated.View entering={FadeInUp.delay(100)} style={styles.setupCard}>
        {/* Focus Mode */}
        <Text style={styles.sectionLabel}>FOCUS MODE</Text>
        <View style={styles.modeRow}>
          {FOCUS_MODES.map(m => (
            <Pressable key={m.id} onPress={() => setFocusMode(m.id as any)}
              style={[styles.modeBtn, focusMode === m.id && { backgroundColor: `${COLORS.accent}20`, borderColor: COLORS.accent }]}>
              <Text style={styles.modeEmoji}>{m.emoji}</Text>
              <Text style={[styles.modeLabel, focusMode === m.id && { color: COLORS.accent }]}>{m.label}</Text>
              <Text style={styles.modeDesc}>{m.desc}</Text>
            </Pressable>
          ))}
        </View>

        {/* Tags Selector */}
        <Text style={styles.sectionLabel}>SESSION TYPE</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tagsScrollContent} style={styles.tagsScroll}>
          {activeTags.map(tag => {
            const isSelected = selectedTag.id === tag.id;
            return (
              <ScalePressable key={tag.id} onPress={() => setSelectedTag(tag)}
                style={[styles.setupTagPill, isSelected ? { backgroundColor: `${tag.color}20`, borderColor: tag.color } : {}]}>
                <Text style={styles.setupTagEmoji}>{tag.emoji}</Text>
                <Text style={[styles.setupTagLabel, isSelected ? { color: tag.color } : {}]}>{tag.label}</Text>
              </ScalePressable>
            );
          })}
        </ScrollView>

        {/* Preview Ring */}
        <View style={styles.previewRingContainer}>
          <Svg width={RING_SIZE} height={RING_SIZE} style={{ transform: [{ rotate: '-90deg' }] }}>
            <Circle cx={RING_SIZE / 2} cy={RING_SIZE / 2} r={r} fill="none" stroke="rgba(255,255,255,0.03)" strokeWidth={RING_STROKE} />
            {focusMode !== 'freeflow' && (
              <Circle cx={RING_SIZE / 2} cy={RING_SIZE / 2} r={r} fill="none"
                stroke={COLORS.accent} strokeWidth={RING_STROKE} strokeLinecap="round"
                strokeDasharray={C} strokeDashoffset={C * 0.3} opacity={0.8} />
            )}
          </Svg>
          <View style={styles.timerTextContainer}>
            <Text style={[styles.timerText, { fontSize: focusMode === 'freeflow' ? 56 : 64 }]}>
              {focusMode === 'pomodoro'
                ? '25:00'
                : focusMode === 'freeflow'
                  ? '00:00:00'
                  : targetMins >= 60
                    ? `${Math.floor(targetMins / 60)}:${String(targetMins % 60).padStart(2, '0')}`
                    : `${String(targetMins).padStart(2, '0')}:00`}
            </Text>
            <Text style={[styles.timerSubText, { color: COLORS.accent }]}>
              {focusMode === 'pomodoro' ? 'pomodoro' : focusMode === 'freeflow' ? 'stopwatch' : 'deep work'}
            </Text>
          </View>
        </View>

        {/* Duration Picker — hidden for pomodoro and freeflow */}
        {focusMode !== 'pomodoro' && focusMode !== 'freeflow' && (
          <>
            <Text style={styles.sectionLabel}>DURATION</Text>
            <WheelTimePicker
              initialHours={Math.floor(targetMins / 60)}
              initialMinutes={targetMins % 60}
              onTimeChange={(totalMins) => setTargetMins(totalMins)}
              minMinutes={1}
              maxMinutes={180}
            />
          </>
        )}

        {/* Pomodoro custom timing — only shown when Pomodoro mode selected */}
        {focusMode === 'pomodoro' && (
          <>
            <Text style={styles.sectionLabel}>POMODORO TIMING</Text>
            <View style={styles.pomodoroTimingRow}>
              <View style={styles.pomodoroTimingCol}>
                <Text style={styles.pomodoroTimingLabel}>🍅 Work</Text>
                <View style={styles.pomodoroTimingInput}>
                  <Pressable onPress={() => setPomodoroWorkMins(m => Math.max(m - 5, 5))} style={styles.timeAdjBtn}>
                    <Text style={styles.timeAdjText}>-</Text>
                  </Pressable>
                  <Text style={[styles.pomodoroTimingValue, { color: COLORS.accent }]}>{pomodoroWorkMins}m</Text>
                  <Pressable onPress={() => setPomodoroWorkMins(m => Math.min(m + 5, 120))} style={styles.timeAdjBtn}>
                    <Text style={styles.timeAdjText}>+</Text>
                  </Pressable>
                </View>
              </View>
              <View style={styles.pomodoroTimingCol}>
                <Text style={styles.pomodoroTimingLabel}>☕ Break</Text>
                <View style={styles.pomodoroTimingInput}>
                  <Pressable onPress={() => setPomodoroBreakMins(m => Math.max(m - 1, 1))} style={styles.timeAdjBtn}>
                    <Text style={styles.timeAdjText}>-</Text>
                  </Pressable>
                  <Text style={[styles.pomodoroTimingValue, { color: COLORS.accent }]}>{pomodoroBreakMins}m</Text>
                  <Pressable onPress={() => setPomodoroBreakMins(m => Math.min(m + 1, 30))} style={styles.timeAdjBtn}>
                    <Text style={styles.timeAdjText}>+</Text>
                  </Pressable>
                </View>
              </View>
              <View style={styles.pomodoroTimingCol}>
                <Text style={styles.pomodoroTimingLabel}>🌿 Long</Text>
                <View style={styles.pomodoroTimingInput}>
                  <Pressable onPress={() => setPomodoroLongBreakMins(m => Math.max(m - 5, 5))} style={styles.timeAdjBtn}>
                    <Text style={styles.timeAdjText}>-</Text>
                  </Pressable>
                  <Text style={[styles.pomodoroTimingValue, { color: COLORS.accent }]}>{pomodoroLongBreakMins}m</Text>
                  <Pressable onPress={() => setPomodoroLongBreakMins(m => Math.min(m + 5, 60))} style={styles.timeAdjBtn}>
                    <Text style={styles.timeAdjText}>+</Text>
                  </Pressable>
                </View>
              </View>
            </View>
            <Text style={styles.pomodoroHint}>Long break after every 4 pomodoros</Text>
          </>
        )}

        <ScalePressable onPress={handleStart} style={[styles.startBtn, { backgroundColor: COLORS.accent }]}>
          <Text style={styles.startBtnText}>
            {focusMode === 'pomodoro' ? 'Start Pomodoro' : focusMode === 'freeflow' ? 'Start Free Flow' : 'Start Deep Work'}
          </Text>
          <Flame size={16} color="#FFF" fill="#FFF" />
        </ScalePressable>
      </Animated.View>


      {/* Saved Toast */}
      {saved && (
        <Animated.View entering={FadeInUp} exiting={FadeOut} style={styles.savedToast}>
          <Trophy size={18} color="#fbbf24" />
          <Text style={styles.savedToastText}>Session logged successfully</Text>
        </Animated.View>
      )}

      {/* Recent Sessions */}
      {sessions.length > 0 && (
        <View style={styles.recentSection}>
          <Text style={styles.recentTitle}>RECENT</Text>
          {sessions.slice(0, 5).map((s, i) => {
            const t = activeTags.find(x => x.id === s.tag) || DEFAULT_FOCUS_TAGS.find(x => x.id === s.tag) || DEFAULT_FOCUS_TAGS[6];
            return (
              <Animated.View key={s.id} entering={FadeInUp.delay(i * 50)} style={styles.sessionCard}>
                <View style={styles.sessionCardLeft}>
                  <Text style={styles.sessionEmoji}>{t.emoji}</Text>
                  <View>
                    <Text style={styles.sessionTagLabel}>{t.label}</Text>
                    <Text style={styles.sessionDate}>{s.date}</Text>
                  </View>
                </View>
                <View style={styles.sessionCardRight}>
                  <Text style={styles.sessionMins}>{s.duration_minutes}m</Text>
                  {s.duration_minutes >= 25 && <Flame size={12} color="#fbbf24" />}
                </View>
              </Animated.View>
            );
          })}
        </View>
      )}

      <HistoryChart 
        data={last7DaysData} 
        color={COLORS.accent} 
        title="7-Day Focus History" 
        unit="m" 
      />

      {/* Per-tag breakdown for last 7 days */}
      <TagBreakdown sessions={sessions} activeTags={activeTags} />

    </ScrollView>
  );
}

/* ─────────────────────────────────────────────────
   TagBreakdown: per-tag focus minutes for last 7 days
───────────────────────────────────────────────── */
function TagBreakdown({ sessions, activeTags }: { sessions: any[]; activeTags: FocusTag[] }) {
  const cutoff = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 6);
    return d.toISOString().split('T')[0];
  }, []);

  const breakdown = useMemo(() => {
    const weekSessions = sessions.filter(s => (s.date || '') >= cutoff);
    const map: Record<string, { mins: number; count: number }> = {};
    weekSessions.forEach(s => {
      const key = s.tag || 'other';
      if (!map[key]) map[key] = { mins: 0, count: 0 };
      map[key].mins += s.duration_minutes || 0;
      map[key].count += 1;
    });
    return activeTags
      .map((t: FocusTag) => ({ ...t, mins: map[t.id]?.mins || 0, count: map[t.id]?.count || 0 }))
      .filter((t: any) => t.mins > 0)
      .sort((a: any, b: any) => b.mins - a.mins);
  }, [sessions, cutoff, activeTags]);

  const maxMins = breakdown.length > 0 ? breakdown[0].mins : 1;
  const totalMins = breakdown.reduce((a: number, t: any) => a + t.mins, 0);

  if (breakdown.length === 0) return null;

  return (
    <View style={tbStyles.container}>
      <View style={tbStyles.header}>
        <Clock size={14} color="rgba(255,255,255,0.4)" />
        <Text style={tbStyles.title}>Focus by Category</Text>
        <Text style={tbStyles.subtitle}>last 7 days · {totalMins}m total</Text>
      </View>

      {breakdown.map((tag: any, i: number) => {
        const pct = tag.mins / maxMins;
        return (
          <Animated.View key={tag.id} entering={FadeInUp.delay(i * 60)} style={tbStyles.row}>
            <View style={tbStyles.rowLeft}>
              <Text style={tbStyles.emoji}>{tag.emoji}</Text>
              <View>
                <Text style={tbStyles.tagLabel}>{tag.label}</Text>
                <Text style={tbStyles.sessionsText}>{tag.count} session{tag.count !== 1 ? 's' : ''}</Text>
              </View>
            </View>
            <View style={tbStyles.barWrapper}>
              <View style={tbStyles.barBg}>
                <Animated.View
                  style={[tbStyles.barFill, { width: `${Math.round(pct * 100)}%` as any, backgroundColor: tag.color }]}
                />
              </View>
              <Text style={[tbStyles.minsText, { color: tag.color }]}>{tag.mins}m</Text>
            </View>
          </Animated.View>
        );
      })}
    </View>
  );
}

const tbStyles = StyleSheet.create({
  container: {
    width: '100%',
    marginTop: 24,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    padding: 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 20,
  },
  title: {
    fontSize: 12,
    fontWeight: '900',
    color: 'rgba(255,255,255,0.7)',
    letterSpacing: 0.3,
    flex: 1,
  },
  subtitle: {
    fontSize: 10,
    color: 'rgba(255,255,255,0.25)',
    fontWeight: '600',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
    gap: 12,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    width: 90,
  },
  emoji: {
    fontSize: 18,
  },
  tagLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.7)',
  },
  sessionsText: {
    fontSize: 9,
    color: 'rgba(255,255,255,0.25)',
    marginTop: 1,
  },
  barWrapper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  barBg: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.05)',
    overflow: 'hidden',
  },
  barFill: {
    height: 6,
    borderRadius: 3,
  },
  minsText: {
    fontSize: 11,
    fontWeight: '900',
    minWidth: 32,
    textAlign: 'right',
  },
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    padding: 20,
    paddingTop: 60,
    paddingBottom: 40,
    alignItems: 'center',
  },
  bgGlow: {
    position: 'absolute',
    top: -100,
    right: -100,
    width: 300,
    height: 300,
    borderRadius: 150,
    opacity: 0.08,
    transform: [{ scale: 2 }],
  },
  header: {
    alignItems: 'flex-start',
    marginBottom: 28,
    width: '100%',
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: '900',
    color: COLORS.textPrimary,
    letterSpacing: -0.5,
  },
  headerSubtitle: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 4,
  },
  setupCard: {
    width: '100%',
    ...SURFACE_1,
    borderRadius: RADIUS.xl,
    padding: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    marginBottom: 28,
  },
  sectionLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.textMuted,
    letterSpacing: 1.2,
    marginBottom: 14,
    textTransform: 'uppercase',
  },
  tagsScroll: {
    marginHorizontal: -24,
    marginBottom: 32,
  },
  tagsScrollContent: {
    paddingHorizontal: 24,
    gap: 8,
  },
  setupTagPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  setupTagEmoji: {
    fontSize: 14,
  },
  setupTagLabel: {
    fontSize: 12,
    fontWeight: 'bold',
    color: 'rgba(255,255,255,0.5)',
  },
  previewRingContainer: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 32,
  },
  timerTextContainer: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  timerText: {
    fontSize: 84,
    fontWeight: '200',
    color: '#FFF',
    letterSpacing: -2,
    fontVariant: ['tabular-nums'],
  },
  timerSubText: {
    fontSize: 10,
    fontWeight: '900',
    marginTop: 4,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  durationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 32,
    width: '100%',
  },
  presetBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  presetText: {
    fontSize: 11,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.4)',
  },
  customDurationBtns: {
    gap: 4,
    marginLeft: 4,
  },
  customBtn: {
    width: 28,
    height: 18,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  startBtn: {
    width: '100%',
    height: 60,
    borderRadius: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: 8,
  },
  startBtnText: {
    fontSize: 15,
    fontWeight: '900',
    color: '#FFF',
  },
  savedToast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    width: '100%',
    padding: 16,
    borderRadius: 16,
    backgroundColor: 'rgba(111,168,111,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(111,168,111,0.3)',
    marginBottom: 24,
  },
  savedToastText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#FFF',
  },
  recentSection: {
    width: '100%',
  },
  recentTitle: {
    fontSize: 10,
    fontWeight: '900',
    color: 'rgba(255,255,255,0.2)',
    letterSpacing: 1,
    marginBottom: 12,
  },
  sessionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    marginBottom: 8,
  },
  sessionCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  sessionEmoji: {
    fontSize: 20,
  },
  sessionTagLabel: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#FFF',
  },
  sessionDate: {
    fontSize: 10,
    color: 'rgba(255,255,255,0.3)',
  },
  sessionCardRight: {
    alignItems: 'flex-end',
  },
  sessionMins: {
    fontSize: 14,
    fontWeight: '900',
    color: '#FFF',
  },
  immersiveHeader: {
    position: 'absolute',
    top: 60,
    left: 20,
    right: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 10,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  tagPillEmoji: {
    fontSize: 16,
  },
  tagPillLabel: {
    fontSize: 12,
    fontWeight: '900',
    color: 'rgba(255,255,255,0.8)',
  },
  centerRingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  breatheRing: {
    position: 'absolute',
    width: RING_SIZE - 40,
    height: RING_SIZE - 40,
    borderRadius: (RING_SIZE - 40) / 2,
    borderWidth: 2,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 10,
  },
  breathePhaseContainer: {
    position: 'absolute',
    bottom: 180,
    alignItems: 'center',
    width: '100%',
  },
  breathePhaseText: {
    fontSize: 14,
    fontWeight: '900',
    color: 'rgba(255,255,255,0.4)',
    letterSpacing: 2,
    marginBottom: 8,
  },
  phaseDotsRow: {
    flexDirection: 'row',
    gap: 4,
  },
  phaseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  floatingActionBar: {
    position: 'absolute',
    bottom: 60,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 40,
    padding: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  fabSecondary: {
    width: 50,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 25,
  },
  fabDivider: {
    width: 1,
    height: 24,
    backgroundColor: 'rgba(255,255,255,0.1)',
    marginHorizontal: 4,
  },
  fabPrimary: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeRow: { flexDirection: 'row', gap: 8, marginBottom: 24 },
  modeBtn: { flex: 1, padding: 10, borderRadius: 14, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)', backgroundColor: 'rgba(255,255,255,0.03)', alignItems: 'center' },
  modeEmoji: { fontSize: 20, marginBottom: 4 },
  modeLabel: { fontSize: 10, fontWeight: '900', color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase' },
  modeDesc: { fontSize: 8, color: 'rgba(255,255,255,0.25)', textAlign: 'center', marginTop: 2 },
  pomodoroTimingRow: { flexDirection: 'row', gap: 10, marginBottom: 8 },
  pomodoroTimingCol: { flex: 1, alignItems: 'center' },
  pomodoroTimingLabel: { fontSize: 10, fontWeight: '900', color: 'rgba(255,255,255,0.4)', marginBottom: 8, textTransform: 'uppercase' },
  pomodoroTimingInput: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 12, padding: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' },
  pomodoroTimingValue: { fontSize: 14, fontWeight: '900', minWidth: 32, textAlign: 'center' },
  timeAdjBtn: { width: 24, height: 24, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' },
  timeAdjText: { fontSize: 16, fontWeight: '900', color: '#FFF' },
  pomodoroHint: { fontSize: 10, color: 'rgba(255,255,255,0.25)', textAlign: 'center', marginBottom: 16 },
});
