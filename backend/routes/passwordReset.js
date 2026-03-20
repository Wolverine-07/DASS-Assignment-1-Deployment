const express = require('express');
const router = express.Router();
const PasswordResetRequest = require('../models/PasswordResetRequest');
const { auth, authorize } = require('../middleware/auth');

// POST /api/password-reset/request - Organizer requests password reset
router.post('/request', auth, authorize('organizer'), async (req, res) => {
  try {
    const { reason } = req.body;

    // Check for existing pending request
    const existing = await PasswordResetRequest.findOne({
      organizer: req.user._id,
      status: 'pending'
    });

    if (existing) {
      return res.status(400).json({ message: 'You already have a pending reset request' });
    }

    const request = new PasswordResetRequest({
      organizer: req.user._id,
      reason: reason || 'Password reset requested'
    });

    await request.save();
    res.status(201).json({ message: 'Password reset request submitted' });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/password-reset/status - Check request status
router.get('/status', auth, authorize('organizer'), async (req, res) => {
  try {
    const requests = await PasswordResetRequest.find({ organizer: req.user._id })
      .populate('reviewedBy', 'firstName lastName email')
      .sort('-createdAt')
      .limit(10);

    const pendingRequest = requests.find(r => r.status === 'pending') || null;

    // Keep both keys for backward compatibility across older UI states.
    res.json({
      requests,
      request: pendingRequest
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
