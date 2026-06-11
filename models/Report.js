const mongoose = require('mongoose');

const reportSchema = new mongoose.Schema({
  text: { type: String, required: true },
  annotatedHtml: { type: String },
  correctedText: { type: String },
  safetyScore: { type: Number, required: true },
  trustScore: { type: Number, required: true },
  hallucinationRisk: { type: Number, required: true },
  confidenceScore: { type: Number, required: true },
  evidenceConfidence: { type: Number, required: true },
  severity: { type: String, required: true },
  flaggedWords: { type: [String], default: [] },
  suspiciousClaims: { type: [String], default: [] },
  factCheck: { type: [{ phrase: String, status: String }], default: [] },
  emotions: { type: [String], default: [] },
  suggestedImprovements: { type: String, default: '' },
  strictness: { type: Number, required: true },
  textLength: { type: Number, required: true },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Report', reportSchema);
