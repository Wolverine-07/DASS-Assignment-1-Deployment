const mongoose = require('mongoose');

const registrationSchema = new mongoose.Schema({
  event: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Event',
    required: true
  },
  participant: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  ticketId: {
    type: String,
    unique: true,
    required: true
  },
  status: {
    type: String,
    enum: ['confirmed', 'pending', 'cancelled', 'rejected', 'attended'],
    default: 'confirmed'
  },
  type: {
    type: String,
    enum: ['normal', 'merchandise'],
    required: true
  },

  // Custom form responses (normal events)
  formResponses: { type: Map, of: mongoose.Schema.Types.Mixed },

  // Merchandise details
  merchandiseSelections: [{
    itemId: { type: mongoose.Schema.Types.ObjectId },
    itemName: { type: String },
    size: { type: String },
    color: { type: String },
    quantity: { type: Number, default: 1 },
    price: { type: Number }
  }],
  totalAmount: { type: Number, default: 0 },
  paymentProof: { type: String }, // file path for payment proof
  paymentStatus: {
    type: String,
    enum: ['not_required', 'pending', 'approved', 'rejected'],
    default: 'not_required'
  },

  // Team reference (for hackathon)
  team: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Team'
  },

  // QR Code
  qrCode: { type: String },

  // Attendance
  attended: { type: Boolean, default: false },
  attendedAt: { type: Date },
  attendanceLogs: [{
    action: {
      type: String,
      enum: ['scanned', 'manual_marked', 'manual_unmarked'],
      required: true
    },
    method: {
      type: String,
      enum: ['camera', 'file', 'manual'],
      default: 'manual'
    },
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    timestamp: { type: Date, default: Date.now },
    note: { type: String, trim: true }
  }],

  registeredAt: { type: Date, default: Date.now }
}, {
  timestamps: true
});

registrationSchema.index({ event: 1, participant: 1 }, { unique: true });
registrationSchema.index({ participant: 1, status: 1 });
registrationSchema.index({ ticketId: 1 });

module.exports = mongoose.model('Registration', registrationSchema);
