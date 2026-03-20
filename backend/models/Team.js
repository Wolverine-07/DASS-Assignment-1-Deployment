const mongoose = require('mongoose');

const teamSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  event: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Event',
    required: true
  },
  leader: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  members: [{
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    status: {
      type: String,
      enum: ['invited', 'accepted', 'declined'],
      default: 'invited'
    },
    joinedAt: { type: Date }
  }],
  maxSize: { type: Number, default: 4 },
  status: {
    type: String,
    enum: ['forming', 'registered', 'cancelled'],
    default: 'forming'
  }
}, {
  timestamps: true
});

teamSchema.index({ event: 1, leader: 1 });

module.exports = mongoose.model('Team', teamSchema);
