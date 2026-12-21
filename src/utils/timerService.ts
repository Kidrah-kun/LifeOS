/**
 * LifeOS Timer Service
 * ─────────────────────────────────────────────────────────────────────────────
 * Production-grade countdown timer using TIMESTAMPS instead of setInterval
 * counters. This prevents timer drift and enables accurate restoration after
 * the app is backgrounded, killed, or the device is locked.
 *
 * ── HOW BACKGROUND TIMERS WORK (and why they don't) ─────────────────────────
 *
 * JavaScript's setInterval/setTimeout are NOT reliable in Android backgrounds:
 *
 *   1. Android's "Doze mode" (API 23+) throttles wakeups to save battery.
 *      setInterval at 1000ms may fire every 10–15 minutes in Doze.
 *
 *   2. Expo Managed Workflow has NO background execution. When the app is
 *      backgrounded, JS execution is frozen (similar to browser tab throttling).
 *
 *   3. OEM battery savers (Xiaomi, Samsung, OPPO) kill background processes
 *      even more aggressively than stock Android.
 *
 * ── HOW PROFESSIONAL APPS HANDLE THIS ───────────────────────────────────────
 *
 *   ✅  Store { startTime, totalDurationMs } in persistent storage.
 *       Remaining = totalDurationMs - (Date.now() - startTime)
 *       This is ALWAYS accurate regardless of how long the app was killed.
 *
 *   ✅  Schedule the COMPLETION NOTIFICATION as a fixed-time trigger.
 *       Android's AlarmManager fires this at the exact time even if app is dead.
 *
 *   ✅  Schedule intermediate "milestone" notifications (every 5–10 min)
 *       to give the user a live-ish feed in the notification tray.
 *
 *   ✅  In the foreground, use setInterval to drive the UI-visible countdown.
 *       On AppState change to 'active', recalculate remaining from timestamps.
 *
 * ── WHEN TO USE NOTIFEE INSTEAD ─────────────────────────────────────────────
 *
 *   If you need a LIVE "24:13 remaining" notification that updates every second
 *   while backgrounded, you need:
 *     → react-native-notifee (bare workflow only)
 *     → Android Foreground Service (keeps JS alive indefinitely)
 *     → @notifee/react-native with ForegroundService permission
 *
 *   This is how Headspace, Forest, and Focus@Will work.
 *   It is NOT possible in Expo Managed Workflow.
 *
 * ── OUR APPROACH (best possible in Expo) ────────────────────────────────────
 *   • Completion notification: exact alarm, always fires
 *   • Milestone notifications: every 5 minutes ("15 min left", "10 min left")
 *   • Foreground: live 1-second UI updates using setInterval
 *   • Background/killed: notification shows "ends at HH:MM"
 *   • App reopen: accurate restoration from AsyncStorage timestamps
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

// ─── Types ────────────────────────────────────────────────────────────────────

export type TimerMode = 'focus' | 'pomodoro' | 'short_break' | 'long_break' | 'deepwork';

export interface TimerState {
  isActive: boolean;
  isPaused: boolean;
  mode: TimerMode;
  totalDurationMs: number;
  startTime: number | null;       // Date.now() when last started/resumed
  pausedAt: number | null;        // Date.now() when paused
  remainingMsAtPause: number | null; // Remaining ms at the moment of pause
  sessionLabel: string;
  sessionEmoji: string;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const TIMER_STATE_KEY = 'lifeos_timer_state';
const TIMER_NOTIF_IDS_KEY = 'lifeos_timer_notif_ids';

const MILESTONE_INTERVAL_MS = 5 * 60 * 1000; // Every 5 minutes
const CHANNEL_ID = 'focus_timer';

const MODE_CONFIG: Record<TimerMode, { label: string; emoji: string; color: string }> = {
  focus:       { label: 'Focus Session',   emoji: '🧠', color: '#a78bfa' },
  pomodoro:    { label: 'Pomodoro',        emoji: '🍅', color: '#f472b6' },
  short_break: { label: 'Short Break',     emoji: '☕', color: '#34d399' },
  long_break:  { label: 'Long Break',      emoji: '🌿', color: '#60a5fa' },
  deepwork:    { label: 'Deep Work',       emoji: '⚡', color: '#fbbf24' },
};

// ─── Formatting helpers ───────────────────────────────────────────────────────

export function formatMs(ms: number): string {
  const totalSecs = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSecs / 60);
  const s = totalSecs % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatEndTime(endTimestamp: number): string {
  return new Date(endTimestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

// ─── Notification channel setup ───────────────────────────────────────────────

export async function createTimerChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: 'Focus Timer',
    description: 'Active countdown timer for focus/pomodoro sessions',
    importance: Notifications.AndroidImportance.HIGH,
    sound: 'in_app_alert.mp3',
    vibrationPattern: [0, 300],
    lightColor: '#a78bfa',
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    bypassDnd: false,
  });
}

// ─── Storage helpers ──────────────────────────────────────────────────────────

export async function saveTimerState(state: TimerState): Promise<void> {
  await AsyncStorage.setItem(TIMER_STATE_KEY, JSON.stringify(state));
}

export async function loadTimerState(): Promise<TimerState | null> {
  try {
    const raw = await AsyncStorage.getItem(TIMER_STATE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as TimerState;
  } catch {
    return null;
  }
}

export async function clearTimerState(): Promise<void> {
  await AsyncStorage.removeItem(TIMER_STATE_KEY);
}

// ─── Notification ID persistence ─────────────────────────────────────────────

async function saveNotifIds(ids: string[]): Promise<void> {
  await AsyncStorage.setItem(TIMER_NOTIF_IDS_KEY, JSON.stringify(ids));
}

async function loadNotifIds(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(TIMER_NOTIF_IDS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

// ─── Cancel all timer notifications ──────────────────────────────────────────

export async function cancelAllTimerNotifications(): Promise<void> {
  const ids = await loadNotifIds();
  await Promise.all(ids.map(id =>
    Notifications.cancelScheduledNotificationAsync(id).catch(() => {})
  ));
  await AsyncStorage.removeItem(TIMER_NOTIF_IDS_KEY);
}

// ─── Schedule timer notifications ────────────────────────────────────────────
/**
 * Schedules:
 *  1. A COMPLETION notification at the exact end time (fires even if app killed)
 *  2. MILESTONE notifications every 5 minutes showing remaining time
 *
 * All are stored in AsyncStorage so they can be cancelled on stop/pause.
 */
