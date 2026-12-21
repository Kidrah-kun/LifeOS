/**
 * LifeOS Notification Manager
 * ─────────────────────────────────────────────────────────────────────────────
 * Handles all local notifications:
 *  • Daily motivational notifications (6am, 12pm, 5pm)
 *  • Per-habit daily reminders
 *  • Proper Android channel setup
 *  • AsyncStorage persistence of notification IDs
 *
 * HOW EXPO NOTIFICATIONS WORK (internally):
 *  - Expo wraps Android's AlarmManager (for scheduled) and NotificationManager
 *  - Each scheduled notification gets a UUID stored by Expo's kernel
 *  - On reboot, Android cancels all alarms — so repeating triggers (via
 *    { repeats: true }) are re-registered by Expo's NotificationJobService
 *    on next app open automatically
 *
 * ANDROID CHANNEL IMPORTANCE LEVELS:
 *  NONE → MIN → LOW → DEFAULT → HIGH → MAX
 *  MAX = heads-up popup + sound + vibration + status bar icon
 *
 * XIAOMI / VIVO / OPPO LIMITATIONS:
 *  These OEMs aggressively kill background processes. Users must manually:
 *   1. Go to Settings → Apps → [App] → Battery → "No restrictions"
 *   2. Enable "Autostart" for the app
 *   3. Lock the app in Recent Apps (long press → lock)
 *  Without this, notifications may not fire when app is killed.
 */

import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

// ─── Storage Keys ──────────────────────────────────────────────────────────────
const HABIT_NOTIF_KEY = 'lifeos_habit_notif_ids';   // { habitId: notifId }
const DAILY_NOTIF_KEY = 'lifeos_daily_notif_ids';   // { '6am': id, '12pm': id, '5pm': id }

// ─── Daily Motivational Messages ───────────────────────────────────────────────
export const DAILY_NOTIFICATIONS = [
  {
    id: 'morning',
    hour: 6,
    minute: 0,
    title: '🌅 Rise & Conquer',
    body: "Good morning! The most productive people start early. Let's build something great today.",
  },
  {
    id: 'noon',
    hour: 12,
    minute: 0,
    title: '⚡ Midday Check-In',
    body: "Half the day is yours. Stay locked in — your future self is watching.",
  },
  {
    id: 'evening',
    hour: 17,
    minute: 0,
    title: '🌆 Golden Hour',
    body: "The day isn't over yet. Finish strong — one more focused session and you're done.",
  },
];

// ─── 1. Request Permissions ────────────────────────────────────────────────────
/**
 * Requests notification permissions from the OS.
 * On Android 13+ (API 33), POST_NOTIFICATIONS permission is required.
 * Returns true if granted, false otherwise.
 */
export async function requestPermissions(): Promise<boolean> {
  if (Platform.OS === 'web') return false;

  const { status: existing } = await Notifications.getPermissionsAsync();
  if (existing === 'granted') return true;

  const { status } = await Notifications.requestPermissionsAsync({
    ios: {
      allowAlert: true,
      allowBadge: true,
      allowSound: true,
    },
  });

  return status === 'granted';
}

// ─── 2. Create Android Notification Channel ───────────────────────────────────
/**
 * Creates an Android notification channel with MAX importance.
 * Channels are permanent once created — changing importance requires
 * the user to manually edit in Settings, or app reinstall.
 * We create two channels: one for habits, one for daily motivators.
 */
export async function createNotificationChannels(): Promise<void> {
  if (Platform.OS !== 'android') return;

  // Main channel — habits & reminders
  await Notifications.setNotificationChannelAsync('habits', {
    name: 'Habit Reminders',
    description: 'Daily reminders to complete your habits',
    importance: Notifications.AndroidImportance.MAX,
    sound: 'notification.mp3',
    vibrationPattern: [0, 300, 200, 300],
    lightColor: '#34d399',
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    bypassDnd: false,
  });

  // Motivational channel — daily check-ins
  await Notifications.setNotificationChannelAsync('motivation', {
    name: 'Daily Motivation',
    description: 'Morning, noon, and evening motivational check-ins',
    importance: Notifications.AndroidImportance.HIGH,
    sound: 'notification.mp3',
    vibrationPattern: [0, 250, 100, 250],
    lightColor: '#a78bfa',
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    bypassDnd: false,
  });

  // Default channel (catch-all)
  await Notifications.setNotificationChannelAsync('default', {
    name: 'General',
    importance: Notifications.AndroidImportance.DEFAULT,
    sound: 'notification.mp3',
  });
}

// ─── 3. Configure Notification Handler ───────────────────────────────────────
/**
 * Call this ONCE at app startup (before any component renders).
 * Controls how notifications behave when the app is in the foreground.
 * NOOP on web — expo-notifications is unsupported there.
 */
