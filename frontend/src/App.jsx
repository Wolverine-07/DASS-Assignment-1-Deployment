import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Navbar from './components/Navbar';
import LoadingSpinner from './components/LoadingSpinner';

// Auth pages
import Login from './pages/Login';
import Register from './pages/Register';
import Onboarding from './pages/Onboarding';

// Participant pages
import ParticipantDashboard from './pages/participant/Dashboard';
import BrowseEvents from './pages/participant/BrowseEvents';
import EventDetails from './pages/participant/EventDetails';
import TicketView from './pages/participant/TicketView';
import ClubsListing from './pages/participant/ClubsListing';
import OrganizerDetail from './pages/participant/OrganizerDetail';
import ParticipantProfile from './pages/participant/Profile';

// Organizer pages
import OrganizerDashboard from './pages/organizer/Dashboard';
import CreateEvent from './pages/organizer/CreateEvent';
import OrganizerEventDetail from './pages/organizer/EventDetail';
import OrganizerProfile from './pages/organizer/Profile';

// Admin pages
import AdminDashboard from './pages/admin/Dashboard';

const App = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return <LoadingSpinner size="lg" className="min-h-screen" />;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {user && <Navbar />}
      <Routes>
        {/* Public */}
        <Route path="/login" element={!user ? <Login /> : <Navigate to={getHomeRoute(user)} />} />
        <Route path="/register" element={!user ? <Register /> : <Navigate to={getHomeRoute(user)} />} />

        {/* Onboarding */}
        <Route path="/onboarding" element={
          <ProtectedRoute roles={['participant']}>
            <Onboarding />
          </ProtectedRoute>
        } />

        {/* Participant Routes */}
        <Route path="/participant" element={
          <ProtectedRoute roles={['participant']}>
            <ParticipantDashboard />
          </ProtectedRoute>
        } />
        <Route path="/participant/events" element={
          <ProtectedRoute roles={['participant']}>
            <BrowseEvents />
          </ProtectedRoute>
        } />
        <Route path="/participant/events/:id" element={
          <ProtectedRoute roles={['participant']}>
            <EventDetails />
          </ProtectedRoute>
        } />
        <Route path="/participant/ticket/:ticketId" element={
          <ProtectedRoute roles={['participant']}>
            <TicketView />
          </ProtectedRoute>
        } />
        <Route path="/participant/clubs" element={
          <ProtectedRoute roles={['participant']}>
            <ClubsListing />
          </ProtectedRoute>
        } />
        <Route path="/participant/clubs/:id" element={
          <ProtectedRoute roles={['participant']}>
            <OrganizerDetail />
          </ProtectedRoute>
        } />
        <Route path="/participant/profile" element={
          <ProtectedRoute roles={['participant']}>
            <ParticipantProfile />
          </ProtectedRoute>
        } />

        {/* Organizer Routes */}
        <Route path="/organizer" element={
          <ProtectedRoute roles={['organizer']}>
            <OrganizerDashboard />
          </ProtectedRoute>
        } />
        <Route path="/organizer/ongoing" element={
          <ProtectedRoute roles={['organizer']}>
            <OrganizerDashboard />
          </ProtectedRoute>
        } />
        <Route path="/organizer/create-event" element={
          <ProtectedRoute roles={['organizer']}>
            <CreateEvent />
          </ProtectedRoute>
        } />
        <Route path="/organizer/events/:id" element={
          <ProtectedRoute roles={['organizer']}>
            <OrganizerEventDetail />
          </ProtectedRoute>
        } />
        <Route path="/organizer/profile" element={
          <ProtectedRoute roles={['organizer']}>
            <OrganizerProfile />
          </ProtectedRoute>
        } />

        {/* Admin Routes */}
        <Route path="/admin" element={
          <ProtectedRoute roles={['admin']}>
            <AdminDashboard />
          </ProtectedRoute>
        } />
        <Route path="/admin/organizers" element={
          <ProtectedRoute roles={['admin']}>
            <AdminDashboard />
          </ProtectedRoute>
        } />
        <Route path="/admin/password-resets" element={
          <ProtectedRoute roles={['admin']}>
            <AdminDashboard />
          </ProtectedRoute>
        } />

        {/* Fallback */}
        <Route path="*" element={<Navigate to={user ? getHomeRoute(user) : '/login'} />} />
      </Routes>
    </div>
  );
};

const getHomeRoute = (user) => {
  if (!user) return '/login';
  switch (user.role) {
    case 'participant': return user.onboardingComplete ? '/participant' : '/onboarding';
    case 'organizer': return '/organizer';
    case 'admin': return '/admin';
    default: return '/login';
  }
};

export default App;
