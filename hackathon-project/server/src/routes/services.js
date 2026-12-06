import { Router } from 'express';
import Service from '../models/Service.js';

const router = Router();

router.get('/', async (req, res) => {
  const filter = req.query.category ? { category: String(req.query.category) } : {};
  res.json(await Service.find(filter).sort({ category: 1, name: 1 }));
});

export default router;
