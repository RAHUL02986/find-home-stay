import { createSandboxClient } from './sandbox/sandboxClient';
import { createLiveClient } from './liveClient';
import { DataClient } from './client';
import { MODE } from './env';

let instance: DataClient | null = null;

/** Single client instance for the whole app, chosen once at start-up. */
export function getClient(): DataClient {
  if (!instance) {
    instance = MODE === 'live' ? createLiveClient() : createSandboxClient();
  }
  return instance;
}