const mongoose = require('mongoose');
module.exports = mongoose.model('Host', new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  phone: String,
  department: String,
  role: { type: String, enum: ['admin', 'host', 'security'], default: 'host' },
}));