export async function scheduleTimerNotifications(
  state: TimerState,
  remainingMs: number
): Promise<void> {
  if (Platform.OS === 'web') return;

  // Cancel any existing timer notifications first
  await cancelAllTimerNotifications();

  const endTime = Date.now() + remainingMs;
  const cfg = MODE_CONFIG[state.mode];
  const scheduledIds: string[] = [];

  // 1. Completion notification (fires at exact end time)
  try {
    const completionId = await Notifications.scheduleNotificationAsync({
      content: {
        title: `${cfg.emoji} ${cfg.label} Complete! 🎉`,
        body: 'Great work! Time to take a break.',
        sound: 'in_app_alert.mp3',
        priority: Notifications.AndroidNotificationPriority.MAX,
        data: { type: 'timer_complete', mode: state.mode },
        ...(Platform.OS === 'android' ? { channelId: CHANNEL_ID } : {}),
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(endTime),
        channelId: CHANNEL_ID,
      } as any,
    });
    scheduledIds.push(completionId);
  } catch (e) {
    console.warn('Failed to schedule completion notification:', e);
  }

  // 2. Milestone notifications (every 5 minutes, counting down)
  // These approximate a "live" feed in the notification tray
  const milestoneCount = Math.floor(remainingMs / MILESTONE_INTERVAL_MS);
  for (let i = 1; i <= milestoneCount; i++) {
    const fireAt = Date.now() + (i * MILESTONE_INTERVAL_MS);
    if (fireAt >= endTime) break; // Don't schedule after end
    const msLeft = endTime - fireAt;
    const minsLeft = Math.round(msLeft / 60000);
    try {
      const id = await Notifications.scheduleNotificationAsync({
        content: {
          title: `${cfg.emoji} ${cfg.label} Active`,
          body: `${minsLeft} min${minsLeft !== 1 ? 's' : ''} remaining · ends at ${formatEndTime(endTime)}`,
          sound: false as any,
          priority: Notifications.AndroidNotificationPriority.LOW,
          data: { type: 'timer_progress', mode: state.mode },
          ...(Platform.OS === 'android' ? { channelId: CHANNEL_ID } : {}),
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: new Date(fireAt),
          channelId: CHANNEL_ID,
        } as any,
      });
      scheduledIds.push(id);
    } catch {}
  }

  // 3. Immediate "session started" notification
  try {
    const startId = await Notifications.scheduleNotificationAsync({
      content: {
        title: `${cfg.emoji} ${cfg.label} Started`,
        body: `${formatMs(remainingMs)} · ends at ${formatEndTime(endTime)}`,
        sound: false as any,
        priority: Notifications.AndroidNotificationPriority.DEFAULT,
        data: { type: 'timer_start', mode: state.mode },
        ...(Platform.OS === 'android' ? { channelId: CHANNEL_ID } : {}),
      },
      trigger: null, // Immediate
    });
    scheduledIds.push(startId);
  } catch {}

  await saveNotifIds(scheduledIds);
  console.log(`⏱ Timer notifications scheduled: 1 completion + ${milestoneCount} milestones`);
}

