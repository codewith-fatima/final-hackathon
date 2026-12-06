import mongoose from 'mongoose';
import { STATUSES } from '../constants.js';

const { Schema } = mongoose;

const historySchema = new Schema(
  {
    status: { type: String, enum: STATUSES, required: true },
    by: { type: Schema.Types.ObjectId, ref: 'User' },
    byRole: String,
    note: { type: String, maxlength: 300 },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const bookingSchema = new Schema(
  {
    trackingNumber: { type: String, unique: true }, // SH-2026-0001
    customer: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    provider: { type: Schema.Types.ObjectId, ref: 'ProviderProfile', default: null, index: true },
    service: { type: Schema.Types.ObjectId, ref: 'Service', required: true },
    status: { type: String, enum: STATUSES, default: 'Requested', index: true },
    statusHistory: { type: [historySchema], default: [] },
    scheduledFor: { type: Date, required: true },
    area: { type: String, required: true, trim: true, index: true },
    address: { type: String, trim: true, maxlength: 300 },
    notes: { type: String, trim: true, maxlength: 500 },
    price: { type: Number, required: true, min: 0 },
    paymentStatus: { type: String, enum: ['unpaid', 'paid', 'refunded'], default: 'unpaid' },
    paidAt: Date,
  },
  { timestamps: true }
);

// ---- statusHistory is append-only: the only allowed write is a $push ----
function blockHistoryEdits() {
  const u = this.getUpdate() || {};
  const touches = (o) => o && Object.keys(o).some((k) => k === 'statusHistory' || k.startsWith('statusHistory.'));
  if (touches(u) || touches(u.$set) || touches(u.$unset) || touches(u.$pull) || touches(u.$pop)) {
    throw new Error('statusHistory is append-only and cannot be edited');
  }
}
bookingSchema.pre(['updateOne', 'updateMany', 'findOneAndUpdate', 'replaceOne', 'findOneAndReplace'], blockHistoryEdits);
bookingSchema.pre('save', function () {
  if (!this.isNew && this.isModified('statusHistory')) throw new Error('statusHistory is append-only and cannot be edited');
});

export default mongoose.model('Booking', bookingSchema);