import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Alert, Share, TextInput, Linking } from 'react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { User, Trash2, Settings, Shield, Bell, HardDrive, ChevronRight, BookOpen, Activity, BarChart2, Brain, Sparkles, Clock, Plus, X, Edit2, Eye, EyeOff, CheckCircle, AlertCircle, Loader } from 'lucide-react-native';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { base44 } from '../api/base44Client';
import { COLORS, SPACING } from '../theme';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { resetNotificationState } from '../utils/notifications';
import { getGroqApiKey, setGroqApiKey as saveGroqKey } from '../api/groq';
import BottomSheet from '../components/lifeos/BottomSheet';
import { getFocusTags, saveFocusTags, FocusTag, DEFAULT_FOCUS_TAGS } from '../utils/focusTags';
import { LinearGradient } from 'expo-linear-gradient';

const PRESET_COLORS = [
  { color: "#a78bfa", glow: "rgba(167,139,250,0.6)" }, // Purple
  { color: "#34d399", glow: "rgba(52,211,153,0.6)" },  // Green
  { color: "#60a5fa", glow: "rgba(96,165,250,0.6)" },  // Blue
  { color: "#fbbf24", glow: "rgba(251,191,36,0.6)" },  // Yellow
  { color: "#f472b6", glow: "rgba(244,114,182,0.6)" },  // Pink
  { color: "#94a3b8", glow: "rgba(148,163,184,0.4)" },  // Slate/Other
];

