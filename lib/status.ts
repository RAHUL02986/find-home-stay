import { Booking, PaymentStatus, BookingStatus } from '../types';
import { IconName } from './amenities';
import { Tone } from '../components/ui';

export interface StatusMeta {
  label: string;
  tone: Tone;
  icon: IconName;
  description: string;
}

/**
 * Status labels are deliberately literal: a booking is only ever shown as
 * "Confirmed" when the payment has been captured AND the host has accepted
 * (or the listing is Instant Book). Records created in sandbox mode carry a
 * "simulated" marker everywhere they are rendered.
 */
export function bookingStatusMeta(b: Pick<Booking, 'status' | 'paymentStatus' | 'isSimulated'>): StatusMeta {
  const sim = b.isSimulated ? ' (simulated)' : '';
  switch (b.status) {
    case 'hold':
      return {
        label: `Payment pending${sim}`,
        tone: 'warning',
        icon: 'time-outline',
        description: 'Your room is held, but this booking is not confirmed until the payment is captured and verified.',
      };
    case 'payment_verified':
      return {
        label: `Awaiting host${sim}`,
        tone: 'info',
        icon: 'hourglass-outline',
        description: 'Payment is verified. The host still has to accept before the booking is confirmed.',
      };
    case 'confirmed':
      return {
        label: `Confirmed${sim}`,
        tone: 'success',
        icon: 'checkmark-circle',
        description: 'Payment verified and the host has accepted your stay.',
      };
    case 'completed':
      return { label: 'Completed', tone: 'neutral', icon: 'flag-outline', description: 'This stay has ended.' };
    case 'cancelled':
      return { label: 'Cancelled', tone: 'error', icon: 'close-circle-outline', description: 'This booking was cancelled.' };
    case 'declined':
      return { label: 'Declined by host', tone: 'error', icon: 'close-circle-outline', description: 'The host could not accommodate this request.' };
    case 'expired':
      return { label: 'Expired', tone: 'neutral', icon: 'timer-outline', description: 'Payment was not completed before the hold expired.' };
    default:
      return { label: b.status, tone: 'neutral', icon: 'help-circle-outline', description: '' };
  }
}

export function paymentStatusMeta(status: PaymentStatus, isSimulated?: boolean): { label: string; tone: Tone } | null {
  const sim = isSimulated ? ' (simulated)' : '';
  switch (status) {
    case 'unpaid':
      return { label: 'Not paid', tone: 'warning' };
    case 'created':
      return { label: 'Payment started', tone: 'info' };
    case 'captured':
      return { label: `Captured & verified${sim}`, tone: 'success' };
    case 'failed':
      return { label: 'Failed', tone: 'error' };
    case 'refund_pending':
      return { label: 'Refund pending', tone: 'warning' };
    case 'refunded':
      return { label: `Refunded${sim}`, tone: 'neutral' };
    case 'partially_refunded':
      return { label: `Partially refunded${sim}`, tone: 'neutral' };
    default:
      return null;
  }
}

export const STATUS_FILTERS: { id: 'all' | BookingStatus; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'hold', label: 'Payment pending' },
  { id: 'payment_verified', label: 'Awaiting host' },
  { id: 'confirmed', label: 'Confirmed' },
  { id: 'completed', label: 'Completed' },
  { id: 'cancelled', label: 'Cancelled' },
];