// ─── Core Timer Calculations ──────────────────────────────────────────────────

/**
 * Calculate the EXACT remaining milliseconds from a timer state.
 * Uses stored timestamps — never drifts even after app is killed.
 *
 * Called on every tick (foreground) and on app restore (background).
 */
export function calculateRemainingMs(state: TimerState): number {
  if (!state.isActive) return state.totalDurationMs;

  if (state.isPaused) {
    // Frozen at the remaining time when paused
    return state.remainingMsAtPause ?? state.totalDurationMs;
  }

  if (!state.startTime) return state.totalDurationMs;

  const elapsed = Date.now() - state.startTime;
  const base = state.remainingMsAtPause ?? state.totalDurationMs;
  return Math.max(0, base - elapsed);
}

export function isTimerExpired(state: TimerState): boolean {
  return state.isActive && !state.isPaused && calculateRemainingMs(state) <= 0;
}

// ─── Timer State Transitions ──────────────────────────────────────────────────

export function createTimerState(
  mode: TimerMode,
  durationMs: number
): TimerState {
  const cfg = MODE_CONFIG[mode];
  return {
    isActive: false,
    isPaused: false,
    mode,
    totalDurationMs: durationMs,
    startTime: null,
    pausedAt: null,
    remainingMsAtPause: null,
    sessionLabel: cfg.label,
    sessionEmoji: cfg.emoji,
  };
}

export function startTimer(state: TimerState): TimerState {
  return {
    ...state,
    isActive: true,
    isPaused: false,
    startTime: Date.now(),
    pausedAt: null,
    // remainingMsAtPause preserved from previous pause (for resume)
  };
}

export function pauseTimer(state: TimerState): TimerState {
  const remaining = calculateRemainingMs(state);
  return {
    ...state,
    isPaused: true,
    pausedAt: Date.now(),
    remainingMsAtPause: remaining,
    startTime: null,
  };
}

export function resumeTimer(state: TimerState): TimerState {
  return {
    ...state,
    isPaused: false,
    startTime: Date.now(),
    pausedAt: null,
    // remainingMsAtPause is kept — calculateRemainingMs uses it as base
  };
}

export function stopTimer(state: TimerState): TimerState {
  return {
    ...createTimerState(state.mode, state.totalDurationMs),
  };
}

export function resetTimer(state: TimerState): TimerState {
  return createTimerState(state.mode, state.totalDurationMs);
}
