import React from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { BottomTabBarProps, createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts } from '../theme';
import { CustomerTabParamList, HostTabParamList } from './types';
import { useApp } from '../context/AppContext';
import { ExploreScreen } from '../screens/customer/ExploreScreen';
import { TripsScreen } from '../screens/customer/TripsScreen';
import { WishlistScreen } from '../screens/customer/WishlistScreen';
import { InboxScreen } from '../screens/shared/InboxScreen';
import { ProfileScreen } from '../screens/shared/ProfileScreen';
import { HostDashboardScreen } from '../screens/host/HostDashboardScreen';
import { HostListingsScreen } from '../screens/host/HostListingsScreen';
import { HostBookingsScreen } from '../screens/host/HostBookingsScreen';
import { EarningsScreen } from '../screens/host/EarningsScreen';
import { IconName } from '../lib/amenities';

const CustomerTab = createBottomTabNavigator<CustomerTabParamList>();
const HostTab = createBottomTabNavigator<HostTabParamList>();

function useTabBarStyle() {
  const insets = useSafeAreaInsets();
  return {
    height: 62 + insets.bottom,
    paddingBottom: insets.bottom + 6,
    paddingTop: 8,
    backgroundColor: colors.white,
    borderTopColor: colors.border,
    borderTopWidth: 1,
    ...(Platform.OS === 'web' ? { boxShadow: '0 -4px 16px rgba(38,50,56,0.06)' as any } : null),
  };
}

function CustomTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const style = useTabBarStyle();

  return (
    <View style={[styles.tabBar, style]}>
      {state.routes.map((route, index) => {
        const { options } = descriptors[route.key];
        const focused = state.index === index;
        const color = focused ? colors.coral : colors.muted;
        const label = options.tabBarLabel ?? options.title ?? route.name;
        const icon = options.tabBarIcon?.({ focused, color, size: 24 });
        const badge = options.tabBarBadge;

        return (
          <TouchableOpacity
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            activeOpacity={0.7}
            onPress={() => {
              const event = navigation.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });

              if (!focused && !event.defaultPrevented) {
                navigation.navigate(route.name);
              }
            }}
            onLongPress={() => navigation.emit({ type: 'tabLongPress', target: route.key })}
            style={styles.tabButton}
          >
            <View style={styles.tabIcon}>
              {icon}
              {badge !== undefined ? (
                <View style={styles.tabBadge}>
                  <Text style={styles.tabBadgeText}>{badge}</Text>
                </View>
              ) : null}
            </View>
            <Text numberOfLines={1} style={[labelStyle, { color }]}>
              {typeof label === 'string' ? label : route.name}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const labelStyle = { fontFamily: fonts.semibold, fontSize: 11, marginTop: 2 };
const tabIcon =
  (active: IconName, inactive: IconName) =>
  function TabIcon({ focused, color, size }: { focused: boolean; color: string; size: number }) {
    return <Ionicons name={focused ? active : inactive} size={size - 2} color={color} />;
  };

export function CustomerTabs() {
  const style = useTabBarStyle();
  const { badges } = useApp();
  return (
    <CustomerTab.Navigator
      tabBar={(props) => <CustomTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.coral,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: style,
        tabBarShowLabel: true,
        tabBarLabelPosition: 'below-icon',
        tabBarLabelStyle: labelStyle,
        tabBarItemStyle: { paddingTop: 2 },
      }}
    >
      <CustomerTab.Screen name="Explore" component={ExploreScreen} options={{ tabBarIcon: tabIcon('compass', 'compass-outline') }} />
      <CustomerTab.Screen name="Trips" component={TripsScreen} options={{ tabBarIcon: tabIcon('briefcase', 'briefcase-outline') }} />
      <CustomerTab.Screen name="Saved" component={WishlistScreen} options={{ tabBarIcon: tabIcon('heart', 'heart-outline') }} />
      <CustomerTab.Screen
        name="Inbox"
        component={InboxScreen}
        options={{
          tabBarIcon: tabIcon('chatbubbles', 'chatbubbles-outline'),
          tabBarBadge: badges.messages > 0 ? badges.messages : undefined,
          tabBarBadgeStyle: { backgroundColor: colors.coral, fontFamily: fonts.bold, fontSize: 10 },
        }}
      />
      <CustomerTab.Screen name="Profile" component={ProfileScreen} options={{ tabBarIcon: tabIcon('person', 'person-outline') }} />
    </CustomerTab.Navigator>
  );
}

export function HostTabs() {
  const style = useTabBarStyle();
  const { badges } = useApp();
  return (
    <HostTab.Navigator
      tabBar={(props) => <CustomTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.coral,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: style,
        tabBarShowLabel: true,
        tabBarLabelPosition: 'below-icon',
        tabBarLabelStyle: labelStyle,
      }}
    >
      <HostTab.Screen name="Dashboard" component={HostDashboardScreen} options={{ tabBarIcon: tabIcon('stats-chart', 'stats-chart-outline') }} />
      <HostTab.Screen name="Listings" component={HostListingsScreen} options={{ tabBarIcon: tabIcon('home', 'home-outline') }} />
      <HostTab.Screen
        name="Requests"
        component={HostBookingsScreen}
        options={{
          title: 'Bookings',
          tabBarIcon: tabIcon('calendar', 'calendar-outline'),
          tabBarBadge: badges.notifications > 0 ? undefined : undefined,
        }}
      />
      <HostTab.Screen name="Earnings" component={EarningsScreen} options={{ tabBarIcon: tabIcon('wallet', 'wallet-outline') }} />
      <HostTab.Screen
        name="HostProfile"
        component={ProfileScreen}
        options={{
          title: 'Profile',
          tabBarIcon: tabIcon('person', 'person-outline'),
          tabBarBadge: badges.messages > 0 ? badges.messages : undefined,
          tabBarBadgeStyle: { backgroundColor: colors.coral, fontFamily: fonts.bold, fontSize: 10 },
        }}
      />
    </HostTab.Navigator>
  );
}

export function TabBarPlaceholder() {
  return (
    <View style={styles.placeholder}>
      <Text>Loading…</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingTop: 8,
    backgroundColor: colors.white,
    borderTopColor: colors.border,
    borderTopWidth: 1,
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabIcon: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBadge: {
    position: 'absolute',
    top: -7,
    right: -12,
    minWidth: 17,
    height: 17,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 9,
    backgroundColor: colors.coral,
  },
  tabBadgeText: {
    color: colors.white,
    fontFamily: fonts.bold,
    fontSize: 10,
  },
  placeholder: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
});