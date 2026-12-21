import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, TextInput, Platform, Alert, ActivityIndicator } from 'react-native';
import Animated, { FadeInUp, FadeIn } from 'react-native-reanimated';
import { Activity, Heart, Moon, Scale, Plus, ChevronLeft, ChevronRight, Watch, ArrowLeft, RefreshCw } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { base44 } from '../api/base44Client';
import { COLORS, SPACING } from '../theme';
import BottomSheet from '../components/lifeos/BottomSheet';
import { checkHealthPermissions, initHealthConnect, isHealthConnectAvailable, openHealthConnectSettings, readDayHealthData, requestHealthPermissions, getGrantedHealthPermissions, PERMISSIONS, syncHistoricalHealthData, getWeeklyTotalCalories } from '../api/healthConnect';
import { showToast } from '../components/lifeos/Toast';

const SECTIONS: any = {
  activity: {
    label: "Activity", icon: Activity, color: COLORS.accent,
    fields: [
      { key: "steps", label: "Steps", unit: "steps", icon: "👟", goal: 10000 },
      { key: "distance_km", label: "Distance", unit: "km", icon: "📍", goal: 8 },
      { key: "active_calories", label: "Active Cal", unit: "kcal", icon: "🔥", goal: 500 },
      { key: "total_calories", label: "Total Cal", unit: "kcal", icon: "🔥" },
      { key: "weekly_total_calories", label: "Weekly Total Cal", unit: "kcal", icon: "📊" },
      { key: "active_minutes", label: "Active Time", unit: "min", icon: "⚡", goal: 30 },
      { key: "exercise_type", label: "Exercise", unit: "", icon: "🏃", text: true },
      { key: "exercise_duration_mins", label: "Exercise Dur", unit: "min", icon: "⏱", goal: 45 },
      { key: "floors_climbed", label: "Floors", unit: "", icon: "🧗" },
      { key: "speed_avg_kmh", label: "Avg Speed", unit: "km/h", icon: "💨" },
    ]
  },
  vitals: {
    label: "Vitals", icon: Heart, color: COLORS.accent,
    fields: [
      { key: "heart_rate_avg", label: "HR Avg", unit: "bpm", icon: "❤️", goal: 70 },
      { key: "heart_rate_min", label: "HR Min", unit: "bpm", icon: "❤️" },
      { key: "heart_rate_max", label: "HR Max", unit: "bpm", icon: "❤️" },
      { key: "heart_rate_resting", label: "Resting HR", unit: "bpm", icon: "🫀", goal: 60 },
      { key: "spo2", label: "SpO₂", unit: "%", icon: "🩸", goal: 98 },
      { key: "blood_pressure_systolic", label: "BP Systolic", unit: "mmHg", icon: "🫁" },
      { key: "blood_pressure_diastolic", label: "BP Diastolic", unit: "mmHg", icon: "💉" },
      { key: "blood_glucose", label: "Blood Glucose", unit: "mg/dL", icon: "🩸" },
      { key: "body_temperature", label: "Body Temp", unit: "°C", icon: "🌡️" },
      { key: "respiratory_rate", label: "Resp Rate", unit: "bpm", icon: "🫁" },
      { key: "vo2_max", label: "VO₂ Max", unit: "ml/kg/min", icon: "🏃‍♂️" },
    ]
  },
  sleep: {
    label: "Sleep", icon: Moon, color: COLORS.accent,
    fields: [
      { key: "sleep_hours", label: "Total Sleep", unit: "h", icon: "😴", goal: 8 },
      { key: "sleep_score", label: "Sleep Score", unit: "/100", icon: "⭐", goal: 85 },
      { key: "sleep_start", label: "Bedtime", unit: "", icon: "🌙", text: true },
      { key: "sleep_end", label: "Wake Up", unit: "", icon: "☀️", text: true },
      { key: "sleep_deep_mins", label: "Deep Sleep", unit: "min", icon: "💤" },
      { key: "sleep_rem_mins", label: "REM Sleep", unit: "min", icon: "🧠" },
      { key: "sleep_light_mins", label: "Light Sleep", unit: "min", icon: "🌤️" },
      { key: "sleep_awake_mins", label: "Awake Time", unit: "min", icon: "👀" },
    ]
  },
  body: {
    label: "Body", icon: Scale, color: COLORS.accent,
    fields: [
      { key: "weight_kg", label: "Weight", unit: "kg", icon: "⚖️" },
      { key: "height_cm", label: "Height", unit: "cm", icon: "📏" },
      { key: "bmi", label: "BMI", unit: "", icon: "📊" },
      { key: "body_fat_pct", label: "Body Fat", unit: "%", icon: "🥓" },
      { key: "lean_body_mass_kg", label: "Lean Mass", unit: "kg", icon: "💪" },
      { key: "bone_mass_kg", label: "Bone Mass", unit: "kg", icon: "🦴" },
      { key: "waist_circumference_cm", label: "Waist", unit: "cm", icon: "👖" },
    ]
  },
  nutrition: {
    label: "Nutrition", icon: Activity, color: COLORS.accent,
    fields: [
      { key: "water_ml", label: "Water", unit: "ml", icon: "💧", goal: 2500 },
      { key: "calories_consumed", label: "Calories In", unit: "kcal", icon: "🥗" },
      { key: "protein_g", label: "Protein", unit: "g", icon: "🥩" },
      { key: "carbs_g", label: "Carbs", unit: "g", icon: "🍞" },
      { key: "fat_g", label: "Fat", unit: "g", icon: "🥑" },
      { key: "fiber_g", label: "Fiber", unit: "g", icon: "🥦" },
      { key: "sugar_g", label: "Sugar", unit: "g", icon: "🍬" },
      { key: "sodium_mg", label: "Sodium", unit: "mg", icon: "🧂" },
    ]
  },
  cycle: {
    label: "Cycle", icon: Heart, color: COLORS.accent,
    fields: [
      { key: "menstrual_flow", label: "Menstrual Flow", unit: "", icon: "🩸", text: true },
      { key: "cervical_mucus", label: "Cervical Mucus", unit: "", icon: "💧", text: true },
      { key: "basal_body_temp", label: "Basal Body Temp", unit: "°C", icon: "🌡️" },
    ]
  }
};

