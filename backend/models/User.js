const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  // Common fields
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  password: {
    type: String,
    required: true
  },
  role: {
    type: String,
    enum: ['participant', 'organizer', 'admin'],
    required: true
  },

  // Participant fields
  firstName: { type: String, trim: true },
  lastName: { type: String, trim: true },
  participantType: {
    type: String,
    enum: ['iiit', 'external', null],
    default: null
  },
  collegeName: { type: String, trim: true },
  contactNumber: { type: String, trim: true },
  interests: [{ type: String }],
  followedOrganizers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  onboardingComplete: { type: Boolean, default: false },

  // Organizer fields
  organizerName: { type: String, trim: true },
  description: { type: String, trim: true },
  category: {
    type: String,
    trim: true,
    default: null
  },
  contactEmail: { type: String, trim: true },
  discordWebhookUrl: { type: String, trim: true },
  isActive: { type: Boolean, default: true },
  isArchived: { type: Boolean, default: false },
  archivedAt: { type: Date, default: null },

  // Timestamps
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
}, {
  timestamps: true
});

// Hash password before saving
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// Compare password method
userSchema.methods.comparePassword = async function(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// Remove password from JSON output
userSchema.methods.toJSON = function() {
  const obj = this.toObject();
  delete obj.password;
  return obj;
};

module.exports = mongoose.model('User', userSchema);
