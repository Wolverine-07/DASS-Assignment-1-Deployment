import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { Link } from 'react-router-dom';
import API from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import EventCard from '../../components/EventCard';
import LoadingSpinner from '../../components/LoadingSpinner';
import EmptyState from '../../components/EmptyState';
import {
  HiCalendar, HiUserGroup, HiCurrencyRupee, HiChartBar,
  HiPlusCircle, HiEye, HiCheckCircle
} from 'react-icons/hi';

const OrganizerDashboard = () => {
  const { user } = useAuth();
  const location = useLocation();
  const [events, setEvents] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');

  useEffect(() => {
    setStatusFilter(location.pathname === '/organizer/ongoing' ? 'ongoing' : '');
  }, [location.pathname]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [eventsRes, analyticsRes] = await Promise.all([
          API.get('/organizers/me/events'),
          API.get('/organizers/me/analytics')
        ]);
        setEvents(eventsRes.data);
        setAnalytics(analyticsRes.data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const filteredEvents = statusFilter
    ? events.filter(e => e.status === statusFilter)
    : events;

  if (loading) return <LoadingSpinner size="lg" className="min-h-[60vh]" />;

  return (
    <div className="page-container animate-fadeIn">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">
            <span className="gradient-text">{user?.organizerName}</span> Dashboard
          </h1>
          <p className="text-gray-500 mt-1">Manage your events and track performance</p>
        </div>
        <Link to="/organizer/create-event" className="btn-primary flex items-center gap-2">
          <HiPlusCircle className="w-5 h-5" /> Create Event
        </Link>
      </div>

      {/* Analytics Cards */}
      {analytics && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
          {[
            { label: 'Total Events', value: analytics.totalEvents, icon: HiCalendar, color: 'from-blue-500 to-blue-600' },
            { label: 'Published', value: analytics.publishedEvents, icon: HiEye, color: 'from-green-500 to-green-600' },
            { label: 'Registrations', value: analytics.totalRegistrations, icon: HiUserGroup, color: 'from-primary-500 to-primary-600' },
            { label: 'Attended', value: analytics.totalAttended, icon: HiCheckCircle, color: 'from-purple-500 to-purple-600' },
            { label: 'Revenue', value: `₹${analytics.totalRevenue}`, icon: HiCurrencyRupee, color: 'from-amber-500 to-amber-600' },
          ].map((stat, i) => (
            <div key={i} className="card p-4">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-lg bg-gradient-to-br ${stat.color} flex items-center justify-center`}>
                  <stat.icon className="w-5 h-5 text-white" />
                </div>
                <div>
                  <p className="text-xl font-bold text-gray-900">{stat.value}</p>
                  <p className="text-xs text-gray-500">{stat.label}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Events Filter */}
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-bold text-gray-900">My Events</h2>
        <div className="flex gap-2">
          {['', 'draft', 'published', 'ongoing', 'completed'].map(status => (
            <button
              key={status}
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium capitalize transition-all
                ${statusFilter === status ? 'bg-primary-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
            >
              {status || 'All'}
            </button>
          ))}
        </div>
      </div>

      {/* Events Grid */}
      {filteredEvents.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredEvents.map(event => (
            <EventCard key={event._id} event={event} linkPrefix="/organizer/events" />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={HiCalendar}
          title="No events yet"
          description="Create your first event to get started!"
          action={
            <Link to="/organizer/create-event" className="btn-primary inline-flex items-center gap-2">
              <HiPlusCircle className="w-5 h-5" /> Create Event
            </Link>
          }
        />
      )}
    </div>
  );
};

export default OrganizerDashboard;
