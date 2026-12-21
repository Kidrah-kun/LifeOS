import React, { useMemo } from 'react';
import { View, Text, StyleSheet, Platform } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Flame } from 'lucide-react-native';

const WEEKS = 10; // For mobile, 10 weeks might be tight, maybe adjust later. We'll use wrap layout.

export default function StreakBoard({ checkIns = [], focusSessions = [], streak = 0 }: any) {
  const grid = useMemo(() => {
    const today = new Date();
    const days = WEEKS * 7;
    const checkInDates = new Set(checkIns.map((c: any) => c.date));
    const focusDates: any = {};
    focusSessions.forEach((s: any) => {
      focusDates[s.date] = (focusDates[s.date] || 0) + (s.duration_minutes || 0);
    });

    const cells = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const ds = d.toISOString().split("T")[0];
      const hasCheckin = checkInDates.has(ds);
      const focusMins = focusDates[ds] || 0;
      const intensity = hasCheckin && focusMins > 60 ? 4 : hasCheckin && focusMins > 30 ? 3 : hasCheckin ? 2 : focusMins > 0 ? 1 : 0;
      cells.push({ date: ds, intensity, isToday: i === 0 });
    }
    return cells;
  }, [checkIns, focusSessions]);

  const intensityColors = [
    "rgba(255,255,255,0.05)",
    "rgba(111,168,111,0.3)",
    "rgba(111,168,111,0.5)",
    "rgba(111,168,111,0.7)",
    "#6FA86F",
  ];

  return (
    <View>
      <View style={styles.header}>
        <View style={styles.streakRow}>
          <Flame size={16} color={streak > 0 ? "#6FA86F" : "#6E6D68"} />
          <Text style={styles.streakText}>{streak > 0 ? `${streak} day streak` : "No streak yet"}</Text>
        </View>
        <View style={styles.legendRow}>
          <Text style={styles.legendText}>Less</Text>
          {intensityColors.map((color, i) => (
            <View key={i} style={[styles.legendBox, { backgroundColor: color }]} />
          ))}
          <Text style={styles.legendText}>More</Text>
        </View>
      </View>

      <View style={styles.grid}>
        {grid.map((cell, i) => (
          <Animated.View
            key={cell.date}
            entering={Platform.OS !== 'web' ? FadeIn.delay(i * 2) : undefined}
            style={[
              styles.cell,
              { backgroundColor: intensityColors[cell.intensity] },
              cell.isToday && styles.todayCell
            ]}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  streakRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  streakText: {
    fontSize: 12,
    fontWeight: '900',
    color: '#FFF',
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendText: {
    fontSize: 9,
    color: 'rgba(255,255,255,0.4)',
    fontWeight: '500',
  },
  legendBox: {
    width: 10,
    height: 10,
    borderRadius: 2,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
  },
  cell: {
    width: 16,
    height: 16,
    borderRadius: 3,
  },
  todayCell: {
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.6)',
  },
});
