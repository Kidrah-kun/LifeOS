import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, TextInput, Platform } from 'react-native';
import Animated, { FadeInUp, FadeIn } from 'react-native-reanimated';
import { Plus, ChevronLeft, Trash2, Calendar, Trophy, BookOpen, Briefcase, Heart, Star } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { base44 } from '../api/base44Client';
import { COLORS } from '../theme';
import BottomSheet from '../components/lifeos/BottomSheet';
import EmptyState from '../components/lifeos/EmptyState';

const EVENT_TYPES = [
  { id: 'exam',     label: 'Exam',     emoji: '📝', color: '#ef4444' },
  { id: 'deadline', label: 'Deadline', emoji: '⏰', color: '#fbbf24' },
  { id: 'event',    label: 'Event',    emoji: '🎉', color: '#a78bfa' },
  { id: 'goal',     label: 'Goal',     emoji: '🎯', color: '#34d399' },
  { id: 'travel',   label: 'Travel',   emoji: '✈️', color: '#60a5fa' },
  { id: 'other',    label: 'Other',    emoji: '📌', color: '#94a3b8' },
];

function getCountdown(dateStr: string) {
  const target = new Date(dateStr + 'T00:00:00');
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const diff = target.getTime() - now.getTime();
  const days = Math.round(diff / 86400000);
  return days;
}

function urgencyColor(days: number) {
  if (days < 0) return '#6b7280';
  if (days <= 3) return '#ef4444';
  if (days <= 7) return '#fbbf24';
  if (days <= 14) return '#fb923c';
  return '#34d399';
}

