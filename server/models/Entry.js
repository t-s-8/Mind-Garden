import mongoose from 'mongoose';

const entrySchema = new mongoose.Schema({
  text: {
    type: String,
    required: true
  },
  moodScore: {
    type: Number,
    required: true
  },
  persona: {
    type: String,
    required: true
  },
  color: {
    type: String,
    required: true
  },
  growthScale: {
    type: Number,
    required: true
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