import { Router } from 'express';
import mongoose from 'mongoose';
import Booking from '../models/Booking.js';
import Service from '../models/Service.js';
import ProviderProfile from '../models/ProviderProfile.js';
import Transaction from '../models/Transaction.js';
import User from '../models/User.js';
import { protect, requireRole } from '../middleware/auth.js';
import { TRANSITIONS } from '../constants.js';
import { nextTrackingNumber } from '../utils/tracking.js';
import { notify } from '../utils/notify.js';
import { emitToUser } from '../utils/socket.js';

const router = Router();
router.use(protect);

const populate = (q) =>
  q
    .populate('service', 'name category minPrice maxPrice')
    .populate('customer', 'name email phone')
    .populate({ path: 'provider', select: 'user areasServed status', populate: { path: 'user', select: 'name phone' } });

// ---- ownership check shared by every read endpoint ----
async function canView(user, booking) {
  if (user.role === 'admin') return true;
  if (user.role === 'customer') return booking.customer._id ? booking.customer._id.equals(user._id) : booking.customer.equals(user._id);
  const profile = await ProviderProfile.findOne({ user: user._id, status: 'verified' });
  if (!profile) return false;
  const providerId = booking.provider?._id || booking.provider;
  if (providerId) return providerId.equals(profile._id);
  const serviceId = booking.service?._id || booking.service;
  return booking.status === 'Requested' && profile.service.equals(serviceId) && profile.areasServed.includes(booking.area);
}

// REFUND: when a PAID booking is cancelled, the money goes back to the customer's wallet exactly once.
async function refundIfPaid(booking) {
  // claim first: only one caller can flip paid -> refunded, so a refund can never be issued twice
  const claimed = await Booking.findOneAndUpdate({ _id: booking._id, paymentStatus: 'paid' }, { $set: { paymentStatus: 'refunded' } });
  if (!claimed) return null;
  const payment = await Transaction.findOne({ booking: booking._id, type: 'payment', status: 'success' });
  const amount = payment?.amount ?? booking.price;
  const user = await User.findByIdAndUpdate(booking.customer, { $inc: { walletBalance: amount } }, { new: true });
  const tx = await Transaction.create({ user: booking.customer, type: 'refund', booking: booking._id, amount, status: 'success', idempotencyKey: `refund-${booking._id}`, balanceAfter: user.walletBalance });
  await notify(booking.customer, { type: 'payment', title: 'Refund issued', message: `PKR ${amount} refunded to your wallet for ${booking.trackingNumber}`, booking: booking._id });
  return tx;
}

// CREATE booking (customer)
router.post('/', requireRole('customer'), async (req, res) => {
  const { serviceId, providerId, scheduledFor, area, address, notes, price } = req.body;
  if (!mongoose.isValidObjectId(serviceId) || !area || !scheduledFor) return res.status(400).json({ message: 'serviceId, area and scheduledFor are required' });
  const service = await Service.findById(serviceId);
  if (!service) return res.status(404).json({ message: 'Service not found' });

  const when = new Date(scheduledFor);
  if (isNaN(when) || when < new Date()) return res.status(400).json({ message: 'scheduledFor must be a future date' });

  const finalPrice = price === undefined || price === '' ? service.minPrice : Number(price);
  if (!Number.isFinite(finalPrice) || finalPrice < service.minPrice || finalPrice > service.maxPrice) {
    return res.status(400).json({ message: `Price must be between PKR ${service.minPrice} and ${service.maxPrice}` });
  }

  let provider = null;
  if (providerId) {
    if (!mongoose.isValidObjectId(providerId)) return res.status(400).json({ message: 'Invalid providerId' });
    provider = await ProviderProfile.findOne({ _id: providerId, status: 'verified', service: service._id });
    if (!provider) return res.status(400).json({ message: 'That provider is not verified for this service' });
  }

  const booking = await Booking.create({
    trackingNumber: await nextTrackingNumber(),
    customer: req.user._id,
    provider: provider?._id || null,
    service: service._id,
    scheduledFor: when,
    area: String(area).trim(),
    address,
    notes,
    price: finalPrice,
    statusHistory: [{ status: 'Requested', by: req.user._id, byRole: 'customer' }],
  });

  // New-job alert: the chosen provider, or every verified provider of this service who covers the area
  const targets = provider
    ? [provider.user]
    : (await ProviderProfile.find({ status: 'verified', service: service._id, areasServed: booking.area }).limit(100).select('user')).map((p) => p.user);
  await Promise.all(
    targets.map((u) => notify(u, { type: 'new-job', title: 'New job request', message: `${service.name} in ${booking.area} (${booking.trackingNumber})`, booking: booking._id }))
  );
  res.status(201).json(booking);
});

