const express = require('express');
const router = express.Router();
const User = require('../models/User');
const { auth, generateToken } = require('../middleware/auth');

// POST /api/auth/register - Participant registration
router.post('/register', async (req, res) => {
  try {
    const { email, password, firstName, lastName, participantType, collegeName, contactNumber } = req.body;

    // Check if user exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: 'Email already registered' });
    }

    // Validate IIIT email
    if (participantType === 'iiit') {
      const iiitDomains = ['iiit.ac.in', 'students.iiit.ac.in', 'research.iiit.ac.in'];
      const emailDomain = email.split('@')[1];
      if (!iiitDomains.includes(emailDomain)) {
        return res.status(400).json({ message: 'IIIT students must use an IIIT email address' });
      }
    }

    // Block external participants from using IIIT emails
    if (participantType === 'external') {
      const emailDomain = email.split('@')[1];
      if (emailDomain && emailDomain.endsWith('iiit.ac.in')) {
        return res.status(400).json({ message: 'External participants cannot use an IIIT email address' });
      }
      if (collegeName) {
        const normalized = collegeName.toLowerCase().replace(/[^a-z]/g, '');
        if (normalized.includes('iiithyderabad') || normalized.includes('iiith')) {
          return res.status(400).json({ message: 'External participants cannot register with IIIT Hyderabad as their college' });
        }
      }
    }

    // Validate required fields
    if (!email || !password || !firstName || !lastName || !participantType) {
      return res.status(400).json({ message: 'Please fill all required fields' });
    }

    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }

    const user = new User({
      email,
      password,
      firstName,
      lastName,
      participantType,
      collegeName: collegeName || '',
      contactNumber: contactNumber || '',
      role: 'participant'
    });

    await user.save();

    const token = generateToken(user._id);

    res.status(201).json({
      token,
      user: user.toJSON()
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ message: 'Server error during registration' });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Please provide email and password' });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    if (user.role === 'organizer') {
      if (user.isArchived) {
        return res.status(403).json({ message: 'Account has been archived. Contact admin.' });
      }

      if (!user.isActive) {
        return res.status(403).json({ message: 'Account has been disabled. Contact admin.' });
      }
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    const token = generateToken(user._id);

    res.json({
      token,
      user: user.toJSON()
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Server error during login' });
  }
});

// GET /api/auth/me - Get current user
router.get('/me', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
      .select('-password')
      .populate('followedOrganizers', 'organizerName category description');
    res.json(user);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// PUT /api/auth/change-password
router.put('/change-password', auth, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    const user = await User.findById(req.user._id);
    const isMatch = await user.comparePassword(currentPassword);

    if (!isMatch) {
      return res.status(400).json({ message: 'Current password is incorrect' });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters' });
    }

    user.password = newPassword;
    await user.save();

    res.json({ message: 'Password updated successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
