import { Tabs } from 'expo-router';
import { Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppHeader, colors } from '../../components/ui';

export default function TabsLayout() {
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.background }}>
      <AppHeader />
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.navy,
          tabBarInactiveTintColor: colors.muted,
          tabBarIcon: () => null,
          tabBarLabelStyle: { fontSize: 12, fontWeight: '700', paddingBottom: 3 },
          tabBarStyle: Platform.OS === 'web'
            ? { display: 'none' }
            : { height: 60, paddingTop: 7, borderTopColor: colors.border, backgroundColor: colors.white },
          tabBarHideOnKeyboard: true,
        }}
      >
        <Tabs.Screen name="index" options={{ title: 'New sale' }} />
        <Tabs.Screen name="receipts" options={{ title: 'Receipts' }} />
        <Tabs.Screen name="station" options={{ title: 'Station' }} />
      </Tabs>
    </SafeAreaView>
  );
}
