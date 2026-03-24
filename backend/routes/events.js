const express = require('express');
const router = express.Router();
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const Feedback = require('../models/Feedback');
const User = require('../models/User');
const { auth, authorize, optionalAuth } = require('../middleware/auth');
const upload = require('../middleware/upload');
const { v4: uuidv4 } = require('uuid');
const QRCode = require('qrcode');
const { sendEmail } = require('../utils/email');
const { postToDiscord } = require('../utils/discord');

// GET /api/events - Browse events (public/authenticated)
router.get('/', optionalAuth, async (req, res) => {
  try {
    const {
      search, type, eligibility, dateFrom, dateTo,
      organizer, status, page = 1, limit = 12,
      sort = '-createdAt', followedOnly
    } = req.query;

    const query = { status: { $in: ['published', 'ongoing'] } };
    const visibleOrganizerIds = await User.find({
      role: 'organizer',
      isActive: true,
      isArchived: { $ne: true }
    }).distinct('_id');
    let organizerIdsFilter = visibleOrganizerIds.map(id => id.toString());

    // Search - partial & fuzzy matching on event/organizer names
    if (search) {
      // Build fuzzy regex: insert optional char between each character for typo tolerance
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const fuzzyPattern = escaped.split('').join('.*?');
      const fuzzyRegex = new RegExp(fuzzyPattern, 'i');
      const partialRegex = new RegExp(escaped, 'i');

      // First find organizers matching the search
      const matchingOrganizers = await User.find({
        role: 'organizer',
        isActive: true,
        isArchived: { $ne: true },
        $or: [
          { organizerName: partialRegex },
          { organizerName: fuzzyRegex }
        ]
      }).select('_id');
      const orgIds = matchingOrganizers.map(o => o._id);

      query.$or = [
        { name: partialRegex },
        { name: fuzzyRegex },
        { tags: partialRegex },
        { description: partialRegex },
        ...(orgIds.length > 0 ? [{ organizer: { $in: orgIds } }] : [])
      ];
    }

    if (type) query.type = type;
    if (eligibility) query.eligibility = eligibility;
    if (organizer) {
      organizerIdsFilter = organizerIdsFilter.filter(id => id === organizer.toString());
    }

    if (dateFrom || dateTo) {
      query.startDate = {};
      if (dateFrom) query.startDate.$gte = new Date(dateFrom);
      if (dateTo) query.startDate.$lte = new Date(dateTo);
    }

    // Get followed organizer IDs if user is logged in
    let followedOrgIds = [];
    if (req.user) {
      const currentUser = await User.findById(req.user._id);
      if (currentUser && currentUser.followedOrganizers.length > 0) {
        followedOrgIds = currentUser.followedOrganizers.map(id => id.toString());
      }
    }

    // Filter by followed organizers only
    if (followedOnly === 'true' && followedOrgIds.length > 0) {
      organizerIdsFilter = organizerIdsFilter.filter(id => followedOrgIds.includes(id));
    } else if (followedOnly === 'true') {
      organizerIdsFilter = [];
    }

    query.organizer = { $in: organizerIdsFilter };

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const total = await Event.countDocuments(query);

    let events = await Event.find(query)
      .populate('organizer', 'organizerName category description')
      .sort(sort)
      .skip(skip)
      .limit(parseInt(limit));

    // Preference-based ordering: boost followed organizers' events to the top
    if (followedOrgIds.length > 0 && followedOnly !== 'true') {
      events = events.sort((a, b) => {
        const aFollowed = followedOrgIds.includes(a.organizer?._id?.toString());
        const bFollowed = followedOrgIds.includes(b.organizer?._id?.toString());
        if (aFollowed && !bFollowed) return -1;
        if (!aFollowed && bFollowed) return 1;
        return 0;
      });
    }

    res.json({
      events,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / parseInt(limit))
    });
  } catch (error) {
    console.error('Browse events error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/events/trending - Top 5 trending events
router.get('/trending', async (req, res) => {
  try {
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const visibleOrganizerIds = await User.find({
      role: 'organizer',
      isActive: true,
      isArchived: { $ne: true }
    }).distinct('_id');

    const events = await Event.find({
      organizer: { $in: visibleOrganizerIds },
      status: { $in: ['published', 'ongoing'] },
      updatedAt: { $gte: oneDayAgo }
    })
      .populate('organizer', 'organizerName category')
      .sort({ trendingScore: -1, registrationCount: -1, viewCount: -1 })
      .limit(5);

    // If not enough trending, fill with popular
    if (events.length < 5) {
      const moreEvents = await Event.find({
        organizer: { $in: visibleOrganizerIds },
        status: { $in: ['published', 'ongoing'] },
        _id: { $nin: events.map(e => e._id) }
      })
        .populate('organizer', 'organizerName category')
        .sort({ registrationCount: -1 })
        .limit(5 - events.length);

      events.push(...moreEvents);
    }

    res.json(events);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/events/:id - Event details
router.get('/:id', async (req, res) => {
  try {
    const event = await Event.findById(req.params.id)
      .populate('organizer', 'organizerName category description contactEmail isActive isArchived');

    if (!event || !event.organizer || event.organizer.isActive === false || event.organizer.isArchived === true) {
      return res.status(404).json({ message: 'Event not found' });
    }

    // Increment view count
    event.viewCount += 1;
    event.trendingScore = event.viewCount + (event.registrationCount * 5);
    await event.save();

    // Get feedback summary for completed events
    let feedbackSummary = null;
    if (event.status === 'completed') {
      const feedbacks = await Feedback.find({ event: event._id });
      if (feedbacks.length > 0) {
        const avgRating = feedbacks.reduce((sum, f) => sum + f.rating, 0) / feedbacks.length;
        feedbackSummary = {
          averageRating: Math.round(avgRating * 10) / 10,
          totalReviews: feedbacks.length,
          reviews: feedbacks.map(f => ({
            rating: f.rating,
            comment: f.comment,
            createdAt: f.createdAt
          }))
        };
      }
    }

    res.json({ event, feedbackSummary });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/events - Create event (Organizer only)
router.post('/', auth, authorize('organizer'), upload.single('image'), async (req, res) => {
  try {
    const eventData = {
      ...req.body,
      organizer: req.user._id
    };

    if (req.file) {
      eventData.image = `/uploads/${req.file.filename}`;
    }

    // Parse JSON fields
    if (typeof eventData.customForm === 'string') {
      eventData.customForm = JSON.parse(eventData.customForm);
    }
    if (typeof eventData.merchandiseItems === 'string') {
      eventData.merchandiseItems = JSON.parse(eventData.merchandiseItems);
    }
    if (typeof eventData.tags === 'string') {
      eventData.tags = JSON.parse(eventData.tags);
    }

    // Date validation
    const now = new Date();
    const startDate = new Date(eventData.startDate);
    const endDate = new Date(eventData.endDate);
    const regDeadline = new Date(eventData.registrationDeadline);

    if (isNaN(startDate) || isNaN(endDate) || isNaN(regDeadline)) {
      return res.status(400).json({ message: 'Invalid date format' });
    }
    if (regDeadline <= now) {
      return res.status(400).json({ message: 'Registration deadline must be in the future' });
    }
    if (startDate <= now) {
      return res.status(400).json({ message: 'Start date must be in the future' });
    }
    if (endDate <= now) {
      return res.status(400).json({ message: 'End date must be in the future' });
    }
    if (regDeadline >= startDate) {
      return res.status(400).json({ message: 'Registration deadline must be before start date' });
    }
    if (startDate >= endDate) {
      return res.status(400).json({ message: 'Start date must be before end date' });
    }

    const event = new Event(eventData);
    await event.save();

    const populated = await Event.findById(event._id)
      .populate('organizer', 'organizerName category');

    res.status(201).json(populated);
  } catch (error) {
    console.error('Create event error:', error);
    res.status(500).json({ message: 'Server error creating event' });
  }
});

// PUT /api/events/:id - Update event (Organizer only)
router.put('/:id', auth, authorize('organizer'), upload.single('image'), async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }

    if (event.organizer.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const updateData = { ...req.body };

    if (req.file) {
      updateData.image = `/uploads/${req.file.filename}`;
    }

    // Parse JSON fields
    if (typeof updateData.customForm === 'string') {
      updateData.customForm = JSON.parse(updateData.customForm);
    }
    if (typeof updateData.merchandiseItems === 'string') {
      updateData.merchandiseItems = JSON.parse(updateData.merchandiseItems);
    }
    if (typeof updateData.tags === 'string') {
      updateData.tags = JSON.parse(updateData.tags);
    }

    // Enforce editing rules based on status
    if (event.status === 'published') {
      // Only allow certain fields
      const allowedFields = ['description', 'registrationDeadline', 'registrationLimit', 'status', 'image', 'venue'];
      Object.keys(updateData).forEach(key => {
        if (!allowedFields.includes(key)) {
          delete updateData[key];
        }
      });
    } else if (event.status === 'ongoing' || event.status === 'completed') {
      // Only allow status changes
      const allowedFields = ['status'];
      Object.keys(updateData).forEach(key => {
        if (!allowedFields.includes(key)) {
          delete updateData[key];
        }
      });
    }

    // Check if form should be locked (after first registration)
    if (updateData.customForm && event.registrationCount > 0) {
      delete updateData.customForm;
    }

    // Handle publish - post to discord
    if (updateData.status === 'published' && event.status === 'draft') {
      const User = require('../models/User');
      const organizer = await User.findById(event.organizer);
      if (organizer && organizer.discordWebhookUrl) {
        await postToDiscord(organizer.discordWebhookUrl, {
          name: event.name,
          description: event.description,
          startDate: event.startDate,
          venue: event.venue || 'TBD',
          fee: event.fee
        });
      }
    }

    // Date validation on update (for editable date fields)
    if (updateData.registrationDeadline) {
      const now = new Date();
      const newDeadline = new Date(updateData.registrationDeadline);
      const eventStartDate = new Date(event.startDate);
      if (isNaN(newDeadline)) {
        return res.status(400).json({ message: 'Invalid registration deadline format' });
      }
      if (newDeadline <= now) {
        return res.status(400).json({ message: 'Registration deadline must be in the future' });
      }
      if (newDeadline >= eventStartDate) {
        return res.status(400).json({ message: 'Registration deadline must be before the event start date' });
      }
    }

    const updated = await Event.findByIdAndUpdate(req.params.id, updateData, { new: true })
      .populate('organizer', 'organizerName category');

    res.json(updated);
  } catch (error) {
    console.error('Update event error:', error);
    res.status(500).json({ message: 'Server error updating event' });
  }
});

// POST /api/events/:id/register - Register for event
router.post(
  '/:id/register',
  auth,
  authorize('participant'),
  upload.fields([
    { name: 'paymentProof', maxCount: 1 },
    { name: 'customFiles', maxCount: 20 }
  ]),
  async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }

    if (event.status !== 'published' && event.status !== 'ongoing') {
      return res.status(400).json({ message: 'Registration not available for this event' });
    }

    // Check deadline
    if (new Date() > new Date(event.registrationDeadline)) {
      return res.status(400).json({ message: 'Registration deadline has passed' });
    }

    // Check eligibility
    if (event.eligibility === 'iiit_only' && req.user.participantType !== 'iiit') {
      return res.status(403).json({ message: 'This event is only for IIIT students' });
    }
    if (event.eligibility === 'external_only' && req.user.participantType === 'iiit') {
      return res.status(403).json({ message: 'This event is only for external participants' });
    }

    // Check registration limit
    if (event.registrationLimit > 0 && event.registrationCount >= event.registrationLimit) {
      return res.status(400).json({ message: 'Registration limit reached' });
    }

    // Check duplicate
    const existingReg = await Registration.findOne({
      event: event._id,
      participant: req.user._id
    });
    if (existingReg) {
      return res.status(400).json({ message: 'Already registered for this event' });
    }

    const uploadedFiles = req.files || {};
    const paymentProofFile = uploadedFiles.paymentProof?.[0];
    const customFormFiles = uploadedFiles.customFiles || [];

    let formResponses = req.body.formResponses ? JSON.parse(req.body.formResponses) : {};
    const customFileLabels = req.body.customFileLabels ? JSON.parse(req.body.customFileLabels) : [];

    customFileLabels.forEach((label, index) => {
      const file = customFormFiles[index];
      if (file && label) {
        formResponses[label] = `/uploads/${file.filename}`;
      }
    });

    // Validate required custom fields
    if (event.type === 'normal' && Array.isArray(event.customForm)) {
      for (const field of event.customForm) {
        if (!field.required) continue;
        const value = formResponses[field.label];
        const isEmpty =
          value === undefined ||
          value === null ||
          value === '' ||
          (Array.isArray(value) && value.length === 0);

        if (isEmpty) {
          return res.status(400).json({ message: `${field.label} is required` });
        }
      }
    }

    const ticketId = `TKT-${uuidv4().substring(0, 8).toUpperCase()}`;

    const registrationData = {
      event: event._id,
      participant: req.user._id,
      ticketId,
      type: event.type,
      formResponses
    };

    // Handle merchandise
    if (event.type === 'merchandise') {
      const selections = req.body.merchandiseSelections
        ? JSON.parse(req.body.merchandiseSelections)
        : [];

      const requestedQuantity = selections.reduce((sum, s) => sum + (s.quantity || 1), 0);
      if (requestedQuantity > event.purchaseLimitPerParticipant) {
        return res.status(400).json({ message: `You can purchase up to ${event.purchaseLimitPerParticipant} item(s)` });
      }

      // Check stock
      for (const sel of selections) {
        const item = event.merchandiseItems.id(sel.itemId);
        if (!item || item.stock < (sel.quantity || 1)) {
          return res.status(400).json({ message: `Item ${item?.name || 'unknown'} is out of stock` });
        }
      }

      registrationData.merchandiseSelections = selections;
      registrationData.totalAmount = selections.reduce((sum, s) => sum + (s.price * (s.quantity || 1)), 0);

      // Payment approval workflow
      if (paymentProofFile) {
        registrationData.paymentProof = `/uploads/${paymentProofFile.filename}`;
        registrationData.paymentStatus = 'pending';
        registrationData.status = 'pending';
      } else if (event.fee > 0) {
        registrationData.paymentStatus = 'pending';
        registrationData.status = 'pending';
      } else {
        registrationData.paymentStatus = 'not_required';
        registrationData.status = 'confirmed';

        // Decrement stock
        for (const sel of selections) {
          const item = event.merchandiseItems.id(sel.itemId);
          if (item) item.stock -= (sel.quantity || 1);
        }
        await event.save();
      }
    }

    // Generate QR code only for confirmed registrations (not pending merchandise)
    const isPending = registrationData.paymentStatus === 'pending';
    if (!isPending) {
      const qrData = JSON.stringify({
        ticketId,
        eventId: event._id,
        participantId: req.user._id,
        eventName: event.name
      });
      registrationData.qrCode = await QRCode.toDataURL(qrData);
    }

    const registration = new Registration(registrationData);
    await registration.save();

    // Increment registration count
    event.registrationCount += 1;
    event.trendingScore = event.viewCount + (event.registrationCount * 5);
    await event.save();

    // Send email — different content for pending vs confirmed
    try {
      if (isPending) {
        await sendEmail({
          to: req.user.email,
          subject: `Order Received — Awaiting Approval - ${event.name}`,
          html: `
            <h2>Order Received!</h2>
            <p>Hi ${req.user.firstName},</p>
            <p>Your order for <strong>${event.name}</strong> has been received and is awaiting payment approval.</p>
            <p><strong>Ticket ID:</strong> ${ticketId}</p>
            <p><strong>Amount:</strong> ₹${registrationData.totalAmount || event.fee}</p>
            <p>You will receive a confirmation email once your payment is approved by the organizer.</p>
          `
        });
      } else {
        await sendEmail({
          to: req.user.email,
          subject: `Registration Confirmed - ${event.name}`,
          html: `
            <h2>Registration Confirmed!</h2>
            <p>Hi ${req.user.firstName},</p>
            <p>You have successfully registered for <strong>${event.name}</strong>.</p>
            <p><strong>Ticket ID:</strong> ${ticketId}</p>
            <p><strong>Date:</strong> ${new Date(event.startDate).toLocaleDateString()}</p>
            <p><strong>Venue:</strong> ${event.venue || 'TBD'}</p>
            <p>Show your ticket QR code at the event for check-in.</p>
          `
        });
      }
    } catch (emailErr) {
      console.error('Email send error:', emailErr);
    }

    const populated = await Registration.findById(registration._id)
      .populate('event', 'name type startDate endDate venue organizer')
      .populate('participant', 'firstName lastName email');

    res.status(201).json(populated);
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ message: 'Server error during registration' });
  }
});

// GET /api/events/:id/registrations - Get event registrations (Organizer)
router.get('/:id/registrations', auth, authorize('organizer', 'admin'), async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ message: 'Event not found' });

    if (req.user.role === 'organizer' && event.organizer.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const { search, status, page = 1, limit = 50 } = req.query;
    const query = { event: req.params.id };

    if (status) query.status = status;

    const registrations = await Registration.find(query)
      .populate('participant', 'firstName lastName email contactNumber collegeName participantType')
      .populate('team', 'name')
      .sort('-registeredAt')
      .skip((parseInt(page) - 1) * parseInt(limit))
      .limit(parseInt(limit));

    const total = await Registration.countDocuments(query);

    // Filter by search if provided
    let filtered = registrations;
    if (search) {
      const s = search.toLowerCase();
      filtered = registrations.filter(r =>
        r.participant.firstName.toLowerCase().includes(s) ||
        r.participant.lastName.toLowerCase().includes(s) ||
        r.participant.email.toLowerCase().includes(s) ||
        r.ticketId.toLowerCase().includes(s)
      );
    }

    res.json({
      registrations: filtered,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / parseInt(limit))
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/events/:id/analytics - Event analytics (Organizer)
router.get('/:id/analytics', auth, authorize('organizer'), async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ message: 'Event not found' });

    if (event.organizer.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const totalRegistrations = await Registration.countDocuments({
      event: event._id,
      status: { $ne: 'cancelled' }
    });

    const attendedCount = await Registration.countDocuments({
      event: event._id,
      attended: true
    });

    const pendingCount = await Registration.countDocuments({
      event: event._id,
      status: 'pending'
    });

    // Revenue
    const revenueAgg = await Registration.aggregate([
      { $match: { event: event._id, status: { $in: ['confirmed', 'attended'] } } },
      { $group: { _id: null, total: { $sum: '$totalAmount' } } }
    ]);

    const revenue = revenueAgg.length > 0 ? revenueAgg[0].total : event.fee * totalRegistrations;

    // Feedback
    const feedbacks = await Feedback.find({ event: event._id });
    const avgRating = feedbacks.length > 0
      ? feedbacks.reduce((sum, f) => sum + f.rating, 0) / feedbacks.length
      : 0;

    res.json({
      totalRegistrations,
      attendedCount,
      pendingCount,
      revenue,
      attendanceRate: totalRegistrations > 0 ? Math.round((attendedCount / totalRegistrations) * 100) : 0,
      averageRating: Math.round(avgRating * 10) / 10,
      totalFeedbacks: feedbacks.length,
      viewCount: event.viewCount
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// PUT /api/events/:id/registrations/:regId/approve - Approve payment (Organizer)
router.put('/:id/registrations/:regId/approve', auth, authorize('organizer'), async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event || event.organizer.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const registration = await Registration.findById(req.params.regId)
      .populate('participant', 'firstName lastName email');

    if (!registration) return res.status(404).json({ message: 'Registration not found' });

    registration.paymentStatus = 'approved';
    registration.status = 'confirmed';

    // Generate QR code now that payment is approved
    if (!registration.qrCode) {
      const qrData = JSON.stringify({
        ticketId: registration.ticketId,
        eventId: event._id,
        participantId: registration.participant._id,
        eventName: event.name
      });
      registration.qrCode = await QRCode.toDataURL(qrData);
    }

    // Decrement stock for merchandise
    if (event.type === 'merchandise' && registration.merchandiseSelections) {
      for (const sel of registration.merchandiseSelections) {
        const item = event.merchandiseItems.id(sel.itemId);
        if (item) item.stock -= (sel.quantity || 1);
      }
      await event.save();
    }

    await registration.save();

    // Send confirmation email with ticket info
    try {
      await sendEmail({
        to: registration.participant.email,
        subject: `Payment Approved - ${event.name}`,
        html: `
          <h2>Payment Approved!</h2>
          <p>Your payment for <strong>${event.name}</strong> has been approved.</p>
          <p><strong>Ticket ID:</strong> ${registration.ticketId}</p>
          <p><strong>Date:</strong> ${new Date(event.startDate).toLocaleDateString()}</p>
          <p><strong>Venue:</strong> ${event.venue || 'TBD'}</p>
          <p>Your ticket with QR code is now available in your dashboard. Show it at the event for check-in.</p>
        `
      });
    } catch (e) { console.error('Email error', e); }

    res.json(registration);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// PUT /api/events/:id/registrations/:regId/reject - Reject payment (Organizer)
router.put('/:id/registrations/:regId/reject', auth, authorize('organizer'), async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event || event.organizer.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const registration = await Registration.findById(req.params.regId)
      .populate('participant', 'firstName lastName email');
    if (!registration) return res.status(404).json({ message: 'Registration not found' });

    registration.paymentStatus = 'rejected';
    registration.status = 'rejected';
    await registration.save();

    try {
      await sendEmail({
        to: registration.participant.email,
        subject: `Payment Rejected - ${event.name}`,
        html: `
          <h2>Payment Rejected</h2>
          <p>Your payment for <strong>${event.name}</strong> has been rejected.</p>
          <p>Please contact the organizer for more details.</p>
        `
      });
    } catch (e) { console.error('Email error', e); }

    res.json(registration);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/events/:id/scan - QR scan attendance (Organizer)
router.post('/:id/scan', auth, authorize('organizer'), async (req, res) => {
  try {
    const { ticketId, scanMode = 'manual' } = req.body;
    const normalizedScanMode = ['camera', 'file', 'manual'].includes(scanMode) ? scanMode : 'manual';
    const event = await Event.findById(req.params.id);

    if (!event || event.organizer.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const registration = await Registration.findOne({ ticketId, event: event._id })
      .populate('participant', 'firstName lastName email');

    if (!registration) {
      return res.status(404).json({ message: 'Invalid ticket' });
    }

    if (registration.status === 'cancelled' || registration.status === 'rejected') {
      return res.status(400).json({ message: 'This registration has been cancelled/rejected' });
    }

    if (registration.paymentStatus === 'pending') {
      return res.status(400).json({ message: 'Payment not yet approved for this registration' });
    }

    if (registration.attended) {
      return res.status(400).json({ message: 'Already checked in', registration });
    }

    registration.attended = true;
    registration.attendedAt = new Date();
    registration.status = 'attended';
    registration.attendanceLogs.push({
      action: 'scanned',
      method: normalizedScanMode,
      performedBy: req.user._id
    });
    await registration.save();

    res.json({ message: 'Check-in successful', registration });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/events/:id/attendance/manual - Manual attendance override
router.post('/:id/attendance/manual', auth, authorize('organizer'), async (req, res) => {
  try {
    const { registrationId, attended, note } = req.body;
    const event = await Event.findById(req.params.id);

    if (!event || event.organizer.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const registration = await Registration.findOne({ _id: registrationId, event: event._id });
    if (!registration) return res.status(404).json({ message: 'Registration not found' });

    registration.attended = attended;
    if (attended) {
      registration.attendedAt = new Date();
      registration.status = 'attended';
    } else {
      registration.attendedAt = null;
      if (registration.status === 'attended') {
        registration.status = 'confirmed';
      }
    }

    registration.attendanceLogs.push({
      action: attended ? 'manual_marked' : 'manual_unmarked',
      method: 'manual',
      performedBy: req.user._id,
      note: note || ''
    });

    await registration.save();

    const populated = await Registration.findById(registration._id)
      .populate('participant', 'firstName lastName email');

    res.json(populated);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/events/:id/attendance/logs - Attendance audit trail (Organizer)
router.get('/:id/attendance/logs', auth, authorize('organizer'), async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);

    if (!event || event.organizer.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const registrations = await Registration.find({ event: event._id })
      .select('ticketId participant attendanceLogs')
      .populate('participant', 'firstName lastName email')
      .populate('attendanceLogs.performedBy', 'firstName lastName organizerName role');

    const logs = registrations.flatMap((registration) =>
      (registration.attendanceLogs || []).map((log) => ({
        registrationId: registration._id,
        ticketId: registration.ticketId,
        participant: registration.participant,
        action: log.action,
        method: log.method,
        note: log.note,
        timestamp: log.timestamp,
        performedBy: log.performedBy
      }))
    ).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    res.json({ logs });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// DELETE /api/events/:id - Delete event (Organizer, draft only)
router.delete('/:id', auth, authorize('organizer', 'admin'), async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ message: 'Event not found' });

    if (req.user.role === 'organizer' && event.organizer.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    if (event.status !== 'draft' && req.user.role !== 'admin') {
      return res.status(400).json({ message: 'Can only delete draft events' });
    }

    await Event.findByIdAndDelete(req.params.id);
    await Registration.deleteMany({ event: req.params.id });

    res.json({ message: 'Event deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
