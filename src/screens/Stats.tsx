import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Dimensions, ActivityIndicator, Platform } from 'react-native';
import Svg, { Rect, Path, G, Text as SvgText, Defs, LinearGradient, Stop, Circle } from 'react-native-svg';
import Animated, { FadeInUp, FadeIn } from 'react-native-reanimated';
import { ArrowLeft, BarChart2, TrendingUp, Activity, Zap, Calendar } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { base44 } from '../api/base44Client';
import { COLORS, SPACING } from '../theme';
import AnimatedCounter from '../components/lifeos/AnimatedCounter';

const { width } = Dimensions.get('window');
const CHART_WIDTH = width - 40 - 32 - 2; // screen padding 20*2 + card padding 16*2 + border 1*2
const CHART_HEIGHT = 160;
const PADDING = 10;

export default function Stats() {
  const navigation = useNavigation<any>();
  const [range, setRange] = useState<7 | 30>(7);
  const [loading, setLoading] = useState(true);

  const [data, setData] = useState<{
    productivity: any[];
    focus: any[];
    health: any[];
    habits: any[];
  }>({ productivity: [], focus: [], health: [], habits: [] });

  useEffect(() => { loadData(); }, [range]);

  const loadData = async () => {
    setLoading(true);
    try {
      const days = range;
      const today = new Date();
      const dates = Array.from({ length: days }, (_, i) => {
        const d = new Date();
        d.setDate(today.getDate() - (days - 1 - i));
        return d.toISOString().split('T')[0];
      });

      const [tasks, focus, health, checkIns] = await Promise.all([
        base44.entities.Task.list("-created_date", 500),
        base44.entities.FocusSession.list("-date", 500),
        base44.entities.HealthLog.list("-date", 500),
        base44.entities.HabitCheckIn.list("-date", 1000),
      ]);

      const productivity = dates.map(date => ({
        date,
        value: tasks.filter((t: any) => t.status === 'completed' && (t.updated_date || "").startsWith(date)).length
      }));

      const focusData = dates.map(date => ({
        date,
        value: focus.filter((s: any) => s.date === date).reduce((acc: number, s: any) => acc + (s.duration_minutes || 0), 0)
      }));

      const healthData = dates.map(date => {
        const log = health.find((l: any) => l.date === date);
        return {
          date,
          steps: log?.steps || 0,
          cals: log?.active_calories || 0
        };
      });

      const habitsData = dates.map(date => ({
        date,
        value: checkIns.filter((c: any) => c.date === date).length
      }));

      setData({ productivity, focus: focusData, health: healthData, habits: habitsData });
    } catch (e) {
      console.error("Stats load error", e);
    } finally {
      setLoading(false);
    }
  };

  const BarChart = ({ data, color, label }: { data: any[], color: string, label: string }) => {
    const [activeIndex, setActiveIndex] = useState<number | null>(null);
    const max = Math.max(...data.map(d => d.value), 5);
    const barWidth = (CHART_WIDTH - PADDING * 2) / data.length;

    return (
      <View style={styles.chartCard}>
        <View style={styles.chartHeader}>
          <Text style={styles.chartTitle}>{label}</Text>
          <AnimatedCounter value={max} prefix="Max: " style={styles.chartMax as any} />
        </View>
        <Svg width={CHART_WIDTH} height={CHART_HEIGHT}>
          {data.map((d, i) => {
            const h = (d.value / max) * (CHART_HEIGHT - 40);
            return (
              <G key={i}>
                <Rect
                  x={PADDING + i * barWidth + barWidth * 0.1}
                  y={CHART_HEIGHT - h - 20}
                  width={barWidth * 0.8}
                  height={h}
                  fill={color}
                  rx={4}
                  opacity={activeIndex === i ? 1 : 0.8}
                />
                {range === 7 ? (
                  <SvgText
                    x={PADDING + i * barWidth + barWidth / 2}
                    y={CHART_HEIGHT - 5}
                    fontSize="8"
                    fill="rgba(255,255,255,0.4)"
                    textAnchor="middle"
                  >
                    {d.date.split('-')[2]}
                  </SvgText>
                ) : i % 5 === 0 ? (
                  <SvgText
                    x={PADDING + i * barWidth + barWidth / 2}
                    y={CHART_HEIGHT - 5}
                    fontSize="7"
                    fill="rgba(255,255,255,0.3)"
                    textAnchor="middle"
                  >
                    {d.date.split('-')[2]}
                  </SvgText>
                ) : null}
              </G>
            );
          })}
        </Svg>
        <View style={[StyleSheet.absoluteFill, { flexDirection: 'row', marginTop: 40 }]}>
          {data.map((_, i) => (
            <Pressable
              key={i}
              style={{ flex: 1 }}
              onPressIn={() => setActiveIndex(i)}
              onPressOut={() => setActiveIndex(null)}
            />
          ))}
        </View>
        {activeIndex !== null && (
          <View
            style={[
              styles.tooltip,
              {
                left: PADDING + activeIndex * barWidth + barWidth / 2 - 25,
                top: CHART_HEIGHT - ((data[activeIndex].value / max) * (CHART_HEIGHT - 40)) - 10,
                backgroundColor: color,
              }
            ]}
          >
            <Text style={styles.tooltipText}>{data[activeIndex].value}</Text>
            <View style={[styles.tooltipTriangle, { borderTopColor: color }]} />
          </View>
        )}
      </View>
    );
  };

  const LineChart = ({ data, color, label, dataKey = "value" }: { data: any[], color: string, label: string, dataKey?: string }) => {
    const [activeIndex, setActiveIndex] = useState<number | null>(null);
    const max = Math.max(...data.map(d => d[dataKey]), 1);
    const pointsArray = data.map((d, i) => {
      const x = PADDING + (i * (CHART_WIDTH - PADDING * 2)) / (data.length - 1);
      const y = CHART_HEIGHT - 20 - (d[dataKey] / max) * (CHART_HEIGHT - 40);
      return { x, y };
    });
    const points = pointsArray.map(p => `${p.x},${p.y}`).join(' ');
    const areaData = `M ${points} L ${CHART_WIDTH - PADDING},${CHART_HEIGHT - 20} L ${PADDING},${CHART_HEIGHT - 20} Z`;

    return (
      <View style={styles.chartCard}>
        <View style={styles.chartHeader}>
          <Text style={styles.chartTitle}>{label}</Text>
          <AnimatedCounter value={data.reduce((a, b) => a + b[dataKey], 0)} prefix="Total: " style={styles.chartMax as any} />
        </View>
        <Svg width={CHART_WIDTH} height={CHART_HEIGHT}>
          <Defs>
            <LinearGradient id={`grad-${label.replace(/\s+/g, '')}`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={color} stopOpacity="0.4" />
              <Stop offset="1" stopColor={color} stopOpacity="0.0" />
            </LinearGradient>
          </Defs>
          <Path d={areaData} fill={`url(#grad-${label.replace(/\s+/g, '')})`} />
          <Path
            d={`M ${points}`}
            fill="none"
            stroke={color}
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {pointsArray.map((p, i) => {
            const isLabelPoint = i % (range === 30 ? 6 : 1) === 0;
            return (
              <G key={i}>
                {isLabelPoint && (
                  <>
                    <Rect x={p.x - 0.5} y={0} width={1} height={CHART_HEIGHT - 20} fill="rgba(255,255,255,0.05)" />
                    <SvgText x={p.x} y={CHART_HEIGHT - 5} fontSize="7" fill="rgba(255,255,255,0.3)" textAnchor="middle">
                      {data[i].date.split('-')[2]}
                    </SvgText>
                  </>
                )}
                {(range === 7 || isLabelPoint || activeIndex === i) && (
                  <Circle cx={p.x} cy={p.y} r={activeIndex === i ? 5 : 3} fill={activeIndex === i ? color : "#121212"} stroke={color} strokeWidth={activeIndex === i ? 0 : 2} />
                )}
              </G>
            );
          })}
        </Svg>
        <View style={[StyleSheet.absoluteFill, { flexDirection: 'row', marginTop: 40 }]}>
          {data.map((_, i) => (
            <Pressable
              key={i}
              style={{ flex: 1 }}
              onPressIn={() => setActiveIndex(i)}
              onPressOut={() => setActiveIndex(null)}
            />
          ))}
        </View>
        {activeIndex !== null && (
          <View
            style={[
              styles.tooltip,
              {
                left: pointsArray[activeIndex].x - 25,
                top: pointsArray[activeIndex].y - 30,
                backgroundColor: color,
              }
            ]}
          >
            <Text style={styles.tooltipText}>{data[activeIndex][dataKey]}</Text>
            <View style={[styles.tooltipTriangle, { borderTopColor: color }]} />
          </View>
        )}
      </View>
    );
  };

  if (loading && data.productivity.length === 0) {
    return (
      <View style={[styles.container, { justifyContent: 'center' }]}>
        <ActivityIndicator size="large" color={COLORS.accent} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backBtn}>
          <ArrowLeft size={18} color="#FFF" />
        </Pressable>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={styles.headerTitle}>Analytics</Text>
          <Text style={styles.headerSub}>Performance Insights</Text>
        </View>
        <View style={styles.rangeToggle}>
          {[7, 30].map(r => (
            <Pressable
              key={r}
              onPress={() => setRange(r as any)}
              style={[styles.rangeBtn, range === r && styles.rangeBtnActive]}
            >
              <Text style={[styles.rangeText, range === r && styles.rangeTextActive]}>{r}D</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

        <Animated.View entering={Platform.OS !== 'web' ? FadeInUp.delay(100) : undefined}>
          <BarChart data={data.productivity} color={COLORS.textPrimary || '#F2F1ED'} label="TASKS COMPLETED" />
        </Animated.View>

        <Animated.View entering={Platform.OS !== 'web' ? FadeInUp.delay(200) : undefined}>
          <LineChart data={data.focus} color={COLORS.accent} label="FOCUS TIME (MINS)" />
        </Animated.View>

        <Animated.View entering={Platform.OS !== 'web' ? FadeInUp.delay(300) : undefined}>
          <LineChart data={data.health} color={COLORS.textMuted || '#6E6D68'} label="DAILY STEPS" dataKey="steps" />
        </Animated.View>

        <Animated.View entering={Platform.OS !== 'web' ? FadeInUp.delay(400) : undefined}>
          <BarChart data={data.habits} color={COLORS.textSecondary || '#A3A29D'} label="HABIT CHECK-INS" />
        </Animated.View>

        <View style={styles.insightCard}>
          <TrendingUp size={20} color={COLORS.accent} style={{ marginBottom: 8 }} />
          <Text style={styles.insightTitle}>AI Summary</Text>
          <Text style={styles.insightText}>
            You completed <AnimatedCounter value={data.productivity.reduce((a, b) => a + b.value, 0)} style={styles.insightText as any} /> tasks in the last {range} days.
            Your peak focus was <AnimatedCounter value={Math.max(...data.focus.map(d => d.value))} style={styles.insightText as any} /> minutes in a single day.
            Keep it up!
          </Text>
        </View>

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { flexDirection: 'row', alignItems: 'center', padding: 20, paddingTop: 60, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)' },
  backBtn: { width: 36, height: 36, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 20, fontWeight: '900', color: '#FFF' },
  headerSub: { fontSize: 12, color: '#6B6E92' },
  rangeToggle: { flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 10, padding: 4 },
  rangeBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  rangeBtnActive: { backgroundColor: COLORS.accent },
  rangeText: { fontSize: 10, fontWeight: 'bold', color: '#6B6E92' },
  rangeTextActive: { color: '#0B0C0E' },
  scrollContent: { padding: 20, paddingBottom: 40 },
  chartCard: { backgroundColor: COLORS.card || '#16171A', borderRadius: 20, padding: 16, marginBottom: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)', overflow: 'hidden' },
  chartHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  chartTitle: { fontSize: 10, fontWeight: '900', color: '#6B6E92', letterSpacing: 1 },
  chartMax: { fontSize: 10, color: 'rgba(255,255,255,0.2)' },
  insightCard: { backgroundColor: 'rgba(227,168,87,0.1)', borderRadius: 20, padding: 20, borderWidth: 1, borderColor: 'rgba(227,168,87,0.2)' },
  insightTitle: { fontSize: 14, fontWeight: 'bold', color: '#FFF', marginBottom: 4 },
  insightText: { fontSize: 12, color: COLORS.textSecondary || '#A3A29D', lineHeight: 18 },
  tooltip: {
    position: 'absolute',
    width: 50,
    paddingVertical: 4,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
    zIndex: 10,
  },
  tooltipText: { color: '#000', fontSize: 10, fontWeight: '900' },
  tooltipTriangle: {
    position: 'absolute',
    bottom: -6,
    width: 0,
    height: 0,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderTopWidth: 6,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  }
});
