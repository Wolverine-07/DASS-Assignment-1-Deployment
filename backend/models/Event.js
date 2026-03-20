const mongoose = require('mongoose');

const formFieldSchema = new mongoose.Schema({
  label: { type: String, required: true },
  type: {
    type: String,
    enum: ['text', 'textarea', 'number', 'email', 'dropdown', 'checkbox', 'radio', 'file', 'date'],
    required: true
  },
  required: { type: Boolean, default: false },
  options: [{ type: String }], // For dropdown, radio, checkbox
  placeholder: { type: String }
}, { _id: true });

const merchandiseItemSchema = new mongoose.Schema({
  name: { type: String, required: true },
  sizes: [{ type: String }],
  colors: [{ type: String }],
  price: { type: Number, required: true },
  stock: { type: Number, required: true, min: 0 },
  image: { type: String }
}, { _id: true });

const eventSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    required: true
  },
  type: {
    type: String,
    enum: ['normal', 'merchandise'],
    required: true
  },
  organizer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  startDate: {
    type: Date,
    required: true
  },
  endDate: {
    type: Date,
    required: true
  },
  registrationDeadline: {
    type: Date,
    required: true
  },
  fee: {
    type: Number,
    default: 0
  },
  tags: [{ type: String }],
  eligibility: {
    type: String,
    enum: ['all', 'iiit_only', 'external_only'],
    default: 'all'
  },
  registrationLimit: {
    type: Number,
    default: 0 // 0 means unlimited
  },
  registrationCount: {
    type: Number,
    default: 0
  },
  status: {
    type: String,
    enum: ['draft', 'published', 'ongoing', 'completed', 'cancelled'],
    default: 'draft'
  },
  venue: { type: String, trim: true },
  image: { type: String },

  // Normal event specific
  customForm: [formFieldSchema],

  // Merchandise event specific
  merchandiseItems: [merchandiseItemSchema],
  purchaseLimitPerParticipant: {
    type: Number,
    default: 1
  },

  // Tracking
  viewCount: { type: Number, default: 0 },
  trendingScore: { type: Number, default: 0 },
  lastTrendingUpdate: { type: Date, default: Date.now }
}, {
  timestamps: true
});

// Text index for search
eventSchema.index({ name: 'text', description: 'text', tags: 'text' });
eventSchema.index({ organizer: 1, status: 1 });
eventSchema.index({ status: 1, startDate: 1 });
eventSchema.index({ trendingScore: -1 });

module.exports = mongoose.model('Event', eventSchema);