const SECTION_KEYS = Object.keys(SECTIONS);

const ADDITIVE_FIELDS = new Set([
  "steps",
  "distance_km",
  "active_calories",
  "total_calories",
  "active_minutes",
  "floors_climbed",
  "water_ml",
  "calories_consumed",
  "protein_g",
  "carbs_g",
  "fat_g",
  "fiber_g",
  "sugar_g",
  "sodium_mg"
]);

function getFieldTotal(key: string, manualVal: number | null | undefined, syncedVal: number | null | undefined) {
  if (manualVal == null && syncedVal == null) return undefined;
  if (ADDITIVE_FIELDS.has(key)) {
    return (manualVal ?? 0) + (syncedVal ?? 0);
  }
  return manualVal ?? syncedVal;
}

export default function Health() {
  const navigation = useNavigation<any>();
  const [logs, setLogs] = useState<any[]>([]);
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [logSheet, setLogSheet] = useState(false);
  const [activeSection, setActiveSection] = useState("activity");
  const [formValues, setFormValues] = useState<any>({});
  const [hcAvailable, setHcAvailable] = useState(false);
  const [hcConnected, setHcConnected] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(null);
  const [weeklyKcal, setWeeklyKcal] = useState<number | null>(null);

  // Check Health Connect availability on mount + auto-sync if available
  useEffect(() => {
    (async () => {
      const available = await isHealthConnectAvailable();
      setHcAvailable(available);
      if (available) {
        const inited = await initHealthConnect();
        setHcConnected(inited);
        if (inited) {
          try {
            // Check if permissions are already granted (don't prompt on mount)
            const alreadyGranted = await checkHealthPermissions();
            if (alreadyGranted) {
              const healthData = await readDayHealthData(date);
              const nonEmpty = Object.entries(healthData).filter(([_, v]) => v != null && v !== 0);
              if (nonEmpty.length > 0) {
                const todayLog = logs.find((l: any) => l.date === date);
                const autoData: any = {
                  date,
                  source: 'health_connect',
                  ...(todayLog || {})
                };

                Object.keys(healthData).forEach(k => {
                  const syncedVal = healthData[k];
                  autoData[`${k}_synced`] = syncedVal;
                  const manualVal = todayLog ? todayLog[`${k}_manual`] : undefined;
                  autoData[k] = getFieldTotal(k, manualVal, syncedVal);
                });

                if (todayLog) {
                  await base44.entities.HealthLog.update(todayLog.id, autoData);
                } else {
                  await base44.entities.HealthLog.create(autoData);
                }

                const l = await base44.entities.HealthLog.list("-date", 90);
                setLogs(l);
                setLastSyncTime(new Date().toLocaleTimeString());
              }
            }
            // If not granted yet, user will tap Sync to trigger the dialog
          } catch { }
        }
      }
    })();
  }, []);

  const handleSyncHealthConnect = async () => {
    if (!hcAvailable) {
      Alert.alert(
        'Health Connect Not Available',
        Platform.OS === 'android'
          ? 'Please install Health Connect from the Play Store. On Android 14+, it is built into Settings.'
          : 'Health Connect is only available on Android devices.',
        [{ text: 'OK' }]
      );
      return;
    }
    setSyncing(true);
    try {
      if (!hcConnected) {
        const inited = await initHealthConnect();
        if (!inited) {
          Alert.alert('Error', 'Failed to initialize Health Connect.');
          setSyncing(false);
          return;
        }
        setHcConnected(true);
      }
      // Check existing permissions first
      let hasAllPermissions = await checkHealthPermissions();
      if (!hasAllPermissions) {
        // Not ALL granted yet — show the dialog to prompt for the missing ones (like Sleep, HR, etc.)
        await requestHealthPermissions();
      }

      // We proceed as long as *some* permissions are granted, or if they just granted them.
      // Health Connect's readDayHealthData will just skip what it doesn't have access to.
      const granted = await getGrantedHealthPermissions();
      if (!granted || granted.length === 0) {
        Alert.alert(
          'Permissions Required',
          'Please grant health data permissions in Health Connect settings.',
          [
            { text: 'Open Settings', onPress: openHealthConnectSettings },
            { text: 'Cancel', style: 'cancel' },
          ]
        );
        setSyncing(false);
        return;
      }

      // If at least some permissions are granted, proceed immediately.
      let result = await syncHistoricalHealthData(date, logs.length <= 2);

      if (result.hasSecurityError) {
        // Automatically request the missing permissions
        await requestHealthPermissions();
        // Retry reading the data after permission request
        result = await syncHistoricalHealthData(date, logs.length <= 2);
      }

      let importCount = 0;
      const updatedLogs = [...logs];

      for (const item of result.syncedLogs) {
        const existing = updatedLogs.find(l => l.date === item.date);
        const logPayload: any = {
          date: item.date,
          source: 'health_connect',
          ...(existing || {})
        };

        Object.keys(item.data).forEach(k => {
          const syncedVal = item.data[k];
          logPayload[`${k}_synced`] = syncedVal;
          const manualVal = existing ? existing[`${k}_manual`] : undefined;
          logPayload[k] = getFieldTotal(k, manualVal, syncedVal);
        });

        const nonEmpty = Object.entries(item.data).filter(([_, v]) => v != null && v !== 0);
        if (nonEmpty.length > 0) {
          importCount++;
          if (existing) {
            const updated = await base44.entities.HealthLog.update(existing.id, logPayload);
            const idx = updatedLogs.findIndex(l => l.id === existing.id);
            updatedLogs[idx] = updated;
          } else {
            const created = await base44.entities.HealthLog.create(logPayload);
            updatedLogs.push(created);
          }
        }
      }

      if (importCount === 0) {
        Alert.alert('No Data', 'No health data found in Health Connect for the last 180 days.');
        setSyncing(false);
        return;
      }

      // Re-list logs from local database to ensure they are sorted correctly and all dates show up
      const freshLogs = await base44.entities.HealthLog.list("-date", 90);
      setLogs(freshLogs);
      setLastSyncTime(new Date().toLocaleTimeString());

      const targetLog = result.syncedLogs.find(l => l.date === date)?.data || {};
      const nonEmptyTarget = Object.entries(targetLog).filter(([_, v]) => v != null && v !== 0);
      const debugKeys = nonEmptyTarget
        .map(([k, v]) => `${k}: ${JSON.stringify(v)}`)
        .join('\n');

      const datesList = result.syncedLogs.map(l => l.date).join(', ');
      if (result.errors && result.errors.length > 0) {
        console.warn('Health Connect Sync warnings:', result.errors);
      }

      showToast({ message: `Synced data for ${importCount} days`, type: 'success', title: 'Sync Complete' });

      Alert.alert(
        'Synced ✓',
        `Imported health data from Health Connect for ${importCount} days.\n\nDates Synced:\n${datesList}\n\nToday's Metrics Found:\n${debugKeys || 'None'}`
      );
    } catch (e: any) {
      Alert.alert('Sync Error', e?.message || 'Failed to sync with Health Connect.');
      setSyncing(false);
    } finally {
      setSyncing(false);
    }
  };

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    const l = await base44.entities.HealthLog.list("-date", 90);
    setLogs(l);
  };

  useEffect(() => {
    if (hcAvailable) {
      getWeeklyTotalCalories(date).then(wkcal => {
        setWeeklyKcal(wkcal > 0 ? wkcal : null);
      });
    }
  }, [date, hcAvailable, logs]);

  const todayLog = logs.find(l => l.date === date);

  const getDisplayValue = (fieldKey: string) => {
    if (fieldKey === 'weekly_total_calories') {
      return { value: weeklyKcal, isCarryover: false, logDate: date };
    }
    const isBodyField = ["weight_kg", "height_cm", "body_fat_pct"].includes(fieldKey);
    const todayVal = todayLog?.[fieldKey];
    if (todayVal != null && todayVal !== "") {
      return { value: todayVal, isCarryover: false, logDate: date };
    }
    if (isBodyField && logs.length > 0) {
      const pastLogs = logs
        .filter((l: any) => l.date <= date && l[fieldKey] != null && l[fieldKey] !== "")
        .sort((a: any, b: any) => b.date.localeCompare(a.date));
      if (pastLogs.length > 0) {
        return { value: pastLogs[0][fieldKey], isCarryover: true, logDate: pastLogs[0].date };
      }
    }
    return { value: null, isCarryover: false, logDate: date };
  };

  const hasSectionData = () => {
    return sectionFields.some((f: any) => {
      const display = getDisplayValue(f.key);
      return display.value != null && display.value !== "";
    });
  };

  const openLogSheet = () => {
    const all = SECTION_KEYS.flatMap(s => SECTIONS[s].fields);
    const vals: any = {};
    all.forEach(f => { vals[f.key] = todayLog?.[`${f.key}_manual`] ?? todayLog?.[f.key] ?? ""; });
    setFormValues(vals);
    setLogSheet(true);
  };

  const saveLog = async () => {
    try {
      const existingData = todayLog || {};
      const data: any = {
        ...existingData,
        date,
        source: "manual"
      };

      Object.keys(formValues).forEach(k => {
        const val = formValues[k];
        if (val !== "" && val !== null && val !== undefined) {
          const field = SECTION_KEYS.flatMap(s => SECTIONS[s].fields).find(f => f.key === k);
          const numVal = field?.text ? val : Number(val);
          data[`${k}_manual`] = numVal;
          const syncedVal = existingData[`${k}_synced`];
          data[k] = getFieldTotal(k, numVal, syncedVal);
        } else {
          data[`${k}_manual`] = undefined;
          const syncedVal = existingData[`${k}_synced`];
          data[k] = getFieldTotal(k, undefined, syncedVal);
        }
      });

      if (todayLog) {
        await base44.entities.HealthLog.update(todayLog.id, data);
      } else {
        await base44.entities.HealthLog.create(data);
      }
      // Reload from storage so UI reflects saved data
      await loadData();
      setLogSheet(false);
      showToast({ message: 'Health log saved!', type: 'success' });
    } catch (e: any) {
      Alert.alert('Save Failed', e?.message || 'Could not save health log. Please try again.');
    }
  };

  const navigateDate = (dir: number) => {
    const d = new Date(date); d.setDate(d.getDate() + dir);
    if (d <= new Date()) setDate(d.toISOString().split("T")[0]);
  };

  const isToday = date === new Date().toISOString().split("T")[0];
  const fmtDate = new Date(date + "T12:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });

  const curSection = SECTIONS[activeSection];
  const sectionFields = curSection.fields;
  const hasTodayData = hasSectionData();

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>

        {/* Header */}
        <Animated.View entering={FadeInUp} style={styles.header}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Pressable onPress={() => navigation.goBack()} style={styles.backBtn}>
              <ArrowLeft size={18} color="#FFF" />
            </Pressable>
            <View>
              <Text style={styles.headerTitle}>Health</Text>
              <Text style={styles.headerSub}>Health Connect · Auto Sync</Text>
            </View>
          </View>
          <Pressable onPress={openLogSheet} style={styles.addBtn}>
            <Plus size={20} color="#FFF" />
          </Pressable>
        </Animated.View>

        {/* Sync Banner */}
        <Animated.View entering={FadeInUp.delay(50)} style={[styles.syncBanner, { overflow: 'hidden' }]}>
          <View style={styles.syncRow}>
            <View style={styles.syncIconBox}>
              <Watch size={20} color="#4ade80" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.syncTitle}>
                {hcAvailable ? 'Health Connect' : 'Manual Entry'}
              </Text>
              <Text style={styles.syncSub}>
                {hcAvailable
                  ? (lastSyncTime ? `Last sync: ${lastSyncTime}` : 'Tap Sync to import biometrics')
                  : Platform.OS === 'android' ? 'Install Health Connect to auto-sync' : 'Android only · log data manually'
                }
              </Text>
            </View>
            <Pressable
              onPress={handleSyncHealthConnect}
              disabled={syncing}
              style={[styles.syncBtn, syncing && { opacity: 0.5 }]}
            >
              {syncing ? (
                <ActivityIndicator size="small" color="#FFF" />
              ) : (
                <>
                  <RefreshCw size={14} color="#FFF" />
                  <Text style={styles.syncBtnText}>Sync</Text>
                </>
              )}
            </Pressable>
          </View>
        </Animated.View>

        {/* Date Nav */}
        <Animated.View entering={FadeInUp.delay(100)} style={styles.dateNav}>
          <Pressable onPress={() => navigateDate(-1)} style={styles.dateBtn}>
            <ChevronLeft size={16} color="#FFF" />
          </Pressable>
          <View style={{ alignItems: 'center' }}>
            <Text style={styles.dateText}>{fmtDate}</Text>
            {isToday && <Text style={styles.todayText}>Today</Text>}
          </View>
          <Pressable onPress={() => navigateDate(1)} disabled={isToday} style={[styles.dateBtn, { opacity: isToday ? 0.3 : 1 }]}>
            <ChevronRight size={16} color="#FFF" />
          </Pressable>
        </Animated.View>

        {/* Tabs */}
        <Animated.View entering={FadeInUp.delay(150)}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabsScroll}>
            {SECTION_KEYS.map(key => {
              const sec = SECTIONS[key];
              const active = activeSection === key;
              const Icon = sec.icon;
              return (
                <Pressable
                  key={key}
                  onPress={() => setActiveSection(key)}
                  style={[styles.tabBtn, active ? { backgroundColor: `${sec.color}20`, borderColor: sec.color } : {}]}
                >
                  <Icon size={14} color={active ? sec.color : 'rgba(255,255,255,0.4)'} />
                  <Text style={[styles.tabText, { color: active ? sec.color : 'rgba(255,255,255,0.4)' }]}>{sec.label}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </Animated.View>

        {/* Metrics Grid */}
        <Animated.View entering={FadeIn} key={activeSection} style={styles.metricsContainer}>
          {!hasTodayData ? (
            <View style={styles.emptyState}>
              <curSection.icon size={40} color={curSection.color} style={{ marginBottom: 12 }} />
              <Text style={styles.emptyTitle}>No {curSection.label} Data</Text>
              <Text style={styles.emptySub}>Log manually or sync from smartwatch</Text>
              <Pressable onPress={openLogSheet} style={[styles.emptyBtn, { backgroundColor: `${curSection.color}15`, borderColor: `${curSection.color}30` }]}>
                <Text style={[styles.emptyBtnText, { color: curSection.color }]}>Log Now</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.metricsGrid}>
              {sectionFields.map((field: any) => {
                const display = getDisplayValue(field.key);
                if (display.value == null || display.value === "") return null;

                const syncedVal = todayLog?.[`${field.key}_synced`];
                const manualVal = todayLog?.[`${field.key}_manual`];
                const hasBoth = syncedVal != null && syncedVal !== 0 && manualVal != null && manualVal !== 0;

                return (
                  <View key={field.key} style={styles.metricTile}>
                    <Text style={styles.metricIcon}>{field.icon}</Text>
                    <Text style={styles.metricValue}>
                      {display.value} <Text style={styles.metricUnit}>{field.unit}</Text>
                    </Text>

                    {display.isCarryover ? (
                      <Text style={styles.carryoverText}>
                        from {new Date(display.logDate + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                      </Text>
                    ) : hasBoth && ADDITIVE_FIELDS.has(field.key) ? (
                      <Text style={styles.breakdownText}>
                        {syncedVal} sync + {manualVal} manual
                      </Text>
                    ) : null}

                    <Text style={styles.metricLabel}>{field.label}</Text>
                  </View>
                );
              })}
            </View>
          )}
        </Animated.View>

      </ScrollView>

      {/* Log Sheet */}
      <BottomSheet open={logSheet} onClose={() => setLogSheet(false)} title={`Log Health · ${isToday ? "Today" : fmtDate}`}>
        <ScrollView style={{ maxHeight: 500 }} showsVerticalScrollIndicator={false}>
          {SECTION_KEYS.map((secKey) => {
            const sec = SECTIONS[secKey];
            return (
              <View key={secKey} style={{ marginBottom: 20 }}>
                <Text style={[styles.sheetSecTitle, { color: sec.color }]}>{sec.label}</Text>
                {sec.fields.map((f: any) => {
                  const syncedVal = todayLog?.[`${f.key}_synced`];
                  const placeholderStr = syncedVal != null && syncedVal !== 0
                    ? `Synced: ${syncedVal}`
                    : (f.goal ? `Goal: ${f.goal}` : "0");

                  return (
                    <View key={f.key} style={styles.sheetRow}>
                      <Text style={{ width: 24, fontSize: 16 }}>{f.icon}</Text>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.sheetInputLabel}>{f.label} {f.unit ? `(${f.unit})` : ''}</Text>
                        <TextInput
                          style={styles.sheetInput}
                          value={String(formValues[f.key] || '')}
                          onChangeText={t => setFormValues((p: any) => ({ ...p, [f.key]: t }))}
                          keyboardType={f.text ? "default" : "numeric"}
                          placeholder={placeholderStr}
                          placeholderTextColor="rgba(255,255,255,0.2)"
                        />
                      </View>
                    </View>
                  );
                })}
              </View>
            );
          })}
          <Pressable onPress={saveLog} style={styles.saveLogBtn}>
            <Text style={styles.saveLogText}>Save Health Log</Text>
          </Pressable>
        </ScrollView>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scrollContent: { padding: 20, paddingTop: 60, paddingBottom: 40 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  headerTitle: { fontSize: 24, fontWeight: '900', color: '#FFF' },
  headerSub: { fontSize: 12, color: '#6B6E92', marginTop: 2 },
  addBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: COLORS.accent, alignItems: 'center', justifyContent: 'center' },
  backBtn: { width: 36, height: 36, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  syncBanner: { flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: 16, backgroundColor: 'rgba(34,197,94,0.1)', borderWidth: 1, borderColor: 'rgba(34,197,94,0.2)', marginBottom: 20 },
  syncRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  syncIconBox: { width: 40, height: 40, borderRadius: 12, backgroundColor: 'rgba(34,197,94,0.15)', borderWidth: 1, borderColor: 'rgba(34,197,94,0.3)', alignItems: 'center', justifyContent: 'center' },
  syncTitle: { fontSize: 14, fontWeight: 'bold', color: '#FFF' },
  syncSub: { fontSize: 12, color: '#6B6E92' },
  syncBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, backgroundColor: 'rgba(74,222,128,0.2)', borderWidth: 1, borderColor: 'rgba(74,222,128,0.3)' },
  syncBtnText: { fontSize: 12, fontWeight: 'bold', color: '#4ade80' },
  dateNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: COLORS.card || '#16171A', padding: 12, borderRadius: 16, marginBottom: 20 },
  dateBtn: { width: 32, height: 32, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.05)', alignItems: 'center', justifyContent: 'center' },
  dateText: { fontSize: 14, fontWeight: 'bold', color: '#FFF' },
  todayText: { fontSize: 10, fontWeight: 'bold', color: COLORS.accent, marginTop: 2 },
  tabsScroll: { gap: 8, marginBottom: 20 },
  tabBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)' },
  tabText: { fontSize: 12, fontWeight: 'bold' },
  metricsContainer: { minHeight: 200 },
  emptyState: { padding: 32, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.02)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)', alignItems: 'center' },
  emptyTitle: { fontSize: 14, fontWeight: 'bold', color: '#FFF' },
  emptySub: { fontSize: 12, color: 'rgba(183,186,212,0.5)', marginTop: 4, textAlign: 'center' },
  emptyBtn: { marginTop: 16, paddingHorizontal: 20, paddingVertical: 10, borderRadius: 12, borderWidth: 1 },
  emptyBtnText: { fontSize: 14, fontWeight: 'bold' },
  metricsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  metricTile: { width: '48%', padding: 16, borderRadius: 16, backgroundColor: COLORS.card || '#16171A', borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)' },
  metricIcon: { fontSize: 18, marginBottom: 8 },
  metricValue: { fontSize: 18, fontWeight: '900', color: '#FFF' },
  metricUnit: { fontSize: 10, color: 'rgba(183,186,212,0.5)' },
  metricLabel: { fontSize: 10, fontWeight: 'bold', color: '#6B6E92', marginTop: 4 },
  carryoverText: { fontSize: 10, color: '#fb923c', marginTop: 2, fontWeight: '600' },
  breakdownText: { fontSize: 9, color: 'rgba(255, 255, 255, 0.4)', marginTop: 2, fontWeight: '500' },
  sheetSecTitle: { fontSize: 10, fontWeight: '900', textTransform: 'uppercase', marginBottom: 12 },
  sheetRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  sheetInputLabel: { fontSize: 10, fontWeight: 'bold', color: 'rgba(183,186,212,0.5)', textTransform: 'uppercase', marginBottom: 4 },
  sheetInput: { width: '100%', borderRadius: 10, padding: 10, color: '#FFF', backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  saveLogBtn: { width: '100%', padding: 14, borderRadius: 12, backgroundColor: COLORS.accent, alignItems: 'center', marginTop: 10, marginBottom: 40 },
  saveLogText: { color: '#0B0C0E', fontWeight: '900', fontSize: 14 },
});
