const express = require('express');
const router = express.Router();
const Message = require('../models/Message');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const { auth } = require('../middleware/auth');

const isOrganizerModerator = (user, event) => {
  return user.role === 'organizer' && event.organizer.toString() === user._id.toString();
};

const canAccessEventChat = async (user, event) => {
  if (user.role === 'admin') return true;
  if (isOrganizerModerator(user, event)) return true;

  if (user.role === 'participant') {
    const registration = await Registration.findOne({
      event: event._id,
      participant: user._id,
      status: { $nin: ['cancelled', 'rejected'] }
    }).select('_id');

    return !!registration;
  }

  return false;
};

// GET /api/chat/:eventId - Get messages for event
router.get('/:eventId', auth, async (req, res) => {
  try {
    const { page = 1, limit = 50 } = req.query;

    const event = await Event.findById(req.params.eventId).select('organizer status');
    if (!event) return res.status(404).json({ message: 'Event not found' });

    const canAccess = await canAccessEventChat(req.user, event);
    if (!canAccess) {
      return res.status(403).json({ message: 'You are not allowed to view this discussion forum' });
    }

    const messages = await Message.find({
      event: req.params.eventId,
      isDeleted: false
    })
      .populate('sender', 'firstName lastName organizerName role')
      .populate({
        path: 'parentMessage',
        select: 'content sender',
        populate: { path: 'sender', select: 'firstName lastName organizerName role' }
      })
      .populate('reactions.user', 'firstName lastName organizerName role')
      .sort({ isPinned: -1, createdAt: 1 })
      .skip((parseInt(page) - 1) * parseInt(limit))
      .limit(parseInt(limit));

    const total = await Message.countDocuments({
      event: req.params.eventId,
      isDeleted: false
    });

    res.json({
      messages,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / parseInt(limit))
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/chat/:eventId - Send message
router.post('/:eventId', auth, async (req, res) => {
  try {
    const { content, parentMessage, isAnnouncement = false } = req.body;

    if (!content || content.trim() === '') {
      return res.status(400).json({ message: 'Message content required' });
    }

    const event = await Event.findById(req.params.eventId).select('organizer status');
    if (!event) return res.status(404).json({ message: 'Event not found' });

    const canAccess = await canAccessEventChat(req.user, event);
    if (!canAccess) {
      return res.status(403).json({ message: 'You are not allowed to post in this discussion forum' });
    }

    if (isAnnouncement && !isOrganizerModerator(req.user, event) && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Only organizers/admin can post announcements' });
    }

    if (parentMessage) {
      const parent = await Message.findOne({ _id: parentMessage, event: req.params.eventId, isDeleted: false }).select('_id');
      if (!parent) {
        return res.status(400).json({ message: 'Invalid parent message reference' });
      }
    }

    const message = new Message({
      event: req.params.eventId,
      sender: req.user._id,
      content: content.trim(),
      parentMessage: parentMessage || null,
      isAnnouncement: !!isAnnouncement
    });

    await message.save();

    const populated = await Message.findById(message._id)
      .populate('sender', 'firstName lastName organizerName role')
      .populate({
        path: 'parentMessage',
        select: 'content sender',
        populate: { path: 'sender', select: 'firstName lastName organizerName role' }
      })
      .populate('reactions.user', 'firstName lastName organizerName role');

    const io = req.app.get('io');
    if (io) {
      io.to(`event-${req.params.eventId}`).emit('new-message', populated);
    }

    res.status(201).json(populated);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// DELETE /api/chat/:eventId/:messageId - Delete message (organizer moderation)
router.delete('/:eventId/:messageId', auth, async (req, res) => {
  try {
    const event = await Event.findById(req.params.eventId).select('organizer');
    const message = await Message.findById(req.params.messageId);

    if (!message) return res.status(404).json({ message: 'Message not found' });

    // Allow sender to delete or organizer to moderate
    const isOrganizer = req.user.role === 'organizer' &&
      event.organizer.toString() === req.user._id.toString();
    const isSender = message.sender.toString() === req.user._id.toString();

    if (!isOrganizer && !isSender) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    message.isDeleted = true;
    message.deletedBy = req.user._id;
    await message.save();

    const io = req.app.get('io');
    if (io) {
      io.to(`event-${req.params.eventId}`).emit('message-deleted', { messageId: message._id.toString() });
    }

    res.json({ message: 'Message deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// PUT /api/chat/:eventId/:messageId/pin - Pin/unpin message (organizer moderation)
router.put('/:eventId/:messageId/pin', auth, async (req, res) => {
  try {
    const event = await Event.findById(req.params.eventId).select('organizer');
    if (!event) return res.status(404).json({ message: 'Event not found' });

    if (!isOrganizerModerator(req.user, event) && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Only organizer/admin can pin messages' });
    }

    const message = await Message.findById(req.params.messageId);
    if (!message || message.event.toString() !== req.params.eventId) {
      return res.status(404).json({ message: 'Message not found' });
    }

    const desired = typeof req.body.isPinned === 'boolean' ? req.body.isPinned : !message.isPinned;
    message.isPinned = desired;
    await message.save();

    const updated = await Message.findById(message._id)
      .populate('sender', 'firstName lastName organizerName role')
      .populate({
        path: 'parentMessage',
        select: 'content sender',
        populate: { path: 'sender', select: 'firstName lastName organizerName role' }
      })
      .populate('reactions.user', 'firstName lastName organizerName role');

    const io = req.app.get('io');
    if (io) {
      io.to(`event-${req.params.eventId}`).emit('message-updated', updated);
    }

    res.json(updated);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// PUT /api/chat/:eventId/:messageId/react - Add/remove reaction
router.put('/:eventId/:messageId/react', auth, async (req, res) => {
  try {
    const { emoji } = req.body;
    if (!emoji || typeof emoji !== 'string') {
      return res.status(400).json({ message: 'Emoji is required' });
    }

    const event = await Event.findById(req.params.eventId).select('organizer');
    if (!event) return res.status(404).json({ message: 'Event not found' });

    const canAccess = await canAccessEventChat(req.user, event);
    if (!canAccess) {
      return res.status(403).json({ message: 'You are not allowed to react in this discussion forum' });
    }

    const message = await Message.findById(req.params.messageId);
    if (!message || message.event.toString() !== req.params.eventId) {
      return res.status(404).json({ message: 'Message not found' });
    }

    const existingIndex = message.reactions.findIndex(r =>
      r.user.toString() === req.user._id.toString() && r.emoji === emoji
    );

    if (existingIndex > -1) {
      message.reactions.splice(existingIndex, 1);
    } else {
      message.reactions.push({ emoji, user: req.user._id });
    }

    await message.save();

    const updated = await Message.findById(message._id)
      .populate('sender', 'firstName lastName organizerName role')
      .populate({
        path: 'parentMessage',
        select: 'content sender',
        populate: { path: 'sender', select: 'firstName lastName organizerName role' }
      })
      .populate('reactions.user', 'firstName lastName organizerName role');

    const io = req.app.get('io');
    if (io) {
      io.to(`event-${req.params.eventId}`).emit('message-updated', updated);
    }

    res.json(updated);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