// LIST bookings, scoped by role
router.get('/', async (req, res) => {
  let filter = {};
  if (req.user.role === 'customer') filter = { customer: req.user._id };
  if (req.user.role === 'provider') {
    const profile = await ProviderProfile.findOne({ user: req.user._id, status: 'verified' });
    if (!profile) return res.json([]);
    filter = { $or: [{ provider: profile._id }, { status: 'Requested', provider: null, service: profile.service, area: { $in: profile.areasServed } }] };
  }
  if (req.query.status) filter.status = String(req.query.status);
  res.json(await populate(Booking.find(filter).sort({ createdAt: -1 }).limit(200)));
});

router.get('/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid id' });
  const booking = await populate(Booking.findById(req.params.id));
  if (!booking) return res.status(404).json({ message: 'Booking not found' });
  if (!(await canView(req.user, booking))) return res.status(403).json({ message: 'Not your booking' });
  res.json(booking);
});

// STATUS transition: server-side state machine + role + ownership
router.patch('/:id/status', async (req, res) => {
  const { status: to, note } = req.body;
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid id' });
  const booking = await Booking.findById(req.params.id).populate('service', 'name');
  if (!booking) return res.status(404).json({ message: 'Booking not found' });

  const from = booking.status;
  const allowedRoles = TRANSITIONS[from]?.[to];
  if (!allowedRoles) return res.status(400).json({ message: `Cannot move from "${from}" to "${to}"` });
  if (!allowedRoles.includes(req.user.role)) return res.status(403).json({ message: `Role ${req.user.role} cannot do this transition` });

  const set = { status: to };
  let filter = { _id: booking._id, status: from }; // optimistic lock: fails if someone else changed it first

  if (req.user.role === 'customer' && !booking.customer.equals(req.user._id)) return res.status(403).json({ message: 'Not your booking' });

  if (req.user.role === 'provider') {
    const profile = await ProviderProfile.findOne({ user: req.user._id, status: 'verified' });
    if (!profile) return res.status(403).json({ message: 'Only verified providers can update jobs' });
    if (booking.provider) {
      if (!booking.provider.equals(profile._id)) return res.status(403).json({ message: 'This job belongs to another provider' });
    } else {
      // open job: the only thing a provider may do is accept (claim) it
      if (to !== 'Accepted' || !profile.service.equals(booking.service._id)) return res.status(403).json({ message: 'You cannot act on this open job' });
      set.provider = profile._id;
      filter.provider = null; // two providers accepting at once: only one wins
    }
  }

  const updated = await Booking.findOneAndUpdate(
    filter,
    { $set: set, $push: { statusHistory: { status: to, by: req.user._id, byRole: req.user.role, note } } },
    { new: true }
  );
  if (!updated) return res.status(409).json({ message: 'Booking was just changed by someone else. Refresh and retry.' });

  if (to === 'Cancelled') await refundIfPaid(updated); // paid booking cancelled -> money back to wallet

  // Notify + push live to customer and (if any) provider
  const payload = { bookingId: updated._id, trackingNumber: updated.trackingNumber, status: to, at: new Date() };
  const msg = `Booking ${updated.trackingNumber} is now ${to}`;
  const notifyList = [];
  if (req.user.role !== 'customer') notifyList.push(updated.customer);
  if (updated.provider && req.user.role !== 'provider') {
    const p = await ProviderProfile.findById(updated.provider).select('user');
    if (p) notifyList.push(p.user);
  }
  await Promise.all(notifyList.map((u) => notify(u, { type: 'booking-status', title: 'Booking update', message: msg, booking: updated._id })));
  emitToUser(updated.customer, 'booking:status', payload);
  if (updated.provider) {
    const p = await ProviderProfile.findById(updated.provider).select('user');
    if (p) emitToUser(p.user, 'booking:status', payload);
  }
  res.json(await populate(Booking.findById(updated._id)));
});

