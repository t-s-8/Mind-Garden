import mongoose from 'mongoose';

const entrySchema = new mongoose.Schema({
  text: {
    type: String,
    required: true,
    trim: true,
    maxlength: 10000,
  },
  moodScore: {
    type: Number,
    required: true,
    min: 1,
    max: 10,
  },
  persona: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100,
  },
  color: {
    type: String,
    required: true,
    match: /^#[0-9a-fA-F]{6}$/,
  },
  growthScale: {
    type: Number,
    required: true,
    min: 1,
    max: 5,
  },
  // --- NEW FIELD: LINK TO USER ---
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

const Entry = mongoose.model('Entry', entrySchema);

export default Entry;
