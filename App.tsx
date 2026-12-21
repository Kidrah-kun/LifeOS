import React, { useState } from 'react';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Home, ListTodo, CalendarDays, Brain, User, Settings, Flower } from 'lucide-react-native';
import { COLORS } from './src/theme';
import { Platform, View } from 'react-native';
import { initializeNotifications, rescheduleAllHabitNotifications } from './src/utils/notifications';
import { base44 } from './src/api/base44Client';
import { createTimerChannel } from './src/utils/timerService';
import SplashScreen from './src/components/lifeos/SplashScreen';
import { ToastProvider } from './src/components/lifeos/Toast';

import Dashboard from './src/screens/Dashboard';
import Tasks from './src/screens/Tasks';
import Habits from './src/screens/Habits';
import Focus from './src/screens/Focus';
import Profile from './src/screens/Profile';
import Health from './src/screens/Health';
import Journal from './src/screens/Journal';
import Stats from './src/screens/Stats';
import Intelligence from './src/screens/Intelligence';
import Reminders from './src/screens/Reminders';
import Events from './src/screens/Events';
import WeeklyReview from './src/screens/WeeklyReview';
import ScreenTime from './src/screens/ScreenTime';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

const NavigationTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: COLORS.background,
    card: COLORS.card,
    text: COLORS.textPrimary,
    border: COLORS.border,
    primary: COLORS.accent,
  },
};

function MainTabs() {
  const insets = useSafeAreaInsets();
  
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: COLORS.card,
          borderTopColor: 'rgba(255,255,255,0.06)',
          borderTopWidth: 1,
          height: 56 + Math.max(insets.bottom, 8),
          paddingBottom: Math.max(insets.bottom, 8),
          paddingTop: 8,
          // Neumorphic top shadow
          shadowColor: '#000',
          shadowOffset: { width: 0, height: -4 },
          shadowOpacity: 0.4,
          shadowRadius: 12,
          elevation: 10,
        },
        tabBarActiveTintColor: COLORS.accent,
        tabBarInactiveTintColor: COLORS.textMuted,
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: '600',
          letterSpacing: 0.2,
        },
      }}
    >
      <Tab.Screen name="Dashboard" component={Dashboard} options={{ tabBarIcon: ({ color, size }) => <Home color={color} size={size} /> }} />
      <Tab.Screen name="Tasks" component={Tasks} options={{ tabBarIcon: ({ color, size }) => <ListTodo color={color} size={size} /> }} />
      <Tab.Screen name="Habits" component={Habits} options={{ tabBarIcon: ({ color, size }) => <CalendarDays color={color} size={size} /> }} />
      <Tab.Screen name="Focus" component={Focus} options={{ tabBarIcon: ({ color, size }) => <Brain color={color} size={size} /> }} />
      <Tab.Screen name="Profile" component={Profile} options={{ tabBarIcon: ({ color, size }) => <User color={color} size={size} /> }} />
    </Tab.Navigator>
  );
}

export default function App() {
  const [splashDone, setSplashDone] = useState(false);

  React.useEffect(() => {
    if (Platform.OS === 'web') return;
    (async () => {
      try {
        await Promise.all([initializeNotifications(), createTimerChannel()]);
        const habits = await base44.entities.Habit.list();
        await rescheduleAllHabitNotifications(habits);
      } catch (e) {
        console.warn('Startup init error:', e);
      }
    })();
  }, []);

  return (
    <SafeAreaProvider>
      <NavigationContainer theme={NavigationTheme}>
        <Stack.Navigator screenOptions={{ headerShown: false, presentation: 'modal' }}>
          <Stack.Screen name="MainTabs" component={MainTabs} />
          <Stack.Screen name="Health" component={Health} />
          <Stack.Screen name="Journal" component={Journal} />
          <Stack.Screen name="Stats" component={Stats} />
          <Stack.Screen name="Intelligence" component={Intelligence} />
          <Stack.Screen name="Reminders" component={Reminders} />
          <Stack.Screen name="Events" component={Events} />
          <Stack.Screen name="WeeklyReview" component={WeeklyReview} />
          <Stack.Screen name="ScreenTime" component={ScreenTime} />
        </Stack.Navigator>
      </NavigationContainer>

      {/* Toast notifications — must be outside NavigationContainer */}
      <ToastProvider />

      {/* Splash screen overlay — shown on cold launch */}
      {!splashDone && Platform.OS !== 'web' && (
        <SplashScreen onFinish={() => setSplashDone(true)} />
      )}
    </SafeAreaProvider>
  );
}