export function configureNotificationHandler(): void {
  if (Platform.OS === 'web') return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,   // replaces deprecated shouldShowAlert
      shouldShowList: true,     // replaces deprecated shouldShowAlert
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

// ─── 4. Schedule Daily Habit Notification ─────────────────────────────────────
/**
 * Schedules a repeating daily notification for a habit at a specific time.
 * Cancels any existing notification for that habit before rescheduling.
 *
 * @param habitId   - Unique ID of the habit
 * @param habitName - Display name (used in notification title)
 * @param habitIcon - Emoji icon for the habit
 * @param hour      - Hour (0–23) in local time
 * @param minute    - Minute (0–59)
 * @returns The new notification ID, or null on failure
 */
export async function scheduleHabitNotification(
  habitId: string,
  habitName: string,
  habitIcon: string,
  hour: number,
  minute: number,
): Promise<string | null> {
  if (Platform.OS === 'web') return null;

  // Validate time
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    console.warn('scheduleHabitNotification: invalid time', { hour, minute });
    return null;
  }

  // Cancel previous notification for this habit (avoid duplicates)
  await cancelHabitNotification(habitId);

  try {
    const notifId = await Notifications.scheduleNotificationAsync({
      content: {
        title: `${habitIcon} ${habitName}`,
        body: `Time to complete your habit! Keep the streak alive 🔥`,
        sound: 'notification.mp3',
        priority: Notifications.AndroidNotificationPriority.HIGH,
        data: { habitId, type: 'habit_reminder' },
        ...(Platform.OS === 'android' ? { channelId: 'habits' } : {}),
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour,
        minute,
        channelId: 'habits',
      } as any,
      identifier: `habit_${habitId}`,
    });

    // Persist the notification ID in AsyncStorage
    await saveHabitNotifId(habitId, notifId);
    console.log(`✅ Scheduled habit "${habitName}" at ${hour}:${String(minute).padStart(2, '0')} → ID: ${notifId}`);
    return notifId;
  } catch (e) {
    console.error('scheduleHabitNotification failed:', e);
    return null;
  }
}

// ─── 5. Cancel Habit Notification ─────────────────────────────────────────────
/**
 * Cancels a scheduled habit notification and removes its ID from storage.
 */
export async function cancelHabitNotification(habitId: string): Promise<void> {
  if (Platform.OS === 'web') return;

  const stored = await getHabitNotifIds();
  const notifId = stored[habitId];

  if (notifId) {
    try {
      await Notifications.cancelScheduledNotificationAsync(notifId);
      console.log(`🗑 Cancelled notification for habit ${habitId} (${notifId})`);
    } catch (e) {
      // Already cancelled or invalid ID — safe to ignore
    }
    delete stored[habitId];
    await AsyncStorage.setItem(HABIT_NOTIF_KEY, JSON.stringify(stored));
  }
}

// ─── 6. Reschedule Habit Notification ─────────────────────────────────────────
/**
 * Updates the time for an existing habit notification.
 * Simply cancels and reschedules.
 */
export async function rescheduleHabitNotification(
  habitId: string,
  habitName: string,
  habitIcon: string,
  hour: number,
  minute: number,
): Promise<string | null> {
  return scheduleHabitNotification(habitId, habitName, habitIcon, hour, minute);
}

// ─── 7. Schedule Daily Motivational Notifications ─────────────────────────────
/**
 * Schedules the 3 fixed daily motivational notifications (6am, 12pm, 5pm).
 * Cancels any existing ones before re-scheduling to prevent duplicates.
 * Call this once during app startup after permissions are granted.
 */
export async function scheduleDailyMotivationalNotifications(): Promise<void> {
  if (Platform.OS === 'web') return;

  // Cancel ALL existing daily notifications first
  const stored = await getDailyNotifIds();
  for (const notif of DAILY_NOTIFICATIONS) {
    if (stored[notif.id]) {
      try {
        await Notifications.cancelScheduledNotificationAsync(stored[notif.id]);
      } catch {}
    }
  }

  // Track newly scheduled IDs
  const newIds: Record<string, string> = {};

  for (const notif of DAILY_NOTIFICATIONS) {
    try {
      const id = await Notifications.scheduleNotificationAsync({
        content: {
          title: notif.title,
          body: notif.body,
          sound: 'notification.mp3',
          priority: Notifications.AndroidNotificationPriority.HIGH,
          data: { type: 'daily_motivation', slot: notif.id },
          ...(Platform.OS === 'android' ? { channelId: 'motivation' } : {}),
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour: notif.hour,
          minute: notif.minute,
          channelId: 'motivation',
        } as any,
        identifier: `daily_${notif.id}`,
      });

      newIds[notif.id] = id;
      console.log(`📅 Scheduled daily notification "${notif.title}" at ${notif.hour}:${String(notif.minute).padStart(2, '0')} → ID: ${id}`);
    } catch (e) {
      console.error(`Failed to schedule daily notification "${notif.id}":`, e);
    }
  }

  // Save the NEW IDs (not the old stored ones)
  await AsyncStorage.setItem(DAILY_NOTIF_KEY, JSON.stringify(newIds));
}

