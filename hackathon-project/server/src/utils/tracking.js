import Counter from '../models/Counter.js';

// Atomic $inc => two simultaneous bookings can never get the same number.
export async function nextTrackingNumber() {
  const year = new Date().getFullYear();
  const c = await Counter.findOneAndUpdate({ _id: `booking-${year}` }, { $inc: { seq: 1 } }, { new: true, upsert: true });
  return `SH-${year}-${String(c.seq).padStart(4, '0')}`;
}
