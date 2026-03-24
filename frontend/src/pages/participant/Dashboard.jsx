import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import API from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import EventCard from '../../components/EventCard';
import LoadingSpinner from '../../components/LoadingSpinner';
import EmptyState from '../../components/EmptyState';
import { HiCalendar, HiTicket, HiCheckCircle, HiClipboardList } from 'react-icons/hi';
import { format } from 'date-fns';

const ParticipantDashboard = () => {
  const { user } = useAuth();
  const [dashboard, setDashboard] = useState({ upcoming: [], past: [], totalRegistrations: 0 });
  const [history, setHistory] = useState([]);
  const [trending, setTrending] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeHistoryTab, setActiveHistoryTab] = useState('normal');

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [dashRes, regsRes, trendRes] = await Promise.all([
          API.get('/participants/dashboard'),
          API.get('/participants/registrations'),
          API.get('/events/trending')
        ]);

        setDashboard(dashRes.data);
        setHistory(regsRes.data || []);
        setTrending(trendRes.data || []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const getStatusBadgeClass = (status) => {
    if (status === 'confirmed') return 'badge-success';
    if (status === 'pending') return 'badge-warning';
    if (status === 'attended') return 'bg-blue-100 text-blue-700';
    if (status === 'rejected') return 'bg-red-100 text-red-700';
    return 'badge-danger';
  };

  const getHistoryBuckets = () => {
    const now = new Date();
    const nonCancelled = history.filter(r => !['cancelled', 'rejected'].includes(r.status));

    return {
      normal: history.filter(r => r.type === 'normal'),
      merchandise: history.filter(r => r.type === 'merchandise'),
      completed: nonCancelled.filter(r => {
        const ended = r.event?.endDate ? new Date(r.event.endDate) < now : false;
        return r.attended || ended || r.status === 'attended';
      }),
      cancelledRejected: history.filter(r => ['cancelled', 'rejected'].includes(r.status))
    };
  };

  const historyBuckets = getHistoryBuckets();
  const historyTabs = [
    { key: 'normal', label: 'Normal' },
    { key: 'merchandise', label: 'Merchandise' },
    { key: 'completed', label: 'Completed' },
    { key: 'cancelledRejected', label: 'Cancelled / Rejected' }
  ];

  const activeHistory = historyBuckets[activeHistoryTab] || [];

  if (loading) return <LoadingSpinner size="lg" className="min-h-[60vh]" />;

  return (
    <div className="page-container animate-fadeIn">
      {/* Welcome Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">
          Welcome back, <span className="gradient-text">{user?.firstName}</span>!
        </h1>
        <p className="text-gray-500 mt-1">Here is what is happening with your events</p>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        {[
          { label: 'Upcoming Events', value: dashboard.upcoming.length, icon: HiCalendar, color: 'from-blue-500 to-blue-600' },
          {
            label: 'Total Registrations',
            value: dashboard.totalRegistrations || history.length,
            icon: HiTicket,
            color: 'from-primary-500 to-primary-600'
          },
          {
            label: 'Events Attended',
            value: history.filter(r => r.attended || r.status === 'attended').length,
            icon: HiCheckCircle,
            color: 'from-green-500 to-green-600'
          }
        ].map((stat, i) => (
          <div key={i} className="card p-5 flex items-center gap-4">
            <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${stat.color} flex items-center justify-center`}>
              <stat.icon className="w-6 h-6 text-white" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">{stat.value}</p>
              <p className="text-sm text-gray-500">{stat.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Upcoming Events */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <h2 className="section-title mb-0">Upcoming Events</h2>
          <Link to="/participant/events" className="text-primary-600 text-sm font-medium hover:text-primary-700">
            Browse more →
          </Link>
        </div>

        {dashboard.upcoming.length > 0 ? (
          <div className="space-y-3">
            {dashboard.upcoming.map(reg => (
              <div key={reg._id} className="card p-4 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-gradient-to-br from-primary-100 to-accent-100 rounded-xl flex items-center justify-center">
                    <HiCalendar className="w-6 h-6 text-primary-600" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-gray-900">{reg.event?.name || 'Event removed'}</h4>
                    <div className="flex items-center gap-3 text-sm text-gray-500">
                      <span>{reg.event?.organizer?.organizerName || 'Organizer unavailable'}</span>
                      <span>•</span>
                      <span>{reg.event?.startDate ? format(new Date(reg.event.startDate), 'MMM dd, yyyy') : 'Date unavailable'}</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`badge ${getStatusBadgeClass(reg.status)} capitalize`}>{reg.status}</span>
                  {reg.status === 'pending' ? (
                    <span className="text-gray-400 text-sm">Ref: {reg.ticketId}</span>
                  ) : (
                    <Link
                      to={`/participant/ticket/${reg.ticketId}`}
                      className="text-primary-600 text-sm font-medium hover:underline"
                    >
                      {reg.ticketId}
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={HiCalendar}
            title="No upcoming events"
            description="Browse events to find something interesting!"
            action={
              <Link to="/participant/events" className="btn-primary inline-block">
                Browse Events
              </Link>
            }
          />
        )}
      </div>

      {/* Participation History */}
      <div className="mb-8">
        <h2 className="section-title mb-4">Participation History</h2>

        <div className="flex flex-wrap gap-2 mb-4">
          {historyTabs.map(tab => (
            <button
              key={tab.key}
              onClick={() => setActiveHistoryTab(tab.key)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all
                ${activeHistoryTab === tab.key ? 'bg-primary-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
            >
              {tab.label} ({historyBuckets[tab.key]?.length || 0})
            </button>
          ))}
        </div>

        {activeHistory.length > 0 ? (
          <div className="space-y-3">
            {activeHistory.map(reg => (
              <div key={reg._id} className="card p-4 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-gray-100 rounded-xl flex items-center justify-center">
                    <HiClipboardList className="w-6 h-6 text-gray-600" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-gray-900">{reg.event?.name || 'Event removed'}</h4>
                    <div className="flex flex-wrap items-center gap-2 text-sm text-gray-500">
                      <span className="capitalize">{reg.type}</span>
                      <span>•</span>
                      <span>{reg.event?.organizer?.organizerName || 'Organizer unavailable'}</span>
                      {reg.team?.name && (
                        <>
                          <span>•</span>
                          <span>Team: {reg.team.name}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className={`badge ${getStatusBadgeClass(reg.status)} capitalize`}>
                    {reg.status}
                  </span>
                  {reg.status === 'pending' ? (
                    <span className="text-gray-400 text-sm">Ref: {reg.ticketId}</span>
                  ) : (
                    <Link
                      to={`/participant/ticket/${reg.ticketId}`}
                      className="text-primary-600 text-sm font-medium hover:underline"
                    >
                      {reg.ticketId}
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={HiClipboardList}
            title={`No ${historyTabs.find(t => t.key === activeHistoryTab)?.label.toLowerCase()} records`}
            description="Your event records will appear here"
          />
        )}
      </div>

      {/* Trending Events */}
      {trending.length > 0 && (
        <div>
          <h2 className="section-title">Trending Events</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {trending.slice(0, 3).map(event => (
              <EventCard key={event._id} event={event} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default ParticipantDashboard;
