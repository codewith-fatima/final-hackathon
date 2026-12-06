// server/src/importPack.js
// Loads the CLEAN Sahulat Data Pack (synthetic) into MongoDB.
// Run from the server/ folder:  npm run import
// WARNING: wipes users, services, providers, bookings, transactions, notifications, counters first.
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

const DIR = process.env.PACK_DIR || 'data/pack'; // put the clean CSV files here

// ---- tiny CSV parser (handles quoted fields) ----
function parseCSV(text) {
  const rows = [];
  let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows.filter((r) => r.length > 1 || r[0] !== '');
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] ?? '').trim()])));
}
const read = (f) => parseCSV(fs.readFileSync(`${DIR}/${f}`, 'utf8'));
const chunks = (arr, n = 1000) => Array.from({ length: Math.ceil(arr.length / n) }, (_, i) => arr.slice(i * n, i * n + n));
const insert = async (Model, docs) => { const out = []; for (const c of chunks(docs)) out.push(...(await Model.insertMany(c, { timestamps: false }))); return out; };
const toDate = (s) => new Date(String(s).replace(' ', 'T'));

await connectDB();
await Promise.all([User, Service, ProviderProfile, Booking, Transaction, Notification, Counter].map((m) => m.deleteMany({})));

const hash = (p) => bcrypt.hash(p, 10);
const [adminHash, custHash, provHash] = await Promise.all([hash('Admin@12345'), hash('Customer@123'), hash('Provider@123')]);
const now = new Date();

// 1) Services
const services = await insert(Service, read('services.csv').map((s) => ({ code: s.service_id, category: s.category, name: s.service_name, minPrice: +s.min_price_pkr, maxPrice: +s.max_price_pkr, })));
const svc = Object.fromEntries(services.map((s) => [s.code, s._id]));
console.log(`services: ${services.length}`);

// 2) Demo accounts (same logins as seed.js)
const admin = await User.create({ name: 'Sahulat Admin', email: 'admin@sahulat.test', password: adminHash, role: 'admin' });
await User.create({ name: 'Ayesha Customer', email: 'customer@sahulat.test', password: custHash, role: 'customer', phone: '0300-0000001', walletBalance: 25000 });
const demoProv = await User.create({ name: 'Imran Electrician', email: 'provider@sahulat.test', password: provHash, role: 'provider', phone: '0300-0000002' });
const pendUser = await User.create({ name: 'Nida Pending Provider', email: 'pending@sahulat.test', password: provHash, role: 'provider' });
const AREAS = ['DHA', 'Clifton', 'Gulshan-e-Iqbal', 'PECHS'];
await ProviderProfile.create({ user: demoProv._id, service: svc.S002, areasServed: AREAS, experienceYears: 7, bio: 'Demo provider', status: 'verified', reviewedBy: admin._id, reviewedAt: now });
await ProviderProfile.create({ user: pendUser._id, service: svc.S003, areasServed: AREAS, experienceYears: 3, bio: 'Demo: awaiting admin review', status: 'pending' });

// 3) Providers (login: <provider_id>@sahulat.test, e.g. p0001@sahulat.test / Provider@123)
const provRows = read('providers.csv');
const provUsers = await insert(User, provRows.map((p) => ({ name: p.provider_name, email: `${p.provider_id.toLowerCase()}@sahulat.test`, password: provHash, role: 'provider', createdAt: new Date(p.joined_date), updatedAt: now })));
const provProfiles = await insert(ProviderProfile, provRows.map((p, i) => ({
  user: provUsers[i]._id, service: svc[p.service_id], areasServed: p.areas_served.split(';'), experienceYears: +p.years_experience,
  ratingAvg: +p.rating_avg, bio: 'From Sahulat Data Pack (synthetic)', status: p.verified === 'True' ? 'verified' : 'pending',
  reviewedBy: p.verified === 'True' ? admin._id : undefined, reviewedAt: p.verified === 'True' ? now : undefined, createdAt: new Date(p.joined_date), updatedAt: now,
})));
const prov = Object.fromEntries(provRows.map((p, i) => [p.provider_id, provProfiles[i]._id]));
console.log(`providers: ${provRows.length}`);

