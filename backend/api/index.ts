import type { Request, Response } from 'express';
import { createApp } from '../src/app';
import { connectDatabase } from '../src/config/db';

const app = createApp();
let databaseConnection: Promise<void> | null = null;

async function ensureDatabase() {
  if (!databaseConnection) {
    databaseConnection = connectDatabase().catch((error) => {
      databaseConnection = null;
      throw error;
    });
  }
  await databaseConnection;
}

export default async function handler(req: Request, res: Response) {
  await ensureDatabase();
  return app(req, res);
}
