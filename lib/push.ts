// Web fallback: push tokens are not available in the browser build.
export async function registerForPushNotificationsAsync(): Promise<string | null> {
  return null;
}