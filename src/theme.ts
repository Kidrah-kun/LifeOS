import { Platform } from 'react-native';

// ─── LifeOS Theme — Ink & Amber Edition ───

export const COLORS = {
  // ── Surfaces (3-level elevation) ──
  background: '#0B0C0E',         // Level 0: page background
  card: '#16171A',               // Level 1: resting cards (SURFACE_1)
  elevated: '#1E2024',           // Level 2: hero/featured cards (SURFACE_2)
  surfaceAlt: '#111213',         // inset / pressed state

  // ── Borders ──
  border: '#2A2C31',             // default hairline
  borderStrong: '#3A3D43',       // emphasized

  // ── Text ──
  textPrimary: '#F2F1ED',        // warm off-white
  textSecondary: '#A3A29D',      // secondary body
  textMuted: '#6E6D68',          // micro-labels, placeholders

  // ── Accent — Amber (primary actions, active states, CTAs) ──
  primary: '#E3A857',
  accent: '#E3A857',
  accentHover: '#EDBB74',
  accentMutedBg: '#3A2E1C',      // amber tint bg for selected chips/nav
  accentGlow: 'rgba(227,168,87,0.18)',

  // ── Semantic: success (habits, streaks, done) ──
  success: '#6FA86F',
  successGlow: 'rgba(111,168,111,0.18)',

  // ── Semantic: warning/danger (must-do, urgent, streak-at-risk) ──
  error: '#C1584B',
  warning: '#C1584B',
  errorGlow: 'rgba(193,88,75,0.18)',
  warningGlow: 'rgba(193,88,75,0.18)',

  // ── Glass overlays (keep for backward compatibility in Journal etc) ──
  glassBg: 'rgba(30,32,36,0.7)',
  glassBgStrong: 'rgba(30,32,36,0.9)',
  glassBorder: '#2A2C31',
  glassBorderStrong: '#3A3D43',

  // ── Legacy (keep so no TS errors where referenced but not yet swept) ──
  neuShadowDark: 'rgba(0,0,0,0.5)',
  neuShadowLight: 'rgba(255,255,255,0.03)',
  neuShadowAccent: 'rgba(227,168,87,0.12)',
  overlay: 'rgba(0,0,0,0.7)',
  info: '#A3A29D',
  infoGlow: 'rgba(163,162,157,0.12)',
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const FONT_SIZES = {
  xs: 11,    // micro-labels — captions only
  sm: 14,    // body
  md: 17,    // card/section titles (semibold)
  lg: 20,    // sub-headers
  xl: 24,
  xxl: 30,   // page titles (bold)
  xxxl: 36,
  hero: 38,
};

// ── Elevation helpers ──

// SURFACE_1 — default card (Level 1)
export const NEU_CARD = Platform.select({
  ios: {
    backgroundColor: COLORS.card,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  android: {
    backgroundColor: COLORS.card,
    elevation: 3,
  },
  default: {
    backgroundColor: COLORS.card,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
  },
}) as any;

export const SURFACE_1 = NEU_CARD;

// SURFACE_2 — elevated/featured card (Level 2)
export const SURFACE_2 = Platform.select({
  ios: {
    backgroundColor: COLORS.elevated,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
  },
  android: {
    backgroundColor: COLORS.elevated,
    elevation: 6,
  },
  default: {
    backgroundColor: COLORS.elevated,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
  },
}) as any;

// Inset (pressed / recessed)
export const NEU_INSET = {
  backgroundColor: COLORS.surfaceAlt,
  borderWidth: 1,
  borderColor: COLORS.border,
} as const;

// Glass card — now maps to SURFACE_1 style with border
export const GLASS_CARD = {
  backgroundColor: COLORS.card,
  borderWidth: 1,
  borderColor: COLORS.border,
} as const;

// Strong glass → SURFACE_2
export const GLASS_CARD_STRONG = {
  backgroundColor: COLORS.elevated,
  borderWidth: 1,
  borderColor: COLORS.borderStrong,
} as const;

// ── Border radius ──
export const RADIUS = {
  sm: 8,
  md: 12,   // buttons, chips, inputs
  lg: 16,   // cards
  xl: 20,
  full: 999,
};