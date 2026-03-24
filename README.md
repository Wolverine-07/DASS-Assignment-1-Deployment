# Felicity — Event Management System

DASS Assignment 1 — Full-stack MERN web application for managing Felicity fest events with role-based access for **Participants**, **Organizers**, and **Admins**.

---

## Table of Contents

1. [Libraries & Frameworks Used](#libraries--frameworks-used)
2. [Advanced Features (Part 2)](#advanced-features-implemented-part-2--30-marks)
3. [Core Features (Part 1)](#core-features-part-1)
4. [Setup & Installation](#setup--installation)
5. [Default Credentials](#default-credentials)
6. [Project Structure](#project-structure)
7. [API Endpoints](#api-endpoints)

---

## Libraries & Frameworks Used

### Backend

| Library | Version | Justification |
|---------|---------|---------------|
| **express** | ^4.18.2 | Industry-standard Node.js web framework for building REST APIs. Chosen for its lightweight, extensible middleware architecture and massive ecosystem. |
| **mongoose** | ^8.0.3 | MongoDB ODM providing schema-based data modeling. Enables type validation, middleware hooks, and population (joins), which simplifies complex queries for events, registrations, and users. |
| **jsonwebtoken** | ^9.0.2 | Implements JWT-based stateless authentication as required by the spec. Tokens persist across browser restarts and enable role-based access control for Participant/Organizer/Admin roles. |
| **bcryptjs** | ^2.4.3 | Password hashing library (spec mandates bcrypt hashing with no plaintext storage). Pure JS implementation with no native compilation needed, easing deployment. |
| **socket.io** | ^4.7.2 | Real-time bidirectional event-based communication for the Discussion Forum (Tier B feature). Handles WebSocket connections with automatic fallback to long-polling. |
| **nodemailer** | ^6.9.7 | Email delivery for registration confirmations, payment approval notifications, and ticket dispatch. Supports SMTP with TLS for Gmail and other providers. |
| **qrcode** | ^1.5.3 | Server-side QR code generation as data URLs, embedded into registration records. Used to generate unique per-ticket QR codes for the attendance scanning workflow (Tier A feature). |
| **multer** | ^1.4.5-lts.1 | Multipart form-data file upload middleware. Handles payment proof image uploads for the Merchandise Payment Approval Workflow and event image uploads. |
| **uuid** | ^9.0.0 | Generates unique Ticket IDs (e.g., `TKT-A1B2C3D4`) for each registration. RFC4122 v4 UUIDs ensure collision-free identifiers without database coordination. |
| **cors** | ^2.8.5 | Cross-Origin Resource Sharing middleware. Required because the frontend (Vercel) and backend (Render) are on different domains in production. |
| **dotenv** | ^16.3.1 | Loads environment variables from `.env` files. Keeps secrets (JWT_SECRET, DB URI, SMTP credentials) out of source code per security best practices. |
| **express-rate-limit** | ^7.1.4 | Protects against brute-force and abuse by limiting request rates. Auth endpoints have a stricter limit (20 req/15min in production) than general API routes (200 req/15min). |
| **csv-writer** | ^1.6.0 | Generates CSV exports of registrations/attendance data for organizers. Provides a clean API for writing structured data to CSV format for the export feature. |
| **axios** | ^1.6.2 | HTTP client used server-side for posting event announcements to Discord webhooks (Organizer Discord integration feature). |
| **nodemon** | ^3.0.2 | (Dev) Auto-restarts server on file changes during development, improving iteration speed. |

### Frontend

| Library | Version | Justification |
|---------|---------|---------------|
| **react** | ^18.2.0 | Core UI library (spec-mandated React frontend). React 18 with concurrent features for responsive UI under heavy component trees. |
| **react-dom** | ^18.2.0 | React DOM renderer, required companion to React for web applications. |
| **vite** | ^5.0.8 | Build tool and dev server. Chosen over Create React App for significantly faster HMR (Hot Module Replacement), native ES module support, and smaller production bundles. |
| **react-router-dom** | ^6.21.1 | Client-side routing with role-based protected routes. Implements the spec-required navigation structure (Dashboard, Browse Events, Profile, etc.) with guard components per user role. |
| **tailwindcss** | ^3.4.0 | Utility-first CSS framework for rapid, consistent styling. Enables responsive design across all device sizes without writing custom CSS for every component. |
| **axios** | ^1.6.2 | HTTP client with request/response interceptors. Auto-attaches JWT tokens to all API requests and handles 401 responses (token expiry) with automatic logout. |
| **socket.io-client** | ^4.7.2 | Client-side Socket.IO for the real-time Discussion Forum. Manages reconnection, authentication handshake, and event room subscriptions. |
| **qrcode.react** | ^3.1.0 | React component for rendering QR codes on ticket pages. Generates SVG-based QR codes client-side containing ticket ID, event ID, and participant ID for scanner consumption. |
| **jsqr** | ^1.4.0 | Pure JavaScript QR code decoder for the organizer QR scanner. Used for both camera-based scanning (frame-by-frame video analysis) and file upload scanning. Chosen over `html5-qrcode` for better reliability with our QR format. |
| **react-hot-toast** | ^2.4.1 | Lightweight toast notification library. Provides non-blocking user feedback for actions (registration success, payment approval, validation errors) with customizable styling. |
| **react-icons** | ^4.12.0 | Comprehensive icon library (HeroIcons, etc.) used throughout the UI for navigation, action buttons, and status indicators. Tree-shakeable — only imported icons are bundled. |
| **date-fns** | ^3.0.6 | Lightweight date formatting/manipulation library. Used for displaying event dates, deadlines, and timestamps in human-readable formats (e.g., "Mar 25, 2026 4:00 PM"). |
| **html5-qrcode** | ^2.3.8 | Retained as a fallback dependency (primary scanning now uses jsQR for better compatibility). |
| **autoprefixer** | ^10.4.16 | (Dev) PostCSS plugin that adds vendor prefixes for cross-browser CSS compatibility. |
| **postcss** | ^8.4.32 | (Dev) CSS transformation tool, required by Tailwind CSS for utility class generation. |
| **@vitejs/plugin-react** | ^4.2.1 | (Dev) Vite plugin enabling React Fast Refresh for instant component updates during development. |

---

## Advanced Features Implemented (Part 2 — 30 Marks)

### Tier A: Core Advanced Features [2 chosen — 16 Marks]

#### 1. Merchandise Payment Approval Workflow [8 Marks]

**Justification for choice:** This feature addresses a real-world pain point — payment verification for fest merchandise. It demonstrates complex state machine logic (pending → approved/rejected), file handling, and multi-role coordination.

**Design choices & implementation:**
- **Payment proof upload:** Participants upload a payment screenshot (handled by Multer) during merchandise registration. The file is stored on the server and linked to the registration record.
- **Status state machine:** Registration status follows `pending → approved | rejected`. During the `pending` state, no QR code is generated and no ticket is shown to the participant — they see a "Payment Pending Approval" banner instead.
- **Organizer approval UI:** The Participants tab on the organizer Event Detail page shows pending orders with payment proof thumbnails and Approve/Reject action buttons.
- **On approval:** QR code is generated server-side using the `qrcode` library, stock is decremented atomically, the registration status flips to `confirmed`, and a confirmation email with ticket details is sent via Nodemailer.
- **On rejection:** Status is set to `rejected`, stock is not decremented, and a rejection notification email is sent.
- **Technical decision:** Stock is only decremented upon approval (not on order placement) to prevent stock lockout from abandoned/rejected orders.

#### 2. QR Scanner & Attendance Tracking [8 Marks]

**Justification for choice:** This feature completes the event lifecycle — from registration to on-site check-in. It demonstrates real-time device integration (camera API) and data export capabilities.

**Design choices & implementation:**
- **Three scan modes:** Manual ticket ID entry, device camera scanning, and image file upload — giving organizers maximum flexibility.
- **Camera scanning:** Uses `navigator.mediaDevices.getUserMedia` API to access the device camera, renders frames to a hidden `<canvas>`, and analyzes each frame with `jsQR` in a `requestAnimationFrame` loop for continuous scanning.
- **File upload scanning:** Loads uploaded images via `FileReader` + `Image` element, draws to canvas, and decodes with `jsQR`. Small images are automatically upscaled to 600px minimum dimension for reliable detection.
- **Duplicate scan prevention:** Backend checks the `attended` flag before marking attendance. Already-scanned tickets return a clear "Already checked in" error.
- **Payment status check:** Scanner rejects tickets with pending payment status (prevents check-in before payment approval).
- **Attendance timestamp:** Each scan records an `attendedAt` timestamp for audit purposes.
- **Audit logging:** All attendance actions (scan, manual override) are logged with timestamp, action type, scan mode, and performer ID for accountability.
- **Manual override:** Organizers can manually mark/unmark attendance from the participant table, with all actions logged.
- **Live attendance dashboard:** The Analytics tab shows scanned vs. not-yet-scanned count and attendance rate percentage.
- **CSV export:** Registration data including attendance status can be exported as CSV from the Participants tab using `csv-writer`.
- **Technical decision:** Chose `jsQR` over `html5-qrcode` (ZXing-based) because `jsQR` reliably decodes the specific QR format generated by the `qrcode` npm package used server-side.

---

### Tier B: Real-time & Communication Features [2 chosen — 12 Marks]

#### 1. Real-Time Discussion Forum [6 Marks]

**Justification for choice:** Provides an in-app communication channel that replaces the chaotic WhatsApp group model described in the problem statement.

**Design choices & implementation:**
- **Socket.IO rooms:** Each event has a dedicated chat room (`event-{id}`). Only registered participants and the event organizer can join.
- **Authorization:** Socket handshake verifies the JWT token. Room join requests verify registration status server-side before allowing access.
- **Message features:** Real-time delivery, pin/unpin messages (organizer), delete messages (organizer moderation), emoji reactions from all users.
- **Announcements:** Organizers can post messages as announcements for visual distinction.
- **Message threading:** Parent message references enable threaded replies.
- **Connection status:** Real-time connection indicator shows whether the user is connected to the chat server.
- **Technical decision:** Used Socket.IO over raw WebSockets for automatic reconnection, room abstraction, and built-in acknowledgments.

#### 2. Organizer Password Reset Workflow [6 Marks]

**Justification for choice:** Since organizer accounts are admin-provisioned (no self-registration), a dedicated password reset workflow with admin approval is essential for operational security.

**Design choices & implementation:**
- **Request flow:** Organizer submits a reset request with a reason from the login page. Admin sees all requests on their dashboard with status badges (Pending/Approved/Rejected).
- **Admin actions:** Approve (auto-generates a new secure password) or Reject (with optional comment). The admin receives the generated password to share with the organizer securely.
- **Force reset:** Admin can also force-reset any organizer's password directly from the organizer management table.
- **Status tracking:** Requests track creation date, review date, admin comments, and status history.
- **Technical decision:** Password generation uses `crypto.randomBytes` for cryptographic security. New passwords are hashed with bcrypt before storage.

---

### Tier C: Integration & Enhancement Features [1 chosen — 2 Marks]

#### 1. Anonymous Feedback System [2 Marks]

**Justification for choice:** Post-event feedback is critical for organizer improvement. Anonymity encourages honest responses.

**Design choices & implementation:**
- **Eligibility:** Only participants who attended an event (attendance marked) can submit feedback — prevents spam from non-attendees.
- **Feedback format:** Star rating (1–5) + text comment. One submission per participant per event (upsert pattern).
- **Organizer view:** Aggregated average rating, total review count, and individual feedback list with star filter on the Event Detail page's Feedback tab.
- **Anonymity guarantee:** Feedback documents do not store or expose the participant's identity to the organizer — only rating, comment, and timestamp are visible.

---

## Core Features (Part 1)

### Authentication & Security
- **JWT-based authentication** with role-based access control (Participant, Organizer, Admin)
- **bcrypt password hashing** — no plaintext storage
- **IIIT email domain validation** for IIIT participants
- **Session persistence** across browser restarts; explicit logout clears tokens
- **Rate limiting** on auth endpoints to prevent brute-force attacks

### User Onboarding
- Post-signup preference selection: interests + clubs to follow (skippable)
- Preferences influence event ordering on the Browse Events page

### Event System
- **Two event types:** Normal (individual registration) and Merchandise (purchase-based with payment workflow)
- **Dynamic form builder:** Organizers create custom registration forms with text, dropdown, checkbox, radio, file upload, etc. Fields can be marked required/flexible and reordered. Forms lock after the first registration.
- **Event lifecycle:** Draft → Published → Ongoing → Completed (with editing rules per status)

### Participant Features
- **Dashboard:** Upcoming events, participation history (Normal/Merchandise/Completed/Cancelled tabs), quick stats
- **Browse Events:** Search (partial + fuzzy matching), trending (top events), filters (type, eligibility, date range, followed clubs)
- **Event Details:** Full info, registration/purchase button with validation, deadline/stock blocking
- **Tickets & QR:** Unique ticket ID + QR code per registration, accessible in participation history
- **Email notifications:** Registration confirmation, payment approval/rejection
- **Profile management:** Editable name, contact, college, interests, followed clubs; non-editable email + participant type
- **Clubs/Organizers page:** List all organizers with follow/unfollow actions

### Organizer Features
- **Dashboard:** Event cards carousel (Name, Type, Status), event analytics
- **Event Detail:** Overview, analytics (registrations, attendance, revenue), participant list with search/filter, CSV export
- **Event Creation:** Draft → define fields → publish flow with date validation
- **Profile:** Editable name, category, description, contact; Discord webhook integration for auto-posting new events

### Admin Features
- **Dashboard:** Stats (total organizers, events, registrations, pending resets), recent organizers, pending reset requests
- **Club/Organizer Management:** Create (auto-generates email + password), disable/enable, archive/restore, permanent delete (cascades to events, registrations, feedback, chat)
- **Password Reset Requests:** View, approve (auto-generates password), reject with comments

### Deployment
- **Frontend:** Vercel (static hosting with SPA routing)
- **Backend:** Render (managed Node.js hosting)
- **Database:** MongoDB Atlas (cloud-hosted)

---

## Setup & Installation

### Prerequisites
- **Node.js** >= 18
- **MongoDB** (local instance or MongoDB Atlas connection string)
- **npm**

### 1. Clone the repository
```bash
git clone <your-repo-url>
cd DASS-Assignment-1-Deployment
```

### 2. Backend Setup
```bash
cd backend
npm install
```

Create a `.env` file in `backend/`:
```env
PORT=5000
MONGODB_URI=mongodb://localhost:27017/felicity
JWT_SECRET=your-secret-key-here
ADMIN_EMAIL=admin@iiit.ac.in
ADMIN_PASSWORD=Admin@123456
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your-email@gmail.com
EMAIL_PASS=your-app-password
FRONTEND_URL=http://localhost:5173
```

Seed the admin user:
```bash
node seed.js
```

Start the backend:
```bash
npm run dev
```

The backend runs on `http://localhost:5000`.

### 3. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```

The frontend runs on `http://localhost:5173` and proxies API requests to `http://localhost:5000` via Vite dev server.

---

## Default Credentials

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@iiit.ac.in | Admin@123456 |

Organizers are created by the admin from the dashboard. Participants register themselves.

---

## Project Structure

```
backend/
├── config/db.js          # MongoDB connection
├── middleware/
│   ├── auth.js           # JWT auth + role-based authorization
│   └── upload.js         # Multer file upload config
├── models/               # Mongoose schemas (User, Event, Registration, Feedback, Message, PasswordResetRequest)
├── routes/               # Express route handlers (auth, events, participants, organizers, admin, feedback, chat, passwordReset)
├── utils/                # Email & Discord webhook helpers
├── server.js             # Express + Socket.IO entry point
├── seed.js               # Admin user seeder
└── package.json

frontend/
├── src/
│   ├── api/axios.js      # Axios instance with JWT interceptors
│   ├── context/          # React auth context (AuthContext)
│   ├── components/       # Shared components (Navbar, EventCard, DiscussionForum, FeedbackSection, etc.)
│   ├── pages/
│   │   ├── Login.jsx, Register.jsx, Onboarding.jsx
│   │   ├── participant/  # Dashboard, EventDetails, EventsPage, TicketView, Profile, Clubs, OrganizerDetail
│   │   ├── organizer/    # Dashboard, CreateEvent, EventDetail, Profile
│   │   └── admin/        # Dashboard (organizer management, password resets)
│   ├── App.jsx           # Main router with role-based protected routes
│   └── main.jsx          # Entry point
├── tailwind.config.js
└── package.json
```

---

## API Endpoints

### Auth
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Register participant |
| POST | `/api/auth/login` | Login (all roles) |
| GET | `/api/auth/me` | Get current user |
| PUT | `/api/auth/change-password` | Change password |

### Events
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/events` | Browse events (search, filter, paginate) |
| GET | `/api/events/trending` | Top trending events |
| GET | `/api/events/:id` | Event detail |
| POST | `/api/events` | Create event (organizer) |
| PUT | `/api/events/:id` | Update event (organizer) |
| DELETE | `/api/events/:id` | Delete event (organizer) |
| POST | `/api/events/:id/register` | Register for event |
| PUT | `/api/events/:id/registrations/:regId/approve` | Approve payment (organizer) |
| PUT | `/api/events/:id/registrations/:regId/reject` | Reject payment (organizer) |
| POST | `/api/events/:id/scan` | Scan QR for attendance |
| POST | `/api/events/:id/attendance/manual` | Manual attendance override |
| GET | `/api/events/:id/attendance/logs` | Attendance audit logs |
| GET | `/api/events/:id/analytics` | Event analytics |

### Participants
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/participants/dashboard` | Dashboard data |
| GET | `/api/participants/registrations` | My registrations |
| GET | `/api/participants/ticket/:ticketId` | Get ticket details |
| PUT | `/api/participants/profile` | Update profile |
| PUT | `/api/participants/onboarding` | Set preferences |
| PUT | `/api/participants/follow/:organizerId` | Follow/unfollow |
| POST | `/api/participants/cancel/:registrationId` | Cancel registration |

### Organizers
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/organizers` | List all organizers |
| GET | `/api/organizers/:id` | Organizer detail |
| PUT | `/api/organizers/profile` | Update organizer profile |
| GET | `/api/organizers/me/export/:eventId` | Export CSV |

### Admin
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/admin/dashboard` | Admin stats |
| GET | `/api/admin/organizers` | List organizers |
| POST | `/api/admin/organizers` | Create organizer |
| PUT | `/api/admin/organizers/:id/status` | Enable/disable/archive |
| DELETE | `/api/admin/organizers/:id` | Delete organizer |
| POST | `/api/admin/organizers/:id/reset-password` | Force reset password |
| GET | `/api/admin/password-resets` | View reset requests |
| PUT | `/api/admin/password-resets/:id/approve` | Approve reset |
| PUT | `/api/admin/password-resets/:id/reject` | Reject reset |

### Feedback & Chat
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/feedback/:eventId` | Submit anonymous feedback |
| GET | `/api/feedback/:eventId` | Get event feedback |
| GET | `/api/chat/:eventId` | Get chat messages |
| POST | `/api/chat/:eventId` | Send chat message |

### Password Reset
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/password-reset/request` | Submit reset request (organizer) |
