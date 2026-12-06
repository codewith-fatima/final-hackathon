import 'dotenv/config';
import fs from 'fs';
import bcrypt from 'bcryptjs';
import { connectDB } from './config/db.js';
import User from './models/User.js';
import Service from './models/Service.js';
import ProviderProfile from './models/ProviderProfile.js';
import Booking from './models/Booking.js';
import Transaction from './models/Transaction.js';
import Notification from './models/Notification.js';
import Counter from './models/Counter.js';
import { nextTrackingNumber } from './utils/tracking.js';

await connectDB();
await Promise.all([User, Service, ProviderProfile, Booking, Transaction, Notification, Counter].map((m) => m.deleteMany({})));

const hash = (p) => bcrypt.hash(p, 10);

// Services from the Sahulat Data Pack (services.csv)
const rows = fs.readFileSync('data/services.csv', 'utf8').trim().split(/\r?\n/).slice(1).map((l) => l.split(','));
const services = await Service.insertMany(rows.map(([code, category, name, min, max]) => ({ code, category, name, minPrice: +min, maxPrice: +max })));
const byCode = Object.fromEntries(services.map((s) => [s.code, s]));

// Demo accounts, one per role
const admin = await User.create({ name: 'Sahulat Admin', email: 'admin@sahulat.test', password: await hash('Admin@12345'), role: 'admin' });
const customer = await User.create({ name: 'Ayesha Customer', email: 'customer@sahulat.test', password: await hash('Customer@123'), role: 'customer', phone: '0300-0000001', walletBalance: 25000 });
const provUser = await User.create({ name: 'Imran Electrician', email: 'provider@sahulat.test', password: await hash('Provider@123'), role: 'provider', phone: '0300-0000002' });
const pendUser = await User.create({ name: 'Nida Pending Provider', email: 'pending@sahulat.test', password: await hash('Provider@123'), role: 'provider' });

const AREAS = ['DHA', 'Clifton', 'Gulshan-e-Iqbal', 'PECHS'];
await ProviderProfile.create({ user: provUser._id, service: byCode.S002._id, areasServed: AREAS, experienceYears: 7, bio: 'Seeded demo provider', status: 'verified', reviewedBy: admin._id, reviewedAt: new Date() });
await ProviderProfile.create({ user: pendUser._id, service: byCode.S003._id, areasServed: AREAS, experienceYears: 3, bio: 'Seeded demo: awaiting admin review', status: 'pending' });

// 20 providers from providers.json (data pack), all with password Provider@123
const pack = JSON.parse(fs.readFileSync('data/providers.json', 'utf8')).slice(0, 20);
const packHash = await hash('Provider@123');
for (const [i, p] of pack.entries()) {
  const u = await User.create({ name: p.provider_name, email: `provider${i + 1}@sahulat.test`, password: packHash, role: 'provider' });
  await ProviderProfile.create({
    user: u._id,
    service: byCode[p.service_id]._id,
    areasServed: p.areas_served.split(';'),
    experienceYears: p.years_experience,
    ratingAvg: p.rating_avg,
    bio: 'Seeded from Sahulat Data Pack',
    status: p.verified ? 'verified' : 'pending',
  });
}

// Demo bookings so the admin dashboard has something to show (clearly seeded data)
const verified = await ProviderProfile.find({ status: 'verified' }).populate('service');
const chain = ['Requested', 'Accepted', 'On the way', 'In Progress', 'Completed'];
for (let i = 0; i < 14; i++) {
  const p = verified[i % verified.length];
  const steps = i % 5 === 4 ? ['Requested', 'Cancelled'] : chain.slice(0, 1 + (i % 5));
  const status = steps[steps.length - 1];
  const t0 = Date.now() - (14 - i) * 3600 * 1000 * 6;
  const b = await Booking.create({
    trackingNumber: await nextTrackingNumber(),
    customer: customer._id,
    provider: status === 'Requested' ? null : p._id,
    service: p.service._id,
    status,
    scheduledFor: new Date(Date.now() + 86400000 * (1 + (i % 6))),
    area: p.areasServed[0],
    address: 'Demo address',
    price: p.service.minPrice,
    statusHistory: steps.map((s, k) => ({ status: s, byRole: s === 'Requested' || s === 'Cancelled' ? 'customer' : 'provider', at: new Date(t0 + k * 900000) })),
  });
  if (status === 'Completed') {
    await Transaction.create({ user: customer._id, type: 'payment', booking: b._id, amount: b.price, status: 'success', idempotencyKey: `seed-payment-${i}`, balanceAfter: 25000 });
    await Booking.updateOne({ _id: b._id }, { paymentStatus: 'paid', paidAt: new Date() });
  }
}

console.log('Seed complete. Logins:\n admin@sahulat.test / Admin@12345\n customer@sahulat.test / Customer@123\n provider@sahulat.test / Provider@123 (verified)\n pending@sahulat.test / Provider@123 (awaiting review)');
process.exit(0);
