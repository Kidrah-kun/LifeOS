import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, Pressable, Platform, Keyboard } from 'react-native';
import { Search, Zap, Bell, Flame, MessageSquare, CornerDownLeft, Map } from 'lucide-react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useNavigation } from '@react-navigation/native';
import * as Notifications from 'expo-notifications';
import { COLORS, SPACING, NEU_CARD, GLASS_CARD, RADIUS } from '../../theme';
import { base44 } from '../../api/base44Client';

interface QuickCommandProps {
  onActionComplete: () => void;
}

export default function QuickCommand({ onActionComplete }: QuickCommandProps) {
  const navigation = useNavigation<any>();
  const [input, setInput] = useState('');
  const [results, setResults] = useState<any[]>([]);

  const handleSearch = (text: string) => {
    setInput(text);
    if (!text.trim()) { setResults([]); return; }

    const suggestions = [
      { type: 'task',     label: `Add Task: ${text.replace(/^\/task\s+/, '')}`,     icon: Zap,          color: COLORS.accent, cmd: '/task' },
      { type: 'reminder', label: `Remind me: ${text.replace(/^\/remind\s+/, '')}`, icon: Bell,         color: COLORS.accent, cmd: '/remind' },
      { type: 'go',       label: `Go to: ${text.replace(/^\/go\s+/, '')}`,         icon: Map,          color: COLORS.textMuted, cmd: '/go' },
      { type: 'ai',       label: `Ask AI: ${text.replace(/^\/ai\s+/, '')}`,        icon: MessageSquare,color: COLORS.textMuted, cmd: '/ai' },
    ];

    const filtered = text.startsWith('/')
      ? suggestions.filter(s => text.startsWith(s.cmd))
      : suggestions;

    setResults(filtered);
  };

  const handleAction = async (item: any) => {
    const cleanInput = input.replace(item.cmd || '', '').trim();

    if (item.type === 'go') {
      const routes: any = { focus: 'Focus', health: 'Health', habits: 'Habits', reminders: 'Reminders', stats: 'Stats', chat: 'Intelligence' };
      navigation.navigate(routes[cleanInput.toLowerCase()] || 'Dashboard');
    } else if (item.type === 'ai') {
      navigation.navigate('Intelligence', { initialMessage: cleanInput });
    } else if (item.type === 'task') {
      if (!cleanInput) return;
      await base44.entities.Task.create({ title: cleanInput, priority: 'must', status: 'pending' });
    } else if (item.type === 'reminder') {
      if (!cleanInput) return;
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      tomorrow.setHours(9, 0, 0, 0);
      let notificationId = null;
      if (Platform.OS !== 'web') {
        notificationId = await Notifications.scheduleNotificationAsync({
          content: { title: `Reminder: ${cleanInput}`, body: 'Scheduled from Command Bar', data: { type: 'reminder' } },
          trigger: { date: tomorrow, channelId: 'default' } as any,
        });
      }
      await base44.entities.Reminder.create({ title: cleanInput, remind_at: tomorrow.toISOString(), notification_id: notificationId, status: 'active' });
    }

    setInput(''); setResults([]);
    Keyboard.dismiss();
    onActionComplete();
  };

  return (
    <View style={styles.container}>
      {/* Glass search bar */}
      <View style={styles.searchBar}>
        <Search size={16} color={COLORS.textMuted} style={{ marginRight: 10 }} />
        <TextInput
          style={styles.input}
          placeholder="Command  /task  /remind  /go  /ai"
          placeholderTextColor={COLORS.textMuted}
          value={input}
          onChangeText={handleSearch}
          autoCapitalize="none"
        />
        {input.length > 0 && (
          <View style={styles.shortcutHint}>
            <CornerDownLeft size={9} color={COLORS.textMuted} />
            <Text style={styles.shortcutText}>Enter</Text>
          </View>
        )}
      </View>

      {results.length > 0 && (
        <Animated.View entering={FadeIn} exiting={FadeOut} style={styles.resultsBox}>
          {results.map((item, i) => (
            <Pressable
              key={i}
              onPress={() => handleAction(item)}
              style={({ pressed }) => [styles.resultItem, pressed && { backgroundColor: 'rgba(255,255,255,0.05)' }]}
            >
              <View style={[styles.iconCircle, { backgroundColor: `${item.color}18`, borderColor: `${item.color}30` }]}>
                <item.icon size={13} color={item.color} />
              </View>
              <Text style={styles.resultLabel}>{item.label}</Text>
              <Text style={[styles.actionHint, { color: item.color }]}>→</Text>
            </Pressable>
          ))}
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    zIndex: 100,
    marginBottom: 24,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingHorizontal: 16,
    height: 50,
  },
  input: {
    flex: 1,
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '500',
  },
  shortcutHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  shortcutText: {
    fontSize: 8,
    fontWeight: '700',
    color: COLORS.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  resultsBox: {
    marginTop: 6,
    backgroundColor: COLORS.elevated,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 6,
  },
  resultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: RADIUS.sm,
    gap: 10,
  },
  iconCircle: {
    width: 28,
    height: 28,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultLabel: {
    flex: 1,
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '500',
  },
  actionHint: {
    fontSize: 14,
    fontWeight: '700',
  },
});
