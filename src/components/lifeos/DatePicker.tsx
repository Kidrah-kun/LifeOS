import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView } from 'react-native';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { COLORS } from '../../theme';

interface DatePickerProps {
  value: string;
  onChange: (date: string) => void;
}

export default function DatePicker({ value, onChange }: DatePickerProps) {
  const [currentMonth, setCurrentMonth] = useState(new Date());

  const daysInMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate();
  const firstDayOfMonth = (year: number, month: number) => new Date(year, month, 1).getDay();

  const renderHeader = () => {
    const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    return (
      <View style={styles.header}>
        <Pressable onPress={() => setCurrentMonth(new Date(currentMonth.setMonth(currentMonth.getMonth() - 1)))}>
          <ChevronLeft size={20} color="#FFF" />
        </Pressable>
        <Text style={styles.monthText}>{monthNames[currentMonth.getMonth()]} {currentMonth.getFullYear()}</Text>
        <Pressable onPress={() => setCurrentMonth(new Date(currentMonth.setMonth(currentMonth.getMonth() + 1)))}>
          <ChevronRight size={20} color="#FFF" />
        </Pressable>
      </View>
    );
  };

  const renderDays = () => {
    const days = [];
    const totalDays = daysInMonth(currentMonth.getFullYear(), currentMonth.getMonth());
    const startDay = firstDayOfMonth(currentMonth.getFullYear(), currentMonth.getMonth());

    // Padding for first week
    for (let i = 0; i < startDay; i++) {
      days.push(<View key={`pad-${i}`} style={styles.dayBox} />);
    }

    for (let d = 1; d <= totalDays; d++) {
      const dateStr = `${currentMonth.getFullYear()}-${String(currentMonth.getMonth() + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const isSelected = value === dateStr;
      const isToday = new Date().toISOString().split('T')[0] === dateStr;

      days.push(
        <Pressable
          key={d}
          onPress={() => onChange(dateStr)}
          style={[styles.dayBox, isSelected && styles.selectedDay, isToday && !isSelected && styles.todayDay]}
        >
          <Text style={[styles.dayText, isSelected && styles.selectedDayText]}>{d}</Text>
        </Pressable>
      );
    }
    return days;
  };

  return (
    <View style={styles.container}>
      {renderHeader()}
      <View style={styles.weekdays}>
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
          <Text key={i} style={styles.weekdayText}>{d}</Text>
        ))}
      </View>
      <View style={styles.daysGrid}>{renderDays()}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  monthText: {
    color: '#FFF',
    fontWeight: 'bold',
    fontSize: 16,
  },
  weekdays: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 8,
  },
  weekdayText: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 12,
    width: 32,
    textAlign: 'center',
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayBox: {
    width: '14.28%',
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
  },
  dayText: {
    color: '#FFF',
    fontSize: 14,
  },
  selectedDay: {
    backgroundColor: COLORS.accent,
  },
  selectedDayText: {
    fontWeight: 'bold',
  },
  todayDay: {
    borderWidth: 1,
    borderColor: 'rgba(139,92,246,0.3)',
  },
});