export default function Events() {
  const navigation = useNavigation<any>();
  const [events, setEvents] = useState<any[]>([]);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [type, setType] = useState('exam');
  const [notes, setNotes] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);

  useEffect(() => {
    loadEvents();
  }, []);

  const loadEvents = async () => {
    const data = await base44.entities.Event.list('-date', 100);
    setEvents(data);
  };

  const openCreate = () => {
    setEditingId(null);
    setName(''); setDate(''); setType('exam'); setNotes('');
    setSheetOpen(true);
  };

  const openEdit = (ev: any) => {
    setEditingId(ev.id);
    setName(ev.name); setDate(ev.date); setType(ev.type || 'exam'); setNotes(ev.notes || '');
    setSheetOpen(true);
  };

  const save = async () => {
    if (!name.trim() || !date) return;
    const data = { name: name.trim(), date, type, notes: notes.trim() };
    if (editingId) {
      await base44.entities.Event.update(editingId, data);
      setEvents(prev => prev.map(e => e.id === editingId ? { ...e, ...data } : e));
    } else {
      const created = await base44.entities.Event.create(data);
      setEvents(prev => [created, ...prev]);
    }
    setSheetOpen(false);
  };

  const remove = async (id: string) => {
    await base44.entities.Event.delete(id);
    setEvents(prev => prev.filter(e => e.id !== id));
    setSheetOpen(false);
  };

  // Sort: upcoming first, then past
  const sorted = [...events].sort((a, b) => {
    const da = getCountdown(a.date), db = getCountdown(b.date);
    if (da >= 0 && db >= 0) return da - db;
    if (da >= 0) return -1;
    if (db >= 0) return 1;
    return db - da;
  });

  const upcoming = sorted.filter(e => getCountdown(e.date) >= 0);
  const past = sorted.filter(e => getCountdown(e.date) < 0);

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Header */}
        <Animated.View entering={Platform.OS !== 'web' ? FadeInUp : undefined} style={styles.header}>
          <Pressable onPress={() => navigation.goBack()} style={styles.backBtn}>
            <ChevronLeft size={20} color="#FFF" />
          </Pressable>
          <View>
            <Text style={styles.headerTitle}>Countdowns</Text>
            <Text style={styles.headerSub}>{upcoming.length} upcoming · {past.length} past</Text>
          </View>
          <Pressable onPress={openCreate} style={styles.addBtn}>
            <Plus size={20} color="#FFF" />
          </Pressable>
        </Animated.View>

        {/* Next Big Event Hero */}
        {upcoming.length > 0 && (() => {
          const next = upcoming[0];
          const days = getCountdown(next.date);
          const evType = EVENT_TYPES.find(t => t.id === next.type) || EVENT_TYPES[0];
          return (
            <Animated.View entering={Platform.OS !== 'web' ? FadeInUp.delay(60) : undefined}
              style={[styles.heroCard, { borderColor: evType.color + '40' }]}>
              <View style={[styles.heroBadge, { backgroundColor: evType.color + '20' }]}>
                <Text style={styles.heroBadgeText}>{evType.emoji} {evType.label}</Text>
              </View>
              <Text style={styles.heroName}>{next.name}</Text>
              <Text style={[styles.heroDays, { color: urgencyColor(days) }]}>
                {days === 0 ? 'TODAY!' : days === 1 ? '1 day left' : `${days} days left`}
              </Text>
              <Text style={styles.heroDate}>
                {new Date(next.date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
              </Text>
              {next.notes ? <Text style={styles.heroNotes}>{next.notes}</Text> : null}

              {/* Urgency bar */}
              <View style={styles.urgencyBarBg}>
                <View style={[styles.urgencyBarFill, {
                  width: `${Math.max(0, Math.min(100, 100 - (days / 30) * 100))}%`,
                  backgroundColor: urgencyColor(days)
                }]} />
              </View>
            </Animated.View>
          );
        })()}

        {/* All Upcoming */}
        {upcoming.length > 1 && (
          <View style={{ marginTop: 8 }}>
            <Text style={styles.sectionLabel}>UPCOMING</Text>
            {upcoming.slice(1).map((ev, i) => {
              const days = getCountdown(ev.date);
              const evType = EVENT_TYPES.find(t => t.id === ev.type) || EVENT_TYPES[0];
              return (
                <Pressable key={ev.id} onPress={() => openEdit(ev)}
                  style={[styles.eventCard, { borderLeftColor: evType.color }]}>
                  <View style={styles.eventCardLeft}>
                    <Text style={styles.eventEmoji}>{evType.emoji}</Text>
                    <View>
                      <Text style={styles.eventName}>{ev.name}</Text>
                      <Text style={styles.eventDate}>
                        {new Date(ev.date + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </Text>
                    </View>
                  </View>
                  <View style={[styles.daysChip, { backgroundColor: urgencyColor(days) + '20' }]}>
                    <Text style={[styles.daysChipText, { color: urgencyColor(days) }]}>
                      {days === 0 ? 'Today' : `${days}d`}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}

        {/* Empty state */}
        {events.length === 0 && (
          <EmptyState
            title="No Events Yet"
            subtitle="Add your exams, deadlines and goals"
            actionLabel="+ Add First Event"
            onAction={openCreate}
          />
        )}

        {/* Past Events */}
        {past.length > 0 && (
          <View style={{ marginTop: 24 }}>
            <Text style={styles.sectionLabel}>PAST</Text>
            {past.slice(0, 5).map(ev => {
              const evType = EVENT_TYPES.find(t => t.id === ev.type) || EVENT_TYPES[0];
              return (
                <Pressable key={ev.id} onPress={() => openEdit(ev)}
                  style={[styles.eventCard, { borderLeftColor: '#374151', opacity: 0.5 }]}>
                  <View style={styles.eventCardLeft}>
                    <Text style={styles.eventEmoji}>{evType.emoji}</Text>
                    <View>
                      <Text style={[styles.eventName, { textDecorationLine: 'line-through', color: '#6B6E92' }]}>{ev.name}</Text>
                      <Text style={styles.eventDate}>{new Date(ev.date + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</Text>
                    </View>
                  </View>
                  <Text style={{ fontSize: 10, color: 'rgba(183,186,212,0.5)' }}>Done</Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Create/Edit Sheet */}
      <BottomSheet open={sheetOpen} onClose={() => setSheetOpen(false)} title={editingId ? 'Edit Event' : 'New Countdown'}>
        <ScrollView showsVerticalScrollIndicator={false}>
          <Text style={styles.formLabel}>EVENT NAME</Text>
          <TextInput style={styles.input} placeholder="e.g. DSA Final Exam" placeholderTextColor="rgba(255,255,255,0.3)"
            value={name} onChangeText={setName} />

          <Text style={styles.formLabel}>DATE (YYYY-MM-DD)</Text>
          <TextInput style={styles.input} placeholder="2026-06-15" placeholderTextColor="rgba(255,255,255,0.3)"
            value={date} onChangeText={setDate} keyboardType="numbers-and-punctuation" />

          <Text style={styles.formLabel}>TYPE</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {EVENT_TYPES.map(t => (
                <Pressable key={t.id} onPress={() => setType(t.id)}
                  style={[styles.typeBtn, type === t.id && { backgroundColor: t.color + '20', borderColor: t.color }]}>
                  <Text style={{ fontSize: 16 }}>{t.emoji}</Text>
                  <Text style={[styles.typeBtnLabel, type === t.id && { color: t.color }]}>{t.label}</Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>

          <Text style={styles.formLabel}>NOTES (OPTIONAL)</Text>
          <TextInput style={[styles.input, { height: 72, textAlignVertical: 'top' }]}
            placeholder="Chapters covered, location, etc." placeholderTextColor="rgba(255,255,255,0.3)"
            value={notes} onChangeText={setNotes} multiline />

          <View style={{ flexDirection: 'row', gap: 12, marginTop: 8, marginBottom: 40 }}>
            {editingId && (
              <Pressable onPress={() => remove(editingId)} style={styles.deleteBtn}>
                <Trash2 size={16} color="#ef4444" />
              </Pressable>
            )}
            <Pressable onPress={save} style={styles.saveBtn}>
              <Text style={styles.saveBtnText}>{editingId ? 'Save Changes' : 'Add Countdown'}</Text>
            </Pressable>
          </View>
        </ScrollView>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scroll: { padding: 20, paddingTop: 60, paddingBottom: 40 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 28 },
  backBtn: { width: 40, height: 40, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 22, fontWeight: '900', color: '#FFF' },
  headerSub: { fontSize: 12, color: '#6B6E92', marginTop: 2 },
  addBtn: { width: 40, height: 40, borderRadius: 14, backgroundColor: COLORS.accent, alignItems: 'center', justifyContent: 'center' },
  heroCard: { backgroundColor: '#1A1B38', borderRadius: 28, padding: 24, borderWidth: 1, marginBottom: 20 },
  heroBadge: { alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 20, marginBottom: 12 },
  heroBadgeText: { fontSize: 12, fontWeight: 'bold', color: '#FFF' },
  heroName: { fontSize: 22, fontWeight: '900', color: '#FFF', marginBottom: 8 },
  heroDays: { fontSize: 48, fontWeight: '900', letterSpacing: -1, marginBottom: 4 },
  heroDate: { fontSize: 13, color: '#6B6E92', marginBottom: 12 },
  heroNotes: { fontSize: 12, color: 'rgba(183,186,212,0.5)', marginBottom: 12 },
  urgencyBarBg: { height: 6, backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 3, overflow: 'hidden' },
  urgencyBarFill: { height: '100%', borderRadius: 3 },
  sectionLabel: { fontSize: 10, fontWeight: '900', color: 'rgba(255,255,255,0.25)', letterSpacing: 1, marginBottom: 12 },
  eventCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#1A1B38', borderRadius: 16, padding: 16, marginBottom: 8, borderLeftWidth: 3 },
  eventCardLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  eventEmoji: { fontSize: 22 },
  eventName: { fontSize: 14, fontWeight: 'bold', color: '#FFF' },
  eventDate: { fontSize: 11, color: '#6B6E92', marginTop: 2 },
  daysChip: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 20 },
  daysChipText: { fontSize: 12, fontWeight: '900' },
  empty: { alignItems: 'center', paddingTop: 60 },
  emptyTitle: { fontSize: 18, fontWeight: 'bold', color: '#FFF' },
  emptySub: { fontSize: 13, color: 'rgba(183,186,212,0.5)', marginTop: 4 },
  emptyBtn: { marginTop: 20, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 14, backgroundColor: 'rgba(167,139,250,0.15)', borderWidth: 1, borderColor: 'rgba(167,139,250,0.3)' },
  emptyBtnText: { color: COLORS.accent, fontWeight: 'bold', fontSize: 14 },
  formLabel: { fontSize: 10, fontWeight: '900', color: 'rgba(183,186,212,0.5)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 },
  input: { width: '100%', borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, color: '#FFF', backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', fontSize: 14, marginBottom: 20 },
  typeBtn: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 14, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)', backgroundColor: '#1A1B38', alignItems: 'center', gap: 4 },
  typeBtnLabel: { fontSize: 10, fontWeight: '900', color: '#6B6E92', textTransform: 'uppercase' },
  deleteBtn: { width: 52, height: 52, borderRadius: 14, backgroundColor: 'rgba(239,68,68,0.08)', borderWidth: 1, borderColor: 'rgba(239,68,68,0.2)', alignItems: 'center', justifyContent: 'center' },
  saveBtn: { flex: 1, height: 52, borderRadius: 14, backgroundColor: COLORS.accent, alignItems: 'center', justifyContent: 'center' },
  saveBtnText: { color: '#0B0C0E', fontWeight: '900', fontSize: 15 },
});
