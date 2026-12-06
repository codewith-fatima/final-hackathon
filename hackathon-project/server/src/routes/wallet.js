import { Router } from 'express';
import crypto from 'crypto';
import User from '../models/User.js';
import Transaction from '../models/Transaction.js';
import { protect, requireRole } from '../middleware/auth.js';

const router = Router();
router.use(protect, requireRole('customer'));

router.get('/', async (req, res) => {
  const transactions = await Transaction.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(50).populate('booking', 'trackingNumber');
  res.json({ balance: req.user.walletBalance, transactions });
});

// Simulated top-up (no real money involved)
router.post('/topup', async (req, res) => {
  const amount = Number(req.body.amount);
  if (!Number.isInteger(amount) || amount < 100 || amount > 50000) return res.status(400).json({ message: 'Amount must be a whole number between 100 and 50000' });
  const user = await User.findByIdAndUpdate(req.user._id, { $inc: { walletBalance: amount } }, { new: true });
  const tx = await Transaction.create({ user: user._id, type: 'topup', amount, status: 'success', balanceAfter: user.walletBalance, idempotencyKey: `topup-${crypto.randomUUID()}` });
  res.status(201).json({ balance: user.walletBalance, transaction: tx });
});

export default router;