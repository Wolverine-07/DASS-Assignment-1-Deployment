import { Link } from 'react-router-dom';
import { HiCalendar, HiLocationMarker, HiCurrencyRupee, HiUserGroup, HiHeart } from 'react-icons/hi';
import { format } from 'date-fns';
import { useAuth } from '../context/AuthContext';

const EventCard = ({ event, linkPrefix = '/participant/events' }) => {
  const { user } = useAuth();
  const isFollowedOrg = user?.followedOrganizers?.some(
    o => (o._id || o) === event.organizer?._id
  );
  const getStatusBadge = (status) => {
    const styles = {
      draft: 'bg-gray-100 text-gray-700',
      published: 'bg-green-100 text-green-700',
      ongoing: 'bg-blue-100 text-blue-700',
      completed: 'bg-purple-100 text-purple-700',
      cancelled: 'bg-red-100 text-red-700'
    };
    return styles[status] || 'bg-gray-100 text-gray-700';
  };

  const getTypeBadge = (type) => {
    return type === 'merchandise'
      ? 'bg-amber-100 text-amber-700'
      : 'bg-primary-100 text-primary-700';
  };

  return (
    <Link to={`${linkPrefix}/${event._id}`} className="card overflow-hidden group">
      {/* Image */}
      <div className="h-48 bg-gradient-to-br from-primary-500 to-accent-500 relative overflow-hidden">
        {event.image ? (
          <img src={event.image} alt={event.name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <HiCalendar className="w-16 h-16 text-white/30" />
          </div>
        )}
        <div className="absolute top-3 left-3 flex gap-2">
          <span className={`badge ${getTypeBadge(event.type)} capitalize`}>
            {event.type}
          </span>
          <span className={`badge ${getStatusBadge(event.status)} capitalize`}>
            {event.status}
          </span>
        </div>
      </div>

      {/* Content */}
      <div className="p-5">
        <h3 className="font-semibold text-lg text-gray-900 mb-2 group-hover:text-primary-600 transition-colors line-clamp-1">
          {event.name}
        </h3>

        <p className="text-sm text-gray-500 mb-3 line-clamp-2">
          {event.description}
        </p>

        <div className="space-y-2">
          <div className="flex items-center text-sm text-gray-600">
            <HiCalendar className="w-4 h-4 mr-2 text-primary-500" />
            {format(new Date(event.startDate), 'MMM dd, yyyy')}
          </div>

          {event.venue && (
            <div className="flex items-center text-sm text-gray-600">
              <HiLocationMarker className="w-4 h-4 mr-2 text-primary-500" />
              {event.venue}
            </div>
          )}

          <div className="flex items-center justify-between pt-2 border-t border-gray-100">
            <div className="flex items-center text-sm">
              <HiCurrencyRupee className="w-4 h-4 text-green-500" />
              <span className="font-medium">{event.fee > 0 ? `₹${event.fee}` : 'Free'}</span>
            </div>

            <div className="flex items-center text-sm text-gray-500">
              <HiUserGroup className="w-4 h-4 mr-1" />
              {event.registrationCount || 0}
              {event.registrationLimit > 0 && `/${event.registrationLimit}`}
            </div>
          </div>
        </div>

        {event.organizer && (
          <div className="mt-3 pt-3 border-t border-gray-100 flex items-center justify-between">
            <p className="text-xs text-gray-500">
              by <span className="font-medium text-primary-600">{event.organizer.organizerName}</span>
            </p>
            {isFollowedOrg && (
              <span className="flex items-center gap-1 text-xs text-red-500 font-medium">
                <HiHeart className="w-3 h-3" /> Following
              </span>
            )}
          </div>
        )}

        {event.tags && event.tags.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-2">
            {event.tags.slice(0, 3).map((tag, i) => (
              <span key={i} className="text-xs px-2 py-0.5 bg-gray-100 text-gray-600 rounded-full">
                {tag}
              </span>
            ))}
          </div>
        )}
      </div>
    </Link>
  );
};

export default EventCard;
