import mongoose from 'mongoose';
import { env } from './env';
import { Property } from '../models/Property';
import { KycSubmission } from '../models/Marketplace';
import { User } from '../models/User';

mongoose.set('strictQuery', true);

export async function connectDatabase(): Promise<void> {
  await mongoose.connect(env.MONGODB_URI, {
    autoIndex: env.NODE_ENV !== 'production',
  });
  await Property.updateMany(
    { isPublished: true, approvalStatus: { $exists: false } },
    { $set: { approvalStatus: 'approved' } },
  );
  const kycDocs = await KycSubmission.find({ status: { $in: ['pending', 'verified', 'rejected'] } })
    .select('userId status')
    .lean();
  await Promise.all(
    kycDocs.map((doc) =>
      User.updateOne(
        { _id: doc.userId },
        { $set: { 'hostProfile.kycStatus': doc.status } },
      ),
    ),
  );
  // eslint-disable-next-line no-console
  console.log(`[db] connected to ${mongoose.connection.host}/${mongoose.connection.name}`);
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
}