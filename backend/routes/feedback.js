const express = require('express');
const router = express.Router();
const Feedback = require('../models/Feedback');
const Registration = require('../models/Registration');
const Event = require('../models/Event');
const { auth, authorize } = require('../middleware/auth');

// POST /api/feedback/:eventId - Submit feedback
router.post('/:eventId', auth, authorize('participant'), async (req, res) => {
  try {
    const { rating, comment, isAnonymous } = req.body;

    if (!rating || rating < 1 || rating > 5) {
      return res.status(400).json({ message: 'Rating must be between 1 and 5' });
    }

    // Verify event is completed
    const event = await Event.findById(req.params.eventId);
    if (!event) return res.status(404).json({ message: 'Event not found' });
    if (event.status !== 'completed') {
      return res.status(400).json({ message: 'Feedback only available for completed events' });
    }

    // Verify participant attended
    const registration = await Registration.findOne({
      event: event._id,
      participant: req.user._id,
      status: { $in: ['confirmed', 'attended'] }
    });

    if (!registration) {
      return res.status(403).json({ message: 'You must have attended this event to leave feedback' });
    }

    // Check existing feedback
    const existing = await Feedback.findOne({
      event: event._id,
      participant: req.user._id
    });

    if (existing) {
      return res.status(400).json({ message: 'You have already submitted feedback' });
    }

    const feedback = new Feedback({
      event: event._id,
      participant: req.user._id,
      rating,
      comment,
      isAnonymous: isAnonymous !== undefined ? isAnonymous : true
    });

    await feedback.save();
    res.status(201).json(feedback);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/feedback/:eventId - Get feedback for event
router.get('/:eventId', async (req, res) => {
  try {
    const { minRating, maxRating, sort = 'newest' } = req.query;
    const filter = { event: req.params.eventId };

    if (minRating) {
      filter.rating = { ...(filter.rating || {}), $gte: Number(minRating) };
    }

    if (maxRating) {
      filter.rating = { ...(filter.rating || {}), $lte: Number(maxRating) };
    }

    let sortSpec = { createdAt: -1 };
    if (sort === 'oldest') sortSpec = { createdAt: 1 };
    if (sort === 'highest') sortSpec = { rating: -1, createdAt: -1 };
    if (sort === 'lowest') sortSpec = { rating: 1, createdAt: -1 };

    const feedbacks = await Feedback.find(filter)
      .populate('participant', 'firstName lastName')
      .sort(sortSpec);

    const allEventFeedbacks = await Feedback.find({ event: req.params.eventId }).select('rating');

    // Hide participant info for anonymous feedback
    const sanitized = feedbacks.map(f => ({
      _id: f._id,
      rating: f.rating,
      comment: f.comment,
      createdAt: f.createdAt,
      participant: f.isAnonymous ? null : {
        firstName: f.participant?.firstName,
        lastName: f.participant?.lastName
      }
    }));

    const avgRating = allEventFeedbacks.length > 0
      ? allEventFeedbacks.reduce((sum, f) => sum + f.rating, 0) / allEventFeedbacks.length
      : 0;

    const ratingBreakdown = [5, 4, 3, 2, 1].map((star) => ({
      rating: star,
      count: allEventFeedbacks.filter(f => f.rating === star).length
    }));

    res.json({
      feedbacks: sanitized,
      averageRating: Math.round(avgRating * 10) / 10,
      totalReviews: allEventFeedbacks.length,
      filteredCount: sanitized.length,
      ratingBreakdown
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
