import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, select: false }, // bcrypt hash, never returned
    phone: { type: String, trim: true },
    role: { type: String, enum: ['customer', 'provider', 'admin'], default: 'customer' },
    walletBalance: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

export default mongoose.model('User', userSchema);
