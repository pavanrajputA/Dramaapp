import { Tabs, type BottomTabBarProps } from 'expo-router/js-tabs';
import React from 'react';
import { Pressable, View } from 'react-native';
import { Icon, type IconName } from '@/components/Icon';
import { T } from '@/components/ui';
import { useApp } from '@/state/AppState';
import { colors, TAB_BAR_HEIGHT } from '@/theme';

const TABS: { name: string; icon: IconName; key: 'feed' | 'discover' | 'rewards' | 'me' }[] = [
  { name: 'index', icon: 'play', key: 'feed' },
  { name: 'discover', icon: 'compass', key: 'discover' },
  { name: 'rewards', icon: 'gift', key: 'rewards' },
  { name: 'profile', icon: 'user', key: 'me' },
];



function TabBar({ state, navigateToTab, insets }: BottomTabBarProps) {
  const { t } = useApp();
  return (
    <View
      accessibilityRole="tablist"
      style={{
        flexDirection: 'row',
        height: TAB_BAR_HEIGHT + insets.bottom,
        paddingBottom: insets.bottom,
        backgroundColor: colors.bg,
        borderTopWidth: 1,
        borderTopColor: colors.line,
      }}
    >
      {state.routes.map((route, i) => {
        const tab = TABS.find((x) => x.name === route.name);
        if (!tab) return null;
        const focused = state.index === i;
        const color = focused ? colors.coin : colors.muted;
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            onPress={() => navigateToTab(route.key)}
            style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 }}
          >
            <Icon name={tab.icon} size={26} color={color} strokeWidth={2} />
            <T v={focused ? 'smallBold' : 'small'} color={color} style={{ fontSize: 14, fontFamily: focused ? 'Mukta_700Bold' : 'Mukta_600SemiBold' }}>
              {t.nav[tab.key]}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TabLayout() {
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}>
      {TABS.map((tab) => (
        <Tabs.Screen key={tab.name} name={tab.name} />
      ))}
    </Tabs>
  );
}
