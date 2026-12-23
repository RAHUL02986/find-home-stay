import { Schema, model, Types } from 'mongoose';

const notificationPrefsSchema = new Schema(
  {
    bookingUpdates: { type: Boolean, default: true },
    messages: { type: Boolean, default: true },
    offers: { type: Boolean, default: true },
    push: { type: Boolean, default: true },
  },
  { _id: false },
);

const payoutMethodSchema = new Schema(
  {
    type: { type: String, enum: ['bank', 'upi'], required: true },
    accountHolder: String,
    accountLast4: String,
    ifsc: String,
    upiId: String,
    verified: { type: Boolean, default: false },
  },
  { _id: false },
);

const hostProfileSchema = new Schema(
  {
    kycStatus: { type: String, enum: ['not_started', 'pending', 'verified', 'rejected'], default: 'not_started' },
    kycSubmittedAt: Date,
    kycReviewedAt: Date,
    kycRejectionReason: String,
    superhost: { type: Boolean, default: false },
    responseRate: { type: Number, default: 100 },
    responseTime: { type: String, default: 'within a day' },
    joinedAt: Date,
    payoutMethod: payoutMethodSchema,
    payoutVerified: { type: Boolean, default: false },
  },
  { _id: false },
);

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: String,
    avatar: String,
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['customer', 'host', 'admin'], default: 'customer' },
    bio: String,
    city: String,
    languages: [String],
    verified: { type: Boolean, default: false },
    notificationPrefs: notificationPrefsSchema,
    hostProfile: hostProfileSchema,
    pushToken: String,
    resetTokenHash: String,
    resetTokenExpiresAt: Date,
  },
  { timestamps: true },
);

userSchema.methods.toPublic = function (this: any) {
  return {
    id: String(this._id),
    name: this.name,
    email: this.email,
    phone: this.phone,
    avatar: this.avatar,
    role: this.role,
    bio: this.bio,
    city: this.city,
    languages: this.languages,
    verified: this.verified,
    createdAt: this.createdAt,
    notificationPrefs: this.notificationPrefs,
    hostProfile: this.hostProfile
      ? {
          kycStatus: this.hostProfile.kycStatus,
          kycSubmittedAt: this.hostProfile.kycSubmittedAt,
          kycReviewedAt: this.hostProfile.kycReviewedAt,
          kycRejectionReason: this.hostProfile.kycRejectionReason,
          superhost: this.hostProfile.superhost,
          responseRate: this.hostProfile.responseRate,
          responseTime: this.hostProfile.responseTime,
          joinedAt: this.hostProfile.joinedAt,
          payoutMethod: this.hostProfile.payoutMethod,
          payoutVerified: this.hostProfile.payoutVerified,
        }
      : undefined,
  };
};

export const User = model('User', userSchema);
export type UserDoc = any;
export const asId = (v: string | Types.ObjectId) => new Types.ObjectId(String(v));