import { Router } from 'express';
import mongoose from 'mongoose';
import Booking from '../models/Booking.js';
import Service from '../models/Service.js';
import User from '../models/User.js';
import ProviderProfile from '../models/ProviderProfile.js';
import Transaction from '../models/Transaction.js';
import { protect, requireRole } from '../middleware/auth.js';
import { notify } from '../utils/notify.js';

const router = Router();
router.use(protect, requireRole('admin')); // every admin route: JWT + admin role, checked on the server

const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

async function buildFilter(q) {
  const f = {};
  if (q.status) f.status = String(q.status);
  if (q.area) f.area = String(q.area);
  if (q.category) f.service = { $in: await Service.find({ category: String(q.category) }).distinct('_id') };
  if (q.from || q.to) {
    f.createdAt = {};
    if (q.from) f.createdAt.$gte = new Date(q.from);
    if (q.to) f.createdAt.$lte = new Date(new Date(q.to).getTime() + 86400000 - 1);
  }
  if (q.q) {
    const rx = new RegExp(esc(q.q), 'i');
    const users = await User.find({ name: rx }).distinct('_id');
    f.$or = [{ trackingNumber: rx }, { customer: { $in: users } }];
  }
  return f;
}

router.get('/stats', async (req, res) => {
  const [byStatus, byArea, byCategory, revenue, users, pendingProviders, totalBookings] = await Promise.all([
    Booking.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Booking.aggregate([{ $group: { _id: '$area', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
    Booking.aggregate([
      { $lookup: { from: 'services', localField: 'service', foreignField: '_id', as: 's' } },
      { $unwind: '$s' },
      { $group: { _id: '$s.category', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
    Transaction.aggregate([
      { $match: { type: { $in: ['payment', 'refund'] }, status: 'success' } },
      { $group: { _id: null, total: { $sum: { $cond: [{ $eq: ['$type', 'refund'] }, { $multiply: ['$amount', -1] }, '$amount'] } }, payments: { $sum: { $cond: [{ $eq: ['$type', 'payment'] }, 1, 0] } } } },
    ]),
    User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
    ProviderProfile.countDocuments({ status: 'pending' }),
    Booking.countDocuments(),
  ]);
  const shape = (arr) => arr.map((x) => ({ name: x._id, count: x.count }));
  res.json({
    totalBookings,
    byStatus: shape(byStatus),
    byArea: shape(byArea),
    byCategory: shape(byCategory),
    revenue: { total: revenue[0]?.total || 0, payments: revenue[0]?.payments || 0, simulated: true },
    users: shape(users),
    pendingProviders,
  });
});

router.get('/bookings', async (req, res) => {
  const filter = await buildFilter(req.query);
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Number(req.query.limit) || 20);
  const [items, total] = await Promise.all([
    Booking.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('service', 'name category')
      .populate('customer', 'name email')
      .populate({ path: 'provider', select: 'user', populate: { path: 'user', select: 'name' } }),
    Booking.countDocuments(filter),
  ]);
  res.json({ items, total, page, pages: Math.ceil(total / limit) });
});

// Stretch: CSV export of the filtered bookings
router.get('/export/bookings.csv', async (req, res) => {
  const items = await Booking.find(await buildFilter(req.query)).sort({ createdAt: -1 }).limit(5000).populate('service', 'name category').populate('customer', 'name');
  const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = [['Tracking', 'Customer', 'Service', 'Category', 'Area', 'Status', 'Price', 'Payment', 'Created'].join(',')];
  for (const b of items) rows.push([b.trackingNumber, b.customer?.name, b.service?.name, b.service?.category, b.area, b.status, b.price, b.paymentStatus, b.createdAt.toISOString()].map(cell).join(','));
  res.header('Content-Type', 'text/csv').attachment('bookings.csv').send(rows.join('\n'));
});

router.get('/providers', async (req, res) => {
  const filter = req.query.status ? { status: String(req.query.status) } : {};
  res.json(await ProviderProfile.find(filter).sort({ createdAt: -1 }).populate('user', 'name email phone').populate('service', 'name category'));
});

router.patch('/providers/:id/review', async (req, res) => {
  const { action, reason } = req.body;
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: 'Invalid id' });
  if (!['verify', 'reject'].includes(action)) return res.status(400).json({ message: 'action must be verify or reject' });
  if (action === 'reject' && !reason) return res.status(400).json({ message: 'A reason is required to reject' });
  const profile = await ProviderProfile.findById(req.params.id);
  if (!profile) return res.status(404).json({ message: 'Provider not found' });

  profile.status = action === 'verify' ? 'verified' : 'rejected';
  profile.rejectionReason = action === 'reject' ? reason : undefined;
  profile.reviewedBy = req.user._id;
  profile.reviewedAt = new Date();
  await profile.save();
  await notify(profile.user, {
    type: 'provider-review',
    title: action === 'verify' ? 'You are verified!' : 'Application rejected',
    message: action === 'verify' ? 'You can now receive jobs.' : `Reason: ${reason}`,
  });
  res.json(profile);
});

export default router;