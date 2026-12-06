import { Router } from 'express';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { signToken } from '../utils/token.js';
import { protect } from '../middleware/auth.js';

const router = Router();
const clean = (u) => ({ id: u._id, name: u.name, email: u.email, phone: u.phone, role: u.role, walletBalance: u.walletBalance });

router.post('/register', async (req, res) => {
  const { name, email, password, phone, role = 'customer', inviteCode } = req.body;
  if (!name || !email || !password) return res.status(400).json({ message: 'name, email and password are required' });
  if (String(password).length < 8) return res.status(400).json({ message: 'Password must be at least 8 characters' });
  if (!['customer', 'provider', 'admin'].includes(role)) return res.status(400).json({ message: 'Invalid role' });

  // Admin sign-up is only possible with the secret invite code from .env
  if (role === 'admin' && (!process.env.ADMIN_INVITE_CODE || inviteCode !== process.env.ADMIN_INVITE_CODE)) {
    return res.status(403).json({ message: 'Valid admin invite code required' });
  }
  if (await User.findOne({ email: String(email).toLowerCase() })) return res.status(409).json({ message: 'Email already registered' });

  const user = await User.create({ name, email: String(email), phone, role, password: await bcrypt.hash(String(password), 10) });
  res.status(201).json({ token: signToken(user), user: clean(user) });
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ message: 'email and password are required' });
  const user = await User.findOne({ email: String(email).toLowerCase() }).select('+password'); // String() blocks NoSQL operator injection
  if (!user || !(await bcrypt.compare(String(password), user.password))) return res.status(401).json({ message: 'Invalid email or password' });
  res.json({ token: signToken(user), user: clean(user) });
});

router.get('/me', protect, (req, res) => res.json({ user: clean(req.user) }));

export default router;
