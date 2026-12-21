/**
 * Toast — animated success/error/info notification that slides in from the top
 * and auto-dismisses. Call showToast() from anywhere.
 *
 * Usage:
 *   import { showToast } from '../components/lifeos/Toast';
 *   showToast({ message: 'Saved!', type: 'success' });
 *
 * Mount <ToastProvider /> once in App.tsx.
 */
import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  withDelay,
  runOnJS,
} from 'react-native-reanimated';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react-native';

type ToastType = 'success' | 'error' | 'info' | 'warning';

interface ToastConfig {
  message: string;
  type?: ToastType;
  duration?: number;
  title?: string;
}

// ─── Global event bus (simple) ─────────────────────────────────────────────────
type Listener = (cfg: ToastConfig) => void;
const listeners: Listener[] = [];

export function showToast(cfg: ToastConfig) {
  listeners.forEach(fn => fn(cfg));
}

// ─── Provider (mount once in App.tsx) ─────────────────────────────────────────
export function ToastProvider() {
  const [toast, setToast] = useState<(ToastConfig & { id: number }) | null>(null);
  const idRef = useRef(0);

  useEffect(() => {
    const listener: Listener = (cfg) => {
      idRef.current++;
      setToast({ ...cfg, id: idRef.current });
    };
    listeners.push(listener);
    return () => { const idx = listeners.indexOf(listener); if (idx > -1) listeners.splice(idx, 1); };
  }, []);

  if (!toast) return null;
  return <ToastItem key={toast.id} config={toast} onDone={() => setToast(null)} />;
}

// ─── Individual toast item ─────────────────────────────────────────────────────
const CONFIGS: Record<ToastType, { icon: any; bg: string; border: string; iconColor: string }> = {
  success: { icon: CheckCircle2, bg: 'rgba(34,197,94,0.12)',  border: 'rgba(34,197,94,0.3)',  iconColor: '#22c55e' },
  error:   { icon: AlertCircle,  bg: 'rgba(239,68,68,0.12)',  border: 'rgba(239,68,68,0.3)',  iconColor: '#ef4444' },
  warning: { icon: AlertCircle,  bg: 'rgba(250,204,21,0.12)', border: 'rgba(250,204,21,0.3)', iconColor: '#facc15' },
  info:    { icon: Info,         bg: 'rgba(139,92,246,0.12)', border: 'rgba(139,92,246,0.3)', iconColor: '#a78bfa' },
};

function ToastItem({ config, onDone }: { config: ToastConfig & { id: number }; onDone: () => void }) {
  const { type = 'success', message, title, duration = 2800 } = config;
  const cfg = CONFIGS[type];
  const Icon = cfg.icon;

  const translateY = useSharedValue(-120);
  const opacity    = useSharedValue(0);

  useEffect(() => {
    // Slide in
    translateY.value = withSpring(0, { damping: 18, stiffness: 200 });
    opacity.value    = withTiming(1, { duration: 250 });

    // Slide out after duration
    const t = setTimeout(() => {
      opacity.value    = withTiming(0, { duration: 350 });
      translateY.value = withTiming(-100, { duration: 350 }, (done) => {
        if (done) runOnJS(onDone)();
      });
    }, duration);

    return () => clearTimeout(t);
  }, []);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[
        styles.toast,
        { backgroundColor: cfg.bg, borderColor: cfg.border },
        animStyle,
      ]}
    >
      <Icon size={20} color={cfg.iconColor} />
      <View style={{ flex: 1, gap: 2 }}>
        {title && <Text style={styles.toastTitle}>{title}</Text>}
        <Text style={[styles.toastMsg, title && { color: 'rgba(255,255,255,0.65)', fontSize: 12 }]}>
          {message}
        </Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    top: 52,
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1,
    zIndex: 99999,
    // Shadow
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 20,
    elevation: 12,
  },
  toastTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFF',
  },
  toastMsg: {
    fontSize: 13,
    fontWeight: '500',
    color: '#FFF',
  },
});
