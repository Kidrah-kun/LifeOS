// Health Connect Integration for LifeOS
// Uses react-native-health-connect (Android only)
// Falls back to manual entry on iOS/web

import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Dynamic import for Health Connect (Android only)
let HealthConnect: any = null;

if (Platform.OS === 'android') {
  try {
    HealthConnect = require('react-native-health-connect');
  } catch {
    console.log('Health Connect not available');
  }
}

export type HealthData = {
  // Activity
  steps?: number;
  distance_km?: number;
  active_calories?: number;
  total_calories?: number;
  active_minutes?: number;
  exercise_type?: string;
  exercise_duration_mins?: number;
  floors_climbed?: number;
  speed_avg_kmh?: number;
  // Vitals
  heart_rate_avg?: number;
  heart_rate_min?: number;
  heart_rate_max?: number;
  heart_rate_resting?: number;
  spo2?: number;
  blood_pressure_systolic?: number;
  blood_pressure_diastolic?: number;
  blood_glucose?: number;
  body_temperature?: number;
  respiratory_rate?: number;
  vo2_max?: number;
  // Sleep
  sleep_hours?: number;
  sleep_score?: number;
  sleep_start?: string;
  sleep_end?: string;
  sleep_deep_mins?: number;
  sleep_rem_mins?: number;
  sleep_light_mins?: number;
  sleep_awake_mins?: number;
  // Body
  weight_kg?: number;
  height_cm?: number;
  bmi?: number;
  body_fat_pct?: number;
  lean_body_mass_kg?: number;
  bone_mass_kg?: number;
  muscle_mass_kg?: number;
  waist_circumference_cm?: number;
  // Nutrition / Hydration
  water_ml?: number;
  calories_consumed?: number;
  protein_g?: number;
  carbs_g?: number;
  fat_g?: number;
  fiber_g?: number;
  sugar_g?: number;
  sodium_mg?: number;
  // Cycle / Menstrual (optional)
  menstrual_flow?: string;
  cervical_mucus?: string;
  basal_body_temp?: number;
};

export const PERMISSIONS = [
  { accessType: 'read', recordType: 'Steps' },
  { accessType: 'read', recordType: 'Distance' },
  { accessType: 'read', recordType: 'ActiveCaloriesBurned' },
  { accessType: 'read', recordType: 'TotalCaloriesBurned' },
  { accessType: 'read', recordType: 'ExerciseSession' },
  { accessType: 'read', recordType: 'FloorsClimbed' },
  { accessType: 'read', recordType: 'Speed' },
  { accessType: 'read', recordType: 'HeartRate' },
  { accessType: 'read', recordType: 'RestingHeartRate' },
  { accessType: 'read', recordType: 'OxygenSaturation' },
  { accessType: 'read', recordType: 'BloodPressure' },
  { accessType: 'read', recordType: 'BloodGlucose' },
  { accessType: 'read', recordType: 'BodyTemperature' },
  { accessType: 'read', recordType: 'RespiratoryRate' },
  { accessType: 'read', recordType: 'Vo2Max' },
  { accessType: 'read', recordType: 'SleepSession' },
  { accessType: 'read', recordType: 'Weight' },
  { accessType: 'read', recordType: 'Height' },
  { accessType: 'read', recordType: 'BodyFat' },
  { accessType: 'read', recordType: 'LeanBodyMass' },
  { accessType: 'read', recordType: 'BoneMass' },
  { accessType: 'read', recordType: 'BasalMetabolicRate' },
  { accessType: 'read', recordType: 'Hydration' },
  { accessType: 'read', recordType: 'Nutrition' },
  { accessType: 'read', recordType: 'MenstruationFlow' },
  { accessType: 'read', recordType: 'CervicalMucus' },
  { accessType: 'read', recordType: 'BasalBodyTemperature' },
  { accessType: 'read', recordType: 'ReadHealthDataHistory' },
];

/** Check if Health Connect is available on this device. */
export async function isHealthConnectAvailable(): Promise<boolean> {
  if (!HealthConnect || Platform.OS !== 'android') return false;
  try {
    const status = await HealthConnect.getSdkStatus();
    return status === HealthConnect.SdkAvailabilityStatus.SDK_AVAILABLE;
  } catch {
    return false;
  }
}

