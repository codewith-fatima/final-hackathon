import mongoose from 'mongoose';

const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: ['topup', 'payment', 'refund'], required: true },
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking' },
    amount: { type: Number, required: true, min: 1 },
    status: { type: String, enum: ['pending', 'success', 'failed'], default: 'pending' },
    idempotencyKey: { type: String, required: true },
    balanceAfter: Number,
    failureReason: String,
  },
  { timestamps: true }
);

// The database itself guarantees one transaction per (user, key): a retry can never double charge.
schema.index({ user: 1, idempotencyKey: 1 }, { unique: true });

export default mongoose.model('Transaction', schema);