// PAY from Sahulat Wallet — idempotent
router.post('/:id/pay', requireRole('customer'), async (req, res) => {
  const key = req.headers['idempotency-key'];
  if (!key || String(key).length < 8) return res.status(400).json({ message: 'Idempotency-Key header (min 8 chars) is required' });
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid id' });

  const booking = await Booking.findOne({ _id: req.params.id, customer: req.user._id });
  if (!booking) return res.status(404).json({ message: 'Booking not found' });

  // Step 1: reserve the key. A duplicate key (retry / double click) hits the unique index.
  let tx;
  try {
    tx = await Transaction.create({ user: req.user._id, type: 'payment', booking: booking._id, amount: booking.price, idempotencyKey: String(key) });
  } catch (e) {
    if (e.code !== 11000) throw e;
    const existing = await Transaction.findOne({ user: req.user._id, idempotencyKey: String(key) });
    if (!existing.booking?.equals(booking._id)) return res.status(422).json({ message: 'Idempotency key was already used for a different request' });
    if (existing.status === 'pending') return res.status(409).json({ message: 'Payment is still being processed' });
    return res.status(200).json({ replayed: true, transaction: existing, balance: existing.balanceAfter }); // same result, no second charge
  }

  const fail = async (code, message) => {
    tx.status = 'failed';
    tx.failureReason = message;
    await tx.save();
    return res.status(code).json({ message, transaction: tx });
  };

  // Step 2: claim the booking (only one payer can flip unpaid -> paid)
  const claimed = await Booking.findOneAndUpdate(
    { _id: booking._id, paymentStatus: 'unpaid', status: { $ne: 'Cancelled' } },
    { $set: { paymentStatus: 'paid', paidAt: new Date() } },
    { new: true }
  );
  if (!claimed) return fail(409, 'Booking is already paid or cancelled');

  // Step 3: atomic conditional deduction — can never go below zero
  const user = await User.findOneAndUpdate({ _id: req.user._id, walletBalance: { $gte: booking.price } }, { $inc: { walletBalance: -booking.price } }, { new: true });
  if (!user) {
    await Booking.updateOne({ _id: booking._id }, { $set: { paymentStatus: 'unpaid' }, $unset: { paidAt: 1 } });
    return fail(402, 'Insufficient wallet balance');
  }

  tx.status = 'success';
  tx.balanceAfter = user.walletBalance;
  await tx.save();
  await notify(req.user._id, { type: 'payment', title: 'Payment received', message: `PKR ${booking.price} paid for ${booking.trackingNumber}`, booking: booking._id });
  res.status(201).json({ replayed: false, transaction: tx, balance: user.walletBalance });
});

// RECEIPT
router.get('/:id/receipt', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid id' });
  const booking = await populate(Booking.findById(req.params.id));
  if (!booking) return res.status(404).json({ message: 'Booking not found' });
  if (!(await canView(req.user, booking))) return res.status(403).json({ message: 'Not your booking' });
  const transaction = await Transaction.findOne({ booking: booking._id, type: 'payment', status: 'success' });
  if (!transaction) return res.status(404).json({ message: 'No payment for this booking yet' });
  res.json({ booking, transaction });
});

export default router;