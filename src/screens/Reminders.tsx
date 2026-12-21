import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, TextInput, Platform, Alert, FlatList } from 'react-native';
import { Bell, Plus, Trash2, Clock, Calendar, ChevronLeft, CheckCircle2 } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import * as Notifications from 'expo-notifications';
import DateTimePicker from '@react-native-community/datetimepicker';
import Animated, { FadeInUp, FadeInRight } from 'react-native-reanimated';
import { base44 } from '../api/base44Client';
import { COLORS, SPACING } from '../theme';
import BottomSheet from '../components/lifeos/BottomSheet';
import EmptyState from '../components/lifeos/EmptyState';
import { showToast } from '../components/lifeos/Toast';

export default function Reminders() {
  const navigation = useNavigation<any>();
  const [reminders, setReminders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const [title, setTitle] = useState("");
  // Default to 1 hour from now so it's never immediately in the past
  const [date, setDate] = useState(() => { const d = new Date(); d.setHours(d.getHours() + 1); d.setSeconds(0); d.setMilliseconds(0); return d; });
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [leadMinutes, setLeadMinutes] = useState("10");

  useEffect(() => {
    loadReminders();
  }, []);

  const loadReminders = async () => {
    try {
      const list = await base44.entities.Reminder.list("-created_date");
      setReminders(list);
    } finally {
      setLoading(false);
    }
  };

  const onDateChange = (event: any, selectedDate?: Date) => {
    setShowDatePicker(false);
    if (selectedDate) {
      const newDate = new Date(date);
      newDate.setFullYear(selectedDate.getFullYear());
      newDate.setMonth(selectedDate.getMonth());
      newDate.setDate(selectedDate.getDate());
      setDate(newDate);
    }
  };

  const onTimeChange = (event: any, selectedTime?: Date) => {
    setShowTimePicker(false);
    if (selectedTime) {
      const newDate = new Date(date);
      newDate.setHours(selectedTime.getHours());
      newDate.setMinutes(selectedTime.getMinutes());
      setDate(newDate);
    }
  };

  const handleAddReminder = async () => {
    if (!title.trim()) {
      Alert.alert('Missing Info', 'Please enter a title.');
      return;
    }

    const leadMins = parseInt(leadMinutes) || 0;
    const triggerDate = new Date(date.getTime() - leadMins * 60000);
    triggerDate.setSeconds(0);
    triggerDate.setMilliseconds(0);

    if (triggerDate <= new Date()) {
      Alert.alert('Past Time', 'The reminder time is in the past. Please pick a future time.');
      return;
    }

    try {
      let notificationId: string | null = null;

      if (Platform.OS !== 'web') {
        // Check / request notification permission before scheduling
        const { status } = await Notifications.getPermissionsAsync();
        let finalStatus = status;
        if (status !== 'granted') {
          const { status: asked } = await Notifications.requestPermissionsAsync();
          finalStatus = asked;
        }
        if (finalStatus !== 'granted') {
          Alert.alert('Permission Denied', 'Enable notifications in Settings to use reminders.');
          return;
        }

        console.log('Scheduling reminder for:', triggerDate.toString());
        notificationId = await Notifications.scheduleNotificationAsync({
          content: {
            title: `🔔 ${title}`,
            body: leadMins > 0
              ? `Due at ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} (${leadMins} min warning)`
              : `Due now: ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
            sound: 'default',
            priority: Notifications.AndroidNotificationPriority.HIGH,
            data: { type: 'reminder' },
            // channelId MUST be in content for Android, not in trigger
            ...(Platform.OS === 'android' ? { channelId: 'default' } : {}),
          },
          trigger: {
            // DATE type = fires once at a specific timestamp
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: triggerDate,
          } as any,
        });
        console.log('✅ Reminder scheduled, ID:', notificationId);
      }

      const next1h = new Date(); next1h.setHours(next1h.getHours() + 1); next1h.setSeconds(0);
      const created = await base44.entities.Reminder.create({
        title: title.trim(),
        remind_at: date.toISOString(),
        notification_id: notificationId,
        status: 'active',
      });

      setReminders(prev => [created, ...prev]);
      setModalOpen(false);
      setTitle('');
      setDate(next1h);
      setLeadMinutes('10');
      showToast({ message: `Reminder set for ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true })}`, type: 'success', title: '🔔 Reminder Scheduled' });
    } catch (err: any) {
      console.error('Reminder scheduling error:', err);
      Alert.alert('Error', `Could not schedule reminder: ${err.message || 'Unknown error'}`);
    }
  };

  const handleDelete = async (id: string, notificationId?: string) => {
    if (notificationId) {
      await Notifications.cancelScheduledNotificationAsync(notificationId);
    }
    await base44.entities.Reminder.delete(id);
    setReminders(prev => prev.filter(r => r.id !== id));
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backBtn}>
          <ChevronLeft size={24} color="#FFF" />
        </Pressable>
        <Text style={styles.headerTitle}>Reminders</Text>
        <Pressable onPress={() => setModalOpen(true)} style={styles.addBtn}>
          <Plus size={20} color={COLORS.accent} />
        </Pressable>
      </View>

      <FlatList
        data={reminders}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.listContent}
        renderItem={({ item, index }) => {
          const isPast = new Date(item.remind_at) < new Date();
          return (
            <Animated.View
              entering={Platform.OS !== 'web' ? FadeInRight.delay(index * 50) : undefined}
              style={[styles.reminderCard, isPast && styles.reminderCardPast]}
            >
              <View style={[styles.reminderIconBox, isPast && { backgroundColor: 'rgba(255,255,255,0.05)' }]}>
                {isPast
                  ? <CheckCircle2 size={18} color="rgba(255,255,255,0.2)" />
                  : <Bell size={18} color={COLORS.accent} />}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.reminderTitle, isPast && { color: 'rgba(183,186,212,0.5)' }]}>
                  {item.title}
                </Text>
                <Text style={styles.reminderTime}>
                  {isPast ? '✓ ' : ''}
                  {new Date(item.remind_at).toLocaleString([], { dateStyle: 'medium', hour: '2-digit', minute: '2-digit', hour12: true })}
                </Text>
              </View>
              <Pressable onPress={() => handleDelete(item.id, item.notification_id)} style={styles.deleteBtn}>
                <Trash2 size={16} color={isPast ? 'rgba(255,255,255,0.2)' : '#ef4444'} />
              </Pressable>
            </Animated.View>
          );
        }}
        ListEmptyComponent={
          <EmptyState
            title="No reminders set."
            subtitle="Add a reminder so you don't forget!"
            actionLabel="Add First Reminder"
            onAction={() => setModalOpen(true)}
          />
        }
      />

      <BottomSheet open={modalOpen} onClose={() => setModalOpen(false)} title="New Reminder">
        <TextInput
          style={styles.input}
          placeholder="What should I remind you about?"
          placeholderTextColor="rgba(255,255,255,0.3)"
          value={title}
          onChangeText={setTitle}
        />

        <View style={styles.row}>
          {Platform.OS === 'web' ? (
            <>
              <View style={{ flex: 1 }}>
                <Text style={styles.inputLabel}>Date</Text>
                <TextInput
                  style={styles.input}
                  {...({ type: 'date' } as any)}
                  value={date.toISOString().split('T')[0]}
                  onChangeText={(val) => {
                    const newDate = new Date(date);
                    const [y, m, d] = val.split('-').map(Number);
                    newDate.setFullYear(y);
                    newDate.setMonth(m - 1);
                    newDate.setDate(d);
                    setDate(newDate);
                  }}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.inputLabel}>Time</Text>
                <TextInput
                  style={styles.input}
                  {...({ type: 'time' } as any)}
                  value={date.toTimeString().slice(0, 5)}
                  onChangeText={(val) => {
                    const newDate = new Date(date);
                    const [h, m] = val.split(':').map(Number);
                    newDate.setHours(h);
                    newDate.setMinutes(m);
                    setDate(newDate);
                  }}
                />
              </View>
            </>
          ) : (
            <>
              <Pressable onPress={() => setShowDatePicker(true)} style={[styles.pickerBtn, { flex: 1 }]}>
                <Calendar size={16} color="rgba(255,255,255,0.4)" />
                <Text style={styles.pickerBtnText}>{date.toLocaleDateString()}</Text>
              </Pressable>

              <Pressable onPress={() => setShowTimePicker(true)} style={[styles.pickerBtn, { flex: 1 }]}>
                <Clock size={16} color="rgba(255,255,255,0.4)" />
                <Text style={styles.pickerBtnText}>{date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true })}</Text>
              </Pressable>
            </>
          )}
        </View>

        {Platform.OS !== 'web' && showDatePicker && (
          <DateTimePicker
            value={date}
            mode="date"
            display="default"
            onChange={onDateChange}
            minimumDate={new Date()}
          />
        )}

        {Platform.OS !== 'web' && showTimePicker && (
          <DateTimePicker
            value={date}
            mode="time"
            display="default"
            is24Hour={false}
            onChange={onTimeChange}
          />
        )}

        <Text style={[styles.inputLabel, { marginTop: 16 }]}>Remind me X mins before</Text>
        <TextInput
          style={styles.input}
          placeholder="10"
          placeholderTextColor="rgba(255,255,255,0.2)"
          value={leadMinutes}
          onChangeText={setLeadMinutes}
          keyboardType="numeric"
        />

        <Pressable onPress={handleAddReminder} style={styles.saveBtn}>
          <Text style={styles.saveBtnText}>Schedule Reminder</Text>
        </Pressable>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    paddingTop: 60,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  backBtn: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#FFF',
  },
  addBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(227,168,87,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    padding: 16,
  },
  reminderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 20,
    backgroundColor: '#1A1B38',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    marginBottom: 12,
    gap: 12,
  },
  reminderCardPast: {
    opacity: 0.5,
    borderColor: 'rgba(255,255,255,0.03)',
  },
  reminderIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(227,168,87,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  reminderTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FFF',
  },
  reminderTime: {
    fontSize: 12,
    color: '#6B6E92',
    marginTop: 2,
  },
  deleteBtn: {
    padding: 8,
  },
  emptyBox: {
    padding: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    color: 'rgba(255,255,255,0.2)',
    marginTop: 16,
    fontSize: 14,
  },
  quickAddBtn: {
    marginTop: 24,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(167,139,250,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(167,139,250,0.2)',
  },
  quickAddBtnText: {
    color: COLORS.accent,
    fontWeight: 'bold',
  },
  input: {
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 12,
    padding: 14,
    color: '#FFF',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  inputLabel: {
    fontSize: 10,
    fontWeight: '900',
    color: 'rgba(183,186,212,0.5)',
    textTransform: 'uppercase',
    marginBottom: 8,
    marginLeft: 4,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  pickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  pickerBtnText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '600',
  },
  saveBtn: {
    backgroundColor: COLORS.accent,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 16,
  },
  saveBtnText: {
    color: '#0B0C0E',
    fontWeight: '900',
  }
});
