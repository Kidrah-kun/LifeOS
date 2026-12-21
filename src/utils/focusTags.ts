import AsyncStorage from '@react-native-async-storage/async-storage';

export interface FocusTag {
  id: string;
  label: string;
  emoji: string;
  color: string;
  glow: string;
}

export const DEFAULT_FOCUS_TAGS: FocusTag[] = [
  { id: "study", label: "Study", emoji: "📚", color: "#a78bfa", glow: "rgba(167,139,250,0.6)" },
  { id: "coding", label: "Code", emoji: "💻", color: "#34d399", glow: "rgba(52,211,153,0.6)" },
  { id: "reading", label: "Read", emoji: "📖", color: "#60a5fa", glow: "rgba(96,165,250,0.6)" },
  { id: "writing", label: "Write", emoji: "✍️", color: "#fbbf24", glow: "rgba(251,191,36,0.6)" },
  { id: "work", label: "Work", emoji: "💼", color: "#f472b6", glow: "rgba(244,114,182,0.6)" },
  { id: "exercise", label: "Exercise", emoji: "🏃", color: "#34d399", glow: "rgba(52,211,153,0.6)" },
  { id: "other", label: "Other", emoji: "🎯", color: "#94a3b8", glow: "rgba(148,163,184,0.4)" },
];

const STORAGE_KEY = 'lifeos_custom_focus_tags';

export async function getFocusTags(): Promise<FocusTag[]> {
  try {
    const val = await AsyncStorage.getItem(STORAGE_KEY);
    if (val) {
      return JSON.parse(val);
    }
  } catch (e) {
    console.error('Failed to get focus tags:', e);
  }
  return DEFAULT_FOCUS_TAGS;
}

export async function saveFocusTags(tags: FocusTag[]): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(tags));
  } catch (e) {
    console.error('Failed to save focus tags:', e);
  }
}
