const mongoose = require('mongoose');
module.exports = mongoose.model('Visit', new mongoose.Schema({
  visitorName: { type: String, required: true },
  visitorPhone: { type: String, required: true },
  visitorEmail: String,
  purpose: { type: String, required: true },
  hostId: { type: mongoose.Schema.Types.ObjectId, ref: 'Host', required: true },
  status: {
    type: String,
    enum: ['Pending', 'Approved', 'Rejected', 'Checked-In', 'Checked-Out'],
    default: 'Pending',
  },
  qrCodeData: String,
  checkInTime: { type: Date, default: Date.now },
  checkOutTime: Date,
}));