/** Initialize Health Connect client. */
export async function initHealthConnect(): Promise<boolean> {
  if (!HealthConnect) return false;
  try {
    return await HealthConnect.initialize();
  } catch (e) {
    console.error('Failed to initialize Health Connect:', e);
    return false;
  }
}

/** Request all read permissions from Health Connect. */
export async function requestHealthPermissions(): Promise<any[]> {
  if (!HealthConnect) return [];
  try {
    await HealthConnect.requestPermission(PERMISSIONS);
    return await getGrantedHealthPermissions();
  } catch (e) {
    console.error('Error requesting Health Connect permissions:', e);
    return [];
  }
}

/** Get all currently granted permissions. */
export async function getGrantedHealthPermissions(): Promise<any[]> {
  if (!HealthConnect) return [];
  try {
    return await HealthConnect.getGrantedPermissions() || [];
  } catch {
    return [];
  }
}

export async function checkHealthPermissions(): Promise<boolean> {
  const granted = await getGrantedHealthPermissions();
  // Return true if ANY permissions are granted. 
  // We do not enforce granting all 27 because some devices do not support all metrics.
  return granted.length > 0;
}

/** Open the Health Connect app/settings for the user. */
export async function openHealthConnectSettings(): Promise<void> {
  if (!HealthConnect) return;
  try { await HealthConnect.openHealthConnectSettings(); } catch {}
}

/** Build a time range filter for a given date (full day 00:00 → 23:59:59). */
function dayFilter(dateStr: string) {
  return {
    operator: 'between' as const,
    startTime: new Date(`${dateStr}T00:00:00`).toISOString(),
    endTime: new Date(`${dateStr}T23:59:59.999`).toISOString(),
  };
}

/** Sleep filter — extends back 12 h into prev day to capture overnight sessions. */
function sleepFilter(dateStr: string) {
  const prev = new Date(`${dateStr}T00:00:00`);
  prev.setHours(prev.getHours() - 12);
  return {
    operator: 'between' as const,
    startTime: prev.toISOString(),
    endTime: new Date(`${dateStr}T23:59:59.999`).toISOString(),
  };
}

/** Month filter — extends back 30 days to capture recent body/vital metrics that aren't logged daily. */
function monthFilter(dateStr: string) {
  const end = new Date(`${dateStr}T23:59:59.999`);
  const start = new Date(end.getTime() - 30 * 24 * 60 * 60 * 1000);
  return {
    operator: 'between' as const,
    startTime: start.toISOString(),
    endTime: end.toISOString(),
  };
}

