import React, { useMemo, useState } from 'react';
import { View, Text, Pressable, StyleSheet, ScrollView } from 'react-native';

type CheckIn = { date: string; habit_id?: string };

interface HeatmapGridProps {
  checkIns?: CheckIn[];
  weeks?: number;
  onDayPress?: (date: string, count: number) => void;
}

const DAY_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
                     'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function getIntensityColor(count: number): string {
  if (count === 0) return 'rgba(255,255,255,0.05)';
  if (count === 1) return 'rgba(111,168,111,0.3)';
  if (count === 2) return 'rgba(111,168,111,0.5)';
  if (count === 3) return 'rgba(111,168,111,0.7)';
  if (count === 4) return 'rgba(111,168,111,0.9)';
  return '#6FA86F';
}

export default function HeatmapGrid({ checkIns = [], weeks = 16, onDayPress }: HeatmapGridProps) {
  const [tooltip, setTooltip] = useState<{ date: string; count: number } | null>(null);

  const { grid, monthLabels } = useMemo(() => {
    // Count check-ins per date
    const countByDate: Record<string, number> = {};
    checkIns.forEach((c) => {
      if (c.date) countByDate[c.date] = (countByDate[c.date] || 0) + 1;
    });

    const today = new Date();
    // Align to last Saturday so grid ends cleanly
    const endOffset = 6 - today.getDay(); // days until Saturday
    const endDate = new Date(today);
    endDate.setDate(today.getDate() + endOffset);

    // Start date: go back `weeks` full weeks from Sunday of this week
    const startDate = new Date(endDate);
    startDate.setDate(endDate.getDate() - weeks * 7 + 1);

    // Build columns (each column = 1 week = Sun→Sat)
    const columns: Array<Array<{ date: string; count: number; isAfterToday: boolean }>> = [];
    const months: Array<{ label: string; colIndex: number }> = [];

    let lastMonth = -1;
    let d = new Date(startDate);

    for (let w = 0; w < weeks; w++) {
      const col: Array<{ date: string; count: number; isAfterToday: boolean }> = [];
      for (let day = 0; day < 7; day++) {
        const dateStr = d.toISOString().split('T')[0];
        const isAfterToday = d > today;
        col.push({ date: dateStr, count: countByDate[dateStr] || 0, isAfterToday });

        // Track month label change
        if (!isAfterToday && d.getMonth() !== lastMonth) {
          months.push({ label: MONTH_NAMES[d.getMonth()], colIndex: w });
          lastMonth = d.getMonth();
        }

        d.setDate(d.getDate() + 1);
      }
      columns.push(col);
    }

    return { grid: columns, monthLabels: months };
  }, [checkIns, weeks]);

  return (
    <View>
      {/* Tooltip */}
      {tooltip && (
        <View style={styles.tooltip}>
          <Text style={styles.tooltipText}>
            {tooltip.count === 0 ? 'No habits' : `${tooltip.count} habit${tooltip.count > 1 ? 's' : ''}`} · {tooltip.date}
          </Text>
        </View>
      )}

      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View>
          {/* Month labels */}
          <View style={styles.monthRow}>
            <View style={styles.dayLabelSpacer} />
            {grid.map((_, w) => {
              const monthEntry = monthLabels.find(m => m.colIndex === w);
              return (
                <View key={w} style={styles.monthCell}>
                  {monthEntry && (
                    <Text style={styles.monthLabel}>{monthEntry.label}</Text>
                  )}
                </View>
              );
            })}
          </View>

          {/* Grid body */}
          <View style={styles.gridRow}>
            {/* Day-of-week labels */}
            <View style={styles.dayLabelsCol}>
              {DAY_LABELS.map((label, i) => (
                <Text key={i} style={styles.dayLabel}>
                  {i % 2 === 1 ? label : ''}
                </Text>
              ))}
            </View>

            {/* Week columns */}
            {grid.map((col, w) => (
              <View key={w} style={styles.weekCol}>
                {col.map((cell) => (
                  <Pressable
                    key={cell.date}
                    onPress={() => {
                      if (!cell.isAfterToday) {
                        setTooltip(
                          tooltip?.date === cell.date ? null : { date: cell.date, count: cell.count }
                        );
                        onDayPress?.(cell.date, cell.count);
                      }
                    }}
                    style={[
                      styles.cell,
                      {
                        backgroundColor: cell.isAfterToday
                          ? 'transparent'
                          : getIntensityColor(cell.count),
                      },
                    ]}
                  />
                ))}
              </View>
            ))}
          </View>

          {/* Legend */}
          <View style={styles.legend}>
            <Text style={styles.legendLabel}>Less</Text>
            {[0, 1, 2, 3, 4, 5].map(level => (
              <View
                key={level}
                style={[styles.legendCell, { backgroundColor: getIntensityColor(level) }]}
              />
            ))}
            <Text style={styles.legendLabel}>More</Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const CELL = 16;
const GAP = 3;

const styles = StyleSheet.create({
  tooltip: {
    alignSelf: 'center',
    backgroundColor: 'rgba(0,0,0,0.8)',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  tooltipText: { fontSize: 11, color: '#FFF', fontWeight: '600' },
  monthRow: { flexDirection: 'row', marginBottom: 4, alignItems: 'flex-end' },
  dayLabelSpacer: { width: 16 },
  monthCell: { width: CELL + GAP, height: 12 },
  monthLabel: { fontSize: 9, color: 'rgba(255,255,255,0.35)', fontWeight: '600' },
  gridRow: { flexDirection: 'row' },
  dayLabelsCol: { width: 16, gap: GAP },
  dayLabel: {
    width: CELL,
    height: CELL,
    fontSize: 8,
    color: 'rgba(255,255,255,0.3)',
    lineHeight: CELL,
    textAlign: 'right',
    marginRight: 4,
  },
  weekCol: { gap: GAP, marginRight: GAP },
  cell: { width: CELL, height: CELL, borderRadius: 2 },
  legend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginTop: 8,
    justifyContent: 'flex-end',
  },
  legendCell: { width: 10, height: 10, borderRadius: 2 },
  legendLabel: { fontSize: 9, color: 'rgba(255,255,255,0.3)', marginHorizontal: 2 },
});