export default function Profile() {
  const navigation = useNavigation<any>();
  const [stats, setStats] = useState({ tasks: 0, focusMins: 0, habits: 0, journals: 0, healthLogs: 0 });
  const [apiKey, setApiKey] = useState("");
  const [showKeyInput, setShowKeyInput] = useState(false);
  const [hasSavedKey, setHasSavedKey] = useState(false);
  const [isKeyVisible, setIsKeyVisible] = useState(false);
  const [isTestingKey, setIsTestingKey] = useState(false);
  const [keyError, setKeyError] = useState("");
  const [keySuccess, setKeySuccess] = useState(false);
  const [appSettingsSheetOpen, setAppSettingsSheetOpen] = useState(false);
  const [displayName, setDisplayName] = useState("Operator");
  const [dailyFocusGoal, setDailyFocusGoal] = useState("60");
  const [aiCoachStyle, setAiCoachStyle] = useState("Encouraging");

  const loadPreferences = async () => {
    try {
      const [name, focusGoal, coachStyle] = await Promise.all([
        AsyncStorage.getItem('lifeos_pref_display_name'),
        AsyncStorage.getItem('lifeos_pref_daily_focus_goal_mins'),
        AsyncStorage.getItem('lifeos_pref_ai_coach_style'),
      ]);
      if (name) setDisplayName(name);
      if (focusGoal) setDailyFocusGoal(focusGoal);
      if (coachStyle) setAiCoachStyle(coachStyle);
    } catch (e) {
      console.warn("Error loading preferences:", e);
    }
  };

  const handleSavePreferences = async () => {
    try {
      await Promise.all([
        AsyncStorage.setItem('lifeos_pref_display_name', displayName),
        AsyncStorage.setItem('lifeos_pref_daily_focus_goal_mins', dailyFocusGoal),
        AsyncStorage.setItem('lifeos_pref_ai_coach_style', aiCoachStyle),
      ]);
      Alert.alert("Success", "Personalization settings saved successfully.");
    } catch (e) {
      Alert.alert("Error", "Failed to save personalization settings.");
    }
  };

  // Timer preferences states
  const [timerSheetOpen, setTimerSheetOpen] = useState(false);
  const [prefDefaultFocus, setPrefDefaultFocus] = useState("25");
  const [prefPomoWork, setPrefPomoWork] = useState("25");
  const [prefPomoBreak, setPrefPomoBreak] = useState("5");
  const [prefPomoLongBreak, setPrefPomoLongBreak] = useState("15");

  const handleOpenTimerSettings = async () => {
    const [def, work, brk, longBrk] = await Promise.all([
      AsyncStorage.getItem('lifeos_pref_default_focus_mins'),
      AsyncStorage.getItem('lifeos_pref_pomo_work_mins'),
      AsyncStorage.getItem('lifeos_pref_pomo_break_mins'),
      AsyncStorage.getItem('lifeos_pref_pomo_long_break_mins'),
    ]);
    setPrefDefaultFocus(def || "25");
    setPrefPomoWork(work || "25");
    setPrefPomoBreak(brk || "5");
    setPrefPomoLongBreak(longBrk || "15");
    setTimerSheetOpen(true);
  };

  const handleSaveTimerSettings = async () => {
    await Promise.all([
      AsyncStorage.setItem('lifeos_pref_default_focus_mins', prefDefaultFocus),
      AsyncStorage.setItem('lifeos_pref_pomo_work_mins', prefPomoWork),
      AsyncStorage.setItem('lifeos_pref_pomo_break_mins', prefPomoBreak),
      AsyncStorage.setItem('lifeos_pref_pomo_long_break_mins', prefPomoLongBreak),
    ]);
    setTimerSheetOpen(false);
    Alert.alert("Success", "Timer preferences saved successfully.");
  };

  // Custom Focus Tags states
  const [tagsSheetOpen, setTagsSheetOpen] = useState(false);
  const [focusTags, setFocusTags] = useState<FocusTag[]>([]);
  const [newTagLabel, setNewTagLabel] = useState("");
  const [newTagEmoji, setNewTagEmoji] = useState("");
  const [selectedColorIndex, setSelectedColorIndex] = useState(0);
  const [editingTagId, setEditingTagId] = useState<string | null>(null);

  const handleStartEditTag = (tag: FocusTag) => {
    setEditingTagId(tag.id);
    setNewTagLabel(tag.label);
    setNewTagEmoji(tag.emoji);
    const colorIndex = PRESET_COLORS.findIndex(c => c.color === tag.color);
    setSelectedColorIndex(colorIndex >= 0 ? colorIndex : 0);
  };

  const handleCancelEditTag = () => {
    setEditingTagId(null);
    setNewTagLabel("");
    setNewTagEmoji("");
    setSelectedColorIndex(0);
  };

  const handleSaveEditedTag = async () => {
    if (!newTagLabel.trim()) {
      Alert.alert("Error", "Please enter a label for the session type.");
      return;
    }
    if (!editingTagId) return;

    const label = newTagLabel.trim();
    const emoji = newTagEmoji.trim() || "🎯";
    const colorObj = PRESET_COLORS[selectedColorIndex];

    const updated = focusTags.map(t => {
      if (t.id === editingTagId) {
        return {
          ...t,
          label,
          emoji,
          color: colorObj.color,
          glow: colorObj.glow,
        };
      }
      return t;
    });

    setFocusTags(updated);
    await saveFocusTags(updated);
    setEditingTagId(null);
    setNewTagLabel("");
    setNewTagEmoji("");
    setSelectedColorIndex(0);
  };

  const handleOpenTagsManager = async () => {
    const list = await getFocusTags();
    setFocusTags(list);
    setTagsSheetOpen(true);
  };

  const handleAddTag = async () => {
    if (!newTagLabel.trim()) {
      Alert.alert("Error", "Please enter a label for the session type.");
      return;
    }
    const label = newTagLabel.trim();
    const emoji = newTagEmoji.trim() || "🎯";
    const id = label.toLowerCase().replace(/[^a-z0-9]/g, "_");

    if (focusTags.some(t => t.id === id)) {
      Alert.alert("Error", "A session type with this name already exists.");
      return;
    }

    const colorObj = PRESET_COLORS[selectedColorIndex];
    const newTag: FocusTag = {
      id,
      label,
      emoji,
      color: colorObj.color,
      glow: colorObj.glow,
    };

    const updated = [...focusTags, newTag];
    setFocusTags(updated);
    await saveFocusTags(updated);
    setNewTagLabel("");
    setNewTagEmoji("");
    setSelectedColorIndex(0);
  };

  const handleDeleteTag = async (id: string) => {
    if (focusTags.length <= 1) {
      Alert.alert("Error", "You must have at least one focus session type.");
      return;
    }
    Alert.alert(
      "Delete Focus Type?",
      `Are you sure you want to delete this session type? Current focus stats and habits matching this tag will fall back to default tag.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            const updated = focusTags.filter(t => t.id !== id);
            setFocusTags(updated);
            await saveFocusTags(updated);
          }
        }
      ]
    );
  };

  useFocusEffect(
    useCallback(() => {
      loadStats();
      loadApiKey();
      loadPreferences();
    }, [])
  );

  const loadApiKey = async () => {
    const key = await getGroqApiKey();
    if (key) {
      setApiKey(key);
      setHasSavedKey(true);
    } else {
      setHasSavedKey(false);
    }
  };

  const handleSaveApiKey = async () => {
    if (!apiKey.trim()) return;
    setIsTestingKey(true);
    setKeyError("");
    setKeySuccess(false);

    try {
      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey.trim()}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: "openai/gpt-oss-20b",
          messages: [{ role: "user", content: "Hi" }],
          max_tokens: 1
        })
      });

      if (!response.ok) {
        setKeyError("Invalid API key. Please check and try again.");
      } else {
        await saveGroqKey(apiKey.trim());
        setKeySuccess(true);
        setHasSavedKey(true);
        setTimeout(() => {
          setShowKeyInput(false);
          setKeySuccess(false);
        }, 1500);
      }
    } catch (e) {
      setKeyError("Network error checking key.");
    } finally {
      setIsTestingKey(false);
    }
  };

  const handleRemoveKey = async () => {
    await saveGroqKey(null);
    setApiKey("");
    setHasSavedKey(false);
    setShowKeyInput(false);
  };

  const loadStats = async () => {
    try {
      const [tasks, focus, habits, journals, health] = await Promise.all([
        base44.entities.Task.list(),
        base44.entities.FocusSession.list(),
        base44.entities.HabitCheckIn.list(),
        base44.entities.JournalEntry.list(),
        base44.entities.HealthLog.list(),
      ]);
      setStats({
        tasks: tasks.filter((t: any) => t.status === 'completed').length,
        focusMins: focus.reduce((acc: number, s: any) => acc + (s.duration_minutes || 0), 0),
        habits: habits.length,
        journals: journals.length,
        healthLogs: health.length,
      });
    } catch {}
  };

  const handleWipeData = () => {
    Alert.alert(
      "Wipe All Data?",
      "This will permanently delete all your tasks, habits, focus sessions, journal entries, and health logs. This action cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Wipe Data",
          style: "destructive",
          onPress: async () => {
            await AsyncStorage.clear();
            resetNotificationState();
            loadStats();
            Alert.alert("Done ✓", "All local data has been wiped clean.");
          }
        }
      ]
    );
  };

  const handleExport = async () => {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const stores = await AsyncStorage.multiGet(keys);
      const backup: any = {};
      stores.forEach(([key, value]) => {
        backup[key] = value ? JSON.parse(value) : [];
      });
      const json = JSON.stringify(backup, null, 2);
      await Share.share({
        message: json,
        title: 'LifeOS Backup',
      });
    } catch {
      Alert.alert("Export Failed", "Could not export your data.");
    }
  };

  const handleAppSettings = () => {
    Alert.alert(
      "App Settings",
      "Configure your LifeOS experience",
      [
        { text: "Default Focus: 25m", onPress: () => Alert.alert("Set", "Default focus duration set to 25 minutes.") },
        { text: "Default Focus: 45m", onPress: () => Alert.alert("Set", "Default focus duration set to 45 minutes.") },
        { text: "Cancel", style: "cancel" },
      ]
    );
  };

  const handleNotifications = () => {
    Alert.alert(
      "Notifications",
      "Notification preferences",
      [
        { text: "Enable Daily Reminders", onPress: () => Alert.alert("Enabled", "You'll receive a daily habit reminder at 9:00 AM.") },
        { text: "Disable All", onPress: () => Alert.alert("Disabled", "All notifications have been turned off.") },
        { text: "Cancel", style: "cancel" },
      ]
    );
  };

  const handlePrivacy = () => {
    Alert.alert(
      "Privacy & Security",
      "All your data is stored 100% locally on this device.\n\nNo data is sent to any server. No account required. Full offline operation.",
      [{ text: "Got it" }]
    );
  };

  const handleGroqSettings = () => {
    setKeyError("");
    setKeySuccess(false);
    setIsTestingKey(false);
    setShowKeyInput(true);
  };

  const SettingRow = ({ icon: Icon, label, color = "#FFF", onPress, subtitle }: any) => (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.settingRow, { opacity: pressed ? 0.7 : 1 }]}>
      <View style={[styles.settingIconBox, { backgroundColor: `${color}15` }]}>
        <Icon size={16} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.settingLabel, { color }]}>{label}</Text>
        {subtitle && <Text style={styles.settingSubtitle}>{subtitle}</Text>}
      </View>
      <ChevronRight size={16} color="rgba(255,255,255,0.2)" />
    </Pressable>
  );

  const StatCard = ({ label, value }: { label: string, value: string | number }) => (
    <View style={styles.statBox}>
      <Text style={styles.statNum}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.bgGlow} />

        <Animated.View entering={FadeInUp} style={styles.header}>
          <View style={[styles.avatarBox, { overflow: 'hidden' }]}>
            <LinearGradient
              colors={['#E3A857', '#C1584B']}
              style={StyleSheet.absoluteFill}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            />
            <Text style={{ fontSize: 32, fontWeight: '900', color: '#FFF', zIndex: 1, letterSpacing: -1 }}>
              {displayName.charAt(0).toUpperCase()}
            </Text>
          </View>
          <Text style={styles.userName}>{displayName}</Text>
          <Text style={styles.userSub}>Optimizing life, one task at a time.</Text>
        </Animated.View>

        {/* Stats Grid */}
        <View style={styles.statsGrid}>
          <StatCard label="Tasks" value={stats.tasks} />
          <StatCard label="Focus" value={`${stats.focusMins}m`} />
          <StatCard label="Habits" value={stats.habits} />
        </View>

        {/* Content Navigation */}
        <Animated.View entering={FadeInUp.delay(100)} style={styles.section}>
          <Text style={styles.sectionTitle}>MY CONTENT</Text>
          <View style={styles.cardGroup}>
            <SettingRow icon={Sparkles} label="Intelligence Chat" subtitle="Chat with Llama 3.3" color={COLORS.accent} onPress={() => navigation.navigate('Intelligence')} />
            <SettingRow icon={Activity} label="Health Tracker" subtitle={`${stats.healthLogs} logs`} color={COLORS.success} onPress={() => navigation.navigate('Health')} />
            <SettingRow icon={BookOpen} label="Journal" subtitle={`${stats.journals} entries`} color={COLORS.accent} onPress={() => navigation.navigate('Journal')} />
            <SettingRow icon={BarChart2} label="Analytics & Insights" subtitle="7-day and Monthly views" color={COLORS.accent} onPress={() => navigation.navigate('Stats')} />
          </View>
        </Animated.View>

        {/* Preferences */}
        <Animated.View entering={FadeInUp.delay(150)} style={styles.section}>
          <Text style={styles.sectionTitle}>PREFERENCES</Text>
          <View style={styles.cardGroup}>
            <SettingRow icon={Settings} label="App Settings" subtitle="Timer, session types, notifications & data" onPress={() => setAppSettingsSheetOpen(true)} />
          </View>
        </Animated.View>

        <Animated.Text entering={FadeInUp.delay(250)} style={styles.versionText}>
          LifeOS v2.0.0 · Native Port · 100% Offline
        </Animated.Text>
      </ScrollView>

      {/* Groq Key Modal Replacement (Global Overlay) */}
      {showKeyInput && (
        <View style={styles.apiKeyOverlay}>
          <View style={[styles.apiKeyModal, { backgroundColor: COLORS.elevated || '#1E2024' }]}>
            <Text style={styles.modalTitle}>Groq API Configuration</Text>
            <Pressable onPress={() => Linking.openURL('https://console.groq.com/keys')} style={{ marginBottom: 16, alignSelf: 'center' }}>
              <Text style={[styles.modalSub, { color: COLORS.accent, textDecorationLine: 'underline', marginBottom: 0 }]}>
                Get your key at console.groq.com
              </Text>
            </Pressable>
            
            <View style={[styles.keyInputContainer, keyError ? { borderColor: COLORS.error } : null]}>
              <TextInput
                style={styles.keyInputInner}
                placeholder="Paste your API key here"
                placeholderTextColor="rgba(255,255,255,0.3)"
                value={apiKey}
                onChangeText={setApiKey}
                secureTextEntry={!isKeyVisible}
                autoFocus
              />
              <Pressable onPress={() => setIsKeyVisible(!isKeyVisible)} style={{ padding: 4 }}>
                {isKeyVisible ? <EyeOff size={16} color="rgba(255,255,255,0.4)" /> : <Eye size={16} color="rgba(255,255,255,0.4)" />}
              </Pressable>
            </View>
            
            <Text style={styles.privacyStatement}>
              <Shield size={10} color={COLORS.textMuted} style={{ marginRight: 4 }} /> Stored only on your device. Never sent to our servers.
            </Text>

            {keyError ? (
              <View style={styles.inlineErrorRow}>
                <AlertCircle size={12} color={COLORS.error} />
                <Text style={styles.inlineErrorText}>{keyError}</Text>
              </View>
            ) : null}

            {keySuccess ? (
              <View style={styles.inlineSuccessRow}>
                <CheckCircle size={12} color={COLORS.success} />
                <Text style={styles.inlineSuccessText}>Key verified and saved!</Text>
              </View>
            ) : null}

            <View style={styles.modalActions}>
              <Pressable onPress={() => setShowKeyInput(false)} style={styles.cancelBtn}>
                <Text style={[styles.cancelText, { color: COLORS.accent }]}>Cancel</Text>
              </Pressable>
              
              <Pressable onPress={handleSaveApiKey} style={styles.confirmBtn} disabled={isTestingKey}>
                {isTestingKey ? <Loader size={16} color="#FFF" /> : <Text style={styles.confirmText}>Save Key</Text>}
              </Pressable>
            </View>

            {hasSavedKey && !keySuccess && (
              <Pressable onPress={handleRemoveKey} style={{ marginTop: 16, alignItems: 'center' }}>
                <Text style={{ color: COLORS.error, fontSize: 12, fontWeight: 'bold' }}>Remove Key</Text>
              </Pressable>
            )}
          </View>
        </View>
      )}

      {/* App Settings BottomSheet */}
      <BottomSheet open={appSettingsSheetOpen} onClose={() => setAppSettingsSheetOpen(false)} title="App Settings">
        <ScrollView style={{ maxHeight: 450 }} showsVerticalScrollIndicator={false}>
          <View style={{ paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.06)', marginBottom: 16 }}>
            <Text style={[styles.sectionTitle, { marginBottom: 12 }]}>PERSONALIZATION</Text>
            
            <Text style={styles.colorLabel}>DISPLAY NAME</Text>
            <TextInput
              style={[styles.tagInput, { marginBottom: 12 }]}
              placeholder="Username"
              placeholderTextColor="rgba(255,255,255,0.3)"
              value={displayName}
              onChangeText={setDisplayName}
            />

            <Text style={styles.colorLabel}>DAILY FOCUS GOAL (MINS)</Text>
            <TextInput
              style={[styles.tagInput, { marginBottom: 12 }]}
              placeholder="60"
              placeholderTextColor="rgba(255,255,255,0.3)"
              keyboardType="numeric"
              value={dailyFocusGoal}
              onChangeText={setDailyFocusGoal}
            />

            <Text style={styles.colorLabel}>AI COACH PERSONALITY</Text>
            <View style={{ flexDirection: 'row', gap: 6, marginTop: 4, marginBottom: 16 }}>
              {["Encouraging", "Strict", "Zen"].map(style => (
                <Pressable
                  key={style}
                  onPress={() => setAiCoachStyle(style)}
                  style={[
                    { flex: 1, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
                    aiCoachStyle === style && { borderColor: COLORS.accent, backgroundColor: 'rgba(167,139,250,0.15)' }
                  ]}
                >
                  <Text style={{ fontSize: 11, fontWeight: 'bold', color: aiCoachStyle === style ? COLORS.accent : 'rgba(255,255,255,0.4)' }}>{style}</Text>
                </Pressable>
              ))}
            </View>

            <Pressable onPress={handleSavePreferences} style={[styles.addBtn, { marginTop: 4 }]}>
              <Text style={styles.addBtnText}>Save Preferences</Text>
            </Pressable>
          </View>

          <Text style={[styles.sectionTitle, { marginBottom: 12 }]}>WORKSPACE SETTINGS</Text>
          <View style={{ gap: 4 }}>
            <SettingRow icon={Clock} label="Timer Settings" subtitle="Default focus & pomodoro times" onPress={() => { setAppSettingsSheetOpen(false); handleOpenTimerSettings(); }} />
            <SettingRow icon={Clock} label="Focus Session Types" subtitle="Customize focus tags & emojis" onPress={() => { setAppSettingsSheetOpen(false); handleOpenTagsManager(); }} />
            <SettingRow 
              icon={Brain} 
              label="AI Intelligence (Groq)" 
              subtitle={hasSavedKey ? "Connected ✓" : "Key not set"} 
              color={hasSavedKey ? COLORS.success : '#FFF'}
              onPress={() => { setAppSettingsSheetOpen(false); handleGroqSettings(); }} 
            />
            <SettingRow icon={Bell} label="Notifications" onPress={handleNotifications} />
            <SettingRow icon={Shield} label="Privacy & Security" onPress={handlePrivacy} />
            <SettingRow icon={HardDrive} label="Export Backup" subtitle="Share as JSON" onPress={handleExport} />
            <SettingRow icon={Trash2} label="Wipe Local Database" color="#ef4444" onPress={handleWipeData} />
          </View>

          <Text style={[styles.sectionTitle, { marginTop: 24, marginBottom: 12 }]}>ABOUT</Text>
          <View style={{ gap: 4, paddingBottom: 20 }}>
            <SettingRow 
              icon={User} 
              label="Developer" 
              subtitle="Hardik Hathwal" 
              onPress={() => Linking.openURL('https://www.hardikhathwal.dev/')} 
            />
          </View>
        </ScrollView>
      </BottomSheet>

      {/* Focus Session Types BottomSheet */}
      <BottomSheet open={tagsSheetOpen} onClose={() => { setTagsSheetOpen(false); handleCancelEditTag(); }} title="Focus Session Types">
        <ScrollView style={{ maxHeight: 220 }} showsVerticalScrollIndicator={false}>
          {focusTags.map(tag => (
            <View key={tag.id} style={styles.tagRow}>
              <View style={styles.tagRowLeft}>
                <Text style={styles.tagEmoji}>{tag.emoji}</Text>
                <Text style={styles.tagLabel}>{tag.label}</Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 4 }}>
                <Pressable onPress={() => handleStartEditTag(tag)} style={styles.deleteBtn}>
                  <Edit2 size={16} color="rgba(255,255,255,0.6)" />
                </Pressable>
                <Pressable onPress={() => handleDeleteTag(tag.id)} style={styles.deleteBtn}>
                  <Trash2 size={16} color="#ef4444" />
                </Pressable>
              </View>
            </View>
          ))}
        </ScrollView>

        <View style={styles.addTagForm}>
          <Text style={styles.addTagFormTitle}>{editingTagId ? "Edit Session Type" : "Add Custom Type"}</Text>
          <View style={styles.formRow}>
            <TextInput
              style={[styles.tagInput, { flex: 3 }]}
              placeholder="Label (e.g. Maths)"
              placeholderTextColor="rgba(255,255,255,0.3)"
              value={newTagLabel}
              onChangeText={setNewTagLabel}
            />
            <TextInput
              style={[styles.tagInput, { flex: 1, marginLeft: 8 }]}
              placeholder="Emoji"
              placeholderTextColor="rgba(255,255,255,0.3)"
              value={newTagEmoji}
              onChangeText={setNewTagEmoji}
            />
          </View>

          <Text style={styles.colorLabel}>COLOR</Text>
          <View style={styles.colorPresetRow}>
            {PRESET_COLORS.map((c, i) => (
              <Pressable
                key={i}
                onPress={() => setSelectedColorIndex(i)}
                style={[
                  styles.colorPresetBtn,
                  { backgroundColor: c.color },
                  selectedColorIndex === i && { borderWidth: 2, borderColor: '#FFF' }
                ]}
              />
            ))}
          </View>

          <Pressable onPress={editingTagId ? handleSaveEditedTag : handleAddTag} style={styles.addBtn}>
            <Text style={styles.addBtnText}>{editingTagId ? "Save Changes" : "Add Session Type"}</Text>
          </Pressable>

          {editingTagId && (
            <Pressable onPress={handleCancelEditTag} style={[styles.cancelBtn, { marginTop: 8 }]}>
              <Text style={styles.cancelText}>Cancel Edit</Text>
            </Pressable>
          )}
        </View>
      </BottomSheet>

      {/* App Timer Settings BottomSheet */}
      <BottomSheet open={timerSheetOpen} onClose={() => setTimerSheetOpen(false)} title="Timer Settings">
        <View style={{ gap: 16 }}>
          <View>
            <Text style={styles.addTagFormTitle}>Default Session Time (mins)</Text>
            <TextInput
              style={styles.tagInput}
              keyboardType="numeric"
              value={prefDefaultFocus}
              onChangeText={setPrefDefaultFocus}
            />
          </View>
          <View>
            <Text style={styles.addTagFormTitle}>Pomodoro Work Time (mins)</Text>
            <TextInput
              style={styles.tagInput}
              keyboardType="numeric"
              value={prefPomoWork}
              onChangeText={setPrefPomoWork}
            />
          </View>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Text style={styles.addTagFormTitle}>Short Break (mins)</Text>
              <TextInput
                style={styles.tagInput}
                keyboardType="numeric"
                value={prefPomoBreak}
                onChangeText={setPrefPomoBreak}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.addTagFormTitle}>Long Break (mins)</Text>
              <TextInput
                style={styles.tagInput}
                keyboardType="numeric"
                value={prefPomoLongBreak}
                onChangeText={setPrefPomoLongBreak}
              />
            </View>
          </View>

          <Pressable onPress={handleSaveTimerSettings} style={[styles.addBtn, { marginTop: 8 }]}>
            <Text style={styles.addBtnText}>Save Preferences</Text>
          </Pressable>
        </View>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    padding: SPACING.lg,
    paddingTop: 60,
    paddingBottom: 40,
  },
  bgGlow: {
    position: 'absolute',
    top: -50,
    right: -50,
    width: 250,
    height: 250,
    borderRadius: 125,
    backgroundColor: 'rgba(227,168,87,0.06)',
    transform: [{ scale: 2 }],
  },
  header: {
    marginBottom: 32,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '900',
    color: '#FFF',
    letterSpacing: -0.5,
  },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    padding: 20,
    borderRadius: 20,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    marginBottom: 24,
  },
  avatarBox: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: 'rgba(227,168,87,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(227,168,87,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  userName: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFF',
  },
  userSub: {
    fontSize: 12,
    color: '#6B6E92',
    marginTop: 2,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 32,
  },
  statBox: {
    flex: 1,
    padding: 16,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.02)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    alignItems: 'center',
  },
  statNum: {
    fontSize: 24,
    fontWeight: '900',
    color: COLORS.primary,
  },
  statLabel: {
    fontSize: 10,
    fontWeight: 'bold',
    color: 'rgba(183,186,212,0.5)',
    marginTop: 4,
    textTransform: 'uppercase',
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 10,
    fontWeight: '900',
    color: 'rgba(255,255,255,0.2)',
    letterSpacing: 1,
    marginBottom: 12,
    marginLeft: 4,
  },
  cardGroup: {
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.02)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    overflow: 'hidden',
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.03)',
  },
  settingIconBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  settingSubtitle: {
    fontSize: 10,
    color: 'rgba(183,186,212,0.5)',
    marginTop: 1,
  },
  versionText: {
    textAlign: 'center',
    fontSize: 10,
    color: 'rgba(255,255,255,0.2)',
    marginTop: 16,
    marginBottom: 24,
  },
  apiKeyOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.85)',
    justifyContent: 'center',
    padding: 24,
    zIndex: 1000,
  },
  apiKeyModal: {
    backgroundColor: COLORS.card,
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFF',
    marginBottom: 4,
  },
  modalSub: {
    fontSize: 12,
    color: '#6B6E92',
    marginBottom: 20,
  },
  keyInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 14,
    marginBottom: 8,
  },
  keyInputInner: {
    flex: 1,
    paddingVertical: 14,
    color: '#FFF',
    fontSize: 14,
  },
  privacyStatement: {
    flexDirection: 'row',
    alignItems: 'center',
    fontSize: 10,
    color: COLORS.textMuted,
    marginBottom: 20,
    textAlign: 'center',
  },
  inlineErrorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 16,
    padding: 8,
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderRadius: 8,
  },
  inlineErrorText: {
    fontSize: 11,
    color: COLORS.error,
    fontWeight: 'bold',
  },
  inlineSuccessRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 16,
    padding: 8,
    backgroundColor: 'rgba(34, 197, 94, 0.1)',
    borderRadius: 8,
  },
  inlineSuccessText: {
    fontSize: 11,
    color: COLORS.success,
    fontWeight: 'bold',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
  },
  cancelBtn: {
    flex: 1,
    padding: 14,
    alignItems: 'center',
  },
  cancelText: {
    color: '#6B6E92',
    fontWeight: 'bold',
  },
  confirmBtn: {
    flex: 2,
    backgroundColor: COLORS.accent,
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
  },
  confirmText: {
    color: '#FFF',
    fontWeight: 'bold',
  },
  tagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  tagRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  tagEmoji: {
    fontSize: 20,
  },
  tagLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFF',
  },
  deleteBtn: {
    padding: 8,
  },
  addTagForm: {
    marginTop: 20,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)',
    paddingTop: 16,
  },
  addTagFormTitle: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#6B6E92',
    textTransform: 'uppercase',
    marginBottom: 12,
  },
  formRow: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  tagInput: {
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 12,
    padding: 12,
    color: '#FFF',
    fontSize: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  colorLabel: {
    fontSize: 10,
    fontWeight: 'bold',
    color: 'rgba(183,186,212,0.5)',
    marginBottom: 8,
  },
  colorPresetRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 20,
  },
  colorPresetBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  addBtn: {
    backgroundColor: COLORS.accent,
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
  },
  addBtnText: {
    color: '#FFF',
    fontWeight: 'bold',
    fontSize: 14,
  },
});
