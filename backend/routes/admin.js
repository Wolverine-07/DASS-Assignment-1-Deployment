const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const Feedback = require('../models/Feedback');
const Message = require('../models/Message');
const PasswordResetRequest = require('../models/PasswordResetRequest');
const { auth, authorize, generateToken } = require('../middleware/auth');
const crypto = require('crypto');

const generateOrganizerEmail = async (organizerName) => {
  const base = (organizerName || 'organizer')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.+|\.+$/g, '') || 'organizer';

  let counter = 0;
  while (counter < 1000) {
    const suffix = counter === 0 ? '' : `${counter}`;
    const candidate = `${base}${suffix}@iiit.ac.in`;
    const exists = await User.findOne({ email: candidate });
    if (!exists) return candidate;
    counter += 1;
  }

  // Fallback: highly unique random alias
  return `organizer_${crypto.randomBytes(4).toString('hex')}@iiit.ac.in`;
};

// GET /api/admin/dashboard - Admin dashboard stats
router.get('/dashboard', auth, authorize('admin'), async (req, res) => {
  try {
    const totalParticipants = await User.countDocuments({ role: 'participant' });
    const totalOrganizers = await User.countDocuments({ role: 'organizer' });
    const activeOrganizers = await User.countDocuments({ role: 'organizer', isActive: true });
    const archivedOrganizers = await User.countDocuments({ role: 'organizer', isArchived: true });
    const totalEvents = await Event.countDocuments();
    const publishedEvents = await Event.countDocuments({ status: { $in: ['published', 'ongoing'] } });
    const totalRegistrations = await Registration.countDocuments();
    const pendingResets = await PasswordResetRequest.countDocuments({ status: 'pending' });

    res.json({
      totalParticipants,
      totalOrganizers,
      activeOrganizers,
      archivedOrganizers,
      totalEvents,
      publishedEvents,
      totalRegistrations,
      pendingResets
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/admin/organizers - Create organizer account
router.post('/organizers', auth, authorize('admin'), async (req, res) => {
  try {
    const { email: inputEmail, organizerName, description, category, contactEmail } = req.body;

    if (!organizerName) {
      return res.status(400).json({ message: 'Organizer name is required' });
    }

    const email = inputEmail?.trim()?.toLowerCase() || await generateOrganizerEmail(organizerName);

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(400).json({ message: 'Email already registered' });
    }

    // Generate a random password
    const password = crypto.randomBytes(6).toString('hex');

    const organizer = new User({
      email,
      password,
      role: 'organizer',
      organizerName,
      description,
      category,
      contactEmail: contactEmail || email,
      isActive: true,
      isArchived: false,
      archivedAt: null
    });

    await organizer.save();

    res.status(201).json({
      organizer: organizer.toJSON(),
      generatedEmail: organizer.email,
      generatedPassword: password // Admin shares this
    });
  } catch (error) {
    console.error('Create organizer error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/admin/organizers - List all organizers
router.get('/organizers', auth, authorize('admin'), async (req, res) => {
  try {
    const organizers = await User.find({ role: 'organizer' })
      .select('-password')
      .sort('-createdAt');
    res.json(organizers);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// PUT /api/admin/organizers/:id/status - Enable/Disable/Archive/Restore organizer
router.put('/organizers/:id/status', auth, authorize('admin'), async (req, res) => {
  try {
    const { action } = req.body;
    const organizer = await User.findOne({ _id: req.params.id, role: 'organizer' });

    if (!organizer) {
      return res.status(404).json({ message: 'Organizer not found' });
    }

    switch (action) {
      case 'disable':
        if (organizer.isArchived) {
          return res.status(400).json({ message: 'Restore the archived organizer before enabling or disabling it' });
        }
        organizer.isActive = false;
        break;
      case 'enable':
        if (organizer.isArchived) {
          return res.status(400).json({ message: 'Use restore to reactivate an archived organizer' });
        }
        organizer.isActive = true;
        break;
      case 'archive':
        organizer.isArchived = true;
        organizer.isActive = false;
        organizer.archivedAt = new Date();
        break;
      case 'restore':
        organizer.isArchived = false;
        organizer.isActive = true;
        organizer.archivedAt = null;
        break;
      default:
        return res.status(400).json({ message: 'Invalid organizer status action' });
    }

    await organizer.save();

    const successMessages = {
      disable: 'Organizer disabled successfully',
      enable: 'Organizer enabled successfully',
      archive: 'Organizer archived successfully',
      restore: 'Organizer restored successfully'
    };

    res.json({
      message: successMessages[action],
      organizer: organizer.toJSON()
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// PUT /api/admin/organizers/:id/toggle - Backward-compatible enable/disable organizer toggle
router.put('/organizers/:id/toggle', auth, authorize('admin'), async (req, res) => {
  try {
    const organizer = await User.findOne({ _id: req.params.id, role: 'organizer' });
    if (!organizer) {
      return res.status(404).json({ message: 'Organizer not found' });
    }

    if (organizer.isArchived) {
      return res.status(400).json({ message: 'Archived organizers must be restored before reactivation' });
    }

    organizer.isActive = !organizer.isActive;
    await organizer.save();

    res.json({
      message: `Organizer ${organizer.isActive ? 'enabled' : 'disabled'} successfully`,
      organizer: organizer.toJSON()
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// DELETE /api/admin/organizers/:id - Delete organizer
router.delete('/organizers/:id', auth, authorize('admin'), async (req, res) => {
  try {
    const organizer = await User.findOne({ _id: req.params.id, role: 'organizer' });
    if (!organizer) {
      return res.status(404).json({ message: 'Organizer not found' });
    }

    // Delete all events and related data
    const eventIds = await Event.find({ organizer: organizer._id }).distinct('_id');
    await Registration.deleteMany({ event: { $in: eventIds } });
    await Feedback.deleteMany({ event: { $in: eventIds } });
    await Message.deleteMany({ event: { $in: eventIds } });
    await Event.deleteMany({ organizer: organizer._id });
    await PasswordResetRequest.deleteMany({ organizer: organizer._id });
    await User.updateMany(
      { role: 'participant' },
      { $pull: { followedOrganizers: organizer._id } }
    );

    await User.findByIdAndDelete(organizer._id);

    res.json({ message: 'Organizer and all associated events removed' });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/admin/password-resets - Get pending password reset requests
router.get('/password-resets', auth, authorize('admin'), async (req, res) => {
  try {
    const requests = await PasswordResetRequest.find()
      .populate('organizer', 'organizerName email contactEmail')
      .populate('reviewedBy', 'firstName lastName email')
      .sort('-createdAt');
    res.json(requests);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// PUT /api/admin/password-resets/:id/approve - Approve password reset
router.put('/password-resets/:id/approve', auth, authorize('admin'), async (req, res) => {
  try {
    const { adminComment } = req.body;
    const request = await PasswordResetRequest.findById(req.params.id)
      .populate('organizer');

    if (!request) {
      return res.status(404).json({ message: 'Request not found' });
    }

    if (request.status !== 'pending') {
      return res.status(400).json({ message: 'Only pending requests can be approved' });
    }

    // Generate new password
    const newPassword = crypto.randomBytes(6).toString('hex');

    const organizer = await User.findById(request.organizer._id);
    organizer.password = newPassword;
    await organizer.save();

    request.status = 'approved';
    request.reviewedBy = req.user._id;
    request.reviewedAt = new Date();
    request.adminComment = adminComment?.trim() || 'Approved by admin';
    request.newPassword = newPassword;
    await request.save();

    res.json({
      message: 'Password reset approved',
      newPassword,
      organizerEmail: organizer.email
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// PUT /api/admin/password-resets/:id/reject - Reject password reset
router.put('/password-resets/:id/reject', auth, authorize('admin'), async (req, res) => {
  try {
    const { adminComment } = req.body;
    const request = await PasswordResetRequest.findById(req.params.id);
    if (!request) {
      return res.status(404).json({ message: 'Request not found' });
    }

    if (request.status !== 'pending') {
      return res.status(400).json({ message: 'Only pending requests can be rejected' });
    }

    request.status = 'rejected';
    request.reviewedBy = req.user._id;
    request.reviewedAt = new Date();
    request.adminComment = adminComment?.trim() || 'Rejected by admin';
    request.newPassword = undefined;
    await request.save();

    res.json({ message: 'Password reset rejected' });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/admin/organizers/:id/reset-password - Admin directly resets organizer password
router.post('/organizers/:id/reset-password', auth, authorize('admin'), async (req, res) => {
  try {
    const organizer = await User.findOne({ _id: req.params.id, role: 'organizer' });
    if (!organizer) {
      return res.status(404).json({ message: 'Organizer not found' });
    }

    const newPassword = crypto.randomBytes(6).toString('hex');
    organizer.password = newPassword;
    await organizer.save();

    res.json({ message: 'Password reset successful', newPassword });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
