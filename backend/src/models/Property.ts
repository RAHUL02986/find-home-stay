import { Schema, model } from 'mongoose';

const roomSchema = new Schema(
  {
    propertyId: { type: Schema.Types.ObjectId, ref: 'Property', required: true, index: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    bedType: { type: String, default: 'queen' },
    bedCount: { type: Number, default: 1 },
    maxGuests: { type: Number, default: 2 },
    sizeSqFt: { type: Number, default: 0 },
    images: { type: [String], default: [] },
    amenities: { type: [String], default: [] },
    basePrice: { type: Number, required: true, min: 10000 },
    cleaningFee: { type: Number, default: 0 },
    totalUnits: { type: Number, default: 1, min: 1 },
    minNights: { type: Number, default: 1 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const Room = model('Room', roomSchema);

const propertySchema = new Schema(
  {
    hostId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true },
    type: { type: String, required: true },
    description: { type: String, default: '' },
    city: { type: String, required: true, trim: true },
    state: { type: String, default: '' },
    country: { type: String, default: 'India' },
    address: { type: String, default: '' },
    location: {
      lat: { type: Number, required: true },
      lng: { type: Number, required: true },
    },
    images: { type: [String], default: [] },
    amenities: { type: [String], default: [] },
    rating: { type: Number, default: 0 },
    reviewCount: { type: Number, default: 0 },
    cancellationPolicy: { type: String, enum: ['flexible', 'moderate', 'strict'], default: 'moderate' },
    houseRules: { type: [String], default: [] },
    checkInTime: { type: String, default: '2:00 PM' },
    checkOutTime: { type: String, default: '11:00 AM' },
    minNights: { type: Number, default: 1 },
    maxNights: { type: Number, default: 28 },
    instantBook: { type: Boolean, default: false },
    featured: { type: Boolean, default: false },
    isPublished: { type: Boolean, default: false },
    approvalStatus: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true },
  },
  { timestamps: true },
);

propertySchema.index({ city: 1, isPublished: 1 });
propertySchema.index({ title: 'text', city: 'text', description: 'text' });

export const Property = model('Property', propertySchema);