const mongoose = require('mongoose');

const forbiddenWordSchema = new mongoose.Schema({
  word: { type: String, unique: true, required: true },
  severity: { type: String, default: 'High Risk' }
});

module.exports = mongoose.model('ForbiddenWord', forbiddenWordSchema);
