import { useState, useEffect } from 'react';
import API from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import EventCard from '../../components/EventCard';
import LoadingSpinner from '../../components/LoadingSpinner';
import EmptyState from '../../components/EmptyState';
import { HiSearch, HiFilter, HiCalendar, HiFire, HiHeart } from 'react-icons/hi';

const BrowseEvents = () => {
  const { user } = useAuth();
  const [events, setEvents] = useState([]);
  const [trending, setTrending] = useState([]);
  const [recommended, setRecommended] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({
    type: '',
    eligibility: '',
    dateFrom: '',
    dateTo: '',
    followedOnly: false
  });
  const [showFilters, setShowFilters] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const fetchEvents = async () => {
    try {
      setLoading(true);
      const params = { page, limit: 12, search };
      if (filters.type) params.type = filters.type;
      if (filters.eligibility) params.eligibility = filters.eligibility;
      if (filters.dateFrom) params.dateFrom = filters.dateFrom;
      if (filters.dateTo) params.dateTo = filters.dateTo;
      if (filters.followedOnly) params.followedOnly = 'true';

      const [eventsRes, trendingRes] = await Promise.all([
        API.get('/events', { params }),
        page === 1 ? API.get('/events/trending') : Promise.resolve({ data: trending })
      ]);

      setEvents(eventsRes.data.events);
      setTotalPages(eventsRes.data.pages);
      if (page === 1) setTrending(trendingRes.data);

      // Fetch recommended (from followed clubs) on first page load
      if (page === 1 && !search && !filters.type && !filters.followedOnly) {
        try {
          const recRes = await API.get('/events', { params: { followedOnly: 'true', limit: 6 } });
          setRecommended(recRes.data.events);
        } catch { setRecommended([]); }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEvents();
  }, [page, filters]);

  const handleSearch = (e) => {
    e.preventDefault();
    setPage(1);
    fetchEvents();
  };

  return (
    <div className="page-container animate-fadeIn">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">Browse Events</h1>

      {/* Search & Filters */}
      <div className="card p-4 mb-6">
        <form onSubmit={handleSearch} className="flex gap-3">
          <div className="flex-1 relative">
            <HiSearch className="absolute left-3 top-3 w-5 h-5 text-gray-400" />
            <input
              type="text"
              className="input-field pl-10"
              placeholder="Search events, organizers..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <button type="submit" className="btn-primary">Search</button>
          <button
            type="button"
            onClick={() => setShowFilters(!showFilters)}
            className={`btn-secondary flex items-center gap-2 ${showFilters ? 'bg-primary-50 text-primary-700' : ''}`}
          >
            <HiFilter className="w-4 h-4" />
            Filters
          </button>
        </form>

        {showFilters && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-4 pt-4 border-t border-gray-100 animate-fadeIn">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Type</label>
              <select
                className="input-field"
                value={filters.type}
                onChange={e => setFilters({ ...filters, type: e.target.value })}
              >
                <option value="">All Types</option>
                <option value="normal">Normal Event</option>
                <option value="merchandise">Merchandise</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Eligibility</label>
              <select
                className="input-field"
                value={filters.eligibility}
                onChange={e => setFilters({ ...filters, eligibility: e.target.value })}
              >
                <option value="">All</option>
                <option value="all">Open to All</option>
                <option value="iiit_only">IIIT Only</option>
                <option value="external_only">External Only</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">From Date</label>
              <input
                type="date" className="input-field"
                value={filters.dateFrom}
                onChange={e => setFilters({ ...filters, dateFrom: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">To Date</label>
              <input
                type="date" className="input-field"
                value={filters.dateTo}
                onChange={e => setFilters({ ...filters, dateTo: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-4 flex items-center gap-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  className="w-4 h-4 text-primary-600 rounded"
                  checked={filters.followedOnly}
                  onChange={e => setFilters({ ...filters, followedOnly: e.target.checked })}
                />
                <span className="text-sm text-gray-700">Only from clubs I follow</span>
              </label>
              <button
                onClick={() => {
                  setFilters({ type: '', eligibility: '', dateFrom: '', dateTo: '', followedOnly: false });
                  setSearch('');
                  setPage(1);
                }}
                className="text-sm text-primary-600 hover:underline"
              >
                Clear all filters
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Recommended for You */}
      {recommended.length > 0 && page === 1 && !search && !filters.followedOnly && (
        <div className="mb-8">
          <h2 className="flex items-center gap-2 text-xl font-bold text-gray-900 mb-4">
            <HiHeart className="w-6 h-6 text-red-500" /> Recommended for You
          </h2>
          <p className="text-sm text-gray-500 mb-4">Events from clubs you follow</p>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {recommended.map(event => (
              <EventCard key={event._id} event={event} />
            ))}
          </div>
        </div>
      )}

      {/* Trending Section */}
      {trending.length > 0 && page === 1 && !search && (
        <div className="mb-8">
          <h2 className="flex items-center gap-2 text-xl font-bold text-gray-900 mb-4">
            <HiFire className="w-6 h-6 text-orange-500" /> Trending Now
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
            {trending.map(event => (
              <EventCard key={event._id} event={event} />
            ))}
          </div>
        </div>
      )}

      {/* All Events */}
      <div>
        <h2 className="text-xl font-bold text-gray-900 mb-4">
          {search ? `Results for "${search}"` : 'All Events'}
          {!loading && <span className="text-sm font-normal text-gray-400 ml-2">({events.length} shown)</span>}
        </h2>

        {loading ? (
          <LoadingSpinner size="lg" className="min-h-[40vh]" />
        ) : events.length > 0 ? (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {events.map(event => (
                <EventCard key={event._id} event={event} />
              ))}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex justify-center gap-2 mt-8">
                {Array.from({ length: totalPages }, (_, i) => (
                  <button
                    key={i + 1}
                    onClick={() => setPage(i + 1)}
                    className={`w-10 h-10 rounded-lg font-medium transition-all
                      ${page === i + 1 ? 'bg-primary-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                  >
                    {i + 1}
                  </button>
                ))}
              </div>
            )}
          </>
        ) : (
          <EmptyState
            icon={HiCalendar}
            title="No events found"
            description="Try adjusting your search or filters"
          />
        )}
      </div>
    </div>
  );
};

export default BrowseEvents;
