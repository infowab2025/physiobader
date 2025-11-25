const mongoose = require('mongoose');

const seedStatusSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  seededAt: { type: Date, default: Date.now },
  notes: { type: String }
}, {
  timestamps: true
});

module.exports = mongoose.model('SeedStatus', seedStatusSchema);
