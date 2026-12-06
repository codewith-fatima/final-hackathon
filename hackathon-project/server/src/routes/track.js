import { Router } from 'express';
import Booking from '../models/Booking.js';

const router = Router();

// Public tracking page (QR target): limited info only, no personal data
router.get('/:trackingNumber', async (req, res) => {
  const b = await Booking.findOne({ trackingNumber: String(req.params.trackingNumber) }).populate('service', 'name');
  if (!b) return res.status(404).json({ message: 'Tracking number not found' });
  res.json({
    trackingNumber: b.trackingNumber,
    service: b.service.name,
    status: b.status,
    scheduledFor: b.scheduledFor,
    history: b.statusHistory.map((h) => ({ status: h.status, at: h.at })),
  });
});

export default router;
