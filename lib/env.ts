import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * The app runs in one of two modes:
 *  - live:    EXPO_PUBLIC_API_URL points at the StayFinder API (Node/Express + MongoDB).
 *  - sandbox: no API configured. Everything runs against a local, clearly labelled
 *             demo store. Bookings and payments created in sandbox mode are simulated
 *             and are never presented as real, verified transactions.
 */
const extra = (Constants.expoConfig?.extra ?? {}) as Record<string, string | undefined>;

export const API_URL = (process.env.EXPO_PUBLIC_API_URL || extra.apiUrl || '').replace(/\/+$/, '');

export const IS_SANDBOX = !API_URL;

export const MODE: 'live' | 'sandbox' = IS_SANDBOX ? 'sandbox' : 'live';

/** Razorpay key id is public by design; the secret never ships to the client. */
export const RAZORPAY_KEY_ID = process.env.EXPO_PUBLIC_RAZORPAY_KEY_ID || extra.razorpayKeyId || '';

export const APP_VERSION = Constants.expoConfig?.version ?? '1.0.0';

export const HOSTED_CHECKOUT_BASE = API_URL ? `${API_URL}/payments/checkout` : '';

export const IS_WEB = Platform.OS === 'web';