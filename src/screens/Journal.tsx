import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, TextInput } from 'react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { ChevronLeft, ChevronRight, Save, ArrowLeft } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { base44 } from '../api/base44Client';
import { COLORS } from '../theme';
import { getGroqApiKey } from '../api/groq';
import EmptyState from '../components/lifeos/EmptyState';
import JournalHeatmap from '../components/lifeos/JournalHeatmap';

export default function Journal() {
  const navigation = useNavigation<any>();
  const [entries, setEntries] = useState<any[]>([]);
  const [currentDate, setCurrentDate] = useState(new Date().toISOString().split("T")[0]);
  const [saving, setSaving] = useState(false);

  const [thought, setThought] = useState("");
  const [wentWell, setWentWell] = useState("");
  const [wasted, setWasted] = useState("");
  const [currentEntry, setCurrentEntry] = useState<any>(null);

  useEffect(() => { loadEntries(); }, []);

  useEffect(() => {
    if (!entries || !Array.isArray(entries)) return;
    const entry = entries.find(e => e.date === currentDate);
    if (entry) {
      setCurrentEntry(entry);
      setThought(entry.thought || "");
      setWentWell(entry.went_well || "");
      setWasted(entry.wasted || "");
    } else {
      setCurrentEntry(null); setThought(""); setWentWell(""); setWasted("");
    }
  }, [currentDate, entries]);

  const loadEntries = async () => {
    try {
      const data = await base44.entities.JournalEntry.list("-date", 200);
      setEntries(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Failed to load journal entries", error);
      setEntries([]);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    let moodScore = 3; // default neutral
    const combinedText = [thought, wentWell, wasted].join(" ").trim();
    
    if (combinedText.length > 5) {
      try {
        const apiKey = await getGroqApiKey();
        if (apiKey) {
          const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${apiKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              model: "llama-3.2-11b-vision-preview",
              messages: [{
                role: "system",
                content: "Analyze the emotional tone of the user's journal entry. Return ONLY a single integer from 1 to 5 representing the mood. 1=Very Sad/Frustrated, 2=Sad/Unmotivated, 3=Neutral/Okay, 4=Happy/Productive, 5=Very Happy/Excellent. Do not return any other text, just the integer."
              }, {
                role: "user",
                content: combinedText
              }],
              max_tokens: 5,
              temperature: 0.1
            })
          });
          if (res.ok) {
            const json = await res.json();
            const reply = json.choices?.[0]?.message?.content?.trim() || "";
            const parsed = parseInt(reply.match(/\d/)?.[0] || "3", 10);
            if (!isNaN(parsed) && parsed >= 1 && parsed <= 5) {
              moodScore = parsed;
            }
          }
        }
      } catch (e) {
        console.warn("Mood inference failed", e);
      }
    }

    const data = { date: currentDate, thought: thought || undefined, went_well: wentWell || undefined, wasted: wasted || undefined, mood: moodScore };
    if (currentEntry) {
      await base44.entities.JournalEntry.update(currentEntry.id, data);
      setEntries(prev => prev.map(e => e.id === currentEntry.id ? { ...e, ...data } : e));
    } else {
      const created = await base44.entities.JournalEntry.create(data);
      setEntries(prev => [created, ...prev]);
    }
    setSaving(false);
  };

  const navigateDate = (dir: number) => {
    const d = new Date(currentDate); d.setDate(d.getDate() + dir);
    setCurrentDate(d.toISOString().split("T")[0]);
  };

  const formatDate = (dateStr: string) => {
    try {
      if (!dateStr) return "Unknown Date";
      const d = new Date(dateStr + "T12:00:00");
      if (isNaN(d.getTime())) return "Invalid Date";
      return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
    } catch {
      return "Invalid Date";
    }
  };

  const formatDatePast = (dateStr: string) => {
    try {
      if (!dateStr) return "Unknown Date";
      const d = new Date(dateStr + "T12:00:00");
      if (isNaN(d.getTime())) return "Invalid Date";
      return d.toLocaleDateString("en-US", { month: "short", day: "numeric", weekday: "short" });
    } catch {
      return "Invalid Date";
    }
  };

  const isToday = currentDate === new Date().toISOString().split("T")[0];
  const wordCount = [thought, wentWell, wasted].map(v => v || "").join(" ").trim().split(/\s+/).filter(Boolean).length;

  const validEntries = entries.filter(e => e.thought || e.went_well || e.wasted);

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        
        <Animated.View entering={FadeInUp} style={styles.header}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Pressable onPress={() => navigation.goBack()} style={styles.backBtn}>
              <ArrowLeft size={18} color="#FFF" />
            </Pressable>
            <View>
              <Text style={styles.headerTitle}>Journal</Text>
              <Text style={styles.headerSub}>{entries.length} entries · {wordCount} words today</Text>
            </View>
          </View>
        </Animated.View>

        <Animated.View entering={FadeInUp.delay(50)} style={styles.dateNav}>
          <Pressable onPress={() => navigateDate(-1)} style={styles.dateBtn}>
            <ChevronLeft size={16} color="#FFF" />
          </Pressable>
          <View style={{ alignItems: 'center' }}>
            <Text style={styles.dateText}>{formatDate(currentDate)}</Text>
            {isToday && <Text style={styles.todayText}>Today</Text>}
            {currentEntry && <Text style={styles.savedText}>Entry saved ✓</Text>}
          </View>
          <Pressable onPress={() => navigateDate(1)} disabled={isToday} style={[styles.dateBtn, { opacity: isToday ? 0.3 : 1 }]}>
            <ChevronRight size={16} color="#FFF" />
          </Pressable>
        </Animated.View>

        {/* GitHub Style Contribution Graph / Heatmap */}
        <Animated.View entering={FadeInUp.delay(65)}>
          <JournalHeatmap
            entries={entries}
            currentDate={currentDate}
            onSelectDate={(selectedDate) => setCurrentDate(selectedDate)}
          />
        </Animated.View>

        <View style={[styles.sectionCard, { borderColor: `${COLORS.primary}40` }]}>
          <View style={[styles.sectionHeader, { backgroundColor: `${COLORS.primary}15` }]}>
            <Text style={{ fontSize: 16, marginRight: 8 }}>💭</Text>
            <Text style={[styles.sectionTitle, { color: COLORS.primary }]}>Note to self</Text>
          </View>
          <TextInput
            style={styles.input}
            value={thought}
            onChangeText={setThought}
            placeholder="What's on your mind today?"
            placeholderTextColor="rgba(255,255,255,0.2)"
            multiline
          />
          {Boolean(thought && thought.trim().length > 0) && (
            <View style={styles.wordCountBar}>
              <Text style={styles.wordCountText}>{thought.trim().split(/\s+/).filter(Boolean).length} words</Text>
            </View>
          )}
        </View>

        <View style={[styles.sectionCard, { borderColor: `${COLORS.accent}40` }]}>
          <View style={[styles.sectionHeader, { backgroundColor: `${COLORS.accent}15` }]}>
            <Text style={{ fontSize: 16, marginRight: 8 }}>✅</Text>
            <Text style={[styles.sectionTitle, { color: COLORS.accent }]}>What Went Well</Text>
          </View>
          <TextInput
            style={styles.input}
            value={wentWell}
            onChangeText={setWentWell}
            placeholder="Start typing..."
            placeholderTextColor="rgba(255,255,255,0.2)"
            multiline
          />
          {Boolean(wentWell && wentWell.trim().length > 0) && (
            <View style={styles.wordCountBar}>
              <Text style={styles.wordCountText}>{wentWell.trim().split(/\s+/).filter(Boolean).length} words</Text>
            </View>
          )}
        </View>

        <View style={[styles.sectionCard, { borderColor: `#f9731640` }]}>
          <View style={[styles.sectionHeader, { backgroundColor: `#f9731615` }]}>
            <Text style={{ fontSize: 16, marginRight: 8 }}>⚠️</Text>
            <Text style={[styles.sectionTitle, { color: '#f97316' }]}>What Was Wasted</Text>
          </View>
          <TextInput
            style={styles.input}
            value={wasted}
            onChangeText={setWasted}
            placeholder="Start typing..."
            placeholderTextColor="rgba(255,255,255,0.2)"
            multiline
          />
          {Boolean(wasted && wasted.trim().length > 0) && (
            <View style={styles.wordCountBar}>
              <Text style={styles.wordCountText}>{wasted.trim().split(/\s+/).filter(Boolean).length} words</Text>
            </View>
          )}
        </View>

        <Animated.View entering={FadeInUp.delay(250)}>
          <Pressable onPress={handleSave} disabled={saving} style={[styles.saveBtn, saving && { opacity: 0.6 }]}>
            <Save size={18} color="#FFF" style={{ marginRight: 8 }} />
            <Text style={styles.saveBtnText}>{saving ? "Saving..." : currentEntry ? "Update Entry" : "Save Entry"}</Text>
          </Pressable>
        </Animated.View>

        {/* Past Entries */}
        {validEntries.length > 0 ? (
          <Animated.View entering={FadeInUp.delay(300)} style={{ marginTop: 24 }}>
            <Text style={styles.pastTitle}>PAST ENTRIES</Text>
            {validEntries.slice(0, 7).map((entry, i) => {
              if (!entry) return null;
              const moodEmoji = ["", "😞", "😐", "🙂", "😊", "🔥"][entry.mood] || "🙂";
              const isSelected = entry.date === currentDate;
              return (
                <Pressable key={entry.id || i} onPress={() => setCurrentDate(entry.date)}
                  style={[styles.pastEntry, isSelected && styles.pastEntryActive]}>
                  <Text style={{ fontSize: 20, marginRight: 12 }}>{moodEmoji}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.pastEntryDate}>
                      {formatDatePast(entry.date)}
                    </Text>
                    {Boolean(entry.thought) && <Text style={styles.pastEntryThought} numberOfLines={1}>{entry.thought}</Text>}
                  </View>
                  <View style={{ flexDirection: 'row', gap: 4 }}>
                    {Boolean(entry.thought) && <View style={[styles.dot, { backgroundColor: `${COLORS.accent}99` }]} />}
                    {Boolean(entry.went_well) && <View style={[styles.dot, { backgroundColor: `${COLORS.textMuted}99` }]} />}
                    {Boolean(entry.wasted) && <View style={[styles.dot, { backgroundColor: '#f9731699' }]} />}
                  </View>
                </Pressable>
              );
            })}
          </Animated.View>
        ) : (
          <View style={{ marginTop: 24 }}>
            <EmptyState title="No past entries yet" subtitle="Your journal journey starts today" />
          </View>
        )}

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scrollContent: { padding: 20, paddingTop: 60, paddingBottom: 40 },
  header: { marginBottom: 24 },
  headerTitle: { fontSize: 24, fontWeight: '900', color: '#FFF' },
  headerSub: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  backBtn: { width: 36, height: 36, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  dateNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: COLORS.card, padding: 12, borderRadius: 16, marginBottom: 20 },
  dateBtn: { width: 32, height: 32, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.05)', alignItems: 'center', justifyContent: 'center' },
  dateText: { fontSize: 14, fontWeight: 'bold', color: '#FFF' },
  todayText: { fontSize: 10, fontWeight: 'bold', color: COLORS.accent, marginTop: 2 },
  savedText: { fontSize: 10, color: COLORS.accent, marginTop: 1 },
  sectionCard: { borderRadius: 16, borderWidth: 1, marginBottom: 16, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.02)' },
  sectionHeader: { padding: 12, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)', flexDirection: 'row', alignItems: 'center' },
  sectionTitle: { fontSize: 12, fontWeight: 'bold' },
  input: { padding: 16, minHeight: 80, color: '#FFF', fontSize: 14, textAlignVertical: 'top' },
  wordCountBar: { paddingHorizontal: 16, paddingBottom: 8, backgroundColor: 'rgba(255,255,255,0.01)' },
  wordCountText: { fontSize: 10, color: 'rgba(255,255,255,0.2)' },
  saveBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 16, borderRadius: 16, backgroundColor: COLORS.accent, marginTop: 4 },
  saveBtnText: { color: '#0B0C0E', fontWeight: '900', fontSize: 14 },
  pastTitle: { fontSize: 10, fontWeight: '900', color: 'rgba(255,255,255,0.2)', letterSpacing: 1, marginBottom: 12 },
  pastEntry: { flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.02)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.05)', marginBottom: 8 },
  pastEntryActive: { borderColor: `${COLORS.accent}60`, backgroundColor: `${COLORS.accent}08` },
  pastEntryDate: { fontSize: 12, fontWeight: 'bold', color: '#FFF' },
  pastEntryThought: { fontSize: 10, color: 'rgba(183,186,212,0.5)', marginTop: 2 },
  dot: { width: 6, height: 6, borderRadius: 3 },
});
