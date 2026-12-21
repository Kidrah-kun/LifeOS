/**
 * useTimer — React hook for the LifeOS countdown timer
 * ─────────────────────────────────────────────────────────────────────────────
 * Integrates the TimerService with React state. Handles:
 *   • Foreground live countdown (1-second setInterval)
 *   • App background/foreground transitions via AppState
 *   • Timer restoration after app reopen (accurate from timestamps)
 *   • Notification scheduling on start/pause/stop
 *   • Auto-completion callback when countdown reaches 0
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import {
  TimerState, TimerMode,
  createTimerState, startTimer, pauseTimer, resumeTimer, stopTimer, resetTimer,
  calculateRemainingMs, formatMs,
  saveTimerState, loadTimerState, clearTimerState,
  scheduleTimerNotifications, cancelAllTimerNotifications, createTimerChannel,
} from '../utils/timerService';

export interface UseTimerOptions {
  onComplete?: (mode: TimerMode) => void;
}

export interface UseTimerReturn {
  // Current state
  timerState: TimerState;
  remainingMs: number;
  formattedTime: string;
  progressPercent: number;

  // Actions
  start: (mode: TimerMode, durationMs: number) => Promise<void>;
  pause: () => Promise<void>;
  resume: () => Promise<void>;
  stop: () => Promise<void>;
  reset: () => Promise<void>;

  // Derived
  isActive: boolean;
  isPaused: boolean;
  isIdle: boolean;
}

const DEFAULT_STATE: TimerState = createTimerState('focus', 25 * 60 * 1000);

export function useTimer({ onComplete }: UseTimerOptions = {}): UseTimerReturn {
  const [timerState, setTimerState] = useState<TimerState>(DEFAULT_STATE);
  const [remainingMs, setRemainingMs] = useState(DEFAULT_STATE.totalDurationMs);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const appStateRef = useRef<AppStateStatus>(AppState.currentState);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const timerStateRef = useRef<TimerState>(timerState);
  useEffect(() => {
    timerStateRef.current = timerState;
  }, [timerState]);

  // ── Restore timer state on mount ───────────────────────────────────────────
  useEffect(() => {
    createTimerChannel();
    restoreTimerState();
  }, []);

  const restoreTimerState = async () => {
    const saved = await loadTimerState();
    if (!saved || !saved.isActive) return;

    const remaining = calculateRemainingMs(saved);

    if (remaining <= 0) {
      // Timer expired while app was closed — fire completion immediately
      await clearTimerState();
      await cancelAllTimerNotifications();
      onCompleteRef.current?.(saved.mode);
      return;
    }

    // Restore the state with accurate remaining time
    setTimerState(saved);
    setRemainingMs(remaining);

    // If it was running (not paused), restart the foreground tick
    if (saved.isActive && !saved.isPaused) {
      startForegroundTick(saved);
    }
  };

  // ── Foreground 1-second interval ───────────────────────────────────────────
  const startForegroundTick = useCallback((state: TimerState) => {
    stopForegroundTick();
    intervalRef.current = setInterval(() => {
      const current = timerStateRef.current;
      if (!current.isActive || current.isPaused) {
        stopForegroundTick();
        return;
      }
      const remaining = calculateRemainingMs(current);
      setRemainingMs(remaining);

      if (remaining <= 0) {
        stopForegroundTick();
        clearTimerState();
        cancelAllTimerNotifications();
        setTimerState({ 
          ...current, 
          isActive: false, 
          isPaused: false, 
          startTime: null, 
          pausedAt: null, 
          remainingMsAtPause: null 
        });
        // Fire completion callback (wrapped in setTimeout to avoid setState during render)
        setTimeout(() => onCompleteRef.current?.(current.mode), 0);
      }
    }, 500); // 500ms polling for smooth UI
  }, []);

  const stopForegroundTick = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  // ── AppState handler — recalculate when coming back to foreground ──────────
  useEffect(() => {
    const sub = AppState.addEventListener('change', async (nextState: AppStateStatus) => {
      const prev = appStateRef.current;
      appStateRef.current = nextState;

      if (nextState === 'active' && prev !== 'active') {
        // App foregrounded — recalculate accurate remaining time from timestamps
        const saved = await loadTimerState();
        if (!saved || !saved.isActive) return;

        const remaining = calculateRemainingMs(saved);

        if (remaining <= 0) {
          await clearTimerState();
          await cancelAllTimerNotifications();
          setTimerState(createTimerState(saved.mode, saved.totalDurationMs));
          setRemainingMs(0);
          onCompleteRef.current?.(saved.mode);
          return;
        }

        // Sync state from storage (handles edge cases where state diverged)
        setTimerState(saved);
        setRemainingMs(remaining);

        if (saved.isActive && !saved.isPaused) {
          startForegroundTick(saved);
        }
      }

      if (nextState === 'background' || nextState === 'inactive') {
        // App backgrounded — stop the JS interval (Android will freeze it anyway)
        stopForegroundTick();
      }
    });
    return () => sub.remove();
  }, [startForegroundTick, stopForegroundTick]);

  // ── Cleanup on unmount ─────────────────────────────────────────────────────
  useEffect(() => () => stopForegroundTick(), [stopForegroundTick]);

  // ── Public Actions ─────────────────────────────────────────────────────────

  const start = useCallback(async (mode: TimerMode, durationMs: number) => {
    // Prevent multiple concurrent timers
    stopForegroundTick();
    await cancelAllTimerNotifications();

    const base = createTimerState(mode, durationMs);
    const started = startTimer(base);

    setTimerState(started);
    setRemainingMs(durationMs);

    await saveTimerState(started);
    try {
      await scheduleTimerNotifications(started, durationMs);
    } catch (e) {
      console.warn('Timer notifications failed (non-fatal):', e);
    }
    startForegroundTick(started);
  }, [startForegroundTick, stopForegroundTick]);

  const pause = useCallback(async () => {
    stopForegroundTick();
    const current = timerStateRef.current;
    if (!current.isActive || current.isPaused) return;

    const paused = pauseTimer(current);
    const remaining = calculateRemainingMs(paused);
    setRemainingMs(remaining);
    setTimerState(paused);

    await saveTimerState(paused);
    await cancelAllTimerNotifications();
  }, [stopForegroundTick]);

  const resume = useCallback(async () => {
    const current = timerStateRef.current;
    if (!current.isActive || !current.isPaused) return;

    const resumed = resumeTimer(current);
    const remaining = calculateRemainingMs(resumed);
    setRemainingMs(remaining);
    setTimerState(resumed);

    await saveTimerState(resumed);
    try {
      await scheduleTimerNotifications(resumed, remaining);
    } catch (e) {
      console.warn('Timer notifications failed on resume (non-fatal):', e);
    }
    startForegroundTick(resumed);
  }, [startForegroundTick]);

  const stop = useCallback(async () => {
    stopForegroundTick();
    const current = timerStateRef.current;
    const stopped = stopTimer(current);
    setRemainingMs(stopped.totalDurationMs);
    setTimerState(stopped);
    await cancelAllTimerNotifications();
    await clearTimerState();
  }, [stopForegroundTick]);

  const reset = useCallback(async () => {
    stopForegroundTick();
    const current = timerStateRef.current;
    const r = resetTimer(current);
    setRemainingMs(r.totalDurationMs);
    setTimerState(r);
    await cancelAllTimerNotifications();
    await clearTimerState();
  }, [stopForegroundTick]);

  // ── Derived values ─────────────────────────────────────────────────────────
  const progressPercent = timerState.totalDurationMs > 0
    ? Math.max(0, Math.min(100, ((timerState.totalDurationMs - remainingMs) / timerState.totalDurationMs) * 100))
    : 0;

  return {
    timerState,
    remainingMs,
    formattedTime: formatMs(remainingMs),
    progressPercent,
    start,
    pause,
    resume,
    stop,
    reset,
    isActive: timerState.isActive,
    isPaused: timerState.isPaused,
    isIdle: !timerState.isActive,
  };
}
