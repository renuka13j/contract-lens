import mongoose from 'mongoose';

const contractSchema = new mongoose.Schema({
  filename: String,
  pages: Number,
  text: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
});

export default mongoose.model('Contract', contractSchema);