import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { CompositeScreenProps } from '@react-navigation/native';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';

export type RootStackParamList = {
  Auth: undefined;
  Main: undefined;
  PropertyDetail: { propertyId: string; checkIn?: string; checkOut?: string; guests?: number };
  RoomDetail: { roomId: string; propertyId: string };
  BookingCreate: { propertyId: string; roomId: string; checkIn?: string; checkOut?: string; guests?: number };
  Payment: { bookingId: string };
  BookingDetail: { bookingId: string };
  MapSearch: { query?: string } | undefined;
  Filters: undefined;
  Chat: { threadId: string };
  Notifications: undefined;
  Support: undefined;
  TicketDetail: { ticketId: string };
  NewTicket: { bookingId?: string } | undefined;
  Coupons: { bookingId?: string } | undefined;
  EditProfile: undefined;
  Settings: undefined;
  WriteReview: { bookingId: string };
  SandboxInfo: undefined;
  // host
  PropertyEditor: { propertyId?: string } | undefined;
  RoomEditor: { propertyId: string; roomId?: string };
  Availability: { roomId: string; propertyId: string };
  Kyc: undefined;
  PayoutMethod: undefined;
  HostReviews: undefined;
  HostCoupons: undefined;
  AdminDashboard: undefined;
};

export type CustomerTabParamList = {
  Explore: undefined;
  Trips: undefined;
  Saved: undefined;
  Inbox: undefined;
  Profile: undefined;
};

export type HostTabParamList = {
  Dashboard: undefined;
  Listings: undefined;
  Requests: undefined;
  Earnings: undefined;
  HostProfile: undefined;
};

export type RootScreenProps<T extends keyof RootStackParamList> = NativeStackScreenProps<RootStackParamList, T>;

export type CustomerTabScreenProps<T extends keyof CustomerTabParamList> = CompositeScreenProps<
  BottomTabScreenProps<CustomerTabParamList, T>,
  NativeStackScreenProps<RootStackParamList>
>;

export type HostTabScreenProps<T extends keyof HostTabParamList> = CompositeScreenProps<
  BottomTabScreenProps<HostTabParamList, T>,
  NativeStackScreenProps<RootStackParamList>
>;