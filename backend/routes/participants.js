const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Registration = require('../models/Registration');
const Event = require('../models/Event');
const Feedback = require('../models/Feedback');
const { auth, authorize } = require('../middleware/auth');

// GET /api/participants/dashboard - Participant dashboard data
router.get('/dashboard', auth, authorize('participant'), async (req, res) => {
  try {
    // Upcoming + ongoing registered events (not ended yet)
    const upcomingRegs = await Registration.find({
      participant: req.user._id,
      status: { $in: ['confirmed', 'pending', 'attended'] }
    })
      .populate({
        path: 'event',
        match: { endDate: { $gte: new Date() } },
        populate: { path: 'organizer', select: 'organizerName category' }
      })
      .populate('team', 'name')
      .sort('event.startDate');

    const upcoming = upcomingRegs.filter(r => r.event);

    // Past events (ended, excluding cancelled registrations)
    const pastRegs = await Registration.find({
      participant: req.user._id,
      status: { $in: ['confirmed', 'pending', 'attended'] }
    })
      .populate({
        path: 'event',
        match: { endDate: { $lt: new Date() } },
        populate: { path: 'organizer', select: 'organizerName category' }
      })
      .populate('team', 'name')
      .sort('-event.endDate');

    const past = pastRegs.filter(r => r.event);

    // Total active registrations count (all non-cancelled)
    const totalRegistrations = await Registration.countDocuments({
      participant: req.user._id,
      status: { $in: ['confirmed', 'pending', 'attended'] }
    });

    res.json({ upcoming, past, totalRegistrations });
  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/participants/registrations - All registrations
router.get('/registrations', auth, authorize('participant'), async (req, res) => {
  try {
    const { type, status } = req.query;
    const query = { participant: req.user._id };

    if (type) query.type = type;
    if (status) {
      if (status === 'completed') {
        // Find completed events
        const completedEvents = await Event.find({ status: 'completed' }).select('_id');
        query.event = { $in: completedEvents.map(e => e._id) };
      } else if (status === 'cancelled_rejected') {
        query.status = { $in: ['cancelled', 'rejected'] };
      } else {
        query.status = status;
      }
    }

    const registrations = await Registration.find(query)
      .populate({
        path: 'event',
        populate: { path: 'organizer', select: 'organizerName category' }
      })
      .populate('team', 'name')
      .sort('-registeredAt');

    res.json(registrations);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/participants/ticket/:ticketId - Get ticket details
router.get('/ticket/:ticketId', auth, authorize('participant'), async (req, res) => {
  try {
    const registration = await Registration.findOne({
      ticketId: req.params.ticketId,
      participant: req.user._id
    })
      .populate({
        path: 'event',
        populate: { path: 'organizer', select: 'organizerName category contactEmail' }
      })
      .populate('participant', 'firstName lastName email contactNumber');

    if (!registration) {
      return res.status(404).json({ message: 'Ticket not found' });
    }

    res.json(registration);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// PUT /api/participants/profile - Update profile
router.put('/profile', auth, authorize('participant'), async (req, res) => {
  try {
    const { firstName, lastName, collegeName, contactNumber, interests, followedOrganizers } = req.body;
    const updateData = {
      firstName,
      lastName,
      collegeName,
      contactNumber,
      interests
    };

    if (Array.isArray(followedOrganizers)) {
      updateData.followedOrganizers = followedOrganizers;
    }

    const user = await User.findByIdAndUpdate(req.user._id, updateData, { new: true })
      .select('-password')
      .populate('followedOrganizers', 'organizerName category description');

    res.json(user);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// PUT /api/participants/onboarding - Set preferences
router.put('/onboarding', auth, authorize('participant'), async (req, res) => {
  try {
    const { interests, followedOrganizers } = req.body;

    const user = await User.findByIdAndUpdate(req.user._id, {
      interests: interests || [],
      followedOrganizers: followedOrganizers || [],
      onboardingComplete: true
    }, { new: true })
      .select('-password')
      .populate('followedOrganizers', 'organizerName category');

    res.json(user);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// PUT /api/participants/follow/:organizerId - Follow/Unfollow organizer
router.put('/follow/:organizerId', auth, authorize('participant'), async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    const orgId = req.params.organizerId;

    const index = user.followedOrganizers.indexOf(orgId);
    if (index > -1) {
      user.followedOrganizers.splice(index, 1);
    } else {
      user.followedOrganizers.push(orgId);
    }

    await user.save();
    const updated = await User.findById(user._id)
      .select('-password')
      .populate('followedOrganizers', 'organizerName category');

    res.json(updated);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/participants/cancel/:registrationId - Cancel registration
router.post('/cancel/:registrationId', auth, authorize('participant'), async (req, res) => {
  try {
    const registration = await Registration.findOne({
      _id: req.params.registrationId,
      participant: req.user._id
    });

    if (!registration) {
      return res.status(404).json({ message: 'Registration not found' });
    }

    if (registration.status === 'cancelled') {
      return res.status(400).json({ message: 'Already cancelled' });
    }

    registration.status = 'cancelled';
    await registration.save();

    // Decrement registration count
    await Event.findByIdAndUpdate(registration.event, { $inc: { registrationCount: -1 } });

    res.json({ message: 'Registration cancelled', registration });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
