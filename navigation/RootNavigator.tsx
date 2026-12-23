import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { colors, fonts } from '../theme';
import { RootStackParamList } from './types';
import { useApp } from '../context/AppContext';
import { CustomerTabs, HostTabs } from './Tabs';
import { AuthNavigator } from './AuthNavigator';
import { PropertyDetailScreen } from '../screens/customer/PropertyDetailScreen';
import { RoomDetailScreen } from '../screens/customer/RoomDetailScreen';
import { BookingCreateScreen } from '../screens/customer/BookingCreateScreen';
import { PaymentScreen } from '../screens/customer/PaymentScreen';
import { BookingDetailScreen } from '../screens/shared/BookingDetailScreen';
import { MapSearchScreen } from '../screens/customer/MapSearchScreen';
import { FiltersScreen } from '../screens/customer/FiltersScreen';
import { ChatScreen } from '../screens/shared/ChatScreen';
import { NotificationsScreen } from '../screens/shared/NotificationsScreen';
import { SupportScreen } from '../screens/shared/SupportScreen';
import { TicketDetailScreen } from '../screens/shared/TicketDetailScreen';
import { NewTicketScreen } from '../screens/shared/NewTicketScreen';
import { CouponsScreen } from '../screens/shared/CouponsScreen';
import { EditProfileScreen } from '../screens/shared/EditProfileScreen';
import { SettingsScreen } from '../screens/shared/SettingsScreen';
import { WriteReviewScreen } from '../screens/customer/WriteReviewScreen';
import { SandboxInfoScreen } from '../screens/shared/SandboxInfoScreen';
import { PropertyEditorScreen } from '../screens/host/PropertyEditorScreen';
import { RoomEditorScreen } from '../screens/host/RoomEditorScreen';
import { AvailabilityScreen } from '../screens/host/AvailabilityScreen';
import { KycScreen } from '../screens/host/KycScreen';
import { PayoutMethodScreen } from '../screens/host/PayoutMethodScreen';
import { HostReviewsScreen } from '../screens/host/HostReviewsScreen';
import { HostCouponsScreen } from '../screens/host/HostCouponsScreen';
import { AdminDashboardScreen } from '../screens/admin/AdminDashboardScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();

const screenOptions = {
  headerStyle: { backgroundColor: colors.white },
  headerTitleStyle: { fontFamily: fonts.bold, fontSize: 17, color: colors.charcoal },
  headerTintColor: colors.charcoal,
  headerShadowVisible: false,
  headerBackTitle: '',
  contentStyle: { backgroundColor: colors.surface },
} as const;

export function RootNavigator() {
  const { user, guest, booting, activeMode } = useApp();

  if (booting) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.white }}>
        <ActivityIndicator color={colors.coral} size="large" />
      </View>
    );
  }

  const signedInOrGuest = !!user || guest;

  return (
    <Stack.Navigator screenOptions={screenOptions}>
      {signedInOrGuest ? (
        <>
          <Stack.Screen name="Main" component={activeMode === 'host' && user ? HostTabs : CustomerTabs} options={{ headerShown: false }} />
          <Stack.Screen name="PropertyDetail" component={PropertyDetailScreen} options={{ headerShown: false }} />
      <Stack.Screen name="RoomDetail" component={RoomDetailScreen} options={{ title: 'Room details' }} />
      <Stack.Screen name="BookingCreate" component={BookingCreateScreen} options={{ title: 'Confirm and pay' }} />
      <Stack.Screen name="Payment" component={PaymentScreen} options={{ title: 'Payment' }} />
      <Stack.Screen name="BookingDetail" component={BookingDetailScreen} options={{ title: 'Booking' }} />
      <Stack.Screen name="MapSearch" component={MapSearchScreen} options={{ headerShown: false }} />
      <Stack.Screen name="Filters" component={FiltersScreen} options={{ presentation: 'modal', title: 'Filters' }} />
      <Stack.Screen name="Chat" component={ChatScreen} options={{ title: 'Conversation' }} />
      <Stack.Screen name="Notifications" component={NotificationsScreen} options={{ title: 'Notifications' }} />
      <Stack.Screen name="Support" component={SupportScreen} options={{ title: 'Help & support' }} />
      <Stack.Screen name="TicketDetail" component={TicketDetailScreen} options={{ title: 'Support ticket' }} />
      <Stack.Screen name="NewTicket" component={NewTicketScreen} options={{ title: 'New ticket', presentation: 'modal' }} />
      <Stack.Screen name="Coupons" component={CouponsScreen} options={{ title: 'Offers & coupons' }} />
      <Stack.Screen name="EditProfile" component={EditProfileScreen} options={{ title: 'Edit profile' }} />
      <Stack.Screen name="Settings" component={SettingsScreen} options={{ title: 'Settings' }} />
      <Stack.Screen name="WriteReview" component={WriteReviewScreen} options={{ title: 'Write a review' }} />
      <Stack.Screen name="SandboxInfo" component={SandboxInfoScreen} options={{ title: 'Sandbox mode', presentation: 'modal' }} />
      <Stack.Screen name="PropertyEditor" component={PropertyEditorScreen} options={{ title: 'Property' }} />
      <Stack.Screen name="RoomEditor" component={RoomEditorScreen} options={{ title: 'Room' }} />
      <Stack.Screen name="Availability" component={AvailabilityScreen} options={{ title: 'Availability & pricing' }} />
      <Stack.Screen name="Kyc" component={KycScreen} options={{ title: 'Identity verification' }} />
      <Stack.Screen name="PayoutMethod" component={PayoutMethodScreen} options={{ title: 'Payout method' }} />
      <Stack.Screen name="HostReviews" component={HostReviewsScreen} options={{ title: 'Guest reviews' }} />
      <Stack.Screen name="HostCoupons" component={HostCouponsScreen} options={{ title: 'Offers & coupons' }} />
      <Stack.Screen name="AdminDashboard" component={AdminDashboardScreen} options={{ title: 'Admin approval' }} />
        </>
      ) : (
        <Stack.Screen name="Auth" component={AuthNavigator} options={{ headerShown: false }} />
      )}
    </Stack.Navigator>
  );
}