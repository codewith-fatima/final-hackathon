import mongoose from 'mongoose';

const serviceSchema = new mongoose.Schema({
  code: { type: String, unique: true }, // S001 from the data pack
  category: { type: String, required: true },
  name: { type: String, required: true },
  minPrice: { type: Number, required: true },
  maxPrice: { type: Number, required: true },
});

export default mongoose.model('Service', serviceSchema);
