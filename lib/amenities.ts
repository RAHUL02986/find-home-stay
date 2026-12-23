import { PropertyType } from '../types';
import Ionicons from '@expo/vector-icons/Ionicons';

export type IconName = keyof typeof Ionicons.glyphMap;

export const AMENITIES: { id: string; label: string; icon: IconName }[] = [
  { id: 'wifi', label: 'Fast Wi-Fi', icon: 'wifi-outline' },
  { id: 'ac', label: 'Air conditioning', icon: 'snow-outline' },
  { id: 'pool', label: 'Swimming pool', icon: 'water-outline' },
  { id: 'parking', label: 'Free parking', icon: 'car-outline' },
  { id: 'kitchen', label: 'Kitchen', icon: 'restaurant-outline' },
  { id: 'workspace', label: 'Dedicated workspace', icon: 'laptop-outline' },
  { id: 'breakfast', label: 'Breakfast included', icon: 'cafe-outline' },
  { id: 'hot_water', label: 'Hot water', icon: 'thermometer-outline' },
  { id: 'washer', label: 'Washer', icon: 'shirt-outline' },
  { id: 'terrace', label: 'Private terrace', icon: 'sunny-outline' },
  { id: 'garden', label: 'Garden', icon: 'leaf-outline' },
  { id: 'sea_view', label: 'Sea view', icon: 'boat-outline' },
  { id: 'mountain_view', label: 'Mountain view', icon: 'trail-sign-outline' },
  { id: 'fireplace', label: 'Fireplace', icon: 'flame-outline' },
  { id: 'bonfire', label: 'Bonfire pit', icon: 'bonfire-outline' },
  { id: 'boat_access', label: 'Boat access', icon: 'navigate-outline' },
  { id: 'gym', label: 'Gym', icon: 'barbell-outline' },
  { id: 'ev_charging', label: 'EV charging', icon: 'flash-outline' },
  { id: 'pet_friendly', label: 'Pet friendly', icon: 'paw-outline' },
  { id: 'power_backup', label: 'Power backup', icon: 'battery-charging-outline' },
  { id: 'security', label: '24×7 security', icon: 'shield-checkmark-outline' },
];

export function amenityInfo(id: string) {
  return AMENITIES.find((a) => a.id === id) ?? { id, label: id.replace(/_/g, ' '), icon: 'checkmark-circle-outline' as IconName };
}

export const PROPERTY_TYPES: { id: PropertyType; label: string; icon: IconName }[] = [
  { id: 'villa', label: 'Villa', icon: 'home-outline' },
  { id: 'homestay', label: 'Homestay', icon: 'bed-outline' },
  { id: 'cottage', label: 'Cottage', icon: 'leaf-outline' },
  { id: 'apartment', label: 'Apartment', icon: 'business-outline' },
  { id: 'houseboat', label: 'Houseboat', icon: 'boat-outline' },
  { id: 'treehouse', label: 'Treehouse', icon: 'git-branch-outline' },
  { id: 'farmhouse', label: 'Farmhouse', icon: 'nutrition-outline' },
  { id: 'heritage', label: 'Heritage', icon: 'library-outline' },
  { id: 'camp', label: 'Desert camp', icon: 'bonfire-outline' },
  { id: 'chalet', label: 'Chalet', icon: 'snow-outline' },
];

export function propertyTypeLabel(type: PropertyType): string {
  return PROPERTY_TYPES.find((t) => t.id === type)?.label ?? type;
}

export const CANCELLATION_COPY: Record<string, { title: string; summary: string }> = {
  flexible: {
    title: 'Flexible',
    summary: 'Full refund up to 24 hours before check-in. After that, no refund.',
  },
  moderate: {
    title: 'Moderate',
    summary: 'Full refund up to 5 days before check-in, 50% up to 24 hours before.',
  },
  strict: {
    title: 'Strict',
    summary: 'Full refund up to 14 days before check-in, 50% up to 7 days before.',
  },
};

export const BED_LABELS: Record<string, string> = {
  king: 'King bed',
  queen: 'Queen bed',
  double: 'Double bed',
  twin: 'Twin beds',
  single: 'Single bed',
  bunk: 'Bunk bed',
  sofa: 'Sofa bed',
};