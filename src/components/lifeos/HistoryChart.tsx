import React, { useState } from 'react';
import { View, Text, StyleSheet, LayoutChangeEvent, Pressable } from 'react-native';
import Animated, { FadeInUp, FadeIn } from 'react-native-reanimated';
import Svg, { Path, Circle as SvgCircle, Defs, LinearGradient, Stop, Rect } from 'react-native-svg';

interface HistoryChartProps {
  data: { day: string; value: number }[];
  color: string;
  title: string;
  unit: string;
  type?: 'line' | 'bar';
}

export default function HistoryChart({ data, color, title, unit, type = 'line' }: HistoryChartProps) {
  const [width, setWidth] = useState(0);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const maxVal = Math.max(...data.map(d => d.value), 1);
  const CHART_HEIGHT = 100;

  const formatValue = (val: number, unit: string) => {
    if (unit === 'm') {
      if (val >= 60) {
        const h = Math.floor(val / 60);
        const m = val % 60;
        return m > 0 ? `${h}h ${m}m` : `${h}h`;
      }
      return `${val}m`;
    }
    return `${val}${unit}`;
  };

  const onLayout = (event: LayoutChangeEvent) => {
    setWidth(event.nativeEvent.layout.width);
  };

  let pathData = "";
  let areaData = "";
  const PADDING_TOP = 0.7; // 30% padding
  
  if (width > 0 && data.length > 0 && type === 'line') {
    const points = data.map((d, i) => ({
      x: (i / (data.length - 1)) * width,
      y: CHART_HEIGHT - (d.value / maxVal) * CHART_HEIGHT * PADDING_TOP - 10
    }));

    pathData = "M " + points.map(p => `${p.x},${p.y}`).join(" L ");
    areaData = `${pathData} L ${width},${CHART_HEIGHT} L 0,${CHART_HEIGHT} Z`;
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{title}</Text>
      
      <View style={styles.chartWrapper} onLayout={onLayout}>
        <View style={styles.gridLines}>
          <View style={styles.gridLine} />
          <View style={styles.gridLine} />
          <View style={styles.gridLine} />
        </View>

        {width > 0 && type === 'line' && (
          <Svg width={width} height={CHART_HEIGHT} style={StyleSheet.absoluteFill}>
            <Defs>
              <LinearGradient id="grad" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={color} stopOpacity="0.4" />
                <Stop offset="1" stopColor={color} stopOpacity="0.0" />
              </LinearGradient>
            </Defs>
            <Path d={areaData} fill="url(#grad)" />
            <Path d={pathData} fill="none" stroke={color} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
            {data.map((d, i) => {
              const x = (i / (data.length - 1)) * width;
              const y = CHART_HEIGHT - (d.value / maxVal) * CHART_HEIGHT * PADDING_TOP - 10;
              const isHovered = activeIndex === i;
              return (
                <SvgCircle 
                  key={i} cx={x} cy={y} 
                  r={isHovered ? 6 : 4} 
                  fill={isHovered ? color : "#121212"} 
                  stroke={color} strokeWidth={isHovered ? 0 : 2} 
                />
              );
            })}
          </Svg>
        )}

        {width > 0 && type === 'bar' && (
          <View style={styles.barChartContainer}>
            {data.map((d, i) => {
              const barHeight = (d.value / maxVal) * CHART_HEIGHT * PADDING_TOP;
              const isHovered = activeIndex === i;
              return (
                <View key={i} style={styles.barCol}>
                  <Animated.View entering={FadeInUp.delay(i * 50)}>
                    <Animated.View 
                      style={[
                        styles.bar,
                        {
                          height: Math.max(barHeight, 4),
                          backgroundColor: d.value > 0 ? color : 'rgba(255,255,255,0.05)',
                          opacity: d.value > 0 ? (isHovered ? 1 : 0.8) : 0.3,
                          transform: [{ scale: isHovered ? 1.1 : 1 }]
                        }
                      ]} 
                    />
                  </Animated.View>
                </View>
              );
            })}
          </View>
        )}

        {/* Interactive Overlay */}
        {width > 0 && (
          <View style={[StyleSheet.absoluteFill, { flexDirection: 'row' }]}>
            {data.map((_, i) => (
              <Pressable
                key={i}
                style={{ flex: 1 }}
                onPressIn={() => setActiveIndex(i)}
                onPressOut={() => setActiveIndex(null)}
              />
            ))}
          </View>
        )}

        {/* Tooltip Bubble */}
        {activeIndex !== null && width > 0 && (
          <View
            style={[
              styles.tooltip,
              {
                left: (activeIndex / (data.length - 1)) * width - 35, // Center tooltip (width 70)
                top: CHART_HEIGHT - (data[activeIndex].value / maxVal) * CHART_HEIGHT * PADDING_TOP - 45,
                backgroundColor: color,
              }
            ]}
          >
            <Text style={styles.tooltipText}>{formatValue(data[activeIndex].value, unit)}</Text>
            <View style={[styles.tooltipTriangle, { borderTopColor: color }]} />
          </View>
        )}
      </View>

      <View style={styles.xAxis}>
        {data.map((item, i) => (
          <View key={i} style={styles.xLabelContainer}>
            <Text style={[styles.dayText, activeIndex === i && { color: '#FFF' }]}>{item.day}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: 32,
    width: '100%',
    backgroundColor: 'rgba(255,255,255,0.02)',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  title: {
    fontSize: 10,
    fontWeight: '900',
    color: 'rgba(255,255,255,0.3)',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: 24,
  },
  chartWrapper: {
    height: 100,
    width: '100%',
    position: 'relative',
    marginBottom: 12,
  },
  gridLines: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  gridLine: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.04)',
    width: '100%',
  },
  xAxis: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
  },
  xLabelContainer: {
    alignItems: 'center',
    width: 40,
  },
  dayText: {
    fontSize: 9,
    color: 'rgba(255,255,255,0.4)',
    marginTop: 6,
    fontWeight: '700',
  },
  valText: {
    fontSize: 9,
    color: '#FFF',
    fontWeight: '900',
  },
  barChartContainer: {
    ...StyleSheet.absoluteFillObject,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    paddingBottom: 10,
    paddingHorizontal: 14,
  },
  barCol: {
    width: 12,
    alignItems: 'center',
    justifyContent: 'flex-end',
    height: '100%',
  },
  bar: {
    width: 12,
    borderRadius: 6,
  },
  tooltip: {
    position: 'absolute',
    width: 70,
    paddingVertical: 6,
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
  tooltipText: {
    color: '#000',
    fontSize: 10,
    fontWeight: '900',
  },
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
