# Felicity — Event Management System

DASS Assignment 1 — Full-stack MERN web application for managing Felicity fest events with role-based access for **Participants**, **Organizers**, and **Admins**.

---

## Advanced Features Implemented (Part 2 — 30 Marks)

### Tier A (Choose 2 — 16 Marks)
1. **Merchandise Payment Approval Workflow** — Users upload payment proof after placing a merchandise order (Pending Approval state). Organizers view orders with payment proofs, approve/reject. On approval: stock decremented, QR ticket generated, confirmation email sent. No QR while pending/rejected.
2. **QR Scanner & Attendance Tracking** — Built-in QR scanner for organizers. Scans participant QR codes (manual input supported), marks attendance with timestamp, rejects duplicate scans, live attendance dashboard, CSV export, manual override option.

### Tier B (Choose 2 — 12 Marks)
1. **Real-Time Discussion Forum** — Socket.IO real-time chat on Event Details page. Registered participants post messages. Organizers moderate (delete messages). Real-time message delivery with connection status indicator.
2. **Organizer Password Reset Workflow** — Organizers request reset from Admin. Admin views requests (club name, date, reason), approves/rejects. On approval: system auto-generates password. Status tracking (Pending/Approved/Rejected).

### Tier C (Choose 1 — 2 Marks)
1. **Anonymous Feedback System** — Participants submit anonymous star ratings (1-5) + text comments for attended events. Organizers view aggregated ratings, averages, and feedback list.

---

## Core Features (Part 1)

- **JWT Authentication** with role-based access control (Participant, Organizer, Admin)
- **Two event types**: Normal events and Merchandise events (with payment approval workflow)
- **Dynamic registration forms** — organizers can add custom fields per event
- **Search, filter, and pagination** across all events
- **Email notifications** on registration confirmation

### Advanced Features
1. **Merchandise Payment Approval Workflow** — participants upload payment proofs; organizers approve/reject
2. **QR Scanner & Attendance Tracking** — QR codes generated per ticket; organizers scan or manually mark attendance
3. **Real-Time Discussion Forum** — Socket.IO powered live chat per event
4. **Organizer Password Reset Workflow** — organizers request resets; admins approve and generate new passwords
5. **Anonymous Feedback System** — star ratings + anonymous comments on completed events

### Role Capabilities
| Feature | Participant | Organizer | Admin |
|---|---|---|---|
| Browse & register for events | ✅ | — | — |
| Follow clubs/organizers | ✅ | — | — |
| View tickets with QR | ✅ | — | — |
| Create & manage events | — | ✅ | — |
| View analytics & export CSV | — | ✅ | — |
| Scan QR / manage attendance | — | ✅ | — |
| Approve/reject payments | — | ✅ | — |
| Manage organizers | — | — | ✅ |
| Handle password resets | — | — | ✅ |

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | React 18, Vite, Tailwind CSS, React Router v6 |
| Backend | Node.js, Express.js |
| Database | MongoDB with Mongoose ODM |
| Auth | JWT (jsonwebtoken), bcryptjs |
| Real-time | Socket.IO |
| File Upload | Multer |
| QR Codes | qrcode (server), qrcode.react (client) |
| Email | Nodemailer |
| Notifications | Discord Webhooks |

---

## Project Structure

```
backend/
├── config/db.js          # MongoDB connection
├── middleware/
│   ├── auth.js           # JWT auth + role-based authorization
│   └── upload.js         # Multer file upload config
├── models/               # Mongoose schemas (User, Event, Registration, etc.)
├── routes/               # Express route handlers
├── utils/                # Email & Discord helpers
├── server.js             # Express + Socket.IO entry point
├── seed.js               # Admin user seeder
└── package.json

frontend/
├── src/
│   ├── api/axios.js      # Axios instance with interceptors
│   ├── context/          # React auth context
│   ├── components/       # Shared components (Navbar, EventCard, etc.)
│   ├── pages/
│   │   ├── Login.jsx, Register.jsx, Onboarding.jsx
│   │   ├── participant/  # 7 participant pages
│   │   ├── organizer/    # 4 organizer pages
│   │   └── admin/        # Admin dashboard
│   ├── App.jsx           # Main router
│   └── main.jsx          # Entry point
└── package.json
```

---

## Setup & Installation

### Prerequisites
- **Node.js** >= 18
- **MongoDB** (local or Atlas connection string)
- **npm** or **yarn**

### 1. Clone the repository
```bash
git clone <your-repo-url>
cd felicity
```

### 2. Backend Setup
```bash
cd backend
npm install
```

Create a `.env` file (see `.env.example`):
```env
PORT=5000
MONGODB_URI=mongodb://localhost:27017/felicity
JWT_SECRET=your-secret-key-here
ADMIN_EMAIL=admin@felicity.com
ADMIN_PASSWORD=Admin@123456
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your-email@gmail.com
EMAIL_PASS=your-app-password
```

Seed the admin user:
```bash
node seed.js
```

Start the backend:
```bash
npm run dev
```

### 3. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```

The frontend runs on `http://localhost:5173` and proxies API requests to `http://localhost:5000`.

---

## Default Credentials

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@felicity.com | Admin@123456 |

Organizers are created by the admin from the dashboard. Participants register themselves.

---

## API Endpoints

### Auth
- `POST /api/auth/register` — Register participant
- `POST /api/auth/login` — Login
- `GET /api/auth/me` — Get current user
- `PUT /api/auth/change-password` — Change password

### Events
- `GET /api/events` — Browse events (search, filter, paginate)
- `GET /api/events/trending` — Top trending events
- `GET /api/events/:id` — Event detail
- `POST /api/events` — Create event (organizer)
- `PUT /api/events/:id` — Update event (organizer)
- `POST /api/events/:id/register` — Register for event
- `POST /api/events/:id/scan` — Scan QR for attendance
- `GET /api/events/:id/analytics` — Event analytics

### Participants
- `GET /api/participants/dashboard` — Dashboard data
- `GET /api/participants/registrations` — My registrations
- `PUT /api/participants/profile` — Update profile
- `PUT /api/participants/follow/:organizerId` — Follow/unfollow

### Organizers
- `GET /api/organizers` — List all organizers
- `GET /api/organizers/:id` — Organizer detail
- `GET /api/organizers/me/export/:eventId` — Export CSV

### Admin
- `GET /api/admin/dashboard` — Admin stats
- `POST /api/admin/organizers` — Create organizer
- `PUT /api/admin/organizers/:id/toggle` — Toggle active status
- `GET /api/admin/password-resets` — View reset requests

### Feedback & Chat
- `POST /api/feedback/:eventId` — Submit anonymous feedback
- `GET /api/chat/:eventId` — Get chat messages

---

## License

MIT
