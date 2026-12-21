import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Platform,
} from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { ChevronLeft, ChevronRight, BookOpen } from 'lucide-react-native';
import { COLORS, SURFACE_1, RADIUS } from '../../theme';

interface JournalCalendarProps {
  entries: any[];
  currentDate: string;
  onSelectDate: (date: string) => void;
}

// GitHub green scale — from no entry to highly detailed
const GREEN_LEVELS = [
  'transparent',             // 0: No entry
  'rgba(14, 68, 41, 0.9)',   // 1: ≤20 words
  'rgba(0, 109, 50, 0.9)',   // 2: 21–50 words
  'rgba(38, 166, 65, 0.9)',  // 3: 51–100 words
  'rgba(57, 211, 83, 0.95)', // 4: >100 words
];

const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function getIntensity(entry: any): number {
  if (!entry) return 0;
  const text = [entry.thought, entry.went_well, entry.wasted]
    .map((v) => v || '')
    .join(' ')
    .trim();
  const words = text.split(/\s+/).filter(Boolean).length;
  if (words > 100) return 4;
  if (words > 50) return 3;
  if (words > 20) return 2;
  if (words > 0) return 1;
  return 0;
}

export default function JournalCalendar({
  entries = [],
  currentDate,
  onSelectDate,
}: JournalCalendarProps) {
  const today = new Date().toISOString().split('T')[0];

  // Parse initial month/year from currentDate
  const [viewYear, setViewYear] = useState(() => {
    const d = new Date(currentDate + 'T12:00:00');
    return d.getFullYear();
  });
  const [viewMonth, setViewMonth] = useState(() => {
    const d = new Date(currentDate + 'T12:00:00');
    return d.getMonth();
  });

  // Build entry map: date → intensity level
  const entryMap = useMemo(() => {
    const map = new Map<string, number>();
    if (!Array.isArray(entries)) return map;
    entries.forEach((e) => {
      if (e?.date) map.set(e.date, getIntensity(e));
    });
    return map;
  }, [entries]);

  // Total logged days
  const totalLogged = useMemo(() => entryMap.size, [entryMap]);

  // Build calendar days for current view month
  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const startOffset = firstDay.getDay(); // 0 = Sun
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    const cells: { date: string | null; day: number | null }[] = [];

    // Leading empty cells
    for (let i = 0; i < startOffset; i++) {
      cells.push({ date: null, day: null });
    }

    // Actual days
    for (let d = 1; d <= daysInMonth; d++) {
      const month = String(viewMonth + 1).padStart(2, '0');
      const dayStr = String(d).padStart(2, '0');
      const dateStr = `${viewYear}-${month}-${dayStr}`;
      cells.push({ date: dateStr, day: d });
    }

    // Trailing empty cells to fill grid
    const remainder = cells.length % 7;
    if (remainder > 0) {
      for (let i = 0; i < 7 - remainder; i++) {
        cells.push({ date: null, day: null });
      }
    }

    return cells;
  }, [viewYear, viewMonth]);

  // Stats for current month
  const monthStats = useMemo(() => {
    const month = String(viewMonth + 1).padStart(2, '0');
    let count = 0;
    let maxWords = 0;
    entries.forEach((e) => {
      if (e?.date?.startsWith(`${viewYear}-${month}`)) {
        count++;
        const text = [e.thought, e.went_well, e.wasted]
          .map((v) => v || '')
          .join(' ')
          .trim();
        const words = text.split(/\s+/).filter(Boolean).length;
        if (words > maxWords) maxWords = words;
      }
    });
    return { count, maxWords };
  }, [viewYear, viewMonth, entries]);

  const prevMonth = () => {
    if (viewMonth === 0) { setViewMonth(11); setViewYear((y) => y - 1); }
    else setViewMonth((m) => m - 1);
  };

  const nextMonth = () => {
    const nowDate = new Date();
    if (viewYear > nowDate.getFullYear() || (viewYear === nowDate.getFullYear() && viewMonth >= nowDate.getMonth())) return;
    if (viewMonth === 11) { setViewMonth(0); setViewYear((y) => y + 1); }
    else setViewMonth((m) => m + 1);
  };

  const isNextDisabled = () => {
    const now = new Date();
    return viewYear > now.getFullYear() || (viewYear === now.getFullYear() && viewMonth >= now.getMonth());
  };

  const rows: { date: string | null; day: number | null }[][] = [];
  for (let i = 0; i < calendarCells.length; i += 7) {
    rows.push(calendarCells.slice(i, i + 7));
  }

  return (
    <View style={styles.container}>
      {/* ── Header ── */}
      <View style={styles.headerRow}>
        <View style={styles.titleGroup}>
          <BookOpen size={14} color="#39d353" />
          <Text style={styles.sectionLabel}>JOURNAL CALENDAR</Text>
        </View>
        <View style={styles.statsBadgeRow}>
          <Text style={styles.statsBadge}>{totalLogged} total days</Text>
        </View>
      </View>

      {/* ── Month Navigator ── */}
      <View style={styles.monthNav}>
        <Pressable
          onPress={prevMonth}
          style={({ pressed }) => [styles.navBtn, { opacity: pressed ? 0.5 : 1 }]}
        >
          <ChevronLeft size={18} color={COLORS.textPrimary} />
        </Pressable>

        <View style={{ alignItems: 'center' }}>
          <Text style={styles.monthTitle}>
            {MONTHS[viewMonth]} {viewYear}
          </Text>
          <Text style={styles.monthSubtitle}>
            {monthStats.count > 0
              ? `${monthStats.count} entries this month`
              : 'No entries this month'}
          </Text>
        </View>

        <Pressable
          onPress={nextMonth}
          disabled={isNextDisabled()}
          style={({ pressed }) => [styles.navBtn, { opacity: isNextDisabled() ? 0.25 : pressed ? 0.5 : 1 }]}
        >
          <ChevronRight size={18} color={COLORS.textPrimary} />
        </Pressable>
      </View>

      {/* ── Weekday Headers ── */}
      <View style={styles.weekdayRow}>
        {WEEKDAY_LABELS.map((label) => (
          <Text key={label} style={styles.weekdayText}>{label}</Text>
        ))}
      </View>

      {/* ── Calendar Grid ── */}
      <View style={styles.calGrid}>
        {rows.map((row, rowIdx) => (
          <View key={rowIdx} style={styles.calRow}>
            {row.map((cell, colIdx) => {
              if (!cell.date || !cell.day) {
                return <View key={colIdx} style={styles.emptyCell} />;
              }

              const intensity = entryMap.get(cell.date) ?? 0;
              const isSelected = cell.date === currentDate;
              const isTodayCell = cell.date === today;
              const isFuture = cell.date > today;
              const hasEntry = intensity > 0;

              return (
                <Pressable
                  key={cell.date}
                  onPress={() => !isFuture && onSelectDate(cell.date!)}
                  disabled={isFuture}
                  style={({ pressed }) => [
                    styles.dayCell,
                    isFuture && styles.dayCellFuture,
                    pressed && !isFuture && { transform: [{ scale: 0.88 }] },
                  ]}
                >
                  {/* Green fill behind */}
                  {hasEntry && (
                    <View
                      style={[
                        StyleSheet.absoluteFillObject,
                        styles.greenFill,
                        { backgroundColor: GREEN_LEVELS[intensity] },
                        isSelected && styles.selectedFill,
                      ]}
                    />
                  )}

                  {/* Today ring */}
                  {isTodayCell && (
                    <View style={styles.todayRing} />
                  )}

                  {/* Selected ring */}
                  {isSelected && !isTodayCell && (
                    <View style={styles.selectedRing} />
                  )}

                  {/* Day number */}
                  <Text
                    style={[
                      styles.dayNum,
                      hasEntry && styles.dayNumOnGreen,
                      isSelected && styles.dayNumSelected,
                      isTodayCell && styles.dayNumToday,
                      isFuture && styles.dayNumFuture,
                    ]}
                  >
                    {cell.day}
                  </Text>

                  {/* Entry dot indicator (small dot below number) */}
                  {hasEntry && (
                    <View
                      style={[
                        styles.entryDot,
                        { backgroundColor: GREEN_LEVELS[intensity] === 'transparent' ? 'transparent' : '#39d353' },
                      ]}
                    />
                  )}
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>

      {/* ── Legend ── */}
      <View style={styles.legendRow}>
        <Text style={styles.legendLabel}>No entry</Text>
        {GREEN_LEVELS.slice(1).map((color, i) => (
          <View key={i} style={[styles.legendSquare, { backgroundColor: color }]} />
        ))}
        <Text style={styles.legendLabel}>Rich entry</Text>
      </View>

      {/* ── Selected Date Banner ── */}
      {Boolean(currentDate) && (
        <View style={styles.selectedBanner}>
          <View
            style={[
              styles.selectedBannerDot,
              { backgroundColor: entryMap.has(currentDate) ? '#39d353' : COLORS.textMuted },
            ]}
          />
          <Text style={styles.selectedBannerText}>
            {new Date(currentDate + 'T12:00:00').toLocaleDateString('en-US', {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
              year: 'numeric',
            })}
          </Text>
          <Text style={[styles.selectedBannerStatus, { color: entryMap.has(currentDate) ? '#39d353' : COLORS.textMuted }]}>
            {entryMap.has(currentDate) ? '✓ Entry exists' : '+ Tap to write'}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...SURFACE_1,
    borderRadius: RADIUS.lg,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },

  // ── Header ──
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  titleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.textMuted,
    letterSpacing: 1.2,
  },
  statsBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statsBadge: {
    fontSize: 10,
    fontWeight: '700',
    color: '#39d353',
    backgroundColor: 'rgba(57, 211, 83, 0.12)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    overflow: 'hidden',
  },

  // ── Month Navigator ──
  monthNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
    paddingHorizontal: 4,
  },
  navBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: COLORS.textPrimary,
    letterSpacing: -0.3,
  },
  monthSubtitle: {
    fontSize: 10,
    color: COLORS.textMuted,
    marginTop: 2,
    textAlign: 'center',
  },

  // ── Weekday Row ──
  weekdayRow: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  weekdayText: {
    flex: 1,
    textAlign: 'center',
    fontSize: 9,
    fontWeight: '700',
    color: COLORS.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },

  // ── Calendar Grid ──
  calGrid: {
    gap: 4,
  },
  calRow: {
    flexDirection: 'row',
    gap: 3,
  },
  emptyCell: {
    flex: 1,
    height: 44,
  },

  // ── Day Cell ──
  dayCell: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    overflow: 'hidden',
    position: 'relative',
  },
  dayCellFuture: {
    opacity: 0.3,
  },

  // Green fill (behind number)
  greenFill: {
    borderRadius: 10,
  },
  selectedFill: {
    opacity: 1,
  },

  // Today ring
  todayRing: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: COLORS.accent,
  },

  // Selected ring (non-today)
  selectedRing: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: COLORS.accent,
    shadowColor: COLORS.accent,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 6,
  },

  // Day Numbers
  dayNum: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  dayNumOnGreen: {
    color: '#fff',
    fontWeight: '700',
  },
  dayNumSelected: {
    color: '#fff',
    fontWeight: '900',
  },
  dayNumToday: {
    color: COLORS.accent,
    fontWeight: '900',
  },
  dayNumFuture: {
    color: 'rgba(255,255,255,0.2)',
  },

  // Entry presence dot
  entryDot: {
    position: 'absolute',
    bottom: 4,
    width: 4,
    height: 4,
    borderRadius: 2,
  },

  // ── Legend ──
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.05)',
  },
  legendLabel: {
    fontSize: 9,
    color: COLORS.textMuted,
    fontWeight: '500',
  },
  legendSquare: {
    width: 12,
    height: 12,
    borderRadius: 3,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },

  // ── Selected Banner ──
  selectedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  selectedBannerDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  selectedBannerText: {
    flex: 1,
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  selectedBannerStatus: {
    fontSize: 10,
    fontWeight: '700',
  },
});
