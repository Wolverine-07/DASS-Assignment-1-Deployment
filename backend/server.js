require('dotenv').config();
const express = require('express');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const path = require('path');
const rateLimit = require('express-rate-limit');
const connectDB = require('./config/db');
const fs = require('fs');
const User = require('./models/User');
const Event = require('./models/Event');
const Registration = require('./models/Registration');

// Create uploads directory
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const app = express();
const server = http.createServer(app);

// Socket.IO setup
const io = new Server(server, {
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    methods: ['GET', 'POST']
  }
});

app.set('io', io);

// Rate limiting
const isProd = process.env.NODE_ENV === 'production';

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: isProd ? 200 : 2000,
  // Auth endpoints have their own stricter limiter.
  skip: (req) => req.path.startsWith('/auth'),
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many requests, please try again later.' }
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isProd ? 20 : 100,
  // Limit only failed login/register attempts to reduce false positives.
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many login attempts, please try again later.' }
});

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use('/api/', limiter);

// Routes
app.use('/api/auth', authLimiter, require('./routes/auth'));
app.use('/api/events', require('./routes/events'));
app.use('/api/participants', require('./routes/participants'));
app.use('/api/organizers', require('./routes/organizers'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/feedback', require('./routes/feedback'));
app.use('/api/chat', require('./routes/chat'));
app.use('/api/password-reset', require('./routes/passwordReset'));

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date() });
});

// Socket.IO auth for real-time chat
io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token;
    if (!token) {
      return next(new Error('Authentication required'));
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select('-password');

    if (!user) {
      return next(new Error('User not found'));
    }

    if (user.role === 'organizer' && (user.isArchived || !user.isActive)) {
      return next(new Error('Organizer account is disabled'));
    }

    socket.data.user = {
      _id: user._id.toString(),
      role: user.role
    };

    next();
  } catch (error) {
    next(new Error('Invalid token'));
  }
});

const canJoinEventRoom = async (user, eventId) => {
  const event = await Event.findById(eventId).select('organizer');
  if (!event) return false;

  if (user.role === 'admin') return true;
  if (user.role === 'organizer' && event.organizer.toString() === user._id) return true;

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

// Socket.IO for real-time chat
io.on('connection', (socket) => {
  socket.on('join-event', async (eventId) => {
    if (!eventId) return;

    const canJoin = await canJoinEventRoom(socket.data.user, eventId);
    if (!canJoin) {
      socket.emit('join-error', { eventId, message: 'Not authorized to join this room' });
      return;
    }

    socket.join(`event-${eventId}`);
  });

  socket.on('leave-event', (eventId) => {
    if (!eventId) return;
    socket.leave(`event-${eventId}`);
  });

  socket.on('disconnect', () => {
    // no-op
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ message: 'Something went wrong!' });
});

// Connect to DB and start server
const PORT = process.env.PORT || 5000;

connectDB().then(() => {
  server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
});

module.exports = { app, server, io };
