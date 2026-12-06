import mongoose from 'mongoose';

const docSchema = new mongoose.Schema(
  { url: String, publicId: String, originalName: String, mimeType: String },
  { _id: false }
);

const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    service: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true },
    areasServed: [String],
    experienceYears: { type: Number, default: 0 },
    bio: { type: String, maxlength: 500 },
    documents: [docSchema],
    status: { type: String, enum: ['pending', 'verified', 'rejected'], default: 'pending', index: true },
    rejectionReason: String,
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: Date,
    ratingAvg: { type: Number, default: 0 },
  },
  { timestamps: true, toJSON: { virtuals: true } }
);

// Shown to customers as the "Verified" badge
schema.virtual('verified').get(function () {
  return this.status === 'verified';
});

export default mongoose.model('ProviderProfile', schema);
