import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import API from '../../api/axios';
import EventCard from '../../components/EventCard';
import LoadingSpinner from '../../components/LoadingSpinner';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';
import { HiArrowLeft, HiHeart, HiOutlineHeart, HiMail } from 'react-icons/hi';

const OrganizerDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, updateUser } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      try {
        const res = await API.get(`/organizers/${id}`);
        setData(res.data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetch();
  }, [id]);

  const isFollowing = user?.followedOrganizers?.some(o => (o._id || o) === id);

  const handleFollow = async () => {
    try {
      const res = await API.put(`/participants/follow/${id}`);
      updateUser(res.data);
      toast.success(isFollowing ? 'Unfollowed' : 'Followed!');
    } catch (err) {
      toast.error('Failed to update');
    }
  };

  if (loading) return <LoadingSpinner size="lg" className="min-h-[60vh]" />;
  if (!data) return <div className="page-container">Organizer not found</div>;

  const { organizer, upcomingEvents, pastEvents } = data;

  return (
    <div className="page-container animate-fadeIn">
      <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-gray-500 hover:text-gray-700 mb-6">
        <HiArrowLeft className="w-5 h-5" /> Back
      </button>

      {/* Profile Header */}
      <div className="card p-8 mb-8">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-4">
            <div className="w-20 h-20 bg-gradient-to-br from-primary-500 to-accent-500 rounded-2xl flex items-center justify-center">
              <span className="text-white font-bold text-3xl">{organizer.organizerName?.[0]}</span>
            </div>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">{organizer.organizerName}</h1>
              <p className="text-primary-600 capitalize font-medium">{organizer.category}</p>
              {organizer.contactEmail && (
                <p className="flex items-center gap-1 text-sm text-gray-500 mt-1">
                  <HiMail className="w-4 h-4" /> {organizer.contactEmail}
                </p>
              )}
            </div>
          </div>
          {user?.role === 'participant' && (
            <button
              onClick={handleFollow}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-all ${
                isFollowing
                  ? 'bg-red-50 text-red-600 hover:bg-red-100'
                  : 'btn-primary'
              }`}
            >
              {isFollowing ? <HiHeart className="w-5 h-5" /> : <HiOutlineHeart className="w-5 h-5" />}
              {isFollowing ? 'Following' : 'Follow'}
            </button>
          )}
        </div>
        {organizer.description && (
          <p className="text-gray-600 mt-4">{organizer.description}</p>
        )}
      </div>

      {/* Upcoming Events */}
      {upcomingEvents.length > 0 && (
        <div className="mb-8">
          <h2 className="section-title">Upcoming Events</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {upcomingEvents.map(event => (
              <EventCard key={event._id} event={event} />
            ))}
          </div>
        </div>
      )}

      {/* Past Events */}
      {pastEvents.length > 0 && (
        <div>
          <h2 className="section-title">Past Events</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {pastEvents.map(event => (
              <EventCard key={event._id} event={event} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default OrganizerDetail;