// ─── 8. Cancel All Daily Motivational Notifications ──────────────────────────
/**
 * Cancels all 3 motivational daily notifications.
 * Useful if user opts out of daily reminders.
 */
export async function cancelDailyMotivationalNotifications(): Promise<void> {
  if (Platform.OS === 'web') return;

  const stored = await getDailyNotifIds();
  for (const id of Object.values(stored)) {
    try {
      await Notifications.cancelScheduledNotificationAsync(id as string);
    } catch {}
  }
  await AsyncStorage.removeItem(DAILY_NOTIF_KEY);
  console.log('🗑 Cancelled all daily motivational notifications');
}

// ─── 9. List All Scheduled Notifications (Debug) ─────────────────────────────
/**
 * Returns all currently scheduled notifications.
 * Useful for debugging to verify notifications are registered.
 */
export async function getAllScheduledNotifications() {
  return Notifications.getAllScheduledNotificationsAsync();
}

// ─── AsyncStorage Helpers ─────────────────────────────────────────────────────

async function getHabitNotifIds(): Promise<Record<string, string>> {
  try {
    const raw = await AsyncStorage.getItem(HABIT_NOTIF_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

async function saveHabitNotifId(habitId: string, notifId: string): Promise<void> {
  const stored = await getHabitNotifIds();
  stored[habitId] = notifId;
  await AsyncStorage.setItem(HABIT_NOTIF_KEY, JSON.stringify(stored));
}

async function getDailyNotifIds(): Promise<Record<string, string>> {
  try {
    const raw = await AsyncStorage.getItem(DAILY_NOTIF_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

// ─── 10. Full Startup Initialization ─────────────────────────────────────────
/**
 * THE MAIN FUNCTION — call this once in App.tsx useEffect.
 *
 * Order matters:
 * 1. Configure handler (must be before any scheduling)
 * 2. Create Android channels
 * 3. Request permissions
 * 4. Schedule daily motivational notifications
 */
// Module-level singleton — prevents duplicate scheduling on Metro fast refresh
// or any accidental double-call within the same JS runtime session.
let _initialized = false;

/**
 * Reset the initialization flag. Call this after wiping all data
 * (AsyncStorage.clear()) so notifications can be re-initialized.
 */
export function resetNotificationState(): void {
  _initialized = false;
}

export async function initializeNotifications(): Promise<boolean> {
  if (Platform.OS === 'web') return false;

  if (_initialized) {
    console.log('🔔 Notifications already initialized this session, skipping duplicate.');
    return true;
  }
  _initialized = true;

  // Step 1: Handler
  configureNotificationHandler();

  // Step 2: Channels (Android)
  await createNotificationChannels();

  // Step 3: Permissions
  const granted = await requestPermissions();
  if (!granted) {
    console.warn('⚠️ Notification permission denied. Notifications will not fire.');
    _initialized = false; // allow retry if user later grants permission
    return false;
  }

  // Step 4: Daily motivational notifications
  await scheduleDailyMotivationalNotifications();

  console.log('🔔 Notification system initialized successfully');
  return true;
}

// ─── 11. Re-schedule All Habit Notifications On Startup ──────────────────────
/**
 * Android cancels all scheduled alarms when the app is killed or device reboots.
 * Call this on every app startup with the full habits list to re-register reminders.
 *
 * @param habits - Array of Habit objects from the DB
 */
export async function rescheduleAllHabitNotifications(habits: any[]): Promise<void> {
  if (Platform.OS === 'web') return;

  const remindableHabits = habits.filter(
    h => h.active !== false && h.reminder_enabled === true
  );

  if (remindableHabits.length === 0) return;

  let rescheduled = 0;
  for (const habit of remindableHabits) {
    const hour = habit.reminder_hour ?? 8;
    const minute = habit.reminder_minute ?? 0;
    const icon = habit.icon ?? '🎯';
    try {
      await scheduleHabitNotification(habit.id, habit.name, icon, hour, minute);
      rescheduled++;
    } catch (e) {
      console.warn(`Failed to reschedule habit "${habit.name}":`, e);
    }
  }

  if (rescheduled > 0) {
    console.log(`🔄 Re-registered ${rescheduled} habit notification${rescheduled > 1 ? 's' : ''} on startup`);
  }
}