// 4) Customers (login: their email / Customer@123)
const custRows = read('customers.csv');
const custUsers = await insert(User, custRows.map((c) => ({ name: c.full_name, email: c.email, password: custHash, role: 'customer', phone: c.phone, walletBalance: 5000, createdAt: new Date(c.signup_date), updatedAt: now })));
const cust = Object.fromEntries(custRows.map((c, i) => [c.customer_id, custUsers[i]._id]));
console.log(`customers: ${custRows.length}`);

// 5) Bookings. Pack statuses -> our 6 statuses: Pending->Requested, No-show->Cancelled (note "No-show")
const MAP = { Pending: 'Requested', 'In Progress': 'In Progress', Completed: 'Completed', Cancelled: 'Cancelled', 'No-show': 'Cancelled' };
const CHAIN = ['Requested', 'Accepted', 'On the way', 'In Progress', 'Completed'];
const payRows = read('payments.csv');
const payBy = Object.fromEntries(payRows.map((p) => [p.booking_id, p]));
const bookRows = read('bookings.csv').sort((a, b) => toDate(a.booked_at) - toDate(b.booked_at));
const seqByYear = {};
const docs = bookRows.map((b) => {
  const t0 = toDate(b.booked_at);
  const year = t0.getFullYear();
  seqByYear[year] = (seqByYear[year] || 0) + 1;
  const status = MAP[b.status];
  const steps = status === 'Cancelled' ? ['Requested', 'Cancelled'] : CHAIN.slice(0, CHAIN.indexOf(status) + 1);
  const pay = payBy[b.booking_id];
  const paid = pay && pay.is_flagged_fraud !== '1';
  return {
    trackingNumber: `SH-${year}-${String(seqByYear[year]).padStart(4, '0')}`,
    customer: cust[b.customer_id], provider: status === 'Requested' ? null : prov[b.provider_id], service: svc[b.service_id],
    status, scheduledFor: new Date(b.scheduled_for), area: b.area, address: 'Synthetic data pack', notes: `Channel: ${b.channel}`,
    price: +b.quoted_price_pkr, paymentStatus: paid ? 'paid' : 'unpaid', paidAt: paid ? toDate(pay.paid_at) : undefined,
    statusHistory: steps.map((s, k) => ({ status: s, byRole: s === 'Requested' || s === 'Cancelled' ? 'customer' : 'provider', note: s === 'Cancelled' && b.status === 'No-show' ? 'No-show' : undefined, at: new Date(t0.getTime() + k * 30 * 60000) })),
    createdAt: t0, updatedAt: t0,
  };
});
const bookings = await insert(Booking, docs);
const bk = Object.fromEntries(bookRows.map((b, i) => [b.booking_id, bookings[i]]));
await Counter.insertMany(Object.entries(seqByYear).map(([y, seq]) => ({ _id: `booking-${y}`, seq }))); // new bookings continue the numbering
console.log(`bookings: ${bookings.length}`);

// 6) Payments (flagged-fraud rows are stored as failed and the booking stays unpaid)
const txs = payRows.filter((p) => bk[p.booking_id]).map((p) => {
  const b = bk[p.booking_id];
  const flagged = p.is_flagged_fraud === '1';
  return { user: b.customer, type: 'payment', booking: b._id, amount: +p.amount_pkr, status: flagged ? 'failed' : 'success', failureReason: flagged ? 'Flagged as fraud (data pack label)' : undefined, idempotencyKey: `pack-${p.payment_id}`, createdAt: toDate(p.paid_at), updatedAt: toDate(p.paid_at) };
});
await insert(Transaction, txs);
console.log(`payments: ${txs.length}`);

console.log('\nDone. Logins:\n admin@sahulat.test / Admin@12345\n customer@sahulat.test / Customer@123\n provider@sahulat.test / Provider@123\n p0001@sahulat.test / Provider@123 (pack provider)\n any pack customer email / Customer@123 (e.g. areeba.memon1@example.pk)');
process.exit(0);