function fmtTime(date: Date): string {
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function round1(n: number): number { return Math.round(n * 10) / 10; }
function round0(n: number): number { return Math.round(n); }

/** Read ALL health data for a specific date from Health Connect. */
export async function readDayHealthData(dateStr: string): Promise<any> {
  if (!HealthConnect) return {};

  const tf = dayFilter(dateStr);
  const stf = sleepFilter(dateStr);
  const mtf = monthFilter(dateStr);
  const data: any = {};

  const errors: string[] = [];
  let hasSecurityError = false;

  const safeAgg = async (recordType: string): Promise<any | null> => {
    try { 
      return await HealthConnect.aggregateRecord({ recordType, timeRangeFilter: tf }); 
    } catch (e: any) { 
      const msg = e.message || String(e);
      if (msg.includes('SecurityException') || msg.toLowerCase().includes('permission')) {
        errors.push(`agg_${recordType}: ${msg}`);
        hasSecurityError = true;
      } else {
        console.warn(`HealthConnect safeAgg warn for ${recordType}:`, msg);
      }
      return null; 
    }
  };

  const readLatest = async (type: string): Promise<any | null> => {
    try {
      const res = await HealthConnect.readRecords(type, { timeRangeFilter: mtf });
      if (!res?.records || res.records.length === 0) return null;
      return res.records[res.records.length - 1];
    } catch (e: any) { 
      const msg = e.message || String(e);
      if (msg.includes('SecurityException') || msg.toLowerCase().includes('permission')) {
        errors.push(`read_${type}: ${msg}`);
        hasSecurityError = true;
      } else {
        console.warn(`HealthConnect readLatest warn for ${type}:`, msg);
      }
      return null; 
    }
  };

  const readToday = async (type: string): Promise<any[]> => {
    try {
      const res = await HealthConnect.readRecords(type, { timeRangeFilter: tf });
      return res?.records || [];
    } catch (e: any) { 
      const msg = e.message || String(e);
      if (msg.includes('SecurityException') || msg.toLowerCase().includes('permission')) {
        errors.push(`today_${type}: ${msg}`);
        hasSecurityError = true;
      } else {
        console.warn(`HealthConnect readToday warn for ${type}:`, msg);
      }
      return []; 
    }
  };

  // ── ACTIVITY ──────────────────────────────────────────────────────────
  const stepsAgg = await safeAgg('Steps');
  if (stepsAgg?.COUNT_TOTAL != null) data.steps = round0(stepsAgg.COUNT_TOTAL);

  const distAgg = await safeAgg('Distance');
  if (distAgg?.DISTANCE != null) data.distance_km = round1(distAgg.DISTANCE.inKilometers);

  const calAgg = await safeAgg('ActiveCaloriesBurned');
  if (calAgg?.ACTIVE_CALORIES_TOTAL != null) data.active_calories = round0(calAgg.ACTIVE_CALORIES_TOTAL.inKilocalories);

  const totalCalAgg = await safeAgg('TotalCaloriesBurned');
  if (totalCalAgg?.ENERGY_TOTAL != null) {
    data.total_calories = round0(totalCalAgg.ENERGY_TOTAL.inKilocalories);
  } else {
    // Retrieve Basal Metabolic Rate (BMR) and calculate total_calories dynamically (BMR + Active Calories) as fallback
    let bmrKcal = 1600; // Sensible default BMR
    const bmrRecord = await readLatest('BasalMetabolicRate');
    if (bmrRecord?.basalMetabolicRate?.inKilocaloriesPerDay) {
      bmrKcal = round0(bmrRecord.basalMetabolicRate.inKilocaloriesPerDay);
    } else if (data.weight_kg) {
      bmrKcal = round0(data.weight_kg * 22);
    }
    data.total_calories = bmrKcal + (data.active_calories ?? 0);
  }

  const exercise = await readToday('ExerciseSession');
  if (exercise.length) {
    let totalMs = 0;
    exercise.forEach((r: any) => {
      totalMs += new Date(r.endTime).getTime() - new Date(r.startTime).getTime();
    });
    data.active_minutes = round0(totalMs / 60000);
    data.exercise_duration_mins = data.active_minutes;
    const lastEx = exercise[exercise.length - 1];
    if (lastEx?.exerciseType != null) data.exercise_type = String(lastEx.exerciseType);
  }

  const floors = await readToday('FloorsClimbed');
  if (floors.length) {
    data.floors_climbed = round0(floors.reduce((s: number, r: any) => s + (r.floors || 0), 0));
  }

  const speedAgg = await safeAgg('Speed');
  if (speedAgg?.SPEED_AVG != null) {
    data.speed_avg_kmh = round1(speedAgg.SPEED_AVG.inKilometersPerHour);
  }

  // ── VITALS ────────────────────────────────────────────────────────────
  const hrAgg = await safeAgg('HeartRate');
  if (hrAgg?.BPM_AVG != null) {
    data.heart_rate_avg = round0(hrAgg.BPM_AVG);
    if (hrAgg.BPM_MIN != null) data.heart_rate_min = round0(hrAgg.BPM_MIN);
    if (hrAgg.BPM_MAX != null) data.heart_rate_max = round0(hrAgg.BPM_MAX);
  }

  const rhr = await readLatest('RestingHeartRate');
  if (rhr) data.heart_rate_resting = rhr.beatsPerMinute;

  const spo2 = await readLatest('OxygenSaturation');
  if (spo2) data.spo2 = round1(spo2.percentage);

  const bp = await readLatest('BloodPressure');
  if (bp) {
    data.blood_pressure_systolic = round0(bp.systolic?.inMillimetersOfMercury || 0);
    data.blood_pressure_diastolic = round0(bp.diastolic?.inMillimetersOfMercury || 0);
  }

  const glucose = await readLatest('BloodGlucose');
  if (glucose) {
    data.blood_glucose = round1(glucose.level?.inMilligramsPerDeciliter || glucose.level?.inMillimolesPerLiter * 18 || 0);
  }

  const temp = await readLatest('BodyTemperature');
  if (temp) {
    data.body_temperature = round1(temp.temperature?.inCelsius || 0);
  }

  const resp = await readLatest('RespiratoryRate');
  if (resp) {
    data.respiratory_rate = round1(resp.rate || 0);
  }

  const vo2 = await readLatest('Vo2Max');
  if (vo2) {
    data.vo2_max = round1(vo2.vo2MillilitersPerMinuteKilogram || 0);
  }

  // ── SLEEP ─────────────────────────────────────────────────────────────
  // Fetch latest sleep session in the last 30 days
  const sleep = await readLatest('SleepSession');
  if (sleep) {
    const startTime = new Date(sleep.startTime);
    const endTime = new Date(sleep.endTime);
    const totalMs = endTime.getTime() - startTime.getTime();
    data.sleep_hours = round1(totalMs / 3600000);
    data.sleep_start = fmtTime(startTime);
    data.sleep_end = fmtTime(endTime);
    data.sleep_score = round0(Math.min((Math.min(data.sleep_hours, 10) / 8) * 100, 100));

    if (sleep.stages?.length) {
      let deep = 0, rem = 0, light = 0, awake = 0;
      sleep.stages.forEach((stage: any) => {
        const mins = (new Date(stage.endTime).getTime() - new Date(stage.startTime).getTime()) / 60000;
        const s = stage.stage;
        if (s === 4) deep += mins;
        else if (s === 5) rem += mins;
        else if (s === 3 || s === 2) light += mins;
        else if (s === 1 || s === 6) awake += mins;
      });
      if (deep > 0) data.sleep_deep_mins = round0(deep);
      if (rem > 0) data.sleep_rem_mins = round0(rem);
      if (light > 0) data.sleep_light_mins = round0(light);
      if (awake > 0) data.sleep_awake_mins = round0(awake);
    }
  }

  // ── BODY ──────────────────────────────────────────────────────────────
  const weight = await readLatest('Weight');
  if (weight) {
    const w = round1(weight.weight?.inKilograms || 0);
    if (w > 0) data.weight_kg = w;
  }

  const height = await readLatest('Height');
  if (height) {
    const h = round1((height.height?.inMeters || 0) * 100);
    if (h > 0) {
      data.height_cm = h;
      if (data.weight_kg) {
        const hM = h / 100;
        data.bmi = round1(data.weight_kg / (hM * hM));
      }
    }
  }

  const bodyFat = await readLatest('BodyFat');
  if (bodyFat) {
    data.body_fat_pct = round1(bodyFat.percentage || 0);
  }

  const lean = await readLatest('LeanBodyMass');
  if (lean) {
    data.lean_body_mass_kg = round1(lean.mass?.inKilograms || 0);
  }

  const bone = await readLatest('BoneMass');
  if (bone) {
    data.bone_mass_kg = round1(bone.mass?.inKilograms || 0);
  }

  // ── NUTRITION / HYDRATION ─────────────────────────────────────────────
  const hydration = await readToday('Hydration');
  if (hydration.length) {
    data.water_ml = round0(hydration.reduce((s: number, r: any) => s + (r.volume?.inMilliliters || 0), 0));
  }

  const nutrition = await readToday('Nutrition');
  if (nutrition.length) {
    let cal = 0, pro = 0, carb = 0, fat = 0, fib = 0, sug = 0, sod = 0;
    nutrition.forEach((r: any) => {
      cal += r.energy?.inKilocalories || 0;
      pro += r.protein?.inGrams || 0;
      carb += r.totalCarbohydrate?.inGrams || 0;
      fat += r.totalFat?.inGrams || 0;
      fib += r.dietaryFiber?.inGrams || 0;
      sug += r.sugar?.inGrams || 0;
      sod += r.sodium?.inMilligrams || 0;
    });
    if (cal > 0) data.calories_consumed = round0(cal);
    if (pro > 0) data.protein_g = round1(pro);
    if (carb > 0) data.carbs_g = round1(carb);
    if (fat > 0) data.fat_g = round1(fat);
    if (fib > 0) data.fiber_g = round1(fib);
    if (sug > 0) data.sugar_g = round1(sug);
    if (sod > 0) data.sodium_mg = round0(sod);
  }

  // ── MENSTRUAL / CYCLE ─────────────────────────────────────────────────
  const mf = await readLatest('MenstruationFlow');
  if (mf) {
    const flowMap: Record<number, string> = { 1: 'spotting', 2: 'light', 3: 'medium', 4: 'heavy' };
    data.menstrual_flow = flowMap[mf.flow] || String(mf.flow);
  }

  const bbt = await readLatest('BasalBodyTemperature');
  if (bbt) {
    data.basal_body_temp = round1(bbt.temperature?.inCelsius || 0);
  }

  return { ...data, _errors: errors, _hasSecurityError: hasSecurityError };
}

/** Scan the last 180 days of Health Connect records on first run (or 3 days on fast run) and sync all days that have data. */
export async function syncHistoricalHealthData(
  currentDateStr: string,
  forceFullSync: boolean = false
): Promise<{ syncedLogs: any[]; errors: string[]; hasSecurityError: boolean }> {
  if (!HealthConnect) return { syncedLogs: [], errors: [], hasSecurityError: false };

  // Check if we have completed a full sync before
  const hasDoneFullSync = await AsyncStorage.getItem('lifeos_hc_full_sync_done');
  const isFullSync = forceFullSync || !hasDoneFullSync;

  const errors: string[] = [];
  let hasSecurityError = false;
  const datesSet = new Set<string>();

  // Add the current day so it always gets synced
  datesSet.add(currentDateStr);

  // Time range: 180 days for full sync, 3 days for fast sync
  const scanDays = isFullSync ? 180 : 3;
  const now = new Date();
  const start = new Date(now.getTime() - scanDays * 24 * 60 * 60 * 1000);
  const histFilter = {
    operator: 'between' as const,
    startTime: start.toISOString(),
    endTime: now.toISOString(),
  };

  const scanTypes = [
    'Steps',
    'Distance',
    'SleepSession',
    'Weight',
    'BloodGlucose',
    'OxygenSaturation',
    'TotalCaloriesBurned',
    'ActiveCaloriesBurned',
    'HeartRate',
    'BasalMetabolicRate',
  ];

  for (const type of scanTypes) {
    try {
      const res = await HealthConnect.readRecords(type, { timeRangeFilter: histFilter });
      if (res?.records) {
        for (const r of res.records) {
          const t = r.startTime || r.time || r.endTime;
          if (t) {
            const d = new Date(t);
            const y = d.getFullYear();
            const m = String(d.getMonth() + 1).padStart(2, '0');
            const day = String(d.getDate()).padStart(2, '0');
            datesSet.add(`${y}-${m}-${day}`);
          }
        }
      }
    } catch (e: any) {
      const msg = e.message || String(e);
      if (msg.includes('SecurityException') || msg.toLowerCase().includes('permission')) {
        errors.push(`scan_${type}: ${msg}`);
        hasSecurityError = true;
      } else {
        console.warn(`HealthConnect scan warn for ${type}:`, msg);
      }
    }
  }

  const uniqueDates = Array.from(datesSet).sort().reverse();
  const syncedLogs: any[] = [];

  // Query details for each found date (max 50)
  const datesToSync = uniqueDates.slice(0, 50);

  for (const date of datesToSync) {
    try {
      const dayData = await readDayHealthData(date);
      if (dayData._hasSecurityError) {
        hasSecurityError = true;
      }
      if (dayData._errors && dayData._errors.length) {
        errors.push(...dayData._errors);
      }
      const { _errors: _, _hasSecurityError: __, ...cleanData } = dayData;
      syncedLogs.push({ date, data: cleanData });
    } catch (e: any) {
      errors.push(`read_day_${date}: ${e.message || String(e)}`);
    }
  }

  if (isFullSync && !hasSecurityError) {
    try {
      await AsyncStorage.setItem('lifeos_hc_full_sync_done', 'true');
    } catch (err) {
      console.warn('Failed to save full sync flag:', err);
    }
  }

  return { syncedLogs, errors, hasSecurityError };
}

/** Get the weekly total calories (last 7 days sum). */
export async function getWeeklyTotalCalories(dateStr: string): Promise<number> {
  if (!HealthConnect) return 0;
  try {
    const d = new Date(`${dateStr}T23:59:59.999`);
    const dStart = new Date(d.getTime() - 6 * 24 * 3600 * 1000); // 7 days window including today
    dStart.setHours(0, 0, 0, 0);

    const filter = {
      operator: 'between' as const,
      startTime: dStart.toISOString(),
      endTime: d.toISOString(),
    };
    
    const agg = await HealthConnect.aggregateRecord({ recordType: 'TotalCaloriesBurned', timeRangeFilter: filter });
    return agg?.ENERGY_TOTAL?.inKilocalories ? Math.round(agg.ENERGY_TOTAL.inKilocalories) : 0;
  } catch (e) {
    return 0;
  }
}
