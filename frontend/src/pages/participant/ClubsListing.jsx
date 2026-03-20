import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import API from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import LoadingSpinner from '../../components/LoadingSpinner';
import EmptyState from '../../components/EmptyState';
import toast from 'react-hot-toast';
import { HiUserGroup, HiSearch, HiHeart, HiOutlineHeart } from 'react-icons/hi';

const ClubsListing = () => {
  const { user, updateUser } = useAuth();
  const [organizers, setOrganizers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  useEffect(() => {
    const fetchOrganizers = async () => {
      try {
        const res = await API.get('/organizers');
        setOrganizers(res.data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchOrganizers();
  }, []);

  const handleFollow = async (orgId) => {
    try {
      const res = await API.put(`/participants/follow/${orgId}`);
      updateUser(res.data);
      toast.success(
        res.data.followedOrganizers.some(o => (o._id || o) === orgId)
          ? 'Followed!'
          : 'Unfollowed'
      );
    } catch (err) {
      toast.error('Failed to update');
    }
  };

  const isFollowing = (orgId) => {
    return user?.followedOrganizers?.some(o => (o._id || o) === orgId);
  };

  const filtered = organizers.filter(o => {
    const matchesSearch = !search ||
      o.organizerName.toLowerCase().includes(search.toLowerCase()) ||
      o.description?.toLowerCase().includes(search.toLowerCase());
    const matchesCat = !categoryFilter || o.category === categoryFilter;
    return matchesSearch && matchesCat;
  });

  const categories = [...new Set(organizers.map(o => o.category).filter(Boolean))];

  if (loading) return <LoadingSpinner size="lg" className="min-h-[60vh]" />;

  return (
    <div className="page-container animate-fadeIn">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">Clubs & Organizers</h1>

      {/* Search & Filter */}
      <div className="card p-4 mb-6 flex flex-col sm:flex-row gap-3">
        <div className="flex-1 relative">
          <HiSearch className="absolute left-3 top-3 w-5 h-5 text-gray-400" />
          <input
            type="text"
            className="input-field pl-10"
            placeholder="Search clubs..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <select
          className="input-field sm:w-48"
          value={categoryFilter}
          onChange={e => setCategoryFilter(e.target.value)}
        >
          <option value="">All Categories</option>
          {categories.map(cat => (
            <option key={cat} value={cat} className="capitalize">{cat}</option>
          ))}
        </select>
      </div>

      {/* Organizers Grid */}
      {filtered.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map(org => (
            <div key={org._id} className="card p-6">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-gradient-to-br from-primary-500 to-accent-500 rounded-xl flex items-center justify-center">
                    <span className="text-white font-bold text-lg">{org.organizerName?.[0]}</span>
                  </div>
                  <div>
                    <Link
                      to={`/participant/clubs/${org._id}`}
                      className="font-semibold text-gray-900 hover:text-primary-600"
                    >
                      {org.organizerName}
                    </Link>
                    <p className="text-sm text-primary-600 capitalize">{org.category}</p>
                  </div>
                </div>
                <button
                  onClick={() => handleFollow(org._id)}
                  className={`p-2 rounded-lg transition-all ${
                    isFollowing(org._id)
                      ? 'bg-red-50 text-red-500 hover:bg-red-100'
                      : 'bg-gray-50 text-gray-400 hover:bg-gray-100'
                  }`}
                >
                  {isFollowing(org._id) ? <HiHeart className="w-5 h-5" /> : <HiOutlineHeart className="w-5 h-5" />}
                </button>
              </div>

              <p className="text-sm text-gray-500 mt-3 line-clamp-3">{org.description || 'No description'}</p>

              <Link
                to={`/participant/clubs/${org._id}`}
                className="text-sm text-primary-600 font-medium mt-3 inline-block hover:underline"
              >
                View Details →
              </Link>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={HiUserGroup}
          title="No clubs found"
          description="Try adjusting your search"
        />
      )}
    </div>
  );
};

export default ClubsListing;
