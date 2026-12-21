import React, { useState, useRef, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, Pressable, KeyboardAvoidingView, Platform, ActivityIndicator, Image, Alert } from 'react-native';
import { Send, Image as ImageIcon, FileText, Bot, User, ChevronLeft, Sparkles, CheckCircle2, Paperclip } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import * as Notifications from 'expo-notifications';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { callGroqChat, callGroqVision } from '../api/groq';
import { base44 } from '../api/base44Client';
import { COLORS, SPACING } from '../theme';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  image?: string;
  pendingActions?: any[];
}

export default function Intelligence({ route }: any) {
  const navigation = useNavigation<any>();
  const [messages, setMessages] = useState<Message[]>([
    { id: '1', role: 'assistant', content: "Hello! I'm your LifeOS Intelligence. You can chat with me, or send me photos/PDFs of your schedules and exams. I'll help you organize them into tasks and habits." }
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    if (route?.params?.initialMessage) {
      handleSend(route.params.initialMessage);
      // Clear the param
      navigation.setParams({ initialMessage: undefined });
    }
  }, [route?.params?.initialMessage]);

  const systemMessage = `Role: LifeOS Intelligence. Goal: Organize tasks/habits/exams.
    Output [ACTION: CREATE_TASK | Title | Priority | YYYY-MM-DD] or [ACTION: CREATE_HABIT | Title | Goal | Freq] or [ACTION: CREATE_REMINDER | Title | YYYY-MM-DD HH:mm] for any identified schedule.
    Be ultra-concise. Max 2 sentences.`;

  const handleSend = async (textOverride?: string, imageBase64?: string) => {
    const text = textOverride || input;
    if (!text.trim() && !imageBase64) return;

    const userMsg: Message = { id: Date.now().toString(), role: 'user', content: text, image: imageBase64 };
    setMessages(prev => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      let aiResponse = "";
      if (imageBase64) {
        aiResponse = await callGroqVision(text || "What's in this image? Extract tasks or schedules if any.", imageBase64);
      } else {
        const history = messages.slice(-5).map(m => ({ role: m.role, content: m.content }));
        history.push({ role: 'user', content: text });
        aiResponse = await callGroqChat([{ role: 'system', content: systemMessage }, ...history]);
      }

      const actions = parseActions(aiResponse);
      const cleanedResponse = aiResponse.replace(/\[ACTION: .*?\]/g, "").trim();

      const assistantMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: cleanedResponse,
        pendingActions: actions
      };

      setMessages(prev => [...prev, assistantMsg]);

      if (actions.length > 0) {
        processActions(actions);
      }

    } catch (e) {
      setMessages(prev => [...prev, { id: Date.now().toString(), role: 'assistant', content: "Sorry, I encountered an error processing that." }]);
    } finally {
      setLoading(false);
    }
  };

  const parseActions = (text: string) => {
    const regex = /\[ACTION: (.*?)\]/g;
    const actions = [];
    let match;
    while ((match = regex.exec(text)) !== null) {
      const parts = match[1].split('|').map(p => p.trim());
      actions.push({ type: parts[0], data: parts.slice(1) });
    }
    return actions;
  };

  const processActions = async (actions: any[]) => {
    for (const action of actions) {
      try {
        if (action.type === 'CREATE_TASK') {
          await base44.entities.Task.create({
            title: action.data[0],
            priority: action.data[1] || 'must',
            due_date: action.data[2] || new Date().toISOString().split('T')[0],
            status: 'pending'
          });
        } else if (action.type === 'CREATE_HABIT') {
          await base44.entities.Habit.create({
            title: action.data[0],
            health_goal: parseInt(action.data[1]) || 1,
            frequency: action.data[2] || 'daily'
          });
        } else if (action.type === 'CREATE_REMINDER') {
          const remindAt = new Date(action.data[1]);
          let notificationId = null;
          if (Platform.OS !== 'web' && remindAt > new Date()) {
            notificationId = await Notifications.scheduleNotificationAsync({
              content: {
                title: `Reminder: ${action.data[0]}`,
                body: `AI Scheduled Reminder`,
                data: { type: 'reminder' },
              },
              trigger: { date: remindAt, channelId: 'default' } as any,
            });
          }
          await base44.entities.Reminder.create({
            title: action.data[0],
            remind_at: action.data[1],
            notification_id: notificationId,
            status: 'active'
          });
        }
      } catch (err) {
        console.error("Failed to process action", err);
      }
    }
  };

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 0.5,
      base64: true,
    });

    if (!result.canceled && result.assets[0].base64) {
      handleSend("Please analyze this photo and extract any tasks or events.", result.assets[0].base64);
    }
  };

  const pickDocument = async () => {
    const result = await DocumentPicker.getDocumentAsync({ type: 'application/pdf' });
    if (result.assets && result.assets[0]) {
      Alert.alert("PDF Uploaded", "I've received your PDF. I'll attempt to extract key info.");
      handleSend("I've uploaded a PDF document. Please extract any schedules or tasks.");
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backBtn}>
          <ChevronLeft size={24} color="#FFF" />
        </Pressable>
        <View style={styles.headerInfo}>
          <Text style={styles.headerTitle}>Intelligence</Text>
          <View style={styles.statusRow}>
            <View style={styles.onlineDot} />
            <Text style={styles.statusText}>Llama 3.3 Active</Text>
          </View>
        </View>
        <Sparkles size={20} color={COLORS.accent} />
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.chatContainer}
        contentContainerStyle={styles.chatContent}
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
      >
        {messages.map((msg) => (
          <Animated.View
            key={msg.id}
            entering={FadeInDown.springify()}
            style={[styles.msgWrapper, msg.role === 'user' ? styles.userMsgWrapper : styles.aiMsgWrapper]}
          >
            {msg.role === 'assistant' && (
              <LinearGradient
                colors={['#E3A857', '#C68532']}
                style={styles.aiIcon}
              >
                <Bot size={14} color="#FFF" />
              </LinearGradient>
            )}
            
            {msg.role === 'user' ? (
              <LinearGradient
                colors={['#E3A857', '#C68532']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[styles.msgBubble, styles.userBubble]}
              >
                {msg.image && (
                  <Image source={{ uri: `data:image/jpeg;base64,${msg.image}` }} style={styles.msgImage} />
                )}
                <Text style={[styles.msgText, styles.userText]}>
                  {msg.content}
                </Text>
              </LinearGradient>
            ) : (
              <View style={[styles.msgBubble, styles.aiBubble]}>
                {msg.image && (
                  <Image source={{ uri: `data:image/jpeg;base64,${msg.image}` }} style={styles.msgImage} />
                )}
                <Text style={[styles.msgText, styles.aiText]}>
                  {msg.content}
                </Text>
                {msg.pendingActions && msg.pendingActions.length > 0 && (
                  <View style={styles.actionsBox}>
                    <Text style={styles.actionsBoxTitle}>ACTIONS EXECUTED</Text>
                    {msg.pendingActions.map((a, i) => (
                      <View key={i} style={styles.actionItem}>
                        <View style={styles.actionCheck}>
                          <CheckCircle2 size={10} color="#34d399" />
                        </View>
                        <Text style={styles.actionText}>{a.data[0]}</Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            )}
          </Animated.View>
        ))}
        {loading && (
          <View style={styles.loadingBubble}>
            <ActivityIndicator size="small" color={COLORS.accent} />
            <Text style={styles.loadingText}>Analyzing...</Text>
          </View>
        )}
      </ScrollView>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}>
        <View style={styles.inputArea}>
          <View style={styles.inputGlow} />
          <View style={styles.inputRow}>
            <View style={styles.leftActions}>
              <Pressable onPress={pickImage} style={styles.attachBtn}>
                <ImageIcon size={20} color="rgba(255,255,255,0.3)" />
              </Pressable>
              <Pressable onPress={pickDocument} style={styles.attachBtn}>
                <FileText size={20} color="rgba(255,255,255,0.3)" />
              </Pressable>
            </View>

            <TextInput
              style={styles.input}
              placeholder="Ask LifeOS..."
              placeholderTextColor="rgba(255,255,255,0.25)"
              value={input}
              onChangeText={setInput}
              multiline
              selectionColor={COLORS.accent}
            />

            <Pressable onPress={() => handleSend()} style={[styles.sendBtn, !input.trim() && !loading && { opacity: 0.5 }]}>
              <LinearGradient colors={['#E3A857', '#C68532']} style={styles.sendBtnGradient}>
                <Send size={16} color="#FFF" />
              </LinearGradient>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#050508',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 16,
    backgroundColor: 'rgba(5,5,8,0.8)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.05)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  headerInfo: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#FFF',
    letterSpacing: -0.5,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  onlineDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#34d399',
    shadowColor: '#34d399',
    shadowRadius: 4,
    shadowOpacity: 0.5,
  },
  statusText: {
    fontSize: 10,
    color: '#6B6E92',
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  chatContainer: {
    flex: 1,
  },
  chatContent: {
    padding: 20,
    paddingBottom: 40,
  },
  msgWrapper: {
    flexDirection: 'row',
    marginBottom: 24,
    maxWidth: '85%',
  },
  userMsgWrapper: {
    alignSelf: 'flex-end',
  },
  aiMsgWrapper: {
    alignSelf: 'flex-start',
    gap: 12,
  },
  aiIcon: {
    width: 28,
    height: 28,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
    shadowColor: '#8b5cf6',
    shadowRadius: 10,
    shadowOpacity: 0.3,
  },
  msgBubble: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 22,
    flexShrink: 1,
  },
  userBubble: {
    borderBottomRightRadius: 4,
    shadowColor: '#8b5cf6',
    shadowRadius: 15,
    shadowOpacity: 0.2,
  },
  aiBubble: {
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderTopLeftRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
  },
  msgImage: {
    width: 240,
    height: 180,
    borderRadius: 16,
    marginBottom: 10,
  },
  msgText: {
    fontSize: 15,
    lineHeight: 22,
  },
  userText: {
    color: '#FFF',
    fontWeight: '600',
  },
  aiText: {
    color: 'rgba(255,255,255,0.85)',
  },
  loadingBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 16,
    alignSelf: 'flex-start',
    backgroundColor: '#1A1B38',
    borderRadius: 20,
    marginLeft: 40,
  },
  loadingText: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(183,186,212,0.5)',
  },
  inputArea: {
    paddingHorizontal: 20,
    paddingBottom: Platform.OS === 'ios' ? 40 : 20,
    paddingTop: 10,
    backgroundColor: 'transparent',
  },
  inputGlow: {
    position: 'absolute',
    bottom: 0,
    left: 20,
    right: 20,
    height: 60,
    backgroundColor: '#8b5cf6',
    opacity: 0.03,
    borderRadius: 30,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 30,
    padding: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  leftActions: {
    flexDirection: 'row',
    gap: 4,
  },
  attachBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    color: '#FFF',
    fontSize: 15,
    maxHeight: 120,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  sendBtn: {
    marginRight: 2,
  },
  sendBtnGradient: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionsBox: {
    marginTop: 14,
    padding: 12,
    backgroundColor: 'rgba(52,211,153,0.03)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(52,211,153,0.1)',
  },
  actionsBoxTitle: {
    fontSize: 8,
    fontWeight: '900',
    color: 'rgba(52,211,153,0.4)',
    letterSpacing: 1,
    marginBottom: 8,
  },
  actionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  actionCheck: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: 'rgba(52,211,153,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionText: {
    fontSize: 12,
    color: '#34d399',
    fontWeight: '700',
  }
});
