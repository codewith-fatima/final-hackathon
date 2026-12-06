import { Router } from 'express';
import mongoose from 'mongoose';
import ProviderProfile from '../models/ProviderProfile.js';
import Service from '../models/Service.js';
import User from '../models/User.js';
import { protect, requireRole } from '../middleware/auth.js';
import { uploadDocs } from '../middleware/upload.js';
import { saveFile } from '../utils/storage.js';
import { notify } from '../utils/notify.js';

const router = Router();

// Provider applies (or re-applies after rejection) with documents
router.post('/apply', protect, requireRole('provider'), uploadDocs, async (req, res) => {
  const { serviceId, areasServed, experienceYears, bio } = req.body;
  if (!mongoose.isValidObjectId(serviceId)) return res.status(400).json({ message: 'serviceId is required' });
  const service = await Service.findById(serviceId);
  if (!service) return res.status(404).json({ message: 'Service not found' });

  const areas = (Array.isArray(areasServed) ? areasServed : String(areasServed || '').split(',')).map((a) => a.trim()).filter(Boolean);
  if (!areas.length) return res.status(400).json({ message: 'Select at least one area' });

  let profile = await ProviderProfile.findOne({ user: req.user._id });
  if (profile?.status === 'verified') return res.status(409).json({ message: 'Already verified' });
  const files = req.files || [];
  if (!profile && files.length === 0) return res.status(400).json({ message: 'Upload at least one document' });

  const docs = await Promise.all(files.map(saveFile));
  if (!profile) profile = new ProviderProfile({ user: req.user._id });
  profile.service = service._id;
  profile.areasServed = areas;
  profile.experienceYears = Number(experienceYears) || 0;
  profile.bio = bio;
  profile.status = 'pending';
  profile.rejectionReason = undefined;
  if (docs.length) profile.documents = docs;
  await profile.save();

  const admins = await User.find({ role: 'admin' }).select('_id');
  await Promise.all(admins.map((a) => notify(a._id, { type: 'provider-application', title: 'New provider application', message: `${req.user.name} applied as ${service.name}` })));
  res.status(201).json(profile);
});

router.get('/me', protect, requireRole('provider'), async (req, res) => {
  const profile = await ProviderProfile.findOne({ user: req.user._id }).populate('service');
  res.json(profile); // null => not applied yet
});

// Customers browse verified providers only
router.get('/', protect, async (req, res) => {
  const filter = { status: 'verified' };
  if (mongoose.isValidObjectId(req.query.serviceId)) filter.service = req.query.serviceId;
  if (req.query.area) filter.areasServed = String(req.query.area);
  const list = await ProviderProfile.find(filter).populate('user', 'name').populate('service', 'name category').select('-documents');
  res.json(list);
});

export default router;
