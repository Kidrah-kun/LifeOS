/**
 * SplashScreen — animated welcome screen shown on every cold launch.
 * Uses react-native-reanimated for 60fps native animations.
 */
import React, { useEffect } from 'react';
import { View, Text, StyleSheet, Dimensions, Image } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withDelay,
  runOnJS,
  Easing,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Zap } from 'lucide-react-native';

const DURATION = 1200; // total splash duration in ms before fading out

interface Props {
  onFinish: () => void;
}

export default function SplashScreen({ onFinish }: Props) {
  // Shared values
  const screenOpacity  = useSharedValue(1);
  const logoScale      = useSharedValue(0.95);
  const logoOpacity    = useSharedValue(0);
  const titleOpacity   = useSharedValue(0);
  const taglineOpacity = useSharedValue(0);

  useEffect(() => {
    // --- Logo ---
    logoOpacity.value = withTiming(1, { duration: 500, easing: Easing.out(Easing.ease) });
    logoScale.value   = withTiming(1, { duration: 500, easing: Easing.out(Easing.ease) });

    // --- Title ---
    titleOpacity.value = withDelay(150, withTiming(1, { duration: 400 }));

    // --- Tagline ---
    taglineOpacity.value = withDelay(300, withTiming(1, { duration: 400 }));

    // --- Fade out entire screen ---
    const timer = setTimeout(() => {
      screenOpacity.value = withTiming(0, { duration: 400 }, (done) => {
        if (done) runOnJS(onFinish)();
      });
    }, DURATION);

    return () => clearTimeout(timer);
  }, []);

  // Animated styles
  const screenStyle   = useAnimatedStyle(() => ({ opacity: screenOpacity.value }));
  const logoStyle     = useAnimatedStyle(() => ({
    transform: [{ scale: logoScale.value }],
    opacity: logoOpacity.value,
  }));
  const titleStyle    = useAnimatedStyle(() => ({
    opacity: titleOpacity.value,
  }));
  const taglineStyle  = useAnimatedStyle(() => ({
    opacity: taglineOpacity.value,
  }));

  return (
    <Animated.View style={[styles.root, screenStyle]} pointerEvents="none">
      {/* Deep space background */}
      <Image 
        source={require('../../../assets/images/splash_bg.png')} 
        style={StyleSheet.absoluteFill} 
        resizeMode="cover" 
      />

      {/* Logo badge */}
      <Animated.View style={[styles.logoBadge, logoStyle]}>
        <LinearGradient
          colors={['#a78bfa', '#7c3aed', '#ec4899']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.logoGradient}
        >
          <Zap size={44} color="#FFF" fill="#FFF" />
        </LinearGradient>
        {/* Outer ring glow */}
        <View style={styles.logoRing} />
      </Animated.View>

      {/* Title */}
      <Animated.View style={titleStyle}>
        <Text style={styles.title}>LIFE<Text style={styles.titleAccent}>OS</Text></Text>
      </Animated.View>

      {/* Tagline */}
      <Animated.View style={taglineStyle}>
        <Text style={styles.tagline}>Your second brain, engineered.</Text>
      </Animated.View>

      <Text style={styles.versionText}>v1.0</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 9999,
  },
  logoBadge: {
    marginBottom: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoGradient: {
    width: 96,
    height: 96,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoRing: {
    position: 'absolute',
    width: 112,
    height: 112,
    borderRadius: 34,
    borderWidth: 1,
    borderColor: 'rgba(167,139,250,0.25)',
  },
  title: {
    fontSize: 42,
    fontWeight: '900',
    color: '#FFF',
    letterSpacing: 14,
    marginBottom: 10,
  },
  titleAccent: {
    color: '#a78bfa',
  },
  tagline: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.45)',
    letterSpacing: 0.8,
    textAlign: 'center',
  },
  versionText: {
    position: 'absolute',
    bottom: 44,
    fontSize: 10,
    color: 'rgba(255,255,255,0.2)',
    letterSpacing: 2,
  },
});
