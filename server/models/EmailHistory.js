import mongoose from 'mongoose';

const emailHistorySchema = new mongoose.Schema({
  subject: { type: String, required: true, trim: true },
  body: { type: String, required: true },
  recipients: { type: [String], required: true },
  status: { type: String, enum: ['Success', 'Failed', 'Partial'], required: true },
  errorMessage: { type: String, default: '' },
  timestamp: { type: Date, default: Date.now, index: true },
});

export default mongoose.model('EmailHistory', emailHistorySchema);
