const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const { auth, authorize } = require('../middleware/auth');

// GET /api/organizers - List all organizers (public)
router.get('/', async (req, res) => {
  try {
    const { category, search } = req.query;
    const query = { role: 'organizer', isActive: true, isArchived: { $ne: true } };

    if (category) query.category = category;
    if (search) {
      query.$or = [
        { organizerName: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } }
      ];
    }

    const organizers = await User.find(query)
      .select('organizerName description category contactEmail createdAt')
      .sort('organizerName');

    res.json(organizers);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/organizers/:id - Organizer detail with events
router.get('/:id', async (req, res) => {
  try {
    const organizer = await User.findOne({
      _id: req.params.id,
      role: 'organizer',
      isActive: true,
      isArchived: { $ne: true }
    })
      .select('organizerName description category contactEmail createdAt');

    if (!organizer) {
      return res.status(404).json({ message: 'Organizer not found' });
    }

    const upcomingEvents = await Event.find({
      organizer: organizer._id,
      status: { $in: ['published', 'ongoing'] },
      startDate: { $gte: new Date() }
    }).sort('startDate').limit(10);

    const pastEvents = await Event.find({
      organizer: organizer._id,
      status: 'completed'
    }).sort('-endDate').limit(10);

    res.json({ organizer, upcomingEvents, pastEvents });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/organizers/me/events - Get organizer's own events
router.get('/me/events', auth, authorize('organizer'), async (req, res) => {
  try {
    const { status } = req.query;
    const query = { organizer: req.user._id };
    if (status) query.status = status;

    const events = await Event.find(query)
      .populate('organizer', 'organizerName category')
      .sort('-createdAt');

    res.json(events);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/organizers/me/analytics - Overall analytics
router.get('/me/analytics', auth, authorize('organizer'), async (req, res) => {
  try {
    const events = await Event.find({ organizer: req.user._id });
    const eventIds = events.map(e => e._id);

    const totalEvents = events.length;
    const publishedEvents = events.filter(e => e.status !== 'draft').length;
    const totalRegistrations = await Registration.countDocuments({
      event: { $in: eventIds },
      status: { $ne: 'cancelled' }
    });
    const totalAttended = await Registration.countDocuments({
      event: { $in: eventIds },
      attended: true
    });

    const revenueAgg = await Registration.aggregate([
      { $match: { event: { $in: eventIds }, status: { $in: ['confirmed', 'attended'] } } },
      { $group: { _id: null, total: { $sum: '$totalAmount' } } }
    ]);

    const totalRevenue = revenueAgg.length > 0 ? revenueAgg[0].total : 0;

    res.json({
      totalEvents,
      publishedEvents,
      totalRegistrations,
      totalAttended,
      totalRevenue
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// PUT /api/organizers/profile - Update organizer profile
router.put('/profile', auth, authorize('organizer'), async (req, res) => {
  try {
    const { organizerName, description, category, contactEmail, discordWebhookUrl } = req.body;

    const user = await User.findByIdAndUpdate(req.user._id, {
      organizerName,
      description,
      category,
      contactEmail,
      discordWebhookUrl
    }, { new: true }).select('-password');

    res.json(user);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/organizers/me/export/:eventId - Export CSV
router.get('/me/export/:eventId', auth, authorize('organizer'), async (req, res) => {
  try {
    const event = await Event.findById(req.params.eventId);
    if (!event || event.organizer.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const registrations = await Registration.find({ event: event._id })
      .populate('participant', 'firstName lastName email contactNumber collegeName participantType');

    // Build CSV
    let csv = 'Ticket ID,First Name,Last Name,Email,Contact,College,Type,Status,Attended,Registered At\n';
    registrations.forEach(r => {
      csv += `${r.ticketId},${r.participant.firstName},${r.participant.lastName},${r.participant.email},${r.participant.contactNumber || ''},${r.participant.collegeName || ''},${r.participant.participantType},${r.status},${r.attended},${r.registeredAt}\n`;
    });

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=${event.name.replace(/\s+/g, '_')}_registrations.csv`);
    res.send(csv);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
