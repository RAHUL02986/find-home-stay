import { Notification } from '../models/Marketplace';
import { User } from '../models/User';

export type NotificationType =
  | 'booking' | 'payment' | 'message' | 'review' | 'payout' | 'kyc' | 'offer' | 'support' | 'system';

export async function notify(
  userId: string,
  type: NotificationType,
  title: string,
  body: string,
  data: { bookingId?: string; threadId?: string; ticketId?: string } = {},
): Promise<void> {
  try {
    const user = await User.findById(userId).select('notificationPrefs').lean();
    const prefs: any = user?.notificationPrefs ?? {};
    if (type === 'booking' || type === 'payment' || type === 'payout') {
      if (prefs.bookingUpdates === false) return;
    }
    if (type === 'message' && prefs.messages === false) return;
    if (type === 'offer' && prefs.offers === false) return;
    await Notification.create({ userId, type, title, body, ...data });
  } catch {
    /* notifications are best-effort */
  }
}

export async function notifyMany(userIds: string[], type: NotificationType, title: string, body: string, data: { bookingId?: string } = {}) {
  await Promise.all(userIds.map((id) => notify(id, type, title, body, data)));
}